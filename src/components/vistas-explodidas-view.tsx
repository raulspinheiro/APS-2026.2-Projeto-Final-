// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { ExternalLink, Layers } from "lucide-react";
import { FiguraAmpliavel } from "@/components/figura-ampliavel";

/**
 * Tela Vistas Explodidas (todos os perfis): os nove diagramas da pasta docs/vistas_explodidas do repositório
 * oficial do F-PluvIA, com o README de lá adaptado. As imagens são cópias em WebP (até 2.000 px) em
 * public/media/vistas_explodidas; o PNG original fica no GitHub.
 */

const REPO = "https://github.com/raulspinheiro/F-PluvIA-Metropolitan-TCC-GPTCast-IFCE-Maracanau";
const PASTA = `${REPO}/tree/main/docs/vistas_explodidas`;

type Vista = {
  arquivo: string;
  titulo: string;
  conteudo: string;
  observacao: string;
  largura: number;
  altura: number;
};

/** Ordem de leitura do README: a primeira dá a visão geral; as demais detalham cada bloco. */
const VISTAS: Vista[] = [
  {
    arquivo: "vista_explodida_figura2_fluxo",
    titulo: "Fluxo completo da previsão",
    conteudo: "Fluxo completo da previsão e as variantes G, C8 e VQ (versão explodida da Figura 2 do artigo).",
    observacao: "Visão geral; as demais vistas detalham cada bloco.",
    largura: 2000,
    altura: 742,
  },
  {
    arquivo: "vista_explodida_entrada_imerg",
    titulo: "Entrada IMERG e pré-processamento",
    conteudo:
      "IMERG → grade de 2 km → Marshall–Palmer → dBZ → [−1, 1] → janelas de 11 quadros → divisão por ano → pilha de 8 quadros.",
    observacao: "A 1ª fatia ilustra a grade nativa do IMERG (~11 km).",
    largura: 2000,
    altura: 590,
  },
  {
    arquivo: "vista_explodida_encoder_VQGAN",
    titulo: "Codificador da VQGAN",
    conteudo: "1 canal · 128×128 → 8 canais · 8×8, com o caso convectivo de 10/09/2026 na entrada.",
    observacao: "5 níveis, 2 ResnetBlocks por nível, atenção a 8×8.",
    largura: 2000,
    altura: 1137,
  },
  {
    arquivo: "vista_explodida_quantizacao_tokens",
    titulo: "Quantização em tokens",
    conteudo:
      "Os 64 vetores são comparados aos 1.024 do codebook por distância euclidiana (argmin); tokenização empilhada × quadro a quadro.",
    observacao: "O ranking e as porcentagens são ilustrativos.",
    largura: 2000,
    altura: 1059,
  },
  {
    arquivo: "vista_explodida_transformer_GPTCast",
    titulo: "Transformer GPT-2",
    conteudo: "Embedding, 24 blocos (1.024 de largura, 16 cabeças, MLP de 4.096), ln_f e LM head.",
    observacao: "304,93 milhões de parâmetros.",
    largura: 2000,
    altura: 893,
  },
  {
    arquivo: "vista_explodida_decoder_VQGAN",
    titulo: "Decodificador da VQGAN",
    conteudo: "8 canais · 8×8 → 1 canal · 128×128, com a inferência de +30 min do F-PluvIA-VQ na saída.",
    observacao: "3 ResnetBlocks por nível; upsample nearest ×2 + conv 3×3.",
    largura: 2000,
    altura: 1103,
  },
  {
    arquivo: "vista_explodida_finetuning_vqgan",
    titulo: "Ajuste fino da VQGAN",
    conteudo:
      "Com o codebook fixo: MWAE + LPIPS + MWAE por quadro isolado + termo de quantização, sem discriminador.",
    observacao: "Célula 4.6 do notebook.",
    largura: 1910,
    altura: 1936,
  },
  {
    arquivo: "vista_explodida_finetuning_transformer",
    titulo: "Ajuste fino do Transformer",
    conteudo: "Sobre os tokens da VQGAN congelada: entropia cruzada do próximo token.",
    observacao: "Células 4 e 4.7 do notebook.",
    largura: 2000,
    altura: 1591,
  },
  {
    arquivo: "vista_explodida_verificacao",
    titulo: "Verificação por pixel e por município",
    conteudo:
      "Por pixel (CSI, BIAS, MAE, FSS, SAL) e por município (F1 nos níveis Atenção, Alerta e Severo), com bootstrap em blocos de dias.",
    observacao: "A tabela de contingência e as barras municipais são ilustrativas.",
    largura: 2000,
    altura: 1023,
  },
];

/** Convenção de cores das vistas (mesmas cores do gerador das imagens). */
const CORES: { cor: string; faixa?: { cor: string; fracao: number }; nome: string; significado: string }[] = [
  { cor: "#5B6270", nome: "Cinza", significado: "Dados, etapas de pré-processamento e componentes congelados" },
  { cor: "#14E81E", nome: "Verde", significado: "Codificador da VQGAN e quantização" },
  {
    cor: "#0A8CFF",
    faixa: { cor: "#FFF200", fracao: 1 / 3 },
    nome: "Azul com linha amarela (1/3 da espessura)",
    significado: "Transformer GPT-2 e escolha do token",
  },
  { cor: "#FF1744", nome: "Vermelho", significado: "Decodificador da VQGAN" },
  {
    cor: "#111111",
    faixa: { cor: "#FF1744", fracao: 1 / 4 },
    nome: "Preto com linha vermelha (1/4 da espessura)",
    significado: "CNN auxiliar da perda (LPIPS · VGG16, congelada)",
  },
];

