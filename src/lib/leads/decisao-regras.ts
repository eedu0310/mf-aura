/**
 * Decisão do vendedor sobre um lead: "já atendi", "lead frio" ou "é pós-venda".
 *
 * 14/12/2026: o gestor contou três problemas que são o mesmo —
 *  - o vendedor chama o cliente pelo WhatsApp do celular e a conversa continua
 *    "sem atendimento" no AURA;
 *  - marcar "lead frio" na tela de Leads só mudava a fila de leads; a conversa
 *    do WhatsApp, os alertas guardados e o próximo contato do cliente seguiam
 *    iguais, e o aviso de "lead não atendido" continuava chegando;
 *  - no Meu Dia, os follow-ups não tinham como dizer "esse não se cobra mais".
 *
 * Uma decisão só, que vale em todo lugar: fila de leads, conversa do WhatsApp,
 * cadastro do cliente e card do funil. As regras ficam aqui, puras; quem grava
 * é src/lib/leads/decisao.ts.
 */

export type DecisaoDoLead = "atendido" | "lead_frio" | "pos_venda";

export const DECISOES: DecisaoDoLead[] = ["atendido", "lead_frio", "pos_venda"];

export function ehDecisao(v: unknown): v is DecisaoDoLead {
  return typeof v === "string" && (DECISOES as string[]).includes(v);
}

export const TEXTO_DA_DECISAO: Record<DecisaoDoLead, { botao: string; feito: string }> = {
  atendido: { botao: "Já atendi", feito: "Marcado como atendido." },
  lead_frio: { botao: "Lead frio", feito: "Marcado como lead frio. A AURA não cobra mais este contato." },
  pos_venda: { botao: "É pós-venda", feito: "Marcado como pós-venda. Saiu da fila de leads e das cobranças." },
};

/**
 * Etiquetas gravadas no cadastro do cliente. Enquanto uma delas estiver lá, a
 * AURA não cobra follow-up nem "esfriando" deste contato (relacionamento-atencao).
 * Tirar a etiqueta na ficha do cliente volta a cobrança.
 */
export const ETIQUETA_LEAD_FRIO = "Lead frio";
export const ETIQUETA_POS_VENDA = "Pós-venda";
export const ETIQUETAS_SEM_COBRANCA = [ETIQUETA_LEAD_FRIO, ETIQUETA_POS_VENDA];

/** Status da fila de leads que ainda esperam alguém atender. */
export const STATUS_ESPERANDO = ["aguardando_sdr", "atribuido_sdr", "repassado_vendedor"];

/** O que muda na linha da fila de leads (leads_recebidos). */
export function patchDoLead(decisao: DecisaoDoLead, userId: string, agoraIso: string): Record<string, unknown> {
  if (decisao === "pos_venda") {
    return { natureza: "cliente", motivo_natureza: "Pós-venda", descartado_em: agoraIso, descartado_por: userId };
  }
  return {
    status: decisao === "atendido" ? "respondido" : "lead_frio",
    respondido_em: agoraIso,
    respondido_por: userId,
  };
}

/**
 * O que muda na conversa do WhatsApp (whatsapp_ia_leads).
 *
 * "Já atendi" diz à AURA que a conversa não espera resposta AGORA: os alertas
 * de antes deste instante somem (filtrarPeloVeredito) e uma mensagem nova do
 * cliente volta a acender o alerta. Lead frio e pós-venda saem dos alertas de
 * vez (ignorado), como "não é lead" e "cliente antigo" já faziam.
 */
export function patchDaConversa(decisao: DecisaoDoLead, userId: string, agoraIso: string): Record<string, unknown> {
  const base = { alertas: [], precisa_resposta: false, ultima_analise_em: agoraIso, updated_at: agoraIso };
  if (decisao === "atendido") return base;
  if (decisao === "lead_frio") return { ...base, ignorado: true };
  return { ...base, ignorado: true, natureza: "cliente", classificado_em: agoraIso, classificado_por: userId };
}

/** O que muda no cadastro do cliente (relacionamentos). */
export function patchDoRelacionamento(
  decisao: DecisaoDoLead,
  atual: { tags: string[] | null; proximoContatoEm: string | null },
  agoraIso: string,
): Record<string, unknown> {
  const tags = (atual.tags ?? []).filter((t) => !ETIQUETAS_SEM_COBRANCA.includes(t));
  const vencido = atual.proximoContatoEm ? Date.parse(atual.proximoContatoEm) < Date.parse(agoraIso) : false;
  if (decisao === "atendido") {
    // Atendeu agora: conta como contato. Um próximo contato já vencido deixa
    // de valer; um marcado para frente continua.
    return {
      ultimo_contato_em: agoraIso,
      ultimo_contato: agoraIso.slice(0, 10),
      ...(vencido ? { proximo_contato_em: null, proximo_contato: "a definir" } : {}),
    };
  }
  return {
    tags: [...tags, decisao === "lead_frio" ? ETIQUETA_LEAD_FRIO : ETIQUETA_POS_VENDA],
    proximo_contato_em: null,
    proximo_contato: "a definir",
    ...(decisao === "pos_venda" ? { status_relacionamento: "cliente" } : {}),
  };
}

/** Para que etapa vai o negócio aberto do cliente (chave do funil), ou nenhuma. */
export function etapaDestino(decisao: DecisaoDoLead): "lead_frio" | "posvenda" | null {
  if (decisao === "lead_frio") return "lead_frio";
  if (decisao === "pos_venda") return "posvenda";
  return null;
}

/** Jeitos de escrever o mesmo telefone na fila de leads (com e sem 55, com e sem o 9). */
export function variantesDoTelefone(telefone: string | null | undefined): string[] {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (d.length < 10) return [];
  const local = d.startsWith("55") && (d.length === 12 || d.length === 13) ? d.slice(2) : d;
  const locais = new Set([local]);
  if (local.length === 10) locais.add(`${local.slice(0, 2)}9${local.slice(2)}`);
  if (local.length === 11 && local[2] === "9") locais.add(`${local.slice(0, 2)}${local.slice(3)}`);
  const out = new Set<string>();
  for (const l of locais) {
    out.add(l);
    out.add(`55${l}`);
  }
  if (telefone) out.add(telefone);
  return [...out];
}
