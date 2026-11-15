"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CircleCheck, ExternalLink, FlaskConical, KeyRound, Landmark, Loader2, PlugZap, ShieldCheck, Unplug, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Panel } from "@/components/shared/kit";
import { Field } from "@/components/panel/pages2/common";
import { SecretField } from "@/components/panel/integrations/secret-field";
import { ApiError } from "@/lib/api";
import { saveSecrets, testMercadoPago, type MercadoPagoTestResult } from "@/lib/services/integrations";
import type { ConfigPagamento, ProvedorPagamento, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

/** online liberado: MockPay conectado (simulado) ou Mercado Pago com access token */
export const onlinePronto = (cfg: ConfigPagamento) => ((cfg.provedor ?? "mock") === "mercadopago" ? !!cfg.mercadopago?.tokenConfigurado : cfg.contaConectada);

const PROVEDORES: { id: ProvedorPagamento; titulo: string; desc: string; icon: typeof Wallet }[] = [
  { id: "mock", titulo: "Simulado (para testes)", desc: "Nenhum dinheiro de verdade. Bom para conhecer o sistema.", icon: FlaskConical },
  { id: "mercadopago", titulo: "Mercado Pago", desc: "Pix com QR na hora e cartão na página segura do Mercado Pago.", icon: Wallet },
];

export function OnlinePayments({ restaurant, onPatch }: { restaurant: Restaurant; onPatch: (p: Partial<ConfigPagamento>, msg: string) => Promise<void> }) {
  const cfg = restaurant.pagamento;
  const provedor = cfg.provedor ?? "mock";
  const pronto = onlinePronto(cfg);

  return (
    <Panel
      title="Recebimento online"
      description="Quem processa o Pix e o cartão pagos pelo site."
      actions={
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
            pronto ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200",
          )}
        >
          <span className={cn("size-1.5 rounded-full", pronto ? "bg-emerald-500" : "bg-zinc-400")} aria-hidden />
          {pronto ? "Pronto para receber" : "Não configurado"}
        </span>
      }
    >
      <div role="radiogroup" aria-label="Provedor de pagamento" className="grid gap-2 sm:grid-cols-2">
        {PROVEDORES.map((p) => {
          const on = provedor === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => !on && void onPatch({ provedor: p.id }, `Recebimento online: ${p.titulo}`)}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                on && "border-primary bg-brand-soft hover:bg-brand-soft",
              )}
            >
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <p.icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{p.titulo}</span>
                <span className="block text-xs text-muted-foreground">{p.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t pt-4">{provedor === "mock" ? <MockPay restaurant={restaurant} onPatch={onPatch} /> : <MercadoPagoForm key={restaurant.id} restaurant={restaurant} />}</div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t pt-4">
        <label htmlFor="parcelas" className="text-sm">
          <span className="block font-medium">Parcelas máximas no cartão</span>
          <span className="block text-xs text-muted-foreground">{provedor === "mercadopago" ? "Limite oferecido na página do Mercado Pago." : "Sem juros para o cliente (simulado)."}</span>
        </label>
        <Select value={String(cfg.parcelasMax)} onValueChange={(v) => v && onPatch({ parcelasMax: Number(v) }, `Até ${v}x no cartão`)}>
          <SelectTrigger id="parcelas" className="w-24">
            <SelectValue>{(v: string) => `${v}x`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n) => (
              <SelectItem key={n} value={n}>
                {n}x
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </Panel>
  );
}

function MockPay({ restaurant, onPatch }: { restaurant: Restaurant; onPatch: (p: Partial<ConfigPagamento>, msg: string) => Promise<void> }) {
  const cfg = restaurant.pagamento;
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await onPatch({ contaConectada: !cfg.contaConectada }, cfg.contaConectada ? "Conta MockPay desconectada" : "Conta MockPay conectada");
    setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-foreground text-background">
          <Landmark className="size-5" aria-hidden />
        </span>
        <div className="text-sm">
          <p className="font-semibold">MockPay (demonstração)</p>
          <p className="text-xs text-muted-foreground">{cfg.contaConectada ? `${restaurant.nome} · conta ••••${restaurant.id.slice(-2).padStart(4, "0")}` : "Nenhuma conta vinculada"}</p>
        </div>
      </div>
      <Button variant={cfg.contaConectada ? "outline" : "default"} size="sm" onClick={toggle} disabled={busy}>
        {cfg.contaConectada ? <Unplug /> : <PlugZap />}
        {cfg.contaConectada ? "Desconectar" : "Conectar conta"}
      </Button>
    </div>
  );
}

