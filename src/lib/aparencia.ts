/**
 * Aparência do sistema: a paleta de cores e o fundo do pipeline que o gestor
 * escolhe para a equipe inteira, mais a agenda de datas comemorativas (Natal,
 * Black Friday, inverno...) que troca a paleta sozinha no período marcado.
 *
 * Como funciona: a paleta vira o atributo data-paleta no <html>, e o CSS
 * (globals.css, "PALETAS") troca as variáveis --aura-*. Nenhuma tela precisa
 * saber qual paleta está valendo. A paleta "aura" é a original, sem troca.
 *
 * Sem banco aqui: a tela do gestor, o aplicador e o teste usam as mesmas
 * regras.
 */

export type IdPaleta =
  | "aura"
  | "solido"
  | "suave"
  | "dourado"
  | "marinho"
  | "terracota"
  | "carvao"
  | "inverno"
  | "ardosia"
  | "oliva"
  | "vinho"
  | "ameixa"
  | "natal"
  | "blackfriday"
  | "anonovo"
  | "branco"
  | "roxo"
  | "maes"
  | "namorados"
  | "vermelho"
  | "junina"
  | "pais"
  | "amarelo"
  | "farroupilha"
  | "outubrorosa"
  | "novembroazul";

export type IdFundo = "liso" | "pontos" | "quadriculado" | "diagonal" | "tijolo" | "chamas" | "degrade" | "colunas";

/** Cores de amostra para o cartão de escolha (claro / escuro). */
interface Amostra {
  menu: string;
  menuTexto: string;
  fundo: string;
  acento: string;
}

export interface Paleta {
  id: IdPaleta;
  nome: string;
  descricao: string;
  /** Paleta pensada para uma data (aparece no grupo "Datas comemorativas"). */
  comemorativa?: boolean;
  claro: Amostra;
  escuro: Amostra;
}

