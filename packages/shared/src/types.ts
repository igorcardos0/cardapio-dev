// Tipos de domínio do Cardápio Digital + PDV multi-restaurante.
// Toda entidade de restaurante carrega `restaurantId` (multi-tenant).
import type { PlanoId } from "./plans";
export type { PlanoId } from "./plans";

export type ID = string;
export type ISODate = string;

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo

export interface Horario {
  dia: DiaSemana;
  aberto: boolean;
  abre: string; // "18:00"
  fecha: string; // "23:30" (pode passar da meia-noite: "01:00")
}

export type FonteTema = "jakarta" | "inter" | "poppins" | "playfair" | "nunito" | "montserrat" | "dmsans" | "outfit" | "lora" | "bebas" | "fredoka" | "oswald";

export interface Tema {
  primary: string; // hex
  primaryForeground: string;
  background: string;
  card: string;
  accent: string;
  radius: number; // px
  fontFamily: FonteTema;
  modo: "claro" | "escuro";
  layoutProdutos: "lista" | "grade";
  mostrarDestaques: boolean;

  // ---- personalização avançada (todos opcionais; o cardápio usa defaults quando ausentes) ----
  /** cor secundária (selos, detalhes) */
  secondary?: string;
  /** cor do texto principal (default: derivada do modo) */
  texto?: string;
  /** fonte só dos títulos (default: fontFamily) */
  fonteTitulos?: FonteTema;
  estiloBotao?: "solido" | "contorno" | "pilula";
  estiloCapa?: "foto" | "cor" | "gradiente";
  capaAltura?: "baixa" | "media" | "alta";
  /** escurecimento da foto da capa, 0–80 (%) */
  capaOverlay?: number;
  estiloAbas?: "pilula" | "sublinhado" | "caixa";
  estiloCard?: "sombra" | "borda" | "plano";
  tamanhoFoto?: "pequena" | "media" | "grande";
  posicaoFoto?: "direita" | "esquerda";
  mostrarNota?: boolean;
  mostrarTempo?: boolean;
  mostrarTaxa?: boolean;
  mostrarBusca?: boolean;
  mostrarDescricao?: boolean;
  mostrarIconesCategoria?: boolean;
  /** faixa de aviso no topo do cardápio (ex.: promoção do dia) */
  avisoTopo?: { ativo: boolean; texto: string; cor?: string };
  mensagemBoasVindas?: string;
  rodapeTexto?: string;
  redes?: { instagram?: string; facebook?: string; tiktok?: string; site?: string };
  faviconUrl?: string;
}

export type StatusRestaurante = "ativo" | "suspenso" | "trial";

export type Segmento = "hamburgueria" | "japones" | "pizzaria" | "acai" | "marmita" | "padaria" | "outro";

export interface Endereco {
  rua: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep?: string;
  referencia?: string;
}

export type MetodoPagamento = "pix_online" | "cartao_online" | "dinheiro" | "cartao_entrega" | "pix_entrega";

export interface ConfigEntrega {
  entregaAtiva: boolean;
  retiradaAtiva: boolean;
  mesaAtiva: boolean;
  tempoEntregaMin: number;
  tempoEntregaMax: number;
}

export type ProvedorPagamento = "mock" | "mercadopago";

export interface ConfigPagamento {
  metodos: Record<MetodoPagamento, boolean>;
  chavePix: string;
  tipoChavePix: "cnpj" | "email" | "telefone" | "aleatoria";
  contaConectada: boolean;
  parcelasMax: number;
  /** quem processa Pix/cartão online. "mock" = simulado (demonstração) */
  provedor?: ProvedorPagamento;
  mercadopago?: {
    publicKey?: string;
    /** o access token fica só no servidor; a API devolve apenas se está configurado */
    tokenConfigurado?: boolean;
    /** true = credenciais de teste (sandbox) */
    teste?: boolean;
  };
}

// ---- impressão de pedidos ----
export type SetorImpressao = "cozinha" | "balcao" | "bar";

export interface Impressora {
  id: ID;
  nome: string;
  /** rede = IP:porta (ESC/POS, normalmente 9100); windows = nome da impressora instalada no PC do agente */
  destino: "rede" | "windows";
  endereco: string;
  setores: SetorImpressao[];
  ativa: boolean;
}

