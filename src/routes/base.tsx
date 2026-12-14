// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { BaseView } from "@/components/base-view";

export const Route = createFileRoute("/base")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <BaseView />
      </AppShell>
    </RequireProfile>
  );
}
