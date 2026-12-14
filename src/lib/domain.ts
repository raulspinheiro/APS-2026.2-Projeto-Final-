// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * E-mail do administrador, lido de ADMIN_EMAIL no .env do servidor (fica fora do repositório público).
 * No navegador vale "", porque a classificação dos papéis só acontece no servidor (profile-api.ts).
 */
export const ADMIN_EMAIL = (
  (typeof process !== "undefined" && process.env?.ADMIN_EMAIL) ||
  ""
)
  .trim()
  .toLowerCase();

export type Role = "comum" | "pesquisador" | "operador" | "administrador";
export type AccountStatus = "ativo" | "inativo";
export type ActivityStatus = "super_ativo" | "ativo" | "dormente" | "inativo";

export const ROLE_LABEL: Record<Role, string> = {
  comum: "Comum",
  pesquisador: "Pesquisador",
  operador: "Operador - Defesa Civil",
  administrador: "Administrador",
};

export const ACTIVITY_LABEL: Record<ActivityStatus, string> = {
  super_ativo: "Super Ativo",
  ativo: "Ativo",
  dormente: "Dormente",
  inativo: "Inativo",
};

export const ACTIVITY_HINT: Record<ActivityStatus, string> = {
  super_ativo: "entrou nas últimas 24 h",
  ativo: "entrou entre 24 h e 30 dias",
  dormente: "entrou entre 30 e 90 dias",
  inativo: "entrou há mais de 90 dias ou ainda não acessou",
};

export const REGION_OPTIONS = [
  "Região Metropolitana de Fortaleza (RMF)",
  // Os 19 municípios da RMF, iguais aos nomes da tabela municipio (o perfil se liga por nome).
  "Aquiraz",
  "Cascavel",
  "Caucaia",
  "Chorozinho",
  "Eusébio",
  "Fortaleza",
  "Guaiúba",
  "Horizonte",
  "Itaitinga",
  "Maracanaú",
  "Maranguape",
  "Pacajus",
  "Pacatuba",
  "Paracuru",
  "Paraipaba",
  "Pindoretama",
  "São Gonçalo do Amarante",
  "São Luís do Curu",
  "Trairi",
] as const;

export const LANGUAGE_OPTIONS = ["Português (Brasil)", "English"] as const;
export const FREQUENCY_OPTIONS = ["Imediata", "A cada hora", "Resumo diário"] as const;

export type Profile = {
  userId: string;
  email: string;
  name: string;
  imageUrl: string | null;
  institution: string;
  role: Role;
  phone: string;
  course: string;
  occupation: string;
  region: string;
  language: string;
  notifyEmail: boolean;
  notifyPush: boolean;
  alertFrequency: string;
  /** Município da RMF ligado ao perfil (null = toda a RMF). Derivado da região escolhida. */
  municipioId: number | null;
  status: AccountStatus;
  linked: boolean;
  memberSince: string;
  lastAccess: string;
};

export type ConsentPreview = {
  name: string;
  email: string;
  imageUrl: string | null;
  institution: string;
  role: Role;
};

const PERSONAL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "outlook.com",
  "outlook.com.br",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.com.br",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "uol.com.br",
  "bol.com.br",
  "terra.com.br",
  "ig.com.br",
  "globo.com",
  "r7.com",
  "aol.com",
  "gmx.com",
  "email.com",
  "zipmail.com.br",
]);

const NAMED_INSTITUTIONS: Record<string, string> = {
  "ifce.edu.br": "IFCE - Campus Maracanaú",
  "ufc.br": "UFC - Campus Fortaleza",
  "funceme.br": "FUNCEME",
  "inpe.br": "INPE",
  "defesa.gov.br": "Defesa Civil - CE",
  "sema.ce.gov.br": "SEMA - CE",
  "ce.gov.br": "Governo do Estado do Ceará",
  "inmet.gov.br": "INMET",
  "cemaden.gov.br": "CEMADEN",
};

const INSTITUTIONAL_SUFFIXES = [
  ".edu.br",
  ".edu",
  ".gov.br",
  ".gov",
  ".mil.br",
  ".mil",
  ".jus.br",
  ".ac.br",
  ".def.br",
];

function namedInstitution(domain: string): string | null {
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i += 1) {
    const parent = parts.slice(i).join(".");
    const named = NAMED_INSTITUTIONS[parent];
    if (named) return named;
  }
  return NAMED_INSTITUTIONS[domain] ?? null;
}

function isInstitutional(domain: string): boolean {
  if (namedInstitution(domain)) return true;
  return INSTITUTIONAL_SUFFIXES.some((suffix) => domain.endsWith(suffix));
}

