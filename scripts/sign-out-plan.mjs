// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

// @ts-check
/**
 * A sequência de logout usada por `src/lib/auth/client.ts`, mantida aqui como módulo
 * puro para que os efeitos possam ser testados (`node --test` só cobre
 * `scripts/`), a mesma divisão que `migration-plan.mjs` usa para os dois aplicadores.
 *
 * Os dois ambientes autenticam de formas diferentes, então precisam de respostas
 * diferentes para "o servidor não respondeu":
 *
 * - **Preview ao vivo** — um iframe particionado sem cookie de sessão legível;
 *   a sessão viaja no token bearer em `sessionStorage`. Descartar esse token
 *   É estar desconectado, então a chamada ao servidor é melhor esforço e uma requisição
 *   travada nunca pode deixar o botão preso. É aqui que o travamento de fato acontece.
 * - **Publicado** — a sessão viaja num cookie HttpOnly `__Host-` que o JS
 *   não consegue apagar. SÓ uma resposta de logout concluída o limpa, e
 *   `server.ts` liga `session.cookieCache` (maxAge 300), então `/get-session`
 *   continuaria respondendo a partir do cookie em cache por minutos depois.
 *   Redirecionar num timeout mostraria ao visitante "desconectado" enquanto a
 *   sessão ainda está viva — então aqui falhamos alto em vez de fingir.
 */

/**
 * Preview ao vivo: agressivo, porque a limpeza local é o que desconecta o usuário.
 * O POST de mesma origem normalmente responde em dezenas de ms; menos que isso começaria
 * a abandonar logouts lentos, porém válidos, sem ganho.
 */
export const PREVIEW_SIGN_OUT_TIMEOUT_MS = 1500;

/**
 * Publicado: generoso, porque só o servidor pode encerrar esta sessão — mas ainda
 * limitado, para que uma requisição travada reporte falha que o visitante possa tentar de novo em vez de
 * girar para sempre. Um logout ainda sem resposta aos 10s não vai se completar.
 */
export const DEPLOYED_SIGN_OUT_TIMEOUT_MS = 10_000;

/**
 * Quanto esperar por um logout neste ambiente. Toda chamada de rede de logout
 * escolhe o limite aqui, para que a divisão preview/publicado não se afaste
 * entre quem chama.
 * @param {boolean} livePreview
 * @returns {number}
 */
export function signOutTimeoutMs(livePreview) {
  return livePreview ? PREVIEW_SIGN_OUT_TIMEOUT_MS : DEPLOYED_SIGN_OUT_TIMEOUT_MS;
}

/**
 * Executa `start()`, mas desiste depois de `timeoutMs`, reportando o que aconteceu. Nunca
 * rejeita — quem chama decide o que uma falha significa, e um `try/catch` em volta de um
 * `await` não faz nada por uma promise que nunca se resolve.
 * @param {() => unknown} start
 * @param {number} timeoutMs
 * @returns {Promise<"ok" | "failed" | "timeout">}
 */
export function settleWithin(start, timeoutMs) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), timeoutMs);
    /** @param {"ok" | "failed"} outcome */
    const done = (outcome) => {
      clearTimeout(timer);
      resolve(outcome);
    };
    try {
      Promise.resolve(start()).then(
        () => done("ok"),
        () => done("failed"),
      );
    } catch {
      done("failed");
    }
  });
}

/**
 * @typedef {object} SignOutSteps
 * @property {boolean} livePreview Se o app é o iframe de preview do sandbox.
 * @property {boolean} hasBearer Se um token bearer de preview está armazenado.
 * @property {() => unknown} requestSignOut Pede ao servidor para encerrar a sessão; deve rejeitar numa resposta falha.
 * @property {() => void} clearToken Descarta o token bearer armazenado.
 * @property {() => void} redirect Sai da página.
 * @property {number} [timeoutMs]
 */

/**
 * Encerra a sessão, depois limpa o token local e redireciona.
 *
 * No preview ao vivo esses dois últimos sempre rodam. Quando publicado, só rodam se
 * o servidor confirmou, porque nada mais consegue limpar o cookie — um logout
 * falho ou que estourou o tempo lança em vez de reportar um logout que não
 * aconteceu.
 * @param {SignOutSteps} steps
 * @returns {Promise<void>}
 */
export async function runSignOut({
  livePreview,
  hasBearer,
  requestSignOut,
  clearToken,
  redirect,
  timeoutMs,
}) {
  if (livePreview) {
    // Sem bearer não há o que invalidar num iframe particionado; com um,
    // ainda assim invalide no servidor, só não bloqueie pela resposta.
    if (hasBearer) {
      await settleWithin(requestSignOut, timeoutMs ?? signOutTimeoutMs(livePreview));
    }
    clearToken();
    redirect();
    return;
  }

  const outcome = await settleWithin(requestSignOut, timeoutMs ?? signOutTimeoutMs(livePreview));
  if (outcome !== "ok") {
    throw new Error(
      outcome === "timeout"
        ? "Sign-out timed out — you are still signed in. Please try again."
        : "Sign-out failed — you are still signed in. Please try again.",
    );
  }
  clearToken();
  redirect();
}

/**
 * @typedef {object} PreSignInSteps
 * @property {boolean} livePreview Se o app é o iframe de preview do sandbox.
 * @property {boolean} hasBearer Se um token bearer de preview está armazenado.
 * @property {() => unknown} requestSignOut Pede ao servidor para encerrar qualquer sessão anterior.
 * @property {() => void} clearToken Descarta o token bearer armazenado.
 * @property {number} [timeoutMs]
 */

/**
 * Descarta qualquer sessão anterior antes de um novo login começar, para que trocar de provedor
 * de fato troque a identidade.
 *
 * De propósito MELHOR ESFORÇO — ao contrário de `runSignOut`, isto nunca lança. Também
 * roda quando não há sessão anterior nenhuma, então tratar uma falha como fatal
 * bloquearia o primeiro login num soluço de transporte, para um visitante sem
 * sessão a proteger. O fluxo OAuth seguinte emite uma sessão nova de qualquer
 * forma. Só a espera é limitada, e pela mesma regra por ambiente de
 * `runSignOut`: uma sessão publicada morre no servidor, então recebe a janela
 * inteira em vez da agressiva do preview.
 * @param {PreSignInSteps} steps
 * @returns {Promise<void>}
 */
export async function runPreSignInSignOut({
  livePreview,
  hasBearer,
  requestSignOut,
  clearToken,
  timeoutMs,
}) {
  // No preview, a ausência de bearer significa que não há nada a limpar.
  if (hasBearer || !livePreview) {
    await settleWithin(requestSignOut, timeoutMs ?? signOutTimeoutMs(livePreview));
  }
  clearToken();
}
