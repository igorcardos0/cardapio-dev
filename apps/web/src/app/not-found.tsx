import Link from "next/link";
import { Compass, UtensilsCrossed } from "lucide-react";

export const metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-6 py-16">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-brand-soft blur-3xl" aria-hidden />
      <div className="relative max-w-lg text-center">
        <div className="relative mx-auto mb-8 grid size-28 place-items-center">
          <span className="absolute inset-0 rounded-full border-2 border-dashed border-primary/30" aria-hidden />
          <span className="grid size-20 place-items-center rounded-full bg-card shadow-lg ring-1 ring-border">
            <UtensilsCrossed className="size-9 text-primary" strokeWidth={1.6} aria-hidden />
          </span>
        </div>
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">Erro 404</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">Essa página saiu do cardápio</h1>
        <p className="mt-3 text-pretty text-muted-foreground">O endereço pode ter mudado ou o link está incompleto. Que tal voltar para o início e escolher outro caminho?</p>
        <div className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Voltar para o início
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border bg-card px-6 text-sm font-semibold transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Compass className="size-4" aria-hidden /> Ver demonstração
          </Link>
        </div>
      </div>
    </main>
  );
}
