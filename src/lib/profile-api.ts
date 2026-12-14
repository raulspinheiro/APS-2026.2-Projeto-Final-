// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { adaptarAutenticacao } from "@/lib/adaptador-autenticacao";
import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { podeOperarAlertas } from "@/lib/regras-alerta";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  FREQUENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  REGION_OPTIONS,
  classifyEmail,
  destinationFor,
  safeImage,
  type AccountStatus,
  type ActivityStatus,
  type ConsentPreview,
  type Profile,
  type Role,
} from "@/lib/domain";

type ProfileRow = {
  id_usuario: string;
  email: string;
  name: string;
  url_imagem: string | null;
  instituicao: string;
  tipo: string;
  telefone: string;
  curso: string;
  cargo: string;
  regiao: string;
  idioma: string;
  notificar_email: unknown;
  notificar_push: unknown;
  frequencia_alerta: string;
  id_municipio: unknown;
  situacao: string;
  vinculado: unknown;
  membro_desde: unknown;
  ultimo_acesso: unknown;
};

type Identity = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  /** E-mail confirmado pelo provedor (Google). Cadastro por e-mail e senha chega como false. */
  verified: boolean;
};

/**
 * Papel inicial a partir do e-mail. Só um e-mail confirmado pelo Google pode virar administrador ou pesquisador;
 * no cadastro por e-mail e senha não há confirmação, então qualquer um digitaria o e-mail do administrador ou um
 * domínio institucional. Esses cadastros entram como comum, e o administrador promove depois se quiser.
 */
function classifyIdentity(identity: Identity): { role: Role; institution: string } {
  if (!identity.verified) return { role: "comum", institution: "Conta pessoal" };
  return classifyEmail(identity.email);
}

function flag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function asRole(value: string): Role {
  if (value === "pesquisador" || value === "operador" || value === "administrador") return value;
  return "comum";
}

function asStatus(value: string): AccountStatus {
  return value === "inativo" ? "inativo" : "ativo";
}

function mapProfile(row: ProfileRow): Profile {
  return {
    userId: row.id_usuario,
    email: row.email,
    name: row.name,
    imageUrl: safeImage(row.url_imagem),
    institution: row.instituicao,
    role: asRole(row.tipo),
    phone: row.telefone,
    course: row.curso,
    occupation: row.cargo,
    region: row.regiao,
    language: row.idioma,
    notifyEmail: flag(row.notificar_email),
    notifyPush: flag(row.notificar_push),
    alertFrequency: row.frequencia_alerta,
    municipioId: row.id_municipio === null || row.id_municipio === undefined ? null : Number(row.id_municipio),
    status: asStatus(row.situacao),
    linked: flag(row.vinculado),
    memberSince: asIso(row.membro_desde),
    lastAccess: asIso(row.ultimo_acesso),
  };
}

function optionalBool(value: boolean | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new Error("Valor inválido");
  return value;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function isUniqueViolation(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string };
  return candidate?.code === "23505" || /unique/i.test(candidate?.message ?? "");
}

async function loadIdentity(userId: string): Promise<Identity> {
  const sql = await getSql();
  const rows = await sql<{ email: string; name: string; image: string | null; verified: boolean | null }>`
    select email, name, image, "emailVerified" as verified from "user" where id = ${userId} limit 1
  `;
  const row = rows[0];
  if (!row?.email) throw new Error("Unauthorized");
  return {
    id: userId,
    email: row.email.trim().toLowerCase(),
    name: row.name?.trim() || "Usuário",
    image: safeImage(row.image),
    verified: row.verified === true,
  };
}

async function touch(userId: string): Promise<Profile | null> {
  const sql = await getSql();
  const rows = await sql<ProfileRow>`
    update profiles
    set ultimo_acesso = now()
    where id_usuario = ${userId}
    returning *
  `;
  return rows[0] ? mapProfile(rows[0]) : null;
}

