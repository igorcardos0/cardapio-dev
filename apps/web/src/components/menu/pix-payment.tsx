"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock, FlaskConical, LoaderCircle, QrCode, RefreshCw, RotateCcw, Smartphone, TimerOff } from "lucide-react";
import { toast } from "sonner";
import { CopyButton, QrCodeImage } from "@/components/shared/kit";
import { Button } from "@/components/ui/button";
import { moeda } from "@/lib/format";
import { confirmPixPayment, expirePixPayment, markPixViewed, refreshPayment } from "@/lib/services/orders";
import { useCart } from "@/lib/store/cart";
import type { Order, Payment, ProvedorPagamento } from "@/lib/types";
import { cn } from "@/lib/utils";

/** quem processa o pagamento (pagamentos antigos não têm `provedor`) */
export const provedorDo = (p: Pick<Payment, "provedor" | "gateway">): ProvedorPagamento => p.provedor ?? (p.gateway === "mercadopago" ? "mercadopago" : "mock");

/** QR do provedor vem como base64 puro ou já como data URL */
const qrSrc = (b64: string) => (b64.startsWith("data:") ? b64 : `data:image/png;base64,${b64}`);

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** devolve os itens de um pedido para a sacola (refazer pedido após Pix expirado) */
export function useReorder(slug: string) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  return (order: Order) => {
    for (const it of order.itens) {
      const extras = it.adicionais.reduce((s, a) => s + a.preco, 0);
      add(order.restaurantId, {
        productId: it.productId,
        nome: it.nome,
        imagemUrl: it.imagemUrl,
        precoBase: Math.max(0, it.precoUnitario - extras),
        adicionais: it.adicionais,
        observacao: it.observacao,
        quantidade: it.quantidade,
      });
    }
    toast.success("Itens de volta na sacola");
    router.push(`/${slug}/checkout`);
  };
}

