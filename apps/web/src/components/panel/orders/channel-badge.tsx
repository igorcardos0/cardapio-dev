import { MessageCircle } from "lucide-react";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";

/** selo "via WhatsApp" para pedidos finalizados pelo WhatsApp */
export function ChannelBadge({ order, className }: { order: Pick<Order, "canal">; className?: string }) {
  if (order.canal !== "whatsapp") return null;
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset", className)}
      title="Pedido finalizado pelo WhatsApp"
    >
      <MessageCircle className="size-3" aria-hidden /> via WhatsApp
    </span>
  );
}
