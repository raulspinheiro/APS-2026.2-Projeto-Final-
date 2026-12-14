// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Better Auth hospedado pelo próprio app. Só no servidor.
 *
 * Nota do F-PluvIA (v5.2 em diante): além do intermediário de login da plataforma de origem, que
 * continua aqui para a prévia da plataforma, este arquivo liga o login por e-mail e
 * senha (`./email-password`) e o Google direto, com o cliente OAuth do próprio
 * projeto (`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`). No F-PluvIA, são esses
 * dois os métodos usados.
 *
 * O texto abaixo vem do modelo original da plataforma de origem.
 *
 * O app roda o próprio Better Auth em `/api/auth/*`, então o cookie de sessão fica na
 * origem do app. O login se federa ao **intermediário de login da plataforma de origem**
 * (`GROK_AUTH_ISSUER`) pelo plugin `genericOAuth`: o intermediário cuida dos métodos
 * de login externos (Google, X, …) e guarda os segredos deles; o app só guarda o
 * próprio id e segredo de cliente e diz qual provedor quer pela dica `idp`.
 *
 * Três modos:
 *   - Publicado pela plataforma de origem: ela injeta `GROK_AUTH_*`, `BETTER_AUTH_URL` e
 *     `DATABASE_URL`, e a autenticação federada fica gravada no Postgres.
 *   - Prévia ao vivo: sem injeção, usa o **cliente de prévia** compartilhado
 *     (`./preview`) e descobre a origem `https://*.<domínio-de-prévia>` pelo pedido,
 *     então o login é real (sem usuários de demonstração). Sessões e identidades
 *     ficam no PGlite embutido (o mesmo banco dos dados do app); reiniciar o
 *     processo apaga os dois. No iframe da prévia, o navegador usa um token bearer
 *     (cookies particionados); ver `client.ts`.
 *   - Desligado (`VITE_AUTH_ENABLED=false`, padrão do modelo): nenhum provedor;
 *     `requireUserId` devolve um usuário de desenvolvimento quando não há banco
 *     configurado e lança erro, por segurança, quando `DATABASE_URL` existe (ver
 *     `verify.server.ts`).
 *
 * NUNCA importe este arquivo no navegador: ele traz o `pg`, o segredo da prévia e
 * partes internas do Better Auth que são só do servidor. O navegador usa
 * `@/lib/auth/client`; os componentes leem o usuário por
 * `@/lib/auth/use-current-user`; as funções de servidor obtêm o id verificado por
 * `@/lib/auth/middleware`.
 */
import { betterAuth } from "better-auth";
import { bearer, genericOAuth } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getCookie } from "@tanstack/react-start/server";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { ensureDbReady, getPglite } from "../db";
import { emailAndPasswordEnabled } from "./email-password";
import { GATE_PROVIDER_ID, gateIdentitySessions } from "./gate-session.server";
import { GROK_PROVIDERS } from "./providers";
import { pgliteDialect } from "./pglite-dialect";
import {
  GROK_ISSUER_DEFAULT,
  PREVIEW_ALLOWED_HOSTS,
  PREVIEW_CLIENT_ID,
  PREVIEW_CLIENT_SECRET,
} from "./preview";

// Dispara (e compartilha) a inicialização do PGlite assim que este módulo carrega.
void ensureDbReady();

/**
 * O segredo da prévia precisa sobreviver a recarregamentos do módulo: o PGlite (e
 * as sessões gravadas nele) fica em `globalThis`, então uma reavaliação deste
 * arquivo pelo HMR NÃO pode gerar um segredo de assinatura novo, ou todas as
 * sessões abertas viram inválidas no meio do desenvolvimento. Reiniciar o processo
 * apaga o segredo e o PGlite juntos.
 */
const globalAuthRef = globalThis as typeof globalThis & {
  __grokAuthPreviewSecret__?: string;
};
function previewAuthSecret(): string {
  globalAuthRef.__grokAuthPreviewSecret__ ??= randomBytes(32).toString("hex");
  return globalAuthRef.__grokAuthPreviewSecret__;
}

/** Lê uma variável de ambiente, tratando valor vazio ou só com espaços como ausente. */
const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

// Interruptor explícito. A plataforma define `VITE_AUTH_ENABLED=true` quando liga a
// autenticação; com "false", a autenticação fica desligada em todo lugar (usuário
// de desenvolvimento).
const authDisabled = env("VITE_AUTH_ENABLED") === "false";

// Credenciais da federação com o intermediário: a plataforma injeta um cliente do
// app quando publica; senão, usa o cliente compartilhado da prévia, que o
// intermediário aceita para qualquer retorno em `*.<domínio-de-prévia>` (ver
// `./preview`).
const grokIssuer = env("GROK_AUTH_ISSUER") ?? GROK_ISSUER_DEFAULT;
const grokClientId = env("GROK_AUTH_CLIENT_ID") ?? PREVIEW_CLIENT_ID;
const grokClientSecret = env("GROK_AUTH_CLIENT_SECRET") ?? PREVIEW_CLIENT_SECRET;

