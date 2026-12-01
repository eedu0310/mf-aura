/**
 * Qual conta do Instagram é a da loja que está conectando.
 *
 * 01/12/2026: a Meta devolve TODAS as contas já liberadas para o app, não só
 * a marcada agora. Como o @lflareiras já tinha sido liberado, ao conectar a
 * Sole e a MF voltavam duas contas e o AURA recusava ("Foram liberadas 2
 * contas…") — nenhuma loja nova conseguia conectar.
 *
 * Regra:
 *   1. tira as contas que já atendem OUTRA loja (a mesma conta não pode
 *      atender duas lojas: o aviso de mensagem chega pelo id);
 *   2. sobrou uma: é ela;
 *   3. sobrou mais de uma: a que tem o nome da loja no @ (sole, mf, lf, aeg…);
 *   4. senão, não adivinha — pede para conectar marcando só a da loja.
 */
export interface ContaLiberada {
  igUserId: string;
  usuario: string | null;
}

const NOME_DA_LOJA: Record<string, RegExp> = {
  "MF International": /(^|[^a-z])mf|international/i,
  "LF Lareiras": /(^|[^a-z])lf|lareiras/i,
  "A&G Aquecimento": /aeg|a&g|(^|[^a-z])ag(aquec|[^a-z]|$)|agaquec/i,
  "Sole Aquecimento": /sole/i,
};

export function escolherContaDaLoja(
  contas: ContaLiberada[],
  empresa: string,
  idsEmOutrasLojas: Set<string>,
): { conta: ContaLiberada } | { erro: string } {
  if (!contas.length) {
    return { erro: "Nenhuma conta do Instagram foi liberada. Clique em Conectar de novo e marque a conta da loja." };
  }
  const livres = contas.filter((c) => !idsEmOutrasLojas.has(c.igUserId));
  if (!livres.length) {
    const nomes = contas.map((c) => `@${c.usuario ?? c.igUserId}`).join(", ");
    return { erro: `As contas liberadas (${nomes}) já estão conectadas em outras lojas. Na tela da Meta, marque a conta da ${empresa}.` };
  }
  if (livres.length === 1) return { conta: livres[0] };
  const re = NOME_DA_LOJA[empresa];
  const comONome = re ? livres.filter((c) => re.test(c.usuario ?? "")) : [];
  if (comONome.length === 1) return { conta: comONome[0] };
  const nomes = livres.map((c) => `@${c.usuario ?? c.igUserId}`).join(", ");
  return { erro: `Foram liberadas ${livres.length} contas (${nomes}) e não deu para saber qual é a da ${empresa}. Conecte de novo marcando só a conta dela.` };
}
