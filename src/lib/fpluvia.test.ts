// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COR_METODO, COR_NIVEL, EXECUCOES, HORIZONTES, METODOS, NIVEIS, classificar, fmt, fonteLegivel } from "./fpluvia.ts";
import { dataHora, hora, rotuloJanela, somarMin } from "./janelas.ts";
import { FONTES_CRONUS, METRICAS_CRONUS } from "./cronus-metricas.ts";

describe("vocabulário do F-PluvIA", () => {
  it("tem os 7 métodos em ordem fixa, com cores distintas, e só a Persistência tracejada", () => {
    assert.deepEqual(
      METODOS.map((m) => m.sigla),
      ["F-PluvIA-VQ", "F-PluvIA-G", "F-PluvIA-C8", "Zero-Shot", "LINDA", "Lucas-Kanade", "Persistência"],
    );
    assert.equal(new Set(Object.values(COR_METODO)).size, 7);
    assert.deepEqual(METODOS.filter((m) => m.tracejado).map((m) => m.sigla), ["Persistência"]);
  });
  it("tem as duas execuções, com o VQ como referência do Cronus e o G da V1", () => {
    assert.deepEqual(EXECUCOES.map((e) => [e.id, e.referencia]), [["cronus", "F-PluvIA-VQ"], ["v1", "F-PluvIA-G"]]);
  });
  it("tem os horizontes de +30 a +120 e níveis com limiares crescentes", () => {
    assert.deepEqual([...HORIZONTES], [30, 60, 90, 120]);
    const l = NIVEIS.map((n) => n.limiarPadrao);
    assert.deepEqual(l, [0.5, 1, 5]);
    assert.equal(new Set(Object.values(COR_NIVEL)).size, 3);
  });
  it("classificar concorda com os limiares", () => {
    const r = { atencao: 0.5, alerta: 1, severo: 5 };
    assert.equal(classificar(0.3, r), null);
    assert.equal(classificar(0.5, r), "atencao");
    assert.equal(classificar(4.99, r), "alerta");
    assert.equal(classificar(5, r), "severo");
  });
});

describe("formatação", () => {
  it("usa vírgula decimal e ponto de milhar (pt-BR)", () => {
    assert.equal(fmt(64), "64,0");
    assert.equal(fmt(1.592, 2), "1,59");
    assert.equal(fmt(9940, 0), "9.940");
    assert.equal(fmt(null), "—");
    assert.equal(fmt(Number.NaN), "—");
  });
  it("traduz a tabela de origem e mantém o nome desconhecido", () => {
    assert.match(fonteLegivel("teste_cego_2026_metricas_por_lead"), /Célula 13\.1/);
    assert.equal(fonteLegivel("tabela_x"), "tabela_x");
  });
  it("marca as tabelas da V1 misturadas ao Cronus e traduz todas as fontes do Cronus", () => {
    assert.match(fonteLegivel("v1:teste_cego_2026_metricas_por_lead"), /Célula 13\.1\) da primeira execução \(V1\)$/);
    for (const f of FONTES_CRONUS) assert.doesNotMatch(fonteLegivel(f), /_/, f);
  });
});

describe("horários das janelas (UTC → Fortaleza)", () => {
  it("converte para UTC−3 e soma o horizonte", () => {
    const t0 = "2026-05-16T14:00:00.000Z";
    assert.equal(hora(t0), "11:00");
    assert.equal(hora(somarMin(t0, 60)), "12:00");
    assert.equal(dataHora(t0), "16/05/2026, 11:00");
  });
  it("rotula pelo nome do caso, ou pela data quando não é caso", () => {
    assert.equal(rotuloJanela({ id: 1, t0: "2026-05-16T14:00:00.000Z", caso: "Estratiforme longo (16–17/05/2026)" }), "Estratiforme longo (16–17/05/2026)");
    assert.equal(rotuloJanela({ id: 2, t0: "2026-02-18T14:30:00.000Z", caso: null }), "18/02/2026, 11:30 (horário de Fortaleza)");
  });
});

describe("métricas do Cronus", () => {
  const f1 = (conj: "teste_2025" | "teste_cego_2026", sigla: string, nivel: string) =>
    METRICAS_CRONUS[conj].find((l) => l[0] === sigla && l[1] === "municipio" && l[2] === nivel && l[3] === null && l[4] === "F1");
  it("bate com a tabela de alertas por município do README raiz", () => {
    assert.deepEqual([f1("teste_cego_2026", "F-PluvIA-VQ", "atencao")?.[5], f1("teste_cego_2026", "F-PluvIA-VQ", "alerta")?.[5], f1("teste_cego_2026", "F-PluvIA-VQ", "severo")?.[5]], [64.8, 59.8, 42.5]);
    assert.deepEqual([f1("teste_cego_2026", "F-PluvIA-G", "atencao")?.[5], f1("teste_cego_2026", "F-PluvIA-G", "severo")?.[5]], [63.8, 35]);
    assert.equal(f1("teste_2025", "F-PluvIA-VQ", "atencao")?.[5], 72.3);
  });
  it("tem IC 95 % no F1 municipal e veredito em relação ao VQ, sem o C8 (que vem da V1)", () => {
    const vq = f1("teste_cego_2026", "F-PluvIA-VQ", "severo")!;
    assert.deepEqual([vq[6], vq[7], vq[9]], [28.1, 53.8, ""]);
    assert.equal(f1("teste_cego_2026", "F-PluvIA-G", "severo")?.[9], "melhor"); // VQ − G: +7,5 (+3,2 a +10,5)
    assert.equal(f1("teste_cego_2026", "LINDA", "severo")?.[9], "empate técnico");
    for (const conj of ["teste_2025", "teste_cego_2026"] as const) {
      assert.ok(!METRICAS_CRONUS[conj].some((l) => l[0] === "F-PluvIA-C8"));
      for (const l of METRICAS_CRONUS[conj]) assert.ok(l[8] >= 0 && l[8] < FONTES_CRONUS.length);
    }
  });
});
