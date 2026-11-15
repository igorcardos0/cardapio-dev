"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Ban, Cpu, Globe, KeyRound, Loader2, Monitor, Plus, Printer, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { comandaLinhas, impressaoDe } from "@cardapio/shared/defaults";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CopyButton, Panel } from "@/components/shared/kit";
import { Field } from "@/components/panel/pages2/common";
import { API_URL, ApiError } from "@/lib/api";
import { relativo } from "@/lib/format";
import { comandaDocumento, imprimirHtml, opcoesComanda, type LinhaComanda } from "@/lib/print/comanda";
import { pedidoExemplo } from "@/lib/print/exemplo";
import { generateAgentToken, printTest, saveIntegrationSettings, type ImpressaoInput } from "@/lib/services/integrations";
import type { ConfigImpressao, Impressora, Restaurant, SetorImpressao } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useNow } from "../common/hooks";
import { OptionCards, SaveBar, SettingRow } from "./option-cards";

const SETORES: { id: SetorImpressao; label: string }[] = [
  { id: "cozinha", label: "Cozinha" },
  { id: "balcao", label: "Balcão" },
  { id: "bar", label: "Bar" },
];

const AUTOMATICO: Record<ConfigImpressao["automatico"], string> = { nunca: "Nunca (só no botão)", ao_receber: "Ao receber o pedido", ao_aceitar: "Ao aceitar o pedido" };

