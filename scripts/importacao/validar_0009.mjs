// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { PGlite } from "/home/claude/aps/fpluvia_web/node_modules/@electric-sql/pglite/dist/index.js";
import { readdirSync, readFileSync } from "node:fs";
const dir = "/home/claude/aps/fpluvia_web/migrations";
const db = new PGlite();
const fs = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const f of fs) await db.exec(readFileSync(`${dir}/${f}`, "utf8"));
await db.exec(readFileSync(`${dir}/0009_operador_e_log_alertas.sql`, "utf8")); // idempotente
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`insert into profiles (id_usuario,email,name,tipo,regiao,situacao) values ('op','o@x','Operadora','operador','Fortaleza','ativo')`);
console.log("operador aceito:", (await q(`select tipo from profiles where id_usuario='op'`))[0].tipo);
try { await db.exec(`insert into profiles (id_usuario,email,name,tipo) values ('z','z@x','Z','gerente')`); console.log("FALHA: aceitou papel inválido"); }
catch { console.log("papel inválido recusado"); }
const [al] = await q(`insert into alerta (id_municipio,nivel,titulo,status,id_responsavel) values (6,'alerta','Teste log','ativo','op') returning id_alerta`);
const reg = (acao, det) => q(`insert into alerta_log (id_alerta, acao, titulo, municipio, nivel, status, detalhe, id_usuario, nome_usuario)
  select a.id_alerta, $2, a.titulo, mu.nome, a.nivel, a.status, $3, 'op', 'Operadora' from alerta a join municipio mu on mu.id_municipio=a.id_municipio where a.id_alerta=$1`, [al.id_alerta, acao, det]);
await reg("emitido", "F-PluvIA-G · +60 min");
await q(`update alerta set status='encerrado' where id_alerta=$1`, [al.id_alerta]); await reg("status", "status: ativo → encerrado");
await reg("excluido", "excluído com 0 aviso(s)"); await q(`delete from alerta where id_alerta=$1`, [al.id_alerta]);
console.log(await q(`select acao, municipio, status, detalhe from alerta_log order by id_log`));
try { await db.exec(`insert into alerta_log (acao,titulo,municipio,nivel,status,id_usuario) values ('apagado','x','x','alerta','ativo','u')`); console.log("FALHA"); }
catch { console.log("ação inválida recusada"); }
