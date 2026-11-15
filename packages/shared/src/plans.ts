/** Planos comerciais e os recursos que cada um libera (fonte única para web e API). */

export type PlanoId = "basico" | "profissional" | "premium";

export type Recurso =
  | "cardapio"
  | "pdv"
  | "pagamentos_online"
  | "entregas"
  | "cupons"
  | "clientes"
  | "relatorios"
  | "aparencia"
  | "landing"
  | "links_rastreados"
  | "funil_atribuicao"
  | "paginas_extras"
  | "roi_campanhas"
  | "gestao_trafego"
  | "suporte_prioritario";

export interface Plano {
  id: PlanoId;
  nome: string;
  preco: number; // mensal
  implementacao: number; // 0 = inclusa
  resumo: string;
  paraQuem: string;
  destaque?: boolean;
  /** observação de preço (ex.: verba de anúncios à parte) */
  obs?: string;
  recursos: Recurso[];
  inclui: string[];
}

const BASICO: Recurso[] = ["cardapio", "pdv", "pagamentos_online", "entregas", "cupons", "clientes", "relatorios", "aparencia"];
const PROFISSIONAL: Recurso[] = [...BASICO, "landing", "links_rastreados", "funil_atribuicao", "paginas_extras"];
const PREMIUM: Recurso[] = [...PROFISSIONAL, "roi_campanhas", "gestao_trafego", "suporte_prioritario"];

export const PLANOS: Record<PlanoId, Plano> = {
  basico: {
    id: "basico",
    nome: "Básico",
    preco: 149,
    implementacao: 497,
    resumo: "Cardápio digital + PDV para sair da comissão",
    paraQuem: "Quem quer um canal próprio de pedidos, sem comissão",
    recursos: BASICO,
    inclui: [
      "Cardápio digital com a marca do restaurante",
      "PDV: pedidos ao vivo com som, kanban e comanda",
      "Pix e cartão online integrados",
      "Entregas por bairro, retirada e mesa",
      "Cupons e cadastro de clientes",
      "Relatórios de vendas",
    ],
    obs: "Implementação de R$ 497 (isenta no plano anual)",
  },
  profissional: {
    id: "profissional",
    nome: "Profissional",
    preco: 279,
    implementacao: 0,
    destaque: true,
    resumo: "Sistema + página de venda + rastreamento de campanhas",
    paraQuem: "Quem divulga no Instagram, Google ou WhatsApp e quer medir",
    recursos: PROFISSIONAL,
    inclui: [
      "Tudo do Básico",
      "Página de venda (landing) feita e atualizada pela nossa equipe",
      "Links rastreados por campanha e QR Codes",
      "Funil completo e atribuição primeiro × último toque",
      "Novas páginas de venda a custo baixo",
      "Implementação inclusa",
    ],
  },
  premium: {
    id: "premium",
    nome: "Premium",
    preco: 1390,
    implementacao: 0,
    resumo: "Tudo + gestão de tráfego pago com ROI por campanha",
    paraQuem: "Quem quer crescer com anúncios e saber o lucro de cada real investido",
    recursos: PREMIUM,
    inclui: [
      "Tudo do Profissional",
      "Gestão de tráfego pago (Meta, Google e TikTok) pela nossa equipe",
      "Painel de ROI: investimento, custo por pedido, ROAS e lucro por campanha",
      "Relatório mensal de resultados",
      "Suporte prioritário",
    ],
    obs: "Verba de anúncios paga à parte, direto às plataformas",
  },
};

export const PLANOS_ORDEM: PlanoId[] = ["basico", "profissional", "premium"];

export const temRecurso = (plano: PlanoId | undefined, recurso: Recurso) => !!plano && PLANOS[plano]?.recursos.includes(recurso);

/** menor plano que libera o recurso (para mensagens de upgrade) */
export const planoMinimo = (recurso: Recurso): PlanoId => PLANOS_ORDEM.find((p) => PLANOS[p].recursos.includes(recurso)) ?? "premium";

export const RECURSO_LABEL: Record<Recurso, string> = {
  cardapio: "Cardápio digital",
  pdv: "PDV e pedidos",
  pagamentos_online: "Pagamentos online",
  entregas: "Entregas",
  cupons: "Cupons",
  clientes: "Clientes",
  relatorios: "Relatórios",
  aparencia: "Aparência",
  landing: "Landing page",
  links_rastreados: "Links rastreados",
  funil_atribuicao: "Funil e atribuição",
  paginas_extras: "Páginas de venda extras",
  roi_campanhas: "ROI por campanha",
  gestao_trafego: "Gestão de tráfego pago",
  suporte_prioritario: "Suporte prioritário",
};
