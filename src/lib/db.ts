// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { pendingMigrations } from "../../scripts/migration-plan.mjs";

/** Qual banco de dados está em uso. */
export type DbSource = "neon" | "pglite";

// Um DATABASE_URL vazio ou só com espaços (erro fácil de cometer em painéis de
// publicação) precisa contar como "não definido"; senão, a produção rodaria em
// silêncio no PGlite de reserva.
const rawDatabaseUrl =
  typeof process !== "undefined" ? process.env.DATABASE_URL : undefined;
const databaseUrl =
  rawDatabaseUrl && rawDatabaseUrl.trim() ? rawDatabaseUrl : undefined;

/**
 * Banco em uso: um **Postgres de verdade** quando `DATABASE_URL` está definido (o
 * tipo se chama "neon" porque o modelo da plataforma de origem usava o Neon; no
 * F-PluvIA é o Postgres da VM na Oracle, ou um Postgres local). Sem a variável, um
 * **PGlite** embutido (Postgres compilado para WASM), para o app ter um banco
 * funcionando mesmo sem configuração nenhuma. Trocar para o Postgres é só definir
 * `DATABASE_URL`, sem mudar código.
 */
export const dbSource: DbSource = databaseUrl ? "neon" : "pglite";

/**
 * Interface mínima de SQL, atendida tanto pelo Postgres quanto pelo PGlite. As duas
 * formas, o template marcado e `.query()`, devolvem uma lista de linhas como objetos:
 *
 *   const sql = await getSql();
 *   const rows = await sql`select * from todos where id = ${id}`; // com parâmetros
 *   const rows2 = await sql.query("select * from todos where id = $1", [id]);
 */
export interface Sql {
  <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]>;
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<T[]>;
}

/**
 * O estado de inicialização fica em globalThis, como promessas: o HMR do
 * desenvolvimento cria instâncias novas deste módulo, e duas instâncias disputando
 * o estado do módulo abririam um segundo pool ou rodariam duas passadas de migração
 * do PGlite ao mesmo tempo (cujo insert duplicado em `_migrations` falha, e a falha
 * ficaria guardada, estragando todo `getSql()` seguinte). Uma inicialização que
 * falha libera o seu lugar, para a próxima chamada tentar de novo.
 */
const globalRef = globalThis as typeof globalThis & {
  __pgSqlPromise__?: Promise<Sql>;
  __pgliteInstance__?: Promise<import("@electric-sql/pglite").PGlite>;
  __pgliteMigrateChain__?: Promise<void>;
};

/**
 * Mesmos tipos de resultado nos dois bancos: o Postgres envia cada valor como texto
 * mais um código de tipo (OID), e o valor em JS é escolha do DRIVER, e o pg e o
 * PGlite divergem (pg: int8 → string, date → Date à meia-noite local; PGlite:
 * int8 → BigInt, que o JSON.stringify recusa, date → Date em UTC). Padronizamos os
 * dois para o desenvolvimento e a produção devolverem os mesmos formatos, seguros
 * para JSON:
 *   int8/bigint (inclusive count(*)) → number (acima de 2^53 perde precisão; use
 *                                     `::text` se um dia precisar de inteiros enormes)
 *   date                             → texto 'AAAA-MM-DD'
 *   interval                         → texto de intervalo do Postgres
 * numeric já volta como texto nos dois (precisão arbitrária).
 */
const OID_INT8 = 20;
const OID_DATE = 1082;
const OID_INTERVAL = 1186;
const identity = (v: string) => v;

type Run = <T>(text: string, params: unknown[]) => Promise<T[]>;

/** Envolve um executor de consultas na interface `Sql` (template marcado e `.query()`). */
function toSql(run: Run): Sql {
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    // Remonta com os marcadores $1, $2, … para os valores continuarem como parâmetros.
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) text += `$${i + 1}${strings[i + 1]}`;
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  return sql;
}

function createNeonSql(): Promise<Sql> {
  globalRef.__pgSqlPromise__ ??= (async () => {
    // Regular Postgres driver: node-postgres (`pg`) — works directly with Neon's
    // pooled endpoint. One pool per process; warm serverless instances reuse it.
    const { Pool, types } = await import("pg");
    types.setTypeParser(OID_INT8, Number);
    types.setTypeParser(OID_DATE, identity);
    types.setTypeParser(OID_INTERVAL, identity);
    const pool = new Pool({ connectionString: databaseUrl });
    return toSql(async <T>(text: string, params: unknown[]) => {
      const res = await pool.query(text, params);
      return res.rows as T[];
    });
  })().catch((err) => {
    globalRef.__pgSqlPromise__ = undefined;
    throw err;
  });
  return globalRef.__pgSqlPromise__;
}