export function VistasExplodidasView() {
  return (
    <div className="mx-auto max-w-6xl">
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Layers className="size-6 text-brand" aria-hidden="true" />
          Vistas Explodidas
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Diagramas em vista explodida do GPTCast-8x8 (Franch et al., 2025) como adaptado no F-PluvIA: cada etapa
          do modelo aparece como fatias separadas de um bloco, da entrada IMERG à verificação.
        </p>
      </header>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-sm">
        <p className="max-w-4xl text-muted">
          As dimensões e os números vêm do código e dos resultados do repositório oficial e foram conferidos com o{" "}
          <em>checkpoint</em> oficial do GPTCast. Os poucos elementos apenas ilustrativos estão indicados na própria
          imagem e na observação de cada vista. As vistas servem de apoio visual às Seções 2 e 3 do artigo do TCC.
        </p>
        <h2 className="mt-4 text-sm font-semibold text-ink">Convenção de cores</h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {CORES.map((c) => (
            <li key={c.nome} className="flex items-start gap-3">
              <span className="relative mt-1 h-3 w-9 shrink-0 overflow-hidden rounded-sm" style={{ background: c.cor }} aria-hidden="true">
                {c.faixa ? (
                  <span
                    className="absolute inset-x-0 top-1/2 -translate-y-1/2"
                    style={{ background: c.faixa.cor, height: `${c.faixa.fracao * 100}%` }}
                  />
                ) : null}
              </span>
              <span>
                <span className="font-semibold text-ink">{c.nome}:</span> <span className="text-muted">{c.significado}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Vistas" className="mt-5 flex flex-wrap gap-2">
        {VISTAS.map((v, i) => (
          <a
            key={v.arquivo}
            href={`#vista-${i + 1}`}
            className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:border-brand hover:text-ink"
          >
            {i + 1}. {v.titulo}
          </a>
        ))}
      </nav>

      <ol className="mt-5 space-y-5">
        {VISTAS.map((v, i) => (
          <li key={v.arquivo} id={`vista-${i + 1}`} className="scroll-mt-4 rounded-panel border border-line cartao p-5">
            <h2 className="flex items-baseline gap-2 font-display text-lg font-semibold">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm text-navy-950">{i + 1}</span>
              {v.titulo}
            </h2>
            <p className="mt-2 text-sm">{v.conteudo}</p>
            <p className="mt-1 text-xs text-muted">{v.observacao}</p>
            <div className="mt-4">
              <FiguraAmpliavel
                src={`/media/vistas_explodidas/${v.arquivo}.webp`}
                alt={`Vista explodida ${i + 1}: ${v.titulo}. ${v.conteudo}`}
                largura={v.largura}
                altura={v.altura}
                original={`${REPO}/blob/main/docs/vistas_explodidas/${v.arquivo}.png`}
              />
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-5 rounded-panel border border-line bg-navy-900 p-5 text-sm">
        <h2 className="font-display text-lg font-semibold">Notas</h2>
        <ul className="mt-3 list-disc space-y-3 pl-5 text-muted">
          <li>
            O caso de estudo das vistas 1, 3, 6 e 9 é o evento convectivo de <span className="text-ink">10/09/2026</span>{" "}
            (t₀ às 10:30 UTC), escolhido entre os eventos de 2026 noticiados pela imprensa, junto com um caso mais
            estratiforme. Ele fica fora da quadra chuvosa avaliada nos testes (fevereiro a maio) e serve só como
            ilustração. O quadro previsto é o de +30 min do F-PluvIA-VQ, o horizonte de maior sobreposição com o observado.
          </li>
          <li>
            O <span className="text-ink">discriminador PatchGAN</span> da receita original da VQGAN não foi usado no
            trabalho, nem na primeira execução nem no Cronus, e por isso não aparece nas vistas. Na configuração dos
            autores do GPTCast (<code>disc_start: 50001</code>), essa CNN auxiliar só entra na perda depois do passo
            100.002 de treino. O ajuste da VQGAN (Célula 4.6) teve 1.243 passos por época (9.940 janelas em lotes de 8
            pilhas): cerca de 12,4 mil passos nas 10 épocas executadas e no máximo 24,9 mil no limite de 20 épocas.
            Chegar ao passo 100.002 exigiria cerca de 81 épocas, então a VQGAN foi ajustada sem o discriminador, só com
            MWAE, LPIPS e o termo de quantização.
          </li>
        </ul>
        <p className="mt-4 text-xs text-faint">
          Fonte: pasta{" "}
          <a href={PASTA} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
            docs/vistas_explodidas <ExternalLink className="size-3" aria-hidden="true" />
          </a>{" "}
          do repositório oficial do F-PluvIA, com as imagens originais em PNG.
        </p>
      </section>
    </div>
  );
}
