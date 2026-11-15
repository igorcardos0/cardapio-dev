"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banknote, CalendarClock, CircleDollarSign, Clock, CreditCard, Percent, QrCode, Receipt, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, KpiCard, PageHeader, Panel, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { PaymentStatusBadge } from "@/components/shared/status-badge";
import { AXIS_TICK, CHART_TOOLTIP_STYLE, Field, KpiGrid, Pagination, TableSkeleton, usePagination } from "@/components/panel/pages2/common";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { updatePaymentSettings } from "@/lib/services/payments";
import { getRestaurantStatement, presetPeriod } from "@/lib/services/analytics";
import { METODO_LABEL } from "@/lib/services/orders";
import { dataHora, moeda } from "@/lib/format";
import { OnlinePayments, onlinePronto } from "./online-payments";
import type { ConfigPagamento, MetodoPagamento, Restaurant } from "@/lib/types";

const METODOS: { id: MetodoPagamento; desc: string; icon: typeof QrCode; online: boolean }[] = [
  { id: "pix_online", desc: "QR Code na hora, confirmação automática.", icon: QrCode, online: true },
  { id: "cartao_online", desc: "Crédito pelo site, via MockPay.", icon: CreditCard, online: true },
  { id: "pix_entrega", desc: "Cliente paga o Pix ao receber.", icon: QrCode, online: false },
  { id: "cartao_entrega", desc: "Maquininha na entrega ou balcão.", icon: CreditCard, online: false },
  { id: "dinheiro", desc: "Com opção de troco.", icon: Banknote, online: false },
];

const TIPO_CHAVE: Record<ConfigPagamento["tipoChavePix"], string> = { cnpj: "CNPJ", email: "E-mail", telefone: "Telefone", aleatoria: "Chave aleatória" };

