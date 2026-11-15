"use client";

import { useState } from "react";
import { ChevronDown, Loader2, Monitor, Printer } from "lucide-react";
import { toast } from "sonner";
import { impressaoDe } from "@cardapio/shared/defaults";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ApiError } from "@/lib/api";
import { imprimirPedidoNavegador } from "@/lib/print/comanda";
import { printOrder } from "@/lib/services/integrations";
import type { Order, Restaurant } from "@/lib/types";

/** imprime o pedido conforme o modo configurado (navegador → iframe; agente → trabalhos para o agente local) */
export function usePrintOrder(order: Order, restaurant?: Restaurant) {
  const [pending, setPending] = useState(false);
  const cfg = restaurant ? impressaoDe(restaurant) : undefined;
  const modo = cfg?.modo ?? "navegador";

  const viaNavegador = async () => {
    if (!restaurant) return;
    setPending(true);
    try {
      await imprimirPedidoNavegador(order, restaurant);
    } finally {
      setPending(false);
    }
  };

  const viaAgente = async (impressoraId?: string) => {
    setPending(true);
    try {
      const { jobs } = await printOrder(order.id, impressoraId);
      if (!jobs?.length) toast.warning("Nenhuma impressora ativa recebeu o pedido", { description: "Confira as impressoras e setores em Integrações." });
      else toast.success("Enviado para a impressora", { description: `${jobs.length} ${jobs.length > 1 ? "trabalhos" : "trabalho"} na fila do agente.` });
    } catch (e) {
      toast.error("Não foi possível enviar para a impressora", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setPending(false);
    }
  };

  const imprimir = () => (modo === "agente" ? viaAgente() : viaNavegador());
  return { imprimir, viaNavegador, viaAgente, pending, modo, impressoras: (cfg?.impressoras ?? []).filter((p) => p.ativa) };
}

/** botão "Imprimir" do detalhe do pedido. No modo agente vira um menu com a escolha da impressora. */
export function PrintOrderButton({ order, restaurant, compact }: { order: Order; restaurant?: Restaurant; compact?: boolean }) {
  const { imprimir, viaNavegador, viaAgente, pending, modo, impressoras } = usePrintOrder(order, restaurant);
  const icon = pending ? <Loader2 className="animate-spin" /> : <Printer />;

  if (modo !== "agente") {
    return compact ? (
      <Button variant="ghost" size="icon-sm" aria-label="Imprimir comanda" disabled={pending || !restaurant} onClick={() => void imprimir()}>
        {icon}
      </Button>
    ) : (
      <Button size="lg" variant="outline" disabled={pending || !restaurant} onClick={() => void imprimir()}>
        {icon} Imprimir
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={pending}
        render={compact ? <Button variant="ghost" size="icon-sm" aria-label="Imprimir comanda" /> : <Button size="lg" variant="outline" />}
      >
        {icon}
        {!compact && (
          <>
            Imprimir <ChevronDown className="opacity-60" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Agente de impressão</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => void viaAgente()}>
            <Printer /> Todas as impressoras do pedido
          </DropdownMenuItem>
          {impressoras.map((p) => (
            <DropdownMenuItem key={p.id} onClick={() => void viaAgente(p.id)}>
              <Printer className="opacity-60" /> {p.nome}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!restaurant} onClick={() => void viaNavegador()}>
          <Monitor /> Imprimir neste computador
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
