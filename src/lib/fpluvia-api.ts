// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { dbSource, getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { requireActive, requireAdmin } from "@/lib/profile-api";
import type { Conjunto, Execucao, Nivel, Sigla } from "@/lib/fpluvia";
import { metricasDoCronus } from "@/lib/metricas-execucao";
import {
  descreverMudancas,
  entradaEscala,
  entradaRegra,
  fechaAlerta,
  nivelPorLimiar,
  planoDaEscala,
  podeOperarAlertas,
  regraDaEscala,
  validar,
  type EntradaRegra,
} from "@/lib/regras-alerta";
import { CentralDeAlertas, type AcaoAlerta, type ObservadorDeAlerta } from "@/lib/central-alertas";

export type { EntradaRegra };

/**
 * Leitura dos resultados do TCC (somente leitura; US03, US08, US09, US24).
 * Toda função exige usuário autenticado e ativo.
 */

export type Metrica = {
  sigla: Sigla;
  unidade: "pixel" | "municipio";
  nivel: Nivel | null;
  horizonte: number | null;
  nome: string;
  valor: number;
  ic95Inf: number | null;
  ic95Sup: number | null;
  fonte: string;
  observacao: string;
};

type MetricaRow = {
  sigla: string;
  unidade: string;
  nivel: string | null;
  horizonte_min: number | null;
  nome: string;
  valor: string | number;
  ic95_inf: string | number | null;
  ic95_sup: string | number | null;
  fonte_tabela: string;
  observacao: string;
};

const num = (v: string | number | null): number | null => (v === null ? null : Number(v));

const entradaMetricas = z.object({
  conjunto: z.enum(["teste_2025", "teste_cego_2026"]),
  /** "v1" (padrão): tabela metrica do banco. "cronus": versão final, de lib/cronus-metricas.ts, mais o C8 da V1. */
  execucao: z.enum(["cronus", "v1"]).default("v1"),
});

export const getMetricas = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((data: unknown) => entradaMetricas.parse(data))
  .handler(async ({ context, data }): Promise<Metrica[]> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const cronus = (data.execucao satisfies Execucao) === "cronus";
    // No Cronus, o banco só entra com o F-PluvIA-C8, que não foi treinado de novo (mesmas janelas da V1).
    const rows = await sql<MetricaRow>`
      select me.sigla, m.unidade, m.nivel, m.horizonte_min, m.nome, m.valor, m.ic95_inf, m.ic95_sup,
             m.fonte_tabela, m.observacao
      from metrica m join metodo me on me.id_metodo = m.id_metodo
      where m.conjunto = ${data.conjunto satisfies Conjunto} and (${!cronus}::boolean or me.sigla = 'F-PluvIA-C8')
      order by me.id_metodo, m.unidade, m.nivel nulls first, m.horizonte_min nulls last, m.nome
    `;
    const doBanco = rows.map((r): Metrica => ({
      sigla: r.sigla as Sigla,
      unidade: r.unidade as Metrica["unidade"],
      nivel: (r.nivel as Nivel | null) ?? null,
      horizonte: r.horizonte_min === null ? null : Number(r.horizonte_min),
      nome: r.nome,
      valor: Number(r.valor),
      ic95Inf: num(r.ic95_inf),
      ic95Sup: num(r.ic95_sup),
      fonte: r.fonte_tabela,
      observacao: r.observacao,
    }));
    return cronus ? metricasDoCronus(data.conjunto, doBanco) : doBanco;
  });

/* ------------------------------------------------------------------ Modelo de IA (US03) */

export type Metodo = {
  sigla: Sigla;
  nome: string;
  tipo: "generativo" | "extrapolacao" | "referencia";
  decodificacao: string;
  parametrosTotal: number | null;
  parametrosAjustados: number | null;
  tempoPrevisaoS: number | null;
  descricao: string;
};

export type Dataset = {
  nome: string;
  produto: string;
  particao: "treino" | "validacao" | "teste" | "teste_cego";
  inicio: string;
  fim: string;
  quadros: number;
  janelas: number;
  fonte: string;
};

export type RegraAtiva = { nome: string; atencao: number; alerta: number; severo: number } | null;

export type Modelo = { metodos: Metodo[]; datasets: Dataset[]; regra: RegraAtiva };

