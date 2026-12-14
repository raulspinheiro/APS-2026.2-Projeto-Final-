// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BrainCircuit, ChartColumn, Cloud, Database, History, House, Map as MapIcon } from "lucide-react";
import { useProfile } from "@/components/shell";
import {
  contarPainel,
  getBaseMapa,
  getMetricas,
  listarAlertas,
  type Alerta,
  type BaseMapa,
  type Metrica,
} from "@/lib/fpluvia-api";
import { COR_NIVEL, NIVEIS, ROTULO_NIVEL, fmt, type Nivel, type Sigla } from "@/lib/fpluvia";
import { ROLE_LABEL } from "@/lib/domain";
import { dataHora } from "@/lib/janelas";
import { MapaRMF, type Destaque } from "@/components/mapa-rmf";
import { cn } from "@/lib/cn";
import { canalDeAlertas } from "@/lib/canal-alertas";

/**
 * Tela Início: painel de entrada de todos os papéis (fluxo de telas v5). Junta alertas em aberto, avisos do
 * usuário, o mapa dos alertas abertos por município e o F1 do F-PluvIA-VQ (Cronus, versão final) no teste cego
 * de 2026, ao lado do F-PluvIA-G.
 */

const ORDEM: Record<Nivel, number> = { atencao: 1, alerta: 2, severo: 3 };

