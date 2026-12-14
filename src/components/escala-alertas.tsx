// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useCallback, useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { useProfile } from "@/components/shell";
import { escolherEscala, listarRegras, type Regra } from "@/lib/fpluvia-api";
import { COR_NIVEL, NIVEIS, fmtLivre } from "@/lib/fpluvia";
import {
  ESCALAS_FIXAS,
  NOME_ESCALA_PERSONALIZADA,
  entradaEscala,
  identificarEscala,
  limiaresIguais,
  podeEditarRegras,
  type IdEscala,
  type Limiares,
} from "@/lib/regras-alerta";
import { canalDeAlertas } from "@/lib/canal-alertas";
import { cn } from "@/lib/cn";

/**
 * Escala de alertas e atenção (tela Alertas): três botões de escolha única. A escala aplicada vira a regra de
 * limiar ativa e passa a valer no site inteiro (Mapa de Alertas, Previsões, emissão de alertas e Início). Só o
 * administrador aplica, como nas demais regras; os outros perfis veem qual escala está em uso.
 */

const OPCOES: { id: IdEscala; titulo: string; resumo: string }[] = [
  {
    id: "tcc",
    titulo: "Escala de Trabalho do artigo científico do F-PluvIA Metropolitan",
    resumo: "Atenção ≥ 0,5 · Alerta ≥ 1 · Severo ≥ 5 mm/h",
  },
  { id: "inmet", titulo: "Escala INMET", resumo: "Atenção ≥ 20 · Alerta ≥ 30 · Severo ≥ 60 mm/h" },
  { id: "personalizada", titulo: "Escala Personalizada", resumo: "Os três limites que você digitar" },
];

const textoLimiares = (l: Limiares) =>
  `Atenção ≥ ${fmtLivre(l.atencao)} · Alerta ≥ ${fmtLivre(l.alerta)} · Severo ≥ ${fmtLivre(l.severo)} mm/h`;

type Campos = Record<keyof Limiares, string>;
const paraCampos = (l: Limiares): Campos => ({
  atencao: String(l.atencao).replace(".", ","),
  alerta: String(l.alerta).replace(".", ","),
  severo: String(l.severo).replace(".", ","),
});
const numero = (s: string) => Number(s.trim().replace(",", "."));