/** QR Code + copia e cola + contador de 15 min + "Simular pagamento aprovado" (demo) */
export function PixPayment({ order, payment, slug, onPaid, className }: { order: Order; payment: Payment; slug: string; onPaid?: () => void; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  const [paying, setPaying] = useState(false);
  const expiredSent = useRef(false);
  const reorder = useReorder(slug);
  const expira = payment.expiraEm ? new Date(payment.expiraEm).getTime() : now + 15 * 60_000;
  const restante = expira - now;
  const pendente = payment.status === "pendente";
  const expirado = payment.status === "expirado" || (pendente && restante <= 0);
  const provedor = provedorDo(payment);
  const [checking, setChecking] = useState(false);

  // aprovado (webhook/SSE, "Já paguei" ou simulação) → avisa uma vez
  const paidSent = useRef(false);
  const pago = payment.status === "pago";
  useEffect(() => {
    if (pago && !paidSent.current) {
      paidSent.current = true;
      onPaid?.();
    }
  }, [pago, onPaid]);

  // cliente viu o QR
  const pid = payment.id;
  useEffect(() => {
    void markPixViewed(pid);
  }, [pid]);

  useEffect(() => {
    if (!pendente) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [pendente]);

  useEffect(() => {
    if (pendente && restante <= 0 && !expiredSent.current) {
      expiredSent.current = true;
      void expirePixPayment(pid);
    }
  }, [pendente, restante, pid]);

  const simular = async () => {
    setPaying(true);
    try {
      await confirmPixPayment(pid);
      toast.success("Pagamento aprovado! Seu pedido foi enviado ao restaurante.");
      if (!paidSent.current) {
        paidSent.current = true;
        onPaid?.();
      }
    } catch {
      toast.error("Não foi possível confirmar o pagamento. Tente novamente.");
    } finally {
      setPaying(false);
    }
  };

  const verificar = async () => {
    setChecking(true);
    try {
      const r = await refreshPayment(pid);
      if (r.payment?.status === "pago") toast.success("Pagamento confirmado! Seu pedido foi enviado ao restaurante.");
      else toast.message("Ainda não identificamos o pagamento", { description: "Se você já pagou, aguarde alguns segundos e tente de novo." });
    } catch {
      toast.error("Não foi possível verificar agora. Tente novamente.");
    } finally {
      setChecking(false);
    }
  };

  if (payment.status === "pago") {
    return (
      <div className={cn("flex flex-col items-center rounded-[var(--radius)] border bg-card p-6 text-center", className)}>
        <CircleCheck className="size-10 text-emerald-600" aria-hidden />
        <p className="mt-3 font-semibold">Pagamento confirmado</p>
        <p className="text-sm text-muted-foreground">Recebemos seu Pix de {moeda(payment.valor)}.</p>
      </div>
    );
  }

  if (expirado) {
    return (
      <div className={cn("flex flex-col items-center rounded-[var(--radius)] border bg-card p-6 text-center", className)} role="alert">
        <span className="grid size-14 place-items-center rounded-full bg-muted">
          <TimerOff className="size-7 text-muted-foreground" aria-hidden />
        </span>
        <p className="mt-4 text-lg font-semibold">O código Pix expirou</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">O pagamento não foi identificado em 15 minutos e o pedido #{order.numero} foi cancelado. Você pode refazer o pedido com os mesmos itens.</p>
        <Button className="mt-5 h-11 rounded-full px-6" onClick={() => reorder(order)}>
          <RotateCcw /> Refazer pedido
        </Button>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (restante / (15 * 60_000)) * 100));
  return (
    <div className={cn("overflow-hidden rounded-[var(--radius)] border bg-card", className)}>
      <div className="flex items-center justify-between gap-3 border-b bg-[var(--brand-soft)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <LoaderCircle className="size-4.5 animate-spin text-primary" aria-hidden />
          <p className="font-semibold" aria-live="polite">
            Aguardando pagamento…
          </p>
        </div>
        <span className={cn("inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-sm font-semibold tabular ring-1 ring-border", restante < 120_000 && "text-destructive")} aria-label={`Expira em ${mmss(restante)}`}>
          <Clock className="size-3.5" aria-hidden /> {mmss(restante)}
        </span>
      </div>
      <div className="h-1 bg-muted" aria-hidden>
        <div className="h-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} />
      </div>

      <div className="grid gap-6 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto flex flex-col items-center gap-2">
          {payment.qrCodeBase64 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrSrc(payment.qrCodeBase64)} alt="QR Code do Pix" width={208} height={208} className="size-[208px] rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/5" />
          ) : payment.copiaECola ? (
            <QrCodeImage value={payment.copiaECola} size={208} className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/5" />
          ) : (
            <QrCode className="size-40 text-muted-foreground" aria-hidden />
          )}
          <p className="text-xs text-muted-foreground">Valor: <strong className="text-foreground tabular">{moeda(payment.valor)}</strong></p>
        </div>
        <div className="min-w-0 space-y-4">
          <ol className="space-y-2 text-sm">
            {["Abra o app do seu banco e entre na área Pix", "Escolha pagar com QR Code ou Pix copia e cola", "Confirme o pagamento — a aprovação é na hora"].map((t, i) => (
              <li key={t} className="flex gap-2.5">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{i + 1}</span>
                <span className="text-muted-foreground">{t}</span>
              </li>
            ))}
          </ol>
          {payment.copiaECola && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Smartphone className="size-3.5" aria-hidden /> Pix copia e cola
              </p>
              <p className="truncate rounded-[calc(var(--radius)*0.6)] border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground" title={payment.copiaECola}>
                {payment.copiaECola}
              </p>
              <CopyButton value={payment.copiaECola} label="Copiar código Pix" variant="default" size="lg" className="mt-2 h-11 w-full rounded-full text-[15px]" />
            </div>
          )}
        </div>
      </div>

      {provedor === "mock" ? (
        <div className="border-t border-dashed bg-muted/50 px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <FlaskConical className="size-3.5" aria-hidden /> Ambiente de demonstração
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Nenhum banco real está conectado. Simule a confirmação do PSP para ver o pedido chegar no painel.</p>
          <Button variant="outline" className="mt-3 h-10 w-full rounded-full bg-card" onClick={simular} disabled={paying}>
            {paying ? <LoaderCircle className="animate-spin" /> : <CircleCheck />} Simular pagamento aprovado
          </Button>
        </div>
      ) : (
        <div className="border-t bg-muted/40 px-5 py-4">
          <p className="text-xs text-muted-foreground">A confirmação é automática assim que o banco aprovar. Se você já pagou e a tela não mudou:</p>
          <Button variant="outline" className="mt-3 h-10 w-full rounded-full bg-card" onClick={() => void verificar()} disabled={checking}>
            {checking ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Já paguei, verificar
          </Button>
        </div>
      )}
    </div>
  );
}
