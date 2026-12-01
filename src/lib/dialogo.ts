/**
 * Avisos, confirmações e perguntas no visual da AURA — no lugar das janelas
 * cinzas do navegador ("crm.mflaser.com.br diz…").
 *
 * Pedido do dono (01/12/2026): "essas notificações que vêm assim queria que
 * viessem em tela da AURA, acho meio feio". Eram 69 alert(), 40 confirm() e
 * 5 prompt() espalhados pelo sistema.
 *
 *   avisar("Rascunho salvo!")                       → aviso no canto, some sozinho
 *   if (!(await confirmar("Excluir o lead?"))) return;   → caixa com Cancelar / Confirmar
 *   const motivo = await perguntar("Por que perdeu?");    → caixa com campo de texto (null = cancelou)
 *
 * Quem desenha é <CaixaDeDialogo/> (src/components/shared/caixa-de-dialogo.tsx),
 * montada uma vez no layout raiz. Ela também troca o window.alert: qualquer
 * alert() que sobrar (de biblioteca ou código antigo) já sai no visual novo.
 */

export type TomAviso = "sucesso" | "erro" | "atencao" | "info";

export interface PedidoAviso {
  tipo: "aviso";
  id: number;
  mensagem: string;
  tom: TomAviso;
}

export interface PedidoConfirmar {
  tipo: "confirmar";
  id: number;
  mensagem: string;
  titulo?: string;
  botao: string;
  perigo: boolean;
  responder: (ok: boolean) => void;
}

export interface PedidoPerguntar {
  tipo: "perguntar";
  id: number;
  mensagem: string;
  titulo?: string;
  padrao: string;
  botao: string;
  responder: (texto: string | null) => void;
}

export type PedidoDialogo = PedidoAviso | PedidoConfirmar | PedidoPerguntar;

type Ouvinte = (p: PedidoDialogo) => void;
const g = globalThis as typeof globalThis & { __auraDialogo?: { ouvintes: Set<Ouvinte>; seq: number } };
const estado = (g.__auraDialogo ??= { ouvintes: new Set(), seq: 0 });

export function ouvirDialogos(fn: Ouvinte): () => void {
  estado.ouvintes.add(fn);
  return () => estado.ouvintes.delete(fn);
}

function emitir(p: PedidoDialogo): boolean {
  if (!estado.ouvintes.size) return false;
  for (const fn of estado.ouvintes) fn(p);
  return true;
}

/** Tom do aviso pelo texto, para os alert() antigos que não dizem o tom. */
export function tomDoTexto(mensagem: string): TomAviso {
  const t = mensagem.toLowerCase();
  if (/\b(erro|falh|não (foi|deu|consegui)|nao (foi|deu)|inválid|invalid|expirou|recusad|negad)/.test(t)) return "erro";
  if (/\b(preencha|falta|escolha|selecione|informe|precisa|digite|atenção|cuidado|sem dados)/.test(t)) return "atencao";
  if (/(sucesso|salv[oa]s?\b|enviad[oa]|pronto|conclu[ií]d|copiad[oa]|atualizad[oa]|criad[oa]|registrad[oa]|aprovad[oa])/.test(t)) return "sucesso";
  return "info";
}

/** Palavras de ação destrutiva: o botão de confirmar sai vermelho. */
export function ehAcaoPerigosa(mensagem: string): boolean {
  return /\b(excluir|apagar|remover|deletar|desconectar|rejeitar|desfazer|tirar|limpar|desativar)/i.test(mensagem);
}

/** Texto do botão de confirmar, tirado da primeira palavra da pergunta. */
export function botaoDaPergunta(mensagem: string): string {
  const m = /^\s*(excluir|apagar|remover|deletar|desconectar|rejeitar|desfazer|restaurar|trazer|tirar|limpar|gerar|confirmar|aprovar|enviar|desativar|reativar)\b/i.exec(mensagem);
  if (!m) return "Confirmar";
  const p = m[1].toLowerCase();
  if (p === "trazer") return "Trazer de volta";
  return p.charAt(0).toUpperCase() + p.slice(1);
}

export function avisar(mensagem: string, tom?: TomAviso) {
  const texto = String(mensagem ?? "");
  const p: PedidoAviso = { tipo: "aviso", id: ++estado.seq, mensagem: texto, tom: tom ?? tomDoTexto(texto) };
  if (!emitir(p) && typeof window !== "undefined") window.console.warn("[aviso]", texto);
}

export function confirmar(
  mensagem: string,
  opcoes: { titulo?: string; botao?: string; perigo?: boolean } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    const p: PedidoConfirmar = {
      tipo: "confirmar",
      id: ++estado.seq,
      mensagem,
      titulo: opcoes.titulo,
      botao: opcoes.botao ?? botaoDaPergunta(mensagem),
      perigo: opcoes.perigo ?? ehAcaoPerigosa(mensagem),
      responder: resolve,
    };
    // Sem a caixa montada (não deveria acontecer): cai na janela do navegador.
    if (!emitir(p)) resolve(typeof window !== "undefined" ? window.confirm(mensagem) : false);
  });
}

export function perguntar(
  mensagem: string,
  padrao = "",
  opcoes: { titulo?: string; botao?: string } = {},
): Promise<string | null> {
  return new Promise((resolve) => {
    const p: PedidoPerguntar = {
      tipo: "perguntar",
      id: ++estado.seq,
      mensagem,
      titulo: opcoes.titulo,
      padrao,
      botao: opcoes.botao ?? "Confirmar",
      responder: resolve,
    };
    if (!emitir(p)) resolve(typeof window !== "undefined" ? window.prompt(mensagem, padrao) : null);
  });
}
