// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { ModeloView } from "@/components/modelo-view";

export const Route = createFileRoute("/modelo")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <ModeloView />
      </AppShell>
    </RequireProfile>
  );
}
