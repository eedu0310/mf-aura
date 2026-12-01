/**
 * Período escolhido pelo usuário (de / até), para Vendas e Relatórios.
 *
 * Pedido de 01/12/2026: "só tem por semanas; quero determinar de tal data até
 * tal data, um calendariozinho". Datas em "AAAA-MM-DD", sempre no dia de São
 * Paulo (o mesmo dia que o vendedor vê no calendário).
 */
export type AtalhoPeriodo = "semana" | "mes" | "mes_passado" | "30d" | "ano" | "tudo" | "personalizado";

export interface Periodo {
  atalho: AtalhoPeriodo;
  /** null = sem limite. */
  inicio: string | null;
  fim: string | null;
}

export const ROTULO_ATALHO: Record<AtalhoPeriodo, string> = {
  semana: "Esta semana",
  mes: "Este mês",
  mes_passado: "Mês passado",
  "30d": "Últimos 30 dias",
  ano: "Este ano",
  tudo: "Tudo",
  personalizado: "Personalizado",
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** "AAAA-MM-DD" do dia em São Paulo. */
export function hojeSP(agora = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** As datas de um atalho (a semana começa no domingo, como no relatório semanal). */
export function periodoDoAtalho(atalho: AtalhoPeriodo, agora = new Date()): Periodo {
  const hoje = hojeSP(agora);
  const [a, m] = hoje.split("-").map(Number);
  switch (atalho) {
    case "semana": {
      const dow = new Date(`${hoje}T12:00:00Z`).getUTCDay();
      return { atalho, inicio: somarDias(hoje, -dow), fim: hoje };
    }
    case "mes":
      return { atalho, inicio: `${hoje.slice(0, 7)}-01`, fim: hoje };
    case "mes_passado": {
      const inicio = m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, "0")}-01`;
      return { atalho, inicio, fim: somarDias(`${hoje.slice(0, 7)}-01`, -1) };
    }
    case "30d":
      return { atalho, inicio: somarDias(hoje, -29), fim: hoje };
    case "ano":
      return { atalho, inicio: `${a}-01-01`, fim: hoje };
    case "tudo":
    case "personalizado":
      return { atalho, inicio: null, fim: null };
  }
}

/** Período válido? (datas no formato e o início não depois do fim) */
export function periodoValido(p: Periodo): boolean {
  if (p.inicio && !DATA.test(p.inicio)) return false;
  if (p.fim && !DATA.test(p.fim)) return false;
  return !(p.inicio && p.fim && p.inicio > p.fim);
}

/**
 * A data (de venda "AAAA-MM-DD" ou um instante ISO) cai no período?
 * Instante ISO é convertido para o dia de São Paulo antes de comparar.
 */
export function dentroDoPeriodo(data: string | null | undefined, p: Periodo): boolean {
  if (!p.inicio && !p.fim) return true;
  if (!data) return false;
  const dia = DATA.test(data) ? data : hojeSP(new Date(data));
  if (p.inicio && dia < p.inicio) return false;
  if (p.fim && dia > p.fim) return false;
  return true;
}

/** "01/11 a 30/11/2026" (ou "Tudo"). */
export function textoDoPeriodo(p: Periodo): string {
  const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  if (!p.inicio && !p.fim) return "Todo o período";
  if (p.inicio && p.fim) return `${br(p.inicio)} a ${br(p.fim)}`;
  return p.inicio ? `A partir de ${br(p.inicio)}` : `Até ${br(p.fim!)}`;
}
