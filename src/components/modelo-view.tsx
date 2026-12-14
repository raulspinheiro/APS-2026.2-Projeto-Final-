// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useState } from "react";
import { ArrowRight, BrainCircuit, ExternalLink, History, Info } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { getModelo, type Dataset, type Metodo, type Modelo } from "@/lib/fpluvia-api";
import { COR_METODO, COR_NIVEL, METODOS, fmt } from "@/lib/fpluvia";
import { CUSTO, DESCRICAO_METODO, DUELO, EXECUCAO_DO_METODO, REPO_OFICIAL } from "@/lib/cronus";
import { cn } from "@/lib/cn";

/**
 * Tela Modelo de IA (US03): como o F-PluvIA gera a previsão, as duas variantes ajustadas à RMF (F-PluvIA-G e
 * F-PluvIA-VQ), as duas execuções do TCC (V1 e Cronus), os métodos de comparação, o custo e os dados de cada etapa.
 * Métodos e recortes vêm do banco (seed da V1); o F-PluvIA-VQ e os fatos do Cronus vêm de lib/cronus.ts, conferidos
 * contra o README raiz do repositório oficial. Nada aqui executa o modelo.
 */

const ROTULO_TIPO: Record<Metodo["tipo"], string> = {
  generativo: "IA generativa",
  extrapolacao: "Extrapolação",
  referencia: "Referência",
};

const ROTULO_PARTICAO: Record<Dataset["particao"], string> = {
  treino: "Treino",
  validacao: "Validação",
  teste: "Teste",
  teste_cego: "Teste cego",
};

const USO_PARTICAO: Record<Dataset["particao"], string> = {
  treino: "ajuste dos pesos (recorte aleatório de 8 dos 11 quadros)",
  validacao: "parada antecipada, escolha da decodificação e ajuste da VQGAN do F-PluvIA-VQ",
  teste: "avaliação independente; decide o duelo F-PluvIA-G × F-PluvIA-VQ",
  teste_cego: "ano e produto nunca vistos pelo F-PluvIA-G (não é cego para o F-PluvIA-VQ)",
};

const ETAPAS = [
  { titulo: "Chuva observada", texto: "Os 7 quadros IMERG mais recentes da RMF (3,5 h), a cada 30 min, em 128 × 128 pontos de 2 km." },
  {
    titulo: "Codificação",
    texto: "A VQGAN resume cada quadro em 8 × 8 = 64 tokens de um codebook de 1.024. Congelada no F-PluvIA-G; ajustada à RMF no F-PluvIA-VQ.",
  },
  { titulo: "Previsão", texto: "O Transformer (arquitetura GPT-2), ajustado à RMF, escreve os 64 tokens de cada quadro seguinte, um por vez." },
  { titulo: "Decodificação", texto: "A VQGAN devolve os tokens a campos de chuva em mm/h, de +30 a +120 min." },
  { titulo: "Alerta", texto: "A chuva prevista é promediada em cada município e comparada à escala de alertas em uso." },
];

/** Cartão do F-PluvIA-VQ com os dados do Cronus (a linha dele no banco, se existir, só serve às previsões). */
const VQ: Metodo = {
  sigla: "F-PluvIA-VQ",
  nome: "GPTCast-8x8 com VQGAN e Transformer ajustados à RMF",
  tipo: "generativo",
  decodificacao: "gulosa (top-k 1)",
  parametrosTotal: 395_640_601,
  parametrosAjustados: null,
  tempoPrevisaoS: 1.63,
  descricao: DESCRICAO_METODO["F-PluvIA-VQ"],
};

