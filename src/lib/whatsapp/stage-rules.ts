/**
 * Regras determinísticas do Supervisor AURA — funcionam na hora, sem IA.
 * Detectam a etapa do funil pela conversa e calculam alertas de atendimento.
 * A IA (supervisor.ts) complementa isso com leitura de contexto e o manual.
 *
 * AS REGRAS NÃO CONHECEM NOME DE ETAPA. Elas devolvem a CHAVE do que
 * reconheceram — "isto é conversa de negociação", "isto é orçamento enviado" —
 * e quem chamou converte para o nome da etapa daquela loja. É o que permite o
 * gestor renomear "Proposta" para "Follow-up" sem que uma única regra aqui
 * precise mudar: o texto do cliente continua querendo dizer a mesma coisa.
 */

import { acharEtapa, type ChaveEtapa, type EtapaFunil } from "@/lib/funil";

/**
 * A ordem dos SIGNIFICADOS, que não muda quando o gestor renomeia etapas.
 *
 * Serve para a regra "só avança": entre duas evidências na mesma conversa,
 * vale a mais adiantada. Perda fica fora porque perder não é avançar.
 */
const AVANCO: Record<ChaveEtapa, number> = {
  // Nenhuma regra detecta "lead frio": quem marca é o vendedor.
  lead_frio: -0.5,
  prospeccao: 0,
  qualificacao: 1,
  apresentacao: 2,
  followup: 3,
  negociacao: 4,
  fechamento: 5,
  posvenda: 6,
  perda: -1,
};

export interface MsgLike {
  id: string;
  fromMe: boolean;
  text: string;
  type: string;
  fileName?: string;
  timestamp: number;
}

export interface Evidencia {
  chave: ChaveEtapa;
  texto: string;
  msgId: string;
}

export interface Deteccao {
  comercial: boolean;
  /** O que a conversa mostrou, em significado. O nome da etapa é de quem chama. */
  chave: ChaveEtapa | null;
  evidencias: Evidencia[];
  sinalPerda: string | null;
}

export interface Alerta {
  tipo: "sem_resposta" | "follow_up" | "risco_perda";
  nivel: "medio" | "alto" | "critico";
  texto: string;
  desde: number;
}

export function normalizar(texto: string) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

type Quem = "vendedor" | "cliente" | "qualquer";
interface Regra {
  chave: ChaveEtapa;
  quem: Quem;
  re: RegExp;
}

