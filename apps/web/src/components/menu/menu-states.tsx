import Link from "next/link";
import { MessageCircle, SearchX, Store } from "lucide-react";
import { RestaurantLogo } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { whatsappLink } from "@/lib/format";
import type { Restaurant } from "@/lib/types";

export function MenuSkeleton() {
  return (
    <div className="min-h-dvh bg-background" aria-busy="true" aria-label="Carregando cardápio">
      <Skeleton className="h-52 w-full rounded-none sm:h-64 lg:mx-auto lg:mt-20 lg:h-72 lg:max-w-6xl lg:rounded-2xl" />
      <div className="mx-auto max-w-6xl px-4">
        <div className="-mt-10 flex items-end gap-4 lg:-mt-12 lg:ml-6">
          <Skeleton className="size-20 rounded-full ring-4 ring-background lg:size-24" />
        </div>
        <Skeleton className="mt-4 h-7 w-56" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        <div className="mt-6 flex gap-2 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="mt-6 flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-60 w-[270px] shrink-0 rounded-xl" />
          ))}
        </div>
        <div className="mt-8 grid gap-3 lg:max-w-[calc(100%-380px)] lg:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RestaurantNotFound({ slug }: { slug: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 py-16">
      <div className="max-w-md text-center">
        <div className="relative mx-auto mb-6 grid size-24 place-items-center rounded-full bg-muted">
          <Store className="size-10 text-muted-foreground" strokeWidth={1.5} aria-hidden />
          <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-background shadow ring-1 ring-border">
            <SearchX className="size-4.5 text-muted-foreground" aria-hidden />
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Restaurante não encontrado</h1>
        <p className="mt-2 text-muted-foreground">
          Não encontramos nenhum cardápio em <span className="font-mono text-foreground">/{slug}</span>. Confira o link ou peça ao restaurante um novo endereço.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Button size="lg" className="h-11 px-5" nativeButton={false} render={<Link href="/" />}>
            Ir para o início
          </Button>
          <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} render={<Link href="/brasa-burger" />}>
            Ver um cardápio de exemplo
          </Button>
        </div>
      </div>
    </main>
  );
}

export function RestaurantSuspended({ restaurant }: { restaurant: Restaurant }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6 py-16">
      <div className="max-w-md text-center">
        <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={88} className="mx-auto shadow-md ring-4 ring-card" />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">{restaurant.nome} está temporariamente indisponível</h1>
        <p className="mt-2 text-muted-foreground">O cardápio on-line deste restaurante está pausado no momento. Você ainda pode falar com eles diretamente pelo WhatsApp.</p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          {restaurant.whatsapp && (
            <Button size="lg" className="h-11 px-5" nativeButton={false} render={<a href={whatsappLink(restaurant.whatsapp, `Olá, ${restaurant.nome}!`)} target="_blank" rel="noopener noreferrer" />}>
              <MessageCircle /> Chamar no WhatsApp
            </Button>
          )}
          <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} render={<Link href="/" />}>
            Voltar ao início
          </Button>
        </div>
      </div>
    </main>
  );
}

/** cardápio/landing ainda não publicado (404 `nao_publicado`) */
export function ComingSoon({ nome, logoUrl }: { nome?: string; logoUrl?: string }) {
  const titulo = nome?.trim() || "Este cardápio";
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-zinc-950 px-6 py-16 text-white">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-orange-500/20 blur-[120px]" />
        <div className="absolute -bottom-48 -left-20 size-[420px] rounded-full bg-amber-400/10 blur-[100px]" />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "22px 22px" }} />
      </div>
      <div className="max-w-md text-center">
        {logoUrl ? (
          <RestaurantLogo src={logoUrl} nome={titulo} size={96} className="mx-auto shadow-2xl ring-4 ring-white/10" />
        ) : (
          <span className="mx-auto grid size-24 place-items-center rounded-full bg-white/10 ring-1 ring-white/15">
            <Store className="size-10 text-white/80" strokeWidth={1.5} aria-hidden />
          </span>
        )}
        <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-white/80 uppercase ring-1 ring-white/15">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-amber-400" />
          </span>
          Em breve
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{titulo} está chegando</h1>
        <p className="mt-3 text-pretty text-white/70">Estamos preparando o cardápio digital com carinho. Volte em breve para fazer seu pedido on-line.</p>
        <p className="mt-10 text-xs text-white/40">
          Cardápio por <span className="font-semibold text-white/70">Cardápio Pro</span>
        </p>
      </div>
    </main>
  );
}
