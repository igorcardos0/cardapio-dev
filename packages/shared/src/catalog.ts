import type { AddonGroup, Segmento, Selo, Tema } from "./types";

export const img = (id: string, w = 600) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export const IMG = {
  burger1: "1568901346375-23c9450c58cd",
  burger2: "1550547660-d9450f859349",
  burger3: "1571091718767-18b5b1457add",
  burger4: "1553979459-d2229ba7433b",
  burger5: "1594212699903-ec8a3eca50f5",
  burger6: "1586190848861-99aa4a171e90",
  burger7: "1572802419224-296b0aeee0d9",
  burger8: "1607013251379-e6eecfffe234",
  burger9: "1585238342024-78d387f4a707",
  veggie: "1520072959219-c595dc870360",
  fries1: "1573080496219-bb080dd4f877",
  fries2: "1630384060421-cb20d0e0649d",
  fries3: "1541592106381-b31e9677c0e5",
  onion: "1639024471283-03518883512d",
  shake1: "1572490122747-3968b75cc699",
  shake2: "1579954115545-a95591f28bfc",
  soda: "1622483767028-3f66f32aef97",
  coke: "1554866585-cd94860890b7",
  juice: "1600271886742-f049cd451bba",
  brownie1: "1606313564200-e75d5e30476c",
  brownie2: "1564355808539-22fda35bed7e",
  sushi1: "1579871494447-9811cf80d66c",
  sushi2: "1553621042-f6e147245754",
  sushi3: "1617196034796-73dfa7b1fd56",
  sushi4: "1611143669185-af224c5e3252",
  sushi5: "1583623025817-d180a2221d0a",
  sushi6: "1562158074-d49fbeffcc91",
  sushi7: "1559410545-0bdcd187e0a6",
  ramen1: "1534482421-64566f976cfa",
  ramen2: "1569718212165-3a8278d5f624",
  pizza1: "1513104890138-7c749659a591",
  pizza2: "1565299624946-b28f40a0ae38",
  pizza3: "1574071318508-1cdbab80d002",
  pizza4: "1604068549290-dea0e4a305ca",
  pizza5: "1593560708920-61dd98c46a4e",
  pizza6: "1571407970349-bc81e7e96d47",
  pizza7: "1595854341625-f33ee10dbf94",
  pasta1: "1621996346565-e3dbc646d9a9",
  pasta2: "1473093295043-cdd812d0e601",
  acai1: "1590301157890-4810ed352733",
  acai2: "1615478503562-ec2d8aa0e24e",
  bowl1: "1511690743698-d9d85f2fbf38",
  bowl2: "1546039907-7fa05f864c02",
  berries: "1488477181946-6428a0291777",
  smoothie: "1505252585461-04db1eb84625",
  salad1: "1512621776951-a57141f2eefd",
  salad2: "1546069901-ba9599a7e63c",
  salad3: "1540189549336-e6e99c3679fe",
  fit1: "1490645935967-10de6ba17061",
  fit2: "1547592180-85f173990554",
  fit3: "1604908176997-125f25cc6f3d",
  meat: "1504674900247-0877df9cc836",
  pancakes: "1567620905732-2d1ec7ab7445",
  eggs: "1482049016688-2d3e1b311543",
  bread: "1509440159596-0249088772ff",
  croissant: "1555507036-ab1f4038808a",
  bakery: "1517433670267-08bbd4be890f",
  coffee1: "1495474472287-4d71bcdd2085",
  coffee2: "1509042239860-f550ce710b93",
  cookies: "1558961363-fa8fdf82db35",
  cake: "1578985545062-69928b1d9587",
  frenchToast: "1484723091739-30a097e8f929",
  breakfast: "1525351484163-7529414344d8",
  restaurant1: "1517248135467-4c7edcad34c4",
  restaurant2: "1414235077428-338989a2e8c0",
} as const;

export interface CatalogProduct {
  nome: string;
  descricao: string;
  preco: number;
  promo?: number;
  img: string;
  selos?: Selo[];
  destaque?: boolean;
  grupos?: AddonGroup[];
}

export interface CatalogCategory {
  nome: string;
  icone: string;
  produtos: CatalogProduct[];
}

export interface CatalogRestaurant {
  slug: string;
  nome: string;
  descricao: string;
  segmento: Segmento;
  tema: Tema;
  capa: string;
  bairro: string;
  rua: string;
  numero: string;
  telefone: string;
  dono: { nome: string; email: string };
  pedidoMinimo: number;
  tempoPreparo: number;
  nota: number;
  avaliacoes: number;
  /** pedidos médios por dia (volume de seed) */
  volume: number;
  /** turnos de funcionamento */
  turnos: "almoco" | "jantar" | "ambos" | "dia";
  landing: { titulo: string; subtitulo: string; destaque?: string; imagem: string };
  categorias: CatalogCategory[];
}

let gid = 0;
const g = (nome: string, min: number, max: number, opcoes: [string, number][]): AddonGroup => ({
  id: `grp_${++gid}`,
  nome,
  min,
  max,
  obrigatorio: min > 0,
  opcoes: opcoes.map(([n, p], i) => ({ id: `opt_${gid}_${i}`, nome: n, preco: p })),
});

const ponto = () => g("Ponto da carne", 1, 1, [["Mal passado", 0], ["Ao ponto", 0], ["Bem passado", 0]]);
const adicionaisBurger = () =>
  g("Adicionais", 0, 5, [["Bacon extra", 5], ["Cheddar extra", 4], ["Ovo", 3], ["Cebola caramelizada", 3.5], ["Blend extra 90g", 9], ["Picles", 2]]);
