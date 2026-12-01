/**
 * AGENTE PROGRAMADOR — o ciclo de cada pedido (aura_correcoes).
 *
 *   na_fila ──dispara o GitHub──▶ programando ──PR volta──▶ classifica:
 *       leve (e dentro do limite do dia) ─junta no main─▶ publicada
 *       grave ─avisa os gestores mestres─▶ aguardando_aprovacao
 *            ├─ aprovar ─junta─▶ publicada
 *            └─ recusar ─fecha o PR─▶ recusada
 *       proibida ─fecha o PR─▶ recusada
 *   GitHub falhou (testes/build/sem mudança) ─▶ falhou
 *   publicada ─desfazer─▶ desfeita (o GitHub reverte e a VPS publica de novo)
 *
 * Usado pelo agente (nativos/programador.ts, a cada 5 min) e pelas rotas da
 * tela (api/gestor/programador). Nunca fala com cliente.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { inicioDoDiaEmSaoPaulo } from "@/lib/fuso";
import {
  arquivosDoPr,
  desfazerPr,
  dispararRoteiro,
  fecharPr,
  juntarPr,
  prDoPedido,
  rodadaDoPedido,
  tokenDoGithub,
} from "./github";
import {
  achadoViraPedido,
  classificarMudanca,
  limparPedido,
  PEDIDOS_DOS_CACADORES_POR_DIA,
  PEDIDOS_POR_DIA,
  precisaAprovacao,
  riscoDoCard,
} from "./regras";

const MIN = 60_000;

export interface Pedido {
  id: string;
  origem: string;
  pedido_por: string | null;
  titulo: string;
  pedido: string;
  status: string;
  gravidade: string | null;
  pr_numero: number | null;
  enviado_em: string | null;
}

async function mestres(sb: SupabaseClient): Promise<string[]> {
  const { data } = await sb
    .from("profiles")
    .select("id")
    .eq("gestor_mestre", true)
    .eq("gestor_aprovado", true)
    .eq("ativo", true)
    .is("excluido_em", null);
  return (data ?? []).map((p) => String(p.id));
}

async function avisar(sb: SupabaseClient, destinos: string[], titulo: string, mensagem: string) {
  const ids = [...new Set(destinos.filter(Boolean))];
  if (!ids.length) return;
  const { error } = await sb
    .from("notificacoes")
    .insert(ids.map((id) => ({ vendedor_id: id, titulo, mensagem, tipo: "alerta", acao_url: "/gestor?aba=programador" })));
  if (error) console.error("[programador] aviso:", error.message);
}

export async function criarPedido(
  sb: SupabaseClient,
  p: { origem: "gestor" | "cacador-erros" | "diretora"; pedidoPor?: string | null; titulo: string; pedido: string; chaveOrigem?: string | null },
): Promise<{ id: string } | { erro: string }> {
  const pedido = limparPedido(p.pedido);
  if (pedido.length < 15) return { erro: "Descreva um pouco melhor o que precisa mudar (pelo menos uma frase)." };
  const { data, error } = await sb
    .from("aura_correcoes")
    .insert({
      origem: p.origem,
      pedido_por: p.pedidoPor ?? null,
      titulo: limparPedido(p.titulo, 140) || pedido.slice(0, 80),
      pedido,
      chave_origem: p.chaveOrigem ?? null,
    })
    .select("id")
    .single();
  if (error) return { erro: error.code === "23505" ? "Já existe um pedido aberto para esse mesmo erro." : error.message };
  return { id: String(data.id) };
}

async function contarHoje(sb: SupabaseClient, agora: Date) {
  const inicio = inicioDoDiaEmSaoPaulo(agora);
  const [{ count: enviados }, { count: automaticas }, { count: dosCacadores }] = await Promise.all([
    sb.from("aura_correcoes").select("id", { count: "exact", head: true }).gte("enviado_em", inicio),
    sb
      .from("aura_correcoes")
      .select("id", { count: "exact", head: true })
      .eq("status", "publicada")
      .is("aprovado_por", null)
      .gte("publicado_em", inicio),
    sb.from("aura_correcoes").select("id", { count: "exact", head: true }).neq("origem", "gestor").gte("criado_em", inicio),
  ]);
  return { enviados: enviados ?? 0, automaticas: automaticas ?? 0, dosCacadores: dosCacadores ?? 0 };
}

/** Resumo que o Claude deixou: o corpo do PR depois da linha "aura-correcao: <id>". */
function resumoDoCorpo(corpo: string): string {
  return corpo.replace(/^aura-correcao:.*\n?/m, "").replace(/Testes, tsc e build passaram.*$/m, "").trim().slice(0, 3000);
}

