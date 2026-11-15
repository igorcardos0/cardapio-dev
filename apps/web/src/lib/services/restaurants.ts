import { PALETAS_SEGMENTO } from "@/lib/mock/catalog";
import { API_URL, api, apiMaybe, seg } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { useAuth } from "@/lib/store/auth";
import type { ActivityLog, Category, DadosCadastrais, DeliveryZone, Endereco, LandingPage, PlanoId, Product, Restaurant, Segmento, StatusRestaurante, Tema } from "@/lib/types";

export async function listRestaurants(): Promise<Restaurant[]> {
  return api<Restaurant[]>("/restaurants", { auth: false });
}

export async function getRestaurant(id: string): Promise<Restaurant | undefined> {
  return apiMaybe<Restaurant>(`/restaurants/${seg(id)}`);
}

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | undefined> {
  return apiMaybe<Restaurant>(`/public/restaurants/${seg(slug)}`, { auth: false });
}

export interface MenuData {
  restaurant: Restaurant;
  categories: Category[];
  products: Product[];
  zones: DeliveryZone[];
}

/** resultado de uma página pública (cardápio/landing) que pode ainda não ter sido publicada */
export type PublicResult<T> =
  | { kind: "ok"; data: T }
  /** 404 `nao_publicado`: a página mostra "Em breve" (nome/logo quando disponíveis) */
  | { kind: "nao_publicado"; nome?: string; logoUrl?: string }
  | { kind: "nao_encontrado" };

/** token salvo (o iframe de preview pode buscar antes do zustand reidratar) */
function storedToken(): string | undefined {
  const t = useAuth.getState().session?.token;
  if (t) return t;
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem("cardapio-auth");
    const parsed = raw ? (JSON.parse(raw) as { state?: { session?: { token?: string } | null } }) : undefined;
    return parsed?.state?.session?.token;
  } catch {
    return undefined;
  }
}

/** GET com o token do dono/admin, sem o fluxo de "sessão expirada" (páginas públicas nunca redirecionam para o login) */
async function getAsOwner<T>(path: string): Promise<T | undefined> {
  const token = storedToken();
  if (!token) return undefined;
  try {
    const r = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!r.ok) return undefined;
    return (await r.json()) as T;
  } catch {
    return undefined;
  }
}

/** busca pública; em 404 `nao_publicado` tenta como dono/admin (pré-visualização) */
async function getPublic<T>(path: string, slug: string): Promise<PublicResult<T>> {
  try {
    return { kind: "ok", data: await api<T>(path, { auth: false }) };
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    if (e.code !== "nao_publicado") return { kind: "nao_encontrado" };
    const owner = await getAsOwner<T>(path);
    if (owner) return { kind: "ok", data: owner };
    // nome e logo para a página "Em breve" (a rota resumida do restaurante continua pública)
    const r = await apiMaybe<Restaurant>(`/public/restaurants/${seg(slug)}`, { auth: false }).catch(() => undefined);
    return { kind: "nao_publicado", nome: r?.nome, logoUrl: r?.logoUrl };
  }
}

/** cardápio público com estado de publicação */
export const getMenuPublic = (slug: string) => getPublic<MenuData>(`/public/menu/${seg(slug)}`, slug);

/** landing pública com estado de publicação */
export const getLandingPublic = (slug: string) => getPublic<{ restaurant: Restaurant; landing: LandingPage }>(`/public/landing/${seg(slug)}`, slug);

/** Dados públicos do cardápio: categorias ativas, produtos ordenados e zonas ativas (`undefined` se não existe ou não foi publicado) */
export async function getMenu(slug: string): Promise<MenuData | undefined> {
  const r = await getMenuPublic(slug);
  return r.kind === "ok" ? r.data : undefined;
}

/** a API regenera o logo gerado (iniciais) quando o tema muda */
export async function updateRestaurant(id: string, patch: Partial<Omit<Restaurant, "id">>): Promise<Restaurant> {
  return api<Restaurant>(`/restaurants/${seg(id)}`, { method: "PATCH", body: patch });
}

export const updateTheme = (id: string, tema: Tema) => updateRestaurant(id, { tema });

/** a API registra a atividade ("Restaurante suspenso/reativado"); `autor` mantido por compatibilidade */
export async function setRestaurantStatus(id: string, status: StatusRestaurante, autor = "Super admin") {
  void autor;
  return api<Restaurant>(`/admin/restaurants/${seg(id)}/status`, { method: "PATCH", body: { status } });
}

/** troca o plano do restaurante (a API atualiza a assinatura e registra a atividade) */
export async function setRestaurantPlan(id: string, plano: PlanoId) {
  return api<Restaurant>(`/admin/restaurants/${seg(id)}/plan`, { method: "PATCH", body: { plano } });
}

export async function isSlugAvailable(slug: string, exceptId?: string) {
  if (!slug.trim()) return false;
  const r = await api<{ available: boolean }>("/restaurants/slug-available", { query: { slug, exceptId } });
  return r.available;
}

export async function logActivity(restaurantId: string | undefined, autor: string, acao: string) {
  await api<unknown>("/activity", { method: "POST", body: { restaurantId, autor, acao } });
}

export async function listActivity(restaurantId?: string): Promise<ActivityLog[]> {
  return api<ActivityLog[]>("/activity", { query: { restaurantId } });
}

export interface NewRestaurantInput {
  nome: string;
  slug: string;
  descricao: string;
  segmento: Segmento;
  telefone: string;
  /** WhatsApp da loja (padrão: telefone) */
  whatsapp?: string;
  /** e-mail da loja (padrão: e-mail do dono) */
  email?: string;
  /** compat. v1 — também enviados dentro de `endereco` */
  bairro: string;
  rua: string;
  numero: string;
  endereco?: Endereco;
  cadastro?: DadosCadastrais;
  dono: { nome: string; email: string; whatsapp: string; senha?: string };
  tema: Tema;
  trial: boolean;
  usarCardapioExemplo: boolean;
  /** padrão: básico */
  plano?: PlanoId;
  /** padrão: false (nasce em configuração, com página "Em breve") */
  publicar?: boolean;
}

export interface NewRestaurantResult {
  restaurant: Restaurant;
  /** senhaTemporaria ausente = o e-mail já tinha conta (mantém a senha atual) */
  acesso?: { email: string; senhaTemporaria?: string };
}

/** Cadastro de cliente pelo admin: a API cria restaurante, dono, cardápio, landing, zonas e assinatura */
export async function createRestaurant(input: NewRestaurantInput): Promise<NewRestaurantResult> {
  const r = await api<NewRestaurantResult | Restaurant>("/admin/restaurants", { method: "POST", body: { ...input, plano: input.plano ?? "basico" } });
  // API v1 respondia só o Restaurant
  if ("restaurant" in r && r.restaurant) return r;
  return { restaurant: r as Restaurant };
}

/** gera uma nova senha temporária para o dono (admin) */
export async function resetOwnerPassword(restaurantId: string) {
  return api<{ senhaTemporaria: string; email?: string }>(`/admin/restaurants/${seg(restaurantId)}/reset-password`, { method: "POST" });
}

/** publica (ou despublica) o cardápio e a landing */
export async function setPublished(restaurantId: string, publicado: boolean) {
  return api<Restaurant>(`/restaurants/${seg(restaurantId)}/publish`, { method: "POST", body: { publicado } });
}

export const paletasPorSegmento = () => PALETAS_SEGMENTO;
