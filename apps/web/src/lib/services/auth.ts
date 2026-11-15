"use client";

import { api } from "@/lib/api";
import { DEMO_ADMIN_EMAIL, DEMO_PASSWORD } from "@/lib/demo";
import { useAuth } from "@/lib/store/auth";
import { listRestaurants } from "./restaurants";
import type { AuthSession, User } from "@/lib/types";

export interface LoginResponse {
  token: string;
  user: User;
}

const toSession = (token: string, user: User): AuthSession => ({
  role: user.role,
  restaurantId: user.restaurantId,
  nome: user.nome,
  email: user.email,
  token,
});

/** POST /auth/login → grava a sessão (JWT) no useAuth */
export async function signIn(email: string, senha: string): Promise<AuthSession> {
  const r = await api<LoginResponse>("/auth/login", { method: "POST", body: { email: email.trim().toLowerCase(), senha }, auth: false, silent: true });
  const session = toSession(r.token, r.user);
  useAuth.getState().login(session);
  useAuth.getState().markVerified(r.token);
  return session;
}

/** login com as contas do seed (modo demo) */
export const signInDemo = (email: string = DEMO_ADMIN_EMAIL) => signIn(email, DEMO_PASSWORD);

export const getMe = () => api<User>("/auth/me");

/**
 * Confere o token salvo (GET /auth/me). 401 → o cliente HTTP faz logout e manda para o login.
 * Atualiza nome/e-mail e, para o dono, o restaurante da conta.
 */
export async function verifySession(): Promise<void> {
  const s = useAuth.getState().session;
  if (!s?.token) return;
  const user = await getMe();
  const cur = useAuth.getState().session;
  if (!cur || cur.token !== s.token) return;
  useAuth.getState().login({
    ...cur,
    role: user.role,
    nome: user.nome,
    email: user.email,
    restaurantId: user.role === "dono" ? user.restaurantId : cur.restaurantId,
  });
  useAuth.getState().markVerified(s.token);
}

export function signOut() {
  useAuth.getState().logout();
}

/** acesso rápido do modo demo: admin ou dono do restaurante (e-mail do dono vem da lista pública) */
export async function signInDemoAs(role: "dono" | "admin", restaurantId = "rst_1"): Promise<AuthSession> {
  if (role === "admin") return signInDemo(DEMO_ADMIN_EMAIL);
  const restaurants = await listRestaurants();
  const r = restaurants.find((x) => x.id === restaurantId) ?? restaurants[0];
  if (!r?.dono?.email) throw new Error("Restaurante de demonstração não encontrado");
  return signInDemo(r.dono.email);
}

/** troca a senha do usuário logado (POST /auth/change-password) */
export async function changePassword(senhaAtual: string, novaSenha: string) {
  await api<unknown>("/auth/change-password", { method: "POST", body: { senhaAtual, novaSenha }, silent: true });
}
