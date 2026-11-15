"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, Loader2, Power, RotateCcw, Save, Settings2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, Panel } from "@/components/shared/kit";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { getLanding, updateLanding } from "@/lib/services/landing";
import { useQuery } from "@/lib/services/use-query";
import type { LandingPage, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ImageField } from "../common/image-field";
import { DeviceToggle, PreviewFrame, type PreviewDevice } from "../common/preview-frame";
import { ShareCard } from "../common/share-card";

type Draft = Omit<LandingPage, "restaurantId">;

const LIMITS = { titulo: 70, subtitulo: 180, textoBotao: 28, destaque: 40 };

export function LandingEditor() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const { data: landing, loading } = useQuery(() => getLanding(restaurantId!), [restaurantId], { enabled: !!restaurantId });

  if (loading || !restaurant)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <Skeleton className="h-[600px] rounded-2xl" />
          <Skeleton className="h-[680px] rounded-[2.75rem]" />
        </div>
      </div>
    );
  if (!landing) return <EmptyState icon={Power} title="Landing page indisponível" description="Não encontramos a landing deste restaurante." />;
  return <LandingForm key={restaurant.id} restaurant={restaurant} landing={landing} />;
}

function toDraft(l: LandingPage): Draft {
  const { restaurantId: _r, ...rest } = l;
  void _r;
  return rest;
}

const normalize = (d: Draft): Draft => ({ ...d, destaque: d.destaque?.trim() || undefined });

