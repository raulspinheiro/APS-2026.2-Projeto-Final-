// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Vocabulário do domínio F-PluvIA (TAP v3): métodos, níveis de alerta, conjuntos de teste e formatação.
 * Compartilhado por cliente e servidor — nada aqui acessa o banco.
 */

export type Sigla =
  | "F-PluvIA-VQ"
  | "F-PluvIA-G"
  | "F-PluvIA-C8"
  | "Zero-Shot"
  | "LINDA"
  | "Lucas-Kanade"
  | "Persistência";

/**
 * Ordem fixa e cor por método (a cor segue o método, nunca a posição).
 * G vermelho, C8 azul, Zero-Shot amarelo, LINDA verde-água, LK violeta e persistência tracejada, como nas
 * figuras do artigo. O F-PluvIA-VQ (Cronus) ganhou um índigo próprio, conferido no validador de paleta contra os
 * outros seis (menor ΔE 15,7, com daltonismo simulado) e com contraste 8:1 sobre os cartões brancos.
 */
export const METODOS: { sigla: Sigla; cor: string; tracejado?: boolean; curto: string }[] = [
  { sigla: "F-PluvIA-VQ", cor: "#5c3d99", curto: "VQ" },
  { sigla: "F-PluvIA-G", cor: "#e66767", curto: "F-PluvIA-G" },
  { sigla: "F-PluvIA-C8", cor: "#3987e5", curto: "C8" },
  { sigla: "Zero-Shot", cor: "#c98500", curto: "Zero-Shot" },
  { sigla: "LINDA", cor: "#199e70", curto: "LINDA" },
  { sigla: "Lucas-Kanade", cor: "#9085e9", curto: "LK" },
  { sigla: "Persistência", cor: "#d55181", tracejado: true, curto: "Persist." },
];

export const COR_METODO = Object.fromEntries(METODOS.map((m) => [m.sigla, m.cor])) as Record<Sigla, string>;

export type Nivel = "atencao" | "alerta" | "severo";

export const NIVEIS: { id: Nivel; rotulo: string; limiarPadrao: number }[] = [
  { id: "atencao", rotulo: "Atenção", limiarPadrao: 0.5 },
  { id: "alerta", rotulo: "Alerta", limiarPadrao: 1.0 },
  { id: "severo", rotulo: "Severo", limiarPadrao: 5.0 },
];

/**
 * Cor de status por nível (escala da Defesa Civil: amarelo, laranja, vermelho).
 * Reservada para níveis de alerta; sempre acompanhada do rótulo, nunca sozinha.
 */
export const COR_NIVEL: Record<Nivel, string> = { atencao: "#f2c94c", alerta: "#e8871e", severo: "#e23d4a" };

export const ROTULO_NIVEL: Record<Nivel, string> = { atencao: "Atenção", alerta: "Alerta", severo: "Severo" };

export type Conjunto = "teste_2025" | "teste_cego_2026";

export const CONJUNTOS: { id: Conjunto; rotulo: string; detalhe: string }[] = [
  { id: "teste_cego_2026", rotulo: "Teste cego 2026", detalhe: "IMERG Late Run · fev–mai · 2.108 janelas" },
  { id: "teste_2025", rotulo: "Teste 2025", detalhe: "IMERG Final Run · fev–mai · 1.729 janelas" },
];

/**
 * As duas execuções do TCC. A V1 está no banco (migrações a partir das tabelas dela) e alimenta as seções 4.1 a
 * 4.5 do artigo; o Cronus é a versão final do README, com o F-PluvIA-G reproduzido e o F-PluvIA-VQ.
 */
export type Execucao = "cronus" | "v1";

export const EXECUCOES: { id: Execucao; rotulo: string; detalhe: string; referencia: Sigla }[] = [
  {
    id: "cronus",
    rotulo: "Cronus (versão final)",
    detalhe: "F-PluvIA-VQ, F-PluvIA-G reproduzido e referências; o F-PluvIA-C8 (†) vem da V1, nas mesmas janelas",
    referencia: "F-PluvIA-VQ",
  },
  {
    id: "v1",
    rotulo: "Primeira execução (V1)",
    detalhe: "F-PluvIA-G, F-PluvIA-C8, Zero-Shot e referências, como nas seções 4.3 e 4.4 do artigo",
    referencia: "F-PluvIA-G",
  },
];

