// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useMemo, useState } from "react";
import { Bell, History, Map as MapIcon, TriangleAlert } from "lucide-react";
import { useProfile } from "@/components/shell";
import { activateEmergency, latestActivation, type Activation } from "@/lib/profile-api";
import { podeOperarAlertas } from "@/lib/regras-alerta";
import {
  getBaseMapa,
  getPrevisoesJanela,
  type BaseMapa,
  type PrevisaoLinha,
} from "@/lib/fpluvia-api";
import {
  COR_METODO,
  COR_NIVEL,
  HORIZONTES,
  METODOS,
  NIVEIS,
  ROTULO_NIVEL,
  classificar,
  fmt,
  type Nivel,
  type Sigla,
} from "@/lib/fpluvia";
import { cn } from "@/lib/cn";
import { MapaRMF, type Destaque } from "@/components/mapa-rmf";
import { SalaOperacao } from "@/components/sala-operacao";
import { useSalaOperacao, type Visao } from "@/lib/multiplayer/use-sala-operacao";
import { dataHora, hora, janelaInicial, rotuloJanela, somarMin } from "@/lib/janelas";
import { canalDeAlertas } from "@/lib/canal-alertas";
import { origemDasPrevisoes } from "@/lib/cronus";

/**
 * Tela Mapa de Alertas (US01, US02, US05): os 19 municípios da RMF coloridos pelo nível de alerta que a
 * chuva média prevista (ou observada) atinge na escala em uso (regra ativa), para uma janela do teste cego de 2026.
 * Reprodução das previsões por município gravadas no banco: as da Célula 13.5 da primeira execução (V1) e as do
 * F-PluvIA-VQ (Célula 13.5-VQ do Cronus); nada aqui roda o modelo. O seletor de método lista os métodos com previsões
 * e começa no F-PluvIA-VQ quando ele está no banco.
 */

const SEM_NIVEL = "transparent"; // município sem alerta: sem preenchimento sobre a imagem
/** Perfis que entram na sala de operação (P2P). O comum acompanha o mapa só pelo servidor. */
const PAPEIS_DA_SALA: readonly string[] = ["operador", "pesquisador", "administrador"];
/* ------------------------------------------------------------------ tela */

