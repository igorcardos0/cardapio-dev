"use client";
/**
 * Tempo real: um único EventSource (SSE) em `${API}/events` compartilhado por todas as consultas.
 * Cada mutação na API emite `{entity, restaurantId, id}`; os assinantes refazem as consultas.
 * Mutações feitas nesta aba também avisam localmente (resposta imediata mesmo sem SSE).
 */
import { API_URL } from "./api-url";

export interface LiveEvent {
  entity: string;
  restaurantId?: string;
  id?: string;
  /** true quando veio desta aba (mutação local) ou de uma reconexão */
  local?: boolean;
}

type Listener = (e: LiveEvent) => void;

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let closeTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 1000;
let hadError = false;

function emit(e: LiveEvent) {
  for (const l of [...listeners]) {
    try {
      l(e);
    } catch (err) {
      console.error("[live] listener falhou", err);
    }
  }
}

function connect() {
  if (typeof window === "undefined" || typeof EventSource === "undefined" || source) return;
  const es = new EventSource(`${API_URL}/events`);
  source = es;
  es.onopen = () => {
    retryDelay = 1000;
    // reconectou depois de uma queda: pode ter perdido eventos → refaz tudo
    if (hadError) emit({ entity: "*", local: true });
    hadError = false;
  };
  es.onmessage = (ev: MessageEvent<string>) => {
    try {
      const data = JSON.parse(ev.data) as Partial<LiveEvent>;
      if (data && typeof data.entity === "string") emit({ entity: data.entity, restaurantId: data.restaurantId, id: data.id });
    } catch {
      /* heartbeat ou mensagem fora do formato */
    }
  };
  es.onerror = () => {
    hadError = true;
    // o navegador reconecta sozinho enquanto CONNECTING; se fechou de vez, reconectamos com backoff
    if (es.readyState === EventSource.CLOSED) {
      es.close();
      if (source === es) source = null;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        if (listeners.size) connect();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30_000);
    }
  };
}

function disconnect() {
  clearTimeout(retryTimer);
  source?.close();
  source = null;
}

/** assina os eventos de tempo real (abre a conexão SSE sob demanda) */
export function subscribeLive(l: Listener): () => void {
  listeners.add(l);
  clearTimeout(closeTimer);
  connect();
  return () => {
    listeners.delete(l);
    if (!listeners.size) {
      // mantém a conexão alguns segundos para sobreviver à troca de página
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (!listeners.size) disconnect();
      }, 10_000);
    }
  };
}

/** avisa as consultas desta aba que algo mudou (chamado pelo cliente HTTP após mutações) */
export function notifyLocalChange(entity = "*") {
  emit({ entity, local: true });
}
