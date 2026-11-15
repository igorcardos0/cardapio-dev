"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowDownRight, ArrowUpRight, Check, Copy, Download, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { percentual } from "@/lib/format";

// ---------- cabeçalho de página ----------
export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---------- KPI ----------
export function KpiCard({
  label,
  value,
  hint,
  delta,
  icon: Icon,
  loading,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** variação em fração (0.12 = +12%) */
  delta?: number;
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-28" />
      ) : (
        <div className="mt-2 text-2xl font-bold tracking-tight tabular sm:text-[28px]">{value}</div>
      )}
      {(hint || delta !== undefined) && !loading && (
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          {delta !== undefined && Number.isFinite(delta) && (
            <span className={cn("inline-flex items-center gap-0.5 font-semibold", delta >= 0 ? "text-emerald-600" : "text-rose-600")}>
              {delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {percentual(Math.abs(delta))}
            </span>
          )}
          {hint}
        </div>
      )}
    </div>
  );
}

// ---------- card de seção ----------
export function Panel({ title, description, actions, children, className, bodyClassName }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3 sm:px-5">
          <div>
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

// ---------- estado vazio ----------
export function EmptyState({ icon: Icon, title, description, action, className }: { icon: LucideIcon; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 scale-150 rounded-full bg-brand-soft blur-xl" aria-hidden />
        <div className="relative flex size-14 items-center justify-center rounded-2xl border bg-card text-brand shadow-sm">
          <Icon className="size-6" aria-hidden />
        </div>
      </div>
      <h3 className="font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ---------- copiar ----------
export function CopyButton({ value, label = "Copiar", className, variant = "outline", size = "sm" }: { value: string; label?: string; className?: string; variant?: "outline" | "default" | "secondary" | "ghost"; size?: "sm" | "default" | "lg" | "icon-sm" }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = value;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        toast.success("Copiado!");
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check /> : <Copy />}
      {size !== "icon-sm" && (copied ? "Copiado" : label)}
    </Button>
  );
}

// ---------- QR code ----------
export function useQrDataUrl(text: string | undefined, size = 512) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!text) return;
    let alive = true;
    QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: "M" }).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [text, size]);
  return url;
}

export function QrCodeImage({ value, size = 180, className, download }: { value: string; size?: number; className?: string; download?: string }) {
  const url = useQrDataUrl(value, size * 2);
  return (
    <div className={cn("inline-flex flex-col items-center gap-2", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="QR Code" width={size} height={size} className="rounded-lg bg-white p-1.5" />
      ) : (
        <Skeleton style={{ width: size, height: size }} />
      )}
      {download && url && (
        <Button variant="outline" size="sm" nativeButton={false} render={<a href={url} download={`${download}.png`} />}>
          <Download /> Baixar QR
        </Button>
      )}
    </div>
  );
}

// ---------- seletor de período ----------
export type PeriodPreset = "hoje" | "7d" | "30d" | "90d" | "mes";
export const PERIOD_LABEL: Record<PeriodPreset, string> = { hoje: "Hoje", "7d": "Últimos 7 dias", "30d": "Últimos 30 dias", "90d": "Últimos 90 dias", mes: "Este mês" };

export function PeriodSelect({ value, onChange, className }: { value: PeriodPreset; onChange: (v: PeriodPreset) => void; className?: string }) {
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v as PeriodPreset)}>
      <SelectTrigger className={cn("w-44 bg-card", className)} aria-label="Período">
        <SelectValue>{(v: PeriodPreset) => PERIOD_LABEL[v]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(PERIOD_LABEL) as PeriodPreset[]).map((k) => (
          <SelectItem key={k} value={k}>
            {PERIOD_LABEL[k]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ---------- logo ----------
export function RestaurantLogo({ src, nome, size = 40, className }: { src: string; nome: string; size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`Logo ${nome}`} width={size} height={size} style={{ width: size, height: size }} className={cn("shrink-0 rounded-full bg-white object-cover", className)} />
  );
}

/** barra de progresso horizontal simples (rankings, funil) */
export function BarMeter({ value, max, color, className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** mini-gráfico de tendência em SVG */
export function Sparkline({ data, color = "var(--brand)", width = 96, height = 28 }: { data: number[]; color?: string; width?: number; height?: number }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const step = width / Math.max(1, data.length - 1);
  const pts = data.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** leitura de arquivo de imagem → data URL redimensionada (evita estourar o localStorage) */
export async function imageFileToDataUrl(file: File, maxSize = 1000, quality = 0.82): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
