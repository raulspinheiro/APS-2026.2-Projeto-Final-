// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { PGlite } from "/home/claude/aps/fpluvia_web/node_modules/@electric-sql/pglite/dist/index.js";
import { readdirSync, readFileSync } from "node:fs";
const dir = "/home/claude/aps/fpluvia_web/migrations";
const db = new PGlite();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(`${dir}/${f}`, "utf8"));
await db.exec(readFileSync(`${dir}/0008_previsoes_destaques.sql`, "utf8")); // segunda vez: idempotência
const one = async (s) => (await db.query(s)).rows;
console.log(await one(`select count(*)::int janelas, count(caso)::int casos from janela`));
console.log(await one(`select count(*)::int previsoes from previsao_municipio`));
console.log(await one(`select d.nome, count(j.*)::int from janela j join dataset d using (id_dataset) group by 1 order by 1`));
// conferência linha a linha com o CSV
const csv = readFileSync(process.argv[2], "utf8").trim().split("\n").slice(1);
const rows = await one(`select to_char(j.t0 at time zone 'UTC','YYYY-MM-DD"T"HH24:MI') t0, me.sigla, mu.nome, p.horizonte_min h, p.chuva_prevista_mm_h::text p, p.chuva_observada_mm_h::text o
  from previsao_municipio p join janela j using (id_janela) join metodo me using (id_metodo) join municipio mu using (id_municipio)`);
const idx = new Map(rows.map((r) => [`${r.t0}|${r.sigla}|${r.nome}|${r.h}`, r]));
let dif = 0, falta = 0;
for (const l of csv) {
  const c = l.match(/("[^"]*"|[^,]+)/g); // caso não tem vírgula; campos simples
  const [t0, , , sigla, mun, h, p, o] = l.split(",");
  const r = idx.get(`${t0}|${sigla}|${mun}|${h}`);
  if (!r) { falta++; continue; }
  if (Math.abs(Number(r.p) - Number(p)) > 5e-4 || Math.abs(Number(r.o) - Number(o)) > 5e-4) dif++;
}
console.log({ csv: csv.length, falta, dif });
console.log("caso 16/05, média RMF:", await one(`select me.sigla, p.horizonte_min h, round(avg(p.chuva_prevista_mm_h),2)::text prev, round(avg(p.chuva_observada_mm_h),2)::text obs
  from previsao_municipio p join janela j using (id_janela) join metodo me using (id_metodo)
  where j.caso like 'Estratiforme%' and me.sigla in ('F-PluvIA-G') group by 1,2 order by 2`));
