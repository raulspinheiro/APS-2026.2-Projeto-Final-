// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Camera, UserRound } from "lucide-react";
import { LANGUAGE_OPTIONS, REGION_OPTIONS, ROLE_LABEL, type Role } from "@/lib/domain";
import { PHOTO_HINT, readProfilePhoto } from "@/lib/profile-photo";
import { getManagedUser, updateUser } from "@/lib/profile-api";
import { Avatar, RoleBadge } from "@/components/brand";

export function ManagedProfile({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [phone, setPhone] = useState("");
  const [course, setCourse] = useState("");
  const [occupation, setOccupation] = useState("");
  const [region, setRegion] = useState<string>(REGION_OPTIONS[0]);
  const [language, setLanguage] = useState<string>(LANGUAGE_OPTIONS[0]);
  const [role, setRole] = useState<string>("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<string | null | undefined>(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    getManagedUser({ data: { userId } })
      .then((profile) => {
        if (cancel) return;
        setName(profile.name);
        setEmail(profile.email);
        setInstitution(profile.institution);
        setPhone(profile.phone);
        setCourse(profile.course);
        setOccupation(profile.occupation);
        setRegion(profile.region);
        setLanguage(profile.language);
        setRole(profile.role);
        setImageUrl(profile.imageUrl);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancel) return;
        setError(cause instanceof Error ? cause.message : "Usuário não encontrado");
        setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [userId]);

  function onFile(file: File | undefined) {
    setNote(null);
    setPhotoError(null);
    if (!file) return;
    void readProfilePhoto(file)
      .then((result) => {
        setImageFile(result);
        setImageUrl(result);
        setPhotoError(null);
      })
      .catch((cause: unknown) => {
        setImageFile(undefined);
        setPhotoError(cause instanceof Error ? cause.message : "Não foi possível ler a imagem.");
      });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (photoError) return;
    setPending(true);
    setError(null);
    setNote(null);
    try {
      await updateUser({
        data: {
          userId,
          name,
          institution,
          phone,
          course,
          occupation,
          region,
          language,
          ...(imageFile !== undefined ? { imageUrl: imageFile } : {}),
        },
      });
      setNote("Alterações salvas no banco de dados.");
      setImageFile(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar.");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <p className="text-sm text-muted">Carregando perfil…</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5 flex items-start gap-3">
        <span className="grid size-10 place-items-center rounded-control bg-brand/15 text-brand">
          <UserRound className="size-5" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-semibold">Perfil de Usuário</h1>
          <p className="text-sm text-muted">Edite os dados de texto e a foto deste cadastro.</p>
        </div>
      </header>

      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
      {note ? <p className="mb-3 text-sm text-ok">{note}</p> : null}

      {!email && error ? (
        <Link to="/usuarios" className="text-sm font-semibold text-brand">
          Voltar para Gerenciar Usuários
        </Link>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="space-y-4 rounded-shell border border-line bg-navy-900 p-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={name || "Usuário"} imageUrl={imageUrl} className="size-20 text-lg" />
            <div>
              {role ? <RoleBadge role={role in ROLE_LABEL ? (role as Role) : "comum"} /> : null}
              <label className="mt-3 flex h-11 cursor-pointer items-center gap-2 rounded-control border border-line px-3 text-sm font-semibold">
                <Camera className="size-4 text-brand" />
                Trocar foto
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  className="sr-only"
                  onChange={(event) => onFile(event.target.files?.[0])}
                />
              </label>
              <p className="mt-2 max-w-xs text-xs text-muted">{PHOTO_HINT} A nova imagem substitui a foto já cadastrada.</p>
              {photoError ? (
                <p className="mt-2 max-w-xs text-sm text-danger" role="alert">
                  {photoError}
                </p>
              ) : null}
            </div>
          </div>

          <TextField label="Nome completo" value={name} onChange={setName} />
          <label className="block text-sm">
            E-mail
            <input value={email} readOnly className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3 text-muted" />
          </label>
          <TextField label="Instituição" value={institution} onChange={setInstitution} />
          <TextField label="Telefone" value={phone} onChange={setPhone} />
          <TextField label="Curso" value={course} onChange={setCourse} />
          <TextField label="Cargo / Ocupação" value={occupation} onChange={setOccupation} />
          <label className="block text-sm">
            Região
            <select value={region} onChange={(event) => setRegion(event.target.value)} className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3">
              {REGION_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Idioma
            <select value={language} onChange={(event) => setLanguage(event.target.value)} className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3">
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <p className="text-xs text-faint">Tipo atual: {role ? ROLE_LABEL[role in ROLE_LABEL ? (role as Role) : "comum"] : "—"}. O tipo muda em Gerenciar Usuários.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="h-11 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950 disabled:opacity-70">
              {pending ? "Salvando…" : "Salvar alterações"}
            </button>
            <button type="button" onClick={() => void navigate({ to: "/usuarios" })} className="h-11 rounded-control border border-line px-4 text-sm font-semibold">
              Voltar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-11 w-full rounded-control border border-line bg-navy-850 px-3" />
    </label>
  );
}
