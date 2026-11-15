"use client";
/**
 * Cliente HTTP da API do Cardápio Pro.
 * - base em NEXT_PUBLIC_API_URL; injeta o JWT da sessão (useAuth)
 * - 422 do checkout → CheckoutError · 402 de plano → PlanoBloqueadoError · 401 → logout + login
 * - mutações bem-sucedidas avisam as consultas desta aba (o SSE avisa as outras)
 */
import type { PlanoId, Recurso } from "@cardapio/shared/plans";
import { useAuth } from "@/lib/store/auth";
import { API_URL } from "./api-url";
import { ApiError, CheckoutError, PlanoBloqueadoError, isCheckoutCode } from "./errors";
import { notifyLocalChange } from "./live";

export { API_URL } from "./api-url";
export { ApiError, CheckoutError, PlanoBloqueadoError, isPlanoBloqueado } from "./errors";

type QueryValue = string | number | boolean | Date | readonly string[] | null | undefined;
export type Query = Record<string, QueryValue>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Query;
  /** envia o token da sessão (padrão: true quando houver) */
  auth?: boolean;
  signal?: AbortSignal;
  /** não avisa as consultas locais após a mutação (ex.: eventos de tracking) */
  silent?: boolean;
}

interface ErrorBody {
  statusCode?: number;
  message?: string | string[];
  code?: string;
  recurso?: Recurso;
  planoMinimo?: PlanoId;
}

export function buildQuery(q?: Query) {
  if (!q) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === "") continue;
    if (v instanceof Date) sp.set(k, v.toISOString());
    else if (Array.isArray(v)) {
      if (v.length) sp.set(k, v.join(","));
    } else sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

let redirecting = false;
function handleUnauthorized() {
  useAuth.getState().logout();
  if (typeof window === "undefined" || redirecting) return;
  const path = window.location.pathname;
  if (path.startsWith("/login")) return;
  redirecting = true;
  const papel = path.startsWith("/admin") ? "admin" : "dono";
  // recarga completa de propósito: limpa estado/consultas da sessão expirada (fora do ciclo do React)
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(path + window.location.search)}&papel=${papel}&expirada=1`);
}

const messageOf = (b: ErrorBody | undefined, fallback: string) => {
  const m = b?.message;
  if (Array.isArray(m)) return m.join(" · ");
  return m || fallback;
};

interface RawResponse {
  ok: boolean;
  status: number;
  statusText: string;
  text: string;
}

/** GETs idênticos em voo são compartilhados (várias telas refazendo a mesma consulta após um evento SSE) */
const inflight = new Map<string, Promise<RawResponse>>();

function send(url: string, method: string, headers: Record<string, string>, body: unknown, signal: AbortSignal | undefined, token: string | undefined): Promise<RawResponse> {
  const run = () =>
    fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal, cache: "no-store" }).then(async (r) => ({
      ok: r.ok,
      status: r.status,
      statusText: r.statusText,
      text: await r.text(),
    }));
  if (method !== "GET" || signal) return run();
  const key = `${token ?? ""} ${url}`;
  const cur = inflight.get(key);
  if (cur) return cur;
  const p = run().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const token = opts.auth === false ? undefined : useAuth.getState().session?.token;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = `${API_URL}${path}${buildQuery(opts.query)}`;
  let res: RawResponse;
  try {
    res = await send(url, method, headers, opts.body, opts.signal, token);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.", 0, "rede");
  }

  const text = res.text;
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const b = (data && typeof data === "object" ? data : undefined) as ErrorBody | undefined;
    const msg = messageOf(b, res.statusText || `Erro ${res.status}`);
    if (res.status === 401 && token) {
      handleUnauthorized();
      throw new ApiError("Sua sessão expirou. Entre novamente.", 401, b?.code);
    }
    if (res.status === 402 && b?.code === "plano" && b.recurso) throw new PlanoBloqueadoError(msg, b.recurso, b.planoMinimo ?? "premium");
    const code = b?.code;
    if (res.status === 422 && isCheckoutCode(code)) throw new CheckoutError(msg, code);
    throw new ApiError(msg, res.status, b?.code);
  }

  if (method !== "GET" && !opts.silent) notifyLocalChange();
  return data as T;
}

/** GET que devolve `undefined` em 404 (para services `... | undefined`) */
export async function apiMaybe<T>(path: string, opts: RequestOptions = {}): Promise<T | undefined> {
  try {
    return await api<T>(path, opts);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return undefined;
    throw e;
  }
}

/** escapa um segmento de rota */
export const seg = (s: string) => encodeURIComponent(s);
