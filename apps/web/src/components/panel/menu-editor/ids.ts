/** id local para itens criados no formulário (grupos/opções de adicionais) */
export const uidLocal = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
