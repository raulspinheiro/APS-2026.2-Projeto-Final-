// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useState } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/client";

export function SignOutCorner() {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setPending(true);
        void signOut("/login").catch(() => setPending(false));
      }}
      className="fixed bottom-4 left-4 z-50 flex h-11 items-center gap-2 rounded-control border border-line bg-navy-900 px-4 text-sm font-semibold text-ink shadow-panel hover:bg-navy-800 disabled:opacity-70"
    >
      <LogOut className="size-4" />
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
