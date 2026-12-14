import type {
  Atividade,
  CategoriaRelacionamento,
  Etapa,
  MotivoPerda,
  Oportunidade,
  Probabilidade,
  Relacionamento,
  TemperaturaRelacionamento,
  Venda,
} from "@/lib/types";
import { diasParadoDaLinha } from "@/lib/oportunidade-parada";
import { normalizarTipoAtividade } from "@/lib/tipo-atividade";

function texto(valor: unknown): string | undefined {
  return typeof valor === "string" && valor.trim() ? valor : undefined;
}

function numero(valor: unknown): number | undefined {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string" && valor.trim()) {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : undefined;
  }
  return undefined;
}

export function relacionamentoDoBanco(
  linha: Record<string, unknown>,
): Relacionamento {
  return {
    id: linha.id as string,
    vendedorId:
      (linha.vendedor_id as string) ?? (linha.owner_id as string) ?? "",
    ownerId: linha.owner_id as string,
    empresa: texto(linha.empresa),
    nome: texto(linha.nome) ?? "Relacionamento sem nome",
    categoria: linha.categoria as CategoriaRelacionamento,
    origem: texto(linha.origem),
    origemLead: (texto(linha.origem_lead) as Relacionamento["origemLead"]) ?? null,
    campanhaId: texto(linha.campanha_id) ?? null,
    temperatura: linha.temperatura as TemperaturaRelacionamento,
    telefone: texto(linha.telefone),
    email: texto(linha.email),
    cidade: texto(linha.cidade),
    endereco: texto(linha.endereco),
    responsavel: texto(linha.responsavel),
    observacao: texto(linha.observacao),
    estado: texto(linha.estado),
    ultimoContato: texto(linha.ultimo_contato),
    ultimoContatoEm: texto(linha.ultimo_contato_em),
    proximoContato: texto(linha.proximo_contato) ?? "a definir",
    proximoContatoEm: texto(linha.proximo_contato_em),
    valor: numero(linha.valor),
    valorGerado: numero(linha.valor_gerado),
    parceiroId: texto(linha.parceiro_id) ?? null,
    percentualParceiro: numero(linha.percentual_parceiro) ?? null,
    parceriaEm: texto(linha.parceria_em) ?? null,
    parceriaMotivo: texto(linha.parceria_motivo) ?? null,
    criadoEm: texto(linha.created_at),
    atualizado: texto(linha.updated_at),
    tags: Array.isArray(linha.tags) ? (linha.tags as string[]) : [],
  };
}

export function relacionamentoParaBanco(dados: Omit<Relacionamento, "id">) {
  return {
    nome: dados.nome.trim(),
    categoria: dados.categoria,
    origem: dados.origem || null,
    origem_lead: dados.origemLead || null,
    campanha_id: dados.campanhaId || null,
    telefone: dados.telefone?.trim() || null,
    email: dados.email?.trim().toLowerCase() || null,
    cidade: dados.cidade?.trim() || null,
    endereco: dados.endereco?.trim() || null,
    responsavel: dados.responsavel?.trim() || null,
    observacao: dados.observacao?.trim() || null,
    estado: dados.estado?.trim() || null,
    temperatura: dados.temperatura,
    ultimo_contato: dados.ultimoContato || null,
    ultimo_contato_em: dados.ultimoContatoEm || null,
    proximo_contato: dados.proximoContato || "a definir",
    proximo_contato_em: dados.proximoContatoEm || null,
    parceiro_id: dados.parceiroId || null,
    percentual_parceiro: dados.parceiroId
      ? Math.min(Math.max(Number(dados.percentualParceiro ?? 50), 0), 100)
      : 50,
    parceria_em: dados.parceriaEm || null,
    parceria_motivo: dados.parceriaMotivo || null,
  };
}

export function oportunidadeDoBanco(
  linha: Record<string, unknown>,
): Oportunidade {
  return {
    id: linha.id as string,
    cliente: texto(linha.cliente) ?? "Cliente sem nome",
    valor: numero(linha.valor) ?? 0,
    etapa: linha.etapa as Etapa,
    probabilidade: linha.probabilidade as Probabilidade,
    produto: texto(linha.produto),
    descricao: texto(linha.descricao),
    motivoPerda: (linha.motivo_perda as MotivoPerda | null) || null,
    descricaoPerda: texto(linha.descricao_perda) || null,
    dataPerda: texto(linha.data_perda) || null,
    relacionamentoId: texto(linha.relacionamento_id),
    ownerId: linha.owner_id as string,
    ownerNome: texto(linha.owner_nome),
    criadoEm: texto(linha.created_at),
    atualizado: texto(linha.updated_at),
    empresa: texto(linha.empresa),
    // Calculado da última alteração (updated_at); a coluna dias_parado não é
    // mantida por ninguém e estava em 0 em todos os negócios.
    diasParado: diasParadoDaLinha({
      updated_at: texto(linha.updated_at),
      created_at: texto(linha.created_at),
    }),
    orcamentoPath: texto(linha.orcamento_path) || null,
    orcamentoNome: texto(linha.orcamento_nome) || null,
    parceiroId: texto(linha.parceiro_id) ?? null,
    percentualParceiro: numero(linha.percentual_parceiro) ?? null,
  };
}

