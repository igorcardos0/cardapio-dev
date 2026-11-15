/**
 * Modo demonstração: acessos rápidos com as contas do seed da API, seletor de visão e "restaurar dados".
 * NEXT_PUBLIC_DEMO_MODE=true|false (embutido no build). Sem a variável: ligado no `next dev`, desligado em produção.
 */
const flag = process.env.NEXT_PUBLIC_DEMO_MODE;
export const DEMO_MODE = flag ? flag === "true" : process.env.NODE_ENV !== "production";

/** Senha das contas de demonstração do seed (usada só quando DEMO_MODE=true) */
export const DEMO_PASSWORD = "demo1234";

export const DEMO_ADMIN_EMAIL = "admin@cardapio.pro";