async function findProfile(userId: string): Promise<Profile | null> {
  const sql = await getSql();
  const direct = await sql<ProfileRow>`
    select * from profiles where id_usuario = ${userId} limit 1
  `;
  if (direct[0]) return touch(userId);

  const identity = await loadIdentity(userId);
  // Sem e-mail confirmado, não assume um perfil pré-cadastrado pelo administrador nem o de outra pessoa.
  if (!identity.verified) return null;
  const email = identity.email;
  const byEmail = await sql<ProfileRow>`
    select * from profiles
    where lower(email) = ${email}
    order by vinculado desc, ultimo_acesso desc
    limit 1
  `;
  if (!byEmail[0]) return null;

  const keptId = byEmail[0].id_usuario;
  if (keptId !== userId) {
    await sql`update emergency_activations set id_usuario = ${userId} where id_usuario = ${keptId}`;
    await sql`
      update profiles
      set id_usuario = ${userId},
          email = ${email},
          vinculado = true,
          url_imagem = coalesce(url_imagem, ${identity.image}),
          ultimo_acesso = now()
      where id_usuario = ${keptId}
    `;
  }
  await dropOtherEmails(email, userId);
  return touch(userId);
}

const autenticacao = adaptarAutenticacao({ buscarPerfil: findProfile });

export async function requireActive(userId: string): Promise<Profile> {
  return autenticacao.exigirAtivo(userId);
}

export async function requireAdmin(userId: string): Promise<Profile> {
  return autenticacao.exigirAdmin(userId);
}

export type EntryResult =
  | { kind: "consent"; preview: ConsentPreview }
  | { kind: "blocked" }
  | { kind: "go"; to: "/inicio" };

export const resolveEntry = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<EntryResult> => {
    const profile = await findProfile(context.userId);
    if (!profile) {
      const identity = await loadIdentity(context.userId);
      const classified = classifyIdentity(identity);
      return {
        kind: "consent",
        preview: {
          name: identity.name,
          email: identity.email,
          imageUrl: identity.image,
          institution: classified.institution,
          role: classified.role,
        },
      };
    }
    if (profile.status !== "ativo") return { kind: "blocked" };
    return { kind: "go", to: destinationFor(profile.role) };
  });

export type AcceptResult =
  | { outcome: "created" }
  | { outcome: "existing"; to: "/inicio" }
  | { outcome: "blocked" };

export const acceptConsent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AcceptResult> => {
    const existing = await findProfile(context.userId);
    if (existing) {
      if (existing.status !== "ativo") return { outcome: "blocked" };
      return { outcome: "existing", to: destinationFor(existing.role) };
    }
    const identity = await loadIdentity(context.userId);
    const classified = classifyIdentity(identity);
    const sql = await getSql();
    const already = await sql<ProfileRow>`
      select * from profiles where lower(email) = ${identity.email} limit 1
    `;
    if (already[0]) {
      const linked = await findProfile(context.userId);
      if (!linked) throw new Error("Já existe um usuário com este e-mail.");
      if (linked.status !== "ativo") return { outcome: "blocked" };
      return { outcome: "existing", to: destinationFor(linked.role) };
    }
    try {
      await sql`
        insert into profiles (
          id_usuario, email, name, url_imagem, instituicao, tipo, vinculado, situacao
        ) values (
          ${context.userId},
          ${identity.email},
          ${identity.name},
          ${identity.image},
          ${classified.institution},
          ${classified.role},
          true,
          'ativo'
        )
      `;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const linked = await findProfile(context.userId);
      if (!linked || linked.status !== "ativo") return { outcome: "blocked" };
      return { outcome: "existing", to: destinationFor(linked.role) };
    }
    return { outcome: "created" };
  });

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Profile | null> => findProfile(context.userId));

export type ProfilePatch = {
  name?: string;
  phone?: string;
  institution?: string;
  course?: string;
  occupation?: string;
  region?: string;
  language?: string;
  notifyEmail?: boolean;
  notifyPush?: boolean;
  alertFrequency?: string;
};

