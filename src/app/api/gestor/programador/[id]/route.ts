import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { decidirPedido } from "@/lib/programador/servico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { acao: "aprovar" | "recusar" | "desfazer" } — só gestor mestre. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await getEmpresaAutenticada(request);
  if (!auth?.gestorMestre || !auth.gestorAprovado) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  const corpo = (await request.json().catch(() => null)) as { acao?: string } | null;
  const acao = corpo?.acao;
  if (acao !== "aprovar" && acao !== "recusar" && acao !== "desfazer") {
    return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
  }
  const sb = getSupabaseServiceClient();
  if (!sb) return NextResponse.json({ erro: "Banco indisponível." }, { status: 500 });
  try {
    const r = await decidirPedido(sb, id, acao, auth.userId);
    if ("erro" in r) return NextResponse.json({ erro: r.erro }, { status: 400 });
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
