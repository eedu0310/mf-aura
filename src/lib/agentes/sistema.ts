/**
 * As rotinas que já existiam antes da equipe de agentes.
 *
 * Elas continuam rodando pelos próprios crons (deploy/aura-crons) e não
 * passam pelo motor: aqui só ganham uma mesa no escritório, para o gestor ver
 * a equipe inteira num lugar só. O estado de cada uma vem do diário dos crons
 * (aura_execucoes_cron, migração 105), pelo nome do cron.
 *
 * Não têm `executar` de propósito: o motor nunca as dispara. Ligar e desligar
 * é no crontab da VPS, não por esta tela.
 */
import type { DefinicaoAgente } from "./tipos";

export const AGENTES_DO_SISTEMA: DefinicaoAgente[] = [
  {
    id: "sistema-sentinela",
    nome: "Sentinelas",
    cargo: "Vigia da saúde do sistema",
    setor: "dados",
    icone: "ShieldCheck",
    missao: "Confere se os crons rodaram, se o backup está na nuvem, se a IA responde e se há brecha de segurança.",
    agenda: { tipo: "diario", horas: [7, 13], minuto: 30 },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-backup",
    nome: "Backup noturno",
    cargo: "Guarda do banco inteiro",
    setor: "dados",
    icone: "DatabaseBackup",
    missao: "Copia o banco todo, o esquema e as sessões do WhatsApp para o disco e para a nuvem, toda noite.",
    agenda: { tipo: "diario", horas: [22] },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-supervisao",
    nome: "Supervisão da AURA",
    cargo: "Supervisora da rotina comercial",
    setor: "gestao",
    icone: "ClipboardCheck",
    missao: "Olha a semana de cada vendedor (follow-up, negócio parado, ritmo de atividade) e deixa as recomendações do dia.",
    agenda: { tipo: "diario", horas: [9] },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-cobranca",
    nome: "Cobrança da supervisora",
    cargo: "Cobra quem está zerado no mês",
    setor: "gestao",
    icone: "MessageSquareWarning",
    missao: "Pergunta no Meu Dia por que a pessoa está zerada em oportunidade, fechamento, atividade ou relacionamento.",
    agenda: { tipo: "diario", horas: [9], minuto: 10, diasSemana: [1, 2, 3, 4, 5, 6] },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-briefing",
    nome: "Briefing do dia",
    cargo: "Abre o dia de cada vendedor",
    setor: "vendas",
    icone: "Sun",
    missao: "Monta, às 7h, o resumo do dia de cada vendedor.",
    agenda: { tipo: "diario", horas: [7] },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-repasse",
    nome: "Repasse de leads",
    cargo: "Não deixa lead esperando",
    setor: "vendas",
    icone: "Shuffle",
    missao: "Devolve para a fila o lead que ficou parado sem resposta.",
    agenda: { tipo: "intervalo", minutos: 5 },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-metas",
    nome: "Cobrança da meta",
    cargo: "Lembra quem não lançou a meta",
    setor: "gestao",
    icone: "Target",
    missao: "Do dia 1 ao 7, cobra quem ainda não definiu a meta do mês.",
    agenda: { tipo: "diario", horas: [11] },
    usaIA: false,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-relatorios",
    nome: "Relatórios",
    cargo: "Relatório semanal e mensal",
    setor: "gestao",
    icone: "FileText",
    missao: "Escreve o relatório semanal de cada loja (sábado) e o mensal do diretor (dia 1).",
    agenda: { tipo: "diario", horas: [16], diasSemana: [6] },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-aprendizado",
    nome: "Aprendizado da semana",
    cargo: "Colhe lições das conversas",
    setor: "conhecimento",
    icone: "GraduationCap",
    missao: "Relê as conversas de WhatsApp da semana e sugere ao gestor o que guardar. Pula a rodada enquanto houver mais de 100 sugestões esperando revisão.",
    agenda: { tipo: "diario", horas: [21], diasSemana: [0] },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-instagram",
    nome: "Agente do Instagram",
    cargo: "Atende o direct quando a equipe demora",
    setor: "atendimento",
    icone: "AtSign",
    missao:
      "Responde o direct que passou do tempo da loja sem resposta, com o material da própria loja, e conduz a conversa até passar o lead para o vendedor. Respeita o horário da equipe e pode ser pausado em cada conversa.",
    agenda: { tipo: "intervalo", minutos: 5 },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    id: "sistema-chat-site",
    nome: "Assistente do chat do site",
    cargo: "Atende o visitante do site MF",
    setor: "atendimento",
    icone: "Globe",
    missao:
      "Responde o visitante do chat do site MF que esperou mais que o tempo configurado sem ninguém da equipe responder, dentro do horário.",
    agenda: { tipo: "intervalo", minutos: 5 },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
  {
    // Roda dentro do servidor do WhatsApp (a cada mensagem e numa varredura de
    // 5 em 5 minutos), não por um cron. Desde 01/12/2026 a varredura grava o
    // diário como "supervisor-whatsapp" (antes a mesa ficava "Ainda não rodou").
    // Hoje ele analisa e SUGERE; responder sozinho no WhatsApp vem depois.
    id: "sistema-whatsapp",
    nome: "Supervisor do WhatsApp",
    cargo: "Lê cada conversa e sugere a resposta",
    setor: "atendimento",
    icone: "MessageCircle",
    missao:
      "Acompanha as conversas do WhatsApp da equipe: identifica o lead, resume a conversa, sugere a próxima resposta ao vendedor, avisa quando o cliente esfria e move o card no pipeline. Por enquanto só sugere; o atendimento automático pelo WhatsApp vem numa próxima etapa.",
    agenda: { tipo: "intervalo", minutos: 5 },
    usaIA: true,
    orcamentoMensalUsd: 0,
    tipo: "sistema",
  },
];

/** Mesa → nome do cron em aura_execucoes_cron. */
export const CRON_DO_AGENTE_DO_SISTEMA: Record<string, string> = {
  "sistema-sentinela": "sentinela",
  "sistema-backup": "backup",
  "sistema-supervisao": "supervisao-aura",
  "sistema-cobranca": "cobranca-supervisora",
  "sistema-briefing": "briefing-do-dia",
  "sistema-repasse": "repassar-leads",
  "sistema-metas": "cobrar-metas",
  "sistema-relatorios": "gerar-relatorios",
  "sistema-aprendizado": "aprendizado-do-dia",
  // Os dois atendentes rodam no mesmo cron.
  "sistema-instagram": "assistentes",
  "sistema-chat-site": "assistentes",
  "sistema-whatsapp": "supervisor-whatsapp",
};
