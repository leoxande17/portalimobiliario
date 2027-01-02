export const brl = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

export const finalidadeLabel = { venda: "Venda", locacao: "Locação" } as const;
export const tipoLabel = { apartamento: "Apartamento", casa: "Casa", terreno: "Terreno", comercial: "Comercial", rural: "Rural" } as const;
export const statusLabel = { rascunho: "Rascunho", publicado: "Publicado", arquivado: "Arquivado" } as const;
export const mapaLabel = { oculto: "Não mostrar mapa", exato: "Mostrar o ponto exato", aproximado: "Mostrar só a região (esconde rua e número)" } as const;

// "86010001" -> "86010-001"; devolve o que veio se não tiver 8 dígitos
export const cepFormatado = (cep: string | null | undefined) => {
  const d = (cep ?? "").replace(/\D/g, "");
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : (cep ?? "");
};

export const rotulo = (mapa: Record<string, string>, v: string | null | undefined) => (v ? mapa[v] ?? v : "");

// "1 quarto", "2 quartos"; vazio quando não informado
export const qtd = (n: number | null | undefined, um: string, varios: string) =>
  n == null || n === 0 ? "" : `${n} ${n === 1 ? um : varios}`;

// 5543999990000 -> (43) 99999-0000
export function foneBR(digitos: string | null | undefined) {
  const d = (digitos ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos ?? "";
}

// Link do WhatsApp; números brasileiros sem o 55 ganham o código do país
export function waLink(fone: string | null | undefined, texto?: string) {
  let d = (fone ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

// "Condomínio R$ 500/mês · IPTU R$ 1.200/ano"; vazio quando nenhum dos dois foi informado
export function custosTexto(i: { condominio?: number | null; iptu?: number | null; iptu_periodo?: string | null }, curto = false) {
  const cond = i.condominio ? `${curto ? "Cond." : "Condomínio"} ${brl(i.condominio)}/mês` : "";
  const iptu = i.iptu ? `IPTU ${brl(i.iptu)}/${i.iptu_periodo === "mensal" ? "mês" : "ano"}` : "";
  return [cond, iptu].filter(Boolean).join(" · ");
}
