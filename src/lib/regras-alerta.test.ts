// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  descreverMudancas,
  entradaRegra,
  fechaAlerta,
  nivelPorLimiar,
  podeEditarRegras,
  podeExcluirAlertas,
  podeOperarAlertas,
  podeVerLogs,
  validar,
  entradaEscala,
  ESCALAS_FIXAS,
  identificarEscala,
  NOME_ESCALA_PERSONALIZADA,
  planoDaEscala,
  regraDaEscala,
} from "./regras-alerta.ts";

const ARTIGO = { atencao: 0.5, alerta: 1, severo: 5 };

describe("nivelPorLimiar", () => {
  it("classifica pelos limiares do artigo, com limiar inclusivo", () => {
    assert.equal(nivelPorLimiar(0.49, ARTIGO), null);
    assert.equal(nivelPorLimiar(0.5, ARTIGO), "atencao");
    assert.equal(nivelPorLimiar(0.97, ARTIGO), "atencao");
    assert.equal(nivelPorLimiar(1, ARTIGO), "alerta");
    assert.equal(nivelPorLimiar(1.592, ARTIGO), "alerta");
    assert.equal(nivelPorLimiar(5, ARTIGO), "severo");
    assert.equal(nivelPorLimiar(100.246, ARTIGO), "severo");
  });
  it("segue a regra ativa quando ela muda", () => {
    const outra = { atencao: 1, alerta: 2, severo: 10 };
    assert.equal(nivelPorLimiar(0.97, outra), null);
    assert.equal(nivelPorLimiar(5, outra), "alerta");
  });
  it("não classifica valores inválidos", () => {
    assert.equal(nivelPorLimiar(Number.NaN, ARTIGO), null);
    assert.equal(nivelPorLimiar(Number.POSITIVE_INFINITY, ARTIGO), null);
  });
});

describe("permissões", () => {
  it("só administrador e operador operam alertas", () => {
    assert.equal(podeOperarAlertas("administrador"), true);
    assert.equal(podeOperarAlertas("operador"), true);
    assert.equal(podeOperarAlertas("pesquisador"), false);
    assert.equal(podeOperarAlertas("comum"), false);
  });
  it("excluir alertas, editar regras e ver logs são só do administrador", () => {
    for (const f of [podeExcluirAlertas, podeEditarRegras, podeVerLogs]) {
      assert.equal(f("administrador"), true);
      assert.equal(f("operador"), false);
      assert.equal(f("pesquisador"), false);
      assert.equal(f("comum"), false);
    }
  });
});

describe("validação das regras de limiar", () => {
  it("aceita a regra do artigo e limpa espaços do nome", () => {
    const r = validar(entradaRegra, { nome: "  Limiares do artigo  ", atencao: 0.5, alerta: 1, severo: 5 });
    assert.equal(r.nome, "Limiares do artigo");
  });
  it("recusa limiares fora de ordem", () => {
    assert.throws(() => validar(entradaRegra, { nome: "X1x", atencao: 1, alerta: 0.5, severo: 5 }), /devem crescer/);
    assert.throws(() => validar(entradaRegra, { nome: "X1x", atencao: 1, alerta: 1, severo: 5 }), /devem crescer/);
  });
  it("recusa zero, negativos, acima de 200 e nomes curtos", () => {
    assert.throws(() => validar(entradaRegra, { nome: "Teste", atencao: 0, alerta: 1, severo: 5 }), /maior que zero/);
    assert.throws(() => validar(entradaRegra, { nome: "Teste", atencao: -1, alerta: 1, severo: 5 }), /maior que zero/);
    assert.throws(() => validar(entradaRegra, { nome: "Teste", atencao: 1, alerta: 2, severo: 250 }), /200/);
    assert.throws(() => validar(entradaRegra, { nome: "ab", atencao: 0.5, alerta: 1, severo: 5 }), /3 letras/);
  });
});

describe("registro de auditoria (descreverMudancas)", () => {
  const base = { titulo: "Alerta em Caucaia", mensagem: "", nivel: "alerta" as const, status: "ativo" };
  it("nada mudou: não registra", () => {
    assert.equal(descreverMudancas(base, { ...base }), null);
  });
  it("só o status: ação 'status'", () => {
    assert.deepEqual(descreverMudancas(base, { ...base, status: "encerrado" }), {
      acao: "status",
      detalhe: "status: ativo → encerrado",
    });
  });
  it("vários campos: ação 'editado' com todos os detalhes", () => {
    const m = descreverMudancas(base, { ...base, nivel: "severo", status: "monitorando", mensagem: "x" });
    assert.equal(m?.acao, "editado");
    assert.equal(m?.detalhe, "nível: Alerta → Severo; status: ativo → monitorando; mensagem alterada");
  });
  it("só o título: ação 'editado'", () => {
    assert.equal(descreverMudancas(base, { ...base, titulo: "Novo" })?.acao, "editado");
  });
});

