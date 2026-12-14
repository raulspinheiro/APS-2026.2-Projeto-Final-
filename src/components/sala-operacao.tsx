// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

// components/sala-operacao.tsx — proposta: painel da sala de operação no Mapa de Alertas
import { Users } from "lucide-react";
import type { MunicipioMapa } from "@/lib/fpluvia-api";
import type { PeerInfo } from "@/lib/multiplayer";
import type { Visao } from "@/lib/multiplayer/use-sala-operacao";

/** Lista quem está na sala, o que cada um vê e a latência medida no canal direto. "Seguir" adota a visão do colega. */
export function SalaOperacao({
  pares,
  visoes,
  registrado,
  municipios,
  onSeguir,
}: {
  pares: PeerInfo[];
  visoes: Record<string, Visao>;
  registrado: boolean;
  municipios: MunicipioMapa[];
  onSeguir: (v: Visao) => void;
}) {
  const conectados = pares.filter((p) => p.connectionState === "connected");
  return (
    <section className="rounded-panel border border-line cartao p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Users className="size-4 text-brand" aria-hidden="true" />
        Sala de operação
      </h2>
      <p className="mt-1 text-xs text-muted">
        {registrado
          ? `${conectados.length} colega(s) conectado(s) direto, sem passar pelo servidor`
          : "Entrando na sala…"}
      </p>
      {conectados.length > 0 ? (
        <ul className="mt-2 space-y-1.5 text-xs">
          {conectados.map((p) => {
            const v = visoes[p.id];
            const mun = municipios.find((m) => m.id === v?.sel)?.nome ?? "toda a RMF";
            return (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-semibold">{p.name || "Colega"}</span>
                  {v ? ` · ${mun} · ${v.metodo} · +${v.h} min` : " · aguardando a visão"}
                  {p.rttMs !== null ? <span className="text-faint"> · {p.rttMs} ms</span> : null}
                </span>
                {v ? (
                  <button type="button" onClick={() => onSeguir(v)} className="font-semibold text-brand">
                    Seguir
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