function applyPatch(current: Profile, patch: ProfilePatch): Profile {
  const region = patch.region ?? current.region;
  const language = patch.language ?? current.language;
  const alertFrequency = patch.alertFrequency ?? current.alertFrequency;
  if (!REGION_OPTIONS.includes(region as (typeof REGION_OPTIONS)[number])) {
    throw new Error("Região inválida");
  }
  if (!LANGUAGE_OPTIONS.includes(language as (typeof LANGUAGE_OPTIONS)[number])) {
    throw new Error("Idioma inválido");
  }
  if (!FREQUENCY_OPTIONS.includes(alertFrequency as (typeof FREQUENCY_OPTIONS)[number])) {
    throw new Error("Frequência inválida");
  }
  const name = patch.name !== undefined ? text(patch.name, 120) : current.name;
  if (name.length < 2) throw new Error("Informe o nome completo");
  return {
    ...current,
    name,
    phone: patch.phone !== undefined ? text(patch.phone, 40) : current.phone,
    institution:
      patch.institution !== undefined ? text(patch.institution, 160) : current.institution,
    course: patch.course !== undefined ? text(patch.course, 120) : current.course,
    occupation: patch.occupation !== undefined ? text(patch.occupation, 80) : current.occupation,
    region,
    language,
    notifyEmail: optionalBool(patch.notifyEmail, current.notifyEmail),
    notifyPush: optionalBool(patch.notifyPush, current.notifyPush),
    alertFrequency,
  };
}

async function writeProfile(next: Profile): Promise<Profile> {
  const sql = await getSql();
  const rows = await sql<ProfileRow>`
    update profiles set
      name = ${next.name},
      telefone = ${next.phone},
      instituicao = ${next.institution},
      curso = ${next.course},
      cargo = ${next.occupation},
      regiao = ${next.region},
      id_municipio = (select id_municipio from municipio where nome = ${next.region}),
      idioma = ${next.language},
      notificar_email = ${next.notifyEmail},
      notificar_push = ${next.notifyPush},
      frequencia_alerta = ${next.alertFrequency},
      tipo = ${next.role},
      situacao = ${next.status},
      url_imagem = ${next.imageUrl}
    where id_usuario = ${next.userId}
    returning *
  `;
  if (!rows[0]) throw new Error("Usuário não encontrado");
  return mapProfile(rows[0]);
}

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): ProfilePatch => {
    if (!input || typeof input !== "object") throw new Error("Dados inválidos");
    return input as ProfilePatch;
  })
  .handler(async ({ context, data }) => {
    const current = await requireActive(context.userId);
    return writeProfile(applyPatch(current, data));
  });

export const refreshPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const current = await requireActive(context.userId);
    const identity = await loadIdentity(context.userId);
    return writeProfile({ ...current, imageUrl: identity.image });
  });

export const replaceMyPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): { imageUrl: string } => {
    const imageUrl = parseImage((input as { imageUrl?: unknown } | null)?.imageUrl);
    if (!imageUrl) throw new Error("Envie a foto de perfil.");
    return { imageUrl };
  })
  .handler(async ({ context, data }) => {
    const current = await requireActive(context.userId);
    return writeProfile({ ...current, imageUrl: data.imageUrl });
  });

export type UserQuery = {
  q: string;
  role: "todos" | Role;
  activity: "todos" | ActivityStatus;
  page: number;
};

export type ListedUser = Profile & { activity: ActivityStatus };

export type UserPage = {
  rows: ListedUser[];
  total: number;
  page: number;
  pageSize: number;
  counts: { todos: number; comum: number; pesquisador: number; operador: number; administrador: number };
};

const ROLES = new Set<Role>(["comum", "pesquisador", "operador", "administrador"]);
const ACTIVITIES = new Set<ActivityStatus>(["super_ativo", "ativo", "dormente", "inativo"]);
const LIST_LIMIT = 200;

function asActivity(value: string): ActivityStatus {
  if (value === "super_ativo" || value === "ativo" || value === "dormente") return value;
  return "inativo";
}