export function MapaView() {
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [idJanela, setIdJanela] = useState<number | null>(null);
  const [linhas, setLinhas] = useState<PrevisaoLinha[] | null>(null);
  const [metodo, setMetodo] = useState<Sigla>("F-PluvIA-G");
  const [h, setH] = useState<number>(60);
  const [mostrar, setMostrar] = useState<"prevista" | "observada">("prevista");
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<{ id: number; x: number; y: number } | null>(null);

  // Sala de operação (P2P): cada colega transmite o que está vendo; o servidor só apresenta os pares.
  const { profile } = useProfile();
  const naSala = PAPEIS_DA_SALA.includes(profile.role);
  const visao = useMemo<Visao | null>(
    () => (idJanela === null ? null : { idJanela, metodo, h, mostrar, sel }),
    [idJanela, metodo, h, mostrar, sel],
  );
  const sala = useSalaOperacao({ sala: "operacao-rmf", userId: profile.userId, nome: profile.name, habilitado: naSala, visao });
  function seguir(v: Visao) {
    setIdJanela(v.idJanela);
    setMetodo(v.metodo);
    setH(v.h);
    setMostrar(v.mostrar);
    setSel(v.sel);
  }

  useEffect(() => {
    getBaseMapa()
      .then((b) => {
        setBase(b);
        const inicial = janelaInicial(b.janelas);
        setIdJanela(inicial?.id ?? null);
        setSel(b.municipios.find((m) => m.nome === "Fortaleza")?.id ?? null);
        if (b.metodos.includes("F-PluvIA-VQ")) setMetodo("F-PluvIA-VQ"); // o modelo final, quando está no banco
      })
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar o mapa"));
  }, []);
  // Observador: a escala escolhida na tela Alertas recolore o mapa sem recarregar a página.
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

  const regra = base?.regra ?? { nome: "Padrão do TCC", atencao: 0.5, alerta: 1, severo: 5 };
  const janela = base?.janelas.find((j) => j.id === idJanela) ?? null;
  /** Só os métodos com previsões por município no banco. */
  const metodos = useMemo(() => METODOS.filter((m) => base?.metodos.includes(m.sigla)), [base]);
  const destaques = useMemo(() => {
    const d = new Map<number, Destaque>();
    if (!base || !linhas) return d;
    for (const m of base.municipios) {
      const v = linhas.find((l) => l.idMunicipio === m.id && l.sigla === metodo && l.horizonte === h);
      const x = v ? (mostrar === "prevista" ? v.prevista : v.observada) : null;
      const n = x === null ? null : classificar(x, regra);
      if (n && x !== null) d.set(m.id, { cor: COR_NIVEL[n], detalhe: `${ROTULO_NIVEL[n]} · ${fmt(x, 2)} mm/h` });
    }
    return d;
  }, [base, linhas, metodo, h, mostrar, regra]);

  const valor = (idMun: number, sig: Sigla, hz: number) => linhas?.find((l) => l.idMunicipio === idMun && l.sigla === sig && l.horizonte === hz);
  const exibido = (idMun: number) => {
    const v = valor(idMun, metodo, h);
    return v ? (mostrar === "prevista" ? v.prevista : v.observada) : null;
  };

  const resumo = useMemo(() => {
    if (!base || !linhas) return null;
    const cont: Record<"previsto" | "observado", Record<Nivel | "nenhum", number>> = {
      previsto: { nenhum: 0, atencao: 0, alerta: 0, severo: 0 },
      observado: { nenhum: 0, atencao: 0, alerta: 0, severo: 0 },
    };
    let acerto = 0, falso = 0, perda = 0, nivelIgual = 0;
    for (const m of base.municipios) {
      const v = linhas.find((l) => l.idMunicipio === m.id && l.sigla === metodo && l.horizonte === h);
      if (!v || v.observada === null) continue;
      const np = classificar(v.prevista, regra);
      const no = classificar(v.observada, regra);
      cont.previsto[np ?? "nenhum"]++;
      cont.observado[no ?? "nenhum"]++;
      if (np && no) acerto++;
      else if (np && !no) falso++;
      else if (!np && no) perda++;
      if (np === no) nivelIgual++;
    }
    return { cont, acerto, falso, perda, nivelIgual };
  }, [base, linhas, metodo, h, regra]);

  const munSel = base?.municipios.find((m) => m.id === sel) ?? null;
  const munHover = hover ? base?.municipios.find((m) => m.id === hover.id) : null;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <MapIcon className="size-6 text-brand" aria-hidden="true" />
            Mapa de Alertas
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Nível de alerta de cada município da RMF pela chuva média prevista, na escala em uso ({regra.nome}).{" "}
            {origemDasPrevisoes(base?.metodos ?? [])}
          </p>
        </div>
        <p className="flex items-center gap-1.5 rounded-full border border-warn/40 bg-warn/10 px-3 py-1 text-xs">
          <History className="size-3.5 text-warn" aria-hidden="true" />
          Reprodução do teste cego de 2026, não é tempo real
        </p>
      </header>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!base && !erro ? <p className="mt-6 text-sm text-muted">Carregando o mapa…</p> : null}
      {base && base.janelas.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nenhuma previsão importada ainda (migração 0008).</p>
      ) : null}

      {base && janela ? (
        <>
          {/* Filtros em uma linha acima do mapa */}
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
            <Grupo rotulo="Método">
              <select
                value={metodo}
                onChange={(e) => setMetodo(e.target.value as Sigla)}
                className="h-10 rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
              >
                {metodos.map((m) => (
                  <option key={m.sigla} value={m.sigla}>{m.sigla}</option>
                ))}
              </select>
            </Grupo>
            <Grupo rotulo="Horizonte">
              <Segmentos
                valor={h}
                opcoes={HORIZONTES.map((x) => ({ id: x as number, rotulo: `+${x} min` }))}
                onChange={setH}
              />
            </Grupo>
            <Grupo rotulo="Colorir por">
              <Segmentos
                valor={mostrar}
                opcoes={[
                  { id: "prevista" as const, rotulo: "Previsto" },
                  { id: "observada" as const, rotulo: "Observado" },
                ]}
                onChange={setMostrar}
              />
            </Grupo>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_22rem]">
            {/* Mapa */}
            <section className="rounded-panel border border-line cartao p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold">
                  {mostrar === "prevista" ? `${metodo}, previsto` : "Observado (IMERG Late Run)"} para{" "}
                  {hora(somarMin(janela.t0, h))}
                </h2>
                <p className="text-xs text-faint">
                  Emitida em {dataHora(janela.t0)} · +{h} min · horário de Fortaleza
                </p>
              </div>
              <div className="relative mt-2">
                {!linhas ? <p className="absolute inset-0 grid place-items-center text-sm text-muted">Carregando…</p> : null}
                <MapaRMF
                  municipios={base.municipios}
                  destaques={destaques}
                  selecionado={sel}
                  onSelecionar={setSel}
                  onPairar={setHover}
                  rotuloLegenda={`Municípios em alerta (${mostrar === "prevista" ? "previsto" : "observado"})`}
                  className={cn("w-full rounded-nest", !linhas && "opacity-30")}
                  ariaLabel={`Mapa dos 19 municípios da RMF; destacados os que atingem nível de alerta (${mostrar === "prevista" ? "previsto" : "observado"})`}
                />
                {hover && munHover && linhas ? (
                  <Dica x={hover.x} y={hover.y}>
                    <p className="font-semibold">{munHover.nome}</p>
                    <ValorNivel rotulo="Previsto" v={valor(munHover.id, metodo, h)?.prevista ?? null} regra={regra} />
                    <ValorNivel rotulo="Observado" v={valor(munHover.id, metodo, h)?.observada ?? null} regra={regra} />
                  </Dica>
                ) : null}
              </div>
              <Legenda regra={regra} />
            </section>

            {/* Painel lateral */}
            <div className="flex flex-col gap-4">
              {resumo ? (
                <section className="rounded-panel border border-line cartao p-4">
                  <h2 className="text-sm font-semibold">Previsto × observado nesta janela</h2>
                  <p className="mt-1 text-xs text-muted">
                    {metodo}, +{h} min. Evento = Atenção ou acima.
                  </p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <Contador rotulo="Acertos" valor={resumo.acerto} />
                    <Contador rotulo="Alarmes falsos" valor={resumo.falso} />
                    <Contador rotulo="Perdas" valor={resumo.perda} />
                  </dl>
                  <p className="mt-3 text-xs text-muted">
                    Nível exato igual em {resumo.nivelIgual} de {base.municipios.length} municípios.
                  </p>
                  <table className="mt-2 w-full text-xs tabular-nums">
                    <thead className="text-faint">
                      <tr>
                        <th className="py-1 text-left font-medium">Municípios em</th>
                        <th className="py-1 text-right font-medium">Previsto</th>
                        <th className="py-1 text-right font-medium">Observado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {NIVEIS.slice().reverse().map((n) => (
                        <tr key={n.id} className="border-t border-line/50">
                          <td className="py-1">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
                              {n.rotulo}
                            </span>
                          </td>
                          <td className="py-1 text-right">{resumo.cont.previsto[n.id]}</td>
                          <td className="py-1 text-right">{resumo.cont.observado[n.id]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ) : null}

              {munSel && linhas ? (
                <section className="rounded-panel border border-line cartao p-4">
                  <h2 className="text-sm font-semibold">{munSel.nome}</h2>
                  <p className="mt-1 text-xs text-muted">Chuva média no município (mm/h), {metodo}.</p>
                  <table className="mt-2 w-full text-xs tabular-nums">
                    <thead className="text-faint">
                      <tr>
                        <th className="py-1 text-left font-medium">Horizonte</th>
                        <th className="py-1 text-right font-medium">Previsto</th>
                        <th className="py-1 text-right font-medium">Observado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {HORIZONTES.map((hz) => {
                        const v = valor(munSel.id, metodo, hz);
                        return (
                          <tr key={hz} className={cn("border-t border-line/50", hz === h && "bg-brand/10")}>
                            <td className="py-1">+{hz} min · {hora(somarMin(janela.t0, hz))}</td>
                            <td className="py-1 text-right"><Celula v={v?.prevista ?? null} regra={regra} /></td>
                            <td className="py-1 text-right"><Celula v={v?.observada ?? null} regra={regra} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-muted">Todos os métodos em +{h} min:</p>
                  <ul className="mt-1 space-y-1 text-xs tabular-nums">
                    {metodos.map((m) => {
                      const v = valor(munSel.id, m.sigla, h);
                      return (
                        <li key={m.sigla} className={cn("flex items-center gap-2", m.sigla === metodo && "font-semibold")}>
                          <svg width="14" height="6" aria-hidden="true">
                            <line x1="1" y1="3" x2="13" y2="3" stroke={COR_METODO[m.sigla]} strokeWidth="2.5" strokeDasharray={m.tracejado ? "3 2" : undefined} />
                          </svg>
                          <span className="flex-1">{m.sigla}</span>
                          <Celula v={v?.prevista ?? null} regra={regra} />
                        </li>
                      );
                    })}
                    <li className="flex items-center gap-2 border-t border-line/50 pt-1 text-muted">
                      <span className="w-3.5" />
                      <span className="flex-1">Observado</span>
                      <Celula v={valor(munSel.id, metodo, h)?.observada ?? null} regra={regra} />
                    </li>
                  </ul>
                </section>
              ) : null}

              {naSala ? (
                <SalaOperacao
                  pares={sala.pares}
                  visoes={sala.visoes}
                  registrado={sala.registrado}
                  municipios={base.municipios}
                  onSeguir={seguir}
                />
              ) : null}

              <Protocolos />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ protocolos de emergência (mantido) */

function Protocolos() {
  const { profile } = useProfile();
  const pode = podeOperarAlertas(profile.role); // o servidor confere de novo em activateEmergency
  const [ultimo, setUltimo] = useState<Activation | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    latestActivation().then(setUltimo).catch(() => undefined);
  }, []);

  async function acionar() {
    setOcupado(true);
    setErro(null);
    try {
      setUltimo(await activateEmergency());
      setConfirmar(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível acionar os protocolos.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="rounded-panel border border-danger/40 cartao p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <TriangleAlert className="size-4 text-danger" aria-hidden="true" />
        Protocolos de emergência
      </h2>
      {pode ? (
        <>
          <p className="mt-1 text-xs text-muted">Registra um acionamento para a RMF em seu nome.</p>
          <button
            type="button"
            onClick={() => setConfirmar(true)}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-control bg-danger text-sm font-semibold text-paper"
          >
            <Bell className="size-4" aria-hidden="true" /> Ativar protocolos
          </button>
        </>
      ) : (
        <p className="mt-1 text-xs text-muted">
          Somente administradores e operadores da Defesa Civil acionam os protocolos.
        </p>
      )}
      {ultimo ? (
        <p className="mt-2 text-xs text-faint">
          Último acionamento: {dataHora(ultimo.at)} · {ultimo.actorName}
        </p>
      ) : null}
      {erro ? <p className="mt-2 text-xs text-danger">{erro}</p> : null}
      {confirmar && pode ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-protocolo" className="w-full max-w-md rounded-shell border border-line bg-navy-900 p-5">
            <h2 id="titulo-protocolo" className="font-display text-lg font-semibold">Acionar protocolos?</h2>
            <p className="mt-2 text-sm text-muted">
              Isso registra um acionamento de emergência para a RMF em nome de {profile.name}.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmar(false)} className="h-11 rounded-control border border-line px-4 text-sm">
                Cancelar
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void acionar()}
                className="h-11 rounded-control bg-danger px-4 text-sm font-semibold text-paper disabled:opacity-70"
              >
                {ocupado ? "Registrando…" : "Acionar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ peças */

type RegraNum = { atencao: number; alerta: number; severo: number };

function Celula({ v, regra }: { v: number | null; regra: RegraNum }) {
  if (v === null) return <span className="text-faint">—</span>;
  const n = classificar(v, regra);
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      {fmt(v, 2)}
      <span
        className="size-2 rounded-full"
        style={{ background: n ? COR_NIVEL[n] : "transparent", border: n ? undefined : "1px solid #3a6a93" }}
        title={n ? ROTULO_NIVEL[n] : "Sem alerta"}
        aria-label={n ? ROTULO_NIVEL[n] : "Sem alerta"}
      />
    </span>
  );
}

function ValorNivel({ rotulo, v, regra }: { rotulo: string; v: number | null; regra: RegraNum }) {
  const n = v === null ? null : classificar(v, regra);
  return (
    <p className="flex justify-between gap-4 tabular-nums">
      <span className="text-muted">{rotulo}</span>
      <span>
        {v === null ? "—" : `${fmt(v, 2)} mm/h`} · {n ? ROTULO_NIVEL[n] : "sem alerta"}
      </span>
    </p>
  );
}

function Dica({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10 w-56 rounded-nest border border-line bg-navy-950/95 px-3 py-2 text-xs shadow-lg"
      style={{ left: Math.min(x + 14, 9999), top: y + 14 }}
    >
      {children}
    </div>
  );
}

function Legenda({ regra }: { regra: RegraNum }) {
  const itens = [
    { cor: SEM_NIVEL, rotulo: `Sem alerta (< ${fmt(regra.atencao, 1)})` },
    { cor: COR_NIVEL.atencao, rotulo: `Atenção (≥ ${fmt(regra.atencao, 1)})` },
    { cor: COR_NIVEL.alerta, rotulo: `Alerta (≥ ${fmt(regra.alerta, 1)})` },
    { cor: COR_NIVEL.severo, rotulo: `Severo (≥ ${fmt(regra.severo, 1)})` },
  ];
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legenda">
      {itens.map((i) => (
        <li key={i.rotulo} className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border border-line" style={{ background: i.cor }} aria-hidden="true" />
          {i.rotulo}
        </li>
      ))}
      <li className="text-faint">mm/h, média do município · divisas: malha municipal do IBGE</li>
    </ul>
  );
}

function Contador({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-nest bg-navy-950/60 py-2">
      <dd className="font-display text-xl font-semibold tabular-nums">{valor}</dd>
      <dt className="text-[11px] text-faint">{rotulo}</dt>
    </div>
  );
}

function Grupo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="text-xs text-faint">
      <span className="mb-1 block">{rotulo}</span>
      {children}
    </div>
  );
}

function Segmentos<T extends string | number>({
  valor,
  opcoes,
  onChange,
}: {
  valor: T;
  opcoes: { id: T; rotulo: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex h-10 items-center rounded-control border border-line bg-navy-950/60 p-0.5">
      {opcoes.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          aria-pressed={valor === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-full rounded-[0.6rem] px-3 text-xs font-semibold",
            valor === o.id ? "bg-brand text-navy-950" : "text-muted hover:text-ink",
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
