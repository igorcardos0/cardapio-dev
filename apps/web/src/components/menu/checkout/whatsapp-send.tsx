"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const KEY = (orderId: string) => `cardapio-wa:${orderId}`;

/** guarda o link wa.me do pedido (a página de acompanhamento oferece "Enviar no WhatsApp" depois do pagamento) */
export function guardarWhatsappUrl(orderId: string, url: string) {
  try {
    window.sessionStorage.setItem(KEY(orderId), url);
  } catch {
    /* armazenamento indisponível */
  }
}

export function lerWhatsappUrl(orderId: string): string | undefined {
  try {
    return window.sessionStorage.getItem(KEY(orderId)) ?? undefined;
  } catch {
    return undefined;
  }
}

/** "a, b ou c" */
export function listaOu(itens: string[]) {
  const u = [...new Set(itens)];
  if (u.length <= 1) return u[0] ?? "";
  return `${u.slice(0, -1).join(", ")} ou ${u[u.length - 1]}`;
}

/** cartão com o botão que (re)abre o WhatsApp do restaurante com o pedido pronto */
export function WhatsappSendCard({ url, numero, afterPay, className }: { url: string; numero: number; afterPay?: boolean; className?: string }) {
  return (
    <div className={cn("rounded-[var(--radius)] border bg-card p-4 text-sm", className)}>
      <p className="font-semibold">{afterPay ? "Depois de pagar, envie o pedido no WhatsApp" : "O WhatsApp não abriu?"}</p>
      <p className="mt-0.5 text-muted-foreground">
        {afterPay ? `A mensagem do pedido #${numero} já está pronta para o restaurante.` : "Toque no botão para abrir a conversa com a mensagem do pedido de novo."}
      </p>
      <Button
        className="mt-3 h-11 w-full rounded-full bg-[#25D366] text-[15px] font-semibold text-white hover:bg-[#1ebe5b]"
        nativeButton={false}
        render={<a href={url} />}
      >
        <MessageCircle /> {afterPay ? "Enviar no WhatsApp" : "Abrir WhatsApp de novo"}
      </Button>
    </div>
  );
}
