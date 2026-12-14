// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { JanelaInfo } from "@/lib/fpluvia-api";

/** Horários das janelas: guardadas em UTC, mostradas no horário de Fortaleza. */
export const FUSO = "America/Fortaleza";

export const dataHora = (iso: string, opts: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short", ...opts }).format(new Date(iso));

export const hora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, timeStyle: "short" }).format(new Date(iso));

export const somarMin = (iso: string, min: number) => new Date(new Date(iso).getTime() + min * 60_000).toISOString();

export function rotuloJanela(j: JanelaInfo): string {
  return j.caso ?? `${dataHora(j.t0)} (horário de Fortaleza)`;
}

/** Janela inicial das telas: o estudo de caso estratiforme do artigo, se existir. */
export function janelaInicial(janelas: JanelaInfo[]): JanelaInfo | undefined {
  return janelas.find((j) => j.caso?.startsWith("Estratiforme")) ?? janelas[0];
}