const bebidaCombo = () =>
  g("Escolha a bebida do combo", 1, 1, [["Coca-Cola lata", 0], ["Coca Zero lata", 0], ["Guaraná lata", 0], ["Suco de laranja 300ml", 3]]);
const molhos = () => g("Molhos", 0, 3, [["Maionese da casa", 0], ["Barbecue", 0], ["Cheddar cremoso", 3], ["Maionese de alho", 0]]);

const sizeAcai = () => g("Tamanho", 1, 1, [["300 ml", 0], ["500 ml", 6], ["700 ml", 11]]);
const compAcai = () =>
  g("Complementos (até 4 grátis)", 0, 4, [["Granola", 0], ["Banana", 0], ["Leite em pó", 0], ["Paçoca", 0], ["Morango", 0], ["Leite condensado", 0]]);
const coberturaAcai = () => g("Turbine seu açaí", 0, 3, [["Nutella", 6], ["Kit Kat", 5], ["Ninho trufado", 5], ["Creme de pistache", 8]]);

const borda = () => g("Borda", 0, 1, [["Catupiry", 10], ["Cheddar", 10], ["Chocolate", 12]]);
const tamanhoPizza = () => g("Tamanho", 1, 1, [["Grande (8 fatias)", 0], ["Broto (4 fatias)", -18]]);

const molhoSushi = () => g("Molhos extras", 0, 3, [["Shoyu light", 0], ["Tarê", 2], ["Molho spicy", 3], ["Cream cheese extra", 5]]);
const hashiTalher = () => g("Hashi e talheres", 1, 1, [["Enviar hashi", 0], ["Não enviar (sustentável)", 0]]);

const acompFit = () => g("Acompanhamento", 1, 2, [["Arroz integral", 0], ["Batata-doce", 0], ["Legumes no vapor", 0], ["Purê de mandioquinha", 0], ["Quinoa", 2]]);

const paoChapa = () => g("Na chapa com", 0, 2, [["Requeijão", 2], ["Queijo minas", 3.5], ["Presunto", 3]]);

const T = (t: Partial<Tema> & Pick<Tema, "primary" | "primaryForeground" | "background" | "card" | "accent" | "modo">): Tema => ({
  radius: 14,
  fontFamily: "jakarta",
  layoutProdutos: "lista",
  mostrarDestaques: true,
  ...t,
});

