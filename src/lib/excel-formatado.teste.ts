/**
 * Testes do acabamento das planilhas (sem navegador).
 */
import ExcelJS from "exceljs";
import { abaFormatada, COR_AURA, larguraDaColuna, somaDasColunas } from "./excel-formatado";

let falhas = 0;
function igual(real: unknown, esperado: unknown, oque: string) {
  const bom = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bom) falhas++;
  console.log(`${bom ? "ok  " : "FALHA"} ${oque} -> ${JSON.stringify(real)}${bom ? "" : ` (esperado ${JSON.stringify(esperado)})`}`);
}

igual(larguraDaColuna("Nome", ["Ana"]), 10, "coluna curta fica com a largura mínima");
igual(larguraDaColuna("Nome", ["Zenital studio Arquitetura e Interiores"]), 42, "coluna cabe o maior texto");
igual(larguraDaColuna("X", ["a".repeat(200)]), 60, "coluna enorme para em 60");
igual(
  somaDasColunas(["Vendedor", "S1", "S2"], [{ Vendedor: "Ana", S1: 2, S2: 1 }, { Vendedor: "Bia", S1: 3, S2: 0 }]),
  { Vendedor: "Total", S1: 5, S2: 1 },
  "linha de total soma só os números",
);

const wb = new ExcelJS.Workbook();
const ws = abaFormatada(
  wb,
  "Leads",
  [
    { Nome: "Ana", Situação: "Perdido", Qtde: 2 },
    { Nome: "Bia", Situação: "Respondido", Qtde: 3 },
  ],
  { titulo: "Leads de dezembro", subtitulo: "2 leads", linhaDeTotal: true, corDoTexto: (c, v) => (c === "Situação" && v === "Perdido" ? "FFC0392B" : null) },
);
igual(ws.getCell("A1").value, "Leads de dezembro", "título na primeira linha");
igual(ws.getCell("A4").value, "Nome", "cabeçalho depois do título, subtítulo e linha em branco");
igual((ws.getCell("A4").fill as { fgColor?: { argb?: string } }).fgColor?.argb, COR_AURA, "cabeçalho com a cor do AURA");
igual(ws.views[0], { state: "frozen", ySplit: 4 }, "cabeçalho fica fixo ao rolar");
igual(ws.autoFilter, { from: { row: 4, column: 1 }, to: { row: 4, column: 3 } }, "filtro no cabeçalho");
igual(ws.getCell("B5").font?.color?.argb, "FFC0392B", "situação Perdido em vermelho");
igual(ws.getCell("A6").fill && (ws.getCell("A6").fill as { fgColor?: { argb?: string } }).fgColor?.argb, "FFF1F5F7", "linhas zebradas");
igual([ws.getCell("A7").value, ws.getCell("C7").value], ["Total", 5], "linha de total no fim");

const vazia = abaFormatada(new ExcelJS.Workbook(), "Vazia", [], { vazio: "Nada aqui." });
igual(vazia.getCell("A1").value, "Nada aqui.", "aba sem dados avisa");

if (falhas) process.exit(1);