const REGRAS: Regra[] = [
  // ---------- Fechamento ----------
  { chave: "fechamento", quem: "qualquer", re: /\bfechamos\b/ },
  { chave: "fechamento", quem: "qualquer", re: /\bpedido (foi )?(confirmado|realizado|fechado|efetivado)\b/ },
  { chave: "fechamento", quem: "qualquer", re: /\bcontrato (foi )?assinado\b/ },
  { chave: "fechamento", quem: "qualquer", re: /\bpagamento (foi )?(confirmado|realizado|efetuado|aprovado|recebido)\b/ },
  { chave: "fechamento", quem: "cliente", re: /\b(fiz|fizemos|mandei|enviei|segue|seguem?|ta ai|esta ai) (o |a )?(pix|comprovante|pagamento|transferencia|deposito|sinal)\b/ },
  { chave: "fechamento", quem: "cliente", re: /\bcomprovante\b/ },
  { chave: "fechamento", quem: "cliente", re: /\b(quero|vamos|vou|pode|podemos) fechar\b/ },
  { chave: "fechamento", quem: "cliente", re: /\bpode (fazer|tirar|emitir|mandar fazer) o pedido\b/ },
  { chave: "fechamento", quem: "cliente", re: /^(ok,? )?fechado[!. ]*$/ },
  { chave: "fechamento", quem: "vendedor", re: /\b(recebemos|recebi|confirmo|confirmado|confirmamos) (o |a )?(seu |sua )?(pagamento|pix|comprovante|sinal|transferencia)\b/ },
  { chave: "fechamento", quem: "vendedor", re: /\b(parabens|obrigad[oa]) pela (compra|aquisicao)\b/ },
  { chave: "fechamento", quem: "vendedor", re: /\bseu pedido (ja )?(esta |foi )?(confirmado|registrado|feito|lancado)\b/ },

  // ---------- Negociação ----------
  { chave: "negociacao", quem: "qualquer", re: /\bdesconto\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bparcel(a|as|ar|amento|ado|ada)\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bem \d{1,2} ?x\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\ba vista\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bcondic(ao|oes) de pagamento\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bmelhor (preco|valor|condicao)\b/ },
  { chave: "negociacao", quem: "cliente", re: /\bconsegue (fazer|deixar|chegar|baixar|melhorar)\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bnegocia(r|cao|vel|mos)\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\bcontraproposta\b/ },
  { chave: "negociacao", quem: "qualquer", re: /\b(baixar|reduzir|abaixar) o (preco|valor)\b/ },
  { chave: "negociacao", quem: "cliente", re: /\b(mais barato|outro orcamento|concorrente|outra loja)\b/ },

  // ---------- Orçamento enviado (a etapa de follow-up) ----------
  { chave: "followup", quem: "vendedor", re: /\b(segue|seguem|envio|enviei|enviando|mandei|mando|te passo|passei|anexo|em anexo|encaminho|encaminhei)\b.{0,40}\b(orcamento|proposta|cotacao|valores?|precos?)\b/ },
  { chave: "followup", quem: "vendedor", re: /\b(orcamento|proposta|cotacao)\b.{0,40}\b(segue|anexo|enviad[oa]|pront[oa]|ficou|fica|finalizad[oa])\b/ },
  { chave: "followup", quem: "vendedor", re: /\bo valor (total )?(fica|ficaria|ficou|e de|sai|seria)\b/ },
  { chave: "followup", quem: "vendedor", re: /\b(fica|ficaria|sai|total)( em| por| de)? r\$ ?\d/ },
  { chave: "followup", quem: "vendedor", re: /r\$ ?\d{2,}/ },
  { chave: "followup", quem: "cliente", re: /\b(recebi|vi|analisei|olhei|chegou) (o |a )?(seu |sua )?(orcamento|proposta|cotacao)\b/ },

  // ---------- Apresentação ----------
  { chave: "apresentacao", quem: "vendedor", re: /\b(catalogo|portfolio|modelos disponiveis|linha de produtos|showroom|apresentacao|ficha tecnica|video do produto)\b/ },
  { chave: "apresentacao", quem: "qualquer", re: /\b(agendar|agendamos|agendado|marcar|marcamos|marcado) (uma |a )?(visita|reuniao|medicao|apresentacao)\b/ },
  { chave: "apresentacao", quem: "qualquer", re: /\b(visita tecnica|medicao no local)\b/ },
];

const RE_COMERCIAL =
  /\b(orcamento|orcamentos|preco|precos|valor|valores|quanto (custa|fica|sai|e)|lareira|lareiras|churrasqueira|forno|coifa|calefacao|aquecedor|aquecimento|lenha|gas|bioetanol|pellet|estufas?|toalheiros?|braseiros?|parrillas?|grills?|chamines?|boilers?|piscinas?|piso aquecido|bomba de calor|instala(r|cao)|comprar|compra|modelo|modelos|catalogo|loja|showroom|obra|projeto|arquitet[oa]|entrega|frete|prazo|medida|medidas)\b/;

const RE_PERDA =
  /\b(ja comprei|fechei com outr[oa]|comprei (em|com) outr[oa]|nao tenho mais interesse|nao tenho interesse|desisti|vou deixar pra (depois|outra hora|ano que vem)|nao vou (fazer|comprar|fechar)|achei (muito )?caro|ficou (muito )?caro|fora do (meu )?orcamento|nao cabe no (meu )?orcamento)\b/;

function quemBate(regra: Regra, fromMe: boolean) {
  return regra.quem === "qualquer" || (regra.quem === "vendedor" ? fromMe : !fromMe);
}

export function detectarEtapa(msgs: MsgLike[]): Deteccao {
  const evidencias: Evidencia[] = [];
  let comercial = false;
  let sinalPerda: string | null = null;
  let temProposta = false;

  for (const m of msgs) {
    const t = normalizar(`${m.text ?? ""} ${m.fileName ?? ""}`).trim();

    if (!m.fromMe && RE_COMERCIAL.test(t)) comercial = true;
    if (!m.fromMe && RE_PERDA.test(t)) sinalPerda = m.text;

    // Arquivos enviados pelo vendedor também contam.
    if (m.fromMe && m.type === "document") {
      const nome = normalizar(m.fileName ?? "");
      if (/catalogo|portfolio|apresentacao/.test(nome)) {
        evidencias.push({ chave: "apresentacao", texto: `Enviou ${m.fileName}`, msgId: m.id });
      } else {
        evidencias.push({ chave: "followup", texto: `Enviou o documento ${m.fileName ?? ""}`.trim(), msgId: m.id });
        temProposta = true;
      }
    }
    if (m.fromMe && (m.type === "image" || m.type === "video")) {
      evidencias.push({ chave: "apresentacao", texto: m.type === "image" ? "Enviou fotos de produto" : "Enviou vídeo de produto", msgId: m.id });
    }

    if (!t) continue;
    for (const regra of REGRAS) {
      if (!quemBate(regra, m.fromMe) || !regra.re.test(t)) continue;
      // Negociação só vale depois que já houve proposta/valor na conversa.
      if (regra.chave === "negociacao" && !temProposta) continue;
      if (regra.chave === "followup") temProposta = true;
      evidencias.push({ chave: regra.chave, texto: m.text.slice(0, 160), msgId: m.id });
      break;
    }
  }

  let chave: ChaveEtapa | null = null;
  for (const e of evidencias) {
    if (!chave || AVANCO[e.chave] > AVANCO[chave]) chave = e.chave;
  }
  if (chave) comercial = true;
  if (!chave && comercial) chave = "prospeccao";

  return { comercial, chave, evidencias, sinalPerda };
}

