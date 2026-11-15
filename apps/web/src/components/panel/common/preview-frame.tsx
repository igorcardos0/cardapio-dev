"use client";

import { forwardRef, useState } from "react";
import { Loader2, Monitor, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

export type PreviewDevice = "mobile" | "desktop";

export function DeviceToggle({ value, onChange }: { value: PreviewDevice; onChange: (v: PreviewDevice) => void }) {
  return (
    <div role="radiogroup" aria-label="Dispositivo da pré-visualização" className="inline-flex rounded-lg border bg-card p-0.5">
      {(
        [
          ["mobile", Smartphone, "Celular"],
          ["desktop", Monitor, "Computador"],
        ] as const
      ).map(([v, Icon, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          aria-label={label}
          onClick={() => onChange(v)}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === v ? "bg-zinc-900 text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden /> <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

const DESKTOP_W = 1280;
const DESKTOP_H = 820;
const DESKTOP_SCALE = 0.42;

/** iframe do cardápio/landing dentro de uma moldura de celular (ou navegador) */
export const PreviewFrame = forwardRef<HTMLIFrameElement, { src: string; device: PreviewDevice; onLoad: () => void; title: string }>(function PreviewFrame({ src, device, onLoad, title }, ref) {
  const [loaded, setLoaded] = useState(false);
  const handleLoad = () => {
    setLoaded(true);
    onLoad();
  };

  if (device === "desktop")
    return (
      <div className="mx-auto w-full overflow-hidden rounded-xl border bg-card shadow-xl" style={{ maxWidth: DESKTOP_W * DESKTOP_SCALE }}>
        <div className="flex items-center gap-1.5 border-b bg-muted/60 px-3 py-2" aria-hidden>
          <span className="size-2.5 rounded-full bg-rose-400" />
          <span className="size-2.5 rounded-full bg-amber-400" />
          <span className="size-2.5 rounded-full bg-emerald-400" />
          <span className="ml-2 h-4 flex-1 rounded bg-background" />
        </div>
        <div className="relative overflow-hidden" style={{ height: DESKTOP_H * DESKTOP_SCALE }}>
          {!loaded && <Spinner />}
          <iframe
            ref={ref}
            src={src}
            title={title}
            onLoad={handleLoad}
            className="origin-top-left border-0 bg-white"
            style={{ width: DESKTOP_W, height: DESKTOP_H, transform: `scale(${DESKTOP_SCALE})` }}
          />
        </div>
      </div>
    );

  return (
    <div className="mx-auto w-[300px] rounded-[2.75rem] border-[10px] border-zinc-900 bg-zinc-900 shadow-2xl sm:w-[340px]">
      <div className="relative flex h-[600px] flex-col overflow-hidden rounded-[2rem] bg-zinc-900 sm:h-[680px]">
        <div className="flex h-7 shrink-0 items-center justify-center" aria-hidden>
          <div className="h-4 w-20 rounded-full bg-black" />
        </div>
        {!loaded && <Spinner />}
        <iframe ref={ref} src={src} title={title} onLoad={handleLoad} className="w-full flex-1 border-0 bg-white" />
      </div>
    </div>
  );
});

function Spinner() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-muted/40">
      <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Carregando pré-visualização" />
    </div>
  );
}
