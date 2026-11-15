"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, BadgeCheck, BellOff, CircleAlert, CircleCheck, Hand, Link2, Loader2, MessageCircle, MonitorSmartphone, Send, ShoppingBag, Store, Users, Zap } from "lucide-react";
import { DEFAULT_MENSAGENS_WHATSAPP, mensagemStatus, MENSAGEM_POR_STATUS, whatsappDe } from "@cardapio/shared/defaults";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shared/kit";
import { Field } from "@/components/panel/pages2/common";
import { ApiError } from "@/lib/api";
import { dataHora, somenteDigitos, telefone, whatsappLink } from "@/lib/format";
import { pedidoExemplo } from "@/lib/print/exemplo";
import { listNotifications, saveIntegrationSettings, saveSecrets, testWhatsapp, type SecretsInput, type WhatsappInput } from "@/lib/services/integrations";
import { useQuery } from "@/lib/services/use-query";
import type { ConfigWhatsapp, ProvedorWhatsapp, Restaurant, StatusPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OptionCards, SaveBar, SettingRow } from "./option-cards";
import { SecretField } from "./secret-field";

type Mensagens = ConfigWhatsapp["mensagens"];
type ChaveMensagem = keyof Mensagens;

const MODELOS: { chave: ChaveMensagem; titulo: string; quando: string }[] = [
  { chave: "pedidoRecebido", titulo: "Pedido recebido", quando: "Quando o pedido é confirmado" },
  { chave: "emPreparo", titulo: "Em preparo", quando: "Ao aceitar o pedido" },
  { chave: "pronto", titulo: "Pronto", quando: "Pronto para retirada/servir" },
  { chave: "saiuEntrega", titulo: "Saiu para entrega", quando: "Quando sai com o entregador" },
  { chave: "concluido", titulo: "Concluído", quando: "Ao concluir o pedido" },
  { chave: "cancelado", titulo: "Cancelado", quando: "Se o pedido for cancelado" },
];

const STATUS_DA_CHAVE = Object.fromEntries(Object.entries(MENSAGEM_POR_STATUS).map(([s, k]) => [k, s])) as Record<ChaveMensagem, StatusPedido>;

const VARIAVEIS: { v: string; desc: string }[] = [
  { v: "{cliente}", desc: "primeiro nome do cliente" },
  { v: "{numero}", desc: "número do pedido" },
  { v: "{restaurante}", desc: "nome do restaurante" },
  { v: "{total}", desc: "valor total" },
  { v: "{link}", desc: "link do acompanhamento" },
  { v: "{itens}", desc: "lista de itens" },
];

interface FormState {
  modoPedido: ConfigWhatsapp["modoPedido"];
  provedor: ProvedorWhatsapp;
  notificarRestaurante: boolean;
  notificarCliente: boolean;
  numeroNotificacao: string;
  metaPhoneNumberId: string;
  evolutionUrl: string;
  evolutionInstancia: string;
  mensagens: Mensagens;
}

function fromRestaurant(r: Restaurant): FormState {
  const c = whatsappDe(r);
  return {
    modoPedido: c.modoPedido,
    provedor: c.provedor,
    notificarRestaurante: c.notificarRestaurante,
    notificarCliente: c.notificarCliente,
    numeroNotificacao: c.numeroNotificacao ? telefone(c.numeroNotificacao) : "",
    metaPhoneNumberId: c.meta?.phoneNumberId ?? "",
    evolutionUrl: c.evolution?.url ?? "",
    evolutionInstancia: c.evolution?.instancia ?? "",
    mensagens: { ...c.mensagens },
  };
}

function toInput(s: FormState): WhatsappInput {
  return {
    modoPedido: s.modoPedido,
    provedor: s.provedor,
    notificarRestaurante: s.notificarRestaurante,
    notificarCliente: s.notificarCliente,
    numeroNotificacao: somenteDigitos(s.numeroNotificacao) || undefined,
    meta: { phoneNumberId: s.metaPhoneNumberId.trim() || undefined },
    evolution: { url: s.evolutionUrl.trim() || undefined, instancia: s.evolutionInstancia.trim() || undefined },
    mensagens: s.mensagens,
  };
}

