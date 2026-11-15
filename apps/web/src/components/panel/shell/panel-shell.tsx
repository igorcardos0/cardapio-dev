"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, CircleUser, ExternalLink, Lock, LogOut, Menu, ShieldAlert, X } from "lucide-react";
import { temRecurso } from "@cardapio/shared/plans";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RestaurantLogo } from "@/components/shared/kit";
import { playBeep } from "@/components/shared/live-orders";
import { PlanBadge } from "@/components/shared/plan";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useAuth } from "@/lib/store/auth";
import { useQuery } from "@/lib/services/use-query";
import { listOrders } from "@/lib/services/orders";
import { updateRestaurant } from "@/lib/services/restaurants";
import { getOpenStatus } from "@/lib/restaurant-status";
import { iniciais, moeda, relativo } from "@/lib/format";
import type { Order, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, isActive } from "./nav";
import { onboardingStatus } from "./onboarding";
import { OnboardingBar } from "./onboarding-bar";
import { AutoPrint } from "@/hooks/use-auto-print";

const NEW_STATUSES = ["novo", "aguardando_pagamento"] as const;

export function PanelShell({ children }: { children: React.ReactNode }) {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const session = useAuth((s) => s.session);
  const stopImpersonating = useAuth((s) => s.stopImpersonating);
  const router = useRouter();
  const pathname = usePathname() ?? "/painel";
  const [mobileOpen, setMobileOpen] = useState(false);

  // pedidos novos/abertos (badge, sino e alerta sonoro)
  const { data: novos } = useQuery(() => listOrders({ restaurantId, status: [...NEW_STATUSES] }), [restaurantId], { enabled: !!restaurantId });
  useNewOrderAlerts(novos, (id) => router.push(`/painel/pedidos?id=${id}`));
  const novosCount = novos?.filter((o) => o.status === "novo").length ?? 0;

  const exitImpersonation = () => {
    stopImpersonating();
    router.push("/admin/restaurantes");
  };

  const sidebar = (
    <SidebarContent
      restaurant={restaurant}
      pathname={pathname}
      novosCount={novosCount}
      onNavigate={() => setMobileOpen(false)}
    />
  );

  return (
    <div className="min-h-screen bg-muted/40">
      {session?.impersonando && (
        <div className="sticky top-0 z-40 flex items-center justify-center gap-3 bg-zinc-900 px-4 py-2 text-sm text-white">
          <ShieldAlert className="size-4 text-amber-400" aria-hidden />
          <span className="truncate">
            Você está vendo como <strong>{restaurant?.nome ?? "restaurante"}</strong>
          </span>
          <span aria-hidden>·</span>
          <button type="button" onClick={exitImpersonation} className="rounded font-semibold text-amber-300 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none">
            Sair
          </button>
        </div>
      )}

      {/* sidebar fixa (desktop) */}
      <aside className={cn("fixed bottom-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex", session?.impersonando ? "top-9" : "top-0")}>
        {sidebar}
      </aside>

      {/* sidebar em Sheet (mobile/tablet) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu do painel</SheetTitle>
          <Button variant="ghost" size="icon-sm" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} className="absolute top-4 right-3 z-10 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white">
            <X />
          </Button>
          {sidebar}
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className={cn("sticky z-20 flex h-16 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur sm:px-6", session?.impersonando ? "top-9" : "top-0")}>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            {restaurant && <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={28} />}
            <span className="truncate text-sm font-semibold">{restaurant?.nome}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {restaurant && restaurant.onboarding?.publicado === false && pathname !== "/painel/publicar" && (
              <Button size="sm" variant="secondary" className="hidden gap-1.5 md:inline-flex" nativeButton={false} render={<Link href="/painel/publicar" />}>
                <span className="size-2 rounded-full bg-amber-500" aria-hidden /> Não publicado · Publicar
              </Button>
            )}
            {restaurant && (
              <Button variant="outline" size="sm" className="hidden sm:inline-flex" nativeButton={false} render={<a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" />}>
                <ExternalLink /> Ver cardápio
              </Button>
            )}
            <NotificationsBell orders={novos} />
            <ProfileMenu restaurant={restaurant} nome={session?.nome ?? ""} />
          </div>
        </header>
        <Suspense fallback={null}>
          <OnboardingBar restaurant={restaurant} className={cn("sticky z-[19]", session?.impersonando ? "top-[6.25rem]" : "top-16")} />
        </Suspense>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        {/* impressão automática pelo navegador em qualquer página do painel (1 impressão por pedido) */}
        <AutoPrint />
      </div>
    </div>
  );
}

