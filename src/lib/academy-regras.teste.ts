/**
 * Academy sem aula repetida (src/lib/academy-regras.ts).
 */
import { umaAulaDeCada } from "./academy-regras";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}
const aula = (id: string, empresa: string, titulo: string, link = "l") => ({ id, empresa, titulo, categoria: "Boas práticas de instalação", link });

console.log("academy:");
const quatro = [aula("1", "LF Lareiras", "PDF"), aula("2", "MF International", "PDF"), aula("3", "A&G Aquecimento", "PDF"), aula("4", "Sole Aquecimento", "PDF")];
igual(umaAulaDeCada(quatro, "MF International").map((a) => a.id), ["2"], "02/12/2026: mestre vê uma vez, a da loja dele");
igual(umaAulaDeCada(quatro, null).map((a) => a.id), ["1"], "sem loja: a primeira");
igual(
  umaAulaDeCada([aula("1", "LF Lareiras", "PDF"), aula("2", "LF Lareiras", "Vídeo", "v")], "LF Lareiras").map((a) => a.id),
  ["1", "2"],
  "aulas diferentes continuam",
);
igual(
  umaAulaDeCada([aula("1", "LF Lareiras", "A"), aula("2", "LF Lareiras", "B"), aula("3", "MF International", "A")], "MF International").map((a) => a.id),
  ["3", "2"],
  "mantém a ordem das aulas",
);

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