const PROVEDORES: { value: ProvedorWhatsapp; label: string; icon: typeof Zap; badge?: string; desc: React.ReactNode }[] = [
  { value: "desligado", label: "Desligado", icon: BellOff, desc: "Nenhum aviso por WhatsApp. O painel continua com o botão de conversar com o cliente." },
  {
    value: "link",
    label: "Link manual",
    icon: Hand,
    badge: "grátis",
    desc: "Você clica em “Avisar cliente” no pedido e o WhatsApp abre com a mensagem pronta. Sem configuração e sem risco — mas não é automático.",
  },
  {
    value: "meta",
    label: "API oficial do Meta",
    icon: BadgeCheck,
    badge: "oficial",
    desc: "Envio automático pela WhatsApp Cloud API. Estável e sem risco de bloqueio, mas exige conta Business verificada no Meta, um número dedicado e modelos aprovados para mensagens fora da janela de 24 h (cobrança por conversa).",
  },
  {
    value: "evolution",
    label: "Evolution API",
    icon: MonitorSmartphone,
    badge: "não oficial",
    desc: "Envio automático usando um WhatsApp comum conectado por QR Code num servidor Evolution. Barato e rápido de ligar, mas não é oficial: o número pode ser bloqueado se enviar muito ou receber denúncias.",
  },
];

