// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { PGlite } from "/home/claude/aps/fpluvia_web/node_modules/@electric-sql/pglite/dist/index.js";
import { readdirSync, readFileSync } from "node:fs";
const dir = "/home/claude/aps/fpluvia_web/migrations";
const db = new PGlite();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(`${dir}/${f}`, "utf8"));
const q = (s, p) => db.query(s, p);
const nova = (await q(`insert into regra_limiar (nome, limiar_atencao, limiar_alerta, limiar_severo, ativa, atualizado_por) values ($1,$2,$3,$4,false,$5) returning id_regra`, ["Teste", 1, 2, 10, "adm"])).rows[0].id_regra;
console.log("criada", nova);
// ativar (mesma sequência do servidor)
await q(`update regra_limiar set ativa = false where ativa and id_regra <> $1`, [nova]);
await q(`update regra_limiar set ativa = true where id_regra = $1`, [nova]);
console.log("ativas:", (await q(`select id_regra from regra_limiar where ativa`)).rows);
// reativar a mesma: não pode falhar
await q(`update regra_limiar set ativa = false where ativa and id_regra <> $1`, [nova]);
await q(`update regra_limiar set ativa = true where id_regra = $1`, [nova]);
console.log("reativar ok");
// editar fora de ordem: banco recusa
try { await q(`update regra_limiar set limiar_alerta = 0.2 where id_regra = $1`, [nova]); console.log("FALHA: aceitou"); } catch (e) { console.log("recusou fora de ordem"); }
// excluir a antiga inativa com alerta ligado: alerta fica com id_regra null
await db.exec(`insert into municipio (codigo_ibge,nome,geojson,centroide_lat,centroide_lon) values ('9999999','X','{}',0,0) on conflict do nothing`);
await q(`insert into alerta (id_municipio,id_regra,nivel,titulo,id_responsavel) select id_municipio, 1, 'atencao','t','u' from municipio limit 1`);
await q(`delete from regra_limiar where id_regra = 1`);
console.log("alerta.id_regra após excluir:", (await q(`select id_regra from alerta`)).rows[0].id_regra);
