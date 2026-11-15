"use client";

import { useState } from "react";
import { MessageCircle, Printer } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/kit";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { PrinterSettings } from "./printer-settings";
import { WhatsappSettings } from "./whatsapp-settings";

type Aba = "whatsapp" | "impressora";

export function IntegrationsView() {
  const { restaurant } = useCurrentRestaurant();
  const [aba, setAba] = useState<Aba>("whatsapp");
  const trocar = (v: Aba) => setAba(v);

  return (
    <div className="space-y-6">
      <PageHeader title="Integrações" description="WhatsApp para pedidos e avisos, e impressão automática das comandas." />
      <Tabs value={aba} onValueChange={(v) => trocar(v as Aba)}>
        <TabsList>
          <TabsTrigger value="whatsapp" className="px-3">
            <MessageCircle /> WhatsApp
          </TabsTrigger>
          <TabsTrigger value="impressora" className="px-3">
            <Printer /> Impressora
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {!restaurant ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        // as duas abas ficam montadas para não perder alterações não salvas ao trocar
        <>
          <div hidden={aba !== "whatsapp"}>
            <WhatsappSettings key={restaurant.id} restaurant={restaurant} />
          </div>
          <div hidden={aba !== "impressora"}>
            <PrinterSettings key={restaurant.id} restaurant={restaurant} />
          </div>
        </>
      )}
    </div>
  );
}
