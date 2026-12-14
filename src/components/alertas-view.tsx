// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, History, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { useProfile } from "@/components/shell";
import {
  STATUS_ALERTA,
  atualizarAlerta,
  criarAlerta,
  excluirAlerta,
  getBaseMapa,
  getPrevisoesJanela,
  listarAlertas,
  type Alerta,
  type BaseMapa,
  type PrevisaoLinha,
  type StatusAlerta,
} from "@/lib/fpluvia-api";
import { COR_NIVEL, HORIZONTES, METODOS, NIVEIS, ROTULO_NIVEL, classificar, fmt, type Nivel, type Sigla } from "@/lib/fpluvia";
import { dataHora, hora, janelaInicial, rotuloJanela, somarMin } from "@/lib/janelas";
import { cn } from "@/lib/cn";
import { canalDeAlertas, type MudancaDeAlerta } from "@/lib/canal-alertas";
import { EscalaAlertas } from "@/components/escala-alertas";

/**
 * Tela Alertas (US06, US07, US10): cadastro completo de alertas.
 * Consultar: todos. Emitir, editar e mudar status: administrador e Operador - Defesa Civil. Excluir: administrador.
 * Toda ação fica no registro "Logs de Alertas Emitidos" (só administrador).
 * Um alerta nasce de uma previsão; o nível vem da regra ativa e os usuários do município são avisados.
 * A escala de alertas e atenção (artigo, INMET ou personalizada) é escolhida aqui pelo administrador e vira a regra ativa.
 * Observer: cada ação publica a mudança no canal de alertas; esta lista, o sino e o Início são observadores.
 */

const ROTULO_STATUS: Record<StatusAlerta, string> = {
  ativo: "Ativo",
  monitorando: "Monitorando",
  encerrado: "Encerrado",
  arquivado: "Arquivado",
};
const ESTILO_STATUS: Record<StatusAlerta, string> = {
  ativo: "border-danger/50 text-ink",
  monitorando: "border-warn/50 text-ink",
  encerrado: "border-line text-muted",
  arquivado: "border-line text-faint",
};

type FiltroStatus = "abertos" | "todos" | StatusAlerta;