export const PALETAS: Paleta[] = [
  {
    id: "aura",
    nome: "Petróleo (original)",
    descricao: "O visual de sempre da AURA",
    claro: { menu: "#ffffff", menuTexto: "#14181f", fundo: "#f6f7f9", acento: "#138780" },
    escuro: { menu: "#12161d", menuTexto: "#e8ecf1", fundo: "#0b0e13", acento: "#2ea49b" },
  },
  {
    id: "solido",
    nome: "Petróleo sólido",
    descricao: "Menu inteiro na cor da marca",
    claro: { menu: "#09443f", menuTexto: "#eef9f7", fundo: "#f6f7f9", acento: "#e8c583" },
    escuro: { menu: "#071a18", menuTexto: "#a9ddd8", fundo: "#0b0e13", acento: "#ddb257" },
  },
  {
    id: "suave",
    nome: "Petróleo suave",
    descricao: "Fundo levemente tingido, item ativo cheio",
    claro: { menu: "#eef8f7", menuTexto: "#14181f", fundo: "#f4f8f8", acento: "#138780" },
    escuro: { menu: "#0f2523", menuTexto: "#e8ecf1", fundo: "#0b0e13", acento: "#17877f" },
  },
  {
    id: "dourado",
    nome: "Destaque dourado",
    descricao: "Menu neutro, ativo em dourado",
    claro: { menu: "#ffffff", menuTexto: "#14181f", fundo: "#f6f7f9", acento: "#c99a33" },
    escuro: { menu: "#12161d", menuTexto: "#e8ecf1", fundo: "#0b0e13", acento: "#ddb257" },
  },
  {
    id: "marinho",
    nome: "Marinho e dourado",
    descricao: "Menu escuro nos dois temas",
    claro: { menu: "#141a22", menuTexto: "#c9d1db", fundo: "#f6f7f9", acento: "#c99a33" },
    escuro: { menu: "#07090d", menuTexto: "#c9d1db", fundo: "#0b0e13", acento: "#ddb257" },
  },
  {
    id: "terracota",
    nome: "Areia e terracota",
    descricao: "Quente, lembra fogo e madeira",
    claro: { menu: "#f3ebe0", menuTexto: "#3b2f26", fundo: "#faf7f2", acento: "#c2562b" },
    escuro: { menu: "#1d1814", menuTexto: "#e9dfd4", fundo: "#14110e", acento: "#d0653a" },
  },
  {
    id: "carvao",
    nome: "Carvão e brasa",
    descricao: "Menu escuro, destaque cor de brasa",
    claro: { menu: "#26211e", menuTexto: "#e8dfd8", fundo: "#f7f5f3", acento: "#d9512a" },
    escuro: { menu: "#120f0d", menuTexto: "#e8dfd8", fundo: "#0b0a09", acento: "#e4572e" },
  },
  {
    id: "inverno",
    nome: "Inverno",
    descricao: "Azul gelo com a brasa da lareira",
    claro: { menu: "#1d2b3a", menuTexto: "#e3ebf3", fundo: "#f3f7fb", acento: "#e0602f" },
    escuro: { menu: "#0d151f", menuTexto: "#dbe4ee", fundo: "#080d14", acento: "#ef7440" },
  },
  {
    id: "ardosia",
    nome: "Ardósia e azul",
    descricao: "Sóbria e corporativa",
    claro: { menu: "#e8eef5", menuTexto: "#1c2a3a", fundo: "#f5f8fb", acento: "#2f5d8a" },
    escuro: { menu: "#141c26", menuTexto: "#dbe4ee", fundo: "#0c1118", acento: "#3f7bb5" },
  },
  {
    id: "oliva",
    nome: "Oliva e creme",
    descricao: "Natural e calma",
    claro: { menu: "#eef0e4", menuTexto: "#2c3120", fundo: "#f8f8f2", acento: "#5b6b2e" },
    escuro: { menu: "#171a12", menuTexto: "#e2e6d4", fundo: "#0f110b", acento: "#8fa04a" },
  },
  {
    id: "vinho",
    nome: "Vinho e rosé",
    descricao: "Elegante e marcante",
    claro: { menu: "#f5ecee", menuTexto: "#3a1f26", fundo: "#fbf7f8", acento: "#8c2f45" },
    escuro: { menu: "#1e1215", menuTexto: "#f0dfe3", fundo: "#140c0e", acento: "#b04a63" },
  },
  {
    id: "ameixa",
    nome: "Ameixa e lavanda",
    descricao: "Moderna, cara de aplicativo",
    claro: { menu: "#efedf8", menuTexto: "#24203d", fundo: "#f8f7fc", acento: "#5b4b9a" },
    escuro: { menu: "#17142a", menuTexto: "#e3e0f5", fundo: "#0f0d1c", acento: "#6f5fc0" },
  },
  {
    id: "natal",
    nome: "Natal",
    descricao: "Verde pinheiro e vermelho",
    comemorativa: true,
    claro: { menu: "#14432a", menuTexto: "#e6f2ea", fundo: "#fbf7f4", acento: "#c0262d" },
    escuro: { menu: "#0b2417", menuTexto: "#dcebe1", fundo: "#0a0f0c", acento: "#dc3f45" },
  },
  {
    id: "blackfriday",
    nome: "Black Friday",
    descricao: "Preto e dourado",
    comemorativa: true,
    claro: { menu: "#0d0d0d", menuTexto: "#ece7dc", fundo: "#f6f5f2", acento: "#b8862b" },
    escuro: { menu: "#050505", menuTexto: "#ece7dc", fundo: "#08080a", acento: "#ddb257" },
  },
  // Datas do ano (30/11/2026): as campanhas de cada mês e as datas do comércio.
  // Uma paleta pode servir a mais de uma data (o amarelo é de maio, julho e setembro).
  {
    id: "anonovo",
    nome: "Ano Novo",
    descricao: "Branco e dourado (serve para Agosto Dourado)",
    comemorativa: true,
    claro: { menu: "#ffffff", menuTexto: "#2a2418", fundo: "#fbfaf6", acento: "#b8892b" },
    escuro: { menu: "#13110c", menuTexto: "#f1e8d2", fundo: "#0b0a07", acento: "#dcb257" },
  },
  {
    id: "branco",
    nome: "Janeiro Branco",
    descricao: "Branco e azul calmo",
    comemorativa: true,
    claro: { menu: "#ffffff", menuTexto: "#1f2933", fundo: "#f7f8fa", acento: "#4f7695" },
    escuro: { menu: "#15191e", menuTexto: "#eef1f4", fundo: "#0c0f12", acento: "#8fb0c9" },
  },
  {
    id: "roxo",
    nome: "Fevereiro Roxo",
    descricao: "Roxo forte no menu",
    comemorativa: true,
    claro: { menu: "#4b1d78", menuTexto: "#eadcf8", fundo: "#f9f6fc", acento: "#7b3fbf" },
    escuro: { menu: "#1e0f33", menuTexto: "#e4d4f6", fundo: "#0f0a17", acento: "#a06ee0" },
  },
  {
    id: "maes",
    nome: "Dia das Mães",
    descricao: "Rosé e orquídea",
    comemorativa: true,
    claro: { menu: "#f6ecf3", menuTexto: "#3d2236", fundo: "#fcf8fb", acento: "#b04a8a" },
    escuro: { menu: "#1e1220", menuTexto: "#f1dff0", fundo: "#120b13", acento: "#cf6aa8" },
  },
  {
    id: "namorados",
    nome: "Dia dos Namorados",
    descricao: "Bordô e vermelho paixão",
    comemorativa: true,
    claro: { menu: "#7d1530", menuTexto: "#ffe3ea", fundo: "#fff7f8", acento: "#d81f55" },
    escuro: { menu: "#2a0a14", menuTexto: "#f7d6df", fundo: "#14070b", acento: "#f0507e" },
  },
  {
    id: "vermelho",
    nome: "Junho Vermelho",
    descricao: "Vermelho (serve para Dezembro Vermelho)",
    comemorativa: true,
    claro: { menu: "#7a141b", menuTexto: "#fff0f0", fundo: "#fcf7f7", acento: "#c62832" },
    escuro: { menu: "#2b0a0d", menuTexto: "#f6d5d7", fundo: "#130809", acento: "#e2464f" },
  },
  {
    id: "junina",
    nome: "Festa Junina",
    descricao: "Madeira e laranja de fogueira",
    comemorativa: true,
    claro: { menu: "#5b2c0f", menuTexto: "#fbe8cf", fundo: "#fdf8ef", acento: "#d9620b" },
    escuro: { menu: "#24140a", menuTexto: "#f5e1c4", fundo: "#120c07", acento: "#f08a2c" },
  },
  {
    id: "pais",
    nome: "Dia dos Pais",
    descricao: "Azul-marinho e couro",
    comemorativa: true,
    claro: { menu: "#1f2a36", menuTexto: "#e6e1d6", fundo: "#f6f4f0", acento: "#a0642c" },
    escuro: { menu: "#0f151c", menuTexto: "#e6e1d6", fundo: "#0a0d11", acento: "#c27b3a" },
  },
  {
    id: "amarelo",
    nome: "Setembro Amarelo",
    descricao: "Amarelo (serve para Maio e Julho Amarelo)",
    comemorativa: true,
    claro: { menu: "#fbd23a", menuTexto: "#2b2206", fundo: "#fffbec", acento: "#a86f00" },
    escuro: { menu: "#241d05", menuTexto: "#f7e7a8", fundo: "#110f06", acento: "#f0b81c" },
  },
  {
    id: "farroupilha",
    nome: "Semana Farroupilha",
    descricao: "Verde, vermelho e amarelo do Rio Grande",
    comemorativa: true,
    claro: { menu: "#0f5132", menuTexto: "#fff3c4", fundo: "#fbfaf3", acento: "#c8102e" },
    escuro: { menu: "#08291a", menuTexto: "#f5e7b0", fundo: "#0a0f0b", acento: "#e03a4f" },
  },
  {
    id: "outubrorosa",
    nome: "Outubro Rosa",
    descricao: "Rosa forte no menu",
    comemorativa: true,
    claro: { menu: "#9c1048", menuTexto: "#fff0f6", fundo: "#fdf6f9", acento: "#d6336c" },
    escuro: { menu: "#3a0d22", menuTexto: "#f9d5e5", fundo: "#14090e", acento: "#ec5f93" },
  },
  {
    id: "novembroazul",
    nome: "Novembro Azul",
    descricao: "Azul forte no menu (serve para Abril Azul)",
    comemorativa: true,
    claro: { menu: "#0d3b75", menuTexto: "#dbe9fb", fundo: "#f4f8fd", acento: "#1f6fd1" },
    escuro: { menu: "#081d3a", menuTexto: "#d3e3f8", fundo: "#070c16", acento: "#4d94ea" },
  },
];