export interface ConfigImpressao {
  /** navegador = imprime pelo painel aberto (window.print; silencioso com Chrome --kiosk-printing); agente = app local recebe e imprime direto na térmica */
  modo: "desligado" | "navegador" | "agente";
  automatico: "nunca" | "ao_receber" | "ao_aceitar";
  vias: number;
  largura: 58 | 80;
  imprimirLogo: boolean;
  mostrarPrecos: boolean;
  mensagemRodape?: string;
  impressoras: Impressora[];
  /** token do agente local (gerado pela API; exibido só ao gerar) */
  agenteConfigurado?: boolean;
  agenteVistoEm?: ISODate;
}

// ---- WhatsApp ----
export type ProvedorWhatsapp = "desligado" | "link" | "meta" | "evolution";

export interface ConfigWhatsapp {
  /** sistema = cliente finaliza no site; whatsapp = pedido entra no sistema e abre o WhatsApp do restaurante com a mensagem pronta; ambos = cliente escolhe */
  modoPedido: "sistema" | "whatsapp" | "ambos";
  /** envio automático de mensagens: link = manual (botão no painel abre wa.me); meta = API oficial (Cloud API); evolution = Evolution API */
  provedor: ProvedorWhatsapp;
  notificarRestaurante: boolean;
  notificarCliente: boolean;
  /** número que recebe os avisos de pedido novo (default: whatsapp do restaurante) */
  numeroNotificacao?: string;
  meta?: { phoneNumberId?: string; tokenConfigurado?: boolean };
  evolution?: { url?: string; instancia?: string; tokenConfigurado?: boolean };
  /** modelos com variáveis {cliente} {numero} {restaurante} {total} {link} {itens} */
  mensagens: {
    pedidoRecebido: string;
    emPreparo: string;
    pronto: string;
    saiuEntrega: string;
    concluido: string;
    cancelado: string;
  };
}

// ---- cadastro do cliente (SaaS) e etapas de configuração ----
export type EtapaOnboarding = "dados" | "aparencia" | "cardapio" | "entrega" | "pagamentos" | "integracoes" | "publicar";

export interface DadosCadastrais {
  tipo: "cnpj" | "cpf";
  documento: string;
  razaoSocial?: string;
  nomeFantasia?: string;
  inscricaoEstadual?: string;
  responsavel?: string;
  emailFinanceiro?: string;
  observacoes?: string;
}

export interface Onboarding {
  concluidas: EtapaOnboarding[];
  /** cardápio público visível. Antes de publicar, a página mostra "em breve" (o dono/admin vê normalmente) */
  publicado: boolean;
  publicadoEm?: ISODate;
}

export interface Pixels {
  metaPixelId?: string;
  ga4Id?: string;
  googleAdsId?: string;
}

export interface Restaurant {
  id: ID;
  slug: string;
  nome: string;
  descricao: string;
  segmento: Segmento;
  logoUrl: string; // pode ser data URL (svg gerado/upload)
  capaUrl: string;
  tema: Tema;
  telefone: string;
  whatsapp: string;
  email: string;
  dono: { nome: string; email: string; whatsapp: string };
  endereco: Endereco;
  horarios: Horario[];
  status: StatusRestaurante;
  plano: PlanoId;
  dataCriacao: ISODate;
  /** "auto" segue o horário; "aberto"/"fechado" força manualmente */
  aberturaManual: "auto" | "aberto" | "fechado";
  /** Pausa de recebimento de pedidos pelo painel */
  pedidosPausados: boolean;
  pedidoMinimo: number;
  tempoPreparo: number; // min
  nota: number;
  avaliacoes: number;
  entrega: ConfigEntrega;
  pagamento: ConfigPagamento;
  pixels: Pixels;
  impressao?: ConfigImpressao;
  whatsappConfig?: ConfigWhatsapp;
  cadastro?: DadosCadastrais;
  onboarding?: Onboarding;
}

export interface Category {
  id: ID;
  restaurantId: ID;
  nome: string;
  icone: string; // nome do ícone lucide (ex.: "Beef")
  ordem: number;
  ativa: boolean;
}

export type Selo = "mais-pedido" | "novo" | "promo" | "vegano" | "picante";

export interface Addon {
  id: ID;
  nome: string;
  preco: number;
}

export interface AddonGroup {
  id: ID;
  nome: string;
  min: number;
  max: number;
  obrigatorio: boolean;
  opcoes: Addon[];
}

export interface Product {
  id: ID;
  restaurantId: ID;
  categoryId: ID;
  nome: string;
  descricao: string;
  preco: number;
  precoPromocional?: number;
  imagemUrl: string;
  selos: Selo[];
  disponivel: boolean;
  destaque: boolean;
  ordem: number;
  grupos: AddonGroup[];
  /** setor de produção para impressão separada (default: cozinha) */
  setor?: SetorImpressao;
}