export const HORIZONTES = [30, 60, 90, 120] as const;
export type Horizonte = (typeof HORIZONTES)[number];

/** Nomes legíveis das tabelas de origem do TCC (rastreabilidade, US24). */
export const FONTE_LEGIVEL: Record<string, string> = {
  teste_cego_2026_metricas_por_lead: "métricas por horizonte (Célula 13.1)",
  fpluvia_metricas_classificacao_teste_cego_2026: "classificação por nível de alerta (Célula 13.2)",
  fpluvia_f1_municipio_bootstrap_dias_2025_2026: "F1 municipal com bootstrap por dias (Célula 13.2)",
  teste_cego_2026_bootstrap_dias: "bootstrap por dias do teste cego (Célula 13.1)",
  bootstrap_diario_teste2025: "bootstrap por dias do teste 2025 (Célula 12)",
  teste_cego_2026_metricas_por_lead_Cronus_VQ: "métricas por horizonte do Cronus com o F-PluvIA-VQ (Célula 13.1)",
  teste_cego_2026_metricas_por_lead_Cronus: "métricas por horizonte do F-PluvIA-G no Cronus (Célula 13.1)",
  fpluvia_metricas_classificacao_teste_cego_2026_Cronus_VQ: "classificação por nível do Cronus com o F-PluvIA-VQ (Célula 13.2)",
  fpluvia_metricas_classificacao_teste_cego_2026_Cronus: "classificação por nível do F-PluvIA-G no Cronus (Célula 13.2)",
  fpluvia_f1_municipio_bootstrap_dias_2025_2026_Cronus_VQ: "F1 municipal com bootstrap por dias do Cronus com o F-PluvIA-VQ (Célula 13.2)",
  fpluvia_f1_municipio_bootstrap_dias_2025_2026_Cronus: "F1 municipal com bootstrap por dias do F-PluvIA-G no Cronus (Célula 13.2)",
  cronus_duelo_g_vs_vq: "duelo F-PluvIA-G × F-PluvIA-VQ (Célula 13.7)",
};

/** Fonte legível; o prefixo "v1:" marca tabelas da primeira execução misturadas aos resultados do Cronus. */
export function fonteLegivel(fonte: string): string {
  return fonte
    .split(" + ")
    .map((f) => {
      const t = f.trim();
      const v1 = t.startsWith("v1:");
      const nome = v1 ? t.slice(3) : t;
      return `${FONTE_LEGIVEL[nome] ?? nome}${v1 ? " da primeira execução (V1)" : ""}`;
    })
    .join(" e ");
}

const NUM = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** Número no padrão brasileiro com casas fixas. */
export function fmt(valor: number | null | undefined, casas = 1): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(valor);
}

export function fmtLivre(valor: number): string {
  return NUM.format(valor);
}

/** Classifica uma chuva média (mm/h) nos níveis da regra vigente. */
export function classificar(
  mmh: number,
  regra: { atencao: number; alerta: number; severo: number },
): Nivel | null {
  if (mmh >= regra.severo) return "severo";
  if (mmh >= regra.alerta) return "alerta";
  if (mmh >= regra.atencao) return "atencao";
  return null;
}

/** Tinta dos gráficos sobre os cartões brancos (eixos, grade, dicas). */
export const GRAFICO = {
  texto: "#2b3440",
  eixo: "#8a96a3",
  grade: "#e3e8ee",
  cursor: "#0a6fd6",
  dica: { background: "#ffffff", border: "1px solid #d5dce4", borderRadius: 12, fontSize: 12, color: "#0a0a0a" },
  dicaTitulo: { color: "#0a0a0a", fontWeight: 600 },
  /** Série "observado": preto, linha grossa e marcador quadrado (não depende de cor). */
  observado: "#111111",
} as const;
