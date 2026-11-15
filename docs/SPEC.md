# Especificação — Cardápio Digital + PDV multi-restaurante (somente frontend)

SaaS de cardápio digital e gestão de delivery que concorre com o Instadelivery. Diferencial: mais bonito, organizado e rápido de usar, com personalização visual por restaurante e visão consolidada para o dono da plataforma. Sem backend: dados mock persistidos no navegador; services trocáveis por API real.

3 visões: **Cliente final** (cardápio, sacola, checkout, acompanhamento), **Dono do restaurante** (`/painel`), **Super admin** (`/admin`). Cada restaurante tem landing própria `/lp/[slug]` (destino de anúncios) com botão "Fazer pedido" → cardápio. Ponto central: rastreamento ponta a ponta anúncio → landing → cardápio → checkout → pagamento confirmado. Plano: R$ 130/mês.

Qualidade visual: referência iFood, Uber Eats, Linear, Stripe Dashboard. Limpo, muito respiro, sombras suaves, cantos 12–16px, hierarquia clara (nome → preço → ação). Microinterações (animação no contador da sacola, transições de status, skeletons, toasts sonner, estados vazios ilustrados). Acessibilidade: foco visível, contraste AA, aria-label em botões de ícone, navegação por teclado no painel. Responsivo real (390px, 768px, 1280px+). Performance: next/image ou img lazy, paginação nas listas grandes do admin.

## 1. Cliente — `/[slug]`
Tema do restaurante via CSS variables (nenhuma cor de marca hardcoded).
**Mobile (390px):** 1) capa com foto e degradê, logo redondo, nome, selo "Aberto agora"/"Fechado · abre às 18h", linha ⭐ nota · tempo · taxa de entrega · pedido mínimo. 2) Busca no cardápio (filtro em tempo real, destaca o termo). 3) Abas de categorias sticky com scroll horizontal e scroll spy (aba ativa acompanha a rolagem; clique rola suave). 4) "Destaques": carrossel de cards grandes com selo (Mais pedido, -15%, Novo). 5) Seções por categoria: cards horizontais (texto à esquerda, foto quadrada à direita com botão "+"), preço antigo riscado na promoção, indisponível em cinza com "Esgotado". 6) Barra flutuante da sacola "2 itens · Ver sacola · R$ 69,80" (só com itens).
**Desktop:** header com logo, busca e sacola; capa larga; categorias em linha com ícones; destaques em carrossel com setas; produtos em cards largos; coluna lateral fixa "Seu pedido" com itens, +/−, subtotal, entrega, total e botão.
Layout dos produtos configurável `tema.layoutProdutos` ("lista" | "grade") e `tema.mostrarDestaques`.
**Modal/drawer do produto:** foto grande, descrição, grupos de adicionais (radio/checkbox respeitando mín/máx e obrigatórios, com aviso), observação ("sem cebola"), quantidade, botão "Adicionar · R$ XX,XX" recalculado.
**Sacola:** editar quantidade, remover, ver adicionais, cupom (valida contra cupons do restaurante), aviso de pedido mínimo.
**Checkout `/[slug]/checkout` em etapas:** 1) Identificação: nome e WhatsApp (máscara), sem cadastro. 2) Entrega ou retirada; endereço com bairro selecionável (taxa pela zona; bairro fora da área bloqueia). 3) Pagamento: **Pix online** (QR Code com lib `qrcode` a partir do copia-e-cola, botão "Copiar código Pix", contador de expiração 15 min, "Aguardando pagamento…", botão demo "Simular pagamento aprovado" → pedido vira `novo` e vai para acompanhamento); **Cartão online** (máscara, detecção de bandeira, parcelamento, aprovação simulada, recusa com número de teste); **Na entrega** (dinheiro com "troco para", cartão ou Pix na entrega). 4) Revisão e "Fazer pedido".
**Acompanhamento `/[slug]/pedido/[orderId]`:** timeline (Recebido → Em preparo → Saiu para entrega → Entregue) com horários, tempo estimado, resumo, botão "Falar com o restaurante no WhatsApp". Atualiza sozinho quando o dono muda o status.
**Tracking:** ao abrir o cardápio ler utm_*, fbclid/gclid/ttclid, lid, sid e referrer; continuar sessão existente; eventos de funil em cada etapa (ver_produto, add_sacola, inicio_checkout; pagamento_gerado/pedido_pago são gravados pelos services); atribuição gravada ao confirmar pagamento.
**Estados:** restaurante fechado (vê cardápio, não finaliza — ou agenda), suspenso (página amigável), slug inexistente (404 bonito), loading com skeletons, sacola vazia.

