// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
// @ts-expect-error JS plugin alongside the TS vite config
import { grokPwaPlugin } from "./scripts/grok-pwa-plugin.mjs";
import { isMigrationFile } from "./scripts/migration-plan.mjs";

/** Os arquivos que `src/lib/db.ts` inclui no glob — mesmo diretório, sem recursão. */
function hasGlobbedMigrations(root: string): boolean {
  try {
    return readdirSync(join(root, "migrations")).some(isMigrationFile);
  } catch {
    return false;
  }
}

/**
 * Conclui o bootstrap do PGLite na configuração do servidor de dev (antes do tráfego).
 * O Vite espera hooks `configureServer` assíncronos. Em produção, `src/lib/db`
 * dispara `ensureDbReady` na importação.
 *
 * Como o Vite espera o hook, isso entra no tempo até a primeira renderização. Um app
 * sem migrações — sem esquema para aplicar — pula isso por completo, em vez de pagar
 * por uma instância do PGLite que nunca consulta.
 */
function pgliteBootstrapPlugin(): Plugin {
  return {
    name: "app-builder:pglite-bootstrap",
    apply: "serve",
    async configureServer(server) {
      if (!hasGlobbedMigrations(server.config.root)) return;
      try {
        const mod = (await server.ssrLoadModule("/src/lib/db.ts")) as {
          ensureDbReady?: () => Promise<void>;
        };
        if (typeof mod.ensureDbReady === "function") {
          await mod.ensureDbReady();
        }
      } catch (err) {
        console.error("[app-builder] DB bootstrap failed:", err);
        throw err;
      }
    },
  };
}

/**
 * Popup de OAuth do preview ao vivo — tratado AQUI para o agente nunca precisar
 * criar a rota `/auth/popup` (e não poder quebrá-la ao montar uma página React
 * que pinta o shell inteiro do app dentro do popup).
 *
 * `signIn` (client.ts) abre `/auth/popup?providerId=…` numa janela de nível superior.
 * Este middleware roda antes do TanStack Start, chama `handleAuthPopupRequest`
 * e devolve o 302 / o HTML de conclusão. Apps publicados não usam o popup
 * (redirecionamento OAuth em página inteira), então `apply: "serve"` basta.
 */
function authPopupPlugin(): Plugin {
  return {
    name: "app-builder:auth-popup",
    apply: "serve",
    configureServer(server) {
      // Registra na hora (não num post-hook devolvido) para rodar ANTES do
      // TanStack Start / do fallback HTML da SPA. Uma página React
      // `src/routes/auth/popup.tsx` escrita pelo modelo nunca pode ganhar este caminho.
      server.middlewares.use(async (req, res, next) => {
        try {
          const rawUrl = req.url ?? "";
          const pathOnly = rawUrl.split("?", 1)[0] ?? "";
          if (pathOnly !== "/auth/popup") {
            next();
            return;
          }
          if ((req.method ?? "GET").toUpperCase() !== "GET") {
            res.statusCode = 405;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("Method Not Allowed");
            return;
          }

          const host = String(
            req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost:8080",
          );
          const proto = String(
            req.headers["x-forwarded-proto"] ??
              ((req.socket as { encrypted?: boolean } | undefined)?.encrypted ? "https" : "http"),
          );
          const requestHeaders = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const v of value) requestHeaders.append(key, v);
            } else {
              requestHeaders.set(key, value);
            }
          }
          // Garante que Host seja o host público do preview, para a baseURL
          // dinâmica do Better Auth e o redirect_uri baterem com a origem do popup.
          if (!requestHeaders.has("host")) requestHeaders.set("host", host);

          const request = new Request(`${proto}://${host}${rawUrl}`, {
            method: "GET",
            headers: requestHeaders,
          });

          const mod = (await server.ssrLoadModule("/src/lib/auth/popup.server.ts")) as {
            handleAuthPopupRequest: (req: Request) => Promise<Response>;
          };
          const response = await mod.handleAuthPopupRequest(request);

          res.statusCode = response.status;
          // Preserva vários cabeçalhos Set-Cookie (estado do OAuth + sessão).
          const setCookies =
            typeof response.headers.getSetCookie === "function"
              ? response.headers.getSetCookie()
              : [];
          response.headers.forEach((value, key) => {
            if (key.toLowerCase() === "set-cookie") return;
            res.setHeader(key, value);
          });
          for (const cookie of setCookies) {
            res.appendHeader("set-cookie", cookie);
          }
          const body = Buffer.from(await response.arrayBuffer());
          res.end(body);
        } catch (err) {
          console.error("[app-builder] /auth/popup handler failed:", err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("auth popup failed");
          }
        }
      });
    },
  };
}

// `0.0.0.0:8080` é o contrato do preview ao vivo — não mude host/porta.
// O servidor de dev sobe quando `src/router.tsx` e `src/routes/` existem — veja
// AGENTS.md § "First scaffold".
export default defineConfig(({ command, isPreview }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 8081,
    strictPort: true,
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    pgliteBootstrapPlugin(),
    // Antes do tanstackStart, para /auth/popup nunca cair na SPA.
    authPopupPlugin(),
    // Cabeçalho PWA + página de tutorial ?install=1; roda antes do Start/Nitro.
    grokPwaPlugin(),
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [
          nitro({
            preset: process.env.NITRO_PRESET ?? "vercel",
            // Registra sozinho server/middleware/* (a página de instalação do PWA +
            // o manifesto + o middleware das tags do head). O Nitro v3 deixa serverDir
            // como false por padrão; tirar isto desliga /?install=1 nos deploys sem aviso.
            serverDir: "./server",
          }),
        ]
      : []),
    viteReact(),
  ],
}));
