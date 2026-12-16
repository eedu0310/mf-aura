import { NextResponse } from "next/server";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import { calcularNota, carregarConfigRanking, type Insumos } from "@/lib/ranking/nota";
import { MEDIDAS_CONHECIDAS, MEDIDAS_INVERSAS, ajudaDaMedida, avaliacoesFeitas, comPosicao, unidadeDaMedida } from "@/lib/ranking/medidas";
import { CARGOS_QUE_VENDEM } from "@/lib/types";
import { inicioDoMesEmSaoPaulo } from "@/lib/fuso";
import { ehAtividadeDoVendedor, quantidadeDeVendas, totalVendido } from "@/lib/kpis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ranking do grupo — nota de 0 a 10, com os critérios que o gestor definiu.
 *
 * O que NÃO sai daqui é carteira: nenhum nome de cliente, nenhum negócio
 * individual. Só nome, loja, nota e o quanto cada um fez em cada critério.
 *
 * A MF é fábrica e vende para revendedor, não para cliente final — disputar
 * com as lojas distorce os dois lados. Ela fica de fora por padrão, e o
 * gestor liga pela tela quando quiser.
 */

const MF = "MF International";

/**
 * Lê TODAS as linhas, de 1000 em 1000.
 *
 * O banco devolve no máximo 1000 linhas por consulta, calado. Com 1268
 * atividades e 1084 contatos nos últimos 90 dias, o ranking estava contando
 * só uma parte — e qual parte dependia da ordem que o banco escolhesse.
 */
