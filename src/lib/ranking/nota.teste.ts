/**
 * A nota do ranking (revisão de 27/11/2026).
 *
 * Rodar com:
 *   node --experimental-strip-types --no-warnings --import <reg.mjs> src/lib/ranking/nota.teste.ts
 */
import { calcularNota, type Criterio, type Insumos } from "./nota";
import { avaliacoesFeitas, comPosicao, criterioDoBanco, criteriosRepetidos, MEDIDAS, medidaParaOBanco } from "./medidas";

let passou = 0;
const falhas: string[] = [];
function conferir(oque: string, real: unknown, esperado: unknown) {
  const a = JSON.stringify(real);
  const b = JSON.stringify(esperado);
  if (a === b) passou += 1;
  else falhas.push(`${oque}\n  esperado: ${b}\n  veio:     ${a}`);
}

const DESDE = "2026-11-01T03:00:00.000Z";
const P = { id: "p1", nome: "Jeferson", loja: "LF Lareiras" };
const crit = (medida: string, peso: number, meta: number, extra: Partial<Criterio> = {}): Criterio => ({
  id: medida,
  medida,
  titulo: medida,
  descricao: null,
  peso,
  meta_mes: meta,
  categoria_alvo: null,
  ativo: true,
  ordem: 1,
  ...extra,
});
const base = (): Insumos => ({
  vendas: [],
  vendasAnteriores: [],
  relacionamentos: [],
  atividades: [],
  avaliacoes: [],
  oportunidades: [],
});
const feito = (medida: string, d: Insumos, extra: Partial<Criterio> = {}) =>
  calcularNota(P, [crit(medida, 1, 1, extra)], d, DESDE, 80).parcelas[0];

// ---- avaliações pela data do envio/abertura (o bug: filtrava pela data da venda)
{
  const d = base();
  d.avaliacoes = [
    { vendedor_id: "p1", enviado_em: "2026-11-23T12:00:00Z", aberto_em: null, confirmado_em: null }, // venda de outubro, enviada em novembro
    { vendedor_id: "p1", enviado_em: "2026-10-20T12:00:00Z", aberto_em: null, confirmado_em: null }, // enviada em outubro
    { vendedor_id: "p1", enviado_em: null, aberto_em: "2026-11-23T15:00:00Z", confirmado_em: null }, // aberta sem envio registrado
  ];
  conferir("enviadas no mês (inclui aberta sem envio registrado)", feito("avaliacao_enviada", d).feito, 2);
  conferir("recebidas no mês", feito("avaliacao_conquistada", d).feito, 1);
}

// ---- negociação saiu: critério antigo no banco é ignorado
{
  const nota = calcularNota(P, [crit("negociacao", 2, 5), crit("venda_nova", 1, 1)], base(), DESDE, 80);
  conferir("negociação não entra na nota", nota.parcelas.map((p) => p.titulo), ["venda_nova"]);
}

// ---- indicação: um por cliente
{
  const d = base();
  d.atividades = [
    { owner_id: "p1", tipo: "Visita", origem: "Indicação", relacionamento_id: "r1" },
    { owner_id: "p1", tipo: "Ligação", origem: "Indicação", relacionamento_id: "r1" },
    { owner_id: "p1", tipo: "Visita", origem: "Indicação", cliente_nome: "Ana" },
    { owner_id: "p1", tipo: "Visita", origem: "Loja", relacionamento_id: "r9" },
  ];
  conferir("indicação conta cliente, não atividade", feito("indicacao", d).feito, 2);
}

// ---- prospecção: não conta contato do WhatsApp nem cadastro na hora da venda
{
  const d = base();
  d.relacionamentos = [
    { id: "r1", owner_id: "p1", categoria: "Arquiteto", proximo_contato_em: null, ultimo_contato_em: null, created_at: "2026-11-05T12:00:00Z", origem: "Cadastro" },
    { id: "r2", owner_id: "p1", categoria: "Cliente Final", proximo_contato_em: null, ultimo_contato_em: null, created_at: "2026-11-06T12:00:00Z", origem: "WhatsApp" },
    { id: "r3", owner_id: "p1", categoria: "Cliente Final", proximo_contato_em: null, ultimo_contato_em: null, created_at: "2026-11-10T13:00:00Z", origem: null },
    { id: "r4", owner_id: "p1", categoria: "Cliente Final", proximo_contato_em: null, ultimo_contato_em: null, created_at: "2026-11-07T12:00:00Z", origem_lead: "marketing" },
  ];
  d.vendas = [
    { owner_id: "p1", valor: 1000, valor_fechado: 1000, relacionamento_id: "r3", parceiro_id: null, percentual_parceiro: null, data: "2026-11-10" },
    { owner_id: "p1", valor: 2000, valor_fechado: 2000, relacionamento_id: "r1", parceiro_id: null, percentual_parceiro: null, data: "2026-11-20" },
  ];
  d.atividades = [{ owner_id: "p1", tipo: "Prospecção", relacionamento_id: "r7" }];
  conferir("prospecção: r1 trazido + r7 prospectado (fora WhatsApp, cadastro na venda e anúncio)", feito("prospeccao", d).feito, 2);
  conferir("prospecção que fechou: só a venda do cliente trazido antes", feito("prospeccao_fechada", d).feito, 1);
  conferir("ticket médio", feito("ticket_medio", d).feito, 1500);
}

