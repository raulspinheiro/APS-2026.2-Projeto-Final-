// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { Sigla } from "@/lib/fpluvia";

/**
 * Fatos do ambiente Cronus (versão final do TCC) usados nas telas, conferidos contra o README raiz do repositório
 * oficial. Texto estático: não depende do banco, que guarda a primeira execução (V1).
 */

export const REPO_OFICIAL = "https://github.com/raulspinheiro/F-PluvIA-Metropolitan-TCC-GPTCast-IFCE-Maracanau";

/** Em qual execução cada método foi avaliado. */
export const EXECUCAO_DO_METODO: Record<Sigla, string> = {
  "F-PluvIA-VQ": "Cronus",
  "F-PluvIA-G": "V1 e Cronus",
  "F-PluvIA-C8": "Só na V1",
  "Zero-Shot": "V1 e Cronus",
  LINDA: "V1 e Cronus",
  "Lucas-Kanade": "V1 e Cronus",
  Persistência: "V1 e Cronus",
};

/** Descrição de cada método no estado final do trabalho (substitui a descrição gravada no banco pela V1). */
export const DESCRICAO_METODO: Record<Sigla, string> = {
  "F-PluvIA-VQ":
    "Além do Transformer, ajusta o codificador e o decodificador da VQGAN à RMF, com o codebook fixo; depois o " +
    "Transformer é ajustado de novo sobre os novos tokens. Venceu o F-PluvIA-G pela regra fixada antes do teste e " +
    "tem o maior F1 por município nos três níveis em 2026.",
  "F-PluvIA-G":
    "GPTCast-8x8 com só o Transformer ajustado à RMF e a VQGAN congelada, com decodificação gulosa. É o modelo do " +
    "teste cego de 2026. No Cronus, foi treinado de novo do zero com a mesma receita, e a reprodução bateu com a V1.",
  "F-PluvIA-C8":
    "O mesmo modelo ajustado do F-PluvIA-G, com a média de 8 sorteios: conjunto de alta detecção. Detecta mais, mas " +
    "erra mais (alarmes falsos de até 65 % em 2025). Só existe na primeira execução (V1).",
  "Zero-Shot":
    "O GPTCast-8x8 original, treinado com radar do norte da Itália, sem ajuste fino (top-k 10). Mostra o que o " +
    "ajuste à RMF acrescenta: superestima o volume de chuva em 76 % a 108 %.",
  LINDA:
    "Extrapolação Lagrangiana com equação integro-diferencial e autorregressão, da biblioteca pySTEPS, sem treino. " +
    "Teve o maior CSI por pixel nos dois anos.",
  "Lucas-Kanade":
    "Fluxo óptico de Lucas-Kanade com extrapolação semi-Lagrangiana, da biblioteca pySTEPS, sem treino. Teve o " +
    "menor erro médio absoluto por pixel nos dois anos.",
  Persistência:
    "Repete o último quadro observado nos quatro horizontes. É a referência mínima e mantém o volume de chuva " +
    "correto por construção.",
};

/** Diferença F-PluvIA-VQ − F-PluvIA-G (Célula 13.7), com IC 95 % pareado por dias: [valor, inf, sup]. */
export const DUELO: { metrica: string; a2025: [number, number, number]; a2026: [number, number, number]; unidade: string }[] = [
  { metrica: "F1 Atenção", a2025: [2.1, 1.3, 3.0], a2026: [1.0, 0.2, 1.7], unidade: "pontos" },
  { metrica: "F1 Alerta", a2025: [2.6, 1.5, 3.7], a2026: [1.1, 0.3, 2.0], unidade: "pontos" },
  { metrica: "F1 Severo", a2025: [7.4, 3.8, 11.4], a2026: [7.5, 3.2, 10.5], unidade: "pontos" },
  { metrica: "CSI ≥ 0,5 mm/h", a2025: [0.057, 0.047, 0.066], a2026: [0.047, 0.038, 0.055], unidade: "" },
];

/**
 * De onde vêm as previsões por município do banco: as dos seis métodos da V1 (migração 0008, Célula 13.5) e, depois
 * da migração das previsões do VQ, as do F-PluvIA-VQ (Célula 13.5-VQ do Cronus), nas mesmas 32 janelas.
 */
export function origemDasPrevisoes(metodos: readonly Sigla[]): string {
  return metodos.includes("F-PluvIA-VQ")
    ? "Previsões por município do F-PluvIA-VQ do ambiente Cronus (Célula 13.5-VQ) e dos demais métodos da primeira execução (V1), nas mesmas janelas."
    : "Previsões por município da primeira execução (V1); as do F-PluvIA-VQ, do ambiente Cronus, ainda não foram importadas para o banco.";
}

/** Custo medido na GPU NVIDIA RTX PRO 6000 Blackwell (95 GB) do Google Colab Pro+. */
export const CUSTO: { etapa: string; tempo: string }[] = [
  { etapa: "Ajuste fino do Transformer (F-PluvIA-G, 5 épocas)", tempo: "16,8 min (202 s por época)" },
  { etapa: "Ajuste fino da VQGAN (F-PluvIA-VQ, 10 épocas)", tempo: "150,6 min" },
  { etapa: "Ajuste fino do Transformer sobre os novos tokens (F-PluvIA-VQ)", tempo: "17,0 min" },
  { etapa: "Previsão de uma janela (4 horizontes), F-PluvIA-G ou F-PluvIA-VQ", tempo: "1,63 s" },
  { etapa: "A mesma previsão com KV cache", tempo: "1,44 a 1,45 s (1,12× a 1,13×)" },
  { etapa: "Previsão de uma janela, LINDA / Lucas-Kanade (CPU)", tempo: "0,76 s / 0,03 s" },
];