export interface Fundo {
  id: IdFundo;
  nome: string;
  descricao: string;
}

export const FUNDOS: Fundo[] = [
  { id: "liso", nome: "Liso", descricao: "Como era" },
  { id: "pontos", nome: "Pontilhado", descricao: "Pontinhos discretos" },
  { id: "quadriculado", nome: "Quadriculado", descricao: "Linhas finas, de caderno" },
  { id: "diagonal", nome: "Diagonal", descricao: "Listras leves" },
  { id: "tijolo", nome: "Tijolinho", descricao: "Parede de lareira" },
  { id: "chamas", nome: "Chamas", descricao: "Desenho suave de chamas" },
  { id: "degrade", nome: "Degradê", descricao: "Cor da paleta no topo" },
  { id: "colunas", nome: "Colunas pela etapa", descricao: "Cada coluna com a cor dela" },
];

/** Uma data comemorativa: de "MM-DD" até "MM-DD" (pode virar o ano). */
export interface ItemAgenda {
  id: string;
  nome: string;
  paleta: IdPaleta;
  inicio: string;
  fim: string;
  ativo: boolean;
  /**
   * "AAAA-MM-DD": a data está pausada até este dia (só nesta vez). O gestor
   * escolheu e salvou outra cor no meio da data comemorativa — a escolha dele
   * vale até a data acabar, e no ano seguinte a data volta sozinha.
   */
  pausadaAte?: string;
}