export interface DeliveryZone {
  id: ID;
  restaurantId: ID;
  bairro: string;
  taxa: number;
  tempoMin: number;
  tempoMax: number;
  ativa: boolean;
}

export interface Customer {
  id: ID;
  restaurantId: ID;
  nome: string;
  telefone: string; // só dígitos
  enderecos: Endereco[];
  totalPedidos: number;
  totalGasto: number;
  ticketMedio: number;
  ultimoPedido?: ISODate;
  primeiroPedido?: ISODate;
}

export interface OrderItemAddon {
  grupo: string;
  nome: string;
  preco: number;
}

export interface OrderItem {
  id: ID;
  productId: ID;
  nome: string;
  imagemUrl?: string;
  precoUnitario: number; // preço base + adicionais
  quantidade: number;
  adicionais: OrderItemAddon[];
  observacao?: string;
  setor?: SetorImpressao;
}

export type TipoPedido = "entrega" | "retirada" | "mesa";

export type StatusPedido =
  | "aguardando_pagamento"
  | "novo"
  | "em_preparo"
  | "pronto"
  | "em_entrega"
  | "concluido"
  | "cancelado";

export interface StatusHistorico {
  status: StatusPedido;
  em: ISODate;
  motivo?: string;
}

export type OrigemNormalizada =
  | "instagram"
  | "facebook"
  | "google"
  | "tiktok"
  | "whatsapp"
  | "site_proprio"
  | "qr_mesa"
  | "direto"
  | "outro";

export interface OrderOrigem {
  origem: OrigemNormalizada;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  linkId?: ID;
  sessionId?: ID;
  passouLanding: boolean;
}

export interface Order {
  id: ID;
  numero: number;
  restaurantId: ID;
  customerId: ID;
  cliente: { nome: string; telefone: string };
  itens: OrderItem[];
  tipo: TipoPedido;
  mesa?: string;
  endereco?: Endereco;
  subtotal: number;
  taxaEntrega: number;
  desconto: number;
  total: number;
  cupom?: string;
  status: StatusPedido;
  historico: StatusHistorico[];
  paymentId: ID;
  metodoPagamento: MetodoPagamento;
  trocoPara?: number;
  origem: OrderOrigem;
  criadoEm: ISODate;
  observacao?: string;
  /** pedido simulado entrando "ao vivo" */
  aoVivo?: boolean;
  /** por onde o pedido foi finalizado */
  canal?: "sistema" | "whatsapp";
  /** link de pagamento do provedor (cartão via Mercado Pago Checkout) */
  linkPagamento?: string;
}

export type StatusPagamento = "pendente" | "pago" | "expirado" | "estornado" | "falhou";

export type PixEventoTipo = "gerado" | "visualizado" | "pago" | "webhook_recebido" | "expirado";

export interface Payment {
  id: ID;
  orderId: ID;
  restaurantId: ID;
  metodo: MetodoPagamento;
  status: StatusPagamento;
  valor: number;
  taxaPlataforma: number;
  valorLiquido: number;
  gateway: "mockpay" | "mercadopago";
  criadoEm: ISODate;
  pagoEm?: ISODate;
  // Pix
  txid?: string;
  e2eId?: string;
  copiaECola?: string;
  /** QR Code em PNG base64 devolvido pelo provedor (Mercado Pago) */
  qrCodeBase64?: string;
  /** provedor que processou e id do pagamento nele */
  provedor?: ProvedorPagamento;
  provedorId?: string;
  /** link de checkout do provedor (cartão) */
  linkPagamento?: string;
  expiraEm?: ISODate;
  pixEventos?: { tipo: PixEventoTipo; em: ISODate }[];
  /** Pix expirado que depois virou pedido pago por outro método */
  recuperadoPor?: MetodoPagamento;
  // Cartão
  bandeira?: string;
  ultimos4?: string;
  parcelas?: number;
  /** divergência de conciliação (mock) */
  conciliado: boolean;
}

export interface Coupon {
  id: ID;
  restaurantId: ID;
  codigo: string;
  tipo: "percentual" | "valor";
  valor: number;
  minimo: number;
  validade: ISODate;
  usos: number;
  limite: number; // 0 = ilimitado
  ativo: boolean;
  receitaGerada: number;
}