async function createPgliteSql(): Promise<Sql> {
  // Postgres embutido, importado só quando preciso, para nunca carregar no caminho
  // do Postgres de verdade. Uma instância em memória por processo, compartilhada
  // entre as instâncias do módulo no HMR, para os dados sobreviverem a edições do
  // código (eles somem quando o servidor de desenvolvimento reinicia).
  globalRef.__pgliteInstance__ ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const pg = new PGlite({
      parsers: {
        [OID_INT8]: Number,
        [OID_DATE]: identity,
        [OID_INTERVAL]: identity,
      },
    });
    await pg.waitReady;
    await pg.exec(
      "create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    return pg;
  })().catch((err) => {
    globalRef.__pgliteInstance__ = undefined;
    throw err;
  });
  const pg = await globalRef.__pgliteInstance__;

  // Aplica migrations/ (a fonte única do esquema), para o desenvolvimento ficar igual
  // à produção. O SQL é embutido pelo empacotador via import.meta.glob (sem ler
  // arquivos em tempo de execução); os arquivos aplicados ficam registrados em
  // _migrations. A busca não desce em subpastas, então o esquema opcional em
  // migrations/auth/ fica de fora. Roda uma vez por instância do módulo (assim, um
  // recarregamento do HMR depois de criar uma migração a aplica na hora), com as
  // passadas enfileiradas numa corrente global para chamadas simultâneas nunca
  // aplicarem duas vezes.
  const migrate = async (): Promise<void> => {
    const migrations = import.meta.glob("/migrations/*.sql", {
      query: "?raw",
      import: "default",
      eager: true,
    }) as Record<string, string>;
    const doneRows = await pg.query<{ name: string }>(
      "select name from _migrations",
    );
    const done = doneRows.rows.map((r) => r.name);
    for (const { name, path } of pendingMigrations(Object.keys(migrations), done)) {
      // Apply + record atomically (parity with scripts/migrate.mjs) so a failed
      // statement can't leave a file half-applied but untracked.
      await pg.transaction(async (tx) => {
        await tx.exec(migrations[path]);
        await tx.query("insert into _migrations (name) values ($1)", [name]);
      });
    }
  };
  const pass = (globalRef.__pgliteMigrateChain__ ?? Promise.resolve())
    .catch(() => undefined) // uma passada anterior que falhou não pode travar a fila
    .then(migrate);
  globalRef.__pgliteMigrateChain__ = pass;
  await pass;

  return toSql(async <T>(text: string, params: unknown[]) => {
    const result = await pg.query<T>(text, params);
    return result.rows;
  });
}

let sqlPromise: Promise<Sql> | null = null;

async function createSql(): Promise<Sql> {
  if (typeof window !== "undefined") {
    throw new Error(
      "@/lib/db is server-only — call getSql() from a createServerFn handler " +
        "or a server route loader, never from client code.",
    );
  }
  return dbSource === "neon" ? createNeonSql() : createPgliteSql();
}

/**
 * Devolve o cliente SQL compartilhado, **só do servidor**: Postgres quando
 * `DATABASE_URL` está definido, senão o PGlite local. Guardado depois da primeira
 * chamada; pode ser chamado a cada pedido.
 *
 * O esquema vem de `migrations/*.sql`, aplicado antes da primeira consulta nos dois
 * bancos: defina as tabelas lá, nunca dentro das funções de servidor.
 */
export function getSql(): Promise<Sql> {
  sqlPromise ??= createSql().catch((err) => {
    sqlPromise = null; // não guarda falhas: a próxima chamada tenta de novo
    throw err;
  });
  return sqlPromise;
}

/**
 * A instância compartilhada do PGlite (só sem `DATABASE_URL`), com
 * `migrations/*.sql` aplicado. Permite ao Better Auth gravar no MESMO banco
 * embutido dos dados do app (por um dialeto do Kysely). Lança erro quando
 * `DATABASE_URL` está definido (aí o caminho é o Postgres).
 */
export async function getPglite(): Promise<import("@electric-sql/pglite").PGlite> {
  if (dbSource !== "pglite") {
    throw new Error("getPglite() is only available on the PGLite fallback (no DATABASE_URL)");
  }
  await getSql();
  const pg = await globalRef.__pgliteInstance__;
  if (!pg) throw new Error("PGLite instance failed to initialize");
  return pg;
}

/**
 * Termina a inicialização do banco antes de o servidor atender pedidos.
 *
 * - **PGlite** (sem `DATABASE_URL`): abre o banco em memória e aplica
 *   `migrations/*.sql`. Pode ser chamado várias vezes: chamadas simultâneas
 *   compartilham a mesma promessa.
 * - **Postgres**: não faz nada (o pool é criado na primeira consulta).
 *
 * O `configureServer` do Vite espera esta função ao iniciar o desenvolvimento; em
 * produção, importar este módulo já a dispara (ver o fim do arquivo).
 */
export function ensureDbReady(): Promise<void> {
  if (dbSource !== "pglite") return Promise.resolve();
  return getSql().then(() => undefined);
}

// Início antecipado, só no servidor: dispara a inicialização do PGlite assim que o
// módulo carrega no Node. O pacote do navegador nunca passa por aqui (`getSql`
// lança erro no navegador).
const globalBoot = globalThis as typeof globalThis & {
  __pgBootstrapPromise__?: Promise<void>;
};
if (typeof window === "undefined" && dbSource === "pglite") {
  globalBoot.__pgBootstrapPromise__ ??= ensureDbReady().catch((err) => {
    globalBoot.__pgBootstrapPromise__ = undefined;
    console.error("[db] PGLite bootstrap failed:", err);
    throw err;
  });
}
