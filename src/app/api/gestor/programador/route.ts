import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { conferirAcesso, REPOSITORIO, tokenDoGithub } from "@/lib/programador/github";
import { avancarPedidos, criarPedido } from "@/lib/programador/servico";
import { LIMITE_LEVE, PEDIDOS_POR_DIA, PUBLICACOES_AUTOMATICAS_POR_DIA } from "@/lib/programador/regras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Gestor › Agente Programador (só gestor mestre).
 * GET  → a conexão com o GitHub e os últimos pedidos.
 * POST { titulo?, pedido } → novo pedido; já manda para o GitHub se a fila estiver livre.
 */
async function mestre(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  return auth?.gestorMestre && auth.gestorAprovado ? auth : null;
}

export async function GET(request: Request) {
  if (!(await mestre(request))) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });
  const sb = getSupabaseServiceClient();
  if (!sb) return NextResponse.json({ erro: "Banco indisponível." }, { status: 500 });

  const token = await tokenDoGithub(sb);
  const conexao = token ? await conferirAcesso(token) : { ok: false, roteiro: false, erro: undefined };
  const { data: pedidos, error } = await sb
    .from("aura_correcoes")
    .select(
      "id, origem, titulo, pedido, status, gravidade, motivos, arquivos, linhas, resumo, pr_numero, pr_url, rodada_url, erro, criado_em, publicado_em, decidido_em, pedido_por, aprovado_por",
    )
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  const ids = [...new Set((pedidos ?? []).flatMap((p) => [p.pedido_por, p.aprovado_por]).filter(Boolean))] as string[];
  const { data: pessoas } = ids.length ? await sb.from("profiles").select("id, nome").in("id", ids) : { data: [] };
  const nome = new Map((pessoas ?? []).map((p) => [String(p.id), String(p.nome ?? "")]));

  return NextResponse.json({
    repositorio: REPOSITORIO,
    conectado: !!token && conexao.ok,
    temToken: !!token,
    roteiroNoMain: conexao.roteiro,
    erroConexao: conexao.erro ?? null,
    limites: { leve: LIMITE_LEVE, automaticasPorDia: PUBLICACOES_AUTOMATICAS_POR_DIA, pedidosPorDia: PEDIDOS_POR_DIA },
    pedidos: (pedidos ?? []).map((p) => ({
      ...p,
      pedidoPorNome: p.pedido_por ? nome.get(String(p.pedido_por)) ?? null : null,
      aprovadoPorNome: p.aprovado_por ? nome.get(String(p.aprovado_por)) ?? null : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await mestre(request);
  if (!auth) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });
  const sb = getSupabaseServiceClient();
  if (!sb) return NextResponse.json({ erro: "Banco indisponível." }, { status: 500 });
  const corpo = (await request.json().catch(() => null)) as { titulo?: string; pedido?: string } | null;
  const pedido = String(corpo?.pedido ?? "").trim();
  const titulo = String(corpo?.titulo ?? "").trim() || pedido.split("\n")[0].slice(0, 80);
  const r = await criarPedido(sb, { origem: "gestor", pedidoPor: auth.userId, titulo, pedido });
  if ("erro" in r) return NextResponse.json({ erro: r.erro }, { status: 400 });
  // Já tenta mandar para o GitHub (sem esperar a rodada de 10 min do agente).
  await avancarPedidos(sb, new Date()).catch((e) => console.error("[programador] envio na hora:", e));
  return NextResponse.json({ ok: true, id: r.id });
}
