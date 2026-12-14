// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { z } from "zod";

/**
 * Regras de negócio puras dos alertas e das regras de limiar (sem banco e sem React), usadas pelo servidor
 * (fpluvia-api.ts) e cobertas por testes (regras-alerta.test.ts).
 */

export type NivelAlerta = "atencao" | "alerta" | "severo";
export type Papel = "comum" | "pesquisador" | "operador" | "administrador";
export type Limiares = { atencao: number; alerta: number; severo: number };

/** Nível que uma chuva média (mm/h) atinge numa regra; null abaixo de Atenção. Limiar é inclusivo (≥). */
export function nivelPorLimiar(mmh: number, r: Limiares): NivelAlerta | null {
  if (!Number.isFinite(mmh)) return null;
  if (mmh >= r.severo) return "severo";
  if (mmh >= r.alerta) return "alerta";
  if (mmh >= r.atencao) return "atencao";
  return null;
}

/* ------------------------------------------------------------------ permissões */

/** Emitir, editar e mudar o status de alertas: administrador e Operador - Defesa Civil. */
export const podeOperarAlertas = (p: Papel) => p === "administrador" || p === "operador";
/** Excluir alertas, editar regras de limiar e ver os logs: só administrador. */
export const podeExcluirAlertas = (p: Papel) => p === "administrador";
export const podeEditarRegras = (p: Papel) => p === "administrador";
export const podeVerLogs = (p: Papel) => p === "administrador";

/* ------------------------------------------------------------------ validação das regras de limiar */

const limiar = z.number().positive("Use um valor maior que zero.").max(200, "Use no máximo 200 mm/h.");
export const entradaRegra = z
  .object({
    id: z.number().int().positive().optional(),
    nome: z.string().trim().min(3, "Dê um nome com pelo menos 3 letras.").max(80),
    atencao: limiar,
    alerta: limiar,
    severo: limiar,
  })
  .refine((r) => r.atencao < r.alerta && r.alerta < r.severo, {
    message: "Os limiares devem crescer: Atenção < Alerta < Severo.",
  });
export type EntradaRegra = z.infer<typeof entradaRegra>;

/** Valida com zod e devolve a primeira mensagem legível em caso de erro. */
export function validar<T>(schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Dados inválidos");
  return r.data;
}

/* ------------------------------------------------------------------ registro de auditoria */

export type EstadoAlerta = { titulo: string; mensagem: string; nivel: NivelAlerta; status: string };
const ROTULO_NV: Record<NivelAlerta, string> = { atencao: "Atenção", alerta: "Alerta", severo: "Severo" };

/**
 * Compara o alerta antes e depois de uma alteração. Devolve a ação do log ("status" quando só o status mudou,
 * senão "editado") e o detalhe legível; null quando nada mudou (não se registra nada).
 */
export function descreverMudancas(antes: EstadoAlerta, depois: EstadoAlerta): { acao: "status" | "editado"; detalhe: string } | null {
  const m: string[] = [];
  if (antes.nivel !== depois.nivel) m.push(`nível: ${ROTULO_NV[antes.nivel]} → ${ROTULO_NV[depois.nivel]}`);
  if (antes.status !== depois.status) m.push(`status: ${antes.status} → ${depois.status}`);
  if (antes.titulo !== depois.titulo) m.push(`título: "${antes.titulo}" → "${depois.titulo}"`);
  if (antes.mensagem !== depois.mensagem) m.push("mensagem alterada");
  if (m.length === 0) return null;
  return { acao: m.length === 1 && antes.status !== depois.status ? "status" : "editado", detalhe: m.join("; ") };
}

/** Encerrar ou arquivar grava a data de encerramento; reabrir a apaga. */
export const fechaAlerta = (status: string) => status === "encerrado" || status === "arquivado";

/* ------------------------------------------------------------------ escala de alertas (3 opções na tela Alertas) */

/**
 * As três escalas que a tela Alertas oferece. A escolhida vira a regra de limiar ativa, que o site inteiro usa
 * (mapa, previsões, emissão de alertas e Início).
 * - tcc: a escala de trabalho do artigo do F-PluvIA Metropolitan (média municipal do IMERG);
 * - inmet: os limites horários dos avisos de acumulado de chuva do INMET (perigo potencial a partir de 20 mm/h,
 *   perigo a partir de 30 mm/h, grande perigo acima de 60 mm/h); os critérios diários (50 e 100 mm/dia) não entram,
 *   porque o site trabalha com taxas em mm/h;
 * - personalizada: os três limites digitados pelo administrador.
 */
export type IdEscala = "tcc" | "inmet" | "personalizada";