export function oportunidadeParaBanco(
  dados: Omit<Oportunidade, "id" | "diasParado">,
) {
  return {
    empresa: dados.empresa,
    cliente: dados.cliente.trim(),
    produto: dados.produto?.trim() || null,
    descricao: dados.descricao?.trim() || null,
    valor: dados.valor,
    etapa: dados.etapa,
    probabilidade: dados.probabilidade,
    motivo_perda: dados.motivoPerda ?? null,
    descricao_perda: dados.descricaoPerda ?? null,
    data_perda: dados.dataPerda ?? null,
    relacionamento_id: dados.relacionamentoId || null,
    parceiro_id: dados.parceiroId || null,
    percentual_parceiro: dados.parceiroId
      ? Math.min(Math.max(Number(dados.percentualParceiro ?? 50), 0), 100)
      : 50,
  };
}

export function vendaDoBanco(linha: Record<string, unknown>): Venda {
  return {
    id: linha.id as string,
    vendedorId:
      (linha.vendedor_id as string) ?? (linha.owner_id as string) ?? "",
    cliente: texto(linha.cliente) ?? "Cliente sem nome",
    valor: numero(linha.valor_fechado) ?? numero(linha.valor) ?? 0,
    valorOriginal: numero(linha.valor_original),
    valorFechado: numero(linha.valor_fechado),
    descontoValor: numero(linha.desconto_valor),
    descontoPercentual: numero(linha.desconto_percentual),
    formaPagamento: texto(linha.forma_pagamento),
    quantidadeParcelas: numero(linha.quantidade_parcelas),
    valorParcela: numero(linha.valor_parcela),
    entradaValor: numero(linha.entrada_valor),
    taxaFinanceira: numero(linha.taxa_financeira),
    comissaoBase: numero(linha.comissao_base),
    comissaoPercentual: numero(linha.comissao_percentual),
    comissaoValor: numero(linha.comissao_valor),
    tipo: texto(linha.forma_pagamento) ?? texto(linha.tipo),
    produto: texto(linha.produto),
    descricao: texto(linha.descricao),
    origem: texto(linha.origem),
    data: texto(linha.data) ?? "",
    loja: texto(linha.loja),
    empresa: texto(linha.empresa),
    relacionamentoId: texto(linha.relacionamento_id),
    oportunidadeId: texto(linha.oportunidade_id),
    indicadorId: texto(linha.indicador_id),
    ownerId: linha.owner_id as string,
    parceiroId: texto(linha.parceiro_id) ?? null,
    percentualParceiro: numero(linha.percentual_parceiro) ?? null,
    status: texto(linha.status),
    criadoEm: texto(linha.created_at),
    atualizado: texto(linha.updated_at),
  };
}

export function vendaParaBanco(dados: Omit<Venda, "id">) {
  const valorFechado = dados.valorFechado ?? dados.valor;
  const valorOriginal = dados.valorOriginal ?? valorFechado;
  const descontoValor = Math.max(
    dados.descontoValor ?? valorOriginal - valorFechado,
    0,
  );
  const descontoPercentual =
    dados.descontoPercentual ??
    (valorOriginal > 0 ? (descontoValor / valorOriginal) * 100 : 0);
  const quantidadeParcelas = Math.max(dados.quantidadeParcelas ?? 1, 1);
  const entradaValor = Math.max(dados.entradaValor ?? 0, 0);
  const valorParcela =
    dados.valorParcela ??
    Math.max(valorFechado - entradaValor, 0) / quantidadeParcelas;
  const comissaoBase = dados.comissaoBase ?? valorFechado;
  const comissaoValor =
    dados.comissaoValor ??
    (dados.comissaoPercentual !== undefined
      ? (comissaoBase * dados.comissaoPercentual) / 100
      : undefined);

  return {
    cliente: dados.cliente.trim(),
    produto: dados.produto?.trim() || null,
    valor: valorFechado,
    valor_original: valorOriginal,
    valor_fechado: valorFechado,
    desconto_valor: descontoValor,
    desconto_percentual: descontoPercentual,
    forma_pagamento: dados.formaPagamento || dados.tipo || null,
    quantidade_parcelas: quantidadeParcelas,
    valor_parcela: valorParcela,
    entrada_valor: entradaValor,
    taxa_financeira: dados.taxaFinanceira ?? 0,
    comissao_base: comissaoBase,
    comissao_percentual: dados.comissaoPercentual ?? null,
    comissao_valor: comissaoValor ?? null,
    origem: dados.origem || null,
    data: dados.data,
    loja: dados.loja || null,
    empresa: dados.empresa,
    relacionamento_id: dados.relacionamentoId || null,
    oportunidade_id: dados.oportunidadeId || null,
    indicador_id: dados.indicadorId || null,
    // Atendimento em dupla. O percentual só é gravado quando existe parceiro:
    // percentual sem parceiro seria um desconto fantasma na conta de quem
    // vendeu, e o parceiro sem percentual é legítimo (entrou no atendimento
    // mas a dupla combinou que o valor fica com um só).
    parceiro_id: dados.parceiroId || null,
    percentual_parceiro: dados.parceiroId
      ? Math.min(Math.max(Number(dados.percentualParceiro ?? 0), 0), 100)
      : 0,
    status: dados.status || null,
    descricao: dados.descricao?.trim() || null,
  };
}

