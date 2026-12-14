/**
 * Excel da Planilha de leads (Relatórios › Planilha de leads).
 *
 * 14/12/2026: o botão "Exportar Excel" só copiava os totais por semana para a
 * área de transferência — nenhum lead aparecia, e o gestor pediu para abrir
 * TODOS os leads do mês no Excel. Agora baixa um .xlsx com duas abas:
 * "Indicadores" (a tabela da tela) e "Leads" (um lead por linha).
 *
 * As regras ficam aqui, puras, com teste ao lado; a tela só chama.
 */

export interface LeadDaPlanilha {
  nome: string | null;
  telefone: string;
  empresa: string;
  origem: string;
  status: string;
  vendedorId: string | null;
  createdAt: string;
  respondidoEm: string | null;
  motivoPerda: string | null;
  mensagemInicial: string | null;
}

export const STATUS_DO_LEAD_TEXTO: Record<string, string> = {
  aguardando_sdr: "Aguardando atendimento",
  atribuido_sdr: "Com o SDR",
  respondido: "Respondido",
  repassado_vendedor: "Com o vendedor",
  perdido: "Perdido",
  lead_frio: "Lead frio",
};

/** Início e fim (exclusivo) do mês no fuso de São Paulo, prontos para o filtro do banco. */
export function limitesDoMes(ano: number, mes: number): { de: string; ate: string } {
  const dois = (n: number) => String(n).padStart(2, "0");
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  return {
    de: `${ano}-${dois(mes)}-01T00:00:00-03:00`,
    ate: `${proximoAno}-${dois(proximoMes)}-01T00:00:00-03:00`,
  };
}

/** Data e hora como o Brasil lê, no fuso de São Paulo ("" se vazio). */
export function dataHoraSP(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Uma linha do Excel por lead, do mais novo para o mais antigo. `busca` é o
 * mesmo texto do filtro "Vendedor" da tela: com ele, só os leads de quem bate.
 */
export function linhasDosLeads(
  leads: LeadDaPlanilha[],
  nomes: Map<string, string>,
  busca = "",
): Record<string, string>[] {
  const termo = busca.trim().toLowerCase();
  return leads
    .map((l) => ({ l, vendedor: l.vendedorId ? nomes.get(l.vendedorId) ?? "—" : "Sem vendedor" }))
    .filter(({ vendedor }) => !termo || vendedor.toLowerCase().includes(termo))
    .sort((a, b) => Date.parse(b.l.createdAt) - Date.parse(a.l.createdAt))
    .map(({ l, vendedor }) => ({
      "Chegou em": dataHoraSP(l.createdAt),
      Nome: l.nome ?? "",
      Telefone: l.telefone ?? "",
      Loja: l.empresa ?? "",
      Origem: l.origem ?? "",
      Vendedor: vendedor,
      Situação: STATUS_DO_LEAD_TEXTO[l.status] ?? l.status ?? "",
      "Respondido em": dataHoraSP(l.respondidoEm),
      "Motivo da perda": l.motivoPerda ?? "",
      "Primeira mensagem": (l.mensagemInicial ?? "").slice(0, 500),
    }));
}
