// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { LogsAlertasView } from "@/components/logs-alertas-view";

export const Route = createFileRoute("/admin/logs")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile admin>
      <AppShell>
        <LogsAlertasView />
      </AppShell>
    </RequireProfile>
  );
}
