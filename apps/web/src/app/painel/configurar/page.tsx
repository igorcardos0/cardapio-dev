"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, Check, CircleDashed, ExternalLink, Loader2, PartyPopper, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, Panel, RestaurantLogo } from "@/components/shared/kit";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { marcarEtapa, onboardingStatus, rotaOnboarding, type EtapaInfo } from "@/components/panel/shell/onboarding";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ConfigurarPage() {
  const { restaurant } = useCurrentRestaurant();
  if (!restaurant)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-[560px] rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  return <Checklist restaurant={restaurant} />;
}

function Checklist({ restaurant: r }: { restaurant: Restaurant }) {
  const st = onboardingStatus(r);
  const pct = Math.round(st.progresso * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title={st.publicado ? "Configuração concluída" : "Configure seu cardápio"}
        description={st.publicado ? "Seu cardápio está no ar. Você pode revisar qualquer etapa quando quiser." : "Siga as etapas na ordem — cada uma leva poucos minutos. Você pode voltar aqui a qualquer momento."}
        actions={
          st.proxima && (
            <Button nativeButton={false} render={<Link href={rotaOnboarding(st.proxima.rota)} />}>
              {st.feitas <= 1 ? "Começar" : "Continuar"}: {st.proxima.titulo} <ArrowRight />
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel bodyClassName="p-0">
          <div className="flex items-center gap-4 border-b p-4 sm:p-5">
            <ProgressRing value={st.progresso} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {st.feitas} de {st.total} etapas concluídas
              </p>
              <Progress value={pct} className="mt-2" aria-label={`${pct}% concluído`} />
            </div>
          </div>
          <ol className="divide-y">
            {st.etapas.map((e) => (
              <EtapaRow key={e.id} etapa={e} restaurant={r} destaque={st.proxima?.id === e.id} />
            ))}
          </ol>
        </Panel>

        <aside className="space-y-4">
          <Panel>
            <div className="flex items-center gap-3">
              <RestaurantLogo src={r.logoUrl} nome={r.nome} size={44} className="ring-1 ring-border" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.nome}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">/{r.slug}</p>
              </div>
            </div>
            <p className={cn("mt-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", st.publicado ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300")}>
              <span className={cn("size-1.5 rounded-full", st.publicado ? "bg-emerald-500" : "bg-amber-500")} aria-hidden />
              {st.publicado ? "Publicado" : "Ainda não publicado"}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {st.publicado ? "Clientes já podem acessar e fazer pedidos." : "Visitantes veem uma página “Em breve”. Só você enxerga o cardápio de verdade."}
            </p>
            <div className="mt-4 grid gap-2">
              <Button variant="outline" nativeButton={false} render={<a href={`/${r.slug}`} target="_blank" rel="noreferrer" />}>
                <ExternalLink /> {st.publicado ? "Ver cardápio" : "Ver prévia"}
              </Button>
              <Button variant={st.publicado ? "ghost" : "default"} nativeButton={false} render={<Link href="/painel/publicar" />}>
                <Send /> {st.publicado ? "Gerenciar publicação" : "Revisar e publicar"}
              </Button>
            </div>
          </Panel>
          {st.publicado && (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
              <PartyPopper className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p>Tudo pronto! Divulgue o link no Instagram, no WhatsApp e com o QR Code nas mesas.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function EtapaRow({ etapa: e, restaurant, destaque }: { etapa: EtapaInfo; restaurant: Restaurant; destaque: boolean }) {
  const [busy, setBusy] = useState(false);
  const publicar = e.id === "publicar";

  const toggle = async () => {
    setBusy(true);
    try {
      await marcarEtapa(restaurant, e.id, !e.feita);
      toast.success(e.feita ? `“${e.titulo}” voltou para pendente` : `“${e.titulo}” concluída`);
    } catch {
      toast.error("Não foi possível atualizar a etapa");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5", destaque && "bg-brand-soft/60")}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold tabular",
            e.feita ? "bg-emerald-500 text-white" : destaque ? "bg-primary text-primary-foreground" : "border bg-card text-muted-foreground",
          )}
          aria-hidden
        >
          {e.feita ? <Check className="size-4" strokeWidth={3} /> : e.index + 1}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {e.titulo}
            {e.feita ? (
              <span className="rounded-full bg-emerald-50 px-2 py-px text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">Concluída</span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-px text-[11px] font-semibold text-muted-foreground">
                <CircleDashed className="size-3" aria-hidden /> Pendente
              </span>
            )}
            {destaque && <span className="rounded-full bg-primary px-2 py-px text-[11px] font-semibold text-primary-foreground">Próxima</span>}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">{e.descricao}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-11 sm:pl-0">
        {!publicar && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void toggle()} aria-label={e.feita ? `Desmarcar ${e.titulo}` : `Marcar ${e.titulo} como concluída`}>
            {busy ? <Loader2 className="animate-spin" /> : e.feita ? <RotateCcw /> : <Check />}
            <span className="hidden sm:inline">{e.feita ? "Desmarcar" : "Marcar como concluída"}</span>
          </Button>
        )}
        <Button size="sm" variant={destaque ? "default" : "outline"} nativeButton={false} render={<Link href={rotaOnboarding(e.rota)} />}>
          {e.feita ? "Revisar" : publicar ? "Revisar e publicar" : "Fazer agora"} <ArrowRight />
        </Button>
      </div>
    </li>
  );
}

function ProgressRing({ value }: { value: number }) {
  const c = 2 * Math.PI * 22;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90">
        <circle cx="26" cy="26" r="22" fill="none" className="stroke-muted" strokeWidth="5" />
        <circle cx="26" cy="26" r="22" fill="none" className="stroke-primary transition-[stroke-dasharray] duration-500" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${value * c} ${c}`} />
      </svg>
      <span className="text-sm font-bold tabular">{Math.round(value * 100)}%</span>
    </span>
  );
}