/** Sugestões que a tela oferece; ficam desligadas até o gestor ligar. */
export const AGENDA_SUGERIDA: ItemAgenda[] = [
  { id: "inverno", nome: "Temporada de inverno", paleta: "inverno", inicio: "06-01", fim: "08-31", ativo: false },
  { id: "blackfriday", nome: "Black Friday", paleta: "blackfriday", inicio: "11-20", fim: "11-30", ativo: false },
  { id: "natal", nome: "Natal", paleta: "natal", inicio: "12-01", fim: "12-26", ativo: false },
  { id: "anonovo", nome: "Ano Novo", paleta: "anonovo", inicio: "12-27", fim: "01-06", ativo: false },
  { id: "janeirobranco", nome: "Janeiro Branco", paleta: "branco", inicio: "01-01", fim: "01-31", ativo: false },
  { id: "fevereiroroxo", nome: "Fevereiro Roxo", paleta: "roxo", inicio: "02-01", fim: "02-29", ativo: false },
  { id: "marcolilas", nome: "Março Lilás", paleta: "ameixa", inicio: "03-01", fim: "03-31", ativo: false },
  { id: "abrilazul", nome: "Abril Azul", paleta: "novembroazul", inicio: "04-01", fim: "04-30", ativo: false },
  { id: "maioamarelo", nome: "Maio Amarelo", paleta: "amarelo", inicio: "05-01", fim: "05-31", ativo: false },
  // O 2º domingo de maio cai sempre entre 8 e 14.
  { id: "maes", nome: "Dia das Mães", paleta: "maes", inicio: "05-01", fim: "05-14", ativo: false },
  { id: "junhovermelho", nome: "Junho Vermelho", paleta: "vermelho", inicio: "06-01", fim: "06-30", ativo: false },
  { id: "namorados", nome: "Dia dos Namorados", paleta: "namorados", inicio: "06-01", fim: "06-12", ativo: false },
  { id: "junina", nome: "Festa Junina", paleta: "junina", inicio: "06-13", fim: "06-29", ativo: false },
  { id: "julhoamarelo", nome: "Julho Amarelo", paleta: "amarelo", inicio: "07-01", fim: "07-31", ativo: false },
  // O 2º domingo de agosto cai sempre entre 8 e 14.
  { id: "pais", nome: "Dia dos Pais", paleta: "pais", inicio: "08-01", fim: "08-14", ativo: false },
  { id: "agostodourado", nome: "Agosto Dourado", paleta: "anonovo", inicio: "08-01", fim: "08-31", ativo: false },
  { id: "setembroamarelo", nome: "Setembro Amarelo", paleta: "amarelo", inicio: "09-01", fim: "09-30", ativo: false },
  { id: "farroupilha", nome: "Semana Farroupilha", paleta: "farroupilha", inicio: "09-13", fim: "09-20", ativo: false },
  { id: "outubrorosa", nome: "Outubro Rosa", paleta: "outubrorosa", inicio: "10-01", fim: "10-31", ativo: false },
  { id: "novembroazul", nome: "Novembro Azul", paleta: "novembroazul", inicio: "11-01", fim: "11-30", ativo: false },
];

export interface ConfigAparencia {
  paleta: IdPaleta;
  fundoPipeline: IdFundo;
  agenda: ItemAgenda[];
}

