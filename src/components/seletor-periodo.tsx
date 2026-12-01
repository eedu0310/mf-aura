"use client";

import { CalendarRange } from "lucide-react";
import {
  ROTULO_ATALHO,
  periodoDoAtalho,
  periodoValido,
  type AtalhoPeriodo,
  type Periodo,
} from "@/lib/periodo";

/**
 * Escolha de período: atalhos (esta semana, este mês…) e "Personalizado",
 * com calendário de / até. Usado em Vendas e Relatórios.
 */
export function SeletorPeriodo({
  valor,
  aoMudar,
  atalhos = ["semana", "mes", "mes_passado", "30d", "ano", "tudo"],
}: {
  valor: Periodo;
  aoMudar: (p: Periodo) => void;
  atalhos?: AtalhoPeriodo[];
}) {
  const invalido = !periodoValido(valor);
  const escolher = (a: AtalhoPeriodo) => {
    if (a === "personalizado") {
      // Abre o calendário já com o período que estava valendo.
      aoMudar({ atalho: "personalizado", inicio: valor.inicio, fim: valor.fim });
    } else {
      aoMudar(periodoDoAtalho(a));
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Período">
        <CalendarRange size={15} className="mr-1 text-aura-graphite-soft" aria-hidden />
        {[...atalhos, "personalizado" as const].map((a) => {
          const ativo = valor.atalho === a;
          return (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={ativo}
              onClick={() => escolher(a)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                ativo
                  ? "border-aura-petrol-500 bg-aura-petrol-500/10 text-aura-petrol-700"
                  : "border-aura-mist text-aura-graphite-soft hover:text-aura-graphite"
              }`}
            >
              {ROTULO_ATALHO[a]}
            </button>
          );
        })}
      </div>
      {valor.atalho === "personalizado" && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-aura-graphite">
          <label className="flex items-center gap-1.5">
            De
            <input
              type="date"
              value={valor.inicio ?? ""}
              max={valor.fim ?? undefined}
              onChange={(e) => aoMudar({ ...valor, inicio: e.target.value || null })}
              className="aura-input !h-9 w-auto"
            />
          </label>
          <label className="flex items-center gap-1.5">
            até
            <input
              type="date"
              value={valor.fim ?? ""}
              min={valor.inicio ?? undefined}
              onChange={(e) => aoMudar({ ...valor, fim: e.target.value || null })}
              className="aura-input !h-9 w-auto"
            />
          </label>
          {invalido && <span className="text-xs text-aura-danger">A data inicial está depois da final.</span>}
        </div>
      )}
    </div>
  );
}
