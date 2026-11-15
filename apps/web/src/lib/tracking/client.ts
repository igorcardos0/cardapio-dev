"use client";
/**
 * Tracking no navegador: captura UTMs/click ids/referrer, mantém o sessionId entre landing e cardápio
 * (localStorage + cookie 1st-party de 30 dias), registra eventos do funil e loga os eventos de pixel (modo demo).
 */
import { startSession, trackEvent } from "@/lib/services/tracking";
import type { FunnelEvent, FunnelEventType, Pixels, TrackingSession } from "@/lib/types";
import { CLICK_KEYS, UTM_KEYS, detectDevice, readTrackingParams, type TrackingParams } from "./normalize";

const sidKey = (restaurantId: string) => `cardapio-sid:${restaurantId}`;
const cookieName = (restaurantId: string) => `cp_sid_${restaurantId}`;

export function getStoredSid(restaurantId: string): string | undefined {
  try {
    const ls = localStorage.getItem(sidKey(restaurantId));
    if (ls) return ls;
  } catch {
    /* noop */
  }
  const m = document.cookie.match(new RegExp(`(?:^|; )${cookieName(restaurantId)}=([^;]+)`));
  return m ? decodeURIComponent(m[1]!) : undefined;
}

function storeSid(restaurantId: string, sid: string) {
  try {
    localStorage.setItem(sidKey(restaurantId), sid);
  } catch {
    /* noop */
  }
  document.cookie = `${cookieName(restaurantId)}=${encodeURIComponent(sid)}; max-age=${60 * 60 * 24 * 30}; path=/; samesite=lax`;
}

// ---- pixels (demo: só console) -------------------------------------------
let currentPixels: Pixels = {};
const PIXEL_MAP: Partial<Record<FunnelEventType, string>> = {
  landing_visita: "PageView",
  visita_cardapio: "PageView",
  ver_produto: "ViewContent",
  add_sacola: "AddToCart",
  inicio_checkout: "InitiateCheckout",
  pedido_pago: "Purchase",
};

function logPixel(tipo: FunnelEventType, meta?: FunnelEvent["meta"]) {
  const ev = PIXEL_MAP[tipo];
  if (!ev) return;
  if (currentPixels.metaPixelId)
    console.info(`%c[Meta Pixel demo]%c fbq('track', '${ev}')`, "color:#1877F2;font-weight:bold", "color:inherit", { pixelId: currentPixels.metaPixelId, ...meta });
  if (currentPixels.ga4Id) {
    const ga = { PageView: "page_view", ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" }[ev];
    console.info(`%c[GA4 demo]%c gtag('event', '${ga}')`, "color:#E37400;font-weight:bold", "color:inherit", { measurementId: currentPixels.ga4Id, ...meta });
  }
  if (currentPixels.googleAdsId && ev === "Purchase")
    console.info(`%c[Google Ads demo]%c gtag('event', 'conversion')`, "color:#34A853;font-weight:bold", "color:inherit", { sendTo: currentPixels.googleAdsId, ...meta });
}

// ---- API -----------------------------------------------------------------
const inicializados = new Map<string, Promise<TrackingSession>>();
let current: { restaurantId: string; sessionId: string } | null = null;

export interface InitTrackingOptions {
  restaurantId: string;
  page: "landing" | "cardapio";
  pixels?: Pixels;
}

/** Chame uma vez ao abrir a landing ou o cardápio. Idempotente por página/carregamento. */
export function initTracking({ restaurantId, page, pixels }: InitTrackingOptions): Promise<TrackingSession> {
  currentPixels = pixels ?? {};
  const key = `${restaurantId}:${page}:${window.location.search}`;
  const cached = inicializados.get(key);
  if (cached) return cached;
  const params = readTrackingParams(window.location.search);
  const sid = params.sid ?? getStoredSid(restaurantId);
  const referrer = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : undefined;
  const p = startSession({
    restaurantId,
    params,
    referrer,
    page,
    sid,
    dispositivo: detectDevice(navigator.userAgent, window.innerWidth),
  }).then(async (session) => {
    storeSid(restaurantId, session.sessionId);
    current = { restaurantId, sessionId: session.sessionId };
    await track(restaurantId, page === "landing" ? "landing_visita" : "visita_cardapio");
    return session;
  });
  inicializados.set(key, p);
  return p;
}

export function currentSessionId(restaurantId: string): string | undefined {
  if (current?.restaurantId === restaurantId) return current.sessionId;
  return getStoredSid(restaurantId);
}

export async function track(restaurantId: string, tipo: FunnelEventType, meta?: FunnelEvent["meta"]) {
  const sessionId = currentSessionId(restaurantId);
  logPixel(tipo, meta);
  if (!sessionId) return;
  await trackEvent({ restaurantId, sessionId, tipo, meta });
}

/** URL do cardápio repassando sessão + UTMs (usado no botão "Fazer pedido" da landing) */
export function menuUrlFromLanding(slug: string, session: TrackingSession, extra?: TrackingParams) {
  const sp = new URLSearchParams();
  sp.set("sid", session.sessionId);
  const current = readTrackingParams(window.location.search);
  for (const k of UTM_KEYS) {
    const v = current[k] ?? session[k];
    if (v) sp.set(k, v);
  }
  for (const k of CLICK_KEYS) {
    const v = current[k] ?? session[k];
    if (v) sp.set(k, v);
  }
  const lid = current.lid ?? session.linkId;
  if (lid) sp.set("lid", lid);
  for (const [k, v] of Object.entries(extra ?? {})) if (v) sp.set(k, v);
  return `/${slug}?${sp.toString()}`;
}
