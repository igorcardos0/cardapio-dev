"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ExternalLink,
  FilePlus2,
  KeyRound,
  Loader2,
  MapPin,
  Palette,
  PartyPopper,
  Pencil,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Star,
  UserRound,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";
import { createRestaurant, type NewRestaurantResult } from "@/lib/services/restaurants";
import { getPlatformSettings } from "@/lib/services/platform";
import { useQuery } from "@/lib/services/use-query";
import { PALETAS_SEGMENTO, SEGMENTO_LABEL } from "@/lib/mock/catalog";
import { bestForeground, PALETAS_SUGERIDAS, themeWarnings } from "@/lib/theme";
import { iniciais, moeda, slugify, telefone as maskTelefone, somenteDigitos } from "@/lib/format";
import { buscarCep, documentoValido, maskCep, maskDocumento, tipoDocumento, UFS } from "@/lib/br";
import type { PlanoId, Segmento, Tema } from "@/lib/types";
import { PLANOS, PLANOS_ORDEM, PLANO_ICON } from "@/components/shared/plan";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ThemeScope } from "@/components/shared/theme-scope";
import { Panel } from "@/components/shared/kit";
import { AccessCard } from "./access-card";
import { SlugHint, useImpersonate, useSlugCheck } from "./restaurant-actions";

type PaletaKey = keyof typeof PALETAS_SEGMENTO;
const PALETA_KEYS = Object.keys(PALETAS_SEGMENTO) as PaletaKey[];
const SEGMENTOS = Object.keys(SEGMENTO_LABEL) as Segmento[];
const HEX = /^#[0-9a-fA-F]{6}$/;

const phone = (msg: string) => z.string().refine((v) => [10, 11].includes(somenteDigitos(v).length), msg);

const schema = z.object({
  // 1. empresa
  nome: z.string().trim().min(2, "Informe o nome fantasia"),
  razaoSocial: z.string().trim(),
  documento: z.string().refine((v) => documentoValido(v), "CPF ou CNPJ inválido (confira os dígitos)"),
  inscricaoEstadual: z.string().trim(),
  segmento: z.enum(SEGMENTOS as [Segmento, ...Segmento[]]),
  slug: z.string().trim().min(2, "Informe o endereço do cardápio"),
  descricao: z.string().trim().max(200, "Máximo de 200 caracteres"),
  // 2. endereço e contato
  cep: z.string().refine((v) => somenteDigitos(v).length === 8, "CEP inválido"),
  rua: z.string().trim().min(2, "Informe a rua"),
  numero: z.string().trim().min(1, "Nº"),
  complemento: z.string().trim(),
  bairro: z.string().trim().min(2, "Informe o bairro"),
  cidade: z.string().trim().min(2, "Informe a cidade"),
  uf: z.string().trim().length(2, "UF"),
  telefone: phone("Telefone inválido"),
  whatsapp: phone("WhatsApp inválido"),
  email: z.union([z.literal(""), z.email("E-mail inválido")]),
  // 3. acesso
  donoNome: z.string().trim().min(2, "Informe o nome do responsável"),
  donoEmail: z.email("E-mail inválido"),
  donoWhatsapp: phone("WhatsApp inválido"),
  senha: z.string().refine((v) => v === "" || v.length >= 8, "Mínimo de 8 caracteres (ou deixe em branco)"),
  // 4. plano
  plano: z.enum(PLANOS_ORDEM as [PlanoId, ...PlanoId[]]),
  trial: z.boolean(),
  // 5. ponto de partida
  usarCardapioExemplo: z.boolean(),
  paleta: z.enum(PALETA_KEYS as [PaletaKey, ...PaletaKey[]]),
  primary: z.string().regex(HEX, "Cor inválida (use #RRGGBB)"),
});
type FormValues = z.infer<typeof schema>;

const STEPS: { title: string; short: string; icon: typeof Building2; fields: FieldPath<FormValues>[] }[] = [
  { title: "Empresa", short: "Empresa", icon: Building2, fields: ["nome", "razaoSocial", "documento", "inscricaoEstadual", "segmento", "slug", "descricao"] },
  { title: "Endereço e contato", short: "Endereço", icon: MapPin, fields: ["cep", "rua", "numero", "complemento", "bairro", "cidade", "uf", "telefone", "whatsapp", "email"] },
  { title: "Acesso do dono", short: "Acesso", icon: UserRound, fields: ["donoNome", "donoEmail", "donoWhatsapp", "senha"] },
  { title: "Plano e trial", short: "Plano", icon: Sparkles, fields: ["plano", "trial"] },
  { title: "Ponto de partida", short: "Início", icon: Palette, fields: ["usarCardapioExemplo", "paleta", "primary"] },
  { title: "Revisão", short: "Revisão", icon: Check, fields: [] },
];