export const ESCALAS_FIXAS: Record<"tcc" | "inmet", { nome: string; limiares: Limiares }> = {
  tcc: { nome: "Padrão do TCC", limiares: { atencao: 0.5, alerta: 1, severo: 5 } },
  inmet: { nome: "Escala INMET", limiares: { atencao: 20, alerta: 30, severo: 60 } },
};
export const NOME_ESCALA_PERSONALIZADA = "Escala personalizada";

export function limiaresIguais(a: Limiares, b: Limiares): boolean {
  const igual = (x: number, y: number) => Math.abs(x - y) < 1e-6;
  return igual(a.atencao, b.atencao) && igual(a.alerta, b.alerta) && igual(a.severo, b.severo);
}

/** "2 / 4,5 / 10 mm/h": os três limites, na ordem Atenção / Alerta / Severo. */
export function rotuloLimiares(l: Limiares): string {
  const br = (v: number) => String(v).replace(".", ",");
  return `${br(l.atencao)} / ${br(l.alerta)} / ${br(l.severo)} mm/h`;
}

/** Qual das três escalas corresponde à regra ativa: pelo nome e, se for outra regra, pelos valores. */
export function identificarEscala(regra: (Limiares & { nome: string }) | null): IdEscala | null {
  if (!regra) return null;
  if (regra.nome === ESCALAS_FIXAS.tcc.nome) return "tcc";
  if (regra.nome === ESCALAS_FIXAS.inmet.nome) return "inmet";
  if (regra.nome.startsWith(NOME_ESCALA_PERSONALIZADA)) return "personalizada";
  if (limiaresIguais(regra, ESCALAS_FIXAS.tcc.limiares)) return "tcc";
  if (limiaresIguais(regra, ESCALAS_FIXAS.inmet.limiares)) return "inmet";
  return "personalizada";
}

export const entradaEscala = z
  .object({
    escala: z.enum(["tcc", "inmet", "personalizada"]),
    atencao: limiar.optional(),
    alerta: limiar.optional(),
    severo: limiar.optional(),
  })
  .superRefine((d, ctx) => {
    if (d.escala !== "personalizada") return;
    if (d.atencao === undefined || d.alerta === undefined || d.severo === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Informe os três limites da escala personalizada." });
    } else if (!(d.atencao < d.alerta && d.alerta < d.severo)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Os limiares devem crescer: Atenção < Alerta < Severo." });
    }
  });
export type EntradaEscala = z.infer<typeof entradaEscala>;

/** Nome e limites da regra que uma escolha válida grava e ativa. A personalizada leva os valores no nome. */
export function regraDaEscala(e: EntradaEscala): { nome: string; limiares: Limiares } {
  if (e.escala !== "personalizada") return ESCALAS_FIXAS[e.escala];
  const limiares = { atencao: e.atencao!, alerta: e.alerta!, severo: e.severo! };
  return { nome: `${NOME_ESCALA_PERSONALIZADA} (${rotuloLimiares(limiares)})`, limiares };
}

export type RegraExistente = Limiares & { id: number; nome: string; alertas: number };
export type PlanoEscala =
  | { tipo: "ativar"; id: number; nome: string }
  | { tipo: "atualizar"; id: number; nome: string }
  | { tipo: "inserir"; nome: string };

/**
 * Como gravar a escala escolhida (escolherEscala), reaproveitando regras. A mesma escala com os mesmos limites é
 * só ativada; uma regra da mesma escala sem alertas é atualizada; senão nasce outra, porque uma regra com alertas
 * guarda os limites com que eles foram emitidos. Um nome já usado ganha " · 2", " · 3"... `existentes` vem da mais
 * recente para a mais antiga.
 */
export function planoDaEscala(e: EntradaEscala, existentes: RegraExistente[]): PlanoEscala {
  const { nome, limiares } = regraDaEscala(e);
  const base = e.escala === "personalizada" ? NOME_ESCALA_PERSONALIZADA : nome;
  const daEscala = existentes.filter((r) => r.nome === base || r.nome.startsWith(`${base} `));
  const igual = daEscala.find((r) => limiaresIguais(r, limiares));
  if (igual) return { tipo: "ativar", id: igual.id, nome: igual.nome };
  const livre = daEscala.find((r) => r.alertas === 0);
  const ocupado = (n: string) => existentes.some((r) => r.nome === n && r.id !== livre?.id);
  let final = nome;
  for (let i = 2; ocupado(final); i++) final = `${nome} · ${i}`;
  return livre ? { tipo: "atualizar", id: livre.id, nome: final } : { tipo: "inserir", nome: final };
}
