/**
 * O que cada critério do ranking pode contar. Arquivo puro (sem banco): serve
 * à nota, à rota de configuração e às telas.
 *
 * 16/12/2026 (Jeferson e Charles: "está puxando a mesma avaliação, positiva e
 * negativa"): o gestor tinha criado "Avaliação Negativa", "Fechamento por
 * Indicação", "Qualificação/Abordagem", "Apresentação/Follow-Up" e "Não
 * Atingimento de Meta", mas o sistema não sabia contar nenhuma dessas coisas.
 * Ele escolheu a medida mais parecida e as abas repetiam o número de outra.
 * Agora cada uma tem a sua medida, e a tela avisa quando duas contam o mesmo.
 */

export interface Medida {
  valor: string;
  rotulo: string;
  ajuda: string;
}

/** As medidas que o sistema sabe calcular, na ordem do seletor do gestor. */
export const MEDIDAS: Medida[] = [
  { valor: "avaliacao_positiva", rotulo: "Avaliações positivas", ajuda: "Clientes que avaliaram bem: 4 ou 5 estrelas, ou avaliação confirmada sem nota. Só abrir o link não conta." },
  { valor: "avaliacao_negativa", rotulo: "Avaliações negativas", ajuda: "Clientes que deram de 1 a 3 estrelas. Quanto menos, melhor." },
  { valor: "avaliacao_conquistada", rotulo: "Avaliações recebidas (abriu ou avaliou)", ajuda: "Conta quando o cliente abre o link ou o gestor confirma (pela data da abertura), sem separar boa de ruim." },
  { valor: "avaliacao_enviada", rotulo: "Avaliações enviadas", ajuda: "Pedidos de avaliação que o vendedor mandou ao cliente no período." },
  { valor: "qualificacao", rotulo: "Qualificação e abordagem", ajuda: "Clientes que o vendedor levou para a Qualificação, ou com ligação ou e-mail registrado, um por cliente. Movimento feito pela IA não conta." },
  { valor: "apresentacao", rotulo: "Apresentação e follow-up", ajuda: "Clientes que o vendedor levou para Apresentação ou Follow-up, ou com visita, reunião, orçamento ou follow-up registrado, um por cliente. Movimento feito pela IA não conta." },
  { valor: "indicacao", rotulo: "Indicação de clientes", ajuda: "Clientes que chegaram por indicação (atividade com origem Indicação ou contato de origem indicação), um por cliente." },
  { valor: "indicacao_fechada", rotulo: "Indicação que fechou", ajuda: "Vendas fechadas no período para cliente que veio por indicação." },
  { valor: "recompra", rotulo: "Recompra", ajuda: "Venda para cliente que já havia comprado antes do período." },
  { valor: "prospeccao_fechada", rotulo: "Prospecção que fechou", ajuda: "Venda de cliente que o vendedor trouxe (sem lead de anúncio, sem contato criado sozinho pelo WhatsApp e sem cadastro feito na hora da venda)." },
  { valor: "ticket_medio", rotulo: "Ticket médio", ajuda: "Faturamento ÷ número de vendas, em reais. Quem não vendeu fica fora desta medida." },
  { valor: "conversao", rotulo: "Conversão (%)", ajuda: "Ganhos ÷ (ganhos + perdidos) entre os negócios decididos no período. Meta em %." },
  { valor: "preco_mantido", rotulo: "Preço mantido (%)", ajuda: "Quanto do preço de tabela foi mantido nas vendas (100% = sem desconto). Meta em %." },
  { valor: "ciclo_medio", rotulo: "Ciclo médio (dias)", ajuda: "Dias do cadastro do cliente até a venda. Menor é melhor: a meta é o teto." },
  { valor: "cancelamentos", rotulo: "Cancelamentos", ajuda: "Vendas canceladas no período. Menor é melhor: a meta é o máximo aceitável." },
  { valor: "atingimento_meta", rotulo: "Atingimento da meta (%)", ajuda: "Faturamento ÷ meta de faturamento aprovada do mês. Meta em % (100 = bateu)." },
  { valor: "nao_atingimento", rotulo: "Quanto falta para a meta (%)", ajuda: "Quanto falta para a meta de faturamento aprovada do mês. 0% = bateu. Quanto menos, melhor." },
  { valor: "venda_lead", rotulo: "Venda de lead fechada", ajuda: "Venda fechada de cliente que veio de anúncio ou campanha de marketing." },
  { valor: "lead_recebido", rotulo: "Leads recebidos", ajuda: "Leads de anúncio ou campanha que chegaram para a pessoa no período." },
  { valor: "venda_nova", rotulo: "Vendas fechadas", ajuda: "Quantidade de negócios fechados no período." },
  { valor: "faturamento", rotulo: "Faturamento", ajuda: "Soma vendida no período, em reais." },
  { valor: "prospeccao", rotulo: "Prospecção por categoria", ajuda: "Clientes que o vendedor prospectou: contato que ele trouxe (sem anúncio, sem WhatsApp automático) ou atividade de Prospecção, um por cliente." },
  { valor: "atividades", rotulo: "Atividades registradas", ajuda: "Quantidade de atividades lançadas no período." },
  { valor: "crm_em_dia", rotulo: "CRM em dia", ajuda: "Percentual de preenchimento: próximo contato, categoria e último contato. Meta 100." },
];

