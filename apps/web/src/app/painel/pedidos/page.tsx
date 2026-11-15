"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { OrdersView } from "@/components/panel/orders/orders-view";
import { AutoPrint } from "@/hooks/use-auto-print";

export default function PedidosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-label="Carregando pedidos" />
        </div>
      }
    >
      {/* impressão automática pelo navegador. Se o PanelShell montar <AutoPrint /> para o painel todo, pode sair daqui (não duplica: 1 impressão por pedido) */}
      <AutoPrint />
      <OrdersView />
    </Suspense>
  );
}
