// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Maximize2, X } from "lucide-react";

/**
 * Figura com fundo claro, legenda e duas saídas: "Ampliar" (abre a imagem grande sobre a página, fecha com Esc)
 * e o original em PNG no repositório oficial. Usada pelas telas Vistas Explodidas e F-PluvIA-VQ.
 */
export function FiguraAmpliavel({
  src,
  alt,
  largura,
  altura,
  legenda,
  original,
}: {
  src: string;
  alt: string;
  largura: number;
  altura: number;
  legenda?: string;
  /** Endereço do PNG original no GitHub. */
  original?: string;
}) {
  const [aberta, setAberta] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberta) return;
    fechar.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberta(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberta]);

  return (
    <figure>
      <button
        type="button"
        onClick={() => setAberta(true)}
        className="block w-full cursor-zoom-in overflow-hidden rounded-nest border border-line bg-white"
        aria-label={`Ampliar: ${alt}`}
      >
        <img src={src} alt={alt} width={largura} height={altura} loading="lazy" decoding="async" className="h-auto w-full" />
      </button>
      <figcaption className="mt-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-xs text-muted">
        {legenda ? <span className="max-w-3xl">{legenda}</span> : <span />}
        <span className="flex shrink-0 items-center gap-3">
          <button type="button" onClick={() => setAberta(true)} className="inline-flex items-center gap-1 text-brand hover:underline">
            <Maximize2 className="size-3.5" aria-hidden="true" /> Ampliar
          </button>
          {original ? (
            <a href={original} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
              <ExternalLink className="size-3.5" aria-hidden="true" /> Original (PNG)
            </a>
          ) : null}
        </span>
      </figcaption>

      {aberta ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          className="fixed inset-0 z-50 flex flex-col bg-navy-950/90 p-3 sm:p-6"
          onClick={() => setAberta(false)}
        >
          <div className="flex justify-end">
            <button
              ref={fechar}
              type="button"
              onClick={() => setAberta(false)}
              className="grid size-11 place-items-center rounded-control border border-line bg-navy-900"
              aria-label="Fechar"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="mt-2 grid min-h-0 flex-1 place-items-center overflow-auto">
            <img
              src={src}
              alt={alt}
              width={largura}
              height={altura}
              className="h-auto max-h-full w-auto max-w-full rounded-nest bg-white"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      ) : null}
    </figure>
  );
}
