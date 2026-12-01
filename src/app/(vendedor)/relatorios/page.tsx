"use client";

import { useEffect, useState } from "react";
import { CalendarRange, FileText, Loader2, Sparkles } from "lucide-react";
import { SeletorPeriodo } from "@/components/seletor-periodo";
import { periodoDoAtalho, periodoValido, textoDoPeriodo, type Periodo } from "@/lib/periodo";
import { useUserProfile } from "@/lib/user-profile-context";
import { listarRelatorios, type RelatorioPeriodico, type TipoRelatorio } from "@/lib/supabase/relatorios";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, EstadoVazio, PageContainer, PageHeader, Selo, classeBotao } from "@/components/ui";

const LABEL_TIPO: Record<TipoRelatorio, string> = {
  semanal_vendedor: "Seu relatório semanal",
  semanal_gestor: "Relatório semanal por loja",
  mensal_diretor: "Relatório mensal por loja",
};

/**
 * Relatório gerado para um período escolhido é gravado com o tipo semanal (do
 * vendedor ou da loja), mas não é "a semana": o título diz o que ele é.
 */
function tituloDo(r: RelatorioPeriodico): string {
  const dias = Math.round((Date.parse(r.periodoFim) - Date.parse(r.periodoInicio)) / 86_400_000);
  const domingo = new Date(r.periodoInicio + "T12:00:00Z").getUTCDay() === 0;
  if (r.tipo === "semanal_vendedor" && (dias > 6 || !domingo)) return "Seu relatório do período";
  if (r.tipo === "semanal_gestor" && (dias > 6 || !domingo)) return "Relatório do período por loja";
  return LABEL_TIPO[r.tipo];
}

/** O relatório cobre algum dia do período escolhido? */
function cruzaPeriodo(r: RelatorioPeriodico, p: Periodo): boolean {
  if (p.inicio && r.periodoFim < p.inicio) return false;
  if (p.fim && r.periodoInicio > p.fim) return false;
  return true;
}

function formatarPeriodo(inicio: string, fim: string) {
  const opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit" };
  return `${new Date(inicio + "T00:00:00").toLocaleDateString("pt-BR", opts)} – ${new Date(fim + "T00:00:00").toLocaleDateString("pt-BR", opts)}`;
}

export default function RelatoriosPage() {
  const { profile } = useUserProfile();
  const vejoTudo = profile.cargo === "Gestor";
  const [relatorios, setRelatorios] = useState<RelatorioPeriodico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState<TipoRelatorio | "periodo" | null>(null);
  // Período de/até (01/12/2026: "quero determinar de tal data até tal data").
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoDoAtalho("tudo"));
  const podeGerarPeriodo = !!periodo.inicio && !!periodo.fim && periodoValido(periodo);

  async function carregar() {
    const lista = await listarRelatorios();
    setRelatorios(lista);
    setCarregando(false);
  }

  useEffect(() => {
    carregar();
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const canal = supabase
      .channel("aura-relatorios-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "relatorios_periodicos" }, () => carregar())
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, []);

  async function gerar(tipo: TipoRelatorio, doPeriodo = false) {
    setGerando(doPeriodo ? "periodo" : tipo);
    try {
      const resp = await fetch("/api/relatorios/gerar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doPeriodo ? { tipo, inicio: periodo.inicio, fim: periodo.fim } : { tipo }),
      });
      const dados = await resp.json();
      if (!resp.ok) {
        alert(dados.erro ?? "Não consegui gerar o relatório.");
      } else {
        await carregar();
        if (dados.geradas) {
          const msg =
            dados.semDados && dados.semDados.length > 0
              ? `Relatório gerado para: ${dados.geradas.join(", ")}.\nSem dados suficientes: ${dados.semDados.join(", ")}.`
              : `Relatório gerado para todas as lojas: ${dados.geradas.join(", ")}.`;
          alert(msg);
        }
      }
    } catch {
      alert("Não consegui gerar o relatório. Tente novamente.");
    } finally {
      setGerando(null);
    }
  }

  const opcoesGeracao: TipoRelatorio[] = vejoTudo
    ? ["semanal_gestor", "mensal_diretor"]
    : ["semanal_vendedor"];

  return (
    <PageContainer largura="estreita">
      <PageHeader
        titulo="Relatórios"
        icone={FileText}
        descricao={
          <>
            Gerados automaticamente todo domingo (semanal) e todo dia 1 (mensal) — ou gere na hora.
            {vejoTudo && " Sempre um relatório separado para cada uma das 4 lojas."}
          </>
        }
      />

      <div className="flex flex-col gap-6">
      <Card>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-aura-graphite">
          <CalendarRange size={15} /> Período
        </p>
        <SeletorPeriodo valor={periodo} aoMudar={setPeriodo} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => gerar(vejoTudo ? "semanal_gestor" : "semanal_vendedor", true)}
            disabled={gerando !== null || !podeGerarPeriodo}
            className={classeBotao("primario")}
          >
            {gerando === "periodo" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {gerando === "periodo" ? "Gerando..." : "Gerar relatório deste período"}
          </button>
          <span className="text-xs text-aura-graphite-soft">
            {podeGerarPeriodo
              ? textoDoPeriodo(periodo)
              : "Escolha um período (ou de / até em Personalizado) para gerar. A lista abaixo mostra os relatórios do período."}
          </span>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {opcoesGeracao.map((tipo) => (
          <button
            key={tipo}
            type="button"
            onClick={() => gerar(tipo)}
            disabled={gerando !== null}
            className={classeBotao("primario")}
          >
            {gerando === tipo ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {gerando === tipo ? "Gerando..." : `Gerar ${LABEL_TIPO[tipo].toLowerCase()} agora`}
          </button>
        ))}
      </div>

      {carregando ? (
        <div className="flex justify-center py-16 text-aura-graphite-soft">
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : relatorios.filter((r) => cruzaPeriodo(r, periodo)).length === 0 ? (
        <EstadoVazio
          icone={FileText}
          titulo={relatorios.length ? "Nenhum relatório neste período. Gere um agora." : "Nenhum relatório ainda. Gere um agora ou espere o próximo domingo."}
          className="py-16"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {relatorios.filter((r) => cruzaPeriodo(r, periodo)).map((r) => (
            <Card key={r.id}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-aura-graphite">{tituloDo(r)}</p>
                <Selo className="shrink-0">{formatarPeriodo(r.periodoInicio, r.periodoFim)}</Selo>
              </div>
              {vejoTudo && <p className="mt-0.5 text-xs text-aura-graphite-soft">{r.empresa}</p>}
              <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-aura-graphite">
                {r.conteudo}
              </div>
            </Card>
          ))}
        </div>
      )}
      </div>
    </PageContainer>
  );
}
