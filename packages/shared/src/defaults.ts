/** Valores padrão das configurações novas + textos de pedido (WhatsApp e comanda) usados pela web, API e agente de impressão. */
import { moeda, telefone } from "./format";
import { METODO_LABEL, TIPO_LABEL } from "./labels";
import type {
  ConfigImpressao,
  ConfigWhatsapp,
  EtapaOnboarding,
  Onboarding,
  Order,
  Restaurant,
  SetorImpressao,
  StatusPedido,
  Tema,
} from "./types";

export const DEFAULT_IMPRESSAO: ConfigImpressao = {
  modo: "navegador",
  automatico: "nunca",
  vias: 1,
  largura: 80,
  imprimirLogo: false,
  mostrarPrecos: true,
  mensagemRodape: "Obrigado pela preferência!",
  impressoras: [],
};

export const DEFAULT_MENSAGENS_WHATSAPP: ConfigWhatsapp["mensagens"] = {
  pedidoRecebido: "Oi, {cliente}! Recebemos seu pedido #{numero} no {restaurante} ({total}). Acompanhe aqui: {link}",
  emPreparo: "{cliente}, seu pedido #{numero} já está sendo preparado 👨‍🍳",
  pronto: "Pedido #{numero} pronto! Pode vir buscar 😉",
  saiuEntrega: "Seu pedido #{numero} saiu para entrega 🛵 Acompanhe: {link}",
  concluido: "Pedido #{numero} entregue. Obrigado por pedir no {restaurante}! 🧡",
  cancelado: "{cliente}, seu pedido #{numero} foi cancelado. Qualquer dúvida, é só responder aqui.",
};

export const DEFAULT_WHATSAPP: ConfigWhatsapp = {
  modoPedido: "sistema",
  provedor: "link",
  notificarRestaurante: true,
  notificarCliente: true,
  mensagens: DEFAULT_MENSAGENS_WHATSAPP,
};

export const ETAPAS_ONBOARDING: { id: EtapaOnboarding; titulo: string; descricao: string; rota: string }[] = [
  { id: "dados", titulo: "Dados do restaurante", descricao: "Nome, documento, endereço, contato e horários", rota: "/painel/configuracoes" },
  { id: "aparencia", titulo: "Identidade visual", descricao: "Logo, capa, cores, fontes e estilo do cardápio", rota: "/painel/aparencia" },
  { id: "cardapio", titulo: "Cardápio", descricao: "Categorias, produtos, fotos e adicionais", rota: "/painel/cardapio" },
  { id: "entrega", titulo: "Entrega e retirada", descricao: "Bairros, taxas, pedido mínimo e tempo de preparo", rota: "/painel/entregas" },
  { id: "pagamentos", titulo: "Pagamentos", descricao: "Pix, cartão online (Mercado Pago) e na entrega", rota: "/painel/pagamentos" },
  { id: "integracoes", titulo: "WhatsApp e impressora", descricao: "Avisos de pedido, pedido pelo WhatsApp e impressão", rota: "/painel/integracoes" },
  { id: "publicar", titulo: "Publicar", descricao: "Revisar e colocar o cardápio no ar", rota: "/painel/publicar" },
];

export const DEFAULT_ONBOARDING_CONCLUIDO: Onboarding = {
  concluidas: ETAPAS_ONBOARDING.map((e) => e.id),
  publicado: true,
};

export const DEFAULT_ONBOARDING_NOVO: Onboarding = { concluidas: ["dados"], publicado: false };

/** defaults das opções avançadas do tema (o que o cardápio usa quando o campo não existe) */
export const TEMA_EXTRAS_PADRAO: Required<Pick<Tema,
  | "estiloBotao" | "estiloCapa" | "capaAltura" | "capaOverlay" | "estiloAbas" | "estiloCard" | "tamanhoFoto" | "posicaoFoto"
  | "mostrarNota" | "mostrarTempo" | "mostrarTaxa" | "mostrarBusca" | "mostrarDescricao" | "mostrarIconesCategoria">> = {
  estiloBotao: "solido",
  estiloCapa: "foto",
  capaAltura: "media",
  capaOverlay: 45,
  estiloAbas: "pilula",
  estiloCard: "sombra",
  tamanhoFoto: "media",
  posicaoFoto: "direita",
  mostrarNota: true,
  mostrarTempo: true,
  mostrarTaxa: true,
  mostrarBusca: true,
  mostrarDescricao: true,
  mostrarIconesCategoria: true,
};

export const temaCompleto = (t: Tema) => ({ ...TEMA_EXTRAS_PADRAO, ...t });

