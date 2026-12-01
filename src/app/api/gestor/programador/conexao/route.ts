import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { conferirAcesso } from "@/lib/programador/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { token } — grava o token do GitHub do Agente Programador (só gestor
 * mestre). Confere antes se ele enxerga o repositório. O token nunca volta
 * na resposta.
 */
export async function POST(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  if (!auth?.gestorMestre || !auth.gestorAprovado) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });
  const corpo = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = String(corpo?.token ?? "").trim();
  if (!/^(github_pat_|ghp_)[\w]{20,}$/.test(token)) {
    return NextResponse.json({ erro: "Token inválido (começa com github_pat_)." }, { status: 400 });
  }
  const acesso = await conferirAcesso(token);
  if (!acesso.ok) return NextResponse.json({ erro: `O GitHub não aceitou o token: ${acesso.erro ?? ""}` }, { status: 400 });
  const sb = getSupabaseServiceClient();
  if (!sb) return NextResponse.json({ erro: "Banco indisponível." }, { status: 500 });
  const { error } = await sb
    .from("aura_segredos")
    .upsert({ nome: "github_token", valor: token, atualizado_por: auth.userId, atualizado_em: new Date().toISOString() });
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, roteiroNoMain: acesso.roteiro });
}
