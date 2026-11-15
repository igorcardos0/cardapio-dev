"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ExternalLink, Link2, Megaphone, MousePointerClick, QrCode, ShoppingBag, Store, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyButton, EmptyState, PageHeader, Panel, QrCodeImage, Sparkline } from "@/components/shared/kit";
import { Field, SortableHead, TableSkeleton, useSort } from "@/components/panel/pages2/common";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { buildLinkUrl, createLink, deleteLink, listLinks } from "@/lib/services/tracking";
import { listProducts } from "@/lib/services/products";
import { LINK_PRESETS } from "@/lib/tracking/normalize";
import { moeda, numero, percentual, slugify } from "@/lib/format";
import type { DestinoLink, TrackedLink } from "@/lib/types";

const DESTINO_LABEL: Record<DestinoLink, string> = { landing: "Landing page", cardapio: "Cardápio", produto: "Produto específico" };

const schema = z
  .object({
    nome: z.string().trim().min(2, "Dê um nome para a campanha"),
    destino: z.enum(["landing", "cardapio", "produto"]),
    productId: z.string(),
    preset: z.string(),
    utm_source: z.string().trim().min(1, "Obrigatório"),
    utm_medium: z.string().trim().min(1, "Obrigatório"),
    utm_campaign: z
      .string()
      .trim()
      .min(1, "Obrigatório")
      .regex(/^[a-z0-9_-]+$/i, "Use só letras, números, - e _"),
    utm_content: z.string().trim(),
    utm_term: z.string().trim(),
  })
  .refine((v) => v.destino !== "produto" || !!v.productId, { path: ["productId"], message: "Escolha o produto" });

type FormValues = z.infer<typeof schema>;

const DEFAULTS: FormValues = {
  nome: "",
  destino: "landing",
  productId: "",
  preset: LINK_PRESETS[0].id,
  utm_source: LINK_PRESETS[0].utm_source,
  utm_medium: LINK_PRESETS[0].utm_medium,
  utm_campaign: "",
  utm_content: "",
  utm_term: "",
};

type LinkRow = TrackedLink & { slug: string; restaurantNome: string };
type SortKey = "nome" | "cliques" | "visitas" | "pedidos" | "receita" | "ticket" | "conversao";

const ticketOf = (l: LinkRow) => (l.pedidos ? l.receita / l.pedidos : 0);
const conversaoOf = (l: LinkRow) => (l.cliques ? l.pedidos / l.cliques : 0);

