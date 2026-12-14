// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { Database, ExternalLink, Info, KeyRound, Link2, Lock } from "lucide-react";
import { getBase, type Base, type Tabela } from "@/lib/fpluvia-api";
import { fmt } from "@/lib/fpluvia";
import { cn } from "@/lib/cn";

/**
 * Tela Base de Dados (US25): esquema real lido do information_schema, contagem de linhas por tabela
 * e o diagrama relacional v5. Contagens de tabelas com dados pessoais só aparecem ao administrador.
 */

const GRUPOS: { id: Tabela["grupo"]; titulo: string; texto: string }[] = [
  {
    id: "dominio",
    titulo: "Resultados do F-PluvIA",
    texto:
      "Carregados das migrações a partir das tabelas da primeira execução (V1), mais as previsões por município do " +
      "F-PluvIA-VQ (Cronus). As métricas do Cronus ainda não estão no banco: a tela Dados e Gráficos as lê de um módulo " +
      "do servidor gerado das tabelas do Cronus. A interface só lê; nada aqui retreina ou roda o modelo.",
  },
  {
    id: "operacao",
    titulo: "Operação de alertas",
    texto: "O que a equipe cria e altera pela interface: regras de limiar, alertas, avisos e protocolos de emergência.",
  },
  {
    id: "acesso",
    titulo: "Usuários e acesso",
    texto: "Contas e sessões do Better Auth e o perfil de cada usuário (papel, status, município).",
  },
];

const DESCRICAO: Record<string, string> = {
  municipio: "Os 19 municípios da RMF, com código IBGE, contorno simplificado e centroide.",
  dataset: "Recortes IMERG de cada etapa: treino, validação, teste e teste cego (os mesmos nas duas execuções).",
  janela: "Cada instante t0 em que uma previsão foi emitida.",
  metodo: "Os seis métodos da V1 (F-PluvIA-G, F-PluvIA-C8, Zero-Shot, LINDA, Lucas-Kanade e persistência) e o F-PluvIA-VQ.",
  previsao_municipio:
    "Chuva prevista e observada por janela, método, município e horizonte (Célula 13.5 da V1 e 13.5-VQ do Cronus).",
  metrica: "Métricas da V1 por método, conjunto, unidade, nível e horizonte, com IC 95% e fonte.",
  regra_limiar: "Escalas de Atenção, Alerta e Severo (do artigo, do INMET ou personalizada); só uma fica ativa.",
  alerta: "Alertas emitidos por município, com nível, status e responsável.",
  notificacao: "Aviso de um alerta para um usuário, com a data de leitura.",
  emergency_activations: "Protocolos de emergência acionados, agora ligados a um alerta.",
  user: "Contas de login (Better Auth).",
  session: "Sessões abertas (Better Auth).",
  account: "Vínculos de provedor de login (Better Auth).",
  verification: "Códigos de verificação (Better Auth).",
  profiles: "Papel, status, região e município de cada usuário.",
};

