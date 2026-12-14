// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Cliente OAuth compartilhado da PRÉVIA AO VIVO da plataforma de origem. Só no servidor (NUNCA
 * importe no navegador).
 *
 * A plataforma serve cada prévia num endereço dinâmico
 * `https://*.<domínio-de-prévia>`, que não dá para cadastrar app por app. Por isso o
 * intermediário de login oferece UM cliente "de prévia" compartilhado, que aceita
 * qualquer `https://*.<domínio-de-prévia>/api/auth/oauth2/callback/*`
 * (no intermediário: `app-builder-deployer/auth/src/preview-oauth.ts`). Deixá-lo
 * fixo aqui permite que a prévia faça login DE VERDADE, sem usuários de
 * demonstração, sem nada injetado pela plataforma. Num app publicado pela plataforma de origem, a
 * plataforma injeta um `GROK_AUTH_*` próprio do app, que substitui estes valores
 * (ver `server.ts`).
 *
 * Estes valores PRECISAM ser iguais a `GROK_PREVIEW_CLIENT_ID` e
 * `GROK_PREVIEW_CLIENT_SECRET` do intermediário (definidos no ambiente dele na
 * Vercel; ele guarda só o hash `base64url(SHA-256)` do segredo). É um cliente
 * dedicado e de poucos privilégios (só prévia, só `*.<domínio-de-prévia>`); para
 * trocá-lo, gere de novo a variável do intermediário e esta constante juntas.
 *
 * No F-PluvIA, este arquivo fica parado: o login usa e-mail e senha e
 * o cliente OAuth próprio do Google (ver `server.ts`).
 */
export const PREVIEW_CLIENT_ID = "grok_preview";
export const PREVIEW_CLIENT_SECRET =
  "8bcdb7fc5a33874ad933ca568918d5790388a0795e44c4d1dea691f801b17ec5";

/** Emissor do intermediário de login compartilhado (a descoberta OIDC fica sob ele). */
export const GROK_ISSUER_DEFAULT = "https://auth.grok.me";

/**
 * Padrões de endereço cujos retornos o cliente de prévia aceita. O Better Auth
 * descobre a origem real da prévia pelo host do pedido e a confere com esta lista
 * (com curinga), para que o `redirect_uri` do OAuth vire o endereço concreto
 * `https://<host-da-prévia>/api/auth/oauth2/callback/...` aceito pelo intermediário.
 */
export const PREVIEW_ALLOWED_HOSTS = ["*.grok-sandbox.com"] as const;
