/**
 * Links que levam a um CARD do Meu Dia ("/meu-dia#seus-agentes").
 *
 * 04/12/2026: o Elton clicou em "AURA: 1 item novo para você hoje" e "não
 * abriu nada". O aviso levava ao Meu Dia, onde ele já estava, e o item ficava
 * num card bem mais embaixo. Agora o aviso diz qual card, e <IrParaCard/>
 * (src/components/meu-dia/ir-para-card.tsx) rola até ele e destaca.
 */
export const CARDS_DO_MEU_DIA = [
  "seu-dia",
  "cobranca-supervisora",
  "meta-do-mes",
  "compromisso-do-mes",
  "seus-agentes",
  "missoes-do-dia",
] as const;

export type CardDoMeuDia = (typeof CARDS_DO_MEU_DIA)[number];

/** O card que um link do próprio Meu Dia pede; null quando não pede nenhum. */
export function cardDoLink(href: string | null | undefined): CardDoMeuDia | null {
  const achado = /^\/meu-dia\/?(?:\?[^#]*)?#(.+)$/.exec(href ?? "");
  return CARDS_DO_MEU_DIA.find((c) => c === achado?.[1]) ?? null;
}

/** Disparado na janela quando alguém pede um card; `detail` é o id dele. */
export const EVENTO_IR_PARA_CARD = "aura:ir-para-card";

/** Para o card se atualizar (ou reabrir) quando um aviso leva até ele. */
export function aoPedirCard(card: CardDoMeuDia, fazer: () => void): () => void {
  const ouvir = (e: Event) => {
    if ((e as CustomEvent<string>).detail === card) fazer();
  };
  window.addEventListener(EVENTO_IR_PARA_CARD, ouvir);
  return () => window.removeEventListener(EVENTO_IR_PARA_CARD, ouvir);
}
