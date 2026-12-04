import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { conectarIphone, desconectarIphone, ErroDoCalendario, eventosDoIphone } from "@/lib/calendario/iphone";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Os compromissos do iPhone de quem está logado. Ninguém mais vê, nem o gestor. */
async function responder(fazer: (userId: string) => Promise<object>) {
  const auth = await getEmpresaAutenticada();
  if (!auth) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  try {
    return NextResponse.json(await fazer(auth.userId));
  } catch (e) {
    if (e instanceof ErroDoCalendario) return NextResponse.json({ erro: e.message, conectado: true }, { status: 422 });
    console.error("[calendario-iphone]", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: "Não consegui ler o calendário do iPhone agora." }, { status: 502 });
  }
}

export async function GET() {
  return responder((id) => eventosDoIphone(id));
}

export async function POST(request: Request) {
  const corpo = (await request.json().catch(() => null)) as { link?: unknown } | null;
  return responder(async (id) => ({ conectado: true, eventos: await conectarIphone(id, String(corpo?.link ?? "")) }));
}

export async function DELETE() {
  return responder(async (id) => {
    await desconectarIphone(id);
    return { conectado: false, eventos: [] };
  });
}
