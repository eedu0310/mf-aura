/**
 * Nota da supervisão (src/lib/nota-supervisao.ts).
 * Rodar: node --experimental-strip-types --no-warnings --import <reg.mjs> src/lib/nota-supervisao.teste.ts
 */
import { notaDaSupervisao } from "./nota-supervisao";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que} (deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)})`);
  }
}
const base = { followupsVencidos: 0, contatosEsfriando: 0, negociosParados: 0, atividadesNaSemana: 10 };

console.log("Nota da supervisão:");
igual(notaDaSupervisao(base), 100, "carteira em dia e ritmo bom: 100");
// O caso de 30/11/2026: 16 a 20 riscos por vendedor davam 0 para todos.
const tipico = notaDaSupervisao({ followupsVencidos: 6, contatosEsfriando: 4, negociosParados: 8, atividadesNaSemana: 25 });
igual(tipico > 0 && tipico < 100, true, "vendedor típico com pendências não zera");
igual(tipico, 68, "6 vencidos (-9), 4 esfriando (-3), 8 parados (-20), ritmo bom: 68");
igual(
  notaDaSupervisao({ ...base, followupsVencidos: 20 }) < notaDaSupervisao({ ...base, followupsVencidos: 2 }),
  true,
  "mais follow-ups vencidos, nota menor",
);
igual(notaDaSupervisao({ ...base, followupsVencidos: 200 }), 70, "o desconto de cada tipo tem teto");
igual(notaDaSupervisao({ ...base, atividadesNaSemana: 0 }), 60, "sem atividade na semana: -40");
igual(notaDaSupervisao({ ...base, atividadesNaSemana: 2 }), 80, "ritmo baixo: -20");
igual(
  notaDaSupervisao({ followupsVencidos: 50, contatosEsfriando: 50, negociosParados: 50, atividadesNaSemana: 0 }),
  0,
  "só zera quem está mal em tudo",
);
igual(notaDaSupervisao({ ...base, followupsVencidos: -3 }), 100, "número estranho não vira bônus");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