export default function PagamentosPage() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const statement = useQuery(() => getRestaurantStatement(restaurantId!, presetPeriod(preset)), [restaurantId, preset], { enabled: !!restaurantId });
  const pag = usePagination(statement.data?.lancamentos ?? [], 12);

  async function patch(p: Partial<ConfigPagamento>, msg: string) {
    if (!restaurantId) return;
    try {
      await updatePaymentSettings(restaurantId, p);
      toast.success(msg);
    } catch {
      toast.error("Não foi possível salvar");
    }
  }

  const cfg = restaurant?.pagamento;
  const t = statement.data?.totais;

  return (
    <div className="space-y-6">
      <PageHeader title="Pagamentos" description="Formas de pagamento aceitas, recebimentos online e repasses." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Formas de pagamento" description="O cliente só vê as formas ativas no checkout.">
          {!cfg ? (
            <div className="space-y-2">
              {METODOS.map((m) => (
                <Skeleton key={m.id} className="h-14" />
              ))}
            </div>
          ) : (
            <ul className="grid gap-2">
              {METODOS.map((m) => {
                const ativo = cfg.metodos[m.id];
                const disabled = m.online && !onlinePronto(cfg);
                const mp = (cfg.provedor ?? "mock") === "mercadopago";
                const desc = disabled
                  ? mp
                    ? "Salve o Access Token do Mercado Pago para ativar."
                    : "Conecte a conta MockPay para ativar."
                  : m.id === "cartao_online"
                    ? mp
                      ? "Crédito pela página segura do Mercado Pago."
                      : "Crédito pelo site, via MockPay (simulado)."
                    : m.id === "pix_online" && mp
                      ? "QR Code do Mercado Pago, confirmação automática."
                      : m.desc;
                return (
                  <li key={m.id}>
                    <label className="flex items-center gap-3 rounded-lg border p-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                        <m.icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-medium">
                          {METODO_LABEL[m.id]}
                          {m.online && <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Online</span>}
                        </span>
                        <span className="block text-xs text-muted-foreground">{desc}</span>
                      </span>
                      <Switch
                        checked={ativo && !disabled}
                        disabled={disabled}
                        onCheckedChange={(v) => patch({ metodos: { ...cfg.metodos, [m.id]: v } }, `${METODO_LABEL[m.id]} ${v ? "ativado" : "desativado"}`)}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {restaurant ? <OnlinePayments restaurant={restaurant} onPatch={patch} /> : <Skeleton className="h-40 rounded-2xl" />}
          {restaurant ? <PixForm key={restaurant.id} restaurant={restaurant} /> : <Skeleton className="h-52 rounded-2xl" />}
        </div>
      </div>

      <section aria-labelledby="extrato-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="extrato-title" className="text-lg font-semibold tracking-tight">
              Extrato de recebimentos online
            </h2>
            <p className="text-sm text-muted-foreground">Pix e cartão pagos pelo site, com a taxa da plataforma descontada.</p>
          </div>
          <PeriodSelect value={preset} onChange={setPreset} />
        </div>

        <KpiGrid>
          <KpiCard label="Bruto recebido" value={moeda(t?.bruto ?? 0)} icon={CircleDollarSign} loading={statement.loading} />
          <KpiCard label="Taxas" value={moeda(t?.taxas ?? 0)} icon={Percent} loading={statement.loading} hint={t && t.bruto ? `${((t.taxas / t.bruto) * 100).toFixed(1).replace(".", ",")}% do bruto` : undefined} />
          <KpiCard label="Líquido" value={moeda(t?.liquido ?? 0)} icon={Wallet} loading={statement.loading} />
          <KpiCard label="Pendente" value={moeda(t?.pendente ?? 0)} icon={Clock} loading={statement.loading} hint="Aguardando pagamento" />
        </KpiGrid>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel title="Lançamentos" bodyClassName="p-0">
            {statement.loading ? (
              <div className="p-5">
                <TableSkeleton cols={6} rows={8} />
              </div>
            ) : !pag.total ? (
              <EmptyState icon={Receipt} title="Sem recebimentos online no período" description="Quando um cliente pagar por Pix ou cartão no site, aparece aqui." />
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4 sm:pl-5">Data</TableHead>
                      <TableHead>Pedido</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Método</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead className="text-right">Taxa</TableHead>
                      <TableHead className="pr-4 text-right sm:pr-5">Líquido</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pag.slice.map(({ payment: p, orderNumero, cliente }) => (
                      <TableRow key={p.id}>
                        <TableCell className="pl-4 whitespace-nowrap tabular text-muted-foreground sm:pl-5">{dataHora(p.criadoEm)}</TableCell>
                        <TableCell className="tabular font-medium">{orderNumero ? `#${orderNumero}` : "—"}</TableCell>
                        <TableCell className="max-w-40 truncate">{cliente ?? "—"}</TableCell>
                        <TableCell className="whitespace-nowrap">{METODO_LABEL[p.metodo]}</TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="text-right tabular">{moeda(p.valor)}</TableCell>
                        <TableCell className="text-right tabular text-muted-foreground">−{moeda(p.taxaPlataforma)}</TableCell>
                        <TableCell className="pr-4 text-right font-medium tabular sm:pr-5">{moeda(p.valorLiquido)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination {...pag} />
              </>
            )}
          </Panel>

          <Panel title="Previsão de repasse" description="Próximos 7 dias · Pix D+1, cartão D+30">
            {statement.loading ? (
              <Skeleton className="h-56" />
            ) : (
              <>
                <div className="h-56" role="img" aria-label="Gráfico de barras com a previsão de repasse dos próximos 7 dias">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statement.data?.previsao ?? []} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                      <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v)))} width={52} />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "var(--muted)" }} formatter={(v) => [moeda(Number(v)), "Repasse"]} />
                      <Bar dataKey="valor" fill="var(--brand)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <CalendarClock className="size-4" aria-hidden /> Total na semana
                  </span>
                  <span className="font-semibold tabular">{moeda((statement.data?.previsao ?? []).reduce((s, x) => s + x.valor, 0))}</span>
                </p>
              </>
            )}
          </Panel>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
const pixSchema = z
  .object({
    tipoChavePix: z.enum(["cnpj", "email", "telefone", "aleatoria"]),
    chavePix: z.string().trim().min(1, "Informe a chave Pix"),
  })
  .superRefine((v, ctx) => {
    const d = v.chavePix.replace(/\D/g, "");
    const bad =
      (v.tipoChavePix === "email" && !/^\S+@\S+\.\S+$/.test(v.chavePix)) ||
      (v.tipoChavePix === "cnpj" && d.length !== 14) ||
      (v.tipoChavePix === "telefone" && (d.length < 10 || d.length > 13)) ||
      (v.tipoChavePix === "aleatoria" && v.chavePix.length < 20);
    if (bad) ctx.addIssue({ code: "custom", path: ["chavePix"], message: `Chave inválida para ${TIPO_CHAVE[v.tipoChavePix]}` });
  });
type PixValues = z.infer<typeof pixSchema>;

function PixForm({ restaurant }: { restaurant: Restaurant }) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PixValues>({
    resolver: zodResolver(pixSchema),
    defaultValues: { tipoChavePix: restaurant.pagamento.tipoChavePix, chavePix: restaurant.pagamento.chavePix },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      await updatePaymentSettings(restaurant.id, v);
      reset(v);
      toast.success("Chave Pix salva");
    } catch {
      toast.error("Não foi possível salvar a chave");
    }
  });
  return (
    <Panel title="Chave Pix" description="Usada no Pix na entrega e exibida no comprovante.">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]" noValidate>
        <Field id="tipoChavePix" label="Tipo">
          <Controller
            control={control}
            name="tipoChavePix"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <SelectTrigger id="tipoChavePix" className="w-full">
                  <SelectValue>{(v: ConfigPagamento["tipoChavePix"]) => TIPO_CHAVE[v]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIPO_CHAVE) as ConfigPagamento["tipoChavePix"][]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {TIPO_CHAVE[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <Field id="chavePix" label="Chave" error={errors.chavePix?.message}>
          <Input id="chavePix" className="font-mono text-[13px]" aria-invalid={!!errors.chavePix} {...register("chavePix")} />
        </Field>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Salvando…" : "Salvar chave"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
