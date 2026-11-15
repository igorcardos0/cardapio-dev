#!/usr/bin/env node
/**
 * Smoke test da v2 (operação real) contra uma API rodando, com Mercado Pago e WhatsApp Cloud API FAKE locais.
 *
 *   # API apontando para os fakes (porta 4599):
 *   MERCADOPAGO_API_URL=http://127.0.0.1:4599 META_GRAPH_URL=http://127.0.0.1:4599/meta SIMULATE_LIVE_ORDERS=false pnpm --filter @cardapio/api dev
 *   pnpm --filter @cardapio/print-agent build
 *   node apps/api/scripts/smoke-v2.mjs            # API=http://localhost:4000 por padrão
 *
 * Cobre: segredos não vazam · PATCH impressao/whatsapp · cadastro de cliente (senha temporária) e login ·
 * menu não publicado (404 público / 200 dono) · publish · checkout canal whatsapp (whatsappUrl) ·
 * jobs de impressão ao receber consumidos pelo agente em --teste · log WhatsApp "manual" (link) e "enviado" (meta) ·
 * Mercado Pago: Pix com qrCodeBase64 + webhook, cartão (Checkout Pro) + refresh, /users/me.
 */
import http from "node:http";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const API = (process.env.API ?? "http://localhost:4000").replace(/\/$/, "");
const FAKE_PORT = 4599;
const here = dirname(fileURLToPath(import.meta.url));
const AGENT = resolve(here, "../../print-agent/dist/index.js");

