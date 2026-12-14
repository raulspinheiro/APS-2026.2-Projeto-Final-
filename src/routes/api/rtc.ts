// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Servidor de sinalização da sala de operação (P2P do Mapa de Alertas). Só apresenta os pares: guarda quem está
 * na sala e repassa oferta, resposta e candidatos ICE; a visão de cada um trafega direto entre os navegadores.
 *
 * Versão em memória, para demonstração: serve com um único processo (desenvolvimento ou um servidor só). Em
 * hospedagem com várias instâncias, salas e sinais precisam ir para o Postgres (duas tabelas numa migração nova).
 */
import { createFileRoute } from "@tanstack/react-router";
import { assertSameSiteRequest } from "@/lib/auth/isolation.server";
import { requireUserId } from "@/lib/auth/verify.server";
import { requireActive } from "@/lib/profile-api";
import type { Role } from "@/lib/domain";
import type { RtcPollResponse, SignalKind } from "@/lib/multiplayer";

const PAPEIS_DA_SALA: Role[] = ["operador", "pesquisador", "administrador"];
const TTL_PAR_MS = 8_000;
const VIDA_SINAL_MS = 60_000;

type Sinal = { id: number; from: string; to: string; kind: SignalKind; payload: unknown; em: number };
type Sala = { pares: Map<string, { nome: string; visto: number }>; sinais: Sinal[] };
const salas = new Map<string, Sala>();
let seq = Date.now(); // começa no relógio: após um reinício, nenhum cursor antigo fica à frente

function sala(nome: string): Sala {
  let s = salas.get(nome);
  if (!s) salas.set(nome, (s = { pares: new Map(), sinais: [] }));
  return s;
}

/** Sessão válida, perfil ativo da sala e um id de par que pertence ao próprio usuário. */
async function autorizar(par: string | null | undefined): Promise<Response | null> {
  try {
    assertSameSiteRequest();
    const userId = await requireUserId();
    const perfil = await requireActive(userId);
    if (!PAPEIS_DA_SALA.includes(perfil.role)) return new Response("perfil sem acesso", { status: 403 });
    if (!par?.startsWith(`${userId}:`)) return new Response("par inválido", { status: 403 });
    return null;
  } catch {
    return new Response("não autenticado", { status: 401 });
  }
}

export const Route = createFileRoute("/api/rtc")({
  server: {
    handlers: {
      // Poll: o primeiro É a entrada. Registra o par e devolve a lista e os sinais novos para ele.
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const par = url.searchParams.get("peer");
        const negado = await autorizar(par);
        if (negado) return negado;
        const agora = Date.now();
        const s = sala(url.searchParams.get("room") ?? "");
        s.pares.set(par!, { nome: url.searchParams.get("name") ?? "", visto: agora });
        for (const [id, p] of s.pares) if (agora - p.visto > TTL_PAR_MS) s.pares.delete(id); // sumiu sem avisar
        s.sinais = s.sinais.filter((g) => agora - g.em < VIDA_SINAL_MS);
        const since = Number(url.searchParams.get("since") ?? 0);
        const corpo: RtcPollResponse = {
          peers: [...s.pares].map(([id, p]) => ({ id, name: p.nome })),
          signals: s.sinais
            .filter((g) => g.to === par && g.id > since)
            .map(({ id, from, kind, payload }) => ({ id, from, kind, payload })),
        };
        return Response.json(corpo);
      },
      // Escrita: "signal" (repassa oferta, resposta ou candidato) ou "leave" (sai da sala).
      POST: async ({ request }) => {
        const b = (await request.json()) as {
          op: "signal" | "leave";
          room: string;
          peer?: string;
          from?: string;
          to?: string;
          kind?: SignalKind;
          payload?: unknown;
        };
        const quem = b.op === "leave" ? b.peer : b.from;
        const negado = await autorizar(quem);
        if (negado) return negado;
        const s = sala(b.room);
        if (b.op === "leave") s.pares.delete(quem!);
        else if (b.to && b.kind) {
          s.sinais.push({ id: ++seq, from: quem!, to: b.to, kind: b.kind, payload: b.payload, em: Date.now() });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
