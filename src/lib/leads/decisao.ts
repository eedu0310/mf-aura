/**
 * Grava a decisão do vendedor sobre um lead em TODOS os lugares que cobram
 * atendimento (regras em decisao-regras.ts):
 *   - fila de leads (leads_recebidos): sai da espera;
 *   - conversa do WhatsApp (whatsapp_ia_leads): para de mostrar "esperando";
 *   - cadastro do cliente (relacionamentos): etiqueta e próximo contato;
 *   - card do funil: lead frio vai para Leads frios; pós-venda para Pós-venda;
 *   - cartões pendentes dos agentes sobre este cliente: concluídos.
 *
 * Só roda no servidor (chave de serviço). Quem chama já conferiu a permissão.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { carregarFunil } from "@/lib/funil-servidor";
import { acharEtapa, nomeDaChave, probabilidadeDe } from "@/lib/funil";
import {
  STATUS_ESPERANDO, etapaDestino, patchDaConversa, patchDoLead, patchDoRelacionamento, variantesDoTelefone, type DecisaoDoLead,
} from "./decisao-regras";

export interface AlvoDaDecisao {
  relacionamentoId?: string | null;
  leadId?: string | null;
  chatJid?: string | null;
}

export interface RelDaDecisao {
  id: string;
  owner_id: string;
  empresa: string;
  nome: string | null;
  telefone: string | null;
  tags: string[] | null;
  proximo_contato_em: string | null;
}

/** Acha o cliente e os telefones a partir do que a tela tem na mão. */
export async function acharAlvo(sb: SupabaseClient, userId: string, alvo: AlvoDaDecisao) {
  let relId = alvo.relacionamentoId ?? null;
  let telefone: string | null = null;
  let empresaDoLead: string | null = null;
  let donoDoLead: string | null = null;

  if (!relId && alvo.chatJid) {
    const { data } = await sb
      .from("whatsapp_ia_leads")
      .select("relacionamento_id, carteira_relacionamento_id, telefone")
      .eq("owner_id", userId)
      .eq("chat_jid", alvo.chatJid)
      .maybeSingle();
    relId = (data?.carteira_relacionamento_id as string) ?? (data?.relacionamento_id as string) ?? null;
    telefone = (data?.telefone as string) ?? null;
    if (!telefone) telefone = alvo.chatJid.split("@")[0]?.replace(/\D/g, "") || null;
  }
  if (alvo.leadId) {
    const { data } = await sb
      .from("leads_recebidos")
      .select("relacionamento_id, telefone, empresa, vendedor_id, sdr_id")
      .eq("id", alvo.leadId)
      .maybeSingle();
    if (data) {
      relId = relId ?? (data.relacionamento_id as string) ?? null;
      telefone = telefone ?? (data.telefone as string) ?? null;
      empresaDoLead = data.empresa as string;
      donoDoLead = (data.vendedor_id as string) ?? (data.sdr_id as string) ?? null;
    }
  }

  let rel: RelDaDecisao | null = null;
  if (relId) {
    const { data } = await sb
      .from("relacionamentos")
      .select("id, owner_id, empresa, nome, telefone, tags, proximo_contato_em")
      .eq("id", relId)
      .maybeSingle();
    rel = (data as RelDaDecisao) ?? null;
  }
  return {
    rel,
    telefone: telefone ?? rel?.telefone ?? null,
    empresa: rel?.empresa ?? empresaDoLead,
    dono: rel?.owner_id ?? donoDoLead,
  };
}

