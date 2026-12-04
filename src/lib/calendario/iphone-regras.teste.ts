import { lerCalendario, linkDoIcloud } from "./iphone-regras";

let falhas = 0;
function igual(a: unknown, b: unknown, oque: string) {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  falhas += 1;
  console.error(`✗ ${oque}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);
}

// ---- link ----
igual(linkDoIcloud(" webcal://p62-caldav.icloud.com/published/2/ABC "), "https://p62-caldav.icloud.com/published/2/ABC", "webcal do iPhone");
for (const ruim of [
  "http://p62-caldav.icloud.com/published/2/A",
  "https://127.0.0.1/published/2/A",
  "https://icloud.com.malvado.com/published/2/A",
  "https://malvadoicloud.com/published/2/A",
  "https://p62-caldav.icloud.com:8443/published/2/A",
  "https://x@p62-caldav.icloud.com/published/2/A",
  "https://www.icloud.com/calendar",
  "oi",
  "",
  null,
]) igual(linkDoIcloud(ruim), null, `recusa ${ruim}`);

// ---- eventos ----
const ics = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Apple Inc.//iOS//PT
BEGIN:VTIMEZONE
TZID:America/Sao_Paulo
BEGIN:STANDARD
DTSTART:20190217T000000
TZOFFSETFROM:-0200
TZOFFSETTO:-0300
TZNAME:GMT-3
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:simples
DTSTART;TZID=America/Sao_Paulo:20261204T143000
DTEND;TZID=America/Sao_Paulo:20261204T153000
SUMMARY:Dentista
LOCATION:Centro
END:VEVENT
BEGIN:VEVENT
UID:utc
DTSTART:20261205T010000Z
DTEND:20261205T030000Z
SUMMARY:Jantar
END:VEVENT
BEGIN:VEVENT
UID:solto
DTSTART:20261206T090000
DTEND:20261206T100000
SUMMARY:Sem fuso
END:VEVENT
BEGIN:VEVENT
UID:feira
DTSTART;VALUE=DATE:20261210
DTEND;VALUE=DATE:20261213
SUMMARY:Feira
END:VEVENT
BEGIN:VEVENT
UID:semanal
DTSTART;TZID=America/Sao_Paulo:20261102T080000
DTEND;TZID=America/Sao_Paulo:20261102T090000
RRULE:FREQ=WEEKLY
EXDATE;TZID=America/Sao_Paulo:20261214T080000
SUMMARY:Academia
END:VEVENT
BEGIN:VEVENT
UID:semanal
RECURRENCE-ID;TZID=America/Sao_Paulo:20261207T080000
DTSTART;TZID=America/Sao_Paulo:20261208T100000
DTEND;TZID=America/Sao_Paulo:20261208T110000
SUMMARY:Academia (mudou)
END:VEVENT
BEGIN:VEVENT
UID:outro
DTSTART;TZID=America/Sao_Paulo:20261101T070000
DTEND;TZID=America/Sao_Paulo:20261101T073000
RRULE:FREQ=MONTHLY
SUMMARY:Conta
END:VEVENT
BEGIN:VEVENT
UID:cancelado
DTSTART:20261204T120000Z
STATUS:CANCELLED
SUMMARY:Nada
END:VEVENT
BEGIN:VEVENT
UID:compromisso-1@aura
DTSTART:20261204T120000Z
SUMMARY:Do AURA
END:VEVENT
BEGIN:VEVENT
UID:maluco
DTSTART:19000101T000000Z
RRULE:FREQ=SECONDLY
SUMMARY:Trava
END:VEVENT
END:VCALENDAR`.replace(/\n/g, "\r\n");

const t0 = Date.now();
const todos = lerCalendario(ics, "2026-12-01", "2026-12-31");
igual(Date.now() - t0 < 3000, true, "repetição maluca não trava");

const no = (dia: string) => todos.filter((e) => e.diaInicio <= dia && e.diaFim >= dia).map((e) => `${e.hora ?? "dia todo"} ${e.titulo}`);
igual(no("2026-12-04"), ["14:30 Dentista", "22:00 Jantar"], "dia 4: fuso, sem cancelado, sem o que é do AURA");
igual(no("2026-12-05"), [], "jantar que acaba à meia-noite não vai para o dia 5");
igual(no("2026-12-06"), ["09:00 Sem fuso"], "hora sem fuso é de Brasília");
igual(no("2026-12-07"), [], "academia do dia 7 foi mudada");
igual(no("2026-12-08"), ["10:00 Academia (mudou)"], "e aparece no dia 8");
igual(no("2026-12-12"), ["dia todo Feira"], "último dia da feira");
igual(no("2026-12-13"), [], "fim do dia inteiro é exclusivo");
igual(no("2026-12-14"), [], "repetição apagada não aparece");
igual(no("2026-12-21"), ["08:00 Academia"], "a repetição segue");
igual(no("2026-12-01"), ["07:00 Conta"], "exceção de um evento não vaza para outro");
igual(todos.find((e) => e.titulo === "Dentista")?.horaFim, "15:30", "hora do fim");

if (falhas) process.exit(1);
console.log("calendario iphone: ok");