export const CATALOG: CatalogRestaurant[] = [
  {
    slug: "brasa-burger",
    nome: "Brasa Burger",
    descricao: "Smash burgers na brasa, blend da casa e pão brioche feito todo dia.",
    segmento: "hamburgueria",
    tema: T({ primary: "#C2410C", primaryForeground: "#FFFFFF", background: "#FFF8F3", card: "#FFFFFF", accent: "#FDBA74", modo: "claro", radius: 16 }),
    capa: IMG.burger4,
    bairro: "Centro",
    rua: "Rua Candelária",
    numero: "512",
    telefone: "19998761234",
    dono: { nome: "Rafael Moreira", email: "rafael@brasaburger.com.br" },
    pedidoMinimo: 25,
    tempoPreparo: 20,
    nota: 4.8,
    avaliacoes: 1284,
    volume: 46,
    turnos: "ambos",
    landing: {
      titulo: "O smash mais suculento de Indaiatuba",
      subtitulo: "Blend na brasa, cheddar derretendo e entrega em até 40 min.",
      destaque: "Frete grátis acima de R$ 60",
      imagem: IMG.burger1,
    },
    categorias: [
      {
        nome: "Combos",
        icone: "Package",
        produtos: [
          { nome: "Combo Casal", descricao: "2 Smash Duplo + batata grande + 2 refrigerantes lata.", preco: 89.9, promo: 79.9, img: IMG.burger6, selos: ["mais-pedido", "promo"], destaque: true, grupos: [bebidaCombo(), g("Segunda bebida", 1, 1, [["Coca-Cola lata", 0], ["Guaraná lata", 0], ["Coca Zero lata", 0]])] },
          { nome: "Combo Smash", descricao: "Smash Duplo + batata média + refrigerante lata.", preco: 46.9, img: IMG.burger2, selos: ["mais-pedido"], grupos: [ponto(), bebidaCombo(), adicionaisBurger()] },
          { nome: "Combo Brasa Bacon", descricao: "Brasa Bacon + batata média com cheddar e bacon + refrigerante.", preco: 54.9, img: IMG.burger3, grupos: [ponto(), bebidaCombo()] },
          { nome: "Combo Kids", descricao: "Cheeseburger simples, batata pequena, suco e um brinde.", preco: 32.9, img: IMG.burger8, selos: ["novo"], grupos: [g("Suco", 1, 1, [["Uva", 0], ["Laranja", 0], ["Maçã", 0]])] },
        ],
      },
      {
        nome: "Burgers",
        icone: "Beef",
        produtos: [
          { nome: "Smash Duplo", descricao: "2 blends smash 90g, cheddar inglês, cebola na chapa e molho da casa no brioche.", preco: 32.9, img: IMG.burger2, selos: ["mais-pedido"], destaque: true, grupos: [ponto(), adicionaisBurger()] },
          { nome: "Brasa Bacon", descricao: "Blend 160g na brasa, bacon crocante, cheddar, cebola caramelizada e barbecue.", preco: 43.9, promo: 36.9, img: IMG.burger3, selos: ["promo"], destaque: true, grupos: [ponto(), adicionaisBurger()] },
          { nome: "X-Costela", descricao: "Costela desfiada 12h, queijo prato, cebola roxa e maionese defumada.", preco: 38.9, img: IMG.burger5, selos: ["novo"], destaque: true, grupos: [adicionaisBurger()] },
          { nome: "Cheddar Melt", descricao: "Blend 160g afogado no cheddar cremoso com cebola crispy.", preco: 34.9, img: IMG.burger7, grupos: [ponto(), adicionaisBurger()] },
          { nome: "Veggie Burger", descricao: "Hambúrguer de grão-de-bico e cogumelos, rúcula, tomate e maionese vegana.", preco: 29.9, img: IMG.veggie, selos: ["vegano"], grupos: [g("Adicionais", 0, 3, [["Queijo vegano", 5], ["Abacate", 4], ["Cebola caramelizada", 3.5]])] },
          { nome: "Picanha Burger", descricao: "Blend de picanha 180g, queijo coalho, vinagrete e farofa de bacon.", preco: 44.9, img: IMG.burger1, grupos: [ponto(), adicionaisBurger()] },
          { nome: "Diablo", descricao: "Blend 160g, pimenta jalapeño, pepper jack e maionese de chipotle.", preco: 37.9, img: IMG.burger9, selos: ["picante"], grupos: [ponto(), adicionaisBurger()] },
          { nome: "Cheeseburger Clássico", descricao: "Blend 120g, queijo prato, picles, ketchup e mostarda.", preco: 24.9, img: IMG.burger8, grupos: [ponto(), adicionaisBurger()] },
          { nome: "Triplo Smash", descricao: "3 smash 90g, triplo cheddar e bacon. Para os fortes.", preco: 42.9, img: IMG.burger6, grupos: [ponto(), adicionaisBurger()] },
        ],
      },
      {
        nome: "Acompanhamentos",
        icone: "Utensils",
        produtos: [
          { nome: "Batata Frita Média", descricao: "Batata palito crocante com sal de ervas. Serve 1 pessoa.", preco: 16.9, img: IMG.fries1, grupos: [molhos()] },
          { nome: "Batata Cheddar & Bacon", descricao: "Batata grande coberta com cheddar cremoso e bacon em cubos.", preco: 28.9, img: IMG.fries3, selos: ["mais-pedido"], grupos: [molhos()] },
          { nome: "Onion Rings", descricao: "10 anéis de cebola empanados na cerveja, com barbecue.", preco: 21.9, img: IMG.onion, grupos: [molhos()] },
          { nome: "Batata Rústica", descricao: "Batata com casca, alecrim e alho assado.", preco: 19.9, img: IMG.fries2, selos: ["vegano"], grupos: [molhos()] },
          { nome: "Nuggets de Frango (10un)", descricao: "Nuggets crocantes com molho mostarda e mel.", preco: 22.9, img: IMG.fries3 },
        ],
      },
      {
        nome: "Bebidas",
        icone: "CupSoda",
        produtos: [
          { nome: "Coca-Cola lata 350ml", descricao: "Geladinha.", preco: 6.9, img: IMG.coke },
          { nome: "Guaraná Antarctica lata", descricao: "350 ml.", preco: 6.5, img: IMG.soda },
          { nome: "Suco de Laranja 500ml", descricao: "Natural, feito na hora.", preco: 11.9, img: IMG.juice, selos: ["vegano"] },
          { nome: "Água com gás 500ml", descricao: "Crystal.", preco: 4.9, img: IMG.soda },
          { nome: "Coca-Cola 2L", descricao: "Para a família.", preco: 14.9, img: IMG.coke },
        ],
      },
      {
        nome: "Milkshakes",
        icone: "IceCreamCone",
        produtos: [
          { nome: "Milkshake Ovomaltine", descricao: "500 ml, sorvete de baunilha com Ovomaltine crocante.", preco: 22.9, img: IMG.shake1, selos: ["mais-pedido"], destaque: true },
          { nome: "Milkshake Nutella", descricao: "500 ml, cremoso, com calda de Nutella.", preco: 24.9, img: IMG.shake2 },
          { nome: "Milkshake Morango", descricao: "500 ml, morangos frescos e chantilly.", preco: 21.9, img: IMG.shake2 },
        ],
      },
      {
        nome: "Sobremesas",
        icone: "Cake",
        produtos: [
          { nome: "Brownie com Sorvete", descricao: "Brownie de chocolate meio amargo quentinho com bola de sorvete.", preco: 19.9, img: IMG.brownie1 },
          { nome: "Brownie Tradicional", descricao: "Úmido por dentro, casquinha por fora.", preco: 12.9, img: IMG.brownie2 },
          { nome: "Cookie Gigante", descricao: "Gotas de chocolate belga.", preco: 9.9, img: IMG.cookies, selos: ["novo"] },
        ],
      },
    ],
  },
  {
    slug: "sakura-sushi",
    nome: "Sakura Sushi",
    descricao: "Culinária japonesa contemporânea com peixe fresco todos os dias.",
    segmento: "japones",
    tema: T({ primary: "#DC2626", primaryForeground: "#FFFFFF", background: "#0B0B0C", card: "#17171A", accent: "#F87171", modo: "escuro", radius: 10, fontFamily: "inter" }),
    capa: IMG.sushi1,
    bairro: "Jardim Pau Preto",
    rua: "Av. Presidente Kennedy",
    numero: "1890",
    telefone: "19997652211",
    dono: { nome: "Akira Tanaka", email: "akira@sakurasushi.com.br" },
    pedidoMinimo: 50,
    tempoPreparo: 30,
    nota: 4.9,
    avaliacoes: 862,
    volume: 28,
    turnos: "jantar",
    landing: { titulo: "Sushi fresco, entregue em 40 minutos", subtitulo: "Salmão selecionado, arroz no ponto e combinados generosos.", destaque: "10% off no primeiro pedido: SAKURA10", imagem: IMG.sushi3 },
    categorias: [
      {
        nome: "Combinados",
        icone: "Package",
        produtos: [
          { nome: "Combinado Sakura 30 peças", descricao: "10 sashimis, 8 uramakis, 8 hossomakis e 4 niguiris.", preco: 119.9, img: IMG.sushi1, selos: ["mais-pedido"], destaque: true, grupos: [molhoSushi(), hashiTalher()] },
          { nome: "Combinado Salmão 20 peças", descricao: "Só salmão: sashimi, niguiri, uramaki e hot.", preco: 89.9, promo: 76.9, img: IMG.sushi4, selos: ["promo"], destaque: true, grupos: [molhoSushi(), hashiTalher()] },
          { nome: "Combo Casal 50 peças", descricao: "Seleção do chef para duas pessoas.", preco: 179.9, img: IMG.sushi2, grupos: [molhoSushi(), hashiTalher()] },
          { nome: "Combinado Hot 16 peças", descricao: "Hot roll, hot filadélfia e hot skin.", preco: 54.9, img: IMG.sushi7, grupos: [molhoSushi(), hashiTalher()] },
        ],
      },
      {
        nome: "Sashimis",
        icone: "Fish",
        produtos: [
          { nome: "Sashimi de Salmão (10 fatias)", descricao: "Corte espesso, salmão chileno.", preco: 54.9, img: IMG.sushi5, selos: ["mais-pedido"] },
          { nome: "Sashimi de Atum (10 fatias)", descricao: "Atum fresco.", preco: 64.9, img: IMG.sushi5 },
          { nome: "Sashimi Misto (15 fatias)", descricao: "Salmão, atum e peixe branco.", preco: 72.9, img: IMG.sushi2 },
        ],
      },
      {
        nome: "Uramakis & Rolls",
        icone: "CircleDot",
        produtos: [
          { nome: "Uramaki Filadélfia (8un)", descricao: "Salmão, cream cheese e cebolinha.", preco: 32.9, img: IMG.sushi6, grupos: [molhoSushi()] },
          { nome: "Uramaki Skin (8un)", descricao: "Pele de salmão crocante e tarê.", preco: 28.9, img: IMG.sushi6, grupos: [molhoSushi()] },
          { nome: "Dragon Roll (8un)", descricao: "Camarão empanado, coberto com salmão maçaricado.", preco: 46.9, img: IMG.sushi3, selos: ["novo"], destaque: true, grupos: [molhoSushi()] },
          { nome: "Hot Filadélfia (10un)", descricao: "Empanado e frito, com tarê.", preco: 34.9, img: IMG.sushi7, selos: ["mais-pedido"], grupos: [molhoSushi()] },
          { nome: "Spicy Salmon Roll (8un)", descricao: "Salmão picante com sriracha e crispy de alho-poró.", preco: 36.9, img: IMG.sushi4, selos: ["picante"], grupos: [molhoSushi()] },
          { nome: "Uramaki Veggie (8un)", descricao: "Pepino, manga, cenoura e cream cheese vegano.", preco: 26.9, img: IMG.sushi6, selos: ["vegano"] },
        ],
      },
      {
        nome: "Temakis",
        icone: "IceCreamCone",
        produtos: [
          { nome: "Temaki Salmão Completo", descricao: "Salmão, cream cheese e cebolinha.", preco: 32.9, img: IMG.sushi3, selos: ["mais-pedido"] },
          { nome: "Temaki Hot", descricao: "Empanado, salmão e tarê.", preco: 34.9, img: IMG.sushi7 },
          { nome: "Temaki Skin", descricao: "Pele crocante e cebolinha.", preco: 26.9, img: IMG.sushi6 },
        ],
      },
      {
        nome: "Pratos quentes",
        icone: "Soup",
        produtos: [
          { nome: "Lámen Tonkotsu", descricao: "Caldo de porco 18h, chashu, ovo marinado e nori.", preco: 49.9, img: IMG.ramen1, destaque: true },
          { nome: "Lámen Spicy Miso", descricao: "Missô picante, carne moída e milho.", preco: 47.9, img: IMG.ramen2, selos: ["picante"] },
          { nome: "Yakisoba de Frango", descricao: "Macarrão, legumes e frango ao molho tarê.", preco: 39.9, img: IMG.ramen2 },
          { nome: "Guioza (6un)", descricao: "Recheio de porco e legumes, selado na chapa.", preco: 28.9, img: IMG.sushi2 },
        ],
      },
      {
        nome: "Bebidas",
        icone: "CupSoda",
        produtos: [
          { nome: "Chá Verde Gelado", descricao: "Feito na casa, 400 ml.", preco: 9.9, img: IMG.juice },
          { nome: "Coca-Cola lata", descricao: "350 ml.", preco: 6.9, img: IMG.coke },
          { nome: "Água sem gás", descricao: "500 ml.", preco: 4.5, img: IMG.soda },
        ],
      },
    ],
  },
  {
    slug: "nonna-pizzaria",
    nome: "Nonna Pizzaria",
    descricao: "Pizza de fermentação natural de 48h, assada no forno a lenha.",
    segmento: "pizzaria",
    tema: T({ primary: "#15803D", primaryForeground: "#FFFFFF", background: "#FBF7EE", card: "#FFFDF8", accent: "#DC2626", modo: "claro", radius: 12, fontFamily: "playfair" }),
    capa: IMG.pizza1,
    bairro: "Vila Vitória",
    rua: "Rua Pedro Gonçalves",
    numero: "77",
    telefone: "19996541100",
    dono: { nome: "Giulia Romano", email: "giulia@nonnapizzaria.com.br" },
    pedidoMinimo: 40,
    tempoPreparo: 35,
    nota: 4.7,
    avaliacoes: 1530,
    volume: 34,
    turnos: "jantar",
    landing: { titulo: "Pizza de verdade, massa de 48 horas", subtitulo: "Forno a lenha, ingredientes italianos e aquela borda que estala.", destaque: "Na compra de 2 pizzas, refri 2L grátis", imagem: IMG.pizza2 },
    categorias: [
      {
        nome: "Pizzas Tradicionais",
        icone: "Pizza",
        produtos: [
          { nome: "Margherita", descricao: "Molho San Marzano, muçarela fior di latte e manjericão.", preco: 64.9, img: IMG.pizza3, selos: ["mais-pedido"], destaque: true, grupos: [tamanhoPizza(), borda()] },
          { nome: "Calabresa", descricao: "Calabresa artesanal, cebola roxa e azeitonas.", preco: 59.9, img: IMG.pizza5, grupos: [tamanhoPizza(), borda()] },
          { nome: "Portuguesa", descricao: "Presunto, ovos, cebola, ervilha e azeitona.", preco: 66.9, img: IMG.pizza6, grupos: [tamanhoPizza(), borda()] },
          { nome: "Quatro Queijos", descricao: "Muçarela, gorgonzola, parmesão e catupiry.", preco: 69.9, img: IMG.pizza7, grupos: [tamanhoPizza(), borda()] },
          { nome: "Frango com Catupiry", descricao: "Frango desfiado temperado e catupiry original.", preco: 64.9, img: IMG.pizza4, selos: ["mais-pedido"], grupos: [tamanhoPizza(), borda()] },
          { nome: "Napolitana", descricao: "Muçarela, tomate fresco, parmesão e alho.", preco: 62.9, img: IMG.pizza1, grupos: [tamanhoPizza(), borda()] },
        ],
      },
      {
        nome: "Pizzas Especiais",
        icone: "Sparkles",
        produtos: [
          { nome: "Parma & Rúcula", descricao: "Presunto de Parma, rúcula, tomate seco e lascas de parmesão.", preco: 84.9, promo: 74.9, img: IMG.pizza2, selos: ["promo"], destaque: true, grupos: [tamanhoPizza(), borda()] },
          { nome: "Diavola", descricao: "Salame picante, pimenta calabresa e mel de pimenta.", preco: 76.9, img: IMG.pizza5, selos: ["picante"], grupos: [tamanhoPizza(), borda()] },
          { nome: "Trufada", descricao: "Cogumelos, creme de trufas e muçarela de búfala.", preco: 89.9, img: IMG.pizza7, selos: ["novo"], destaque: true, grupos: [tamanhoPizza(), borda()] },
          { nome: "Burrata", descricao: "Burrata inteira, pesto de manjericão e tomate-cereja.", preco: 92.9, img: IMG.pizza3, grupos: [tamanhoPizza()] },
          { nome: "Vegana da Horta", descricao: "Abobrinha, berinjela, pimentões e queijo de castanha.", preco: 69.9, img: IMG.pizza6, selos: ["vegano"], grupos: [tamanhoPizza()] },
        ],
      },
      {
        nome: "Pizzas Doces",
        icone: "Candy",
        produtos: [
          { nome: "Chocolate com Morango", descricao: "Chocolate ao leite e morangos frescos.", preco: 54.9, img: IMG.pizza4, grupos: [tamanhoPizza()] },
          { nome: "Banana com Canela", descricao: "Banana, açúcar mascavo, canela e leite condensado.", preco: 49.9, img: IMG.pizza1, grupos: [tamanhoPizza()] },
        ],
      },
      {
        nome: "Massas",
        icone: "Soup",
        produtos: [
          { nome: "Spaghetti Carbonara", descricao: "Guanciale, pecorino, gema e pimenta-do-reino.", preco: 52.9, img: IMG.pasta1, destaque: true },
          { nome: "Penne ao Pomodoro", descricao: "Molho de tomate italiano e manjericão.", preco: 42.9, img: IMG.pasta2, selos: ["vegano"] },
          { nome: "Lasanha da Nonna", descricao: "Bolonhesa de 6h, bechamel e parmesão gratinado.", preco: 56.9, img: IMG.pasta1, selos: ["mais-pedido"] },
        ],
      },
      {
        nome: "Entradas",
        icone: "Utensils",
        produtos: [
          { nome: "Pão de Alho Recheado", descricao: "4 unidades com muçarela.", preco: 22.9, img: IMG.bread },
          { nome: "Bruschetta Tradicional", descricao: "Tomate, alho, manjericão e azeite.", preco: 26.9, img: IMG.bread, selos: ["vegano"] },
        ],
      },
      {
        nome: "Bebidas",
        icone: "Wine",
        produtos: [
          { nome: "Coca-Cola 2L", descricao: "Gelada.", preco: 14.9, img: IMG.coke },
          { nome: "Guaraná 2L", descricao: "Gelado.", preco: 12.9, img: IMG.soda },
          { nome: "Suco de Uva Integral", descricao: "1 litro.", preco: 18.9, img: IMG.juice },
          { nome: "Água com gás", descricao: "500 ml.", preco: 4.9, img: IMG.soda },
        ],
      },
    ],
  },
  {
    slug: "acai-da-praia",
    nome: "Açaí da Praia",
    descricao: "Açaí cremoso do Pará com mais de 30 complementos.",
    segmento: "acai",
    tema: T({ primary: "#7C3AED", primaryForeground: "#FFFFFF", background: "#FAF5FF", card: "#FFFFFF", accent: "#FACC15", modo: "claro", radius: 22, fontFamily: "nunito", layoutProdutos: "grade" }),
    capa: IMG.acai1,
    bairro: "Cidade Nova",
    rua: "Av. Conceição",
    numero: "1020",
    telefone: "19995430987",
    dono: { nome: "Bruna Lima", email: "bruna@acaidapraia.com.br" },
    pedidoMinimo: 18,
    tempoPreparo: 10,
    nota: 4.8,
    avaliacoes: 2104,
    volume: 38,
    turnos: "dia",
    landing: { titulo: "Açaí cremoso, do jeitinho que você gosta", subtitulo: "Monte o seu com até 4 complementos grátis.", destaque: "Ganhe Ninho trufado no açaí de 700 ml", imagem: IMG.acai2 },
    categorias: [
      {
        nome: "Monte seu Açaí",
        icone: "IceCreamBowl",
        produtos: [
          { nome: "Açaí Tradicional", descricao: "Açaí puro batido com guaraná. Escolha o tamanho e os complementos.", preco: 16.9, img: IMG.acai1, selos: ["mais-pedido"], destaque: true, grupos: [sizeAcai(), compAcai(), coberturaAcai()] },
          { nome: "Açaí Zero Açúcar", descricao: "Batido sem açúcar, adoçado com fruta.", preco: 18.9, img: IMG.bowl2, selos: ["vegano"], grupos: [sizeAcai(), compAcai()] },
          { nome: "Açaí com Cupuaçu", descricao: "Meio a meio, cremosidade em dobro.", preco: 19.9, img: IMG.acai2, grupos: [sizeAcai(), compAcai(), coberturaAcai()] },
        ],
      },
      {
        nome: "Copos da Casa",
        icone: "CupSoda",
        produtos: [
          { nome: "Copo Praia", descricao: "500 ml com morango, banana, granola e leite condensado.", preco: 26.9, promo: 22.9, img: IMG.acai2, selos: ["promo", "mais-pedido"], destaque: true, grupos: [coberturaAcai()] },
          { nome: "Copo Ninho & Nutella", descricao: "500 ml com Ninho, Nutella e morangos.", preco: 32.9, img: IMG.bowl1, destaque: true, grupos: [coberturaAcai()] },
          { nome: "Copo Fit", descricao: "500 ml zero com banana, granola sem açúcar e pasta de amendoim.", preco: 28.9, img: IMG.bowl2, selos: ["novo"] },
          { nome: "Copo Paçoquinha", descricao: "500 ml com paçoca, amendoim e leite condensado.", preco: 27.9, img: IMG.acai1 },
          { nome: "Copo Tropical", descricao: "500 ml com manga, kiwi, morango e mel.", preco: 28.9, img: IMG.berries, selos: ["vegano"] },
        ],
      },
      {
        nome: "Bowls",
        icone: "Salad",
        produtos: [
          { nome: "Bowl Energia", descricao: "Açaí, frutas vermelhas, chia, granola e coco.", preco: 34.9, img: IMG.bowl1, destaque: true },
          { nome: "Bowl Pitaya", descricao: "Pitaya batida, manga e coco ralado.", preco: 36.9, img: IMG.bowl2, selos: ["novo", "vegano"] },
          { nome: "Bowl Proteico", descricao: "Açaí com whey, banana e pasta de amendoim.", preco: 38.9, img: IMG.bowl1 },
        ],
      },
      {
        nome: "Smoothies",
        icone: "GlassWater",
        produtos: [
          { nome: "Smoothie Morango", descricao: "400 ml, morango, banana e iogurte.", preco: 18.9, img: IMG.smoothie },
          { nome: "Smoothie Verde", descricao: "Couve, maçã, gengibre e limão.", preco: 17.9, img: IMG.smoothie, selos: ["vegano"] },
          { nome: "Smoothie Tropical", descricao: "Manga, maracujá e laranja.", preco: 18.9, img: IMG.juice },
        ],
      },
      {
        nome: "Sorvetes",
        icone: "IceCreamCone",
        produtos: [
          { nome: "Sorvete de Cupuaçu (2 bolas)", descricao: "Cremoso e azedinho.", preco: 14.9, img: IMG.berries },
          { nome: "Picolé de Açaí", descricao: "Natural.", preco: 7.9, img: IMG.acai1 },
        ],
      },
      {
        nome: "Bebidas",
        icone: "CupSoda",
        produtos: [
          { nome: "Água de Coco 300ml", descricao: "Natural.", preco: 8.9, img: IMG.juice },
          { nome: "Água sem gás", descricao: "500 ml.", preco: 4.5, img: IMG.soda },
        ],
      },
    ],
  },
  {
    slug: "marmita-fit",
    nome: "Marmita Fit",
    descricao: "Refeições saudáveis, balanceadas e saborosas para o seu dia.",
    segmento: "marmita",
    tema: T({ primary: "#0F766E", primaryForeground: "#FFFFFF", background: "#F7FBFA", card: "#FFFFFF", accent: "#99F6E4", modo: "claro", radius: 8, fontFamily: "inter" }),
    capa: IMG.salad1,
    bairro: "Jardim Esplanada",
    rua: "Rua Bernardino de Campos",
    numero: "345",
    telefone: "19994328765",
    dono: { nome: "Carla Mendes", email: "carla@marmitafit.com.br" },
    pedidoMinimo: 30,
    tempoPreparo: 15,
    nota: 4.6,
    avaliacoes: 598,
    volume: 24,
    turnos: "almoco",
    landing: { titulo: "Comida de verdade, pronta para o seu almoço", subtitulo: "Marmitas balanceadas por nutricionista, entregues quentinhas.", destaque: "Kit 5 marmitas com 15% off", imagem: IMG.fit1 },
    categorias: [
      {
        nome: "Marmitas",
        icone: "Salad",
        produtos: [
          { nome: "Frango Grelhado com Legumes", descricao: "150g de frango, legumes salteados e acompanhamento. 420 kcal.", preco: 27.9, img: IMG.fit1, selos: ["mais-pedido"], destaque: true, grupos: [acompFit()] },
          { nome: "Patinho Moído ao Sugo", descricao: "150g de patinho, molho de tomate caseiro. 480 kcal.", preco: 29.9, img: IMG.meat, grupos: [acompFit()] },
          { nome: "Tilápia com Ervas", descricao: "Filé de tilápia grelhado com ervas finas. 390 kcal.", preco: 32.9, img: IMG.fit2, selos: ["novo"], destaque: true, grupos: [acompFit()] },
          { nome: "Strogonoff Fit", descricao: "Frango ao creme de iogurte e cogumelos. 450 kcal.", preco: 30.9, img: IMG.fit3, grupos: [acompFit()] },
          { nome: "Escondidinho de Batata-doce", descricao: "Carne desfiada e purê de batata-doce. 510 kcal.", preco: 31.9, img: IMG.fit3, grupos: [acompFit()] },
          { nome: "Grão-de-bico ao Curry", descricao: "Curry de grão-de-bico com leite de coco. 410 kcal.", preco: 26.9, img: IMG.fit2, selos: ["vegano"], grupos: [acompFit()] },
        ],
      },
      {
        nome: "Kits da Semana",
        icone: "Package",
        produtos: [
          { nome: "Kit 5 Marmitas", descricao: "Escolha livre do chef, uma para cada dia útil.", preco: 149.5, promo: 127.9, img: IMG.salad2, selos: ["promo", "mais-pedido"], destaque: true },
          { nome: "Kit 10 Marmitas", descricao: "Duas semanas de almoço resolvido.", preco: 289.0, promo: 239.9, img: IMG.salad3, selos: ["promo"] },
          { nome: "Kit Low Carb 5un", descricao: "Sem arroz, com dobro de legumes.", preco: 154.5, img: IMG.salad1 },
        ],
      },
      {
        nome: "Saladas",
        icone: "Leaf",
        produtos: [
          { nome: "Salada Caesar com Frango", descricao: "Alface americana, frango, croutons e molho caesar light.", preco: 28.9, img: IMG.salad2 },
          { nome: "Salada Mediterrânea", descricao: "Quinoa, grão-de-bico, pepino, tomate e homus.", preco: 29.9, img: IMG.salad3, selos: ["vegano"] },
          { nome: "Poke de Salmão", descricao: "Salmão, arroz de sushi, manga, edamame e shoyu.", preco: 39.9, img: IMG.salad1, destaque: true },
        ],
      },
      {
        nome: "Lanches Fit",
        icone: "Sandwich",
        produtos: [
          { nome: "Wrap de Frango", descricao: "Tortilha integral, frango, ricota e folhas.", preco: 22.9, img: IMG.fit3 },
          { nome: "Panqueca de Aveia", descricao: "Com banana e mel. 3 unidades.", preco: 18.9, img: IMG.pancakes },
          { nome: "Omelete de Claras", descricao: "Espinafre e queijo branco.", preco: 19.9, img: IMG.eggs },
        ],
      },
      {
        nome: "Bebidas",
        icone: "GlassWater",
        produtos: [
          { nome: "Suco Detox", descricao: "Couve, abacaxi e hortelã, 400 ml.", preco: 12.9, img: IMG.smoothie, selos: ["vegano"] },
          { nome: "Kombucha", descricao: "Gengibre e limão, 355 ml.", preco: 14.9, img: IMG.juice },
          { nome: "Água de Coco", descricao: "300 ml.", preco: 8.9, img: IMG.juice },
        ],
      },
    ],
  },
  {
    slug: "padaria-pao-quente",
    nome: "Padaria Pão Quente",
    descricao: "Pão francês saindo de hora em hora, cafés especiais e confeitaria.",
    segmento: "padaria",
    tema: T({ primary: "#92400E", primaryForeground: "#FFFFFF", background: "#FAF3E8", card: "#FFFBF4", accent: "#D6B98C", modo: "claro", radius: 14, fontFamily: "poppins" }),
    capa: IMG.bakery,
    bairro: "Jardim Morada do Sol",
    rua: "Rua das Primaveras",
    numero: "88",
    telefone: "19993217654",
    dono: { nome: "Seu Antônio Ferreira", email: "antonio@paoquente.com.br" },
    pedidoMinimo: 15,
    tempoPreparo: 10,
    nota: 4.7,
    avaliacoes: 312,
    volume: 16,
    turnos: "dia",
    landing: { titulo: "Café da manhã quentinho na sua porta", subtitulo: "Pão francês, frios fatiados na hora e café coado.", destaque: "Entrega a partir das 6h30", imagem: IMG.croissant },
    categorias: [
      {
        nome: "Pães",
        icone: "Croissant",
        produtos: [
          { nome: "Pão Francês (10un)", descricao: "Saindo do forno.", preco: 9.9, img: IMG.bread, selos: ["mais-pedido"], destaque: true },
          { nome: "Croissant de Manteiga", descricao: "Folhado, francês legítimo.", preco: 8.9, img: IMG.croissant, destaque: true },
          { nome: "Pão de Queijo (6un)", descricao: "Queijo canastra.", preco: 12.9, img: IMG.bakery, selos: ["mais-pedido"] },
          { nome: "Pão Italiano", descricao: "Fermentação natural, 500g.", preco: 16.9, img: IMG.bread, selos: ["vegano"] },
        ],
      },
      {
        nome: "Café da Manhã",
        icone: "Coffee",
        produtos: [
          { nome: "Pão na Chapa", descricao: "Pão francês com manteiga na chapa.", preco: 6.9, img: IMG.breakfast, grupos: [paoChapa()] },
          { nome: "Misto Quente", descricao: "Presunto e queijo prato.", preco: 12.9, img: IMG.breakfast },
          { nome: "Kit Café para 2", descricao: "4 pães, frios, manteiga, suco 1L e 2 cafés.", preco: 49.9, promo: 42.9, img: IMG.frenchToast, selos: ["promo"], destaque: true },
          { nome: "Tapioca de Queijo", descricao: "Queijo coalho e orégano.", preco: 13.9, img: IMG.eggs, selos: ["novo"] },
          { nome: "Ovos Mexidos com Torrada", descricao: "Dois ovos e torrada de pão italiano.", preco: 16.9, img: IMG.eggs },
        ],
      },
      {
        nome: "Cafés",
        icone: "Coffee",
        produtos: [
          { nome: "Café Coado 200ml", descricao: "Grãos especiais do sul de Minas.", preco: 6.5, img: IMG.coffee1 },
          { nome: "Cappuccino", descricao: "Cremoso, com canela.", preco: 11.9, img: IMG.coffee2, selos: ["mais-pedido"] },
          { nome: "Latte", descricao: "Espresso duplo e leite vaporizado.", preco: 12.9, img: IMG.coffee2 },
        ],
      },
      {
        nome: "Confeitaria",
        icone: "Cake",
        produtos: [
          { nome: "Bolo de Cenoura com Chocolate (fatia)", descricao: "Cobertura de brigadeiro.", preco: 9.9, img: IMG.cake },
          { nome: "Cookie de Chocolate", descricao: "Crocante por fora.", preco: 6.9, img: IMG.cookies },
          { nome: "Torta de Limão (fatia)", descricao: "Merengue maçaricado.", preco: 11.9, img: IMG.cake, selos: ["novo"] },
        ],
      },
      {
        nome: "Frios",
        icone: "Beef",
        produtos: [
          { nome: "Presunto Fatiado 200g", descricao: "Sadia.", preco: 11.9, img: IMG.breakfast },
          { nome: "Queijo Prato Fatiado 200g", descricao: "Fatiado na hora.", preco: 14.9, img: IMG.breakfast },
        ],
      },
      {
        nome: "Bebidas",
        icone: "CupSoda",
        produtos: [
          { nome: "Suco de Laranja 1L", descricao: "Natural.", preco: 16.9, img: IMG.juice },
          { nome: "Leite Integral 1L", descricao: "Gelado.", preco: 6.9, img: IMG.soda },
          { nome: "Achocolatado 200ml", descricao: "Toddynho.", preco: 3.9, img: IMG.soda },
        ],
      },
    ],
  },
];

