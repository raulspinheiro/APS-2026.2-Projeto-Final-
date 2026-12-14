// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { ROLE_LABEL, initials, type Role } from "@/lib/domain";
import { cn } from "@/lib/cn";

export function CloudMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M46 28a12 12 0 0 0-22.4-4.2A10 10 0 0 0 16 42h30a8 8 0 0 0 0-14z"
      />
      <path
        fill="currentColor"
        d="M22 46h4l-2 8h-4zm10 0h4l-2 8h-4zm10 0h4l-2 8h-4z"
        opacity="0.85"
      />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/media/logo/logomarca-96.webp"
        srcSet="/media/logo/logomarca-96.webp 1x, /media/logo/logomarca-192.webp 2x"
        alt=""
        width={44}
        height={44}
        className="size-11 shrink-0 rounded-full"
      />
      <span className="leading-none">
        <span className="block font-display text-xl font-semibold tracking-tight text-ink">
          F-Pluv<span className="text-brand">IA</span>
        </span>
        <span className={cn("block font-display text-sm font-semibold text-brand", compact && "sr-only")}>
          Metropolitan
        </span>
      </span>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

export function Avatar({
  name,
  imageUrl,
  className,
}: {
  name: string;
  imageUrl: string | null;
  className?: string;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        className={cn("rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full bg-brand/20 font-display font-semibold text-brand",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function levelTone(level: string): string {
  if (level === "Alto") return "bg-danger text-paper";
  if (level === "Médio") return "bg-warn text-navy-950";
  return "bg-ok text-navy-950";
}

export function roleTone(role: Role): string {
  if (role === "administrador") return "bg-brand text-navy-950";
  if (role === "pesquisador") return "bg-navy-700 text-brand";
  if (role === "operador") return "bg-warn/15 text-warn";
  return "bg-ok/15 text-ok";
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", roleTone(role))}>
      {ROLE_LABEL[role]}
    </span>
  );
}

export function LevelBadge({ level }: { level: string }) {
  return (
    <span className={cn("inline-flex min-w-16 items-center justify-center rounded-full px-2.5 py-1 text-xs font-semibold", levelTone(level))}>
      {level}
    </span>
  );
}
