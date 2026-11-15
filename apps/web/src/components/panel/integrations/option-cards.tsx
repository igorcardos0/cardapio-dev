"use client";

import { Loader2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface OptionCard<T extends string> {
  value: T;
  label: string;
  desc?: React.ReactNode;
  icon?: LucideIcon;
  badge?: string;
}

/** grupo de opções em cartões (radio acessível com setas) */
export function OptionCards<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: OptionCard<T>[];
  label: string;
  className?: string;
}) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const next = options[(i + d + options.length) % options.length];
    onChange(next.value);
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cn("grid gap-2", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-value={o.value}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
              on && "border-primary bg-brand-soft hover:bg-brand-soft",
            )}
          >
            {o.icon && (
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <o.icon className="size-4" aria-hidden />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                {o.label}
                {o.badge && <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{o.badge}</span>}
              </span>
              {o.desc && <span className="mt-0.5 block text-xs text-muted-foreground">{o.desc}</span>}
            </span>
            <span className={cn("mt-1 size-4 shrink-0 rounded-full border", on ? "border-[5px] border-primary" : "border-input")} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** linha com título, dica e um controle à direita */
export function SettingRow({ title, hint, children, htmlFor }: { title: string; hint?: React.ReactNode; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
      <label htmlFor={htmlFor} className="min-w-0 text-sm">
        <span className="block font-medium">{title}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </label>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** barra fixa "alterações não salvas" */
export function SaveBar({ dirty, saving, onSave, onDiscard }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void }) {
  if (!dirty) return null;
  return (
    <div className="sticky bottom-3 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
      <p className="text-sm font-medium">Você tem alterações não salvas</p>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onDiscard} disabled={saving}>
          Descartar
        </Button>
        <Button type="button" onClick={onSave} disabled={saving}>
          {saving && <Loader2 className="animate-spin" />} {saving ? "Salvando…" : "Salvar alterações"}
        </Button>
      </div>
    </div>
  );
}