export const BAIRROS_INDAIATUBA = [
  ["Centro", 5, 25, 35],
  ["Cidade Nova", 6, 25, 40],
  ["Vila Vitória", 6, 25, 40],
  ["Jardim Pau Preto", 7, 30, 45],
  ["Jardim Esplanada", 7, 30, 45],
  ["Jardim Morada do Sol", 9, 35, 55],
  ["Jardim Regina", 8, 30, 50],
  ["Parque Ecológico", 6, 25, 40],
  ["Jardim América", 7, 30, 45],
  ["Vila Furlan", 7, 30, 45],
  ["Jardim Califórnia", 8, 35, 50],
  ["Itaici", 12, 40, 60],
  ["Helvétia", 14, 45, 65],
  ["Jardim Juliana", 8, 30, 50],
  ["Jardim Primavera", 9, 35, 55],
  ["Parque das Nações", 10, 35, 55],
] as const;

export const RUAS = [
  "Rua Treze de Maio", "Rua Siqueira Campos", "Av. Francisco de Paula Leite", "Rua Soldado João Carlos de Oliveira",
  "Rua Humaitá", "Rua Tuiuti", "Av. Engenheiro Fábio Roberto Barnabé", "Rua dos Indaiás", "Rua Augusto de Oliveira Camargo",
  "Rua Ademar de Barros", "Rua Cerqueira César", "Av. Visconde de Indaiatuba", "Rua Bahia", "Rua Pernambuco", "Rua Goiás",
] as const;