export function InicioView() {
  const { profile } = useProfile();
  const [alertas, setAlertas] = useState<Alerta[] | null>(null);
  const [base, setBase] = useState<BaseMapa | null>(null);
  const [metricas, setMetricas] = useState<Metrica[] | null>(null);
  const [painel, setPainel] = useState<{ naoLidas: number; abertos: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const falha = (e: unknown) => setErro(e instanceof Error ? e.message : "Falha ao carregar o painel");
    listarAlertas().then(setAlertas).catch(falha);
    getBaseMapa().then(setBase).catch(falha);
    getMetricas({ data: { conjunto: "teste_cego_2026", execucao: "cronus" } }).then(setMetricas).catch(falha);
    contarPainel().then(setPainel).catch(() => undefined);
  }, []);
  // Observador do canal de alertas: alertas abertos e avisos se atualizam quando um alerta muda.
  useEffect(
    () =>
      canalDeAlertas.inscrever((m) => {
        listarAlertas().then(setAlertas).catch(() => undefined);
        contarPainel().then(setPainel).catch(() => undefined);
        if (m.acao === "escala") getBaseMapa().then(setBase).catch(() => undefined);
      }),
    [],
  );

  const abertos = useMemo(() => (alertas ?? []).filter((a) => a.status === "ativo" || a.status === "monitorando"), [alertas]);
  const porNivel = useMemo(() => {
    const c: Record<Nivel, number> = { atencao: 0, alerta: 0, severo: 0 };
    for (const a of abertos) c[a.nivel]++;
    return c;
  }, [abertos]);
  const maiorPorMun = useMemo(() => {
    const m = new Map<number, Nivel>();
    for (const a of abertos) {
      const atual = m.get(a.idMunicipio);
      if (!atual || ORDEM[a.nivel] > ORDEM[atual]) m.set(a.idMunicipio, a.nivel);
    }
    return m;
  }, [abertos]);
  const destaques = useMemo(() => {
    const d = new Map<number, Destaque>();
    for (const [id, n] of maiorPorMun) {
      const qtd = abertos.filter((a) => a.idMunicipio === id).length;
      d.set(id, { cor: COR_NIVEL[n], detalhe: `${ROTULO_NIVEL[n]}${qtd > 1 ? ` · ${qtd} alertas` : ""}` });
    }
    return d;
  }, [maiorPorMun, abertos]);
  /** F1 municipal na média dos horizontes, teste cego de 2026, ambiente Cronus (versão final). */
  const f1 = (sigla: Sigla, nivel: Nivel) =>
    metricas?.find((m) => m.sigla === sigla && m.unidade === "municipio" && m.nivel === nivel && m.horizonte === null && m.nome === "F1");
  const meuMun = profile.municipioId ? base?.municipios.find((m) => m.id === profile.municipioId) : null;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <House className="size-6 text-brand" aria-hidden="true" />
            Olá, {profile.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {ROLE_LABEL[profile.role]} · acompanhando {meuMun ? meuMun.nome : "toda a RMF"}
          </p>
        </div>
        <p className="flex items-center gap-1.5 rounded-full border border-warn/40 bg-warn/10 px-3 py-1 text-xs">
          <History className="size-3.5 text-warn" aria-hidden="true" />
          Reprodução do teste cego de 2026 (IMERG Late Run, ~14 h de atraso)
        </p>
      </header>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Quadro rotulo="Alertas em aberto" valor={alertas ? abertos.length : null}>
          <span className="flex gap-3 text-xs text-muted">
            {NIVEIS.slice().reverse().map((n) => (
              <span key={n.id} className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
                {porNivel[n.id]}
              </span>
            ))}
          </span>
        </Quadro>
        <Quadro rotulo="Seus avisos não lidos" valor={painel?.naoLidas ?? null}>
          <span className="text-xs text-muted">pelo sino, no topo</span>
        </Quadro>
        {(["atencao", "severo"] as const).map((n) => (
          <Quadro key={n} rotulo={`F1 de ${ROTULO_NIVEL[n]} · F-PluvIA-VQ`} valor={f1("F-PluvIA-VQ", n)?.valor ?? null} sufixo="%">
            <span className="block text-xs text-muted">
              IC 95%: {fmt(f1("F-PluvIA-VQ", n)?.ic95Inf)} a {fmt(f1("F-PluvIA-VQ", n)?.ic95Sup)} · F-PluvIA-G:{" "}
              {fmt(f1("F-PluvIA-G", n)?.valor)}%
            </span>
            <span className="block text-[11px] text-faint">teste cego 2026 · Cronus</span>
          </Quadro>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <section className="rounded-panel border border-line cartao p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-semibold">Alertas em aberto por município</h2>
            <Link to="/mapa" className="text-xs text-brand hover:underline">
              Abrir o mapa
            </Link>
          </div>
          {base ? (
            <MapaRMF
              municipios={base.municipios}
              destaques={destaques}
              selecionado={profile.municipioId}
              largura={480}
              rotuloLegenda="Alertas em aberto"
              className="mt-2 w-full rounded-nest"
              ariaLabel="Mapa da RMF com os municípios que têm alerta em aberto, coloridos pelo nível mais alto"
            />
          ) : (
            <p className="mt-4 text-sm text-muted">Carregando…</p>
          )}
          <p className="mt-2 text-xs text-faint">
            Cor = nível mais alto entre os alertas abertos do município.{meuMun ? " Contorno azul: seu município." : ""}
          </p>
        </section>

        <section className="rounded-panel border border-line cartao p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-semibold">Últimos alertas</h2>
            <Link to="/alertas" className="text-xs text-brand hover:underline">
              Ver todos
            </Link>
          </div>
          {alertas && abertos.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nenhum alerta em aberto.</p>
          ) : null}
          <ul className="mt-3 space-y-2">
            {abertos.slice(0, 5).map((a) => (
              <li key={a.id} className="flex gap-3 rounded-nest bg-navy-950/50 px-3 py-2" style={{ borderLeft: `3px solid ${COR_NIVEL[a.nivel]}` }}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{a.titulo}</span>
                  <span className="block text-xs text-faint">
                    {ROTULO_NIVEL[a.nivel]} · {a.municipio} · {a.status === "monitorando" ? "monitorando · " : ""}
                    {dataHora(a.emitidoEm)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <nav className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Atalhos">
        {[
          { to: "/mapa", rotulo: "Mapa de Alertas", icone: MapIcon },
          { to: "/previsoes", rotulo: "Previsões", icone: Cloud },
          { to: "/alertas", rotulo: "Alertas", icone: Bell },
          { to: "/dados", rotulo: "Dados e Gráficos", icone: ChartColumn },
          { to: "/modelo", rotulo: "Modelo de IA", icone: BrainCircuit },
          { to: "/base", rotulo: "Base de Dados", icone: Database },
        ].map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="flex items-center gap-2 rounded-panel border border-line bg-navy-900 px-3 py-3 text-sm hover:border-brand"
            >
              <l.icone className="size-4 text-brand" aria-hidden="true" />
              {l.rotulo}
            </Link>
          ))}
      </nav>
    </div>
  );
}

function Quadro({
  rotulo,
  valor,
  sufixo = "",
  children,
}: {
  rotulo: string;
  valor: number | null;
  sufixo?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-panel border border-line cartao px-4 py-3">
      <p className="text-xs text-faint">{rotulo}</p>
      <p className={cn("mt-1 font-display text-2xl font-semibold tabular-nums")}>
        {valor === null ? "—" : sufixo ? `${fmt(valor, 1)}${sufixo}` : fmt(valor, 0)}
      </p>
      <div className="mt-1">{children}</div>
    </div>
  );
}