export interface LandingPage {
  restaurantId: ID;
  ativa: boolean;
  titulo: string;
  subtitulo: string;
  imagemFundoUrl: string;
  videoFundoUrl?: string;
  textoBotao: string;
  destaque?: string;
  mostrarHorario: boolean;
  mostrarEndereco: boolean;
  mostrarWhatsapp: boolean;
}

export type DestinoLink = "landing" | "cardapio" | "produto";

export interface TrackedLink {
  id: ID;
  restaurantId: ID;
  nome: string;
  destino: DestinoLink;
  productId?: ID;
  preset: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content?: string;
  utm_term?: string;
  urlFinal: string;
  criadoEm: ISODate;
  cliques: number;
  visitasCardapio: number;
  pedidos: number;
  receita: number;
  /** cliques por dia (últimos 14 dias) para mini-gráfico */
  tendencia: number[];
}

export type Dispositivo = "mobile" | "desktop" | "tablet";

export interface TrackingSession {
  sessionId: ID;
  restaurantId: ID;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  referrer?: string;
  linkId?: ID;
  paginaEntrada: "landing" | "cardapio";
  origem: OrigemNormalizada;
  dispositivo: Dispositivo;
  primeiraVisita: ISODate;
  ultimaVisita: ISODate;
  /** primeiro e último toque (para atribuição) */
  firstTouch: { origem: OrigemNormalizada; campanha?: string };
  lastTouch: { origem: OrigemNormalizada; campanha?: string };
}

export interface OrderAttribution {
  orderId: ID;
  restaurantId: ID;
  sessionId: ID;
  firstTouch: { origem: OrigemNormalizada; campanha?: string };
  lastTouch: { origem: OrigemNormalizada; campanha?: string };
  passouLanding: boolean;
  linkId?: ID;
  dispositivo: Dispositivo;
  primeiraVisita: ISODate;
  /** minutos entre primeira visita e pagamento */
  minutosAteCompra: number;
}

export type FunnelEventType =
  | "landing_visita"
  | "landing_clique_pedido"
  | "visita_cardapio"
  | "ver_produto"
  | "add_sacola"
  | "inicio_checkout"
  | "pagamento_gerado"
  | "pedido_pago";

export interface FunnelEvent {
  id: ID;
  tipo: FunnelEventType;
  em: ISODate;
  sessionId: ID;
  restaurantId: ID;
  meta?: { productId?: ID; produto?: string; valor?: number; orderId?: ID; linkId?: ID; metodo?: MetodoPagamento };
}

/** Agregado diário do funil (histórico gerado pelo seed — evita milhões de eventos crus) */
export interface FunnelDaily {
  restaurantId: ID;
  data: string; // yyyy-MM-dd
  origem: OrigemNormalizada;
  campanha?: string;
  counts: Record<FunnelEventType, number>;
  mobile: number;
  desktop: number;
}

export interface JourneyStep {
  tipo: FunnelEventType | "clique_anuncio";
  em: ISODate;
  descricao: string;
}

export type StatusAssinatura = "ativa" | "inadimplente" | "trial" | "cancelada";

export interface Invoice {
  id: ID;
  competencia: string; // "2026-10"
  valor: number;
  vencimento: ISODate;
  status: "paga" | "aberta" | "atrasada";
  pagaEm?: ISODate;
}

export interface Subscription {
  restaurantId: ID;
  plano: PlanoId;
  valor: number;
  status: StatusAssinatura;
  proximoVencimento: ISODate;
  trialAte?: ISODate;
  faturas: Invoice[];
}

export interface PlatformSettings {
  nome: string;
  taxaTransacao: number; // % sobre pagamentos online
  precos: Record<PlanoId, number>;
  diasTrial: number;
}

export interface ActivityLog {
  id: ID;
  restaurantId?: ID;
  em: ISODate;
  autor: string;
  acao: string;
}

/** Investimento em mídia por campanha (Premium: ROI, ROAS, custo por pedido) */
export interface AdSpend {
  id: ID;
  restaurantId: ID;
  campanha: string; // utm_campaign
  plataforma: "meta" | "google" | "tiktok" | "outro";
  inicio: ISODate;
  fim: ISODate;
  valor: number;
}

export type Role = "cliente" | "dono" | "admin";

export interface User {
  id: ID;
  email: string;
  nome: string;
  role: Exclude<Role, "cliente">;
  restaurantId?: ID;
}

export interface AuthSession {
  role: Role;
  restaurantId?: ID;
  nome: string;
  email?: string;
  /** JWT da API (dono/admin) */
  token?: string;
  /** admin vendo o painel como um restaurante */
  impersonando?: boolean;
}