function MercadoPagoForm({ restaurant }: { restaurant: Restaurant }) {
  const mp = restaurant.pagamento.mercadopago ?? {};
  const [publicKey, setPublicKey] = useState(mp.publicKey ?? "");
  const [token, setToken] = useState("");
  const [teste, setTeste] = useState(!!mp.teste);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [resultado, setResultado] = useState<MercadoPagoTestResult>();
  const [salvos, setSalvos] = useState(0);

  const dirty = publicKey !== (mp.publicKey ?? "") || token.trim() !== "" || teste !== !!mp.teste;

  async function salvar(extra?: { removerToken?: boolean }) {
    setSaving(true);
    try {
      await saveSecrets(restaurant.id, {
        mercadopagoPublicKey: publicKey.trim(),
        mercadopagoTeste: teste,
        ...(extra?.removerToken ? { mercadopagoAccessToken: "" } : token.trim() ? { mercadopagoAccessToken: token.trim() } : {}),
      });
      setToken("");
      setSalvos((n) => n + 1);
      setResultado(undefined);
      toast.success(extra?.removerToken ? "Access token removido" : "Credenciais do Mercado Pago salvas");
    } catch (e) {
      toast.error("Não foi possível salvar as credenciais", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  async function testar() {
    setTesting(true);
    try {
      const r = await testMercadoPago(restaurant.id);
      setResultado(r);
      if (r.ok) toast.success("Conexão com o Mercado Pago funcionando");
      else toast.error("O Mercado Pago recusou as credenciais", { description: r.erro });
    } catch (e) {
      setResultado({ ok: false, erro: e instanceof ApiError ? e.message : "Falha ao testar" });
    } finally {
      setTesting(false);
    }
  }

  const conta = resultado?.conta;
  const contaLabel = typeof conta === "string" ? conta : conta ? (conta.nickname ?? conta.nome ?? conta.email ?? String(conta.id ?? "")) : "";

  return (
    <div className="space-y-4">
      <div className="grid gap-4">
        <Field id="mp-public" label="Public Key" hint="Começa com APP_USR- (produção) ou TEST- (teste).">
          <Input id="mp-public" className="font-mono text-[13px]" placeholder="APP_USR-xxxxxxxx-xxxx-…" value={publicKey} onChange={(e) => setPublicKey(e.target.value)} autoComplete="off" spellCheck={false} />
        </Field>
        <SecretField
          key={salvos}
          id="mp-token"
          label="Access Token"
          configured={!!mp.tokenConfigurado}
          value={token}
          onChange={setToken}
          placeholder="APP_USR-0000000000000000-…"
          hint="Fica guardado só no servidor. Nunca é exibido de novo."
          onRemove={() => void salvar({ removerToken: true })}
          removing={saving}
        />
        <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
          <span className="text-sm">
            <span className="block font-medium">Credenciais de teste</span>
            <span className="block text-xs text-muted-foreground">Ligue se estiver usando as credenciais de teste (sandbox). Nenhum pagamento real é cobrado.</span>
          </span>
          <Switch checked={teste} onCheckedChange={setTeste} aria-label="Credenciais de teste" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void salvar()} disabled={saving || !dirty}>
          {saving ? <Loader2 className="animate-spin" /> : <KeyRound />} Salvar credenciais
        </Button>
        <Button variant="outline" onClick={() => void testar()} disabled={testing || !mp.tokenConfigurado || dirty} title={dirty ? "Salve antes de testar" : undefined}>
          {testing ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Testar conexão
        </Button>
        {resultado &&
          (resultado.ok ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
              <CircleCheck className="size-4" aria-hidden /> Conectado{contaLabel ? ` · ${contaLabel}` : ""}
            </span>
          ) : (
            <span className="text-sm text-destructive">{resultado.erro ?? "Credenciais inválidas"}</span>
          ))}
      </div>

      <details className="group rounded-lg border bg-muted/30 p-3 text-sm">
        <summary className="cursor-pointer font-medium select-none">Onde pego essas credenciais?</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>
            Entre no painel de desenvolvedores do Mercado Pago com a conta que vai receber:{" "}
            <a href="https://www.mercadopago.com.br/developers/panel/app" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-2">
              mercadopago.com.br/developers <ExternalLink className="size-3" aria-hidden />
            </a>
          </li>
          <li>
            Em <strong className="text-foreground">Suas integrações</strong>, crie uma aplicação (tipo “Pagamentos online”, produto “Checkout Pro”) ou abra a existente.
          </li>
          <li>
            No menu da aplicação, abra <strong className="text-foreground">Credenciais</strong> → <strong className="text-foreground">Credenciais de produção</strong> (ative-as preenchendo os dados do negócio).
          </li>
          <li>
            Copie a <strong className="text-foreground">Public Key</strong> e o <strong className="text-foreground">Access Token</strong> e cole aqui. Para testar antes, use as <strong className="text-foreground">Credenciais de teste</strong> e ligue a opção acima.
          </li>
          <li>Salve e clique em “Testar conexão”. Depois ative Pix e cartão online em Formas de pagamento.</li>
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">Pix pelo Mercado Pago exige uma chave Pix cadastrada na conta do Mercado Pago.</p>
      </details>
    </div>
  );
}
