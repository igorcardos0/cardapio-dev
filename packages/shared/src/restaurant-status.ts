import type { DiaSemana, Restaurant } from "./types";

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

const fmtHora = (hhmm: string) => {
  const [h, m] = hhmm.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

export interface OpenStatus {
  aberto: boolean;
  /** "Aberto agora" | "Fechado · abre às 18h" | "Fechado · abre amanhã às 11h" */
  label: string;
  /** "Fecha às 23h30" quando aberto */
  detalhe?: string;
  proximaAbertura?: Date;
  manual: boolean;
}

/** Status de funcionamento: manual (forçado no painel) ou automático pelo horário */
export function getOpenStatus(r: Pick<Restaurant, "horarios" | "aberturaManual">, now = new Date()): OpenStatus {
  const dow = now.getDay() as DiaSemana;
  const minNow = now.getHours() * 60 + now.getMinutes();
  const hoje = r.horarios.find((h) => h.dia === dow);
  const ontem = r.horarios.find((h) => h.dia === (((dow + 6) % 7) as DiaSemana));

  const abertoAuto = (() => {
    if (hoje?.aberto) {
      const a = toMin(hoje.abre);
      let f = toMin(hoje.fecha);
      if (f <= a) f += 24 * 60;
      if (minNow >= a && minNow < f) return { fecha: hoje.fecha };
    }
    // horário de ontem que passa da meia-noite
    if (ontem?.aberto) {
      const a = toMin(ontem.abre);
      const f = toMin(ontem.fecha);
      if (f <= a && minNow < f) return { fecha: ontem.fecha };
    }
    return null;
  })();

  const proxima = (): { date: Date; label: string } | undefined => {
    for (let i = 0; i < 8; i++) {
      const dia = ((dow + i) % 7) as DiaSemana;
      const h = r.horarios.find((x) => x.dia === dia);
      if (!h?.aberto) continue;
      const a = toMin(h.abre);
      if (i === 0 && a <= minNow) continue;
      const date = new Date(now);
      date.setDate(now.getDate() + i);
      date.setHours(Math.floor(a / 60), a % 60, 0, 0);
      const quando = i === 0 ? "" : i === 1 ? "amanhã " : `${DIAS[dia]} `;
      return { date, label: `abre ${quando}às ${fmtHora(h.abre)}` };
    }
    return undefined;
  };

  if (r.aberturaManual === "aberto") return { aberto: true, label: "Aberto agora", manual: true };
  if (r.aberturaManual === "fechado") {
    const p = proxima();
    return { aberto: false, label: p ? `Fechado · ${p.label}` : "Fechado", proximaAbertura: p?.date, manual: true };
  }
  if (abertoAuto) return { aberto: true, label: "Aberto agora", detalhe: `Fecha às ${fmtHora(abertoAuto.fecha)}`, manual: false };
  const p = proxima();
  return { aberto: false, label: p ? `Fechado · ${p.label}` : "Fechado", proximaAbertura: p?.date, manual: false };
}

export const DIA_LABEL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
