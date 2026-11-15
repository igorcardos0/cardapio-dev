"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateOrderStatus } from "@/lib/services/orders";
import type { Order, Payment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CANCEL_REASONS } from "./order-utils";

export function CancelOrderDialog({ order, payment, open, onOpenChange }: { order: Order; payment?: Payment; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [reason, setReason] = useState<string>("");
  const [detail, setDetail] = useState("");
  const [saving, setSaving] = useState(false);
  const estorno = payment?.status === "pago" && (payment.metodo === "pix_online" || payment.metodo === "cartao_online");
  const motivo = [reason, detail.trim()].filter(Boolean).join(" — ");

  const submit = async () => {
    if (!motivo) return;
    setSaving(true);
    try {
      await updateOrderStatus(order.id, "cancelado", motivo);
      toast.success(`Pedido #${order.numero} cancelado`, { description: estorno ? "O pagamento online foi estornado." : motivo });
      onOpenChange(false);
      setReason("");
      setDetail("");
    } catch {
      toast.error("Não foi possível cancelar o pedido");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar pedido #{order.numero}?</DialogTitle>
          <DialogDescription>
            O cliente verá o pedido como cancelado.{estorno && " Como foi pago online, o valor será estornado automaticamente."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Motivo</legend>
            <div className="flex flex-wrap gap-2">
              {CANCEL_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={reason === r}
                  onClick={() => setReason(reason === r ? "" : r)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    reason === r ? "border-primary bg-brand-soft text-brand" : "hover:bg-muted",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-detail">Detalhes {reason ? "(opcional)" : ""}</Label>
            <Textarea id="cancel-detail" value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Ex.: cliente pediu por telefone" rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button variant="destructive" disabled={!motivo || saving} onClick={() => void submit()}>
            {saving && <Loader2 className="animate-spin" />} Cancelar pedido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
