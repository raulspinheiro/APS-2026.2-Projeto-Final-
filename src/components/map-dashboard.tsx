// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Bell,
  Brain,
  CloudRain,
  Database,
  Droplets,
  Globe,
  MapPin,
  Radio,
  Satellite,
  ShieldCheck,
  Target,
  TriangleAlert,
} from "lucide-react";
import {
  ALERTS,
  CURRENT,
  FORECAST,
  HOURLY,
  MARKERS,
  REGION_RISK,
  formatWhen,
} from "@/lib/domain";
import { activateEmergency, latestActivation, type Activation } from "@/lib/profile-api";
import { useProfile } from "@/components/shell";
import { LevelBadge, Wordmark } from "@/components/brand";
import { cn } from "@/lib/cn";

function rainFill(mm: number): string {
  if (mm >= 100) return "var(--color-rain-peak)";
  if (mm >= 70) return "var(--color-rain-high)";
  if (mm >= 40) return "var(--color-rain-mid)";
  return "var(--color-rain-low)";
}

export function MapDashboard() {
  const { profile } = useProfile();
  const [now, setNow] = useState(() => new Date());
  const [mounted, setMounted] = useState(false);
  const [selected, setSelected] = useState<(typeof MARKERS)[number] | null>(MARKERS[0]);
  const [activation, setActivation] = useState<Activation | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let cancel = false;
    latestActivation()
      .then((row) => {
        if (!cancel) setActivation(row);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  const clock = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Fortaleza",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  async function confirmActivation() {
    setPending(true);
    setError(null);
    try {
      const row = await activateEmergency();
      setActivation(row);
      setConfirm(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível acionar os protocolos.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 pb-20">
      <header className="border-b border-line bg-navy-900 px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Wordmark />
            <p className="hidden max-w-xs border-l border-line pl-4 text-sm text-muted sm:block">
              Sistema Inteligente de Previsão de Precipitação e Alerta de Inundações
            </p>
          </div>
          <div className="max-w-md text-sm">
            <p className="font-semibold tracking-wide text-ink">APS 2026.2 - IFCE MARACANAÚ</p>
            <p className="text-xs text-muted">por RAUL S PINHEIRO</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Uma solução que combina dados de satélite e modelos de IA para melhorar a previsão de
              precipitação e fortalecer sistemas de alerta de inundações na Região Metropolitana de Fortaleza.
            </p>
          </div>
          <Link to="/perfil" className="text-sm font-semibold text-brand">
            {profile.name}
          </Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <InfoTile icon={CloudRain} title="Previsão Climática" text="Modelo de IA aplicado à previsão de chuvas intensas e eventos extremos." />
          <InfoTile icon={Target} title="Foco Regional" text="Aplicação direcionada à RMF (CE) para alertas de inundação." />
          <InfoTile icon={Satellite} title="Integração Tecnológica" text="Dados NOAA/GPM-NASA e IA (LLM, Transformers, VQGAN, CNN)." />
        </div>
      </header>

      <div className="ops-grid p-3">
        <div className="flex flex-col gap-3">
          <Panel>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Activity className="size-4 text-ok" />
              Monitoramento em Tempo Real
            </h2>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs">
              <span className="tabular-nums text-muted">{clock}</span>
              <span className="rounded-full bg-ok/15 px-2 py-1 font-semibold text-ok">{CURRENT.status}</span>
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              <Metric icon={Droplets} label="Precipitação Atual" value={CURRENT.rain} />
              <Metric icon={TriangleAlert} label="Risco de Inundação" value={CURRENT.risk} warn />
              <Metric icon={MapPin} label="Região em Atenção" value={CURRENT.region} />
            </dl>
          </Panel>
          <Panel>
            <h2 className="text-sm font-semibold">Precipitação (últimas 24h)</h2>
            <div className="mt-2 h-36">
              {mounted ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...HOURLY]} barCategoryGap={3}>
                    <XAxis dataKey="hour" tick={{ fill: "var(--color-faint)", fontSize: 10 }} interval={2} axisLine={false} tickLine={false} />
                    <YAxis hide />
                    <Tooltip
                      cursor={{ fill: "transparent" }}
                      contentStyle={{
                        background: "var(--color-navy-800)",
                        border: "1px solid var(--color-line)",
                        borderRadius: 12,
                        color: "var(--color-ink)",
                      }}
                      formatter={(value) => [`${value} mm/h`, "Precipitação"]}
                    />
                    <Bar dataKey="mm" radius={[3, 3, 0, 0]}>
                      {HOURLY.map((row) => (
                        <Cell key={row.hour} fill={rainFill(row.mm)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : null}
            </div>
          </Panel>
          <Panel>
            <h2 className="mb-3 text-sm font-semibold">Previsão para as próximas horas</h2>
            <ul className="space-y-2">
              {FORECAST.map((slot) => (
                <li key={slot.hour} className="flex items-center gap-2 text-sm">
                  <CloudRain className="size-4 text-brand" />
                  <span className="w-10 tabular-nums">{slot.hour}</span>
                  <span className="flex-1 tabular-nums">{slot.mm} mm/h</span>
                  <LevelBadge level={slot.level} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-3 text-sm font-semibold">Imagem de Satélite (GPM/NASA + NOAA)</h2>
            <img
              src="/media/radar-inset.jpg"
              alt="Imagem de satélite com intensidade de precipitação sobre o litoral"
              className="aspect-video w-full rounded-panel object-cover"
            />
          </Panel>
        </div>

        <section className="relative min-h-80 overflow-hidden rounded-shell border border-line">
          <img src="/media/rmf-radar.jpg" alt="Mapa de precipitação da Região Metropolitana de Fortaleza" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-navy-950/15" />
          <p className="absolute right-4 top-4 text-sm font-semibold text-paper drop-shadow">Oceano Atlântico</p>
          <p className="absolute left-1/2 top-[42%] -translate-x-1/2 font-display text-sm font-semibold tracking-wide text-paper drop-shadow">
            FORTALEZA
          </p>
          {MARKERS.map((marker) => (
            <button
              key={marker.id}
              type="button"
              style={{ left: marker.left, top: marker.top }}
              onClick={() => setSelected(marker)}
              className={cn(
                "absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-paper/40",
                marker.kind === "alerta" && "bg-danger",
                marker.kind === "atencao" && "bg-warn",
                marker.kind === "monitor" && "bg-ok",
                selected?.id === marker.id && "ring-2 ring-paper",
              )}
              aria-label={marker.name}
            >
              {marker.kind === "alerta" ? (
                <TriangleAlert className="size-4 text-paper" />
              ) : (
                <MapPin className={cn("size-4", marker.kind === "atencao" ? "text-navy-950" : "text-navy-950")} />
              )}
            </button>
          ))}
          <div className="absolute left-3 top-3 rounded-panel border border-line bg-navy-950/80 p-3 text-xs">
            <p className="mb-2 font-semibold">Legenda</p>
            <p className="text-muted">RMF</p>
            <p className="mt-1 flex items-center gap-2"><span className="size-2.5 rounded-sm bg-danger" /> Alerta de inundação</p>
            <p className="mt-1 flex items-center gap-2"><span className="size-2.5 rounded-sm bg-warn" /> Atenção</p>
            <p className="mt-1 flex items-center gap-2"><span className="size-2.5 rounded-sm bg-ok" /> Monitoramento</p>
          </div>
          {selected ? (
            <p className="absolute bottom-16 left-3 right-3 rounded-panel bg-navy-950/80 px-3 py-2 text-sm">
              <span className="font-semibold">{selected.name}</span>
              <span className="text-muted">
                {" "}
                · {selected.kind === "alerta" ? "Alerta de inundação" : selected.kind === "atencao" ? "Atenção" : "Monitoramento"}
              </span>
            </p>
          ) : null}
          <div className="absolute bottom-3 left-3 right-3 rounded-panel bg-navy-950/85 p-3">
            <p className="text-xs font-semibold">Intensidade da Precipitação (mm/h)</p>
            <div className="precip-scale mt-2 h-2 rounded-full" />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
              <span>0</span><span>10</span><span>25</span><span>50</span><span>75</span><span>100+</span>
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3">
          <section className="rounded-shell border border-danger/50 bg-danger p-4 text-paper">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <TriangleAlert className="size-4" />
              ALERTA DE INUNDAÇÃO
            </h2>
            <p className="mt-3 font-display text-xl font-semibold">Risco Alto</p>
            <p className="mt-1 text-sm">{ALERTS[0].detail}</p>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-control bg-navy-950 text-sm font-semibold"
            >
              <Bell className="size-4" />
              Ativar protocolos de emergência
            </button>
            {activation ? (
              <p className="mt-2 text-xs">
                Último acionamento: {formatWhen(activation.at, true)} · {activation.actorName}
              </p>
            ) : null}
            {error ? <p className="mt-2 text-xs">{error}</p> : null}
          </section>
          <Panel>
            <h2 className="mb-3 text-sm font-semibold">Risco por Regiões (RMF)</h2>
            <ul className="space-y-3">
              {REGION_RISK.map((region) => (
                <li key={region.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span>{region.name}</span>
                    <span className="font-semibold">{region.level}</span>
                  </div>
                  <div className="h-2 rounded-full bg-navy-700">
                    <div
                      className={cn(
                        "h-2 rounded-full",
                        region.level === "Alto" && "bg-danger",
                        region.level === "Médio" && "bg-warn",
                        region.level === "Baixo" && "bg-ok",
                      )}
                      style={{ width: `${region.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Satellite className="size-4 text-brand" />
              Dados de Satélite
            </h2>
            <div className="grid grid-cols-2 gap-3 text-center text-xs">
              <div className="rounded-panel border border-line p-3">
                <Globe className="mx-auto size-8 text-brand" />
                <p className="mt-2 font-semibold">GPM/NASA</p>
                <p className="text-muted">Precipitação</p>
              </div>
              <div className="rounded-panel border border-line p-3">
                <Radio className="mx-auto size-8 text-brand" />
                <p className="mt-2 font-semibold">NOAA</p>
                <p className="text-muted">Micro-ondas passivos</p>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <section className="grid gap-3 px-3 pb-3 lg:grid-cols-3">
        <Panel>
          <h2 className="mb-3 text-sm font-semibold">Tecnologias Utilizadas</h2>
          <ol className="grid gap-2 sm:grid-cols-2">
            {[
              ["Back-end robusto", "Java 21, Spring Boot, Spring Security + JWT, API REST"],
              ["Banco geoespacial", "PostgreSQL e PostGIS"],
              ["Modelo de IA", "Python, Transformers / LLM, VQGAN / CNN"],
              ["Dados climáticos", "GPM (NASA) e NOAA"],
              ["Qualidade", "JUnit, Mockito, Testcontainers, OpenAPI"],
            ].map(([title, detail], index) => (
              <li key={title} className="rounded-panel border border-line p-2 text-xs">
                <span className="font-semibold text-brand">{index + 1}. {title}</span>
                <span className="mt-1 block text-muted">{detail}</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Brain className="size-4 text-brand" />
            Diferenciais da Solução
          </h2>
          <ul className="space-y-2 text-sm">
            {[
              "Foco localizado na RMF",
              "Integração multissensorial (NOAA + GPM/NASA)",
              "IA moderna: VQGAN, Transformer, LLM e CNN",
              "Previsões com intervalo de confiança",
              "Estrutura web, banco, APIs e segurança",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" />
                {item}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Target className="size-4 text-brand" />
            Objetivo
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Aprimorar a capacidade de previsão e detecção de eventos pluviométricos extremos para
            suporte a alertas de risco de inundação em áreas vulneráveis da Região Metropolitana de Fortaleza.
          </p>
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
            <Database className="size-4 text-brand" />
            RMF mais preparada, mais segura.
          </p>
        </Panel>
      </section>
      <footer className="flex flex-wrap items-center justify-center gap-2 px-4 py-4 text-xs text-muted">
        <span>Dados de Satélite + Inteligência Artificial</span>
        <span aria-hidden="true">→</span>
        <span>Monitoramento</span>
        <span aria-hidden="true">→</span>
        <span>Previsão</span>
        <span aria-hidden="true">→</span>
        <span>Alertas</span>
        <span aria-hidden="true">→</span>
        <span>Proteção de vidas</span>
      </footer>

      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="proto-title" className="w-full max-w-md rounded-shell border border-line bg-navy-900 p-5">
            <h2 id="proto-title" className="font-display text-lg font-semibold">Acionar protocolos?</h2>
            <p className="mt-2 text-sm text-muted">
              Isso registra um acionamento de emergência para a RMF em nome de {profile.name}.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(false)} className="h-11 rounded-control border border-line px-4 text-sm">
                Cancelar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => void confirmActivation()}
                className="h-11 rounded-control bg-danger px-4 text-sm font-semibold text-paper disabled:opacity-70"
              >
                {pending ? "Registrando…" : "Acionar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <section className="rounded-shell border border-line bg-navy-900 p-4">{children}</section>;
}

function InfoTile({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Satellite;
  title: string;
  text: string;
}) {
  return (
    <article className="rounded-panel border border-line bg-navy-850 p-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-brand" />
        {title}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">{text}</p>
    </article>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  warn = false,
}: {
  icon: typeof Droplets;
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-panel bg-navy-850 px-3 py-2">
      <dt className="flex items-center gap-2 text-muted">
        <Icon className={cn("size-4", warn ? "text-danger" : "text-brand")} />
        {label}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
