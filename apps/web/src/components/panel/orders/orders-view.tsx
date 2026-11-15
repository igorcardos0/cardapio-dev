"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { startOfDay, subDays } from "date-fns";
import { Columns3, Keyboard, List, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EmptyState, PageHeader } from "@/components/shared/kit";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { listOrders, METODO_LABEL, TIPO_LABEL } from "@/lib/services/orders";
import { listPayments } from "@/lib/services/payments";
import { useQuery } from "@/lib/services/use-query";
import type { MetodoPagamento, Order, StatusPagamento, TipoPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useMediaQuery, useNow } from "../common/hooks";
import { OrderDetail } from "./order-detail";
import { OrderList } from "./order-list";
import { OrdersKanban } from "./orders-kanban";
import { inTab, matchesFilters, OPEN_STATUSES, ORDER_TABS, PERIOD_OPTIONS, type OrderFilters, type OrdersPeriod, type OrdersTab, type OrdersView as ViewMode } from "./order-utils";

const VIEW_KEY = "cardapio-painel-pedidos-view";

function readStoredView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === "kanban" ? "kanban" : "lista";
  } catch {
    return "lista";
  }
}

export function OrdersView() {
  const { restaurantId } = useCurrentRestaurant();
  const searchParams = useSearchParams();
  const urlId = searchParams.get("id");
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const now = useNow(5_000);

  const [tab, setTab] = useState<OrdersTab>("todos");
  const [period, setPeriod] = useState<OrdersPeriod>("hoje");
  const [filters, setFilters] = useState<OrderFilters>({ search: "", tipo: "todos", metodo: "todos" });
  const [view, setView] = useState<ViewMode>(readStoredView);
  const [selectedId, setSelectedId] = useState<string | null>(urlId);
  const [prevUrlId, setPrevUrlId] = useState(urlId);
  if (urlId !== prevUrlId) {
    setPrevUrlId(urlId);
    if (urlId) setSelectedId(urlId);
  }

  const { data, loading } = useQuery(
    async () => {
      const today = startOfDay(new Date());
      const from = period === "hoje" ? today : subDays(today, period === "7d" ? 6 : 29);
      const [inPeriod, open] = await Promise.all([listOrders({ restaurantId, from }), listOrders({ restaurantId, status: OPEN_STATUSES })]);
      const map = new Map<string, Order>();
      for (const o of [...inPeriod, ...open]) map.set(o.id, o);
      const orders = [...map.values()].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      const oldest = orders.length ? new Date(orders[orders.length - 1]!.criadoEm) : from;
      const pays = await listPayments({ restaurantId, from: oldest < from ? oldest : from });
      const payStatus: Record<string, StatusPagamento> = {};
      for (const p of pays) payStatus[p.orderId] = p.status;
      return { orders, payStatus };
    },
    [restaurantId, period],
    { enabled: !!restaurantId },
  );

  const filtered = useMemo(() => (data?.orders ?? []).filter((o) => matchesFilters(o, filters)), [data, filters]);
  const counts = useMemo(() => Object.fromEntries(ORDER_TABS.map((t) => [t.value, filtered.filter((o) => inTab(o, t.value)).length])) as Record<OrdersTab, number>, [filtered]);
  const tabOrders = useMemo(() => filtered.filter((o) => inTab(o, tab)), [filtered, tab]);

  const select = (id: string | null) => {
    setSelectedId(id);
    try {
      const url = id ? `${window.location.pathname}?id=${id}` : window.location.pathname;
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* noop */
    }
  };

  const changeView = (v: ViewMode) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* noop */
    }
  };

  const hasFilters = filters.search || filters.tipo !== "todos" || filters.metodo !== "todos";
  const showSideDetail = view === "lista" && isDesktop;
  const sheetOpen = !!selectedId && !showSideDetail;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pedidos"
        description="Aceite, acompanhe e finalize os pedidos. Novos pedidos chegam com aviso sonoro."
        actions={
          <ToggleGroup
            value={[view]}
            onValueChange={(v: string[]) => v[0] && changeView(v[0] as ViewMode)}
            variant="outline"
            aria-label="Modo de visualização"
            className="bg-card"
          >
            <ToggleGroupItem value="lista" aria-label="Lista com detalhe">
              <List /> <span className="hidden sm:inline">Lista</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="kanban" aria-label="Kanban">
              <Columns3 /> <span className="hidden sm:inline">Kanban</span>
            </ToggleGroupItem>
          </ToggleGroup>
        }
      />

      {/* filtros */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Buscar por número, cliente, telefone ou endereço"
            aria-label="Buscar pedidos"
            className="h-10 bg-card pr-9 pl-9"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setFilters((f) => ({ ...f, search: "" }))}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 lg:flex">
          <Select value={period} onValueChange={(v) => v && setPeriod(v as OrdersPeriod)}>
            <SelectTrigger className="h-10 w-full bg-card lg:w-44" aria-label="Período">
              <SelectValue>{(v: OrdersPeriod) => PERIOD_OPTIONS.find((p) => p.value === v)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.tipo} onValueChange={(v) => v && setFilters((f) => ({ ...f, tipo: v as TipoPedido | "todos" }))}>
            <SelectTrigger className="h-10 w-full bg-card lg:w-36" aria-label="Tipo de pedido">
              <SelectValue>{(v: TipoPedido | "todos") => (v === "todos" ? "Todos os tipos" : TIPO_LABEL[v])}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os tipos</SelectItem>
              {(Object.keys(TIPO_LABEL) as TipoPedido[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {TIPO_LABEL[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.metodo} onValueChange={(v) => v && setFilters((f) => ({ ...f, metodo: v as MetodoPagamento | "todos" }))}>
            <SelectTrigger className="h-10 w-full bg-card lg:w-44" aria-label="Forma de pagamento">
              <SelectValue>{(v: MetodoPagamento | "todos") => (v === "todos" ? "Todos pagamentos" : METODO_LABEL[v])}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos pagamentos</SelectItem>
              {(Object.keys(METODO_LABEL) as MetodoPagamento[]).map((m) => (
                <SelectItem key={m} value={m}>
                  {METODO_LABEL[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {view === "lista" ? (
        <>
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Tabs value={tab} onValueChange={(v) => setTab(v as OrdersTab)}>
              <TabsList variant="line" className="h-auto gap-1">
                {ORDER_TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value} className="h-9 flex-none px-3 data-active:text-foreground">
                    {t.label}
                    <span
                      className={cn(
                        "ml-1 rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular",
                        t.value === "novos" && counts.novos > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {counts[t.value] ?? 0}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className={cn("grid gap-5", showSideDetail && "grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]")}>
            <section aria-label="Lista de pedidos" className="overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto">
              {loading ? (
                <ListSkeleton />
              ) : (
                <OrderList
                  key={`${tab}|${period}|${filters.search}|${filters.tipo}|${filters.metodo}`}
                  orders={tabOrders}
                  selectedId={selectedId}
                  onSelect={select}
                  payStatus={data?.payStatus ?? {}}
                  now={now}
                  groupAwaiting={tab === "novos"}
                />
              )}
            </section>

            {showSideDetail && (
              <section aria-label="Detalhe do pedido" className="sticky top-24 max-h-[calc(100vh-7rem)] self-start overflow-y-auto rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                {selectedId ? (
                  <OrderDetail key={selectedId} orderId={selectedId} onClose={() => select(null)} />
                ) : (
                  <EmptyState
                    icon={Keyboard}
                    title="Selecione um pedido"
                    description="Clique em um pedido da lista ou use ↑ e ↓ para navegar e Enter para abrir."
                    className="py-24"
                  />
                )}
              </section>
            )}
          </div>
          {hasFilters && !loading && (
            <p className="text-center text-xs text-muted-foreground">
              Mostrando {filtered.length} de {data?.orders.length ?? 0} pedidos com os filtros aplicados.
            </p>
          )}
        </>
      ) : loading ? (
        <div className="grid gap-3 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      ) : (
        <OrdersKanban orders={filtered} payStatus={data?.payStatus ?? {}} now={now} onOpen={select} />
      )}

      <Sheet open={sheetOpen} onOpenChange={(o) => !o && select(null)}>
        <SheetContent side="right" showCloseButton={false} className="w-full overflow-y-auto p-0 sm:max-w-xl data-[side=right]:sm:max-w-xl">
          <SheetTitle className="sr-only">Detalhe do pedido</SheetTitle>
          {selectedId && sheetOpen && <OrderDetail key={selectedId} orderId={selectedId} onClose={() => select(null)} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex gap-3 p-4">
          <Skeleton className="size-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-5 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
