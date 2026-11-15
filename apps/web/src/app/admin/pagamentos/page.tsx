"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CircleCheck, CreditCard, Loader2, Percent, Undo2, Wallet, Banknote } from "lucide-react";
import { toast } from "sonner";
import { getPaymentsOverview } from "@/lib/services/analytics";
import { reconciliation, refundPayment, type Divergencia } from "@/lib/services/payments";
import { METODO_LABEL, STATUS_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { dataHora, moeda, moedaCompacta, numero } from "@/lib/format";
import type { StatusPedido } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { BarMeter, EmptyState, KpiCard, PageHeader, Panel, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { PAY_STATUS_LABEL, PaymentStatusBadge } from "@/components/shared/status-badge";
import { axisProps, chartTooltip, CHART_COLORS, ColorDot, eixoMoeda, Pagination, RestaurantSelect, TableSkeleton, TODOS, usePagination, usePeriod, useRestaurantMap } from "@/components/admin/common";
import { OrderSheet } from "@/components/admin/order-sheet";

export default function AdminPaymentsPage() {
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [restaurantId, setRestaurantId] = useState(TODOS);
  const period = usePeriod(preset);
  const rid = restaurantId === TODOS ? undefined : restaurantId;
  const { data, loading } = useQuery(() => getPaymentsOverview({ ...period, restaurantId: rid }), [period, rid]);
  const { data: div, loading: loadingDiv } = useQuery(() => reconciliation(rid, period.from), [rid, period]);
  const [orderId, setOrderId] = useState<string | null>(null);
  const t = data?.totais;
  const statusMax = Math.max(1, ...(data?.porStatus ?? []).map((s) => s.quantidade));

  return (
    <>
      <PageHeader
        title="Pagamentos"
        description="Tudo o que passou pelo gateway: métodos, taxas, estornos e conciliação."
        actions={
          <>
            <RestaurantSelect value={restaurantId} onChange={setRestaurantId} />
            <PeriodSelect value={preset} onChange={setPreset} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard label="Transacionado (pago)" icon={Wallet} loading={loading} value={t ? moedaCompacta(t.transacionado) : "—"} hint="todos os métodos" />
        <KpiCard label="Pagamentos online" icon={CreditCard} loading={loading} value={t ? moedaCompacta(t.online) : "—"} hint={t && t.transacionado ? `${Math.round((t.online / t.transacionado) * 100)}% do total` : undefined} />
        <KpiCard label="Taxas da plataforma" icon={Percent} loading={loading} value={t ? moeda(t.taxas) : "—"} hint="receita da plataforma" />
        <KpiCard label="Estornos" icon={Undo2} loading={loading} value={t ? numero(t.estornos) : "—"} hint={t && moeda(t.valorEstornado)} />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 xl:grid-cols-3">
        <Panel title="Por método" description="Valor pago no período" className="xl:col-span-2">
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64" role="img" aria-label="Gráfico de valor pago por método de pagamento">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...data.porMetodo].sort((a, b) => b.valor - a.valor)} margin={{ top: 4, right: 4, left: -4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...axisProps} interval={0} fontSize={10} />
                  <YAxis {...axisProps} tickFormatter={eixoMoeda} width={56} />
                  <Tooltip {...chartTooltip} formatter={(v, n) => [moeda(Number(v)), n === "valor" ? "Pago" : "Taxas"]} />
                  <Bar dataKey="valor" radius={[6, 6, 0, 0]} maxBarSize={56}>
                    {data.porMetodo.map((m, i) => (
                      <Cell key={m.metodo} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {data && (
            <ul className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
              {[...data.porMetodo]
                .sort((a, b) => b.valor - a.valor)
                .map((m) => (
                  <li key={m.metodo} className="flex justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5">
                    <span>{m.label}</span>
                    <span className="tabular">
                      {numero(m.quantidade)} · taxa {moeda(m.taxas)}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </Panel>
        <Panel title="Por status">
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ul className="space-y-3">
              {[...data.porStatus]
                .sort((a, b) => b.quantidade - a.quantidade)
                .map((s) => (
                  <li key={s.status}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <PaymentStatusBadge status={s.status} />
                      <span className="tabular">
                        <strong>{numero(s.quantidade)}</strong> <span className="text-muted-foreground">· {moeda(s.valor)}</span>
                      </span>
                    </div>
                    <BarMeter value={s.quantidade} max={statusMax} className="mt-1.5 h-1.5" color={s.status === "pago" ? "var(--chart-4)" : s.status === "estornado" || s.status === "falhou" ? "#e11d48" : "var(--muted-foreground)"} />
                  </li>
                ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Por restaurante" className="mt-4 lg:mt-6" bodyClassName="p-0">
        {loading || !data ? (
          <TableSkeleton rows={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Restaurante</TableHead>
                <TableHead className="text-right">Bruto (pago)</TableHead>
                <TableHead className="text-right">Online</TableHead>
                <TableHead className="text-right">Taxas</TableHead>
                <TableHead className="text-right">Líquido online</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">Estornos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.porRestaurante.map((r) => (
                <TableRow key={r.restaurantId}>
                  <TableCell className="pl-4 sm:pl-5">
                    <span className="flex items-center gap-2 font-medium">
                      <ColorDot color={r.cor} /> {r.nome}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular">{moeda(r.valorPago)}</TableCell>
                  <TableCell className="text-right tabular">{moeda(r.online)}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular">{moeda(r.taxas)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{moeda(r.liquido)}</TableCell>
                  <TableCell className="pr-4 text-right tabular sm:pr-5">{r.estornos ? <span className="text-rose-600">{r.estornos}</span> : "0"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="pl-4 font-semibold sm:pl-5">Total</TableCell>
                <TableCell className="text-right font-semibold tabular">{moeda(data.porRestaurante.reduce((s, r) => s + r.valorPago, 0))}</TableCell>
                <TableCell className="text-right font-semibold tabular">{moeda(data.porRestaurante.reduce((s, r) => s + r.online, 0))}</TableCell>
                <TableCell className="text-right font-semibold tabular">{moeda(data.porRestaurante.reduce((s, r) => s + r.taxas, 0))}</TableCell>
                <TableCell className="text-right font-semibold tabular">{moeda(data.porRestaurante.reduce((s, r) => s + r.liquido, 0))}</TableCell>
                <TableCell className="pr-4 text-right font-semibold tabular sm:pr-5">{data.porRestaurante.reduce((s, r) => s + r.estornos, 0)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </Panel>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" aria-hidden /> Conciliação
          </span>
        }
        description="Divergências entre o gateway e o status do pedido"
        className="mt-4 lg:mt-6"
        bodyClassName="p-0"
      >
        <Reconciliation items={div} loading={loadingDiv} onOpen={setOrderId} />
      </Panel>

      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </>
  );
}

function Reconciliation({ items, loading, onOpen }: { items: Divergencia[] | undefined; loading: boolean; onOpen: (orderId: string) => void }) {
  const rmap = useRestaurantMap();
  const pg = usePagination(items, 15, items?.length);
  const [refund, setRefund] = useState<Divergencia | null>(null);
  const [pending, setPending] = useState(false);

  if (loading) return <TableSkeleton rows={4} />;
  if (!items?.length) return <EmptyState icon={CircleCheck} title="Tudo conciliado" description="Nenhuma divergência no período selecionado." />;

  return (
    <>
      <ul className="divide-y">
        {pg.slice.map((d) => {
          const r = rmap.get(d.payment.restaurantId);
          const podeEstornar = d.payment.status === "pago";
          return (
            <li key={d.payment.id} className="flex flex-col gap-3 border-l-2 border-l-amber-400 bg-amber-50/40 px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:bg-amber-500/5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{d.motivo}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ColorDot color={r?.tema.primary ?? "#a1a1aa"} className="size-2" /> {r?.nome}
                  </span>
                  <span>· Pedido #{d.orderNumero ?? "—"}</span>
                  <span>· {METODO_LABEL[d.payment.metodo]}</span>
                  <span>· {dataHora(d.payment.criadoEm)}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Gateway</span>
                <PaymentStatusBadge status={d.payment.status} />
                <span className="text-xs text-muted-foreground">× Pedido</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{d.orderStatus ? STATUS_LABEL[d.orderStatus as StatusPedido] : "—"}</span>
                <span className="w-24 text-right text-sm font-semibold tabular">{moeda(d.payment.valor)}</span>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => onOpen(d.payment.orderId)}>
                  Ver pedido
                </Button>
                {podeEstornar && (
                  <Button variant="destructive" size="sm" onClick={() => setRefund(d)}>
                    <Undo2 /> Estornar
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination {...pg} />
      <AlertDialog open={!!refund} onOpenChange={(o) => !o && setRefund(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Estornar {refund ? moeda(refund.payment.valor) : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              O valor do pedido #{refund?.orderNumero} será devolvido ao cliente pelo gateway ({refund ? METODO_LABEL[refund.payment.metodo] : ""}). O status do pagamento muda para {PAY_STATUS_LABEL.estornado.toLowerCase()}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={async () => {
                if (!refund) return;
                setPending(true);
                try {
                  await refundPayment(refund.payment.id);
                  toast.success("Pagamento estornado", { description: `Pedido #${refund.orderNumero} · ${moeda(refund.payment.valor)}` });
                  setRefund(null);
                } finally {
                  setPending(false);
                }
              }}
            >
              {pending ? <Loader2 className="animate-spin" /> : <Banknote />} Estornar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
