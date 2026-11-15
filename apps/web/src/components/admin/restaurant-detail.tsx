"use client";

import { useState } from "react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft, CheckCheck, CreditCard, History, KeyRound, Loader2, LogIn, Mail, MapPin, Phone, Receipt, ShoppingBag, Store, TrendingUp, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { getReport } from "@/lib/services/analytics";
import { listOrders, METODO_LABEL } from "@/lib/services/orders";
import { listPayments } from "@/lib/services/payments";
import { getSubscription, markInvoicesPaid, setSubscriptionStatus } from "@/lib/services/platform";
import { getRestaurant, listActivity, resetOwnerPassword } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { SEGMENTO_LABEL } from "@/lib/mock/catalog";
import { DIA_LABEL } from "@/lib/restaurant-status";
import { data as fmtData, dataHora, enderecoLinha, moeda, moedaCompacta, numero, percentual, relativo, telefone } from "@/lib/format";
import type { MetodoPagamento, Restaurant, StatusAssinatura } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AccessCard } from "./access-card";
import { CadastroForm } from "./cadastro-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { BarMeter, EmptyState, KpiCard, Panel, PeriodSelect, RestaurantLogo, type PeriodPreset } from "@/components/shared/kit";
import { PaymentStatusBadge } from "@/components/shared/status-badge";
import { axisProps, chartTooltip, eixoMoeda, InvoiceStatusBadge, Pagination, Pill, RestaurantStatusBadge, STATUS_ASSINATURA_LABEL, SubscriptionStatusBadge, TableSkeleton, usePagination, usePeriod } from "./common";
import { OrdersTable } from "./orders-table";
import { OrderSheet } from "./order-sheet";
import { RestaurantActions, RestaurantLinks, useImpersonate } from "./restaurant-actions";
import { PlanChanger } from "./plan-changer";
import { PlanBadge, planoNome } from "@/components/shared/plan";

