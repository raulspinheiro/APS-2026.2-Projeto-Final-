// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { getRequest } from "@tanstack/react-start/server";

/**
 * Isolamento entre apps vizinhos por Fetch-Metadata. **Só no servidor** (sufixo
 * `.server.ts`).
 *
 * O sufixo `.server` é OBRIGATÓRIO: este arquivo importa
 * `@tanstack/react-start/server` (`getRequest` → `AsyncLocalStorage` do Node). Se
 * for importado por um módulo que roda no navegador e no servidor, com um nome sem
 * `.server`, o Vite o envia ao navegador e o app quebra com:
 * `AsyncLocalStorage is not a constructor`.
 *
 * Apps publicados no mesmo domínio da plataforma de origem são "do mesmo site" entre si, mas NÃO CONFIAM uns
 * nos outros, e um cookie de sessão `SameSite=Lax` É enviado em pedidos do mesmo
 * site. Sem esta proteção, um app vizinho malicioso poderia fazer um pedido POR
 * SCRIPT (fetch/XHR/formulário) às funções de servidor deste app e usar o cookie
 * de sessão daqui.
 *
 * Só aceitamos: pedidos da mesma origem (o próprio app), pedidos que não vêm de
 * navegador (SSR ou servidor a servidor, que não enviam `Sec-Fetch-Site`) e
 * navegações GET de página inteira (como chegam o retorno do OAuth e as páginas
 * normais). Todo pedido *por script* de outro site, ou do mesmo site, é recusado.
 * Junto com os cookies `__Host-` e as `trustedOrigins` do Better Auth, isso fecha o
 * ataque entre apps vizinhos. A checagem acontece no ponto único do
 * `authMiddleware` (ver `middleware.ts`).
 *
 * No F-PluvIA, a mesma checagem continua útil: só aceita pedidos
 * por script vindos do próprio site.
 */
export class CrossSiteRequestError extends Error {
  readonly status = 403;
  constructor() {
    super("Forbidden: cross-site request blocked");
    this.name = "CrossSiteRequestError";
  }
}

/** Lança `CrossSiteRequestError` para um pedido por script vindo de outro site ou de um app vizinho. */
export function assertSameSiteRequest(): void {
  const request = getRequest();
  if (!request) return; // sem contexto de pedido (por exemplo, na compilação): nada a proteger
  const h = request.headers;
  const site = h.get("sec-fetch-site");
  // Cliente que não é navegador (sem o cabeçalho), a própria origem do app, ou um
  // acesso direto (barra de endereço ou favorito): tudo permitido.
  if (!site || site === "same-origin" || site === "none") return;
  // Uma navegação GET de página inteira (por exemplo, o redirecionamento de retorno
  // do OAuth) é permitida mesmo vindo de outro site; pedidos por script nunca usam o
  // modo "navigate".
  const dest = h.get("sec-fetch-dest");
  const isTopLevelGet =
    h.get("sec-fetch-mode") === "navigate" &&
    request.method === "GET" &&
    dest !== "object" &&
    dest !== "embed";
  if (isTopLevelGet) return;
  throw new CrossSiteRequestError();
}
