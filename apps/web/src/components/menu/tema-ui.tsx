"use client";

import { createContext, useContext, useEffect, type CSSProperties } from "react";
import { bestForeground, temaCompleto, type TemaCompleto } from "@/lib/theme";
import type { Tema } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Opções avançadas do tema aplicadas no cardápio e na landing.
 * Os padrões (`temaCompleto`) reproduzem exatamente o visual original.
 * Botões: o visual original é pílula (totalmente arredondado) — por isso `estiloBotao` ausente = "pilula";
 * "solido" segue o arredondamento do tema e "contorno" usa borda na cor primária.
 */
export type EstiloBotao = NonNullable<Tema["estiloBotao"]>;
export type TemaUI = TemaCompleto & { botao: EstiloBotao };

export const temaUI = (t: Tema): TemaUI => ({ ...temaCompleto(t), botao: t.estiloBotao ?? "pilula" });

const BASE_TEMA: Tema = {
  primary: "#EA580C",
  primaryForeground: "#FFFFFF",
  background: "#FAFAF9",
  card: "#FFFFFF",
  accent: "#FDE68A",
  radius: 14,
  fontFamily: "jakarta",
  modo: "claro",
  layoutProdutos: "lista",
  mostrarDestaques: true,
};

const Ctx = createContext<TemaUI>(temaUI(BASE_TEMA));

export function TemaUIProvider({ tema, children }: { tema: Tema; children: React.ReactNode }) {
  return <Ctx.Provider value={temaUI(tema)}>{children}</Ctx.Provider>;
}

export const useTemaUI = () => useContext(Ctx);

/** fonte dos títulos (`--font-heading` vem do themeVars) */
export const HEADING = "font-[family-name:var(--font-heading)]";

/**
 * Botão de ação principal (CTA) conforme o estilo escolhido.
 * Não inclui altura/padding — só cor, borda e formato.
 */
export function ctaClass(estilo: EstiloBotao) {
  return cn(
    estilo === "contorno"
      ? "border-2 border-primary bg-card text-primary shadow-none hover:bg-[var(--brand-soft)]"
      : "bg-primary text-primary-foreground",
    estilo === "solido" ? "rounded-[var(--radius)]" : "rounded-full",
  );
}

/** botão "+" dos cards */
export function chipClass(estilo: EstiloBotao) {
  return cn(
    estilo === "contorno" ? "border-2 border-primary bg-card text-primary" : "bg-primary text-primary-foreground",
    estilo === "solido" ? "rounded-[calc(var(--radius)*0.6)]" : "rounded-full",
  );
}

/** card de produto conforme `estiloCard` */
export function cardSurface(estilo: TemaUI["estiloCard"]) {
  if (estilo === "borda") return "border bg-card enabled:hover:border-primary/50";
  if (estilo === "plano") return "border border-transparent bg-card enabled:hover:bg-[color-mix(in_srgb,var(--card)_92%,var(--foreground))]";
  return "border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_-8px_rgba(0,0,0,0.12)] enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_2px_4px_rgba(0,0,0,0.05),0_12px_28px_-12px_rgba(0,0,0,0.25)] enabled:active:translate-y-0";
}

export const CAPA_ALTURA: Record<TemaUI["capaAltura"], string> = {
  baixa: "h-40 sm:h-48 lg:h-56",
  media: "h-52 sm:h-64 lg:h-72",
  alta: "h-64 sm:h-80 lg:h-[26rem]",
};

/** degradê escuro da capa: 45% = visual original (from-black/70 via-black/15 to-black/25) */
export function capaOverlayStyle(pct: number): CSSProperties {
  const k = Math.max(0, Math.min(80, pct)) / 45;
  const a = (v: number) => Math.min(0.95, v * k).toFixed(3);
  return { backgroundImage: `linear-gradient(to top, rgba(0,0,0,${a(0.7)}), rgba(0,0,0,${a(0.15)}) 50%, rgba(0,0,0,${a(0.25)}))` };
}