export function RestaurantDetail({ id }: { id: string }) {
  const { data: r, loading } = useQuery(() => getRestaurant(id), [id]);
  const impersonate = useImpersonate();
  const [tab, setTab] = useState("metricas");

  if (loading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-8 w-96" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  if (!r)
    return (
      <EmptyState
        icon={Store}
        title="Restaurante não encontrado"
        description="Ele pode ter sido removido ou o link está incorreto."
        action={
          <Button variant="outline" nativeButton={false} render={<Link href="/admin/restaurantes" />}>
            <ArrowLeft /> Voltar
          </Button>
        }
      />
    );

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" nativeButton={false} render={<Link href="/admin/restaurantes" />}>
        <ArrowLeft /> Restaurantes
      </Button>
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <RestaurantLogo src={r.logoUrl} nome={r.nome} size={56} className="ring-1 ring-border" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold tracking-tight">{r.nome}</h1>
              <RestaurantStatusBadge status={r.status} />
              <PlanBadge plano={r.plano} />
              {r.pedidosPausados && <Pill t="amber">Pedidos pausados</Pill>}
              {r.onboarding?.publicado === false && <Pill t="amber">Não publicado</Pill>}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              /{r.slug} · {SEGMENTO_LABEL[r.segmento]} · {r.endereco.cidade}/{r.endereco.uf} · cliente desde {fmtData(r.dataCriacao)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RestaurantLinks slug={r.slug} />
          <ResetPasswordButton restaurant={r} />
          <Button size="sm" onClick={() => impersonate(r)}>
            <LogIn /> Entrar como restaurante
          </Button>
          <RestaurantActions restaurant={r} showView={false} />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList variant="line" className="mb-2 border-b">
            <TabsTrigger value="metricas">Métricas</TabsTrigger>
            <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
            <TabsTrigger value="pagamentos">Pagamentos</TabsTrigger>
            <TabsTrigger value="assinatura">Assinatura</TabsTrigger>
            <TabsTrigger value="cadastro">Cadastro</TabsTrigger>
            <TabsTrigger value="config">Configurações</TabsTrigger>
            <TabsTrigger value="log">Log de atividades</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="metricas">
          <MetricsTab id={r.id} cor={r.tema.primary} />
        </TabsContent>
        <TabsContent value="pedidos">
          <OrdersTab id={r.id} />
        </TabsContent>
        <TabsContent value="pagamentos">
          <PaymentsTab id={r.id} />
        </TabsContent>
        <TabsContent value="assinatura">
          <SubscriptionTab id={r.id} />
        </TabsContent>
        <TabsContent value="cadastro">
          <Panel title="Dados cadastrais" description="CPF/CNPJ, razão social e contatos usados em contrato e faturas.">
            <CadastroForm key={r.id} restaurant={r} admin />
          </Panel>
        </TabsContent>
        <TabsContent value="config">
          <ConfigTab id={r.id} />
        </TabsContent>
        <TabsContent value="log">
          <LogTab id={r.id} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function MetricsTab({ id, cor }: { id: string; cor: string }) {
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const period = usePeriod(preset);
  const { data, loading } = useQuery(() => getReport({ restaurantId: id, ...period }), [id, period]);
  const s = data?.resumo;
  const maxOrigem = Math.max(1, ...(data?.porOrigem ?? []).map((o) => o.receita));
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <PeriodSelect value={preset} onChange={setPreset} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Faturamento" icon={TrendingUp} loading={loading} value={s ? moedaCompacta(s.faturamento) : "—"} delta={s && s.faturamentoAnterior ? (s.faturamento - s.faturamentoAnterior) / s.faturamentoAnterior : undefined} hint="vs período anterior" />
        <KpiCard label="Pedidos" icon={ShoppingBag} loading={loading} value={s ? numero(s.pedidos) : "—"} delta={s && s.pedidosAnterior ? (s.pedidos - s.pedidosAnterior) / s.pedidosAnterior : undefined} hint="vs período anterior" />
        <KpiCard label="Ticket médio" icon={Wallet} loading={loading} value={s ? moeda(s.ticketMedio) : "—"} />
        <KpiCard label="Cancelamentos" icon={XCircle} loading={loading} value={s ? numero(s.cancelados) : "—"} hint={s && `${percentual(s.taxaCancelamento)} dos pedidos`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Faturamento por dia" className="xl:col-span-2">
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64" role="img" aria-label="Gráfico de faturamento diário">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.serie} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`fat-${id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={cor} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={cor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...axisProps} minTickGap={16} />
                  <YAxis {...axisProps} tickFormatter={eixoMoeda} width={56} />
                  <Tooltip {...chartTooltip} formatter={(v) => moeda(Number(v))} />
                  <Area type="monotone" dataKey="faturamento" name="Faturamento" stroke={cor} strokeWidth={2} fill={`url(#fat-${id})`} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Por origem">
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : data.porOrigem.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem pedidos no período.</p>
          ) : (
            <ul className="space-y-3">
              {data.porOrigem.map((o) => (
                <li key={o.origem}>
                  <div className="flex justify-between text-sm">
                    <span>{o.label}</span>
                    <span className="font-medium tabular">{moeda(o.receita)}</span>
                  </div>
                  <BarMeter value={o.receita} max={maxOrigem} className="mt-1 h-1.5" />
                  <span className="text-[11px] text-muted-foreground">
                    {numero(o.pedidos)} pedidos · ticket {moeda(o.ticket)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function OrdersTab({ id }: { id: string }) {
  const { data, loading } = useQuery(() => listOrders({ restaurantId: id }), [id]);
  const [orderId, setOrderId] = useState<string | null>(null);
  return (
    <Panel bodyClassName="p-0" title="Pedidos" description={data ? `${numero(data.length)} pedidos no histórico` : undefined}>
      <OrdersTable orders={data} loading={loading} onOpen={setOrderId} showRestaurant={false} resetKey={id} />
      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </Panel>
  );
}

function PaymentsTab({ id }: { id: string }) {
  const { data, loading } = useQuery(() => listPayments({ restaurantId: id }), [id]);
  const pg = usePagination(data, 25, id);
  const [orderId, setOrderId] = useState<string | null>(null);
  return (
    <Panel bodyClassName="p-0" title="Pagamentos" description={data ? `${numero(data.length)} transações` : undefined}>
      {loading ? (
        <TableSkeleton />
      ) : !data?.length ? (
        <EmptyState icon={CreditCard} title="Nenhum pagamento" />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Data</TableHead>
                <TableHead>Método</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">Taxa</TableHead>
                <TableHead className="text-right">Líquido</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 sm:pr-5">Conciliação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg.slice.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => setOrderId(p.orderId)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOrderId(p.orderId)} aria-label="Abrir pedido do pagamento">
                  <TableCell className="pl-4 whitespace-nowrap text-muted-foreground tabular sm:pl-5">{dataHora(p.criadoEm)}</TableCell>
                  <TableCell>{METODO_LABEL[p.metodo as MetodoPagamento]}</TableCell>
                  <TableCell className="text-right tabular">{moeda(p.valor)}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular">{moeda(p.taxaPlataforma)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{moeda(p.valorLiquido)}</TableCell>
                  <TableCell>
                    <PaymentStatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="pr-4 sm:pr-5">{p.conciliado ? <span className="text-xs text-muted-foreground">OK</span> : <Pill t="red">Divergente</Pill>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination {...pg} />
        </>
      )}
      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </Panel>
  );
}

export function SubscriptionActions({ restaurantId, nome, status, emAberto }: { restaurantId: string; nome: string; status: StatusAssinatura; emAberto: number }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={status}
        onValueChange={async (v) => {
          if (!v || v === status) return;
          await setSubscriptionStatus(restaurantId, v as StatusAssinatura);
          toast.success(`Assinatura de ${nome}: ${STATUS_ASSINATURA_LABEL[v as StatusAssinatura]}`);
        }}
      >
        <SelectTrigger className="w-40 bg-card" aria-label="Status da assinatura">
          <SelectValue>{(v: StatusAssinatura) => STATUS_ASSINATURA_LABEL[v]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(STATUS_ASSINATURA_LABEL) as StatusAssinatura[]).map((s) => (
            <SelectItem key={s} value={s}>
              {STATUS_ASSINATURA_LABEL[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" disabled={emAberto === 0} onClick={() => setConfirm(true)}>
        <CheckCheck /> Marcar faturas pagas
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dar baixa nas faturas de {nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              {emAberto} fatura(s) em aberto/atrasadas serão marcadas como pagas hoje. Se a assinatura estiver inadimplente, volta para ativa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={async () => {
                setPending(true);
                try {
                  await markInvoicesPaid(restaurantId);
                  toast.success("Faturas marcadas como pagas");
                  setConfirm(false);
                } finally {
                  setPending(false);
                }
              }}
            >
              {pending && <Loader2 className="animate-spin" />} Confirmar baixa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function InvoicesTable({ faturas }: { faturas: { id: string; competencia: string; valor: number; vencimento: string; status: "paga" | "aberta" | "atrasada"; pagaEm?: string }[] }) {
  if (!faturas.length) return <EmptyState icon={Receipt} title="Nenhuma fatura ainda" description="Restaurantes em trial só recebem a primeira fatura ao fim do teste." className="py-8" />;
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Competência</TableHead>
          <TableHead className="text-right">Valor</TableHead>
          <TableHead>Vencimento</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Paga em</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...faturas]
          .sort((a, b) => b.competencia.localeCompare(a.competencia))
          .map((f) => (
            <TableRow key={f.id}>
              <TableCell className="font-medium tabular">{f.competencia.split("-").reverse().join("/")}</TableCell>
              <TableCell className="text-right tabular">{moeda(f.valor)}</TableCell>
              <TableCell className="tabular">{fmtData(f.vencimento)}</TableCell>
              <TableCell>
                <InvoiceStatusBadge status={f.status} />
              </TableCell>
              <TableCell className="text-muted-foreground tabular">{f.pagaEm ? fmtData(f.pagaEm) : "—"}</TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function SubscriptionTab({ id }: { id: string }) {
  const { data: sub, loading } = useQuery(() => getSubscription(id), [id]);
  const { data: r } = useQuery(() => getRestaurant(id), [id]);
  if (loading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (!sub) return <EmptyState icon={Receipt} title="Sem assinatura" />;
  const abertas = sub.faturas.filter((f) => f.status !== "paga");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Status" value={<SubscriptionStatusBadge status={sub.status} />} />
        <KpiCard label="Plano" value={planoNome(sub.plano)} hint={`${moeda(sub.valor)}/mês`} />
        <KpiCard label="Próximo vencimento" value={fmtData(sub.proximoVencimento)} hint={sub.trialAte ? `trial até ${fmtData(sub.trialAte)}` : relativo(sub.proximoVencimento)} />
        <KpiCard label="Em aberto" value={moeda(abertas.reduce((s, f) => s + f.valor, 0))} hint={`${abertas.length} fatura(s)`} />
      </div>
      {r && (
        <Panel title="Plano" description="Troque o plano do restaurante. O valor da assinatura acompanha o preço do plano.">
          <PlanChanger restaurantId={id} nome={r.nome} plano={r.plano} />
        </Panel>
      )}
      <Panel title="Faturas" actions={<SubscriptionActions restaurantId={id} nome={r?.nome ?? ""} status={sub.status} emAberto={abertas.length} />}>
        <InvoicesTable faturas={sub.faturas} />
      </Panel>
    </div>
  );
}

function ConfigTab({ id }: { id: string }) {
  const { data: r, loading } = useQuery(() => getRestaurant(id), [id]);
  if (loading || !r) return <Skeleton className="h-64 w-full rounded-2xl" />;
  const metodos = Object.entries(r.pagamento.metodos) as [MetodoPagamento, boolean][];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Dados da loja">
        <dl className="space-y-2 text-sm">
          <Info icon={MapPin} k="Endereço" v={`${enderecoLinha(r.endereco)} · ${r.endereco.cidade}/${r.endereco.uf}`} />
          <Info icon={Phone} k="Telefone" v={telefone(r.telefone)} />
          <Info icon={Mail} k="Dono" v={`${r.dono.nome} · ${r.dono.email} · ${telefone(r.dono.whatsapp)}`} />
          <Info icon={Store} k="Abertura" v={r.aberturaManual === "auto" ? "Segue o horário" : r.aberturaManual === "aberto" ? "Forçado aberto" : "Forçado fechado"} />
        </dl>
      </Panel>
      <Panel title="Horários">
        <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
          {[...r.horarios]
            .sort((a, b) => a.dia - b.dia)
            .map((h) => (
              <li key={h.dia} className="flex justify-between gap-2 rounded-lg px-2 py-1 odd:bg-muted/50">
                <span>{DIA_LABEL[h.dia]}</span>
                <span className="text-muted-foreground tabular">{h.aberto ? `${h.abre} – ${h.fecha}` : "Fechado"}</span>
              </li>
            ))}
        </ul>
      </Panel>
      <Panel title="Entrega">
        <div className="flex flex-wrap gap-1.5">
          <Pill t={r.entrega.entregaAtiva ? "green" : "zinc"}>Entrega {r.entrega.entregaAtiva ? "ativa" : "desligada"}</Pill>
          <Pill t={r.entrega.retiradaAtiva ? "green" : "zinc"}>Retirada {r.entrega.retiradaAtiva ? "ativa" : "desligada"}</Pill>
          <Pill t={r.entrega.mesaAtiva ? "green" : "zinc"}>Mesa {r.entrega.mesaAtiva ? "ativa" : "desligada"}</Pill>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
          <Stat k="Tempo de entrega" v={`${r.entrega.tempoEntregaMin}–${r.entrega.tempoEntregaMax} min`} />
          <Stat k="Preparo" v={`${r.tempoPreparo} min`} />
          <Stat k="Pedido mínimo" v={moeda(r.pedidoMinimo)} />
        </dl>
      </Panel>
      <Panel title="Pagamentos">
        <div className="flex flex-wrap gap-1.5">
          {metodos.map(([m, on]) => (
            <Pill key={m} t={on ? "green" : "zinc"}>
              {METODO_LABEL[m]}
            </Pill>
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
          <Stat k="Chave Pix" v={`${r.pagamento.tipoChavePix.toUpperCase()}`} />
          <Stat k="Conta conectada" v={r.pagamento.contaConectada ? "Sim" : "Não"} />
          <Stat k="Parcelas máx." v={`${r.pagamento.parcelasMax}x`} />
        </dl>
      </Panel>
      <Panel title="Pixels de rastreamento" className="lg:col-span-2">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <Stat k="Meta Pixel" v={r.pixels.metaPixelId || "Não configurado"} mono={!!r.pixels.metaPixelId} />
          <Stat k="GA4" v={r.pixels.ga4Id || "Não configurado"} mono={!!r.pixels.ga4Id} />
          <Stat k="Google Ads" v={r.pixels.googleAdsId || "Não configurado"} mono={!!r.pixels.googleAdsId} />
        </dl>
      </Panel>
    </div>
  );
}

function Info({ icon: Icon, k, v }: { icon: typeof Store; k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{k}</dt>
        <dd className="break-words">{v}</dd>
      </div>
    </div>
  );
}

function Stat({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className={mono ? "truncate font-mono text-[13px]" : "truncate font-medium"}>{v}</dd>
    </div>
  );
}

function LogTab({ id }: { id: string }) {
  const { data, loading } = useQuery(() => listActivity(id), [id]);
  const pg = usePagination(data, 25, id);
  return (
    <Panel title="Log de atividades" bodyClassName="p-0">
      {loading ? (
        <TableSkeleton cols={3} />
      ) : !data?.length ? (
        <EmptyState icon={History} title="Nenhuma atividade registrada" />
      ) : (
        <>
          <ol className="divide-y">
            {pg.slice.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{a.acao}</p>
                  <p className="text-xs text-muted-foreground">{a.autor}</p>
                </div>
                <time className="shrink-0 text-xs text-muted-foreground tabular" dateTime={a.em} title={dataHora(a.em)}>
                  {relativo(a.em)}
                </time>
              </li>
            ))}
          </ol>
          <Pagination {...pg} />
        </>
      )}
    </Panel>
  );
}

/** "Gerar nova senha do dono" → POST /admin/restaurants/:id/reset-password */
function ResetPasswordButton({ restaurant: r }: { restaurant: Restaurant }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [senha, setSenha] = useState<{ senha: string; email: string } | null>(null);

  const gerar = async () => {
    setPending(true);
    try {
      const res = await resetOwnerPassword(r.id);
      setSenha({ senha: res.senhaTemporaria, email: res.email ?? r.dono.email });
      setConfirm(false);
      toast.success("Nova senha gerada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar a senha");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
        <KeyRound /> Gerar nova senha do dono
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar nova senha para {r.dono.nome}?</AlertDialogTitle>
            <AlertDialogDescription>A senha atual de {r.dono.email} deixa de funcionar na hora. Você verá a senha temporária para enviar ao cliente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={() => void gerar()}>
              {pending && <Loader2 className="animate-spin" />} Gerar senha
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={!!senha} onOpenChange={(o) => !o && setSenha(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova senha de {r.nome}</DialogTitle>
            <DialogDescription>Envie agora: por segurança ela não é exibida de novo.</DialogDescription>
          </DialogHeader>
          {senha && <AccessCard nome={r.dono.nome} restaurante={r.nome} email={senha.email} senha={senha.senha} whatsapp={r.dono.whatsapp} reset />}
        </DialogContent>
      </Dialog>
    </>
  );
}