export function atividadeDoBanco(linha: Record<string, unknown>): Atividade {
  return {
    id: linha.id as string,
    vendedorId:
      (linha.vendedor_id as string) ?? (linha.owner_id as string) ?? "",
    empresa: texto(linha.empresa),
    // "E-mail" (gravado pelo rótulo do botão) e "Email" são o mesmo tipo.
    tipo: normalizarTipoAtividade(linha.tipo as string),
    subtipo: texto(linha.subtipo),
    titulo: texto(linha.titulo) ?? "Atividade",
    contexto: texto(linha.contexto) ?? "",
    anotacoes: texto(linha.observacao),
    resultado: texto(linha.resultado),
    objetivo: texto(linha.objetivo),
    proximoPasso: texto(linha.proximo_passo),
    quando: texto(linha.ocorrida_em) ?? texto(linha.created_at) ?? "",
    ocorridaEm: texto(linha.ocorrida_em) ?? texto(linha.created_at),
    proximoContatoEm: texto(linha.proximo_contato_em),
    relacionamentoId: texto(linha.relacionamento_id),
    clienteNome: texto(linha.cliente_nome),
    clienteTelefone: texto(linha.cliente_telefone),
    clienteEmail: texto(linha.cliente_email),
    clienteCategoria: linha.cliente_categoria as
      | CategoriaRelacionamento
      | undefined,
    origem: texto(linha.origem),
    latitude: numero(linha.latitude),
    longitude: numero(linha.longitude),
    precisaoMetros: numero(linha.precisao_metros),
    endereco: texto(linha.endereco),
    localizacaoCapturadaEm: texto(linha.localizacao_capturada_em),
    origemDispositivo: texto(linha.origem_dispositivo),
    metadata:
      linha.metadata && typeof linha.metadata === "object"
        ? (linha.metadata as Record<string, unknown>)
        : undefined,
    criadoEm: texto(linha.created_at) ?? new Date().toISOString(),
    atualizado: texto(linha.updated_at),
    ownerId: linha.owner_id as string,
  };
}

export function atividadeParaBanco(dados: Omit<Atividade, "id">) {
  return {
    // Grava sempre o nome do código ("Email", nunca "E-mail").
    tipo: normalizarTipoAtividade(dados.tipo),
    subtipo: dados.subtipo || null,
    titulo: dados.titulo,
    contexto: dados.contexto || null,
    observacao: dados.anotacoes || null,
    resultado: dados.resultado || null,
    objetivo: dados.objetivo || null,
    proximo_passo: dados.proximoPasso || null,
    ocorrida_em: dados.ocorridaEm || dados.quando || new Date().toISOString(),
    proximo_contato_em: dados.proximoContatoEm || null,
    relacionamento_id: dados.relacionamentoId || null,
    cliente_nome: dados.clienteNome || dados.contexto || null,
    cliente_telefone: dados.clienteTelefone || null,
    cliente_email: dados.clienteEmail?.trim().toLowerCase() || null,
    cliente_categoria: dados.clienteCategoria || null,
    origem: dados.origem || null,
    latitude: dados.latitude ?? null,
    longitude: dados.longitude ?? null,
    precisao_metros: dados.precisaoMetros ?? null,
    endereco: dados.endereco || null,
    localizacao_capturada_em: dados.localizacaoCapturadaEm || null,
    origem_dispositivo: dados.origemDispositivo || null,
    metadata: dados.metadata || {},
    empresa: dados.empresa,
  };
}
