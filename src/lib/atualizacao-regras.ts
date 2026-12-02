/**
 * Quando o AURA se atualiza sozinho para a versão nova.
 *
 * 02/12/2026: vendedor leigo não sabe fechar e abrir o app (PWA) e ficava dias
 * na versão velha — o Alexsander viu a janela cinza antiga depois de ela já ter
 * sido trocada. Antes só recarregava ao voltar para o app depois de 1 minuto
 * fora; com o app na frente mostrava uma faixa que a pessoa ignorava.
 *
 * Agora, havendo versão nova, recarrega sozinho quando:
 *   - a pessoa volta para o app (estava em segundo plano, por qualquer tempo);
 *   - troca de tela dentro do app (o próximo clique já abre na versão nova);
 *   - o app está parado: ninguém digitou nada nos últimos 2 minutos e não há
 *     janela (confirmação, formulário em caixa) aberta.
 * Nunca recarrega enquanto a pessoa está digitando ou com uma janela aberta —
 * aí fica a faixa "Atualizar agora" até um desses momentos chegar.
 */
export type Decisao = "recarregar" | "faixa" | "nada";

export const PARADO_PARA_ATUALIZAR_MS = 2 * 60_000;

export function decidirAtualizacao(s: {
  versaoMudou: boolean;
  motivo: "voltou" | "trocou-de-tela" | "relogio" | "abriu";
  msDesdeUltimaDigitacao: number;
  temJanelaAberta: boolean;
}): Decisao {
  if (!s.versaoMudou) return "nada";
  if (s.motivo === "voltou" || s.motivo === "trocou-de-tela") return "recarregar";
  const parado = s.msDesdeUltimaDigitacao >= PARADO_PARA_ATUALIZAR_MS;
  if (parado && !s.temJanelaAberta) return "recarregar";
  return "faixa";
}