function fallbackInstitution(domain: string): string {
  const skip = new Set([
    "edu",
    "gov",
    "mil",
    "jus",
    "ac",
    "br",
    "com",
    "org",
    "aluno",
    "www",
    "id",
  ]);
  const core = domain.split(".").find((part) => !skip.has(part) && part.length > 1);
  return (core ?? domain).toUpperCase();
}

export function classifyEmail(email: string): { role: Role; institution: string } {
  const normalized = email.trim().toLowerCase();
  if (ADMIN_EMAIL && normalized === ADMIN_EMAIL) {
    return { role: "administrador", institution: "IFCE - Campus Maracanaú" };
  }
  const domain = normalized.split("@")[1] ?? "";
  if (!domain || PERSONAL_DOMAINS.has(domain) || !isInstitutional(domain)) {
    return { role: "comum", institution: "Conta pessoal" };
  }
  return {
    role: "pesquisador",
    institution: namedInstitution(domain) ?? fallbackInstitution(domain),
  };
}

export function activityOf(input: { linked: boolean; lastAccess: string }, now = Date.now()): ActivityStatus {
  if (!input.linked) return "inativo";
  const then = new Date(input.lastAccess).getTime();
  if (Number.isNaN(then)) return "inativo";
  const age = now - then;
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  if (age <= 24 * hour) return "super_ativo";
  if (age <= 30 * day) return "ativo";
  if (age <= 90 * day) return "dormente";
  return "inativo";
}

/** Tela inicial depois do login: todos os papéis começam pelo painel /inicio (fluxo de telas v5). */
export function destinationFor(_role: Role): "/inicio" {
  return "/inicio";
}

export function safeImage(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("data:image/")) {
    const headerEnd = url.indexOf(",");
    const header = headerEnd > 0 ? url.slice(0, headerEnd) : "";
    if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64$/i.test(header)) return null;
    if (url.length > 7_000_000) return null;
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function formatWhen(iso: string, withTime: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Fortaleza",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export const PAGE_SIZE = 10;

export const HOURLY = [
  { hour: "00h", mm: 18 },
  { hour: "02h", mm: 14 },
  { hour: "04h", mm: 22 },
  { hour: "06h", mm: 28 },
  { hour: "08h", mm: 36 },
  { hour: "10h", mm: 48 },
  { hour: "12h", mm: 70 },
  { hour: "14h", mm: 92 },
  { hour: "16h", mm: 110 },
  { hour: "18h", mm: 74 },
  { hour: "20h", mm: 48 },
  { hour: "22h", mm: 36 },
  { hour: "24h", mm: 42 },
] as const;

export const FORECAST = [
  { hour: "15h", mm: 60, level: "Alto" },
  { hour: "16h", mm: 45, level: "Médio" },
  { hour: "17h", mm: 20, level: "Baixo" },
  { hour: "18h", mm: 10, level: "Baixo" },
] as const;

export const REGION_RISK = [
  { name: "Fortaleza", level: "Alto", pct: 92 },
  { name: "Maracanaú", level: "Médio", pct: 70 },
  { name: "Caucaia", level: "Médio", pct: 64 },
  { name: "Eusébio", level: "Baixo", pct: 38 },
  { name: "Pacatuba", level: "Baixo", pct: 32 },
] as const;

export const ALERTS = [
  {
    id: "rmf-alto",
    title: "Risco alto de inundação",
    area: "Fortaleza (RMF)",
    level: "Alto",
    detail: "Chuva intensa prevista para a RMF nas próximas horas.",
  },
  {
    id: "maracanau",
    title: "Acúmulo em áreas baixas",
    area: "Maracanaú",
    level: "Médio",
    detail: "Atenção a alagamentos pontuais nas próximas horas.",
  },
  {
    id: "caucaia",
    title: "Monitoramento de drenagem",
    area: "Caucaia",
    level: "Baixo",
    detail: "Tendência de redução após o pico da tarde.",
  },
] as const;

export const MARKERS = [
  { id: "fortaleza", name: "Fortaleza", kind: "alerta", left: "57%", top: "46%" },
  { id: "mucuripe", name: "Mucuripe", kind: "alerta", left: "64%", top: "38%" },
  { id: "aldeota", name: "Aldeota", kind: "atencao", left: "52%", top: "40%" },
  { id: "caucaia", name: "Caucaia", kind: "monitor", left: "22%", top: "44%" },
  { id: "maracanau", name: "Maracanaú", kind: "atencao", left: "36%", top: "70%" },
  { id: "eusebio", name: "Eusébio", kind: "monitor", left: "66%", top: "64%" },
  { id: "pacatuba", name: "Pacatuba", kind: "monitor", left: "46%", top: "80%" },
] as const;

export const CURRENT = {
  place: "Fortaleza, CE",
  temp: "27°C",
  rain: "42 mm/h",
  risk: "Alto",
  region: "Fortaleza (RMF)",
  status: "Sistema Operacional",
} as const;
