// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { InicioView } from "@/components/inicio-view";

export const Route = createFileRoute("/inicio")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <InicioView />
      </AppShell>
    </RequireProfile>
  );
}
