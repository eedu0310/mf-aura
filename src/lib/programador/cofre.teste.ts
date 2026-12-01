/**
 * Cofre dos segredos (src/lib/programador/cofre.ts).
 */
import { cifrar, decifrar } from "./cofre";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

console.log("cofre:");
const token = "github_pat_exemplo_de_teste_1234567890";
const guardado = cifrar(token, "chave-do-servidor");
igual(guardado.includes(token), false, "o valor guardado não mostra o token");
igual(decifrar(guardado, "chave-do-servidor"), token, "a mesma chave do servidor abre");
igual(decifrar(guardado, "outra-chave"), null, "com outra chave (cópia do banco sem a VPS) não abre");
const partes = guardado.split(":");
const adulterado = [partes[0], partes[1], partes[2], Buffer.from("x".repeat(30)).toString("base64")].join(":");
igual(decifrar(adulterado, "chave-do-servidor"), null, "valor adulterado no banco não abre");
igual(decifrar(token, "chave-do-servidor"), null, "texto puro não passa por cifrado");
igual(cifrar(token, "k") === cifrar(token, "k"), false, "cada gravação sai diferente (iv novo)");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