export function WhatsappSettings({ restaurant }: { restaurant: Restaurant }) {
  const [saved, setSaved] = useState(() => fromRestaurant(restaurant));
  const [s, setS] = useState(saved);
  const [metaToken, setMetaToken] = useState("");
  const [evolutionKey, setEvolutionKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [secretKey, setSecretKey] = useState(0);
  const cfg = whatsappDe(restaurant);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setS((p) => ({ ...p, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved) || !!metaToken.trim() || !!evolutionKey.trim();
  const automatico = s.provedor === "meta" || s.provedor === "evolution";

  async function salvar(extra: SecretsInput = {}) {
    setSaving(true);
    try {
      await saveIntegrationSettings(restaurant.id, { whatsappConfig: toInput(s) });
      const secrets: SecretsInput = { ...extra };
      if (s.provedor === "meta") {
        secrets.metaPhoneNumberId = s.metaPhoneNumberId.trim();
        if (metaToken.trim()) secrets.metaToken = metaToken.trim();
      }
      if (s.provedor === "evolution") {
        secrets.evolutionUrl = s.evolutionUrl.trim();
        secrets.evolutionInstancia = s.evolutionInstancia.trim();
        if (evolutionKey.trim()) secrets.evolutionApiKey = evolutionKey.trim();
      }
      if (Object.keys(secrets).length) await saveSecrets(restaurant.id, secrets);
      setSaved(s);
      setMetaToken("");
      setEvolutionKey("");
      setSecretKey((n) => n + 1);
      toast.success("Configurações do WhatsApp salvas");
    } catch (e) {
      toast.error("Não foi possível salvar", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Panel title="Pedido pelo WhatsApp" description="Como o cliente finaliza o pedido no cardápio.">
        <OptionCards
          label="Modo do pedido"
          value={s.modoPedido}
          onChange={(v) => set("modoPedido", v)}
          className="sm:grid-cols-3"
          options={[
            { value: "sistema", label: "Pelo sistema", icon: ShoppingBag, desc: "O cliente finaliza no site e o pedido cai direto no painel." },
            { value: "whatsapp", label: "Pelo WhatsApp", icon: MessageCircle, desc: "O pedido entra no painel e abre o WhatsApp do restaurante com a mensagem pronta." },
            { value: "ambos", label: "Cliente escolhe", icon: Users, desc: "No fim do checkout o cliente escolhe entre finalizar no site ou no WhatsApp." },
          ]}
        />
        {s.modoPedido !== "sistema" && (
          <p className="mt-3 text-xs text-muted-foreground">
            Os pedidos chegam para o número <strong className="text-foreground">{telefone(restaurant.whatsapp)}</strong> (WhatsApp do restaurante em Configurações) e ganham o selo “via WhatsApp”. Pix e cartão online continuam disponíveis.
          </p>
        )}
      </Panel>

      <Panel title="Avisos automáticos" description="Mensagens de pedido novo para o restaurante e de andamento para o cliente.">
        <OptionCards label="Provedor de avisos" value={s.provedor} onChange={(v) => set("provedor", v)} className="sm:grid-cols-2" options={PROVEDORES} />

        {s.provedor === "meta" && (
          <div className="mt-4 grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
            <Field id="meta-phone" label="Phone Number ID" hint="Meta for Developers → WhatsApp → Configuração da API.">
              <Input id="meta-phone" className="font-mono text-[13px]" value={s.metaPhoneNumberId} onChange={(e) => set("metaPhoneNumberId", e.target.value)} placeholder="123456789012345" autoComplete="off" />
            </Field>
            <SecretField
              key={`meta-${secretKey}`}
              id="meta-token"
              label="Token de acesso (permanente)"
              configured={!!cfg.meta?.tokenConfigurado}
              value={metaToken}
              onChange={setMetaToken}
              placeholder="EAAG…"
              hint="Use um token de usuário do sistema. Fica só no servidor."
              onRemove={() => void salvar({ metaToken: "" })}
              removing={saving}
            />
            <p className="flex items-start gap-2 text-xs text-muted-foreground sm:col-span-2">
              <AlertTriangle className="mt-px size-3.5 shrink-0 text-amber-600" aria-hidden />
              Fora da janela de 24 h desde a última mensagem do cliente, a Meta só entrega modelos aprovados. Cadastre modelos equivalentes aos textos abaixo no Gerenciador do WhatsApp.
            </p>
          </div>
        )}

        {s.provedor === "evolution" && (
          <div className="mt-4 grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
            <Field id="evo-url" label="URL do servidor" hint="Ex.: https://evolution.seudominio.com.br">
              <Input id="evo-url" value={s.evolutionUrl} onChange={(e) => set("evolutionUrl", e.target.value)} placeholder="https://" autoComplete="off" inputMode="url" />
            </Field>
            <Field id="evo-inst" label="Instância" hint="Nome da instância conectada ao número.">
              <Input id="evo-inst" value={s.evolutionInstancia} onChange={(e) => set("evolutionInstancia", e.target.value)} placeholder="brasa-burger" autoComplete="off" />
            </Field>
            <SecretField
              key={`evo-${secretKey}`}
              id="evo-key"
              label="API key"
              configured={!!cfg.evolution?.tokenConfigurado}
              value={evolutionKey}
              onChange={setEvolutionKey}
              hint="Chave global ou da instância. Fica só no servidor."
              onRemove={() => void salvar({ evolutionApiKey: "" })}
              removing={saving}
            />
            <p className="flex items-start gap-2 text-xs text-muted-foreground sm:col-span-2">
              <AlertTriangle className="mt-px size-3.5 shrink-0 text-amber-600" aria-hidden />
              Evolution não é oficial do WhatsApp. Prefira um número só para o restaurante e evite mensagens em massa.
            </p>
          </div>
        )}

        {s.provedor !== "desligado" && (
          <div className="mt-4 grid gap-3">
            <Field id="wa-numero" label="Número que recebe os avisos de pedido novo" hint={`Vazio = WhatsApp do restaurante (${telefone(restaurant.whatsapp)}).`}>
              <Input
                id="wa-numero"
                inputMode="tel"
                className="max-w-xs tabular"
                placeholder="(00) 00000-0000"
                value={s.numeroNotificacao}
                onChange={(e) => set("numeroNotificacao", telefone(e.target.value))}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <SettingRow title="Avisar o restaurante" hint={automatico ? "Pedido novo confirmado → mensagem com o pedido." : "Mostra o botão “Enviar ao WhatsApp do restaurante”."} htmlFor="wa-rest">
                <Switch id="wa-rest" checked={s.notificarRestaurante} onCheckedChange={(v) => set("notificarRestaurante", v)} />
              </SettingRow>
              <SettingRow title="Avisar o cliente" hint={automatico ? "Recebido, em preparo, pronto, saiu e concluído." : "Mostra o botão “Avisar cliente” com o modelo do status."} htmlFor="wa-cli">
                <Switch id="wa-cli" checked={s.notificarCliente} onCheckedChange={(v) => set("notificarCliente", v)} />
              </SettingRow>
            </div>
          </div>
        )}
      </Panel>

      <TemplatesEditor restaurant={restaurant} mensagens={s.mensagens} onChange={(m) => set("mensagens", m)} />

      {s.provedor !== "desligado" && <TestAndLog restaurant={restaurant} provedor={saved.provedor} dirty={dirty} numeroPadrao={s.numeroNotificacao || telefone(restaurant.whatsapp)} />}

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={() => void salvar()}
        onDiscard={() => {
          setS(saved);
          setMetaToken("");
          setEvolutionKey("");
          setSecretKey((n) => n + 1);
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
function TemplatesEditor({ restaurant, mensagens, onChange }: { restaurant: Restaurant; mensagens: Mensagens; onChange: (m: Mensagens) => void }) {
  const [atual, setAtual] = useState<ChaveMensagem>("pedidoRecebido");
  const ref = useRef<HTMLTextAreaElement>(null);
  const texto = mensagens[atual];
  const exemplo = { ...pedidoExemplo(restaurant.id), status: STATUS_DA_CHAVE[atual] };
  const base = typeof window === "undefined" ? "" : window.location.origin;
  const previa = mensagemStatus({ ...whatsappDe(restaurant), mensagens }, STATUS_DA_CHAVE[atual], exemplo, restaurant, base) ?? texto;

  const inserir = (v: string) => {
    const el = ref.current;
    const ini = el?.selectionStart ?? texto.length;
    const fim = el?.selectionEnd ?? texto.length;
    const novo = texto.slice(0, ini) + v + texto.slice(fim);
    onChange({ ...mensagens, [atual]: novo });
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(ini + v.length, ini + v.length);
    });
  };

  return (
    <Panel title="Modelos de mensagem" description="Textos usados nos avisos automáticos e nos botões do pedido. Clique numa variável para inserir.">
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)_minmax(0,300px)]">
        <ul className="flex gap-1.5 overflow-x-auto lg:flex-col" aria-label="Modelos">
          {MODELOS.map((m) => (
            <li key={m.chave} className="shrink-0">
              <button
                type="button"
                onClick={() => setAtual(m.chave)}
                aria-current={atual === m.chave ? "true" : undefined}
                className={cn(
                  "w-full rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  atual === m.chave && "bg-brand-soft font-semibold text-brand hover:bg-brand-soft",
                )}
              >
                {m.titulo}
                <span className="hidden text-xs font-normal text-muted-foreground lg:block">{m.quando}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="min-w-0 space-y-2">
          <label htmlFor="wa-modelo" className="text-sm font-medium">
            {MODELOS.find((m) => m.chave === atual)?.titulo}
          </label>
          <Textarea id="wa-modelo" ref={ref} rows={5} value={texto} onChange={(e) => onChange({ ...mensagens, [atual]: e.target.value })} className="resize-y" />
          <div className="flex flex-wrap gap-1.5" aria-label="Variáveis">
            {VARIAVEIS.map((x) => (
              <button
                key={x.v}
                type="button"
                title={x.desc}
                onClick={() => inserir(x.v)}
                className="rounded-full border bg-card px-2.5 py-1 font-mono text-xs outline-none hover:border-primary hover:bg-brand-soft focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {x.v}
              </button>
            ))}
          </div>
          {texto !== DEFAULT_MENSAGENS_WHATSAPP[atual] && (
            <button type="button" className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => onChange({ ...mensagens, [atual]: DEFAULT_MENSAGENS_WHATSAPP[atual] })}>
              Restaurar texto padrão
            </button>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Prévia</p>
          <div className="rounded-2xl bg-[#e5ddd5] p-3 dark:bg-zinc-800">
            <div className="ml-auto max-w-[95%] rounded-xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 text-sm whitespace-pre-wrap text-zinc-900 shadow-sm dark:bg-emerald-900 dark:text-emerald-50">
              {previa}
              <span className="mt-1 block text-right text-[10px] text-zinc-500 dark:text-emerald-200/70">12:34 ✓✓</span>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Exemplo com o pedido #1234 da Mariana.</p>
        </div>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function TestAndLog({ restaurant, provedor, dirty, numeroPadrao }: { restaurant: Restaurant; provedor: ProvedorWhatsapp; dirty: boolean; numeroPadrao: string }) {
  const [numero, setNumero] = useState(numeroPadrao);
  const [sending, setSending] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; erro?: string }>();
  const automatico = provedor === "meta" || provedor === "evolution";
  const logs = useQuery(() => listNotifications(restaurant.id, 30), [restaurant.id]);

  async function enviar() {
    setSending(true);
    setResultado(undefined);
    try {
      const r = await testWhatsapp(restaurant.id, somenteDigitos(numero));
      setResultado(r);
      if (r.ok) toast.success("Mensagem de teste enviada");
      else toast.error("Falha no envio de teste", { description: r.erro });
    } catch (e) {
      setResultado({ ok: false, erro: e instanceof ApiError ? e.message : "Falha no envio" });
    } finally {
      setSending(false);
    }
  }

  const digits = somenteDigitos(numero);
  return (
    <Panel title="Teste e histórico" description="Confira se as mensagens estão saindo.">
      <div className="flex flex-wrap items-end gap-2">
        <Field id="wa-teste" label="Enviar teste para">
          <Input id="wa-teste" inputMode="tel" className="w-52 tabular" value={numero} onChange={(e) => setNumero(telefone(e.target.value))} placeholder="(00) 00000-0000" />
        </Field>
        {automatico ? (
          <Button onClick={() => void enviar()} disabled={sending || dirty || digits.length < 10} title={dirty ? "Salve as alterações antes de testar" : undefined}>
            {sending ? <Loader2 className="animate-spin" /> : <Send />} Enviar teste
          </Button>
        ) : (
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href={whatsappLink(digits, `Teste do ${restaurant.nome}: os avisos de pedido pelo WhatsApp estão funcionando ✅`)} target="_blank" rel="noreferrer" />}
          >
            <Link2 /> Abrir teste no WhatsApp
          </Button>
        )}
        {resultado &&
          (resultado.ok ? (
            <span className="inline-flex items-center gap-1.5 pb-2 text-sm text-emerald-700">
              <CircleCheck className="size-4" aria-hidden /> Enviado
            </span>
          ) : (
            <span className="pb-2 text-sm text-destructive">{resultado.erro ?? "Não enviado"}</span>
          ))}
      </div>
      {dirty && automatico && <p className="mt-2 text-xs text-muted-foreground">Salve as alterações para testar com as credenciais novas.</p>}

      <div className="mt-5">
        <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Últimas mensagens</p>
        {logs.loading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : logs.error && !logs.data ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar o histórico.</p>
        ) : !logs.data?.length ? (
          <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">Nenhuma mensagem registrada ainda.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {logs.data.map((l) => (
              <li key={l.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                {l.status === "enviado" ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Enviado" />
                ) : l.status === "erro" ? (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Erro" />
                ) : (
                  <Hand className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Manual" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span className="tabular">{dataHora(l.criadoEm)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Store className="size-3" aria-hidden /> {telefone(l.para)}
                    </span>
                    {l.status === "manual" && <span>manual</span>}
                  </p>
                  <p className="truncate" title={l.texto}>
                    {l.texto}
                  </p>
                  {l.erro && <p className="text-xs text-destructive">{l.erro}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
