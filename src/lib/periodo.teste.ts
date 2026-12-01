/**
 * Período de/até (src/lib/periodo.ts).
 * Rodar: node --experimental-strip-types --no-warnings --import <reg.mjs> src/lib/periodo.teste.ts
 */
import { dentroDoPeriodo, periodoDoAtalho, periodoValido, textoDoPeriodo, type Periodo } from "./periodo";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que} (deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)})`);
  }
}

console.log("Período:");
// Terça, 01/12/2026, 10h em São Paulo.
const agora = new Date("2026-12-01T13:00:00Z");
igual(periodoDoAtalho("mes", agora), { atalho: "mes", inicio: "2026-12-01", fim: "2026-12-01" }, "este mês");
igual(periodoDoAtalho("mes_passado", agora), { atalho: "mes_passado", inicio: "2026-11-01", fim: "2026-11-30" }, "mês passado");
igual(periodoDoAtalho("semana", agora), { atalho: "semana", inicio: "2026-11-29", fim: "2026-12-01" }, "semana começa no domingo");
igual(periodoDoAtalho("30d", agora).inicio, "2026-11-02", "últimos 30 dias incluem hoje");
igual(periodoDoAtalho("ano", agora).inicio, "2026-01-01", "este ano");
igual(periodoDoAtalho("mes_passado", new Date("2027-01-10T13:00:00Z")).inicio, "2026-12-01", "mês passado em janeiro volta o ano");
// 23h30 do dia 30/11 em São Paulo já é dia 01/12 em UTC: vale o dia de lá.
igual(periodoDoAtalho("mes", new Date("2026-12-01T02:30:00Z")).inicio, "2026-11-01", "fuso de São Paulo, não UTC");

const nov: Periodo = { atalho: "personalizado", inicio: "2026-11-10", fim: "2026-11-20" };
igual(dentroDoPeriodo("2026-11-10", nov), true, "o primeiro dia entra");
igual(dentroDoPeriodo("2026-11-20", nov), true, "o último dia entra");
igual(dentroDoPeriodo("2026-11-21", nov), false, "o dia seguinte fica de fora");
igual(dentroDoPeriodo("2026-11-21T01:00:00Z", nov), true, "instante às 22h do dia 20 em SP entra");
igual(dentroDoPeriodo(null, nov), false, "sem data, fora de um período");
igual(dentroDoPeriodo(null, { atalho: "tudo", inicio: null, fim: null }), true, "tudo: entra até sem data");
igual(periodoValido({ atalho: "personalizado", inicio: "2026-11-20", fim: "2026-11-10" }), false, "início depois do fim é inválido");
igual(periodoValido(nov), true, "período normal é válido");
const umDia: Periodo = { atalho: "personalizado", inicio: "2026-11-15", fim: "2026-11-15" };
igual(periodoValido(umDia), true, "início e fim no mesmo dia é válido");
igual(dentroDoPeriodo("2026-11-15", umDia), true, "período de um dia só inclui esse dia");
igual(dentroDoPeriodo("2026-11-15T23:00:00Z", umDia), true, "instante às 20h do mesmo dia em SP entra");
igual(dentroDoPeriodo("2026-11-16", umDia), false, "período de um dia só não inclui o dia seguinte");
const invertido: Periodo = { atalho: "personalizado", inicio: "2026-12-01", fim: "2026-11-30" };
igual(periodoValido(invertido), false, "fim um dia antes do início é inválido");
igual(textoDoPeriodo(nov), "10/11/2026 a 20/11/2026", "texto do período");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
