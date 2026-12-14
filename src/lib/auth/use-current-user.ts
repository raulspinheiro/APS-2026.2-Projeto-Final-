// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useMemo } from "react";
import { authClient, authEnabled } from "./client";

/** Formato padronizado do usuário usado no app inteiro, com a autenticação ligada ou desligada. */
export type AppUser = {
  id: string;
  displayName: string | null;
  primaryEmail: string | null;
  profileImageUrl: string | null;
  /** Verdadeiro quando este é o usuário de reserva de desenvolvimento (autenticação não configurada). */
  isDevFallback: boolean;
};

/**
 * Usuário de reserva fixo, usado SÓ com a autenticação desligada
 * (`VITE_AUTH_ENABLED=false`, padrão do modelo). Com a autenticação ligada, a prévia
 * faz login de verdade pelo cliente de prévia embutido. O id dele é `"dev-user"`, o
 * MESMO que `verify.server.ts` devolve no servidor, para que os registros por
 * usuário gravados nesse modo tenham um dono só.
 */
export const DEV_USER: AppUser = {
  id: "dev-user",
  displayName: "Dev User",
  primaryEmail: "dev@example.com",
  profileImageUrl: null,
  isDevFallback: true,
};

/** Resultado de `useCurrentUserState()`: o usuário e o indicador de sessão carregando. */
export type CurrentUserState = {
  /** O usuário: `null` TANTO enquanto a sessão carrega QUANTO quando está deslogado. */
  user: AppUser | null;
  /** Verdadeiro enquanto a sessão ainda está sendo conferida; não trate `user: null` como deslogado ainda. */
  isPending: boolean;
};

const DEV_STATE: CurrentUserState = { user: DEV_USER, isPending: false };

/**
 * Usuário atual e estado de carregamento. Mesmo comportamento na prévia e no site
 * publicado:
 *   - Autenticação ligada → o usuário logado de verdade; `user` é `null` enquanto a
 *     sessão é conferida (`isPending: true`) e quando está deslogado
 *     (`isPending: false`). A sessão vem do `useSession()` do Better Auth →
 *     `/api/auth/get-session` (cookie no site publicado; bearer na prévia).
 *   - Autenticação desligada (`VITE_AUTH_ENABLED=false`) → `DEV_USER`, nunca
 *     carregando.
 *
 * Para proteger uma rota, espere `isPending` terminar antes de agir sobre `user`.
 * Redirecionar só porque `user` é `null` mandaria o visitante logado para o login a
 * cada recarregamento da página:
 *
 *   import { RedirectToSignIn } from "@/lib/auth/gates";
 *   const { user, isPending } = useCurrentUserState();
 *   if (isPending) return null;              // ainda conferindo: não redirecionar
 *   if (!user) return <RedirectToSignIn />;  // com certeza deslogado
 *
 * `authEnabled` é uma constante do módulo, fixada ao carregar, então a chamada
 * condicional do gancho mantém a mesma ordem de ganchos em toda renderização do
 * componente.
 */
export function useCurrentUserState(): CurrentUserState {
  if (!authEnabled) return DEV_STATE;
  // eslint-disable-next-line react-hooks/rules-of-hooks -- authEnabled não muda durante a vida do app
  return useSessionUserState();
}

function useSessionUserState(): CurrentUserState {
  const { data, isPending } = authClient.useSession();
  const id = data?.user.id;
  const displayName = data?.user.name ?? null;
  const primaryEmail = data?.user.email ?? null;
  const profileImageUrl = data?.user.image ?? null;
  const user = useMemo<AppUser | null>(
    () => (id ? { id, displayName, primaryEmail, profileImageUrl, isDevFallback: false } : null),
    [id, displayName, primaryEmail, profileImageUrl],
  );
  return useMemo(() => ({ user, isPending }), [user, isPending]);
}

/**
 * Atalho para `useCurrentUserState().user`, para exibição (por exemplo,
 * `user?.displayName ?? "Visitante"`). ATENÇÃO: `null` quer dizer *carregando OU
 * deslogado*; para redirecionar ou proteger rotas, use `useCurrentUserState()` e
 * confira `isPending`.
 */
export function useCurrentUser(): AppUser | null {
  return useCurrentUserState().user;
}
