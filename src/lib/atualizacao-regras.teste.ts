/**
 * Atualização automática do AURA (src/lib/atualizacao-regras.ts).
 */
import { decidirAtualizacao } from "./atualizacao-regras";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}
const base = { versaoMudou: true, msDesdeUltimaDigitacao: 10 * 60_000, temJanelaAberta: false };

console.log("atualização automática:");
igual(decidirAtualizacao({ ...base, versaoMudou: false, motivo: "voltou" }), "nada", "sem versão nova: nada");
igual(decidirAtualizacao({ ...base, motivo: "voltou" }), "recarregar", "02/12/2026: voltou para o app — atualiza (antes só depois de 1 min fora)");
igual(decidirAtualizacao({ ...base, motivo: "trocou-de-tela" }), "recarregar", "trocou de tela — já abre na versão nova");
igual(decidirAtualizacao({ ...base, motivo: "relogio" }), "recarregar", "app parado na frente — atualiza sozinho");
igual(decidirAtualizacao({ ...base, motivo: "abriu" }), "recarregar", "abriu agora e está parado — atualiza");
igual(decidirAtualizacao({ ...base, motivo: "relogio", msDesdeUltimaDigitacao: 30_000 }), "faixa", "digitando — não perde o que escreveu");
igual(decidirAtualizacao({ ...base, motivo: "relogio", temJanelaAberta: true }), "faixa", "janela aberta (formulário) — espera");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
