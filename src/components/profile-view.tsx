// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useState } from "react";
import {
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  ChartColumn,
  GraduationCap,
  KeyRound,
  Languages,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Shield,
  UserRound,
} from "lucide-react";
import {
  FREQUENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  REGION_OPTIONS,
  ROLE_LABEL,
  formatWhen,
} from "@/lib/domain";
import { refreshPhoto, replaceMyPhoto, updateMyProfile, type ProfilePatch } from "@/lib/profile-api";
import { PHOTO_HINT, readProfilePhoto } from "@/lib/profile-photo";
import { useProfile } from "@/components/shell";
import { Avatar, RoleBadge } from "@/components/brand";
import { cn } from "@/lib/cn";

export function ProfileView() {
  const { profile, setProfile } = useProfile();
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [security, setSecurity] = useState<"senha" | "2fa" | null>(null);
  const [pending, setPending] = useState(false);

  async function save(patch: ProfilePatch) {
    setError(null);
    setNote(null);
    setPending(true);
    try {
      const next = await updateMyProfile({ data: patch });
      setProfile(next);
      setNote("Alterações salvas.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar.");
    } finally {
      setPending(false);
    }
  }

  async function pullPhoto() {
    setPending(true);
    setError(null);
    try {
      const next = await refreshPhoto();
      setProfile(next);
      setPhotoOpen(false);
      setNote("Foto atualizada a partir da conta Google.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar a foto.");
    } finally {
      setPending(false);
    }
  }

  const handle = profile.email.split("@")[0] ?? "usuario";
  const notifyLabel = profile.notifyEmail || profile.notifyPush ? "Ativas" : "Desativadas";

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-5 flex items-start gap-3">
        <span className="grid size-10 place-items-center rounded-control bg-brand/15 text-brand">
          <UserRound className="size-5" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-semibold">Meu Perfil</h1>
          <p className="text-sm text-muted">
            Gerencie suas informações pessoais, preferências e configurações de conta.
          </p>
        </div>
      </header>
      {note ? <p className="mb-3 text-sm text-ok">{note}</p> : null}
      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
      {pending ? <p className="mb-3 text-sm text-muted">Salvando…</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-shell border border-line bg-navy-900 p-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={profile.name} imageUrl={profile.imageUrl} className="size-24 text-xl" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold">{profile.name}</h2>
              <div className="mt-1">
                <RoleBadge role={profile.role} />
              </div>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                <Mail className="size-4 text-brand" />
                <span className="truncate">{profile.email}</span>
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                <UserRound className="size-4 text-brand" />@{handle}
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                <Calendar className="size-4 text-brand" />
                Membro desde {formatWhen(profile.memberSince, false)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPhotoError(null);
              setPhotoOpen(true);
            }}
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-control border border-brand/40 px-3 text-sm font-semibold text-brand"
          >
            <Camera className="size-4" />
            Alterar foto
          </button>
          <p className="mt-3 text-xs text-muted">{PHOTO_HINT}</p>
        </section>

        <section className="rounded-shell border border-line bg-navy-900 p-4">
          <Info icon={Shield} label="Nível de Acesso" value={ROLE_LABEL[profile.role]} />
          <Info icon={MapPin} label="Região de Interesse" value="RMF (CE)" />
          <Info icon={Bell} label="Notificações" value={notifyLabel} />
          <Info icon={ChartColumn} label="Último acesso" value={formatWhen(profile.lastAccess, true)} />
        </section>

        <section className="rounded-shell border border-line bg-navy-900 p-4">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
            <UserRound className="size-5 text-brand" />
            Informações Pessoais
          </h2>
          <Field icon={UserRound} label="Nome completo" value={profile.name} onSave={(name) => save({ name })} />
          <Field icon={Mail} label="E-mail" value={profile.email} locked hint="O e-mail vem da conta Google e define o seu papel." />
          <Field icon={Phone} label="Telefone" value={profile.phone} placeholder="Não informado" onSave={(phone) => save({ phone })} />
          <Field icon={Building2} label="Instituição" value={profile.institution} onSave={(institution) => save({ institution })} />
          <Field icon={GraduationCap} label="Curso" value={profile.course} placeholder="Não informado" onSave={(course) => save({ course })} />
          <Field icon={Briefcase} label="Cargo / Ocupação" value={profile.occupation} placeholder="Não informado" onSave={(occupation) => save({ occupation })} />
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-shell border border-line bg-navy-900 p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
              <SettingsIcon />
              Preferências
            </h2>
            <label className="mb-3 block text-sm">
              <span className="mb-1 flex items-center gap-2 text-muted">
                <MapPin className="size-4 text-brand" />
                Região de Monitoramento
              </span>
              <select
                value={profile.region}
                onChange={(event) => void save({ region: event.target.value })}
                className="h-11 w-full rounded-control border border-line bg-navy-850 px-3"
              >
                {REGION_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="mb-3 block text-sm">
              <span className="mb-1 flex items-center gap-2 text-muted">
                <Languages className="size-4 text-brand" />
                Idiomas
              </span>
              <select
                value={profile.language}
                onChange={(event) => void save({ language: event.target.value })}
                className="h-11 w-full rounded-control border border-line bg-navy-850 px-3"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <Toggle
              label="Notificações por E-mail"
              checked={profile.notifyEmail}
              onChange={(notifyEmail) => void save({ notifyEmail })}
            />
            <Toggle
              label="Notificações por Push (Web)"
              checked={profile.notifyPush}
              onChange={(notifyPush) => void save({ notifyPush })}
            />
            <label className="mt-3 block text-sm">
              <span className="mb-1 block text-muted">Frequência de Alertas</span>
              <select
                value={profile.alertFrequency}
                onChange={(event) => void save({ alertFrequency: event.target.value })}
                className="h-11 w-full rounded-control border border-line bg-navy-850 px-3"
              >
                {FREQUENCY_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          </section>
          <section className="rounded-shell border border-line bg-navy-900 p-4">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
              <Shield className="size-5 text-brand" />
              Segurança
            </h2>
            <button type="button" onClick={() => setSecurity(security === "senha" ? null : "senha")} className="flex h-11 w-full items-center gap-2 text-left text-sm">
              <KeyRound className="size-4 text-brand" />
              Alterar senha
            </button>
            {security === "senha" ? (
              <p className="mb-3 text-sm text-muted">
                Sua senha é gerenciada pela conta Google. Altere-a nas configurações de segurança do Google.
              </p>
            ) : null}
            <button type="button" onClick={() => setSecurity(security === "2fa" ? null : "2fa")} className="flex h-11 w-full items-center justify-between text-left text-sm">
              <span className="flex items-center gap-2">
                <Shield className="size-4 text-brand" />
                Autenticação em duas etapas (2FA)
              </span>
              <span className="text-xs font-semibold text-brand">Via Google</span>
            </button>
            {security === "2fa" ? (
              <p className="text-sm text-muted">
                A verificação em duas etapas fica na conta Google usada para entrar. O F-PluvIA não guarda senha própria.
              </p>
            ) : null}
          </section>
        </div>
      </div>

      {photoOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 px-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-shell border border-line bg-navy-900 p-5">
            <h2 className="font-display text-lg font-semibold">Foto de perfil</h2>
            <p className="mt-2 text-sm text-muted">
              {PHOTO_HINT} O arquivo é conferido antes de substituir a foto do cadastro.
            </p>
            <label className="mt-4 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-line text-sm font-semibold">
              <Camera className="size-4 text-brand" />
              Escolher JPG ou PNG
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  setPhotoError(null);
                  setPending(true);
                  void readProfilePhoto(file)
                    .then((imageUrl) => replaceMyPhoto({ data: { imageUrl } }))
                    .then((next) => {
                      setProfile(next);
                      setPhotoOpen(false);
                      setNote("Foto atualizada no cadastro.");
                    })
                    .catch((cause: unknown) => {
                      setPhotoError(cause instanceof Error ? cause.message : "Não foi possível atualizar a foto.");
                    })
                    .finally(() => setPending(false));
                }}
              />
            </label>
            {photoError ? (
              <p className="mt-2 text-sm text-danger" role="alert">
                {photoError}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPhotoOpen(false)} className="h-11 rounded-control border border-line px-4 text-sm">
                Fechar
              </button>
              <button type="button" onClick={() => void pullPhoto()} className="h-11 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950">
                Atualizar da conta Google
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 text-brand" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </svg>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Shield; label: string; value: string }) {
  return (
    <p className="flex items-start gap-3 border-b border-line py-3 last:border-0">
      <Icon className="mt-0.5 size-4 text-brand" />
      <span>
        <span className="block text-xs text-muted">{label}</span>
        <span className="block text-sm font-semibold">{value}</span>
      </span>
    </p>
  );
}

function Field({
  icon: Icon,
  label,
  value,
  placeholder,
  locked,
  hint,
  onSave,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  placeholder?: string;
  locked?: boolean;
  hint?: string;
  onSave?: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [openHint, setOpenHint] = useState(false);
  return (
    <div className="border-b border-line py-3 last:border-0">
      <div className="flex items-center gap-3">
        <Icon className="size-4 shrink-0 text-brand" />
        <span className="w-36 shrink-0 text-sm text-muted">{label}</span>
        {editing ? (
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && onSave) {
                onSave(draft);
                setEditing(false);
              }
            }}
            className="h-10 min-w-0 flex-1 rounded-nest border border-line bg-navy-850 px-2 text-sm"
            aria-label={label}
          />
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm">{value || placeholder}</span>
        )}
        <button
          type="button"
          aria-label={locked ? `Sobre ${label}` : `Editar ${label}`}
          onClick={() => {
            if (locked) {
              setOpenHint((open) => !open);
              return;
            }
            if (editing && onSave) onSave(draft);
            else setDraft(value);
            setEditing((open) => !open);
          }}
          className="grid size-9 place-items-center rounded-nest text-brand"
        >
          {editing ? "Ok" : <Pencil className="size-4" />}
        </button>
      </div>
      {openHint && hint ? <p className="mt-2 pl-7 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("flex h-7 w-12 items-center rounded-full p-1", checked ? "bg-brand" : "bg-navy-600")}
      >
        <span className={cn("size-5 rounded-full bg-paper", checked && "translate-x-5")} />
      </button>
    </div>
  );
}
