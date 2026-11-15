"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, BarChart3, Clock, Code2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PageHeader, Panel } from "@/components/shared/kit";
import { Field } from "@/components/panel/pages2/common";
import { CadastroForm } from "@/components/admin/cadastro-form";
import { useOnboardingSave } from "@/components/panel/shell/onboarding";
import { buscarCep, maskCep } from "@/lib/br";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { updateRestaurant } from "@/lib/services/restaurants";
import { resetDemoData } from "@/lib/services/platform";
import { DEMO_MODE } from "@/lib/demo";
import { DIA_LABEL, getOpenStatus } from "@/lib/restaurant-status";
import { somenteDigitos, telefone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DiaSemana, Restaurant } from "@/lib/types";

export default function ConfiguracoesPage() {
  const { restaurant } = useCurrentRestaurant();

  return (
    <div className="space-y-6">
      <PageHeader title="Configurações" description="Dados da loja, dados cadastrais, horários, pixels de anúncio e dados de demonstração." />
      {restaurant ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <StoreForm key={`s-${restaurant.id}`} restaurant={restaurant} />
            <Panel title="Dados cadastrais" description="CPF/CNPJ e razão social usados no contrato e nas faturas da assinatura.">
              <CadastroForm key={`c-${restaurant.id}`} restaurant={restaurant} />
            </Panel>
          </div>
          <div className="space-y-6">
            <HoursForm key={`h-${restaurant.id}`} restaurant={restaurant} />
            <PixelsForm key={`p-${restaurant.id}`} restaurant={restaurant} />
          </div>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-[620px] rounded-2xl" />
          <div className="space-y-6">
            <Skeleton className="h-[420px] rounded-2xl" />
            <Skeleton className="h-60 rounded-2xl" />
          </div>
        </div>
      )}
      {DEMO_MODE && <DangerZone />}
    </div>
  );
}

// ---------------------------------------------------------------------------
const phone = (msg: string) => z.string().refine((v) => somenteDigitos(v).length >= 10 && somenteDigitos(v).length <= 11, msg);
const storeSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome da loja"),
  descricao: z.string().trim().max(280, "Máximo 280 caracteres"),
  telefone: phone("Telefone inválido"),
  whatsapp: phone("WhatsApp inválido"),
  email: z.email("E-mail inválido"),
  endereco: z.object({
    cep: z.string().trim(),
    rua: z.string().trim().min(2, "Informe a rua"),
    numero: z.string().trim().min(1, "Obrigatório"),
    complemento: z.string().trim(),
    bairro: z.string().trim().min(2, "Informe o bairro"),
    cidade: z.string().trim().min(2, "Informe a cidade"),
    uf: z
      .string()
      .trim()
      .length(2, "UF com 2 letras")
      .transform((v) => v.toUpperCase()),
  }),
});
type StoreIn = z.input<typeof storeSchema>;
type StoreOut = z.output<typeof storeSchema>;

