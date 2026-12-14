// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createMiddleware } from "@tanstack/react-start";

/**
 * Middleware de autenticação das funções de servidor: o jeito padrão de obter o id
 * verificado de quem chama. No site publicado, o cookie de sessão é da mesma origem
 * e vai junto automaticamente. Na prévia ao vivo, o navegador também repassa o
 * token bearer (cookies particionados) pelo gancho `.client` abaixo; quem chama a
 * função não precisa fazer nada.
 *
 *   import { createServerFn } from "@tanstack/react-start";
 *   import { getSql } from "@/lib/db";
 *   import { authMiddleware } from "@/lib/auth/middleware";
 *
 *   export const listTodos = createServerFn({ method: "GET" })
 *     .middleware([authMiddleware])
 *     .handler(async ({ context }) => {
 *       const sql = await getSql();
 *       return sql`select * from todos where user_id = ${context.userId}`;
 *     });
 *
 * Deslogado com a autenticação ligada (inclusive na prévia) → lança
 * `UnauthorizedError` (ver `verify.server.ts`). Com a autenticação desligada
 * (`VITE_AUTH_ENABLED=false`, padrão do modelo original), devolve o usuário de
 * desenvolvimento, mas lança erro se `DATABASE_URL` também estiver definido; um
 * app sem login não deve usar este middleware. Com a autenticação ligada, use-o em
 * toda função de servidor que mexe em dados por usuário e filtre toda consulta por
 * `context.userId`.
 */
export const authMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    // Prévia ao vivo (iframe particionado): a sessão vai num token bearer, não num
    // cookie, então o repassamos ao servidor. No site publicado o valor é null
    // (autenticação por cookie), e isto não faz nada.
    const { getBearerToken } = await import("./client");
    return next({ sendContext: { bearerToken: getBearerToken() ?? undefined } });
  })
  .server(async ({ next, context }) => {
    // SÓ importe módulos `*.server` aqui. Este arquivo roda no navegador e no servidor
    // (o gancho do bearer roda no navegador). O antigo `./isolation` foi renomeado para
    // `isolation.server.ts`; mantenha este import igual, para o `tsc` o encontrar e
    // para o Vite não enviar `@tanstack/react-start/server` ao navegador.
    const { assertSameSiteRequest } = await import("./isolation.server");
    const { requireUserId } = await import("./verify.server");
    // Reject scripted cross-site/sibling requests before touching per-user data.
    assertSameSiteRequest();
    const userId = await requireUserId(context.bearerToken);
    return next({ context: { userId } });
  });
