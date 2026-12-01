/**
 * Próximo contato nunca no passado (src/lib/data-futura.ts).
 * Rodar: node --experimental-strip-types --no-warnings --import <reg.mjs> src/lib/data-futura.teste.ts
 */
import { ajustarParaOFuturo } from "./data-futura";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que} (deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)})`);
  }
}

console.log("Data do próximo contato:");
const hoje = "2026-11-30";
igual(ajustarParaOFuturo("2026-01-15", hoje), "2027-01-15", "15/01 escolhido em novembro vai para o ano que vem (Laurem)");
igual(ajustarParaOFuturo("2026-02-02", hoje), "2027-02-02", "02/02 escolhido em novembro vai para o ano que vem (Marcio)");
igual(ajustarParaOFuturo("2026-12-18", hoje), "2026-12-18", "18/12 deste ano fica como está");
igual(ajustarParaOFuturo("2026-11-30", hoje), "2026-11-30", "hoje fica hoje");
igual(ajustarParaOFuturo("2025-12-05", hoje), "2026-12-05", "ano errado para trás: vai para o próximo 05/12");
igual(ajustarParaOFuturo("2027-03-10", hoje), "2027-03-10", "data já no futuro não muda");
igual(ajustarParaOFuturo("", hoje), "", "vazio continua vazio");
igual(ajustarParaOFuturo("2024-02-29", "2026-11-30"), "2027-03-01", "29/02 em ano que não tem: 01/03");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
