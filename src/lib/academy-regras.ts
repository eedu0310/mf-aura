/**
 * Academy: uma aula aparece uma vez só.
 *
 * 02/12/2026: cada loja tem a própria cópia dos treinamentos (tabela
 * treinamentos, coluna empresa). O gestor mestre enxerga as quatro lojas, e
 * cada aula aparecia quatro vezes ("Procedimento de instalação 2026 (PDF)" ×4).
 * Fica a cópia da loja da pessoa; sem ela, a primeira que aparecer.
 */
export interface AulaDaLoja {
  id: string;
  empresa?: string | null;
  titulo: string;
  categoria: string | null;
  link: string | null;
}

function chave(a: AulaDaLoja): string {
  const norma = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
  return `${norma(a.categoria)}|${norma(a.titulo)}|${norma(a.link)}`;
}

export function umaAulaDeCada<T extends AulaDaLoja>(lista: T[], minhaEmpresa: string | null | undefined): T[] {
  const escolhida = new Map<string, T>();
  for (const a of lista) {
    const k = chave(a);
    const atual = escolhida.get(k);
    if (!atual) escolhida.set(k, a);
    else if (minhaEmpresa && a.empresa === minhaEmpresa && atual.empresa !== minhaEmpresa) escolhida.set(k, a);
  }
  // Mantém a ordem original (a da primeira ocorrência de cada aula).
  const vistos = new Set<string>();
  const saida: T[] = [];
  for (const a of lista) {
    const k = chave(a);
    if (vistos.has(k)) continue;
    vistos.add(k);
    saida.push(escolhida.get(k) as T);
  }
  return saida;
}