describe("fechaAlerta", () => {
  it("encerrado e arquivado fecham; ativo e monitorando não", () => {
    assert.equal(fechaAlerta("encerrado"), true);
    assert.equal(fechaAlerta("arquivado"), true);
    assert.equal(fechaAlerta("ativo"), false);
    assert.equal(fechaAlerta("monitorando"), false);
  });
});

describe("escala de alertas", () => {
  it("identifica a escala ativa pelo nome e, para outras regras, pelos valores", () => {
    assert.equal(identificarEscala(null), null);
    assert.equal(identificarEscala({ nome: "Padrão do TCC", atencao: 0.5, alerta: 1, severo: 5 }), "tcc");
    assert.equal(identificarEscala({ nome: "Escala INMET", atencao: 20, alerta: 30, severo: 60 }), "inmet");
    assert.equal(identificarEscala({ nome: "Escala personalizada", atencao: 0.5, alerta: 1, severo: 5 }), "personalizada");
    assert.equal(identificarEscala({ nome: "Escala personalizada (0,5 / 1 / 5 mm/h)", atencao: 0.5, alerta: 1, severo: 5 }), "personalizada");
    assert.equal(identificarEscala({ nome: "Minha regra", atencao: 20, alerta: 30, severo: 60 }), "inmet");
    assert.equal(identificarEscala({ nome: "Minha regra", atencao: 2, alerta: 4, severo: 8 }), "personalizada");
  });

  it("valida a escala personalizada e devolve a regra de cada escolha", () => {
    assert.deepEqual(regraDaEscala(validar(entradaEscala, { escala: "inmet" })), ESCALAS_FIXAS.inmet);
    assert.deepEqual(regraDaEscala(validar(entradaEscala, { escala: "personalizada", atencao: 2, alerta: 4.5, severo: 8 })), {
      nome: `${NOME_ESCALA_PERSONALIZADA} (2 / 4,5 / 8 mm/h)`,
      limiares: { atencao: 2, alerta: 4.5, severo: 8 },
    });
    assert.throws(() => validar(entradaEscala, { escala: "personalizada", atencao: 2 }), /três limites/);
    assert.throws(() => validar(entradaEscala, { escala: "personalizada", atencao: 5, alerta: 4, severo: 8 }), /devem crescer/);
    assert.throws(() => validar(entradaEscala, { escala: "personalizada", atencao: 0, alerta: 4, severo: 8 }), /maior que zero/);
  });

  it("reaproveita regras ao gravar a escala e não repete nomes", () => {
    const tcc = { id: 1, nome: "Padrão do TCC", atencao: 0.5, alerta: 1, severo: 5, alertas: 3 };
    const inmet = { id: 2, nome: "Escala INMET", atencao: 20, alerta: 30, severo: 60, alertas: 0 };
    const pers = { id: 3, nome: "Escala personalizada (2 / 4 / 8 mm/h)", atencao: 2, alerta: 4, severo: 8, alertas: 1 };
    const e = (d: unknown) => validar(entradaEscala, d);
    assert.deepEqual(planoDaEscala(e({ escala: "tcc" }), [tcc, inmet]), { tipo: "ativar", id: 1, nome: "Padrão do TCC" });
    // INMET editado em Configurações e sem alertas: volta aos limites do INMET
    assert.deepEqual(planoDaEscala(e({ escala: "inmet" }), [{ ...inmet, atencao: 25 }]), { tipo: "atualizar", id: 2, nome: "Escala INMET" });
    // personalizada com alertas e outros limites: nasce outra, com os valores no nome
    assert.deepEqual(planoDaEscala(e({ escala: "personalizada", atencao: 3, alerta: 6, severo: 9 }), [pers]), {
      tipo: "inserir",
      nome: "Escala personalizada (3 / 6 / 9 mm/h)",
    });
    assert.deepEqual(planoDaEscala(e({ escala: "personalizada", atencao: 2, alerta: 4, severo: 8 }), [pers]), { tipo: "ativar", id: 3, nome: pers.nome });
    // Padrão do TCC editado e com alertas: a nova regra não repete o nome
    assert.deepEqual(planoDaEscala(e({ escala: "tcc" }), [{ ...tcc, atencao: 0.6 }]), { tipo: "inserir", nome: "Padrão do TCC · 2" });
  });

  it("a escala INMET deixa abaixo de Atenção chuvas que a escala do artigo já classifica", () => {
    assert.equal(nivelPorLimiar(6, ESCALAS_FIXAS.tcc.limiares), "severo");
    assert.equal(nivelPorLimiar(6, ESCALAS_FIXAS.inmet.limiares), null);
    assert.equal(nivelPorLimiar(60, ESCALAS_FIXAS.inmet.limiares), "severo");
  });
});
