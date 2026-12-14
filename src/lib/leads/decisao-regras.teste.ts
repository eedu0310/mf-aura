/**
 * Testes da decisão do vendedor sobre o lead (sem banco).
 */
import {
  ETIQUETA_LEAD_FRIO, ETIQUETA_POS_VENDA, ehDecisao, etapaDestino, patchDaConversa, patchDoLead, patchDoRelacionamento, variantesDoTelefone,
} from "./decisao-regras";
import { followupVencido, esfriando, semCobranca } from "@/lib/relacionamento-atencao";

let falhas = 0;
function igual(real: unknown, esperado: unknown, oque: string) {
  const bom = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bom) falhas++;
  console.log(`${bom ? "ok  " : "FALHA"} ${oque} -> ${JSON.stringify(real)}${bom ? "" : ` (esperado ${JSON.stringify(esperado)})`}`);
}
const AGORA = "2026-12-14T15:00:00.000Z";

igual(ehDecisao("lead_frio"), true, "decisão válida");
igual(ehDecisao("apagar"), false, "decisão inventada é recusada");

igual(patchDoLead("atendido", "u1", AGORA).status, "respondido", "já atendi fecha o lead como respondido");
igual(patchDoLead("lead_frio", "u1", AGORA).status, "lead_frio", "lead frio sai da fila como lead frio");
igual(patchDoLead("pos_venda", "u1", AGORA).natureza, "cliente", "pós-venda tira da fila (não é lead)");

igual(patchDaConversa("atendido", "u1", AGORA).ignorado, undefined, "já atendi não esconde a conversa: mensagem nova volta a alertar");
igual(patchDaConversa("atendido", "u1", AGORA).precisa_resposta, false, "já atendi apaga o 'esperando resposta'");
igual(patchDaConversa("lead_frio", "u1", AGORA).ignorado, true, "lead frio para de alertar no WhatsApp");
igual(patchDaConversa("pos_venda", "u1", AGORA).natureza, "cliente", "pós-venda vira cliente na conversa");

const vencido = { tags: ["VIP"], proximoContatoEm: "2026-12-10T12:00:00Z" };
igual(patchDoRelacionamento("atendido", vencido, AGORA).proximo_contato_em, null, "já atendi apaga o próximo contato vencido");
igual("proximo_contato_em" in patchDoRelacionamento("atendido", { tags: [], proximoContatoEm: "2026-12-20T12:00:00Z" }, AGORA), false, "já atendi mantém o próximo contato marcado para frente");
igual(patchDoRelacionamento("lead_frio", vencido, AGORA).tags, ["VIP", ETIQUETA_LEAD_FRIO], "lead frio ganha a etiqueta e mantém as outras");
igual(patchDoRelacionamento("pos_venda", { tags: [ETIQUETA_LEAD_FRIO], proximoContatoEm: null }, AGORA).tags, [ETIQUETA_POS_VENDA], "pós-venda troca a etiqueta de lead frio");
igual(etapaDestino("lead_frio"), "lead_frio", "negócio vai para Leads frios");
igual(etapaDestino("pos_venda"), "posvenda", "negócio vai para Pós-venda");
igual(etapaDestino("atendido"), null, "já atendi não mexe no negócio");

igual(variantesDoTelefone("555481599736").sort(), ["5481599736", "54981599736", "555481599736", "5554981599736"].sort(), "telefone com e sem 55 e com e sem o 9");

// O Meu Dia e os agentes param de cobrar quem tem a etiqueta.
const agora = Date.parse(AGORA);
const antigo = { proximoContatoEm: "2026-12-01T12:00:00Z", ultimoContatoEm: "2026-11-01T12:00:00Z", criadoEm: "2026-10-01T12:00:00Z" };
igual([followupVencido(antigo, agora), esfriando(antigo, agora)], [true, true], "sem etiqueta: cobra");
igual([followupVencido({ ...antigo, tags: [ETIQUETA_LEAD_FRIO] }, agora), esfriando({ ...antigo, tags: [ETIQUETA_POS_VENDA] }, agora)], [false, false], "com etiqueta: não cobra");
igual(semCobranca({ tags: ["VIP"] }), false, "outra etiqueta não tira da cobrança");

if (falhas) process.exit(1);
