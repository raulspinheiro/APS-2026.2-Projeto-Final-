// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { MapaView } from "@/components/mapa-view";

export const Route = createFileRoute("/mapa")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <MapaView />
      </AppShell>
    </RequireProfile>
  );
}
