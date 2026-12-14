// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createRootRoute, HeadContent, Navigate, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "F-PluvIA Metropolitan";

function SessionGate() {
  const { user, isPending } = useCurrentUserState();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Páginas públicas: login, Política de Privacidade e Termos (o Google exige que abram sem login).
  const isPublic = ["/login", "/privacidade", "/termos"].includes(pathname) || pathname.startsWith("/api/");

  if (!isPublic && !isPending && !user) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "Sistema inteligente de previsão de precipitação e alerta de inundações da Região Metropolitana de Fortaleza.",
      },
      { name: "theme-color", content: "#06182c" },
    ],
    links: [
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  component: () => (
    <html lang="pt-BR" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <SessionGate />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