/** fundo da capa quando o estilo não é foto */
export function capaFundoStyle(t: TemaUI): CSSProperties | undefined {
  if (t.estiloCapa === "cor") return { background: "var(--primary)" };
  if (t.estiloCapa === "gradiente") return { background: "linear-gradient(135deg, var(--primary) 0%, var(--secondary-brand) 100%)" };
  return undefined;
}

/** faixa de aviso no topo (promoção do dia etc.) */
export function AvisoTopo({ tema, className }: { tema: Tema; className?: string }) {
  const a = tema.avisoTopo;
  if (!a?.ativo || !a.texto.trim()) return null;
  const bg = a.cor && /^#[0-9a-f]{6}$/i.test(a.cor) ? a.cor : tema.primary;
  return (
    <div role="note" className={cn("relative z-40 px-4 py-2 text-center text-[13px] leading-snug font-semibold text-balance", className)} style={{ background: bg, color: bestForeground(bg) }}>
      {a.texto}
    </div>
  );
}

/** troca o favicon da aba pelo do restaurante enquanto a página estiver aberta */
export function useRestaurantFavicon(url?: string) {
  useEffect(() => {
    if (!url) return;
    const created: HTMLLinkElement[] = [];
    const previous: { el: HTMLLinkElement; href: string }[] = [];
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    if (links.length) {
      for (const el of links) {
        previous.push({ el, href: el.href });
        el.href = url;
      }
    } else {
      const el = document.createElement("link");
      el.rel = "icon";
      el.href = url;
      document.head.appendChild(el);
      created.push(el);
    }
    return () => {
      for (const p of previous) p.el.href = p.href;
      for (const el of created) el.remove();
    };
  }, [url]);
}

// ---------------------------------------------------------------------------
// redes sociais (lucide v1 não tem ícones de marca → SVGs próprios)
// ---------------------------------------------------------------------------
type Rede = "instagram" | "facebook" | "tiktok" | "site";

function RedeIcon({ rede, className }: { rede: Rede; className?: string }) {
  const p = { className: cn("size-4", className), viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (rede === "instagram")
    return (
      <svg {...p}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
    );
  if (rede === "facebook")
    return (
      <svg {...p}>
        <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5h2.7l.6-3.5h-3.3V7.2c0-.7.5-1.2 1.2-1.2H15z" />
      </svg>
    );
  if (rede === "tiktok")
    return (
      <svg {...p}>
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.4 2.6 2.2 4.4 5 4.6" />
      </svg>
    );
  return (
    <svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

const REDE_LABEL: Record<Rede, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", site: "Site" };

/** "@brasaburger", "instagram.com/x" ou URL completa → URL */
export function redeUrl(rede: Rede, valor: string): string {
  const v = valor.trim();
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "").replace(/^(www\.)?(instagram|facebook|tiktok)\.com\//i, "");
  if (rede === "instagram") return `https://instagram.com/${handle}`;
  if (rede === "facebook") return `https://facebook.com/${handle}`;
  if (rede === "tiktok") return `https://www.tiktok.com/@${handle.replace(/^@/, "")}`;
  return `https://${v}`;
}

export function RedesSociais({ redes, className, itemClassName }: { redes?: Tema["redes"]; className?: string; itemClassName?: string }) {
  const list = (["instagram", "facebook", "tiktok", "site"] as const).filter((k) => redes?.[k]?.trim());
  if (!list.length) return null;
  return (
    <ul className={cn("flex flex-wrap items-center gap-2", className)}>
      {list.map((k) => (
        <li key={k}>
          <a
            href={redeUrl(k, redes![k]!)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={REDE_LABEL[k]}
            title={REDE_LABEL[k]}
            className={cn(
              "grid size-9 place-items-center rounded-full border text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
              itemClassName,
            )}
          >
            <RedeIcon rede={k} />
          </a>
        </li>
      ))}
    </ul>
  );
}
