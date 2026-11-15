import type { Dispositivo, OrigemNormalizada } from "./types";

export interface TrackingParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  lid?: string;
  sid?: string;
}

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export const CLICK_KEYS = ["fbclid", "gclid", "ttclid"] as const;

export function readTrackingParams(search: URLSearchParams | string): TrackingParams {
  const sp = typeof search === "string" ? new URLSearchParams(search) : search;
  const out: TrackingParams = {};
  for (const k of [...UTM_KEYS, ...CLICK_KEYS, "lid", "sid"] as const) {
    const v = sp.get(k);
    if (v) out[k] = v.slice(0, 200);
  }
  return out;
}

/** Normaliza a origem a partir de UTMs, click ids e referrer */
export function normalizeOrigem(p: TrackingParams, referrer?: string): OrigemNormalizada {
  const src = (p.utm_source ?? "").toLowerCase();
  const med = (p.utm_medium ?? "").toLowerCase();
  if (src) {
    if (/insta|^ig$/.test(src)) return "instagram";
    if (/facebook|^fb$|meta/.test(src)) return "facebook";
    if (/google|gads|adwords/.test(src)) return "google";
    if (/tiktok|^tt$/.test(src)) return "tiktok";
    if (/whats|^wa$|zap/.test(src)) return "whatsapp";
    if (/qr/.test(src) || /qr|mesa/.test(med)) return "qr_mesa";
    if (/site|blog|web/.test(src)) return "site_proprio";
    return "outro";
  }
  if (p.fbclid) return "facebook";
  if (p.gclid) return "google";
  if (p.ttclid) return "tiktok";
  const ref = (referrer ?? "").toLowerCase();
  if (!ref) return "direto";
  if (ref.includes("instagram.")) return "instagram";
  if (ref.includes("facebook.") || ref.includes("fb.")) return "facebook";
  if (ref.includes("google.")) return "google";
  if (ref.includes("tiktok.")) return "tiktok";
  if (ref.includes("whatsapp") || ref.includes("wa.me")) return "whatsapp";
  return "outro";
}

export function detectDevice(ua: string, width?: number): Dispositivo {
  if (/ipad|tablet/i.test(ua) || (width && width >= 768 && width < 1024 && /mobile/i.test(ua))) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "mobile";
  return "desktop";
}

export const ORIGEM_LABEL: Record<OrigemNormalizada, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  google: "Google",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  site_proprio: "Site próprio",
  qr_mesa: "QR da mesa",
  direto: "Direto",
  outro: "Outro",
};

/** presets de origem para o gerador de links rastreados */
export const LINK_PRESETS = [
  { id: "instagram_stories", label: "Instagram Stories", utm_source: "instagram", utm_medium: "stories" },
  { id: "instagram_feed", label: "Instagram Feed", utm_source: "instagram", utm_medium: "feed" },
  { id: "facebook_ads", label: "Facebook Ads", utm_source: "facebook", utm_medium: "paid_social" },
  { id: "google_ads", label: "Google Ads", utm_source: "google", utm_medium: "cpc" },
  { id: "tiktok", label: "TikTok", utm_source: "tiktok", utm_medium: "paid_social" },
  { id: "whatsapp", label: "WhatsApp", utm_source: "whatsapp", utm_medium: "broadcast" },
  { id: "site_proprio", label: "Site próprio", utm_source: "site", utm_medium: "referral" },
  { id: "qr_mesa", label: "QR de mesa", utm_source: "qrcode", utm_medium: "offline" },
] as const;
