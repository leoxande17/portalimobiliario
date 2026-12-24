export const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
export const finalidadeLabel = { venda: "Venda", locacao: "Locação" } as const;
