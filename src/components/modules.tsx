// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Database, Map } from "lucide-react";
import { ALERTS, CURRENT, FORECAST, REGION_RISK, FREQUENCY_OPTIONS, REGION_OPTIONS } from "@/lib/domain";
import { databaseSummary, updateMyProfile } from "@/lib/profile-api";
import { useProfile } from "@/components/shell";
import { LevelBadge } from "@/components/brand";

export function HomeView() {
  const { profile } = useProfile();
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl font-semibold">Olá, {profile.name.split(" ")[0]}</h1>
      <p className="mt-1 text-sm text-muted">
        Painel da Região Metropolitana de Fortaleza. Precipitação atual {CURRENT.rain}, risco {CURRENT.risk}.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Card title="Risco agora" value={CURRENT.risk} />
        <Card title="Chuva" value={CURRENT.rain} />
        <Card title="Alertas ativos" value={String(ALERTS.length)} />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link to="/mapa" className="inline-flex h-11 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-navy-950">
          <Map className="size-4" />
          Abrir mapa de alertas
        </Link>
        <Link to="/alertas" className="inline-flex h-11 items-center gap-2 rounded-control border border-line px-4 text-sm font-semibold">
          <Bell className="size-4" />
          Ver alertas
        </Link>
      </div>
    </div>
  );
}

export function ForecastView() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-semibold">Previsões</h1>
      <p className="mt-1 text-sm text-muted">Janela operacional do modelo para as próximas horas na RMF.</p>
      <ul className="mt-5 space-y-3">
        {FORECAST.map((slot) => (
          <li key={slot.hour} className="flex items-center justify-between rounded-shell border border-line bg-navy-900 px-4 py-3">
            <span className="font-semibold tabular-nums">{slot.hour}</span>
            <span className="tabular-nums">{slot.mm} mm/h</span>
            <LevelBadge level={slot.level} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AlertsView() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-semibold">Alertas</h1>
      <p className="mt-1 text-sm text-muted">{ALERTS.length} alertas ativos no cenário operacional.</p>
      <ul className="mt-5 space-y-3">
        {ALERTS.map((alert) => (
          <li key={alert.id} className="rounded-shell border border-line bg-navy-900 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">{alert.title}</h2>
              <LevelBadge level={alert.level} />
            </div>
            <p className="mt-1 text-sm text-brand">{alert.area}</p>
            <p className="mt-2 text-sm text-muted">{alert.detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DataView() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-semibold">Dados e Gráficos</h1>
      <p className="mt-1 text-sm text-muted">Risco relativo por município no cenário atual.</p>
      <ul className="mt-5 space-y-4">
        {REGION_RISK.map((region) => (
          <li key={region.name}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{region.name}</span>
              <span className="tabular-nums">{region.pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-navy-700">
              <div className="h-2 rounded-full bg-brand" style={{ width: `${region.pct}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <img
        src="/media/radar-inset.jpg"
        alt="Recorte de radar com bandas de precipitação"
        className="mt-6 aspect-video w-full rounded-shell object-cover"
      />
    </div>
  );
}

export function DatabaseView() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof databaseSummary>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancel = false;
    databaseSummary()
      .then((value) => {
        if (!cancel) setSummary(value);
      })
      .catch((cause: unknown) => {
        if (!cancel) setError(cause instanceof Error ? cause.message : "Falha ao consultar");
      });
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
        <Database className="size-6 text-brand" />
        Base de Dados - Esquema & Informações
      </h1>
      <p className="mt-2 text-sm text-muted">
        O cadastro de usuários e o registro de protocolos ficam no PostgreSQL do sistema. A arquitetura
        da solução prevê PostGIS para a camada geoespacial e os fluxos GPM/NASA e NOAA.
      </p>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {summary?.admin ? <Card title="Usuários" value={String(summary.users)} /> : <Card title="Seu cadastro" value="1" />}
        {summary?.admin ? <Card title="Contas vinculadas" value={String(summary.linked)} /> : <Card title="Papel" value="restrito" />}
        <Card title="Protocolos" value={summary ? String(summary.activations) : "…"} />
      </div>
    </div>
  );
}

export function SettingsView() {
  const { profile, setProfile } = useProfile();
  const [note, setNote] = useState<string | null>(null);

  async function save(patch: { region?: string; alertFrequency?: string; notifyEmail?: boolean; notifyPush?: boolean }) {
    const next = await updateMyProfile({ data: patch });
    setProfile(next);
    setNote("Preferências atualizadas.");
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-2xl font-semibold">Configurações</h1>
      <p className="mt-1 text-sm text-muted">Região monitorada e como você recebe alertas.</p>
      {note ? <p className="mt-3 text-sm text-ok">{note}</p> : null}
      <label className="mt-5 block text-sm">
        Região
        <select
          value={profile.region}
          onChange={(event) => void save({ region: event.target.value })}
          className="mt-1 h-11 w-full rounded-control border border-line bg-navy-900 px-3"
        >
          {REGION_OPTIONS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-sm">
        Frequência de alertas
        <select
          value={profile.alertFrequency}
          onChange={(event) => void save({ alertFrequency: event.target.value })}
          className="mt-1 h-11 w-full rounded-control border border-line bg-navy-900 px-3"
        >
          {FREQUENCY_OPTIONS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <p className="mt-6 text-xs text-faint">APS 2026.2 · IFCE Campus Maracanaú · Projeto acadêmico</p>
    </div>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <article className="rounded-shell border border-line bg-navy-900 p-4">
      <p className="text-xs text-muted">{title}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
    </article>
  );
}
