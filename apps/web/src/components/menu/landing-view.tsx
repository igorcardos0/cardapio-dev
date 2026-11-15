"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LoaderCircle, MapPin, MessageCircle, Sparkles, Star } from "lucide-react";
import { RestaurantLogo } from "@/components/shared/kit";
import { ThemeScope } from "@/components/shared/theme-scope";
import { enderecoLinha, numero, whatsappLink } from "@/lib/format";
import { getOpenStatus } from "@/lib/restaurant-status";
import { getLandingPublic } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";
import { initTracking, menuUrlFromLanding, track } from "@/lib/tracking/client";
import type { LandingPage, Restaurant, TrackingSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePreviewMode } from "./hooks";
import { horarioHoje, isPreviewUrl, readUrlParam, tempoEntregaLabel } from "./lib";
import { Media } from "./media";
import { ComingSoon, RestaurantNotFound, RestaurantSuspended } from "./menu-states";
import { OpenBadge } from "./menu-hero";
import { AvisoTopo, ctaClass, HEADING, RedesSociais, TemaUIProvider, useRestaurantFavicon, useTemaUI } from "./tema-ui";

export function LandingView({ slug }: { slug: string }) {
  const { data: result, loading } = useQuery(() => getLandingPublic(slug), [slug]);
  const data = result?.kind === "ok" ? result.data : undefined;
  const { preview, overrides } = usePreviewMode();
  const router = useRouter();

  const merged = useMemo(() => {
    if (!data) return undefined;
    const restaurant: Restaurant = {
      ...data.restaurant,
      nome: overrides.nome ?? data.restaurant.nome,
      tema: overrides.tema ?? data.restaurant.tema,
      logoUrl: overrides.logoUrl ?? data.restaurant.logoUrl,
    };
    const landing: LandingPage = { ...data.landing, ...overrides.landing };
    return { restaurant, landing };
  }, [data, overrides]);

  // landing desativada → cardápio, mantendo a query (UTMs etc.)
  const inativa = !!data && !data.landing.ativa && !preview;
  useEffect(() => {
    if (inativa) router.replace(`/${slug}${window.location.search}`);
  }, [inativa, router, slug]);

  if (loading && !result) return <LandingSkeleton />;
  if (result?.kind === "nao_publicado") return <ComingSoon nome={result.nome} logoUrl={result.logoUrl} />;
  if (!merged) return <RestaurantNotFound slug={slug} />;
  if (merged.restaurant.status === "suspenso" && !preview)
    return (
      <ThemeScope tema={merged.restaurant.tema}>
        <RestaurantSuspended restaurant={merged.restaurant} />
      </ThemeScope>
    );
  if (inativa) return <LandingSkeleton />;
  return (
    <TemaUIProvider tema={merged.restaurant.tema}>
      <LandingContent restaurant={merged.restaurant} landing={merged.landing} preview={preview} />
    </TemaUIProvider>
  );
}

function LandingSkeleton() {
  return (
    <div className="grid min-h-dvh place-items-center bg-neutral-950" aria-busy="true" aria-label="Carregando">
      <LoaderCircle className="size-7 animate-spin text-white/60" aria-hidden />
    </div>
  );
}

