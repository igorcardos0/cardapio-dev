"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { presetPeriod, type Period } from "@/lib/services/analytics";
import { listRestaurants } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import { numero } from "@/lib/format";
import type { OrigemNormalizada, Restaurant, StatusAssinatura, StatusRestaurante } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PeriodPreset } from "@/components/shared/kit";

export const TODOS = "todos";

/** período memoizado a partir do preset (presetPeriod usa `now`, então precisa de memo para não refazer a consulta a cada render) */
export function usePeriod(preset: PeriodPreset): Period {
  return useMemo(() => presetPeriod(preset), [preset]);
}

export function useRestaurants() {
  return useQuery(() => listRestaurants(), []);
}

/** mapa id → restaurante (para colunas de tabelas) */
export function useRestaurantMap() {
  const { data } = useRestaurants();
  return useMemo(() => new Map<string, Restaurant>((data ?? []).map((r) => [r.id, r])), [data]);
}

// ---------- filtros ----------
export function RestaurantSelect({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const { data } = useRestaurants();
  const label = (v: string) => (v === TODOS ? "Todos os restaurantes" : (data?.find((r) => r.id === v)?.nome ?? "Restaurante"));
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? TODOS)}>
      <SelectTrigger className={cn("w-52 bg-card", className)} aria-label="Filtrar por restaurante">
        <SelectValue>{(v: string) => label(v)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>Todos os restaurantes</SelectItem>
        {(data ?? []).map((r) => (
          <SelectItem key={r.id} value={r.id}>
            <span className="size-2 rounded-full" style={{ background: r.tema.primary }} aria-hidden />
            {r.nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Select genérico com opção "todos" */
export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  allLabel,
  ariaLabel,
  className,
}: {
  value: T | typeof TODOS;
  onChange: (v: T | typeof TODOS) => void;
  options: { value: T; label: string }[];
  allLabel: string;
  ariaLabel: string;
  className?: string;
}) {
  const label = (v: string) => (v === TODOS ? allLabel : (options.find((o) => o.value === v)?.label ?? v));
  return (
    <Select<string> value={value} onValueChange={(v) => onChange((v ?? TODOS) as T | typeof TODOS)}>
      <SelectTrigger className={cn("w-40 bg-card", className)} aria-label={ariaLabel}>
        <SelectValue>{(v: string) => label(v)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const ORIGEM_OPTIONS = (Object.keys(ORIGEM_LABEL) as OrigemNormalizada[]).map((o) => ({ value: o, label: ORIGEM_LABEL[o] }));

export function SearchInput({ value, onChange, placeholder, className, ariaLabel }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string; ariaLabel?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel ?? placeholder} className="h-8 bg-card pr-8 pl-8" />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label="Limpar busca">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

// ---------- paginação ----------
export function usePagination<T>(items: T[] | undefined, pageSize = 25, resetKey?: unknown) {
  const [state, setState] = useState<{ page: number; key: unknown }>({ page: 1, key: resetKey });
  // reinicia a página quando os filtros mudam (sem efeito: compara a chave durante o render)
  const page = state.key === resetKey ? state.page : 1;
  if (state.key !== resetKey) setState({ page: 1, key: resetKey });
  const total = items?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const slice = useMemo(() => (items ?? []).slice((current - 1) * pageSize, current * pageSize), [items, current, pageSize]);
  return { page: current, pages, total, pageSize, slice, setPage: (p: number) => setState({ page: Math.max(1, Math.min(pages, p)), key: resetKey }) };
}

export function Pagination({ page, pages, total, pageSize, setPage, className }: { page: number; pages: number; total: number; pageSize: number; setPage: (p: number) => void; className?: string }) {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className={cn("flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:px-5", className)} aria-label="Paginação">
      <span className="tabular">
        {numero(from)}–{numero(to)} de {numero(total)}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon-sm" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Página anterior">
          <ChevronLeft />
        </Button>
        <span className="min-w-20 text-center tabular" aria-live="polite">
          {page} / {pages}
        </span>
        <Button variant="outline" size="icon-sm" onClick={() => setPage(page + 1)} disabled={page >= pages} aria-label="Próxima página">
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}

export function TableSkeleton({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-4 sm:p-5" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-3">
          {Array.from({ length: cols }, (_, j) => (
            <Skeleton key={j} className={cn("h-6", j === 0 ? "w-16" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ---------- badges ----------
const tone = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  amber: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  red: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
  sky: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30",
  zinc: "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-500/10 dark:text-zinc-300 dark:ring-zinc-500/30",
} as const;
export type Tone = keyof typeof tone;

export function Pill({ t, children, dot, className }: { t: Tone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", tone[t], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />}
      {children}
    </span>
  );
}

export const STATUS_RESTAURANTE_LABEL: Record<StatusRestaurante, string> = { ativo: "Ativo", trial: "Trial", suspenso: "Suspenso" };
const STATUS_RESTAURANTE_TONE: Record<StatusRestaurante, Tone> = { ativo: "green", trial: "sky", suspenso: "red" };
export function RestaurantStatusBadge({ status }: { status: StatusRestaurante }) {
  return (
    <Pill t={STATUS_RESTAURANTE_TONE[status]} dot>
      {STATUS_RESTAURANTE_LABEL[status]}
    </Pill>
  );
}

export const STATUS_ASSINATURA_LABEL: Record<StatusAssinatura, string> = { ativa: "Ativa", trial: "Trial", inadimplente: "Inadimplente", cancelada: "Cancelada" };
const STATUS_ASSINATURA_TONE: Record<StatusAssinatura, Tone> = { ativa: "green", trial: "sky", inadimplente: "amber", cancelada: "zinc" };
export function SubscriptionStatusBadge({ status }: { status?: StatusAssinatura }) {
  if (!status) return <span className="text-xs text-muted-foreground">—</span>;
  return <Pill t={STATUS_ASSINATURA_TONE[status]}>{STATUS_ASSINATURA_LABEL[status]}</Pill>;
}

export const INVOICE_LABEL = { paga: "Paga", aberta: "Aberta", atrasada: "Atrasada" } as const;
export function InvoiceStatusBadge({ status }: { status: keyof typeof INVOICE_LABEL }) {
  return <Pill t={status === "paga" ? "green" : status === "aberta" ? "sky" : "red"}>{INVOICE_LABEL[status]}</Pill>;
}

export type Saude = "ok" | "atencao" | "alerta" | "suspenso";
export function HealthBadge({ saude, dias }: { saude: Saude; dias: number | null }) {
  if (saude === "ok") return <Pill t="green" dot>Saudável</Pill>;
  if (saude === "suspenso") return <Pill t="zinc" dot>Suspenso</Pill>;
  if (saude === "atencao") return <Pill t="amber" dot>Atenção · {dias === 1 ? "1 dia" : `${dias} dias`} sem pedidos</Pill>;
  return (
    <Pill t="red" dot>
      {dias === null ? "Nenhum pedido ainda" : `Sem pedidos há ${dias} dias`}
    </Pill>
  );
}

/** pequeno ponto com a cor do restaurante */
export function ColorDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: color }} aria-hidden />;
}

/** formata segundos em "2 min 10 s" */
export function duracao(seg: number | null | undefined) {
  if (seg === null || seg === undefined) return "—";
  if (seg < 60) return `${seg} s`;
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  if (m < 60) return s ? `${m} min ${s} s` : `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** estilos comuns de tooltip do Recharts */
export const chartTooltip = {
  contentStyle: { borderRadius: 12, border: "1px solid var(--border)", background: "var(--popover)", color: "var(--popover-foreground)", fontSize: 12, boxShadow: "0 8px 24px rgba(0,0,0,.08)" },
  labelStyle: { fontWeight: 600, marginBottom: 4 },
  cursor: { fill: "var(--muted)", opacity: 0.6 },
} as const;
export const axisProps = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;
export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/** valor com debounce (busca em listas grandes) */
export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** lê um parâmetro da URL no 1º render (o admin só renderiza no client, após o guard) */
export function initialParam(key: string) {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(key) ?? "";
}

/** rótulo curto de eixo monetário: 1.500 → "1,5 mil" */
export const eixoMoeda = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v)));
