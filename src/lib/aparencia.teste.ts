/**
 * Teste da aparência (src/lib/aparencia.ts): datas comemorativas e leitura
 * segura do que vem do banco.
 * Rodar: npx tsx src/lib/aparencia.teste.ts
 */
import {
  AGENDA_SUGERIDA,
  PALETAS,
  dentroDaJanela,
  duracaoDaJanela,
  ehPaleta,
  hojeMMDD,
  normalizarAparencia,
  paletaDoDia,
  paletaFinal,
  guardarPaletaPessoal,
  lerPaletaPessoal,
  definirUsuarioDaAparencia,
  type ConfigAparencia,
  pausarDataQueEncobre,
  fimDaJanelaAtual,
} from "./aparencia";
import fs from "node:fs";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que} (deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)})`);
  }
}

console.log("Aparência:");
igual(dentroDaJanela("12-10", "12-01", "12-26"), true, "10/12 está no Natal");
igual(dentroDaJanela("12-27", "12-01", "12-26"), false, "27/12 já saiu do Natal");
igual(dentroDaJanela("01-03", "12-20", "01-06"), true, "janela que vira o ano: 03/01");
igual(dentroDaJanela("12-25", "12-20", "01-06"), true, "janela que vira o ano: 25/12");
igual(dentroDaJanela("02-01", "12-20", "01-06"), false, "fora da janela que vira o ano");

const c: ConfigAparencia = {
  paleta: "terracota",
  fundoPipeline: "tijolo",
  agenda: [
    { id: "natal", nome: "Natal", paleta: "natal", inicio: "12-01", fim: "12-26", ativo: true },
    { id: "bf", nome: "Black Friday", paleta: "blackfriday", inicio: "11-20", fim: "11-30", ativo: false },
  ],
};
igual(paletaDoDia(c, "12-15").paleta, "natal", "data ligada troca a paleta");
igual(paletaDoDia(c, "11-25").paleta, "terracota", "data desligada não troca");
igual(paletaDoDia(c, "03-10").paleta, "terracota", "fora das datas vale a escolhida");
igual(paletaDoDia(c, "12-15").data?.nome, "Natal", "diz qual data está valendo");

// 01/12/2026: o gestor salvou o Azul-marinho no meio do Natal e nada mudou.
const escolheu = { ...c, paleta: "marinho" as const };
const salvo = pausarDataQueEncobre(c, escolheu, "2026-12-01");
igual(salvo.agenda.find((a) => a.id === "natal")?.pausadaAte, "2026-12-26", "salvar outra cor no Natal pausa o Natal até 26/12");
igual(paletaDoDia(salvo, "12-01", "2026-12-01").paleta, "marinho", "a cor escolhida vale já");
igual(paletaDoDia(salvo, "12-26", "2026-12-26").paleta, "marinho", "vale até o último dia da data");
igual(paletaDoDia(salvo, "12-01", "2027-12-01").paleta, "natal", "no ano seguinte o Natal volta sozinho");
igual(pausarDataQueEncobre(c, { ...c, fundoPipeline: "liso" }, "2026-12-01"), { ...c, fundoPipeline: "liso" }, "mudar só o fundo não pausa a data");
igual(pausarDataQueEncobre(c, { ...c, paleta: "marinho" }, "2026-03-10").agenda, c.agenda, "fora de data comemorativa não pausa nada");
igual(fimDaJanelaAtual({ inicio: "12-20", fim: "01-06" }, "2026-12-22"), "2027-01-06", "janela que vira o ano termina no ano seguinte");
igual(fimDaJanelaAtual({ inicio: "12-20", fim: "01-06" }, "2027-01-03"), "2027-01-06", "janela que vira o ano, já em janeiro");
igual(normalizarAparencia({ paleta: "aura", agenda: [{ id: "n", nome: "N", paleta: "natal", inicio: "12-01", fim: "12-26", ativo: true, pausadaAte: "2026-12-26" }] }).agenda[0].pausadaAte, "2026-12-26", "a pausa sobrevive ao ler do banco");
igual(normalizarAparencia({ paleta: "aura", agenda: [{ id: "n", nome: "N", paleta: "natal", inicio: "12-01", fim: "12-26", ativo: true, pausadaAte: "<x>" }] }).agenda[0].pausadaAte, undefined, "pausa inválida é ignorada");

const lido = normalizarAparencia({
  paleta: "inexistente",
  fundo_pipeline: "<script>",
  agenda: [
    { id: "x", nome: "Ok", paleta: "vinho", inicio: "02-10", fim: "02-14", ativo: true },
    { id: "y", nome: "Data ruim", paleta: "vinho", inicio: "13-40", fim: "02-14", ativo: true },
    { id: "z", nome: "Paleta ruim", paleta: "rosa", inicio: "02-10", fim: "02-14", ativo: true },
  ],
});
igual(lido.paleta, "aura", "paleta desconhecida vira a original");
igual(lido.fundoPipeline, "liso", "fundo desconhecido vira liso");
igual(lido.agenda.map((a) => a.id), ["x"], "só as datas válidas ficam");
igual(normalizarAparencia(null).paleta, "aura", "sem nada, o padrão");
igual(/^\d{2}-\d{2}$/.test(hojeMMDD(new Date("2026-12-31T23:30:00-03:00"))), true, "hoje no formato MM-DD");
igual(hojeMMDD(new Date("2027-01-01T01:00:00Z")), "12-31", "hoje é o dia de São Paulo, não o UTC");

// ---- datas do ano (30/11/2026)
igual(duracaoDaJanela("12-01", "12-26"), 26, "Natal tem 26 dias");
igual(duracaoDaJanela("12-27", "01-06"), 11, "Ano Novo vira o ano: 11 dias");
igual(duracaoDaJanela("02-01", "02-29"), 29, "fevereiro com 29");

const tudoLigado: ConfigAparencia = {
  paleta: "aura",
  fundoPipeline: "liso",
  agenda: AGENDA_SUGERIDA.map((a) => ({ ...a, ativo: true })),
};
const vale = (dia: string) => paletaDoDia(tudoLigado, dia).data?.id;
igual(vale("08-10"), "pais", "Dia dos Pais vence o inverno e o Agosto Dourado");
igual(vale("08-20"), "agostodourado", "Agosto Dourado vence o inverno");
igual(vale("09-15"), "farroupilha", "Semana Farroupilha vence o Setembro Amarelo");
igual(vale("09-25"), "setembroamarelo", "depois da Farroupilha, Setembro Amarelo");
igual(vale("11-25"), "blackfriday", "Black Friday vence o Novembro Azul");
igual(vale("11-05"), "novembroazul", "começo de novembro é Novembro Azul");
igual(vale("10-12"), "outubrorosa", "outubro é rosa");
igual(vale("12-31"), "anonovo", "31/12 é Ano Novo");
igual(vale("01-03"), "anonovo", "03/01 ainda é Ano Novo, não Janeiro Branco");
igual(vale("01-20"), "janeirobranco", "20/01 é Janeiro Branco");
igual(vale("05-10"), "maes", "Dia das Mães vence o Maio Amarelo");
igual(vale("06-12"), "namorados", "12/06 é Dia dos Namorados");
igual(vale("06-24"), "junina", "São João é Festa Junina");
igual(vale("07-15"), "julhoamarelo", "Julho Amarelo vence o inverno");
igual(paletaDoDia({ ...tudoLigado, agenda: [
  { id: "a", nome: "A", paleta: "vinho", inicio: "03-01", fim: "03-10", ativo: true },
  { id: "b", nome: "B", paleta: "oliva", inicio: "03-05", fim: "03-14", ativo: true },
] }, "03-07").data?.id, "a", "empate de duração: vale a de cima");

igual(AGENDA_SUGERIDA.every((a) => ehPaleta(a.paleta)), true, "toda sugestão usa uma paleta que existe");
igual(new Set(AGENDA_SUGERIDA.map((a) => a.id)).size, AGENDA_SUGERIDA.length, "sugestões sem id repetido");
igual(AGENDA_SUGERIDA.every((a) => !a.ativo), true, "sugestões começam desligadas");
igual(PALETAS.every((p) => /^[a-z]+$/.test(p.id)), true, "id de paleta só com letras (o script do <head> exige)");

// Toda paleta (fora a original) tem as cores no CSS, claro e escuro.
const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const semCss = PALETAS.filter((p) => p.id !== "aura").filter(
  (p) => !css.includes(`html[data-paleta="${p.id}"]`) || !css.includes(`html.dark[data-paleta="${p.id}"]`),
);
igual(semCss.map((p) => p.id), [], "toda paleta tem cor no CSS");

// ---- contraste do menu (30/11/2026: "olhe como ficou sem contraste", Petróleo sólido)
// Texto do menu ≥ 7:1; títulos das seções e texto do item ativo ≥ 4,5:1 (WCAG AA).
{
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const razao = (a: number[], b: number[]) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const mistura = (a: number[], b: number[], p: number) => a.map((v, i) => Math.round(v * p + b[i] * (1 - p)));
  const cor = (s: string, base: number[]) => {
    const m = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(s);
    return m ? mistura([+m[1], +m[2], +m[3]], base, +m[4]) : hex(s);
  };
  const mix = /--aura-graphite-soft: color-mix\(in srgb, var\(--pal-menu-texto\) (\d+)%/.exec(css);
  igual(!!mix, true, "achei a mistura dos títulos do menu no CSS");
  const p = mix ? Number(mix[1]) / 100 : 0;
  const regras: Record<string, { claro?: Record<string, string>; escuro?: Record<string, string> }> = {};
  for (const m of css.matchAll(/^html(\.dark)?\[data-paleta="(\w+)"\] \{([^}]*)\}/gm)) {
    const v = Object.fromEntries([...m[3].matchAll(/--pal-([\w-]+):\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
    (regras[m[2]] ??= {})[m[1] ? "escuro" : "claro"] = v;
  }
  const ruins: string[] = [];
  for (const [id, r] of Object.entries(regras)) {
    for (const modo of ["claro", "escuro"] as const) {
      const v = modo === "escuro" ? { ...r.claro, ...r.escuro } : { ...r.claro };
      const menu = hex(v.menu), texto = hex(v["menu-texto"]);
      const fundoAtivo = v["ativo-fundo"] ? cor(v["ativo-fundo"], menu) : hex(v.acento);
      if (razao(texto, menu) < 7) ruins.push(`${id}/${modo}: texto do menu`);
      if (razao(mistura(texto, menu, p), menu) < 4.5) ruins.push(`${id}/${modo}: títulos das seções`);
      if (razao(hex(v["ativo-texto"] ?? "#ffffff"), fundoAtivo) < 4.5) ruins.push(`${id}/${modo}: item ativo`);
    }
  }
  igual(ruins, [], "toda paleta com contraste para ler o menu");
}

// ---- paleta pessoal (Configurações do vendedor)
{
  const guardado: Record<string, string> = {};
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => guardado[k] ?? null,
    setItem: (k: string, v: string) => { guardado[k] = v; },
  };
  definirUsuarioDaAparencia("ana");
  igual(paletaFinal("natal"), "natal", "sem escolha pessoal, vale a da empresa");
  guardarPaletaPessoal("ana", "outubrorosa");
  igual(paletaFinal("natal"), "outubrorosa", "a escolha pessoal vence a da empresa");
  definirUsuarioDaAparencia("bruno");
  igual(paletaFinal("natal"), "natal", "outro vendedor no mesmo computador não herda a cor da Ana");
  igual(lerPaletaPessoal("ana"), "outubrorosa", "a da Ana continua guardada");
  guardarPaletaPessoal("ana", null);
  igual(lerPaletaPessoal("ana"), null, "voltar para 'Da empresa' tira a escolha");
  guardado["aura-paleta-pessoal"] = JSON.stringify({ bruno: "<script>" });
  igual(paletaFinal("aura"), "aura", "valor estranho guardado é ignorado");
  definirUsuarioDaAparencia(null);
  igual(paletaFinal("vinho"), "vinho", "sem usuário, a da empresa");
}

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
