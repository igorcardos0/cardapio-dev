"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Bike, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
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
import { EmptyState, PageHeader, Panel } from "@/components/shared/kit";
import { Field, TableSkeleton } from "@/components/panel/pages2/common";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { deleteZone, listZones, saveZone } from "@/lib/services/products";
import { updateRestaurant } from "@/lib/services/restaurants";
import { moeda } from "@/lib/format";
import type { DeliveryZone, Restaurant } from "@/lib/types";

const num = (msg = "Informe um número") => z.number({ error: msg }).min(0, "Não pode ser negativo");

export default function EntregasPage() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const zones = useQuery(() => listZones(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const [editing, setEditing] = useState<DeliveryZone | "new" | null>(null);
  const [toDelete, setToDelete] = useState<DeliveryZone | null>(null);

  async function toggleZone(z: DeliveryZone, ativa: boolean) {
    try {
      await saveZone({ ...z, ativa });
      toast.success(ativa ? `${z.bairro} ativado` : `${z.bairro} desativado`);
    } catch {
      toast.error("Não foi possível atualizar a zona");
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await deleteZone(toDelete.id);
      toast.success("Zona removida");
    } catch {
      toast.error("Não foi possível remover a zona");
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Entregas" description="Defina onde você entrega, quanto cobra e como o cliente pode receber o pedido." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel
          title="Zonas de entrega"
          description="Taxa e tempo por bairro. Bairros inativos não aparecem no checkout."
          actions={
            <Button size="sm" onClick={() => setEditing("new")} disabled={!restaurantId}>
              <Plus /> Novo bairro
            </Button>
          }
          bodyClassName="p-0"
        >
          {zones.loading ? (
            <div className="p-5">
              <TableSkeleton cols={4} />
            </div>
          ) : !zones.data?.length ? (
            <EmptyState
              icon={MapPin}
              title="Nenhum bairro cadastrado"
              description="Adicione os bairros que você atende com taxa e tempo estimado."
              action={
                <Button size="sm" onClick={() => setEditing("new")}>
                  <Plus /> Adicionar bairro
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4 sm:pl-5">Bairro</TableHead>
                  <TableHead className="text-right">Taxa</TableHead>
                  <TableHead className="text-right">Tempo</TableHead>
                  <TableHead>Ativa</TableHead>
                  <TableHead className="pr-4 text-right sm:pr-5">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zones.data.map((z) => (
                  <TableRow key={z.id} className={z.ativa ? undefined : "text-muted-foreground"}>
                    <TableCell className="pl-4 font-medium sm:pl-5">{z.bairro}</TableCell>
                    <TableCell className="text-right tabular">{z.taxa === 0 ? <span className="font-medium text-emerald-600">Grátis</span> : moeda(z.taxa)}</TableCell>
                    <TableCell className="text-right tabular whitespace-nowrap">
                      {z.tempoMin}–{z.tempoMax} min
                    </TableCell>
                    <TableCell>
                      <Switch checked={z.ativa} onCheckedChange={(v) => toggleZone(z, v)} aria-label={`Zona ${z.bairro} ativa`} />
                    </TableCell>
                    <TableCell className="pr-4 sm:pr-5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${z.bairro}`} onClick={() => setEditing(z)}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" aria-label={`Excluir ${z.bairro}`} onClick={() => setToDelete(z)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        {restaurant ? <DeliverySettings key={restaurant.id} restaurant={restaurant} /> : <Skeleton className="h-[480px] rounded-2xl" />}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing !== null && restaurantId && (
            <ZoneForm key={editing === "new" ? "new" : editing.id} restaurantId={restaurantId} zone={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {toDelete?.bairro}?</AlertDialogTitle>
            <AlertDialogDescription>Clientes desse bairro não poderão mais escolher entrega.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
const zoneSchema = z
  .object({
    bairro: z.string().trim().min(2, "Informe o bairro"),
    taxa: num(),
    tempoMin: num(),
    tempoMax: num(),
    ativa: z.boolean(),
  })
  .refine((v) => v.tempoMax >= v.tempoMin, { path: ["tempoMax"], message: "Deve ser ≥ ao mínimo" });
type ZoneValues = z.infer<typeof zoneSchema>;

function ZoneForm({ restaurantId, zone, onDone }: { restaurantId: string; zone?: DeliveryZone; onDone: () => void }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ZoneValues>({
    resolver: zodResolver(zoneSchema),
    defaultValues: zone ? { bairro: zone.bairro, taxa: zone.taxa, tempoMin: zone.tempoMin, tempoMax: zone.tempoMax, ativa: zone.ativa } : { bairro: "", taxa: 5, tempoMin: 30, tempoMax: 50, ativa: true },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await saveZone({ ...v, id: zone?.id, restaurantId });
      toast.success(zone ? "Zona atualizada" : "Bairro adicionado");
      onDone();
    } catch {
      toast.error("Não foi possível salvar a zona");
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{zone ? `Editar ${zone.bairro}` : "Novo bairro"}</DialogTitle>
        <DialogDescription>Taxa cobrada e tempo estimado de entrega.</DialogDescription>
      </DialogHeader>
      <Field id="z-bairro" label="Bairro" error={errors.bairro?.message}>
        <Input id="z-bairro" autoFocus aria-invalid={!!errors.bairro} {...register("bairro")} />
      </Field>
      <Field id="z-taxa" label="Taxa (R$)" error={errors.taxa?.message} hint="Use 0 para entrega grátis.">
        <Input id="z-taxa" type="number" step="0.5" min={0} inputMode="decimal" aria-invalid={!!errors.taxa} {...register("taxa", { valueAsNumber: true })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="z-min" label="Tempo mín. (min)" error={errors.tempoMin?.message}>
          <Input id="z-min" type="number" min={0} inputMode="numeric" aria-invalid={!!errors.tempoMin} {...register("tempoMin", { valueAsNumber: true })} />
        </Field>
        <Field id="z-max" label="Tempo máx. (min)" error={errors.tempoMax?.message}>
          <Input id="z-max" type="number" min={0} inputMode="numeric" aria-invalid={!!errors.tempoMax} {...register("tempoMax", { valueAsNumber: true })} />
        </Field>
      </div>
      <Controller
        control={control}
        name="ativa"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            <span className="font-medium">Zona ativa</span>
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

// ---------------------------------------------------------------------------
const settingsSchema = z
  .object({
    entregaAtiva: z.boolean(),
    retiradaAtiva: z.boolean(),
    mesaAtiva: z.boolean(),
    pedidoMinimo: num(),
    tempoPreparo: num(),
    tempoEntregaMin: num(),
    tempoEntregaMax: num(),
  })
  .refine((v) => v.tempoEntregaMax >= v.tempoEntregaMin, { path: ["tempoEntregaMax"], message: "Deve ser ≥ ao mínimo" })
  .refine((v) => v.entregaAtiva || v.retiradaAtiva || v.mesaAtiva, { path: ["entregaAtiva"], message: "Ative ao menos uma forma de receber pedidos" });
type SettingsValues = z.infer<typeof settingsSchema>;

function DeliverySettings({ restaurant }: { restaurant: Restaurant }) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      entregaAtiva: restaurant.entrega.entregaAtiva,
      retiradaAtiva: restaurant.entrega.retiradaAtiva,
      mesaAtiva: restaurant.entrega.mesaAtiva,
      pedidoMinimo: restaurant.pedidoMinimo,
      tempoPreparo: restaurant.tempoPreparo,
      tempoEntregaMin: restaurant.entrega.tempoEntregaMin,
      tempoEntregaMax: restaurant.entrega.tempoEntregaMax,
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateRestaurant(restaurant.id, {
        pedidoMinimo: v.pedidoMinimo,
        tempoPreparo: v.tempoPreparo,
        entrega: { entregaAtiva: v.entregaAtiva, retiradaAtiva: v.retiradaAtiva, mesaAtiva: v.mesaAtiva, tempoEntregaMin: v.tempoEntregaMin, tempoEntregaMax: v.tempoEntregaMax },
      });
      reset(v);
      toast.success("Configurações de entrega salvas");
    } catch {
      toast.error("Não foi possível salvar");
    }
  });

  const toggles: { name: "entregaAtiva" | "retiradaAtiva" | "mesaAtiva"; label: string; desc: string }[] = [
    { name: "entregaAtiva", label: "Entrega", desc: "Leva até o endereço do cliente." },
    { name: "retiradaAtiva", label: "Retirada no balcão", desc: "Cliente busca na loja." },
    { name: "mesaAtiva", label: "Pedido na mesa", desc: "Pelo QR Code da mesa." },
  ];

  return (
    <Panel title="Como você atende" description="Valem para todo o cardápio.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <fieldset className="grid gap-2">
          <legend className="sr-only">Formas de atendimento</legend>
          {toggles.map((t) => (
            <Controller
              key={t.name}
              control={control}
              name={t.name}
              render={({ field }) => (
                <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <span>
                    <span className="block text-sm font-medium">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.desc}</span>
                  </span>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </label>
              )}
            />
          ))}
          {errors.entregaAtiva?.message && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {errors.entregaAtiva.message}
            </p>
          )}
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Field id="pedidoMinimo" label="Pedido mínimo (R$)" error={errors.pedidoMinimo?.message}>
            <Input id="pedidoMinimo" type="number" step="0.5" min={0} inputMode="decimal" {...register("pedidoMinimo", { valueAsNumber: true })} />
          </Field>
          <Field id="tempoPreparo" label="Preparo (min)" error={errors.tempoPreparo?.message}>
            <Input id="tempoPreparo" type="number" min={0} inputMode="numeric" {...register("tempoPreparo", { valueAsNumber: true })} />
          </Field>
          <Field id="tempoEntregaMin" label="Entrega mín. (min)" error={errors.tempoEntregaMin?.message}>
            <Input id="tempoEntregaMin" type="number" min={0} inputMode="numeric" {...register("tempoEntregaMin", { valueAsNumber: true })} />
          </Field>
          <Field id="tempoEntregaMax" label="Entrega máx. (min)" error={errors.tempoEntregaMax?.message}>
            <Input id="tempoEntregaMax" type="number" min={0} inputMode="numeric" {...register("tempoEntregaMax", { valueAsNumber: true })} />
          </Field>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Bike className="size-3.5" aria-hidden /> Tempo exibido no cardápio
          </p>
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