export function EscalaAlertas() {
  const { profile } = useProfile();
  const pode = podeEditarRegras(profile.role);
  const [regras, setRegras] = useState<Regra[] | null>(null);
  const [escolha, setEscolha] = useState<IdEscala | null>(null);
  const [campos, setCampos] = useState<Campos>(paraCampos(ESCALAS_FIXAS.tcc.limiares));
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(() => {
    listarRegras()
      .then(setRegras)
      .catch(() => setRegras([]));
  }, []);
  useEffect(carregar, [carregar]);
  // Observador do canal: se outra aba mudar a escala, esta tela relê a regra ativa.
  useEffect(() => canalDeAlertas.inscrever((m) => m.acao === "escala" && carregar()), [carregar]);

  const ativa = regras?.find((r) => r.ativa) ?? null;
  const emUso = identificarEscala(ativa);
  const selecionada = escolha ?? emUso;
  const ultimaPersonalizada = regras?.find((r) => r.nome.startsWith(NOME_ESCALA_PERSONALIZADA)) ?? null;

  function selecionar(id: IdEscala) {
    setNota(null);
    setErro(null);
    setEscolha(id);
    if (id === "personalizada") {
      setCampos(paraCampos(emUso === "personalizada" && ativa ? ativa : (ultimaPersonalizada ?? ativa ?? ESCALAS_FIXAS.tcc.limiares)));
    }
  }

  const limiaresDigitados: Limiares = {
    atencao: numero(campos.atencao),
    alerta: numero(campos.alerta),
    severo: numero(campos.severo),
  };
  const limiaresAlvo: Limiares | null =
    selecionada === "personalizada" ? limiaresDigitados : selecionada ? ESCALAS_FIXAS[selecionada].limiares : null;
  const jaEmUso =
    !!ativa && selecionada === emUso && (selecionada !== "personalizada" || limiaresIguais(ativa, limiaresDigitados));
  // Mesma validação do servidor (entradaEscala), antes de enviar.
  const problema = (() => {
    if (selecionada !== "personalizada") return null;
    if (Object.values(limiaresDigitados).some((v) => !Number.isFinite(v))) return "Digite um número em cada campo.";
    const r = entradaEscala.safeParse({ escala: "personalizada", ...limiaresDigitados });
    return r.success ? null : (r.error.issues[0]?.message ?? "Valores inválidos.");
  })();

  async function aplicar() {
    if (!selecionada) return;
    setOcupado(true);
    setErro(null);
    try {
      const r = await escolherEscala({
        data: selecionada === "personalizada" ? { escala: "personalizada", ...limiaresDigitados } : { escala: selecionada },
      });
      setEscolha(null);
      carregar();
      canalDeAlertas.publicar({ acao: "escala" }); // mapa, previsões e emissão de alertas releem a regra ativa
      setNota(`${OPCOES.find((o) => o.id === selecionada)?.titulo} aplicada ao site inteiro: ${textoLimiares(r)}.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível aplicar a escala.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="mt-5 rounded-panel border border-line cartao p-5" aria-labelledby="titulo-escala">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="titulo-escala" className="flex items-center gap-2 font-display text-lg font-semibold">
            <Scale className="size-5 text-brand" aria-hidden="true" />
            Escala de alertas e atenção
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-muted">
            Define os limites de Atenção, Alerta e Severo que o site inteiro usa: Mapa de Alertas, Previsões, emissão
            de alertas e Início. {pode ? "" : "Somente administradores mudam a escala; ela vale para todos os usuários."}
          </p>
        </div>
        {ativa ? (
          <p className="rounded-full border border-line px-3 py-1 text-xs text-muted">
            Em uso: <span className="font-semibold text-ink">{ativa.nome}</span> · {textoLimiares(ativa)}
          </p>
        ) : regras ? (
          <p className="text-xs text-warn">Nenhuma escala ativa.</p>
        ) : null}
      </div>

      <div role="group" aria-label="Escala de alertas e atenção" className="mt-4 grid gap-2 md:grid-cols-3">
        {OPCOES.map((o) => {
          const marcada = selecionada === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={marcada}
              disabled={!pode || ocupado}
              onClick={() => selecionar(o.id)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-nest border p-3 text-left transition-colors",
                marcada ? "border-brand bg-brand/10" : "border-line hover:border-brand/60",
                !pode && "cursor-default",
                !pode && !marcada && "opacity-60",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className={cn("grid size-4 shrink-0 place-items-center rounded-full border", marcada ? "border-brand" : "border-line")}
                  aria-hidden="true"
                >
                  {marcada ? <span className="size-2 rounded-full bg-brand" /> : null}
                </span>
                {o.titulo}
              </span>
              <span className="pl-6 text-xs text-muted">{o.resumo}</span>
              {emUso === o.id ? (
                <span className="ml-6 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
                  Em uso
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {selecionada === "tcc" ? (
        <p className="mt-3 max-w-4xl text-xs text-muted">
          Limites definidos no artigo para a chuva média de cada município, estimada pelo satélite (IMERG, cerca de 10
          km e 30 min). É a escala em que o TCC avalia os modelos.
        </p>
      ) : null}
      {selecionada === "inmet" ? (
        <p className="mt-3 max-w-4xl text-xs text-muted">
          Atenção = perigo potencial (amarelo), Alerta = perigo (laranja) e Severo = grande perigo (vermelho) dos avisos
          de acumulado de chuva do INMET. Entram só os limites por hora; os critérios diários (50 e 100 mm/dia) não, porque
          o site trabalha com taxas em mm/h. Na média municipal do IMERG, 20 mm/h é muito raro: no teste cego de 2026,
          mesmo 5 mm/h ocorreu em menos de 1 % dos casos municipais. Com esta escala, o mapa fica quase sem alertas.
        </p>
      ) : null}
      {selecionada === "personalizada" && pode ? (
        <div className="mt-3 grid max-w-xl grid-cols-3 gap-2">
          {NIVEIS.map((n) => (
            <label key={n.id} className="text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
                {n.rotulo} (mm/h)
              </span>
              <input
                inputMode="decimal"
                value={campos[n.id]}
                onChange={(e) => setCampos((c) => ({ ...c, [n.id]: e.target.value }))}
                className="mt-1 h-10 w-full rounded-control border border-line bg-navy-950 px-3 text-sm text-ink"
              />
            </label>
          ))}
          {problema ? (
            <p className="col-span-3 text-xs text-warn" role="alert">
              {problema}
            </p>
          ) : (
            <p className="col-span-3 text-xs text-faint">Os limites devem crescer (Atenção &lt; Alerta &lt; Severo), entre 0 e 200 mm/h.</p>
          )}
        </div>
      ) : null}

      {pode && selecionada && limiaresAlvo && !jaEmUso ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={aplicar}
            disabled={ocupado || !!problema}
            className="inline-flex h-10 items-center rounded-control bg-brand px-4 text-sm font-semibold text-navy-950 disabled:opacity-60"
          >
            {ocupado ? "Aplicando…" : "Aplicar ao site inteiro"}
          </button>
          {escolha ? (
            <button type="button" onClick={() => setEscolha(null)} className="text-sm text-muted hover:text-ink">
              Cancelar
            </button>
          ) : null}
        </div>
      ) : null}

      {nota ? <p className="mt-3 text-sm text-ok">{nota}</p> : null}
      {erro ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
}
