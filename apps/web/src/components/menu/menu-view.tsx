"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CirclePause, Eye, EyeOff, MapPin, MessageCircle, SearchX, Sparkles } from "lucide-react";
import { CategoryIcon } from "@/components/shared/category-icon";
import { ThemeScope } from "@/components/shared/theme-scope";
import { enderecoLinha, whatsappLink } from "@/lib/format";
import { getOpenStatus } from "@/lib/restaurant-status";
import { getMenuPublic, type MenuData } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { initTracking } from "@/lib/tracking/client";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartPanel, type OrderAvailability } from "./cart-panel";
import { CartBar, CartSheet } from "./cart-sheet";
import { CategoryTabs, sectionId, useScrollSpy } from "./category-tabs";
import { FeaturedCarousel } from "./featured-carousel";
import { usePreviewMode, type PreviewOverrides } from "./hooks";
import { horarioHoje, isPreviewUrl, normalizar, readUrlParam } from "./lib";
import { DesktopHeader, MenuHero, SearchBox } from "./menu-hero";
import { ComingSoon, MenuSkeleton, RestaurantNotFound, RestaurantSuspended } from "./menu-states";
import { ProductGridCard, ProductListCard } from "./product-card";
import { ProductDialog } from "./product-dialog";
import { AvisoTopo, HEADING, RedesSociais, TemaUIProvider, useRestaurantFavicon, useTemaUI } from "./tema-ui";

function applyOverrides(data: MenuData, o: PreviewOverrides): MenuData {
  if (!o.tema && !o.logoUrl && !o.capaUrl && !o.nome) return data;
  return {
    ...data,
    restaurant: {
      ...data.restaurant,
      nome: o.nome ?? data.restaurant.nome,
      tema: o.tema ?? data.restaurant.tema,
      logoUrl: o.logoUrl ?? data.restaurant.logoUrl,
      capaUrl: o.capaUrl ?? data.restaurant.capaUrl,
    },
  };
}

export function MenuView({ slug }: { slug: string }) {
  const { data: result, loading } = useQuery(() => getMenuPublic(slug), [slug]);
  const { preview, overrides } = usePreviewMode();
  const data = result?.kind === "ok" ? result.data : undefined;
  const menu = useMemo(() => (data ? applyOverrides(data, overrides) : undefined), [data, overrides]);

  if (loading && !result) return <MenuSkeleton />;
  if (result?.kind === "nao_publicado") return <ComingSoon nome={result.nome} logoUrl={result.logoUrl} />;
  if (!menu) return <RestaurantNotFound slug={slug} />;
  if (menu.restaurant.status === "suspenso" && !preview) {
    return (
      <ThemeScope tema={menu.restaurant.tema}>
        <RestaurantSuspended restaurant={menu.restaurant} />
      </ThemeScope>
    );
  }
  return (
    <TemaUIProvider tema={menu.restaurant.tema}>
      <MenuContent menu={menu} preview={preview} />
    </TemaUIProvider>
  );
}

