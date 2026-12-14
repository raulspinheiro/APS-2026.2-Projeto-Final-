// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { ExternalLink, History, Trophy } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { FiguraAmpliavel } from "@/components/figura-ampliavel";
import { COR_METODO, COR_NIVEL, NIVEIS, type Nivel } from "@/lib/fpluvia";
import { cn } from "@/lib/cn";

/**
 * Tela "F-PluvIA-VQ, outros Modelos e (F1 Score) RMF" (todos os perfis): o tópico "Estudo de Caso do Modelo
 * F-PluvIA-VQ sobre os 19 Municípios da Região Metropolitana de Fortaleza (F1 Score)" do README raiz do
 * repositório oficial, adaptado. Números e figura copiados do repositório; nada aqui consulta o banco ou roda o
 * modelo. A figura é uma cópia em WebP em public/media/estudo_de_caso; o PNG original fica no GitHub.
 */

const REPO = "https://github.com/raulspinheiro/F-PluvIA-Metropolitan-TCC-GPTCast-IFCE-Maracanau";
const FIGURA = "estudo_de_caso_teste_cego_f-pluvia-vq_imerg-lr_2026";

type Linha = {
  metodo: string;
  cor: string;
  tracejado?: boolean;
  destaque?: boolean;
  /** Execução da V1 (mesmas janelas); as demais são do Cronus. */
  v1?: boolean;
  /** F1 (%) por nível: [2025, 2026]. */
  f1: Record<Nivel, [number, number]>;
};

/**
 * Tabela "Alertas por município (F1 em %)" do README raiz, com as cores dos métodos usadas no resto da interface
 * (a figura do repositório tem paleta própria: nela, o VQ é a linha vermelha cheia e o G a tracejada).
 */
const TABELA: Linha[] = [
  { metodo: "F-PluvIA-VQ", cor: COR_METODO["F-PluvIA-VQ"], destaque: true, f1: { atencao: [72.3, 64.8], alerta: [70.5, 59.8], severo: [57.6, 42.5] } },
  { metodo: "F-PluvIA-G", cor: COR_METODO["F-PluvIA-G"], f1: { atencao: [70.2, 63.8], alerta: [68.0, 58.7], severo: [50.2, 35.0] } },
  { metodo: "F-PluvIA-C8", cor: COR_METODO["F-PluvIA-C8"], v1: true, f1: { atencao: [59.2, 55.0], alerta: [59.9, 51.3], severo: [53.6, 35.9] } },
  { metodo: "Zero-Shot (top-k 10)", cor: COR_METODO["Zero-Shot"], f1: { atencao: [70.4, 63.0], alerta: [67.4, 56.9], severo: [40.9, 27.7] } },
  { metodo: "LINDA", cor: COR_METODO.LINDA, f1: { atencao: [72.4, 64.1], alerta: [71.0, 59.3], severo: [60.7, 38.9] } },
  { metodo: "Lucas-Kanade", cor: COR_METODO["Lucas-Kanade"], f1: { atencao: [72.7, 64.3], alerta: [70.5, 58.8], severo: [58.8, 40.4] } },
  { metodo: "Persistência", cor: COR_METODO["Persistência"], tracejado: true, f1: { atencao: [66.3, 60.5], alerta: [64.0, 54.1], severo: [49.9, 35.9] } },
];

/** Casos municipais observados que atingem cada nível (taxa base), 2026; pixel e 2025 para comparação. */
const TAXA_BASE: Record<Nivel, { municipio2026: number; pixel2026: number; municipio2025: number }> = {
  atencao: { municipio2026: 17.85, pixel2026: 15.38, municipio2025: 19.09 },
  alerta: { municipio2026: 10.71, pixel2026: 9.53, municipio2025: 13.43 },
  severo: { municipio2026: 0.92, pixel2026: 1.34, municipio2025: 1.96 },
};

