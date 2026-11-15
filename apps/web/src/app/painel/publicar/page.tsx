"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, ExternalLink, EyeOff, Loader2, Rocket, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { CopyButton, PageHeader, Panel, QrCodeImage } from "@/components/shared/kit";
import { DeviceToggle, PreviewFrame, type PreviewDevice } from "@/components/panel/common/preview-frame";
import { onboardingStatus } from "@/components/panel/shell/onboarding";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { listProducts, listZones } from "@/lib/services/products";
import { setPublished } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { isGeneratedLogo } from "@/lib/theme";
import { dataHora } from "@/lib/format";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

const noop = () => () => {};
const useOrigin = () => useSyncExternalStore(noop, () => window.location.origin, () => "");

export default function PublicarPage() {
  const { restaurant } = useCurrentRestaurant();
  if (!restaurant)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[680px] rounded-[2.75rem]" />
        </div>
      </div>
    );
  return <Publicar restaurant={restaurant} />;
}

interface Pendencia {
  id: string;
  ok: boolean;
  titulo: string;
  ok_texto: string;
  pendente_texto: string;
  href: string;
  /** bloqueia a publicação */
  critica?: boolean;
}

function Publicar({ restaurant: r }: { restaurant: Restaurant }) {
  const origin = useOrigin();
  const [device, setDevice] = useState<PreviewDevice>("mobile");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const { data: products, loading: lp } = useQuery(() => listProducts(r.id), [r.id]);
  const { data: zones, loading: lz } = useQuery(() => listZones(r.id), [r.id]);
  const st = onboardingStatus(r);
  const publicado = st.publicado;

  const ativos = (products ?? []).filter((p) => p.disponivel).length;
  const zonasAtivas = (zones ?? []).filter((z) => z.ativa).length;
  const precisaZona = r.entrega.entregaAtiva;
  const metodos = Object.values(r.pagamento.metodos).filter(Boolean).length;
  const temLogo = !!r.logoUrl && !isGeneratedLogo(r.logoUrl);

  const pendencias: Pendencia[] = [
    { id: "produtos", ok: ativos > 0, titulo: "Produtos", ok_texto: `${ativos} ${ativos === 1 ? "produto disponível" : "produtos disponíveis"}`, pendente_texto: "Nenhum produto disponível no cardápio", href: "/painel/cardapio?onboarding=1", critica: true },
    {
      id: "entrega",
      ok: !precisaZona || zonasAtivas > 0,
      titulo: "Zona de entrega",
      ok_texto: precisaZona ? `${zonasAtivas} ${zonasAtivas === 1 ? "bairro atendido" : "bairros atendidos"}` : "Entrega desligada (só retirada/mesa)",
      pendente_texto: "Entrega ligada, mas sem nenhum bairro/zona ativa",
      href: "/painel/entregas?onboarding=1",
      critica: true,
    },
    { id: "pagamento", ok: metodos > 0, titulo: "Forma de pagamento", ok_texto: `${metodos} ${metodos === 1 ? "forma ativa" : "formas ativas"}`, pendente_texto: "Nenhuma forma de pagamento ativa", href: "/painel/pagamentos?onboarding=1", critica: true },
    { id: "logo", ok: temLogo, titulo: "Logo", ok_texto: "Logo enviado", pendente_texto: "Usando o logo automático (iniciais). Recomendado enviar o logo.", href: "/painel/aparencia?onboarding=1" },
  ];
  const carregando = lp || lz;
  const bloqueios = pendencias.filter((p) => !p.ok && p.critica);

  const url = `${origin}/${r.slug}`;
  const textos = [
    { k: "Bio do Instagram", v: `🍽️ Peça on-line sem taxa de app 👇\n${url}` },
    { k: "Anúncio / post", v: `${r.nome} agora tem cardápio digital! Escolha, pague por Pix ou cartão e acompanhe seu pedido em tempo real. Peça já: ${url}?utm_source=instagram&utm_medium=social` },
    { k: "Mensagem de WhatsApp", v: `Olá! 😊 Agora você pode fazer seu pedido no ${r.nome} pelo nosso cardápio digital: ${url}?utm_source=whatsapp&utm_medium=mensagem` },
  ];

  const publish = async (on: boolean) => {
    setBusy(true);
    try {
      await setPublished(r.id, on);
      toast.success(on ? "Cardápio publicado! 🎉" : "Cardápio despublicado", { description: on ? "Já pode divulgar o link." : "Visitantes voltam a ver a página “Em breve”." });
      setConfirmOff(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar a publicação");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Publicar"
        description="Revise o cardápio, resolva as pendências e coloque no ar. Você pode despublicar quando quiser."
        actions={
          <Button variant="outline" nativeButton={false} render={<a href={`/${r.slug}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Abrir em nova aba
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,auto)]">
        <div className="min-w-0 space-y-6">
          {/* status + ação principal */}
          <section className={cn("rounded-2xl border p-5 sm:p-6", publicado ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/20 dark:bg-emerald-500/5" : "bg-card")}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", publicado ? "bg-emerald-500 text-white" : "bg-brand-soft text-brand")}>
                {publicado ? <CheckCircle2 className="size-6" aria-hidden /> : <Rocket className="size-6" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{publicado ? "Seu cardápio está no ar" : "Pronto para publicar?"}</h2>
                <p className="text-sm text-muted-foreground">
                  {publicado
                    ? st.onboarding.publicadoEm
                      ? `Publicado em ${dataHora(st.onboarding.publicadoEm)}. Clientes já podem pedir.`
                      : "Clientes já podem acessar e fazer pedidos."
                    : bloqueios.length
                      ? `Resolva ${bloqueios.length === 1 ? "a pendência" : `as ${bloqueios.length} pendências`} em vermelho para publicar.`
                      : "Tudo certo! Ao publicar, o cardápio e a landing ficam visíveis para todos."}
                </p>
              </div>
              {publicado ? (
                <Button variant="outline" disabled={busy} onClick={() => setConfirmOff(true)}>
                  <EyeOff /> Despublicar
                </Button>
              ) : (
                <Button size="lg" className="h-11 px-5" disabled={busy || carregando || bloqueios.length > 0} onClick={() => void publish(true)}>
                  {busy ? <Loader2 className="animate-spin" /> : <Send />} Publicar cardápio
                </Button>
              )}
            </div>
          </section>

          <Panel title="Checklist de publicação" description="Itens que fazem diferença para o cliente conseguir pedir.">
            <ul className="divide-y">
              {pendencias.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  {carregando ? (
                    <Skeleton className="size-7 rounded-full" />
                  ) : (
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full",
                        p.ok ? "bg-emerald-500 text-white" : p.critica ? "bg-rose-100 text-rose-600 dark:bg-rose-500/15" : "bg-amber-100 text-amber-700 dark:bg-amber-500/15",
                      )}
                      aria-hidden
                    >
                      {p.ok ? <Check className="size-4" strokeWidth={3} /> : <AlertTriangle className="size-3.5" />}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {p.titulo}
                      {!p.ok && !carregando && <span className="sr-only">{p.critica ? " (obrigatório)" : " (recomendado)"}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{carregando ? "Verificando…" : p.ok ? p.ok_texto : p.pendente_texto}</p>
                  </div>
                  {!carregando && !p.ok && (
                    <Button variant="outline" size="sm" nativeButton={false} render={<Link href={p.href} />}>
                      Resolver <ArrowRight />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Divulgue seu cardápio" description={publicado ? "Copie o link e os textos prontos." : "O link já está reservado — divulgue depois de publicar."}>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <QrCodeImage value={`${url}?utm_source=qrcode&utm_medium=offline&utm_campaign=mesa`} size={132} download={`qr-${r.slug}`} />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-lg border bg-muted/50 px-3 py-2 font-mono text-xs" title={url}>
                    {url}
                  </div>
                  <CopyButton value={url} label="Copiar link" />
                </div>
                <div className="space-y-2">
                  {textos.map((t) => (
                    <div key={t.k} className="rounded-xl border">
                      <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
                        <p className="text-xs font-semibold text-muted-foreground">{t.k}</p>
                        <CopyButton value={t.v} label="Copiar" variant="ghost" />
                      </div>
                      <p className="px-3 py-2 text-[13px] leading-relaxed break-words whitespace-pre-line">{t.v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Prévia do cardápio</p>
            <DeviceToggle value={device} onChange={setDevice} />
          </div>
          <PreviewFrame key={device} device={device} src={`/${r.slug}?preview=1`} onLoad={() => undefined} title="Prévia do cardápio" />
        </div>
      </div>

      <AlertDialog open={confirmOff} onOpenChange={setConfirmOff}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Despublicar {r.nome}?</AlertDialogTitle>
            <AlertDialogDescription>O cardápio e a landing passam a mostrar a página “Em breve” e ninguém consegue fazer pedidos até você publicar de novo.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={() => void publish(false)}>
              {busy && <Loader2 className="animate-spin" />} Despublicar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
