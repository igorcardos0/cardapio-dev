import { api, apiMaybe, seg } from "@/lib/api";
import { buildLinkUrl } from "@cardapio/shared/journey";
import type { TrackingParams } from "@/lib/tracking/normalize";
import type { DestinoLink, Dispositivo, FunnelEvent, FunnelEventType, JourneyStep, TrackedLink, TrackingSession } from "@/lib/types";

export { buildLinkUrl, journeyToText } from "@cardapio/shared/journey";

// ---------------------------------------------------------------------------
// Sessões e eventos (rotas públicas: cardápio e landing)
// ---------------------------------------------------------------------------
export interface StartSessionInput {
  restaurantId: string;
  params: TrackingParams;
  referrer?: string;
  page: "landing" | "cardapio";
  /** sessionId já conhecido (vindo da landing via ?sid= ou salvo no navegador) */
  sid?: string;
  dispositivo: Dispositivo;
}

/** Cria ou continua a sessão de rastreamento (landing → cardápio mantêm o mesmo sessionId) */
export async function startSession(input: StartSessionInput): Promise<TrackingSession> {
  return api<TrackingSession>("/public/tracking/sessions", { method: "POST", body: input, auth: false, silent: true });
}

export async function getSession(sessionId: string): Promise<TrackingSession | undefined> {
  return apiMaybe<TrackingSession>(`/public/tracking/sessions/${seg(sessionId)}`, { auth: false });
}

export async function trackEvent(e: { restaurantId: string; sessionId: string; tipo: FunnelEventType; meta?: FunnelEvent["meta"] }) {
  await api<unknown>("/public/tracking/events", { method: "POST", body: e, auth: false, silent: true });
}

export async function listSessions(restaurantId?: string): Promise<TrackingSession[]> {
  return api<TrackingSession[]>("/tracking/sessions", { query: { restaurantId } });
}

export async function listLiveEvents(restaurantId?: string): Promise<FunnelEvent[]> {
  return api<FunnelEvent[]>("/tracking/events", { query: { restaurantId } });
}

/** jornada anúncio → landing → cardápio → pagamento */
export async function getJourney(orderId: string): Promise<JourneyStep[]> {
  return api<JourneyStep[]>(`/orders/${seg(orderId)}/journey`);
}

// ---------------------------------------------------------------------------
// Links rastreados (recurso "links_rastreados" do plano)
// ---------------------------------------------------------------------------
type LinkComRestaurante = TrackedLink & { slug: string; restaurantNome: string };

/** a URL final é montada com a origem atual do navegador (a API usa PUBLIC_WEB_URL) */
const withLocalUrl = <T extends TrackedLink & { slug?: string }>(l: T): T =>
  typeof window !== "undefined" && l.slug ? { ...l, urlFinal: buildLinkUrl(l, l.slug, window.location.origin) } : l;

export async function listLinks(restaurantId?: string): Promise<LinkComRestaurante[]> {
  const links = await api<LinkComRestaurante[]>("/links", { query: { restaurantId } });
  return links.map(withLocalUrl);
}

export interface NewLinkInput {
  restaurantId: string;
  nome: string;
  destino: DestinoLink;
  productId?: string;
  preset: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content?: string;
  utm_term?: string;
}

export async function createLink(input: NewLinkInput): Promise<TrackedLink> {
  const link = await api<TrackedLink & { slug?: string }>("/links", { method: "POST", body: input });
  return withLocalUrl(link);
}

export async function deleteLink(id: string) {
  await api<unknown>(`/links/${seg(id)}`, { method: "DELETE" });
}