export const NOMES = [
  "Ana", "Bruno", "Carla", "Diego", "Eduarda", "Felipe", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas",
  "Mariana", "Nicolas", "Olívia", "Pedro", "Quésia", "Rafaela", "Samuel", "Tatiane", "Ulisses", "Vanessa", "William",
  "Yasmin", "Thiago", "Camila", "Gustavo", "Larissa", "Matheus", "Beatriz", "Rodrigo", "Juliana", "André", "Letícia",
  "Fernando", "Patrícia", "Vinícius", "Amanda", "Leonardo", "Natália",
] as const;

export const SOBRENOMES = [
  "Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Carvalho",
  "Gomes", "Martins", "Araújo", "Ribeiro", "Barbosa", "Rocha", "Dias", "Teixeira", "Moura", "Cardoso", "Freitas",
] as const;

/** paletas prontas por segmento (wizard do admin e aparência) */
export const PALETAS_SEGMENTO: Record<Exclude<Segmento, "outro">, { nome: string; tema: Tema }> = Object.fromEntries(
  CATALOG.map((c) => [c.segmento, { nome: c.nome, tema: c.tema }]),
) as Record<Exclude<Segmento, "outro">, { nome: string; tema: Tema }>;

export const SEGMENTO_LABEL: Record<Segmento, string> = {
  hamburgueria: "Hamburgueria",
  japones: "Japonês",
  pizzaria: "Pizzaria",
  acai: "Açaí",
  marmita: "Marmita / Fit",
  padaria: "Padaria",
  outro: "Outro",
};
