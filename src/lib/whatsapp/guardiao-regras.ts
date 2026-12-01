/**
 * REGRAS DO GUARDIÃO DO WHATSAPP (funções puras, com teste).
 *
 * Em 30/11/2026, às 21h, o WhatsApp passou a recusar (código 405) a versão
 * que a biblioteca anunciava e a equipe inteira ficou sem WhatsApp na AURA a
 * noite toda — e ninguém soube até de manhã. O Guardião (guardiao.ts) olha as
 * conexões a cada minuto e usa estas regras para decidir o que fazer.
 */

export interface SessaoVista {
  userId: string;
  status: string;
  error: string | null;
  manualStop: boolean;
  temLoginSalvo: boolean;
  conectandoHaSegundos: number | null;
  ultimoEventoHaMin: number | null;
  fechamentos15min: number;
  ultimoCodigo: number | null;
}

/** Quanto tempo em "conectando" já é travado. */
export const TRAVADA_APOS_S = 180;
/** Fechou isso tudo em 15 min: o WhatsApp está recusando — segurar as tentativas. */
export const FECHAMENTOS_EM_ESPERA = 25;
/** Não reabrir a mesma conexão mais de uma vez nesse intervalo. */
export const INTERVALO_REABRIR_MS = 5 * 60_000;
/** Todas as conectadas sem mensagem há isso, em horário comercial: conexão "muda". */
export const MUDA_APOS_MIN = 60;

export interface Saude {
  /** Conexões que deveriam estar ligadas (login salvo, não desligadas pelo vendedor). */
  vigiadas: string[];
  conectadas: string[];
  /** Fora do ar: travadas em "conectando", desconectadas ou esperando QR. */
  caidas: string[];
  /** Caídas que o Guardião pode tentar religar sozinho agora. */
  paraReabrir: string[];
  /** Caídas em que o WhatsApp está recusando muito: espera antes de insistir. */
  emEspera: string[];
  /** Precisam de QR novo: só o vendedor resolve (com o celular). */
  precisamDeQr: string[];
  /** Algum fechamento recente foi recusa de versão (405)? */
  recusaDeVersao: boolean;
}

export function precisaDeQr(s: SessaoVista): boolean {
  return s.status === "qr" || /Parear de novo|desconectado pelo celular/i.test(s.error ?? "");
}

export function avaliarSaude(
  sessoes: SessaoVista[],
  ultimaReabertura: Map<string, number> = new Map(),
  agora = Date.now(),
): Saude {
  const vigiadas = sessoes.filter((s) => s.temLoginSalvo && !s.manualStop);
  const conectadas = vigiadas.filter((s) => s.status === "connected");
  const caidas = vigiadas.filter((s) => s.status !== "connected");
  const precisamDeQr = caidas.filter(precisaDeQr);
  const emEspera = caidas.filter((s) => !precisaDeQr(s) && s.fechamentos15min >= FECHAMENTOS_EM_ESPERA);
  const paraReabrir = caidas.filter((s) => {
    if (precisaDeQr(s) || emEspera.includes(s)) return false;
    if (agora - (ultimaReabertura.get(s.userId) ?? 0) < INTERVALO_REABRIR_MS) return false;
    const travada = s.status === "connecting" && (s.conectandoHaSegundos ?? 0) >= TRAVADA_APOS_S;
    const parada = s.status === "disconnected";
    return travada || parada;
  });
  return {
    vigiadas: vigiadas.map((s) => s.userId),
    conectadas: conectadas.map((s) => s.userId),
    caidas: caidas.map((s) => s.userId),
    paraReabrir: paraReabrir.map((s) => s.userId),
    emEspera: emEspera.map((s) => s.userId),
    precisamDeQr: precisamDeQr.map((s) => s.userId),
    recusaDeVersao: vigiadas.some((s) => s.ultimoCodigo === 405 && s.fechamentos15min > 0),
  };
}

/** Queda geral: duas ou mais e pelo menos 30% das vigiadas fora do ar. */
export function quedaGeral(saude: Saude): boolean {
  const n = saude.vigiadas.length;
  const fora = saude.caidas.length - saude.precisamDeQr.length;
  return n > 0 && fora >= 2 && fora / n >= 0.3;
}

/** Horário comercial em São Paulo: segunda a sábado, 8h às 20h. */
export function horarioComercial(agora = new Date()): boolean {
  const sp = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const dia = sp.getDay();
  const hora = sp.getHours();
  return dia >= 1 && dia <= 6 && hora >= 8 && hora < 20;
}

/**
 * Conexão "muda": está ligada mas não chega mensagem nenhuma. Só vale quando
 * TODAS as conectadas (três ou mais) estão quietas há uma hora em horário
 * comercial — um vendedor sozinho pode simplesmente não ter conversa.
 */
export function equipeMuda(sessoes: SessaoVista[], agora = new Date()): boolean {
  if (!horarioComercial(agora)) return false;
  const conectadas = sessoes.filter((s) => s.status === "connected" && s.temLoginSalvo && !s.manualStop);
  if (conectadas.length < 3) return false;
  return conectadas.every((s) => s.ultimoEventoHaMin === null || s.ultimoEventoHaMin >= MUDA_APOS_MIN);
}

/** "2.3000.1056670190" → [2, 3000, 1056670190]; outra coisa → null. */
export function versaoMudou(anterior: number[] | null, atual: number[] | null): boolean {
  if (!anterior || !atual) return false;
  return anterior.join(".") !== atual.join(".");
}