export const getModelo = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Modelo> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const metodos = await sql<{
      sigla: string; nome: string; tipo: string; decodificacao: string;
      parametros_total: string | number | null; parametros_ajustados: string | number | null;
      tempo_previsao_s: string | number | null; descricao: string;
    }>`select sigla, nome, tipo, decodificacao, parametros_total, parametros_ajustados, tempo_previsao_s, descricao
       from metodo order by id_metodo`;
    const datasets = await sql<{
      nome: string; produto: string; particao: string; periodo_inicio: string | Date; periodo_fim: string | Date;
      quadros: number; janelas: number; fonte: string;
    }>`select nome, produto, particao, periodo_inicio, periodo_fim, quadros, janelas, fonte
       from dataset order by periodo_inicio`;
    const regras = await sql<{ nome: string; limiar_atencao: string | number; limiar_alerta: string | number; limiar_severo: string | number }>`
      select nome, limiar_atencao, limiar_alerta, limiar_severo from regra_limiar where ativa limit 1`;
    const dia = (d: string | Date) => (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10);
    return {
      metodos: metodos.map((m) => ({
        sigla: m.sigla as Sigla,
        nome: m.nome,
        tipo: m.tipo as Metodo["tipo"],
        decodificacao: m.decodificacao,
        parametrosTotal: num(m.parametros_total),
        parametrosAjustados: num(m.parametros_ajustados),
        tempoPrevisaoS: num(m.tempo_previsao_s),
        descricao: m.descricao,
      })),
      datasets: datasets.map((d) => ({
        nome: d.nome,
        produto: d.produto,
        particao: d.particao as Dataset["particao"],
        inicio: dia(d.periodo_inicio),
        fim: dia(d.periodo_fim),
        quadros: Number(d.quadros),
        janelas: Number(d.janelas),
        fonte: d.fonte,
      })),
      regra: regras[0]
        ? {
            nome: regras[0].nome,
            atencao: Number(regras[0].limiar_atencao),
            alerta: Number(regras[0].limiar_alerta),
            severo: Number(regras[0].limiar_severo),
          }
        : null,
    };
  });

/* ------------------------------------------------------------------ Base de Dados (US25) */

export type Coluna = { nome: string; tipo: string; nula: boolean; chave: "PK" | "FK" | null; referencia: string | null };
export type Tabela = { nome: string; grupo: "dominio" | "acesso" | "operacao"; linhas: number | null; colunas: Coluna[] };
export type Base = { fonte: "neon" | "pglite"; admin: boolean; tabelas: Tabela[] };

const GRUPO: Record<string, Tabela["grupo"]> = {
  municipio: "dominio", dataset: "dominio", janela: "dominio", metodo: "dominio",
  previsao_municipio: "dominio", metrica: "dominio",
  regra_limiar: "operacao", alerta: "operacao", notificacao: "operacao", emergency_activations: "operacao",
  user: "acesso", session: "acesso", account: "acesso", verification: "acesso", profiles: "acesso",
};
/** Tabelas cujo número de linhas só o administrador vê (dados de pessoas). */
const SO_ADMIN = new Set(["user", "session", "account", "verification", "profiles"]);

export const getBase = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Base> => {
    const perfil = await requireActive(context.userId);
    const admin = perfil.role === "administrador";
    const sql = await getSql();
    const nomes = Object.keys(GRUPO);
    const cols = await sql<{ table_name: string; column_name: string; data_type: string; is_nullable: string; ordinal_position: number }>`
      select table_name, column_name, data_type, is_nullable, ordinal_position
      from information_schema.columns
      where table_schema = 'public' and table_name = any(${nomes})
      order by table_name, ordinal_position`;
    const chaves = await sql<{ table_name: string; column_name: string; constraint_type: string; ref_table: string | null; ref_column: string | null }>`
      select tc.table_name, kcu.column_name, tc.constraint_type, ccu.table_name as ref_table, ccu.column_name as ref_column
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu
        on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
      left join information_schema.constraint_column_usage ccu
        on tc.constraint_type = 'FOREIGN KEY' and ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
      where tc.table_schema = 'public' and tc.constraint_type in ('PRIMARY KEY', 'FOREIGN KEY')
        and tc.table_name = any(${nomes})`;
    const tabelas: Tabela[] = [];
    for (const nome of nomes) {
      const c = cols.filter((x) => x.table_name === nome);
      if (c.length === 0) continue;
      let linhas: number | null = null;
      if (admin || !SO_ADMIN.has(nome)) {
        // nome vem da lista fixa acima, nunca do cliente
        const r = await sql.query<{ n: string | number }>(`select count(*) as n from "${nome}"`);
        linhas = Number(r[0]?.n ?? 0);
      }
      tabelas.push({
        nome,
        grupo: GRUPO[nome],
        linhas,
        colunas: c.map((x) => {
          const k = chaves.filter((y) => y.table_name === nome && y.column_name === x.column_name);
          const fk = k.find((y) => y.constraint_type === "FOREIGN KEY");
          const pk = k.some((y) => y.constraint_type === "PRIMARY KEY");
          return {
            nome: x.column_name,
            tipo: x.data_type,
            nula: x.is_nullable === "YES",
            chave: pk ? "PK" : fk ? "FK" : null,
            referencia: fk?.ref_table ? `${fk.ref_table}.${fk.ref_column}` : null,
          };
        }),
      });
    }
    return { fonte: dbSource, admin, tabelas };
  });

