// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { genericOAuthClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { runPreSignInSignOut, runSignOut } from "../../../scripts/sign-out-plan.mjs";
import { GROK_PROVIDERS } from "./providers";

/**
 * Cliente do Better Auth para esta aplicação React (lado do navegador).
 *
 * Conversa com o Better Auth PRÓPRIO deste app, na mesma origem, em `/api/auth/*`.
 * Na prévia ao vivo da plataforma de origem, o app roda num iframe com cookies PARTICIONADOS; por
 * isso, depois do login pela janela pop-up, ele não consegue ler o cookie de sessão
 * e se autentica com um token "bearer" (capturado do pop-up, ver `signIn`). O gancho
 * `onRequest` anexa esse token quando ele existe; no site publicado (autenticação
 * por cookie) nenhum token é guardado, então nada muda.
 *
 * Para sair, chame `signOut()` deste arquivo, NÃO `authClient.signOut()`: a chamada
 * direta deixa o token bearer guardado, o `onRequest` continua anexando-o e o
 * visitante continua logado.
 */
export const authClient = createAuthClient({
  plugins: [genericOAuthClient()],
  fetchOptions: {
    onRequest(ctx) {
      const token = getBearerToken();
      if (token) ctx.headers.set("Authorization", `Bearer ${token}`);
      return ctx;
    },
  },
});

/**
 * Verdadeiro quando a interface de login deve aparecer, isto é, sempre que
 * `VITE_AUTH_ENABLED` não for `"false"`. O modelo original vinha com `"false"`
 * (em `.grok/app-env.json`), o que liga o usuário de desenvolvimento (ver
 * `use-current-user`); sem essa chave, o login é real na prévia (cliente de prévia
 * embutido) e no site publicado.
 */
export const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== "false";

/**
 * Login com Google direto (cliente OAuth do próprio projeto no Google Auth Platform, fora da plataforma de origem).
 * O botão aparece sempre, como na versão original; só some com VITE_GOOGLE_LOGIN=false. O servidor precisa de
 * GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET; sem eles, o clique mostra um aviso em vez de quebrar.
 */
export const googleDiretoHabilitado = import.meta.env.VITE_GOOGLE_LOGIN !== "false";

export async function signInGoogleDireto(callbackURL = "/"): Promise<void> {
  if (getBearerToken()) setBearerToken(null);
  const { data, error } = await authClient.signIn.social({
    provider: "google",
    callbackURL,
    errorCallbackURL: "/",
  });
  if (error) {
    // Better Auth responde 404 (PROVIDER_NOT_FOUND) quando o provedor google não foi registrado no servidor.
    if (error.status === 404 || /provider not found/i.test(error.message ?? "")) {
      throw new Error(
        "O login com Google ainda não está configurado neste servidor. Use e-mail e senha ou peça ao administrador.",
      );
    }
    throw new Error(error.message ?? "Não foi possível entrar com o Google.");
  }
  if (data?.url) window.location.href = data.url;
}

/** Os provedores externos que ganham botão de login. */
export { GROK_PROVIDERS };

// ── Token bearer da prévia ao vivo ───────────────────────────────────────────
// O iframe da prévia tem cookies particionados, então guardamos o token bearer
// da sessão no sessionStorage e o anexamos a cada pedido ao Better Auth (e às
// funções de servidor, via `@/lib/auth/middleware`). Fica vazio em todo lugar,
// exceto na prévia depois de um login pelo pop-up; fora dela, o caminho por
// cookie não é tocado.
const BEARER_KEY = "grok-auth.bearer-token";

/** O token bearer da prévia guardado, ou null. */
export function getBearerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(BEARER_KEY);
  } catch {
    return null;
  }
}

function setBearerToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.sessionStorage.setItem(BEARER_KEY, token);
    else window.sessionStorage.removeItem(BEARER_KEY);
  } catch {
    /* storage unavailable — ignore */
  }
}

/**
 * A prévia ao vivo roda este app dentro de um iframe num endereço
 * `*.<domínio-de-prévia>`, onde redirecionar a página inteira para o intermediário de
 * login não funciona. Por isso, lá o login usa um pop-up; em todo o resto, um
 * redirecionamento normal.
 */
function inLivePreview(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.hostname.endsWith(".grok-sandbox.com")
  );
}

/** Mensagem que o pop-up envia de volta à janela que o abriu quando o login termina. */
type PopupMessage = { source: "grok-auth-popup"; token: string | null; error?: string };

/**
 * Inicia o login com um provedor externo (`providerId` de `GROK_PROVIDERS`),
 * passando pelo intermediário de login da plataforma de origem.
 *
 * - **Prévia ao vivo** (iframe em `*.<domínio-de-prévia>`): abre um POP-UP em
 *   `/auth/popup`, servido pelo plugin do Vite do modelo (ver `vite.config.ts` e
 *   `popup.server.ts`). Ele redireciona (302) para o login do intermediário ou do
 *   provedor, sem a moldura do app, e, na volta, devolve o token bearer da sessão.
 *   Guardamos o token e atualizamos a sessão, sem levar o iframe até o
 *   intermediário.
 * - **Site publicado** (e uso local fora de iframe): redirecionamento normal da
 *   página inteira para o intermediário.
 *
 * Nos dois casos, a sessão local existente é apagada PRIMEIRO, para que trocar de
 * provedor troque mesmo de identidade.
 */