/** Os achados de código do Caçador de Erros viram pedido (até 2 por dia). */
export async function pedidosDosCacadores(sb: SupabaseClient, agora: Date): Promise<number> {
  const hoje = await contarHoje(sb, agora);
  let vagas = PEDIDOS_DOS_CACADORES_POR_DIA - hoje.dosCacadores;
  if (vagas <= 0) return 0;
  const { data: cards } = await sb
    .from("aura_recomendacoes")
    .select("chave, titulo, descricao, prioridade")
    .eq("agente", "cacador-erros")
    .eq("status", "pendente")
    .limit(200);
  const vistos = new Set<string>();
  let criados = 0;
  for (const c of (cards ?? []) as Array<{ chave: string; titulo: string; descricao: string | null; prioridade: string }>) {
    if (vagas <= 0) break;
    if (!achadoViraPedido(c.chave, c.prioridade)) continue;
    const risco = riscoDoCard(c.chave);
    if (vistos.has(risco)) continue;
    vistos.add(risco);
    // Já pediram este mesmo erro nos últimos 7 dias (aberto, feito ou que falhou)? Não repete.
    const { count } = await sb
      .from("aura_correcoes")
      .select("id", { count: "exact", head: true })
      .eq("chave_origem", risco)
      .gte("criado_em", new Date(agora.getTime() - 7 * 24 * 60 * MIN).toISOString());
    if (count) continue;
    const r = await criarPedido(sb, {
      origem: "cacador-erros",
      titulo: c.titulo.replace(/^[^:]+:\s*/, ""),
      pedido: `Erro encontrado pelo Caçador de Erros do AURA (texto técnico do sistema):\n${c.titulo}\n${c.descricao ?? ""}`,
      chaveOrigem: risco,
    });
    if ("id" in r) {
      criados += 1;
      vagas -= 1;
    }
  }
  return criados;
}

export interface RodadaDoProgramador {
  semToken: boolean;
  enviados: number;
  publicados: number;
  esperandoAprovacao: number;
  recusados: number;
  falharam: number;
  eventos: string[];
}