/* ------------------------------------------------------------------ Regras de limiar (US14, CRUD) */

export type Regra = {
  id: number;
  nome: string;
  atencao: number;
  alerta: number;
  severo: number;
  ativa: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
  alertas: number;
};

const entradaId = z.object({ id: z.number().int().positive() });


export const listarRegras = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Regra[]> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const rows = await sql<{
      id_regra: number; nome: string; limiar_atencao: string | number; limiar_alerta: string | number;
      limiar_severo: string | number; ativa: boolean; atualizado_por: string; atualizado_em: string | Date; alertas: number | string;
    }>`
      select r.id_regra, r.nome, r.limiar_atencao, r.limiar_alerta, r.limiar_severo, r.ativa, r.atualizado_por,
             r.atualizado_em, (select count(*) from alerta a where a.id_regra = r.id_regra) as alertas
      from regra_limiar r order by r.ativa desc, r.atualizado_em desc`;
    return rows.map((r) => ({
      id: Number(r.id_regra),
      nome: r.nome,
      atencao: Number(r.limiar_atencao),
      alerta: Number(r.limiar_alerta),
      severo: Number(r.limiar_severo),
      ativa: Boolean(r.ativa),
      atualizadoPor: r.atualizado_por,
      atualizadoEm: r.atualizado_em instanceof Date ? r.atualizado_em.toISOString() : String(r.atualizado_em),
      alertas: Number(r.alertas),
    }));
  });

export const salvarRegra = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaRegra, data))
  .handler(async ({ context, data }) => {
    const admin = await requireAdmin(context.userId);
    const sql = await getSql();
    const autor = admin.name || admin.email;
    if (data.id) {
      const r = await sql<{ id_regra: number }>`
        update regra_limiar set nome = ${data.nome}, limiar_atencao = ${data.atencao}, limiar_alerta = ${data.alerta},
               limiar_severo = ${data.severo}, atualizado_por = ${autor}, atualizado_em = now()
        where id_regra = ${data.id} returning id_regra`;
      if (r.length === 0) throw new Error("Regra não encontrada.");
      return { id: data.id };
    }
    const r = await sql<{ id_regra: number }>`
      insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo, ativa, atualizado_por)
      values (${data.nome}, ${data.atencao}, ${data.alerta}, ${data.severo}, false, ${autor}) returning id_regra`;
    return { id: Number(r[0].id_regra) };
  });

export const ativarRegra = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaId, data))
  .handler(async ({ context, data }) => {
    const admin = await requireAdmin(context.userId);
    const sql = await getSql();
    const existe = await sql`select 1 from regra_limiar where id_regra = ${data.id}`;
    if (existe.length === 0) throw new Error("Regra não encontrada.");
    // O índice único parcial permite só uma ativa: desliga a atual antes de ligar a nova.
    await sql`update regra_limiar set ativa = false where ativa and id_regra <> ${data.id}`;
    await sql`update regra_limiar set ativa = true, atualizado_por = ${admin.name || admin.email}, atualizado_em = now()
              where id_regra = ${data.id}`;
    return { id: data.id };
  });

export const excluirRegra = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaId, data))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const r = await sql<{ ativa: boolean }>`select ativa from regra_limiar where id_regra = ${data.id}`;
    if (r.length === 0) throw new Error("Regra não encontrada.");
    if (r[0].ativa) throw new Error("A regra ativa não pode ser excluída. Ative outra antes.");
    await sql`delete from regra_limiar where id_regra = ${data.id}`;
    return { id: data.id };
  });

