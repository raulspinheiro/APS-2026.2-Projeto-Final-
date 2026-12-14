// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { PGlite } from "/home/claude/aps/fpluvia_web/node_modules/@electric-sql/pglite/dist/index.js";
import { readdirSync, readFileSync } from "node:fs";
const dir = "/home/claude/aps/fpluvia_web/migrations";
const db = new PGlite();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(`${dir}/${f}`, "utf8"));
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`insert into profiles (id_usuario,email,name,tipo,regiao,situacao) values
 ('adm','a@x','Admin','administrador','Região Metropolitana de Fortaleza (RMF)','ativo'),
 ('u1','b@x','Ana','comum','Fortaleza','ativo'),
 ('u2','c@x','Bia','comum','Caucaia','ativo'),
 ('u3','d@x','Caio','comum','Fortaleza','inativo')`);
await db.exec(readFileSync(`${dir}/0007_perfil_municipio.sql`, "utf8"));
// previsão de Caucaia, F-PluvIA-G, +60, caso 16/05 (Alerta previsto no mapa)
const [pv] = await q(`select p.id_previsao, p.id_municipio, p.chuva_prevista_mm_h from previsao_municipio p join janela j using(id_janela) join metodo me using(id_metodo) join municipio mu using(id_municipio)
  where j.caso like 'Estr%' and me.sigla='F-PluvIA-G' and p.horizonte_min=60 and mu.nome='Caucaia'`);
console.log("previsão:", pv);
const [ins] = await q(`insert into alerta (id_municipio,id_previsao,id_regra,nivel,titulo,mensagem,status,id_responsavel) values ($1,$2,1,'alerta','Teste','', 'ativo','adm') returning id_alerta`, [pv.id_municipio, pv.id_previsao]);
const av = await q(`insert into notificacao (id_alerta,id_usuario) select $1, p.id_usuario from profiles p where p.situacao='ativo' and (p.id_municipio=$2 or p.id_municipio is null) on conflict (id_alerta,id_usuario) do nothing returning id_notificacao`, [ins.id_alerta, pv.id_municipio]);
console.log("avisados (esperado adm + Bia = 2):", av.length, await q(`select id_usuario from notificacao`));
for (const [st, fechado] of [["encerrado", true], ["ativo", false]]) {
  await q(`update alerta set status=$1, encerrado_em = case when $2 then coalesce(encerrado_em, now()) else null end where id_alerta=$3`, [st, fechado, ins.id_alerta]);
  console.log(st, (await q(`select status, encerrado_em is not null as fechado from alerta`))[0]);
}
await q(`delete from alerta where id_alerta=$1`, [ins.id_alerta]);
console.log("notificações após excluir:", (await q(`select count(*)::int n from notificacao`))[0].n);
// notificações: contar, marcar uma, marcar todas (mesmas consultas do servidor)
const [a2] = await q(`insert into alerta (id_municipio,id_previsao,id_regra,nivel,titulo,status,id_responsavel) values ($1,$2,1,'alerta','Outro','ativo','adm') returning id_alerta`, [pv.id_municipio, pv.id_previsao]);
const [a3] = await q(`insert into alerta (id_municipio,nivel,titulo,status,id_responsavel) values ($1,'severo','Terceiro','monitorando','adm') returning id_alerta`, [pv.id_municipio]);
await q(`insert into notificacao (id_alerta,id_usuario) values ($1,'u2'),($2,'u2'),($1,'adm')`, [a2.id_alerta, a3.id_alerta]);
const conta = async (u) => (await q(`select (select count(*) from notificacao where id_usuario=$1 and not lida)::int nao_lidas, (select count(*) from alerta where status in ('ativo','monitorando'))::int abertos`, [u]))[0];
console.log("u2 antes:", await conta('u2'));
const [n1] = await q(`select id_notificacao from notificacao where id_usuario='u2' limit 1`);
await q(`update notificacao set lida=true where id_notificacao=$1 and id_usuario=$2`, [n1.id_notificacao, 'u1']); // outro usuário: não pode
console.log("u1 tentando marcar a de u2:", await conta('u2'));
await q(`update notificacao set lida=true where id_notificacao=$1 and id_usuario=$2`, [n1.id_notificacao, 'u2']);
console.log("após marcar uma:", await conta('u2'));
await q(`update notificacao set lida=true where id_usuario=$1 and not lida`, ['u2']);
console.log("após marcar todas:", await conta('u2'), "adm:", await conta('adm'));
