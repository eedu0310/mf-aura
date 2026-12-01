/**
 * REGRAS DO REVISOR DE PENDÊNCIAS — decide se um card aberto da AURA perdeu
 * o sentido e pode sair da lista sozinho.
 *
 * Pedido do dono (01/12/2026): "os agentes resolverem isso, desde que não
 * entrem em contato com o cliente … vejam que não faz mais sentido e
 * automaticamente tirem". Os agentes já fecham o que deixou de ser verdade
 * na rodada seguinte deles ("resolvida sozinha"), mas alguns rodam uma vez
 * por dia e o card ficava na tela até lá — ou para sempre, quando o agente
 * não olhava o retorno marcado pelo vendedor (o Analista de Pipeline).
 *
 * Um card sai quando, OLHANDO O SISTEMA AGORA:
 *   1. quem recebeu o card não está mais ativo na equipe;
 *   2. o cliente ou o negócio do card não existe mais;
 *   3. o negócio já foi decidido (ganho, perdido, pós-venda, lead frio);
 *   4. é cobrança de cliente (follow-up, negócio parado, conversa em risco ou
 *      esperando, reativação) e o vendedor marcou um retorno no futuro — a
 *      mesma regra dos alertas do WhatsApp: retorno marcado silencia;
 *   5. é alerta de conversa e a última leitura da conversa não pede mais
 *      ação (a IA disse que não precisa ou o alerta sumiu).
 *
 * Fica de fora de propósito: card de cadastro (sem cidade, sem valor…),
 * resumos para gestor e tudo que não tem cliente ligado — esses só o próprio
 * agente sabe se continuam valendo.
 *
 * O Revisor NUNCA fala com cliente e não muda dado de negócio: só troca o
 * status do card (para "resolvida_sozinha") e anota o motivo.
 */

export interface CardAberto {
  id: string;
  agente: string;
  chave: string;
  vendedorId: string;
  entidadeTipo: string | null;
  entidadeId: string | null;
  titulo: string;
}

export interface SituacaoDoSistema {
  agora: number;
  /** Pessoa ativa e não excluída. */
  pessoaAtiva: (id: string) => boolean;
  /** Relacionamento pelo id (undefined = não existe). */
  relacionamento: (id: string) => { proximoContatoEm: string | null } | undefined;
  /** Oportunidade pelo id (undefined = não existe). */
  oportunidade: (id: string) => { etapa: string; emAberto: boolean; relacionamentoId: string | null } | undefined;
  /** Conversa do WhatsApp do card "conversas:<id>" (undefined = não existe mais). */
  conversa: (id: string) => { pedeAcao: boolean; relacionamentoId: string | null; oportunidadeId: string | null } | undefined;
}

export type MotivoFechamento =
  | "pessoa_inativa"
  | "sem_entidade"
  | "negocio_decidido"
  | "retorno_marcado"
  | "conversa_sem_acao";

export interface Veredito {
  motivo: MotivoFechamento;
  texto: string;
}

/** Card que COBRA um contato com o cliente (o que o retorno marcado silencia). */
export function ehCobrancaDeCliente(c: Pick<CardAberto, "agente" | "chave" | "titulo">): boolean {
  const tipo = c.chave.split(":")[1] ?? "";
  switch (c.agente) {
    case "followup":
      return tipo === "vencido" || tipo === "sem-proximo" || tipo === "esfriando";
    case "pipeline":
      // Um card por negócio: só o "parado" é cobrança; "sem valor" é cadastro.
      return /^Negócio parado/i.test(c.titulo);
    case "conversas":
      return /^(Risco de perder|Cliente esperando resposta)/i.test(c.titulo);
    case "reativacao":
      return true;
    default:
      return false;
  }
}

function dataCurta(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/** Id da conversa num card do Ouvinte das Conversas ("conversas:<id>"). */
export function conversaDoCard(c: Pick<CardAberto, "agente" | "chave">): string | null {
  if (c.agente !== "conversas") return null;
  const id = c.chave.split(":")[1] ?? "";
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

/** null = o card continua fazendo sentido. */
export function avaliarCard(c: CardAberto, s: SituacaoDoSistema): Veredito | null {
  if (!s.pessoaAtiva(c.vendedorId)) {
    return { motivo: "pessoa_inativa", texto: "Quem recebeu o card não está mais ativo na equipe." };
  }

  // Cliente ligado ao card: direto, pelo negócio ou pela conversa.
  let relId: string | null = null;
  let oppId: string | null = null;
  if (c.entidadeTipo === "relacionamento" && c.entidadeId) relId = c.entidadeId;
  if (c.entidadeTipo === "oportunidade" && c.entidadeId) oppId = c.entidadeId;

  const conversaId = conversaDoCard(c);
  if (conversaId) {
    const conv = s.conversa(conversaId);
    if (!conv) return { motivo: "sem_entidade", texto: "A conversa do card não existe mais." };
    if (!conv.pedeAcao) {
      return { motivo: "conversa_sem_acao", texto: "A última leitura da conversa não pede mais ação do vendedor." };
    }
    oppId ??= conv.oportunidadeId;
    relId ??= conv.relacionamentoId;
  }

  if (oppId) {
    const opp = s.oportunidade(oppId);
    if (!opp) {
      if (c.entidadeTipo === "oportunidade") return { motivo: "sem_entidade", texto: "O negócio do card não existe mais." };
    } else {
      if (!opp.emAberto) {
        return { motivo: "negocio_decidido", texto: `O negócio já foi decidido (etapa "${opp.etapa}").` };
      }
      relId ??= opp.relacionamentoId;
    }
  }

  if (relId) {
    const rel = s.relacionamento(relId);
    if (!rel) {
      if (c.entidadeTipo === "relacionamento") return { motivo: "sem_entidade", texto: "O cliente do card não existe mais." };
    } else if (ehCobrancaDeCliente(c) && rel.proximoContatoEm && Date.parse(rel.proximoContatoEm) > s.agora) {
      return {
        motivo: "retorno_marcado",
        texto: `O vendedor marcou o retorno para ${dataCurta(rel.proximoContatoEm)}; até lá não há o que cobrar.`,
      };
    }
  }

  return null;
}

/** "3 com retorno marcado, 1 negócio já decidido" — para o escritório. */
export function resumoDosMotivos(contagem: Partial<Record<MotivoFechamento, number>>): string {
  const nomes: Record<MotivoFechamento, [string, string]> = {
    retorno_marcado: ["com retorno marcado", "com retorno marcado"],
    negocio_decidido: ["negócio já decidido", "negócios já decididos"],
    conversa_sem_acao: ["conversa que não pede mais ação", "conversas que não pedem mais ação"],
    sem_entidade: ["cliente ou negócio que não existe mais", "clientes ou negócios que não existem mais"],
    pessoa_inativa: ["de quem saiu da equipe", "de quem saiu da equipe"],
  };
  return (Object.keys(nomes) as MotivoFechamento[])
    .filter((m) => (contagem[m] ?? 0) > 0)
    .map((m) => `${contagem[m]} ${contagem[m] === 1 ? nomes[m][0] : nomes[m][1]}`)
    .join(", ");
}
