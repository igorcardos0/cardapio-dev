"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Megaphone,
  Moon,
  Palette,
  RotateCcw,
  Rows3,
  Save,
  Settings2,
  Stamp,
  Sun,
  ToggleLeft,
  Type,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Panel } from "@/components/shared/kit";
import { temaUI, type EstiloBotao } from "@/components/menu/tema-ui";
import { useOnboardingSave } from "@/components/panel/shell/onboarding";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { updateRestaurant } from "@/lib/services/restaurants";
import { PALETAS_SEGMENTO, SEGMENTO_LABEL } from "@/lib/mock/catalog";
import { bestForeground, contrastRatio, FONTES, isGeneratedLogo, logoSvgDataUrl, mix, PALETAS_SUGERIDAS } from "@/lib/theme";
import { iniciais } from "@/lib/format";
import type { FonteTema, Restaurant, Tema } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ImageField } from "../common/image-field";
import { DeviceToggle, PreviewFrame, type PreviewDevice } from "../common/preview-frame";
import { ShareCard } from "../common/share-card";

const MODE_DEFAULTS: Record<Tema["modo"], { background: string; card: string }> = {
  claro: { background: "#FAFAF9", card: "#FFFFFF" },
  escuro: { background: "#0C0A09", card: "#1C1917" },
};

const HEX = /^#[0-9a-f]{6}$/i;
const textoPadrao = (t: Tema) => (t.modo === "escuro" ? "#F5F5F4" : "#18181B");

type Secao = "marca" | "cores" | "tipografia" | "capa" | "layout" | "exibir" | "comunicacao";
const SECOES: { id: Secao; label: string; icon: typeof Palette; desc: string }[] = [
  { id: "marca", label: "Marca", icon: Stamp, desc: "Logo, favicon e nome exibido" },
  { id: "cores", label: "Cores", icon: Palette, desc: "Paletas, cores e contraste" },
  { id: "tipografia", label: "Tipografia", icon: Type, desc: "Fonte do texto e dos títulos" },
  { id: "capa", label: "Capa", icon: ImageIcon, desc: "Foto, cor ou gradiente no topo" },
  { id: "layout", label: "Layout", icon: LayoutGrid, desc: "Cards, fotos, abas e botões" },
  { id: "exibir", label: "Exibir", icon: ToggleLeft, desc: "O que aparece no cardápio" },
  { id: "comunicacao", label: "Comunicação", icon: Megaphone, desc: "Aviso, boas-vindas, rodapé e redes" },
];

export function AppearanceEditor() {
  const { restaurant, loading } = useCurrentRestaurant();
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
  return <AppearanceForm key={restaurant.id} restaurant={restaurant} />;
}

interface Draft {
  nome: string;
  tema: Tema;
  logoUrl: string;
  capaUrl: string;
}

const draftDe = (r: Restaurant): Draft => ({ nome: r.nome, tema: r.tema, logoUrl: r.logoUrl, capaUrl: r.capaUrl });

