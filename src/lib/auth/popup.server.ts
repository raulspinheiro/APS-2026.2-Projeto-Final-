// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Pop-up de login da prévia ao vivo da plataforma de origem. Só no servidor (NUNCA importe no
 * navegador).
 *
 * A prévia roda o app num iframe particionado, então o OAuth precisa acontecer numa
 * janela pop-up de primeiro nível (cookies do próprio site). Este tratador é a
 * página INTEIRA do pop-up, sem a moldura React:
 *
 *   Fase 1 (`?providerId=…`): inicia o OAuth no servidor e redireciona (302) direto
 *     para o login do intermediário ou do provedor. O pop-up nunca desenha o app.
 *   Fase 2 (`?done=1`): depois da ida e volta pelo intermediário, gera uma página
 *     HTML mínima que envia o token de sessão à janela que abriu o pop-up e fecha.
 *     Sem carregar a aplicação nem chamar funções de servidor.
 *
 * Ligado automaticamente pelo plugin `authPopupPlugin` do Vite (em
 * `vite.config.ts`) durante o `npm run dev` da prévia. NÃO crie
 * `src/routes/auth/popup.tsx`: uma rota React aqui desenharia o app inteiro dentro
 * do pop-up. Quem abre o pop-up está em `client.ts` (`signIn` → `openSignInPopup`).
 */
import { auth, SESSION_TOKEN_COOKIE } from "./server";

/** Formato da mensagem que o pop-up envia a quem o abriu (precisa bater com `client.ts`). */
type PopupMessage = {
  source: "grok-auth-popup";
  token: string | null;
  error?: string;
};

/**
 * Trata `GET /auth/popup`. Chamado pelo plugin `authPopupPlugin` do Vite
 * (desenvolvimento e prévia ao vivo). Não reexporte isto a partir de uma rota React.
 */
export async function handleAuthPopupRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const done = url.searchParams.get("done") === "1";

  if (done) {
    const errored = url.searchParams.has("error");
    const token = errored ? null : readCookie(request, SESSION_TOKEN_COOKIE);
    const message: PopupMessage = {
      source: "grok-auth-popup",
      token,
      ...(errored ? { error: url.searchParams.get("error") ?? "sign_in_failed" } : {}),
    };
    return new Response(completionHtml(message), {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        // Nunca guardar em cache uma página que contém um token de sessão.
        "cache-control": "no-store",
      },
    });
  }

  const providerId = url.searchParams.get("providerId")?.trim();
  if (!providerId) {
    return new Response("Missing providerId", {
      status: 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  // O retorno fica no próprio site para o cookie de sessão cair NESTE pop-up.
  const back = `${url.origin}/auth/popup?done=1`;
  try {
    const apiRes = await auth.api.signInWithOAuth2({
      body: {
        providerId,
        callbackURL: back,
        errorCallbackURL: `${back}&error=1`,
      },
      // Repassa o endereço da prévia para o Better Auth calcular o baseURL e o
      // redirect_uri certos para a origem dinâmica da prévia (`*.<domínio-de-prévia>`).
      headers: request.headers,
      asResponse: true,
    });

    if (!apiRes.ok) {
      const detail = await apiRes.text().catch(() => "");
      return completionResponse({
        source: "grok-auth-popup",
        token: null,
        error: detail || `oauth_init_failed_${apiRes.status}`,
      });
    }

    const body = (await apiRes.json().catch(() => null)) as {
      url?: string;
    } | null;
    const location = body?.url;
    if (!location) {
      return completionResponse({
        source: "grok-auth-popup",
        token: null,
        error: "oauth_init_missing_url",
      });
    }

    // Redireciona (302) para o intermediário, que segue sozinho para o Google ou o X.
    // Repassa os Set-Cookie (estado do OAuth e PKCE) para o retorno poder terminar
    // neste pop-up.
    const headers = new Headers({ location, "cache-control": "no-store" });
    for (const cookie of apiRes.headers.getSetCookie()) {
      headers.append("set-cookie", cookie);
    }
    return new Response(null, { status: 302, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "oauth_init_threw";
    return completionResponse({
      source: "grok-auth-popup",
      token: null,
      error: message,
    });
  }
}

function completionResponse(message: PopupMessage): Response {
  return new Response(completionHtml(message), {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** HTML mínimo: envia o token por postMessage a quem abriu o pop-up e fecha. Sem React. */
function completionHtml(message: PopupMessage): string {
  // JSON é seguro dentro de um bloco <script type="application/json">; o script
  // embutido só o lê. Evita os problemas de escapar texto dentro de código JS.
  const payload = JSON.stringify(message).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Signing in…</title>
<style>
  html,body{margin:0;min-height:100%;background:#0b0b0c;color:#a1a1aa;
    font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
  main{min-height:100vh;display:grid;place-items:center;padding:1.5rem;text-align:center}
</style>
</head>
<body>
<main><p>Signing you in…</p></main>
<script type="application/json" id="grok-auth-popup-msg">${payload}</script>
<script>
(function () {
  var el = document.getElementById("grok-auth-popup-msg");
  var msg = { source: "grok-auth-popup", token: null };
  try { if (el && el.textContent) msg = JSON.parse(el.textContent); } catch (e) {}
  try {
    if (window.opener) window.opener.postMessage(msg, window.location.origin);
  } catch (e) {}
  try { window.close(); } catch (e) {}
})();
</script>
</body>
</html>`;
}

/** Lê o valor de um cookie do pedido (aceita `=` dentro do valor). */
function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    const raw = trimmed.slice(eq + 1);
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}