export default function LinksRastreadosPage() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const links = useQuery(() => listLinks(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const products = useQuery(() => listProducts(restaurantId!), [restaurantId], { enabled: !!restaurantId });

  const [campaignTouched, setCampaignTouched] = useState(false);
  const [created, setCreated] = useState<TrackedLink | null>(null);
  const [qrLink, setQrLink] = useState<LinkRow | null>(null);
  const [toDelete, setToDelete] = useState<LinkRow | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });

  const values = useWatch({ control });
  const slug = restaurant?.slug ?? "";
  const previewUrl = slug
    ? buildLinkUrl(
        {
          id: "lk_novo",
          destino: values.destino ?? "landing",
          productId: values.productId || undefined,
          utm_source: values.utm_source ?? "",
          utm_medium: values.utm_medium ?? "",
          utm_campaign: values.utm_campaign || "campanha",
          utm_content: values.utm_content || undefined,
          utm_term: values.utm_term || undefined,
        },
        slug,
      )
    : "";

  const { sorted, key, dir, toggle } = useSort<LinkRow, SortKey>(links.data, "receita", {
    nome: (l) => l.nome,
    cliques: (l) => l.cliques,
    visitas: (l) => l.visitasCardapio,
    pedidos: (l) => l.pedidos,
    receita: (l) => l.receita,
    ticket: ticketOf,
    conversao: conversaoOf,
  });

  const onSubmit = handleSubmit(async (v) => {
    if (!restaurantId) return;
    try {
      const link = await createLink({
        restaurantId,
        nome: v.nome,
        destino: v.destino,
        productId: v.destino === "produto" ? v.productId : undefined,
        preset: v.preset,
        utm_source: v.utm_source,
        utm_medium: v.utm_medium,
        utm_campaign: v.utm_campaign,
        utm_content: v.utm_content || undefined,
        utm_term: v.utm_term || undefined,
      });
      setCreated(link);
      reset(DEFAULTS);
      setCampaignTouched(false);
      toast.success("Link criado", { description: "Copie e use no seu anúncio." });
    } catch (e) {
      toast.error("Não foi possível criar o link", { description: e instanceof Error ? e.message : undefined });
    }
  });

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await deleteLink(toDelete.id);
      toast.success("Link excluído");
    } catch {
      toast.error("Não foi possível excluir o link");
    } finally {
      setToDelete(null);
    }
  }

  const head = { active: key, dir, onSort: toggle };

  return (
    <div className="space-y-6">
      <PageHeader title="Links rastreados" description="Crie links de campanha com UTM e veja quantas vendas cada anúncio trouxe." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Novo link de campanha" description="Preencha e o link final aparece ao lado em tempo real.">
          <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field id="nome" label="Nome da campanha" error={errors.nome?.message} className="sm:col-span-2">
              <Input
                id="nome"
                placeholder="Ex.: Combo de sexta – Stories"
                aria-invalid={!!errors.nome}
                {...register("nome", {
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                    if (!campaignTouched) setValue("utm_campaign", slugify(e.target.value).replace(/-/g, "_"), { shouldValidate: false });
                  },
                })}
              />
            </Field>

            <Field id="destino" label="Destino">
              <Controller
                control={control}
                name="destino"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                    <SelectTrigger id="destino" className="w-full">
                      <SelectValue>{(v: DestinoLink) => DESTINO_LABEL[v]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(DESTINO_LABEL) as DestinoLink[]).map((d) => (
                        <SelectItem key={d} value={d}>
                          {DESTINO_LABEL[d]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            {values.destino === "produto" ? (
              <Field id="productId" label="Produto" error={errors.productId?.message}>
                <Controller
                  control={control}
                  name="productId"
                  render={({ field }) => (
                    <Select value={field.value || null} onValueChange={(v) => field.onChange(v ?? "")}>
                      <SelectTrigger id="productId" className="w-full" aria-invalid={!!errors.productId}>
                        <SelectValue>{(v: string | null) => (v ? products.data?.find((p) => p.id === v)?.nome ?? "Produto" : "Selecione um produto")}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(products.data ?? []).map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            ) : (
              <Field id="preset" label="Origem">
                <PresetSelect value={values.preset ?? ""} onChange={(id) => applyPreset(id)} />
              </Field>
            )}

            {values.destino === "produto" && (
              <Field id="preset" label="Origem" className="sm:col-span-2">
                <PresetSelect value={values.preset ?? ""} onChange={(id) => applyPreset(id)} />
              </Field>
            )}

            <Field id="utm_source" label="utm_source" error={errors.utm_source?.message}>
              <Input id="utm_source" className="font-mono text-[13px]" aria-invalid={!!errors.utm_source} {...register("utm_source")} />
            </Field>
            <Field id="utm_medium" label="utm_medium" error={errors.utm_medium?.message}>
              <Input id="utm_medium" className="font-mono text-[13px]" aria-invalid={!!errors.utm_medium} {...register("utm_medium")} />
            </Field>
            <Field id="utm_campaign" label="utm_campaign" error={errors.utm_campaign?.message} hint="Sugerido a partir do nome — pode editar.">
              <Input
                id="utm_campaign"
                className="font-mono text-[13px]"
                aria-invalid={!!errors.utm_campaign}
                {...register("utm_campaign", { onChange: () => setCampaignTouched(true) })}
              />
            </Field>
            <Field id="utm_content" label="utm_content" hint="Opcional · variação do criativo (ex.: video_1).">
              <Input id="utm_content" className="font-mono text-[13px]" {...register("utm_content")} />
            </Field>
            <Field id="utm_term" label="utm_term" hint="Opcional · palavra-chave (Google Ads)." className="sm:col-span-2">
              <Input id="utm_term" className="font-mono text-[13px]" {...register("utm_term")} />
            </Field>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <Button type="submit" disabled={isSubmitting || !restaurantId}>
                <Link2 /> {isSubmitting ? "Criando…" : "Criar link"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  reset(DEFAULTS);
                  setCampaignTouched(false);
                }}
              >
                Limpar
              </Button>
            </div>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel title="URL final" description="Atualiza enquanto você digita.">
            {slug ? (
              <div className="space-y-3">
                <p className="rounded-lg border bg-muted/40 p-3 font-mono text-xs break-all" aria-live="polite">
                  {previewUrl}
                </p>
                <p className="text-xs text-muted-foreground">
                  O identificador <code className="font-mono">lid</code> definitivo é gerado ao salvar.
                </p>
              </div>
            ) : (
              <Skeleton className="h-20 w-full" />
            )}
          </Panel>

          {created && (
            <Panel title="Link criado" description={created.nome} className="border-brand/40 ring-1 ring-brand/20">
              <div className="flex flex-col items-center gap-3">
                <p className="w-full rounded-lg border bg-muted/40 p-3 font-mono text-xs break-all">{created.urlFinal}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <CopyButton value={created.urlFinal} label="Copiar link" variant="default" />
                  <Button variant="outline" size="sm" render={<a href={created.urlFinal} target="_blank" rel="noreferrer" />}>
                    <ExternalLink /> Abrir
                  </Button>
                </div>
                <QrCodeImage value={created.urlFinal} size={160} download={`qr-${slugify(created.nome)}`} />
              </div>
            </Panel>
          )}

          <Panel title="Como funciona">
            <ol className="grid gap-3">
              {[
                { icon: Megaphone, t: "Anúncio", d: "Você cola o link no Stories, Ads ou WhatsApp." },
                { icon: MousePointerClick, t: "Landing", d: "O cliente cai na sua página e clica em “Fazer pedido”." },
                { icon: Store, t: "Cardápio", d: "Escolhe os produtos — a origem segue junto." },
                { icon: ShoppingBag, t: "Venda", d: "O pedido pago é atribuído a esta campanha." },
              ].map((s, i) => (
                <li key={s.t} className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <s.icon className="size-4" aria-hidden />
                  </span>
                  <div className="text-sm">
                    <p className="font-medium">
                      {i + 1}. {s.t}
                    </p>
                    <p className="text-xs text-muted-foreground">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      <Panel title="Seus links" description="Os números atualizam sozinhos quando alguém abre o link e compra." bodyClassName="p-0">
        {links.loading ? (
          <div className="p-5">
            <TableSkeleton cols={7} />
          </div>
        ) : !sorted.length ? (
          <EmptyState icon={Link2} title="Nenhum link ainda" description="Crie o primeiro link acima para medir suas campanhas." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead label="Campanha" sortKey="nome" {...head} className="pl-4 sm:pl-5" />
                <SortableHead label="Cliques" sortKey="cliques" align="right" {...head} />
                <SortableHead label="Visitas" sortKey="visitas" align="right" {...head} />
                <SortableHead label="Pedidos" sortKey="pedidos" align="right" {...head} />
                <SortableHead label="Receita" sortKey="receita" align="right" {...head} />
                <SortableHead label="Ticket" sortKey="ticket" align="right" {...head} />
                <SortableHead label="Conversão" sortKey="conversao" align="right" {...head} />
                <TableHead>Tendência</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="max-w-64 pl-4 sm:pl-5">
                    <p className="truncate font-medium">{l.nome}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.utm_source} / {l.utm_medium} · {DESTINO_LABEL[l.destino]}
                    </p>
                  </TableCell>
                  <TableCell className="text-right tabular">{numero(l.cliques)}</TableCell>
                  <TableCell className="text-right tabular">{numero(l.visitasCardapio)}</TableCell>
                  <TableCell className="text-right tabular">{numero(l.pedidos)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{moeda(l.receita)}</TableCell>
                  <TableCell className="text-right tabular">{moeda(ticketOf(l))}</TableCell>
                  <TableCell className="text-right tabular">{percentual(conversaoOf(l))}</TableCell>
                  <TableCell>
                    <Sparkline data={l.tendencia} width={80} height={24} />
                  </TableCell>
                  <TableCell className="pr-4 sm:pr-5">
                    <div className="flex justify-end gap-1">
                      <CopyButton value={l.urlFinal} label={`Copiar link ${l.nome}`} size="icon-sm" variant="ghost" />
                      <Button variant="ghost" size="icon-sm" aria-label={`QR Code de ${l.nome}`} onClick={() => setQrLink(l)}>
                        <QrCode />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Abrir ${l.nome}`} render={<a href={l.urlFinal} target="_blank" rel="noreferrer" />}>
                        <ExternalLink />
                      </Button>
                      <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive" aria-label={`Excluir ${l.nome}`} onClick={() => setToDelete(l)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Dialog open={!!qrLink} onOpenChange={(o) => !o && setQrLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>QR Code</DialogTitle>
            <DialogDescription>{qrLink?.nome}</DialogDescription>
          </DialogHeader>
          {qrLink && (
            <div className="flex flex-col items-center gap-3">
              <QrCodeImage value={qrLink.urlFinal} size={220} download={`qr-${slugify(qrLink.nome)}`} />
              <p className="w-full rounded-lg border bg-muted/40 p-2 font-mono text-[11px] break-all">{qrLink.urlFinal}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir link?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete?.nome}” deixará de aparecer aqui. Pedidos já feitos continuam nos relatórios.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  function applyPreset(id: string) {
    const p = LINK_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setValue("preset", p.id);
    setValue("utm_source", p.utm_source, { shouldValidate: true });
    setValue("utm_medium", p.utm_medium, { shouldValidate: true });
  }
}

function PresetSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger id="preset" className="w-full">
        <SelectValue>
          {(v: string) => (
            <span className="inline-flex items-center gap-1.5">
              <Wand2 className="size-3.5 text-brand" aria-hidden />
              {LINK_PRESETS.find((p) => p.id === v)?.label ?? "Personalizado"}
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {LINK_PRESETS.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
