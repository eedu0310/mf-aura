/**
 * AGENTE PROGRAMADOR — a cada 10 minutos cuida da fila de correções do
 * sistema (regras em src/lib/programador/regras.ts, ciclo em servico.ts):
 *
 *   - transforma em pedido os erros de CÓDIGO que o Caçador de Erros achou
 *     (até 2 por dia; erro de operação — cron parado, saldo — não);
 *   - manda os pedidos para o GitHub, onde o Claude escreve a correção e os
 *     testes, o tsc e o build conferem;
 *   - correção leve entra sozinha (a VPS publica em ~25 min); grave espera um
 *     gestor mestre aprovar (aviso no sino e no celular).
 *
 * Não usa a IA do AURA (quem programa é o Claude no GitHub, com a chave de
 * lá). Nunca fala com cliente nem mexe em dado de negócio.
 */
import type { ContextoAgente, DefinicaoAgente, ResultadoAgente } from "../tipos";
import { avancarPedidos, pedidosDosCacadores } from "@/lib/programador/servico";

export const ID_PROGRAMADOR = "programador";

async function executar(ctx: ContextoAgente): Promise<ResultadoAgente> {
  const { sb, agora } = ctx;
  const doCacador = await pedidosDosCacadores(sb, agora).catch(() => 0);
  const r = await avancarPedidos(sb, agora);

  const { count: naFila } = await sb
    .from("aura_correcoes")
    .select("id", { count: "exact", head: true })
    .in("status", ["na_fila", "programando"]);
  const { count: esperando } = await sb
    .from("aura_correcoes")
    .select("id", { count: "exact", head: true })
    .eq("status", "aguardando_aprovacao");

  const partes: string[] = [];
  if (r.semToken) partes.push("Ainda não estou ligado ao GitHub (Gestor › Agente Programador).");
  if (doCacador) partes.push(`${doCacador} erro(s) do Caçador viraram pedido.`);
  if (r.enviados) partes.push(`${r.enviados} pedido(s) mandados para programar.`);
  if (r.publicados) partes.push(`${r.publicados} correção(ões) leve(s) publicada(s).`);
  if (r.esperandoAprovacao) partes.push(`${r.esperandoAprovacao} esperando aprovação de gestor.`);
  if (r.recusados) partes.push(`${r.recusados} recusada(s) por mexer onde não pode.`);
  if (r.falharam) partes.push(`${r.falharam} não deram certo.`);
  const resumo = partes.length ? partes.join(" ") : `Fila: ${naFila ?? 0} em andamento, ${esperando ?? 0} esperando aprovação.`;

  const mensagens: ResultadoAgente["mensagens"] = r.eventos.length
    ? [{ de: ID_PROGRAMADOR, tipo: "relato", texto: r.eventos.slice(0, 6).join(" · ") }]
    : [];

  return {
    resumo,
    achados: [],
    mensagens,
    metricas: {
      naFila: naFila ?? 0,
      esperandoAprovacao: esperando ?? 0,
      enviados: r.enviados,
      publicados: r.publicados,
      recusados: r.recusados,
      falharam: r.falharam,
      doCacador,
    },
  };
}

export const agenteProgramador: DefinicaoAgente = {
  id: ID_PROGRAMADOR,
  nome: "Agente Programador",
  cargo: "Corrige o sistema pelo GitHub",
  setor: "seguranca",
  icone: "Wrench",
  missao:
    "Pega os erros de código que o Caçador de Erros acha e os pedidos que um gestor mestre escreve em Gestor › Agente Programador, manda o Claude corrigir no GitHub (com testes, tsc e build) e publica: correção leve entra sozinha, grave espera um gestor aprovar. Tudo por pull request, dá para desfazer. Nunca mexe na própria trava, em segredos, no servidor ou no banco, e nunca fala com cliente.",
  agenda: { tipo: "intervalo", minutos: 10 },
  usaIA: false,
  orcamentoMensalUsd: 0,
  tipo: "nativo",
  executar,
};