/** Verdadeiro quando o login federado está ativo (a autenticação real é exigida). */
export const authConfigured =
  !authDisabled && Boolean(grokClientId && grokClientSecret);

// Origem do Better Auth deste app. Num app publicado, vem do endereço público
// (`BETTER_AUTH_URL`). Na prévia ao vivo não há endereço fixo (cada prévia ganha um
// host dinâmico `*.<domínio-de-prévia>`), então o Better Auth recebe um baseURL
// dinâmico: descobre a origem a cada pedido pelo host (repassado pelo proxy),
// conferido com a lista da prévia, e o `redirect_uri` do OAuth vira o endereço
// concreto que o cliente de prévia aceita.
const explicitBaseURL = env("BETTER_AUTH_URL");
// Explicit `string[]` (not a readonly tuple) — Better Auth's DynamicBaseURLConfig
// requires a mutable `allowedHosts: string[]`.
const previewAllowedHosts: string[] = [...PREVIEW_ALLOWED_HOSTS];
// `npm run dev` local (porta 8080 combinada). O navegador pode mandar a Origin em
// qualquer uma destas formas para o mesmo servidor; confiar só em `localhost`
// recusaria `127.0.0.1` e quebraria o e-mail e senha com "Invalid origin".
const LOCAL_DEV_ORIGINS: string[] = [
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "http://[::1]:8080",
];
const baseURL = explicitBaseURL ?? {
  // Inclui os endereços locais para o baseURL dinâmico funcionar também no e-mail e
  // senha local (e não só no curinga da prévia).
  allowedHosts: [...previewAllowedHosts, "localhost", "127.0.0.1", "[::1]"],
  // `auto` → confia nas versões http:// e https:// de allowedHosts (a prévia é https;
  // o desenvolvimento local é http).
  protocol: "auto" as const,
  fallback: "http://localhost:8080",
};

// Origens que o Better Auth aceita em POSTs com credenciais (cadastro, login etc.).
// Uma origem que falte aqui aparece como FORBIDDEN "Invalid origin".
const trustedOrigins: string[] = explicitBaseURL
  ? [explicitBaseURL, ...LOCAL_DEV_ORIGINS]
  : [
      // Host wildcards (matched against Origin's host)
      ...previewAllowedHosts,
      // Full-origin wildcards (matched against Origin)
      ...previewAllowedHosts.flatMap((host) => [`https://${host}`, `http://${host}`]),
      ...LOCAL_DEV_ORIGINS,
    ];

const databaseUrl = env("DATABASE_URL");

// Google direto (fora da plataforma de origem): cliente OAuth criado pelo dono do projeto no Google Cloud Console.
// Só liga quando as duas variáveis existem; os segredos ficam no .env / systemd, nunca no código.
const googleClientId = env("GOOGLE_CLIENT_ID");
const googleClientSecret = env("GOOGLE_CLIENT_SECRET");
export const googleDiretoConfigurado = !authDisabled && Boolean(googleClientId && googleClientSecret);

// Endereços OAuth fixos do intermediário (pula a descoberta OIDC a cada login e
// retorno). A descoberta custaria uma ida extra ao intermediário antes de o pop-up
// conseguir redirecionar para o Google ou o X; na prévia, o pop-up parecia preso no
// app durante essa espera. Estes caminhos são os do documento de descoberta do
// intermediário.
const issuerBase = grokIssuer.replace(/\/+$/, "");
const grokAuthorizationUrl = `${issuerBase}/api/auth/oauth2/authorize`;
const grokTokenUrl = `${issuerBase}/api/auth/oauth2/token`;
const grokUserInfoUrl = `${issuerBase}/api/auth/oauth2/userinfo`;

// Postgres de verdade quando `DATABASE_URL` existe (site publicado); senão, o
// PGlite embutido (desenvolvimento e prévia), por um dialeto do Kysely. Assim o
// Better Auth grava no MESMO banco dos dados do app, inclusive os usuários de
// e-mail e senha. Os dois usam o esquema do Better Auth de `migrations/0001_auth.sql`.
const database = databaseUrl
  ? new Pool({ connectionString: databaseUrl })
  : { dialect: pgliteDialect(() => getPglite()), type: "postgres" as const };

/** Nome do cookie do token de sessão; também lido pela página final do pop-up da prévia. */
export const SESSION_TOKEN_COOKIE = "__Host-grok-auth.session_token";

// Montado à parte para a chamada `betterAuth({...})` continuar fácil de editar sem
// errar os colchetes (o espalhamento condicional de plugins costuma confundir).
const grokOAuthPlugin = authConfigured
  ? genericOAuth({
      config: GROK_PROVIDERS.map(({ providerId, idp }) => ({
        providerId,
        clientId: grokClientId as string,
        clientSecret: grokClientSecret as string,
        // Prefere os endereços fixos ao `discoveryUrl`, para iniciar (e terminar) o OAuth
        // sem esperar uma busca de descoberta no intermediário.
        authorizationUrl: grokAuthorizationUrl,
        tokenUrl: grokTokenUrl,
        userInfoUrl: grokUserInfoUrl,
        scopes: ["openid", "profile", "email"],
        // `prompt: "login"` obriga o intermediário a autenticar de novo no provedor a cada
        // login, em vez de reaproveitar em silêncio uma sessão que já existia lá. Junto com
        // o `prompt=select_account` que o intermediário envia ao Google, o usuário sempre
        // vê a escolha de conta e pode escolher (ou trocar) com qual entrar.
        authorizationUrlParams: { idp, prompt: "login" },
      })),
    })
  : null;