const novoId = () => `imp_${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;

function fromRestaurant(r: Restaurant): ImpressaoInput {
  const { agenteConfigurado: _a, agenteVistoEm: _v, ...rest } = impressaoDe(r);
  void _a;
  void _v;
  return { ...rest, impressoras: rest.impressoras.map((p) => ({ ...p, setores: [...p.setores] })) };
}

export function PrinterSettings({ restaurant }: { restaurant: Restaurant }) {
  const [saved, setSaved] = useState(() => fromRestaurant(restaurant));
  const [s, setS] = useState(saved);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof ImpressaoInput>(k: K, v: ImpressaoInput[K]) => setS((p) => ({ ...p, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const live = impressaoDe(restaurant);

  async function salvar() {
    const invalida = s.impressoras.find((p) => !p.nome.trim() || !p.endereco.trim() || !p.setores.length);
    if (s.modo === "agente" && invalida) {
      toast.error("Complete as impressoras", { description: `“${invalida.nome || "Sem nome"}” precisa de nome, destino e ao menos um setor.` });
      return;
    }
    setSaving(true);
    try {
      const body: ImpressaoInput = { ...s, vias: Math.max(1, Math.min(5, Math.round(s.vias) || 1)), mensagemRodape: s.mensagemRodape?.trim() || undefined };
      await saveIntegrationSettings(restaurant.id, { impressao: body });
      setS(body);
      setSaved(body);
      toast.success("Configurações de impressão salvas");
    } catch (e) {
      toast.error("Não foi possível salvar", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Panel title="Como imprimir" description="Comanda térmica para cozinha, balcão ou bar.">
        <OptionCards
          label="Modo de impressão"
          value={s.modo}
          onChange={(v) => set("modo", v)}
          className="sm:grid-cols-3"
          options={[
            { value: "desligado", label: "Desligado", icon: Ban, desc: "Sem impressão automática. O botão Imprimir do pedido continua funcionando pelo navegador." },
            { value: "navegador", label: "Pelo navegador", icon: Globe, desc: "O painel aberto imprime na impressora padrão do computador. Sem instalar nada." },
            { value: "agente", label: "Agente no computador", icon: Cpu, badge: "recomendado", desc: "Um programa no PC da loja imprime direto na térmica (rede ou USB), por setor, mesmo com o painel fechado." },
          ]}
        />
      </Panel>

      {s.modo !== "desligado" && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <Panel title="Comanda">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="imp-auto" label="Impressão automática">
                  <Select value={s.automatico} onValueChange={(v) => v && set("automatico", v as ConfigImpressao["automatico"])}>
                    <SelectTrigger id="imp-auto" className="w-full">
                      <SelectValue>{(v: ConfigImpressao["automatico"]) => AUTOMATICO[v]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(AUTOMATICO) as ConfigImpressao["automatico"][]).map((k) => (
                        <SelectItem key={k} value={k}>
                          {AUTOMATICO[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="imp-vias" label="Vias">
                    <Input id="imp-vias" type="number" min={1} max={5} value={s.vias} onChange={(e) => set("vias", Number(e.target.value))} className="tabular" />
                  </Field>
                  <Field id="imp-largura" label="Largura do papel">
                    <Select value={String(s.largura)} onValueChange={(v) => v && set("largura", v === "58" ? 58 : 80)}>
                      <SelectTrigger id="imp-largura" className="w-full">
                        <SelectValue>{(v: string) => `${v} mm`}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="80">80 mm</SelectItem>
                        <SelectItem value="58">58 mm</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <SettingRow title="Mostrar preços" hint="Desligue para comandas só de produção." htmlFor="imp-precos">
                  <Switch id="imp-precos" checked={s.mostrarPrecos} onCheckedChange={(v) => set("mostrarPrecos", v)} />
                </SettingRow>
                <SettingRow title="Imprimir logo" hint={s.modo === "agente" ? "Depende do suporte da impressora." : "Em tons de cinza, no topo."} htmlFor="imp-logo">
                  <Switch id="imp-logo" checked={s.imprimirLogo} onCheckedChange={(v) => set("imprimirLogo", v)} />
                </SettingRow>
                <Field id="imp-rodape" label="Mensagem de rodapé" className="sm:col-span-2">
                  <Input id="imp-rodape" maxLength={48} value={s.mensagemRodape ?? ""} onChange={(e) => set("mensagemRodape", e.target.value)} placeholder="Obrigado pela preferência!" />
                </Field>
              </div>
              {s.automatico !== "nunca" && s.modo === "navegador" && (
                <p className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200 ring-inset">
                  <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                  No modo navegador a impressão automática só acontece com o painel de pedidos aberto neste computador.
                </p>
              )}
            </Panel>

            {s.modo === "navegador" && <BrowserInstructions restaurant={restaurant} cfg={s} />}
            {s.modo === "agente" && (
              <>
                <AgentPanel restaurant={restaurant} configurado={!!live.agenteConfigurado} vistoEm={live.agenteVistoEm} />
                <PrintersEditor impressoras={s.impressoras} salvas={saved.impressoras} onChange={(v) => set("impressoras", v)} dirty={dirty} />
              </>
            )}
          </div>

          <ComandaPreview restaurant={restaurant} cfg={s} />
        </div>
      )}

      <SaveBar dirty={dirty} saving={saving} onSave={() => void salvar()} onDiscard={() => setS(saved)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
function ComandaPreview({ restaurant, cfg }: { restaurant: Restaurant; cfg: ImpressaoInput }) {
  const [setor, setSetor] = useState<SetorImpressao | "todos">("todos");
  const pedido = useMemo(() => pedidoExemplo(restaurant.id), [restaurant.id]);
  const linhas = comandaLinhas(pedido, restaurant, opcoesComanda(cfg, { setor: setor === "todos" ? undefined : setor }));
  const largura = cfg.largura === 58 ? 32 : 48;

  return (
    <Panel
      title="Prévia da comanda"
      description="Pedido de exemplo, atualiza enquanto você edita."
      actions={
        <Select value={setor} onValueChange={(v) => v && setSetor(v as SetorImpressao | "todos")}>
          <SelectTrigger className="h-8 w-32" aria-label="Setor da prévia">
            <SelectValue>{(v: string) => (v === "todos" ? "Completa" : (SETORES.find((x) => x.id === v)?.label ?? v))}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Completa</SelectItem>
            {SETORES.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                {x.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      className="xl:sticky xl:top-20 xl:self-start"
    >
      <div className="overflow-x-auto rounded-xl bg-muted/60 p-4">
        <div className="mx-auto w-fit bg-white px-3 py-4 text-black shadow-md" style={{ minWidth: `${largura}ch` }}>
          {cfg.imprimirLogo && restaurant.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logoUrl} alt="" className="mx-auto mb-2 max-h-14 max-w-[60%] grayscale" />
          )}
          <PreviewLines linhas={linhas} />
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {cfg.largura} mm · {largura} colunas · {Math.max(1, cfg.vias)} {cfg.vias > 1 ? "vias" : "via"}
      </p>
      <Button
        variant="outline"
        className="mt-3 w-full"
        onClick={() => {
          const vias = Array.from({ length: Math.max(1, Math.min(5, cfg.vias)) }, (_, i) => comandaLinhas(pedido, restaurant, opcoesComanda(cfg, { via: i + 1 })));
          void imprimirHtml(comandaDocumento(vias, cfg.largura, { logoUrl: cfg.imprimirLogo ? restaurant.logoUrl : undefined, titulo: "Teste de impressão" }));
        }}
      >
        <Printer /> Imprimir exemplo neste computador
      </Button>
    </Panel>
  );
}

function PreviewLines({ linhas }: { linhas: LinhaComanda[] }) {
  return (
    <div className="font-mono text-[11px] leading-[1.35]" aria-label="Comanda de exemplo">
      {linhas.map((l, i) => (
        <div key={i} className={cn("whitespace-pre", l.destaque && "font-bold", l.grande && "text-[14px]")}>
          {l.texto || "\u00a0"}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
function BrowserInstructions({ restaurant, cfg }: { restaurant: Restaurant; cfg: ImpressaoInput }) {
  const painel = typeof window === "undefined" ? "/painel/pedidos" : `${window.location.origin}/painel/pedidos`;
  const atalho = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing --app=${painel}`;
  return (
    <Panel title="Impressão silenciosa (sem a janela de imprimir)" description="Opcional, mas recomendado para a impressão automática.">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
        <li>
          No Windows, defina a térmica como <strong className="text-foreground">impressora padrão</strong> e o papel em {cfg.largura} mm nas preferências dela.
        </li>
        <li>
          Clique com o botão direito na área de trabalho → <strong className="text-foreground">Novo → Atalho</strong> e cole:
          <div className="mt-1.5 flex items-start gap-2">
            <code className="block flex-1 rounded-lg border bg-muted px-2.5 py-2 font-mono text-[11px] break-all text-foreground">{atalho}</code>
            <CopyButton value={atalho} label="Copiar" />
          </div>
        </li>
        <li>
          Feche <strong className="text-foreground">todas</strong> as janelas do Chrome e abra o painel por esse atalho. Com <code className="font-mono text-xs">--kiosk-printing</code> o Chrome imprime direto, sem perguntar.
        </li>
        <li>Faça login, deixe a tela de Pedidos aberta e teste com “Imprimir exemplo”.</li>
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">
        Sem o atalho funciona igual, mas o navegador mostra a janela de impressão a cada comanda. Para várias impressoras por setor, use o modo Agente. Restaurante: {restaurant.nome}.
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function AgentPanel({ restaurant, configurado, vistoEm }: { restaurant: Restaurant; configurado: boolean; vistoEm?: string }) {
  const [token, setToken] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const now = useNow(30_000);
  const online = vistoEm && now > 0 ? now - new Date(vistoEm).getTime() < 2 * 60_000 : false;

  async function gerar() {
    setConfirmar(false);
    setBusy(true);
    try {
      const r = await generateAgentToken(restaurant.id);
      setToken(r.token);
    } catch (e) {
      toast.error("Não foi possível gerar o token", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Agente de impressão"
      description="Programa que roda no computador da loja e busca as comandas na nuvem."
      actions={
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
            online ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : configurado ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200",
          )}
        >
          <span className={cn("size-1.5 rounded-full", online ? "bg-emerald-500" : configurado ? "bg-amber-500" : "bg-zinc-400")} aria-hidden />
          {online ? "Conectado" : configurado ? "Sem sinal" : "Não configurado"}
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <span className="flex size-10 items-center justify-center rounded-xl bg-foreground text-background">
            <Monitor className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-medium">{configurado ? "Token gerado" : "Nenhum token gerado"}</p>
            <p className="text-xs text-muted-foreground">{vistoEm ? `Visto por último ${relativo(vistoEm)}` : "O agente ainda não se conectou."}</p>
          </div>
        </div>
        <Button variant={configurado ? "outline" : "default"} onClick={() => (configurado ? setConfirmar(true) : void gerar())} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : configurado ? <RefreshCw /> : <KeyRound />}
          {configurado ? "Gerar novo token" : "Gerar token do agente"}
        </Button>
      </div>

      <ol className="mt-4 list-decimal space-y-1.5 border-t pt-4 pl-5 text-sm text-muted-foreground">
        <li>Instale o Agente de impressão do Cardápio Pro no computador ligado às impressoras.</li>
        <li>
          Informe o endereço da API <code className="rounded bg-muted px-1 font-mono text-xs text-foreground">{API_URL}</code> e o token gerado aqui.
        </li>
        <li>Cadastre as impressoras abaixo (IP da térmica de rede ou o nome da impressora no Windows) e clique em “Imprimir teste”.</li>
      </ol>

      <Dialog open={confirmar} onOpenChange={setConfirmar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerar um novo token?</DialogTitle>
            <DialogDescription>O token atual deixa de funcionar e o agente instalado vai precisar do novo para continuar imprimindo.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmar(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void gerar()}>Gerar novo token</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!token} onOpenChange={(o) => !o && setToken(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Token do agente</DialogTitle>
            <DialogDescription>Copie agora e cole no agente. Por segurança ele não é exibido de novo.</DialogDescription>
          </DialogHeader>
          <code className="block rounded-lg border bg-muted px-3 py-2.5 font-mono text-xs break-all">{token}</code>
          <DialogFooter>
            {token && <CopyButton value={token} label="Copiar token" variant="default" size="default" />}
            <Button variant="outline" onClick={() => setToken(undefined)}>
              Pronto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
function PrintersEditor({ impressoras, salvas, onChange, dirty }: { impressoras: Impressora[]; salvas: Impressora[]; onChange: (v: Impressora[]) => void; dirty: boolean }) {
  const [testing, setTesting] = useState<string>();
  const upd = (id: string, patch: Partial<Impressora>) => onChange(impressoras.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const add = () =>
    onChange([
      ...impressoras,
      { id: novoId(), nome: impressoras.length ? `Impressora ${impressoras.length + 1}` : "Cozinha", destino: "rede", endereco: "", setores: impressoras.length ? ["balcao"] : ["cozinha"], ativa: true },
    ]);
  const cobertos = new Set(impressoras.filter((p) => p.ativa).flatMap((p) => p.setores));
  const semImpressora = SETORES.filter((x) => !cobertos.has(x.id));

  async function testar(p: Impressora) {
    setTesting(p.id);
    try {
      await printTest(p.id);
      toast.success(`Teste enviado para “${p.nome}”`, { description: "Deve sair em alguns segundos se o agente estiver conectado." });
    } catch (e) {
      toast.error("Não foi possível enviar o teste", { description: e instanceof ApiError ? e.message : undefined });
    } finally {
      setTesting(undefined);
    }
  }

  return (
    <Panel
      title="Impressoras"
      description="Cada impressora recebe os itens dos seus setores (definidos no produto, em Cardápio)."
      actions={
        <Button size="sm" variant="outline" onClick={add}>
          <Plus /> Adicionar
        </Button>
      }
    >
      {!impressoras.length ? (
        <div className="rounded-xl border border-dashed px-4 py-8 text-center">
          <Printer className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-2 text-sm font-medium">Nenhuma impressora cadastrada</p>
          <p className="text-xs text-muted-foreground">Adicione a térmica da cozinha para começar.</p>
          <Button size="sm" className="mt-3" onClick={add}>
            <Plus /> Adicionar impressora
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {impressoras.map((p) => {
            const salva = salvas.find((x) => x.id === p.id);
            const igual = salva && JSON.stringify(salva) === JSON.stringify(p);
            return (
              <li key={p.id} className={cn("rounded-xl border p-3", !p.ativa && "opacity-70")}>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1.2fr)]">
                  <Field id={`${p.id}-nome`} label="Nome">
                    <Input id={`${p.id}-nome`} value={p.nome} onChange={(e) => upd(p.id, { nome: e.target.value })} placeholder="Cozinha" />
                  </Field>
                  <Field id={`${p.id}-destino`} label="Conexão">
                    <Select value={p.destino} onValueChange={(v) => v && upd(p.id, { destino: v as Impressora["destino"] })}>
                      <SelectTrigger id={`${p.id}-destino`} className="w-full">
                        <SelectValue>{(v: Impressora["destino"]) => (v === "rede" ? "Rede (IP)" : "Windows")}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="rede">Rede (IP)</SelectItem>
                        <SelectItem value="windows">Windows</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field id={`${p.id}-end`} label={p.destino === "rede" ? "IP:porta" : "Nome no Windows"} hint={p.destino === "rede" ? "Porta padrão ESC/POS: 9100" : "Como aparece em Impressoras e scanners"}>
                    <Input
                      id={`${p.id}-end`}
                      className="font-mono text-[13px]"
                      value={p.endereco}
                      onChange={(e) => upd(p.id, { endereco: e.target.value })}
                      placeholder={p.destino === "rede" ? "192.168.0.50:9100" : "EPSON TM-T20X"}
                      autoComplete="off"
                    />
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Setores:</span>
                  {SETORES.map((x) => {
                    const on = p.setores.includes(x.id);
                    return (
                      <button
                        key={x.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => upd(p.id, { setores: on ? p.setores.filter((y) => y !== x.id) : [...p.setores, x.id] })}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                          on ? "border-primary bg-brand-soft text-brand" : "hover:bg-muted",
                        )}
                      >
                        {x.label}
                      </button>
                    );
                  })}
                  <label className="ml-auto flex items-center gap-2 text-xs font-medium">
                    Ativa <Switch checked={p.ativa} onCheckedChange={(v) => upd(p.id, { ativa: v })} />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void testar(p)}
                    disabled={!igual || testing === p.id}
                    title={!igual ? "Salve as alterações antes de testar" : undefined}
                  >
                    {testing === p.id ? <Loader2 className="animate-spin" /> : <Printer />} Imprimir teste
                  </Button>
                  <Button size="icon-sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Remover ${p.nome}`} onClick={() => onChange(impressoras.filter((x) => x.id !== p.id))}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {impressoras.length > 0 && semImpressora.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Sem impressora ativa para: {semImpressora.map((x) => x.label).join(", ")}. Itens desses setores não saem no agente.
        </p>
      )}
      {dirty && <p className="mt-2 text-xs text-muted-foreground">Salve para enviar as impressoras ao agente.</p>}
    </Panel>
  );
}
