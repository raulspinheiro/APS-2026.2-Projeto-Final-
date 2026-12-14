// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { DadosView } from "@/components/dados-view";

export const Route = createFileRoute("/dados")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <DadosView />
      </AppShell>
    </RequireProfile>
  );
}
