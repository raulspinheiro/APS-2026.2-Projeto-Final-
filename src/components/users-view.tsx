// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { FlaskConical, Plus, Search, Shield, Siren, SlidersHorizontal, UserRound, Users } from "lucide-react";
import {
  ACTIVITY_LABEL,
  ROLE_LABEL,
  classifyEmail,
  formatWhen,
  type ActivityStatus,
  type Profile,
  type Role,
} from "@/lib/domain";
import { createUser, changeUserRole, deleteUser, listUsers, type ListedUser, type UserPage } from "@/lib/profile-api";
import { PHOTO_HINT, readProfilePhoto } from "@/lib/profile-photo";
import { useProfile } from "@/components/shell";
import { Avatar, RoleBadge } from "@/components/brand";
import { cn } from "@/lib/cn";

type RoleFilter = "todos" | Role;
type ActivityFilter = "todos" | ActivityStatus;

const ACTIVITY_OPTIONS: ActivityStatus[] = ["super_ativo", "ativo", "dormente", "inativo"];

export function UsersView() {
  const { profile: me } = useProfile();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState<RoleFilter>("todos");
  const [activity, setActivity] = useState<ActivityFilter>("todos");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<UserPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<
    { kind: "create" } | { kind: "type"; user: ListedUser } | { kind: "delete"; user: ListedUser } | null
  >(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    listUsers({ data: { q: debounced, role, activity, page } })
      .then((result) => {
        if (!cancel) {
          setData(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancel) setError(cause instanceof Error ? cause.message : "Falha ao listar usuários");
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [debounced, role, activity, page]);

  function refresh() {
    setPage(1);
    setLoading(true);
    void listUsers({ data: { q: q.trim(), role, activity, page: 1 } })
      .then((result) => {
        setData(result);
        setError(null);
      })
      .finally(() => setLoading(false));
  }

  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 200;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const counters: { id: RoleFilter; label: string; icon: typeof Users }[] = [
    { id: "todos", label: "Todos", icon: Users },
    { id: "comum", label: "Comum", icon: UserRound },
    { id: "pesquisador", label: "Pesquisador", icon: FlaskConical },
    { id: "operador", label: "Operador - Defesa Civil", icon: Siren },
    { id: "administrador", label: "Administrador", icon: Shield },
  ];

  return (
    <div>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-control bg-brand/15 text-brand">
            <Users className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold">Gerenciar Usuários</h1>
            <p className="text-sm text-muted">Cadastro, edição, tipo e exclusão dos usuários do sistema.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ kind: "create" })}
          className="inline-flex h-11 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950"
        >
          <Plus className="size-4" />
          Novo Usuário
        </button>
      </header>

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {counters.map((item) => {
          const count = data?.counts[item.id] ?? 0;
          const active = role === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setRole(item.id);
                setPage(1);
              }}
              className={cn(
                "rounded-shell border px-4 py-3 text-left",
                active ? "border-brand bg-brand/10" : "border-line bg-navy-900",
              )}
            >
              <span className="flex items-center gap-2 text-sm text-muted">
                <item.icon className="size-4 text-brand" />
                {item.label}
              </span>
              <span className="mt-1 block font-display text-2xl font-semibold tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-2">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
            placeholder="Busca por Nome, e-mail ou Instituição"
            aria-label="Busca por Nome, e-mail ou Instituição"
            className="h-11 w-full rounded-control border border-line bg-navy-900 pr-3 pl-10 text-sm"
          />
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={role}
            onChange={(event) => {
              setRole(event.target.value as RoleFilter);
              setPage(1);
            }}
            aria-label="Filtrar por Papel, Tipo de usuário"
            className="h-11 min-w-0 flex-1 rounded-control border border-line bg-navy-900 px-3 text-sm"
          >
            <option value="todos">Filtrar por Papel, Tipo de usuário</option>
            <option value="comum">Comum</option>
            <option value="pesquisador">Pesquisador</option>
            <option value="operador">Operador - Defesa Civil</option>
            <option value="administrador">Administrador</option>
          </select>
          <select
            value={activity}
            onChange={(event) => {
              setActivity(event.target.value as ActivityFilter);
              setPage(1);
            }}
            aria-label="Filtrar por Status"
            className="h-11 min-w-0 flex-1 rounded-control border border-line bg-navy-900 px-3 text-sm"
          >
            <option value="todos">Filtrar por Status</option>
            {ACTIVITY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {ACTIVITY_LABEL[option]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setDebounced("");
              setRole("todos");
              setActivity("todos");
              setPage(1);
            }}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-control border border-line px-3 text-sm"
          >
            <SlidersHorizontal className="size-4" />
            Limpar filtros
          </button>
        </div>
        <p className="text-xs text-faint">
          Super Ativo: últimas 24 h · Ativo: 24 h a 30 dias · Dormente: 30 a 90 dias · Inativo: mais de 90 dias ou sem acesso.
        </p>
      </div>

      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}

      <ul className="flex flex-col gap-2">
        {loading && !data ? <li className="rounded-shell border border-line px-4 py-8 text-center text-sm text-muted">Carregando usuários…</li> : null}
        {data?.rows.map((user) => (
          <li key={user.userId} className="flex flex-col gap-3 rounded-shell border border-line cartao px-3 py-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={user.name} imageUrl={user.imageUrl} className="size-11 text-sm" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{user.name}</p>
                <p className="truncate text-sm text-muted">{user.email}</p>
                <p className="truncate text-sm text-muted">{user.institution || "Sem instituição"}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-faint">
                  <RoleBadge role={user.role} />
                  <span>{ACTIVITY_LABEL[user.activity]}</span>
                  <span>· {user.linked ? formatWhen(user.lastAccess, true) : "sem acesso"}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <Link
                to="/perfil-usuario/$userId"
                params={{ userId: user.userId }}
                className="inline-flex h-11 items-center justify-center rounded-control border border-line px-3 text-sm font-semibold"
              >
                Editar
              </Link>
              <button
                type="button"
                onClick={() => setDialog({ kind: "type", user })}
                className="h-11 rounded-control border border-line px-3 text-sm font-semibold"
              >
                Editar Tipo de Usuário
              </button>
              <button
                type="button"
                onClick={() => setDialog({ kind: "delete", user })}
                className="h-11 rounded-control border border-line px-3 text-sm font-semibold text-danger"
              >
                Excluir
              </button>
            </div>
          </li>
        ))}
        {data && data.rows.length === 0 ? (
          <li className="rounded-shell border border-line px-4 py-8 text-center text-sm text-muted">Nenhum usuário encontrado.</li>
        ) : null}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p>
          Mostrando {from}–{to} de {total} usuários
        </p>
        {pages > 1 ? (
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="grid size-11 place-items-center rounded-control border border-line disabled:opacity-40">
              ‹
            </button>
            <span className="tabular-nums">{page} / {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="grid size-11 place-items-center rounded-control border border-line disabled:opacity-40">
              ›
            </button>
          </div>
        ) : null}
      </div>

      {dialog?.kind === "create" ? (
        <CreateDialog
          onClose={() => setDialog(null)}
          onCreated={() => {
            setDialog(null);
            refresh();
          }}
        />
      ) : null}
      {dialog?.kind === "type" ? (
        <TypeDialog
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSaved={(next) => {
            setDialog(null);
            if (next.userId === me.userId && next.role !== "administrador") {
              void navigate({ to: "/inicio" });
              return;
            }
            refresh();
          }}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          user={dialog.user}
          self={dialog.user.userId === me.userId}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            setDialog(null);
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-shell border border-line bg-navy-900 p-5">
        <h2 id="dialog-title" className="font-display text-lg font-semibold">{title}</h2>
        {children}
        <button type="button" onClick={onClose} className="mt-3 text-sm text-muted">
          Fechar
        </button>
      </div>
    </div>
  );
}

function CreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const preview = email.includes("@") ? classifyEmail(email) : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await createUser({
        data: { name, email, institution: institution || preview?.institution || "", imageUrl: imageUrl ?? "" },
      });
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível cadastrar.");
      setPending(false);
    }
  }

  return (
    <Modal title="Novo usuário" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
        <Field label="Nome completo" value={name} onChange={setName} />
        <Field
          label="E-mail"
          value={email}
          onChange={(value) => {
            setEmail(value);
            if (!institution && value.includes("@")) setInstitution(classifyEmail(value).institution);
          }}
        />
        <Field label="Instituição" value={institution} onChange={setInstitution} />
        <label className="block text-sm">
          Foto de perfil
          <input
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            className="mt-1 block w-full text-sm"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void readProfilePhoto(file)
                .then((value) => {
                  setImageUrl(value);
                  setError(null);
                })
                .catch((cause: unknown) => {
                  setImageUrl(null);
                  setError(cause instanceof Error ? cause.message : "Não foi possível ler a imagem.");
                });
            }}
          />
        </label>
        <p className="text-xs text-muted">{PHOTO_HINT} A foto é gravada no cadastro junto com os outros dados.</p>
        <p className="text-sm text-muted">
          Papel definido pelo e-mail: {preview ? ROLE_LABEL[preview.role] : "informe o e-mail"}
        </p>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <button type="submit" disabled={pending} className="h-11 w-full rounded-control bg-brand text-sm font-semibold text-navy-950">
          {pending ? "Salvando…" : "Cadastrar"}
        </button>
      </form>
    </Modal>
  );
}