// ---- KPIs: inverso e sem dado
{
  const d = base();
  const semVenda = calcularNota(P, [crit("ticket_medio", 1, 1000), crit("venda_nova", 1, 2)], d, DESDE, 80);
  conferir("sem venda: ticket fica fora da conta (não zera a nota)", semVenda.parcelas[0].semDado, true);
  d.vendas = [{ owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, status: "cancelada", data: "2026-11-02" }];
  conferir("cancelamento acima do teto 0 perde o ponto", feito("cancelamentos", d, { meta_mes: 0 }).pontos, 0);
  conferir("sem venda: cancelamento fica fora da conta (não ganha o ponto de graça)", feito("cancelamentos", base(), { meta_mes: 1 }).semDado, true);
  const ok = base();
  ok.vendas = [{ owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, status: "fechada", data: "2026-11-02" }];
  conferir("vendeu e não cancelou leva o ponto", feito("cancelamentos", ok, { meta_mes: 1 }).pontos, 1);
  const perdida = base();
  perdida.vendas = [{ owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, status: "fechada", data: "2026-11-02", oportunidade_id: "o1" }];
  perdida.oportunidades = [{ id: "o1", owner_id: "p1", relacionamento_id: null, etapa: "Perdidos" }];
  conferir("venda cujo negócio voltou para Perdidos conta como cancelada", feito("cancelamentos", perdida, { meta_mes: 1 }).feito, 1);
  const auto = base();
  auto.vendas = [{ owner_id: "p1", valor: 1000, valor_fechado: 1000, valor_original: 1000, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, status: "aguardando_detalhes", data: "2026-11-02" }];
  conferir("venda automática (sem detalhes) não entra em preço mantido", feito("preco_mantido", auto).semDado, true);
  const r = base();
  r.relacionamentos = [{ id: "r1", owner_id: "p1", categoria: null, proximo_contato_em: null, ultimo_contato_em: null, created_at: "2026-10-01T15:00:00Z" }];
  r.vendas = [{ owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id: "r1", parceiro_id: null, percentual_parceiro: null, data: "2026-11-30" }];
  const ciclo = feito("ciclo_medio", r, { meta_mes: 30 });
  conferir("ciclo de 60 dias com teto 30 leva metade", [ciclo.feito, Math.round(ciclo.pontos * 100) / 100], [60, 0.5]);
  const v = base();
  v.vendas = [{ owner_id: "p1", valor: 900, valor_fechado: 900, valor_original: 1000, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, data: "2026-11-02" }];
  conferir("preço mantido", feito("preco_mantido", v).feito, 90);
  v.metaDeFaturamento = new Map([["p1", 1800]]);
  conferir("atingimento da meta", feito("atingimento_meta", v).feito, 50);
  const c = base();
  c.oportunidades = [
    { owner_id: "p1", relacionamento_id: null, etapa: "Fechamento", updated_at: "2026-11-05T12:00:00Z" },
    { owner_id: "p1", relacionamento_id: null, etapa: "Pós-venda", updated_at: "2026-11-06T12:00:00Z" },
    { owner_id: "p1", relacionamento_id: null, etapa: "Perdidos", updated_at: "2026-11-07T12:00:00Z" },
    { owner_id: "p1", relacionamento_id: null, etapa: "Perdidos", updated_at: "2026-10-07T12:00:00Z" },
  ];
  const venda = { owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, data: "2026-11-05" };
  c.vendas = [venda, venda];
  conferir("conversão: 2 ganhos, 1 perdido no mês", feito("conversao", c).feito, 67);
}

// ---- 16/12/2026: "está puxando a mesma avaliação, positiva e negativa"
{
  const d = base();
  d.avaliacoes = [{ vendedor_id: "p1", enviado_em: null, aberto_em: "2026-11-23T15:00:00Z", confirmado_em: null }];
  conferir("só abriu o link: nem positiva nem negativa", [feito("avaliacao_positiva", d).feito, feito("avaliacao_negativa", d).feito], [0, 0]);
  d.avaliacoesFeitas = avaliacoesFeitas(
    [
      { venda_id: "v1", vendedor_id: "p1", confirmado_em: "2026-11-10T12:00:00Z" },
      { venda_id: "v2", vendedor_id: "p1", confirmado_em: "2026-11-11T12:00:00Z" },
      { venda_id: "v3", vendedor_id: "p1", confirmado_em: "2026-10-11T12:00:00Z" },
    ],
    [
      { venda_id: "v2", vendedor_id: "p1", nota_avaliacao: 3, pos_venda_realizado_em: "2026-11-12T12:00:00Z", updated_at: null },
      { venda_id: "v3", vendedor_id: "p1", nota_avaliacao: 1, pos_venda_realizado_em: "2026-11-12T12:00:00Z", updated_at: null },
      { venda_id: "v4", vendedor_id: "p1", nota_avaliacao: 5, pos_venda_realizado_em: null, updated_at: "2026-11-20T12:00:00Z" },
    ],
  );
  conferir("positiva: v1 confirmada sem nota e v4 com 5 estrelas", feito("avaliacao_positiva", d).feito, 2);
  conferir("negativa: só v2 (v3 é de outubro e não conta de novo)", feito("avaliacao_negativa", d).feito, 1);
}

