import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { conferirAcesso } from "@/lib/programador/github";
import { cifrar, segredoDoServidor } from "@/lib/programador/cofre";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { token } — grava o token do GitHub do Agente Programador (só gestor
 * mestre). Confere antes se ele enxerga o repositório. Vai CIFRADO para o
 * banco (cofre.ts) e nunca volta na resposta.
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
  const segredo = segredoDoServidor();
  if (!sb || !segredo) return NextResponse.json({ erro: "Banco ou chave do servidor indisponível." }, { status: 500 });
  const { error } = await sb
    .from("aura_segredos")
    .upsert({ nome: "github_token", valor: cifrar(token, segredo), atualizado_por: auth.userId, atualizado_em: new Date().toISOString() });
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  // Troca de token é coisa séria: todos os gestores mestres ficam sabendo (se
  // não foi um de vocês, alguém entrou numa conta de mestre).
  const { data: quem } = await sb.from("profiles").select("nome").eq("id", auth.userId).maybeSingle();
  const { data: mestres } = await sb
    .from("profiles")
    .select("id")
    .eq("gestor_mestre", true)
    .eq("gestor_aprovado", true)
    .eq("ativo", true)
    .is("excluido_em", null);
  if (mestres?.length) {
    await sb.from("notificacoes").insert(
      mestres.map((m) => ({
        vendedor_id: m.id,
        titulo: "🔐 Token do GitHub do Agente Programador foi trocado",
        mensagem: `Trocado por ${quem?.nome ?? "um gestor mestre"} em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Se não foi você nem outro gestor, revogue o token no GitHub agora.`,
        tipo: "alerta",
        acao_url: "/gestor?aba=programador",
      })),
    );
  }
  return NextResponse.json({ ok: true, roteiroNoMain: acesso.roteiro });
}
