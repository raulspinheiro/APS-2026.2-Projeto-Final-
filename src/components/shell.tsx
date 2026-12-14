// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ChartColumn,
  Cloud,
  Database,
  House,
  Map,
  Menu,
  Settings,
  Table2,
  UserRound,
  Users,
  X,
  BrainCircuit,
  ScrollText,
  Layers,
  Trophy,
} from "lucide-react";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ROLE_LABEL, type Profile } from "@/lib/domain";
import { Sino, usePainel } from "@/components/sino";
import { getMyProfile } from "@/lib/profile-api";
import { cn } from "@/lib/cn";
import { Avatar, Wordmark } from "@/components/brand";
import { SignOutCorner } from "@/components/sign-out-corner";

type Ctx = { profile: Profile; setProfile: (profile: Profile) => void };

const ProfileContext = createContext<Ctx | null>(null);

export function useProfile(): Ctx {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("Perfil indisponível");
  return value;
}

export function RequireProfile({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: ReactNode;
}) {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPending) return;
    if (!user) return;
    let cancel = false;
    getMyProfile()
      .then((next) => {
        if (!cancel) setProfile(next);
      })
      .catch((cause: unknown) => {
        if (cancel) return;
        const message = cause instanceof Error ? cause.message : "Falha ao carregar";
        if (message === "Unauthorized") setProfile(null);
        else setError(message);
      });
    return () => {
      cancel = true;
    };
  }, [isPending, user?.id]);

  if (isPending || (user && profile === undefined && !error)) {
    return (
      <div className="grid min-h-screen place-items-center bg-navy-950">
        <div className="text-center">
          <Wordmark />
          <p className="mt-4 text-sm text-muted">Carregando o painel…</p>
        </div>
        {user ? <SignOutCorner /> : null}
      </div>
    );
  }
  if (!user || error === "Unauthorized") return <RedirectToSignIn />;
  if (error) {
    return (
      <main className="grid min-h-screen place-items-center bg-navy-950 px-6 text-center">
        <p className="text-sm text-danger">{error}</p>
        <SignOutCorner />
      </main>
    );
  }
  if (!profile) return <Navigate to="/" />;
  if (profile.status !== "ativo") {
    return (
      <main className="grid min-h-screen place-items-center bg-navy-950 px-6 text-center">
        <section className="max-w-md">
          <Wordmark />
          <h1 className="mt-6 font-display text-2xl font-semibold">Conta inativa</h1>
          <p className="mt-2 text-sm text-muted">Procure um administrador para reativar o acesso.</p>
        </section>
        <SignOutCorner />
      </main>
    );
  }
  if (admin && profile.role !== "administrador") return <Navigate to="/inicio" />;
  return (
    <ProfileContext.Provider value={{ profile, setProfile }}>
      {children}
      <SignOutCorner />
    </ProfileContext.Provider>
  );
}

const LINKS = [
  { to: "/inicio", label: "Início", icon: House },
  { to: "/mapa", label: "Mapa de Alertas", icon: Map },
  { to: "/previsoes", label: "Previsões", icon: Cloud },
  { to: "/alertas", label: "Alertas", icon: Bell },
  { to: "/dados", label: "Dados e Gráficos", icon: ChartColumn },
  { to: "/modelo", label: "Modelo de IA", icon: BrainCircuit },
  { to: "/f-pluvia-vq", label: "F-PluvIA-VQ, outros Modelos e (F1 Score) RMF", icon: Trophy },
  { to: "/vistas-explodidas", label: "Vistas Explodidas", icon: Layers },
  { to: "/base", label: "Base de Dados - Esquema & Informações", icon: Database },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const { painel } = usePainel(pathname);

  const items = [
    ...LINKS.map((l) => ({ ...l, badge: l.to === "/alertas" ? painel?.abertos || undefined : undefined })),
    ...(profile.role === "administrador"
      ? [
          { to: "/usuarios" as const, label: "Gerenciar Usuários", icon: Users, badge: undefined },
          { to: "/admin/db" as const, label: "Banco de Dados", icon: Table2, badge: undefined },
          { to: "/admin/logs" as const, label: "Logs de Alertas Emitidos", icon: ScrollText, badge: undefined },
        ]
      : []),
    { to: "/perfil" as const, label: "Meu Perfil", icon: UserRound, badge: undefined },
  ];

  return (
    <div className="flex h-dvh flex-col bg-navy-950">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-navy-900/90 px-3 sm:px-4">
        <button
          type="button"
          className="grid size-11 place-items-center rounded-control border border-line md:hidden"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>
        <Wordmark compact />
        <p className="hidden min-w-0 border-l border-line pl-4 text-sm leading-tight text-muted lg:block">
          <span className="block text-ink">Sistema Inteligente de Previsão de Precipitação</span>
          e Alerta de Inundações · Região Metropolitana de Fortaleza
        </p>
        <div className="ml-auto flex items-center gap-3">
          <p className="hidden text-right text-xs text-muted sm:block">
            <span className="flex items-center justify-end gap-1 text-ink">
              <Cloud className="size-4 text-brand" />
              Modo reprodução
            </span>
            <span>teste cego 2026 · IMERG Late Run</span>
          </p>
          <Sino naoLidas={painel?.naoLidas ?? 0} />
          <Link to="/perfil" className="flex items-center gap-2 rounded-control py-1 pl-1 pr-2">
            <Avatar name={profile.name} imageUrl={profile.imageUrl} className="size-9 text-xs" />
            <span className="hidden text-left text-sm leading-tight sm:block">
              <span className="block font-semibold">{profile.name}</span>
              <span className="block text-xs text-muted">{ROLE_LABEL[profile.role]}</span>
            </span>
          </Link>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-navy-900 px-3 pb-20 pt-4 md:flex">
          <Nav items={items} pathname={pathname} />
          <div className="mt-auto pt-6">
            <p className="text-xs font-semibold text-ink">RMF</p>
            <p className="text-xs text-muted">Região Metropolitana de Fortaleza</p>
            <p className="mt-3 text-sm font-semibold text-brand">
              Mais previsão.
              <span className="block">Mais segurança.</span>
            </p>
          </div>
        </aside>
        {open ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-navy-950/70"
              aria-label="Fechar menu"
              onClick={() => setOpen(false)}
            />
            <aside className="absolute inset-y-0 left-0 flex w-60 flex-col overflow-y-auto bg-navy-900 px-3 pb-20 pt-3">
              <button
                type="button"
                className="mb-3 grid size-11 place-items-center self-end rounded-control border border-line"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
              >
                <X className="size-5" />
              </button>
              <Nav
                items={items}
                pathname={pathname}
                onNavigate={() => setOpen(false)}
              />
            </aside>
          </div>
        ) : null}
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pb-20 pt-5 sm:px-6">{children}</main>
      </div>
    </div>
  );
}

function Nav({
  items,
  pathname,
  onNavigate,
}: {
  items: { to: string; label: string; icon: typeof House; badge?: number }[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const active =
          pathname === item.to ||
          (item.to === "/usuarios" && pathname.startsWith("/perfil-usuario"));
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm font-medium",
              active ? "bg-brand text-navy-950" : "text-muted hover:bg-navy-800 hover:text-ink",
            )}
          >
            <item.icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 leading-tight">{item.label}</span>
            {item.badge ? (
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full text-xs font-semibold",
                  active ? "bg-navy-950 text-paper" : "bg-danger text-paper",
                )}
              >
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
