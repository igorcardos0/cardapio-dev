"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Bike, ChefHat, ClipboardList, DollarSign, Receipt, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, KpiCard, PageHeader, Panel } from "@/components/shared/kit";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { getRestaurantDashboard } from "@/lib/services/analytics";
import { TIPO_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { hora, moeda, numero } from "@/lib/format";

export function DashboardView() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const { data, loading } = useQuery(() => getRestaurantDashboard(restaurantId!), [restaurantId], { enabled: !!restaurantId });

  const chart = useMemo(() => {
    if (!data) return [];
    const used = data.porHora.map((p, i) => (p.hoje || p.ontem ? i : -1)).filter((i) => i >= 0);
    const ini = used.length ? Math.max(0, Math.min(...used) - 1) : 10;
    const fim = used.length ? Math.min(23, Math.max(...used) + 1) : 23;
    return data.porHora.slice(ini, fim + 1);
  }, [data]);

  const h = data?.hoje;
  const firstName = restaurant?.dono.nome.split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? `Olá, ${firstName}` : "Dashboard"}
        description="Resumo do dia em tempo real. Os números se atualizam sozinhos a cada novo pedido."
        actions={
          <Button nativeButton={false} render={<Link href="/painel/pedidos" />}>
            <ClipboardList /> Abrir pedidos
            {h && h.novos + h.aguardandoPagamento > 0 && (
              <span className="ml-1 rounded-full bg-primary-foreground/20 px-1.5 text-xs font-bold tabular">{h.novos + h.aguardandoPagamento}</span>
            )}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <KpiCard label="Pedidos hoje" icon={ShoppingBag} loading={loading} value={numero(h?.pedidos ?? 0)} hint={data && `ontem até agora: ${numero(data.ontem.pedidos)}`} />
        <KpiCard label="Em preparo" icon={ChefHat} loading={loading} value={numero(h?.emPreparo ?? 0)} hint={h && `${numero(h.novos)} novos aguardando`} />
        <KpiCard label="Em entrega" icon={Bike} loading={loading} value={numero(h?.emEntrega ?? 0)} hint={h && `${numero(h.prontos)} prontos para sair`} />
        <KpiCard
          label="Faturamento do dia"
          icon={DollarSign}
          loading={loading}
          value={moeda(h?.faturamento ?? 0)}
          delta={data && data.ontem.faturamento ? data.variacaoFaturamento : undefined}
          hint="vs ontem no mesmo horário"
          className="col-span-2 lg:col-span-1"
        />
        <KpiCard label="Ticket médio" icon={Receipt} loading={loading} value={moeda(h?.ticketMedio ?? 0)} hint={data && `ontem: ${moeda(data.ontem.ticketMedio)}`} className="col-span-2 sm:col-span-1 lg:col-span-1" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Pedidos por hora" description="Hoje comparado com ontem">
          {loading ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <div className="h-72 w-full" role="img" aria-label="Gráfico de pedidos por hora, hoje e ontem">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="hora" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--popover)", fontSize: 12 }}
                    formatter={(v, name) => [`${v} pedidos`, name === "hoje" ? "Hoje" : "Ontem"]}
                  />
                  <Legend iconType="circle" iconSize={8} formatter={(v: string) => <span className="text-xs text-muted-foreground">{v === "hoje" ? "Hoje" : "Ontem"}</span>} />
                  <Bar dataKey="ontem" fill="#d4d4d8" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="hoje" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Mais vendidos" description="Últimos 30 dias" bodyClassName="p-0">
          {loading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data?.maisVendidos.length ? (
            <EmptyState icon={UtensilsCrossed} title="Sem vendas ainda" description="Os produtos campeões aparecem aqui." />
          ) : (
            <ol className="divide-y">
              {data.maisVendidos.map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="w-4 text-sm font-semibold text-muted-foreground tabular">{i + 1}</span>
                  {p.imagemUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imagemUrl} alt="" className="size-11 shrink-0 rounded-xl object-cover" loading="lazy" />
                  ) : (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <UtensilsCrossed className="size-4 text-muted-foreground" aria-hidden />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.nome}</p>
                    <p className="text-xs text-muted-foreground">{numero(p.quantidade)} vendidos</p>
                  </div>
                  <span className="text-sm font-semibold tabular">{moeda(p.receita)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel
        title="Últimos pedidos"
        description="Pedidos de hoje"
        bodyClassName="p-0"
        actions={
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/painel/pedidos" />}>
            Ver todos <ArrowRight />
          </Button>
        }
      >
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data?.ultimos.length ? (
          <EmptyState icon={ClipboardList} title="Nenhum pedido hoje" description="Assim que um cliente pedir, ele aparece aqui." />
        ) : (
          <ul className="divide-y">
            {data.ultimos.map((o) => (
              <li key={o.id}>
                <Link href={`/painel/pedidos?id=${o.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted sm:px-5">
                  <span className="w-14 shrink-0 text-sm font-semibold tabular">#{o.numero}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{o.cliente.nome}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {hora(o.criadoEm)} · {TIPO_LABEL[o.tipo]} · {o.itens.reduce((s, it) => s + it.quantidade, 0)} itens
                    </p>
                  </div>
                  <OrderStatusBadge status={o.status} className="hidden sm:inline-flex" />
                  <span className="w-24 text-right text-sm font-semibold tabular">{moeda(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
