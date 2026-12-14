// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { getRequest } from "@tanstack/react-start/server";
import { gateIdentityEnabled } from "./gate-identity.server";
import { auth, authConfigured } from "./server";

/**
 * Conferência da sessão no servidor. Só no servidor.
 *
 * Como este app roda o PRÓPRIO Better Auth na mesma origem, em `/api/auth/*`, o
 * cookie de sessão vai junto em todo pedido ao app, inclusive nas funções de
 * servidor E nos carregamentos do SSR. Então descobrimos o usuário direto pelos
 * cookies do pedido, com `auth.api.getSession` (sem JWT gerado no navegador). Nunca
 * confie num id de usuário enviado pelo navegador; só no resultado desta conferência.
 */

/** Verdadeiro quando há um banco de dados de verdade configurado no servidor. */
const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());

/** Reexportado para quem chama poder decidir com base nele sem importar `server.ts`. */
export { authConfigured };

if (databaseConfigured && !authConfigured) {
  console.error(
    "[auth] DATABASE_URL is set but auth is disabled (VITE_AUTH_ENABLED=false) " +
      "— requireUserId() will reject every request (fail closed) rather than " +
      "share one dev user on a real database.",
  );
}

/** Id do usuário de reserva de desenvolvimento, usado só com a autenticação desligada (VITE_AUTH_ENABLED=false). */
export const DEV_USER_ID = "dev-user";

/**
 * Lançado por `requireUserId` quando quem chama não tem sessão válida. Leva
 * `status: 401`; a mensagem é um contrato fixo: no navegador, compare
 * `err.message === "Unauthorized"` para mandar o visitante ao login.
 */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

export type VerifiedUser = { id: string; email: string | null };

/**
 * Descobre o usuário logado a partir do pedido atual, ou devolve `null` quando a
 * autenticação não está configurada ou ninguém está logado. Pode ser chamado em
 * funções de servidor e em carregamentos do SSR.
 *
 * `bearerToken` serve à PRÉVIA AO VIVO da plataforma de origem: o app roda num iframe particionado,
 * cujos cookies não chegam ao servidor, então o `authMiddleware` repassa a sessão
 * como token bearer, que apresentamos como `Authorization: Bearer …` (o plugin
 * `bearer` o resolve). No site publicado nenhum token é passado e o cookie é usado.
 */
export async function getSessionUser(
  bearerToken?: string,
): Promise<VerifiedUser | null> {
  if (!authConfigured && !gateIdentityEnabled()) return null;
  const request = getRequest();
  if (!request) return null;
  let headers = request.headers;
  if (bearerToken) {
    headers = new Headers(request.headers);
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;
  return { id: session.user.id, email: session.user.email ?? null };
}

/**
 * Descobre o id do usuário atual para uma função de servidor, ou lança erro quando
 * não há autorização. Prefira o `authMiddleware` (`./middleware`), que chama esta
 * função por você.
 * - Autenticação ligada → o id verificado do usuário da sessão; lança
 *   `UnauthorizedError` quando está deslogado. Funciona também na prévia da plataforma de origem
 *   (login real pelo cliente de prévia embutido).
 * - Autenticação desligada (`VITE_AUTH_ENABLED=false`) e `DATABASE_URL` definido →
 *   lança erro (por segurança): um único usuário de desenvolvimento num banco de
 *   verdade deixaria qualquer visitante ler e gravar os dados de todos.
 * - Autenticação desligada e nenhum banco → o id do usuário de desenvolvimento.
 */
export async function requireUserId(bearerToken?: string): Promise<string> {
  if (!authConfigured && !gateIdentityEnabled()) {
    if (databaseConfigured) {
      throw new Error(
        "Auth is disabled (VITE_AUTH_ENABLED=false) but DATABASE_URL is set — " +
          "refusing to fall back to the shared dev user against a real database.",
      );
    }
    return DEV_USER_ID;
  }
  const user = await getSessionUser(bearerToken);
  if (!user) throw new UnauthorizedError();
  return user.id;
}
