// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";

const ROW_LIMIT = 100;
const CELL_LIMIT = 180;

export type TableDump = {
  name: string;
  count: number;
  columns: string[];
  rows: string[][];
  truncated: boolean;
};

function quoteIdent(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error("Tabela inválida");
  return `"${name}"`;
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text =
    typeof value === "string"
      ? value
      : typeof value === "bigint"
        ? value.toString()
        : value instanceof Date
          ? value.toISOString()
          : JSON.stringify(value);
  return text.length > CELL_LIMIT ? `${text.slice(0, CELL_LIMIT)}…` : text;
}

export const inspectDatabase = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<TableDump[]> => {
    const sql = await getSql();
    const me = await sql<{ role: string }>`
      select tipo as role from profiles
      where id_usuario = ${context.userId} and vinculado = true and situacao = 'ativo'
      limit 1
    `;
    if (me[0]?.role !== "administrador") throw new Error("Acesso negado");

    const tables = await sql<{ table_name: string }>`
      select table_name
      from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE'
      order by table_name
    `;

    const dumps: TableDump[] = [];
    for (const table of tables) {
      const name = table.table_name;
      const ident = quoteIdent(name);
      const columns = await sql.query<{ column_name: string }>(
        `select column_name from information_schema.columns
         where table_schema = 'public' and table_name = $1
         order by ordinal_position`,
        [name],
      );
      const counted = await sql.query<{ n: number }>(`select count(*)::int as n from ${ident}`);
      const count = Number(counted[0]?.n ?? 0);
      const raw = await sql.query<Record<string, unknown>>(
        `select * from ${ident} limit ${ROW_LIMIT}`,
      );
      const names = columns.map((column) => column.column_name);
      dumps.push({
        name,
        count,
        columns: names,
        rows: raw.map((row) => names.map((column) => cell(row[column]))),
        truncated: count > raw.length,
      });
    }
    return dumps;
  });
