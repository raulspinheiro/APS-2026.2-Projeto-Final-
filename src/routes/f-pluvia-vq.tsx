// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { FPluviaVqView } from "@/components/f-pluvia-vq-view";

export const Route = createFileRoute("/f-pluvia-vq")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <FPluviaVqView />
      </AppShell>
    </RequireProfile>
  );
}