## 1.1 Landing `/lp/[slug]`
Uma seção, tela cheia, mobile-first: fundo com foto do carro-chefe + overlay escuro na cor do tema; logo, título forte, subtítulo, selo de destaque opcional ("Frete grátis acima de R$ 60"); linha ⭐ nota · tempo · Aberto agora/abre às 18h; botão grande "Fazer pedido" (cor primária, pulso); secundário "Chamar no WhatsApp"; rodapé mínimo: endereço, horário, "Cardápio por Cardápio Pro". Muito leve.
Tracking: cria/recupera sessão (localStorage + cookie 30 dias), registra `landing_visita`; clique em "Fazer pedido" registra `landing_clique_pedido` e redireciona para `/{slug}?sid=...&utm_*...&lid=...`. Pixels em modo demo = log no console. `?debug=1` mostra num cantinho a sessão e UTMs capturados. Landing desativada (`ativa=false`) → redireciona ao cardápio.

## 2. Painel do dono `/painel`
Sidebar escura com logo do restaurante e status "Online/Recebendo pedidos" (toggle pausar pedidos), topo com notificações e perfil. Responsivo (sidebar vira menu no mobile).
- **Dashboard:** KPIs (pedidos hoje, em preparo, em entrega, faturamento do dia com variação vs ontem, ticket médio), gráfico de pedidos por hora, últimos pedidos, mais vendidos.
- **Pedidos (tela principal):** abas com contadores (Todos, Novos, Em preparo, Em entrega, Concluídos, Cancelados); busca por número/cliente/endereço; filtros. Alternância lista + painel de detalhe ↔ kanban (arrastar entre colunas muda status). Detalhe: cliente, WhatsApp (wa.me), endereço com "Ver no mapa", itens com adicionais e observações, pagamento com status, subtotal/taxa/total, ações contextuais ("Aceitar e iniciar preparo", "Marcar pronto", "Saiu para entrega", "Concluir", "Cancelar" com motivo), imprimir (comanda térmica 80mm via window.print), jornada do pedido. Pedido novo chega com destaque, toast e som.
- **Cardápio:** CRUD de categorias e produtos, reordenar com drag and drop, upload de imagem (preview local), preço promocional, selos, toggle "esgotou", grupos de adicionais, duplicar produto.
- **Aparência:** editor com preview ao vivo do cardápio num frame de celular: cor primária (picker + paletas), modo claro/escuro, raio, fonte (3–4 opções), logo, capa, layout (lista/grade), mostrar/ocultar destaques. Checagem de contraste. "Ver meu cardápio", "Copiar link" + QR Code para mesa.
- **Landing page:** editor com preview ao vivo: título, subtítulo, imagem de fundo (upload), texto do botão, selo, WhatsApp on/off, ativar/desativar. "Ver landing", "Copiar link", QR Code.
- **Links rastreados:** formulário (nome, destino landing/cardápio/produto, origem com presets que preenchem utm_source/utm_medium, utm_campaign, utm_content) → URL final, copiar, QR Code. Tabela: cliques, visitas no cardápio, pedidos, receita, ticket médio, conversão, ordenável, mini-gráfico de tendência.
- **Entregas:** zonas por bairro (taxa, tempo), retirada on/off, pedido mínimo, tempo de preparo.
- **Pagamentos:** ativar/desativar métodos; Pix (chave, "conta conectada" mock); extrato de recebimentos online com status, taxas e líquido; previsão de repasse.
- **Cupons:** CRUD, uso e desempenho.
- **Clientes:** lista com total gasto, nº pedidos, último pedido, WhatsApp; perfil com histórico.
- **Relatórios:** período; faturamento, pedidos, ticket, por forma de pagamento, por origem e por campanha, funil completo (landing → clique → cardápio → sacola → checkout → Pix gerado → pago, com % e queda), "com landing × direto", first × last touch, heatmap dia × hora, mais/menos vendidos, cancelamento. Exportar CSV.
- **Configurações:** dados da loja, horários, WhatsApp, pixels (Meta Pixel ID, GA4, Google Ads — só salvos), restaurar dados de exemplo.

