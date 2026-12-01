/**
 * REVISOR DE PENDÊNCIAS — a cada 30 minutos passa por todos os cards abertos
 * da AURA e tira os que perderam o sentido (regras em
 * ../revisor-pendencias-regras.ts): retorno marcado pelo vendedor, negócio já
 * decidido, conversa que não pede mais ação, cliente ou pessoa que não
 * existe mais.
 *
 * Pedido do dono (01/12/2026), com 321 cards abertos: "tirem dessas tarefas
 * o que não faz mais sentido, desde que não entrem em contato com o cliente".
 *
 * Só regra (sem IA, de graça). Nunca fala com cliente e não muda dado de
 * negócio: troca o status do card para "resolvida_sozinha" e grava o motivo
 * em motivo_fechamento. O card volta sozinho se o agente dono dele voltar a
 * achar o problema (o retorno venceu, o negócio reabriu…).
 */
import type { ContextoAgente, DefinicaoAgente, ResultadoAgente } from "../tipos";
import { tipoDoAlerta } from "./conversas";
import { funilDe, funisDasLojas, lerPorIds, lerTudo, negocioEmAberto, plural } from "./comum";
import {
  avaliarCard,
  conversaDoCard,
  resumoDosMotivos,
  type CardAberto,
  type MotivoFechamento,
  type SituacaoDoSistema,
} from "../revisor-pendencias-regras";

export const ID_REVISOR_PENDENCIAS = "revisor-pendencias";
/** Trava: nunca fecha mais que isto numa rodada (se passar, algo está estranho — o resto fica para a próxima). */
export const MAXIMO_POR_RODADA = 150;

interface LinhaCard {
  id: string;
  agente: string;
  chave: string;
  vendedor_id: string;
  entidade_tipo: string | null;
  entidade_id: string | null;
  titulo: string;
}

