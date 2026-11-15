"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, Loader2 } from "lucide-react";
import { setRestaurantPlan } from "@/lib/services/restaurants";
import { moeda } from "@/lib/format";
import type { PlanoId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PLANOS, PLANOS_ORDEM, PLANO_ICON, usePlanPrices } from "@/components/shared/plan";

/** Admin: troca o plano do restaurante (PATCH /admin/restaurants/:id/plan — atualiza a assinatura) */
export function PlanChanger({ restaurantId, nome, plano }: { restaurantId: string; nome: string; plano: PlanoId }) {
  const { precos } = usePlanPrices();
  const [alvo, setAlvo] = useState<PlanoId | null>(null);
  const [saving, setSaving] = useState(false);
  const idxAtual = PLANOS_ORDEM.indexOf(plano);

  const confirmar = async () => {
    if (!alvo) return;
    setSaving(true);
    try {
      await setRestaurantPlan(restaurantId, alvo);
      toast.success(`Plano alterado para ${PLANOS[alvo].nome}`, { description: `${nome} · ${moeda(precos[alvo])}/mês a partir da próxima fatura` });
      setAlvo(null);
    } catch (e) {
      toast.error("Não foi possível alterar o plano", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        {PLANOS_ORDEM.map((id, i) => {
          const p = PLANOS[id];
          const Icon = PLANO_ICON[id];
          const atual = id === plano;
          const up = i > idxAtual;
          return (
            <div key={id} className={cn("flex flex-col rounded-2xl border p-4", atual ? "border-primary bg-brand-soft ring-2 ring-primary/25" : "bg-card")}>
              <div className="flex items-center gap-2">
                <Icon className="size-4 text-brand" aria-hidden />
                <p className="font-semibold">{p.nome}</p>
                {atual && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                    <Check className="size-3" aria-hidden /> Atual
                  </span>
                )}
              </div>
              <p className="mt-2 text-xl font-bold tabular">
                {moeda(precos[id])}
                <span className="text-xs font-normal text-muted-foreground"> /mês</span>
              </p>
              <p className="mt-1 flex-1 text-xs text-muted-foreground">{p.resumo}</p>
              {!atual && (
                <Button size="sm" variant={up ? "default" : "outline"} className="mt-3" onClick={() => setAlvo(id)}>
                  {up ? <ArrowUp /> : <ArrowDown />} {up ? "Fazer upgrade" : "Rebaixar"}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <AlertDialog open={!!alvo} onOpenChange={(o) => !o && !saving && setAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mudar {nome} para o plano {alvo ? PLANOS[alvo].nome : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              {alvo && (
                <>
                  A assinatura passa a {moeda(precos[alvo])}/mês e os recursos do painel são ajustados na hora.
                  {PLANOS_ORDEM.indexOf(alvo) < idxAtual && " Recursos fora do novo plano ficam bloqueados para o dono (os dados são mantidos)."}
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmar()} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />} Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
