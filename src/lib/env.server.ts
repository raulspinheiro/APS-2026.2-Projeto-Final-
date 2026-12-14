// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

export function env(key: string): string | undefined {
  const v = process.env[key]?.trim();
  return v || undefined;
}

/**
 * Prévia do espaço de trabalho da plataforma de origem × app publicado. A plataforma grava
 * GROK_PROJECT_ID a cada publicação; a prévia nunca tem essa variável. Fonte única
 * dessa divisão: o público do portão, os endereços do portão e o uso dos tokens de
 * conectores dependem desta checagem. No F-PluvIA, a variável não existe.
 */
export function isWorkspacePreview(): boolean {
  return !env("GROK_PROJECT_ID");
}
