/**
 * Qual conta do Instagram é a da loja (src/lib/meta/escolher-conta.ts).
 */
import { escolherContaDaLoja } from "./escolher-conta";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}
const lf = { igUserId: "1029", usuario: "lflareiras" };
const sole = { igUserId: "1052", usuario: "soleferroefogo" };
const mf = { igUserId: "1083", usuario: "mfinternational" };
const qual = (r: ReturnType<typeof escolherContaDaLoja>): string => ("conta" in r ? r.conta.usuario ?? "" : `erro: ${r.erro.slice(0, 30)}`);

console.log("escolher conta do Instagram:");
igual(qual(escolherContaDaLoja([lf, sole], "Sole Aquecimento", new Set(["1029"]))), "soleferroefogo", "01/12/2026: LF já conectada volta junto — fica a da Sole");
igual(qual(escolherContaDaLoja([lf, mf], "MF International", new Set(["1029"]))), "mfinternational", "MF com a LF junto");
igual(qual(escolherContaDaLoja([lf, sole, mf], "MF International", new Set(["1029"]))), "mfinternational", "três liberadas: escolhe pelo nome da loja");
igual(qual(escolherContaDaLoja([lf, sole, mf], "Sole Aquecimento", new Set(["1029", "1083"]))), "soleferroefogo", "outras duas já em outras lojas");
igual(qual(escolherContaDaLoja([lf], "LF Lareiras", new Set())), "lflareiras", "reconectar a LF");
igual(qual(escolherContaDaLoja([lf, sole], "LF Lareiras", new Set(["1052"]))), "lflareiras", "reconectar a LF com a Sole já conectada");
igual(qual(escolherContaDaLoja([], "Sole Aquecimento", new Set())).startsWith("erro"), true, "nenhuma liberada: erro");
igual(qual(escolherContaDaLoja([lf], "Sole Aquecimento", new Set(["1029"]))).startsWith("erro"), true, "só a LF (já da LF): erro, não conecta a LF na Sole");
igual(
  qual(escolherContaDaLoja([{ igUserId: "1", usuario: "loja_um" }, { igUserId: "2", usuario: "loja_dois" }], "A&G Aquecimento", new Set())).startsWith("erro"),
  true,
  "duas sem o nome da loja: não adivinha",
);
igual(qual(escolherContaDaLoja([sole, { igUserId: "9", usuario: "aegaquecimento" }], "A&G Aquecimento", new Set())), "aegaquecimento", "A&G pelo @aeg");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
