// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { Conjunto } from "@/lib/fpluvia";
import type { Metrica } from "@/lib/fpluvia-api";
import { FONTES_CRONUS, METRICAS_CRONUS } from "./cronus-metricas.ts";

/**
 * Métricas da execução Cronus (versão final): as do módulo gerado das tabelas do Cronus mais as do F-PluvIA-C8,
 * que só existe na V1 (mesmas janelas) e vem do banco. Nas linhas do C8, a fonte ganha o prefixo "v1:" e o
 * veredito sai, porque ele comparava com o F-PluvIA-G da V1 e no Cronus a referência é o F-PluvIA-VQ.
 * Função pura, usada por getMetricas e testada em metricas-execucao.test.ts.
 */
export function metricasDoCronus(conjunto: Conjunto, c8DaV1: Metrica[]): Metrica[] {
  const doCronus = METRICAS_CRONUS[conjunto].map(
    ([sigla, unidade, nivel, horizonte, nome, valor, ic95Inf, ic95Sup, fonte, observacao]): Metrica => ({
      sigla,
      unidade,
      nivel,
      horizonte,
      nome,
      valor,
      ic95Inf,
      ic95Sup,
      fonte: FONTES_CRONUS[fonte],
      observacao,
    }),
  );
  const c8 = c8DaV1
    .filter((m) => m.sigla === "F-PluvIA-C8")
    .map((m) => ({
      ...m,
      fonte: m.fonte
        .split(" + ")
        .map((f) => `v1:${f.trim()}`)
        .join(" + "),
      observacao: "",
    }));
  return [...doCronus, ...c8];
}
