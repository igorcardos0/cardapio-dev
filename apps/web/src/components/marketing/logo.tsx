import { cn } from "@/lib/utils";

/** Marca da plataforma: prato/cúpula estilizado + "Cardápio Pro" */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", className)}>
      <defs>
        <linearGradient id="cp-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#cp-logo-g)" />
      {/* cúpula */}
      <path d="M8 20.5a8 8 0 0 1 16 0" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="10.6" r="1.6" fill="#fff" />
      {/* bandeja */}
      <path d="M6.5 23h19" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      {/* brilho */}
      <path d="M12.2 17.4a4.4 4.4 0 0 1 2.6-2.6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, invert = false }: { className?: string; invert?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className={cn("text-[17px] font-extrabold tracking-tight", invert ? "text-white" : "text-foreground")}>
        Cardápio<span className="text-brand">Pro</span>
      </span>
    </span>
  );
}
