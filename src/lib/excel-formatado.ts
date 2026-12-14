/**
 * Acabamento das planilhas que o AURA baixa em Excel.
 *
 * 14/12/2026: o gestor abriu a Planilha de leads e veio uma tabela crua —
 * cabeçalho só em negrito, colunas cortadas, sem cor. Pediu "design de
 * planilha formatada". Toda exportação passa por aqui para sair igual:
 * título com a cor do AURA, cabeçalho escuro com filtro, linhas zebradas,
 * bordas leves, colunas na largura do conteúdo, cabeçalho fixo ao rolar e
 * pronta para imprimir deitada numa folha A4.
 */
import type { Workbook, Worksheet } from "exceljs";

export const COR_AURA = "FF0F3D4C";
const COR_ZEBRA = "FFF1F5F7";
const COR_BORDA = "FFD5DEE3";
const COR_TEXTO_SUAVE = "FF5B6B73";

export type Valor = string | number | null | undefined;

export interface OpcoesDaTabela {
  /** Primeira linha da aba, grande, na cor do AURA. */
  titulo?: string;
  /** Linha cinza embaixo do título (período, filtros, quantidade…). */
  subtitulo?: string;
  /** Colunas que quebram o texto em várias linhas (mensagens longas). */
  quebrar?: string[];
  /** Cor do texto de uma célula conforme o valor (ex.: "Perdido" em vermelho). ARGB ou null. */
  corDoTexto?: (coluna: string, valor: Valor) => string | null;
  /** Soma as colunas de número numa linha "Total" no fim. */
  linhaDeTotal?: boolean;
  /** Texto quando não há linha nenhuma. */
  vazio?: string;
}

/** Largura da coluna pelo maior texto (cabeçalho ou valores), entre 10 e 60. */
export function larguraDaColuna(cabecalho: string, valores: Valor[]): number {
  let maior = cabecalho.length;
  for (const v of valores) {
    const t = v == null ? "" : String(v);
    if (t.length > maior) maior = t.length;
    if (maior >= 60) break;
  }
  return Math.min(60, Math.max(10, maior + 3));
}

/** Soma das colunas numéricas (as de texto ficam vazias; a primeira diz "Total"). */
export function somaDasColunas(colunas: string[], linhas: Record<string, Valor>[]): Record<string, Valor> {
  const total: Record<string, Valor> = {};
  colunas.forEach((c, i) => {
    const numeros = linhas.map((l) => l[c]).filter((v): v is number => typeof v === "number");
    if (i === 0) total[c] = "Total";
    else total[c] = numeros.length && numeros.length === linhas.filter((l) => l[c] != null && l[c] !== "").length
      ? numeros.reduce((a, b) => a + b, 0)
      : "";
  });
  return total;
}

/** Cria uma aba nova com a tabela já formatada. */
export function abaFormatada(
  wb: Workbook,
  nome: string,
  linhas: Record<string, Valor>[],
  opcoes: OpcoesDaTabela = {},
): Worksheet {
  // O Excel não aceita : \ / ? * [ ] no nome da aba, nem mais de 31 letras.
  const ws = wb.addWorksheet(nome.replace(/[:\\/?*[\]]/g, " ").slice(0, 31) || "Aba", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    properties: { defaultRowHeight: 18 },
  });
  const colunas = linhas.length ? Object.keys(linhas[0]) : [];
  const nCol = Math.max(colunas.length, 1);

  let linhaCabecalho = 1;
  if (opcoes.titulo) {
    const r = ws.addRow([opcoes.titulo]);
    r.font = { bold: true, size: 15, color: { argb: COR_AURA } };
    r.height = 24;
    if (nCol > 1) ws.mergeCells(r.number, 1, r.number, nCol);
    linhaCabecalho++;
  }
  if (opcoes.subtitulo) {
    const r = ws.addRow([opcoes.subtitulo]);
    r.font = { italic: true, size: 10, color: { argb: COR_TEXTO_SUAVE } };
    if (nCol > 1) ws.mergeCells(r.number, 1, r.number, nCol);
    linhaCabecalho++;
  }
  if (opcoes.titulo || opcoes.subtitulo) {
    ws.addRow([]);
    linhaCabecalho++;
  }

  if (!colunas.length) {
    ws.addRow([opcoes.vazio ?? "Nada para mostrar neste período."]).font = { italic: true, color: { argb: COR_TEXTO_SUAVE } };
    ws.getColumn(1).width = 50;
    return ws;
  }

  // Cabeçalho
  const cab = ws.addRow(colunas);
  cab.height = 22;
  cab.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR_AURA } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = { bottom: { style: "medium", color: { argb: COR_AURA } } };
  });

  const borda = { style: "thin" as const, color: { argb: COR_BORDA } };
  const quebrar = new Set(opcoes.quebrar ?? []);
  const comTotal = opcoes.linhaDeTotal ? [...linhas, somaDasColunas(colunas, linhas)] : linhas;

  comTotal.forEach((linha, i) => {
    const ehTotal = opcoes.linhaDeTotal && i === comTotal.length - 1;
    const r = ws.addRow(colunas.map((c) => linha[c] ?? ""));
    r.eachCell({ includeEmpty: true }, (cel, n) => {
      const coluna = colunas[n - 1];
      const valor = linha[coluna];
      cel.border = { top: borda, bottom: borda, left: borda, right: borda };
      cel.alignment = {
        vertical: "top",
        horizontal: typeof valor === "number" ? "center" : "left",
        wrapText: quebrar.has(coluna),
      };
      if (ehTotal) {
        cel.font = { bold: true, color: { argb: COR_AURA } };
        cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCE7EC" } };
        cel.border = { ...cel.border, top: { style: "medium", color: { argb: COR_AURA } } };
        return;
      }
      if (i % 2 === 1) cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR_ZEBRA } };
      const cor = opcoes.corDoTexto?.(coluna, valor);
      if (cor) cel.font = { bold: true, color: { argb: cor } };
    });
  });

  colunas.forEach((c, i) => {
    ws.getColumn(i + 1).width = quebrar.has(c) ? 60 : larguraDaColuna(c, linhas.map((l) => l[c]));
  });
  ws.views = [{ state: "frozen", ySplit: linhaCabecalho }];
  ws.autoFilter = { from: { row: linhaCabecalho, column: 1 }, to: { row: linhaCabecalho, column: colunas.length } };
  ws.pageSetup.printTitlesRow = `${linhaCabecalho}:${linhaCabecalho}`;
  return ws;
}

/** Baixa a pasta de trabalho no navegador. */
export async function baixarPlanilha(wb: Workbook, nomeArquivo: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo.endsWith(".xlsx") ? nomeArquivo : `${nomeArquivo}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Cores de situação usadas nas planilhas de leads. */
export const COR_SITUACAO_EXCEL: Record<string, string> = {
  Perdido: "FFC0392B",
  "Lead frio": "FF7F8C8D",
  Respondido: "FF1E8449",
  "Aguardando atendimento": "FFD35400",
};