/** Critério com outra medida (ex.: a antiga "negociacao") é ignorado. */
export const MEDIDAS_CONHECIDAS = new Set(MEDIDAS.map((m) => m.valor));

/** Menor é melhor: a meta é o teto aceitável. */
export const MEDIDAS_INVERSAS = new Set(["ciclo_medio", "cancelamentos", "avaliacao_negativa", "nao_atingimento"]);

export function ajudaDaMedida(medida: string): string {
  return MEDIDAS.find((m) => m.valor === medida)?.ajuda ?? "";
}

/** Como mostrar o número de cada medida. */
export function unidadeDaMedida(medida: string): "moeda" | "quantidade" | "percentual" | "dias" {
  if (medida === "faturamento" || medida === "ticket_medio") return "moeda";
  if (["conversao", "preco_mantido", "atingimento_meta", "nao_atingimento", "crm_em_dia"].includes(medida)) return "percentual";
  if (medida === "ciclo_medio") return "dias";
  return "quantidade";
}

/*
 * O banco só aceita em `medida` a lista da migração 118. As medidas de
 * 16/12/2026 são gravadas como a medida antiga mais próxima, com a marca
 * "conta:<medida nova>" em categoria_alvo (texto livre). Só estas duas
 * funções conhecem essa marca: o resto do código vê a medida de verdade.
 */
const MARCA = "conta:";
const BASE_NO_BANCO: Record<string, string> = {
  avaliacao_positiva: "avaliacao_conquistada",
  avaliacao_negativa: "avaliacao_conquistada",
  indicacao_fechada: "indicacao",
  qualificacao: "prospeccao",
  apresentacao: "prospeccao",
  nao_atingimento: "atingimento_meta",
};

export function medidaParaOBanco(medida: string, categoriaAlvo: string | null): { medida: string; categoria_alvo: string | null } {
  const base = BASE_NO_BANCO[medida];
  if (base) return { medida: base, categoria_alvo: MARCA + medida };
  return { medida, categoria_alvo: medida === "prospeccao" ? categoriaAlvo || null : null };
}

export function criterioDoBanco<T extends { medida: string; categoria_alvo: string | null }>(c: T): T {
  if (!c.categoria_alvo?.startsWith(MARCA)) return c;
  return { ...c, medida: c.categoria_alvo.slice(MARCA.length), categoria_alvo: null };
}

/** Grupos de critérios ligados que contam a mesma coisa (as abas mostrariam o mesmo número). */
export function criteriosRepetidos(
  criterios: { titulo: string; medida: string; categoria_alvo: string | null; ativo: boolean }[],
): string[][] {
  const grupos = new Map<string, string[]>();
  for (const c of criterios) {
    if (!c.ativo) continue;
    const chave = `${c.medida}|${c.categoria_alvo ?? ""}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), c.titulo]);
  }
  return [...grupos.values()].filter((g) => g.length > 1);
}

/** Até quantas estrelas a avaliação é negativa (a mesma régua do Pós-venda › Avaliações). */
export const NOTA_NEGATIVA_ATE = 3;

export interface AvaliacaoFeita {
  vendedor_id: string | null;
  quando: string;
  /** Estrelas; null = avaliou, mas ninguém informou a nota. */
  nota: number | null;
}

/**
 * Junta o pedido do Google (confirmado pelo gestor ou pela conversa) com a
 * nota do Pós-venda, uma avaliação por venda. Vale a data da confirmação;
 * sem ela, a do pós-venda.
 */
export function avaliacoesFeitas(
  confirmados: { venda_id: string | null; vendedor_id: string | null; confirmado_em: string | null }[],
  posVendas: { venda_id: string | null; vendedor_id: string | null; nota_avaliacao: number | null; pos_venda_realizado_em: string | null; updated_at: string | null }[],
): AvaliacaoFeita[] {
  const notaDaVenda = new Map<string, number>();
  for (const p of posVendas) if (p.venda_id && p.nota_avaliacao) notaDaVenda.set(p.venda_id, p.nota_avaliacao);

  const saida: AvaliacaoFeita[] = [];
  const jaContou = new Set<string>();
  for (const c of confirmados) {
    if (!c.confirmado_em || (c.venda_id && jaContou.has(c.venda_id))) continue;
    if (c.venda_id) jaContou.add(c.venda_id);
    saida.push({ vendedor_id: c.vendedor_id, quando: c.confirmado_em, nota: (c.venda_id && notaDaVenda.get(c.venda_id)) || null });
  }
  for (const p of posVendas) {
    if (!p.nota_avaliacao || (p.venda_id && jaContou.has(p.venda_id))) continue;
    const quando = p.pos_venda_realizado_em ?? p.updated_at;
    if (quando) saida.push({ vendedor_id: p.vendedor_id, quando, nota: p.nota_avaliacao });
  }
  return saida;
}

/** Quem empata divide a posição (antes, zero a zero ganhava medalha pela ordem alfabética). */
export function comPosicao<T extends { valor: number; semDado: boolean }>(ordenadas: T[]): (T & { posicao: number })[] {
  let posicao = 0;
  return ordenadas.map((l, i) => {
    const antes = ordenadas[i - 1];
    if (!antes || antes.valor !== l.valor || antes.semDado !== l.semDado) posicao = i + 1;
    return { ...l, posicao };
  });
}
