// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useMemo, useState } from "react";
import type { Geometria, MunicipioMapa } from "@/lib/fpluvia-api";

/**
 * Mapa da RMF sobre a imagem de satélite com o contorno da região (public/media/rmf_satelite.webp).
 * A imagem foi georreferenciada pelo contorno vermelho (erro médio < 1 px; ver rmf_satelite.json), então os
 * polígonos dos municípios caem exatamente sobre as divisas desenhadas nela. Os municípios em destaque são
 * pintados com a cor do motivo do destaque; uma legenda em caixa branca, no canto inferior esquerdo, lista os
 * destacados com um círculo da cor de cada um. Usado pelo Mapa de Alertas e pelo Início.
 */

export type Destaque = { cor: string; detalhe?: string };

type Georref = { imagem: string; largura: number; altura: number; a: number; b: number; c: number; d: number };

const BORDA = "#1b2733";
const TINTA = "#1b2733";

let cache: Promise<Georref> | null = null;
function carregarGeorref(): Promise<Georref> {
  cache ??= fetch("/media/rmf_satelite.json").then((r) => {
    if (!r.ok) throw new Error("Falha ao carregar a imagem do mapa");
    return r.json() as Promise<Georref>;
  });
  return cache;
}

export function MapaRMF({
  municipios,
  destaques,
  selecionado,
  largura = 640,
  rotuloLegenda = "Municípios em destaque",
  onSelecionar,
  onPairar,
  className,
  ariaLabel,
}: {
  municipios: MunicipioMapa[];
  /** id do município → cor e texto curto (ex.: "Alerta · 1,59 mm/h"). Os demais ficam em creme. */
  destaques: Map<number, Destaque>;
  selecionado?: number | null;
  largura?: number;
  rotuloLegenda?: string;
  onSelecionar?: (id: number) => void;
  onPairar?: (alvo: { id: number; x: number; y: number } | null) => void;
  className?: string;
  ariaLabel: string;
}) {
  const [geo, setGeo] = useState<Georref | null>(null);
  useEffect(() => {
    carregarGeorref().then(setGeo).catch(() => setGeo(null));
  }, []);

  /** Projeção da imagem: lon/lat → pixel. */
  const proj = useMemo(() => {
    if (!geo) return null;
    const p = (lon: number, lat: number) => [geo.a * lon + geo.b, geo.c * lat + geo.d] as const;
    const aneis = (g: Geometria) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
    const caminho = (g: Geometria) =>
      aneis(g)
        .map((poly) => poly.map((anel) => anel.map(([x, y], i) => `${i ? "L" : "M"}${p(x, y).map((v) => v.toFixed(1)).join(",")}`).join("") + "Z").join(""))
        .join("");
    return { p, caminho, larg: geo.largura, alt: geo.altura };
  }, [geo]);

  const itens = useMemo(
    () =>
      municipios
        .filter((m) => destaques.has(m.id))
        .map((m) => ({ id: m.id, nome: m.nome, ...destaques.get(m.id)! }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [municipios, destaques],
  );

  if (!geo || !proj) {
    return <div className={className} style={{ aspectRatio: "1236 / 1273" }} aria-busy="true" />;
  }

  const { larg, alt } = proj;
  // Unidades do SVG por pixel de tela (estimado pela largura de exibição informada).
  const f = larg / largura;
  const fl = Math.max(f, larg / 640); // legenda nunca menor que o tamanho de leitura
  // Legenda: caixa branca no canto inferior esquerdo; quebra em colunas se não couber.
  const linha = 19 * fl;
  const maxLinhas = Math.max(1, Math.floor((alt * 0.46 - 34 * fl) / linha));
  const colunas = Math.max(1, Math.ceil(itens.length / maxLinhas));
  const porColuna = Math.ceil(itens.length / colunas) || 1;
  const larguraCol = (itens.some((i) => i.detalhe) ? 230 : 150) * fl;
  const caixaL = 14 * fl + colunas * larguraCol;
  const caixaA = 40 * fl + porColuna * linha;
  const caixaX = 12 * fl;
  const caixaY = alt - caixaA - 12 * fl;

  return (
    <svg
      viewBox={`0 0 ${larg} ${alt}`}
      className={className}
      role="img"
      aria-label={ariaLabel}
      onMouseLeave={() => onPairar?.(null)}
      style={{ fontFamily: "inherit" }}
    >
      <image href={geo.imagem} x={0} y={0} width={larg} height={alt} preserveAspectRatio="none" />
      {municipios.map((m) => {
        const d = destaques.get(m.id);
        return (
          <path
            key={m.id}
            d={proj.caminho(m.geometria)}
            fill={d ? d.cor : "transparent"}
            fillOpacity={d ? 0.72 : 0}
            stroke={d ? d.cor : "none"}
            strokeWidth={1.5 * f}
            strokeLinejoin="round"
            pointerEvents="all"
            className={onSelecionar ? "cursor-pointer" : undefined}
            onClick={onSelecionar ? () => onSelecionar(m.id) : undefined}
            onMouseMove={
              onPairar
                ? (e) => {
                    const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                    onPairar({ id: m.id, x: e.clientX - r.left, y: e.clientY - r.top });
                  }
                : undefined
            }
          >
            <title>{d?.detalhe ? `${m.nome}: ${d.detalhe}` : m.nome}</title>
          </path>
        );
      })}

      {selecionado
        ? (() => {
            const m = municipios.find((x) => x.id === selecionado);
            return m ? (
              <path d={proj.caminho(m.geometria)} fill="none" stroke="#3ec6ff" strokeWidth={3.5 * f} strokeLinejoin="round" pointerEvents="none" />
            ) : null;
          })()
        : null}

      {itens.length > 0 ? (
        <g pointerEvents="none">
          <rect
            x={caixaX}
            y={caixaY}
            width={caixaL}
            height={caixaA}
            rx={8 * fl}
            fill="#ffffff"
            stroke="#b9ad93"
            strokeWidth={1 * fl}
          />
          <text x={caixaX + 10 * fl} y={caixaY + 20 * fl} fill={TINTA} fontSize={12.5 * fl} fontWeight={700}>
            {rotuloLegenda}
          </text>
          {itens.map((it, i) => {
            const col = Math.floor(i / porColuna);
            const lin = i % porColuna;
            const x = caixaX + 10 * fl + col * larguraCol;
            const y = caixaY + 34 * fl + lin * linha + linha / 2;
            return (
              <g key={it.id}>
                <circle cx={x + 6 * fl} cy={y} r={5.5 * fl} fill={it.cor} stroke={BORDA} strokeWidth={0.8 * fl} />
                <text x={x + 17 * fl} y={y + 4.2 * fl} fill={TINTA} fontSize={12 * fl}>
                  {it.nome}
                  {it.detalhe ? <tspan fill="#5b6773"> · {it.detalhe}</tspan> : null}
                </text>
              </g>
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}
