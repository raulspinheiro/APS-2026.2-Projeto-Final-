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
import { CloudRain, History, Info } from "lucide-react";
import { getBaseMapa, getPrevisoesJanela, type BaseMapa, type PrevisaoLinha } from "@/lib/fpluvia-api";
import { canalDeAlertas } from "@/lib/canal-alertas";
import { origemDasPrevisoes } from "@/lib/cronus";
import { COR_METODO, COR_NIVEL, HORIZONTES, METODOS, ROTULO_NIVEL, classificar, fmt, type Sigla, GRAFICO } from "@/lib/fpluvia";
import { dataHora, hora, janelaInicial, rotuloJanela, somarMin } from "@/lib/janelas";
import { cn } from "@/lib/cn";

/**
 * Tela Previsões (US02, US05): evolução de +30 a +120 min da chuva média prevista por cada método para um
 * município (ou a média da RMF), comparada com o observado, em uma janela do teste cego de 2026.
 */

const RMF = 0;
const COR_OBS = GRAFICO.observado;

export function PrevisoesView() {
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [idJanela, setIdJanela] = useState<number | null>(null);
  const [idMun, setIdMun] = useState<number>(RMF);
  const [linhas, setLinhas] = useState<PrevisaoLinha[] | null>(null);
  const [ocultos, setOcultos] = useState<Set<Sigla>>(new Set());

  useEffect(() => {
    getBaseMapa()
      .then((b) => {
        setBase(b);
        setIdJanela(janelaInicial(b.janelas)?.id ?? null);
      })
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar"));
  }, []);
  // Observador: a escala escolhida na tela Alertas muda as faixas do gráfico sem recarregar a página.
  useEffect(
    () =>
      canalDeAlertas.inscrever((m) => {
        if (m.acao === "escala") getBaseMapa().then((b) => setBase((a) => (a ? { ...a, regra: b.regra } : b)));
      }),
    [],
  );

  useEffect(() => {
    if (idJanela === null) return;
    let cancelado = false;
    setLinhas(null);
    getPrevisoesJanela({ data: { idJanela } })
      .then((l) => !cancelado && setLinhas(l))
      .catch((e: unknown) => !cancelado && setErro(e instanceof Error ? e.message : "Falha ao carregar as previsões"));
    return () => {
      cancelado = true;
    };
  }, [idJanela]);

  const janela = base?.janelas.find((j) => j.id === idJanela) ?? null;
  const regra = base?.regra ?? { nome: "Padrão do TCC", atencao: 0.5, alerta: 1, severo: 5 };
  /** Só os métodos com previsões por município no banco (V1 e, depois da migração, o F-PluvIA-VQ). */
  const metodos = useMemo(() => METODOS.filter((m) => base?.metodos.includes(m.sigla)), [base]);
  /** Linha mais grossa: o F-PluvIA-VQ quando está no banco; senão, o F-PluvIA-G. */
  const destaque: Sigla = base?.metodos.includes("F-PluvIA-VQ") ? "F-PluvIA-VQ" : "F-PluvIA-G";
  const nomeLocal = idMun === RMF ? "Média da RMF" : (base?.municipios.find((m) => m.id === idMun)?.nome ?? "");

  /** Valor previsto (ou observado) no local escolhido; a média da RMF é a média simples dos 19 municípios. */
  const serie = useMemo(() => {
    if (!linhas || !janela) return null;
    const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const sel = (l: PrevisaoLinha) => idMun === RMF || l.idMunicipio === idMun;
    return HORIZONTES.map((h) => {
      const doH = linhas.filter((l) => l.horizonte === h && sel(l));
      const row: Record<string, number | string | null> = { h: `+${h} min`, hora: hora(somarMin(janela.t0, h)) };
      for (const m of metodos) row[m.sigla] = media(doH.filter((l) => l.sigla === m.sigla).map((l) => l.prevista));
      row.Observado = media(doH.filter((l) => l.sigla === "F-PluvIA-G" && l.observada !== null).map((l) => l.observada!));
      return row;
    });
  }, [linhas, janela, idMun, metodos]);

  const erros = useMemo(() => {
    if (!serie) return [];
    return metodos.map((m) => {
      const difs = serie
        .filter((r) => typeof r[m.sigla] === "number" && typeof r.Observado === "number")
        .map((r) => Math.abs((r[m.sigla] as number) - (r.Observado as number)));
      return { sigla: m.sigla, erro: difs.length ? difs.reduce((a, b) => a + b, 0) / difs.length : null };
    }).sort((a, b) => (a.erro ?? Infinity) - (b.erro ?? Infinity));
  }, [serie, metodos]);

  const yMax = useMemo(() => {
    if (!serie) return 1;
    const vals = serie.flatMap((r) =>
      [...metodos.filter((m) => !ocultos.has(m.sigla)).map((m) => r[m.sigla]), r.Observado].filter((v): v is number => typeof v === "number"),
    );
    const bruto = Math.max(regra.alerta * 1.1, ...vals) * 1.05;
    const passo = bruto <= 2.5 ? 0.5 : bruto <= 6 ? 1 : bruto <= 15 ? 2.5 : bruto <= 30 ? 5 : 10;
    return Math.ceil(bruto / passo) * passo;
  }, [serie, ocultos, regra.alerta, metodos]);
  const ticks = useMemo(() => {
    const passo = yMax <= 2.5 ? 0.5 : yMax <= 6 ? 1 : yMax <= 15 ? 2.5 : yMax <= 30 ? 5 : 10;
    return Array.from({ length: Math.round(yMax / passo) + 1 }, (_, i) => i * passo);
  }, [yMax]);

  const alternar = (s: Sigla) =>
    setOcultos((o) => {
      const n = new Set(o);
      if (n.has(s)) n.delete(s);
      else n.add(s);
      return n;
    });

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <CloudRain className="size-6 text-brand" aria-hidden="true" />
            Previsões
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Como cada método previu as próximas duas horas de chuva, comparado com o que o satélite observou.{" "}
            {origemDasPrevisoes(base?.metodos ?? [])}
          </p>
        </div>
        <p className="flex items-center gap-1.5 rounded-full border border-warn/40 bg-warn/10 px-3 py-1 text-xs">
          <History className="size-3.5 text-warn" aria-hidden="true" />
          Reprodução do teste cego de 2026, não é tempo real
        </p>
      </header>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!base && !erro ? <p className="mt-6 text-sm text-muted">Carregando…</p> : null}
      {base && base.janelas.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nenhuma previsão importada ainda (migração 0008).</p>
      ) : null}

      {base && janela ? (
        <>
          <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-3 rounded-panel border border-line bg-navy-900 px-4 py-3">
            <label className="text-xs text-faint">
              Janela
              <select
                value={idJanela ?? ""}
                onChange={(e) => setIdJanela(Number(e.target.value))}
                className="mt-1 block h-10 max-w-[22rem] rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
              >
                <optgroup label="Estudos de caso do artigo">
                  {base.janelas.filter((j) => j.caso).map((j) => (
                    <option key={j.id} value={j.id}>{rotuloJanela(j)}</option>
                  ))}
                </optgroup>
                <optgroup label="30 maiores chuvas observadas em 2026">
                  {base.janelas.filter((j) => !j.caso).map((j) => (
                    <option key={j.id} value={j.id}>{rotuloJanela(j)}</option>
                  ))}
                </optgroup>
              </select>
            </label>
            <label className="text-xs text-faint">
              Local
              <select
                value={idMun}
                onChange={(e) => setIdMun(Number(e.target.value))}
                className="mt-1 block h-10 rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
              >
                <option value={RMF}>Média da RMF (19 municípios)</option>
                {base.municipios.map((m) => (
                  <option key={m.id} value={m.id}>{m.nome}</option>
                ))}
              </select>
            </label>
            <p className="pb-2 text-xs text-faint">Emitida em {dataHora(janela.t0)} · horário de Fortaleza</p>
          </div>

          <section className="mt-4 rounded-panel border border-line cartao p-5">
            <h2 className="font-display text-lg font-semibold">{nomeLocal}: chuva prevista e observada</h2>
            <p className="mt-1 text-sm text-muted">
              mm/h, média do {idMun === RMF ? "conjunto dos municípios" : "município"}. Linhas tracejadas
              horizontais: limiares de Atenção e Alerta da escala em uso ({regra.nome}). Clique na legenda para
              esconder um método.
            </p>

            <ul className="mt-4 flex flex-wrap gap-2 text-xs" aria-label="Legenda">
              {metodos.map((m) => (
                <li key={m.sigla}>
                  <button
                    type="button"
                    aria-pressed={!ocultos.has(m.sigla)}
                    onClick={() => alternar(m.sigla)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1",
                      ocultos.has(m.sigla) ? "text-faint line-through opacity-60" : "text-muted",
                    )}
                  >
                    <svg width="18" height="8" aria-hidden="true">
                      <line x1="1" y1="4" x2="17" y2="4" stroke={m.cor} strokeWidth="2" strokeDasharray={m.tracejado ? "4 3" : undefined} />
                    </svg>
                    {m.sigla}
                  </button>
                </li>
              ))}
              <li className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-semibold text-ink">
                <svg width="18" height="8" aria-hidden="true">
                  <line x1="1" y1="4" x2="17" y2="4" stroke={COR_OBS} strokeWidth="3" />
                  <rect x="6" y="1" width="6" height="6" fill={COR_OBS} />
                </svg>
                Observado
              </li>
            </ul>

            <div className="mt-2 h-80">
              {!serie ? (
                <p className="grid h-full place-items-center text-sm text-muted">Carregando…</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 12, right: 72, bottom: 4, left: 0 }}>
                    <CartesianGrid stroke={GRAFICO.grade} vertical={false} />
                    <XAxis
                      dataKey="h"
                      stroke={GRAFICO.eixo}
                      tickLine={false}
                      tick={({ x, y, payload, index }: { x: number; y: number; payload: { value: string }; index: number }) => (
                        <g transform={`translate(${x},${y + 12})`}>
                          <text textAnchor="middle" fill={GRAFICO.texto} fontSize={12}>{payload.value}</text>
                          <text textAnchor="middle" dy={14} fill={GRAFICO.texto} fontSize={11}>{serie[index]?.hora as string}</text>
                        </g>
                      )}
                      height={40}
                    />
                    <YAxis
                      stroke={GRAFICO.eixo}
                      tick={{ fill: GRAFICO.texto, fontSize: 12 }}
                      tickLine={false}
                      width={48}
                      domain={[0, yMax]}
                      ticks={ticks}
                      tickFormatter={(v: number) => fmt(v, 1)}
                    />
                    {(["atencao", "alerta", "severo"] as const)
                      .filter((n) => regra[n] <= yMax)
                      .map((n) => (
                        <ReferenceLine
                          key={n}
                          y={regra[n]}
                          stroke={COR_NIVEL[n]}
                          strokeOpacity={0.7}
                          strokeDasharray="3 5"
                          label={{ value: `${ROTULO_NIVEL[n]} ${fmt(regra[n], 1)}`, position: "right", fill: GRAFICO.texto, fontSize: 11 }}
                        />
                      ))}
                    <Tooltip
                      cursor={{ stroke: GRAFICO.cursor, strokeOpacity: 0.35 }}
                      contentStyle={GRAFICO.dica}
                      labelStyle={GRAFICO.dicaTitulo}
                      labelFormatter={(l: string, p: { payload?: { hora?: string } }[]) => `${l} · ${p?.[0]?.payload?.hora ?? ""}`}
                      formatter={(v: number, nome: string) => {
                        const n = classificar(v, regra);
                        return [`${fmt(v, 2)} mm/h${n ? ` · ${ROTULO_NIVEL[n]}` : ""}`, nome];
                      }}
                    />
                    {metodos.filter((m) => !ocultos.has(m.sigla)).map((m) => (
                      <Line
                        key={m.sigla}
                        type="linear"
                        dataKey={m.sigla}
                        stroke={m.cor}
                        strokeWidth={m.sigla === destaque ? 3 : 2}
                        strokeDasharray={m.tracejado ? "5 4" : undefined}
                        dot={{ r: 4, strokeWidth: 2, stroke: "#ffffff", fill: m.cor }}
                        activeDot={{ r: 6 }}
                        isAnimationActive={false}
                      />
                    ))}
                    <Line
                      type="linear"
                      dataKey="Observado"
                      stroke={COR_OBS}
                      strokeWidth={3}
                      dot={({ cx, cy, index }: { cx: number; cy: number; index: number }) => (
                        <rect key={index} x={cx - 5} y={cy - 5} width={10} height={10} fill={COR_OBS} stroke="#ffffff" strokeWidth={2} />
                      )}
                      activeDot={{ r: 6 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          {serie ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_20rem]">
              <section className="rounded-panel border border-line cartao p-5">
                <h2 className="font-display text-base font-semibold">Valores e níveis</h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-left text-sm tabular-nums">
                    <thead className="text-xs text-faint">
                      <tr>
                        <th className="py-1.5 pr-3 font-medium">Método</th>
                        {serie.map((r) => (
                          <th key={r.h as string} className="py-1.5 pr-3 text-right font-medium">
                            {r.h} <span className="font-normal">· {r.hora}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {metodos.map((m) => (
                        <tr key={m.sigla} className="border-t border-line/50">
                          <td className="py-1.5 pr-3">
                            <span className="inline-flex items-center gap-2">
                              <span className="size-2.5 rounded-full" style={{ background: COR_METODO[m.sigla] }} aria-hidden="true" />
                              {m.sigla}
                            </span>
                          </td>
                          {serie.map((r) => (
                            <td key={r.h as string} className="py-1.5 pr-3 text-right">
                              <ValorNivel v={r[m.sigla] as number | null} regra={regra} />
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr className="border-t-2 border-line font-semibold">
                        <td className="py-1.5 pr-3">Observado</td>
                        {serie.map((r) => (
                          <td key={r.h as string} className="py-1.5 pr-3 text-right">
                            <ValorNivel v={r.Observado as number | null} regra={regra} />
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="rounded-panel border border-line cartao p-5">
                <h2 className="font-display text-base font-semibold">Erro médio nesta janela</h2>
                <p className="mt-1 text-xs text-muted">
                  |previsto − observado|, média dos 4 horizontes, em mm/h. Uma janela só: não substitui as métricas
                  do TCC.
                </p>
                <ol className="mt-3 space-y-1.5 text-sm tabular-nums">
                  {erros.map((e, i) => (
                    <li key={e.sigla} className="flex items-center gap-2">
                      <span className="w-4 text-xs text-faint">{i + 1}</span>
                      <span className="size-2.5 rounded-full" style={{ background: COR_METODO[e.sigla] }} aria-hidden="true" />
                      <span className="flex-1">{e.sigla}</span>
                      <span>{fmt(e.erro, 2)}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 flex items-start gap-1.5 text-xs text-faint">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Fonte: previsões por município da Célula 13.5 da primeira execução (V1)
                  {base?.metodos.includes("F-PluvIA-VQ") ? " e da Célula 13.5-VQ do Cronus (F-PluvIA-VQ)" : ""}, IMERG Late Run.
                </p>
              </section>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ValorNivel({ v, regra }: { v: number | null; regra: { atencao: number; alerta: number; severo: number } }) {
  if (v === null || v === undefined) return <span className="text-faint">—</span>;
  const n = classificar(v, regra);
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      {fmt(v, 2)}
      <span
        className="size-2 rounded-full"
        style={{ background: n ? COR_NIVEL[n] : "transparent", border: n ? undefined : "1px solid #3a6a93" }}
        title={n ? ROTULO_NIVEL[n] : "Sem alerta"}
      />
    </span>
  );
}