/**
 * Escala de alertas (tela Alertas): grava e ativa a regra da escala escolhida (do artigo, INMET ou personalizada).
 * Só administrador, como as demais regras. Reaproveita a regra de mesmo nome e mesmos limites; se os limites
 * mudaram e a regra antiga já tem alertas, cria outra, para que o histórico continue apontando os limites usados.
 */
export const escolherEscala = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaEscala, data))
  .handler(async ({ context, data }) => {
    const admin = await requireAdmin(context.userId);
    const sql = await getSql();
    const autor = admin.name || admin.email;
    const { limiares } = regraDaEscala(data);
    const linhas = await sql<{
      id_regra: number; nome: string; limiar_atencao: string | number; limiar_alerta: string | number;
      limiar_severo: string | number; alertas: number | string;
    }>`
      select r.id_regra, r.nome, r.limiar_atencao, r.limiar_alerta, r.limiar_severo,
             (select count(*) from alerta a where a.id_regra = r.id_regra) as alertas
      from regra_limiar r order by r.atualizado_em desc`;
    const plano = planoDaEscala(
      data,
      linhas.map((x) => ({
        id: Number(x.id_regra), nome: x.nome, alertas: Number(x.alertas),
        atencao: Number(x.limiar_atencao), alerta: Number(x.limiar_alerta), severo: Number(x.limiar_severo),
      })),
    );
    let id: number;
    if (plano.tipo === "ativar") {
      id = plano.id;
    } else if (plano.tipo === "atualizar") {
      id = plano.id;
      await sql`update regra_limiar set nome = ${plano.nome}, limiar_atencao = ${limiares.atencao},
                limiar_alerta = ${limiares.alerta}, limiar_severo = ${limiares.severo}, atualizado_por = ${autor},
                atualizado_em = now() where id_regra = ${id}`;
    } else {
      const novo = await sql<{ id_regra: number }>`
        insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo, ativa, atualizado_por)
        values (${plano.nome}, ${limiares.atencao}, ${limiares.alerta}, ${limiares.severo}, false, ${autor}) returning id_regra`;
      id = Number(novo[0].id_regra);
    }
    // O índice único parcial permite só uma ativa: desliga a atual antes de ligar a nova.
    await sql`update regra_limiar set ativa = false where ativa and id_regra <> ${id}`;
    await sql`update regra_limiar set ativa = true, atualizado_por = ${autor}, atualizado_em = now() where id_regra = ${id}`;
    return { id, nome: plano.nome, ...limiares };
  });

/* ------------------------------------------------------------------ Mapa e Previsões (US01, US02, US05) */

export type Geometria = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };
export type MunicipioMapa = { id: number; nome: string; geometria: Geometria; lat: number; lon: number };
export type JanelaInfo = { id: number; t0: string; caso: string | null };
/** metodos: os que têm previsões por município no banco (Célula 13.5 da V1 e, com a migração do VQ, o F-PluvIA-VQ). */
export type BaseMapa = { municipios: MunicipioMapa[]; janelas: JanelaInfo[]; regra: RegraAtiva; metodos: Sigla[] };
export type PrevisaoLinha = { idPrevisao: number; sigla: Sigla; idMunicipio: number; horizonte: number; prevista: number; observada: number | null };

export const getBaseMapa = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<BaseMapa> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const mun = await sql<{ id_municipio: number; nome: string; geojson: unknown; centroide_lat: string | number; centroide_lon: string | number }>`
      select id_municipio, nome, geojson, centroide_lat, centroide_lon from municipio order by nome`;
    const jan = await sql<{ id_janela: number; t0: string | Date; caso: string | null }>`
      select j.id_janela, j.t0, j.caso from janela j
      where exists (select 1 from previsao_municipio p where p.id_janela = j.id_janela)
      order by j.t0`;
    const regras = await sql<{ nome: string; limiar_atencao: string | number; limiar_alerta: string | number; limiar_severo: string | number }>`
      select nome, limiar_atencao, limiar_alerta, limiar_severo from regra_limiar where ativa limit 1`;
    const metodos = await sql<{ sigla: string }>`
      select me.sigla from metodo me
      where exists (select 1 from previsao_municipio p where p.id_metodo = me.id_metodo)
      order by me.id_metodo`;
    return {
      metodos: metodos.map((m) => m.sigla as Sigla),
      municipios: mun.map((m) => {
        const g = (typeof m.geojson === "string" ? JSON.parse(m.geojson) : m.geojson) as { geometry: Geometria };
        return { id: Number(m.id_municipio), nome: m.nome, geometria: g.geometry, lat: Number(m.centroide_lat), lon: Number(m.centroide_lon) };
      }),
      janelas: jan.map((j) => ({
        id: Number(j.id_janela),
        t0: j.t0 instanceof Date ? j.t0.toISOString() : new Date(j.t0).toISOString(),
        caso: j.caso,
      })),
      regra: regras[0]
        ? { nome: regras[0].nome, atencao: Number(regras[0].limiar_atencao), alerta: Number(regras[0].limiar_alerta), severo: Number(regras[0].limiar_severo) }
        : null,
    };
  });

