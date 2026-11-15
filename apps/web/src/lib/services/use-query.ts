"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeLive } from "@/lib/live";

export interface QueryState<T> {
  data: T | undefined;
  /** true só no primeiro carregamento (mostra skeleton); revalidações são silenciosas */
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

/** intervalo para juntar rajadas de eventos de tempo real numa única revalidação */
const LIVE_DEBOUNCE_MS = 250;

/**
 * Executa um service assíncrono e o reexecuta automaticamente quando os dados mudam
 * (evento SSE da API em `/events` — qualquer aba/usuário — ou mutação feita nesta aba). Stale-while-revalidate.
 *
 *   const { data, loading } = useQuery(() => listOrders({ restaurantId }), [restaurantId]);
 */
export function useQuery<T>(fn: () => Promise<T>, deps: readonly unknown[], opts: { enabled?: boolean; live?: boolean } = {}): QueryState<T> {
  const { enabled = true, live = true } = opts;
  const depsKey = JSON.stringify([enabled, ...deps]);
  const [state, setState] = useState<{ key: string; data: T | undefined; loading: boolean; error: Error | undefined }>({ key: depsKey, data: undefined, loading: true, error: undefined });
  // dependências mudaram: reinicia o estado durante o render (padrão recomendado pelo React)
  if (state.key !== depsKey) setState({ key: depsKey, data: undefined, loading: true, error: undefined });
  const fnRef = useRef(fn);
  const seq = useRef(0);
  useEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback((key: string) => {
    const id = ++seq.current;
    fnRef
      .current()
      .then((v) => {
        if (id !== seq.current) return;
        setState({ key, data: v, loading: false, error: undefined });
      })
      .catch((e: unknown) => {
        if (id !== seq.current) return;
        console.error("[useQuery] falha na consulta", e);
        // revalidação falhou: mantém os dados anteriores e expõe o erro
        setState((s) => ({ ...s, key, loading: false, error: e instanceof Error ? e : new Error(String(e)) }));
      });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    run(depsKey);
  }, [enabled, run, depsKey]);

  useEffect(() => {
    if (!enabled || !live) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = subscribeLive(() => {
      clearTimeout(timer);
      timer = setTimeout(() => run(depsKey), LIVE_DEBOUNCE_MS);
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, [enabled, live, run, depsKey]);

  return { data: state.data, loading: enabled && state.loading, error: state.error, refetch: () => run(depsKey) };
}

/** executa uma mutação de service com estado de "salvando" */
export function useMutation<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const mutate = useCallback(
    async (...args: A) => {
      setPending(true);
      try {
        return await fn(...args);
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { mutate, pending };
}