function AppearanceForm({ restaurant }: { restaurant: Restaurant }) {
  const [draft, setDraft] = useState<Draft>(() => draftDe(restaurant));
  const [fgAuto, setFgAuto] = useState(() => restaurant.tema.primaryForeground.toUpperCase() === bestForeground(restaurant.tema.primary).toUpperCase());
  const [saving, setSaving] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>("mobile");
  const [pane, setPane] = useState<"editar" | "preview">("editar");
  const [secao, setSecao] = useState<Secao>("marca");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const t = draft.tema;
  const ui = temaUI(t);
  const saved = draftDe(restaurant);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = `${origin}/${restaurant.slug}`;

  const previewLogo = isGeneratedLogo(draft.logoUrl) ? logoSvgDataUrl(iniciais(draft.nome || restaurant.nome) || "R", t.primary, t.primaryForeground) : draft.logoUrl;
  const post = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({ type: "cardapio-preview", tema: draft.tema, nome: draft.nome || restaurant.nome, logoUrl: previewLogo, capaUrl: draft.capaUrl }, window.location.origin);
  }, [draft, previewLogo, restaurant.nome]);

  useEffect(() => {
    post();
  }, [post]);

  const setTema = (patch: Partial<Tema>) => setDraft((d) => ({ ...d, tema: { ...d.tema, ...patch } }));
  const setPrimary = (primary: string) => setTema(fgAuto && HEX.test(primary) ? { primary, primaryForeground: bestForeground(primary) } : { primary });
  const setModo = (modo: Tema["modo"]) => {
    if (modo === t.modo) return;
    setTema({ modo, ...MODE_DEFAULTS[modo], texto: undefined });
  };

  const save = async (): Promise<boolean> => {
    const cores = [t.primary, t.primaryForeground, t.background, t.card, t.accent, t.secondary, t.texto, t.avisoTopo?.cor].filter((c): c is string => !!c);
    if (!cores.every((c) => HEX.test(c))) {
      toast.error("Há uma cor inválida. Use o formato #RRGGBB.");
      setSecao("cores");
      return false;
    }
    if (draft.nome.trim().length < 2) {
      toast.error("Informe o nome exibido do restaurante.");
      setSecao("marca");
      return false;
    }
    setSaving(true);
    try {
      await updateRestaurant(restaurant.id, { nome: draft.nome.trim(), tema: draft.tema, logoUrl: draft.logoUrl, capaUrl: draft.capaUrl });
      toast.success("Aparência salva", { description: "Seu cardápio público já está com o novo visual." });
      return true;
    } catch {
      toast.error("Não foi possível salvar. A imagem pode ser grande demais.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  useOnboardingSave(() => (dirty ? save() : true));

  const reset = () => {
    setDraft(saved);
    setFgAuto(saved.tema.primaryForeground.toUpperCase() === bestForeground(saved.tema.primary).toUpperCase());
  };

  const atual = SECOES.find((s) => s.id === secao)!;

  return (
    <div className="space-y-6 pb-24 lg:pb-0">
      <PageHeader
        title="Aparência"
        description="Deixe o cardápio com a cara do seu restaurante. A pré-visualização atualiza na hora."
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" />}>
              <Eye /> Ver meu cardápio
            </Button>
            <Button variant="ghost" disabled={!dirty || saving} onClick={reset} className="hidden sm:inline-flex">
              <RotateCcw /> Descartar
            </Button>
            <Button disabled={!dirty || saving} onClick={() => void save()} className="hidden sm:inline-flex">
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar alterações
            </Button>
          </>
        }
      />

      {/* alternância editor/preview no mobile */}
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
        <div className={cn("min-w-0 space-y-4", pane === "preview" && "hidden lg:block")}>
          {/* navegação das seções */}
          <nav aria-label="Seções da aparência" className="sticky top-16 z-10 -mx-4 bg-muted/40 px-4 py-1 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:bg-card sm:p-1.5">
            <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto">
              {SECOES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={secao === s.id}
                  onClick={() => setSecao(s.id)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    secao === s.id ? "bg-zinc-900 text-white shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <s.icon className="size-4" aria-hidden />
                  {s.label}
                </button>
              ))}
            </div>
          </nav>

          <div role="tabpanel" aria-label={atual.label} className="space-y-6">
            {secao === "marca" && (
              <>
                <Panel title="Nome exibido" description="Aparece no topo do cardápio, na landing e na aba do navegador.">
                  <Input value={draft.nome} onChange={(e) => setDraft((d) => ({ ...d, nome: e.target.value }))} maxLength={60} aria-label="Nome exibido" className="max-w-md" />
                </Panel>
                <Panel title="Logo e favicon">
                  <div className="grid gap-6 md:grid-cols-2">
                    <ImageField label="Logo" round value={draft.logoUrl} onChange={(logoUrl) => setDraft((d) => ({ ...d, logoUrl }))} maxSize={400} />
                    <ImageField label="Favicon (ícone da aba)" aspect="aspect-square" value={t.faviconUrl ?? ""} onChange={(v) => setTema({ faviconUrl: v || undefined })} maxSize={128} />
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">Sem logo enviado, usamos um logo automático com as iniciais na cor principal. Sem favicon, a aba usa o logo.</p>
                </Panel>
                <ShareCard
                  title="Link e QR Code do cardápio"
                  description="Compartilhe no Instagram, WhatsApp e nas mesas."
                  url={publicUrl}
                  qrUrl={`${publicUrl}?utm_source=qrcode&utm_medium=offline&utm_campaign=mesa`}
                  viewLabel="Ver meu cardápio"
                  qrName={`qr-${restaurant.slug}`}
                />
              </>
            )}

            {secao === "cores" && (
              <ColorsSection
                tema={t}
                fgAuto={fgAuto}
                setFgAuto={setFgAuto}
                setTema={setTema}
                setPrimary={setPrimary}
                setModo={setModo}
                segmento={restaurant.segmento}
                applyPalette={(p) => {
                  setTema({ primary: p.primary, primaryForeground: p.primaryForeground, background: p.background, card: p.card, accent: p.accent, modo: p.modo, texto: undefined, secondary: undefined });
                  setFgAuto(true);
                }}
              />
            )}

            {secao === "tipografia" && <TypographySection tema={t} setTema={setTema} nome={draft.nome || restaurant.nome} />}

            {secao === "capa" && (
              <Panel title="Capa" description="O topo do cardápio. Foto do carro-chefe costuma converter melhor.">
                <div className="space-y-6">
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["foto", "Foto"],
                        ["cor", "Cor sólida"],
                        ["gradiente", "Gradiente"],
                      ] as const
                    ).map(([v, label]) => (
                      <OptionTile key={v} active={ui.estiloCapa === v} onClick={() => setTema({ estiloCapa: v })} label={label}>
                        <span
                          className="relative block h-12 w-full overflow-hidden rounded-md"
                          style={
                            v === "foto"
                              ? draft.capaUrl
                                ? { backgroundImage: `url(${JSON.stringify(draft.capaUrl)})`, backgroundSize: "cover", backgroundPosition: "center" }
                                : { background: "repeating-linear-gradient(45deg, #e4e4e7 0 6px, #f4f4f5 6px 12px)" }
                              : v === "cor"
                                ? { background: t.primary }
                                : { background: `linear-gradient(135deg, ${t.primary}, ${t.secondary ?? t.accent})` }
                          }
                        />
                      </OptionTile>
                    ))}
                  </div>
                  {ui.estiloCapa === "foto" && <ImageField label="Foto da capa" aspect="aspect-video" value={draft.capaUrl} onChange={(capaUrl) => setDraft((d) => ({ ...d, capaUrl }))} maxSize={1600} />}
                  {ui.estiloCapa === "gradiente" && (
                    <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                      O gradiente vai da cor principal para a cor secundária (ou de destaque). Ajuste em <button type="button" className="font-medium text-brand underline-offset-2 hover:underline" onClick={() => setSecao("cores")}>Cores</button>.
                    </p>
                  )}
                  <div>
                    <Label className="mb-2 block">Altura</Label>
                    <Segmented
                      value={ui.capaAltura}
                      onChange={(capaAltura) => setTema({ capaAltura })}
                      options={[
                        ["baixa", "Baixa"],
                        ["media", "Média"],
                        ["alta", "Alta"],
                      ]}
                      className="max-w-sm"
                    />
                  </div>
                  <div className="max-w-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <Label>Escurecimento</Label>
                      <span className="text-xs text-muted-foreground tabular">{ui.capaOverlay}%</span>
                    </div>
                    <Slider value={[ui.capaOverlay]} min={0} max={80} step={5} onValueChange={(v) => setTema({ capaOverlay: Array.isArray(v) ? (v[0] ?? 0) : v })} aria-label="Escurecimento da capa" />
                    <p className="mt-2 text-xs text-muted-foreground">Mais escuro deixa o nome e o status legíveis sobre fotos claras.</p>
                  </div>
                </div>
              </Panel>
            )}

            {secao === "layout" && <LayoutSection tema={t} setTema={setTema} />}

            {secao === "exibir" && (
              <Panel title="Exibir no cardápio" description="Esconda o que não faz sentido para o seu negócio.">
                <div className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      ["mostrarNota", "Nota e avaliações", "Estrelas no topo do cardápio"],
                      ["mostrarTempo", "Tempo de entrega", "“30–50 min” no topo"],
                      ["mostrarTaxa", "Taxa de entrega", "“Entrega a partir de R$ X”"],
                      ["mostrarBusca", "Busca", "Campo para buscar produtos"],
                      ["mostrarDestaques", "Destaques", "Carrossel com os produtos em destaque"],
                      ["mostrarDescricao", "Descrição dos produtos", "Texto abaixo do nome nos cards"],
                      ["mostrarIconesCategoria", "Ícones das categorias", "Ícone ao lado do nome da categoria"],
                    ] as const
                  ).map(([k, label, desc]) => (
                    <label key={k} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{label}</span>
                        <span className="block text-xs text-muted-foreground">{desc}</span>
                      </span>
                      <Switch checked={ui[k]} onCheckedChange={(v) => setTema({ [k]: v })} aria-label={label} />
                    </label>
                  ))}
                </div>
              </Panel>
            )}

            {secao === "comunicacao" && <CommunicationSection tema={t} setTema={setTema} />}
          </div>
        </div>

        <div className={cn("lg:sticky lg:top-24 lg:self-start", pane === "editar" && "hidden lg:block")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Wand2 className="size-4 text-brand" aria-hidden /> Pré-visualização ao vivo
            </p>
            <DeviceToggle value={device} onChange={setDevice} />
          </div>
          <PreviewFrame key={device} ref={iframeRef} device={device} src={`/${restaurant.slug}?preview=1`} onLoad={post} title="Pré-visualização do cardápio" />
          {dirty && <p className="mt-3 text-center text-xs text-muted-foreground">Alterações ainda não salvas — só você está vendo.</p>}
        </div>
      </div>

      {/* barra fixa de salvar no mobile */}
      <div className={cn("fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t bg-background/95 p-3 backdrop-blur transition-transform sm:hidden", !dirty && "translate-y-full")}>
        <Button variant="outline" className="h-11 flex-1" disabled={saving} onClick={reset}>
          Descartar
        </Button>
        <Button className="h-11 flex-[2]" disabled={saving} onClick={() => void save()}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cores
// ---------------------------------------------------------------------------
function ColorsSection({
  tema: t,
  fgAuto,
  setFgAuto,
  setTema,
  setPrimary,
  setModo,
  segmento,
  applyPalette,
}: {
  tema: Tema;
  fgAuto: boolean;
  setFgAuto: (v: boolean) => void;
  setTema: (p: Partial<Tema>) => void;
  setPrimary: (c: string) => void;
  setModo: (m: Tema["modo"]) => void;
  segmento: Restaurant["segmento"];
  applyPalette: (p: Tema) => void;
}) {
  const paletas = Object.entries(PALETAS_SEGMENTO) as [keyof typeof PALETAS_SEGMENTO, (typeof PALETAS_SEGMENTO)[keyof typeof PALETAS_SEGMENTO]][];
  // a paleta do próprio segmento primeiro
  paletas.sort(([a], [b]) => (a === segmento ? -1 : b === segmento ? 1 : 0));
  const texto = t.texto ?? textoPadrao(t);

  const checks = [
    { label: "Texto do botão sobre a cor principal", a: t.primaryForeground, b: t.primary, min: 4.5 },
    { label: "Texto sobre o fundo", a: texto, b: t.background, min: 4.5 },
    { label: "Texto sobre os cartões", a: texto, b: t.card, min: 4.5 },
    { label: "Cor principal sobre o fundo (links, preços, ícones)", a: t.primary, b: t.background, min: 3 },
  ].map((c) => ({ ...c, ratio: HEX.test(c.a) && HEX.test(c.b) ? contrastRatio(c.a, c.b) : 0 }));
  const problemas = checks.filter((c) => c.ratio < c.min).length;

  return (
    <>
      <Panel title="Paletas prontas" description="Combinações testadas. A do seu segmento aparece primeiro.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {paletas.map(([seg, p]) => {
            const sel = t.primary.toUpperCase() === p.tema.primary.toUpperCase() && t.background.toUpperCase() === p.tema.background.toUpperCase();
            return (
              <button
                key={seg}
                type="button"
                aria-pressed={sel}
                onClick={() => applyPalette(p.tema)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  sel ? "border-primary bg-brand-soft" : "hover:border-primary hover:bg-brand-soft",
                )}
              >
                <span className="flex -space-x-1.5" aria-hidden>
                  {[p.tema.primary, p.tema.accent, p.tema.background].map((c, i) => (
                    <span key={i} className="size-6 rounded-full border-2 border-card" style={{ background: c }} />
                  ))}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{SEGMENTO_LABEL[seg]}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.tema.modo === "escuro" ? "Escuro" : "Claro"} · {p.nome}
                  </span>
                </span>
                {sel && <Check className="ml-auto size-4 shrink-0 text-brand" aria-hidden />}
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel title="Cores">
        <div className="space-y-6">
          <div>
            <Label className="mb-2 block">Modo</Label>
            <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
              {(
                [
                  ["claro", Sun, "Claro"],
                  ["escuro", Moon, "Escuro"],
                ] as const
              ).map(([m, Icon, label]) => (
                <OptionCard key={m} active={t.modo === m} onClick={() => setModo(m)}>
                  <Icon className="size-4" aria-hidden /> {label}
                </OptionCard>
              ))}
            </div>
          </div>

          <div>
            <Label className="mb-2 block">Cor principal</Label>
            <div className="flex flex-wrap items-center gap-2">
              <ColorInput value={t.primary} onChange={setPrimary} label="Cor principal" />
              <div className="flex flex-wrap gap-1.5">
                {PALETAS_SUGERIDAS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Usar a cor ${c}`}
                    aria-pressed={t.primary.toUpperCase() === c.toUpperCase()}
                    onClick={() => setPrimary(c)}
                    className="flex size-7 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ background: c }}
                  >
                    {t.primary.toUpperCase() === c.toUpperCase() && <Check className="size-3.5" style={{ color: bestForeground(c) }} aria-hidden />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Texto sobre a cor principal</Label>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch
                    checked={fgAuto}
                    onCheckedChange={(v) => {
                      setFgAuto(v);
                      if (v && HEX.test(t.primary)) setTema({ primaryForeground: bestForeground(t.primary) });
                    }}
                    aria-label="Cor do texto do botão automática"
                  />
                  Auto
                </label>
              </div>
              <ColorInput
                value={t.primaryForeground}
                onChange={(v) => {
                  setFgAuto(false);
                  setTema({ primaryForeground: v });
                }}
                label="Texto sobre a cor principal"
              />
            </div>
            <OptionalColor label="Cor secundária" hint="Selos de promoção e gradiente da capa" value={t.secondary} fallback={t.accent} onChange={(secondary) => setTema({ secondary })} />
            <div>
              <Label className="mb-2 block">Fundo</Label>
              <ColorInput value={t.background} onChange={(v) => setTema({ background: v })} label="Cor de fundo" />
            </div>
            <div>
              <Label className="mb-2 block">Cartões</Label>
              <ColorInput value={t.card} onChange={(v) => setTema({ card: v })} label="Cor dos cartões" />
            </div>
            <OptionalColor label="Texto" hint="Automático conforme o modo" value={t.texto} fallback={textoPadrao(t)} onChange={(texto) => setTema({ texto })} />
            <div>
              <Label className="mb-2 block">Destaque</Label>
              <ColorInput value={t.accent} onChange={(v) => setTema({ accent: v })} label="Cor de destaque" />
            </div>
          </div>

          {/* amostra */}
          <div className="overflow-hidden rounded-xl border" style={{ background: t.background, color: texto }} aria-label="Amostra das cores">
            <div className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1 rounded-lg p-3" style={{ background: t.card, borderRadius: t.radius }}>
                <p className="text-sm font-semibold">Smash duplo</p>
                <p className="text-xs" style={{ color: mix(texto, t.background, 0.45) }}>
                  Pão brioche, dois blends e cheddar
                </p>
                <p className="mt-1 text-sm font-bold">
                  R$ 34,90{" "}
                  <span className="ml-1 rounded-full px-1.5 py-px text-[10px] font-semibold" style={{ background: t.secondary ?? t.accent, color: bestForeground(t.secondary ?? t.accent) }}>
                    Promoção
                  </span>
                </p>
              </div>
              <span className="shrink-0 px-4 py-2 text-sm font-semibold" style={{ background: t.primary, color: t.primaryForeground, borderRadius: 999 }}>
                Adicionar
              </span>
            </div>
          </div>
        </div>
      </Panel>

      <Panel
        title="Checagem de contraste"
        description="Recomendação WCAG: 4,5:1 para textos e 3:1 para elementos grandes."
        actions={
          problemas ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertTriangle className="size-3.5" aria-hidden /> {problemas} {problemas === 1 ? "ponto" : "pontos"} de atenção
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" aria-hidden /> Tudo legível
            </span>
          )
        }
      >
        <ul className="divide-y">
          {checks.map((c) => {
            const ok = c.ratio >= c.min;
            return (
              <li key={c.label} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border text-sm font-bold" style={{ background: c.b, color: c.a }} aria-hidden>
                  Aa
                </span>
                <span className="min-w-0 flex-1 text-sm">{c.label}</span>
                <span className="text-xs text-muted-foreground tabular">{c.ratio.toFixed(1).replace(".", ",")}:1</span>
                <span className={cn("w-16 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold", ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300")}>
                  {ok ? "OK" : "Baixo"}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}

function OptionalColor({ label, hint, value, fallback, onChange }: { label: string; hint: string; value?: string; fallback: string; onChange: (v: string | undefined) => void }) {
  const auto = !value;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Label>{label}</Label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Switch checked={auto} onCheckedChange={(v) => onChange(v ? undefined : fallback.toUpperCase())} aria-label={`${label} automática`} />
          Auto
        </label>
      </div>
      {auto ? (
        <div className="flex h-9 items-center gap-2 text-xs text-muted-foreground">
          <span className="size-9 shrink-0 rounded-lg border shadow-sm" style={{ background: fallback }} aria-hidden />
          {hint}
        </div>
      ) : (
        <ColorInput value={value} onChange={onChange} label={label} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tipografia
// ---------------------------------------------------------------------------
const FONTES_LIST = Object.entries(FONTES) as [FonteTema, (typeof FONTES)[FonteTema]][];

function TypographySection({ tema: t, setTema, nome }: { tema: Tema; setTema: (p: Partial<Tema>) => void; nome: string }) {
  const titulos = t.fonteTitulos;
  return (
    <>
      <Panel title="Fonte dos títulos" description="Nome do restaurante, categorias e nome dos produtos.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <OptionCard active={!titulos} onClick={() => setTema({ fonteTitulos: undefined })} className="h-auto flex-col items-start gap-1 py-3 text-left">
            <span className="text-lg leading-tight font-bold" style={{ fontFamily: FONTES[t.fontFamily].cssVar }}>
              Igual ao texto
            </span>
            <span className="text-xs font-normal text-muted-foreground">{FONTES[t.fontFamily].label}</span>
          </OptionCard>
          {FONTES_LIST.map(([k, f]) => (
            <OptionCard key={k} active={titulos === k} onClick={() => setTema({ fonteTitulos: k })} className="h-auto flex-col items-start gap-1 py-3 text-left">
              <span className="w-full truncate text-lg leading-tight font-bold" style={{ fontFamily: f.cssVar }}>
                {nome}
              </span>
              <span className="text-xs font-normal text-muted-foreground">{f.label.replace(" (títulos)", "")}</span>
            </OptionCard>
          ))}
        </div>
      </Panel>
      <Panel title="Fonte do texto" description="Descrições, preços, botões e o restante do cardápio.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {FONTES_LIST.filter(([k]) => k !== "bebas").map(([k, f]) => (
            <OptionCard key={k} active={t.fontFamily === k} onClick={() => setTema({ fontFamily: k })} className="h-auto flex-col items-start gap-1 py-3 text-left">
              <span className="flex w-full items-baseline gap-2" style={{ fontFamily: f.cssVar }}>
                <span className="text-xl leading-none font-semibold">Aa</span>
                <span className="truncate text-xs font-normal text-muted-foreground">Batata rústica com cheddar</span>
              </span>
              <span className="text-xs font-normal text-muted-foreground">{f.label}</span>
            </OptionCard>
          ))}
        </div>
        <div className="mt-5 rounded-xl border bg-muted/30 p-4" aria-label="Amostra de tipografia">
          <p className="text-2xl font-extrabold tracking-tight" style={{ fontFamily: FONTES[titulos ?? t.fontFamily].cssVar }}>
            {nome}
          </p>
          <p className="mt-1 text-sm text-muted-foreground" style={{ fontFamily: FONTES[t.fontFamily].cssVar }}>
            Smash burgers na brasa, batatas rústicas e milk-shakes cremosos. Peça on-line e acompanhe a entrega.
          </p>
        </div>
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
function LayoutSection({ tema: t, setTema }: { tema: Tema; setTema: (p: Partial<Tema>) => void }) {
  const ui = temaUI(t);
  return (
    <>
      <Panel title="Produtos" description="Como os produtos aparecem nas categorias.">
        <div className="space-y-6">
          <div>
            <Label className="mb-2 block">Disposição</Label>
            <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
              <OptionCard active={t.layoutProdutos === "lista"} onClick={() => setTema({ layoutProdutos: "lista" })}>
                <Rows3 className="size-4" aria-hidden /> Lista
              </OptionCard>
              <OptionCard active={t.layoutProdutos === "grade"} onClick={() => setTema({ layoutProdutos: "grade" })}>
                <LayoutGrid className="size-4" aria-hidden /> Grade
              </OptionCard>
            </div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <Label className="mb-2 block">Tamanho da foto</Label>
              <Segmented
                value={ui.tamanhoFoto}
                onChange={(tamanhoFoto) => setTema({ tamanhoFoto })}
                options={[
                  ["pequena", "Pequena"],
                  ["media", "Média"],
                  ["grande", "Grande"],
                ]}
              />
            </div>
            <div>
              <Label className="mb-2 block">Posição da foto {t.layoutProdutos === "grade" && <span className="font-normal text-muted-foreground">(só na lista)</span>}</Label>
              <Segmented
                value={ui.posicaoFoto}
                disabled={t.layoutProdutos === "grade"}
                onChange={(posicaoFoto) => setTema({ posicaoFoto })}
                options={[
                  ["esquerda", "Esquerda"],
                  ["direita", "Direita"],
                ]}
              />
            </div>
          </div>
          <div>
            <Label className="mb-2 block">Estilo dos cards</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["sombra", "Sombra"],
                  ["borda", "Borda"],
                  ["plano", "Plano"],
                ] as const
              ).map(([v, label]) => (
                <OptionTile key={v} active={ui.estiloCard === v} onClick={() => setTema({ estiloCard: v })} label={label}>
                  <span className="flex h-12 w-full items-center justify-center rounded-md bg-muted/60 p-2">
                    <span
                      className={cn("flex h-full w-full items-center gap-1.5 rounded-md bg-white px-1.5", v === "sombra" && "shadow-[0_2px_8px_rgba(0,0,0,0.18)]", v === "borda" && "border border-zinc-300", v === "plano" && "bg-white/70")}
                    >
                      <span className="h-1.5 flex-1 rounded-full bg-zinc-300" />
                      <span className="size-5 rounded bg-zinc-200" />
                    </span>
                  </span>
                </OptionTile>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Abas e botões">
        <div className="space-y-6">
          <div>
            <Label className="mb-2 block">Abas das categorias</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["pilula", "Pílula"],
                  ["sublinhado", "Sublinhado"],
                  ["caixa", "Caixa"],
                ] as const
              ).map(([v, label]) => (
                <OptionTile key={v} active={ui.estiloAbas === v} onClick={() => setTema({ estiloAbas: v })} label={label}>
                  <span className="flex h-12 w-full items-center justify-center gap-1 rounded-md bg-muted/60 px-1.5">
                    <span
                      className={cn(
                        "px-2 py-1 text-[10px] font-semibold",
                        v === "pilula" && "rounded-full text-white",
                        v === "caixa" && "rounded text-white",
                        v === "sublinhado" && "border-b-2 text-zinc-900",
                      )}
                      style={v === "sublinhado" ? { borderColor: t.primary } : { background: t.primary, color: t.primaryForeground }}
                    >
                      Lanches
                    </span>
                    <span className={cn("px-2 py-1 text-[10px] text-zinc-500", v === "caixa" && "rounded border border-zinc-300 bg-white")}>Bebidas</span>
                  </span>
                </OptionTile>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-2 block">Botões</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["pilula", "Pílula"],
                  ["solido", "Sólido"],
                  ["contorno", "Contorno"],
                ] as const satisfies readonly (readonly [EstiloBotao, string])[]
              ).map(([v, label]) => (
                <OptionTile key={v} active={ui.botao === v} onClick={() => setTema({ estiloBotao: v })} label={label}>
                  <span className="flex h-12 w-full items-center justify-center rounded-md bg-muted/60">
                    <span
                      className="px-3 py-1.5 text-[11px] font-semibold"
                      style={{
                        borderRadius: v === "solido" ? Math.min(t.radius, 14) : 999,
                        background: v === "contorno" ? "#fff" : t.primary,
                        color: v === "contorno" ? t.primary : t.primaryForeground,
                        border: v === "contorno" ? `2px solid ${t.primary}` : "2px solid transparent",
                      }}
                    >
                      Adicionar
                    </span>
                  </span>
                </OptionTile>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">“Sólido” segue o arredondamento dos cantos abaixo.</p>
          </div>
          <div className="sm:max-w-sm">
            <div className="mb-3 flex items-center justify-between">
              <Label>Arredondamento dos cantos</Label>
              <span className="text-xs text-muted-foreground tabular">{t.radius}px</span>
            </div>
            <Slider value={[t.radius]} min={0} max={28} step={1} onValueChange={(v) => setTema({ radius: Array.isArray(v) ? (v[0] ?? 0) : v })} aria-label="Arredondamento dos cantos" />
          </div>
        </div>
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------------------
// Comunicação
// ---------------------------------------------------------------------------
function CommunicationSection({ tema: t, setTema }: { tema: Tema; setTema: (p: Partial<Tema>) => void }) {
  const aviso = t.avisoTopo ?? { ativo: false, texto: "" };
  const redes = t.redes ?? {};
  const setRede = (k: keyof NonNullable<Tema["redes"]>, v: string) => setTema({ redes: { ...redes, [k]: v.trim() ? v : undefined } });
  const corAviso = aviso.cor ?? t.primary;

  return (
    <>
      <Panel
        title="Faixa de aviso no topo"
        description="Ótima para promoção do dia, horário especial ou frete grátis."
        actions={<Switch checked={aviso.ativo} onCheckedChange={(ativo) => setTema({ avisoTopo: { ...aviso, ativo } })} aria-label="Mostrar faixa de aviso" />}
      >
        <div className={cn("space-y-4", !aviso.ativo && "opacity-60")}>
          <div className="grid gap-1.5">
            <Label htmlFor="aviso-texto">Texto</Label>
            <Input id="aviso-texto" maxLength={120} placeholder="Ex.: 🔥 Terça do smash: 2 por R$ 49,90 até 23h" value={aviso.texto} onChange={(e) => setTema({ avisoTopo: { ...aviso, texto: e.target.value, ativo: aviso.ativo || !!e.target.value } })} />
            <p className="text-right text-xs text-muted-foreground tabular">{aviso.texto.length}/120</p>
          </div>
          <OptionalColor label="Cor da faixa" hint="Usa a cor principal" value={aviso.cor} fallback={t.primary} onChange={(cor) => setTema({ avisoTopo: { ...aviso, cor } })} />
          {aviso.texto && (
            <div className="overflow-hidden rounded-lg border">
              <div className="px-4 py-2 text-center text-[13px] font-semibold" style={{ background: corAviso, color: bestForeground(corAviso) }}>
                {aviso.texto}
              </div>
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Mensagens" description="Textos curtos que aproximam o cliente.">
        <div className="space-y-4">
          <div className="grid gap-1.5">
            <Label htmlFor="boas-vindas">Mensagem de boas-vindas</Label>
            <Textarea id="boas-vindas" rows={2} maxLength={200} placeholder="Ex.: Que bom te ver por aqui! Peça até 22h e ganhe batata no primeiro pedido 🍟" value={t.mensagemBoasVindas ?? ""} onChange={(e) => setTema({ mensagemBoasVindas: e.target.value || undefined })} />
            <p className="text-xs text-muted-foreground">Aparece logo abaixo da capa.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rodape">Texto do rodapé</Label>
            <Textarea id="rodape" rows={2} maxLength={240} placeholder="Ex.: CNPJ 00.000.000/0001-00 · Imagens ilustrativas." value={t.rodapeTexto ?? ""} onChange={(e) => setTema({ rodapeTexto: e.target.value || undefined })} />
          </div>
        </div>
      </Panel>

      <Panel title="Redes sociais" description="Aparecem no rodapé do cardápio e da landing. Pode colar o @ ou o link.">
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["instagram", "Instagram", "@seurestaurante"],
              ["facebook", "Facebook", "facebook.com/seurestaurante"],
              ["tiktok", "TikTok", "@seurestaurante"],
              ["site", "Site", "www.seurestaurante.com.br"],
            ] as const
          ).map(([k, label, ph]) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={`rede-${k}`}>{label}</Label>
              <Input id={`rede-${k}`} placeholder={ph} value={redes[k] ?? ""} onChange={(e) => setRede(k, e.target.value)} autoComplete="off" />
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------------------
// controles
// ---------------------------------------------------------------------------
function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(value);
  }
  return (
    <div className="flex items-center gap-2">
      <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border shadow-sm focus-within:ring-3 focus-within:ring-ring/50" style={{ background: HEX.test(value) ? value : "#ffffff" }}>
        <input type="color" value={HEX.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={label} />
      </label>
      <Input
        value={text}
        onChange={(e) => {
          const v = e.target.value.trim();
          setText(v);
          const hex = v.startsWith("#") ? v : `#${v}`;
          if (HEX.test(hex)) onChange(hex.toUpperCase());
        }}
        aria-label={`${label} (hex)`}
        aria-invalid={!HEX.test(text.startsWith("#") ? text : `#${text}`)}
        className="w-28 font-mono text-xs uppercase"
        maxLength={7}
      />
    </div>
  );
}

function OptionCard({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "border-primary bg-brand-soft text-brand ring-1 ring-primary/30" : "hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** opção com miniatura ilustrativa */
function OptionTile({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "group flex flex-col gap-2 rounded-xl border p-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "border-primary bg-brand-soft ring-1 ring-primary/30" : "hover:bg-muted/60",
      )}
    >
      {children}
      <span className={cn("flex items-center justify-between gap-1 px-0.5 text-xs font-medium", active ? "text-brand" : "text-muted-foreground group-hover:text-foreground")}>
        {label}
        {active && <Check className="size-3.5" aria-hidden />}
      </span>
    </button>
  );
}

function Segmented<T extends string>({ value, onChange, options, disabled, className }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; disabled?: boolean; className?: string }) {
  return (
    <div role="radiogroup" className={cn("grid rounded-xl border bg-muted/40 p-1", disabled && "pointer-events-none opacity-50", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={cn("h-8 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", value === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