export function AlertasView() {
  const { profile } = useProfile();
  const operador = profile.role === "administrador" || profile.role === "operador";
  const admin = profile.role === "administrador";

  const [alertas, setAlertas] = useState<Alerta[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>("abertos");
  const [filtroNivel, setFiltroNivel] = useState<Nivel | "todos">("todos");
  const [novo, setNovo] = useState(false);
  const [editando, setEditando] = useState<Alerta | null>(null);
  const [excluir, setExcluir] = useState<Alerta | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => {
    listarAlertas()
      .then(setAlertas)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar os alertas"));
  }, []);
  useEffect(carregar, [carregar]);
  // Observador: recarrega quando um alerta muda (aqui ou em outra aba).
  useEffect(() => canalDeAlertas.inscrever(carregar), [carregar]);

  async function executar(acao: () => Promise<string>, mudanca: MudancaDeAlerta["acao"]) {
    setOcupado(true);
    setErro(null);
    try {
      setNota(await acao());
      setNovo(false);
      setEditando(null);
      setExcluir(null);
      canalDeAlertas.publicar({ acao: mudanca }); // a lista, o sino e o Início se atualizam como observadores
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setOcupado(false);
    }
  }

  const visiveis = useMemo(
    () =>
      (alertas ?? []).filter(
        (a) =>
          (filtroStatus === "todos" ||
            (filtroStatus === "abertos" ? a.status === "ativo" || a.status === "monitorando" : a.status === filtroStatus)) &&
          (filtroNivel === "todos" || a.nivel === filtroNivel),
      ),
    [alertas, filtroStatus, filtroNivel],
  );
  const abertosPorNivel = useMemo(() => {
    const c: Record<Nivel, number> = { atencao: 0, alerta: 0, severo: 0 };
    for (const a of alertas ?? []) if (a.status === "ativo" || a.status === "monitorando") c[a.nivel]++;
    return c;
  }, [alertas]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Bell className="size-6 text-brand" aria-hidden="true" />
            Alertas
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Alertas emitidos a partir das previsões, com o nível dado pela escala em uso. Cada emissão avisa os
            usuários do município e os que acompanham toda a RMF.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="hidden items-center gap-1.5 rounded-full border border-warn/40 bg-warn/10 px-3 py-1 text-xs sm:flex">
            <History className="size-3.5 text-warn" aria-hidden="true" />
            Previsões do teste cego de 2026 (reprodução)
          </p>
          {operador && !novo ? (
            <button
              type="button"
              onClick={() => {
                setNota(null);
                setEditando(null);
                setNovo(true);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-control bg-brand px-3 text-sm font-semibold text-navy-950"
            >
              <Plus className="size-4" aria-hidden="true" /> Novo alerta
            </button>
          ) : null}
        </div>
      </header>

      <EscalaAlertas />

      <div className="mt-5 grid grid-cols-3 gap-3">
        {NIVEIS.slice().reverse().map((n) => (
          <div key={n.id} className="rounded-panel border border-line cartao px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs text-faint">
              <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
              {n.rotulo} em aberto
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{alertas ? abertosPorNivel[n.id] : "—"}</p>
          </div>
        ))}
      </div>

      {nota ? (
        <p className="mt-4 text-sm text-ok" role="status">
          {nota}
        </p>
      ) : null}
      {erro ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {erro}
        </p>
      ) : null}
      {!operador ? (
        <p className="mt-4 text-xs text-faint">Somente administradores e operadores da Defesa Civil emitem e alteram alertas.</p>
      ) : null}

      {novo ? (
        <NovoAlerta
          ocupado={ocupado}
          onCancelar={() => setNovo(false)}
          onEmitir={(dados) =>
            void executar(async () => {
              const r = await criarAlerta({ data: dados });
              return `Alerta de ${ROTULO_NIVEL[r.nivel]} emitido; ${r.avisados} ${r.avisados === 1 ? "usuário avisado" : "usuários avisados"}.`;
            }, "emitido")
          }
        />
      ) : null}

      {/* Filtros */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Segmentos
          rotulo="Status"
          valor={filtroStatus}
          opcoes={[
            { id: "abertos", rotulo: "Em aberto" },
            ...STATUS_ALERTA.map((s) => ({ id: s, rotulo: ROTULO_STATUS[s] })),
            { id: "todos", rotulo: "Todos" },
          ]}
          onChange={setFiltroStatus}
        />
        <Segmentos
          rotulo="Nível"
          valor={filtroNivel}
          opcoes={[{ id: "todos" as const, rotulo: "Todos" }, ...NIVEIS.map((n) => ({ id: n.id, rotulo: n.rotulo }))]}
          onChange={setFiltroNivel}
        />
      </div>

      {alertas === null && !erro ? <p className="mt-4 text-sm text-muted">Carregando…</p> : null}
      {alertas && visiveis.length === 0 ? (
        <p className="mt-4 rounded-panel border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          {alertas.length === 0
            ? operador
              ? "Nenhum alerta emitido ainda. Use “Novo alerta” para emitir um a partir de uma previsão."
              : "Nenhum alerta emitido ainda."
            : "Nenhum alerta com estes filtros."}
        </p>
      ) : null}

      <ul className="mt-3 space-y-3">
        {visiveis.map((a) =>
          editando?.id === a.id ? (
            <li key={a.id}>
              <EditarAlerta
                alerta={a}
                ocupado={ocupado}
                onCancelar={() => setEditando(null)}
                onSalvar={(d) =>
                  void executar(async () => {
                    await atualizarAlerta({ data: d });
                    return "Alerta atualizado.";
                  }, "editado")
                }
              />
            </li>
          ) : (
            <li key={a.id}>
              <CartaoAlerta
                a={a}
                operador={operador}
                admin={admin}
                ocupado={ocupado}
                onEditar={() => {
                  setNota(null);
                  setNovo(false);
                  setEditando(a);
                }}
                onStatus={(status) =>
                  void executar(async () => {
                    await atualizarAlerta({ data: { id: a.id, titulo: a.titulo, mensagem: a.mensagem, nivel: a.nivel, status } });
                    return `Alerta marcado como ${ROTULO_STATUS[status].toLowerCase()}.`;
                  }, "status")
                }
                onExcluir={() => setExcluir(a)}
              />
              {excluir?.id === a.id ? (
                <div role="alertdialog" aria-labelledby={`excluir-${a.id}`} className="mt-2 rounded-nest border border-danger/50 bg-danger/10 p-4">
                  <p id={`excluir-${a.id}`} className="text-sm font-semibold">
                    Excluir o alerta "{a.titulo}"?
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Não dá para desfazer. Os {a.avisados} avisos enviados também somem. Para tirar da lista sem perder o
                    histórico, prefira arquivar.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() =>
                        void executar(async () => {
                          await excluirAlerta({ data: { id: a.id } });
                          return "Alerta excluído.";
                        }, "excluido")
                      }
                      className="h-9 rounded-control bg-danger px-3 text-xs font-semibold text-white"
                    >
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void executar(async () => {
                          await atualizarAlerta({ data: { id: a.id, titulo: a.titulo, mensagem: a.mensagem, nivel: a.nivel, status: "arquivado" } });
                          return "Alerta arquivado.";
                        }, "status")
                      }
                      className="h-9 rounded-control border border-line px-3 text-xs"
                    >
                      Arquivar em vez disso
                    </button>
                    <button type="button" onClick={() => setExcluir(null)} className="h-9 rounded-control border border-line px-3 text-xs">
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ cartão */

function SeloNivel({ nivel }: { nivel: Nivel }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-navy-950/60 px-2 py-0.5 text-xs font-semibold">
      <span className="size-2 rounded-full" style={{ background: COR_NIVEL[nivel] }} aria-hidden="true" />
      {ROTULO_NIVEL[nivel]}
    </span>
  );
}

function CartaoAlerta({
  a,
  operador,
  admin,
  ocupado,
  onEditar,
  onStatus,
  onExcluir,
}: {
  a: Alerta;
  operador: boolean;
  admin: boolean;
  ocupado: boolean;
  onEditar: () => void;
  onStatus: (s: StatusAlerta) => void;
  onExcluir: () => void;
}) {
  const fechado = a.status === "encerrado" || a.status === "arquivado";
  return (
    <article
      className={cn("rounded-panel border cartao p-4", fechado ? "border-line opacity-80" : "border-line")}
      style={{ borderLeft: `4px solid ${COR_NIVEL[a.nivel]}` }}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-[16rem] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <SeloNivel nivel={a.nivel} />
            <span className={cn("rounded-full border px-2 py-0.5 text-xs", ESTILO_STATUS[a.status])}>{ROTULO_STATUS[a.status]}</span>
            <span className="text-xs text-muted">{a.municipio}</span>
          </div>
          <h3 className="mt-2 font-semibold">{a.titulo}</h3>
          {a.mensagem ? <p className="mt-1 text-sm text-muted">{a.mensagem}</p> : null}
          {a.previsao ? (
            <p className="mt-2 text-xs text-muted tabular-nums">
              {a.previsao.sigla} · {a.previsao.caso ?? `janela de ${dataHora(a.previsao.t0)}`} · +{a.previsao.horizonte} min (
              {hora(somarMin(a.previsao.t0, a.previsao.horizonte))}): <b className="text-ink">{fmt(a.previsao.prevista, 2)} mm/h previstos</b>
              {a.previsao.observada !== null ? `, ${fmt(a.previsao.observada, 2)} observados` : ""}
            </p>
          ) : (
            <p className="mt-2 text-xs text-faint">Previsão de origem removida.</p>
          )}
          <p className="mt-1 text-xs text-faint">
            Emitido em {dataHora(a.emitidoEm)} por {a.responsavel || "—"}
            {a.regra ? ` · regra "${a.regra}"` : ""}
            {a.encerradoEm ? ` · encerrado em ${dataHora(a.encerradoEm)}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="flex items-center gap-1 text-xs text-muted tabular-nums" title="Usuários avisados (lidos / total)">
            <Users className="size-3.5" aria-hidden="true" /> {a.lidos}/{a.avisados} leram
          </p>
          {operador ? (
            <div className="flex items-center gap-1">
              <select
                aria-label="Mudar status"
                value={a.status}
                disabled={ocupado}
                onChange={(e) => onStatus(e.target.value as StatusAlerta)}
                className="h-9 rounded-control border border-line bg-navy-950 px-2 text-xs"
              >
                {STATUS_ALERTA.map((s) => (
                  <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Editar ${a.titulo}`}
                disabled={ocupado}
                onClick={onEditar}
                className="grid size-9 place-items-center rounded-control border border-line hover:border-brand"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              {admin ? (
                <button
                  type="button"
                  aria-label={`Excluir ${a.titulo}`}
                  disabled={ocupado}
                  onClick={onExcluir}
                  className="grid size-9 place-items-center rounded-control border border-line hover:border-danger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ emitir a partir de uma previsão */

function NovoAlerta({
  ocupado,
  onEmitir,
  onCancelar,
}: {
  ocupado: boolean;
  onEmitir: (d: { idPrevisao: number; titulo: string; mensagem: string }) => void;
  onCancelar: () => void;
}) {
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [idJanela, setIdJanela] = useState<number | null>(null);
  const [metodo, setMetodo] = useState<Sigla>("F-PluvIA-G");
  const [h, setH] = useState(60);
  const [linhas, setLinhas] = useState<PrevisaoLinha[] | null>(null);
  const [escolha, setEscolha] = useState<PrevisaoLinha | null>(null);
  const [titulo, setTitulo] = useState("");
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    getBaseMapa().then((b) => {
      setBase(b);
      setIdJanela(janelaInicial(b.janelas)?.id ?? null);
      if (b.metodos.includes("F-PluvIA-VQ")) setMetodo("F-PluvIA-VQ"); // o modelo final, quando está no banco
    });
  }, []);
  // Observador: com outra escala, os candidatos a alerta passam a seguir os novos limites.
  useEffect(
    () =>
      canalDeAlertas.inscrever((m) => {
        if (m.acao === "escala") getBaseMapa().then((b) => setBase((a) => (a ? { ...a, regra: b.regra } : b)));
      }),
    [],
  );
  useEffect(() => {
    if (idJanela === null) return;
    setLinhas(null);
    setEscolha(null);
    getPrevisoesJanela({ data: { idJanela } }).then(setLinhas);
  }, [idJanela]);

  const regra = base?.regra ?? null;
  const janela = base?.janelas.find((j) => j.id === idJanela) ?? null;
  /** Só os métodos com previsões por município no banco (V1 e, depois da migração, o F-PluvIA-VQ). */
  const metodos = useMemo(() => METODOS.filter((m) => base?.metodos.includes(m.sigla)), [base]);
  const nomeMun = (id: number) => base?.municipios.find((m) => m.id === id)?.nome ?? "";
  const candidatos = useMemo(() => {
    if (!linhas || !regra) return [];
    return linhas
      .filter((l) => l.sigla === metodo && l.horizonte === h && classificar(l.prevista, regra))
      .sort((a, b) => b.prevista - a.prevista);
  }, [linhas, regra, metodo, h]);

  function escolher(l: PrevisaoLinha) {
    setEscolha(l);
    if (!janela || !regra) return;
    const n = classificar(l.prevista, regra)!;
    setTitulo(`${ROTULO_NIVEL[n]} em ${nomeMun(l.idMunicipio)}: ${fmt(l.prevista, 1)} mm/h previstos para ${hora(somarMin(janela.t0, h))}`);
  }

  return (
    <section className="mt-5 rounded-panel border border-brand/50 bg-navy-900 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Novo alerta a partir de uma previsão</h2>
        <button type="button" onClick={onCancelar} aria-label="Fechar" className="text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
      {!regra && base ? (
        <p className="mt-2 text-sm text-warn">Não há escala em uso. Escolha uma no seletor de escala acima.</p>
      ) : null}
      {base ? (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs text-faint">
            Janela
            <select
              value={idJanela ?? ""}
              onChange={(e) => setIdJanela(Number(e.target.value))}
              className="mt-1 block h-10 max-w-[20rem] rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
            >
              {base.janelas.map((j) => (
                <option key={j.id} value={j.id}>{rotuloJanela(j)}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-faint">
            Método
            <select
              value={metodo}
              onChange={(e) => setMetodo(e.target.value as Sigla)}
              className="mt-1 block h-10 rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
            >
              {metodos.map((m) => (
                <option key={m.sigla}>{m.sigla}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-faint">
            Horizonte
            <select
              value={h}
              onChange={(e) => setH(Number(e.target.value))}
              className="mt-1 block h-10 rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
            >
              {HORIZONTES.map((x) => (
                <option key={x} value={x}>+{x} min</option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Carregando previsões…</p>
      )}

      {linhas && regra ? (
        <>
          <p className="mt-4 text-xs text-muted">
            Municípios em que {metodo} prevê Atenção ou mais em +{h} min ({candidatos.length} de 19):
          </p>
          {candidatos.length === 0 ? (
            <p className="mt-2 text-sm text-faint">
              Nenhum município acima do limiar de Atenção nesta combinação.
              {regra.atencao >= 20
                ? " Com limites dessa ordem, como os do INMET, isso é o esperado na média municipal do satélite."
                : ""}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {candidatos.map((l) => {
                const n = classificar(l.prevista, regra)!;
                return (
                  <button
                    key={l.idPrevisao}
                    type="button"
                    aria-pressed={escolha?.idPrevisao === l.idPrevisao}
                    onClick={() => escolher(l)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-control border px-2.5 py-1.5 text-xs tabular-nums",
                      escolha?.idPrevisao === l.idPrevisao ? "border-brand bg-brand/15" : "border-line hover:border-brand",
                    )}
                  >
                    <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n] }} aria-hidden="true" />
                    {nomeMun(l.idMunicipio)} · {fmt(l.prevista, 2)}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : null}

      {escolha && regra ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (titulo.trim().length >= 5) onEmitir({ idPrevisao: escolha.idPrevisao, titulo: titulo.trim(), mensagem: mensagem.trim() });
          }}
        >
          <p className="text-sm">
            Nível pela escala em uso: <SeloNivel nivel={classificar(escolha.prevista, regra)!} />{" "}
            <span className="text-xs text-muted">
              ({nomeMun(escolha.idMunicipio)}, {fmt(escolha.prevista, 2)} mm/h)
            </span>
          </p>
          <label className="block text-xs text-muted">
            Título
            <input
              value={titulo}
              maxLength={140}
              onChange={(e) => setTitulo(e.target.value)}
              className="mt-1 h-10 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
            />
          </label>
          <label className="block text-xs text-muted">
            Mensagem aos usuários (opcional)
            <textarea
              value={mensagem}
              maxLength={1000}
              rows={2}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Ex.: evite áreas de alagamento conhecidas e acompanhe a Defesa Civil."
              className="mt-1 w-full rounded-control border border-line bg-navy-950 px-3 py-2 text-sm text-ink"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={ocupado || titulo.trim().length < 5}
              className="h-10 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950 disabled:opacity-50"
            >
              Emitir e avisar usuários
            </button>
            <button type="button" onClick={onCancelar} className="h-10 rounded-control border border-line px-4 text-sm">
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ editar */

function EditarAlerta({
  alerta,
  ocupado,
  onSalvar,
  onCancelar,
}: {
  alerta: Alerta;
  ocupado: boolean;
  onSalvar: (d: { id: number; titulo: string; mensagem: string; nivel: Nivel; status: StatusAlerta }) => void;
  onCancelar: () => void;
}) {
  const [titulo, setTitulo] = useState(alerta.titulo);
  const [mensagem, setMensagem] = useState(alerta.mensagem);
  const [nivel, setNivel] = useState<Nivel>(alerta.nivel);
  const [status, setStatus] = useState<StatusAlerta>(alerta.status);
  return (
    <form
      className="rounded-panel border border-brand/50 bg-navy-900 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (titulo.trim().length >= 5) onSalvar({ id: alerta.id, titulo: titulo.trim(), mensagem: mensagem.trim(), nivel, status });
      }}
    >
      <p className="text-sm font-semibold">Editar alerta · {alerta.municipio}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem_10rem]">
        <label className="block text-xs text-muted">
          Título
          <input
            value={titulo}
            maxLength={140}
            onChange={(e) => setTitulo(e.target.value)}
            className="mt-1 h-10 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
          />
        </label>
        <label className="block text-xs text-muted">
          Nível
          <select
            value={nivel}
            onChange={(e) => setNivel(e.target.value as Nivel)}
            className="mt-1 h-10 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
          >
            {NIVEIS.map((n) => (
              <option key={n.id} value={n.id}>{n.rotulo}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-muted">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusAlerta)}
            className="mt-1 h-10 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
          >
            {STATUS_ALERTA.map((s) => (
              <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 block text-xs text-muted">
        Mensagem
        <textarea
          value={mensagem}
          maxLength={1000}
          rows={2}
          onChange={(e) => setMensagem(e.target.value)}
          className="mt-1 w-full rounded-control border border-line bg-navy-950 px-3 py-2 text-sm text-ink"
        />
      </label>
      {nivel !== alerta.nivel ? (
        <p className="mt-2 text-xs text-warn">O nível deixará de seguir a escala em uso; isso fica a critério da equipe.</p>
      ) : null}
      {titulo.trim().length < 5 ? <p className="mt-2 text-xs text-warn">O título precisa de pelo menos 5 letras.</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={ocupado || titulo.trim().length < 5}
          className="h-9 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950 disabled:opacity-50"
        >
          Salvar
        </button>
        <button type="button" onClick={onCancelar} className="h-9 rounded-control border border-line px-4 text-sm">
          Cancelar
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ peças */

function Segmentos<T extends string>({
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
      <div className="flex flex-wrap rounded-control border border-line bg-navy-950/60 p-0.5">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={valor === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              "rounded-[0.6rem] px-3 py-1.5 text-xs font-semibold",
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
