import { hora, moeda } from "./format";
import type { FunnelEvent, FunnelEventType, JourneyStep, Order, OrderAttribution, TrackedLink, TrackingSession } from "./types";

const EVENT_LABEL: Record<FunnelEventType, string> = {
  landing_visita: "Visitou a landing page",
  landing_clique_pedido: 'Clicou em "Fazer pedido"',
  visita_cardapio: "Abriu o cardápio",
  ver_produto: "Viu",
  add_sacola: "Adicionou à sacola",
  inicio_checkout: "Iniciou o checkout",
  pagamento_gerado: "Gerou o pagamento",
  pedido_pago: "Pagamento confirmado",
};

/**
 * Jornada da compra: anúncio → landing → cardápio → sacola → pagamento.
 * Usa os eventos crus da sessão quando existem; senão sintetiza a partir da atribuição (histórico).
 */
export function buildJourney(order: Order, attr: OrderAttribution | undefined, sessionEventsRaw: FunnelEvent[], session: TrackingSession | undefined): JourneyStep[] {
  const orderId = order.id;
  const sessionEvents = [...sessionEventsRaw].sort((a, b) => a.em.localeCompare(b.em));
  // recorta só a jornada desta compra: depois do pedido pago anterior da mesma sessão e até o pagamento deste
  const fim = sessionEvents.findIndex((e) => e.tipo === "pedido_pago" && e.meta?.orderId === orderId);
  const ate = fim >= 0 ? fim + 1 : sessionEvents.length;
  let corte = 0;
  for (let i = 0; i < ate; i++) {
    const e = sessionEvents[i]!;
    if (e.tipo === "pedido_pago" && e.meta?.orderId && e.meta.orderId !== orderId) corte = i + 1;
  }
  const events = sessionEvents.slice(corte, ate).filter((e, i, arr) => {
    const prev = arr[i - 1];
    return !prev || prev.tipo !== e.tipo || prev.meta?.productId !== e.meta?.productId || new Date(e.em).getTime() - new Date(prev.em).getTime() > 3000;
  });
  const steps: JourneyStep[] = [];
  const campanha = order.origem.utm_campaign;
  const anuncio = campanha && !campanha.endsWith("_organico");

  if (events.length) {
    if ((anuncio || session?.linkId) && corte === 0)
      steps.push({ tipo: "clique_anuncio", em: session?.primeiraVisita ?? events[0]!.em, descricao: `Clicou no link ${campanha ?? ""} (${order.origem.utm_source ?? order.origem.origem})`.trim() });
    for (const e of events) {
      if (e.meta?.orderId && e.meta.orderId !== orderId && (e.tipo === "pedido_pago" || e.tipo === "pagamento_gerado")) continue;
      const desc =
        e.tipo === "ver_produto" || e.tipo === "add_sacola"
          ? `${EVENT_LABEL[e.tipo]} ${e.meta?.produto ?? ""}`.trim()
          : e.tipo === "pagamento_gerado"
            ? `${EVENT_LABEL[e.tipo]}${e.meta?.metodo === "pix_online" ? " (Pix)" : ""}${e.meta?.valor ? ` · ${moeda(e.meta.valor)}` : ""}`
            : EVENT_LABEL[e.tipo];
      steps.push({ tipo: e.tipo, em: e.em, descricao: desc });
    }
    return steps;
  }

  // histórico: jornada sintetizada a partir da atribuição
  const pagoEm = new Date(order.historico.find((h) => h.status === "novo")?.em ?? order.criadoEm).getTime();
  const inicio = attr ? new Date(attr.primeiraVisita).getTime() : pagoEm - 6 * 60_000;
  const span = Math.max(4 * 60_000, pagoEm - inicio);
  const at = (f: number) => new Date(inicio + span * f).toISOString();
  if (anuncio) steps.push({ tipo: "clique_anuncio", em: at(0), descricao: `Clicou no anúncio ${campanha} (${order.origem.utm_source ?? order.origem.origem})` });
  if (order.origem.passouLanding) {
    steps.push({ tipo: "landing_visita", em: at(0.01), descricao: EVENT_LABEL.landing_visita });
    steps.push({ tipo: "landing_clique_pedido", em: at(0.12), descricao: EVENT_LABEL.landing_clique_pedido });
  }
  steps.push({ tipo: "visita_cardapio", em: at(0.15), descricao: EVENT_LABEL.visita_cardapio });
  const first = order.itens[0];
  if (first) {
    steps.push({ tipo: "ver_produto", em: at(0.3), descricao: `Viu ${first.nome}` });
    steps.push({ tipo: "add_sacola", em: at(0.45), descricao: `Adicionou à sacola ${first.nome}` });
  }
  order.itens.slice(1, 3).forEach((it, i) => steps.push({ tipo: "add_sacola", em: at(0.5 + i * 0.08), descricao: `Adicionou à sacola ${it.nome}` }));
  steps.push({ tipo: "inicio_checkout", em: at(0.72), descricao: EVENT_LABEL.inicio_checkout });
  steps.push({
    tipo: "pagamento_gerado",
    em: order.metodoPagamento === "pix_online" ? order.criadoEm : at(0.9),
    descricao: `${EVENT_LABEL.pagamento_gerado}${order.metodoPagamento === "pix_online" ? " (Pix)" : ""} · ${moeda(order.total)}`,
  });
  if (order.status !== "cancelado" && order.status !== "aguardando_pagamento") steps.push({ tipo: "pedido_pago", em: new Date(pagoEm).toISOString(), descricao: EVENT_LABEL.pedido_pago });
  return steps.sort((a, b) => a.em.localeCompare(b.em));
}

/** Versão compacta em texto: "Clicou no anúncio x → visitou a landing 19:02 → ..." */
export const journeyToText = (steps: JourneyStep[]) => steps.map((s) => `${s.descricao} ${hora(s.em)}`).join(" → ");

export function buildLinkUrl(
  link: Pick<TrackedLink, "id" | "destino" | "productId" | "utm_source" | "utm_medium" | "utm_campaign" | "utm_content" | "utm_term">,
  slug: string,
  origin = typeof window !== "undefined" ? window.location.origin : "",
) {
  const path = link.destino === "landing" ? `/lp/${slug}` : `/${slug}`;
  const sp = new URLSearchParams();
  if (link.destino === "produto" && link.productId) sp.set("produto", link.productId);
  sp.set("utm_source", link.utm_source);
  sp.set("utm_medium", link.utm_medium);
  sp.set("utm_campaign", link.utm_campaign);
  if (link.utm_content) sp.set("utm_content", link.utm_content);
  if (link.utm_term) sp.set("utm_term", link.utm_term);
  sp.set("lid", link.id);
  return `${origin}${path}?${sp.toString()}`;
}