export const auth = betterAuth({
  baseURL,
  // Deployed apps inject BETTER_AUTH_SECRET. Preview: process-stable secret on
  // globalThis so HMR doesn't invalidate PGLite-backed sessions (see above).
  secret: env("BETTER_AUTH_SECRET") ?? previewAuthSecret(),
  database,

  // Proteção contra CSRF: checagem da origem nos POSTs de autenticação com
  // credenciais (cadastro e login por e-mail, …). Ver a montagem de
  // `trustedOrigins` acima: precisa cobrir os hosts da prévia E as variações locais,
  // ou o navegador recebe "Invalid origin".
  trustedOrigins,

  // Criptografa, no banco, os tokens OAuth emitidos pelo intermediário e trata os
  // provedores dele como identidades confiáveis. O intermediário é dono da
  // identidade, e os e-mails do X são sintéticos e não verificados; SEM isto, um login
  // pode falhar com `account_not_linked` (o Better Auth se recusa a ligar uma
  // identidade não confiável e não verificada a um usuário existente). Google e X
  // têm e-mails DIFERENTES, então isto nunca junta os dois num usuário só.
  account: {
    encryptOAuthTokens: true,
    accountLinking: {
      enabled: true,
      trustedProviders: [
        ...GROK_PROVIDERS.map((p) => p.providerId),
        GATE_PROVIDER_ID,
        "google",
      ],
      // O e-mail sintético do X nunca é "verificado", então a ligação de contas não
      // depende do e-mail verificado do usuário local.
      requireLocalEmailVerified: false,
    },
  },

  // Guarda a sessão no cookie assinado de curta duração `session_data`, para que as
  // leituras (inclusive o `/get-session` do navegador) não precisem ir ao banco. Isso
  // encurta o tempo de "carregando" e evita a tela piscando entre logado e
  // deslogado (esperar `isPending`; carregar a sessão no SSR).
  session: { cookieCache: { enabled: true, maxAge: 300 } },

  // E-mail e senha local: ligado ou desligado só em `./email-password` (não é plugin).
  ...(emailAndPasswordEnabled ? { emailAndPassword: { enabled: true } } : {}),

  // Login com Google direto, sem o intermediário da plataforma de origem. Retorno em /api/auth/callback/google.
  ...(googleDiretoConfigurado
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId as string,
            clientSecret: googleClientSecret as string,
            prompt: "select_account" as const,
          },
        },
      }
    : {}),

  // Cookies com prefixo `__Host-`: o navegador RECUSA qualquer cookie com o mesmo nome
  // que traga o atributo `Domain`, então um app vizinho no mesmo domínio não consegue
  // "jogar" um cookie de sessão `Domain=.<domínio-publicado>` neste app. `__Host-` exige Secure,
  // Path=/ e nenhum Domain; o Better Auth usaria `__Secure-` (que permite Domain),
  // então desligamos o prefixo automático (`useSecureCookies: false`) e definimos o
  // Secure e os nomes aqui. (O navegador aceita cookies Secure em
  // `http://localhost`, então o desenvolvimento local continua funcionando.)
  advanced: {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: true, sameSite: "lax", path: "/" },
    cookies: {
      session_token: { name: SESSION_TOKEN_COOKIE },
      session_data: { name: "__Host-grok-auth.session_data" },
      account_data: { name: "__Host-grok-auth.account_data" },
      dont_remember: { name: "__Host-grok-auth.dont_remember" },
    },
  },

  plugins: [
    gateIdentitySessions(),

    // Um provedor genericOAuth por provedor externo (com a autenticação ligada), todos
    // federados ao intermediário com o MESMO cliente, mudando só a dica `idp`.
    ...(grokOAuthPlugin ? [grokOAuthPlugin] : []),

    // Aceita `Authorization: Bearer <token-da-sessão>` como alternativa ao cookie.
    // Necessário na PRÉVIA AO VIVO: o app roda num iframe com cookies particionados,
    // então, depois do login pelo pop-up, ele se autentica com um token bearer (ver
    // `client.ts`). O gancho só age quando há o cabeçalho Authorization, então o
    // caminho por cookie (site publicado) não muda.
    bearer(),

    // Leva os Set-Cookie do Better Auth para as respostas do TanStack Start. PRECISA
    // ser o último, para rodar depois dos ganchos de todos os outros plugins.
    tanstackStartCookies(),
  ],
});

export function readSessionToken(): string | null {
  return getCookie(SESSION_TOKEN_COOKIE) ?? null;
}

// Reexportado por conveniência; a lista fica em `providers.ts`, sem dependências,
// para o navegador também poder importá-la.
export { GROK_PROVIDERS } from "./providers";
