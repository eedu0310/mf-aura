import { cifrar, decifrar, segredoDoServidor } from "../programador/cofre";
import { getSupabaseServiceClient } from "../supabase/service";
import { lerCalendario, linkDoIcloud, type EventoDoIphone } from "./iphone-regras";

/** Lê o calendário público do iCloud de cada pessoa. Os eventos não vão para o banco. */

const MAX_BYTES = 5 * 1024 * 1024;
const GUARDA_MS = 5 * 60_000;

/** Erro que a pessoa pode resolver: o texto vai para a tela. */
export class ErroDoCalendario extends Error {}

const guardados = new Map<string, { em: number; eventos: EventoDoIphone[] }>();

async function baixar(link: string): Promise<string> {
  let url = link;
  for (let salto = 0; salto < 4; salto += 1) {
    const res = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (res.status >= 300 && res.status < 400) {
      // O destino passa pela mesma trava do link colado.
      const proximo = linkDoIcloud(new URL(res.headers.get("location") ?? "", url).href);
      if (!proximo) break;
      url = proximo;
      continue;
    }
    // O iCloud responde 400 para link que não existe.
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      throw new ErroDoCalendario("O iCloud não achou esse calendário. Confira se o “Calendário Público” está ligado no iPhone e cole o link de novo.");
    }
    if (!res.ok || !res.body) break;
    const pedacos: Uint8Array[] = [];
    let total = 0;
    for await (const p of res.body as unknown as AsyncIterable<Uint8Array>) {
      total += p.byteLength;
      if (total > MAX_BYTES) throw new ErroDoCalendario("Esse calendário é grande demais. Use um calendário só de trabalho.");
      pedacos.push(p);
    }
    const texto = Buffer.concat(pedacos).toString("utf8");
    if (!texto.includes("BEGIN:VCALENDAR")) break;
    return texto;
  }
  throw new ErroDoCalendario("O iCloud não respondeu com o calendário. Tente de novo em alguns minutos.");
}

async function buscarEventos(link: string): Promise<EventoDoIphone[]> {
  const texto = await baixar(link);
  const dia = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
  return lerCalendario(texto, dia(-60), dia(365));
}

function banco() {
  const sb = getSupabaseServiceClient();
  const segredo = segredoDoServidor();
  if (!sb || !segredo) throw new Error("Banco não configurado.");
  return { sb, segredo };
}

export async function eventosDoIphone(userId: string): Promise<{ conectado: boolean; eventos: EventoDoIphone[] }> {
  const { sb, segredo } = banco();
  const { data, error } = await sb.from("calendarios_pessoais").select("link_cifrado").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { conectado: false, eventos: [] };

  const guardado = guardados.get(userId);
  if (guardado && Date.now() - guardado.em < GUARDA_MS) return { conectado: true, eventos: guardado.eventos };

  const link = linkDoIcloud(decifrar(String(data.link_cifrado), segredo));
  if (!link) throw new ErroDoCalendario("Conecte o calendário do iPhone de novo.");
  const eventos = await buscarEventos(link);
  guardados.set(userId, { em: Date.now(), eventos });
  return { conectado: true, eventos };
}

export async function conectarIphone(userId: string, texto: string): Promise<EventoDoIphone[]> {
  const link = linkDoIcloud(texto);
  if (!link) throw new ErroDoCalendario("Esse não é um link de calendário público do iPhone. Ele contém “icloud.com/published”.");
  // Só guarda depois de conseguir ler: link errado aparece na hora.
  const eventos = await buscarEventos(link);
  const { sb, segredo } = banco();
  const { error } = await sb
    .from("calendarios_pessoais")
    .upsert({ user_id: userId, link_cifrado: cifrar(link, segredo), conectado_em: new Date().toISOString() });
  if (error) throw new Error(error.message);
  guardados.set(userId, { em: Date.now(), eventos });
  return eventos;
}

export async function desconectarIphone(userId: string): Promise<void> {
  const { sb } = banco();
  const { error } = await sb.from("calendarios_pessoais").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  guardados.delete(userId);
}