function StoreForm({ restaurant: r }: { restaurant: Restaurant }) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    trigger,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<StoreIn, unknown, StoreOut>({
    resolver: zodResolver(storeSchema),
    defaultValues: {
      nome: r.nome,
      descricao: r.descricao,
      telefone: telefone(r.telefone),
      whatsapp: telefone(r.whatsapp),
      email: r.email,
      endereco: {
        cep: r.endereco.cep ?? "",
        rua: r.endereco.rua,
        numero: r.endereco.numero,
        complemento: r.endereco.complemento ?? "",
        bairro: r.endereco.bairro,
        cidade: r.endereco.cidade,
        uf: r.endereco.uf,
      },
    },
  });
  const descricao = useWatch({ control, name: "descricao" }) ?? "";
  const e = errors.endereco;
  const [cepBusca, setCepBusca] = useState<"idle" | "buscando" | "erro">("idle");

  const onCep = async (valor: string) => {
    if (valor.replace(/\D/g, "").length !== 8) return;
    setCepBusca("buscando");
    const info = await buscarCep(valor);
    if (!info) {
      setCepBusca("erro");
      return;
    }
    setCepBusca("idle");
    const opts = { shouldDirty: true, shouldValidate: true } as const;
    if (info.rua) setValue("endereco.rua", info.rua, opts);
    if (info.bairro) setValue("endereco.bairro", info.bairro, opts);
    if (info.cidade) setValue("endereco.cidade", info.cidade, opts);
    if (info.uf) setValue("endereco.uf", info.uf, opts);
  };

  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateRestaurant(r.id, {
        nome: v.nome,
        descricao: v.descricao,
        telefone: somenteDigitos(v.telefone),
        whatsapp: somenteDigitos(v.whatsapp),
        email: v.email,
        endereco: {
          ...r.endereco,
          ...v.endereco,
          cep: v.endereco.cep || undefined,
          complemento: v.endereco.complemento || undefined,
        },
      });
      reset({ ...v, telefone: telefone(v.telefone), whatsapp: telefone(v.whatsapp) });
      toast.success("Dados da loja salvos");
    } catch {
      toast.error("Não foi possível salvar");
    }
  });

  // "Salvar e continuar" da configuração guiada
  useOnboardingSave(async () => {
    if (!isDirty) return true;
    if (!(await trigger())) return false;
    await onSubmit();
    return true;
  });

  const phoneField = (name: "telefone" | "whatsapp") => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Input
          id={name}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(11) 99999-9999"
          aria-invalid={!!errors[name]}
          value={field.value}
          onBlur={field.onBlur}
          onChange={(ev) => field.onChange(telefone(ev.target.value))}
        />
      )}
    />
  );

  return (
    <Panel title="Dados da loja" description="Aparecem no cardápio, na landing e nos comprovantes.">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field id="nome" label="Nome da loja" error={errors.nome?.message} className="sm:col-span-2">
          <Input id="nome" aria-invalid={!!errors.nome} {...register("nome")} />
        </Field>
        <Field id="descricao" label="Descrição" error={errors.descricao?.message} hint={`${descricao.length}/280`} className="sm:col-span-2">
          <Textarea id="descricao" rows={3} aria-invalid={!!errors.descricao} {...register("descricao")} />
        </Field>
        <Field id="telefone" label="Telefone" error={errors.telefone?.message}>
          {phoneField("telefone")}
        </Field>
        <Field id="whatsapp" label="WhatsApp" error={errors.whatsapp?.message} hint="Recebe as mensagens dos clientes.">
          {phoneField("whatsapp")}
        </Field>
        <Field id="email" label="E-mail" error={errors.email?.message} className="sm:col-span-2">
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>

        <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-6">
          <legend className="mb-1 text-sm font-semibold">Endereço</legend>
          <Field id="cep" label="CEP" className="sm:col-span-2" hint={cepBusca === "buscando" ? "Buscando endereço…" : cepBusca === "erro" ? "CEP não encontrado" : "Preenche o endereço sozinho"}>
            <Input
              id="cep"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="00000-000"
              {...register("endereco.cep", {
                onChange: (ev: React.ChangeEvent<HTMLInputElement>) => {
                  const v = maskCep(ev.target.value);
                  setValue("endereco.cep", v, { shouldDirty: true });
                  void onCep(v);
                },
              })}
            />
          </Field>
          <Field id="rua" label="Rua" error={e?.rua?.message} className="sm:col-span-4">
            <Input id="rua" autoComplete="address-line1" aria-invalid={!!e?.rua} {...register("endereco.rua")} />
          </Field>
          <Field id="numero" label="Número" error={e?.numero?.message} className="sm:col-span-2">
            <Input id="numero" aria-invalid={!!e?.numero} {...register("endereco.numero")} />
          </Field>
          <Field id="complemento" label="Complemento" className="sm:col-span-4">
            <Input id="complemento" {...register("endereco.complemento")} />
          </Field>
          <Field id="bairro" label="Bairro" error={e?.bairro?.message} className="sm:col-span-3">
            <Input id="bairro" aria-invalid={!!e?.bairro} {...register("endereco.bairro")} />
          </Field>
          <Field id="cidade" label="Cidade" error={e?.cidade?.message} className="sm:col-span-2">
            <Input id="cidade" autoComplete="address-level2" aria-invalid={!!e?.cidade} {...register("endereco.cidade")} />
          </Field>
          <Field id="uf" label="UF" error={e?.uf?.message} className="sm:col-span-1">
            <Input id="uf" maxLength={2} className="uppercase" autoComplete="address-level1" aria-invalid={!!e?.uf} {...register("endereco.uf")} />
          </Field>
        </fieldset>

        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Salvando…" : "Salvar dados"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Horário inválido");
