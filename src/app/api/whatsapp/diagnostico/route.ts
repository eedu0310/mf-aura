import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { lerDiagnostico, resumoDasSessoes } from "@/lib/whatsapp/live-manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Diagnóstico da conexão do WhatsApp, só leitura.
 *
 * GET              → as últimas linhas da conexão de quem pediu.
 * GET ?todos=1     → (gestor mestre) todas as linhas e o retrato de todas as
 *                    sessões em memória (status, há quanto tempo conectando,
 *                    erro), com o nome de cada vendedor.
 */
export async function GET(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  if (!auth) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const url = new URL(request.url);
  const limite = Number(url.searchParams.get("linhas")) || 120;

  if (url.searchParams.get("todos") === "1") {
    if (!auth.gestorMestre) return NextResponse.json({ erro: "Só o gestor mestre vê todas as conexões." }, { status: 403 });
    const sessoes = resumoDasSessoes();
    const { data: perfis } = await auth.supabase
      .from("profiles")
      .select("id, nome, empresa")
      .in("id", sessoes.map((s) => s.userId));
    const nome = new Map((perfis ?? []).map((p) => [p.id as string, `${p.nome} (${p.empresa})`]));
    let linhas = lerDiagnostico(null, limite);
    for (const [id, n] of nome) linhas = linhas.map((l) => l.split(`[${id}]`).join(`[${n}]`));
    return NextResponse.json({
      sessoes: sessoes.map((s) => ({ ...s, nome: nome.get(s.userId) ?? s.userId })),
      linhas,
    });
  }

  return NextResponse.json({ linhas: lerDiagnostico(auth.userId, limite) });
}
