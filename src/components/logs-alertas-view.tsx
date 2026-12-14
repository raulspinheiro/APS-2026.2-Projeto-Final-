// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useMemo, useState } from "react";
import { Download, ScrollText, Search } from "lucide-react";
import { listarLogsAlertas, type LogAlerta } from "@/lib/fpluvia-api";
import { COR_NIVEL, ROTULO_NIVEL } from "@/lib/fpluvia";
import { dataHora } from "@/lib/janelas";
import { cn } from "@/lib/cn";

/**
 * Logs de Alertas Emitidos (só administrador): registro de auditoria de cada alerta — quem emitiu, editou,
 * mudou o status ou excluiu, e quando. As linhas sobrevivem à exclusão do alerta.
 */

const ROTULO_ACAO: Record<LogAlerta["acao"], string> = {
  emitido: "Emitido",
  editado: "Editado",
  status: "Status",
  excluido: "Excluído",
};
const ESTILO_ACAO: Record<LogAlerta["acao"], string> = {
  emitido: "border-brand/50 text-brand",
  editado: "border-line text-ink",
  status: "border-warn/50 text-warn",
  excluido: "border-danger/50 text-danger",
};

type FiltroAcao = "todas" | LogAlerta["acao"];

export function LogsAlertasView() {
  const [logs, setLogs] = useState<LogAlerta[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [acao, setAcao] = useState<FiltroAcao>("todas");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    listarLogsAlertas()
      .then(setLogs)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar os registros"));
  }, []);

  const visiveis = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase("pt-BR");
    return (logs ?? []).filter(
      (l) =>
        (acao === "todas" || l.acao === acao) &&
        (!q || `${l.titulo} ${l.municipio} ${l.autor} ${l.detalhe}`.toLocaleLowerCase("pt-BR").includes(q)),
    );
  }, [logs, acao, busca]);

  const contagem = useMemo(() => {
    const c: Record<FiltroAcao, number> = { todas: 0, emitido: 0, editado: 0, status: 0, excluido: 0 };
    for (const l of logs ?? []) {
      c.todas++;
      c[l.acao]++;
    }
    return c;
  }, [logs]);

  function baixarCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const cab = ["quando", "acao", "id_alerta", "titulo", "municipio", "nivel", "status", "detalhe", "por"];
    const linhas = visiveis.map((l) =>
      [l.quando, l.acao, l.idAlerta ?? "", l.titulo, l.municipio, l.nivel, l.status, l.detalhe, l.autor].map((v) => esc(String(v))).join(","),
    );
    const blob = new Blob([`﻿${cab.join(",")}\n${linhas.join("\n")}\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `logs_alertas_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <ScrollText className="size-6 text-brand" aria-hidden="true" />
            Logs de Alertas Emitidos
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Quem emitiu, editou, mudou o status ou excluiu cada alerta, e quando. Acesso exclusivo do administrador;
            os registros permanecem mesmo depois que o alerta é excluído.
          </p>
        </div>
        <button
          type="button"
          onClick={baixarCsv}
          disabled={!visiveis.length}
          className="inline-flex h-10 items-center gap-1.5 rounded-control border border-line px-3 text-sm hover:border-brand disabled:opacity-50"
        >
          <Download className="size-4" aria-hidden="true" /> Baixar CSV ({visiveis.length})
        </button>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap rounded-control border border-line bg-navy-950/60 p-0.5" role="group" aria-label="Ação">
          {(["todas", "emitido", "editado", "status", "excluido"] as const).map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={acao === a}
              onClick={() => setAcao(a)}
              className={cn(
                "rounded-[0.6rem] px-3 py-1.5 text-xs font-semibold",
                acao === a ? "bg-brand text-navy-950" : "text-muted hover:text-ink",
              )}
            >
              {a === "todas" ? "Todas" : ROTULO_ACAO[a]} <span className="tabular-nums opacity-70">{contagem[a]}</span>
            </button>
          ))}
        </div>
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por título, município, responsável ou detalhe"
            aria-label="Buscar nos registros"
            className="h-10 w-full rounded-control border border-line bg-navy-900 pl-9 pr-3 text-sm"
          />
        </label>
      </div>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!logs && !erro ? <p className="mt-6 text-sm text-muted">Carregando…</p> : null}
      {logs && visiveis.length === 0 ? (
        <p className="mt-4 rounded-panel border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          {logs.length === 0 ? "Nenhuma ação registrada ainda." : "Nenhum registro com estes filtros."}
        </p>
      ) : null}

      {visiveis.length > 0 ? (
        <div className="mt-4 overflow-x-auto rounded-panel border border-line cartao">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="text-xs text-faint">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Quando</th>
                <th className="px-3 py-2.5 font-medium">Ação</th>
                <th className="px-3 py-2.5 font-medium">Alerta</th>
                <th className="px-3 py-2.5 font-medium">Detalhe</th>
                <th className="px-4 py-2.5 font-medium">Por</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <tr key={l.id} className="border-t border-line/50 align-top">
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted">{dataHora(l.quando)}</td>
                  <td className="px-3 py-2.5">
                    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-semibold", ESTILO_ACAO[l.acao])}>
                      {ROTULO_ACAO[l.acao]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="block font-semibold">{l.titulo}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-faint">
                      <span className="size-2 rounded-full" style={{ background: COR_NIVEL[l.nivel] }} aria-hidden="true" />
                      {ROTULO_NIVEL[l.nivel]} · {l.municipio}
                      {l.idAlerta ? ` · nº ${l.idAlerta}` : ""}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted">{l.detalhe}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs">{l.autor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {logs && logs.length >= 1000 ? (
        <p className="mt-2 text-xs text-faint">Mostrando os 1.000 registros mais recentes.</p>
      ) : null}
    </div>
  );
}