async function todasAsLinhas<T>(
  montar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<{ data: T[]; error: unknown }> {
  const PAGINA = 1000;
  const linhas: T[] = [];
  for (let de = 0; de < 50_000; de += PAGINA) {
    const { data, error } = await montar(de, de + PAGINA - 1);
    if (error) return { data: linhas, error };
    linhas.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return { data: linhas, error: null };
}

export async function GET(request: Request) {
  const auth = await getEmpresaAutenticada();
  if (!auth) return NextResponse.json({ erro: "Usuário não autenticado." }, { status: 401 });

  const supabase = getSupabaseServiceClient();
  if (!supabase) return NextResponse.json({ erro: "Serviço indisponível." }, { status: 500 });

  const { searchParams } = new URL(request.url);
  // Teto de um ano: "?dias=1e9" dava uma data fora da faixa e o toISOString
  // derrubava a rota com 500. Sem dias, o mês corrente é o de Brasília — com
  // o relógio do servidor em UTC, o "Este mês" começava às 21h da véspera.
  const dias = Math.min(Number(searchParams.get("dias") ?? 0) || 0, 366);
  const agora = new Date();
  const desde =
    dias > 0
      ? new Date(agora.getTime() - dias * 86400_000)
      : new Date(inicioDoMesEmSaoPaulo(agora));
  const desdeIso = desde.toISOString();
  const desdeDia = desdeIso.slice(0, 10);

  const cfg = await carregarConfigRanking();
  const bonusMinimo = Number(cfg?.config?.bonus_crm_minimo ?? 80);
  const mfEntra = Boolean(cfg?.config?.mf_no_ranking_do_grupo);
  /*
   * As metas são do MÊS. Nos filtros "90 dias" e "12 meses" as de quantidade
   * e de dinheiro crescem na proporção do período — senão, em 12 meses,
   * qualquer um batia todas (revisão de 27/11/2026). Percentual, ticket e
   * ciclo não dependem do tamanho do período.
   */
  const fatorDoPeriodo = dias > 0 ? dias / 30 : 1;
  const escala = (medida: string) => {
    const u = unidadeDaMedida(medida);
    return fatorDoPeriodo !== 1 && (u === "quantidade" || medida === "faturamento") && medida !== "cancelamentos";
  };
  const criterios = (cfg?.criterios ?? []).map((c) =>
    escala(c.medida) ? { ...c, meta_mes: Math.max(1, Math.round(Number(c.meta_mes) * fatorDoPeriodo)) } : c,
  );

  const [
    { data: pessoas, error: erroPessoas },
    { data: vendas, error: erroVendas },
    { data: vendasAnteriores, error: erroVendasAnteriores },
    { data: relacionamentos, error: erroRelacionamentos },
    { data: atividades, error: erroAtividades },
    { data: avaliacoes, error: erroAvaliacoes },
    { data: oportunidades, error: erroOportunidades },
    { data: confirmados, error: erroConfirmados },
    { data: notasPosVenda, error: erroNotas },
    { data: indicados, error: erroIndicados },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id,nome,empresa")
      .in("cargo", CARGOS_QUE_VENDEM)
      .eq("ativo", true)
      .is("excluido_em", null),
    todasAsLinhas((de, ate) =>
      supabase
        .from("vendas")
        .select("id,owner_id,valor_fechado,valor,relacionamento_id,parceiro_id,percentual_parceiro,origem_lead,data,status,valor_original,oportunidade_id")
        .gte("data", desdeDia)
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase.from("vendas").select("id,relacionamento_id,oportunidade_id").lt("data", desdeDia).order("id").range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("relacionamentos")
        .select("id,owner_id,categoria,proximo_contato_em,ultimo_contato_em,created_at,origem_lead,origem")
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("atividades")
        .select("id,owner_id,tipo,titulo,relacionamento_id,origem,cliente_nome")
        .gte("created_at", desdeIso)
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("pedidos_avaliacao")
        .select("id,vendedor_id,enviado_em,aberto_em,confirmado_em")
        // Pela data do envio/abertura, não da venda: o pedido nasce na venda e
        // é mandado dias depois — o filtro por criado_em perdia quase tudo (27/11/2026).
        .or(`enviado_em.gte.${desdeIso},aberto_em.gte.${desdeIso},confirmado_em.gte.${desdeIso}`)
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("oportunidades")
        .select("id,owner_id,relacionamento_id,etapa,updated_at,data_perda")
        .order("id")
        .range(de, ate),
    ),
    // Sem filtro de data: a venda já confirmada num mês anterior não pode
    // contar de novo pela nota do pós-venda.
    todasAsLinhas((de, ate) =>
      supabase
        .from("pedidos_avaliacao")
        .select("id,venda_id,vendedor_id,confirmado_em")
        .not("confirmado_em", "is", null)
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("pos_vendas")
        .select("id,venda_id,vendedor_id,nota_avaliacao,pos_venda_realizado_em,updated_at")
        .not("nota_avaliacao", "is", null)
        .order("id")
        .range(de, ate),
    ),
    todasAsLinhas((de, ate) =>
      supabase
        .from("atividades")
        .select("id,relacionamento_id")
        .ilike("origem", "indica%")
        .not("relacionamento_id", "is", null)
        .order("id")
        .range(de, ate),
    ),
  ]);

  /*
   * Meta de faturamento do mês (atingimento da meta). A mesma régua do Meu
   * Dia e do agente de metas: a tabela "metas" manda; o compromisso aprovado
   * vale quando ela não tem a pessoa. Antes só o compromisso era lido e o
   * critério sumia para todo mundo (revisão de 27/11/2026).
   */
  const mesAtual = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const [{ data: compromissos }, { data: metasDoMes }] = await Promise.all([
    supabase
      .from("compromissos_mensais")
      .select("vendedor_id, meta_faturamento")
      .eq("mes", mesAtual)
      .eq("status", "aprovado"),
    supabase.from("metas").select("owner_id, valor_meta").eq("mes", mesAtual),
  ]);
  const metaDeFaturamento = new Map<string, number>();
  for (const c of compromissos ?? []) {
    if (Number(c.meta_faturamento) > 0) metaDeFaturamento.set(String(c.vendedor_id), Number(c.meta_faturamento) * fatorDoPeriodo);
  }
  for (const m of metasDoMes ?? []) {
    if (Number(m.valor_meta) > 0) metaDeFaturamento.set(String(m.owner_id), Number(m.valor_meta) * fatorDoPeriodo);
  }

  /*
   * Só o erro das pessoas era olhado. Uma página de vendas que falhasse
   * devolvia o que já tinha lido, e o ranking saía com faturamento a menos —
   * decidindo bônus em cima de número cortado, sem ninguém saber.
   */
  const erroDados =
    erroVendas || erroVendasAnteriores || erroRelacionamentos || erroAtividades || erroAvaliacoes || erroOportunidades ||
    erroConfirmados || erroNotas || erroIndicados;
  if (erroPessoas || erroDados) {
    if (erroDados) console.error("[ranking/geral] leitura incompleta:", erroDados);
    return NextResponse.json({ erro: "Não consegui carregar o ranking." }, { status: 500 });
  }

  // O gestor da MF sempre vê a própria equipe; quem é de loja só vê a MF
  // quando a chave está ligada.
  const souDaMF = auth.empresa === MF;
  const time = (pessoas ?? [])
    .filter((p) => mfEntra || souDaMF || p.empresa !== MF)
    .map((p) => ({
      id: p.id,
      nome: p.nome ?? "Sem nome",
      loja: p.empresa ?? "Sem loja",
    }));

  const insumos: Insumos = {
    vendas: (vendas ?? []) as Insumos["vendas"],
    vendasAnteriores: (vendasAnteriores ?? []) as Insumos["vendasAnteriores"],
    relacionamentos: (relacionamentos ?? []) as Insumos["relacionamentos"],
    atividades: (atividades ?? []) as Insumos["atividades"],
    avaliacoes: (avaliacoes ?? []) as Insumos["avaliacoes"],
    oportunidades: (oportunidades ?? []) as Insumos["oportunidades"],
    metaDeFaturamento,
    avaliacoesFeitas: avaliacoesFeitas(confirmados, notasPosVenda),
    clientesIndicados: new Set(indicados.map((a) => a.relacionamento_id as string)),
    /*
     * Sem funil específico aqui de propósito: este ranking é do GRUPO, com as
     * quatro lojas juntas, e cada uma pode ter o seu. O único uso do funil na
     * nota é saber qual etapa significa venda fechada, e para isso o desenho
     * padrão responde certo tanto para o nome novo quanto para o antigo. Se um
     * dia uma loja chamar a etapa de ganho de outra coisa, é aqui que se passa
     * o funil dela.
     */
  };

  const notas = time
    .map((p) => calcularNota(p, criterios, insumos, desdeIso, bonusMinimo))
    .sort((a, b) => b.nota - a.nota || a.nome.localeCompare(b.nome, "pt-BR"))
    .map((n, i) => ({ ...n, posicao: i + 1 }));

  // Uma disputa por critério, para quem quiser ver o detalhe de cada frente.
  const rankings = criterios
    .filter((c) => c.ativo && MEDIDAS_CONHECIDAS.has(c.medida))
    .map((c) => ({
      id: c.id,
      titulo: c.titulo,
      descricao: c.descricao || ajudaDaMedida(c.medida),
      medida: c.medida,
      unidade: unidadeDaMedida(c.medida),
      /** Menor é melhor (ciclo, cancelamentos): o primeiro é o de menor valor. */
      inversa: MEDIDAS_INVERSAS.has(c.medida),
      linhas: comPosicao(notas
        .map((n) => {
          const parcela = n.parcelas.find((p) => p.criterioId === c.id);
          return {
            id: n.vendedorId,
            nome: n.nome,
            loja: n.loja,
            valor: parcela?.feito ?? 0,
            semDado: !parcela || !!parcela.semDado,
          };
        })
        // Sem dado vai para o fim (não é "zero"); nas inversas, menor ganha.
        .sort(
          (a, b) =>
            Number(a.semDado) - Number(b.semDado) ||
            (MEDIDAS_INVERSAS.has(c.medida) ? a.valor - b.valor : b.valor - a.valor) ||
            a.nome.localeCompare(b.nome, "pt-BR"),
        )),
    }));

  const vendasValidas = insumos.vendas.filter((v) => !/cancel/i.test(v.status ?? ""));
  // Formato antigo, que as telas atuais ainda consomem.
  const ranking = notas.map((n) => ({
    id: n.vendedorId,
    nome: n.nome,
    empresa: n.loja,
    posicao: n.posicao,
    pontos: n.nota,
    nota: n.nota,
    crmEmDia: n.crmEmDia,
    bonus: n.bonus,
    // A mesma conta do critério "faturamento" da nota (src/lib/kpis.ts): a
    // fatia de cada um na venda em dupla. Filtrar pelo dono dava a venda
    // inteira a ele e nada ao parceiro, e esta coluna não batia com a nota.
    // Sem as canceladas, como a nota.
    faturamento: totalVendido(vendasValidas, n.vendedorId),
    vendas: quantidadeDeVendas(vendasValidas, n.vendedorId),
    atividades: insumos.atividades.filter((a) => a.owner_id === n.vendedorId && ehAtividadeDoVendedor(a)).length,
    relacionamentos: insumos.relacionamentos.filter((r) => r.owner_id === n.vendedorId).length,
  }));

  return NextResponse.json({
    ranking,
    notas,
    rankings,
    criterios,
    eu: auth.userId,
    periodo: dias > 0 ? `Últimos ${dias} dias` : "Este mês",
    bonus: {
      crmMinimo: bonusMinimo,
      descricao: cfg?.config?.bonus_descricao ?? "Bônus mensal da equipe",
    },
    mfNoRanking: mfEntra,
  });
}
