// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { ConfiguracoesView } from "@/components/configuracoes-view";

export const Route = createFileRoute("/configuracoes")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <ConfiguracoesView />
      </AppShell>
    </RequireProfile>
  );
}
