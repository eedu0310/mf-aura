/**
 * Mês corrente da meta mensal, no horário de Brasília (AAAA-MM).
 *
 * Antes o mês saía de `toISOString()`, que é UTC: das 21h do último dia do
 * mês em diante o sistema já achava que era o mês seguinte, e a meta enviada
 * nessa noite ficava gravada no mês errado.
 */
export function mesEmBrasilia(agora: Date = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
}

/** Primeiro mês em que a meta enviada é obrigatória para usar o CRM. */
export const PRIMEIRO_MES_DA_TRAVA = "2026-12";

export function travaVale(mes: string): boolean {
  return mes >= PRIMEIRO_MES_DA_TRAVA;
}

/**
 * O que falta para enviar a meta do mês: faturamento e clientes novos, com
 * valor maior que zero. Devolve os nomes dos campos, para a mensagem dizer
 * exatamente qual (antes era "preencha pelo menos…" e a pessoa não achava).
 */
export function faltaNaMeta(f: { metaFaturamento: string; metaClientesNovos: string }): string[] {
  const falta: string[] = [];
  if (!(Number(f.metaFaturamento) > 0)) falta.push("Meta de faturamento (R$)");
  if (!(Number(f.metaClientesNovos) > 0)) falta.push("Clientes novos");
  return falta;
}
