/**
 * Regras do Guardião do WhatsApp (src/lib/whatsapp/guardiao-regras.ts).
 * Rodar: node --experimental-strip-types --no-warnings --import <reg.mjs> src/lib/whatsapp/guardiao-regras.teste.ts
 */
import {
  avaliarSaude,
  equipeMuda,
  horarioComercial,
  quedaGeral,
  versaoMudou,
  INTERVALO_REABRIR_MS,
  type SessaoVista,
} from "./guardiao-regras";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que} (deu ${JSON.stringify(a)}, esperava ${JSON.stringify(b)})`);
  }
}

const base: SessaoVista = {
  userId: "x",
  status: "connected",
  error: null,
  manualStop: false,
  temLoginSalvo: true,
  conectandoHaSegundos: null,
  ultimoEventoHaMin: 5,
  fechamentos15min: 0,
  ultimoCodigo: null,
};
const s = (userId: string, p: Partial<SessaoVista>): SessaoVista => ({ ...base, userId, ...p });

console.log("Guardião do WhatsApp:");

// A noite de 30/11/2026: todas em "conectando", fechando com 405.
const noite = ["a", "b", "c", "d"].map((id) =>
  s(id, { status: "connecting", conectandoHaSegundos: 2, fechamentos15min: 180, ultimoCodigo: 405 }),
);
const sn = avaliarSaude(noite);
igual(sn.caidas.length, 4, "30/11: as quatro fora do ar");
igual(quedaGeral(sn), true, "30/11: é queda geral");
igual(sn.recusaDeVersao, true, "30/11: percebe a recusa de versão (405)");
igual(sn.emEspera.length, 4, "30/11: tentando demais, segura antes de insistir");
igual(sn.paraReabrir.length, 0, "30/11: não martela o WhatsApp");

// Travada em conectando há 4 minutos, sem muitas tentativas: religa.
const travada = avaliarSaude([s("a", { status: "connecting", conectandoHaSegundos: 240 }), s("b", {})]);
igual(travada.paraReabrir, ["a"], "travada há 4 min: religa");
igual(quedaGeral(travada), false, "uma fora de duas não é queda geral");

// Acabou de começar a conectar: espera.
igual(avaliarSaude([s("a", { status: "connecting", conectandoHaSegundos: 20 })]).paraReabrir, [], "conectando há 20 s: espera");

// Religou há pouco: não religa de novo antes de 5 min.
const agora = Date.now();
const recente = new Map([["a", agora - 60_000]]);
igual(avaliarSaude([s("a", { status: "disconnected" })], recente, agora).paraReabrir, [], "religou há 1 min: espera");
const antiga = new Map([["a", agora - INTERVALO_REABRIR_MS - 1]]);
igual(avaliarSaude([s("a", { status: "disconnected" })], antiga, agora).paraReabrir, ["a"], "religou há mais de 5 min: tenta de novo");

// Precisa de QR: não adianta religar; o vendedor resolve.
const qr = avaliarSaude([s("a", { status: "disconnected", error: 'Use "Parear de novo" para apagar a conexão antiga' })]);
igual(qr.precisamDeQr, ["a"], "pede QR: vai para o vendedor");
igual(qr.paraReabrir, [], "pede QR: o Guardião não religa");

// Quem o vendedor desligou de propósito ou não tem login salvo fica de fora.
const fora = avaliarSaude([s("a", { status: "disconnected", manualStop: true }), s("b", { status: "disconnected", temLoginSalvo: false })]);
igual(fora.vigiadas.length, 0, "desligado de propósito e sem login: não vigia");

// Queda geral precisa de pelo menos duas e 30%.
igual(quedaGeral(avaliarSaude([s("a", { status: "disconnected" }), ...["b", "c", "d", "e", "f", "g", "h"].map((id) => s(id, {}))])), false, "1 de 8 fora: não é geral");
igual(quedaGeral(avaliarSaude([s("a", { status: "disconnected" }), s("b", { status: "disconnected" }), s("c", {}), s("d", {})])), true, "2 de 4 fora: é geral");

// Conexão muda: só em horário comercial, todas quietas, três ou mais.
const terca10h = new Date("2026-12-01T13:00:00Z"); // 10h em São Paulo
const domingo = new Date("2026-11-29T13:00:00Z");
const quietas = ["a", "b", "c"].map((id) => s(id, { ultimoEventoHaMin: 90 }));
igual(horarioComercial(terca10h), true, "terça 10h é horário comercial");
igual(horarioComercial(domingo), false, "domingo não é");
igual(equipeMuda(quietas, terca10h), true, "três conectadas quietas há 90 min em horário comercial: muda");
igual(equipeMuda(quietas, domingo), false, "no domingo, quieto é normal");
igual(equipeMuda([...quietas.slice(0, 2), s("c", { ultimoEventoHaMin: 3 })], terca10h), false, "uma recebendo: não está muda");
igual(equipeMuda(quietas.slice(0, 2), terca10h), false, "só duas conectadas: não conclui nada");

// Versão.
igual(versaoMudou([2, 3000, 1043857760], [2, 3000, 1056670190]), true, "versão nova do WhatsApp Web");
igual(versaoMudou([2, 3000, 1056670190], [2, 3000, 1056670190]), false, "mesma versão");
igual(versaoMudou(null, [2, 3000, 1]), false, "primeira leitura não é mudança");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
