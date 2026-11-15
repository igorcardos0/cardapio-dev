"use client";

import { CheckCircle2, Eye, QrCode, TimerOff, Webhook, type LucideIcon } from "lucide-react";
import { dataHora } from "@/lib/format";
import type { Payment, PixEventoTipo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { duracao } from "./common";

const EVT: Record<PixEventoTipo, { label: string; icon: LucideIcon; cls: string }> = {
  gerado: { label: "Cobrança gerada", icon: QrCode, cls: "border-zinc-300 bg-background" },
  visualizado: { label: "QR Code visualizado", icon: Eye, cls: "border-sky-300 bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300" },
  pago: { label: "Pago pelo cliente", icon: CheckCircle2, cls: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300" },
  webhook_recebido: { label: "Webhook recebido do gateway", icon: Webhook, cls: "border-violet-300 bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300" },
  expirado: { label: "Cobrança expirada", icon: TimerOff, cls: "border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300" },
};

/** Linha do tempo da cobrança Pix (gerada → visualizada → paga → webhook / expirada) */
export function PixTimeline({ payment }: { payment: Payment }) {
  const evs = [...(payment.pixEventos ?? [])].sort((a, b) => a.em.localeCompare(b.em));
  if (!evs.length) return <p className="text-sm text-muted-foreground">Sem eventos registrados.</p>;
  const t0 = new Date(evs[0]!.em).getTime();
  return (
    <ol className="relative" aria-label="Linha do tempo da cobrança Pix">
      {evs.map((e, i) => {
        const m = EVT[e.tipo];
        const Icon = m.icon;
        const last = i === evs.length - 1;
        const delta = Math.round((new Date(e.em).getTime() - t0) / 1000);
        return (
          <li key={`${e.tipo}-${i}`} className="relative flex gap-3 pb-3">
            {!last && <span className="absolute top-7 left-[13px] h-[calc(100%-20px)] w-px bg-border" aria-hidden />}
            <span className={cn("z-[1] flex size-7 shrink-0 items-center justify-center rounded-full border", m.cls)}>
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 pt-1">
              <span className="text-sm leading-tight">
                {m.label}
                {i > 0 && <span className="ml-1.5 text-xs text-muted-foreground">+{duracao(delta)}</span>}
              </span>
              <time className="shrink-0 text-xs text-muted-foreground tabular" dateTime={e.em}>
                {dataHora(e.em)}
              </time>
            </div>
          </li>
        );
      })}
      {payment.recuperadoPor && (
        <li className="ml-10 text-xs text-emerald-700 dark:text-emerald-300">Cliente recuperado: pagou depois por outro método.</li>
      )}
    </ol>
  );
}
