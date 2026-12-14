// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

// @ts-check
/**
 * Controle de migrações compartilhado pelos dois aplicadores — `scripts/migrate.mjs`
 * (deploy, `readdir`) e `src/lib/db.ts` (preview do PGLite, `import.meta.glob`).
 *
 * Arquivos aplicados são chaveados pelo NOME BASE, então o mesmo arquivo se aplica uma vez,
 * não importa de qual diretório ele é globado. É isso que torna seguro copiar o esquema de
 * autenticação de `migrations/auth/` para `migrations/` quando um app liga o login:
 * um banco que já tem `0001_auth.sql` não vai executá-lo de novo.
 *
 * Nenhum dos aplicadores desce em subdiretórios, então `migrations/auth/*.sql` fica
 * fora do escopo de ambos até ser copiado para cima.
 */

/**
 * A chave de `_migrations` para um caminho de migração (ou nome de arquivo puro).
 * @param {string} path
 * @returns {string}
 */
export function migrationName(path) {
  return path.split("/").pop() ?? path;
}

/**
 * @param {string} path
 * @returns {boolean}
 */
export function isMigrationFile(path) {
  return path.endsWith(".sql");
}

/**
 * Migrações em `paths` que ainda não estão em `applied`, na ordem de aplicação.
 * Entradas que não são `.sql` (um `readdir` também produz `migrations/auth/`) são descartadas.
 * @param {Iterable<string>} paths
 * @param {Iterable<string>} applied
 * @returns {Array<{ name: string, path: string }>}
 */
export function pendingMigrations(paths, applied) {
  const done = new Set(applied);
  return [...paths]
    .filter(isMigrationFile)
    .map((path) => ({ name: migrationName(path), path }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter(({ name }) => !done.has(name));
}