export async function signIn(
  providerId: string,
  opts: { callbackURL?: string; errorCallbackURL?: string } = {},
): Promise<void> {
  const callbackURL = opts.callbackURL ?? "/";
  const errorCallbackURL = opts.errorCallbackURL ?? "/";

  // Abre o pop-up de forma SÍNCRONA, no próprio clique, antes de qualquer await
  // (inclusive o signOut). Esperar antes faz alguns navegadores perderem a
  // permissão do gesto do usuário quando quem abre é um iframe de prévia de outra
  // origem.
  const popup = inLivePreview() ? openSignInPopup(providerId) : null;

  // Apaga a sessão anterior para que trocar de provedor troque mesmo de identidade.
  // Tem limite de tempo porque o pop-up já está aberto e um pedido que nunca termina
  // o deixaria travado. O limite depende do ambiente: só o servidor encerra uma
  // sessão do site publicado, e cortar em 1,5 s, como na prévia, iniciaria o OAuth
  // com a sessão antiga ainda valendo.
  await runPreSignInSignOut({
    livePreview: inLivePreview(),
    hasBearer: Boolean(getBearerToken()),
    requestSignOut: () => authClient.signOut(),
    clearToken: () => setBearerToken(null),
  });

  if (inLivePreview()) {
    if (!popup) throw new Error("Pop-up blocked — allow pop-ups for sign-in");
    const token = await waitForPopupToken(popup);
    if (!token) throw new Error("Sign-in was cancelled or failed");
    setBearerToken(token);
    // Atualiza o estado da sessão no navegador com o bearer anexado (onRequest).
    // Evita recarregar o iframe inteiro quando já estamos na página de destino: esse
    // recarregamento causava a sensação de "ainda carregando depois que o pop-up
    // fechou".
    try {
      await authClient.getSession();
    } catch {
      /* o estado da sessão se recupera na próxima busca do useSession */
    }
    if (typeof window !== "undefined") {
      const dest = new URL(callbackURL, window.location.origin);
      const here = window.location;
      if (dest.origin !== here.origin || dest.pathname !== here.pathname || dest.search !== here.search) {
        window.location.href = callbackURL;
      }
    }
    return;
  }

  const { data, error } = await authClient.signIn.oauth2({
    providerId,
    callbackURL,
    errorCallbackURL,
  });
  if (error) throw new Error(error.message ?? "Sign-in failed");
  if (data?.url) window.location.href = data.url;
}

/**
 * Abre `/auth/popup` numa nova janela. Precisa rodar de forma síncrona dentro do
 * tratamento do clique (nenhum await antes). O endereço é servido pelo plugin do
 * Vite do modelo (`authPopupPlugin`, no vite.config.ts), NÃO por uma rota React.
 *
 * Abre direto o endereço real (e não about:blank seguido de troca de endereço). A
 * partir de um iframe de outra origem, o truque do about:blank costuma falhar no
 * primeiro clique, e a janela acaba mostrando a moldura do app.
 */
function openSignInPopup(providerId: string): Window | null {
  const origin = window.location.origin;
  const url = `${origin}/auth/popup?providerId=${encodeURIComponent(providerId)}`;
  // Um nome único por tentativa, para não reaproveitar uma tentativa anterior
  // presa na aplicação.
  const name = `grok-signin-${Date.now()}`;
  return window.open(url, name, "popup,width=500,height=650");
}

/**
 * Espera a página final do pop-up enviar (postMessage) o token bearer da sessão,
 * ou o usuário fechar o pop-up.
 */
function waitForPopupToken(popup: Window): Promise<string | null> {
  return new Promise((resolve) => {
    const origin = window.location.origin;
    let settled = false;
    let closeTimer: number | undefined;
    const settle = (token: string | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(token);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return;
      const data = event.data as PopupMessage | undefined;
      if (!data || data.source !== "grok-auth-popup") return;
      settle(data.token ?? null);
    };
    // Plano B para quando o usuário fecha o pop-up. O tempo de tolerância deixa o
    // postMessage da página final chegar antes do aviso de `popup.closed`.
    const pollTimer = window.setInterval(() => {
      if (!popup.closed) return;
      window.clearInterval(pollTimer);
      closeTimer = window.setTimeout(() => settle(null), 400);
    }, 300);
    function cleanup() {
      window.clearInterval(pollTimer);
      if (closeTimer !== undefined) window.clearTimeout(closeTimer);
      window.removeEventListener("message", onMessage);
    }
    window.addEventListener("message", onMessage);
  });
}

/**
 * Encerra a sessão local DESTE app, apaga o token da prévia e redireciona.
 *
 * Use esta função, nunca `authClient.signOut()`; ver a nota sobre `authClient`.
 * A ordem dos passos fica em `scripts/sign-out-plan.mjs`, para poder ser testada.
 *
 * **No site publicado, rejeita se o servidor não confirmar.** Lá a sessão é um
 * cookie HttpOnly que só o servidor apaga, então redirecionar mesmo assim
 * anunciaria uma saída que não aconteceu. O `<UserButton />` já trata isso; um
 * botão feito à mão precisa capturar o erro e deixar o visitante tentar de novo.
 * Na prévia ao vivo, apagar o lado local basta, então a função sempre resolve.
 */
export async function signOut(redirectTo = "/"): Promise<void> {
  await runSignOut({
    livePreview: inLivePreview(),
    hasBearer: Boolean(getBearerToken()),
    // O Better Auth resolve com `{ error }` em vez de rejeitar, então transformamos
    // uma resposta de falha em rejeição para a sequência agir.
    requestSignOut: async () => {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message ?? "Sign-out failed");
    },
    clearToken: () => setBearerToken(null),
    redirect: () => {
      window.location.href = redirectTo;
    },
  });
}