export async function avancarPedidos(sb: SupabaseClient, agora: Date): Promise<RodadaDoProgramador> {
  const saida: RodadaDoProgramador = { semToken: false, enviados: 0, publicados: 0, esperandoAprovacao: 0, recusados: 0, falharam: 0, eventos: [] };
  const token = await tokenDoGithub(sb);
  if (!token) {
    saida.semToken = true;
    return saida;
  }
  const { data } = await sb
    .from("aura_correcoes")
    .select("id, origem, pedido_por, titulo, pedido, status, gravidade, pr_numero, enviado_em")
    .in("status", ["na_fila", "programando"])
    .order("criado_em")
    .limit(30);
  const pedidos = (data ?? []) as Pedido[];
  const hoje = await contarHoje(sb, agora);
  const mestresIds = await mestres(sb);
  let enviadosHoje = hoje.enviados;
  let automaticasHoje = hoje.automaticas;

  for (const p of pedidos) {
    try {
      if (p.status === "na_fila") {
        // Um de cada vez no GitHub (o roteiro também enfileira): só manda o próximo quando nenhum está programando.
        if (pedidos.some((x) => x.status === "programando")) continue;
        if (enviadosHoje >= PEDIDOS_POR_DIA) continue;
        await dispararRoteiro(token, p.id, `${p.titulo}\n\n${p.pedido}`);
        await sb.from("aura_correcoes").update({ status: "programando", enviado_em: agora.toISOString(), erro: null }).eq("id", p.id);
        p.status = "programando";
        p.enviado_em = agora.toISOString();
        enviadosHoje += 1;
        saida.enviados += 1;
        saida.eventos.push(`mandei para programar: ${p.titulo}`);
        continue;
      }

      // programando: o PR já voltou?
      const pr = await prDoPedido(token, p.id);
      if (!pr) {
        const rodada = await rodadaDoPedido(token, p.id);
        const desde = p.enviado_em ? agora.getTime() - Date.parse(p.enviado_em) : 0;
        const falhou = rodada?.status === "completed" && rodada.conclusao !== "success";
        const sumiu = !rodada && desde > 30 * MIN;
        const demorou = desde > 120 * MIN;
        if (falhou || sumiu || demorou) {
          const erro = falhou
            ? "O agente não chegou numa correção que passasse nos testes, no tsc e no build (ou achou que não devia mudar nada). Veja o resumo na rodada do GitHub."
            : sumiu
              ? "O GitHub não começou a rodada. Confira se o segredo ANTHROPIC_API_KEY está no repositório e se o roteiro agente-programador.yml está no main."
              : "A rodada passou de 2 horas sem abrir o pull request.";
          await sb.from("aura_correcoes").update({ status: "falhou", erro, rodada_url: rodada?.url ?? null }).eq("id", p.id);
          saida.falharam += 1;
          saida.eventos.push(`não deu certo: ${p.titulo}`);
          if (p.pedido_por) await avisar(sb, [p.pedido_por], "Agente Programador: não deu certo", `${p.titulo}: ${erro}`);
        } else if (rodada?.url) {
          await sb.from("aura_correcoes").update({ rodada_url: rodada.url }).eq("id", p.id);
        }
        continue;
      }

      const arquivos = await arquivosDoPr(token, pr.numero);
      const c = classificarMudanca(arquivos);
      const base = {
        pr_numero: pr.numero,
        pr_url: pr.url,
        gravidade: c.gravidade,
        motivos: c.motivos,
        arquivos: arquivos.map((a) => a.arquivo).slice(0, 100),
        linhas: c.linhas,
        resumo: resumoDoCorpo(pr.corpo),
      };

      if (c.gravidade === "proibida") {
        await fecharPr(token, pr.numero, `Fechado pelo AURA: ${c.motivos.join(" ")}`).catch(() => {});
        await sb.from("aura_correcoes").update({ ...base, status: "recusada", decidido_em: agora.toISOString() }).eq("id", p.id);
        saida.recusados += 1;
        saida.eventos.push(`recusei (proibido): ${p.titulo}`);
        continue;
      }

      if (precisaAprovacao(c, automaticasHoje)) {
        const motivos = c.gravidade === "leve" ? ["Passou do limite de publicações automáticas do dia."] : c.motivos;
        await sb.from("aura_correcoes").update({ ...base, motivos, status: "aguardando_aprovacao" }).eq("id", p.id);
        saida.esperandoAprovacao += 1;
        saida.eventos.push(`pedi aprovação: ${p.titulo}`);
        await avisar(
          sb,
          mestresIds,
          "🛠️ Correção do sistema esperando sua aprovação",
          `${p.titulo} — ${motivos[0] ?? "mudança grave"}. Abra Gestor › Agente Programador para aprovar ou recusar.`,
        );
        continue;
      }

      await juntarPr(token, pr.numero, `Agente Programador: ${p.titulo}`);
      automaticasHoje += 1;
      await sb
        .from("aura_correcoes")
        .update({ ...base, status: "publicada", publicado_em: agora.toISOString(), decidido_em: agora.toISOString() })
        .eq("id", p.id);
      saida.publicados += 1;
      saida.eventos.push(`publiquei sozinho (leve): ${p.titulo}`);
      await avisar(
        sb,
        [...mestresIds, p.pedido_por ?? ""],
        "🛠️ Correção leve publicada pelo Agente Programador",
        `${p.titulo}. Entra no ar em cerca de 25 minutos. Dá para desfazer em Gestor › Agente Programador.`,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[programador]", p.id, msg);
      saida.eventos.push(`erro no pedido ${p.titulo}: ${msg.slice(0, 120)}`);
      if (p.status === "na_fila") {
        await sb.from("aura_correcoes").update({ erro: msg.slice(0, 500) }).eq("id", p.id);
      }
    }
  }
  return saida;
}

/** Aprovar, recusar ou desfazer, pela tela (só gestor mestre — a rota confere). */
export async function decidirPedido(
  sb: SupabaseClient,
  id: string,
  acao: "aprovar" | "recusar" | "desfazer",
  quem: string,
): Promise<{ ok: true; status: string } | { erro: string }> {
  const token = await tokenDoGithub(sb);
  if (!token) return { erro: "O AURA ainda não está ligado ao GitHub." };
  const { data } = await sb.from("aura_correcoes").select("id, titulo, status, pr_numero").eq("id", id).maybeSingle();
  const p = data as { id: string; titulo: string; status: string; pr_numero: number | null } | null;
  if (!p || !p.pr_numero) return { erro: "Pedido não encontrado ou ainda sem pull request." };
  const agora = new Date().toISOString();

  if (acao === "aprovar") {
    if (p.status !== "aguardando_aprovacao") return { erro: "Este pedido não está esperando aprovação." };
    await juntarPr(token, p.pr_numero, `Agente Programador: ${p.titulo}`);
    await sb.from("aura_correcoes").update({ status: "publicada", aprovado_por: quem, decidido_em: agora, publicado_em: agora }).eq("id", id);
    return { ok: true, status: "publicada" };
  }
  if (acao === "recusar") {
    if (p.status !== "aguardando_aprovacao") return { erro: "Este pedido não está esperando aprovação." };
    await fecharPr(token, p.pr_numero, "Recusado por um gestor no AURA.");
    await sb.from("aura_correcoes").update({ status: "recusada", aprovado_por: quem, decidido_em: agora }).eq("id", id);
    return { ok: true, status: "recusada" };
  }
  if (p.status !== "publicada") return { erro: "Só dá para desfazer o que já foi publicado." };
  const pr = await prDoPedido(token, id);
  if (!pr?.juntado) return { erro: "O pull request deste pedido não está no main." };
  const revert = await desfazerPr(token, pr);
  await sb.from("aura_correcoes").update({ status: "desfeita", revert_pr_numero: revert, decidido_em: agora }).eq("id", id);
  return { ok: true, status: "desfeita" };
}