export const getPrevisoesJanela = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(z.object({ idJanela: z.number().int().positive() }), data))
  .handler(async ({ context, data }): Promise<PrevisaoLinha[]> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const rows = await sql<{ id_previsao: number; sigla: string; id_municipio: number; horizonte_min: number; chuva_prevista_mm_h: string | number; chuva_observada_mm_h: string | number | null }>`
      select p.id_previsao, me.sigla, p.id_municipio, p.horizonte_min, p.chuva_prevista_mm_h, p.chuva_observada_mm_h
      from previsao_municipio p join metodo me using (id_metodo)
      where p.id_janela = ${data.idJanela}`;
    return rows.map((r) => ({
      idPrevisao: Number(r.id_previsao),
      sigla: r.sigla as Sigla,
      idMunicipio: Number(r.id_municipio),
      horizonte: Number(r.horizonte_min),
      prevista: Number(r.chuva_prevista_mm_h),
      observada: num(r.chuva_observada_mm_h),
    }));
  });

/* ------------------------------------------------------------------ Alertas (US06, US07, US10; CRUD) */

export type StatusAlerta = "ativo" | "monitorando" | "encerrado" | "arquivado";
export const STATUS_ALERTA: StatusAlerta[] = ["ativo", "monitorando", "encerrado", "arquivado"];

export type Alerta = {
  id: number;
  municipio: string;
  idMunicipio: number;
  nivel: Nivel;
  titulo: string;
  mensagem: string;
  status: StatusAlerta;
  responsavel: string;
  emitidoEm: string;
  encerradoEm: string | null;
  previsao: { sigla: Sigla; t0: string; horizonte: number; prevista: number; observada: number | null; caso: string | null } | null;
  regra: string | null;
  avisados: number;
  lidos: number;
};

/** Quem opera alertas: administrador e Operador - Defesa Civil (papel que só o administrador atribui). Excluir é só do administrador. */
async function requireOperador(userId: string) {
  const p = await requireActive(userId);
  if (!podeOperarAlertas(p.role))
    throw new Error("Somente administradores e operadores da Defesa Civil operam alertas.");
  return p;
}

type AcaoLog = AcaoAlerta;

/** Grava uma linha do registro de auditoria a partir do estado atual do alerta (antes de excluir, ou depois de mudar). */
async function registrar(
  sql: Awaited<ReturnType<typeof getSql>>,
  idAlerta: number,
  acao: AcaoLog,
  detalhe: string,
  autor: { userId: string; name: string; email: string },
) {
  await sql`
    insert into alerta_log (id_alerta, acao, titulo, municipio, nivel, status, detalhe, id_usuario, nome_usuario)
    select a.id_alerta, ${acao}, a.titulo, mu.nome, a.nivel, a.status, ${detalhe}, ${autor.userId}, ${autor.name || autor.email}
    from alerta a join municipio mu on mu.id_municipio = a.id_municipio
    where a.id_alerta = ${idAlerta}`;
}

/* ------------------------------------------------------------------ Observer (GoF): reações a cada mudança de alerta */

type ContextoAlerta = { sql: Awaited<ReturnType<typeof getSql>> };

/** Observador 1: cria os avisos do sino para os usuários ativos do município e os de toda a RMF (só ao emitir). */
const avisosAosUsuarios: ObservadorDeAlerta<ContextoAlerta> = {
  nome: "avisos aos usuários",
  async atualizar({ acao, idAlerta, idMunicipio, contexto: { sql } }) {
    if (acao !== "emitido") return;
    await sql`
      insert into notificacao (id_alerta, id_usuario)
      select ${idAlerta}, p.id_usuario from profiles p
      where p.situacao = 'ativo' and (p.id_municipio = ${idMunicipio} or p.id_municipio is null)
      on conflict (id_alerta, id_usuario) do nothing`;
  },
};

