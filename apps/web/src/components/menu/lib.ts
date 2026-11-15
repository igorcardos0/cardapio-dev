import type { DeliveryZone, Horario, Product, Restaurant, Selo } from "@/lib/types";

/** preço efetivo do produto (promoção quando houver) */
export const precoFinal = (p: Pick<Product, "preco" | "precoPromocional">) =>
  p.precoPromocional != null && p.precoPromocional < p.preco ? p.precoPromocional : p.preco;

/** % de desconto inteiro (0 quando não há promoção) */
export const descontoPct = (p: Pick<Product, "preco" | "precoPromocional">) =>
  p.precoPromocional != null && p.precoPromocional < p.preco ? Math.round((1 - p.precoPromocional / p.preco) * 100) : 0;

export const menorTaxa = (zones: DeliveryZone[]) => (zones.length ? Math.min(...zones.map((z) => z.taxa)) : undefined);

/** "Frete grátis acima de R$ 60" → 60 (mesma regra do service de pedidos) */
export function freteGratisAcima(destaque?: string): number | undefined {
  const m = destaque?.match(/frete grátis acima de R\$ ?(\d+)/i);
  return m ? Number(m[1]) : undefined;
}

/** normaliza para busca sem acento/caixa */
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export const isDataUrl = (src: string) => src.startsWith("data:") || src.startsWith("blob:");

export const SELO_LABEL: Record<Selo, string> = {
  "mais-pedido": "Mais pedido",
  novo: "Novo",
  promo: "Promoção",
  vegano: "Vegano",
  picante: "Picante",
};

export const tempoEntregaLabel = (r: Pick<Restaurant, "entrega">) => `${r.entrega.tempoEntregaMin}–${r.entrega.tempoEntregaMax} min`;

const fmtH = (hhmm: string) => {
  const [h, m] = hhmm.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

/** "Hoje: 18h às 23h30" */
export function horarioHoje(horarios: Horario[], now = new Date()) {
  const h = horarios.find((x) => x.dia === now.getDay());
  if (!h || !h.aberto) return "Hoje: fechado";
  return `Hoje: ${fmtH(h.abre)} às ${fmtH(h.fecha)}`;
}

/** lê um parâmetro da URL atual (somente no cliente) */
export function readUrlParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(name);
}

export const isPreviewUrl = () => readUrlParam("preview") === "1";
