// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { PGlite } from "/home/claude/aps/fpluvia_web/node_modules/@electric-sql/pglite/dist/index.js";
import { readdirSync, readFileSync } from "node:fs";
const dir = "/home/claude/aps/fpluvia_web/migrations";
const db = new PGlite();
const fs = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const f of fs.filter((f) => f < "0007")) await db.exec(readFileSync(`${dir}/${f}`, "utf8"));
const cols = (await db.query(`select column_name from information_schema.columns where table_name='profiles' and is_nullable='NO' and column_default is null`)).rows.map(r=>r.column_name);
console.log("colunas obrigatórias:", cols.join(", "));
await db.exec(`insert into profiles (id_usuario, email, name, tipo, regiao) values ('u1','a@x','A','comum','Maracanaú'), ('u2','b@x','B','comum','Região Metropolitana de Fortaleza (RMF)')`);
await db.exec(readFileSync(`${dir}/0007_perfil_municipio.sql`, "utf8"));
console.log((await db.query(`select p.id_usuario, p.regiao, m.nome from profiles p left join municipio m using (id_municipio) order by 1`)).rows);
// mesma expressão do writeProfile
await db.query(`update profiles set regiao=$1, id_municipio=(select id_municipio from municipio where nome=$1) where id_usuario='u2'`, ["Trairi"]);
console.log((await db.query(`select p.regiao, m.nome from profiles p left join municipio m using (id_municipio) where id_usuario='u2'`)).rows);
const nomes = (await db.query(`select nome from municipio order by nome`)).rows.map(r=>r.nome);
const src = readFileSync("/home/claude/aps/fpluvia_web/src/lib/domain.ts","utf8");
console.log("faltam no REGION_OPTIONS:", nomes.filter(n => !src.includes(`"${n}"`)));