function LandingContent({ restaurant: r, landing: l, preview }: { restaurant: Restaurant; landing: LandingPage; preview: boolean }) {
  const router = useRouter();
  const [session, setSession] = useState<TrackingSession>();
  const [going, setGoing] = useState(false);
  const [debug] = useState(() => readUrlParam("debug") === "1");
  const status = getOpenStatus(r);
  const t = useTemaUI();
  const naoPublicado = r.onboarding?.publicado === false;
  useRestaurantFavicon(t.faviconUrl || r.logoUrl || undefined);

  const rid = r.id;
  const pixels = r.pixels;
  useEffect(() => {
    if (isPreviewUrl()) return;
    let alive = true;
    void initTracking({ restaurantId: rid, page: "landing", pixels }).then((s) => alive && setSession(s));
    return () => {
      alive = false;
    };
  }, [rid, pixels]);

  useEffect(() => {
    document.title = `${r.nome} · Peça agora`;
  }, [r.nome]);

  const fazerPedido = async () => {
    if (preview) return;
    setGoing(true);
    try {
      const s = session ?? (await initTracking({ restaurantId: rid, page: "landing", pixels }));
      await track(rid, "landing_clique_pedido");
      router.push(menuUrlFromLanding(r.slug, s));
    } catch {
      router.push(`/${r.slug}${window.location.search}`);
    }
  };

  const wa = whatsappLink(r.whatsapp, `Olá, ${r.nome}! Vim pelo anúncio e quero fazer um pedido.`);

  return (
    <ThemeScope tema={r.tema} className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-neutral-950 text-white">
      {/* fundo: foto do carro-chefe + overlay escuro na cor do tema */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        <Media src={l.imagemFundoUrl} alt="" sizes="100vw" priority className="scale-105" />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--primary) 30%, rgba(0,0,0,0.55)) 0%, color-mix(in srgb, var(--primary) 22%, rgba(0,0,0,0.72)) 45%, rgba(0,0,0,0.92) 100%)",
          }}
        />
      </div>

      {(preview || naoPublicado) && (
        <div className="bg-black/60 px-3 py-1 text-center text-[11px] font-medium">
          {naoPublicado ? "Pré-visualização: cardápio ainda não publicado — só você está vendo" : "Pré-visualização"}
          {!l.ativa && " · landing desativada (visitantes vão direto ao cardápio)"}
        </div>
      )}
      <AvisoTopo tema={r.tema} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-end px-6 pt-16 pb-8 sm:justify-center sm:pb-16">
        <RestaurantLogo src={r.logoUrl} nome={r.nome} size={76} className="shadow-2xl ring-4 ring-white/15" />

        {l.destaque && (
          <p className="mt-6 inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/25 backdrop-blur">
            <Sparkles className="size-4" aria-hidden /> {l.destaque}
          </p>
        )}

        <h1 className={cn("text-[2.5rem] leading-[1.05] font-extrabold tracking-tight text-balance drop-shadow-sm sm:text-5xl", HEADING, l.destaque ? "mt-4" : "mt-6")}>{l.titulo}</h1>
        {l.subtitulo && <p className="mt-3 text-lg leading-relaxed text-pretty text-white/85">{l.subtitulo}</p>}

        <ul className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/90">
          <li className="flex items-center gap-1.5 font-semibold">
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /> {r.nota.toFixed(1).replace(".", ",")}
            <span className="font-normal text-white/70">({numero(r.avaliacoes)})</span>
          </li>
          {r.entrega.entregaAtiva && t.mostrarTempo && (
            <li className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden /> {tempoEntregaLabel(r)}
            </li>
          )}
          <li>
            <OpenBadge status={status} onDark />
          </li>
        </ul>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={fazerPedido}
            disabled={going}
            className={cn(
              "animate-pulse-ring inline-flex h-15 w-full items-center justify-center gap-2 px-8 text-lg font-bold shadow-[0_12px_40px_-10px_rgba(0,0,0,0.6)] transition-transform outline-none hover:scale-[1.015] focus-visible:ring-4 focus-visible:ring-white/60 active:scale-[0.98] disabled:opacity-90",
              ctaClass(t.botao),
            )}
          >
            {going && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
            {l.textoBotao || "Fazer pedido"}
          </button>
          {l.mostrarWhatsapp && r.whatsapp && (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex h-12 w-full items-center justify-center gap-2 bg-white/10 px-6 font-semibold ring-1 ring-white/30 backdrop-blur transition-colors outline-none hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/60",
                t.botao === "solido" ? "rounded-[var(--radius)]" : "rounded-full",
              )}
            >
              <MessageCircle className="size-5" aria-hidden /> Chamar no WhatsApp
            </a>
          )}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-xl space-y-1 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-xs text-white/65">
        {l.mostrarEndereco && (
          <p className="flex items-center justify-center gap-1">
            <MapPin className="size-3" aria-hidden /> {enderecoLinha(r.endereco)} · {r.endereco.cidade}/{r.endereco.uf}
          </p>
        )}
        {l.mostrarHorario && <p>{horarioHoje(r.horarios)}</p>}
        {t.rodapeTexto?.trim() && <p className="mx-auto max-w-sm pt-1 text-pretty whitespace-pre-line">{t.rodapeTexto}</p>}
        <RedesSociais redes={t.redes} className="justify-center pt-2" itemClassName="border-white/25 text-white hover:bg-white/10" />
        <p className="pt-2">
          Cardápio por <span className="font-semibold text-white/85">Cardápio Pro</span>
        </p>
      </footer>

      {debug && <DebugPanel session={session} />}
    </ThemeScope>
  );
}

function DebugPanel({ session }: { session?: TrackingSession }) {
  const rows: [string, string | undefined][] = session
    ? [
        ["sessionId", session.sessionId],
        ["origem", session.origem],
        ["entrada", session.paginaEntrada],
        ["utm_source", session.utm_source],
        ["utm_medium", session.utm_medium],
        ["utm_campaign", session.utm_campaign],
        ["utm_content", session.utm_content],
        ["utm_term", session.utm_term],
        ["lid", session.linkId],
        ["fbclid", session.fbclid],
        ["gclid", session.gclid],
        ["ttclid", session.ttclid],
        ["referrer", session.referrer],
      ]
    : [];
  return (
    <aside className="fixed right-3 bottom-3 z-50 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl bg-black/85 p-3 font-mono text-[11px] text-white shadow-2xl ring-1 ring-white/15 backdrop-blur" aria-label="Debug de tracking">
      <p className="mb-1.5 font-sans text-xs font-semibold text-white/70">Tracking · debug</p>
      {session ? (
        <dl className="space-y-0.5">
          {rows
            .filter(([, val]) => val)
            .map(([k, val]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-24 shrink-0 text-white/50">{k}</dt>
                <dd className="min-w-0 break-all">{val}</dd>
              </div>
            ))}
        </dl>
      ) : (
        <p className="text-white/60">{isPreviewUrl() ? "Preview: tracking desligado" : "Iniciando sessão…"}</p>
      )}
    </aside>
  );
}