export const listUsers = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): UserQuery => {
    const raw = (input ?? {}) as Partial<UserQuery>;
    const role = raw.role && (raw.role === "todos" || ROLES.has(raw.role)) ? raw.role : "todos";
    const activity =
      raw.activity && (raw.activity === "todos" || ACTIVITIES.has(raw.activity)) ? raw.activity : "todos";
    const page = Number.isFinite(raw.page) ? Math.max(1, Math.floor(Number(raw.page))) : 1;
    return { q: text(raw.q, 80), role, activity, page };
  })
  .handler(async ({ context, data }): Promise<UserPage> => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const like = `%${data.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    const totalRows = await sql<{ n: number }>`
      select count(*)::int as n from profiles
      where (name ilike ${like} escape '\\' or email ilike ${like} escape '\\' or instituicao ilike ${like} escape '\\')
        and (${data.role} = 'todos' or tipo = ${data.role})
        and (${data.activity} = 'todos' or ${data.activity} = (
          case
            when vinculado is not true then 'inativo'
            when ultimo_acesso >= now() - interval '24 hours' then 'super_ativo'
            when ultimo_acesso >= now() - interval '30 days' then 'ativo'
            when ultimo_acesso >= now() - interval '90 days' then 'dormente'
            else 'inativo'
          end
        ))
    `;
    const offset = (data.page - 1) * LIST_LIMIT;
    const rows = await sql<ProfileRow & { activity: string }>`
      select *,
        case
          when vinculado is not true then 'inativo'
          when ultimo_acesso >= now() - interval '24 hours' then 'super_ativo'
          when ultimo_acesso >= now() - interval '30 days' then 'ativo'
          when ultimo_acesso >= now() - interval '90 days' then 'dormente'
          else 'inativo'
        end as activity
      from profiles
      where (name ilike ${like} escape '\\' or email ilike ${like} escape '\\' or instituicao ilike ${like} escape '\\')
        and (${data.role} = 'todos' or tipo = ${data.role})
        and (${data.activity} = 'todos' or ${data.activity} = (
          case
            when vinculado is not true then 'inativo'
            when ultimo_acesso >= now() - interval '24 hours' then 'super_ativo'
            when ultimo_acesso >= now() - interval '30 days' then 'ativo'
            when ultimo_acesso >= now() - interval '90 days' then 'dormente'
            else 'inativo'
          end
        ))
      order by ultimo_acesso desc
      limit ${LIST_LIMIT} offset ${offset}
    `;
    const grouped = await sql<{ role: string; n: number }>`
      select tipo as role, count(*)::int as n from profiles group by tipo
    `;
    const counts = { todos: 0, comum: 0, pesquisador: 0, operador: 0, administrador: 0 };
    for (const group of grouped) {
      const n = Number(group.n) || 0;
      counts.todos += n;
      if (group.role === "comum" || group.role === "pesquisador" || group.role === "operador" || group.role === "administrador") {
        counts[group.role] = n;
      }
    }
    return {
      rows: rows.map((row) => ({ ...mapProfile(row), activity: asActivity(row.activity) })),
      total: Number(totalRows[0]?.n ?? 0),
      page: data.page,
      pageSize: LIST_LIMIT,
      counts,
    };
  });

export type CreateUserInput = { name: string; email: string; institution: string; imageUrl: string };

export const createUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): CreateUserInput => {
    const raw = (input ?? {}) as Partial<CreateUserInput>;
    const email = text(raw.email, 160).toLowerCase();
    const name = text(raw.name, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("E-mail inválido");
    if (name.length < 2) throw new Error("Informe o nome completo");
    const imageUrl = parseImage(raw.imageUrl);
    if (!imageUrl) throw new Error("Envie a foto de perfil.");
    return { name, email, institution: text(raw.institution, 160), imageUrl };
  })
  .handler(async ({ context, data }) => {
    await requireAdmin(context.userId);
    const classified = classifyEmail(data.email);
    const institution = data.institution || classified.institution;
    if (!data.imageUrl) throw new Error("Envie a foto de perfil.");
    const sql = await getSql();
    try {
      const rows = await sql<ProfileRow>`
        insert into profiles (
          id_usuario, email, name, url_imagem, instituicao, tipo, vinculado, situacao
        ) values (
          ${`invite_${crypto.randomUUID()}`},
          ${data.email},
          ${data.name},
          ${data.imageUrl},
          ${institution},
          ${classified.role},
          false,
          'ativo'
        )
        returning *
      `;
      return mapProfile(rows[0]!);
    } catch (error) {
      if (isUniqueViolation(error)) throw new Error("Já existe um usuário com este e-mail.");
      throw error;
    }
  });

export type AdminUpdateInput = {
  userId: string;
  name?: string;
  institution?: string;
  phone?: string;
  course?: string;
  occupation?: string;
  region?: string;
  language?: string;
  role?: Role;
  imageUrl?: string | null;
};

function parseImage(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("Envie uma imagem.");
  const match = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match) throw new Error("Use um arquivo JPG ou PNG.");
  const payload = match[2]!.replace(/\s/g, "");
  const pad = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((payload.length * 3) / 4) - pad;
  if (bytes < 10 * 1024) throw new Error("A imagem deve ter no mínimo 10 KB.");
  if (bytes > 5 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 5 MB.");
  const raw = Buffer.from(payload, "base64");
  const kind = match[1]!.toLowerCase() === "png" ? "png" : "jpeg";
  const size = measureImage(raw, kind);
  if (!size || size.width !== size.height) {
    throw new Error("A imagem deve ter proporção 1 × 1.");
  }
  const mime = kind === "png" ? "png" : "jpeg";
  return `data:image/${mime};base64,${payload}`;
}

function measureImage(raw: Buffer, kind: "png" | "jpeg"): { width: number; height: number } | null {
  if (kind === "png") {
    if (raw.length < 24 || raw[0] !== 0x89 || raw.toString("ascii", 1, 4) !== "PNG") return null;
    return { width: raw.readUInt32BE(16), height: raw.readUInt32BE(20) };
  }
  if (raw.length < 4 || raw[0] !== 0xff || raw[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 8 < raw.length) {
    if (raw[offset] !== 0xff) return null;
    const marker = raw[offset + 1] ?? 0;
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      offset += 2;
      continue;
    }
    const length = raw.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > raw.length) return null;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { width: raw.readUInt16BE(offset + 7), height: raw.readUInt16BE(offset + 5) };
    }
    offset += 2 + length;
  }
  return null;
}

export const updateUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): AdminUpdateInput => {
    const raw = (input ?? {}) as Partial<AdminUpdateInput> & { imageUrl?: unknown };
    const userId = text(raw.userId, 200);
    if (!userId) throw new Error("Usuário inválido");
    if (raw.role && !ROLES.has(raw.role)) throw new Error("Papel inválido");
    return {
      userId,
      name: raw.name,
      institution: raw.institution,
      phone: raw.phone,
      course: raw.course,
      occupation: raw.occupation,
      region: raw.region,
      language: raw.language,
      role: raw.role,
      imageUrl: parseImage(raw.imageUrl),
    };
  })
  .handler(async ({ context, data }) => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const rows = await sql<ProfileRow>`
      select * from profiles where id_usuario = ${data.userId} limit 1
    `;
    const target = rows[0] ? mapProfile(rows[0]) : null;
    if (!target) throw new Error("Usuário não encontrado");
    const role = data.role ?? target.role;
    const patched = applyPatch(target, {
      name: data.name,
      institution: data.institution,
      phone: data.phone,
      course: data.course,
      occupation: data.occupation,
      region: data.region,
      language: data.language,
    });
    return writeProfile({
      ...patched,
      role,
      imageUrl: data.imageUrl === undefined ? target.imageUrl : data.imageUrl,
    });
  });

async function dropOtherEmails(email: string, keepUserId: string): Promise<void> {
  const sql = await getSql();
  const extras = await sql<{ id_usuario: string }>`
    select id_usuario from profiles
    where lower(email) = ${email} and id_usuario <> ${keepUserId}
  `;
  for (const extra of extras) {
    await sql`delete from emergency_activations where id_usuario = ${extra.id_usuario}`;
    await sql`delete from profiles where id_usuario = ${extra.id_usuario}`;
  }
}

export const changeUserRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): { userId: string; role: Role } => {
    const raw = (input ?? {}) as { userId?: unknown; role?: unknown };
    const userId = text(raw.userId, 200);
    if (!userId) throw new Error("Usuário inválido");
    if (typeof raw.role !== "string" || !ROLES.has(raw.role as Role)) throw new Error("Papel inválido");
    return { userId, role: raw.role as Role };
  })
  .handler(async ({ context, data }) => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const rows = await sql<ProfileRow>`
      select * from profiles where id_usuario = ${data.userId} limit 1
    `;
    const target = rows[0] ? mapProfile(rows[0]) : null;
    if (!target) throw new Error("Usuário não encontrado");
    const email = target.email.trim().toLowerCase();
    const updated = await sql<ProfileRow>`
      update profiles
      set tipo = ${data.role},
          email = ${email}
      where id_usuario = ${data.userId}
      returning *
    `;
    await dropOtherEmails(email, data.userId);
    if (!updated[0]) throw new Error("Usuário não encontrado");
    return mapProfile(updated[0]);
  });

export const getManagedUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): { userId: string } => {
    const userId = text((input as { userId?: unknown } | null)?.userId, 200);
    if (!userId) throw new Error("Usuário inválido");
    return { userId };
  })
  .handler(async ({ context, data }) => {
    await requireAdmin(context.userId);
    const sql = await getSql();
    const rows = await sql<ProfileRow>`
      select * from profiles where id_usuario = ${data.userId} limit 1
    `;
    if (!rows[0]) throw new Error("Usuário não encontrado");
    return mapProfile(rows[0]);
  });

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown): { userId: string } => {
    const userId = text((input as { userId?: unknown } | null)?.userId, 200);
    if (!userId) throw new Error("Usuário inválido");
    return { userId };
  })
  .handler(async ({ context, data }) => {
    const admin = await requireAdmin(context.userId);
    if (data.userId === admin.userId) throw new Error("Você não pode excluir a própria conta.");
    const sql = await getSql();
    const rows = await sql<ProfileRow>`
      select * from profiles where id_usuario = ${data.userId} limit 1
    `;
    const target = rows[0] ? mapProfile(rows[0]) : null;
    if (!target) throw new Error("Usuário não encontrado");
    if (target.role === "administrador") {
      const admins = await sql<{ n: number }>`
        select count(*)::int as n from profiles where tipo = 'administrador'
      `;
      if (Number(admins[0]?.n ?? 0) <= 1) throw new Error("Mantenha ao menos um administrador.");
    }
    await sql`delete from emergency_activations where id_usuario = ${data.userId}`;
    await sql`delete from profiles where id_usuario = ${data.userId}`;
    await sql`delete from "user" where id = ${data.userId}`;
    return { ok: true as const };
  });

export type Activation = {
  at: string;
  actorName: string;
  level: string;
  note: string;
};

async function readLatest(): Promise<Activation | null> {
  const sql = await getSql();
  const rows = await sql<{
    nome_ator: string;
    nivel: string;
    observacao: string;
    criado_em: unknown;
  }>`
    select nome_ator, nivel, observacao, criado_em
    from emergency_activations
    order by criado_em desc
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    at: asIso(row.criado_em),
    actorName: row.nome_ator,
    level: row.nivel,
    note: row.observacao,
  };
}

