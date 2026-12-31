// Comodidades que o corretor marca no imóvel. A chave vai para o banco (properties.comodidades);
// o nome aparece na tela. Para incluir uma nova, basta acrescentar aqui (o banco só confere o formato).
export const gruposComodidades = [
  {
    grupo: "No imóvel",
    itens: {
      varanda: "Varanda ou sacada",
      varanda_gourmet: "Varanda gourmet",
      churrasqueira: "Churrasqueira",
      ar_condicionado: "Ar-condicionado",
      armarios_planejados: "Armários planejados",
      mobiliado: "Mobiliado",
      area_servico: "Área de serviço",
      quintal: "Quintal",
      piscina_privativa: "Piscina privativa",
      aceita_pets: "Aceita animais",
      energia_solar: "Energia solar",
    },
  },
  {
    grupo: "Lazer",
    itens: {
      piscina: "Piscina",
      playground: "Playground",
      academia: "Academia",
      salao_festas: "Salão de festas",
      espaco_gourmet: "Espaço gourmet",
      quadra: "Quadra esportiva",
      salao_jogos: "Salão de jogos",
      brinquedoteca: "Brinquedoteca",
      sauna: "Sauna",
      pet_place: "Espaço pet",
    },
  },
  {
    grupo: "Condomínio e segurança",
    itens: {
      elevador: "Elevador",
      portaria_24h: "Portaria 24 horas",
      condominio_fechado: "Condomínio fechado",
      cameras: "Câmeras de segurança",
      bicicletario: "Bicicletário",
      gerador: "Gerador",
    },
  },
] as const;

export const comodidadeLabel: Record<string, string> = Object.fromEntries(
  gruposComodidades.flatMap((g) => Object.entries(g.itens))
);

// Só chaves conhecidas, sem repetir, na ordem da lista acima
export const limparComodidades = (valores: unknown[]) => {
  const marcadas = new Set(valores.map(String));
  return Object.keys(comodidadeLabel).filter((k) => marcadas.has(k));
};

// Agrupa as comodidades de um imóvel para exibir, mantendo a ordem da lista
export const agruparComodidades = (lista: string[] | null | undefined) =>
  gruposComodidades
    .map((g) => ({ grupo: g.grupo, itens: Object.entries(g.itens).filter(([k]) => lista?.includes(k)).map(([, nome]) => nome) }))
    .filter((g) => g.itens.length > 0);

// Condomínio faz sentido para apartamento, sala comercial e imóvel em condomínio fechado
export const temCondominio = (tipo: string | null | undefined, comodidades: readonly string[] | null | undefined) =>
  tipo === "apartamento" || tipo === "comercial" || !!comodidades?.includes("condominio_fechado");

export const periodoIptuLabel = { anual: "por ano", mensal: "por mês" } as const;
