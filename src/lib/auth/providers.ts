// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Os provedores de identidade externos que o app oferece no login, pelo
 * intermediário de login da plataforma de origem.
 *
 * Fonte única tanto para o servidor (`server.ts`, um provedor `genericOAuth` por
 * item) quanto para o navegador (`client.ts` e os botões de login). Fica num módulo
 * próprio, sem dependências, para o navegador poder importá-lo sem levar para o
 * pacote do navegador a instância do Better Auth, que é só do servidor (nem o `pg`).
 *
 * Cada app se federa ao **intermediário de login** compartilhado
 * (`GROK_AUTH_ISSUER`), que guarda os segredos reais do Google e do X. O app nunca
 * os vê: só conhece o próprio id e segredo de cliente e qual provedor pedir ao
 * intermediário (`idp`).
 *
 * Para acrescentar um provedor (por exemplo, GitHub), quando o intermediário
 * aceitar: um item a mais aqui
 * (`{ providerId: "grok-github", idp: "github", label: "GitHub" }`). O `providerId`
 * é o id local do app e o trecho do caminho de retorno do OAuth
 * (`/api/auth/oauth2/callback/<providerId>`); o `idp` é a dica que o intermediário
 * lê para escolher o provedor (no Better Auth, o id do X ainda é `twitter`).
 *
 * No F-PluvIA, esta lista só vale dentro da prévia da plataforma de origem; o botão do
 * Google usa o cliente OAuth próprio (`signInGoogleDireto`, em `client.ts`).
 */
export type GrokProvider = {
  /** Id local do provedor neste app; também é o trecho do caminho de retorno. */
  providerId: string;
  /** Dica do provedor que o intermediário repassa (id social do Better Auth). */
  idp: string;
  /** Texto do botão de login. */
  label: string;
};

export const GROK_PROVIDERS: readonly GrokProvider[] = [
  { providerId: "grok-google", idp: "google", label: "Google" },
  { providerId: "grok-x", idp: "twitter", label: "X" },
];
