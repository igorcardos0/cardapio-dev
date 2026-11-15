"use client";

import { BellRing, CircleAlert, CircleCheck, Hand, MessageCircle, Send, Store } from "lucide-react";
import { mensagemStatus, pedidoParaWhatsapp, whatsappDe } from "@cardapio/shared/defaults";
import { Button } from "@/components/ui/button";
import { hora, whatsappLink } from "@/lib/format";
import { getOrderWhatsapp, listNotifications, type NotificationLog } from "@/lib/services/integrations";
import { STATUS_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import type { Order, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

const origem = () => (typeof window === "undefined" ? "" : window.location.origin);

/**
 * Botões de WhatsApp do pedido: "Avisar cliente" (mensagem do status atual) e "Enviar ao WhatsApp do restaurante" (texto do pedido).
 * Os links são montados aqui (mesmos modelos da API) para abrir na hora, sem bloqueio de pop-up; o GET /orders/:id/whatsapp
 * é chamado em segundo plano para registrar o envio manual no log.
 */
export function OrderWhatsappActions({ order, restaurant }: { order: Order; restaurant?: Restaurant }) {
  const cfg = restaurant ? whatsappDe(restaurant) : undefined;
  const automatico = cfg?.provedor === "meta" || cfg?.provedor === "evolution";
  const logs = useQuery(() => listNotifications(restaurant!.id, 50), [restaurant?.id, order.id], { enabled: !!restaurant && automatico });

  if (!restaurant || !cfg) return null;

  const base = origem();
  const textoCliente =
    mensagemStatus(cfg, order.status, order, restaurant, base) ??
    `Olá, ${order.cliente.nome.split(" ")[0]}! Aqui é do ${restaurant.nome}, sobre o seu pedido #${order.numero}.`;
  const urlCliente = whatsappLink(order.cliente.telefone, textoCliente);
  const numeroRest = cfg.numeroNotificacao || restaurant.whatsapp;
  const urlRest = whatsappLink(numeroRest, pedidoParaWhatsapp(order, restaurant, `${base}/painel/pedidos?id=${order.id}`));

  const registrar = (para: "cliente" | "restaurante") => void getOrderWhatsapp(order.id, para, para === "cliente" ? order.status : undefined).catch(() => undefined);

  const doPedido = (logs.data ?? []).filter((l) => l.orderId === order.id);
  const ultimo = doPedido[0];

  return (
    <div className="space-y-3">
      {automatico && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
          <BellRing className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium">Avisos automáticos ligados ({cfg.provedor === "meta" ? "API oficial do WhatsApp" : "Evolution API"})</p>
            <p className="text-xs text-emerald-800/80">
              {cfg.notificarCliente ? "O cliente recebe cada mudança de status." : "Avisos ao cliente desligados."} {cfg.notificarRestaurante ? "O restaurante recebe os pedidos novos." : ""}
            </p>
            {ultimo ? <LogLine log={ultimo} className="mt-1.5" /> : logs.data && <p className="mt-1.5 text-xs text-emerald-800/80">Nenhuma mensagem enviada para este pedido ainda.</p>}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          className="bg-emerald-600 text-white hover:bg-emerald-700"
          nativeButton={false}
          render={<a href={urlCliente} target="_blank" rel="noreferrer" onClick={() => registrar("cliente")} />}
        >
          <Send /> Avisar cliente
          <span className="font-normal opacity-80">· {STATUS_LABEL[order.status]}</span>
        </Button>
        <Button size="sm" variant="outline" nativeButton={false} render={<a href={urlRest} target="_blank" rel="noreferrer" onClick={() => registrar("restaurante")} />}>
          <Store /> Enviar ao WhatsApp do restaurante
        </Button>
      </div>
      {doPedido.length > 1 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">Mensagens deste pedido ({doPedido.length})</summary>
          <ul className="mt-2 space-y-1.5">
            {doPedido.map((l) => (
              <li key={l.id}>
                <LogLine log={l} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function LogLine({ log, className }: { log: NotificationLog; className?: string }) {
  const Icon = log.status === "enviado" ? CircleCheck : log.status === "erro" ? CircleAlert : Hand;
  return (
    <p className={cn("flex items-start gap-1.5 text-xs", log.status === "erro" ? "text-destructive" : "text-muted-foreground", className)}>
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="tabular">{hora(log.criadoEm)}</span> · {log.status === "enviado" ? "enviado" : log.status === "erro" ? "falhou" : "manual"} para {log.para}
        {log.erro ? ` — ${log.erro}` : ""}
        <span className="block truncate opacity-80" title={log.texto}>
          <MessageCircle className="mr-1 inline size-3" aria-hidden />
          {log.texto}
        </span>
      </span>
    </p>
  );
}