function buildTema(paleta: PaletaKey, primary: string): Tema {
  const base = PALETAS_SEGMENTO[paleta].tema;
  const p = HEX.test(primary) ? primary : base.primary;
  return { ...base, primary: p, primaryForeground: p.toLowerCase() === base.primary.toLowerCase() ? base.primaryForeground : bestForeground(p) };
}

interface Created extends NewRestaurantResult {
  dono: { nome: string; email: string; whatsapp: string };
  senhaDigitada?: string;
}

export function NewRestaurantWizard() {
  const [step, setStep] = useState(0);
  const [created, setCreated] = useState<Created | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const { data: settings } = useQuery(() => getPlatformSettings(), []);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      nome: "",
      razaoSocial: "",
      documento: "",
      inscricaoEstadual: "",
      segmento: "hamburgueria",
      slug: "",
      descricao: "",
      cep: "",
      rua: "",
      numero: "",
      complemento: "",
      bairro: "",
      cidade: "",
      uf: "SP",
      telefone: "",
      whatsapp: "",
      email: "",
      donoNome: "",
      donoEmail: "",
      donoWhatsapp: "",
      senha: "",
      plano: "profissional",
      trial: true,
      usarCardapioExemplo: true,
      paleta: "hamburgueria",
      primary: PALETAS_SEGMENTO.hamburgueria.tema.primary,
    },
  });
  const { control, setValue, trigger, formState } = form;
  const values = useWatch({ control }) as FormValues;
  const slugStatus = useSlugCheck(values.slug ?? "");
  const tema = buildTema(values.paleta ?? "hamburgueria", values.primary ?? "");

  const next = async () => {
    const ok = await trigger(STEPS[step]!.fields, { shouldFocus: true });
    if (!ok) return;
    if (step === 0 && slugStatus !== "ok") {
      toast.error(slugStatus === "taken" ? "Este endereço já está em uso. Escolha outro." : "Aguarde a verificação do endereço.");
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmit = form.handleSubmit(async (v) => {
    setSubmitting(true);
    try {
      const endereco = {
        cep: maskCep(v.cep),
        rua: v.rua.trim(),
        numero: v.numero.trim(),
        complemento: v.complemento.trim() || undefined,
        bairro: v.bairro.trim(),
        cidade: v.cidade.trim(),
        uf: v.uf.trim().toUpperCase(),
      };
      const dono = { nome: v.donoNome.trim(), email: v.donoEmail.trim().toLowerCase(), whatsapp: somenteDigitos(v.donoWhatsapp) };
      const r = await createRestaurant({
        nome: v.nome.trim(),
        slug: slugify(v.slug),
        descricao: v.descricao.trim(),
        segmento: v.segmento,
        telefone: somenteDigitos(v.telefone),
        whatsapp: somenteDigitos(v.whatsapp),
        email: v.email.trim() || dono.email,
        bairro: endereco.bairro,
        rua: endereco.rua,
        numero: endereco.numero,
        endereco,
        cadastro: {
          tipo: tipoDocumento(v.documento),
          documento: somenteDigitos(v.documento),
          razaoSocial: v.razaoSocial.trim() || undefined,
          nomeFantasia: v.nome.trim(),
          inscricaoEstadual: v.inscricaoEstadual.trim() || undefined,
          responsavel: dono.nome,
        },
        dono: { ...dono, senha: v.senha || undefined },
        tema: buildTema(v.paleta, v.primary),
        trial: v.trial,
        usarCardapioExemplo: v.usarCardapioExemplo,
        plano: v.plano,
        publicar: false,
      });
      setCreated({ ...r, dono, senhaDigitada: v.senha || undefined });
      toast.success(`${r.restaurant.nome} cadastrado!`, { description: "Agora é só personalizar e publicar." });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível cadastrar o cliente");
    } finally {
      setSubmitting(false);
    }
  });

  if (created) return <Success created={created} />;

  const errors = formState.errors;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Panel bodyClassName="p-0">
        <Stepper step={step} onGo={(i) => i < step && setStep(i)} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step < STEPS.length - 1) void next();
            else void onSubmit(e);
          }}
          className="p-4 sm:p-6"
          noValidate
        >
          <div className="mb-5">
            <h2 className="text-lg font-semibold">{STEPS[step]!.title}</h2>
            <p className="text-sm text-muted-foreground">{STEP_HINT[step]}</p>
          </div>

          {step === 0 && (
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="sr-only">Empresa</legend>
              <Field label="Nome fantasia" error={errors.nome?.message} id="nome" className="sm:col-span-2">
                <Input
                  id="nome"
                  autoFocus
                  placeholder="Ex.: Brasa Burger"
                  {...form.register("nome", {
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                      if (!slugTouched) setValue("slug", slugify(e.target.value));
                    },
                  })}
                  aria-invalid={!!errors.nome}
                />
              </Field>
              <Field label="Razão social" hint="Opcional" id="razaoSocial" className="sm:col-span-2">
                <Input id="razaoSocial" placeholder="Ex.: Brasa Burger Lanchonete LTDA" {...form.register("razaoSocial")} />
              </Field>
              <Field label="CPF ou CNPJ" id="documento" error={errors.documento?.message} hint={values.documento && !errors.documento ? (tipoDocumento(values.documento) === "cnpj" ? "CNPJ" : "CPF (pessoa física / MEI sem CNPJ)") : undefined}>
                <Controller
                  control={control}
                  name="documento"
                  render={({ field }) => (
                    <Input id="documento" inputMode="numeric" placeholder="00.000.000/0000-00" value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskDocumento(e.target.value))} aria-invalid={!!errors.documento} />
                  )}
                />
              </Field>
              <Field label="Inscrição estadual" hint="Opcional" id="inscricaoEstadual">
                <Input id="inscricaoEstadual" placeholder="Isento" {...form.register("inscricaoEstadual")} />
              </Field>
              <Field label="Segmento" id="segmento">
                <Controller
                  control={control}
                  name="segmento"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        if (!v) return;
                        field.onChange(v);
                        if (v !== "outro") {
                          setValue("paleta", v as PaletaKey);
                          setValue("primary", PALETAS_SEGMENTO[v as PaletaKey].tema.primary);
                        }
                      }}
                    >
                      <SelectTrigger id="segmento" className="w-full">
                        <SelectValue>{(v: Segmento) => SEGMENTO_LABEL[v]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {SEGMENTOS.map((s) => (
                          <SelectItem key={s} value={s}>
                            {SEGMENTO_LABEL[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field label="Endereço do cardápio (slug)" id="slug" error={errors.slug?.message}>
                <div className="flex items-center rounded-lg border border-input focus-within:ring-3 focus-within:ring-ring/50">
                  <span className="pl-2.5 text-sm text-muted-foreground">/</span>
                  <Input
                    id="slug"
                    className="border-0 pl-0.5 focus-visible:ring-0"
                    {...form.register("slug", {
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        setSlugTouched(true);
                        setValue("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                      },
                      onBlur: (e: React.FocusEvent<HTMLInputElement>) => setValue("slug", slugify(e.target.value)),
                    })}
                    aria-invalid={slugStatus === "taken" || !!errors.slug}
                  />
                </div>
                <SlugHint status={slugStatus} slug={values.slug ?? ""} />
              </Field>
              <Field label="Descrição curta" hint="Aparece no topo do cardápio" id="descricao" className="sm:col-span-2" error={errors.descricao?.message}>
                <Textarea id="descricao" rows={2} placeholder="Ex.: Smash burgers na brasa e pão brioche feito todo dia." {...form.register("descricao")} />
              </Field>
            </fieldset>
          )}

          {step === 1 && <AddressStep form={form} />}

          {step === 2 && (
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="sr-only">Acesso do dono</legend>
              <Field label="Nome do responsável" id="donoNome" className="sm:col-span-2" error={errors.donoNome?.message}>
                <Input id="donoNome" autoFocus autoComplete="off" {...form.register("donoNome")} aria-invalid={!!errors.donoNome} />
              </Field>
              <Field label="E-mail de login" id="donoEmail" error={errors.donoEmail?.message} hint="É com ele que o cliente entra no painel.">
                <Input id="donoEmail" type="email" autoComplete="off" placeholder="dono@restaurante.com.br" {...form.register("donoEmail")} aria-invalid={!!errors.donoEmail} />
              </Field>
              <Field
                label="WhatsApp do responsável"
                id="donoWhatsapp"
                error={errors.donoWhatsapp?.message}
                hint={
                  values.whatsapp && values.donoWhatsapp !== values.whatsapp ? (
                    <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => setValue("donoWhatsapp", values.whatsapp, { shouldValidate: true })}>
                      Usar o WhatsApp da loja
                    </button>
                  ) : undefined
                }
              >
                <Controller
                  control={control}
                  name="donoWhatsapp"
                  render={({ field }) => (
                    <Input id="donoWhatsapp" inputMode="tel" placeholder="(19) 99999-9999" value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskTelefone(e.target.value))} aria-invalid={!!errors.donoWhatsapp} />
                  )}
                />
              </Field>
              <Field label="Senha inicial" id="senha" className="sm:col-span-2" error={errors.senha?.message} hint="Opcional. Em branco, o sistema gera uma senha temporária para você enviar ao cliente.">
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input id="senha" type="text" autoComplete="new-password" placeholder="Gerar automaticamente" className="pl-8 font-mono" {...form.register("senha")} aria-invalid={!!errors.senha} />
                </div>
              </Field>
              <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground sm:col-span-2">
                Se este e-mail já tiver conta no Cardápio Pro, o restaurante é vinculado a ela e a senha atual é mantida.
              </p>
            </fieldset>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <Controller
                control={control}
                name="plano"
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Plano do cliente" className="grid gap-3 md:grid-cols-3">
                    {PLANOS_ORDEM.map((id) => {
                      const p = PLANOS[id];
                      const Icon = PLANO_ICON[id];
                      const sel = field.value === id;
                      const preco = settings?.precos?.[id] ?? p.preco;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          onClick={() => field.onChange(id)}
                          className={cn(
                            "relative flex flex-col rounded-2xl border p-4 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            sel ? "border-primary bg-brand-soft shadow-sm ring-2 ring-primary/30" : "hover:border-primary/40 hover:bg-muted/40",
                          )}
                        >
                          {p.destaque && <span className="absolute -top-2.5 right-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Mais escolhido</span>}
                          <span className="flex items-center gap-2">
                            <Icon className="size-4 text-brand" aria-hidden />
                            <span className="font-semibold">{p.nome}</span>
                            {sel && <Check className="ml-auto size-4 text-brand" aria-hidden />}
                          </span>
                          <span className="mt-2 text-2xl font-bold tabular">
                            {moeda(preco)}
                            <span className="text-xs font-normal text-muted-foreground"> /mês</span>
                          </span>
                          <span className="mt-1 text-xs text-muted-foreground">{p.resumo}</span>
                          {p.obs && <span className="mt-2 text-[11px] text-muted-foreground">{p.obs}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              />
              <Controller
                control={control}
                name="trial"
                render={({ field }) => (
                  <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4">
                    <span>
                      <span className="block font-medium">Começar com período de teste</span>
                      <span className="block text-sm text-muted-foreground">
                        {settings ? `${settings.diasTrial} dias grátis; a primeira fatura vence ao fim do trial.` : "Carregando…"} {!field.value && "Sem trial: a primeira fatura é gerada hoje."}
                      </span>
                    </span>
                    <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Período de teste" />
                  </label>
                )}
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <Controller
                control={control}
                name="usarCardapioExemplo"
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Ponto de partida do cardápio" className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        [true, WandSparkles, `Modelo de ${SEGMENTO_LABEL[values.segmento === "outro" ? "hamburgueria" : (values.segmento ?? "hamburgueria")].toLowerCase()}`, "Categorias, produtos com fotos, adicionais e cupom de boas-vindas — é só editar preços e nomes."],
                        [false, FilePlus2, "Começar em branco", "Cardápio vazio para montar do zero. Ideal quando o cliente já mandou a lista de produtos."],
                      ] as const
                    ).map(([v, Icon, title, desc]) => {
                      const sel = field.value === v;
                      return (
                        <button
                          key={String(v)}
                          type="button"
                          role="radio"
                          aria-checked={sel}
                          onClick={() => field.onChange(v)}
                          className={cn(
                            "flex gap-3 rounded-2xl border p-4 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            sel ? "border-primary bg-brand-soft ring-2 ring-primary/25" : "hover:border-primary/40 hover:bg-muted/40",
                          )}
                        >
                          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", sel ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                            <Icon className="size-5" aria-hidden />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-2 font-medium">
                              {title}
                              {sel && <Check className="size-4 text-brand" aria-hidden />}
                            </span>
                            <span className="mt-0.5 block text-sm text-muted-foreground">{desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              />

              <div>
                <p className="mb-2 text-sm font-medium" id="paletas-label">
                  Paleta inicial
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-labelledby="paletas-label">
                  {PALETA_KEYS.map((k) => {
                    const p = PALETAS_SEGMENTO[k];
                    const sel = values.paleta === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        role="radio"
                        aria-checked={sel}
                        onClick={() => {
                          setValue("paleta", k);
                          setValue("primary", p.tema.primary);
                        }}
                        className={cn("flex items-center gap-2 rounded-xl border p-2.5 text-left text-sm transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", sel ? "border-primary ring-1 ring-primary" : "hover:bg-muted/60")}
                      >
                        <span className="flex -space-x-1.5" aria-hidden>
                          {[p.tema.primary, p.tema.accent, p.tema.background].map((c, i) => (
                            <span key={i} className="size-5 rounded-full border-2 border-card" style={{ background: c }} />
                          ))}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{SEGMENTO_LABEL[k]}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {p.tema.modo === "escuro" ? "Escuro" : "Claro"} · como {p.nome}
                          </span>
                        </span>
                        {sel && <Check className="ml-auto size-4 text-primary" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <Label htmlFor="primary" className="mb-2">
                  Cor principal
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    aria-label="Escolher cor principal"
                    value={HEX.test(values.primary ?? "") ? values.primary : "#000000"}
                    onChange={(e) => setValue("primary", e.target.value.toUpperCase(), { shouldValidate: true })}
                    className="h-8 w-10 cursor-pointer rounded-md border bg-transparent p-0.5"
                  />
                  <Input id="primary" className="w-28 font-mono uppercase" {...form.register("primary")} aria-invalid={!!errors.primary} />
                  <div className="flex flex-wrap gap-1.5">
                    {PALETAS_SUGERIDAS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setValue("primary", c, { shouldValidate: true })}
                        className={cn("size-6 rounded-full ring-offset-2 ring-offset-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", values.primary?.toUpperCase() === c && "ring-2 ring-foreground")}
                        style={{ background: c }}
                        aria-label={`Usar cor ${c}`}
                      />
                    ))}
                  </div>
                </div>
                {errors.primary && <p className="mt-1 text-xs text-destructive">{errors.primary.message}</p>}
                {themeWarnings(tema).map((w) => (
                  <p key={w} className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                    {w}
                  </p>
                ))}
                <p className="mt-3 text-xs text-muted-foreground">Fontes, capa, estilo dos cards e tudo mais são ajustados no próximo passo, já dentro do painel do cliente.</p>
              </div>
              <div className="lg:hidden">
                <p className="mb-2 text-sm font-medium">Prévia</p>
                <MiniPreview tema={tema} nome={values.nome || "Seu restaurante"} segmento={values.segmento ?? "outro"} />
              </div>
            </div>
          )}

          {step === 5 && <ReviewStep values={values} settings={settings} onEdit={setStep} />}

          <div className="mt-6 flex items-center justify-between gap-2 border-t pt-4">
            <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              <ArrowLeft /> Voltar
            </Button>
            <span className="text-xs text-muted-foreground tabular">
              Passo {step + 1} de {STEPS.length}
            </span>
            {step < STEPS.length - 1 ? (
              <Button type="submit">
                Continuar <ArrowRight />
              </Button>
            ) : (
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" /> : <Rocket />} Cadastrar cliente
              </Button>
            )}
          </div>
        </form>
      </Panel>

      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-2">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Prévia do cardápio</p>
          <MiniPreview tema={tema} nome={values.nome || "Seu restaurante"} segmento={values.segmento ?? "outro"} />
          <p className="text-xs text-muted-foreground">O cardápio nasce despublicado (página “Em breve”) até você revisar e publicar.</p>
        </div>
      </aside>
    </div>
  );
}

/** alias com o nome novo da UI */
export const NewClientWizard = NewRestaurantWizard;

const STEP_HINT = [
  "Dados da empresa que aparecem no contrato, nas faturas e no topo do cardápio.",
  "Digite o CEP para preencher o endereço automaticamente.",
  "Quem vai acessar o painel do restaurante.",
  "O cliente pode mudar de plano depois, pelo painel ou com você.",
  "Como o cardápio começa e qual paleta de cores usar.",
  "Confira tudo antes de cadastrar. Dá para voltar e editar qualquer passo.",
];

type Form = ReturnType<typeof useForm<FormValues>>;

function AddressStep({ form }: { form: Form }) {
  const { control, setValue, setFocus, formState } = form;
  const errors = formState.errors;
  const cep = useWatch({ control, name: "cep" });
  const [busca, setBusca] = useState<"idle" | "buscando" | "ok" | "erro">("idle");
  const last = useRef("");

  useEffect(() => {
    const d = somenteDigitos(cep ?? "");
    if (d.length !== 8 || d === last.current) return;
    last.current = d;
    const ctrl = new AbortController();
    let alive = true;
    const t = window.setTimeout(async () => {
      setBusca("buscando");
      const info = await buscarCep(d, ctrl.signal);
      if (!alive) return;
      if (!info) {
        setBusca("erro");
        return;
      }
      setBusca("ok");
      const opts = { shouldValidate: true, shouldDirty: true } as const;
      if (info.rua) setValue("rua", info.rua, opts);
      if (info.bairro) setValue("bairro", info.bairro, opts);
      if (info.cidade) setValue("cidade", info.cidade, opts);
      if (info.uf) setValue("uf", info.uf, opts);
      window.setTimeout(() => setFocus(info.rua ? "numero" : "rua"), 0);
    }, 200);
    return () => {
      alive = false;
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [cep, setValue, setFocus]);

  const reg = form.register;
  const phoneField = (name: "telefone" | "whatsapp") => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Input id={name} type="tel" inputMode="tel" placeholder="(19) 99999-9999" value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskTelefone(e.target.value))} aria-invalid={!!errors[name]} />
      )}
    />
  );

  return (
    <div className="space-y-6">
      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className="mb-1 text-sm font-semibold">Endereço</legend>
        <Field
          label="CEP"
          id="cep"
          className="sm:col-span-2"
          error={errors.cep?.message}
          hint={
            busca === "buscando" ? (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="size-3 animate-spin" aria-hidden /> Buscando endereço…
              </span>
            ) : busca === "ok" ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <Check className="size-3" aria-hidden /> Endereço encontrado
              </span>
            ) : busca === "erro" ? (
              "CEP não encontrado — preencha manualmente."
            ) : undefined
          }
        >
          <Controller
            control={control}
            name="cep"
            render={({ field }) => (
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input id="cep" autoFocus inputMode="numeric" autoComplete="postal-code" placeholder="13330-000" className="pl-8" value={field.value} onBlur={field.onBlur} onChange={(e) => field.onChange(maskCep(e.target.value))} aria-invalid={!!errors.cep} />
              </div>
            )}
          />
        </Field>
        <Field label="Rua" id="rua" className="sm:col-span-4" error={errors.rua?.message}>
          <Input id="rua" autoComplete="address-line1" {...reg("rua")} aria-invalid={!!errors.rua} />
        </Field>
        <Field label="Número" id="numero" className="sm:col-span-2" error={errors.numero?.message}>
          <Input id="numero" inputMode="numeric" {...reg("numero")} aria-invalid={!!errors.numero} />
        </Field>
        <Field label="Complemento" hint="Opcional" id="complemento" className="sm:col-span-4">
          <Input id="complemento" placeholder="Sala, loja, bloco…" {...reg("complemento")} />
        </Field>
        <Field label="Bairro" id="bairro" className="sm:col-span-3" error={errors.bairro?.message}>
          <Input id="bairro" {...reg("bairro")} aria-invalid={!!errors.bairro} />
        </Field>
        <Field label="Cidade" id="cidade" className="sm:col-span-2" error={errors.cidade?.message}>
          <Input id="cidade" autoComplete="address-level2" {...reg("cidade")} aria-invalid={!!errors.cidade} />
        </Field>
        <Field label="UF" id="uf" className="sm:col-span-1" error={errors.uf?.message}>
          <Controller
            control={control}
            name="uf"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <SelectTrigger id="uf" className="w-full" aria-invalid={!!errors.uf}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UFS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-semibold">Contato da loja</legend>
        <Field label="Telefone" id="telefone" error={errors.telefone?.message}>
          {phoneField("telefone")}
        </Field>
        <Field label="WhatsApp" id="whatsapp" error={errors.whatsapp?.message} hint="Recebe as mensagens dos clientes.">
          {phoneField("whatsapp")}
        </Field>
        <Field label="E-mail da loja" hint="Opcional — padrão: e-mail do dono" id="email" className="sm:col-span-2" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="off" placeholder="contato@restaurante.com.br" {...reg("email")} aria-invalid={!!errors.email} />
        </Field>
      </fieldset>
    </div>
  );
}

function ReviewStep({ values, settings, onEdit }: { values: FormValues; settings?: { precos?: Partial<Record<PlanoId, number>>; diasTrial: number }; onEdit: (step: number) => void }) {
  const plano = PLANOS[values.plano ?? "profissional"];
  const preco = settings?.precos?.[values.plano ?? "profissional"] ?? plano.preco;
  const groups: { step: number; title: string; rows: [string, string | undefined, boolean?][] }[] = [
    {
      step: 0,
      title: "Empresa",
      rows: [
        ["Nome fantasia", values.nome],
        ["Razão social", values.razaoSocial],
        [tipoDocumento(values.documento ?? "") === "cnpj" ? "CNPJ" : "CPF", values.documento],
        ["Inscrição estadual", values.inscricaoEstadual || "Isento / não informado"],
        ["Segmento", SEGMENTO_LABEL[values.segmento ?? "outro"]],
        ["Endereço do cardápio", `/${slugify(values.slug ?? "")}`, true],
      ],
    },
    {
      step: 1,
      title: "Endereço e contato",
      rows: [
        ["Endereço", `${values.rua}, ${values.numero}${values.complemento ? ` · ${values.complemento}` : ""}`],
        ["Bairro / cidade", `${values.bairro} · ${values.cidade}/${values.uf}`],
        ["CEP", values.cep],
        ["Telefone / WhatsApp", `${values.telefone} · ${values.whatsapp}`],
        ["E-mail", values.email || values.donoEmail],
      ],
    },
    {
      step: 2,
      title: "Acesso do dono",
      rows: [
        ["Responsável", values.donoNome],
        ["Login", values.donoEmail],
        ["WhatsApp", values.donoWhatsapp],
        ["Senha", values.senha ? "Definida por você" : "Gerada automaticamente"],
      ],
    },
    {
      step: 3,
      title: "Plano",
      rows: [
        ["Plano", `${plano.nome} · ${moeda(preco)}/mês`],
        ["Trial", values.trial ? `${settings?.diasTrial ?? "—"} dias grátis` : "Sem trial"],
      ],
    },
    {
      step: 4,
      title: "Ponto de partida",
      rows: [
        ["Cardápio", values.usarCardapioExemplo ? "Modelo do segmento" : "Em branco"],
        ["Paleta", `${SEGMENTO_LABEL[values.paleta ?? "hamburgueria"]} · ${values.primary}`],
      ],
    },
  ];
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section key={g.title} className="rounded-2xl border p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{g.title}</h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(g.step)}>
              <Pencil /> Editar
            </Button>
          </div>
          <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
            {g.rows.map(([k, v, mono]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className={cn("truncate font-medium", mono && "font-mono text-[13px]")}>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="flex items-start gap-2 rounded-xl bg-brand-soft p-3 text-sm">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        <span>Depois de cadastrar, você entra no painel do cliente para personalizar o visual, montar o cardápio e publicar.</span>
      </p>
    </div>
  );
}

function Stepper({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <ol className="flex gap-1 overflow-x-auto border-b px-3 py-3 sm:px-5" aria-label="Etapas">
      {STEPS.map((s, i) => {
        const done = i < step;
        const cur = i === step;
        return (
          <li key={s.title} className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => onGo(i)}
              disabled={!done}
              aria-current={cur ? "step" : undefined}
              aria-label={`${i + 1}. ${s.title}`}
              className="flex min-w-0 items-center gap-2 rounded-lg p-1 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default"
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular",
                  done && "border-primary bg-primary text-primary-foreground",
                  cur && "border-primary text-primary",
                  !done && !cur && "text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn("hidden truncate text-sm xl:inline", cur ? "font-medium" : "text-muted-foreground", cur && "md:inline")}>{s.short}</span>
            </button>
            {i < STEPS.length - 1 && <span className={cn("h-px min-w-3 flex-1", done ? "bg-primary" : "bg-border")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

function Field({ label, id, error, hint, children, className }: { label: string; id: string; error?: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const PREVIEW_ITEMS: Partial<Record<Segmento, [string, string][]>> = {
  hamburgueria: [
    ["Smash duplo", "R$ 34,90"],
    ["Batata rústica", "R$ 18,00"],
  ],
  japones: [
    ["Combo 20 peças", "R$ 69,90"],
    ["Temaki salmão", "R$ 29,90"],
  ],
  pizzaria: [
    ["Margherita", "R$ 52,00"],
    ["Calabresa", "R$ 49,00"],
  ],
  acai: [
    ["Açaí 500 ml", "R$ 22,00"],
    ["Bowl tropical", "R$ 27,90"],
  ],
  marmita: [
    ["Frango grelhado", "R$ 24,90"],
    ["Low carb", "R$ 27,90"],
  ],
  padaria: [
    ["Pão na chapa", "R$ 8,50"],
    ["Café coado", "R$ 6,00"],
  ],
};

/** mini cardápio fake com o tema escolhido */
function MiniPreview({ tema, nome, segmento }: { tema: Tema; nome: string; segmento: Segmento }) {
  const items = PREVIEW_ITEMS[segmento] ?? PREVIEW_ITEMS.hamburgueria!;
  return (
    <ThemeScope tema={tema} global={false} className="overflow-hidden rounded-[22px] border shadow-sm">
      <div className="h-20" style={{ background: "linear-gradient(135deg, var(--primary), var(--accent))" }} />
      <div className="-mt-7 px-4">
        <span className="flex size-14 items-center justify-center rounded-full border-4 border-background bg-primary text-base font-bold text-primary-foreground">{iniciais(nome) || "R"}</span>
        <p className="mt-2 truncate font-semibold">{nome}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="rounded-full bg-emerald-500/15 px-1.5 py-px font-medium text-emerald-600">Aberto agora</span>
          <Star className="size-3 fill-current" aria-hidden /> 5,0 · 30–50 min
        </p>
      </div>
      <div className="mt-3 flex gap-1.5 px-4 text-xs">
        <span className="rounded-full bg-primary px-2.5 py-1 font-medium text-primary-foreground">Destaques</span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">Mais pedidos</span>
      </div>
      <ul className="space-y-2 p-4">
        {items.map(([n, p]) => (
          <li key={n} className="flex items-center gap-3 border bg-card p-2.5" style={{ borderRadius: "var(--radius)" }}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{n}</p>
              <p className="text-xs text-muted-foreground">Descrição do produto</p>
              <p className="mt-1 text-sm font-semibold">{p}</p>
            </div>
            <span className="relative size-14 shrink-0 bg-muted" style={{ borderRadius: "calc(var(--radius) * .75)" }}>
              <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                <Plus className="size-3.5" aria-hidden />
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-4">
        <div className="flex items-center justify-between rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground">
          <span>2 itens · Ver sacola</span>
          <span>R$ 52,90</span>
        </div>
      </div>
    </ThemeScope>
  );
}

function Success({ created }: { created: Created }) {
  const impersonate = useImpersonate();
  const { restaurant, acesso, dono } = created;
  const email = acesso?.email ?? dono.email;
  const senha = acesso?.senhaTemporaria ?? created.senhaDigitada;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Panel bodyClassName="p-6 sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10">
            <PartyPopper className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-xl font-bold">{restaurant.nome} foi cadastrado!</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Cardápio, landing, zonas de entrega e assinatura {restaurant.status === "trial" ? "(trial)" : ""} criados. O cardápio está como <strong className="text-foreground">“Em breve”</strong> até ser publicado.
          </p>
        </div>

        <div className="mt-6">
          <p className="mb-2 text-sm font-semibold">Acesso do cliente</p>
          <AccessCard nome={dono.nome} restaurante={restaurant.nome} email={email} senha={senha} whatsapp={dono.whatsapp} slug={restaurant.slug} />
          {senha && <p className="mt-2 text-xs text-muted-foreground">Guarde ou envie agora: por segurança a senha temporária não é exibida de novo. Se perder, gere outra no detalhe do cliente.</p>}
        </div>

        <div className="mt-6 grid gap-2 border-t pt-6 sm:grid-cols-[1fr_auto]">
          <Button size="lg" className="h-11" onClick={() => impersonate(restaurant, "/painel/configurar")}>
            <WandSparkles /> Continuar: personalizar <ArrowRight />
          </Button>
          <Button size="lg" variant="outline" className="h-11" nativeButton={false} render={<a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Ver prévia
          </Button>
        </div>
      </Panel>
      <div className="flex justify-center gap-4 text-sm">
        <Link href={`/admin/restaurantes/${restaurant.id}`} className="text-primary underline-offset-4 hover:underline">
          Ver detalhes no admin
        </Link>
        <Link href="/admin/restaurantes" className="text-muted-foreground underline-offset-4 hover:underline">
          Voltar para a lista
        </Link>
      </div>
    </div>
  );
}