const hoursSchema = z.object({
  aberturaManual: z.enum(["auto", "aberto", "fechado"]),
  horarios: z.array(z.object({ dia: z.number().int().min(0).max(6), aberto: z.boolean(), abre: hhmm, fecha: hhmm })),
});
type HoursValues = z.infer<typeof hoursSchema>;

const ORDEM_DIAS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 0];
const ABERTURA: { v: HoursValues["aberturaManual"]; label: string; desc: string }[] = [
  { v: "auto", label: "Automático", desc: "Segue os horários abaixo." },
  { v: "aberto", label: "Forçar aberto", desc: "Aceita pedidos agora, fora do horário." },
  { v: "fechado", label: "Forçar fechado", desc: "Fecha a loja até você mudar." },
];

function HoursForm({ restaurant: r }: { restaurant: Restaurant }) {
  const initial: HoursValues = {
    aberturaManual: r.aberturaManual,
    horarios: ORDEM_DIAS.map((dia) => r.horarios.find((h) => h.dia === dia) ?? { dia, aberto: false, abre: "18:00", fecha: "23:00" }),
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    trigger,
    formState: { isSubmitting, isDirty, errors },
  } = useForm<HoursValues>({ resolver: zodResolver(hoursSchema), defaultValues: initial });
  const watched = useWatch({ control });
  const [now] = useState(() => new Date());

  const preview = getOpenStatus(
    {
      aberturaManual: watched.aberturaManual ?? r.aberturaManual,
      horarios: (watched.horarios ?? initial.horarios).map((h, i) => ({
        dia: (h.dia ?? initial.horarios[i]!.dia) as DiaSemana,
        aberto: h.aberto ?? false,
        abre: h.abre ?? "00:00",
        fecha: h.fecha ?? "00:00",
      })),
    },
    now,
  );

  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateRestaurant(r.id, { aberturaManual: v.aberturaManual, horarios: v.horarios.map((h) => ({ ...h, dia: h.dia as DiaSemana })) });
      reset(v);
      toast.success("Horários salvos");
    } catch {
      toast.error("Não foi possível salvar os horários");
    }
  });

  useOnboardingSave(async () => {
    if (!isDirty) return true;
    if (!(await trigger())) return false;
    await onSubmit();
    return true;
  });

  return (
    <Panel
      title="Horário de funcionamento"
      description="Fora do horário o cardápio mostra quando você abre."
      actions={
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", preview.aberto ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200")}>
          <span className={cn("size-1.5 rounded-full", preview.aberto ? "bg-emerald-500" : "bg-zinc-400")} aria-hidden />
          {preview.label}
        </span>
      }
    >
      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Abertura</legend>
          <Controller
            control={control}
            name="aberturaManual"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={(v) => field.onChange(v)} className="grid gap-2 sm:grid-cols-3">
                {ABERTURA.map((a) => (
                  <label
                    key={a.v}
                    className={cn("flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm transition-colors", field.value === a.v && "border-brand bg-brand-soft")}
                  >
                    <RadioGroupItem value={a.v} className="mt-0.5" />
                    <span>
                      <span className="block font-medium">{a.label}</span>
                      <span className="block text-xs text-muted-foreground">{a.desc}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            )}
          />
        </fieldset>

        <fieldset className="grid gap-1">
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Clock className="size-4" aria-hidden /> Dias e horários
          </legend>
          {initial.horarios.map((h, i) => {
            const aberto = watched.horarios?.[i]?.aberto ?? h.aberto;
            const label = DIA_LABEL[h.dia]!;
            const err = errors.horarios?.[i];
            return (
              <div key={h.dia} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-1 py-1.5">
                <Controller
                  control={control}
                  name={`horarios.${i}.aberto`}
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={`${label} aberto`} />}
                />
                <span className={cn("w-20 text-sm font-medium", !aberto && "text-muted-foreground")}>{label}</span>
                {aberto ? (
                  <div className="flex items-center gap-2">
                    <Input type="time" className="w-28 tabular" aria-label={`${label}: abre às`} aria-invalid={!!err?.abre} {...register(`horarios.${i}.abre`)} />
                    <span className="text-xs text-muted-foreground">até</span>
                    <Input type="time" className="w-28 tabular" aria-label={`${label}: fecha às`} aria-invalid={!!err?.fecha} {...register(`horarios.${i}.fecha`)} />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">Fechado</span>
                )}
              </div>
            );
          })}
          <p className="mt-1 text-xs text-muted-foreground">Fechamento depois da meia-noite (ex.: 01:00) é aceito.</p>
        </fieldset>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Salvando…" : "Salvar horários"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