export const APARENCIA_PADRAO: ConfigAparencia = {
  paleta: "aura",
  fundoPipeline: "liso",
  agenda: AGENDA_SUGERIDA,
};

const IDS_PALETA = new Set(PALETAS.map((p) => p.id));
const IDS_FUNDO = new Set(FUNDOS.map((f) => f.id));
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const ehPaleta = (v: unknown): v is IdPaleta => typeof v === "string" && IDS_PALETA.has(v as IdPaleta);
export const ehFundo = (v: unknown): v is IdFundo => typeof v === "string" && IDS_FUNDO.has(v as IdFundo);

/** Lê o que veio do banco sem confiar nele: valor estranho vira o padrão. */
export function normalizarAparencia(bruto: unknown): ConfigAparencia {
  const b = (bruto ?? {}) as Record<string, unknown>;
  const agendaBruta = Array.isArray(b.agenda) ? b.agenda : null;
  const agenda: ItemAgenda[] = agendaBruta
    ? agendaBruta
        .map((x, i) => {
          const a = (x ?? {}) as Record<string, unknown>;
          if (!ehPaleta(a.paleta) || typeof a.inicio !== "string" || typeof a.fim !== "string") return null;
          if (!MMDD.test(a.inicio) || !MMDD.test(a.fim)) return null;
          return {
            id: typeof a.id === "string" && a.id ? a.id : `data-${i}`,
            nome: typeof a.nome === "string" && a.nome.trim() ? a.nome.trim().slice(0, 60) : "Data especial",
            paleta: a.paleta,
            inicio: a.inicio,
            fim: a.fim,
            ativo: a.ativo === true,
            ...(typeof a.pausadaAte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(a.pausadaAte) ? { pausadaAte: a.pausadaAte } : {}),
          };
        })
        .filter((x): x is ItemAgenda => x !== null)
    : AGENDA_SUGERIDA;
  return {
    paleta: ehPaleta(b.paleta) ? b.paleta : "aura",
    fundoPipeline: ehFundo(b.fundo_pipeline ?? b.fundoPipeline)
      ? ((b.fundo_pipeline ?? b.fundoPipeline) as IdFundo)
      : "liso",
    agenda,
  };
}

/** "MM-DD" de hoje em São Paulo. */
export function hojeMMDD(agora: Date = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(5);
}

