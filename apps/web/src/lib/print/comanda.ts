/**
 * Impressão da comanda pelo navegador.
 * `comandaLinhas` (shared) → HTML monoespaçado na largura da bobina → iframe oculto → `print()` do iframe.
 * Com o Chrome aberto com `--kiosk-printing` a impressão sai direto na impressora padrão, sem diálogo.
 */
import { comandaLinhas, impressaoDe, type ComandaOpcoes } from "@cardapio/shared/defaults";
import type { ConfigImpressao, Order, Restaurant, SetorImpressao } from "@/lib/types";

export type LinhaComanda = ReturnType<typeof comandaLinhas>[number];
type RestauranteComanda = Pick<Restaurant, "nome" | "telefone"> & Partial<Pick<Restaurant, "logoUrl" | "impressao">>;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** opções de comanda a partir da configuração do restaurante */
export function opcoesComanda(cfg: ConfigImpressao, extra: { setor?: SetorImpressao; via?: number } = {}): ComandaOpcoes {
  return { largura: cfg.largura, mostrarPrecos: cfg.mostrarPrecos, mensagemRodape: cfg.mensagemRodape || undefined, ...extra };
}

/** corpo de UMA via (sem <html>) */
export function comandaHtml(linhas: LinhaComanda[], o: { logoUrl?: string } = {}) {
  const corpo = linhas
    .map((l) => {
      const cls = [l.destaque ? "b" : "", l.grande ? "g" : ""].filter(Boolean).join(" ");
      return `<div class="l${cls ? ` ${cls}` : ""}">${esc(l.texto) || "&nbsp;"}</div>`;
    })
    .join("");
  const logo = o.logoUrl ? `<div class="logo"><img src="${esc(o.logoUrl)}" alt="" /></div>` : "";
  return `<section class="via">${logo}${corpo}</section>`;
}

/** documento completo com N vias (quebra de página entre elas) */
export function comandaDocumento(vias: LinhaComanda[][], largura: 58 | 80, o: { logoUrl?: string; titulo?: string } = {}) {
  const mm = largura === 58 ? 58 : 80;
  // 32 ou 48 colunas cabem na área útil (~48/72 mm) com fonte monoespaçada
  const fonte = largura === 58 ? 11 : 12;
  const css = `
    @page { size: ${mm}mm auto; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; }
    body { width: ${mm}mm; padding: 3mm ${largura === 58 ? 2 : 3}mm; font: ${fonte}px/1.25 "Courier New", ui-monospace, Menlo, Consolas, monospace; }
    .l { white-space: pre; overflow: hidden; }
    .b { font-weight: 700; }
    .g { font-size: 1.3em; line-height: 1.3; }
    .logo { text-align: center; margin-bottom: 2mm; }
    .logo img { max-width: 60%; max-height: 22mm; filter: grayscale(1); }
    .via + .via { page-break-before: always; break-before: page; }
  `;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>${esc(o.titulo ?? "Comanda")}</title><style>${css}</style></head><body>${vias
    .map((v) => comandaHtml(v, { logoUrl: o.logoUrl }))
    .join("")}</body></html>`;
}

/** linhas de todas as vias de um pedido, conforme a configuração */
export function viasDoPedido(order: Order, restaurant: RestauranteComanda, cfg = impressaoDe(restaurant)) {
  const n = Math.max(1, Math.min(5, cfg.vias || 1));
  return Array.from({ length: n }, (_, i) => comandaLinhas(order, restaurant, opcoesComanda(cfg, { via: i + 1 })));
}

let fila: Promise<void> = Promise.resolve();

/** imprime um HTML num iframe oculto. Resolve depois que o diálogo fecha (ou logo, no modo kiosk) */
export function imprimirHtml(html: string): Promise<void> {
  // em fila: dois pedidos chegando juntos não disputam o mesmo diálogo
  const job = fila.then(
    () =>
      new Promise<void>((resolve) => {
        if (typeof document === "undefined") return resolve();
        const iframe = document.createElement("iframe");
        iframe.setAttribute("aria-hidden", "true");
        iframe.tabIndex = -1;
        Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0", opacity: "0", pointerEvents: "none" });
        let done = false;
        const fim = () => {
          if (done) return;
          done = true;
          setTimeout(() => iframe.remove(), 1000);
          resolve();
        };
        iframe.onload = () => {
          const w = iframe.contentWindow;
          if (!w) return fim();
          let iniciou = false;
          const imprimir = () => {
            if (iniciou) return;
            iniciou = true;
            try {
              w.addEventListener("afterprint", fim, { once: true });
              w.focus();
              w.print();
            } catch {
              /* bloqueado pelo navegador */
            }
            // alguns navegadores não disparam afterprint; print() é bloqueante nos demais
            setTimeout(fim, 1500);
          };
          // espera o logo (se houver) carregar
          const imgs = Array.from(w.document.images);
          if (!imgs.length) return imprimir();
          let pend = imgs.length;
          const ok = () => {
            pend -= 1;
            if (pend <= 0) imprimir();
          };
          for (const img of imgs) {
            if (img.complete) ok();
            else {
              img.addEventListener("load", ok, { once: true });
              img.addEventListener("error", ok, { once: true });
            }
          }
          setTimeout(imprimir, 2500);
        };
        iframe.srcdoc = html;
        document.body.appendChild(iframe);
      }),
  );
  fila = job.catch(() => undefined);
  return job;
}

/** imprime a comanda de um pedido pelo navegador (todas as vias configuradas) */
export function imprimirPedidoNavegador(order: Order, restaurant: RestauranteComanda, cfg = impressaoDe(restaurant)) {
  const vias = viasDoPedido(order, restaurant, cfg);
  const logoUrl = cfg.imprimirLogo ? restaurant.logoUrl : undefined;
  return imprimirHtml(comandaDocumento(vias, cfg.largura, { logoUrl, titulo: `Pedido #${order.numero}` }));
}
