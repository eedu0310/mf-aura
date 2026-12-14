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

const SITUACOES_NA_ORDEM = ["Aguardando atendimento", "Com o SDR", "Com o vendedor", "Respondido", "Lead frio", "Perdido"];

/**
 * Resumo das linhas por loja ou por vendedor: quantos leads e quantos em
 * cada situação. 14/12/2026: o gestor pediu a planilha separada por loja e
 * por vendedor. Só entram as colunas de situação que aparecem no mês.
 */
export function resumoDosLeads(
  linhas: Record<string, string>[],
  por: ("Loja" | "Vendedor")[],
): Record<string, string | number>[] {
  const presentes = SITUACOES_NA_ORDEM.filter((s) => linhas.some((l) => l["Situação"] === s));
  const outras = [...new Set(linhas.map((l) => l["Situação"]))].filter((s) => s && !SITUACOES_NA_ORDEM.includes(s));
  const colunas = [...presentes, ...outras];
  const grupos = new Map<string, Record<string, string | number>>();
  for (const l of linhas) {
    const chave = por.map((p) => l[p]).join("\u0000");
    let g = grupos.get(chave);
    if (!g) {
      g = {};
      for (const p of por) g[p] = l[p];
      g.Leads = 0;
      for (const c of colunas) g[c] = 0;
      grupos.set(chave, g);
    }
    g.Leads = (g.Leads as number) + 1;
    g[l["Situação"]] = ((g[l["Situação"]] as number) ?? 0) + 1;
  }
  return [...grupos.values()].sort(
    (a, b) => (b.Leads as number) - (a.Leads as number) || por.map((p) => String(a[p])).join().localeCompare(por.map((p) => String(b[p])).join()),
  );
}
