"use client";

import { useEffect, useRef } from "react";
import { ETAPAS_ONBOARDING, onboardingDe } from "@cardapio/shared/defaults";
import { updateRestaurant } from "@/lib/services/restaurants";
import type { EtapaOnboarding, Onboarding, Restaurant } from "@/lib/types";

export { ETAPAS_ONBOARDING };
export type EtapaInfo = (typeof ETAPAS_ONBOARDING)[number] & { index: number; feita: boolean };

/** etapas da configuração guiada com status e progresso */
export function onboardingStatus(r: Pick<Restaurant, "onboarding">) {
  const ob = onboardingDe(r);
  const etapas: EtapaInfo[] = ETAPAS_ONBOARDING.map((e, index) => ({ ...e, index, feita: e.id === "publicar" ? ob.publicado : ob.concluidas.includes(e.id) }));
  const feitas = etapas.filter((e) => e.feita).length;
  return {
    onboarding: ob,
    etapas,
    feitas,
    total: etapas.length,
    progresso: feitas / etapas.length,
    publicado: ob.publicado,
    proxima: etapas.find((e) => !e.feita),
  };
}

/** etapa cuja página é `pathname` */
export const etapaDaRota = (pathname: string) => ETAPAS_ONBOARDING.find((e) => e.rota === pathname);

/** marca/desmarca uma etapa como concluída (PATCH /restaurants/:id {onboarding}) */
export async function marcarEtapa(r: Pick<Restaurant, "id" | "onboarding">, etapa: EtapaOnboarding, feita = true) {
  const ob = onboardingDe(r);
  const set = new Set(ob.concluidas);
  if (feita) set.add(etapa);
  else set.delete(etapa);
  const onboarding: Onboarding = { ...ob, concluidas: ETAPAS_ONBOARDING.map((e) => e.id).filter((id) => set.has(id)) };
  return updateRestaurant(r.id, { onboarding });
}

export const rotaOnboarding = (rota: string) => `${rota}?onboarding=1`;

// ---------------------------------------------------------------------------
// "Salvar e continuar": a barra pede às páginas que salvem antes de avançar.
// Páginas que querem participar usam `useOnboardingSave(handler)`; as que não
// usam simplesmente avançam (o usuário salva pelo botão da própria página).
// ---------------------------------------------------------------------------
const EVENT = "cardapio:onboarding-save";

interface SaveDetail {
  pending: Promise<boolean | void>[];
}

/** dispara o pedido de salvar; resolve `false` se algum handler recusou/falhou */
export async function requestOnboardingSave(): Promise<boolean> {
  const detail: SaveDetail = { pending: [] };
  window.dispatchEvent(new CustomEvent<SaveDetail>(EVENT, { detail }));
  try {
    const results = await Promise.all(detail.pending);
    return results.every((r) => r !== false);
  } catch {
    return false;
  }
}

/** registra o "salvar" da página para a barra de configuração guiada. Retorne `false` para não avançar. */
export function useOnboardingSave(handler: () => Promise<boolean | void> | boolean | void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<SaveDetail>).detail;
      d?.pending.push(Promise.resolve(ref.current()));
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
}
