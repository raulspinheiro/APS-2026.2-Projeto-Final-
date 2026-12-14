// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CanalDeAlertas, type MudancaDeAlerta, type PonteEntreAbas } from "./canal-alertas.ts";

/** Ponte falsa: liga as abas criadas pela mesma fábrica, como um BroadcastChannel (sem eco para quem enviou). */
function fabricaDePontes() {
  const pontes: PonteEntreAbas[] = [];
  return (_nome: string): PonteEntreAbas => {
    const ponte: PonteEntreAbas = {
      onmessage: null,
      postMessage(mensagem) {
        for (const outra of pontes) if (outra !== ponte) outra.onmessage?.({ data: mensagem });
      },
    };
    pontes.push(ponte);
    return ponte;
  };
}

describe("CanalDeAlertas (Observer, navegador)", () => {
  it("avisa os observadores desta aba", () => {
    const canal = new CanalDeAlertas("teste", () => null);
    const recebidas: MudancaDeAlerta[] = [];
    canal.inscrever((m) => recebidas.push(m));
    canal.publicar({ acao: "emitido" });
    assert.deepEqual(recebidas, [{ acao: "emitido" }]);
  });

  it("deixa de avisar quem cancelou a inscrição", () => {
    const canal = new CanalDeAlertas("teste", () => null);
    let n = 0;
    const cancelar = canal.inscrever(() => n++);
    cancelar();
    canal.publicar({ acao: "lidas" });
    assert.equal(n, 0);
  });

  it("um observador com defeito não impede os outros", () => {
    const canal = new CanalDeAlertas("teste", () => null);
    let chegou = false;
    const aviso = console.warn;
    console.warn = () => {};
    try {
      canal.inscrever(() => {
        throw new Error("defeito");
      });
      canal.inscrever(() => {
        chegou = true;
      });
      canal.publicar({ acao: "status" });
    } finally {
      console.warn = aviso;
    }
    assert.equal(chegou, true);
  });

  it("repassa a mudança às outras abas e ignora mensagens inválidas", () => {
    const fabrica = fabricaDePontes();
    const abaA = new CanalDeAlertas("teste", fabrica);
    const abaB = new CanalDeAlertas("teste", fabrica);
    const emB: MudancaDeAlerta[] = [];
    abaA.inscrever(() => {});
    abaB.inscrever((m) => emB.push(m));
    abaA.publicar({ acao: "excluido" });
    abaA["abrirPonte"]()?.postMessage({ acao: "invasao" });
    assert.deepEqual(emB, [{ acao: "excluido" }]);
  });

  it("funciona sem BroadcastChannel (servidor ou navegador antigo)", () => {
    const canal = new CanalDeAlertas("teste", () => null);
    let n = 0;
    canal.inscrever(() => n++);
    canal.publicar({ acao: "editado" });
    assert.equal(n, 1);
  });
});