function TypeDialog({
  user,
  onClose,
  onSaved,
}: {
  user: ListedUser;
  onClose: () => void;
  onSaved: (next: Profile) => void;
}) {
  const options = (["comum", "pesquisador", "operador", "administrador"] as const).filter((item) => item !== user.role);
  const [role, setRole] = useState<Role>(options[0] ?? "comum");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      const next = await changeUserRole({ data: { userId: user.userId, role } });
      onSaved(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar o tipo.");
      setPending(false);
    }
  }

  return (
    <Modal title="Editar Tipo de Usuário" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3">
        <p className="text-sm text-muted">
          {user.name} está como {ROLE_LABEL[user.role]}. O tipo será atualizado neste mesmo cadastro.
          O e-mail {user.email} continua com um único usuário.
        </p>
        <label className="block text-sm">
          Tipo de usuário
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3"
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABEL[option]}
              </option>
            ))}
          </select>
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <button type="submit" disabled={pending} className="h-11 w-full rounded-control bg-brand text-sm font-semibold text-navy-950">
          {pending ? "Salvando…" : "Salvar tipo"}
        </button>
      </form>
    </Modal>
  );
}

function DeleteDialog({
  user,
  self,
  onClose,
  onDeleted,
}: {
  user: ListedUser;
  self: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await deleteUser({ data: { userId: user.userId } });
      onDeleted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível excluir.");
      setPending(false);
    }
  }

  return (
    <Modal title="Excluir usuário" onClose={onClose}>
      <p className="mt-3 text-sm text-muted">
        Tem certeza que deseja continuar? {user.name} será excluído do banco de dados do sistema.
      </p>
      {self ? <p className="mt-2 text-sm text-danger">Você não pode excluir a própria conta.</p> : null}
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
      <button
        type="button"
        disabled={pending || self}
        onClick={() => void confirm()}
        className="mt-4 h-11 w-full rounded-control bg-danger text-sm font-semibold text-paper disabled:opacity-50"
      >
        {pending ? "Excluindo…" : "Excluir do banco"}
      </button>
    </Modal>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3"
      />
    </label>
  );
}
