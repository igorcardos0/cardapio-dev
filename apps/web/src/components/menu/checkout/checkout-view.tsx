"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch, type FieldPath, type Resolver, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";
import {
  ArrowLeft,
  Armchair,
  Banknote,
  Bike,
  CalendarClock,
  Check,
  CircleAlert,
  CircleCheck,
  CreditCard,
  FlaskConical,
  LoaderCircle,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { RestaurantLogo } from "@/components/shared/kit";
import { ThemeScope } from "@/components/shared/theme-scope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CARTAO_TESTE_APROVADO, CARTAO_TESTE_RECUSADO, detectBandeira, maskCard, maskValidade } from "@/lib/card";
import { enderecoLinha, fmt, mapsLink, moeda, somenteDigitos, telefone } from "@/lib/format";
import { getOpenStatus } from "@/lib/restaurant-status";
import { getLandingBySlug } from "@/lib/services/landing";
import { whatsappDe } from "@cardapio/shared/defaults";
import { CheckoutError, createOrder, getOrder, type CanalPedido } from "@/lib/services/orders";
import { getMenu, type MenuData } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { useCart } from "@/lib/store/cart";
import { currentSessionId, track } from "@/lib/tracking/client";
import type { MetodoPagamento, TipoPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartLine, EmptyCart } from "../cart-panel";
import { useCartHydrated, useCartSummary } from "../hooks";
import { freteGratisAcima } from "../lib";
import { MenuSkeleton, RestaurantNotFound, RestaurantSuspended } from "../menu-states";
import { PixPayment } from "../pix-payment";
import { guardarWhatsappUrl, listaOu, WhatsappSendCard } from "./whatsapp-send";

// ---------------------------------------------------------------------------
// schema
// ---------------------------------------------------------------------------
const TIPOS = ["entrega", "retirada", "mesa"] as const;
const METODOS = ["pix_online", "cartao_online", "dinheiro", "cartao_entrega", "pix_entrega"] as const;

const baseSchema = z.object({
  nome: z.string(),
  telefone: z.string(),
  tipo: z.enum(TIPOS),
  bairro: z.string(),
  rua: z.string(),
  numero: z.string(),
  complemento: z.string(),
  referencia: z.string(),
  mesa: z.string(),
  agendamento: z.string(),
  metodo: z.enum(METODOS),
  troco: z.string(),
  cartaoNumero: z.string(),
  cartaoNome: z.string(),
  cartaoValidade: z.string(),
  cartaoCvv: z.string(),
  parcelas: z.string(),
  observacao: z.string(),
});
type FormValues = z.infer<typeof baseSchema>;

const parseValor = (s: string) => Number(s.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""));

interface SchemaCtx {
  bairros: Set<string>;
  total: number;
  subtotal: number;
  pedidoMinimo: number;
  agendar: boolean;
  /** cartão online é pago na página do provedor (Mercado Pago): sem formulário de cartão aqui */
  cartaoExterno: boolean;
}

function makeSchema(ctx: SchemaCtx) {
  return baseSchema.superRefine((v, c) => {
    const err = (path: FieldPath<FormValues>, message: string) => c.addIssue({ code: "custom", path: [path], message });
    const { total, subtotal, pedidoMinimo, agendar, cartaoExterno } = ctx;
    // 1) identificação
    if (v.nome.trim().length < 2) err("nome", "Informe seu nome");
    const tel = somenteDigitos(v.telefone);
    if (tel.length < 10 || tel.length > 11) err("telefone", "Informe um WhatsApp válido com DDD");
    // 2) entrega
    if (v.tipo === "entrega") {
      if (!v.bairro) err("bairro", "Selecione seu bairro");
      else if (!ctx.bairros.has(v.bairro)) err("bairro", "Ainda não entregamos neste bairro");
      if (v.rua.trim().length < 3) err("rua", "Informe a rua");
      if (!v.numero.trim()) err("numero", "Nº obrigatório");
      if (pedidoMinimo > 0 && subtotal < pedidoMinimo) err("tipo", `O pedido mínimo para entrega é ${moeda(pedidoMinimo)}`);
    }
    if (v.tipo === "mesa" && !v.mesa.trim()) err("mesa", "Informe o número da mesa");
    if (agendar && !v.agendamento) err("agendamento", "Escolha um horário");
    // 3) pagamento
    if (v.metodo === "cartao_online" && !cartaoExterno) {
      const n = somenteDigitos(v.cartaoNumero);
      if (n.length < 13) err("cartaoNumero", "Número do cartão incompleto");
      if (v.cartaoNome.trim().length < 3) err("cartaoNome", "Nome como está no cartão");
      const m = v.cartaoValidade.match(/^(\d{2})\/(\d{2})$/);
      if (!m) err("cartaoValidade", "Use MM/AA");
      else {
        const mes = Number(m[1]);
        const ano = 2000 + Number(m[2]);
        const fim = new Date(ano, mes, 0, 23, 59);
        if (mes < 1 || mes > 12) err("cartaoValidade", "Mês inválido");
        else if (fim.getTime() < Date.now()) err("cartaoValidade", "Cartão vencido");
      }
      if (!/^\d{3,4}$/.test(v.cartaoCvv)) err("cartaoCvv", "CVV inválido");
    }
    if (v.metodo === "dinheiro" && v.troco.trim()) {
      const t = parseValor(v.troco);
      if (!Number.isFinite(t) || t <= 0) err("troco", "Valor inválido");
      else if (t < total) err("troco", `O troco deve ser para um valor acima de ${moeda(total)}`);
    }
  });
}

const STEPS = [
  { id: 1, label: "Identificação", icon: User, fields: ["nome", "telefone"] },
  { id: 2, label: "Entrega", icon: Bike, fields: ["tipo", "bairro", "rua", "numero", "mesa", "agendamento"] },
  { id: 3, label: "Pagamento", icon: Wallet, fields: ["metodo", "troco", "cartaoNumero", "cartaoNome", "cartaoValidade", "cartaoCvv", "parcelas"] },
  { id: 4, label: "Revisão", icon: Check, fields: [] },
] as const satisfies readonly { id: number; label: string; icon: LucideIcon; fields: readonly FieldPath<FormValues>[] }[];