function MenuContent({ menu, preview }: { menu: MenuData; preview: boolean }) {
  const { restaurant, categories, products, zones } = menu;
  const router = useRouter();
  const t = useTemaUI();
  const naoPublicado = restaurant.onboarding?.publicado === false;
  useRestaurantFavicon(t.faviconUrl || restaurant.logoUrl || undefined);
  const [search, setSearch] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(() => readUrlParam("produto"));
  const status = getOpenStatus(restaurant);

  // tracking do cardápio (nunca no preview)
  const rid = restaurant.id;
  const pixels = restaurant.pixels;
  useEffect(() => {
    if (isPreviewUrl()) return;
    void initTracking({ restaurantId: rid, page: "cardapio", pixels });
  }, [rid, pixels]);

  useEffect(() => {
    document.title = `${restaurant.nome} · Cardápio`;
  }, [restaurant.nome]);

  const availability: OrderAvailability = restaurant.pedidosPausados ? "pausado" : status.aberto ? "ok" : status.proximaAbertura ? "agendar" : "indisponivel";

  const q = normalizar(search.trim());
  const sections = useMemo(() => {
    const match = (p: Product) => !q || normalizar(`${p.nome} ${p.descricao}`).includes(q);
    return categories
      .map((c) => ({ ...c, items: products.filter((p) => p.categoryId === c.id && match(p)) }))
      .filter((c) => c.items.length > 0);
  }, [categories, products, q]);
  const tabs = useMemo(() => sections.map((s) => ({ ...s, total: s.items.length })), [sections]);
  const destaques = useMemo(() => products.filter((p) => p.destaque && p.disponivel), [products]);
  const resultCount = sections.reduce((s, c) => s + c.items.length, 0);

  const { active, select } = useScrollSpy(sections.map((s) => s.id));
  const openProduct = (p: Product) => p.disponivel && setOpenId(p.id);
  const product = openId ? products.find((p) => p.id === openId) : undefined;
  const grid = restaurant.tema.layoutProdutos === "grade";

  const goCheckout = () => {
    if (preview) return;
    setCartOpen(false);
    router.push(`/${restaurant.slug}/checkout`);
  };

  return (
    <ThemeScope tema={restaurant.tema} className="min-h-dvh">
      {(preview || naoPublicado) && (
        <div className="flex items-center justify-center gap-1.5 bg-foreground px-3 py-1 text-center text-[11px] font-medium text-background">
          {naoPublicado ? <EyeOff className="size-3 shrink-0" aria-hidden /> : <Eye className="size-3 shrink-0" aria-hidden />}
          {naoPublicado ? "Pré-visualização: cardápio ainda não publicado — só você está vendo" : "Pré-visualização"}
        </div>
      )}
      <AvisoTopo tema={restaurant.tema} />
      <DesktopHeader restaurant={restaurant} search={search} onSearch={setSearch} onOpenCart={() => setCartOpen(true)} />
      <MenuHero restaurant={restaurant} zones={zones} status={status} />

      <div className="mx-auto max-w-6xl px-4 pb-32 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 lg:pb-16">
        <main className="min-w-0">
          {restaurant.pedidosPausados ? (
            <Notice icon={CirclePause} title="Pedidos pausados no momento" text="O restaurante está com muitos pedidos e pausou novos por alguns minutos. Você pode montar sua sacola e finalizar assim que voltarmos." />
          ) : !status.aberto ? (
            <Notice
              icon={CalendarClock}
              title={status.label}
              text={status.proximaAbertura ? "Você pode ver o cardápio e agendar seu pedido para a próxima abertura." : "No momento não estamos recebendo pedidos."}
            />
          ) : null}

          {t.mensagemBoasVindas?.trim() && (
            <div className="mt-5 flex items-start gap-3 rounded-[var(--radius)] bg-[var(--brand-soft)] p-4 lg:mt-6">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p className="text-sm leading-relaxed text-pretty whitespace-pre-line text-foreground">{t.mensagemBoasVindas}</p>
            </div>
          )}

          {t.mostrarBusca && <SearchBox id="busca-mobile" value={search} onChange={setSearch} className="mt-5 lg:hidden" />}

          {tabs.length > 0 && <CategoryTabs categories={tabs} active={active} onSelect={select} className="mt-4 top-0 lg:top-16" />}

          {q && (
            <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
              {resultCount} {resultCount === 1 ? "resultado" : "resultados"} para <strong className="text-foreground">“{search.trim()}”</strong>
            </p>
          )}

          {!q && restaurant.tema.mostrarDestaques && <FeaturedCarousel products={destaques} onOpen={openProduct} />}

          {sections.length === 0 && (
            <div className="flex flex-col items-center py-20 text-center">
              <div className="mb-4 grid size-16 place-items-center rounded-full bg-muted">
                <SearchX className="size-7 text-muted-foreground" aria-hidden />
              </div>
              <p className="font-semibold">{q ? "Nada encontrado" : "Cardápio em preparação"}</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">{q ? "Tente buscar por outro nome ou ingrediente." : "Em breve os produtos aparecerão aqui."}</p>
            </div>
          )}

          {sections.map((s) => (
            <section key={s.id} id={sectionId(s.id)} data-cat={s.id} aria-labelledby={`${sectionId(s.id)}-t`} className="scroll-mt-[72px] pt-8 lg:scroll-mt-[136px]">
              <h2 id={`${sectionId(s.id)}-t`} className={cn("mb-3.5 flex items-center gap-2.5 text-lg font-bold tracking-tight sm:text-xl", HEADING)}>
                {t.mostrarIconesCategoria && (
                  <span className="grid size-8 place-items-center rounded-full bg-[var(--brand-soft)] text-primary">
                    <CategoryIcon name={s.icone} className="size-4" />
                  </span>
                )}
                {s.nome}
                <span className="text-sm font-normal text-muted-foreground tabular">{s.items.length}</span>
              </h2>
              <div className={cn("grid gap-3", grid ? "grid-cols-2 sm:grid-cols-3 sm:gap-4" : "sm:grid-cols-2 sm:gap-4")}>
                {s.items.map((p) =>
                  grid ? <ProductGridCard key={p.id} product={p} onOpen={openProduct} term={search} /> : <ProductListCard key={p.id} product={p} onOpen={openProduct} term={search} />,
                )}
              </div>
            </section>
          ))}

          <MenuFooter restaurant={restaurant} />
        </main>

        <aside className="hidden lg:block" aria-label="Seu pedido">
          <div className="sticky top-24 mt-6 flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-[calc(var(--radius)*1.2)] border bg-card shadow-[0_8px_30px_-16px_rgba(0,0,0,0.25)]">
            <div className="border-b px-5 pt-5 pb-4">
              <h2 className={cn("text-lg font-bold", HEADING)}>Seu pedido</h2>
              <p className="text-xs text-muted-foreground">{restaurant.nome}</p>
            </div>
            <CartPanel restaurant={restaurant} zones={zones} availability={availability} onCheckout={goCheckout} variant="sidebar" />
          </div>
        </aside>
      </div>

      <CartBar restaurantId={restaurant.id} onOpen={() => setCartOpen(true)} />
      <CartSheet open={cartOpen} onOpenChange={setCartOpen} restaurant={restaurant} zones={zones} availability={availability} onCheckout={goCheckout} />
      <ProductDialog product={product} restaurantId={restaurant.id} preview={preview} onClose={() => setOpenId(null)} />
    </ThemeScope>
  );
}

