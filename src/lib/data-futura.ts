/**
 * Data de próximo contato que caiu no passado por causa do ANO.
 *
 * Jociane (01/12/2026): no fim de novembro escolheu "15/01" e "02/02" para
 * retomar clientes; o campo de data completou com o ano corrente e o CRM
 * gravou 15/01/2026 — dez meses atrás. Para o sistema o retorno estava
 * vencido e o WhatsApp continuava cobrando o cliente.
 *
 * Próximo contato é sempre no futuro: dia/mês que já passou neste ano vai
 * para o ano seguinte. Data de hoje fica como está.
 */
export function ajustarParaOFuturo(dataISO: string, hoje: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO) || !/^\d{4}-\d{2}-\d{2}$/.test(hoje)) return dataISO;
  if (dataISO >= hoje) return dataISO;
  const anoHoje = Number(hoje.slice(0, 4));
  const mesDia = dataISO.slice(5);
  // Mesmo dia/mês, no ano de hoje ou no seguinte (o que não estiver no passado).
  for (const ano of [anoHoje, anoHoje + 1]) {
    const tentativa = `${ano}-${mesDia}`;
    if (tentativa >= hoje) return mesDia === "02-29" && !anoBissexto(ano) ? `${ano}-03-01` : tentativa;
  }
  return dataISO;
}

function anoBissexto(ano: number): boolean {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}