export async function aplicarDecisao(
  sb: SupabaseClient,
  d: {
    decisao: DecisaoDoLead;
    userId: string;
    alvo: AlvoDaDecisao;
    rel: RelDaDecisao | null;
    telefone: string | null;
    empresa: string;
  },
): Promise<{ leads: number; conversas: number; negocios: number }> {
  const agora = new Date().toISOString();
  const { decisao, userId, rel, empresa } = d;
  const resultado = { leads: 0, conversas: 0, negocios: 0 };

  // 1. Fila de leads.
  const patchLead = patchDoLead(decisao, userId, agora);
  const filtros: ((q: any) => any)[] = [];
  if (d.alvo.leadId) filtros.push((q) => q.eq("id", d.alvo.leadId));
  if (rel) filtros.push((q) => q.eq("relacionamento_id", rel.id));
  const variantes = variantesDoTelefone(d.telefone);
  if (variantes.length) filtros.push((q) => q.in("telefone", variantes));
  for (const filtro of filtros) {
    const { data, error } = await filtro(
      sb.from("leads_recebidos").update(patchLead).eq("empresa", empresa).in("status", STATUS_ESPERANDO).or("natureza.is.null,natureza.eq.lead"),
    ).select("id");
    if (error) console.error("[decisao] leads:", error.message);
    resultado.leads += data?.length ?? 0;
  }

  // 2. Conversa(s) do WhatsApp deste cliente.
  const patchConversa = patchDaConversa(decisao, userId, agora);
  const conversas: ((q: any) => any)[] = [];
  if (d.alvo.chatJid) conversas.push((q) => q.eq("owner_id", userId).eq("chat_jid", d.alvo.chatJid));
  if (rel) {
    conversas.push((q) => q.eq("relacionamento_id", rel.id));
    conversas.push((q) => q.eq("carteira_relacionamento_id", rel.id));
  }
  for (const filtro of conversas) {
    const { data, error } = await filtro(sb.from("whatsapp_ia_leads").update(patchConversa)).select("id");
    if (error) console.error("[decisao] conversa:", error.message);
    resultado.conversas += data?.length ?? 0;
  }

  if (!rel) return resultado;

  // 3. Cadastro do cliente.
  const { error: eRel } = await sb
    .from("relacionamentos")
    .update(patchDoRelacionamento(decisao, { tags: rel.tags, proximoContatoEm: rel.proximo_contato_em }, agora))
    .eq("id", rel.id);
  if (eRel) console.error("[decisao] cliente:", eRel.message);

  // 4. Negócio aberto: Leads frios ou Pós-venda. Fechado/perdido não se mexe.
  const chave = etapaDestino(decisao);
  if (chave) {
    const funil = await carregarFunil(sb, empresa);
    const destino = nomeDaChave(chave, funil);
    const { data: ops } = await sb
      .from("oportunidades")
      .select("id, etapa")
      .eq("relacionamento_id", rel.id);
    for (const op of ops ?? []) {
      const etapa = acharEtapa(op.etapa as string, funil);
      if (!destino || etapa?.tipo !== "aberta" || etapa.chave === "lead_frio") continue;
      const { error } =
        chave === "posvenda"
          ? await sb.rpc("aura_card_para_posvenda_sem_venda", { p_oportunidade_id: op.id, p_etapa: destino })
          : await sb
              .from("oportunidades")
              .update({ etapa: destino, probabilidade: probabilidadeDe(destino, funil), updated_at: agora, dias_parado: 0 })
              .eq("id", op.id);
      if (error) console.error("[decisao] negócio:", error.message);
      else resultado.negocios++;
    }
  }

  // 5. Pós-venda sem venda: card de cliente antigo, se ainda não houver.
  if (decisao === "pos_venda") {
    const [{ data: pos }, { data: venda }] = await Promise.all([
      sb.from("pos_vendas").select("id").eq("relacionamento_id", rel.id).limit(1),
      sb.from("vendas").select("id").eq("relacionamento_id", rel.id).limit(1),
    ]);
    if (!pos?.length && !venda?.length) {
      const { error } = await sb.from("pos_vendas").insert({
        empresa,
        origem: "cliente_antigo",
        status: "cliente_antigo",
        relacionamento_id: rel.id,
        vendedor_id: rel.owner_id,
        cliente: rel.nome ?? "Cliente",
        telefone: rel.telefone,
        produto: "Cliente antigo",
        observacao: "Marcado como pós-venda pelo vendedor.",
      });
      if (error && error.code !== "23505") console.error("[decisao] pós-venda:", error.message);
    }
  }

  // 6. Histórico do cliente. "Já atendi" conta como contato (o gatilho da
  //    atividade também fecha o lead e atualiza o último contato).
  const titulo =
    decisao === "atendido" ? "Atendimento registrado pelo vendedor" : decisao === "lead_frio" ? "Marcado como lead frio" : "Marcado como pós-venda";
  const { error: eAtv } = await sb.from("atividades").insert({
    owner_id: userId,
    empresa,
    tipo: decisao === "pos_venda" ? "Pós-venda" : "Follow-up",
    titulo,
    contexto: decisao === "atendido" ? "Atendido fora do AURA (WhatsApp do celular, ligação ou loja)." : "A AURA não cobra mais este contato.",
    relacionamento_id: rel.id,
    cliente_nome: rel.nome,
    origem: "manual",
    ocorrida_em: agora,
    metadata: { decisao, fonte: "decisao_do_lead" },
  });
  if (eAtv) console.error("[decisao] atividade:", eAtv.message);

  // 7. Cartões pendentes dos agentes sobre este cliente.
  if (decisao !== "atendido") {
    await sb
      .from("aura_recomendacoes")
      .update({ status: "concluida" })
      .eq("entidade_tipo", "relacionamento")
      .eq("entidade_id", rel.id)
      .eq("status", "pendente");
  }
  return resultado;
}
