/**
 * Que loja o relatório do gestor mostra.
 *
 * 14/12/2026: Relatórios › Ganhos e perdas aparecia vazio para o gestor
 * mestre — a rota usava a loja do perfil dele (MF International, que quase
 * não fecha negócio pelo CRM) e a tela não tinha como escolher outra, embora
 * A&G, LF e Sole tivessem fechamentos no período. Agora o mestre vê as quatro
 * juntas por padrão e escolhe uma; o gestor de loja continua só na dele.
 */
import { NOMES_EMPRESAS } from "@/lib/companies";

export const TODAS_AS_LOJAS = "todas";

export function lojaDoRelatorio(opcoes: {
  mestre: boolean;
  lojaPropria: string | null;
  pedida: string | null;
}): string | null {
  const { mestre, lojaPropria, pedida } = opcoes;
  if (!mestre) return lojaPropria;
  if (!pedida || pedida === TODAS_AS_LOJAS) return TODAS_AS_LOJAS;
  return NOMES_EMPRESAS.includes(pedida) ? pedida : TODAS_AS_LOJAS;
}