function Notice({ icon: Icon, title, text }: { icon: typeof CalendarClock; title: string; text: string }) {
  return (
    <div className="mt-5 flex gap-3 rounded-[var(--radius)] border bg-card p-4 shadow-sm lg:mt-6" role="status">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--brand-soft)] text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function MenuFooter({ restaurant }: { restaurant: MenuData["restaurant"] }) {
  const t = useTemaUI();
  return (
    <footer className="mt-14 border-t pt-8 text-sm text-muted-foreground">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <p className={cn("font-semibold text-foreground", HEADING)}>{restaurant.nome}</p>
          <p className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {enderecoLinha(restaurant.endereco)} · {restaurant.endereco.cidade}/{restaurant.endereco.uf}
          </p>
          <p>{horarioHoje(restaurant.horarios)}</p>
          {t.rodapeTexto?.trim() && <p className="max-w-md pt-1 text-pretty whitespace-pre-line">{t.rodapeTexto}</p>}
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
        {restaurant.whatsapp && (
          <a
            href={whatsappLink(restaurant.whatsapp, `Olá, ${restaurant.nome}!`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-2 self-start rounded-full border px-4 font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <MessageCircle className="size-4" aria-hidden /> WhatsApp
          </a>
        )}
          <RedesSociais redes={t.redes} />
        </div>
      </div>
      <p className="mt-8 text-center text-xs">
        Cardápio por <span className="font-semibold text-foreground">Cardápio Pro</span>
      </p>
    </footer>
  );
}