/** "AAAA-MM-DD" de hoje em São Paulo. */
export function hojeISO(agora: Date = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/**
 * "AAAA-MM-DD" do último dia da janela que está valendo em `hoje` (a janela
 * que vira o ano, de 20/12 a 06/01, termina no ano seguinte se hoje é dezembro).
 */
export function fimDaJanelaAtual(a: Pick<ItemAgenda, "inicio" | "fim">, hoje: string): string {
  const ano = Number(hoje.slice(0, 4));
  const vira = a.inicio > a.fim && hoje.slice(5) >= a.inicio;
  return `${vira ? ano + 1 : ano}-${a.fim}`;
}

/**
 * Salvou outra paleta enquanto uma data comemorativa está valendo: pausa a
 * data até ela acabar, para a escolha do gestor aparecer já (01/12/2026: o
 * gestor salvou o Azul-marinho e todo mundo continuou vendo o Natal).
 */
export function pausarDataQueEncobre(antes: ConfigAparencia, depois: ConfigAparencia, hoje: string = hojeISO()): ConfigAparencia {
  if (antes.paleta === depois.paleta) return depois;
  const { data } = paletaDoDia(depois, hoje.slice(5), hoje);
  if (!data || data.paleta === depois.paleta) return depois;
  const ate = fimDaJanelaAtual(data, hoje);
  return { ...depois, agenda: depois.agenda.map((a) => (a.id === data.id ? { ...a, pausadaAte: ate } : a)) };
}

/** Se "MM-DD" cai na janela; janela que vira o ano (12-20 a 01-06) funciona. */
export function dentroDaJanela(dia: string, inicio: string, fim: string): boolean {
  return inicio <= fim ? dia >= inicio && dia <= fim : dia >= inicio || dia <= fim;
}

/** Dia do ano de "MM-DD" (num ano bissexto, para o 29/02 caber). */
function diaDoAno(mmdd: string): number {
  const [m, d] = mmdd.split("-").map(Number);
  return Math.round((Date.UTC(2024, m - 1, d) - Date.UTC(2024, 0, 1)) / 86_400_000) + 1;
}

/** Quantos dias a janela tem (a que vira o ano também). */
export function duracaoDaJanela(inicio: string, fim: string): number {
  const i = diaDoAno(inicio);
  const f = diaDoAno(fim);
  return i <= f ? f - i + 1 : 366 - i + f + 1;
}

/**
 * A paleta que vale hoje: a da data comemorativa ligada que cobre o dia;
 * senão, a escolhida pelo gestor.
 *
 * Se duas ligadas se cruzam, vale a MAIS CURTA (a mais específica): o Dia dos
 * Pais dentro da temporada de inverno, a Semana Farroupilha dentro do Setembro
 * Amarelo, a Black Friday dentro do Novembro Azul. Empate: a que está mais
 * acima na lista.
 */
export function paletaDoDia(
  c: ConfigAparencia,
  dia: string = hojeMMDD(),
  hoje: string = hojeISO(),
): { paleta: IdPaleta; data: ItemAgenda | null } {
  let data: ItemAgenda | null = null;
  for (const a of c.agenda) {
    if (!a.ativo || !dentroDaJanela(dia, a.inicio, a.fim)) continue;
    if (a.pausadaAte && a.pausadaAte >= hoje) continue;
    if (!data || duracaoDaJanela(a.inicio, a.fim) < duracaoDaJanela(data.inicio, data.fim)) data = a;
  }
  return { paleta: data ? data.paleta : c.paleta, data };
}

/** Onde o navegador guarda a última aparência, para não piscar ao abrir. */
export const CHAVE_APARENCIA = "aura-aparencia";
/** Evento que a tela do gestor dispara para pré-visualizar ou aplicar. */
export const EVENTO_APARENCIA = "aura:aparencia";

/*
 * Paleta pessoal (30/11/2026): cada pessoa pode trocar a cor só para si em
 * Configurações. Fica no aparelho, como o claro/escuro, mas separada por
 * usuário — no computador da loja cada vendedor vê a dele. Sem escolha, vale
 * a da empresa (com as datas comemorativas).
 */
export const CHAVE_PALETA_PESSOAL = "aura-paleta-pessoal";
/** Evento disparado quando a pessoa troca a paleta dela. */
export const EVENTO_PALETA_PESSOAL = "aura:paleta-pessoal";

let usuarioDaAparencia: string | null = null;
/** Quem está usando o sistema (o aplicador avisa ao ler a sessão). */
export function definirUsuarioDaAparencia(id: string | null) {
  usuarioDaAparencia = id;
}

function lerMapaPessoal(): Record<string, unknown> {
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE_PALETA_PESSOAL) || "{}");
    return m && typeof m === "object" && !Array.isArray(m) ? m : {};
  } catch {
    return {};
  }
}

/** A paleta que a pessoa escolheu para si (null = a da empresa). */
export function lerPaletaPessoal(usuario: string | null = usuarioDaAparencia): IdPaleta | null {
  if (!usuario || typeof localStorage === "undefined") return null;
  const p = lerMapaPessoal()[usuario];
  return ehPaleta(p) ? p : null;
}

/** Guarda (ou tira, com null) a paleta pessoal e avisa o aplicador. */
export function guardarPaletaPessoal(usuario: string, paleta: IdPaleta | null) {
  try {
    const m = lerMapaPessoal();
    if (paleta) m[usuario] = paleta;
    else delete m[usuario];
    localStorage.setItem(CHAVE_PALETA_PESSOAL, JSON.stringify(m));
  } catch {
    /* sem localStorage: não lembra */
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_PALETA_PESSOAL));
}

/** A paleta da empresa, trocada pela pessoal se a pessoa escolheu uma. */
export function paletaFinal(daEmpresa: IdPaleta): IdPaleta {
  return lerPaletaPessoal() ?? daEmpresa;
}

/** Põe a paleta e o fundo no <html> (e guarda para a próxima abertura). */
export function aplicarAparencia(paleta: IdPaleta, fundo: IdFundo, guardar = true) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.dataset.paleta = paleta;
  html.dataset.fundoPipeline = fundo;
  if (guardar) {
    try {
      localStorage.setItem(CHAVE_APARENCIA, JSON.stringify({ p: paleta, f: fundo }));
    } catch {
      /* navegador sem localStorage: só não lembra */
    }
  }
}
