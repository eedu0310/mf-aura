/**
 * Meta mensal (src/lib/meta-mensal.ts).
 */
import { faltaNaMeta, travaVale } from "./meta-mensal";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

console.log("meta mensal:");
igual(faltaNaMeta({ metaFaturamento: "200000", metaClientesNovos: "10" }), [], "tudo preenchido: pode enviar");
igual(faltaNaMeta({ metaFaturamento: "", metaClientesNovos: "10" }), ["Meta de faturamento (R$)"], "01/12/2026: faturamento vazio (o cinza era só exemplo) diz qual falta");
igual(faltaNaMeta({ metaFaturamento: "0", metaClientesNovos: "0" }), ["Meta de faturamento (R$)", "Clientes novos"], "zero não conta como preenchido");
igual(travaVale("2026-12"), true, "a trava vale a partir de dezembro de 2026");
igual(travaVale("2026-11"), false, "novembro ainda não travava");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