const pct = (v: number, casas = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function melhor(nivel: Nivel, ano: 0 | 1): number {
  return Math.max(...TABELA.map((l) => l.f1[nivel][ano]));
}

export function FPluviaVqView() {
  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Trophy className="size-6 text-brand" aria-hidden="true" />
          F-PluvIA-VQ, outros Modelos e (F1 Score) RMF
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Estudo de caso do modelo F-PluvIA-VQ sobre os 19 municípios da Região Metropolitana de Fortaleza, no teste
          cego de 2026 (fevereiro a maio, a quadra chuvosa do Ceará, IMERG Late Run).
        </p>
      </header>

      <aside className="mt-5 flex items-start gap-3 rounded-panel border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
        <History className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
        <p>
          <span className="font-semibold">Resultados do TCC, ambiente Cronus.</span> Os números e a figura vêm do
          repositório oficial. O F-PluvIA-VQ, a variante com a VQGAN também ajustada à RMF, aparece nesta página e em
          Dados e Gráficos, e as previsões dele por município entram no Mapa de Alertas, em Previsões e em Alertas,
          nas mesmas janelas dos outros métodos (que vêm da primeira execução, V1). Os limites abaixo são os da escala
          de trabalho do artigo, com que as
          métricas foram medidas, qualquer que seja a escala em uso nos alertas.
        </p>
      </aside>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-sm">
        <h2 className="font-display text-lg font-semibold">Como o F1 municipal é calculado</h2>
        <p className="mt-2 max-w-4xl text-muted">
          O teste cego leva as previsões para a escala operacional: a média da chuva sobre os pixels de cada um dos 19
          municípios da RMF define alertas previstos e observados nos níveis Atenção (≥ 0,5 mm/h), Alerta (≥ 1,0 mm/h)
          e Severo (≥ 5,0 mm/h), avaliados pelo F1 = 2TP / (2TP + FP + FN), somando-se os casos dos quatro horizontes
          (+30 a +120 min).
        </p>
        <p className="mt-2 max-w-4xl text-muted">
          Esses limiares foram definidos para a escala do trabalho, e não adotados de um órgão oficial: os avisos de
          acumulado de chuva do INMET começam em 20 mm/h, faixa em que os eventos são raros na média municipal de
          estimativas de satélite com resolução de cerca de 10 km e 30 min, que suavizam os picos de intensidade.
        </p>
      </section>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-sm">
        <h2 className="font-display text-lg font-semibold">Eventos comuns, moderados e raros</h2>
        <p className="mt-1 text-xs text-muted">Casos municipais observados que atingem cada nível em 2026 (taxa base).</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {NIVEIS.map((n) => (
            <div key={n.id} className="rounded-nest border border-line bg-navy-950/60 px-4 py-3">
              <dt className="flex items-center gap-2 text-xs text-muted">
                <span className="size-2.5 rounded-full" style={{ background: COR_NIVEL[n.id] }} aria-hidden="true" />
                {n.rotulo} (≥ {pct(n.limiarPadrao)} mm/h)
              </dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{pct(TAXA_BASE[n.id].municipio2026, 2)} %</dd>
              <dd className="text-xs text-faint tabular-nums">
                pixel: {pct(TAXA_BASE[n.id].pixel2026, 2)} % · 2025: {pct(TAXA_BASE[n.id].municipio2025, 2)} %
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 max-w-4xl text-muted">
          A média municipal desloca essas frequências em relação ao pixel: a chuva fraca espalhada torna a Atenção e o
          Alerta mais frequentes, enquanto a diluição dos núcleos intensos torna o Severo mais raro. Por isso o F1 cai
          com o nível e a incerteza cresce no Severo. A frequência também varia de um ano para outro, porque a chuva da
          quadra chuvosa depende da posição da Zona de Convergência Intertropical e da fase do ENOS (Hiera; Lima
          Júnior; Zanella, 2019): o Severo ocorreu em 1,96 % dos casos municipais em 2025 e em 0,92 % em 2026.
        </p>
      </section>

      <section className="mt-5 rounded-panel border border-line cartao p-5">
        <h2 className="font-display text-lg font-semibold">F1 por município no teste cego de 2026</h2>
        <div className="mt-3">
          <FiguraAmpliavel
            src={`/media/estudo_de_caso/${FIGURA}.webp`}
            alt="F1 por município no teste cego de 2026: F-PluvIA-VQ, F-PluvIA-G, F-PluvIA-C8, GPTCast-8x8 Zero-Shot, LINDA, Lucas-Kanade e persistência nos níveis Atenção, Alerta e Severo"
            largura={2000}
            altura={1862}
            legenda="F-PluvIA-VQ em linha vermelha cheia e F-PluvIA-G em linha vermelha tracejada; os valores estão na tabela abaixo."
            original={`${REPO}/blob/main/results/G4_RTX6000_Blackwell_95GB_Cronus_VQ/figures/${FIGURA}.png`}
          />
        </div>
      </section>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5">
        <h2 className="font-display text-lg font-semibold">Alertas por município (F1 em %)</h2>
        <p className="mt-1 text-xs text-muted">
          Em negrito, o maior valor de cada coluna. Teste de 2025 e teste cego de 2026. Com intervalos de confiança e
          por horizonte, em <Link to="/dados" className="text-brand hover:underline">Dados e Gráficos</Link>.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm tabular-nums">
            <thead className="text-xs text-faint">
              <tr>
                <th rowSpan={2} className="py-1.5 pr-3 text-left font-medium">Método</th>
                {NIVEIS.map((n) => (
                  <th key={n.id} colSpan={2} className="border-b border-line/60 px-2 py-1.5 text-center font-medium">
                    {n.rotulo} (≥ {pct(n.limiarPadrao)} mm/h)
                  </th>
                ))}
              </tr>
              <tr>
                {NIVEIS.flatMap((n) => [
                  <th key={`${n.id}-25`} className="px-2 py-1 text-right font-medium">2025</th>,
                  <th key={`${n.id}-26`} className="px-2 py-1 text-right font-medium">2026</th>,
                ])}
              </tr>
            </thead>
            <tbody>
              {TABELA.map((l) => (
                <tr key={l.metodo} className={cn("border-t border-line/50", l.destaque && "bg-brand/10")}>
                  <td className="py-1.5 pr-3">
                    <span className="inline-flex items-center gap-2">
                      <svg width="18" height="6" aria-hidden="true">
                        <line x1="1" y1="3" x2="17" y2="3" stroke={l.cor} strokeWidth="2.5" strokeDasharray={l.tracejado ? "4 3" : undefined} />
                      </svg>
                      <span className={l.destaque ? "font-semibold" : undefined}>
                        {l.metodo}
                        {l.v1 ? " †" : ""}
                      </span>
                    </span>
                  </td>
                  {NIVEIS.flatMap((n) =>
                    ([0, 1] as const).map((ano) => {
                      const v = l.f1[n.id][ano];
                      return (
                        <td key={`${n.id}-${ano}`} className={cn("px-2 py-1.5 text-right", v === melhor(n.id, ano) && "font-semibold text-ink")}>
                          {pct(v)}
                        </td>
                      );
                    }),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-faint">
          † F-PluvIA-C8 da primeira execução (V1), nas mesmas janelas; os demais métodos são do ambiente Cronus.
        </p>
      </section>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-sm">
        <h2 className="font-display text-lg font-semibold">Leitura dos resultados</h2>
        <ul className="mt-3 list-disc space-y-3 pl-5 text-muted">
          <li>
            <span className="font-semibold text-ink">O F-PluvIA-VQ tem o maior F1 nos três níveis:</span> 64,8 % em
            Atenção, 59,8 % em Alerta e 42,5 % em Severo.
          </li>
          <li>
            <span className="font-semibold text-ink">A vantagem cresce com a intensidade da chuva.</span> Em Atenção e
            Alerta, o F-PluvIA-VQ fica no máximo 1 ponto acima do LINDA e do Lucas-Kanade. No Severo, fica 2,1 pontos
            acima do Lucas-Kanade, 3,6 acima do LINDA, 6,6 acima da persistência e do F-PluvIA-C8 e 14,8 acima do
            Zero-Shot.
          </li>
          <li>
            <span className="font-semibold text-ink">Contra o F-PluvIA-G, o ganho no Severo é significativo:</span> +7,5
            pontos (IC 95 % de +3,2 a +10,5), pelo duelo da Célula 13.7.
          </li>
          <li>
            <span className="font-semibold text-ink">Sobre o teste cego:</span> nenhum modelo da figura usou dados de
            2026 no treino ou na escolha do <em>checkpoint</em>. O F-PluvIA-G, o F-PluvIA-C8 e o F-PluvIA-VQ foram
            ajustados com as mesmas partições de treino e de validação, e os métodos do pySTEPS e a persistência não são
            treinados. Todos são avaliados no mesmo período de inferência e com os mesmos limiares, o que torna a
            comparação justa. A diferença é de ordem: o F-PluvIA-VQ foi concebido depois que os resultados de 2026 do
            F-PluvIA-G eram conhecidos, por isso 2026 não é cego para ele no sentido estrito. Como o ajuste da VQGAN foi
            motivado e avaliado na validação de 2024 (teto de reconstrução e perda de validação), esse risco é pequeno;
            um teste com dados de 2027 o eliminaria.
          </li>
        </ul>
      </section>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-xs text-muted">
        <h2 className="text-sm font-semibold text-ink">Fontes</h2>
        <ul className="mt-2 space-y-1.5">
          <li>
            <a href={`${REPO}#readme`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
              README do repositório oficial do F-PluvIA <ExternalLink className="size-3" aria-hidden="true" />
            </a>
            , seções "Alertas por município" e "Estudo de Caso do Modelo F-PluvIA-VQ sobre os 19 Municípios da Região
            Metropolitana de Fortaleza (F1 Score)".
          </li>
          <li>
            HIERA, M. D.; LIMA JÚNIOR, A. F.; ZANELLA, M. E. <span className="text-ink">Tendência da precipitação no
            estado do Ceará</span>. <em>Revista Brasileira de Climatologia</em>, v. 24, p. 300–321, 2019.
          </li>
        </ul>
      </section>
    </div>
  );
}
