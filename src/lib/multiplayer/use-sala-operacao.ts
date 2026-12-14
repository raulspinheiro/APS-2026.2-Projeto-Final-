// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Sala de operação do Mapa de Alertas (P2P): operadores, pesquisadores e administradores veem, em tempo real,
 * o que cada colega está olhando (janela, método, horizonte, previsto/observado e município) e podem "Seguir"
 * a visão de alguém. A visão trafega direto entre os navegadores (WebRTC, lib/multiplayer/p2p.ts); o servidor
 * (routes/api/rtc.ts) só apresenta os pares. Nada crítico passa por aqui: alertas, perfis e previsões ficam no
 * servidor.
 */
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { HORIZONTES, METODOS, type Sigla } from "@/lib/fpluvia";
import { P2PRoom, type PeerInfo } from "@/lib/multiplayer";
import { getBearerToken } from "@/lib/auth/client";

/** O que cada participante está vendo no Mapa de Alertas. */
const esquemaVisao = z.object({
  idJanela: z.number().int(),
  metodo: z.enum(METODOS.map((m) => m.sigla) as [Sigla, ...Sigla[]]),
  h: z.number().int().refine((x) => (HORIZONTES as readonly number[]).includes(x)),
  mostrar: z.enum(["prevista", "observada"]),
  sel: z.number().int().nullable(),
});
export type Visao = z.infer<typeof esquemaVisao>;
const esquemaMensagem = z.object({ tipo: z.literal("visao"), visao: esquemaVisao });

export function useSalaOperacao(opts: {
  sala: string;
  userId: string;
  nome: string;
  habilitado: boolean;
  visao: Visao | null;
}) {
  const { sala, userId, nome, habilitado, visao } = opts;
  // Um id por aba: o mesmo usuário em duas janelas (ou o "dev-user", com o login desligado) não colide.
  const [sufixo] = useState(() => crypto.randomUUID().slice(0, 8));
  const selfId = `${userId}:${sufixo}`;
  const roomRef = useRef<P2PRoom | null>(null);
  const [pares, setPares] = useState<PeerInfo[]>([]);
  const [visoes, setVisoes] = useState<Record<string, Visao>>({}); // peerId → visão
  const [registrado, setRegistrado] = useState(false);

  useEffect(() => {
    if (!habilitado) return;
    const room = new P2PRoom({
      room: sala,
      selfId,
      name: nome,
      onConnected: () => setRegistrado(true), // primeiro poll aceito = entrou na sala
      // No preview ao vivo a sessão vai por token; publicado, o cookie basta e isto devolve {}.
      authHeaders: (): Record<string, string> => {
        const token = getBearerToken();
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
      onPeersChanged: setPares,
      onMessage: (from, data) => {
        const msg = esquemaMensagem.safeParse(data); // veio de outro navegador: valida sempre
        if (msg.success) setVisoes((atual) => ({ ...atual, [from]: msg.data.visao }));
      },
    });
    roomRef.current = room;
    void room.join();
    // Fechar a aba não desmonta o React: o pagehide garante o aviso de saída (o close() usa keepalive).
    const aoSair = () => room.close();
    window.addEventListener("pagehide", aoSair);
    return () => {
      window.removeEventListener("pagehide", aoSair);
      room.close();
      roomRef.current = null;
      setRegistrado(false);
      setPares([]);
      setVisoes({});
    };
  }, [sala, selfId, nome, habilitado]);

  // A minha visão vai pelo canal confiável: na hora em que muda e, de novo, a cada 5 s,
  // para que quem entrou depois a receba sem esperar o próximo clique.
  useEffect(() => {
    if (!habilitado || !visao) return;
    const enviar = () => roomRef.current?.send({ tipo: "visao", visao });
    enviar();
    const t = window.setInterval(enviar, 5_000);
    return () => window.clearInterval(t);
  }, [habilitado, visao]);

  return { pares, visoes, registrado };
}