export const latestActivation = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Activation | null> => {
    await requireActive(context.userId);
    return readLatest();
  });

/** Aciona os protocolos de emergência: só administrador e Operador - Defesa Civil, com trava de 60 s. */
export const activateEmergency = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Activation> => {
    const profile = await requireActive(context.userId);
    if (!podeOperarAlertas(profile.role))
      throw new Error("Somente administradores e operadores da Defesa Civil acionam os protocolos de emergência.");
    const current = await readLatest();
    if (current && Date.now() - new Date(current.at).getTime() < 60_000) return current;
    const sql = await getSql();
    const rows = await sql<{
      nome_ator: string;
      nivel: string;
      observacao: string;
      criado_em: unknown;
    }>`
      insert into emergency_activations (id_usuario, nome_ator, nivel, observacao)
      values (
        ${context.userId},
        ${profile.name},
        'Alto',
        'Protocolos de emergência acionados para a RMF'
      )
      returning nome_ator, nivel, observacao, criado_em
    `;
    const row = rows[0]!;
    return {
      at: asIso(row.criado_em),
      actorName: row.nome_ator,
      level: row.nivel,
      note: row.observacao,
    };
  });

export const databaseSummary = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const profile = await requireActive(context.userId);
    const sql = await getSql();
    const activations = await sql<{ n: number }>`
      select count(*)::int as n from emergency_activations
    `;
    if (profile.role !== "administrador") {
      return {
        admin: false as const,
        activations: Number(activations[0]?.n ?? 0),
      };
    }
    const users = await sql<{ n: number }>`select count(*)::int as n from profiles`;
    const linked = await sql<{ n: number }>`
      select count(*)::int as n from profiles where vinculado = true
    `;
    return {
      admin: true as const,
      users: Number(users[0]?.n ?? 0),
      linked: Number(linked[0]?.n ?? 0),
      activations: Number(activations[0]?.n ?? 0),
    };
  });
