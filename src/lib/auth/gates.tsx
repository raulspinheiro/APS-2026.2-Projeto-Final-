// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Navigate } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn, signOut } from "./client";
import { hasGateSessionMarker } from "./gate-session-marker";
import { resolveSignInGateState } from "./sign-in-gate";
import { useCurrentUser, useCurrentUserState } from "./use-current-user";

const subscribeToNothing = () => () => {};
const noGateSessionOnServer = () => false;

/**
 * Componentes de estado da autenticação: invólucros simples de
 * `useCurrentUserState()`.
 *
 * Com a autenticação ligada, o visitante começa deslogado até se autenticar,
 * inclusive na prévia ao vivo, que faz login de verdade. O usuário compartilhado
 * de desenvolvimento só aparece com a autenticação desligada
 * (`VITE_AUTH_ENABLED=false`, o padrão do modelo original). Enquanto a sessão é
 * conferida, os componentes que dependem de "deslogado" não desenham nada, para
 * não piscar a tela de deslogado ao recarregar a página.
 */

/** Para onde `RedirectToSignIn` manda os visitantes deslogados. Esta rota precisa existir. */
export const SIGN_IN_PATH = "/login";

/** Desenha o conteúdo só quando há um usuário (sessão real, ou o usuário de desenvolvimento com a autenticação desligada). */
export function SignedIn({ children }: { children: ReactNode }) {
  const { user } = useCurrentUserState();
  return user ? <>{children}</> : null;
}

/**
 * Desenha o conteúdo só quando temos CERTEZA de que o visitante está deslogado
 * (`isPending` terminou e não há usuário). Fica escondido enquanto a sessão carrega.
 */
export function SignedOut({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending || user) return null;
  return <>{children}</>;
}

/**
 * Redireciona para a rota de login no próprio navegador (`<Navigate>` do TanStack,
 * NÃO um recarregamento por `window.location`). Uma navegação completa reinicia a
 * aplicação e carrega a sessão de novo, o que parece um segundo "Carregando…" em
 * /login.
 *
 * Proteja as rotas esperando `isPending` terminar (ver `use-current-user`) e só
 * então desenhe este componente.
 */
export function RedirectToSignIn({ to = SIGN_IN_PATH }: { to?: string }) {
  return <Navigate to={to} />;
}

export function SignInGate({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user, isPending } = useCurrentUserState();
  const state = resolveSignInGateState({ isPending, hasUser: user !== null });
  if (state === "pending") return null;
  if (state === "signed_in") return <>{children}</>;
  return <>{fallback ?? <SignInButtons />}</>;
}

export function SignInButtons() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      {GROK_PROVIDERS.map((p) => (
        <button
          key={p.providerId}
          type="button"
          onClick={() => signIn(p.providerId, { callbackURL: "/" })}
          className="w-full cursor-pointer rounded-md border border-neutral-300 px-4 py-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          Continue with {p.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Selo mínimo com a identidade logada e o botão de sair. Pode mudar o visual à
 * vontade. O botão de sair só aparece com a autenticação ligada (o usuário de
 * desenvolvimento não tem de onde sair) e quando a sessão não veio do portão da
 * plataforma de origem: atrás do portão, o próximo pedido loga o visitante de novo, e um botão de
 * sair ali viraria um ciclo sem fim.
 */
export function UserButton() {
  const user = useCurrentUser();
  // Sair pode levar um instante (e pode falhar no site publicado), então o botão
  // mostra que está trabalhando e não pode ser acionado duas vezes.
  const [signingOut, setSigningOut] = useState(false);
  const gateSession = useSyncExternalStore(
    subscribeToNothing,
    hasGateSessionMarker,
    noGateSessionOnServer,
  );
  if (!user) return null;
  const label = user.displayName ?? user.primaryEmail ?? "Account";
  return (
    <div className="flex items-center gap-2">
      {user.profileImageUrl ? (
        <img
          src={user.profileImageUrl}
          alt=""
          className="h-8 w-8 rounded-full object-cover"
        />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-full bg-black/10 text-sm font-medium dark:bg-white/20">
          {label.charAt(0).toUpperCase()}
        </span>
      )}
      <span className="text-sm font-medium">{label}</span>
      {authEnabled && !gateSession && (
        <button
          type="button"
          disabled={signingOut}
          onClick={() => {
            setSigningOut(true);
            // Se der certo, a página muda; se falhar, o botão volta a funcionar para tentar
            // de novo.
            void signOut().catch(() => setSigningOut(false));
          }}
          className="cursor-pointer text-sm underline-offset-4 opacity-70 hover:underline disabled:cursor-wait disabled:no-underline"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      )}
    </div>
  );
}
