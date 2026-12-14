// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { AppShell, RequireProfile } from "@/components/shell";
import { ProfileView } from "@/components/profile-view";

export const Route = createFileRoute("/perfil")({
  component: Page,
});

function Page() {
  return (
    <RequireProfile>
      <AppShell>
        <ProfileView />
      </AppShell>
    </RequireProfile>
  );
}
