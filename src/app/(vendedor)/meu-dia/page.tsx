"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Filter, AlertCircle, Activity, Calendar, ListChecks, ArrowRight, CheckCircle2, Sun } from "lucide-react";

import { PanelCard } from "@/components/panel-card";
import { Card, CardHeader, PageContainer, PageHeader, classeBotao } from "@/components/ui";
import { MetaDoMesCard } from "@/components/meu-dia/meta-do-mes-card";
import { MetasVendedorModal } from "@/components/gestor/metas-vendedor-modal";
import { DnaScoreCard } from "@/components/meu-dia/dna-score-card";
import { RankingMiniCard } from "@/components/meu-dia/ranking-mini-card";
import { ConquistasCard } from "@/components/meu-dia/conquistas-card";
import { PopupMotivacional } from "@/components/popups/popup-motivacional";
import { TarefasInteligentes } from "@/components/tarefas/tarefas-inteligentes";
import { RetornoPorOrigemCard } from "@/components/meu-dia/retorno-por-origem-card";
import { AuraSupervisorPanel } from "@/components/aura-supervisor-panel";
import { AuraCoachPanel } from "@/components/aura-coach-panel";
import { SeusAgentesCard } from "@/components/agentes/card-meu-dia";
import { CompromissoMensalBanner } from "@/components/meu-dia/compromisso-mensal-banner";
import { PedidosAvaliacaoCard } from "@/components/avaliacoes/pedidos-avaliacao-card";
import { BriefingDoDia } from "@/components/meu-dia/briefing-do-dia";
import { IrParaCard } from "@/components/meu-dia/ir-para-card";

import { useAppData } from "@/lib/app-data-context";
import { AuraInsightCard } from "@/components/aura/aura-insight-card";
import { CobrancaSupervisora } from "@/components/meu-dia/cobranca-supervisora";
import { computeDnaScore } from "@/lib/compute-dna-score";
import { quandoAconteceu } from "@/lib/date-local";
import { computeMissoesDoDia } from "@/lib/compute-missoes";
import { computeConquistas } from "@/lib/compute-conquistas";
import { listarCompromissos, type Compromisso } from "@/lib/supabase/compromissos";
import { carregarEquipe, type MembroEquipe } from "@/lib/supabase/team";
import { buscarMetaDoMes, definirMetaDoMes } from "@/lib/supabase/metas";
import { listarNiveis, type NivelPerformance } from "@/lib/supabase/niveis";
import { listarMinhasPendenciasPosVenda, type PosVenda } from "@/lib/supabase/pos-venda";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Etapa } from "@/lib/types";
import { calcularPrioridadesComerciais, rotuloPrioridade } from "@/lib/aura-prioridades";
import { colunaDoNegocio, etapasVisiveis } from "@/lib/funil";
import { diaEmSaoPaulo, mesEmSaoPaulo } from "@/lib/fuso";
import { totalVendido, vendasDoMes as vendasNoMes } from "@/lib/kpis";
import { diasSemContato, esfriando, followupVencido } from "@/lib/relacionamento-atencao";

function formatarMoeda(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(valor);
}

const CORES_PIPELINE = [
  "bg-aura-petrol-700",
  "bg-aura-petrol-500",
  "bg-aura-gold",
  "bg-aura-mist",
  "bg-aura-graphite-soft/30",
];

const CORES_TIPO: Record<string, string> = {
  Visita: "bg-aura-petrol-500",
  Reunião: "bg-aura-petrol-700",
  "Follow-up": "bg-aura-gold",
  Ligação: "bg-aura-warning",
  Outro: "bg-aura-graphite-soft",
};

