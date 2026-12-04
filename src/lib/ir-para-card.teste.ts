import { readFileSync } from "node:fs";
import { CARDS_DO_MEU_DIA, cardDoLink } from "./ir-para-card";

let falhas = 0;
function igual(a: unknown, b: unknown, oque: string) {
  if (a === b) return;
  falhas += 1;
  console.error(`✗ ${oque}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);
}

igual(cardDoLink("/meu-dia#seus-agentes"), "seus-agentes", "aviso dos agentes leva ao card");
igual(cardDoLink("/meu-dia?x=1#seu-dia"), "seu-dia", "aceita parâmetros no meio");
igual(cardDoLink("/meu-dia"), null, "sem card");
igual(cardDoLink("/meu-dia#qualquer"), null, "card que não existe");
igual(cardDoLink("/pipeline#seus-agentes"), null, "outra tela");
igual(cardDoLink(null), null, "sem link");

// Todo card prometido precisa existir na tela; senão o clique morre de novo.
const tela = readFileSync("src/app/(vendedor)/meu-dia/page.tsx", "utf8");
for (const c of CARDS_DO_MEU_DIA) igual(tela.includes(`id="${c}"`), true, `Meu Dia tem o card ${c}`);

if (falhas) process.exit(1);
console.log("ir-para-card: ok");
