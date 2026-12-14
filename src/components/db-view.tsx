// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Database } from "lucide-react";
import { inspectDatabase, type TableDump } from "@/lib/db-inspect";

export function DbView() {
  const [tables, setTables] = useState<TableDump[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    inspectDatabase()
      .then((result) => {
        if (!cancel) setTables(result);
      })
      .catch((cause) => {
        if (!cancel) setError(cause instanceof Error ? cause.message : "Não foi possível ler o banco.");
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (error) {
    return (
      <p className="text-sm text-danger" role="alert">
        {error}
      </p>
    );
  }
  if (!tables) return <p className="text-sm text-muted">Lendo tabelas…</p>;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-5 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-control bg-brand/15 text-brand">
          <Database className="size-5" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-semibold">Banco de dados</h1>
          <p className="text-sm text-muted">
            {tables.length} tabelas · até 100 linhas por tabela · textos longos são cortados
          </p>
        </div>
      </header>
      <div className="space-y-4">
        {tables.map((table) => (
          <section key={table.name} className="overflow-hidden rounded-panel border border-line cartao">
            <header className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
              <h2 className="font-display text-base font-semibold">{table.name}</h2>
              <p className="text-xs text-muted">
                {table.truncated ? `100 de ${table.count}` : table.count}{" "}
                {table.count === 1 ? "linha" : "linhas"}
              </p>
            </header>
            {table.columns.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted">Sem colunas.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-max border-collapse text-left text-sm">
                  <thead>
                    <tr className="text-xs text-muted">
                      {table.columns.map((column) => (
                        <th key={column} className="whitespace-nowrap px-3 py-2 font-medium">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted" colSpan={table.columns.length}>
                          Vazia
                        </td>
                      </tr>
                    ) : (
                      table.rows.map((row, index) => (
                        <tr key={index} className="border-t border-line/70">
                          {row.map((value, cellIndex) => (
                            <td key={cellIndex} className="max-w-xs truncate px-3 py-2 align-top text-ink">
                              {value || <span className="text-faint">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
