// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/brand";
import { REPO_OFICIAL } from "@/lib/cronus";

/** Atualize ao mudar o texto de qualquer uma das duas páginas. */
export const DATA_DOCUMENTOS_LEGAIS = "28 de novembro de 2026";

/** E-mail de contato opcional (VITE_CONTATO_EMAIL no .env); sem ele, o contato é pelas issues do repositório. */
const CONTATO_EMAIL = (import.meta.env.VITE_CONTATO_EMAIL as string | undefined)?.trim() || "";

export function Contato() {
  return CONTATO_EMAIL ? (
    <>
      pelo e-mail{" "}
      <a className="text-brand underline" href={`mailto:${CONTATO_EMAIL}`}>
        {CONTATO_EMAIL}
      </a>
    </>
  ) : (
    <>
      abrindo uma issue no{" "}
      <a className="text-brand underline" href={`${REPO_OFICIAL}/issues`} target="_blank" rel="noreferrer">
        repositório do projeto no GitHub
      </a>
    </>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-semibold text-ink">{titulo}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-muted [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-ink">
        {children}
      </div>
    </section>
  );
}

/** Página pública (sem login): Política de Privacidade e Termos de Serviço, exigidos pelo Google Auth Platform. */
export function DocumentoLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-navy-950 px-5 py-8 sm:px-8">
      <article className="mx-auto max-w-3xl rounded-shell border border-line bg-navy-900/90 p-6 shadow-panel sm:p-10">
        <Link to="/" aria-label="Voltar para a página inicial do F-PluvIA Metropolitan">
          <Wordmark />
        </Link>
        <h1 className="mt-8 font-display text-2xl font-semibold text-ink sm:text-3xl">{titulo}</h1>
        <p className="mt-2 text-sm text-muted">Última atualização: {DATA_DOCUMENTOS_LEGAIS}</p>
        {children}
        <nav className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-5 text-sm">
          <Link to="/" className="text-brand underline">
            Página inicial
          </Link>
          <Link to="/privacidade" className="text-brand underline">
            Política de Privacidade
          </Link>
          <Link to="/termos" className="text-brand underline">
            Termos de Serviço
          </Link>
        </nav>
      </article>
    </div>
  );
}
