"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/kit";
import { NewRestaurantWizard } from "@/components/admin/new-restaurant-wizard";

export default function NewRestaurantPage() {
  return (
    <>
      <Button variant="ghost" size="sm" className="mb-2 -ml-2" nativeButton={false} render={<Link href="/admin/restaurantes" />}>
        <ArrowLeft /> Restaurantes
      </Button>
      <PageHeader title="Novo cliente" description="Cadastre a empresa, o acesso do dono e o plano. Em seguida você personaliza o visual, monta o cardápio e publica." />
      <NewRestaurantWizard />
    </>
  );
}