let falhas = 0;
const ok = (cond, msg, extra) => {
  if (cond) console.log(`  ✔ ${msg}`);
  else {
    falhas++;
    console.log(`  ✘ ${msg}`, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : "");
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(headers ?? {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  return { status: res.status, data, text };
}

// ---------------------------------------------------------------------------
// Fakes: Mercado Pago (REST) + Meta Graph (WhatsApp Cloud API)
// ---------------------------------------------------------------------------
const mp = { payments: new Map(), prefs: new Map(), requests: [], meta: [], seq: 90000 };
const fake = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : undefined;
  const url = new URL(req.url, "http://x");
  const send = (code, obj) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  mp.requests.push({ method: req.method, path: url.pathname + url.search, headers: req.headers, body });
  const auth = req.headers.authorization ?? "";
  if (url.pathname.startsWith("/meta/")) {
    if (auth !== "Bearer EAAG-meta-token-secreto") return send(401, { error: { message: "Invalid OAuth access token" } });
    mp.meta.push({ phoneId: url.pathname.split("/")[2], body });
    return send(200, { messaging_product: "whatsapp", messages: [{ id: `wamid.${mp.meta.length}` }] });
  }
  if (!auth.startsWith("Bearer TEST-")) return send(401, { message: "invalid access token" });
  if (req.method === "GET" && url.pathname === "/users/me") return send(200, { id: 123456, nickname: "TESTUSER123", email: "test_user@testuser.com", first_name: "Test", last_name: "User" });
  if (req.method === "POST" && url.pathname === "/v1/payments") {
    const id = ++mp.seq;
    const p = {
      id,
      status: "pending",
      payment_method_id: "pix",
      payment_type_id: "bank_transfer",
      transaction_amount: body.transaction_amount,
      external_reference: body.external_reference,
      date_of_expiration: body.date_of_expiration,
      point_of_interaction: { transaction_data: { qr_code: `00020126580014br.gov.bcb.pix0136fake-${id}5204000053039865802BR6304ABCD`, qr_code_base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" } },
    };
    mp.payments.set(String(id), p);
    return send(201, p);
  }
  if (req.method === "GET" && url.pathname.startsWith("/v1/payments/search")) {
    const ref = url.searchParams.get("external_reference");
    return send(200, { results: [...mp.payments.values()].filter((p) => p.external_reference === ref) });
  }
  if (req.method === "GET" && url.pathname.startsWith("/v1/payments/")) {
    const p = mp.payments.get(url.pathname.split("/").pop());
    return p ? send(200, p) : send(404, { message: "Payment not found" });
  }
  if (req.method === "POST" && url.pathname === "/checkout/preferences") {
    const id = `123456-pref-${++mp.seq}`;
    mp.prefs.set(id, body);
    return send(201, { id, init_point: `https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=${id}`, sandbox_init_point: `https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=${id}` });
  }
  send(404, { message: `fake: rota ${req.method} ${url.pathname} não simulada` });
});
await new Promise((r) => fake.listen(FAKE_PORT, "127.0.0.1", r));

try {
  console.log(`API ${API} · fakes em http://127.0.0.1:${FAKE_PORT}`);
  const h = await call("GET", "/health");
  if (h.status !== 200) throw new Error("API fora do ar");

  // -------------------------------------------------------------------------
  console.log("\n1) Admin cadastra cliente (formato novo)");
  const admin = (await call("POST", "/auth/login", { body: { email: "admin@cardapio.pro", senha: process.env.DEMO_PASSWORD ?? "demo1234" } })).data.token;
  ok(!!admin, "login admin");
  const suf = Date.now().toString(36);
  const email = `dono.${suf}@teste.com.br`;
  const novo = await call("POST", "/admin/restaurants", {
    token: admin,
    body: {
      nome: `Smoke Burger ${suf}`,
      slug: `smoke-burger-${suf}`,
      segmento: "hamburgueria",
      telefone: "19998887766",
      endereco: { rua: "Rua Teste", numero: "10", bairro: "Centro", cidade: "Indaiatuba", uf: "sp", cep: "13330-000" },
      cadastro: { tipo: "cnpj", documento: "12.345.678/0001-90", razaoSocial: "Smoke Burger Ltda" },
      dono: { nome: "Dona Smoke", email, whatsapp: "19998887766" },
      tema: { primary: "#e11d48", primaryForeground: "#ffffff" },
      usarCardapioExemplo: true,
      plano: "premium",
    },
  });
  ok(novo.status === 201 && novo.data?.restaurant?.id && novo.data?.acesso?.senhaTemporaria, "POST /admin/restaurants → {restaurant, acesso.senhaTemporaria}", novo.data);
  const rest = novo.data.restaurant;
  const rid = rest.id;
  const slug = rest.slug;
  ok(rest.onboarding?.publicado === false && rest.pagamento.provedor === "mock" && rest.impressao?.modo === "navegador", "nasce não publicado, provedor mock, impressão padrão", rest.onboarding);
  ok(rest.endereco.uf === "SP" && rest.cadastro?.documento, "endereço completo + cadastro");
  const dup = await call("POST", "/admin/restaurants", { token: admin, body: { nome: "Outro", slug: `outro-${suf}`, segmento: "outro", dono: { nome: "X", email }, tema: { primary: "#000000", primaryForeground: "#ffffff" } } });
  ok(dup.status === 409, "e-mail já usado por outro restaurante → 409", dup.data);

  const login1 = await call("POST", "/auth/login", { body: { email, senha: novo.data.acesso.senhaTemporaria } });
  ok(login1.status === 200, "login do dono com a senha temporária");
  let dono = login1.data.token;
  const cp = await call("POST", "/auth/change-password", { token: dono, body: { senhaAtual: novo.data.acesso.senhaTemporaria, novaSenha: "NovaSenha#2026" } });
  ok(cp.status === 200 && cp.data.ok, "POST /auth/change-password");
  const cpErr = await call("POST", "/auth/change-password", { token: dono, body: { senhaAtual: "errada", novaSenha: "OutraSenha#1" } });
  ok(cpErr.status === 400, "senha atual errada → 400 (não desloga)");
  dono = (await call("POST", "/auth/login", { body: { email, senha: "NovaSenha#2026" } })).data.token;
  ok(!!dono, "login com a senha nova");
  const reset = await call("POST", `/admin/restaurants/${rid}/reset-password`, { token: admin });
  ok(reset.status === 200 && reset.data.senhaTemporaria, "reset-password devolve senha temporária");
  ok((await call("POST", "/auth/login", { body: { email, senha: reset.data.senhaTemporaria } })).status === 200, "login com a senha do reset");

  // -------------------------------------------------------------------------
  console.log("\n2) Publicação");
  const menuPub = await call("GET", `/public/menu/${slug}`);
  ok(menuPub.status === 404 && menuPub.data?.code === "nao_publicado" && menuPub.data?.nome === rest.nome, "menu não publicado → 404 nao_publicado (público)", menuPub.data);
  ok((await call("GET", `/public/landing/${slug}`)).data?.code === "nao_publicado", "landing não publicada → 404 nao_publicado");
  ok((await call("GET", `/public/menu/${slug}`, { token: dono })).status === 200, "menu não publicado → 200 com token do dono (preview)");
  ok((await call("GET", `/public/menu/${slug}`, { token: admin })).status === 200, "… e com token do admin");
  const pub = await call("POST", `/restaurants/${rid}/publish`, { token: dono, body: { publicado: true } });
  ok(pub.data?.onboarding?.publicado === true && pub.data.onboarding.publicadoEm && pub.data.onboarding.concluidas.includes("publicar"), "POST /publish marca publicado/publicadoEm/etapa", pub.data?.onboarding);
  ok((await call("GET", `/public/menu/${slug}`)).status === 200, "menu publicado → 200 público");

  // -------------------------------------------------------------------------
  console.log("\n3) Segredos e configurações");
  const SEGREDOS = ["TEST-1234567890-mp-token-secreto", "EAAG-meta-token-secreto", "evo-apikey-secreta"];
  const sec = await call("PUT", `/restaurants/${rid}/secrets`, {
    token: dono,
    body: { mercadopagoAccessToken: SEGREDOS[0], mercadopagoPublicKey: "TEST-pk-123", metaToken: SEGREDOS[1], metaPhoneNumberId: "1098765", evolutionUrl: "https://evo.exemplo.com/", evolutionInstancia: "loja1", evolutionApiKey: SEGREDOS[2] },
  });
  ok(sec.status === 200 && sec.data.pagamento.mercadopago.tokenConfigurado && sec.data.whatsappConfig.meta.tokenConfigurado && sec.data.whatsappConfig.evolution.tokenConfigurado, "PUT /secrets → tokenConfigurado: true", sec.data?.whatsappConfig);
  ok(sec.data.pagamento.mercadopago.teste === true && sec.data.whatsappConfig.meta.phoneNumberId === "1098765" && sec.data.whatsappConfig.evolution.url === "https://evo.exemplo.com", "public key/teste/phoneNumberId/url salvos fora dos segredos");
  const leakPaths = [`/restaurants/${rid}`, "/restaurants", `/public/restaurants/${slug}`, `/public/menu/${slug}`, `/public/landing/${slug}`];
  for (const tk of [dono, admin, undefined]) {
    for (const p of leakPaths) {
      const r = await call("GET", p, { token: tk });
      const vazou = SEGREDOS.some((s) => r.text.includes(s)) || r.text.includes("segredos") || r.text.includes("agenteTokenHash");
      ok(!vazou, `sem segredos em GET ${p} (${tk === admin ? "admin" : tk ? "dono" : "público"})`);
    }
  }
  const pubR = (await call("GET", `/public/restaurants/${slug}`)).data;
  ok(!pubR.cadastro && !pubR.impressao && !pubR.whatsappConfig?.evolution?.url, "visão pública sem cadastro/impressoras/URLs de integração");

  const patch = await call("PATCH", `/restaurants/${rid}`, {
    token: dono,
    body: {
      aberturaManual: "aberto",
      impressao: {
        modo: "agente",
        automatico: "ao_receber",
        vias: 1,
        largura: 80,
        agenteConfigurado: true,
        impressoras: [
          { id: "imp_cozinha", nome: "Cozinha", destino: "rede", endereco: "192.168.0.50:9100", setores: ["cozinha", "balcao"], ativa: true },
          { id: "imp_bar", nome: "Bar", destino: "rede", endereco: "192.168.0.51", setores: ["bar"], ativa: true },
        ],
      },
      whatsappConfig: { modoPedido: "ambos", provedor: "link", notificarRestaurante: true, notificarCliente: true, meta: { tokenConfigurado: false }, mensagens: { pronto: "Pedido #{numero} pronto!" } },
    },
  });
  ok(patch.status === 200 && patch.data.impressao.modo === "agente" && patch.data.impressao.impressoras.length === 2, "PATCH impressao", patch.data);
  ok(patch.data.impressao.agenteConfigurado === false, "agenteConfigurado vindo do cliente é ignorado");
  ok(patch.data.whatsappConfig.modoPedido === "ambos" && patch.data.whatsappConfig.meta.tokenConfigurado === true && patch.data.whatsappConfig.meta.phoneNumberId === "1098765", "PATCH whatsappConfig (merge; tokenConfigurado do cliente ignorado)", patch.data.whatsappConfig);
  ok(patch.data.whatsappConfig.mensagens.pronto === "Pedido #{numero} pronto!" && patch.data.whatsappConfig.mensagens.emPreparo, "mensagens mescladas");
  const bad = await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { impressao: { vias: 99 } } });
  ok(bad.status === 400, "validação zod (vias 99 → 400)");

  const tok = await call("POST", `/restaurants/${rid}/print-agent/token`, { token: dono });
  ok(tok.status === 200 && tok.data.token?.startsWith("cpa_"), "POST /print-agent/token");
  const agentToken = tok.data.token;
  const r2 = (await call("GET", `/restaurants/${rid}`, { token: dono })).data;
  ok(r2.impressao.agenteConfigurado === true && !JSON.stringify(r2).includes(agentToken), "agenteConfigurado true e token não volta");

  // -------------------------------------------------------------------------
  console.log("\n4) Checkout pelo WhatsApp + impressão automática + log manual");
  const menu = (await call("GET", `/public/menu/${slug}`)).data;
  const bebidaCat = menu.categories.find((c) => c.nome === "Bebidas");
  const bebida = menu.products.find((p) => p.categoryId === bebidaCat?.id);
  const burger = menu.products.find((p) => !p.setor && !p.grupos.some((g) => g.obrigatorio));
  ok(bebida?.setor === "bar", "produto de Bebidas com setor bar", bebida);
  const zona = menu.zones[0];
  const checkout = (extra) =>
    call("POST", "/public/orders", {
      body: {
        restaurantId: rid,
        cliente: { nome: "Cliente Smoke", telefone: "(19) 99777-6655" },
        tipo: "entrega",
        endereco: { rua: "Av. Smoke", numero: "42", bairro: zona.bairro, cidade: "Indaiatuba", uf: "SP" },
        itens: [
          { productId: burger.id, quantidade: 2, adicionais: [], observacao: "sem cebola, ponto médio" },
          { productId: bebida.id, quantidade: 1, adicionais: [] },
        ],
        ...extra,
      },
    });
  const co = await checkout({ metodo: "dinheiro", trocoPara: 200, canal: "whatsapp" });
  ok(co.status === 201 && co.data.order.canal === "whatsapp" && co.data.whatsappUrl?.startsWith("https://wa.me/5519998887766?text="), "canal whatsapp → order.canal + whatsappUrl", co.data?.whatsappUrl ?? co.data);
  ok(decodeURIComponent(co.data.whatsappUrl.split("text=")[1]).includes(`*Pedido #${co.data.order.numero}*`), "whatsappUrl com pedidoParaWhatsapp");
  ok(co.data.order.itens.find((i) => i.productId === bebida.id)?.setor === "bar", "OrderItem.setor copiado do produto");
  await sleep(800);
  const jobs1 = (await call("GET", `/restaurants/${rid}/print-jobs`, { token: dono })).data.filter((j) => j.orderId === co.data.order.id);
  ok(jobs1.length === 2 && jobs1.every((j) => j.status === "pending"), "ao_receber criou 2 jobs (cozinha+balcão e bar)", jobs1.map((j) => j.impressora.nome));
  const jobBar = jobs1.find((j) => j.impressora.id === "imp_bar");
  ok(jobBar?.linhas.some((l) => l.texto.includes("[ BAR ]")) && !jobBar.linhas.some((l) => l.texto.includes(burger.nome.slice(0, 10))), "job do bar só com itens do bar");
  const logs1 = (await call("GET", `/restaurants/${rid}/notifications?limit=10`, { token: dono })).data.filter((n) => n.orderId === co.data.order.id);
  ok(logs1.length === 2 && logs1.every((n) => n.status === "manual"), "WhatsApp modo link → 2 logs 'manual' (restaurante + cliente)", logs1);
  const sistemaOnly = await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { whatsappConfig: { modoPedido: "sistema" } } });
  const coBloq = await checkout({ metodo: "dinheiro", canal: "whatsapp" });
  ok(sistemaOnly.status === 200 && coBloq.status === 422 && coBloq.data.code === "invalido", "modoPedido sistema + canal whatsapp → 422 invalido");
  await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { whatsappConfig: { modoPedido: "ambos" } } });
  const link = await call("GET", `/orders/${co.data.order.id}/whatsapp?para=cliente&status=pronto`, { token: dono });
  ok(link.data?.url?.startsWith("https://wa.me/5519997776655") && link.data.texto === `Pedido #${co.data.order.numero} pronto!`, "GET /orders/:id/whatsapp", link.data);

  // agente em --teste
  const testJob = await call("POST", "/agent/jobs/test", { token: dono, body: { impressoraId: "imp_cozinha" } });
  ok(testJob.status === 200 && testJob.data.linhas.some((l) => l.texto.includes("PÁGINA DE TESTE")), "POST /agent/jobs/test com JWT do painel");
  ok((await call("GET", "/agent/jobs", { headers: { "X-Agent-Token": "cpa_errado_xxxxxxxxxxxxxxxxxxxx" } })).status === 401, "/agent/jobs com token errado → 401");
  ok((await call("GET", "/agent/jobs")).status === 401, "/agent/jobs sem token → 401");
  const pasta = mkdtempSync(join(tmpdir(), "smoke-print-"));
  const out = execFileSync(process.execPath, [AGENT, "--teste", "--uma-vez"], { env: { ...process.env, API_URL: API, AGENT_TOKEN: agentToken, TESTE_PORTA: "9109", TESTE_PASTA: pasta }, encoding: "utf8" });
  console.log(out.split("\n").map((l) => `      | ${l}`).join("\n"));
  const txts = readdirSync(pasta).filter((f) => f.endsWith(".txt"));
  const conteudo = txts.map((f) => readFileSync(join(pasta, f), "utf8")).join("\n=====\n");
  ok(txts.length === 3, `agente imprimiu 3 trabalhos na impressora fake (${pasta})`, txts);
  ok(conteudo.includes(`PEDIDO #${co.data.order.numero}`) && conteudo.includes("PÁGINA DE TESTE") && conteudo.includes("ação pão café"), "arquivos com a comanda e acentos (cp860)");
  const bin = readdirSync(pasta).filter((f) => f.endsWith(".bin")).map((f) => readFileSync(join(pasta, f)));
  ok(bin.every((b) => b[0] === 0x1b && b[1] === 0x40 && b.includes(Buffer.from([0x1b, 0x74, 3])) && b.includes(Buffer.from([0x1d, 0x56, 0x42]))), "ESC/POS: ESC @, ESC t 3 (PC860), corte GS V");
  const jobsDepois = (await call("GET", `/restaurants/${rid}/print-jobs`, { token: dono })).data;
  ok(jobsDepois.filter((j) => j.status === "done").length === 3 && jobsDepois.every((j) => j.status !== "pending"), "jobs marcados como done");
  const rAg = (await call("GET", `/restaurants/${rid}`, { token: dono })).data;
  ok(!!rAg.impressao.agenteVistoEm, "agenteVistoEm marcado");

  // ao_aceitar
  await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { impressao: { automatico: "ao_aceitar", vias: 2 } } });
  await call("PATCH", `/orders/${co.data.order.id}/status`, { token: dono, body: { status: "em_preparo" } });
  await sleep(800);
  const jobsAceitar = (await call("GET", `/restaurants/${rid}/print-jobs`, { token: dono })).data.filter((j) => j.status === "pending");
  ok(jobsAceitar.length === 4, "ao_aceitar + 2 vias → 4 jobs", jobsAceitar.length);
  const manual = await call("POST", `/orders/${co.data.order.id}/print`, { token: dono, body: { impressoraId: "imp_bar" } });
  ok(manual.status === 200 && manual.data.jobs.length === 2, "POST /orders/:id/print {impressoraId} → jobs do bar × 2 vias");

  // -------------------------------------------------------------------------
  console.log("\n5) WhatsApp Cloud API (fake Meta)");
  await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { whatsappConfig: { provedor: "meta" }, impressao: { automatico: "nunca" } } });
  const wt = await call("POST", `/restaurants/${rid}/whatsapp/test`, { token: dono, body: { numero: "(19) 99111-2233" } });
  ok(wt.data?.ok === true && mp.meta.at(-1)?.body?.to === "5519991112233" && mp.meta.at(-1)?.phoneId === "1098765" && mp.meta.at(-1)?.body?.type === "text", "whatsapp/test envia pela Cloud API (55DDDNUMERO)", wt.data);
  await call("PATCH", `/orders/${co.data.order.id}/status`, { token: dono, body: { status: "pronto" } });
  await sleep(800);
  ok(mp.meta.at(-1)?.body?.text?.body === `Pedido #${co.data.order.numero} pronto!`, "mudança de status → mensagem ao cliente", mp.meta.at(-1));
  const logs2 = (await call("GET", `/restaurants/${rid}/notifications`, { token: dono })).data;
  ok(logs2[0].status === "enviado", "log 'enviado'");

  // -------------------------------------------------------------------------
  console.log("\n6) Mercado Pago (fake REST)");
  const mpt = await call("POST", `/restaurants/${rid}/mercadopago/test`, { token: dono });
  ok(mpt.data?.ok === true && mpt.data.conta?.nickname === "TESTUSER123", "mercadopago/test (GET /users/me)", mpt.data);
  await call("PATCH", `/restaurants/${rid}/payment-settings`, { token: dono, body: { provedor: "mercadopago" } });
  await call("PATCH", `/restaurants/${rid}`, { token: dono, body: { impressao: { automatico: "ao_receber", vias: 1 }, whatsappConfig: { provedor: "link" } } });
  const pix = await checkout({ metodo: "pix_online" });
  const reqPix = mp.requests.filter((r) => r.path === "/v1/payments" && r.method === "POST").at(-1);
  ok(pix.status === 201 && pix.data.payment.qrCodeBase64 && pix.data.payment.copiaECola?.startsWith("000201") && pix.data.payment.provedor === "mercadopago" && pix.data.payment.provedorId, "Pix MP → copiaECola + qrCodeBase64 + provedorId", pix.data?.payment ?? pix.data);
  ok(pix.data.order.status === "aguardando_pagamento" && pix.data.payment.gateway === "mercadopago", "pedido aguardando pagamento");
  ok(reqPix.body.payment_method_id === "pix" && reqPix.body.external_reference === pix.data.order.id && reqPix.body.payer.email === `pedido+${pix.data.order.id}@cliente.cardapio.pro` && reqPix.headers["x-idempotency-key"] === pix.data.payment.id && !reqPix.body.notification_url && reqPix.body.date_of_expiration, "corpo do POST /v1/payments (e-mail técnico, idempotência, sem notification_url em http)", reqPix.body);
  const semToken = await call("POST", `/webhooks/mercadopago/${rid}`, { body: { type: "payment", data: { id: "999999999" } } });
  ok(semToken.status === 200, "webhook com id desconhecido → 200");
  const pend = await call("POST", `/webhooks/mercadopago/${rid}`, { body: { type: "payment", data: { id: pix.data.payment.provedorId } } });
  ok(pend.status === 200 && (await call("GET", `/public/orders/${pix.data.order.id}`)).data.order.status === "aguardando_pagamento", "webhook com status pending não confirma");
  mp.payments.get(pix.data.payment.provedorId).status = "approved";
  mp.payments.get(pix.data.payment.provedorId).date_approved = new Date().toISOString();
  const wh = await call("POST", `/webhooks/mercadopago/${rid}?type=payment&data.id=${pix.data.payment.provedorId}`, { body: { action: "payment.updated", type: "payment", data: { id: pix.data.payment.provedorId } } });
  const det = (await call("GET", `/public/orders/${pix.data.order.id}`)).data;
  ok(wh.status === 200 && det.order.status === "novo" && det.payment.status === "pago", "webhook approved → pedido novo + pagamento pago", { wh: wh.data, st: det.order.status });
  await sleep(800);
  ok((await call("GET", `/restaurants/${rid}/print-jobs`, { token: dono })).data.some((j) => j.orderId === pix.data.order.id), "pagamento aprovado disparou impressão ao_receber");
  ok(!JSON.stringify(det).includes(SEGREDOS[0]), "OrderDetail público sem access token");

  const card = await checkout({ metodo: "cartao_online" });
  const prefBody = [...mp.prefs.values()].at(-1);
  ok(card.status === 201 && card.data.payment.linkPagamento?.includes("sandbox") && card.data.order.linkPagamento === card.data.payment.linkPagamento && card.data.order.status === "aguardando_pagamento", "cartão MP → Checkout Pro (sandbox_init_point em teste)", card.data?.payment ?? card.data);
  ok(prefBody.payment_methods.installments === 3 && prefBody.payment_methods.excluded_payment_methods[0].id === "pix" && prefBody.back_urls.success.endsWith(`/${slug}/pedido/${card.data.order.id}`) && !prefBody.auto_return, "preferência: parcelas, sem pix, back_urls (auto_return só com https)", prefBody);
  const refresh0 = await call("POST", `/public/payments/${card.data.payment.id}/refresh`);
  ok(refresh0.status === 200 && refresh0.data.order.status === "aguardando_pagamento", "refresh sem pagamento no MP → continua aguardando");
  mp.payments.set("777001", { id: 777001, status: "approved", payment_method_id: "master", payment_type_id: "credit_card", transaction_amount: card.data.payment.valor, external_reference: card.data.order.id, installments: 2, card: { last_four_digits: "4321" }, date_approved: new Date().toISOString() });
  const refresh = await call("POST", `/public/payments/${card.data.payment.id}/refresh`);
  ok(refresh.data?.order?.status === "novo" && refresh.data.payment.status === "pago" && refresh.data.payment.ultimos4 === "4321" && refresh.data.payment.bandeira === "Mastercard" && refresh.data.payment.provedorId === "777001", "refresh → cartão aprovado (bandeira/final/parcelas)", refresh.data?.payment);

  const mpErr = await call("PUT", `/restaurants/${rid}/secrets`, { token: dono, body: { mercadopagoAccessToken: "" } });
  ok(mpErr.data.pagamento.mercadopago.tokenConfigurado === false, "string vazia apaga o token");
  const semMp = await checkout({ metodo: "pix_online" });
  ok(semMp.status === 422 && semMp.data.code === "invalido", "provedor mercadopago sem token → 422");
} catch (e) {
  falhas++;
  console.error("ERRO:", e);
} finally {
  fake.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo ✅");
process.exit(falhas ? 1 : 0);
