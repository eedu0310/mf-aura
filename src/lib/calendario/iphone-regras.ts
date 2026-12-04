/**
 * Calendário do iPhone dentro da Agenda do AURA: regras puras.
 *
 * A pessoa deixa um calendário do iCloud público e cola o link aqui. O AURA só
 * LÊ; para o caminho contrário (AURA → iPhone) existe /api/agenda/[token].
 */
import ICAL from "ical.js";
import { diaEmSaoPaulo } from "../fuso";

export interface EventoDoIphone {
  id: string;
  titulo: string;
  local: string | null;
  /** YYYY-MM-DD; início e fim iguais quando cabe num dia só. */
  diaInicio: string;
  diaFim: string;
  /** "14:30"; null = dia inteiro. */
  hora: string | null;
  horaFim: string | null;
}

/**
 * Só link de calendário público do iCloud. O servidor vai buscar este endereço,
 * então aceitar qualquer um deixaria alguém usar o AURA para bater em outros
 * lugares (inclusive dentro da própria VPS).
 */
export function linkDoIcloud(texto: string | null | undefined): string | null {
  let url: URL;
  try {
    url = new URL(String(texto ?? "").trim().replace(/^webcals?:/i, "https:"));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (!url.hostname.endsWith(".icloud.com") || !url.pathname.startsWith("/published/")) return null;
  return url.href;
}

/**
 * Repetição maluca (a cada segundo, desde 1900) não pode travar o servidor, que
 * é o mesmo que segura o WhatsApp da equipe. Por evento e no calendário todo.
 */
const MAX_POR_EVENTO = 10_000;
const MAX_REPETICOES = 100_000;
const FREQUENCIAS = new Set(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const MAX_EVENTOS = 3_000;

/** Instante real. Hora "solta" (sem fuso) vale como hora de Brasília. */
function instante(t: ICAL.Time): number {
  if (t.zone && t.zone !== ICAL.Timezone.localTimezone) return t.toUnixTime() * 1000;
  return Date.UTC(t.year, t.month - 1, t.day, t.hour + 3, t.minute, t.second);
}

function horaSP(ms: number): string {
  return new Date(ms).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

function diaSolto(t: ICAL.Time, menosDias = 0): string {
  return new Date(Date.UTC(t.year, t.month - 1, t.day - menosDias)).toISOString().slice(0, 10);
}

/** Os eventos entre dois dias (YYYY-MM-DD, inclusive), com as repetições abertas. */
export function lerCalendario(ics: string, de: string, ate: string): EventoDoIphone[] {
  const raiz = new ICAL.Component(ICAL.parse(ics));
  const eventos: EventoDoIphone[] = [];
  let repeticoes = 0;
  // Folga para evento longo que começou antes da janela e ainda está valendo.
  const deComFolga = new Date(Date.parse(de) - 31 * 86_400_000).toISOString().slice(0, 10);

  function juntar(e: ICAL.Event, inicio: ICAL.Time, fim: ICAL.Time | null) {
    if (String(e.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") return;
    const base = {
      id: `${e.uid}-${inicio.toString()}`,
      titulo: e.summary || "Compromisso",
      local: e.location || null,
    };
    let item: EventoDoIphone;
    if (inicio.isDate) {
      const diaInicio = diaSolto(inicio);
      // No dia inteiro, o fim vem como o dia SEGUINTE ao último.
      const ultimo = fim ? diaSolto(fim, 1) : diaInicio;
      item = { ...base, diaInicio, diaFim: ultimo < diaInicio ? diaInicio : ultimo, hora: null, horaFim: null };
    } else {
      const a = instante(inicio);
      const b = Math.max(a, fim ? instante(fim) : a);
      item = {
        ...base,
        diaInicio: diaEmSaoPaulo(new Date(a)),
        // Termina à meia-noite: não conta como o dia seguinte.
        diaFim: diaEmSaoPaulo(new Date(Math.max(a, b - 1))),
        hora: horaSP(a),
        horaFim: b > a ? horaSP(b) : null,
      };
    }
    if (item.diaFim >= de && item.diaInicio <= ate && eventos.length < MAX_EVENTOS) eventos.push(item);
  }

  // Uma repetição mudada à mão vem como outro evento com o mesmo uid.
  const excecoes = new Map<string, ICAL.Component[]>();
  const principais: ICAL.Component[] = [];
  for (const c of raiz.getAllSubcomponents("vevent")) {
    const uid = String(c.getFirstPropertyValue("uid") ?? "");
    // O que saiu do próprio AURA já está na Agenda.
    if (uid.endsWith("@aura") || !c.hasProperty("dtstart")) continue;
    if (c.hasProperty("recurrence-id")) excecoes.set(uid, [...(excecoes.get(uid) ?? []), c]);
    else principais.push(c);
  }

  for (const c of principais) {
    try {
      const uid = String(c.getFirstPropertyValue("uid") ?? "");
      const e = new ICAL.Event(c, { exceptions: excecoes.get(uid) ?? [] } as never);
      if (!e.isRecurring()) {
        juntar(e, e.startDate, e.endDate);
        continue;
      }
      if (!Object.keys(e.getRecurrenceTypes()).every((f) => FREQUENCIAS.has(f))) continue;
      const it = e.iterator();
      let n = 0;
      for (let t = it.next(); t && n < MAX_POR_EVENTO && repeticoes < MAX_REPETICOES; t = it.next()) {
        n += 1;
        repeticoes += 1;
        const dia = diaSolto(t);
        if (dia > ate) break;
        if (dia < deComFolga) continue;
        const d = e.getOccurrenceDetails(t);
        juntar(d.item, d.startDate, d.endDate);
      }
    } catch {
      // Um evento estragado não derruba o calendário inteiro.
    }
  }

  return eventos.sort(
    (a, b) => a.diaInicio.localeCompare(b.diaInicio) || (a.hora ?? "").localeCompare(b.hora ?? ""),
  );
}
