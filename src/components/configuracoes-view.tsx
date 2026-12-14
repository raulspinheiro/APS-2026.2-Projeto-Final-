// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useCallback, useEffect, useState } from "react";
import { CircleCheck, Pencil, Plus, Settings, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useProfile } from "@/components/shell";
import { updateMyProfile } from "@/lib/profile-api";
import { FREQUENCY_OPTIONS, REGION_OPTIONS } from "@/lib/domain";
import {
  ativarRegra,
  excluirRegra,
  listarRegras,
  salvarRegra,
  type EntradaRegra,
  type Regra,
} from "@/lib/fpluvia-api";
import { COR_NIVEL, NIVEIS, fmt, type Nivel } from "@/lib/fpluvia";
import { cn } from "@/lib/cn";
import { canalDeAlertas } from "@/lib/canal-alertas";

/**
 * Configurações: preferências do próprio usuário (todos) e cadastro das regras de limiar
 * (US14; consultar para todos, criar, editar, ativar e excluir só o administrador).
 */
export function ConfiguracoesView() {
  const { profile } = useProfile();
  const admin = profile.role === "administrador";
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
        <Settings className="size-6 text-brand" aria-hidden="true" />
        Configurações
      </h1>
      <p className="mt-1 text-sm text-muted">
        Suas preferências e os limiares que transformam chuva prevista em alerta.
      </p>
      <Preferencias />
      <Regras admin={admin} />
      <p className="mt-8 text-xs text-faint">APS 2026.2 · IFCE Campus Maracanaú · Projeto acadêmico</p>
    </div>
  );
}

/* ------------------------------------------------------------------ preferências (mantidas) */

