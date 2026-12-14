// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { metricasDoCronus } from "./metricas-execucao.ts";

const c8 = {
  sigla: "F-PluvIA-C8" as const,
  unidade: "municipio" as const,
  nivel: "severo" as const,
  horizonte: null,
  nome: "F1",
  valor: 35.9,
  ic95Inf: 24.1,
  ic95Sup: 46.0,
  fonte: "fpluvia_f1_municipio_bootstrap_dias_2025_2026 + teste_cego_2026_bootstrap_dias",
  observacao: "empate técnico",
};

describe("métricas da execução Cronus", () => {
  it("junta o Cronus ao C8 da V1, marcando a fonte e tirando o veredito", () => {
    const m = metricasDoCronus("teste_cego_2026", [c8, { ...c8, sigla: "F-PluvIA-G" as const }]);
    const doC8 = m.filter((x) => x.sigla === "F-PluvIA-C8");
    assert.equal(doC8.length, 1);
    assert.equal(doC8[0].fonte, "v1:fpluvia_f1_municipio_bootstrap_dias_2025_2026 + v1:teste_cego_2026_bootstrap_dias");
    assert.equal(doC8[0].observacao, "");
    // o G da V1 não entra: no Cronus ele vem das tabelas do Cronus
    const g = m.filter((x) => x.sigla === "F-PluvIA-G" && x.unidade === "municipio" && x.nivel === "severo" && x.horizonte === null && x.nome === "F1");
    assert.deepEqual(g.map((x) => x.valor), [35]);
  });
  it("tem todos os métodos do Cronus nos dois conjuntos, com fonte legível", () => {
    for (const conj of ["teste_2025", "teste_cego_2026"] as const) {
      const siglas = new Set(metricasDoCronus(conj, []).map((x) => x.sigla));
      assert.deepEqual([...siglas], ["F-PluvIA-VQ", "F-PluvIA-G", "Zero-Shot", "LINDA", "Lucas-Kanade", "Persistência"]);
      assert.ok(metricasDoCronus(conj, []).every((x) => typeof x.fonte === "string" && x.fonte.length > 0));
    }
  });
});
