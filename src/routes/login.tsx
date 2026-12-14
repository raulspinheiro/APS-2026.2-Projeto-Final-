// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { EntryScreen } from "@/components/entry-screen";

export const Route = createFileRoute("/login")({
  component: EntryScreen,
});
