/**
 * Testes da regra do Analista de Marketing (sem banco).
 */
import { entraNoAlertaSemLead } from "./marketing";

let falhas = 0;
function ok(desc: string, real: unknown, esperado: unknown) {
  const bom = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bom) falhas++;
  console.log(`${bom ? "ok  " : "FALHA"} ${desc} -> ${JSON.stringify(real)}`);
}

// 11/12/2026: as campanhas criadas sozinhas por anúncio clicado não têm como
// ser "pausadas" pelo gestor — não podem encher o alerta de campanha sem lead.
ok("campanha cadastrada por gente entra", entraNoAlertaSemLead({ chave_externa: null }), true);
ok("campanha criada pelo anúncio do WhatsApp fica de fora", entraNoAlertaSemLead({ chave_externa: "meta:123" }), false);

if (falhas) process.exit(1);
