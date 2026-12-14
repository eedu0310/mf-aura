/**
 * Chamada do navegador para POST /api/leads/decisao (src/lib/leads/decisao.ts).
 * Devolve a mensagem para mostrar ao vendedor, ou lança o erro em português.
 */
import type { DecisaoDoLead } from "./decisao-regras";

export async function decidirLead(
  decisao: DecisaoDoLead,
  alvo: { relacionamentoId?: string | null; leadId?: string | null; chat?: string | null },
): Promise<string> {
  const r = await fetch("/api/leads/decisao", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decisao, ...alvo }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.erro ?? "Não consegui salvar. Tente de novo.");
  return String(j?.mensagem ?? "Pronto.");
}
