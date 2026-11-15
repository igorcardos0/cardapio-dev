"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { format } from "date-fns";
import { CircleDollarSign, Pencil, Plus, Ticket, TicketPercent, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BarMeter, EmptyState, KpiCard, PageHeader, Panel } from "@/components/shared/kit";
import { Field, KpiGrid, TableSkeleton } from "@/components/panel/pages2/common";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { deleteCoupon, listCoupons, saveCoupon } from "@/lib/services/products";
import { data, moeda, numero } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Coupon } from "@/lib/types";

type CouponStatus = "ativo" | "inativo" | "expirado" | "esgotado";
const STATUS_STYLE: Record<CouponStatus, { label: string; cls: string; dot: string }> = {
  ativo: { label: "Ativo", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  inativo: { label: "Pausado", cls: "bg-zinc-100 text-zinc-600 ring-zinc-200", dot: "bg-zinc-400" },
  expirado: { label: "Expirado", cls: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  esgotado: { label: "Esgotado", cls: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
};

function couponStatus(c: Coupon, now = Date.now()): CouponStatus {
  if (new Date(c.validade).getTime() < now) return "expirado";
  if (c.limite > 0 && c.usos >= c.limite) return "esgotado";
  if (!c.ativo) return "inativo";
  return "ativo";
}

const descontoLabel = (c: Pick<Coupon, "tipo" | "valor">) => (c.tipo === "percentual" ? `${numero(c.valor)}% off` : `${moeda(c.valor)} off`);

export default function CuponsPage() {
  const { restaurantId } = useCurrentRestaurant();
  const coupons = useQuery(() => listCoupons(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const [toDelete, setToDelete] = useState<Coupon | null>(null);
  const [now] = useState(() => Date.now());

  const list = [...(coupons.data ?? [])].sort((a, b) => b.receitaGerada - a.receitaGerada);
  const ativos = list.filter((c) => couponStatus(c, now) === "ativo").length;
  const usos = list.reduce((s, c) => s + c.usos, 0);
  const receita = list.reduce((s, c) => s + c.receitaGerada, 0);

  async function toggle(c: Coupon, ativo: boolean) {
    try {
      await saveCoupon({ ...c, ativo });
      toast.success(`${c.codigo} ${ativo ? "ativado" : "pausado"}`);
    } catch (e) {
      toast.error("Não foi possível atualizar", { description: e instanceof Error ? e.message : undefined });
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await deleteCoupon(toDelete.id);
      toast.success(`Cupom ${toDelete.codigo} excluído`);
    } catch {
      toast.error("Não foi possível excluir");
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cupons"
        description="Crie descontos e acompanhe quanto cada cupom vendeu."
        actions={
          <Button onClick={() => setEditing("new")} disabled={!restaurantId}>
            <Plus /> Novo cupom
          </Button>
        }
      />

      <KpiGrid className="lg:grid-cols-3">
        <KpiCard label="Cupons ativos" value={numero(ativos)} icon={TicketPercent} loading={coupons.loading} hint={`de ${list.length} cadastrados`} />
        <KpiCard label="Usos totais" value={numero(usos)} icon={Users} loading={coupons.loading} />
        <KpiCard label="Receita com cupons" value={moeda(receita)} icon={CircleDollarSign} loading={coupons.loading} className="col-span-2 lg:col-span-1" />
      </KpiGrid>

      <Panel title="Seus cupons" bodyClassName="p-0">
        {coupons.loading ? (
          <div className="p-5">
            <TableSkeleton cols={6} />
          </div>
        ) : !list.length ? (
          <EmptyState
            icon={Ticket}
            title="Nenhum cupom ainda"
            description="Cupons ajudam a trazer o cliente de volta. Crie o primeiro!"
            action={
              <Button size="sm" onClick={() => setEditing("new")}>
                <Plus /> Criar cupom
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4 sm:pl-5">Código</TableHead>
                <TableHead>Desconto</TableHead>
                <TableHead className="text-right">Mínimo</TableHead>
                <TableHead>Validade</TableHead>
                <TableHead className="min-w-40">Uso</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ativo</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => {
                const st = STATUS_STYLE[couponStatus(c, now)];
                return (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4 sm:pl-5">
                      <span className="rounded-md border border-dashed border-brand/40 bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand">{c.codigo}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium">{descontoLabel(c)}</TableCell>
                    <TableCell className="text-right tabular">{c.minimo ? moeda(c.minimo) : "—"}</TableCell>
                    <TableCell className="whitespace-nowrap tabular text-muted-foreground">{data(c.validade)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <BarMeter value={c.usos} max={c.limite || Math.max(c.usos, 1)} className="w-24" color={c.limite ? undefined : "var(--chart-2)"} />
                        <span className="text-xs whitespace-nowrap tabular text-muted-foreground">
                          {numero(c.usos)}
                          {c.limite ? ` / ${numero(c.limite)}` : " · ilimitado"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular">{moeda(c.receitaGerada)}</TableCell>
                    <TableCell>
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", st.cls)}>
                        <span className={cn("size-1.5 rounded-full", st.dot)} aria-hidden />
                        {st.label}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Switch checked={c.ativo} onCheckedChange={(v) => toggle(c, v)} aria-label={`Cupom ${c.codigo} ativo`} />
                    </TableCell>
                    <TableCell className="pr-4 sm:pr-5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${c.codigo}`} onClick={() => setEditing(c)}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" aria-label={`Excluir ${c.codigo}`} onClick={() => setToDelete(c)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing !== null && restaurantId && (
            <CouponForm key={editing === "new" ? "new" : editing.id} restaurantId={restaurantId} coupon={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cupom {toDelete?.codigo}?</AlertDialogTitle>
            <AlertDialogDescription>Clientes não poderão mais usar esse código. Pedidos já feitos não mudam.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
const schema = z
  .object({
    codigo: z
      .string()
      .trim()
      .min(3, "Mínimo 3 caracteres")
      .max(20, "Máximo 20 caracteres")
      .regex(/^[A-Za-z0-9_-]+$/, "Sem espaços ou acentos"),
    tipo: z.enum(["percentual", "valor"]),
    valor: z.number({ error: "Informe o valor" }).positive("Deve ser maior que zero"),
    minimo: z.number({ error: "Informe um número" }).min(0, "Não pode ser negativo"),
    validade: z.string().min(1, "Informe a validade"),
    limite: z.number({ error: "Informe um número" }).int("Número inteiro").min(0, "Não pode ser negativo"),
    ativo: z.boolean(),
  })
  .refine((v) => v.tipo !== "percentual" || v.valor <= 100, { path: ["valor"], message: "Máximo 100%" });
type Values = z.infer<typeof schema>;

function CouponForm({ restaurantId, coupon, onDone }: { restaurantId: string; coupon?: Coupon; onDone: () => void }) {
  const [defaultValidade] = useState(() => format(new Date(Date.now() + 30 * 86400_000), "yyyy-MM-dd"));
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: coupon
      ? { codigo: coupon.codigo, tipo: coupon.tipo, valor: coupon.valor, minimo: coupon.minimo, validade: format(new Date(coupon.validade), "yyyy-MM-dd"), limite: coupon.limite, ativo: coupon.ativo }
      : { codigo: "", tipo: "percentual", valor: 10, minimo: 0, validade: defaultValidade, limite: 0, ativo: true },
  });
  const tipo = useWatch({ control, name: "tipo" });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const [y, m, d] = v.validade.split("-").map(Number);
      const validade = new Date(y!, m! - 1, d!, 23, 59, 59).toISOString();
      await saveCoupon({ ...v, validade, restaurantId, id: coupon?.id, usos: coupon?.usos, receitaGerada: coupon?.receitaGerada });
      toast.success(coupon ? "Cupom atualizado" : `Cupom ${v.codigo.toUpperCase()} criado`);
      onDone();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Não foi possível salvar";
      if (/código/i.test(msg)) setError("codigo", { message: msg });
      else toast.error(msg);
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{coupon ? `Editar ${coupon.codigo}` : "Novo cupom"}</DialogTitle>
        <DialogDescription>O cliente digita o código na sacola.</DialogDescription>
      </DialogHeader>
      <Field id="c-codigo" label="Código" error={errors.codigo?.message}>
        <Input id="c-codigo" autoFocus className="font-mono uppercase" placeholder="BEMVINDO10" aria-invalid={!!errors.codigo} {...register("codigo")} />
      </Field>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium" id="c-tipo-label">
            Tipo
          </span>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => (
              <ToggleGroup aria-labelledby="c-tipo-label" variant="outline" value={[field.value]} onValueChange={(v: string[]) => v[0] && field.onChange(v[0])}>
                <ToggleGroupItem value="percentual" aria-label="Percentual">
                  %
                </ToggleGroupItem>
                <ToggleGroupItem value="valor" aria-label="Valor em reais">
                  R$
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          />
        </div>
        <Field id="c-valor" label={tipo === "percentual" ? "Desconto (%)" : "Desconto (R$)"} error={errors.valor?.message}>
          <Input id="c-valor" type="number" step={tipo === "percentual" ? 1 : 0.5} min={0} inputMode="decimal" aria-invalid={!!errors.valor} {...register("valor", { valueAsNumber: true })} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field id="c-minimo" label="Pedido mínimo (R$)" error={errors.minimo?.message}>
          <Input id="c-minimo" type="number" step="0.5" min={0} inputMode="decimal" {...register("minimo", { valueAsNumber: true })} />
        </Field>
        <Field id="c-limite" label="Limite de usos" error={errors.limite?.message} hint="0 = ilimitado">
          <Input id="c-limite" type="number" min={0} inputMode="numeric" {...register("limite", { valueAsNumber: true })} />
        </Field>
      </div>
      <Field id="c-validade" label="Válido até" error={errors.validade?.message}>
        <Input id="c-validade" type="date" aria-invalid={!!errors.validade} {...register("validade")} />
      </Field>
      <Controller
        control={control}
        name="ativo"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            <span className="font-medium">Cupom ativo</span>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Salvando…" : "Salvar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
