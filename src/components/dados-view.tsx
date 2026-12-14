// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartColumn, Info } from "lucide-react";
import { getMetricas, type Metrica } from "@/lib/fpluvia-api";
import {
  CONJUNTOS,
  EXECUCOES,
  HORIZONTES,
  METODOS,
  NIVEIS,
  ROTULO_NIVEL,
  fmt,
  fonteLegivel,
  type Conjunto,
  type Execucao,
  type Nivel,
  type Sigla,
  GRAFICO,
} from "@/lib/fpluvia";
import { cn } from "@/lib/cn";

/**
 * Tela Dados e Gráficos (US08, US09, US24): métricas do F-PluvIA e dos métodos de comparação,
 * lidas dos resultados do TCC, com intervalos de confiança de 95% e a fonte de cada número.
 * Duas execuções: o Cronus (versão final, com o F-PluvIA-VQ; padrão) e a primeira execução (V1, no banco).
 * As métricas foram medidas com a escala de trabalho do artigo; a escala escolhida em Alertas não as altera.
 */

type Categ = "F1" | "CSI" | "POD" | "FAR";
const CATEG: { id: Categ; rotulo: string; dica: string }[] = [
  { id: "F1", rotulo: "F1", dica: "equilíbrio entre acertar os eventos e evitar alarmes falsos" },
  { id: "CSI", rotulo: "CSI", dica: "acertos sobre a soma de acertos, alarmes falsos e perdas" },
  { id: "POD", rotulo: "POD", dica: "fração dos eventos observados que foram previstos" },
  { id: "FAR", rotulo: "FAR", dica: "fração dos alertas previstos que não se confirmaram (menor é melhor)" },
];

