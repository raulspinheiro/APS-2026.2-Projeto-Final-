// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { BaseMapa, Geometria } from "@/lib/fpluvia-api";

/** Desenho dos municípios em SVG: projeção equirretangular simples, suficiente para a escala da RMF. */
export const LARG = 720;
export const ALT = 520;

export function projetor(municipios: BaseMapa["municipios"], larg = LARG, alt = ALT) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const pontos = (g: Geometria) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
  for (const m of municipios)
    for (const poly of pontos(m.geometria))
      for (const anel of poly)
        for (const [x, y] of anel) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
  const k = Math.cos(((minY + maxY) / 2) * (Math.PI / 180));
  const margem = 12;
  const esc = Math.min((larg - 2 * margem) / ((maxX - minX) * k), (alt - 2 * margem) / (maxY - minY));
  const offX = (larg - (maxX - minX) * k * esc) / 2;
  const offY = (alt - (maxY - minY) * esc) / 2;
  const p = (x: number, y: number) => [offX + (x - minX) * k * esc, offY + (maxY - y) * esc] as const;
  const caminho = (g: Geometria) =>
    pontos(g)
      .map((poly) => poly.map((anel) => anel.map(([x, y], i) => `${i ? "L" : "M"}${p(x, y).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z").join(""))
      .join("");
  return { p, caminho };
}


/** Projeção que preenche exatamente um quadro [lonMin, latMin, lonMax, latMax]; devolve também o tamanho do SVG. */
export function projetorQuadro(quadro: [number, number, number, number], larg = 640) {
  const [x0, y0, x1, y1] = quadro;
  const k = Math.cos(((y0 + y1) / 2) * (Math.PI / 180));
  const esc = larg / ((x1 - x0) * k);
  const alt = Math.round((y1 - y0) * esc);
  const p = (x: number, y: number) => [(x - x0) * k * esc, (y1 - y) * esc] as const;
  const pontos = (g: Geometria) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
  const caminho = (g: Geometria) =>
    pontos(g)
      .map((poly) => poly.map((anel) => anel.map(([x, y], i) => `${i ? "L" : "M"}${p(x, y).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z").join(""))
      .join("");
  return { p, caminho, larg, alt };
}
