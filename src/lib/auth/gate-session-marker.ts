// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Marcador, legível pelo navegador, das sessões criadas pelo "portão" da plataforma de origem
 * (sessões de login automático, sem clique, criadas por `gate-session.server.ts`).
 * Sair de uma sessão do portão não adianta, porque o próximo pedido a recria a
 * partir de `x-grok-identity`; por isso o `UserButton` usa este marcador para
 * esconder o botão de sair. Tem o prefixo `__Host-` como os outros cookies de
 * autenticação: o navegador recusa um cookie `__Host-` com `Domain`, então outro
 * app publicado no mesmo domínio, não confiável, não consegue plantar uma cópia no domínio pai
 * que a limpeza local nunca conseguiria expirar. Seguro no navegador: não importa
 * nada do servidor.
 */
export const GATE_SESSION_MARKER_COOKIE = "__Host-grok_gate_session";

export function hasGateSessionMarker(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((pair) => pair.trim().startsWith(`${GATE_SESSION_MARKER_COOKIE}=`));
}
