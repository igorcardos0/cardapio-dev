"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Clock, Percent, QrCode, RefreshCw, TimerOff } from "lucide-react";
import { getPixReport } from "@/lib/services/analytics";
import { METODO_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { dataHora, moeda, numero, percentual } from "@/lib/format";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import type { StatusPagamento } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CopyButton, EmptyState, KpiCard, PageHeader, Panel, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { PAY_STATUS_LABEL, PaymentStatusBadge } from "@/components/shared/status-badge";
import { axisProps, chartTooltip, ColorDot, duracao, FilterSelect, Pagination, RestaurantSelect, TableSkeleton, TODOS, usePagination, usePeriod } from "@/components/admin/common";
import { PixTimeline } from "@/components/admin/pix-timeline";
import { OrderDetailBody } from "@/components/admin/order-sheet";

type Cobranca = Awaited<ReturnType<typeof getPixReport>>["cobrancas"][number];
const STATUS_OPTS = (["pago", "pendente", "expirado", "estornado", "falhou"] as StatusPagamento[]).map((s) => ({ value: s, label: PAY_STATUS_LABEL[s] }));
const trunc = (s?: string, n = 10) => (s ? (s.length > n * 2 ? `${s.slice(0, n)}…${s.slice(-4)}` : s) : "—");

export default function AdminPixPage() {
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [restaurantId, setRestaurantId] = useState(TODOS);
  const [status, setStatus] = useState<StatusPagamento | typeof TODOS>(TODOS);
  const [sel, setSel] = useState<Cobranca | null>(null);
  const period = usePeriod(preset);
  const rid = restaurantId === TODOS ? undefined : restaurantId;
  const { data, loading } = useQuery(() => getPixReport({ ...period, restaurantId: rid }), [period, rid]);
  const rows = useMemo(() => (data?.cobrancas ?? []).filter((c) => status === TODOS || c.payment.status === status), [data, status]);
  const pg = usePagination(rows, 25, `${preset}|${restaurantId}|${status}`);
  const t = data?.totais;

  return (
    <>
      <PageHeader
        title="Pix trackeado"
        description="Cada cobrança Pix, do QR gerado ao webhook do gateway — com origem do pedido."
        actions={
          <>
            <RestaurantSelect value={restaurantId} onChange={setRestaurantId} />
            <PeriodSelect value={preset} onChange={setPreset} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Gerados" icon={QrCode} loading={loading} value={t ? numero(t.gerados) : "—"} hint={t && `${numero(t.pendentes)} pendentes`} />
        <KpiCard label="Pagos" icon={CheckCircle2} loading={loading} value={t ? numero(t.pagos) : "—"} hint={t && moeda(t.valorPago)} />
        <KpiCard label="Expirados" icon={TimerOff} loading={loading} value={t ? numero(t.expirados) : "—"} />
        <KpiCard label="Conversão Pix" icon={Percent} loading={loading} value={t ? percentual(t.conversao) : "—"} hint="pagos ÷ gerados" />
        <KpiCard label="Tempo até pagar" icon={Clock} loading={loading} value={t ? duracao(t.tempoMedioSegundos) : "—"} hint="média" />
        <KpiCard label="Recuperados" icon={RefreshCw} loading={loading} value={t ? numero(t.expiradosRecuperados) : "—"} hint={t && t.expirados ? `${percentual(t.expiradosRecuperados / t.expirados)} dos expirados` : "por outro método"} />
      </div>

      <Panel title="Cobranças por hora do dia" className="mt-4 lg:mt-6">
        {loading || !data ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <div className="h-64" role="img" aria-label="Gráfico de cobranças Pix geradas, pagas e expiradas por hora">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.porHora} margin={{ top: 4, right: 4, left: -16, bottom: 0 }} barGap={1}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="hora" {...axisProps} interval={1} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip {...chartTooltip} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="gerados" name="Gerados" fill="var(--chart-2)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="pagos" name="Pagos" fill="var(--chart-4)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expirados" name="Expirados" fill="var(--chart-5)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel
        title="Cobranças"
        description={data ? `${numero(rows.length)} cobranças` : undefined}
        className="mt-4 lg:mt-6"
        bodyClassName="p-0"
        actions={<FilterSelect value={status} onChange={setStatus} options={STATUS_OPTS} allLabel="Todos os status" ariaLabel="Filtrar por status da cobrança" />}
      >
        {loading ? (
          <TableSkeleton cols={8} />
        ) : !rows.length ? (
          <EmptyState icon={QrCode} title="Nenhuma cobrança Pix" description="Nenhuma cobrança no período e filtros escolhidos." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 sm:pl-5">txid</TableHead>
                  <TableHead>e2eId</TableHead>
                  <TableHead>Restaurante</TableHead>
                  <TableHead>Pedido</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Origem / campanha</TableHead>
                  <TableHead>Tempo até pagar</TableHead>
                  <TableHead className="pr-4 sm:pr-5">Gerado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pg.slice.map((c) => (
                  <TableRow
                    key={c.payment.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`Abrir cobrança do pedido #${c.orderNumero ?? ""}`}
                    className="cursor-pointer focus-visible:bg-muted focus-visible:outline-none"
                    onClick={() => setSel(c)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        setSel(c);
                      }
                    }}
                  >
                    <TableCell className="pl-4 sm:pl-5" onClick={(e) => e.stopPropagation()}>
                      <span className="flex items-center gap-1">
                        <code className="font-mono text-xs" title={c.payment.txid}>
                          {trunc(c.payment.txid, 8)}
                        </code>
                        {c.payment.txid && <CopyButton value={c.payment.txid} size="icon-sm" variant="ghost" label="Copiar txid" />}
                      </span>
                    </TableCell>
                    <TableCell>
                      <code className="font-mono text-xs text-muted-foreground" title={c.payment.e2eId}>
                        {trunc(c.payment.e2eId, 8)}
                      </code>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <ColorDot color={c.restaurantCor} /> <span className="max-w-32 truncate">{c.restaurantNome}</span>
                      </span>
                    </TableCell>
                    <TableCell className="font-medium tabular">#{c.orderNumero ?? "—"}</TableCell>
                    <TableCell className="text-right font-medium tabular">{moeda(c.payment.valor)}</TableCell>
                    <TableCell>
                      <span className="flex flex-col items-start gap-0.5">
                        <PaymentStatusBadge status={c.payment.status} />
                        {c.payment.recuperadoPor && <span className="text-[11px] text-emerald-700 dark:text-emerald-400">↻ {METODO_LABEL[c.payment.recuperadoPor]}</span>}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="block text-sm">{c.origem ? ORIGEM_LABEL[c.origem.origem] : "—"}</span>
                      {c.origem?.utm_campaign && <span className="block max-w-36 truncate font-mono text-xs text-muted-foreground">{c.origem.utm_campaign}</span>}
                    </TableCell>
                    <TableCell className="tabular">{duracao(c.segundosAtePagar)}</TableCell>
                    <TableCell className="pr-4 whitespace-nowrap text-muted-foreground tabular sm:pr-5">{dataHora(c.payment.criadoEm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination {...pg} />
          </>
        )}
      </Panel>

      <Sheet open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:sm:max-w-lg">
          {sel && (
            <>
              <SheetHeader className="border-b bg-muted/40 p-5 pr-12">
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-lg font-semibold">Cobrança Pix</SheetTitle>
                  <PaymentStatusBadge status={sel.payment.status} />
                </div>
                <SheetDescription>
                  {sel.restaurantNome} · {moeda(sel.payment.valor)}
                </SheetDescription>
                <dl className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 text-xs">
                  <dt className="text-muted-foreground">txid</dt>
                  <dd className="truncate font-mono">{sel.payment.txid ?? "—"}</dd>
                  <dd>{sel.payment.txid && <CopyButton value={sel.payment.txid} size="icon-sm" variant="ghost" label="Copiar txid" />}</dd>
                  <dt className="text-muted-foreground">e2eId</dt>
                  <dd className="truncate font-mono">{sel.payment.e2eId ?? "—"}</dd>
                  <dd>{sel.payment.e2eId && <CopyButton value={sel.payment.e2eId} size="icon-sm" variant="ghost" label="Copiar e2eId" />}</dd>
                  <dt className="text-muted-foreground">Expira em</dt>
                  <dd className="col-span-2">{sel.payment.expiraEm ? dataHora(sel.payment.expiraEm) : "—"}</dd>
                  <dt className="text-muted-foreground">Tempo até pagar</dt>
                  <dd className="col-span-2">{duracao(sel.segundosAtePagar)}</dd>
                </dl>
                <div className="mt-4">
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Linha do tempo da cobrança</h3>
                  <PixTimeline payment={sel.payment} />
                </div>
              </SheetHeader>
              {sel.orderId && <OrderDetailBody orderId={sel.orderId} showPixTimeline={false} />}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
