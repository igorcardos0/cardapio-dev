import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { CATALOG, SEGMENTO_LABEL, img } from "@/lib/mock/catalog";
import { iniciais } from "@/lib/format";

/** Galeria das 6 landings de exemplo (dados estáticos do catálogo para render imediato). */
export function LandingGallery() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {CATALOG.map((c) => {
        const t = c.tema;
        return (
          <article
            key={c.slug}
            className="group relative flex flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
          >
            {/* mini-landing */}
            <Link href={`/lp/${c.slug}`} className="relative block aspect-[4/3] overflow-hidden" aria-label={`Ver landing de ${c.nome}`}>
              <Image
                src={img(c.landing.imagem, 800)}
                alt={`Prato de ${c.nome}`}
                fill
                sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${t.primary}33 0%, rgba(0,0,0,0.25) 40%, rgba(0,0,0,0.82) 100%)` }} />
              <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                <div className="flex items-center gap-2">
                  <span
                    className="grid size-9 place-items-center rounded-full text-xs font-black ring-2 ring-white/90"
                    style={{ background: t.primary, color: t.primaryForeground }}
                  >
                    {iniciais(c.nome)}
                  </span>
                  <span className="text-sm font-semibold">{c.nome}</span>
                </div>
                <p className="mt-3 line-clamp-2 text-lg leading-snug font-bold">{c.landing.titulo}</p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-bold shadow-lg" style={{ background: t.primary, color: t.primaryForeground }}>
                    Fazer pedido
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-white/85">
                    <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden /> {c.nota.toLocaleString("pt-BR")}
                  </span>
                </div>
              </div>
            </Link>
            {/* rodapé do card */}
            <div className="flex flex-1 flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">{SEGMENTO_LABEL[c.segmento]}</span>
                <span className="flex items-center gap-1" aria-label="Paleta do tema">
                  {[t.primary, t.accent, t.background, t.card].map((cor, i) => (
                    <span key={i} className="size-4 rounded-full ring-1 ring-black/10" style={{ background: cor }} />
                  ))}
                </span>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <Link
                  href={`/lp/${c.slug}`}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-foreground text-sm font-semibold text-background transition-opacity hover:opacity-90"
                >
                  Landing <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
                <Link href={`/${c.slug}`} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border text-sm font-semibold transition-colors hover:bg-muted">
                  Cardápio <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
