import { NextResponse } from "next/server";
import { getEmpresaAutenticada, mandaNaLoja } from "@/lib/auth-empresa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pedidos de avaliação do vendedor (ou de todo o grupo, para o gestor). */
export async function GET(request: Request) {
  const auth = await getEmpresaAutenticada();
  if (!auth) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const sp = new URL(request.url).searchParams;
  const sb = auth.supabase;

  let q = sb
    .from("pedidos_avaliacao")
    .select("id, venda_id, vendedor_id, empresa, cliente, telefone, token, canal, enviado_em, aberto_em, confirmado_em, criado_em")
    .order("criado_em", { ascending: false })
    .limit(100);

  if (sp.get("pendentes") === "1") q = q.is("enviado_em", null);
  if (!mandaNaLoja(auth)) q = q.eq("vendedor_id", auth.userId);

  const [{ data: pedidos, error }, { data: config }] = await Promise.all([
    q,
    sb.from("config_avaliacao").select("empresa, link_google, link_instagram, link_facebook, mensagem_padrao, mensagem_redes, dominio_link"),
  ]);

  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  return NextResponse.json({ pedidos: pedidos ?? [], config: config ?? [] });
}

/** Marca que o vendedor enviou o link, ou que o gestor confirmou a avaliação. */
export async function PATCH(request: Request) {
  const auth = await getEmpresaAutenticada();
  if (!auth) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const corpo = await request.json().catch(() => ({}));
  const id = String(corpo.id ?? "");
  if (!id) return NextResponse.json({ erro: "Informe o pedido." }, { status: 400 });

  const patch: Record<string, unknown> = {};
  const agora = new Date().toISOString();

  if (corpo.enviado) patch.enviado_em = agora;
  // A coluna aceita só o destino do link (google, instagram, facebook).
  // "whatsapp" (por onde foi mandado) derrubava o PATCH inteiro e o envio
  // nunca era gravado (revisão de 27/11/2026).
  if (["google", "instagram", "facebook"].includes(String(corpo.canal))) patch.canal = String(corpo.canal);
  if (corpo.confirmado !== undefined) {
    // Confirmar que o cliente avaliou de fato é decisão de gente: o Google
    // não avisa ninguém. Por isso fica com o gestor.
    if (!mandaNaLoja(auth)) {
      return NextResponse.json({ erro: "Só o gestor confirma a avaliação." }, { status: 403 });
    }
    patch.confirmado_em = corpo.confirmado ? agora : null;
    // Desfazer guarda QUEM desfez (com confirmado_em vazio): é a marca que
    // impede o rastreio da conversa de confirmar de novo sozinho.
    patch.confirmado_por = auth.userId;

    // As estrelas que o cliente deu, para o ranking separar boa de ruim
    // (16/12/2026). Ficam no pós-venda da venda, onde as notas já moravam.
    if (corpo.nota !== undefined) {
      const nota = corpo.confirmado && corpo.nota !== null ? Number(corpo.nota) : null;
      if (nota !== null && !(Number.isInteger(nota) && nota >= 1 && nota <= 5)) {
        return NextResponse.json({ erro: "A nota vai de 1 a 5 estrelas." }, { status: 400 });
      }
      const { data: pedido } = await auth.supabase.from("pedidos_avaliacao").select("venda_id").eq("id", id).maybeSingle();
      const { data: mudou, error: erroNota } = pedido?.venda_id
        ? await auth.supabase
            .from("pos_vendas")
            .update({ avaliou_loja: Boolean(corpo.confirmado), nota_avaliacao: nota, updated_at: agora })
            .eq("venda_id", pedido.venda_id)
            .select("id")
        : { data: [], error: null };
      if (erroNota) return NextResponse.json({ erro: erroNota.message }, { status: 500 });
      if (nota !== null && !mudou?.length) {
        return NextResponse.json({ erro: "Esta venda não tem ficha de pós-venda para guardar a nota." }, { status: 409 });
      }
    }
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({ erro: "Nada para atualizar." }, { status: 400 });
  }

  const { error } = await auth.supabase.from("pedidos_avaliacao").update(patch).eq("id", id);
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
