/**
 * Testes do Excel da Planilha de leads (sem banco).
 */
import { limitesDoMes, linhasDosLeads, resumoDosLeads, type LeadDaPlanilha } from "./planilha-excel-regras";

let falhas = 0;
function igual(real: unknown, esperado: unknown, oque: string) {
  const bom = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bom) falhas++;
  console.log(`${bom ? "ok  " : "FALHA"} ${oque} -> ${JSON.stringify(real)}${bom ? "" : ` (esperado ${JSON.stringify(esperado)})`}`);
}

igual(limitesDoMes(2026, 12), { de: "2026-12-01T00:00:00-03:00", ate: "2027-01-01T00:00:00-03:00" }, "dezembro vira o ano");
igual(limitesDoMes(2026, 2), { de: "2026-02-01T00:00:00-03:00", ate: "2026-03-01T00:00:00-03:00" }, "fevereiro");

const lead = (p: Partial<LeadDaPlanilha>): LeadDaPlanilha => ({
  nome: "Ana", telefone: "5199", empresa: "LF Lareiras", origem: "instagram", status: "repassado_vendedor",
  vendedorId: "v1", createdAt: "2026-12-10T13:00:00Z", respondidoEm: null, motivoPerda: null, mensagemInicial: "Oi", ...p,
});
const nomes = new Map([["v1", "Cristian"], ["v2", "Tatiane"]]);
const leads = [
  lead({ nome: "Velho", createdAt: "2026-12-01T03:30:00Z" }),
  lead({ nome: "Novo", vendedorId: "v2", status: "perdido", motivoPerda: "Preço" }),
  lead({ nome: "Sem dono", vendedorId: null, status: "aguardando_sdr" }),
];
const todas = linhasDosLeads(leads, nomes);
igual(todas.length, 3, "todos os leads entram, sem corte");
igual(todas.map((l) => l.Nome), ["Novo", "Sem dono", "Velho"], "do mais novo para o mais antigo");
igual(todas[0].Vendedor, "Tatiane", "nome do vendedor");
igual(todas[0]["Situação"], "Perdido", "situação em português");
igual(todas[1].Vendedor, "Sem vendedor", "lead sem vendedor");
igual(todas[2]["Chegou em"], "01/12/2026, 00:30", "data no fuso de São Paulo");
igual(linhasDosLeads(leads, nomes, "cris").map((l) => l.Nome), ["Velho"], "filtro do vendedor da tela");

const porLoja = resumoDosLeads(todas, ["Loja"]);
igual(porLoja, [{ Loja: "LF Lareiras", Leads: 3, "Aguardando atendimento": 1, "Com o vendedor": 1, Perdido: 1 }], "resumo por loja conta cada situação");
const porVend = resumoDosLeads(todas, ["Vendedor", "Loja"]);
igual(porVend.map((r) => [r.Vendedor, r.Leads]), [["Cristian", 1], ["Sem vendedor", 1], ["Tatiane", 1]], "resumo por vendedor");

if (falhas) process.exit(1);
