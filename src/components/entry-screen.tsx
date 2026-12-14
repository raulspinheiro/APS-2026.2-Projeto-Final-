// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Brain,
  Check,
  Cloud,
  Database,
  Landmark,
  Lock,
  Monitor,
  Satellite,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { authClient, authEnabled, googleDiretoHabilitado, signIn, signInGoogleDireto, signOut } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { type ConsentPreview } from "@/lib/domain";
import { acceptConsent, resolveEntry } from "@/lib/profile-api";
import { Avatar, GoogleIcon, RoleBadge, Wordmark } from "@/components/brand";
import { SignOutCorner } from "@/components/sign-out-corner";

const FEATURES = [
  { icon: Satellite, title: "Dados de Satélite", detail: "NASA/JAXA GPM IMERG v7" },
  { icon: Brain, title: "Inteligência Artificial", detail: "GPTCast-8x8: VQGAN + Transformer (F-PluvIA-G e F-PluvIA-VQ)" },
  { icon: Database, title: "Banco de Dados", detail: "PostgreSQL, contornos em GeoJSON" },
  { icon: Monitor, title: "Aplicativo Web", detail: "Alertas por município, em modo reprodução do teste cego de 2026" },
] as const;

export function EntryScreen() {
  const { user, isPending } = useCurrentUserState();
  const [mounted, setMounted] = useState(false);
  const [phase, setPhase] = useState<"idle" | "consent" | "blocked" | "leaving">("idle");
  const [preview, setPreview] = useState<ConsentPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted || isPending || !user) return;
    let cancel = false;
    resolveEntry()
      .then((result) => {
        if (cancel) return;
        if (result.kind === "consent") {
          setPreview(result.preview);
          setPhase("consent");
          return;
        }
        if (result.kind === "blocked") {
          setPhase("blocked");
          return;
        }
        setPhase("leaving");
        void navigate({ to: result.to, replace: true });
      })
      .catch(() => {
        if (!cancel) setError("Não foi possível verificar o seu cadastro.");
      });
    return () => {
      cancel = true;
    };
  }, [mounted, isPending, user?.id, navigate]);

  if (mounted && !isPending && user && phase === "consent" && preview) {
    return <ConsentScreen preview={preview} />;
  }
  if (mounted && !isPending && user && phase === "blocked") {
    return <BlockedScreen />;
  }

  const showButton = mounted && !isPending && !user;
  const busy = mounted && !isPending && Boolean(user);

  return <LoginScreen showButton={showButton} busy={busy} error={error} />;
}

