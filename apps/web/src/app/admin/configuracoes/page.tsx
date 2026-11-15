"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DatabaseZap, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { getPlatformSettings, resetDemoData, updatePlatformSettings } from "@/lib/services/platform";
import { useQuery } from "@/lib/services/use-query";
import { PALETAS_SEGMENTO, SEGMENTO_LABEL } from "@/lib/mock/catalog";
import { FONTES } from "@/lib/theme";
import { moeda } from "@/lib/format";
import type { PlatformSettings } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { PageHeader, Panel } from "@/components/shared/kit";
import { PLANOS, PLANOS_ORDEM } from "@/components/shared/plan";

const schema = z.object({
  nome: z.string().trim().min(2, "Informe o nome da plataforma"),
  taxaTransacao: z.number({ error: "Informe um número" }).min(0, "Mínimo 0%").max(20, "Máximo 20%"),
  precos: z.object({
    basico: z.number({ error: "Informe um valor" }).min(1, "Valor inválido").max(100000),
    profissional: z.number({ error: "Informe um valor" }).min(1, "Valor inválido").max(100000),
    premium: z.number({ error: "Informe um valor" }).min(1, "Valor inválido").max(100000),
  }),
  diasTrial: z.number({ error: "Informe os dias" }).int("Use um número inteiro").min(0).max(90, "Máximo 90 dias"),
});
type FormValues = z.infer<typeof schema>;

export default function AdminSettingsPage() {
  const { data, loading } = useQuery(() => getPlatformSettings(), [], { live: false });
  return (
    <>
      <PageHeader title="Configurações da plataforma" description="Taxas, preços dos planos, trial e padrões visuais aplicados a todos os restaurantes." />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {loading || !data ? <Skeleton className="h-72 w-full rounded-2xl" /> : <SettingsForm settings={data} />}
          <PalettesPanel />
        </div>
        <ResetPanel />
      </div>
    </>
  );
}

function SettingsForm({ settings }: { settings: PlatformSettings }) {
  const { register, handleSubmit, formState, reset, control } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...settings, precos: { ...Object.fromEntries(PLANOS_ORDEM.map((p) => [p, PLANOS[p].preco])), ...settings.precos } as FormValues["precos"] },
  });
  const e = formState.errors;
  const taxa = useWatch({ control, name: "taxaTransacao" });
  const onSubmit = handleSubmit(async (v) => {
    await updatePlatformSettings(v);
    reset(v);
    toast.success("Configurações salvas", { description: "As assinaturas de cada plano passam a usar o novo preço." });
  });
  return (
    <Panel title="Cobrança" description="Taxa sobre pagamentos online (Pix e cartão) e mensalidade de cada plano">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="nome">Nome da plataforma</Label>
          <Input id="nome" {...register("nome")} aria-invalid={!!e.nome} />
          {e.nome && <p className="text-xs text-destructive">{e.nome.message}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="taxa">Taxa por transação online (%)</Label>
          <Input id="taxa" type="number" step="0.01" inputMode="decimal" {...register("taxaTransacao", { valueAsNumber: true })} aria-invalid={!!e.taxaTransacao} />
          {e.taxaTransacao ? (
            <p className="text-xs text-destructive">{e.taxaTransacao.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Num pedido de {moeda(100)}, a plataforma retém {moeda(Number.isFinite(taxa) ? taxa : 0)}.</p>
          )}
        </div>
        <fieldset className="grid gap-3 rounded-xl border p-4 sm:col-span-2 sm:grid-cols-3">
          <legend className="px-1 text-sm font-medium">Mensalidade por plano (R$/mês)</legend>
          {PLANOS_ORDEM.map((p) => {
            const err = e.precos?.[p];
            return (
              <div key={p} className="grid gap-1.5">
                <Label htmlFor={`preco-${p}`}>{PLANOS[p].nome}</Label>
                <Input id={`preco-${p}`} type="number" step="0.01" inputMode="decimal" {...register(`precos.${p}`, { valueAsNumber: true })} aria-invalid={!!err} />
                {err ? <p className="text-xs text-destructive">{err.message}</p> : <p className="text-xs text-muted-foreground">Tabela: {moeda(PLANOS[p].preco)}</p>}
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground sm:col-span-3">Atualiza o valor das assinaturas de cada plano e os preços exibidos no site.</p>
        </fieldset>
        <div className="grid gap-1.5">
          <Label htmlFor="trial">Dias de trial</Label>
          <Input id="trial" type="number" step="1" inputMode="numeric" {...register("diasTrial", { valueAsNumber: true })} aria-invalid={!!e.diasTrial} />
          {e.diasTrial ? <p className="text-xs text-destructive">{e.diasTrial.message}</p> : <p className="text-xs text-muted-foreground">Aplicado a novos restaurantes criados com trial.</p>}
        </div>
        <div className="flex items-end justify-end sm:col-span-2">
          <Button type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting ? <Loader2 className="animate-spin" /> : <Save />} Salvar alterações
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function PalettesPanel() {
  const keys = Object.keys(PALETAS_SEGMENTO) as (keyof typeof PALETAS_SEGMENTO)[];
  return (
    <Panel title="Segmentos e paletas padrão" description="Usadas no wizard de novo restaurante e sugeridas na tela de Aparência do dono">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {keys.map((k) => {
          const t = PALETAS_SEGMENTO[k].tema;
          return (
            <li key={k} className="overflow-hidden rounded-xl border">
              <div className="flex h-14" aria-hidden>
                {[t.primary, t.accent, t.background, t.card].map((c, i) => (
                  <span key={i} className="flex-1" style={{ background: c }} />
                ))}
              </div>
              <div className="p-3">
                <p className="text-sm font-medium">{SEGMENTO_LABEL[k]}</p>
                <p className="text-xs text-muted-foreground">
                  {t.modo === "escuro" ? "Modo escuro" : "Modo claro"} · {FONTES[t.fontFamily]?.label} · raio {t.radius}px
                </p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground uppercase">
                  {t.primary} · {t.accent}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function ResetPanel() {
  const [pending, setPending] = useState(false);
  return (
    <Panel title="Dados de demonstração" className="h-fit">
      <p className="text-sm text-muted-foreground">Apaga no servidor tudo o que foi criado ou alterado na demonstração (pedidos, restaurantes, temas, sessões de tracking) e recria os 6 restaurantes de exemplo com o histórico de pedidos.</p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" className="mt-4 w-full" />}>
          <DatabaseZap /> Restaurar dados de exemplo
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar dados de exemplo?</AlertDialogTitle>
            <AlertDialogDescription>Todas as alterações feitas na demonstração, por qualquer usuário, serão perdidas. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                await resetDemoData();
                toast.success("Dados de exemplo restaurados");
                setTimeout(() => window.location.reload(), 400);
              }}
            >
              {pending && <Loader2 className="animate-spin" />} Restaurar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}
