// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { ReactNode } from "react";

/**
 * Provedor do lado do navegador para o app inteiro, montado uma vez perto da raiz
 * (em `src/routes/__root.tsx`):
 *
 *   <AuthProvider><Outlet /></AuthProvider>
 *
 * O cliente React do Better Auth (`@/lib/auth/client`) NÃO precisa de provedor de
 * contexto: o `useSession()` funciona sozinho. Por isso, hoje este componente só
 * repassa o conteúdo. Ele fica como o ponto único e estável para provedores futuros
 * (por exemplo, avisos ou tema) sem mexer na moldura da raiz.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
