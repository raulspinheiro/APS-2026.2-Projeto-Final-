// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { AlertasView } from "@/components/alertas-view";

export const Route = createFileRoute("/alertas")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <AlertasView />
      </AppShell>
    </RequireProfile>
  );
}
