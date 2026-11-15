"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BadgeDollarSign, Ban, CalendarClock, FileText, Hourglass, RotateCcw, TrendingDown, TrendingUp, Users } from "lucide-react";
import { getSubscriptionsOverview } from "@/lib/services/analytics";
import { useQuery } from "@/lib/services/use-query";
import { data as fmtData, moeda, numero, percentual, relativo } from "@/lib/format";
import type { PlanoId, StatusAssinatura } from "@/lib/types";
import { PLANOS, PLANOS_ORDEM, PLANO_ICON, PlanBadge, planoNome, usePlanPrices } from "@/components/shared/plan";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BarMeter, EmptyState, KpiCard, PageHeader, Panel, RestaurantLogo } from "@/components/shared/kit";
import { axisProps, chartTooltip, eixoMoeda, FilterSelect, STATUS_ASSINATURA_LABEL, SubscriptionStatusBadge, TableSkeleton, TODOS } from "@/components/admin/common";
import { InvoicesTable, SubscriptionActions } from "@/components/admin/restaurant-detail";
import { StatusDialog } from "@/components/admin/restaurant-actions";

type Sub = Awaited<ReturnType<typeof getSubscriptionsOverview>>["assinaturas"][number];

export default function AdminSubscriptionsPage() {
  const { data, loading } = useQuery(() => getSubscriptionsOverview(), []);
  const [status, setStatus] = useState<StatusAssinatura | typeof TODOS>(TODOS);
  const [plano, setPlano] = useState<PlanoId | typeof TODOS>(TODOS);
  const { precos } = usePlanPrices();
  // MRR por plano (assinaturas pagantes: ativas + inadimplentes)
  const porPlano = useMemo(() => {
    const subs = data?.assinaturas ?? [];
    return PLANOS_ORDEM.map((p) => {
      const doPlano = subs.filter((s) => s.plano === p);
      const pagantes = doPlano.filter((s) => s.status === "ativa" || s.status === "inadimplente");
      return { plano: p, total: doPlano.length, pagantes: pagantes.length, trials: doPlano.filter((s) => s.status === "trial").length, mrr: pagantes.reduce((t, s) => t + s.valor, 0) };
    });
  }, [data]);
  const maxMrr = Math.max(1, ...porPlano.map((p) => p.mrr));
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [suspend, setSuspend] = useState<Sub | null>(null);
  const rows = useMemo(
    () =>
      (data?.assinaturas ?? [])
        .filter((s) => (status === TODOS || s.status === status) && (plano === TODOS || s.plano === plano))
        .sort((a, b) => {
          const order: Record<StatusAssinatura, number> = { inadimplente: 0, trial: 1, ativa: 2, cancelada: 3 };
          return order[a.status] - order[b.status] || a.proximoVencimento.localeCompare(b.proximoVencimento);
        }),
    [data, status, plano],
  );
  const sel = data?.assinaturas.find((s) => s.restaurantId === sheetId);

  return (
    <>
      <PageHeader title="Assinaturas" description="Receita recorrente da plataforma por plano: Básico, Profissional e Premium" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="MRR" icon={BadgeDollarSign} loading={loading} value={data ? moeda(data.mrr) : "—"} />
        <KpiCard label="ARR" icon={TrendingUp} loading={loading} value={data ? moeda(data.arr) : "—"} />
        <KpiCard label="Pagantes" icon={Users} loading={loading} value={data ? numero(data.pagantes) : "—"} />
        <KpiCard label="Em trial" icon={Hourglass} loading={loading} value={data ? numero(data.trials) : "—"} />
        <KpiCard label="Inadimplentes" icon={AlertTriangle} loading={loading} value={data ? numero(data.inadimplentes) : "—"} hint={data && `${moeda(data.valorEmAberto)} em aberto`} />
        <KpiCard label="Churn do mês" icon={TrendingDown} loading={loading} value={data ? percentual(data.churnMes) : "—"} />
      </div>

      <Panel title="MRR por plano" description="Assinaturas pagantes (ativas e inadimplentes) × preço vigente de cada plano" className="mt-4 lg:mt-6">
        {loading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {porPlano.map((p) => {
              const Icon = PLANO_ICON[p.plano];
              return (
                <div key={p.plano} className="rounded-xl border p-4">
                  <div className="flex items-center gap-2">
                    <Icon className="size-4 text-brand" aria-hidden />
                    <p className="font-semibold">{PLANOS[p.plano].nome}</p>
                    <span className="ml-auto text-xs text-muted-foreground tabular">{moeda(precos[p.plano])}/mês</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold tracking-tight tabular">{moeda(p.mrr)}</p>
                  <BarMeter value={p.mrr} max={maxMrr} className="mt-2" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {numero(p.pagantes)} pagante(s) · {numero(p.trials)} em trial · {data.mrr ? percentual(p.mrr / data.mrr) : "0%"} do MRR
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel title="Previsão de MRR" description="Próximos 6 meses (trials convertendo + novos clientes)" className="mt-4 lg:mt-6">
        {loading || !data ? (
          <Skeleton className="h-56 w-full" />
        ) : (
          <div className="h-56" role="img" aria-label="Gráfico de previsão de MRR para os próximos 6 meses">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.previsao} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mrr-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="mes" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={eixoMoeda} width={56} />
                <Tooltip {...chartTooltip} formatter={(v) => [moeda(Number(v)), "MRR previsto"]} />
                <Area type="monotone" dataKey="mrr" stroke="var(--chart-1)" strokeWidth={2} fill="url(#mrr-grad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel
        title="Assinaturas por restaurante"
        className="mt-4 lg:mt-6"
        bodyClassName="p-0"
        actions={
          <div className="flex flex-wrap gap-2">
            <FilterSelect value={plano} onChange={setPlano} allLabel="Todos os planos" ariaLabel="Filtrar por plano" options={PLANOS_ORDEM.map((p) => ({ value: p, label: PLANOS[p].nome }))} />
            <FilterSelect
              value={status}
              onChange={setStatus}
              allLabel="Todos os status"
              ariaLabel="Filtrar por status da assinatura"
              options={(Object.keys(STATUS_ASSINATURA_LABEL) as StatusAssinatura[]).map((s) => ({ value: s, label: STATUS_ASSINATURA_LABEL[s] }))}
            />
          </div>
        }
      >
        {loading ? (
          <TableSkeleton rows={6} />
        ) : !rows.length ? (
          <EmptyState icon={FileText} title="Nenhuma assinatura" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Restaurante</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Próximo vencimento</TableHead>
                <TableHead>Faturas</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => {
                const abertas = s.faturas.filter((f) => f.status !== "paga");
                const atrasadas = s.faturas.filter((f) => f.status === "atrasada");
                return (
                  <TableRow key={s.restaurantId} className={s.status === "inadimplente" ? "bg-amber-50/50 dark:bg-amber-500/5" : undefined}>
                    <TableCell className="pl-4 sm:pl-5">
                      {s.restaurant ? (
                        <Link href={`/admin/restaurantes/${s.restaurantId}`} className="flex items-center gap-2.5 rounded-lg font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                          <RestaurantLogo src={s.restaurant.logoUrl} nome={s.restaurant.nome} size={28} className="ring-1 ring-border" />
                          {s.restaurant.nome}
                        </Link>
                      ) : (
                        s.restaurantId
                      )}
                    </TableCell>
                    <TableCell>
                      <PlanBadge plano={s.plano} />
                    </TableCell>
                    <TableCell>
                      <SubscriptionStatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="text-right tabular">{moeda(s.valor)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="flex items-center gap-1.5 tabular">
                        <CalendarClock className="size-3.5 text-muted-foreground" aria-hidden />
                        {fmtData(s.proximoVencimento)}
                      </span>
                      <span className="text-xs text-muted-foreground">{s.trialAte ? `trial até ${fmtData(s.trialAte)}` : relativo(s.proximoVencimento)}</span>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => setSheetId(s.restaurantId)} aria-label={`Ver faturas de ${s.restaurant?.nome ?? ""}`}>
                        <FileText /> {s.faturas.length}
                        {abertas.length > 0 && <span className={atrasadas.length ? "text-rose-600" : "text-sky-600"}>· {abertas.length} em aberto</span>}
                      </Button>
                    </TableCell>
                    <TableCell className="pr-4 sm:pr-5">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setSheetId(s.restaurantId)}>
                          Gerenciar
                        </Button>
                        {s.restaurant && (
                          <Button
                            variant={s.restaurant.status === "suspenso" ? "outline" : "destructive"}
                            size="sm"
                            onClick={() => setSuspend(s)}
                            aria-label={s.restaurant.status === "suspenso" ? `Reativar ${s.restaurant.nome}` : `Suspender ${s.restaurant.nome}`}
                          >
                            {s.restaurant.status === "suspenso" ? <RotateCcw /> : <Ban />}
                            <span className="hidden md:inline">{s.restaurant.status === "suspenso" ? "Reativar" : "Suspender"}</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Sheet open={!!sel} onOpenChange={(o) => !o && setSheetId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:sm:max-w-xl">
          {sel && (
            <>
              <SheetHeader className="pr-12">
                <SheetTitle className="text-lg font-semibold">Assinatura · {sel.restaurant?.nome}</SheetTitle>
                <SheetDescription>
                  {planoNome(sel.plano)} · {moeda(sel.valor)}/mês · próximo vencimento {fmtData(sel.proximoVencimento)}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6">
                <div className="flex items-center gap-2">
                  <SubscriptionStatusBadge status={sel.status} />
                  {sel.trialAte && <span className="text-xs text-muted-foreground">trial até {fmtData(sel.trialAte)}</span>}
                </div>
                <SubscriptionActions restaurantId={sel.restaurantId} nome={sel.restaurant?.nome ?? ""} status={sel.status} emAberto={sel.faturas.filter((f) => f.status !== "paga").length} />
                <div className="rounded-xl border">
                  <InvoicesTable faturas={sel.faturas} />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {suspend?.restaurant && <StatusDialog restaurant={suspend.restaurant} open={!!suspend} onOpenChange={(o) => !o && setSuspend(null)} />}
    </>
  );
}