/** toast + bipe quando aparece um pedido novo (cliente real ou simulado pela API — chega via SSE) */
function useNewOrderAlerts(orders: Order[] | undefined, onOpen: (id: string) => void) {
  const seen = useRef<Set<string> | null>(null);
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current = onOpen;
  });
  useEffect(() => {
    if (!orders) return;
    if (!seen.current) {
      seen.current = new Set(orders.map((o) => o.id));
      return;
    }
    const fresh = orders.filter((o) => !seen.current!.has(o.id));
    for (const o of orders) seen.current.add(o.id);
    const recent = fresh.filter((o) => Date.now() - new Date(o.criadoEm).getTime() < 10 * 60_000);
    if (!recent.length) return;
    playBeep();
    for (const o of recent.slice(0, 3)) {
      toast.success(o.status === "aguardando_pagamento" ? `Pedido #${o.numero} aguardando Pix` : `Novo pedido #${o.numero}`, {
        description: `${o.cliente.nome} · ${moeda(o.total)} · ${o.itens.length} ${o.itens.length > 1 ? "itens" : "item"}`,
        action: { label: "Ver", onClick: () => onOpenRef.current(o.id) },
      });
    }
  }, [orders]);
}

function SidebarContent({ restaurant, pathname, novosCount, onNavigate }: { restaurant?: Restaurant; pathname: string; novosCount: number; onNavigate: () => void }) {
  const ob = restaurant ? onboardingStatus(restaurant) : undefined;
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        {restaurant ? (
          <>
            <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={40} className="ring-2 ring-white/10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{restaurant.nome}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">cardapio.pro/{restaurant.slug}</p>
            </div>
          </>
        ) : (
          <>
            <Skeleton className="size-10 rounded-full bg-sidebar-accent" />
            <Skeleton className="h-4 w-32 bg-sidebar-accent" />
          </>
        )}
      </div>

      {restaurant && <StoreStatus restaurant={restaurant} />}

      <nav aria-label="Painel" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((g) => (
          <div key={g.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-sidebar-foreground/40 uppercase">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const active = isActive(pathname, it.href);
                const locked = !!it.recurso && !!restaurant && !temRecurso(restaurant.plano, it.recurso);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                        active ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white",
                      )}
                    >
                      <it.icon className={cn("size-4 shrink-0", active ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground")} aria-hidden />
                      <span className="flex-1 truncate">{it.label}</span>
                      {locked && <Lock className="size-3.5 shrink-0 text-sidebar-foreground/40" aria-label="Fora do seu plano" />}
                      {it.badge === "onboarding" && ob && !ob.publicado && (
                        <span className="rounded-full bg-amber-400/15 px-1.5 text-[11px] leading-5 font-bold text-amber-300 tabular" aria-label={`${ob.feitas} de ${ob.total} etapas concluídas`}>
                          {ob.feitas}/{ob.total}
                        </span>
                      )}
                      {it.badge === "pedidos" && novosCount > 0 && (
                        <span className="min-w-5 rounded-full bg-sidebar-primary px-1.5 text-center text-[11px] leading-5 font-bold text-white tabular" aria-label={`${novosCount} pedidos novos`}>
                          {novosCount}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <Link
        href="/painel/plano"
        onClick={onNavigate}
        className="flex items-center justify-between gap-2 border-t border-sidebar-border px-5 py-4 text-xs text-sidebar-foreground/50 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <span>Cardápio Pro · seu plano</span>
        {restaurant ? <PlanBadge plano={restaurant.plano} /> : <Skeleton className="h-5 w-20 bg-sidebar-accent" />}
      </Link>
    </div>
  );
}

function StoreStatus({ restaurant }: { restaurant: Restaurant }) {
  const [saving, setSaving] = useState(false);
  const pausado = restaurant.pedidosPausados;
  const open = getOpenStatus(restaurant);
  const online = !pausado && open.aberto;

  const toggle = async (receber: boolean) => {
    setSaving(true);
    try {
      await updateRestaurant(restaurant.id, { pedidosPausados: !receber });
      toast.success(receber ? "Recebendo pedidos novamente" : "Pedidos pausados", { description: receber ? undefined : "Clientes verão a loja como pausada." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="relative flex size-2.5">
              {online && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" aria-hidden />}
              <span className={cn("relative inline-flex size-2.5 rounded-full", online ? "bg-emerald-400" : pausado ? "bg-amber-400" : "bg-zinc-500")} aria-hidden />
            </span>
            {pausado ? "Pausado" : open.aberto ? "Online" : "Fechado"}
          </p>
          <p className="mt-0.5 truncate text-xs text-sidebar-foreground/60">{pausado ? "Pedidos pausados" : open.aberto ? "Recebendo pedidos" : open.label}</p>
        </div>
        <Switch checked={!pausado} disabled={saving} onCheckedChange={(v) => void toggle(v)} aria-label={pausado ? "Retomar recebimento de pedidos" : "Pausar recebimento de pedidos"} />
      </div>
    </div>
  );
}

function NotificationsBell({ orders }: { orders?: Order[] }) {
  const [open, setOpen] = useState(false);
  const list = (orders ?? []).slice(0, 8);
  const count = orders?.length ?? 0;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className="relative" aria-label={count ? `Notificações: ${count} pedidos aguardando` : "Notificações"} />}>
        <Bell className="size-5" />
        {count > 0 && (
          <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-bold text-primary-foreground tabular" aria-hidden>
            {count > 9 ? "9+" : count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Pedidos aguardando</p>
          <span className="text-xs text-muted-foreground">{count} no total</span>
        </div>
        {list.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum pedido novo por enquanto.</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {list.map((o) => (
              <li key={o.id}>
                <Link href={`/painel/pedidos?id=${o.id}`} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:bg-muted">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand tabular">#{o.numero}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{o.cliente.nome}</span>
                      <span className="text-sm font-semibold tabular">{moeda(o.total)}</span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <OrderStatusBadge status={o.status} />
                      <span className="text-xs text-muted-foreground">{relativo(o.criadoEm)}</span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t p-2">
          <Button variant="ghost" size="sm" className="w-full" nativeButton={false} render={<Link href="/painel/pedidos" onClick={() => setOpen(false)} />}>
            Ver todos os pedidos
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu({ restaurant, nome }: { restaurant?: Restaurant; nome: string }) {
  const router = useRouter();
  const logout = useAuth((s) => s.logout);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="rounded-full" aria-label="Menu do perfil" />}>
        <span className="flex size-8 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">{iniciais(nome || "?")}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate text-sm font-medium text-foreground">{nome}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">{restaurant?.nome}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {restaurant && (
          <DropdownMenuItem onClick={() => window.open(`/${restaurant.slug}`, "_blank", "noopener")}>
            <ExternalLink /> Ver cardápio
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => router.push("/painel/conta")}>
          <CircleUser /> Minha conta
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/painel/configuracoes")}>Configurações da loja</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            logout();
            router.replace("/login");
          }}
        >
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