/** Observador 2: grava o registro de auditoria. Inscrito depois dos avisos, já sabe quantos usuários foram avisados. */
const auditoriaDeAlertas: ObservadorDeAlerta<ContextoAlerta> = {
  nome: "auditoria",
  async atualizar({ acao, idAlerta, detalhe, autor, contexto: { sql } }) {
    let texto = detalhe;
    if (acao === "emitido") {
      const n = await sql<{ n: number | string }>`select count(*) as n from notificacao where id_alerta = ${idAlerta}`;
      texto += ` · ${Number(n[0]?.n ?? 0)} usuário(s) avisado(s)`;
    }
    await registrar(sql, idAlerta, acao, texto, autor);
  },
};

/** Subject: as funções de alerta só publicam aqui. A ordem de inscrição é a ordem de reação. */
const centralDeAlertas = new CentralDeAlertas<ContextoAlerta>();
centralDeAlertas.inscrever(avisosAosUsuarios);
centralDeAlertas.inscrever(auditoriaDeAlertas);


const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

export const listarAlertas = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Alerta[]> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const rows = await sql<{
      id_alerta: number; nome: string; id_municipio: number; nivel: string; titulo: string; mensagem: string; status: string;
      responsavel: string | null; emitido_em: unknown; encerrado_em: unknown; sigla: string | null; t0: unknown; horizonte_min: number | null;
      chuva_prevista_mm_h: string | number | null; chuva_observada_mm_h: string | number | null; caso: string | null; regra: string | null;
      avisados: number | string; lidos: number | string;
    }>`
      select a.id_alerta, mu.nome, a.id_municipio, a.nivel, a.titulo, a.mensagem, a.status,
             coalesce(pr.name, a.id_responsavel) as responsavel, a.emitido_em, a.encerrado_em,
             me.sigla, j.t0, p.horizonte_min, p.chuva_prevista_mm_h, p.chuva_observada_mm_h, j.caso, r.nome as regra,
             (select count(*) from notificacao n where n.id_alerta = a.id_alerta) as avisados,
             (select count(*) from notificacao n where n.id_alerta = a.id_alerta and n.lida) as lidos
      from alerta a
      join municipio mu on mu.id_municipio = a.id_municipio
      left join profiles pr on pr.id_usuario = a.id_responsavel
      left join previsao_municipio p on p.id_previsao = a.id_previsao
      left join metodo me on me.id_metodo = p.id_metodo
      left join janela j on j.id_janela = p.id_janela
      left join regra_limiar r on r.id_regra = a.id_regra
      order by case a.status when 'ativo' then 0 when 'monitorando' then 1 when 'encerrado' then 2 else 3 end,
               a.emitido_em desc`;
    return rows.map((r) => ({
      id: Number(r.id_alerta),
      municipio: r.nome,
      idMunicipio: Number(r.id_municipio),
      nivel: r.nivel as Nivel,
      titulo: r.titulo,
      mensagem: r.mensagem,
      status: r.status as StatusAlerta,
      responsavel: r.responsavel ?? "",
      emitidoEm: iso(r.emitido_em),
      encerradoEm: r.encerrado_em ? iso(r.encerrado_em) : null,
      previsao:
        r.sigla && r.t0 && r.horizonte_min !== null
          ? {
              sigla: r.sigla as Sigla,
              t0: iso(r.t0),
              horizonte: Number(r.horizonte_min),
              prevista: Number(r.chuva_prevista_mm_h),
              observada: num(r.chuva_observada_mm_h),
              caso: r.caso,
            }
          : null,
      regra: r.regra,
      avisados: Number(r.avisados),
      lidos: Number(r.lidos),
    }));
  });

const entradaCriar = z.object({
  idPrevisao: z.number().int().positive(),
  titulo: z.string().trim().min(5, "O título precisa de pelo menos 5 letras.").max(140),
  mensagem: z.string().trim().max(1000).default(""),
});