// ---- indicação que chegou x indicação que fechou
{
  const d = base();
  d.atividades = [{ owner_id: "p1", tipo: "Visita", origem: "Indicação", relacionamento_id: "r1" }];
  conferir("indicação sem venda não é fechamento", [feito("indicacao", d).feito, feito("indicacao_fechada", d).feito], [1, 0]);
  d.clientesIndicados = new Set(["r5"]);
  const venda = (relacionamento_id: string | null, origem_lead: string | null = null) => ({ owner_id: "p1", valor: 100, valor_fechado: 100, relacionamento_id, origem_lead, parceiro_id: null, percentual_parceiro: null, data: "2026-11-20" });
  d.vendas = [venda("r1"), venda("r5"), venda(null, "indicacao"), venda("r9")];
  conferir("indicação que fechou: do mês, de meses antes e pela origem da venda", feito("indicacao_fechada", d).feito, 3);
}

// ---- fases do funil: o que o vendedor fez, um por cliente, sem a IA
{
  const d = base();
  const a = (titulo: string, relacionamento_id: string, tipo = "Outro", origem: string | null = null) => ({ owner_id: "p1", tipo, titulo, relacionamento_id, origem });
  d.atividades = [
    a("Oportunidade movida: Prospecção → Qualificação e Abordagem", "r1"),
    a("Ligação para Ana", "r1", "Ligação"),
    a("IA moveu no pipeline: Prospecção → Qualificação e Abordagem", "r2", "WhatsApp", "whatsapp_ia"),
    a("Oportunidade movida: Negociação → Qualificação e Abordagem", "r3"),
    a("Etapa alterada no WhatsApp: Prospecção → Apresentação", "r4", "WhatsApp", "whatsapp_ia"),
    a("Visita ao showroom", "r5", "Visita"),
    a("Oportunidade movida: Apresentação → Follow-up", "r5"),
  ];
  conferir("qualificação: r1 uma vez; IA e volta de etapa não contam", feito("qualificacao", d).feito, 1);
  conferir("apresentação e follow-up: r4 e r5", feito("apresentacao", d).feito, 2);
}

// ---- conversão pela data da venda; quanto falta para a meta
{
  const d = base();
  d.oportunidades = [{ id: "o1", owner_id: "p1", relacionamento_id: null, etapa: "Pós-venda", updated_at: "2026-11-20T12:00:00Z" }];
  conferir("card vendido antes e mexido agora não é conversão do mês", feito("conversao", d).semDado, true);
  conferir("sem meta aprovada: fora da conta", feito("nao_atingimento", d).semDado, true);
  d.metaDeFaturamento = new Map([["p1", 1000]]);
  d.vendas = [{ owner_id: "p1", valor: 400, valor_fechado: 400, relacionamento_id: null, parceiro_id: null, percentual_parceiro: null, data: "2026-11-20" }];
  conferir("faltam 60% da meta", feito("nao_atingimento", d).feito, 60);
}

// ---- configuração: ida e volta do banco, repetidas e empate
{
  // A lista que o banco aceita (migração 118).
  const aceitas = "avaliacao_conquistada avaliacao_enviada recompra prospeccao_fechada venda_nova venda_lead faturamento prospeccao lead_recebido negociacao atividades crm_em_dia indicacao ticket_medio conversao preco_mantido ciclo_medio cancelamentos atingimento_meta".split(" ");
  const ruins = MEDIDAS.filter((m) => {
    const g = medidaParaOBanco(m.valor, null);
    return !aceitas.includes(g.medida) || criterioDoBanco(g).medida !== m.valor;
  });
  conferir("toda medida grava numa aceita pelo banco e volta igual", ruins.map((m) => m.valor), []);
  conferir("categoria da prospecção é mantida", criterioDoBanco(medidaParaOBanco("prospeccao", "Arquiteto")), { medida: "prospeccao", categoria_alvo: "Arquiteto" });
  const c = (titulo: string, medida: string, ativo = true, categoria_alvo: string | null = null) => ({ titulo, medida, ativo, categoria_alvo });
  conferir(
    "avisa só critérios ligados que contam o mesmo",
    criteriosRepetidos([c("A", "indicacao"), c("B", "indicacao"), c("C", "indicacao", false), c("D", "prospeccao"), c("E", "prospeccao", true, "Arquiteto")]),
    [["A", "B"]],
  );
  conferir("empate divide a posição", comPosicao([3, 1, 1, 0].map((valor) => ({ valor, semDado: false }))).map((l) => l.posicao), [1, 2, 2, 4]);
}

if (falhas.length) {
  console.error(`${falhas.length} verificação(ões) falharam:\n\n${falhas.join("\n\n")}`);
  process.exit(1);
}
console.log(`${passou}/${passou} verificações passaram`);
