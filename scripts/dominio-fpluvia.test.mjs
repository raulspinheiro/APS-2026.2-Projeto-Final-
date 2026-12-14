// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

// Aplica TODAS as migrações num Postgres em memória (PGlite) e confere o domínio do F-PluvIA da APS 2026.2:
// dados do TCC, restrições do banco, notificações e registro de auditoria. Roda com `npm test`.
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const MIGRACOES = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
let db;
const q = async (s, p) => (await db.query(s, p)).rows;
const um = async (s, p) => (await q(s, p))[0];
const recusa = async (s, p) => assert.rejects(() => db.query(s, p));

before(async () => {
  db = new PGlite();
  for (const f of MIGRACOES) await db.exec(readFileSync(join(DIR, f), "utf8"));
});

describe("migrações", () => {
  // As migrações do projeto original (0001–0004) rodam uma vez só (o migrador registra em _migrations);
  // as da APS (0005 em diante) também precisam aguentar uma segunda passada.
  it("as da APS (0005+) rodam duas vezes sem erro e sem duplicar dados", async () => {
    for (const f of MIGRACOES.filter((m) => m >= "0005")) await db.exec(readFileSync(join(DIR, f), "utf8"));
    assert.equal((await um("select count(*)::int n from metrica")).n, 2940);
    assert.equal((await um("select count(*)::int n from previsao_municipio")).n, 17024); // 14.592 da v1 + 2.432 do F-PluvIA-VQ (0009)
  });
});

describe("dados do TCC", () => {
  it("19 municípios, 7 métodos (com o F-PluvIA-VQ), regra do artigo ativa", async () => {
    assert.equal((await um("select count(*)::int n from municipio")).n, 19);
    assert.equal((await um("select count(*)::int n from metodo")).n, 7);
    const r = await um("select limiar_atencao::float a, limiar_alerta::float b, limiar_severo::float c from regra_limiar where ativa");
    assert.deepEqual(r, { a: 0.5, b: 1, c: 5 });
  });
  it("janelas do teste cego: 2.108 no recorte fev–mai e o F1 municipal de Atenção do artigo", async () => {
    assert.equal((await um("select janelas from dataset where particao='teste_cego' and periodo_inicio='2026-02-01'")).janelas, 2108);
    const f1 = await um(`select m.valor::float v, m.ic95_inf::float i, m.ic95_sup::float s from metrica m join metodo me using (id_metodo)
      where me.sigla='F-PluvIA-G' and m.conjunto='teste_cego_2026' and m.unidade='municipio' and m.nivel='atencao' and m.horizonte_min is null and m.nome='F1'`);
    assert.deepEqual(f1, { v: 64, i: 60.4, s: 67 });
  });
  it("nenhuma métrica fora do próprio IC 95%", async () => {
    const n = (await um("select count(*)::int n from metrica where ic95_inf is not null and (valor < ic95_inf or valor > ic95_sup)")).n;
    assert.equal(n, 0);
  });
  it("previsões da Célula 13.5: 32 janelas, 2 estudos de caso, 532 linhas por janela (7 métodos)", async () => {
    assert.equal((await um("select count(*)::int n from janela")).n, 32);
    assert.equal((await um("select count(*)::int n from janela where caso is not null")).n, 2);
    const por = await q("select count(*)::int n from previsao_municipio group by id_janela");
    assert.ok(por.every((r) => r.n === 7 * 19 * 4));
  });
  it("caso de 16/05: F-PluvIA-G em Caucaia +60 min previu 1,592 mm/h (Alerta)", async () => {
    const r = await um(`select p.chuva_prevista_mm_h::float v from previsao_municipio p join janela j using (id_janela)
      join metodo me using (id_metodo) join municipio mu using (id_municipio)
      where j.caso like 'Estratiforme%' and me.sigla='F-PluvIA-G' and p.horizonte_min=60 and mu.nome='Caucaia'`);
    assert.equal(r.v, 1.592);
  });
});

describe("restrições do banco", () => {
  it("só uma regra ativa e limiares em ordem", async () => {
    await recusa("insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo, ativa) values ('X', 1, 2, 3, true)");
    await recusa("insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo) values ('Y', 2, 1, 5)");
  });
  it("papéis: aceita operador, recusa papel inventado", async () => {
    await db.query("insert into profiles (id_usuario,email,name,tipo,regiao,situacao) values ('op','o@x','Op','operador','Fortaleza','ativo')");
    await recusa("insert into profiles (id_usuario,email,name,tipo) values ('z','z@x','Z','gerente')");
  });
  it("horizonte e nível de alerta só nos valores do domínio", async () => {
    await recusa("insert into previsao_municipio (id_janela,id_metodo,id_municipio,horizonte_min,chuva_prevista_mm_h) values (1,1,1,45,1)");
    await recusa("insert into alerta (id_municipio,nivel,titulo,id_responsavel) values (1,'critico','x','u')");
  });
});

describe("alertas, notificações e auditoria", () => {
  it("excluir o alerta apaga os avisos mas mantém o registro de auditoria", async () => {
    await db.exec(readFileSync(join(DIR, "0007_perfil_municipio.sql"), "utf8")); // liga o perfil 'op' a Fortaleza
    const { id_municipio } = await um("select id_municipio from profiles where id_usuario='op'");
    assert.ok(id_municipio, "perfil ligado ao município pela migração 0007");
    const { id_alerta } = await um(
      "insert into alerta (id_municipio,nivel,titulo,status,id_responsavel) values ($1,'alerta','Teste','ativo','op') returning id_alerta",
      [id_municipio],
    );
    await db.query("insert into notificacao (id_alerta,id_usuario) values ($1,'op')", [id_alerta]);
    await db.query(
      `insert into alerta_log (id_alerta,acao,titulo,municipio,nivel,status,detalhe,id_usuario,nome_usuario)
       select a.id_alerta,'excluido',a.titulo,mu.nome,a.nivel,a.status,'teste','op','Op' from alerta a join municipio mu using (id_municipio) where a.id_alerta=$1`,
      [id_alerta],
    );
    await db.query("delete from alerta where id_alerta=$1", [id_alerta]);
    assert.equal((await um("select count(*)::int n from notificacao where id_alerta=$1", [id_alerta])).n, 0);
    const log = await um("select acao, municipio from alerta_log where id_alerta=$1", [id_alerta]);
    assert.deepEqual(log, { acao: "excluido", municipio: "Fortaleza" });
  });
  it("o log recusa ações fora da lista", async () => {
    await recusa("insert into alerta_log (acao,titulo,municipio,nivel,status,id_usuario) values ('apagado','x','x','alerta','ativo','u')");
  });
});
