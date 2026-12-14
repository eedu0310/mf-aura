/**
 * POST /api/leads/decisao — o vendedor diz o que é este lead:
 *   { decisao: "atendido" | "lead_frio" | "pos_venda", relacionamentoId?, leadId?, chat? }
 * Vale para a fila de leads, a conversa do WhatsApp, o cadastro e o funil
 * (src/lib/leads/decisao.ts). Não manda nada para o cliente.
 */
import { NextResponse } from "next/server";
import { administra, getEmpresaAutenticada, vejoTodasAsLojas } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { acharAlvo, aplicarDecisao } from "@/lib/leads/decisao";
import { TEXTO_DA_DECISAO, ehDecisao } from "@/lib/leads/decisao-regras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);

export async function POST(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  if (!auth) return NextResponse.json({ erro: "Usuário não autenticado." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (!ehDecisao(body?.decisao)) return NextResponse.json({ erro: "Escolha: já atendi, lead frio ou pós-venda." }, { status: 400 });

  const alvo = { relacionamentoId: texto(body.relacionamentoId), leadId: texto(body.leadId), chatJid: texto(body.chat) };
  if (!alvo.relacionamentoId && !alvo.leadId && !alvo.chatJid) {
    return NextResponse.json({ erro: "Diga qual cliente." }, { status: 400 });
  }
  const sb = getSupabaseServiceClient();
  if (!sb) return NextResponse.json({ erro: "Banco não configurado." }, { status: 500 });

  const achado = await acharAlvo(sb, auth.userId, alvo);
  // Conversa do próprio WhatsApp sem cliente ligado: é dele, na loja dele.
  const empresa = achado.empresa ?? (alvo.chatJid ? auth.empresa : null);
  const dono = achado.dono ?? (alvo.chatJid && !achado.rel ? auth.userId : null);
  if (!empresa) return NextResponse.json({ erro: "Cliente não encontrado." }, { status: 404 });

  const podeComoDono = dono === auth.userId;
  const podeComoGestor = administra(auth) && (vejoTodasAsLojas(auth) || empresa === auth.empresa);
  if (!podeComoDono && !podeComoGestor) {
    return NextResponse.json({ erro: "Este cliente não é da sua carteira." }, { status: 403 });
  }

  const resultado = await aplicarDecisao(sb, {
    decisao: body.decisao,
    userId: auth.userId,
    alvo,
    rel: achado.rel,
    telefone: achado.telefone,
    empresa,
  });
  return NextResponse.json({ ok: true, mensagem: TEXTO_DA_DECISAO[body.decisao as keyof typeof TEXTO_DA_DECISAO].feito, ...resultado });
}