/** Cria o alerta a partir de uma previsão; o nível vem da regra ativa. Avisa os usuários do município e os de toda a RMF. */
export const criarAlerta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaCriar, data))
  .handler(async ({ context, data }): Promise<{ id: number; nivel: Nivel; avisados: number }> => {
    const op = await requireOperador(context.userId);
    const sql = await getSql();
    const pv = await sql<{ id_municipio: number; chuva_prevista_mm_h: string | number }>`
      select id_municipio, chuva_prevista_mm_h from previsao_municipio where id_previsao = ${data.idPrevisao}`;
    if (pv.length === 0) throw new Error("Previsão não encontrada.");
    const rg = await sql<{ id_regra: number; limiar_atencao: string | number; limiar_alerta: string | number; limiar_severo: string | number }>`
      select id_regra, limiar_atencao, limiar_alerta, limiar_severo from regra_limiar where ativa limit 1`;
    if (rg.length === 0) throw new Error("Não há regra de limiar ativa. Ative uma em Configurações.");
    const v = Number(pv[0].chuva_prevista_mm_h);
    const r = rg[0];
    const nivel = nivelPorLimiar(v, { atencao: Number(r.limiar_atencao), alerta: Number(r.limiar_alerta), severo: Number(r.limiar_severo) });
    if (!nivel) throw new Error("Esta previsão fica abaixo do limiar de Atenção da regra ativa.");
    const dup = await sql`select 1 from alerta where id_previsao = ${data.idPrevisao} and status in ('ativo', 'monitorando')`;
    if (dup.length) throw new Error("Já existe um alerta aberto para esta previsão.");
    const ins = await sql<{ id_alerta: number }>`
      insert into alerta (id_municipio, id_previsao, id_regra, nivel, titulo, mensagem, status, id_responsavel)
      values (${pv[0].id_municipio}, ${data.idPrevisao}, ${r.id_regra}, ${nivel}, ${data.titulo}, ${data.mensagem}, 'ativo', ${op.userId})
      returning id_alerta`;
    const id = Number(ins[0].id_alerta);
    const origem = await sql<{ sigla: string; horizonte_min: number; t0: unknown; caso: string | null }>`
      select me.sigla, p.horizonte_min, j.t0, j.caso from previsao_municipio p
      join metodo me using (id_metodo) join janela j using (id_janela) where p.id_previsao = ${data.idPrevisao}`;
    const o = origem[0];
    await centralDeAlertas.notificar({
      acao: "emitido",
      idAlerta: id,
      idMunicipio: Number(pv[0].id_municipio),
      detalhe:
        `${o ? `${o.sigla} · ${o.caso ?? `janela ${iso(o.t0).slice(0, 16).replace("T", " ")} UTC`} · +${o.horizonte_min} min · ` : ""}` +
        `${v.toFixed(2).replace(".", ",")} mm/h previstos`,
      autor: op,
      contexto: { sql },
    });
    const av = await sql<{ n: number | string }>`select count(*) as n from notificacao where id_alerta = ${id}`;
    return { id, nivel, avisados: Number(av[0]?.n ?? 0) };
  });

const entradaAtualizar = z.object({
  id: z.number().int().positive(),
  titulo: z.string().trim().min(5, "O título precisa de pelo menos 5 letras.").max(140),
  mensagem: z.string().trim().max(1000),
  nivel: z.enum(["atencao", "alerta", "severo"]),
  status: z.enum(["ativo", "monitorando", "encerrado", "arquivado"]),
});

export const atualizarAlerta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaAtualizar, data))
  .handler(async ({ context, data }) => {
    const op = await requireOperador(context.userId);
    const sql = await getSql();
    const antes = await sql<{ titulo: string; mensagem: string; nivel: string; status: string; id_municipio: number }>`
      select titulo, mensagem, nivel, status, id_municipio from alerta where id_alerta = ${data.id}`;
    if (antes.length === 0) throw new Error("Alerta não encontrado.");
    const { id_municipio, ...estadoAntes } = antes[0];
    const mud = descreverMudancas(estadoAntes as Parameters<typeof descreverMudancas>[0], data);
    if (!mud) return { id: data.id };
    const fechado = fechaAlerta(data.status);
    const r = await sql<{ id_alerta: number }>`
      update alerta set titulo = ${data.titulo}, mensagem = ${data.mensagem}, nivel = ${data.nivel}, status = ${data.status},
             encerrado_em = case when ${fechado} then coalesce(encerrado_em, now()) else null end
      where id_alerta = ${data.id} returning id_alerta`;
    if (r.length === 0) throw new Error("Alerta não encontrado.");
    await centralDeAlertas.notificar({
      acao: mud.acao,
      idAlerta: data.id,
      idMunicipio: Number(id_municipio),
      detalhe: mud.detalhe,
      autor: op,
      contexto: { sql },
    });
    return { id: data.id };
  });