function LandingForm({ restaurant, landing }: { restaurant: Restaurant; landing: LandingPage }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(landing));
  const [saving, setSaving] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>("mobile");
  const [pane, setPane] = useState<"editar" | "preview">("editar");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const saved = toDraft(landing);
  const dirty = JSON.stringify(normalize(draft)) !== JSON.stringify(normalize(saved));
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const url = `${origin}/lp/${restaurant.slug}`;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const post = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: "cardapio-preview", landing: draft }, window.location.origin);
  }, [draft]);
  useEffect(() => {
    post();
  }, [post]);

  const errors = {
    titulo: !draft.titulo.trim() ? "Informe um título" : draft.titulo.length > LIMITS.titulo ? `Máximo de ${LIMITS.titulo} caracteres` : undefined,
    textoBotao: !draft.textoBotao.trim() ? "Informe o texto do botão" : draft.textoBotao.length > LIMITS.textoBotao ? `Máximo de ${LIMITS.textoBotao} caracteres` : undefined,
    subtitulo: draft.subtitulo.length > LIMITS.subtitulo ? `Máximo de ${LIMITS.subtitulo} caracteres` : undefined,
    destaque: (draft.destaque ?? "").length > LIMITS.destaque ? `Máximo de ${LIMITS.destaque} caracteres` : undefined,
  };
  const invalid = Object.values(errors).some(Boolean);

  const save = async (patch?: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    if (!patch && invalid) {
      toast.error("Revise os campos destacados");
      return;
    }
    setSaving(true);
    try {
      await updateLanding(restaurant.id, patch ?? normalize(next));
      if (patch) setDraft((d) => ({ ...d, ...patch }));
      toast.success(patch && "ativa" in patch ? (patch.ativa ? "Landing page ativada" : "Landing page desativada") : "Landing page salva", {
        description: patch && "ativa" in patch && !patch.ativa ? "Visitantes serão levados direto ao cardápio." : undefined,
      });
    } catch {
      toast.error("Não foi possível salvar. A imagem pode ser grande demais.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-0">
      <PageHeader
        title="Landing page"
        description="Uma página de entrada para seus anúncios, com botão direto para o cardápio. Ideal para Instagram e Google."
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<a href={`/lp/${restaurant.slug}`} target="_blank" rel="noreferrer" />}>
              <Eye /> Ver landing
            </Button>
            <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDraft(saved)} className="hidden sm:inline-flex">
              <RotateCcw /> Descartar
            </Button>
            <Button disabled={!dirty || saving} onClick={() => void save()} className="hidden sm:inline-flex">
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar alterações
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 rounded-xl border bg-card p-1 lg:hidden" role="tablist" aria-label="Alternar editor e pré-visualização">
        {(["editar", "preview"] as const).map((p) => (
          <button
            key={p}
            role="tab"
            type="button"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
            className={cn("flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", pane === p ? "bg-zinc-900 text-white" : "text-muted-foreground")}
          >
            {p === "editar" ? <Settings2 className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            {p === "editar" ? "Editar" : "Pré-visualizar"}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,auto)]">
        <div className={cn("min-w-0 space-y-6", pane === "preview" && "hidden lg:block")}>
          <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5", draft.ativa ? "border-emerald-200 bg-emerald-50/60" : "bg-card")}>
            <div className="flex items-center gap-3">
              <span className={cn("flex size-10 items-center justify-center rounded-xl", draft.ativa ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground")}>
                <Power className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">{draft.ativa ? "Landing page ativa" : "Landing page desativada"}</p>
                <p className="text-xs text-muted-foreground">{draft.ativa ? "Links de anúncio podem apontar para ela." : "Quem acessar o link vai direto para o cardápio."}</p>
              </div>
            </div>
            <Switch checked={draft.ativa} disabled={saving} onCheckedChange={(v) => void save({ ativa: v })} aria-label={draft.ativa ? "Desativar landing page" : "Ativar landing page"} />
          </div>

          <Panel title="Conteúdo">
            <div className="space-y-4">
              <TextField id="lp-titulo" label="Título" value={draft.titulo} max={LIMITS.titulo} error={errors.titulo} onChange={(v) => set("titulo", v)} placeholder="Ex.: O smash burger mais suculento de Indaiatuba" />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="lp-sub">Subtítulo</Label>
                  <Counter n={draft.subtitulo.length} max={LIMITS.subtitulo} />
                </div>
                <Textarea id="lp-sub" rows={3} value={draft.subtitulo} onChange={(e) => set("subtitulo", e.target.value)} aria-invalid={!!errors.subtitulo} placeholder="Conte em uma frase por que pedir com você" />
                {errors.subtitulo && <p className="text-xs text-destructive">{errors.subtitulo}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="lp-btn" label="Texto do botão" value={draft.textoBotao} max={LIMITS.textoBotao} error={errors.textoBotao} onChange={(v) => set("textoBotao", v)} placeholder="Ver cardápio e pedir" />
                <TextField id="lp-selo" label="Selo de destaque (opcional)" value={draft.destaque ?? ""} max={LIMITS.destaque} error={errors.destaque} onChange={(v) => set("destaque", v)} placeholder="Ex.: Frete grátis hoje" />
              </div>
            </div>
          </Panel>

          <Panel title="Imagem de fundo" description="Use uma foto bonita do seu prato principal. Ela recebe um escurecimento para o texto ficar legível.">
            <ImageField label="Imagem de fundo" aspect="aspect-[3/4]" value={draft.imagemFundoUrl} onChange={(v) => set("imagemFundoUrl", v)} maxSize={1600} />
          </Panel>

          <Panel title="Informações exibidas">
            <div className="divide-y">
              {(
                [
                  ["mostrarWhatsapp", "Botão de WhatsApp", "Atalho para conversar com a loja"],
                  ["mostrarHorario", "Horário de funcionamento", "Mostra se está aberto agora"],
                  ["mostrarEndereco", "Endereço", "Bairro e cidade da loja"],
                ] as const
              ).map(([k, title, hint]) => (
                <label key={k} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span>
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <Switch checked={draft[k]} onCheckedChange={(v) => set(k, v)} />
                </label>
              ))}
            </div>
          </Panel>

          <ShareCard
            title="Link e QR Code da landing"
            description="Use este link nos anúncios ou crie links rastreados por campanha."
            url={url}
            viewLabel="Ver landing"
            qrName={`qr-landing-${restaurant.slug}`}
          />
        </div>

        <div className={cn("lg:sticky lg:top-24 lg:self-start", pane === "editar" && "hidden lg:block")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Wand2 className="size-4 text-brand" aria-hidden /> Pré-visualização ao vivo
            </p>
            <DeviceToggle value={device} onChange={setDevice} />
          </div>
          <PreviewFrame key={device} ref={iframeRef} device={device} src={`/lp/${restaurant.slug}?preview=1`} onLoad={post} title="Pré-visualização da landing page" />
          {dirty && <p className="mt-3 text-center text-xs text-muted-foreground">Alterações ainda não salvas — só você está vendo.</p>}
        </div>
      </div>

      <div className={cn("fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t bg-background/95 p-3 backdrop-blur transition-transform sm:hidden", !dirty && "translate-y-full")}>
        <Button variant="outline" className="h-11 flex-1" disabled={saving} onClick={() => setDraft(saved)}>
          Descartar
        </Button>
        <Button className="h-11 flex-[2]" disabled={saving} onClick={() => void save()}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar
        </Button>
      </div>
    </div>
  );
}

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={cn("text-xs tabular", n > max ? "text-destructive" : "text-muted-foreground")}>{n}/{max}</span>;
}

function TextField({ id, label, value, onChange, max, error, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; error?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <Counter n={value.length} max={max} />
      </div>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} placeholder={placeholder} />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
