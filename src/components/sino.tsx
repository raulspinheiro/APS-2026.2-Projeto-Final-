// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { contarPainel, listarNotificacoes, marcarLidas, type Notificacao } from "@/lib/fpluvia-api";
import { canalDeAlertas } from "@/lib/canal-alertas";
import { COR_NIVEL, ROTULO_NIVEL } from "@/lib/fpluvia";
import { dataHora } from "@/lib/janelas";
import { cn } from "@/lib/cn";

/**
 * Contadores do topo: avisos não lidos do usuário e alertas em aberto. Atualiza a cada minuto, ao trocar de tela
 * e, como observador do canal de alertas (Observer), na hora em que um alerta muda nesta ou em outra aba.
 */
export function usePainel(chave: string) {
  const [painel, setPainel] = useState<{ naoLidas: number; abertos: number } | null>(null);
  const atualizar = useCallback(() => {
    contarPainel()
      .then(setPainel)
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    atualizar();
    const t = window.setInterval(atualizar, 60_000);
    return () => window.clearInterval(t);
  }, [atualizar, chave]);
  useEffect(() => canalDeAlertas.inscrever(atualizar), [atualizar]);
  return { painel, atualizar };
}

/** Sino de notificações (US07): lista os avisos de alerta do usuário e marca como lidos. */
export function Sino({ naoLidas }: { naoLidas: number }) {
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Notificacao[] | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const carregar = useCallback(() => {
    listarNotificacoes()
      .then(setItens)
      .catch(() => setItens([]));
  }, []);

  // Observador do canal: com a lista aberta, um alerta novo (ou lido em outra aba) aparece na hora.
  useEffect(() => {
    if (!aberto) return;
    return canalDeAlertas.inscrever(carregar);
  }, [aberto, carregar]);

  useEffect(() => {
    if (!aberto) return;
    carregar();
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto, carregar]);

  async function ler(id?: number) {
    await marcarLidas({ data: id ? { id } : {} });
    carregar();
    canalDeAlertas.publicar({ acao: "lidas" }); // os contadores desta e das outras abas se atualizam
  }

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        aria-label={naoLidas ? `Notificações: ${naoLidas} não lidas` : "Notificações"}
        className="relative grid size-11 place-items-center rounded-control border border-line"
      >
        <Bell className="size-5 text-brand" />
        {naoLidas ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-semibold tabular-nums text-paper">
            {naoLidas > 99 ? "99+" : naoLidas}
          </span>
        ) : null}
      </button>

      {aberto ? (
        <div
          role="dialog"
          aria-label="Notificações"
          className="absolute right-0 top-12 z-50 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-panel border border-line cartao shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notificações</p>
            {itens?.some((i) => !i.lida) ? (
              <button type="button" onClick={() => void ler()} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
                <CheckCheck className="size-3.5" aria-hidden="true" /> Marcar todas como lidas
              </button>
            ) : null}
          </div>
          {itens === null ? <p className="px-4 py-6 text-center text-sm text-muted">Carregando…</p> : null}
          {itens && itens.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Nenhum aviso. Você recebe avisos dos alertas do seu município (ou de toda a RMF), conforme o seu perfil.
            </p>
          ) : null}
          {itens && itens.length > 0 ? (
            <ul className="max-h-96 divide-y divide-line/60 overflow-y-auto">
              {itens.map((n) => (
                <li key={n.id}>
                  <Link
                    to="/alertas"
                    onClick={() => {
                      if (!n.lida) void ler(n.id);
                      setAberto(false);
                    }}
                    className={cn("flex gap-3 px-4 py-3 hover:bg-navy-950/60", !n.lida && "bg-brand/5")}
                  >
                    <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: COR_NIVEL[n.nivel] }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm", n.lida ? "text-muted" : "font-semibold text-ink")}>{n.titulo}</span>
                      <span className="block text-xs text-faint">
                        {ROTULO_NIVEL[n.nivel]} · {n.municipio} · {dataHora(n.criadoEm)}
                        {n.status === "encerrado" || n.status === "arquivado" ? " · encerrado" : ""}
                      </span>
                    </span>
                    {!n.lida ? <span className="sr-only">não lida</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="border-t border-line px-4 py-2 text-right">
            <Link to="/alertas" onClick={() => setAberto(false)} className="text-xs text-brand hover:underline">
              Ver todos os alertas
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