function Preferencias() {
  const { profile, setProfile } = useProfile();
  const [nota, setNota] = useState<string | null>(null);

  async function salvar(patch: { region?: string; alertFrequency?: string }) {
    const next = await updateMyProfile({ data: patch });
    setProfile(next);
    setNota("Preferências atualizadas.");
  }

  return (
    <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5">
      <h2 className="font-display text-lg font-semibold">Minhas preferências</h2>
      {nota ? (
        <p className="mt-2 text-sm text-ok" role="status">
          {nota}
        </p>
      ) : null}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          Região
          <select
            value={profile.region}
            onChange={(e) => void salvar({ region: e.target.value })}
            className="mt-1 h-11 w-full rounded-control border border-line bg-navy-950 px-3"
          >
            {REGION_OPTIONS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Frequência de alertas
          <select
            value={profile.alertFrequency}
            onChange={(e) => void salvar({ alertFrequency: e.target.value })}
            className="mt-1 h-11 w-full rounded-control border border-line bg-navy-950 px-3"
          >
            {FREQUENCY_OPTIONS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ regras de limiar (CRUD) */

const VAZIA: EntradaRegra = { nome: "", atencao: 0.5, alerta: 1, severo: 5 };

function Regras({ admin }: { admin: boolean }) {
  const [regras, setRegras] = useState<Regra[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [editando, setEditando] = useState<EntradaRegra | null>(null);
  const [excluir, setExcluir] = useState<Regra | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => {
    listarRegras()
      .then(setRegras)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar as regras"));
  }, []);
  useEffect(carregar, [carregar]);
  // Observador: a escala escolhida na tela Alertas (aqui ou em outra aba) troca a regra ativa.
  useEffect(() => canalDeAlertas.inscrever((m) => m.acao === "escala" && carregar()), [carregar]);

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
      setNota(sucesso);
      setEditando(null);
      setExcluir(null);
      carregar();
      canalDeAlertas.publicar({ acao: "escala" }); // mapa, previsões, Alertas e Início releem a regra ativa
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="mt-5 rounded-panel border border-line cartao p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <SlidersHorizontal className="size-5 text-brand" aria-hidden="true" />
            Regras de limiar
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Chuva média prevista no município, em mm/h, a partir da qual cada nível é emitido. Só uma regra fica
            ativa e vale para o site inteiro. As métricas do TCC foram medidas com 0,5 / 1,0 / 5,0; outra regra muda
            os alertas gerados daqui em diante, não os resultados do TCC. Para alternar entre a escala do artigo, a
            do INMET e uma personalizada, use o seletor de escala na tela Alertas.
          </p>
        </div>
        {admin && !editando ? (
          <button
            type="button"
            onClick={() => {
              setNota(null);
              setEditando({ ...VAZIA });
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-control bg-brand px-3 text-sm font-semibold text-navy-950"
          >
            <Plus className="size-4" aria-hidden="true" /> Nova regra
          </button>
        ) : null}
      </div>

      {!admin ? (
        <p className="mt-3 text-xs text-faint">Somente administradores criam, editam, ativam ou excluem regras.</p>
      ) : null}
      {nota ? (
        <p className="mt-3 text-sm text-ok" role="status">
          {nota}
        </p>
      ) : null}
      {erro ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {erro}
        </p>
      ) : null}

      {editando ? (
        <FormRegra
          inicial={editando}
          ocupado={ocupado}
          onCancelar={() => setEditando(null)}
          onSalvar={(r) => void executar(() => salvarRegra({ data: r }), r.id ? "Regra atualizada." : "Regra criada (inativa).")}
        />
      ) : null}

      {regras === null && !erro ? <p className="mt-4 text-sm text-muted">Carregando…</p> : null}
      {regras && regras.length === 0 ? <p className="mt-4 text-sm text-muted">Nenhuma regra cadastrada.</p> : null}

      {regras && regras.length > 0 ? (
        <ul className="mt-4 divide-y divide-line/60 rounded-nest border border-line">
          {regras.map((r) => (
            <li key={r.id} className={cn("flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3", r.ativa && "bg-brand/5")}>
              <div className="min-w-[12rem] flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {r.nome}
                  {r.ativa ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[11px] font-semibold text-ok">
                      <CircleCheck className="size-3" aria-hidden="true" /> Ativa
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-faint">
                  {r.atualizadoPor ? `${r.atualizadoPor} · ` : ""}
                  {new Date(r.atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                  {r.alertas ? ` · ${r.alertas} ${r.alertas === 1 ? "alerta emitido" : "alertas emitidos"}` : ""}
                </p>
              </div>
              <div className="flex gap-4 text-sm tabular-nums">
                {NIVEIS.map((n) => (
                  <span key={n.id} className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
                    <span className="text-muted">{n.rotulo}</span> ≥ {fmt(r[n.id], 1)}
                  </span>
                ))}
              </div>
              {admin ? (
                <div className="flex gap-1">
                  {!r.ativa ? (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void executar(() => ativarRegra({ data: { id: r.id } }), `"${r.nome}" agora é a regra ativa.`)}
                      className="h-9 rounded-control border border-line px-3 text-xs font-semibold hover:border-brand"
                    >
                      Ativar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={ocupado}
                    aria-label={`Editar ${r.nome}`}
                    onClick={() => {
                      setNota(null);
                      setEditando({ id: r.id, nome: r.nome, atencao: r.atencao, alerta: r.alerta, severo: r.severo });
                    }}
                    className="grid size-9 place-items-center rounded-control border border-line hover:border-brand"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={ocupado || r.ativa}
                    title={r.ativa ? "Ative outra regra antes de excluir esta." : undefined}
                    aria-label={`Excluir ${r.nome}`}
                    onClick={() => setExcluir(r)}
                    className="grid size-9 place-items-center rounded-control border border-line hover:border-danger disabled:opacity-40"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {excluir ? (
        <div role="alertdialog" aria-labelledby="titulo-excluir" className="mt-4 rounded-nest border border-danger/50 bg-danger/10 p-4">
          <p id="titulo-excluir" className="text-sm font-semibold">
            Excluir a regra "{excluir.nome}"?
          </p>
          <p className="mt-1 text-xs text-muted">
            Não dá para desfazer.
            {excluir.alertas
              ? ` Os ${excluir.alertas} alertas emitidos com ela continuam no histórico, sem a referência à regra.`
              : ""}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void executar(() => excluirRegra({ data: { id: excluir.id } }), "Regra excluída.")}
              className="h-9 rounded-control bg-danger px-3 text-xs font-semibold text-white"
            >
              Excluir
            </button>
            <button type="button" onClick={() => setExcluir(null)} className="h-9 rounded-control border border-line px-3 text-xs">
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function FormRegra({
  inicial,
  ocupado,
  onSalvar,
  onCancelar,
}: {
  inicial: EntradaRegra;
  ocupado: boolean;
  onSalvar: (r: EntradaRegra) => void;
  onCancelar: () => void;
}) {
  const [r, setR] = useState<EntradaRegra>(inicial);
  const [textos, setTextos] = useState<Record<Nivel, string>>({
    atencao: fmt(inicial.atencao, 1),
    alerta: fmt(inicial.alerta, 1),
    severo: fmt(inicial.severo, 1),
  });
  const problema =
    r.nome.trim().length < 3
      ? "Dê um nome com pelo menos 3 letras."
      : [r.atencao, r.alerta, r.severo].some((v) => !Number.isFinite(v) || v <= 0 || v > 200)
        ? "Cada limiar deve ficar entre 0 e 200 mm/h."
        : !(r.atencao < r.alerta && r.alerta < r.severo)
          ? "Os limiares devem crescer: Atenção < Alerta < Severo."
          : null;

  return (
    <form
      className="mt-4 rounded-nest border border-brand/50 bg-navy-950/60 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problema) onSalvar({ ...r, nome: r.nome.trim() });
      }}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{inicial.id ? "Editar regra" : "Nova regra"}</p>
        <button type="button" onClick={onCancelar} aria-label="Fechar" className="text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="block text-xs text-muted">
          Nome
          <input
            value={r.nome}
            onChange={(e) => setR({ ...r, nome: e.target.value })}
            maxLength={80}
            placeholder="Ex.: Quadra chuvosa 2027"
            className="mt-1 h-10 w-full rounded-control border border-line bg-navy-900 px-3 text-sm text-ink"
          />
        </label>
        {NIVEIS.map((n) => (
          <label key={n.id} className="block text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
              {n.rotulo} (mm/h)
            </span>
            <input
              inputMode="decimal"
              value={textos[n.id]}
              onChange={(e) => {
                const t = e.target.value;
                setTextos({ ...textos, [n.id]: t });
                setR({ ...r, [n.id]: Number(t.replace(",", ".")) });
              }}
              className="mt-1 h-10 w-full rounded-control border border-line bg-navy-900 px-3 text-sm tabular-nums text-ink"
            />
          </label>
        ))}
      </div>
      {problema ? <p className="mt-2 text-xs text-warn">{problema}</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={!!problema || ocupado}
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