function LoginScreen({
  showButton,
  busy,
  error,
}: {
  showButton: boolean;
  busy: boolean;
  error: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Na plataforma de origem, o Google passava pelo intermediário de login dela. Fora dela (VS Code, Oracle Cloud), passa pelo
  // cliente OAuth do próprio projeto quando VITE_GOOGLE_LOGIN=true; e-mail e senha funcionam nos dois casos.
  const [naGrok, setNaGrok] = useState(false);
  useEffect(() => {
    setNaGrok(/(^|\.)(grok-sandbox\.com|grok\.me|grok\.com)$/.test(window.location.hostname));
  }, []);

  async function onGoogle() {
    setLocalError(null);
    setPending(true);
    try {
      if (naGrok) await signIn("grok-google", { callbackURL: "/" });
      else await signInGoogleDireto("/");
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : "Não foi possível entrar com o Google.");
      setPending(false);
    }
  }

  const mostrarGoogle = naGrok || googleDiretoHabilitado;
  const message = localError ?? error;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <img
        src="/media/rmf-radar.jpg"
        alt=""
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute inset-0 login-scrim" />
      <RainField />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-5 py-6 sm:px-8 lg:px-10">
        <div className="grid flex-1 items-center gap-10 lg:grid-cols-2">
          <section className="order-2 max-w-xl lg:order-1">
            <Wordmark />
            <p className="mt-6 max-w-md text-lg leading-snug text-ink">
              Sistema Inteligente de Previsão de Precipitação e Alerta de Inundações
            </p>
            <p className="mt-3 max-w-sm text-sm font-medium text-brand">
              Dados de satélite + IA para uma Região Metropolitana de Fortaleza mais segura.
            </p>
            <ul className="mt-8 space-y-4">
              {FEATURES.map((feature) => (
                <li key={feature.title} className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-brand">
                    <feature.icon className="size-5" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{feature.title}</span>
                    <span className="block text-xs text-muted">{feature.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex items-center gap-3">
              <RmfMark />
              <p className="text-sm font-semibold text-ink">
                Região Metropolitana
                <span className="block font-normal text-muted">de Fortaleza</span>
              </p>
            </div>
            <p className="mt-6 text-sm font-semibold text-brand">
              Previsão mais precisa.
              <span className="block">Mais segurança para a nossa gente.</span>
            </p>
          </section>

          <section className="rise order-1 w-full max-w-md justify-self-center rounded-shell border border-line bg-navy-900/90 p-6 shadow-panel backdrop-blur-sm lg:order-2 lg:justify-self-end">
            <div className="flex items-center gap-3">
              <img
                src="/media/logo/logomarca-96.webp"
                srcSet="/media/logo/logomarca-96.webp 1x, /media/logo/logomarca-192.webp 2x"
                alt=""
                width={48}
                height={48}
                className="size-12 shrink-0 rounded-full"
              />
              <span>
                <span className="block font-display text-lg font-semibold text-ink">
                  F-Pluv<span className="text-brand">IA</span>
                </span>
                <span className="block text-sm font-semibold text-brand">Metropolitan</span>
              </span>
            </div>
            <h1 className="mt-6 text-center font-display text-2xl font-semibold">Bem-vindo(a)!</h1>
            <p className="mx-auto mt-2 max-w-xs text-center text-sm text-muted">
              Entre com seu e-mail e senha{mostrarGoogle ? " ou com sua conta Google" : ""} para acessar o sistema de
              monitoramento e alertas.
            </p>
            <div className="relative mt-4">
              <div className="pointer-events-none absolute -inset-x-4 -top-10 bottom-0 overflow-hidden" aria-hidden="true">
                <RainField variant="button" />
              </div>
              <div className="relative z-10 pt-8">
                {showButton && authEnabled ? <FormularioEmail /> : null}
                {showButton && authEnabled && mostrarGoogle ? (
                  <button
                    type="button"
                    onClick={() => void onGoogle()}
                    disabled={pending}
                    className="flex h-12 w-full items-center justify-center gap-3 rounded-control bg-paper text-sm font-semibold text-navy-950 shadow-panel disabled:opacity-70"
                  >
                    <GoogleIcon />
                    {pending ? "Abrindo o Google…" : "Entrar com Google"}
                  </button>
                ) : showButton && authEnabled ? null : (
                  <div className="grid h-12 place-items-center rounded-control bg-paper/80 text-sm font-medium text-navy-800">
                    {busy ? "Preparando seu acesso…" : "Verificando sessão…"}
                  </div>
                )}
                {showButton && !authEnabled ? (
                  <p className="mt-3 text-center text-sm text-muted">O acesso com Google está desativado.</p>
                ) : null}
                {message ? (
                  <p className="mt-3 text-center text-sm text-danger" role="alert">
                    {message}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-5 flex items-center gap-3 text-xs text-faint">
              <span className="h-px flex-1 bg-line" />
              ou
              <span className="h-px flex-1 bg-line" />
            </div>
            <ul className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Trust icon={ShieldCheck} title="Acesso seguro" detail="senha com hash" />
              <Trust icon={Zap} title="Rápido e prático" detail="em segundos" />
              <Trust icon={Lock} title="Seus dados" detail="protegidos" />
            </ul>
            <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-muted">
              <Landmark className="size-4 text-brand" />
              <span>
                <span className="block font-semibold text-ink">APS 2026.2 - IFCE Maracanaú</span>
                Projeto Acadêmico
              </span>
            </p>
            <p className="mt-3 flex justify-center gap-4 text-xs">
              <Link to="/privacidade" className="text-muted underline hover:text-brand">
                Política de Privacidade
              </Link>
              <Link to="/termos" className="text-muted underline hover:text-brand">
                Termos de Serviço
              </Link>
            </p>
          </section>
        </div>
        <p className="flex items-center justify-end gap-2 text-xs text-muted">
          <Cloud className="size-4 text-brand" />
          <span>
            Região Metropolitana de Fortaleza · 19 municípios
            <span className="block text-right">Previsões de +30 a +120 min</span>
          </span>
        </p>
      </div>
    </div>
  );
}

function RainField({ variant = "screen" }: { variant?: "screen" | "button" }) {
  const count = variant === "button" ? 14 : 48;
  const drops = Array.from({ length: count }, (_, index) => {
    const slot = index + 1;
    return {
      left: `${(slot * 37) % 100}%`,
      delay: `${-((slot % 11) * 0.28)}s`,
      duration: `${variant === "button" ? 0.85 : 1.05 + (slot % 6) * 0.16}s`,
      height: `${variant === "button" ? 10 + (slot % 4) * 4 : 14 + (slot % 5) * 7}px`,
      opacity: variant === "button" ? 0.55 : 0.28 + (slot % 4) * 0.1,
    };
  });

  return (
    <div className={variant === "button" ? "rain rain-button" : "rain"} aria-hidden="true">
      {drops.map((drop, index) => (
        <span
          key={index}
          style={{
            left: drop.left,
            animationDelay: drop.delay,
            animationDuration: drop.duration,
            height: drop.height,
            opacity: drop.opacity,
          }}
        />
      ))}
    </div>
  );
}

function Trust({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof ShieldCheck;
  title: string;
  detail: string;
}) {
  return (
    <li className="px-1">
      <Icon className="mx-auto size-5 text-brand" />
      <span className="mt-2 block text-xs font-semibold text-ink">{title}</span>
      <span className="block text-xs text-muted">{detail}</span>
    </li>
  );
}

function RmfMark() {
  return (
    <svg viewBox="0 0 64 64" className="size-12 text-brand" aria-hidden="true">
      <path
        fill="currentColor"
        d="M18 14c6 2 8 8 6 14-2 6-1 10 3 14 4 4 4 8 1 12-6 2-14-2-18-8-4-6-6-14-4-22 1-6 6-12 12-10z"
      />
    </svg>
  );
}

function ConsentScreen({ preview }: { preview: ConsentPreview }) {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onOk() {
    setPending(true);
    setError(null);
    try {
      const result = await acceptConsent();
      if (result.outcome === "created") {
        void navigate({ to: "/perfil", replace: true });
        return;
      }
      if (result.outcome === "blocked") {
        setError("Sua conta está inativa.");
        setPending(false);
        return;
      }
      void navigate({ to: result.to, replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível concluir o cadastro.");
      setPending(false);
    }
  }

  async function onCancel() {
    setCanceling(true);
    setError(null);
    try {
      await signOut("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível voltar para o login.");
      setCanceling(false);
    }
  }

  const grantRows = [
    { label: "Foto de perfil", photo: true as const, value: "Foto da conta Google" },
    { label: "Nome", photo: false as const, value: preview.name },
    { label: "E-mail", photo: false as const, value: preview.email },
    { label: "Nome da instituição associada ao e-mail", photo: false as const, value: preview.institution },
  ];

  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-10">
      <img src="/media/rmf-radar.jpg" alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-navy-950/80" />
      <section className="rise relative w-full max-w-lg rounded-shell border border-line bg-navy-900 p-6 shadow-panel">
        <Wordmark />
        <h1 className="mt-6 font-display text-2xl font-semibold">Consentimento de dados</h1>
        <p className="mt-2 text-sm text-muted">
          Para criar sua conta, o F-PluvIA receberá estes dados da sua conta Google:
        </p>
        <ul className="mt-5 space-y-3">
          {grantRows.map((grant) => (
            <li key={grant.label} className="flex items-start gap-3 rounded-panel border border-line bg-navy-850 p-3">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand text-navy-950">
                <Check className="size-3" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{grant.label}</span>
                {grant.photo ? (
                  <span className="mt-3 flex items-center gap-3">
                    {preview.imageUrl ? (
                      <img
                        src={preview.imageUrl}
                        alt={`Foto de perfil de ${preview.name}`}
                        className="size-20 rounded-full object-cover"
                      />
                    ) : (
                      <Avatar name={preview.name} imageUrl={null} className="size-20 text-lg" />
                    )}
                    <span className="text-sm text-muted">
                      {preview.imageUrl
                        ? "Foto da conta Google"
                        : "A conta Google não enviou uma foto"}
                    </span>
                  </span>
                ) : (
                  <span className="block break-all text-sm text-muted">{grant.value}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          Perfil atribuído pelo e-mail:
          <RoleBadge role={preview.role} />
        </p>
        {error ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void onOk()}
          disabled={pending || canceling}
          className="mt-5 h-12 w-full rounded-control bg-brand text-sm font-semibold text-navy-950 disabled:opacity-70"
        >
          {pending ? "Cadastrando…" : "Ok"}
        </button>
        <button
          type="button"
          onClick={() => void onCancel()}
          disabled={pending || canceling}
          className="mt-2 h-12 w-full rounded-control border border-line text-sm font-semibold disabled:opacity-70"
        >
          {canceling ? "Voltando…" : "Cancelar"}
        </button>
      </section>
    </div>
  );
}

function BlockedScreen() {
  return (
    <main className="grid min-h-screen place-items-center bg-navy-950 px-6">
      <section className="w-full max-w-md rounded-shell border border-line bg-navy-900 p-6 text-center">
        <Wordmark />
        <h1 className="mt-6 font-display text-2xl font-semibold">Conta inativa</h1>
        <p className="mt-2 text-sm text-muted">
          Seu acesso foi desativado. Procure um administrador do F-PluvIA para reativar a conta.
        </p>
      </section>
      <SignOutCorner />
    </main>
  );
}

/**
 * Cadastro e login por e-mail e senha (Better Auth, tabelas user e account; a senha é guardada só como hash).
 * Depois do login, o fluxo é o mesmo do Google: resolveEntry decide o papel pelo e-mail e o termo de consentimento
 * cria o perfil.
 */
function FormularioEmail() {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
    if (modo === "cadastrar" && nome.trim().length < 2) return setErro("Informe seu nome.");
    setEnviando(true);
    const r =
      modo === "entrar"
        ? await authClient.signIn.email({ email: email.trim(), password: senha })
        : await authClient.signUp.email({ email: email.trim(), password: senha, name: nome.trim() });
    setEnviando(false);
    if (r.error) {
      const codigo = r.error.code ?? "";
      setErro(
        codigo === "INVALID_EMAIL_OR_PASSWORD"
          ? "E-mail ou senha incorretos."
          : codigo === "USER_ALREADY_EXISTS" || codigo === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
            ? "Já existe uma conta com este e-mail. Use Entrar."
            : (r.error.message ?? "Não foi possível concluir."),
      );
    }
    // Com sucesso, o Better Auth grava o cookie de sessão e a tela segue sozinha para o consentimento ou o Início.
  }

  const campo = "mt-1 h-11 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink";
  return (
    <form onSubmit={(e) => void enviar(e)} className="space-y-3 rounded-control bg-navy-950/60 p-4">
      <div role="group" aria-label="Entrar ou criar conta" className="grid grid-cols-2 gap-1 rounded-control bg-navy-900 p-1 text-sm">
        {(["entrar", "cadastrar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={modo === m}
            onClick={() => {
              setModo(m);
              setErro(null);
            }}
            className={modo === m ? "rounded-control bg-brand px-3 py-1.5 font-semibold text-navy-950" : "px-3 py-1.5 text-muted hover:text-ink"}
          >
            {m === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        ))}
      </div>
      {modo === "cadastrar" ? (
        <label className="block text-xs text-muted">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className={campo} required />
        </label>
      ) : null}
      <label className="block text-xs text-muted">
        E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={campo} required />
      </label>
      <label className="block text-xs text-muted">
        Senha
        <input
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          autoComplete={modo === "entrar" ? "current-password" : "new-password"}
          minLength={8}
          className={campo}
          required
        />
      </label>
      {erro ? (
        <p className="text-sm text-danger" role="alert">
          {erro}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={enviando}
        className="flex h-11 w-full items-center justify-center rounded-control bg-brand text-sm font-semibold text-navy-950 disabled:opacity-70"
      >
        {enviando ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta e entrar"}
      </button>
    </form>
  );
}