const pixelsSchema = z.object({
  metaPixelId: z.string().trim().regex(/^\d{0,20}$/, "Só números (ex.: 123456789012345)"),
  ga4Id: z
    .string()
    .trim()
    .regex(/^(G-[A-Z0-9]{4,})?$/i, "Formato G-XXXXXXX"),
  googleAdsId: z
    .string()
    .trim()
    .regex(/^(AW-\d{6,})?$/i, "Formato AW-123456789"),
});
type PixelsValues = z.infer<typeof pixelsSchema>;

function PixelsForm({ restaurant: r }: { restaurant: Restaurant }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PixelsValues>({
    resolver: zodResolver(pixelsSchema),
    defaultValues: { metaPixelId: r.pixels.metaPixelId ?? "", ga4Id: r.pixels.ga4Id ?? "", googleAdsId: r.pixels.googleAdsId ?? "" },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateRestaurant(r.id, {
        pixels: { metaPixelId: v.metaPixelId || undefined, ga4Id: v.ga4Id.toUpperCase() || undefined, googleAdsId: v.googleAdsId.toUpperCase() || undefined },
      });
      reset(v);
      toast.success("Pixels salvos");
    } catch {
      toast.error("Não foi possível salvar os pixels");
    }
  });
  return (
    <Panel title="Pixels de anúncio" description="Para medir conversões das suas campanhas.">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="metaPixelId" label="Meta Pixel ID" error={errors.metaPixelId?.message}>
          <Input id="metaPixelId" inputMode="numeric" className="font-mono text-[13px]" placeholder="123456789012345" aria-invalid={!!errors.metaPixelId} {...register("metaPixelId")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ga4Id" label="Google Analytics 4" error={errors.ga4Id?.message}>
            <Input id="ga4Id" className="font-mono text-[13px] uppercase" placeholder="G-XXXXXXXXXX" aria-invalid={!!errors.ga4Id} {...register("ga4Id")} />
          </Field>
          <Field id="googleAdsId" label="Google Ads" error={errors.googleAdsId?.message}>
            <Input id="googleAdsId" className="font-mono text-[13px] uppercase" placeholder="AW-123456789" aria-invalid={!!errors.googleAdsId} {...register("googleAdsId")} />
          </Field>
        </div>
        <p className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
          <Code2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            No modo demonstração nenhum script externo é carregado: os eventos (PageView, ViewContent, AddToCart, Purchase…) aparecem no <strong className="font-medium text-foreground">console do navegador</strong> do cardápio e da landing.
          </span>
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <BarChart3 className="size-3.5" aria-hidden /> Os IDs são só salvos
          </span>
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Salvando…" : "Salvar pixels"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function DangerZone() {
  const [busy, setBusy] = useState(false);
  async function restore() {
    setBusy(true);
    try {
      await resetDemoData();
      toast.success("Dados de exemplo restaurados", { description: "Recarregando…" });
      setTimeout(() => window.location.reload(), 600);
    } catch {
      toast.error("Não foi possível restaurar os dados");
      setBusy(false);
    }
  }
  return (
    <Panel
      className="border-destructive/30"
      title={
        <span className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="size-4" aria-hidden /> Zona de perigo
        </span>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <p className="font-medium">Restaurar dados de exemplo</p>
          <p className="text-muted-foreground">Apaga tudo o que foi alterado nesta demonstração (pedidos, cardápio, aparência, links) e volta ao estado inicial.</p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger
            render={
              <Button variant="destructive" disabled={busy}>
                <RotateCcw /> Restaurar dados
              </Button>
            }
          />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Restaurar dados de exemplo?</AlertDialogTitle>
              <AlertDialogDescription>Todas as alterações desta demonstração serão perdidas. Essa ação não pode ser desfeita.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={restore} disabled={busy}>
                <RotateCcw /> {busy ? "Restaurando…" : "Sim, restaurar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Panel>
  );
}