export const impressaoDe = (r: Pick<Restaurant, "impressao">): ConfigImpressao => ({ ...DEFAULT_IMPRESSAO, ...(r.impressao ?? {}) });
export const whatsappDe = (r: Pick<Restaurant, "whatsappConfig">): ConfigWhatsapp => ({
  ...DEFAULT_WHATSAPP,
  ...(r.whatsappConfig ?? {}),
  mensagens: { ...DEFAULT_MENSAGENS_WHATSAPP, ...(r.whatsappConfig?.mensagens ?? {}) },
});
export const onboardingDe = (r: Pick<Restaurant, "onboarding">): Onboarding => r.onboarding ?? DEFAULT_ONBOARDING_CONCLUIDO;

// ---------------------------------------------------------------------------
// Mensagens
// ---------------------------------------------------------------------------
export function aplicarModelo(modelo: string, vars: Record<string, string | number>) {
  return modelo.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export const MENSAGEM_POR_STATUS: Partial<Record<StatusPedido, keyof ConfigWhatsapp["mensagens"]>> = {
  novo: "pedidoRecebido",
  em_preparo: "emPreparo",
  pronto: "pronto",
  em_entrega: "saiuEntrega",
  concluido: "concluido",
  cancelado: "cancelado",
};

export function mensagemStatus(cfg: ConfigWhatsapp, status: StatusPedido, order: Order, restaurant: Pick<Restaurant, "nome" | "slug">, baseUrl: string) {
  const chave = MENSAGEM_POR_STATUS[status];
  if (!chave) return undefined;
  return aplicarModelo(cfg.mensagens[chave], {
    cliente: order.cliente.nome.split(" ")[0] ?? order.cliente.nome,
    numero: order.numero,
    restaurante: restaurant.nome,
    total: moeda(order.total),
    link: `${baseUrl.replace(/\/$/, "")}/${restaurant.slug}/pedido/${order.id}`,
    itens: order.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(", "),
  });
}

/** texto do pedido para o WhatsApp do restaurante (pedido pelo WhatsApp e aviso de pedido novo) */
export function pedidoParaWhatsapp(order: Order, restaurant: Pick<Restaurant, "nome">, linkPainel?: string) {
  const l: string[] = [];
  l.push(`*Pedido #${order.numero}* · ${restaurant.nome}`);
  l.push(`${TIPO_LABEL[order.tipo]}${order.mesa ? ` · Mesa ${order.mesa}` : ""}`);
  l.push("");
  for (const it of order.itens) {
    l.push(`${it.quantidade}x ${it.nome} — ${moeda(it.precoUnitario * it.quantidade)}`);
    for (const a of it.adicionais) l.push(`   + ${a.nome}${a.preco ? ` (${moeda(a.preco)})` : ""}`);
    if (it.observacao) l.push(`   _Obs.: ${it.observacao}_`);
  }
  l.push("");
  l.push(`Subtotal: ${moeda(order.subtotal)}`);
  if (order.taxaEntrega) l.push(`Entrega: ${moeda(order.taxaEntrega)}`);
  if (order.desconto) l.push(`Desconto${order.cupom ? ` (${order.cupom})` : ""}: -${moeda(order.desconto)}`);
  l.push(`*Total: ${moeda(order.total)}*`);
  l.push(`Pagamento: ${METODO_LABEL[order.metodoPagamento]}${order.trocoPara ? ` · troco para ${moeda(order.trocoPara)}` : ""}`);
  l.push("");
  l.push(`Cliente: ${order.cliente.nome} · ${telefone(order.cliente.telefone)}`);
  if (order.endereco) {
    const e = order.endereco;
    l.push(`Endereço: ${e.rua}, ${e.numero}${e.complemento ? ` – ${e.complemento}` : ""} · ${e.bairro}${e.referencia ? ` (ref.: ${e.referencia})` : ""}`);
  }
  if (order.observacao) l.push(`Obs.: ${order.observacao}`);
  if (linkPainel) {
    l.push("");
    l.push(linkPainel);
  }
  return l.join("\n");
}

// ---------------------------------------------------------------------------
// Comanda (texto monoespaçado para térmica 58/80 mm)
// ---------------------------------------------------------------------------
const colunas = (largura: 58 | 80) => (largura === 58 ? 32 : 48);

function linhaValor(esq: string, dir: string, cols: number) {
  const espaco = Math.max(1, cols - esq.length - dir.length);
  if (esq.length + dir.length + 1 > cols) return `${esq.slice(0, cols - dir.length - 1)} ${dir}`;
  return esq + " ".repeat(espaco) + dir;
}

function quebrar(texto: string, cols: number, recuo = "") {
  const out: string[] = [];
  let atual = "";
  for (const palavra of texto.split(/\s+/)) {
    if ((atual + " " + palavra).trim().length > cols - recuo.length) {
      if (atual) out.push(recuo + atual);
      atual = palavra;
    } else atual = (atual + " " + palavra).trim();
  }
  if (atual) out.push(recuo + atual);
  return out;
}

export interface ComandaOpcoes {
  largura: 58 | 80;
  mostrarPrecos: boolean;
  mensagemRodape?: string;
  /** imprime só os itens deste setor (produtos sem setor vão para a cozinha) */
  setor?: SetorImpressao;
  via?: number;
}

/** linhas da comanda; o agente converte em ESC/POS e o navegador em HTML monoespaçado */
export function comandaLinhas(order: Order, restaurant: Pick<Restaurant, "nome" | "telefone">, o: ComandaOpcoes) {
  const cols = colunas(o.largura);
  const sep = "-".repeat(cols);
  const centro = (t: string) => " ".repeat(Math.max(0, Math.floor((cols - t.length) / 2))) + t;
  const L: { texto: string; destaque?: boolean; grande?: boolean }[] = [];
  L.push({ texto: centro(restaurant.nome.slice(0, cols)), destaque: true });
  L.push({ texto: centro(telefone(restaurant.telefone)) });
  if (o.setor) L.push({ texto: centro(`[ ${o.setor.toUpperCase()} ]`), destaque: true });
  L.push({ texto: sep });
  L.push({ texto: centro(`PEDIDO #${order.numero}`), destaque: true, grande: true });
  const d = new Date(order.criadoEm);
  const quando = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  L.push({ texto: centro(`${TIPO_LABEL[order.tipo].toUpperCase()}${order.mesa ? ` MESA ${order.mesa}` : ""} · ${quando}`) });
  if (order.canal === "whatsapp") L.push({ texto: centro("(via WhatsApp)") });
  L.push({ texto: sep });
  L.push(...quebrar(`Cliente: ${order.cliente.nome}`, cols).map((t) => ({ texto: t })));
  L.push({ texto: `Tel: ${telefone(order.cliente.telefone)}` });
  if (order.endereco) {
    const e = order.endereco;
    L.push(...quebrar(`End: ${e.rua}, ${e.numero}${e.complemento ? ` - ${e.complemento}` : ""} - ${e.bairro}`, cols).map((t) => ({ texto: t })));
    if (e.referencia) L.push(...quebrar(`Ref: ${e.referencia}`, cols).map((t) => ({ texto: t })));
  }
  L.push({ texto: sep });
  const itens = o.setor ? order.itens.filter((i) => (i.setor ?? "cozinha") === o.setor) : order.itens;
  for (const it of itens) {
    const nome = `${it.quantidade}x ${it.nome}`;
    L.push({ texto: o.mostrarPrecos ? linhaValor(nome, moeda(it.precoUnitario * it.quantidade), cols) : nome, destaque: true });
    for (const a of it.adicionais) L.push(...quebrar(`+ ${a.nome}`, cols, "  ").map((t) => ({ texto: t })));
    if (it.observacao) L.push(...quebrar(`OBS: ${it.observacao}`, cols, "  ").map((t) => ({ texto: t, destaque: true })));
  }
  L.push({ texto: sep });
  if (o.mostrarPrecos && !o.setor) {
    L.push({ texto: linhaValor("Subtotal", moeda(order.subtotal), cols) });
    if (order.taxaEntrega) L.push({ texto: linhaValor("Entrega", moeda(order.taxaEntrega), cols) });
    if (order.desconto) L.push({ texto: linhaValor(`Desconto${order.cupom ? ` (${order.cupom})` : ""}`, `-${moeda(order.desconto)}`, cols) });
    L.push({ texto: linhaValor("TOTAL", moeda(order.total), cols), destaque: true, grande: true });
    L.push({ texto: sep });
  }
  L.push(...quebrar(`Pagamento: ${METODO_LABEL[order.metodoPagamento]}${order.trocoPara ? ` - troco p/ ${moeda(order.trocoPara)}` : ""}`, cols).map((t) => ({ texto: t })));
  if (order.observacao) L.push(...quebrar(`Obs: ${order.observacao}`, cols).map((t) => ({ texto: t, destaque: true })));
  if (o.mensagemRodape) {
    L.push({ texto: sep });
    L.push({ texto: centro(o.mensagemRodape.slice(0, cols)) });
  }
  if (o.via && o.via > 1) L.push({ texto: centro(`${o.via}a via`) });
  return L;
}