export default function MeuDiaPage() {
  const { oportunidades, atividades, vendas, relacionamentos, funil, meuId } = useAppData();

  const [compromissosHoje, setCompromissosHoje] = useState<Compromisso[]>([]);
  const [posicaoRanking, setPosicaoRanking] = useState<number | null>(null);
  const [totalEquipe, setTotalEquipe] = useState(0);
  const [metaValor, setMetaValor] = useState<number | null>(null);
  const [niveis, setNiveis] = useState<NivelPerformance[]>([]);
  const [pendenciasPosVenda, setPendenciasPosVenda] = useState<PosVenda[]>([]);
  const [euNaEquipe, setEuNaEquipe] = useState<MembroEquipe | null>(null);
  const [metasAbertas, setMetasAbertas] = useState(false);
  const [missoesHabilitadas, setMissoesHabilitadas] = useState(false);

  async function carregarExtras() {
    // O dia de Brasília, não o do relógio do aparelho: às 22h de um celular
    // em UTC já é "amanhã" e os compromissos de hoje sumiam do card.
    const hojeISO = diaEmSaoPaulo();

    const [listaCompromissos, equipe, meta, listaNiveis, pendencias] = await Promise.all([
      listarCompromissos(),
      carregarEquipe(),
      buscarMetaDoMes(),
      listarNiveis(),
      listarMinhasPendenciasPosVenda(),
    ]);

    if (listaCompromissos) {
      setCompromissosHoje(
        listaCompromissos.filter(
          (compromisso) => compromisso.data === hojeISO && !compromisso.concluido,
        ),
      );
    }

    // A posição vem da mesma fonte da tela de Ranking: a disputa é do grupo
    // inteiro. Antes este card contava só a própria loja e mostrava um número
    // diferente do que o vendedor via no Ranking.
    try {
      const res = await fetch("/api/ranking/geral", { cache: "no-store" });
      if (res.ok) {
        const dados: { ranking: { id: string; posicao: number }[]; eu: string } = await res.json();
        const minha = dados.ranking.find((p) => p.id === dados.eu);
        setPosicaoRanking(minha?.posicao ?? null);
        setTotalEquipe(dados.ranking.length);
      }
    } catch {
      // sem ranking agora, o card some sozinho
    }

    setMetaValor(meta);
    if (listaNiveis) setNiveis(listaNiveis);
    setPendenciasPosVenda(pendencias);
    setEuNaEquipe((equipe ?? []).find((m) => m.souEu) ?? null);
  }

  useEffect(() => {
    void carregarExtras();
    setMissoesHabilitadas(localStorage.getItem("aura:missoes") === "true");
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const canal = supabase
      .channel("aura-meu-dia-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "compromissos" }, () => void carregarExtras())
      .on("postgres_changes", { event: "*", schema: "public", table: "metas" }, () => void carregarExtras())
      .on("postgres_changes", { event: "*", schema: "public", table: "niveis_performance" }, () => void carregarExtras())
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => void carregarExtras())
      .on("postgres_changes", { event: "*", schema: "public", table: "vendas" }, () => void carregarExtras())
      .on("postgres_changes", { event: "*", schema: "public", table: "pos_vendas" }, () => void carregarExtras())
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
     
  }, []);

  // Mesma régua do resto do sistema (src/lib/kpis.ts): mês de Brasília e, na
  // venda em dupla, só a fatia de quem está olhando. Antes o mês vinha do
  // relógio do aparelho e a venda em dupla entrava inteira para os dois — a
  // meta "batia" com dinheiro que era metade do colega.
  const totalVendasMes = totalVendido(vendasNoMes(vendas, mesEmSaoPaulo()), meuId);

  // O resumo do funil segue as etapas da loja, menos a de perda: aqui é
  // "onde está o meu dinheiro", e negócio perdido não está em lugar nenhum.
  const pipelinePorEtapa = etapasVisiveis(funil)
    .filter((e) => e.tipo !== "perda")
    .map(({ nome: etapa }) => {
    const itens = oportunidades.filter((o) => colunaDoNegocio(o.etapa, funil) === etapa);
    return {
      etapa,
      valor: itens.reduce((soma, oportunidade) => soma + oportunidade.valor, 0),
      oportunidades: itens.length,
    };
  });

  const maiorValorPipeline = Math.max(...pipelinePorEtapa.map((etapa) => etapa.valor), 1);

  /**
   * Quem precisa de atenção, com a regra oficial (src/lib/relacionamento-atencao.ts),
   * a mesma do cartão da AURA e do filtro de Relacionamentos: follow-up
   * vencido primeiro, depois quem está esfriando (15+ dias sem contato). Antes
   * a lista procurava a palavra "atrasado" no texto do próximo contato e não
   * batia com o número que a AURA cobrava.
   */
  const agoraMs = Date.now();
  const precisamDeAtencao = relacionamentos
    .map((relacionamento) => {
      const vencido = followupVencido(relacionamento, agoraMs);
      const dias = diasSemContato(relacionamento, agoraMs);
      return {
        relacionamento,
        vencido,
        dias,
        entra: vencido || esfriando(relacionamento, agoraMs),
      };
    })
    .filter((item) => item.entra)
    .sort((a, b) => Number(b.vencido) - Number(a.vencido) || (b.dias ?? 0) - (a.dias ?? 0))
    .slice(0, 6);

  const dnaResultado = computeDnaScore({ relacionamentos, oportunidades, atividades, funil });
  // "Recentes" só é recente se estiver ordenado: a lista vinha na ordem que o
  // banco devolveu, então uma atividade de semanas atrás podia encabeçar.
  const atividadesRecentes = useMemo(() => {
    const quandoDe = (a: { quando?: string; criadoEm?: string }) =>
      new Date(a.quando || a.criadoEm || 0).getTime();
    return [...(atividades ?? [])].sort((a, b) => quandoDe(b) - quandoDe(a)).slice(0, 5);
  }, [atividades]);

  const missoes = missoesHabilitadas
    ? computeMissoesDoDia({ relacionamentos, oportunidades, atividades })
    : [];
  // Na venda em dupla, só a fatia de quem está olhando (src/lib/kpis.ts).
  const vendasTotal = totalVendido(vendas, meuId);
  const conquistas = computeConquistas({
    vendas,
    oportunidades,
    atividades,
    metaValor,
    metaRealizado: totalVendasMes,
    posicaoRanking,
  });
  // O funil entra na conta E na lista de dependências. Sem ele aqui, o gestor
  // renomeava uma etapa e as prioridades do vendedor seguiam calculadas pelo
  // funil velho até a página ser recarregada do zero.
  const prioridades = useMemo(
    () => calcularPrioridadesComerciais({ relacionamentos, oportunidades, atividades, funil }),
    [relacionamentos, oportunidades, atividades, funil],
  );

  async function definirMeta(valor: number): Promise<boolean> {
    const sucesso = await definirMetaDoMes(valor);
    if (sucesso) setMetaValor(valor);
    return sucesso;
  }

  return (
    <PageContainer>
      <PopupMotivacional />

      <PageHeader
        titulo="Meu Dia"
        descricao="Prioridades, agenda e resultados do seu dia."
        icone={Sun}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {/* Os id são o destino dos avisos do sino (src/lib/ir-para-card.ts). */}
        <div id="seu-dia" className="scroll-mt-20 rounded-xl empty:hidden">
          <BriefingDoDia />
        </div>

        <div id="cobranca-supervisora" className="scroll-mt-20 rounded-xl empty:hidden">
          <CobrancaSupervisora />
        </div>

        <AuraInsightCard pagina="meu-dia" />

        <PedidosAvaliacaoCard />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div id="meta-do-mes" className="scroll-mt-20 space-y-2 rounded-xl">
            <MetaDoMesCard valor={metaValor} atingido={totalVendasMes} onDefinir={definirMeta} />
            {euNaEquipe && (
              <button
                type="button"
                onClick={() => setMetasAbertas(true)}
                className={classeBotao("secundario", "sm", "w-full text-aura-petrol-600")}
              >
                Definir metas de prospecção e indicadores
              </button>
            )}
          </div>
          <DnaScoreCard
            score={dnaResultado.score}
            detalhes={dnaResultado.detalhes}
            recomendacao={dnaResultado.recomendacao}
            nivelAtual={
              dnaResultado.score >= 85
                ? "Excelente"
                : dnaResultado.score >= 60
                ? "Bom ritmo"
                : "Em desenvolvimento"
            }
          />
          <RankingMiniCard posicao={posicaoRanking} totalEquipe={totalEquipe} />
        </div>

        {/* Único bloco escuro da tela, de propósito: é o "por onde começar". */}
        <section className="rounded-xl border border-aura-navy-800 bg-aura-navy-950 p-5 text-white" aria-labelledby="comecar-dia-titulo">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-aura-gold">Começar meu dia</p>
              <h2 id="comecar-dia-titulo" className="mt-1 font-display text-xl font-semibold">Seu próximo resultado começa agora.</h2>
              <p className="mt-1 max-w-2xl text-sm text-white/65">A AURA organizou as ações com maior impacto usando seus retornos, oportunidades e relacionamentos reais.</p>
            </div>
            <Link href={prioridades[0]?.acaoHref ?? "/registrar-atividade"} className="inline-flex h-9 items-center gap-2 rounded-lg bg-aura-gold px-3.5 text-[0.8125rem] font-medium text-aura-navy-950 transition hover:bg-aura-gold-soft">
              {prioridades[0]?.acaoLabel ?? "Registrar primeira atividade"} <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-2 md:grid-cols-2">
            {prioridades.slice(0, 4).map((prioridade) => (
              <Link key={prioridade.id} href={prioridade.acaoHref} className="group rounded-lg border border-white/10 bg-white/[0.04] p-3 transition hover:border-white/20 hover:bg-white/[0.08]">
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-aura-gold" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[0.65rem] font-medium uppercase tracking-wide text-aura-gold">{rotuloPrioridade(prioridade.nivel)}</span>
                      <p className="truncate text-sm font-medium text-white">{prioridade.titulo}</p>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-white/60">{prioridade.descricao}</p>
                  </div>
                  <ArrowRight size={15} className="mt-1 shrink-0 text-white/40 transition group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
              </Link>
            ))}
            {prioridades.length === 0 && <p className="rounded-lg bg-white/[0.04] p-3 text-sm text-white/65">Nenhuma prioridade crítica identificada. Continue registrando os próximos passos.</p>}
          </div>
        </section>

        <div id="compromisso-do-mes" className="scroll-mt-20 rounded-xl empty:hidden">
          <CompromissoMensalBanner />
        </div>

        <Card>
          <TarefasInteligentes />
        </Card>

        <AuraSupervisorPanel />

        {/* Recomendações da equipe de agentes (some sozinho quando não há nenhuma). */}
        <div id="seus-agentes" className="scroll-mt-20 rounded-xl empty:hidden">
          <SeusAgentesCard />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <PanelCard icon={Calendar} titulo="Agenda de Hoje" acaoLabel="Ver agenda" acaoHref="/agenda">
            {compromissosHoje.length === 0 ? (
              <p className="py-4 text-center text-sm text-aura-graphite-soft">Nenhum compromisso agendado para hoje.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-aura-mist">
                {[...compromissosHoje]
                  .sort((a, b) => (a.hora ?? "99:99").localeCompare(b.hora ?? "99:99"))
                  .map((compromisso) => (
                    <li key={compromisso.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="w-12 shrink-0 pt-0.5 font-data text-xs text-aura-graphite-soft">{compromisso.hora ?? "—"}</span>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-aura-graphite">{compromisso.titulo}</p>
                        {(compromisso.relacionamentoNome || compromisso.subtitulo) && (
                          <p className="text-xs text-aura-graphite-soft">
                            {compromisso.relacionamentoNome}
                            {compromisso.relacionamentoNome && compromisso.subtitulo && " · "}
                            {compromisso.subtitulo}
                          </p>
                        )}
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-aura-graphite-soft">
                        <span className={`h-1.5 w-1.5 rounded-full ${CORES_TIPO[compromisso.tipo] ?? CORES_TIPO.Outro}`} />
                        {compromisso.tipo}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </PanelCard>

          <PanelCard icon={Filter} titulo="Pipeline por etapa" acaoLabel="Ver pipeline" acaoHref="/pipeline">
            {oportunidades.length === 0 ? (
              <p className="py-4 text-center text-sm text-aura-graphite-soft">Nenhuma oportunidade cadastrada ainda.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {pipelinePorEtapa.map((etapa, index) => (
                  <li key={etapa.etapa}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-aura-graphite">{etapa.etapa}</span>
                      <span className="font-data font-medium text-aura-graphite">{formatarMoeda(etapa.valor)}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-aura-sunken">
                      {/* Funil com mais de 5 etapas: a cor repete em vez de a barra sumir. */}
                      <div className={`h-full rounded-full ${CORES_PIPELINE[index % CORES_PIPELINE.length]}`} style={{ width: `${(etapa.valor / maiorValorPipeline) * 100}%` }} />
                    </div>
                    <p className="mt-0.5 text-xs text-aura-graphite-soft">{etapa.oportunidades} oportunidades</p>
                  </li>
                ))}
              </ul>
            )}
          </PanelCard>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <PanelCard
            icon={AlertCircle}
            iconColor="text-aura-warning"
            titulo="Follow-ups Pendentes"
            acaoLabel="Ver relacionamentos"
            acaoHref={precisamDeAtencao.some((i) => i.vencido) ? "/relacionamentos?filtro=vencidos" : "/relacionamentos?filtro=esfriando"}
            badge={precisamDeAtencao.length > 0 ? <span className="aura-selo aura-selo-perigo tabular-nums">{precisamDeAtencao.length}</span> : undefined}
          >
            {precisamDeAtencao.length === 0 ? (
              <p className="py-4 text-center text-sm text-aura-graphite-soft">Nada urgente por aqui. Bom trabalho!</p>
            ) : (
              <ul className="flex flex-col divide-y divide-aura-mist">
                {precisamDeAtencao.map(({ relacionamento, vencido, dias }) => (
                  <li key={relacionamento.id}>
                    <Link href={`/relacionamentos?id=${encodeURIComponent(relacionamento.id)}`} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 hover:opacity-70">
                      <div>
                        <p className="text-sm font-medium text-aura-graphite">{relacionamento.nome}</p>
                        <p className="text-xs text-aura-graphite-soft">{relacionamento.categoria}</p>
                      </div>
                      <span className={`shrink-0 text-xs font-medium ${vencido ? "text-aura-danger" : "text-aura-warning"}`}>
                        {vencido ? "Follow-up vencido" : `Esfriando · ${dias ?? 15} dias`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PanelCard>

          {missoesHabilitadas ? <div id="missoes-do-dia" className="scroll-mt-20 rounded-xl"><PanelCard icon={ListChecks} titulo="Missões do Dia">
            <ul className="flex flex-col divide-y divide-aura-mist">
              {missoes.map((missao) => (
                <li key={missao.titulo} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${missao.concluida ? "text-aura-success" : "text-aura-graphite"}`}>{missao.titulo}</p>
                    <div className="mt-1 h-1.5 w-full max-w-[8rem] overflow-hidden rounded-full bg-aura-mist">
                      <div className={`h-full rounded-full ${missao.concluida ? "bg-aura-success" : "bg-aura-petrol-500"}`} style={{ width: `${Math.min(100, (missao.progresso / missao.meta) * 100)}%` }} />
                    </div>
                  </div>
                  <span className="font-data text-xs text-aura-graphite-soft">{missao.progresso}/{missao.meta}</span>
                </li>
              ))}
            </ul>
          </PanelCard></div> : null}

          <PanelCard icon={Activity} titulo="Atividades Recentes" acaoLabel="Ver todas atividades" acaoHref="/atividades">
            {atividadesRecentes.length === 0 ? (
              <p className="py-4 text-center text-sm text-aura-graphite-soft">Nenhuma atividade registrada ainda. Que tal começar agora?</p>
            ) : (
              <ul className="flex flex-col divide-y divide-aura-mist">
                {atividadesRecentes.map((atividade) => (
                  <li key={atividade.id}>
                    <Link href={`/relacionamentos?buscar=${encodeURIComponent(atividade.contexto)}`} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 hover:opacity-70">
                      <div>
                        <p className="text-sm font-medium text-aura-graphite">{atividade.titulo}</p>
                        <p className="text-xs text-aura-graphite-soft">{atividade.contexto}</p>
                      </div>
                      <span className="shrink-0 text-xs text-aura-graphite-soft">
                        {quandoAconteceu(atividade.quando || atividade.criadoEm)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PanelCard>
        </div>

        {metasAbertas && euNaEquipe && (
          <MetasVendedorModal
            membro={euNaEquipe}
            onClose={() => {
              setMetasAbertas(false);
              void carregarExtras();
            }}
          />
        )}

        <ConquistasCard conquistas={conquistas} niveis={niveis} vendasTotal={vendasTotal} />

        {pendenciasPosVenda.length > 0 && (
          <Card>
            <CardHeader
              icone={AlertCircle}
              corIcone="text-aura-danger"
              titulo="Pós-venda das suas vendas precisa de atenção"
              className="mb-3"
            />
            <ul className="flex flex-col divide-y divide-aura-mist">
              {pendenciasPosVenda.map((posVenda) => (
                <li key={posVenda.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-aura-graphite">{posVenda.cliente}</p>
                    <p className="text-xs text-aura-graphite-soft">{posVenda.produto}</p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-aura-danger">
                    {posVenda.reclamacao?.trim() && !posVenda.reclamacaoResolvida ? "Reclamação em aberto" : "Instalação atrasada"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-aura-mist pt-3 text-xs text-aura-graphite-soft">Fale com o time de Pós-venda se puder ajudar a resolver mais rápido.</p>
          </Card>
        )}

        <RetornoPorOrigemCard />
      </div>
      <AuraCoachPanel />
      </div>
      <IrParaCard />
    </PageContainer>
  );
}