## 3. Super admin `/admin`
Visual mais neutro/sóbrio ("torre de controle").
- **Dashboard:** restaurantes ativos/trial/suspensos, pedidos hoje e mês, GMV, MRR (assinaturas × R$ 130), receita de taxas, ticket médio global, pedidos por dia empilhado por restaurante, ranking, pedidos entrando ao vivo.
- **Restaurantes:** tabela com busca/filtros (status, plano, cidade), pedidos no mês, GMV, última atividade, saúde (sem pedidos há X dias = alerta). Ações: ver, editar, suspender/reativar, "entrar como restaurante" (impersonação com banner).
- **Novo restaurante (wizard):** 1) dados básicos e slug (unicidade), 2) dono, 3) tema inicial (paletas por segmento), 4) plano e trial, 5) "começar com cardápio de exemplo do segmento". Ao concluir, abre `/{slug}`.
- **Detalhe do restaurante:** métricas, pedidos, pagamentos, assinatura, configurações, log de atividades.
- **Pedidos:** tabela unificada com filtros (restaurante, status, pagamento, origem, período); detalhe em drawer com jornada.
- **Pagamentos:** por método, status e restaurante; taxas; estornos; conciliação (divergências).
- **Pix trackeado:** cobranças com txid, e2eId, restaurante, pedido, valor, status, tempo até pagamento, conversão (gerados × pagos), expirados recuperados por outro método, gráfico por hora, linha do tempo de cada cobrança (gerada, visualizada, paga, webhook).
- **Tracking/atribuição:** pedidos e GMV por origem e campanha, funil consolidado e por restaurante, conversão das landings, top links, comparação entre restaurantes, dispositivos, first × last touch. Jornada do pedido ao abrir qualquer pedido.
- **Assinaturas:** status, faturas, inadimplentes, previsão de MRR, churn.
- **Configurações:** taxa por transação (%), valor do plano, paletas/segmentos, restaurar dados.

## 4. Landing do produto `/` e `/demo`
`/`: título "Cardápio Digital com PDV integrado", subtítulo, mockup notebook + celular, benefícios (mais pedidos, gestão completa, simples de usar), comparação com concorrentes genéricos, preço R$ 130/mês, FAQ, CTA. Links: "Ver landing de exemplo" (/lp/brasa-burger), "Ver cardápio de exemplo" (/brasa-burger), "Ver painel", "Ver admin". Galeria com as 6 landings de exemplo.
`/demo`: links que simulam cliques de anúncio (ex.: `/lp/brasa-burger?utm_source=instagram&utm_medium=stories&utm_campaign=combo_casal&lid=rst_1_lk1`) e roteiro de demonstração.
`/login`: 3 botões de acesso rápido (Cliente, Dono — escolhe restaurante, Super admin).

## Critérios de aceite
- Mudar cor/logo do Brasa Burger em `/painel/aparencia` reflete na hora em `/brasa-burger`.
- Pedido com Pix → simular pagamento → aparece como Novo no painel e no admin; cobrança em Pix trackeado como paga com origem correta.
- `/lp/brasa-burger?utm_source=instagram&utm_medium=stories&utm_campaign=combo_casal` → Fazer pedido → cardápio com UTMs e mesma sessão → Pix → painel e admin mostram Instagram / stories / combo_casal, "passou pela landing", jornada completa.
- Link rastreado criado no painel → aberto → pedido → cliques/pedidos/receita do link aumentam.
- 6 landings com visual do tema. Mudar status no painel atualiza o acompanhamento. Restaurante criado no admin tem cardápio e landing pelo slug e aparece nos dashboards. 6 restaurantes visualmente distintos. Build sem erros, sem `any`, sem cor de marca hardcoded no cardápio.
