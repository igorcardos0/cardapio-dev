import type { FonteTema, Tema } from "./types";

// ---------- cores ----------
function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

/** mistura a com b (t = 0 → a, 1 → b) */
export function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** branco ou quase-preto, o que tiver mais contraste com a cor */
export const bestForeground = (bg: string) => (contrastRatio(bg, "#FFFFFF") >= contrastRatio(bg, "#111111") ? "#FFFFFF" : "#111111");

export const alpha = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

// ---------- fontes ----------
export const FONTES: Record<FonteTema, { label: string; cssVar: string }> = {
  jakarta: { label: "Plus Jakarta Sans", cssVar: "var(--font-jakarta)" },
  inter: { label: "Inter", cssVar: "var(--font-inter)" },
  poppins: { label: "Poppins", cssVar: "var(--font-poppins)" },
  playfair: { label: "Playfair Display", cssVar: "var(--font-playfair)" },
  nunito: { label: "Nunito", cssVar: "var(--font-nunito)" },
  montserrat: { label: "Montserrat", cssVar: "var(--font-montserrat)" },
  dmsans: { label: "DM Sans", cssVar: "var(--font-dmsans)" },
  outfit: { label: "Outfit", cssVar: "var(--font-outfit)" },
  lora: { label: "Lora", cssVar: "var(--font-lora)" },
  bebas: { label: "Bebas Neue (títulos)", cssVar: "var(--font-bebas)" },
  fredoka: { label: "Fredoka", cssVar: "var(--font-fredoka)" },
  oswald: { label: "Oswald", cssVar: "var(--font-oswald)" },
};

// ---------- tema → CSS variables (shadcn tokens) ----------
export function themeVars(t: Tema): Record<string, string> {
  const escuro = t.modo === "escuro";
  const fg = t.texto || (escuro ? "#F5F5F4" : "#18181B");
  const bg = t.background;
  const card = t.card;
  return {
    "--background": bg,
    "--foreground": fg,
    "--card": card,
    "--card-foreground": fg,
    "--popover": card,
    "--popover-foreground": fg,
    "--primary": t.primary,
    "--primary-foreground": t.primaryForeground,
    "--secondary": mix(card, fg, 0.06),
    "--secondary-foreground": fg,
    "--muted": mix(bg, fg, escuro ? 0.08 : 0.05),
    "--muted-foreground": mix(fg, bg, escuro ? 0.42 : 0.45),
    "--accent": t.accent,
    "--accent-foreground": bestForeground(t.accent),
    "--border": mix(bg, fg, escuro ? 0.14 : 0.1),
    "--input": mix(bg, fg, escuro ? 0.18 : 0.14),
    "--ring": t.primary,
    "--radius": `${t.radius}px`,
    "--brand-soft": alpha(t.primary, escuro ? 0.18 : 0.1),
    "--font-sans": FONTES[t.fontFamily]?.cssVar ?? FONTES.jakarta.cssVar,
    "--font-heading": FONTES[t.fonteTitulos ?? t.fontFamily]?.cssVar ?? FONTES[t.fontFamily]?.cssVar ?? FONTES.jakarta.cssVar,
    "--secondary-brand": t.secondary ?? t.accent,
  };
}

export const themeStyle = (t: Tema) => themeVars(t);

/** Aplica o tema no <body> (necessário para portais: dialogs, sheets, toasts). Retorna cleanup. */
export function applyThemeToBody(t: Tema) {
  if (typeof document === "undefined") return () => {};
  const body = document.body;
  const vars = themeVars(t);
  for (const [k, v] of Object.entries(vars)) body.style.setProperty(k, v);
  body.classList.toggle("dark", t.modo === "escuro");
  body.dataset.tenantTheme = "1";
  return () => {
    for (const k of Object.keys(vars)) body.style.removeProperty(k);
    body.classList.remove("dark");
    delete body.dataset.tenantTheme;
  };
}

export function themeWarnings(t: Tema): string[] {
  const out: string[] = [];
  const cBtn = contrastRatio(t.primary, t.primaryForeground);
  if (cBtn < 4.5) out.push(`O texto do botão tem contraste ${cBtn.toFixed(1)}:1 (mínimo recomendado 4,5:1). Pode ficar ilegível.`);
  const fg = t.modo === "escuro" ? "#F5F5F4" : "#18181B";
  const cTxt = contrastRatio(t.background, fg);
  if (cTxt < 4.5) out.push(`O fundo escolhido tem pouco contraste com o texto (${cTxt.toFixed(1)}:1).`);
  const cPrimBg = contrastRatio(t.primary, t.background);
  if (cPrimBg < 2) out.push("A cor primária quase não se destaca do fundo.");
  return out;
}

export const PALETAS_SUGERIDAS = [
  "#EA580C", "#DC2626", "#E11D48", "#DB2777", "#7C3AED", "#4F46E5", "#2563EB", "#0891B2", "#0D9488", "#15803D", "#65A30D",
  "#CA8A04", "#92400E", "#171717",
];

// ---------- logos gerados ----------
export function logoSvgDataUrl(texto: string, cor: string, fg = "#FFFFFF") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" data-gerado="1"><rect width="120" height="120" rx="60" fill="${cor}"/><circle cx="60" cy="60" r="52" fill="none" stroke="${fg}" stroke-opacity=".25" stroke-width="2"/><text x="60" y="61" text-anchor="middle" dominant-baseline="central" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${texto.length > 2 ? 34 : 44}" fill="${fg}" letter-spacing="1">${texto}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** logo gerado automaticamente (iniciais) — deve acompanhar a cor do tema */
export const isGeneratedLogo = (url: string) => url.startsWith("data:image/svg+xml") && decodeURIComponent(url).includes('data-gerado="1"');