export const excluirAlerta = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(entradaId, data))
  .handler(async ({ context, data }) => {
    const adm = await requireAdmin(context.userId);
    const sql = await getSql();
    const alvo = await sql<{ id_municipio: number }>`select id_municipio from alerta where id_alerta = ${data.id}`;
    if (alvo.length === 0) throw new Error("Alerta não encontrado.");
    const avisos = await sql<{ n: number | string }>`select count(*) as n from notificacao where id_alerta = ${data.id}`;
    // Publica antes de apagar: a auditoria lê o alerta para gravar título, município e nível.
    await centralDeAlertas.notificar({
      acao: "excluido",
      idAlerta: data.id,
      idMunicipio: Number(alvo[0].id_municipio),
      detalhe: `excluído com ${Number(avisos[0]?.n ?? 0)} aviso(s)`,
      autor: adm,
      contexto: { sql },
    });
    const r = await sql<{ id_alerta: number }>`delete from alerta where id_alerta = ${data.id} returning id_alerta`;
    if (r.length === 0) throw new Error("Alerta não encontrado.");
    return { id: data.id };
  });

/* ------------------------------------------------------------------ Notificações (sino; US07) */

export type Notificacao = {
  id: number;
  lida: boolean;
  criadoEm: string;
  idAlerta: number;
  titulo: string;
  nivel: Nivel;
  status: StatusAlerta;
  municipio: string;
};

export const contarPainel = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ naoLidas: number; abertos: number }> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const r = await sql<{ nao_lidas: number | string; abertos: number | string }>`
      select (select count(*) from notificacao where id_usuario = ${context.userId} and not lida) as nao_lidas,
             (select count(*) from alerta where status in ('ativo', 'monitorando')) as abertos`;
    return { naoLidas: Number(r[0]?.nao_lidas ?? 0), abertos: Number(r[0]?.abertos ?? 0) };
  });

export const listarNotificacoes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Notificacao[]> => {
    await requireActive(context.userId);
    const sql = await getSql();
    const rows = await sql<{
      id_notificacao: number; lida: boolean; criado_em: unknown; id_alerta: number; titulo: string; nivel: string; status: string; nome: string;
    }>`
      select n.id_notificacao, n.lida, n.criado_em, a.id_alerta, a.titulo, a.nivel, a.status, mu.nome
      from notificacao n join alerta a using (id_alerta) join municipio mu on mu.id_municipio = a.id_municipio
      where n.id_usuario = ${context.userId}
      order by n.lida, n.criado_em desc
      limit 20`;
    return rows.map((r) => ({
      id: Number(r.id_notificacao),
      lida: Boolean(r.lida),
      criadoEm: iso(r.criado_em),
      idAlerta: Number(r.id_alerta),
      titulo: r.titulo,
      nivel: r.nivel as Nivel,
      status: r.status as StatusAlerta,
      municipio: r.nome,
    }));
  });

/** Marca uma notificação (ou todas, sem id) do próprio usuário como lida. */
export const marcarLidas = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((data: unknown) => validar(z.object({ id: z.number().int().positive().optional() }), data ?? {}))
  .handler(async ({ context, data }) => {
    await requireActive(context.userId);
    const sql = await getSql();
    if (data.id) await sql`update notificacao set lida = true where id_notificacao = ${data.id} and id_usuario = ${context.userId}`;
    else await sql`update notificacao set lida = true where id_usuario = ${context.userId} and not lida`;
    return { ok: true };
  });

/* ------------------------------------------------------------------ Logs de Alertas Emitidos (só administrador) */

export type LogAlerta = {
  id: number;
  idAlerta: number | null;
  acao: AcaoLog;
  titulo: string;
  municipio: string;
  nivel: Nivel;
  status: StatusAlerta;
  detalhe: string;
  autor: string;
  quando: string;
};

export const listarLogsAlertas = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<LogAlerta[]> => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const rows = await sql<{
      id_log: number; id_alerta: number | null; acao: string; titulo: string; municipio: string; nivel: string; status: string;
      detalhe: string; nome_usuario: string; id_usuario: string; criado_em: unknown;
    }>`select id_log, id_alerta, acao, titulo, municipio, nivel, status, detalhe, nome_usuario, id_usuario, criado_em
       from alerta_log order by criado_em desc, id_log desc limit 1000`;
    return rows.map((r) => ({
      id: Number(r.id_log),
      idAlerta: r.id_alerta === null ? null : Number(r.id_alerta),
      acao: r.acao as AcaoLog,
      titulo: r.titulo,
      municipio: r.municipio,
      nivel: r.nivel as Nivel,
      status: r.status as StatusAlerta,
      detalhe: r.detalhe,
      autor: r.nome_usuario || r.id_usuario,
      quando: iso(r.criado_em),
    }));
  });
