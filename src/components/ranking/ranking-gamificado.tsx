"use client";

import { useEffect, useState } from "react";
import { Trophy, Medal, Zap } from "lucide-react";
import { CardHeader, EstadoVazio } from "@/components/ui";

export function RankingGamificado() {
  const [rankingGeral, setRankingGeral] = useState<Array<{ id: string; nome: string; faturamento: number; vendas: number; atividades: number; pontos: number }>>([]);

  useEffect(() => {
    fetch("/api/ranking/geral", { cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((dados) => setRankingGeral(dados?.ranking ?? []))
      .catch(() => setRankingGeral([]));
  }, []);

  // Só a nota do servidor. Antes, se ela falhasse, a tela inventava outra conta
  // (100 por venda, 10 por atividade) e o placar mudava sem explicação.
  const pontuacaoVendedoresExibida = rankingGeral.map((v) => ({
    id: v.id,
    valor: v.faturamento,
    vendas: v.vendas,
    atividades: v.atividades,
    pontos: v.pontos,
    nomeVendedor: v.nome,
  }));

  function getMedalha(posicao: number) {
    if (posicao === 1) return { icon: Trophy, cor: "text-aura-gold", bg: "bg-aura-gold/15" };
    if (posicao === 2) return { icon: Medal, cor: "text-aura-graphite-soft", bg: "bg-aura-sunken" };
    if (posicao === 3) return { icon: Medal, cor: "text-aura-gold-700", bg: "bg-aura-gold/10" };
    return { icon: Zap, cor: "text-aura-graphite-soft", bg: "bg-aura-sunken" };
  }

  function formatarMoeda(valor: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    }).format(valor);
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Top 3 Destaque */}
      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pontuacaoVendedoresExibida.slice(0, 3).map((v, idx) => {
          const medalha = getMedalha(idx + 1);
          const Icon = medalha.icon;
          return (
            <div
              key={v.id}
              className={`aura-card p-5 text-center ${
                idx === 0 ? "border-aura-gold/50" : ""
              }`}
            >
              <div className={`mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl ${medalha.bg}`}>
                <Icon size={20} className={medalha.cor} />
              </div>
              <p className="font-display text-2xl font-semibold tabular-nums text-aura-graphite">
                {idx + 1}º
              </p>
              <p className="mt-1 text-sm font-medium text-aura-graphite">{v.nomeVendedor}</p>
              <div className="mt-3 space-y-1 text-sm text-aura-graphite-soft">
                <p className="text-base font-semibold tabular-nums text-aura-petrol-600">{v.pontos.toLocaleString()} pontos</p>
                <p>{v.vendas} vendas • {v.atividades} atividades</p>
                <p className="text-xs">{formatarMoeda(v.valor)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ranking Completo */}
      <div className="aura-card p-5">
        <CardHeader titulo="Ranking Completo" icone={Trophy} />
        {pontuacaoVendedoresExibida.length > 0 ? (
          <div className="divide-y divide-aura-mist">
            {pontuacaoVendedoresExibida.map((v, idx) => {
              const medalha = getMedalha(idx + 1);
              const Icon = medalha.icon;
              return (
                <div
                  key={v.id}
                  className="flex min-w-0 items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${medalha.bg}`}>
                      <Icon size={15} className={medalha.cor} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-aura-graphite">{v.nomeVendedor}</p>
                      <p className="text-xs text-aura-graphite-soft">
                        {v.vendas} vendas • {v.atividades} atividades
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-base font-semibold tabular-nums text-aura-graphite">
                      {v.pontos.toLocaleString()}
                    </p>
                    <p className="text-xs text-aura-graphite-soft">pontos</p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EstadoVazio icone={Trophy} titulo="Ainda não há pontuação para mostrar neste mês." />
        )}
      </div>

      {/* Dicas de Pontuação */}
      <div className="rounded-xl border border-aura-mist bg-aura-sunken/50 p-5">
        <p className="mb-3 text-sm font-semibold text-aura-graphite">Como ganhar pontos:</p>
        <div className="space-y-2 text-sm text-aura-graphite-soft">
          <p>
            🎯 Os pontos são a <span className="font-medium text-aura-graphite">nota do mês, de 0 a 10</span>: a mesma das
            outras abas. Cada critério que o gestor definiu vale um peso, e cumprir a meta dele dá o peso inteiro.
          </p>
          <p>🔎 Veja em <span className="font-medium text-aura-graphite">Avançado</span> de onde veio cada ponto.</p>
        </div>
      </div>
    </div>
  );
}
