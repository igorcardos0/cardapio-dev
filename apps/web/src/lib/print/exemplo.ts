import type { Order } from "@/lib/types";

/** pedido fictício para prévias (comanda e mensagens do WhatsApp) */
export function pedidoExemplo(restaurantId = "exemplo"): Order {
  const agora = new Date().toISOString();
  return {
    id: "exemplo",
    numero: 1234,
    restaurantId,
    customerId: "cli_exemplo",
    cliente: { nome: "Mariana Souza", telefone: "11987654321" },
    itens: [
      {
        id: "i1",
        productId: "p1",
        nome: "X-Bacon Duplo",
        precoUnitario: 38.9,
        quantidade: 2,
        adicionais: [
          { grupo: "Extras", nome: "Cheddar extra", preco: 4 },
          { grupo: "Ponto", nome: "Ao ponto", preco: 0 },
        ],
        observacao: "Sem cebola",
        setor: "cozinha",
      },
      { id: "i2", productId: "p2", nome: "Batata rústica", precoUnitario: 19.9, quantidade: 1, adicionais: [], setor: "cozinha" },
      { id: "i3", productId: "p3", nome: "Refrigerante lata", precoUnitario: 6.5, quantidade: 2, adicionais: [], setor: "bar" },
    ],
    tipo: "entrega",
    endereco: { rua: "Rua das Flores", numero: "120", complemento: "Apto 42", bairro: "Centro", cidade: "São Paulo", uf: "SP", referencia: "Portão azul" },
    subtotal: 110.7,
    taxaEntrega: 6,
    desconto: 10,
    cupom: "BEMVINDO10",
    total: 106.7,
    status: "novo",
    historico: [{ status: "novo", em: agora }],
    paymentId: "pay_exemplo",
    metodoPagamento: "dinheiro",
    trocoPara: 150,
    origem: { origem: "direto", passouLanding: false },
    criadoEm: agora,
    observacao: "Interfone com defeito, ligar ao chegar",
    canal: "sistema",
  };
}