export function formatarDuracao(ms: number) {
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h${min % 60 ? ` ${min % 60}min` : ""}`;
  const d = Math.floor(h / 24);
  return `${d} dia${d > 1 ? "s" : ""}`;
}

/** Alertas de atendimento: cliente esperando resposta e follow-up pendente. */
/**
 * Mensagem de despedida/cortesia: "obrigado", "eu que agradeço", "ok",
 * "combinado", "até mais", 👍. Não pede resposta. (Laurem, 01/12/2026: o
 * cliente agradeceu, a vendedora já tinha marcado o retorno e o WhatsApp
 * mostrava "cliente aguardando resposta".)
 */
// Cada pedaço da mensagem (separado por vírgula, ponto, "e") tem de ser uma
// destas frases — "obrigado, mas qual o valor?" não é despedida.
const FRASE_DE_CORTESIA =
  /^(?:muito\s+)?(?:obrigad[oa]s?|agradecid[oa]|eu\s+que\s+agradeco|agradeco|grat[oa]|valeu|vlw|ok+|okay|blz|beleza|combinado|certo|perfeito|show|top|otimo|tranquilo|de\s+nada|por\s+nada|imagina|igualmente|amem|tchau|abracos?|bjs?|beijos?|ate\s+(?:mais|logo|breve|amanha|segunda|janeiro|la|o\s+ano\s+que\s+vem|ano\s+que\s+vem)|bom\s+(?:dia|fim\s+de\s+semana|final\s+de\s+semana)|boa\s+(?:tarde|noite|semana)|feliz\s+(?:natal|ano\s+novo)|pela\s+atencao|(?:tambem|igualmente|viu|ta|sim))(?:\s+(?:pela\s+atencao|viu|ta|tambem|igualmente|pra\s+voce|pra\s+vc|a\s+voce))*$/;

export function ehCortesia(texto: string): boolean {
  const limpo = (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, " ")
    .trim();
  if (!texto?.trim() || limpo.length > 80) return false;
  if (!limpo) return true; // só emoji (👍, 🙏)
  const pedacos = limpo.split(/[,.!;]+|\s+e\s+/).map((p) => p.trim()).filter(Boolean);
  return pedacos.length > 0 && pedacos.every((p) => FRASE_DE_CORTESIA.test(p));
}

/**
 * O VEREDITO DA IA (01/12/2026: "todo agente lê a conversa; ele vai ver que
 * não precisa de alerta"). O Supervisor diz, a cada análise, se a conversa
 * pede ação do vendedor. Se disse que não, os alertas automáticos do que ele
 * já leu somem; mensagem nova do cliente depois da análise volta a cobrar
 * (e dispara uma análise nova).
 */
export interface VereditoDaIa {
  precisaResposta: boolean | null;
  analisadoEm: string | null;
}

export function filtrarPeloVeredito(alertas: Alerta[], v: VereditoDaIa | null | undefined): Alerta[] {
  if (!v || v.precisaResposta !== false || !v.analisadoEm) return alertas;
  const quando = Date.parse(v.analisadoEm);
  if (!Number.isFinite(quando)) return alertas;
  // Fica só o que começou DEPOIS da análise (a IA ainda não viu).
  return alertas.filter((a) => a.desde > quando);
}

export function calcularAlertas(msgs: MsgLike[], agora = Date.now()): Alerta[] {
  const alertas: Alerta[] = [];
  const ultima = msgs[msgs.length - 1];
  if (!ultima) return alertas;
  const decorrido = agora - ultima.timestamp;
  const SETE_DIAS = 7 * 24 * 3600e3;

  if (!ultima.fromMe) {
    // Início do bloco de mensagens do cliente ainda sem resposta.
    let desde = ultima.timestamp;
    let inicio = msgs.length - 1;
    for (let i = msgs.length - 1; i >= 0 && !msgs[i].fromMe; i--) {
      desde = msgs[i].timestamp;
      inicio = i;
    }
    // Só despedida/cortesia depois de o vendedor ter falado: nada a responder.
    const bloco = msgs.slice(inicio);
    const soCortesia = inicio > 0 && bloco.every((m) => m.type === "text" || m.type === "conversation" || !m.type ? ehCortesia(m.text) : false);
    const espera = agora - desde;
    if (!soCortesia && espera >= 5 * 60e3 && espera <= SETE_DIAS) {
      alertas.push({
        tipo: "sem_resposta",
        nivel: espera >= 60 * 60e3 ? "critico" : espera >= 15 * 60e3 ? "alto" : "medio",
        texto: `Cliente aguardando resposta há ${formatarDuracao(espera)}`,
        desde,
      });
    }
  } else if (decorrido >= 24 * 3600e3 && decorrido <= 30 * 24 * 3600e3) {
    alertas.push({
      tipo: "follow_up",
      nivel: decorrido >= 72 * 3600e3 ? "alto" : "medio",
      texto: `Sem retorno do cliente há ${formatarDuracao(decorrido)} — hora do follow-up`,
      desde: ultima.timestamp,
    });
  }
  return alertas;
}

/*
 * A probabilidade saiu daqui de propósito: agora ela é coluna do funil, que o
 * gestor edita por loja. Use probabilidadeDe(nome, funil) em @/lib/funil.
 */

/**
 * A conversa sai dos ALERTAS de lead ("cliente aguardando resposta",
 * "hora do follow-up") quando o vendedor já resolveu o que fazer com ela.
 *
 * Por quê (Elton, 27/11/2026: "mesmo colocando lead frio não sai dos leads em
 * alerta"): os alertas olhavam só a conversa, nunca o card. O vendedor marcava
 * Leads frios, Perdido ou Pós-venda e o contato continuava cobrando resposta
 * no filtro Alertas e na notificação de 5 em 5 minutos.
 *
 * Fica fora:
 *  - card em Leads frios: não está pronto, o vendedor já decidiu esperar;
 *  - card fechado (ganho ou perdido) ou no Pós-venda: não é mais lead;
 *  - contato marcado como cliente antigo ou "não é lead".
 * Se o cliente frio voltar a conversar, a análise da IA avança o card e o
 * alerta volta sozinho.
 */
/**
 * O RETORNO QUE O VENDEDOR MARCOU vale mais que o relógio da conversa.
 *
 * Jociane (01/12/2026): registrava o contato com o próximo retorno lá para a
 * frente (18/12, 15/01, 20/02), voltava o card, e o WhatsApp continuava
 * cobrando "hora do follow-up" e mostrando os avisos da IA — como se ela não
 * tivesse decidido nada.
 *
 * Com retorno marcado para o futuro:
 *   - "hora do follow-up" sai (ela já marcou quando volta a falar);
 *   - os avisos da IA saem do painel (são da conversa antes da decisão);
 *   - "cliente aguardando resposta" continua SÓ se o cliente escreveu depois
 *     do último contato que ela registrou — mensagem nova sempre cobra.
 * Quando a data chega, tudo volta a valer.
 */
export interface RetornoDoVendedor {
  proximoContatoEm: string | null;
  ultimoContatoEm: string | null;
}

export function retornoAgendado(r: RetornoDoVendedor | null | undefined, agora = Date.now()): boolean {
  if (!r?.proximoContatoEm) return false;
  const quando = Date.parse(r.proximoContatoEm);
  return Number.isFinite(quando) && quando > agora;
}

export function filtrarPeloRetorno(alertas: Alerta[], r: RetornoDoVendedor | null | undefined, agora = Date.now()): Alerta[] {
  if (!retornoAgendado(r, agora)) return alertas;
  const registrado = r?.ultimoContatoEm ? Date.parse(r.ultimoContatoEm) : NaN;
  return alertas.filter((a) => a.tipo === "sem_resposta" && (!Number.isFinite(registrado) || a.desde > registrado));
}

export function ficaForaDosAlertas(
  info: { natureza?: string | null; etapaCard?: string | null },
  funil: EtapaFunil[],
): boolean {
  if (info.natureza === "cliente" || info.natureza === "nao_lead") return true;
  const etapa = acharEtapa(info.etapaCard ?? null, funil);
  if (!etapa) return false;
  return etapa.chave === "lead_frio" || etapa.tipo !== "aberta";
}