export function DadosView() {
  const [execucao, setExecucao] = useState<Execucao>("cronus");
  const [conjunto, setConjunto] = useState<Conjunto>("teste_cego_2026");
  const [nivel, setNivel] = useState<Nivel>("atencao");
  const [unidade, setUnidade] = useState<"municipio" | "pixel">("municipio");
  const [categ, setCateg] = useState<Categ>("F1");
  const [dados, setDados] = useState<Metrica[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setDados(null);
    setErro(null);
    getMetricas({ data: { conjunto, execucao } })
      .then((m) => {
        if (!cancelado) setDados(m);
      })
      .catch((e: unknown) => {
        if (!cancelado) setErro(e instanceof Error ? e.message : "Falha ao consultar as métricas");
      });
    return () => {
      cancelado = true;
    };
  }, [conjunto, execucao]);

  const infoConjunto = CONJUNTOS.find((c) => c.id === conjunto)!;
  const infoExecucao = EXECUCOES.find((e) => e.id === execucao)!;
  const referencia = infoExecucao.referencia;
  /** No Cronus, o C8 vem da V1 (mesmas janelas) e leva †. */
  const marcaV1 = (s: Sigla) => (execucao === "cronus" && s === "F-PluvIA-C8" ? `${s} †` : s);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <ChartColumn className="size-6 text-brand" aria-hidden="true" />
            Dados e Gráficos
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Desempenho dos modelos do F-PluvIA e dos métodos de comparação, como medido no TCC, nas duas execuções:
            o Cronus, versão final com o F-PluvIA-VQ, e a primeira execução (V1), base das seções 4.3 e 4.4 do
            artigo. Intervalos de confiança de 95% por bootstrap de dias. Números somente leitura, medidos com a
            escala de trabalho do artigo (0,5 / 1 / 5 mm/h), qualquer que seja a escala em uso nos alertas.
          </p>
        </div>
      </header>

      {/* Filtros: uma linha acima dos gráficos */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-panel border border-line bg-navy-900 px-4 py-3">
        <Segmentado
          rotulo="Execução"
          valor={execucao}
          opcoes={EXECUCOES.map((e) => ({ id: e.id, rotulo: e.rotulo }))}
          onChange={setExecucao}
        />
        <Segmentado
          rotulo="Conjunto"
          valor={conjunto}
          opcoes={CONJUNTOS.map((c) => ({ id: c.id, rotulo: c.rotulo }))}
          onChange={setConjunto}
        />
        <Segmentado
          rotulo="Nível"
          valor={nivel}
          opcoes={NIVEIS.map((n) => ({ id: n.id, rotulo: `${n.rotulo} ≥ ${fmt(n.limiarPadrao, 1)}` }))}
          onChange={setNivel}
        />
        <p className="text-xs text-faint">
          {infoConjunto.detalhe} · {infoExecucao.detalhe}
        </p>
      </div>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!dados && !erro ? <p className="mt-6 text-sm text-muted">Carregando as métricas…</p> : null}

      {dados ? (
        <div className="mt-5 grid gap-5">
          <SecaoF1Municipal dados={dados} nivel={nivel} conjunto={conjunto} referencia={referencia} marcaV1={marcaV1} execucao={execucao} />
          <section className="rounded-panel border border-line cartao p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Como o acerto muda com o horizonte · {ROTULO_NIVEL[nivel]}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {CATEG.find((c) => c.id === categ)!.rotulo}:{" "}
                  {CATEG.find((c) => c.id === categ)!.dica}.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Segmentado
                  rotulo="Métrica"
                  valor={categ}
                  opcoes={CATEG.map((c) => ({ id: c.id, rotulo: c.rotulo }))}
                  onChange={setCateg}
                />
                <Segmentado
                  rotulo="Unidade"
                  valor={unidade}
                  opcoes={[
                    { id: "municipio", rotulo: "Município" },
                    { id: "pixel", rotulo: "Pixel" },
                  ]}
                  onChange={setUnidade}
                />
              </div>
            </div>
            <GraficoHorizonte
              dados={dados}
              filtro={(m) => m.unidade === unidade && m.nivel === nivel && m.nome === categ}
              unidadeY="%"
              casas={1}
              referencia={referencia}
              marcaV1={marcaV1}
            />
            <Fonte dados={dados.filter((m) => m.unidade === unidade && m.nivel === nivel && m.nome === categ && m.horizonte !== null)} />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-panel border border-line cartao p-5">
              <h2 className="font-display text-lg font-semibold">Erro médio absoluto por pixel</h2>
              <p className="mt-1 text-sm text-muted">MAE em mm/h: quanto menor, melhor.</p>
              <GraficoHorizonte
                dados={dados}
                filtro={(m) => m.unidade === "pixel" && m.nivel === null && m.nome === "MAE"}
                unidadeY="mm/h"
                casas={3}
                referencia={referencia}
                marcaV1={marcaV1}
              />
              <Fonte dados={dados.filter((m) => m.unidade === "pixel" && m.nivel === null && m.nome === "MAE")} />
            </section>
            <section className="rounded-panel border border-line cartao p-5">
              <h2 className="font-display text-lg font-semibold">Volume previsto ÷ observado</h2>
              <p className="mt-1 text-sm text-muted">
                1 é o ideal; acima de 1, o método prevê chuva demais no total.
              </p>
              <GraficoHorizonte
                dados={dados}
                filtro={(m) => m.unidade === "pixel" && m.nivel === null && m.nome === "volume"}
                unidadeY="×"
                casas={2}
                linhaDe={1}
                referencia={referencia}
                marcaV1={marcaV1}
              />
              <Fonte dados={dados.filter((m) => m.unidade === "pixel" && m.nivel === null && m.nome === "volume")} />
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ F1 municipal com IC (US09) */

function SecaoF1Municipal({
  dados,
  nivel,
  conjunto,
  referencia,
  marcaV1,
  execucao,
}: {
  dados: Metrica[];
  nivel: Nivel;
  conjunto: Conjunto;
  referencia: Sigla;
  marcaV1: (s: Sigla) => string;
  execucao: Execucao;
}) {
  const linhas = useMemo(
    () =>
      dados
        .filter((m) => m.unidade === "municipio" && m.nivel === nivel && m.horizonte === null && m.nome === "F1")
        .sort((a, b) => b.valor - a.valor),
    [dados, nivel],
  );
  if (linhas.length === 0) return null;
  const g = linhas.find((l) => l.sigla === referencia);
  const lo = Math.max(0, Math.floor((Math.min(...linhas.map((l) => l.ic95Inf ?? l.valor)) - 3) / 5) * 5);
  const hi = Math.min(100, Math.ceil((Math.max(...linhas.map((l) => l.ic95Sup ?? l.valor)) + 3) / 5) * 5);
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const empates = linhas.filter((l) => l.observacao.includes("empate")).map((l) => l.sigla);
  const melhores = linhas.filter((l) => l.observacao.includes("melhor")).map((l) => l.sigla);
  const piores = linhas.filter((l) => l.observacao.includes("pior")).map((l) => l.sigla);
  const temV1 = execucao === "cronus" && linhas.some((l) => l.sigla === "F-PluvIA-C8");
  const ano = conjunto === "teste_cego_2026" ? "2026" : "2025";

  return (
    <section className="rounded-panel border border-line cartao p-5">
      <h2 className="font-display text-lg font-semibold">
        Acerto dos alertas por município · {ROTULO_NIVEL[nivel]} · {ano}
      </h2>
      {g ? (
        <p className="mt-1 text-sm text-muted">
          <span className="font-semibold text-ink">
            {referencia}: F1 de {fmt(g.valor)}% (IC 95%: {fmt(g.ic95Inf)} a {fmt(g.ic95Sup)})
          </span>
          , na média de +30 a +120 min.
          {melhores.length ? ` Melhor que ${lista(melhores)}.` : ""}
          {empates.length ? ` Empate técnico com ${lista(empates)}.` : ""}
          {piores.length ? ` Abaixo de ${lista(piores)}.` : ""}
        </p>
      ) : null}

      <div className="mt-4 space-y-2" role="img" aria-label="F1 por método com intervalo de confiança de 95%">
        {linhas.map((l) => {
          const meta = METODOS.find((m) => m.sigla === l.sigla)!;
          const destaque = l.sigla === referencia;
          return (
            <div key={l.sigla} className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 sm:grid-cols-[9rem_1fr_5rem_16rem]">
              <span className={cn("truncate text-sm", destaque ? "font-semibold text-ink" : "text-muted")}>
                {marcaV1(l.sigla)}
              </span>
              <div className="relative h-7 rounded-nest bg-navy-950/60">
                {l.ic95Inf !== null && l.ic95Sup !== null ? (
                  <span
                    className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full"
                    style={{ left: x(l.ic95Inf), width: `calc(${x(l.ic95Sup)} - ${x(l.ic95Inf)})`, background: meta.cor }}
                    title={`IC 95%: ${fmt(l.ic95Inf)} a ${fmt(l.ic95Sup)}`}
                  />
                ) : null}
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-navy-900"
                  style={{ left: x(l.valor), background: meta.cor }}
                  title={`${l.sigla}: ${fmt(l.valor)}%`}
                />
              </div>
              <span className={cn("text-right text-sm tabular-nums", destaque && "font-semibold")}>
                {fmt(l.valor)}%
              </span>
              <span className="col-span-3 text-xs text-faint sm:col-span-1">
                {destaque
                  ? "referência da comparação"
                  : l.sigla === "F-PluvIA-C8" && execucao === "cronus"
                    ? "sem comparação pareada (V1)"
                    : resumoVeredito(l.observacao, referencia)}
              </span>
            </div>
          );
        })}
        <div className="grid grid-cols-[7.5rem_1fr_4.5rem] gap-3 sm:grid-cols-[9rem_1fr_5rem_16rem]">
          <span />
          <div className="flex justify-between text-[11px] tabular-nums text-faint">
            <span>{lo}%</span>
            <span>F1 (ponto) e IC 95% (barra)</span>
            <span>{hi}%</span>
          </div>
        </div>
      </div>
      {temV1 ? (
        <p className="mt-3 text-xs text-faint">
          † F-PluvIA-C8 da primeira execução (V1), nas mesmas janelas; ele não foi treinado de novo no Cronus.
        </p>
      ) : null}
      {execucao === "cronus" && conjunto === "teste_cego_2026" ? (
        <p className="mt-2 text-xs text-faint">
          O ano de 2026 não é cego para o F-PluvIA-VQ no sentido estrito: a VQGAN foi ajustada depois do teste cego do
          F-PluvIA-G. A escolha do VQ foi decidida em 2025, pela regra fixada antes do teste.
        </p>
      ) : null}
      <Fonte dados={linhas} />
    </section>
  );
}

function resumoVeredito(obs: string, referencia: Sigla): string {
  if (!obs) return "";
  if (obs.includes("empate")) return `empate técnico com o ${referencia}`;
  if (obs.includes("melhor")) return `${referencia} é melhor`;
  if (obs.includes("pior")) return `${referencia} é pior`;
  return obs;
}

function lista(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;
}

/* ------------------------------------------------------------------ gráfico por horizonte */

function GraficoHorizonte({
  dados,
  filtro,
  unidadeY,
  casas,
  linhaDe,
  referencia,
  marcaV1,
}: {
  dados: Metrica[];
  filtro: (m: Metrica) => boolean;
  unidadeY: string;
  casas: number;
  /** Linha horizontal de referência (ex.: volume 1 = correto). */
  linhaDe?: number;
  /** Método de referência da execução, desenhado mais grosso. */
  referencia: Sigla;
  marcaV1: (s: Sigla) => string;
}) {
  const sel = dados.filter((m) => filtro(m) && m.horizonte !== null);
  const presentes = METODOS.filter((m) => sel.some((s) => s.sigla === m.sigla));
  const linhas = HORIZONTES.map((h) => {
    const row: Record<string, number | string> = { h: `+${h} min` };
    for (const m of presentes) {
      const v = sel.find((s) => s.sigla === m.sigla && s.horizonte === h);
      if (v) row[m.sigla] = v.valor;
    }
    return row;
  });
  if (presentes.length === 0) return <p className="mt-4 text-sm text-faint">Sem dados para este filtro.</p>;

  return (
    <>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legenda">
        {presentes.map((m) => (
          <li key={m.sigla} className="flex items-center gap-1.5">
            <svg width="18" height="8" aria-hidden="true">
              <line x1="1" y1="4" x2="17" y2="4" stroke={m.cor} strokeWidth="2" strokeDasharray={m.tracejado ? "4 3" : undefined} />
            </svg>
            {marcaV1(m.sigla)}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-faint">Eixo vertical em {unidadeY === "×" ? "razão (1 = volume correto)" : unidadeY}</p>
      <div className="mt-1 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={linhas} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
            <CartesianGrid stroke={GRAFICO.grade} vertical={false} />
            <XAxis dataKey="h" stroke={GRAFICO.eixo} tick={{ fill: GRAFICO.texto, fontSize: 12 }} tickLine={false} />
            <YAxis
              stroke={GRAFICO.eixo}
              tick={{ fill: GRAFICO.texto, fontSize: 12 }}
              tickLine={false}
              width={52}
              tickFormatter={(v: number) => fmt(v, casas > 1 ? Math.min(casas, 2) : 0)}
              domain={
                unidadeY === "%"
                  ? [(min: number) => Math.max(0, Math.floor(min / 10) * 10), (max: number) => Math.min(100, Math.ceil(max / 10) * 10)]
                  : [0, "auto"]
              }
            />
            {linhaDe !== undefined ? (
              <ReferenceLine y={linhaDe} stroke={GRAFICO.eixo} strokeDasharray="2 4" />
            ) : null}
            <Tooltip
              cursor={{ stroke: GRAFICO.cursor, strokeOpacity: 0.35 }}
              contentStyle={GRAFICO.dica}
              labelStyle={GRAFICO.dicaTitulo}
              formatter={(v: number, nome: string) => [`${fmt(v, casas)} ${unidadeY}`, nome]}
            />
            {presentes.map((m) => (
              <Line
                key={m.sigla}
                type="linear"
                dataKey={m.sigla}
                name={marcaV1(m.sigla)}
                stroke={m.cor}
                strokeWidth={m.sigla === referencia ? 3 : 2}
                strokeDasharray={m.tracejado ? "5 4" : undefined}
                dot={{ r: 4, strokeWidth: 0, fill: m.cor }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-brand">Ver tabela</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="text-faint">
              <tr>
                <th className="py-1 pr-3 font-medium">Método</th>
                {HORIZONTES.map((h) => (
                  <th key={h} className="py-1 pr-3 font-medium">+{h} min</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {presentes.map((m) => (
                <tr key={m.sigla} className="border-t border-line/60">
                  <td className="py-1 pr-3">{marcaV1(m.sigla)}</td>
                  {HORIZONTES.map((h) => (
                    <td key={h} className="py-1 pr-3">
                      {fmt(sel.find((s) => s.sigla === m.sigla && s.horizonte === h)?.valor, casas)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/* ------------------------------------------------------------------ peças */

function Fonte({ dados }: { dados: Metrica[] }) {
  const fontes = [...new Set(dados.flatMap((d) => fonteLegivel(d.fonte).split(/ e (?=bootstrap)|; /)))];
  if (fontes.length === 0) return null;
  return (
    <p className="mt-3 flex items-start gap-1.5 text-xs text-faint">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>Fonte: resultados do TCC, {fontes.join("; ")}.</span>
    </p>
  );
}

function Segmentado<T extends string>({
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  rotulo: string;
  valor: T;
  opcoes: { id: T; rotulo: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={rotulo}>
      <span className="text-xs text-faint">{rotulo}</span>
      <div className="flex rounded-control border border-line bg-navy-950/60 p-0.5">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={valor === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              "rounded-[0.6rem] px-3 py-1.5 text-xs font-semibold transition-colors",
              valor === o.id ? "bg-brand text-navy-950" : "text-muted hover:text-ink",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

export type { Sigla };
