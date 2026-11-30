/**
 * Nota diária da supervisão da AURA (0 a 100), que aparece na ficha do
 * vendedor em Gestor › Equipe.
 *
 * Antes: 100 menos 15 pontos POR ITEM de risco (cada follow-up vencido,
 * cada contato esfriando, cada negócio parado). Todo vendedor com carteira
 * tem mais de sete pendências, então a nota dava 0 para os dez vendedores,
 * todos os dias (30/11/2026), e não dizia nada.
 *
 * Agora o desconto é por TIPO de problema, proporcional ao tamanho dele e
 * com teto em cada tipo: quem tem 20 follow-ups vencidos perde mais do que
 * quem tem 2, e só zera quem está mal em tudo ao mesmo tempo.
 */
export interface SinaisDaSupervisao {
  /** Follow-ups com a data marcada já vencida. */
  followupsVencidos: number;
  /** Contatos há 15 dias ou mais sem conversa registrada. */
  contatosEsfriando: number;
  /** Negócios em aberto parados há 7 dias ou mais. */
  negociosParados: number;
  /** Atividades registradas nos últimos 7 dias. */
  atividadesNaSemana: number;
}

/** Peso máximo de cada tipo e quantos itens já levam o desconto inteiro. */
export const REGUA_DA_NOTA = {
  followupsVencidos: { peso: 30, teto: 20 },
  contatosEsfriando: { peso: 15, teto: 20 },
  negociosParados: { peso: 25, teto: 10 },
  semAtividade: 40,
  ritmoBaixo: 20,
} as const;

function proporcional(n: number, { peso, teto }: { peso: number; teto: number }): number {
  return peso * Math.min(1, Math.max(0, n) / teto);
}

export function notaDaSupervisao(s: SinaisDaSupervisao): number {
  const r = REGUA_DA_NOTA;
  const desconto =
    proporcional(s.followupsVencidos, r.followupsVencidos) +
    proporcional(s.contatosEsfriando, r.contatosEsfriando) +
    proporcional(s.negociosParados, r.negociosParados) +
    (s.atividadesNaSemana === 0 ? r.semAtividade : s.atividadesNaSemana < 3 ? r.ritmoBaixo : 0);
  return Math.max(0, Math.min(100, Math.round(100 - desconto)));
}
