/**
 * Quem sai dos alertas de lead do WhatsApp (Elton, 27/11/2026: "mesmo
 * colocando lead frio não sai dos leads em alerta").
 */
import { ficaForaDosAlertas, retornoAgendado, filtrarPeloRetorno, filtrarPeloVeredito, ehCortesia, calcularAlertas } from "./stage-rules";
import { FUNIL_PADRAO, type EtapaFunil } from "@/lib/funil";

let passou = 0;
const falhas: string[] = [];
function conferir(oque: string, real: unknown, esperado: unknown) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) passou += 1;
  else falhas.push(`${oque}\n  esperado: ${JSON.stringify(esperado)}\n  veio:     ${JSON.stringify(real)}`);
}

const FRIOS: EtapaFunil = { nome: "Leads frios", ordem: 0, tipo: "aberta", contaNoPipeline: false, probabilidade: "Baixa", cor: "#94a3b8", ativa: true, chave: "lead_frio" };
const funil = [FRIOS, ...FUNIL_PADRAO];

conferir("card em Leads frios sai", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Leads frios" }, funil), true);
conferir("card em Perdidos sai", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Perdidos" }, funil), true);
conferir("card em Pós-venda sai", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Pós-venda" }, funil), true);
conferir("card em Fechamento sai", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Fechamento" }, funil), true);
conferir("cliente antigo sai", ficaForaDosAlertas({ natureza: "cliente", etapaCard: "Negociação" }, funil), true);
conferir("não é lead sai", ficaForaDosAlertas({ natureza: "nao_lead", etapaCard: null }, funil), true);

for (const etapa of ["Prospecção", "Qualificação e Abordagem", "Apresentação", "Follow-up", "Negociação"]) {
  conferir(`card em ${etapa} continua com alerta`, ficaForaDosAlertas({ natureza: "lead", etapaCard: etapa }, funil), false);
}
conferir("lead sem card continua com alerta", ficaForaDosAlertas({ natureza: "lead", etapaCard: null }, funil), false);
conferir("sem natureza e sem card continua", ficaForaDosAlertas({}, funil), false);
conferir("etapa que não existe mais no funil não some com o alerta", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Etapa apagada" }, funil), false);

// A loja que renomeou a coluna: vale a chave, não o nome.
const renomeado = funil.map((e) => (e.chave === "lead_frio" ? { ...e, nome: "Curiosos" } : e));
conferir("coluna de frios renomeada continua saindo", ficaForaDosAlertas({ natureza: "lead", etapaCard: "Curiosos" }, renomeado), true);

// ---- retorno marcado pelo vendedor (Jociane, 01/12/2026)
{
  const agora = Date.parse("2026-12-01T13:00:00Z");
  const followUp = { tipo: "follow_up" as const, nivel: "alto" as const, texto: "hora do follow-up", desde: agora - 3 * 86400e3 };
  const aguardandoAntigo = { tipo: "sem_resposta" as const, nivel: "critico" as const, texto: "aguardando", desde: agora - 2 * 86400e3 };
  const aguardandoNovo = { tipo: "sem_resposta" as const, nivel: "critico" as const, texto: "aguardando", desde: agora - 3600e3 };
  const marcouJaneiro = { proximoContatoEm: "2027-01-15T15:00:00Z", ultimoContatoEm: new Date(agora - 86400e3).toISOString() };
  const dataPassou = { proximoContatoEm: "2026-11-29T15:00:00Z", ultimoContatoEm: null };

  conferir("retorno em janeiro: está agendado", retornoAgendado(marcouJaneiro, agora), true);
  conferir("retorno que já passou: não está", retornoAgendado(dataPassou, agora), false);
  conferir("sem retorno marcado: não está", retornoAgendado({ proximoContatoEm: null, ultimoContatoEm: null }, agora), false);
  conferir("retorno marcado: some o 'hora do follow-up'", filtrarPeloRetorno([followUp], marcouJaneiro, agora), []);
  conferir("retorno marcado: some o aguardando de antes do contato registrado", filtrarPeloRetorno([aguardandoAntigo], marcouJaneiro, agora), []);
  conferir("retorno marcado: cliente escreveu DEPOIS, continua cobrando", filtrarPeloRetorno([aguardandoNovo], marcouJaneiro, agora).length, 1);
  conferir("data passou: os alertas voltam", filtrarPeloRetorno([followUp, aguardandoAntigo], dataPassou, agora).length, 2);
}

// ---- veredito da IA e despedidas (01/12/2026)
{
  const agora = Date.parse("2026-12-01T13:00:00Z");
  const analisado = new Date(agora - 2 * 3600e3).toISOString();
  const antigo = { tipo: "sem_resposta" as const, nivel: "critico" as const, texto: "aguardando", desde: agora - 5 * 3600e3 };
  const novo = { tipo: "sem_resposta" as const, nivel: "alto" as const, texto: "aguardando", desde: agora - 3600e3 };
  conferir("IA disse que não precisa: some o que ela já leu", filtrarPeloVeredito([antigo], { precisaResposta: false, analisadoEm: analisado }), []);
  conferir("IA disse que não precisa: mensagem nova depois continua cobrando", filtrarPeloVeredito([antigo, novo], { precisaResposta: false, analisadoEm: analisado }).length, 1);
  conferir("IA disse que precisa: tudo fica", filtrarPeloVeredito([antigo], { precisaResposta: true, analisadoEm: analisado }).length, 1);
  conferir("sem veredito: tudo fica", filtrarPeloVeredito([antigo], { precisaResposta: null, analisadoEm: null }).length, 1);

  for (const frase of ["Eu que agradeço", "Muito obrigada!", "ok", "Combinado 👍", "Até o ano que vem", "Obrigado pela atenção", "🙏", "valeu, abraço", "Feliz Natal!"]) {
    conferir(`"${frase}" é despedida`, ehCortesia(frase), true);
  }
  for (const frase of ["Obrigado, mas qual o valor da Prime?", "ok, pode mandar o orçamento", "Quero fechar", "Qual o prazo de entrega?"]) {
    conferir(`"${frase}" pede resposta`, ehCortesia(frase), false);
  }

  const m = (fromMe: boolean, text: string, minAtras: number) => ({ id: String(minAtras), fromMe, text, type: "text", timestamp: agora - minAtras * 60e3 });
  const laurem = [m(true, "Combinado, te chamo em janeiro!", 120), m(false, "Eu que agradeço", 90)];
  conferir("Laurem: 'Eu que agradeço' depois da vendedora não gera alerta", calcularAlertas(laurem, agora), []);
  const pergunta = [m(true, "Segue o orçamento", 120), m(false, "Obrigado! E o prazo de entrega?", 90)];
  conferir("despedida com pergunta continua cobrando", calcularAlertas(pergunta, agora).length, 1);
  const primeira = [m(false, "ok", 90)];
  conferir("'ok' como primeira mensagem do cliente (sem conversa antes) cobra", calcularAlertas(primeira, agora).length, 1);
}

if (falhas.length) {
  console.error(`${falhas.length} verificação(ões) falharam:\n\n${falhas.join("\n\n")}`);
  process.exit(1);
}
console.log(`${passou}/${passou} verificações passaram`);
