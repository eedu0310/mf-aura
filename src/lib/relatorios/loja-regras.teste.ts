/**
 * Testes da escolha de loja dos relatórios do gestor.
 */
import { lojaDoRelatorio, TODAS_AS_LOJAS } from "./loja-regras";

let falhas = 0;
function igual(real: unknown, esperado: unknown, oque: string) {
  const bom = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bom) falhas++;
  console.log(`${bom ? "ok  " : "FALHA"} ${oque} -> ${JSON.stringify(real)}`);
}

igual(lojaDoRelatorio({ mestre: true, lojaPropria: "MF International", pedida: null }), TODAS_AS_LOJAS, "mestre sem escolher vê as quatro");
igual(lojaDoRelatorio({ mestre: true, lojaPropria: "MF International", pedida: "LF Lareiras" }), "LF Lareiras", "mestre escolhe uma loja");
igual(lojaDoRelatorio({ mestre: true, lojaPropria: "MF International", pedida: "Loja inventada" }), TODAS_AS_LOJAS, "loja que não existe vira todas");
igual(lojaDoRelatorio({ mestre: false, lojaPropria: "A&G Aquecimento", pedida: "LF Lareiras" }), "A&G Aquecimento", "gestor de loja fica na dele, mesmo pedindo outra");
igual(lojaDoRelatorio({ mestre: false, lojaPropria: "A&G Aquecimento", pedida: TODAS_AS_LOJAS }), "A&G Aquecimento", "gestor de loja não vê todas");

if (falhas) process.exit(1);
