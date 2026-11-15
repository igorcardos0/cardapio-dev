"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthSession } from "@/lib/types";

interface AuthStore {
  /** `{ role, restaurantId, nome, email, token, impersonando }` — token = JWT da API (dono/admin) */
  session: AuthSession | null;
  hydrated: boolean;
  /** token já conferido com GET /auth/me nesta carga da página */
  verifiedToken?: string;
  login: (s: AuthSession) => void;
  logout: () => void;
  /** admin passa a ver o painel de um restaurante com o próprio token */
  impersonate: (restaurantId: string) => void;
  stopImpersonating: () => void;
  markVerified: (token: string) => void;
}

export const useAuth = create<AuthStore>()(
  persist(
    (set, get) => ({
      session: null,
      hydrated: false,
      verifiedToken: undefined,
      login: (session) => set({ session }),
      logout: () => set({ session: null, verifiedToken: undefined }),
      impersonate: (restaurantId) => {
        const s = get().session;
        if (s?.role !== "admin") return;
        set({ session: { ...s, restaurantId, impersonando: true } });
      },
      stopImpersonating: () => {
        const s = get().session;
        if (!s) return;
        set({ session: { ...s, restaurantId: undefined, impersonando: undefined } });
      },
      markVerified: (token) => set({ verifiedToken: token }),
    }),
    {
      name: "cardapio-auth",
      skipHydration: true,
      partialize: (s) => ({ session: s.session }),
      onRehydrateStorage: () => () => useAuth.setState({ hydrated: true }),
    },
  ),
);
