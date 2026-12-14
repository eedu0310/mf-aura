"use client";

/**
 * Um cliente da lista "Follow-ups Pendentes" do Meu Dia, com os botões que
 * dizem à AURA o que ele é (14/12/2026, pedido do gestor):
 *   - Já atendi: conta como contato e sai da cobrança de hoje;
 *   - Lead frio: não interessa, a AURA não cobra mais;
 *   - Pós-venda: é cliente da casa, sai da fila de leads e das cobranças.
 */
import { useState } from "react";
import Link from "next/link";
import { CheckCheck, HeartHandshake, Snowflake } from "lucide-react";
import type { Relacionamento } from "@/lib/types";
import { decidirLead } from "@/lib/leads/decidir-lead";
import type { DecisaoDoLead } from "@/lib/leads/decisao-regras";
import { avisar, confirmar } from "@/lib/dialogo";

const BOTOES: { decisao: DecisaoDoLead; texto: string; icone: typeof CheckCheck; dica: string }[] = [
  { decisao: "atendido", texto: "Já atendi", icone: CheckCheck, dica: "Já falei com ele (celular, ligação ou loja)" },
  { decisao: "lead_frio", texto: "Lead frio", icone: Snowflake, dica: "Não interessa: a AURA para de cobrar" },
  { decisao: "pos_venda", texto: "Pós-venda", icone: HeartHandshake, dica: "Já é cliente: vai para o pós-venda" },
];

export function FollowupItem({
  relacionamento,
  vencido,
  dias,
  onDecidido,
}: {
  relacionamento: Relacionamento;
  vencido: boolean;
  dias: number | null;
  onDecidido: (id: string) => void;
}) {
  const [salvando, setSalvando] = useState<DecisaoDoLead | null>(null);

  async function decidir(decisao: DecisaoDoLead) {
    if (salvando) return;
    if (decisao !== "atendido") {
      const pergunta =
        decisao === "lead_frio"
          ? `Marcar ${relacionamento.nome} como lead frio? A AURA para de cobrar este contato e o negócio aberto vai para Leads frios.`
          : `Marcar ${relacionamento.nome} como pós-venda? Sai da fila de leads e das cobranças, e o negócio aberto vai para Pós-venda.`;
      if (!(await confirmar(pergunta))) return;
    }
    setSalvando(decisao);
    try {
      avisar(await decidirLead(decisao, { relacionamentoId: relacionamento.id }), "sucesso");
      onDecidido(relacionamento.id);
    } catch (e: any) {
      avisar(e?.message ?? "Não consegui salvar. Tente de novo.", "erro");
    } finally {
      setSalvando(null);
    }
  }

  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <Link href={`/relacionamentos?id=${encodeURIComponent(relacionamento.id)}`} className="flex items-center justify-between gap-2 hover:opacity-70">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-aura-graphite">{relacionamento.nome}</p>
          <p className="text-xs text-aura-graphite-soft">{relacionamento.categoria}</p>
        </div>
        <span className={`shrink-0 text-xs font-medium ${vencido ? "text-aura-danger" : "text-aura-warning"}`}>
          {vencido ? "Follow-up vencido" : `Esfriando · ${dias ?? 15} dias`}
        </span>
      </Link>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {BOTOES.map(({ decisao, texto, icone: Icone, dica }) => (
          <button
            key={decisao}
            type="button"
            title={dica}
            disabled={salvando !== null}
            onClick={() => decidir(decisao)}
            className="inline-flex items-center gap-1 rounded-full border border-aura-mist px-2.5 py-1 text-xs text-aura-graphite-soft transition hover:bg-aura-sunken hover:text-aura-graphite disabled:opacity-50"
          >
            <Icone className="h-3.5 w-3.5" />
            {salvando === decisao ? "Salvando..." : texto}
          </button>
        ))}
      </div>
    </li>
  );
}