async function executar(ctx: ContextoAgente): Promise<ResultadoAgente> {
  const { sb, agora } = ctx;

  const linhas = await lerTudo<LinhaCard>((de, ate) =>
    sb
      .from("aura_recomendacoes")
      .select("id, agente, chave, vendedor_id, entidade_tipo, entidade_id, titulo")
      .eq("status", "pendente")
      .not("agente", "is", null)
      .neq("agente", ID_REVISOR_PENDENCIAS)
      .order("id")
      .range(de, ate),
  );
  const cards: CardAberto[] = linhas.map((l) => ({
    id: l.id,
    agente: l.agente,
    chave: l.chave ?? "",
    vendedorId: l.vendedor_id,
    entidadeTipo: l.entidade_tipo,
    entidadeId: l.entidade_id,
    titulo: l.titulo ?? "",
  }));
  if (!cards.length) return { resumo: "Nenhum card aberto para revisar.", achados: [], metricas: { abertos: 0, tirados: 0 } };

  const idsDe = (tipo: string) => cards.filter((c) => c.entidadeTipo === tipo && c.entidadeId).map((c) => c.entidadeId as string);
  const conversaIds = cards.map(conversaDoCard).filter((x): x is string => !!x);

  const [pessoas, conversas] = await Promise.all([
    lerPorIds<{ id: string; ativo: boolean | null; excluido_em: string | null }>(
      cards.map((c) => c.vendedorId),
      (b, de, ate) => sb.from("profiles").select("id, ativo, excluido_em").in("id", b).order("id").range(de, ate),
    ),
    lerPorIds<{
      id: string;
      alertas: unknown;
      precisa_resposta: boolean | null;
      ignorado: boolean | null;
      natureza: string | null;
      relacionamento_id: string | null;
      oportunidade_id: string | null;
    }>(conversaIds, (b, de, ate) =>
      sb
        .from("whatsapp_ia_leads")
        .select("id, alertas, precisa_resposta, ignorado, natureza, relacionamento_id, oportunidade_id")
        .in("id", b)
        .order("id")
        .range(de, ate),
    ),
  ]);

  const oppIds = [...idsDe("oportunidade"), ...conversas.map((c) => c.oportunidade_id).filter((x): x is string => !!x)];
  const opps = await lerPorIds<{ id: string; etapa: string | null; empresa: string; relacionamento_id: string | null }>(oppIds, (b, de, ate) =>
    sb.from("oportunidades").select("id, etapa, empresa, relacionamento_id").in("id", b).order("id").range(de, ate),
  );
  const relIds = [
    ...idsDe("relacionamento"),
    ...opps.map((o) => o.relacionamento_id),
    ...conversas.map((c) => c.relacionamento_id),
  ].filter((x): x is string => !!x);
  const [rels, funis] = await Promise.all([
    lerPorIds<{ id: string; proximo_contato_em: string | null }>(relIds, (b, de, ate) =>
      sb.from("relacionamentos").select("id, proximo_contato_em").in("id", b).order("id").range(de, ate),
    ),
    funisDasLojas(sb, [...new Set(opps.map((o) => o.empresa).filter(Boolean))]),
  ]);

  const pessoaPorId = new Map(pessoas.map((p) => [p.id, p]));
  const relPorId = new Map(rels.map((r) => [r.id, { proximoContatoEm: r.proximo_contato_em }]));
  const oppPorId = new Map(
    opps.map((o) => [
      o.id,
      {
        etapa: o.etapa ?? "",
        emAberto: negocioEmAberto(o.etapa, funilDe(funis, o.empresa)),
        relacionamentoId: o.relacionamento_id,
      },
    ]),
  );
  const conversaPorId = new Map(
    conversas.map((c) => {
      const alertas = Array.isArray(c.alertas) ? c.alertas.map(String) : [];
      const pedeAcao =
        c.ignorado !== true &&
        c.natureza !== "nao_lead" &&
        c.precisa_resposta !== false &&
        alertas.some((a) => tipoDoAlerta(a) !== null);
      return [c.id, { pedeAcao, relacionamentoId: c.relacionamento_id, oportunidadeId: c.oportunidade_id }];
    }),
  );

  const situacao: SituacaoDoSistema = {
    agora: agora.getTime(),
    pessoaAtiva: (id) => {
      const p = pessoaPorId.get(id);
      return !!p && p.ativo !== false && !p.excluido_em;
    },
    relacionamento: (id) => relPorId.get(id),
    oportunidade: (id) => oppPorId.get(id),
    conversa: (id) => conversaPorId.get(id),
  };

  const fechar: Array<{ id: string; motivo: MotivoFechamento; texto: string }> = [];
  for (const c of cards) {
    const v = avaliarCard(c, situacao);
    if (v) fechar.push({ id: c.id, ...v });
  }
  const lote = fechar.slice(0, MAXIMO_POR_RODADA);

  const contagem: Partial<Record<MotivoFechamento, number>> = {};
  let tirados = 0;
  for (const f of lote) {
    const { data, error } = await sb
      .from("aura_recomendacoes")
      .update({ status: "resolvida_sozinha", motivo_fechamento: `Revisor de Pendências: ${f.texto}` })
      .eq("id", f.id)
      .eq("status", "pendente")
      .select("id");
    if (error) throw new Error(`fechar card ${f.id}: ${error.message}`);
    if (data?.length) {
      tirados += 1;
      contagem[f.motivo] = (contagem[f.motivo] ?? 0) + 1;
    }
  }

  const detalhe = resumoDosMotivos(contagem);
  const resumo = tirados
    ? `Revisei ${plural(cards.length, "card aberto", "cards abertos")} e tirei ${tirados} que perderam o sentido: ${detalhe}.`
    : `Revisei ${plural(cards.length, "card aberto", "cards abertos")}: todos continuam valendo.`;
  const mensagens: ResultadoAgente["mensagens"] = [];
  if (fechar.length > MAXIMO_POR_RODADA) {
    mensagens.push({
      de: ID_REVISOR_PENDENCIAS,
      tipo: "alerta",
      texto: `${fechar.length} cards pareciam sem sentido de uma vez — tirei só ${MAXIMO_POR_RODADA} e deixei o resto para a próxima rodada. Vale conferir se algum agente está gerando card errado.`,
    });
  }

  return {
    resumo,
    achados: [],
    mensagens,
    metricas: {
      abertos: cards.length,
      tirados,
      retornoMarcado: contagem.retorno_marcado ?? 0,
      negocioDecidido: contagem.negocio_decidido ?? 0,
      conversaSemAcao: contagem.conversa_sem_acao ?? 0,
      semEntidade: contagem.sem_entidade ?? 0,
      pessoaInativa: contagem.pessoa_inativa ?? 0,
    },
  };
}

export const agenteRevisorPendencias: DefinicaoAgente = {
  id: ID_REVISOR_PENDENCIAS,
  nome: "Revisor de Pendências",
  cargo: "Faxina dos cards abertos",
  setor: "gestao",
  icone: "ClipboardCheck",
  missao:
    "Passa a cada 30 minutos por todos os cards abertos da AURA e tira sozinho os que perderam o sentido: cliente com retorno marcado para o futuro, negócio já decidido, conversa que não pede mais ação, cliente ou pessoa que não existe mais. Nunca fala com cliente e não mexe em venda, cliente ou etapa: só fecha o card e anota o motivo.",
  agenda: { tipo: "intervalo", minutos: 30 },
  usaIA: false,
  orcamentoMensalUsd: 0,
  tipo: "nativo",
  executar,
};