const METODO_INFO: Record<MetodoPagamento, { label: string; desc: string; icon: LucideIcon }> = {
  pix_online: { label: "Pix", desc: "Aprovação na hora pelo app do banco", icon: QrCode },
  cartao_online: { label: "Cartão de crédito", desc: "Pague agora com segurança", icon: CreditCard },
  dinheiro: { label: "Dinheiro", desc: "Informe se precisa de troco", icon: Banknote },
  cartao_entrega: { label: "Cartão (maquininha)", desc: "Crédito ou débito", icon: CreditCard },
  pix_entrega: { label: "Pix", desc: "Pague com QR Code na hora", icon: QrCode },
};

const TIPO_INFO: Record<TipoPedido, { label: string; icon: LucideIcon }> = {
  entrega: { label: "Entrega", icon: Bike },
  retirada: { label: "Retirar no local", icon: Store },
  mesa: { label: "Na mesa", icon: Armchair },
};

const CLIENTE_KEY = "cardapio-cliente";
interface ClienteSalvo {
  nome: string;
  telefone: string;
  endereco?: { bairro: string; rua: string; numero: string; complemento?: string; referencia?: string };
}
function lerCliente(): ClienteSalvo | undefined {
  try {
    const raw = window.localStorage.getItem(CLIENTE_KEY);
    return raw ? (JSON.parse(raw) as ClienteSalvo) : undefined;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------

export function CheckoutView({ slug }: { slug: string }) {
  const { data, loading } = useQuery(() => getMenu(slug), [slug]);
  const hydrated = useCartHydrated();
  if ((loading && !data) || !hydrated) return <MenuSkeleton />;
  if (!data) return <RestaurantNotFound slug={slug} />;
  if (data.restaurant.status === "suspenso")
    return (
      <ThemeScope tema={data.restaurant.tema}>
        <RestaurantSuspended restaurant={data.restaurant} />
      </ThemeScope>
    );
  return (
    <ThemeScope tema={data.restaurant.tema} className="min-h-dvh">
      <CheckoutForm menu={data} />
    </ThemeScope>
  );
}

function CheckoutHeader({ menu, title }: { menu: MenuData; title: string }) {
  const r = menu.restaurant;
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:h-16">
        <Button variant="ghost" size="icon" className="-ml-2 rounded-full" nativeButton={false} render={<Link href={`/${r.slug}`} />} aria-label="Voltar ao cardápio">
          <ArrowLeft className="size-5" />
        </Button>
        <RestaurantLogo src={r.logoUrl} nome={r.nome} size={32} className="ring-1 ring-border" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-tight font-bold">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{r.nome}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
          <Lock className="size-3.5" aria-hidden /> Pagamento seguro
        </span>
      </div>
    </header>
  );
}

function CheckoutForm({ menu }: { menu: MenuData }) {
  const { restaurant: r, zones } = menu;
  const router = useRouter();
  const clear = useCart((s) => s.clear);
  const { items, subtotal, desconto, cupom, cupomInfo } = useCartSummary(r.id);
  // rota pública (o cliente não tem login); sem landing no plano → sem destaque de frete grátis
  const { data: landingData } = useQuery(() => getLandingBySlug(r.slug).catch(() => undefined), [r.slug], { live: false });
  const landing = landingData?.landing;
  const status = getOpenStatus(r);
  const agendar = !status.aberto && !!status.proximaAbertura;
  const bloqueado = r.pedidosPausados ? "pausado" : !status.aberto && !status.proximaAbertura ? "fechado" : undefined;

  const tiposAtivos = TIPOS.filter((t) => (t === "entrega" ? r.entrega.entregaAtiva : t === "retirada" ? r.entrega.retiradaAtiva : r.entrega.mesaAtiva));
  const metodosAtivos = METODOS.filter((m) => r.pagamento.metodos[m]);
  const provedor = r.pagamento.provedor ?? "mock";
  const cartaoExterno = provedor === "mercadopago";
  const modoPedido = whatsappDe(r).modoPedido;

  const [step, setStep] = useState(1);
  const [cardError, setCardError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [canal, setCanal] = useState<CanalPedido>(modoPedido === "whatsapp" ? "whatsapp" : "sistema");
  const [done, setDone] = useState<{ orderId: string; numero: number; pix: boolean; whatsappUrl?: string; redirecionando?: boolean }>();

  const proxIso = agendar ? status.proximaAbertura?.toISOString() : undefined;
  const slots = useMemo(() => {
    if (!proxIso) return [];
    const base = new Date(proxIso).getTime();
    return [0, 30, 60, 90, 120].map((m) => new Date(base + m * 60_000).toISOString());
  }, [proxIso]);

  const gratisAcima = freteGratisAcima(landing?.destaque);
  /** taxa e total para um tipo/bairro (mesma regra do service) */
  const calc = useMemo(() => {
    return (tipo: TipoPedido, bairro: string) => {
      const zona = tipo === "entrega" ? zones.find((z) => z.bairro === bairro) : undefined;
      const taxaBase = zona?.taxa ?? 0;
      const taxa = tipo === "entrega" && gratisAcima != null && subtotal >= gratisAcima ? 0 : taxaBase;
      const total = Math.max(0, subtotal - desconto + (tipo === "entrega" ? taxa : 0));
      return { zona, taxaBase, taxa, total };
    };
  }, [zones, gratisAcima, subtotal, desconto]);

  // validação com contexto dinâmico (total, mínimo, agendamento)
  const pedidoMinimo = r.pedidoMinimo;
  const resolver = useMemo<Resolver<FormValues>>(() => {
    const bairros = new Set(zones.map((z) => z.bairro));
    return (values, context, options) =>
      zodResolver(makeSchema({ bairros, total: calc(values.tipo, values.bairro).total, subtotal, pedidoMinimo, agendar, cartaoExterno }))(values, context, options);
  }, [zones, calc, subtotal, pedidoMinimo, agendar, cartaoExterno]);

  const [salvo] = useState(lerCliente);
  const form = useForm<FormValues>({
    resolver,
    mode: "onTouched",
    defaultValues: {
      nome: salvo?.nome ?? "",
      telefone: salvo?.telefone ? telefone(salvo.telefone) : "",
      tipo: tiposAtivos[0] ?? "retirada",
      bairro: salvo?.endereco?.bairro && zones.some((z) => z.bairro === salvo.endereco?.bairro) ? salvo.endereco.bairro : "",
      rua: salvo?.endereco?.rua ?? "",
      numero: salvo?.endereco?.numero ?? "",
      complemento: salvo?.endereco?.complemento ?? "",
      referencia: salvo?.endereco?.referencia ?? "",
      mesa: "",
      agendamento: slots[0] ?? "",
      metodo: metodosAtivos[0] ?? "dinheiro",
      troco: "",
      cartaoNumero: "",
      cartaoNome: "",
      cartaoValidade: "",
      cartaoCvv: "",
      parcelas: "1",
      observacao: "",
    },
  });
  const { register, control, setValue, trigger, handleSubmit, formState, setError } = form;
  const { errors } = formState;
  const v = useWatch({ control }) as FormValues;
  const { zona, taxaBase, taxa, total } = calc(v.tipo, v.bairro);

  // funil: início do checkout (uma vez)
  const tracked = useRef(false);
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    void track(r.id, "inicio_checkout", { valor: subtotal });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id]);

  // pedido Pix criado → mostra QR
  const { data: created } = useQuery(() => (done?.pix ? getOrder(done.orderId) : Promise.resolve(undefined)), [done?.orderId, done?.pix], { enabled: !!done?.pix });

  const goStep = async (target: number) => {
    if (target <= step) {
      setStep(target);
      return;
    }
    for (let s = step; s < target; s++) {
      const fields = [...STEPS[s - 1].fields];
      const ok = fields.length ? await trigger(fields, { shouldFocus: true }) : true;
      if (!ok) {
        setStep(s);
        return;
      }
    }
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onInvalid = (errs: Partial<Record<FieldPath<FormValues>, unknown>>) => {
    const first = STEPS.find((s) => s.fields.some((f) => f in errs));
    if (first) setStep(first.id);
  };

  const canalFinal: CanalPedido = modoPedido === "sistema" ? "sistema" : modoPedido === "whatsapp" ? "whatsapp" : canal;

  const onSubmit = async (val: FormValues) => {
    if (bloqueado) return;
    setSubmitting(true);
    setCardError(undefined);
    try {
      const zonaSel = zones.find((z) => z.bairro === val.bairro);
      const { order, payment, whatsappUrl } = await createOrder({
        restaurantId: r.id,
        cliente: { nome: val.nome.trim(), telefone: somenteDigitos(val.telefone) },
        tipo: val.tipo,
        endereco:
          val.tipo === "entrega" && zonaSel
            ? {
                rua: val.rua.trim(),
                numero: val.numero.trim(),
                complemento: val.complemento.trim() || undefined,
                bairro: zonaSel.bairro,
                cidade: r.endereco.cidade,
                uf: r.endereco.uf,
                referencia: val.referencia.trim() || undefined,
              }
            : undefined,
        mesa: val.tipo === "mesa" ? val.mesa.trim() : undefined,
        itens: items.map((i) => ({
          productId: i.productId,
          nome: i.nome,
          imagemUrl: i.imagemUrl,
          precoBase: i.precoBase,
          adicionais: i.adicionais,
          observacao: i.observacao,
          quantidade: i.quantidade,
        })),
        cupom: cupom && cupomInfo?.ok ? cupom : undefined,
        metodo: val.metodo,
        trocoPara: val.metodo === "dinheiro" && val.troco.trim() ? parseValor(val.troco) : undefined,
        cartao:
          val.metodo === "cartao_online" && !cartaoExterno
            ? { numero: val.cartaoNumero, nome: val.cartaoNome.trim(), validade: val.cartaoValidade, cvv: val.cartaoCvv, parcelas: Number(val.parcelas) || 1 }
            : undefined,
        observacao: val.observacao.trim() || undefined,
        sessionId: currentSessionId(r.id),
        agendadoPara: agendar && val.agendamento ? val.agendamento : undefined,
        canal: canalFinal,
      });
      try {
        const save: ClienteSalvo = {
          nome: val.nome.trim(),
          telefone: somenteDigitos(val.telefone),
          endereco: val.tipo === "entrega" ? { bairro: val.bairro, rua: val.rua, numero: val.numero, complemento: val.complemento, referencia: val.referencia } : salvo?.endereco,
        };
        window.localStorage.setItem(CLIENTE_KEY, JSON.stringify(save));
      } catch {
        /* armazenamento indisponível */
      }
      const pix = val.metodo === "pix_online";
      const wa = canalFinal === "whatsapp" ? whatsappUrl : undefined;
      if (wa) guardarWhatsappUrl(order.id, wa);
      clear(r.id);
      // cartão no Mercado Pago: segue para a página segura do provedor; a volta cai no acompanhamento
      const link = val.metodo === "cartao_online" ? (payment?.linkPagamento ?? order.linkPagamento) : undefined;
      if (link) {
        setDone({ orderId: order.id, numero: order.numero, pix: false, whatsappUrl: wa, redirecionando: true });
        window.location.assign(link);
        return;
      }
      setDone({ orderId: order.id, numero: order.numero, pix, whatsappUrl: wa });
      if (pix) {
        window.scrollTo({ top: 0 });
      } else if (wa) {
        window.scrollTo({ top: 0 });
        // mesma aba: no celular abre o app do WhatsApp direto (nova aba costuma ser bloqueada)
        window.location.assign(wa);
      } else {
        toast.success(`Pedido #${order.numero} enviado!`);
        router.push(`/${r.slug}/pedido/${order.id}`);
      }
    } catch (e) {
      if (e instanceof CheckoutError) {
        if (e.code === "recusado") {
          setCardError(e.message);
          setStep(3);
        } else if (e.code === "fora_area") {
          setError("bairro", { message: e.message });
          setStep(2);
        } else if (e.code === "minimo") {
          setError("tipo", { message: e.message });
          setStep(2);
        } else toast.error(e.message);
      } else toast.error("Não foi possível enviar o pedido. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Pix gerado ----
  if (done?.pix) {
    return (
      <>
        <CheckoutHeader menu={menu} title="Pagamento via Pix" />
        <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
          {created ? (
            created.payment ? (
              <>
                <h1 className="text-2xl font-bold tracking-tight">Pedido #{created.order.numero} gerado</h1>
                <p className="mt-1 mb-5 text-sm text-muted-foreground">Pague {moeda(created.order.total)} via Pix para enviarmos seu pedido ao restaurante.</p>
                <PixPayment order={created.order} payment={created.payment} slug={r.slug} onPaid={() => router.push(`/${r.slug}/pedido/${created.order.id}`)} />
                {done.whatsappUrl && <WhatsappSendCard url={done.whatsappUrl} numero={created.order.numero} className="mt-4" afterPay />}
                <Button variant="link" className="mt-4 w-full" nativeButton={false} render={<Link href={`/${r.slug}/pedido/${created.order.id}`} />}>
                  Acompanhar pedido
                </Button>
              </>
            ) : null
          ) : (
            <div className="grid place-items-center py-24">
              <LoaderCircle className="size-8 animate-spin text-primary" aria-label="Gerando Pix" />
            </div>
          )}
        </main>
      </>
    );
  }

  // ---- pedido pelo WhatsApp ----
  if (done?.whatsappUrl && !done.redirecionando) {
    return (
      <>
        <CheckoutHeader menu={menu} title="Pedido enviado" />
        <main className="mx-auto max-w-xl px-4 py-8 sm:py-12">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-16 place-items-center rounded-full bg-[var(--brand-soft)]">
              <CircleCheck className="size-8 text-primary" aria-hidden />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Pedido #{done.numero} registrado</h1>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Abrimos o WhatsApp do {r.nome} com o pedido pronto. É só tocar em <strong className="text-foreground">enviar</strong> na conversa para o restaurante confirmar.
            </p>
          </div>
          <WhatsappSendCard url={done.whatsappUrl} numero={done.numero} className="mt-6" />
          <Button variant="outline" className="mt-4 h-11 w-full rounded-full bg-card" nativeButton={false} render={<Link href={`/${r.slug}/pedido/${done.orderId}`} />}>
            Acompanhar pedido
          </Button>
        </main>
      </>
    );
  }

  if (done) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle className="size-8 animate-spin text-primary" aria-label="Enviando pedido" />
          {done.redirecionando && <p>Levando você para o pagamento seguro do Mercado Pago…</p>}
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <>
        <CheckoutHeader menu={menu} title="Finalizar pedido" />
        <main className="mx-auto max-w-md px-4 py-10 text-center">
          <EmptyCart />
          <Button className="h-11 rounded-full px-6" nativeButton={false} render={<Link href={`/${r.slug}`} />}>
            Ver cardápio
          </Button>
        </main>
      </>
    );
  }

  const naEntregaLabel = v.tipo === "entrega" ? "Pagar na entrega" : v.tipo === "mesa" ? "Pagar na mesa" : "Pagar na retirada";
  const online = metodosAtivos.filter((m) => m === "pix_online" || m === "cartao_online");
  const offline = metodosAtivos.filter((m) => m !== "pix_online" && m !== "cartao_online");
  const onlineLabel = `Pagar agora (${listaOu(online.map((m) => (m === "pix_online" ? "Pix" : "cartão")))})`;
  const offlineLabel = `${naEntregaLabel} (${listaOu(offline.map((m) => (m === "dinheiro" ? "dinheiro" : m === "cartao_entrega" ? "cartão" : "Pix")))}${offline.some((m) => m !== "dinheiro") ? " na maquininha" : ""})`;
  const metodoInfo = (m: MetodoPagamento) => (m === "cartao_online" && cartaoExterno ? { ...METODO_INFO[m], desc: "Página segura do Mercado Pago" } : METODO_INFO[m]);
  const viaWhatsapp = canalFinal === "whatsapp";
  const bandeira = detectBandeira(v.cartaoNumero);
  const parcelasMax = Math.max(1, r.pagamento.parcelasMax);

  return (
    <>
      <CheckoutHeader menu={menu} title="Finalizar pedido" />
      <div className="mx-auto max-w-5xl px-4 pt-5 pb-32 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:pt-8 lg:pb-16">
        <main className="min-w-0">
          <Stepper step={step} onGo={goStep} />

          {bloqueado && (
            <Callout tone="danger" icon={CircleAlert} title={bloqueado === "pausado" ? "Pedidos pausados" : "Restaurante fechado"} className="mt-5">
              {bloqueado === "pausado" ? "O restaurante pausou novos pedidos por alguns minutos. Sua sacola fica salva — tente novamente em breve." : "No momento não estamos recebendo pedidos."}
            </Callout>
          )}
          {agendar && !bloqueado && (
            <Callout icon={CalendarClock} title={status.label} className="mt-5">
              Seu pedido será <strong>agendado</strong> para a próxima abertura. Escolha o horário na etapa de entrega.
            </Callout>
          )}

          <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="mt-5">
            {/* ---------------- 1. Identificação ---------------- */}
            {step === 1 && (
              <StepCard title="Quem está pedindo?" description="Sem cadastro: usamos seu WhatsApp só para falar sobre este pedido.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nome" htmlFor="nome" error={errors.nome?.message}>
                    <Input id="nome" autoComplete="name" placeholder="Como podemos te chamar?" className="h-11 bg-card" aria-invalid={!!errors.nome} {...register("nome")} />
                  </Field>
                  <Field label="WhatsApp" htmlFor="telefone" error={errors.telefone?.message}>
                    <MaskedInput id="telefone" inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" mask={telefone} invalid={!!errors.telefone} reg={register("telefone")} />
                  </Field>
                </div>
              </StepCard>
            )}

            {/* ---------------- 2. Entrega ---------------- */}
            {step === 2 && (
              <StepCard title="Como você quer receber?">
                <Controller
                  control={control}
                  name="tipo"
                  render={({ field }) => (
                    <RadioGroup value={field.value} onValueChange={(x) => field.onChange(x as TipoPedido)} className={cn("grid gap-2.5", tiposAtivos.length > 1 && "sm:grid-cols-3")} aria-label="Tipo de pedido">
                      {tiposAtivos.map((t) => {
                        const I = TIPO_INFO[t].icon;
                        const sub = t === "entrega" ? `${r.entrega.tempoEntregaMin}–${r.entrega.tempoEntregaMax} min` : t === "retirada" ? `~${r.tempoPreparo} min · grátis` : "Peça direto da mesa";
                        return (
                          <ChoiceCard key={t} value={t} checked={field.value === t} icon={I} label={TIPO_INFO[t].label} desc={sub} />
                        );
                      })}
                    </RadioGroup>
                  )}
                />
                {errors.tipo?.message && <ErrorText>{errors.tipo.message}</ErrorText>}

                {v.tipo === "entrega" && (
                  <div className="mt-5 grid gap-4 sm:grid-cols-6">
                    <Field label="Bairro" htmlFor="bairro" error={errors.bairro?.message} className="sm:col-span-6">
                      <Controller
                        control={control}
                        name="bairro"
                        render={({ field }) => (
                          <Select
                            value={field.value || null}
                            onValueChange={(x) => {
                              field.onChange(typeof x === "string" ? x : "");
                              void trigger("bairro");
                            }}
                          >
                            <SelectTrigger id="bairro" className="h-11 w-full bg-card" aria-invalid={!!errors.bairro}>
                              <SelectValue>
                                {(val: string | null) =>
                                  !val ? <span className="text-muted-foreground">Selecione seu bairro</span> : val === "__fora" ? "Meu bairro não está na lista" : val
                                }
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {zones.map((z) => (
                                <SelectItem key={z.id} value={z.bairro}>
                                  <span className="flex-1">{z.bairro}</span>
                                  <span className="text-xs text-muted-foreground tabular">
                                    {z.taxa === 0 ? "Grátis" : moeda(z.taxa)} · {z.tempoMin}–{z.tempoMax} min
                                  </span>
                                </SelectItem>
                              ))}
                              <SelectItem value="__fora">Meu bairro não está na lista</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </Field>
                    {v.bairro === "__fora" && (
                      <Callout tone="danger" icon={MapPin} title="Ainda não entregamos no seu bairro" className="sm:col-span-6">
                        {r.entrega.retiradaAtiva ? (
                          <>
                            Mas você pode retirar no local!{" "}
                            <button type="button" className="font-semibold underline underline-offset-2" onClick={() => setValue("tipo", "retirada", { shouldValidate: true })}>
                              Mudar para retirada
                            </button>
                          </>
                        ) : (
                          "Confira as regiões atendidas na lista acima."
                        )}
                      </Callout>
                    )}
                    {zona && (
                      <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground sm:col-span-6">
                        <Bike className="size-3.5" aria-hidden /> Taxa {taxa === 0 ? "grátis" : moeda(taxa)}
                        {taxa === 0 && taxaBase > 0 && gratisAcima != null && ` (frete grátis acima de ${moeda(gratisAcima)})`} · chega em {zona.tempoMin}–{zona.tempoMax} min
                      </p>
                    )}
                    <Field label="Rua" htmlFor="rua" error={errors.rua?.message} className="sm:col-span-4">
                      <Input id="rua" autoComplete="address-line1" placeholder="Nome da rua" className="h-11 bg-card" aria-invalid={!!errors.rua} {...register("rua")} />
                    </Field>
                    <Field label="Número" htmlFor="numero" error={errors.numero?.message} className="sm:col-span-2">
                      <Input id="numero" inputMode="numeric" placeholder="123" className="h-11 bg-card" aria-invalid={!!errors.numero} {...register("numero")} />
                    </Field>
                    <Field label="Complemento" htmlFor="complemento" optional className="sm:col-span-3">
                      <Input id="complemento" autoComplete="address-line2" placeholder="Apto, bloco…" className="h-11 bg-card" {...register("complemento")} />
                    </Field>
                    <Field label="Referência" htmlFor="referencia" optional className="sm:col-span-3">
                      <Input id="referencia" placeholder="Perto de…" className="h-11 bg-card" {...register("referencia")} />
                    </Field>
                  </div>
                )}

                {v.tipo === "retirada" && (
                  <div className="mt-5 rounded-[calc(var(--radius)*0.8)] border bg-muted/50 p-4 text-sm">
                    <p className="flex items-center gap-2 font-semibold">
                      <Store className="size-4 text-primary" aria-hidden /> Retire em
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {enderecoLinha(r.endereco)} · {r.endereco.cidade}/{r.endereco.uf}
                    </p>
                    <a href={mapsLink(r.endereco)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-sm font-medium underline underline-offset-2">
                      Ver no mapa
                    </a>
                  </div>
                )}

                {v.tipo === "mesa" && (
                  <Field label="Número da mesa" htmlFor="mesa" error={errors.mesa?.message} className="mt-5 max-w-40">
                    <Input id="mesa" inputMode="numeric" placeholder="Ex.: 12" className="h-11 bg-card" aria-invalid={!!errors.mesa} {...register("mesa")} />
                  </Field>
                )}

                {agendar && slots.length > 0 && (
                  <div className="mt-6">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <CalendarClock className="size-4 text-primary" aria-hidden /> Quando você quer receber?
                    </p>
                    <Controller
                      control={control}
                      name="agendamento"
                      render={({ field }) => (
                        <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Horário do agendamento">
                          {slots.map((s) => {
                            const on = field.value === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => field.onChange(s)}
                                className={cn(
                                  "rounded-full border px-3.5 py-2 text-sm font-medium tabular transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                                )}
                              >
                                {fmt(s, "EEE, HH:mm")}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    />
                    {errors.agendamento?.message && <ErrorText>{errors.agendamento.message}</ErrorText>}
                  </div>
                )}
              </StepCard>
            )}

            {/* ---------------- 3. Pagamento ---------------- */}
            {step === 3 && (
              <StepCard title="Como você quer pagar?">
                {cardError && (
                  <Callout tone="danger" icon={CircleAlert} title="Pagamento recusado" className="mb-4">
                    {cardError} Verifique os dados ou escolha outra forma de pagamento.
                  </Callout>
                )}
                <Controller
                  control={control}
                  name="metodo"
                  render={({ field }) => (
                    <RadioGroup
                      value={field.value}
                      onValueChange={(x) => {
                        field.onChange(x as MetodoPagamento);
                        setCardError(undefined);
                      }}
                      className="gap-5"
                      aria-label="Forma de pagamento"
                    >
                      {online.length > 0 && (
                        <div>
                          <p className="mb-2 text-sm font-semibold">{onlineLabel}</p>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {online.map((m) => (
                              <ChoiceCard key={m} value={m} checked={field.value === m} icon={metodoInfo(m).icon} label={metodoInfo(m).label} desc={metodoInfo(m).desc} />
                            ))}
                          </div>
                        </div>
                      )}
                      {offline.length > 0 && (
                        <div>
                          <p className="mb-2 text-sm font-semibold">{offlineLabel}</p>
                          <div className="grid gap-2.5 sm:grid-cols-3">
                            {offline.map((m) => (
                              <ChoiceCard key={m} value={m} checked={field.value === m} icon={METODO_INFO[m].icon} label={METODO_INFO[m].label} desc={METODO_INFO[m].desc} />
                            ))}
                          </div>
                        </div>
                      )}
                    </RadioGroup>
                  )}
                />

                {v.metodo === "cartao_online" && cartaoExterno && (
                  <Callout icon={ShieldCheck} title="Pagamento na página segura do Mercado Pago" className="mt-5">
                    Ao fazer o pedido, você vai para o Mercado Pago para digitar os dados do cartão (crédito, débito ou parcelado) com segurança. Depois do pagamento, você volta para cá e acompanha o pedido.
                  </Callout>
                )}

                {v.metodo === "cartao_online" && !cartaoExterno && (
                  <div className="mt-5 grid gap-4 rounded-[calc(var(--radius)*0.8)] border bg-muted/40 p-4 sm:grid-cols-6">
                    <Field label="Número do cartão" htmlFor="cartaoNumero" error={errors.cartaoNumero?.message} className="sm:col-span-6">
                      <div className="relative">
                        <MaskedInput id="cartaoNumero" inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" mask={maskCard} invalid={!!errors.cartaoNumero} reg={register("cartaoNumero")} className="pr-28 font-mono tracking-wide" />
                        {somenteDigitos(v.cartaoNumero).length >= 1 && (
                          <span className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md bg-background px-2 py-1 text-xs font-semibold ring-1 ring-border">{bandeira === "Desconhecida" ? "Cartão" : bandeira}</span>
                        )}
                      </div>
                    </Field>
                    <Field label="Nome impresso no cartão" htmlFor="cartaoNome" error={errors.cartaoNome?.message} className="sm:col-span-6">
                      <Input id="cartaoNome" autoComplete="cc-name" placeholder="Como está no cartão" className="h-11 bg-card uppercase placeholder:normal-case" aria-invalid={!!errors.cartaoNome} {...register("cartaoNome")} />
                    </Field>
                    <Field label="Validade" htmlFor="cartaoValidade" error={errors.cartaoValidade?.message} className="sm:col-span-2">
                      <MaskedInput id="cartaoValidade" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" mask={maskValidade} invalid={!!errors.cartaoValidade} reg={register("cartaoValidade")} />
                    </Field>
                    <Field label="CVV" htmlFor="cartaoCvv" error={errors.cartaoCvv?.message} className="sm:col-span-1">
                      <MaskedInput id="cartaoCvv" inputMode="numeric" autoComplete="cc-csc" placeholder="123" mask={(s) => somenteDigitos(s).slice(0, 4)} invalid={!!errors.cartaoCvv} reg={register("cartaoCvv")} />
                    </Field>
                    <Field label="Parcelas" htmlFor="parcelas" className="sm:col-span-3">
                      <Controller
                        control={control}
                        name="parcelas"
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={(x) => field.onChange(typeof x === "string" ? x : "1")}>
                            <SelectTrigger id="parcelas" className="h-11 w-full bg-card">
                              <SelectValue>{(val: string) => parcelaLabel(Number(val), total)}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: parcelasMax }, (_, i) => i + 1).map((n) => (
                                <SelectItem key={n} value={String(n)}>
                                  {parcelaLabel(n, total)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </Field>
                    <div className="flex gap-2.5 rounded-[calc(var(--radius)*0.6)] border border-dashed bg-card p-3 text-xs text-muted-foreground sm:col-span-6">
                      <FlaskConical className="mt-px size-4 shrink-0" aria-hidden />
                      <p>
                        Demonstração: use <button type="button" className="font-mono font-semibold text-foreground underline underline-offset-2" onClick={() => setValue("cartaoNumero", CARTAO_TESTE_APROVADO, { shouldValidate: true })}>{CARTAO_TESTE_APROVADO}</button> (aprovado) ou{" "}
                        <button type="button" className="font-mono font-semibold text-foreground underline underline-offset-2" onClick={() => setValue("cartaoNumero", CARTAO_TESTE_RECUSADO, { shouldValidate: true })}>{CARTAO_TESTE_RECUSADO}</button> (recusado), com qualquer validade futura e CVV.
                      </p>
                    </div>
                  </div>
                )}

                {v.metodo === "dinheiro" && (
                  <Field label="Troco para quanto?" htmlFor="troco" optional error={errors.troco?.message} hint={`Total do pedido: ${moeda(total)}. Deixe vazio se não precisar.`} className="mt-5 max-w-xs">
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                      <Input id="troco" inputMode="decimal" placeholder="100,00" className="h-11 bg-card pl-9 tabular" aria-invalid={!!errors.troco} {...register("troco")} />
                    </div>
                  </Field>
                )}
                {v.metodo === "pix_online" && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <QrCode className="size-4 shrink-0" aria-hidden /> Ao fazer o pedido, mostramos o QR Code e o código copia e cola. Ele vale por 15 minutos.
                    {viaWhatsapp && " Depois de pagar, você envia o pedido no WhatsApp."}
                  </p>
                )}
              </StepCard>
            )}

            {/* ---------------- 4. Revisão ---------------- */}
            {step === 4 && (
              <StepCard title="Revise seu pedido">
                <dl className="divide-y rounded-[calc(var(--radius)*0.8)] border">
                  <ReviewRow icon={User} label="Contato" onEdit={() => setStep(1)}>
                    {v.nome} · {v.telefone}
                  </ReviewRow>
                  <ReviewRow icon={TIPO_INFO[v.tipo].icon} label={TIPO_INFO[v.tipo].label} onEdit={() => setStep(2)}>
                    {v.tipo === "entrega"
                      ? `${v.rua}, ${v.numero}${v.complemento ? ` – ${v.complemento}` : ""} · ${v.bairro}`
                      : v.tipo === "mesa"
                        ? `Mesa ${v.mesa}`
                        : enderecoLinha(r.endereco)}
                    {agendar && v.agendamento && <span className="block text-primary">Agendado: {fmt(v.agendamento, "EEEE, dd/MM 'às' HH:mm")}</span>}
                  </ReviewRow>
                  <ReviewRow icon={METODO_INFO[v.metodo].icon} label="Pagamento" onEdit={() => setStep(3)}>
                    {v.metodo === "pix_online" || v.metodo === "cartao_online" ? "Online · " : `${naEntregaLabel} · `}
                    {METODO_INFO[v.metodo].label}
                    {v.metodo === "cartao_online" && somenteDigitos(v.cartaoNumero).length >= 4 && ` final ${somenteDigitos(v.cartaoNumero).slice(-4)} · ${parcelaLabel(Number(v.parcelas), total)}`}
                    {v.metodo === "dinheiro" && (v.troco.trim() ? ` · troco para R$ ${v.troco}` : " · sem troco")}
                  </ReviewRow>
                </dl>
                <div className="mt-5 lg:hidden">
                  <p className="mb-1 text-sm font-semibold">Itens</p>
                  <ul className="divide-y">
                    {items.map((i) => (
                      <CartLine key={i.key} item={i} restaurantId={r.id} editable={false} />
                    ))}
                  </ul>
                </div>
                {modoPedido === "ambos" && (
                  <div className="mt-5">
                    <p className="mb-2 text-sm font-semibold">Como você quer finalizar?</p>
                    <RadioGroup value={canal} onValueChange={(x) => setCanal(x as CanalPedido)} className="grid gap-2.5 sm:grid-cols-2" aria-label="Como finalizar o pedido">
                      <ChoiceCard value="sistema" checked={canal === "sistema"} icon={Check} label="Finalizar aqui no site" desc="O pedido vai direto para o restaurante" />
                      <ChoiceCard value="whatsapp" checked={canal === "whatsapp"} icon={MessageCircle} label="Finalizar pelo WhatsApp" desc="Abrimos a conversa com o pedido pronto" />
                    </RadioGroup>
                  </div>
                )}
                {modoPedido === "whatsapp" && (
                  <Callout icon={MessageCircle} title="Pedido pelo WhatsApp" className="mt-5">
                    Ao confirmar, registramos o pedido e abrimos o WhatsApp do restaurante com a mensagem pronta — é só enviar.
                  </Callout>
                )}
                <Field label="Observações para o restaurante" htmlFor="observacao" optional className="mt-5">
                  <Textarea id="observacao" placeholder="Ex.: interfone com defeito, ligar ao chegar" className="min-h-20 resize-none bg-card" {...register("observacao")} />
                </Field>
              </StepCard>
            )}

            <Totals subtotal={subtotal} desconto={desconto} cupom={cupomInfo?.ok ? cupom : undefined} tipo={v.tipo} taxa={zona ? taxa : undefined} total={total} className="mt-4 rounded-[var(--radius)] border bg-card p-4 lg:hidden" />

            {/* ---------------- navegação ---------------- */}
            <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:static lg:mt-5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
              <div className="mx-auto flex max-w-5xl items-center gap-3">
                {step > 1 ? (
                  <Button type="button" variant="outline" className="h-12 rounded-full px-5" onClick={() => setStep((s) => s - 1)}>
                    Voltar
                  </Button>
                ) : (
                  <div className="text-sm lg:hidden">
                    <p className="text-xs text-muted-foreground">Total</p>
                    <p className="font-bold tabular">{moeda(total)}</p>
                  </div>
                )}
                {step < 4 ? (
                  <Button type="button" className="h-12 flex-1 rounded-full text-[15px] font-semibold lg:ml-auto lg:max-w-xs" onClick={() => void goStep(step + 1)}>
                    Continuar
                  </Button>
                ) : (
                  <Button type="submit" className="h-12 flex-1 justify-between rounded-full px-6 text-[15px] font-semibold lg:ml-auto lg:max-w-sm" disabled={submitting || !!bloqueado}>
                    <span className="flex items-center gap-2">
                      {submitting ? <LoaderCircle className="animate-spin" /> : viaWhatsapp ? <MessageCircle /> : null}
                      {viaWhatsapp ? (v.metodo === "pix_online" || (v.metodo === "cartao_online" && cartaoExterno) ? "Pagar e enviar no WhatsApp" : "Enviar pelo WhatsApp") : agendar ? "Agendar pedido" : v.metodo === "cartao_online" && cartaoExterno ? "Ir para o pagamento" : "Fazer pedido"}
                    </span>
                    <span className="tabular">{moeda(total)}</span>
                  </Button>
                )}
              </div>
            </div>
          </form>
        </main>

        <aside className="hidden lg:block" aria-label="Resumo do pedido">
          <div className="sticky top-24 overflow-hidden rounded-[calc(var(--radius)*1.2)] border bg-card shadow-[0_8px_30px_-16px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="flex items-center gap-2 font-bold">
                <ShoppingBag className="size-4 text-primary" aria-hidden /> Seu pedido
              </h2>
              <Link href={`/${r.slug}`} className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                Editar
              </Link>
            </div>
            <ul className="max-h-[42vh] divide-y overflow-y-auto px-5">
              {items.map((i) => (
                <CartLine key={i.key} item={i} restaurantId={r.id} editable={false} />
              ))}
            </ul>
            <Totals subtotal={subtotal} desconto={desconto} cupom={cupomInfo?.ok ? cupom : undefined} tipo={v.tipo} taxa={zona ? taxa : undefined} total={total} className="border-t px-5 py-4" />
          </div>
        </aside>
      </div>

      <span className="sr-only" aria-live="polite">
        Etapa {step} de 4: {STEPS[step - 1].label}
      </span>
    </>
  );
}

// ---------------------------------------------------------------------------
// peças
// ---------------------------------------------------------------------------
const parcelaLabel = (n: number, total: number) => (n <= 1 ? `À vista · ${moeda(total)}` : `${n}x de ${moeda(total / n)} sem juros`);

function Stepper({ step, onGo }: { step: number; onGo: (s: number) => void }) {
  return (
    <ol className="flex items-center gap-1.5 sm:gap-2" aria-label="Etapas do checkout">
      {STEPS.map((s, i) => {
        const done = step > s.id;
        const on = step === s.id;
        return (
          <li key={s.id} className="flex flex-1 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onGo(s.id)}
              aria-current={on ? "step" : undefined}
              className="group flex min-w-0 items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-all duration-300",
                  done ? "bg-primary text-primary-foreground" : on ? "bg-primary text-primary-foreground ring-4 ring-[var(--brand-soft)]" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3} aria-hidden /> : s.id}
              </span>
              <span className={cn("hidden truncate text-sm font-medium sm:block", on ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <span className="h-0.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className={cn("block h-full bg-primary transition-all duration-500", done ? "w-full" : "w-0")} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StepCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="animate-in rounded-[calc(var(--radius)*1.2)] border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] duration-300 fade-in-0 slide-in-from-bottom-2 sm:p-6">
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(opcional)</span>}
      </Label>
      {children}
      {error ? <ErrorText id={`${htmlFor}-erro`}>{error}</ErrorText> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function ErrorText({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive" role="alert">
      <CircleAlert className="size-3.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

type Reg = UseFormRegisterReturn;

function MaskedInput({
  reg,
  mask,
  invalid,
  className,
  ...rest
}: {
  reg: Reg;
  mask: (s: string) => string;
  invalid?: boolean;
  className?: string;
} & Omit<React.ComponentProps<"input">, "onChange" | "onBlur" | "name" | "ref">) {
  return (
    <Input
      {...rest}
      {...reg}
      aria-invalid={invalid}
      className={cn("h-11 bg-card tabular", className)}
      onChange={(e) => {
        e.target.value = mask(e.target.value);
        void reg.onChange(e);
      }}
    />
  );
}

function ChoiceCard({ value, checked, icon: Icon, label, desc }: { value: string; checked: boolean; icon: LucideIcon; label: string; desc: string }) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer items-start gap-3 rounded-[calc(var(--radius)*0.8)] border bg-card p-3.5 transition-all duration-200 hover:border-primary/40 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
        checked && "border-primary bg-[var(--brand-soft)] shadow-sm",
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-colors", checked ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
      <RadioGroupItem value={value} aria-label={label} className="mt-0.5 size-4.5" />
    </label>
  );
}

function Callout({ icon: Icon, title, children, tone = "info", className }: { icon: LucideIcon; title: string; children: React.ReactNode; tone?: "info" | "danger"; className?: string }) {
  return (
    <div
      className={cn(
        "flex gap-3 rounded-[calc(var(--radius)*0.8)] border p-3.5 text-sm",
        tone === "danger" ? "border-destructive/30 bg-destructive/5" : "border-primary/25 bg-[var(--brand-soft)]",
        className,
      )}
      role={tone === "danger" ? "alert" : "status"}
    >
      <Icon className={cn("mt-0.5 size-4.5 shrink-0", tone === "danger" ? "text-destructive" : "text-primary")} aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-0.5 text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function ReviewRow({ icon: Icon, label, children, onEdit }: { icon: LucideIcon; label: string; children: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="flex items-start gap-3 p-3.5">
      <Icon className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 text-sm font-medium">{children}</dd>
      </div>
      <Button type="button" variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Editar ${label.toLowerCase()}`}>
        <Pencil />
      </Button>
    </div>
  );
}

function Totals({
  subtotal,
  desconto,
  cupom,
  tipo,
  taxa,
  total,
  className,
}: {
  subtotal: number;
  desconto: number;
  cupom?: string;
  tipo: TipoPedido;
  taxa?: number;
  total: number;
  className?: string;
}) {
  return (
    <dl className={cn("space-y-1.5 text-sm", className)}>
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular">{moeda(subtotal)}</dd>
      </div>
      {desconto > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Cupom {cupom}</dt>
          <dd className="font-medium tabular">−{moeda(desconto)}</dd>
        </div>
      )}
      {tipo === "entrega" && (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Taxa de entrega</dt>
          <dd className="tabular">{taxa == null ? <span className="text-muted-foreground">selecione o bairro</span> : taxa === 0 ? "Grátis" : moeda(taxa)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t pt-2 text-base font-bold">
        <dt>Total</dt>
        <dd className="tabular">{moeda(total)}</dd>
      </div>
    </dl>
  );
}
