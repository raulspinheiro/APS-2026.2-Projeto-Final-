// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CentralDeAlertas, type EventoAlerta, type ObservadorDeAlerta } from "./central-alertas.ts";

type Ctx = { log: string[] };

const evento = (log: string[]): EventoAlerta<Ctx> => ({
  acao: "emitido",
  idAlerta: 7,
  idMunicipio: 3,
  detalhe: "teste",
  autor: { userId: "u1", name: "Ana", email: "ana@exemplo.com" },
  contexto: { log },
});

const observador = (nome: string, efeito?: () => void): ObservadorDeAlerta<Ctx> => ({
  nome,
  atualizar: ({ contexto }) => {
    efeito?.();
    contexto.log.push(nome);
  },
});

describe("CentralDeAlertas (Observer, servidor)", () => {
  it("avisa os observadores na ordem de inscrição", async () => {
    const central = new CentralDeAlertas<Ctx>();
    central.inscrever(observador("avisos"));
    central.inscrever(observador("auditoria"));
    const log: string[] = [];
    await central.notificar(evento(log));
    assert.deepEqual(log, ["avisos", "auditoria"]);
    assert.deepEqual(central.inscritos(), ["avisos", "auditoria"]);
  });

  it("não inscreve o mesmo observador duas vezes", async () => {
    const central = new CentralDeAlertas<Ctx>();
    const o = observador("avisos");
    central.inscrever(o);
    central.inscrever(o);
    const log: string[] = [];
    await central.notificar(evento(log));
    assert.deepEqual(log, ["avisos"]);
  });

  it("deixa de avisar quem cancelou a inscrição", async () => {
    const central = new CentralDeAlertas<Ctx>();
    const cancelar = central.inscrever(observador("avisos"));
    central.inscrever(observador("auditoria"));
    cancelar();
    const log: string[] = [];
    await central.notificar(evento(log));
    assert.deepEqual(log, ["auditoria"]);
  });

  it("um erro interrompe a cadeia e sobe para quem publicou", async () => {
    const central = new CentralDeAlertas<Ctx>();
    central.inscrever(
      observador("avisos", () => {
        throw new Error("banco fora do ar");
      }),
    );
    central.inscrever(observador("auditoria"));
    const log: string[] = [];
    await assert.rejects(central.notificar(evento(log)), /banco fora do ar/);
    assert.deepEqual(log, []);
  });

  it("espera cada observador assíncrono terminar antes do próximo", async () => {
    const central = new CentralDeAlertas<Ctx>();
    central.inscrever({
      nome: "lento",
      atualizar: async ({ contexto }) => {
        await new Promise((r) => setTimeout(r, 20));
        contexto.log.push("lento");
      },
    });
    central.inscrever(observador("rapido"));
    const log: string[] = [];
    await central.notificar(evento(log));
    assert.deepEqual(log, ["lento", "rapido"]);
  });
});