export function BaseView() {
  const [base, setBase] = useState<Base | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    getBase()
      .then((b) => !cancelado && setBase(b))
      .catch((e: unknown) => !cancelado && setErro(e instanceof Error ? e.message : "Falha ao consultar a base"));
    return () => {
      cancelado = true;
    };
  }, []);

  const n = (nome: string) => base?.tabelas.find((t) => t.nome === nome)?.linhas ?? null;

  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Database className="size-6 text-brand" aria-hidden="true" />
          Base de Dados - Esquema & Informações
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          PostgreSQL ({base?.fonte === "pglite" ? "PGlite local, modo de desenvolvimento" : "Postgres na Oracle Cloud, em produção"}).
          O esquema abaixo é lido do próprio banco, então sempre corresponde ao que está implantado.
        </p>
      </header>

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!base && !erro ? <p className="mt-6 text-sm text-muted">Consultando o banco…</p> : null}

      {base ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Indicador rotulo="Tabelas" valor={base.tabelas.length} />
            <Indicador rotulo="Municípios" valor={n("municipio")} />
            <Indicador rotulo="Métricas do TCC" valor={n("metrica")} nota="primeira execução (V1)" />
            <Indicador
              rotulo="Previsões por município"
              valor={n("previsao_municipio")}
              nota={n("previsao_municipio") === 0 ? "aguardando a importação da Célula 13.5" : "V1 e F-PluvIA-VQ (Cronus)"}
            />
            <Indicador rotulo="Alertas" valor={n("alerta")} />
          </div>

          <section className="mt-5 rounded-panel border border-line cartao p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold">Diagrama relacional (v5)</h2>
              <a
                href="/media/diagrama_relacional_v5.svg"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
              >
                Abrir em tamanho real <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-3 max-h-[28rem] overflow-auto rounded-nest bg-white p-2">
              <img
                src="/media/diagrama_relacional_v5.svg"
                alt="Diagrama relacional com as tabelas do domínio F-PluvIA, da operação de alertas e de acesso, e suas chaves estrangeiras"
                className="w-full min-w-[48rem]"
              />
            </div>
          </section>

          {GRUPOS.map((g) => {
            const tabelas = base.tabelas.filter((t) => t.grupo === g.id);
            if (tabelas.length === 0) return null;
            return (
              <section key={g.id} className="mt-6">
                <h2 className="font-display text-lg font-semibold">{g.titulo}</h2>
                <p className="mt-1 text-sm text-muted">{g.texto}</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {tabelas.map((t) => (
                    <CartaoTabela key={t.nome} t={t} />
                  ))}
                </div>
              </section>
            );
          })}

          <p className="mt-6 flex items-start gap-1.5 text-xs text-faint">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Os contornos dos municípios ficam em GeoJSON simplificado, suficiente para os 19 municípios da RMF.
              PostGIS e outras fontes de dados (como a NOAA) ficaram fora do escopo desta entrega.
              {base.admin ? "" : " Contagens de tabelas com dados pessoais só aparecem para administradores."}
            </span>
          </p>
        </>
      ) : null}
    </div>
  );
}

function Indicador({ rotulo, valor, nota }: { rotulo: string; valor: number | null; nota?: string }) {
  return (
    <div className="rounded-panel border border-line cartao px-4 py-3">
      <p className="text-xs text-faint">{rotulo}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{valor === null ? "—" : fmt(valor, 0)}</p>
      {nota ? <p className="text-[11px] text-faint">{nota}</p> : null}
    </div>
  );
}

function CartaoTabela({ t }: { t: Tabela }) {
  const fks = t.colunas.filter((c) => c.referencia);
  return (
    <article className="flex flex-col rounded-panel border border-line cartao p-4">
      <div className="flex items-baseline gap-2">
        <h3 className="font-mono text-sm font-semibold">{t.nome}</h3>
        <span className="ml-auto inline-flex items-center gap-1 text-xs tabular-nums text-muted">
          {t.linhas === null ? (
            <>
              <Lock className="size-3" aria-hidden="true" /> restrito
            </>
          ) : (
            `${fmt(t.linhas, 0)} ${t.linhas === 1 ? "linha" : "linhas"}`
          )}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">{DESCRICAO[t.nome] ?? ""}</p>
      {fks.length ? (
        <p className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-faint">
          <Link2 className="size-3" aria-hidden="true" />
          {fks.map((c) => c.referencia!.split(".")[0]).filter((v, i, a) => a.indexOf(v) === i).join(", ")}
        </p>
      ) : null}
      <details className="mt-auto pt-3 text-xs">
        <summary className="cursor-pointer text-brand">
          {t.colunas.length} colunas
        </summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {t.colunas.map((c) => (
              <tr key={c.nome} className="border-t border-line/50">
                <td className="py-1 pr-2 font-mono">
                  <span className="inline-flex items-center gap-1">
                    {c.chave ? (
                      <KeyRound
                        className={cn("size-3", c.chave === "PK" ? "text-brand" : "text-muted")}
                        aria-label={c.chave === "PK" ? "chave primária" : "chave estrangeira"}
                      />
                    ) : null}
                    {c.nome}
                  </span>
                </td>
                <td className="py-1 pr-2 text-muted">{c.tipo}</td>
                <td className="py-1 text-faint">
                  {c.referencia ? `→ ${c.referencia}` : c.nula ? "opcional" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </article>
  );
}