export function ModeloView() {
  const [dados, setDados] = useState<Modelo | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    getModelo()
      .then((m) => !cancelado && setDados(m))
      .catch((e: unknown) => !cancelado && setErro(e instanceof Error ? e.message : "Falha ao consultar o modelo"));
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <BrainCircuit className="size-6 text-brand" aria-hidden="true" />
          Modelo de IA
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Como o F-PluvIA transforma a chuva dos últimos quadros de satélite em uma previsão para as próximas duas
          horas, as duas variantes ajustadas à RMF (F-PluvIA-G e F-PluvIA-VQ) e os métodos com que foram comparadas
          no TCC.
        </p>
      </header>

      <aside className="mt-5 flex items-start gap-3 rounded-panel border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
        <History className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
        <p>
          <span className="font-semibold">Modo reprodução.</span> O IMERG Late Run chega com cerca de 14 h de atraso,
          então esta interface reapresenta as previsões do teste cego de 2026; ela não opera em tempo real.
        </p>
      </aside>

      {/* Pipeline */}
      <section className="mt-5 rounded-panel border border-line cartao p-5">
        <h2 className="font-display text-lg font-semibold">Do satélite ao alerta</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-5">
          {ETAPAS.map((e, i) => (
            <li key={e.titulo} className="relative rounded-nest border border-line bg-navy-950/60 p-3">
              <span className="text-[11px] font-semibold tabular-nums text-brand">{i + 1}</span>
              <p className="mt-0.5 text-sm font-semibold">{e.titulo}</p>
              <p className="mt-1 text-xs text-muted">{e.texto}</p>
              {i < ETAPAS.length - 1 ? (
                <ArrowRight
                  className="absolute -right-3 top-1/2 z-10 hidden size-4 -translate-y-1/2 text-faint md:block"
                  aria-hidden="true"
                />
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          O modelo tem <span className="font-semibold text-ink">395,64 milhões de parâmetros</span>: a VQGAN (90,71 M,
          22,93 %) e o Transformer (304,93 M, 77,07 %), com contexto de 512 tokens (8 quadros × 64). Os pesos de
          partida são os do GPTCast-8x8 (Franch et al., 2025), treinado com radar do norte da Itália; nenhum peso da
          OpenAI é usado.
        </p>
        {dados?.regra ? (
          <p className="mt-2 text-sm text-muted">
            Escala em uso ({dados.regra.nome}): <Nivel cor={COR_NIVEL.atencao}>Atenção ≥ {fmt(dados.regra.atencao, 1)}</Nivel>
            {" · "}
            <Nivel cor={COR_NIVEL.alerta}>Alerta ≥ {fmt(dados.regra.alerta, 1)}</Nivel>
            {" · "}
            <Nivel cor={COR_NIVEL.severo}>Severo ≥ {fmt(dados.regra.severo, 1)}</Nivel> mm/h na média do município.
            Ela é escolhida na tela Alertas.
          </p>
        ) : null}
      </section>

      <Variantes />
      <Execucoes />

      {erro ? <p className="mt-4 text-sm text-danger">{erro}</p> : null}
      {!dados && !erro ? <p className="mt-6 text-sm text-muted">Carregando…</p> : null}

      {dados ? (
        <>
          <section className="mt-5">
            <h2 className="font-display text-lg font-semibold">Métodos avaliados</h2>
            <p className="mt-1 text-sm text-muted">
              Os três primeiros usam a mesma rede (GPTCast-8x8); mudam o que é ajustado e a forma de decodificar. O
              Zero-Shot é a mesma rede sem ajuste. Os demais são métodos clássicos usados como comparação.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[VQ, ...dados.metodos.filter((m) => m.sigla !== "F-PluvIA-VQ")].map((m) => (
                <CartaoMetodo key={m.sigla} m={m} />
              ))}
            </div>
            <p className="mt-2 text-xs text-faint">
              Parâmetros, tempos e decodificação dos métodos da V1 vêm do banco; os do F-PluvIA-VQ, do Cronus. A previsão
              do F-PluvIA-G e a do F-PluvIA-VQ levam o mesmo tempo, porque a arquitetura é a mesma.
            </p>
          </section>

          <Custo />

          <section className="mt-5 rounded-panel border border-line cartao p-5">
            <h2 className="font-display text-lg font-semibold">Dados de cada etapa</h2>
            <p className="mt-1 text-sm text-muted">
              De fevereiro a maio, a quadra chuvosa do Ceará, de 2019 a 2026, mais um estudo de caso convectivo em
              setembro de 2026. Cada janela é uma previsão: quadros de entrada seguidos dos quatro horizontes a
              acertar. As duas execuções usam as mesmas partições, em divisão cronológica estrita.
            </p>
            <TabelaDatasets datasets={dados.datasets} />
            <p className="mt-3 flex items-start gap-1.5 text-xs text-faint">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>Fonte: {[...new Set(dados.datasets.map((d) => d.fonte))].join("; ")}.</span>
            </p>
          </section>
        </>
      ) : null}

      <p className="mt-6 text-xs text-faint">
        Detalhes, notebooks e manifestos SHA-256 no{" "}
        <a href={`${REPO_OFICIAL}#readme`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
          repositório oficial do F-PluvIA <ExternalLink className="size-3" aria-hidden="true" />
        </a>
        .
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ G × VQ */

function Variantes() {
  const sinal = (v: number, casas: number) => `${v > 0 ? "+" : ""}${fmt(v, casas)}`;
  return (
    <section className="mt-5 rounded-panel border border-line cartao p-5">
      <h2 className="font-display text-lg font-semibold">F-PluvIA-G e F-PluvIA-VQ</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="text-xs text-faint">
            <tr>
              <th className="py-2 pr-4 font-medium">Modelo</th>
              <th className="py-2 pr-4 font-medium">O que é ajustado à RMF</th>
              <th className="py-2 font-medium">Papel</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line/60 align-top">
              <td className="whitespace-nowrap py-2 pr-4 font-semibold">
                <Traco sigla="F-PluvIA-G" /> F-PluvIA-G
              </td>
              <td className="py-2 pr-4 text-muted">Só o Transformer, com a VQGAN congelada (decodificação gulosa)</td>
              <td className="py-2 text-muted">Modelo do teste cego de 2026</td>
            </tr>
            <tr className="border-t border-line/60 align-top">
              <td className="whitespace-nowrap py-2 pr-4 font-semibold">
                <Traco sigla="F-PluvIA-VQ" /> F-PluvIA-VQ
              </td>
              <td className="py-2 pr-4 text-muted">
                Também o codificador e o decodificador da VQGAN, com o codebook fixo; o Transformer é ajustado de novo
                sobre os novos tokens
              </td>
              <td className="py-2 text-muted">Variante que venceu o F-PluvIA-G pela regra fixada antes do teste</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="text-sm text-muted">
          <h3 className="text-sm font-semibold text-ink">Por que ajustar a VQGAN</h3>
          <p className="mt-1">
            Congelada, a VQGAN acerta o lugar da chuva (CSI 0,85 a 0,5 mm/h ao só codificar e decodificar quadros de
            2024), mas com a textura do radar de origem: volume 17 % acima do observado e núcleos mais concentrados.
          </p>
          <p className="mt-2">
            No F-PluvIA-VQ (Célula 4.6), o ajuste usa a perda MWAE (peso 10), LPIPS (0,1), a mesma MWAE para cada quadro
            decodificado isoladamente e o termo de quantização, sem o discriminador, em <code>float32</code> e taxa
            1 × 10⁻⁵. A perda de validação de 2024 caiu 42 % (0,1525 → 0,0885), e só 6,7 % dos tokens continuaram
            iguais aos da VQGAN original.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Duelo F-PluvIA-G × F-PluvIA-VQ (Célula 13.7)</h3>
          <p className="mt-1 text-sm text-muted">
            Regra fixada antes do teste: o VQ só substituiria o G se o IC 95 % do ganho de F1 em Atenção, em 2025,
            ficasse todo acima de zero. Resultado: <span className="font-semibold text-ink">o F-PluvIA-VQ venceu</span>.
          </p>
          <table className="mt-2 w-full text-left text-sm tabular-nums">
            <thead className="text-xs text-faint">
              <tr>
                <th className="py-1 pr-3 font-medium">Diferença VQ − G</th>
                <th className="py-1 pr-3 font-medium">2025</th>
                <th className="py-1 font-medium">2026</th>
              </tr>
            </thead>
            <tbody>
              {DUELO.map((d) => {
                const casas = d.unidade ? 1 : 3;
                return (
                  <tr key={d.metrica} className="border-t border-line/60">
                    <td className="py-1 pr-3">
                      {d.metrica}
                      {d.unidade ? ` (${d.unidade})` : ""}
                    </td>
                    <td className="py-1 pr-3">
                      <span className={d.metrica === "F1 Atenção" ? "font-semibold" : undefined}>{sinal(d.a2025[0], casas)}</span>{" "}
                      <span className="text-xs text-faint">
                        ({sinal(d.a2025[1], casas)} a {sinal(d.a2025[2], casas)})
                      </span>
                    </td>
                    <td className="py-1">
                      {sinal(d.a2026[0], casas)}{" "}
                      <span className="text-xs text-faint">
                        ({sinal(d.a2026[1], casas)} a {sinal(d.a2026[2], casas)})
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-faint">
            O ano de 2026 não é cego para o F-PluvIA-VQ: a VQGAN foi ajustada depois do teste cego do F-PluvIA-G. Um
            teste com dados de 2027 confirmaria o ganho.{" "}
            <Link to="/f-pluvia-vq" className="text-brand hover:underline">
              F1 por município de todos os métodos
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ V1 × Cronus */

function Execucoes() {
  return (
    <section className="mt-5 rounded-panel border border-line cartao p-5">
      <h2 className="font-display text-lg font-semibold">Duas execuções, um repositório</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-xs text-faint">
            <tr>
              <th className="py-2 pr-4 font-medium">Execução</th>
              <th className="py-2 pr-4 font-medium">Modelos avaliados</th>
              <th className="py-2 pr-4 font-medium">No artigo</th>
              <th className="py-2 font-medium">Nesta interface</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line/60 align-top">
              <td className="py-2 pr-4 font-semibold">Cronus (versão final)</td>
              <td className="py-2 pr-4 text-muted">F-PluvIA-G reproduzido, F-PluvIA-VQ, Zero-Shot e as referências</td>
              <td className="py-2 pr-4 text-muted">4.6: variante com a VQGAN ajustada, duelo e KV cache</td>
              <td className="py-2 text-muted">
                Dados e Gráficos (padrão), Início, esta tela, a tela F-PluvIA-VQ e as previsões do F-PluvIA-VQ por
                município (Mapa, Previsões e Alertas)
              </td>
            </tr>
            <tr className="border-t border-line/60 align-top">
              <td className="py-2 pr-4 font-semibold">Primeira execução (V1)</td>
              <td className="py-2 pr-4 text-muted">F-PluvIA-G, F-PluvIA-C8, F-PluvIA-A, Zero-Shot e as referências</td>
              <td className="py-2 pr-4 text-muted">4.1 a 4.5: ajuste fino, teto da VQGAN, testes, alertas e custo</td>
              <td className="py-2 text-muted">
                O banco: métricas (Dados e Gráficos, opção V1), previsões por município dos outros métodos (Mapa,
                Previsões e Alertas) e os recortes abaixo
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-4xl text-sm text-muted">
        O Cronus é um <em>fork</em> isolado da V1, criado para ajustar também a VQGAN. Para que a comparação fosse justa,
        o F-PluvIA-G foi treinado de novo do zero no Cronus, com a mesma receita, e a reprodução bateu com a V1 (CSI ≥
        0,5 mm/h em 2025: 0,4225 contra 0,422). O melhor <em>checkpoint</em> do Transformer veio da primeira época, e a
        perplexidade na validação de 2024 caiu de 177,3 (Zero-Shot) para 111,7 (−37,0 %).
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ custo */

function Custo() {
  return (
    <section className="mt-5 rounded-panel border border-line cartao p-5">
      <h2 className="font-display text-lg font-semibold">Custo computacional</h2>
      <p className="mt-1 text-sm text-muted">GPU NVIDIA RTX PRO 6000 Blackwell (95 GB), Google Colab Pro+, ambiente Cronus.</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <table className="w-full text-left text-sm">
          <tbody>
            {CUSTO.map((c) => (
              <tr key={c.etapa} className="border-t border-line/60 first:border-t-0">
                <td className="py-1.5 pr-3 text-muted">{c.etapa}</td>
                <td className="py-1.5 text-right tabular-nums">{c.tempo}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-sm text-muted">
          <p>
            A previsão é autorregressiva: cada quadro exige 64 passadas do Transformer, uma por token. Com KV cache
            (Células 13.7 e 13.7.1), o contexto passa uma vez e cada token novo processa uma posição; com lote 1, o
            ganho em tempo fica em 1,13×.
          </p>
          <p className="mt-2">
            Volume de tokens no Cronus (Célula 13.7.2): <span className="font-semibold text-ink">94,1 milhões</span> de
            tokens e <span className="font-semibold text-ink">2,37 bilhões</span> de posições processadas pelo
            Transformer. Um token é um bloco de 16 × 16 pixels da imagem de chuva, não um pedaço de texto.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ peças */

function Traco({ sigla }: { sigla: Metodo["sigla"] }) {
  const meta = METODOS.find((x) => x.sigla === sigla);
  return (
    <svg width="18" height="8" className="mr-1 inline-block align-middle" aria-hidden="true">
      <line x1="1" y1="4" x2="17" y2="4" stroke={COR_METODO[sigla]} strokeWidth="3" strokeLinecap="round" strokeDasharray={meta?.tracejado ? "4 3" : undefined} />
    </svg>
  );
}

function Nivel({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-ink">
      <span className="size-2 rounded-full" style={{ background: cor }} aria-hidden="true" />
      {children}
    </span>
  );
}

function milhoes(n: number | null): string {
  if (n === null) return "—";
  if (n === 0) return "0";
  return `${fmt(n / 1e6, 1)} mi`;
}

function tempo(s: number | null): string {
  if (s === null) return "—";
  if (s < 0.01) return "< 0,01 s";
  return `${fmt(s, 2)} s`;
}

function CartaoMetodo({ m }: { m: Metodo }) {
  const destaque = m.sigla === "F-PluvIA-VQ";
  const meta = METODOS.find((x) => x.sigla === m.sigla);
  // A descrição do banco é a da V1; a do estado final (Cronus) vale para todos os métodos conhecidos.
  const descricao = DESCRICAO_METODO[m.sigla] ?? m.descricao;
  return (
    <article
      className={cn(
        "flex flex-col rounded-panel border cartao p-4",
        destaque ? "border-brand/60" : "border-line",
      )}
    >
      <div className="flex items-center gap-2">
        <svg width="18" height="8" aria-hidden="true">
          <line
            x1="1" y1="4" x2="17" y2="4"
            stroke={COR_METODO[m.sigla]} strokeWidth="3" strokeLinecap="round"
            strokeDasharray={meta?.tracejado ? "4 3" : undefined}
          />
        </svg>
        <h3 className="font-display text-base font-semibold">{m.sigla}</h3>
        <span className="ml-auto rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
          {ROTULO_TIPO[m.tipo]}
        </span>
      </div>
      {m.nome !== m.sigla ? <p className="mt-1 text-xs text-muted">{m.nome}</p> : null}
      <p className="mt-1 text-[11px] text-faint">
        Execução: <span className="font-semibold text-muted">{EXECUCAO_DO_METODO[m.sigla] ?? "V1"}</span>
      </p>
      <p className="mt-2 text-sm">{descricao}</p>
      <dl className="mt-auto grid grid-cols-3 gap-2 pt-4 text-xs">
        <div>
          <dt className="text-faint">Parâmetros</dt>
          <dd className="tabular-nums">{milhoes(m.parametrosTotal)}</dd>
        </div>
        <div>
          <dt className="text-faint">Ajustados à RMF</dt>
          <dd className="tabular-nums">
            {m.tipo !== "generativo" ? "—" : m.sigla === "F-PluvIA-VQ" ? "Transformer e VQGAN" : milhoes(m.parametrosAjustados)}
          </dd>
        </div>
        <div>
          <dt className="text-faint">Tempo por previsão</dt>
          <dd className="tabular-nums">{tempo(m.tempoPrevisaoS)}</dd>
        </div>
      </dl>
      {m.decodificacao ? <p className="mt-2 text-xs text-faint">Decodificação: {m.decodificacao}</p> : null}
    </article>
  );
}

/** Recortes de uma única janela (estudo de caso fora de fev–mai), criados pela migração 0008. */
const ehCaso = (d: Dataset) => d.nome.includes("estudo de caso");

function TabelaDatasets({ datasets }: { datasets: Dataset[] }) {
  const max = Math.max(...datasets.map((d) => d.janelas), 1);
  const data = (iso: string) => {
    const [a, m] = iso.split("-");
    return `${m}/${a}`;
  };
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="text-xs text-faint">
          <tr>
            <th className="py-2 pr-4 font-medium">Etapa</th>
            <th className="py-2 pr-4 font-medium">Produto</th>
            <th className="py-2 pr-4 font-medium">Período</th>
            <th className="py-2 pr-4 font-medium">Janelas</th>
            <th className="py-2 font-medium">Para que serve</th>
          </tr>
        </thead>
        <tbody>
          {datasets.map((d) => (
            <tr key={d.nome} className="border-t border-line/60 align-top">
              <td className="py-2 pr-4 font-semibold">{ehCaso(d) ? "Estudo de caso" : ROTULO_PARTICAO[d.particao]}</td>
              <td className="py-2 pr-4 text-muted">{d.produto}</td>
              <td className="py-2 pr-4 tabular-nums text-muted">
                {data(d.inicio)} a {data(d.fim)}
              </td>
              <td className="py-2 pr-4">
                <div className="flex items-center gap-2">
                  <span className="w-12 text-right tabular-nums">{fmt(d.janelas, 0)}</span>
                  <span
                    className="h-2 rounded-r-full bg-brand/70"
                    style={{ width: `${(d.janelas / max) * 7}rem` }}
                    aria-hidden="true"
                  />
                </div>
              </td>
              <td className="py-2 text-xs text-muted">
                {ehCaso(d) ? "caso convectivo fora da quadra chuvosa, avaliado à parte" : USO_PARTICAO[d.particao]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
