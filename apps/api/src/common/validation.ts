import { z } from "zod";
import { badRequest } from "./errors";

/** valida o corpo com zod (lança 400 { message, code: "invalido" }) */
export function parse<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const r = schema.safeParse(value ?? {});
  if (!r.success) {
    const first = r.error.issues[0];
    throw badRequest(first ? `${first.path.join(".") || "corpo"}: ${first.message}` : "Dados inválidos");
  }
  return r.data;
}

export const isoDate = z.union([z.string().min(1), z.date()]).transform((v, ctx) => {
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) {
    ctx.addIssue({ code: "custom", message: "data inválida" });
    return z.NEVER;
  }
  return d;
});

/** query → Date opcional */
export function qDate(v: unknown): Date | undefined {
  if (typeof v !== "string" || !v) return undefined;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw badRequest(`data inválida: ${v}`);
  return d;
}

export function qCsv<T extends string = string>(v: unknown): T[] | undefined {
  if (typeof v !== "string" || !v) return undefined;
  const xs = v.split(",").map((s) => s.trim()).filter(Boolean);
  return xs.length ? (xs as T[]) : undefined;
}

export function qInt(v: unknown): number | undefined {
  if (typeof v !== "string" || !v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
}

export const qStr = (v: unknown) => (typeof v === "string" && v ? v : undefined);
