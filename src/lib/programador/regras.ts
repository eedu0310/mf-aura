/**
 * AGENTE PROGRAMADOR — regras (puras, testadas em regras.teste.ts).
 *
 * Pedido do dono (01/12/2026): os caçadores de erro e a Diretora deveriam
 * corrigir o que acham, e o gestor deveria poder pedir uma mudança por um
 * prompt dentro do AURA, "sem eu precisar vir aqui". Correção LEVE sobe
 * sozinha; correção GRAVE espera um gestor mestre aprovar (notificação no
 * sino e no celular, como a dos vendedores).
 *
 * Como funciona (src/lib/agentes/nativos/programador.ts):
 *   pedido → GitHub Actions (.github/workflows/agente-programador.yml): o
 *   Claude escreve a correção num ramo "aura/correcao-<id>", os testes, o tsc
 *   e o build rodam, e só se passar abre um pull request → o AURA lê os
 *   arquivos mudados e decide aqui: leve = junta no main (a VPS publica em
 *   ~25 min); grave = pede aprovação; proibido = fecha sem publicar.
 *
 * Nada disto fala com cliente nem mexe em dado de negócio: só código, e
 * sempre por pull request (dá para desfazer).
 */

export type Gravidade = "leve" | "grave" | "proibida";

export interface ArquivoMudado {
  arquivo: string;
  adicionadas: number;
  removidas: number;
  /** "added" | "modified" | "removed" | "renamed" (GitHub). */
  status?: string;
}

/**
 * NUNCA sobem pelo agente, nem com aprovação: o próprio roteiro do agente
 * (ele poderia tirar as travas dele), segredos, a configuração da VPS e as
 * migrações do banco (essas precisam ser aplicadas no Supabase antes, por
 * gente).
 */
export const PROIBIDOS: RegExp[] = [
  /^\.github\//,
  /(^|\/)\.env/,
  /^deploy\//,
  /^supabase\//,
  /(^|\/)rclone\.conf$/,
  /^src\/lib\/programador\//,
  /^src\/app\/api\/gestor\/programador\//,
  /^src\/lib\/agentes\/nativos\/programador\.ts$/,
];

/**
 * Sempre GRAVES (passam por um gestor): a conexão do WhatsApp, login e
 * permissões, o acesso ao banco, o backup, o motor dos agentes, dinheiro e
 * metas, e o que muda o servidor inteiro (dependências, config do Next).
 */
export const SENSIVEIS: RegExp[] = [
  /^src\/lib\/whatsapp\/(live-manager|guardiao|sessoes?|baileys)/,
  /^src\/lib\/whatsapp\/.*conex/,
  /^src\/lib\/auth/,
  /^src\/lib\/supabase\//,
  /^src\/lib\/backup\//,
  /^src\/lib\/agentes\/motor\.ts$/,
  /^src\/lib\/agentes\/tipos\.ts$/,
  /^src\/(proxy|middleware)\.ts$/,
  /^src\/instrumentation\.ts$/,
  /^src\/app\/api\/(auth|cron|webhook|gestor\/usuarios|gestor\/permissoes)/,
  /(^|\/)(permiss|acesso)[\w-]*\.tsx?$/,
  /(vendas?|metas?|comiss|premi|pontua)[\w-]*\.tsx?$/i,
  /^package(-lock)?\.json$/,
  // O manual que o próprio agente lê: mudar as regras dele passa por gente.
  /^(CLAUDE|AGENTS)\.md$/,
  /^next\.config\./,
  /^tsconfig\.json$/,
];

/** Acima disto já não é "correção leve". */
export const LIMITE_LEVE = { arquivos: 6, linhas: 150 };
/** Quantas correções leves sobem sozinhas por dia; daí em diante pedem aprovação. */
export const PUBLICACOES_AUTOMATICAS_POR_DIA = 5;
/** Quantos pedidos vão para o GitHub por dia (cada um custa uma rodada do Claude). */
export const PEDIDOS_POR_DIA = 10;
/** Quantos pedidos os caçadores abrem sozinhos por dia (os do gestor não contam). */
export const PEDIDOS_DOS_CACADORES_POR_DIA = 2;

export interface Classificacao {
  gravidade: Gravidade;
  motivos: string[];
  arquivos: number;
  linhas: number;
}

export function classificarMudanca(arquivos: ArquivoMudado[]): Classificacao {
  const motivos: string[] = [];
  const nomes = arquivos.map((a) => a.arquivo.replace(/\\/g, "/"));
  const linhas = arquivos.reduce((s, a) => s + (a.adicionadas || 0) + (a.removidas || 0), 0);

  const proibidos = nomes.filter((n) => PROIBIDOS.some((p) => p.test(n)));
  if (proibidos.length) {
    return {
      gravidade: "proibida",
      motivos: [`Mexe em arquivo que o agente não pode mudar: ${proibidos.slice(0, 5).join(", ")}`],
      arquivos: nomes.length,
      linhas,
    };
  }
  if (!nomes.length) {
    return { gravidade: "proibida", motivos: ["O pull request não muda nenhum arquivo."], arquivos: 0, linhas: 0 };
  }

  const sensiveis = nomes.filter((n) => SENSIVEIS.some((p) => p.test(n)));
  if (sensiveis.length) motivos.push(`Mexe em parte sensível: ${sensiveis.slice(0, 5).join(", ")}`);
  if (arquivos.some((a) => a.status === "removed")) motivos.push("Apaga arquivo.");
  if (nomes.length > LIMITE_LEVE.arquivos) motivos.push(`Muda ${nomes.length} arquivos (leve vai até ${LIMITE_LEVE.arquivos}).`);
  if (linhas > LIMITE_LEVE.linhas) motivos.push(`Muda ${linhas} linhas (leve vai até ${LIMITE_LEVE.linhas}).`);

  return { gravidade: motivos.length ? "grave" : "leve", motivos, arquivos: nomes.length, linhas };
}

/** Leve sobe sozinha só enquanto não passou do limite do dia. */
export function precisaAprovacao(c: Classificacao, publicadasHojeSozinhas: number): boolean {
  if (c.gravidade !== "leve") return true;
  return publicadasHojeSozinhas >= PUBLICACOES_AUTOMATICAS_POR_DIA;
}

/** Nome do ramo do pedido (o roteiro do GitHub usa o mesmo). */
export function ramoDoPedido(id: string): string {
  return `aura/correcao-${id}`;
}

/** Título da rodada no GitHub Actions ("run-name"), para achar a rodada do pedido. */
export function tituloDaRodada(id: string): string {
  return `AURA correção ${id}`;
}

/**
 * O texto do pedido vai para o Claude como DADO. O que vem de erro do sistema
 * pode carregar texto de fora (mensagem de cliente dentro de um erro): corta
 * o tamanho e tira o que parece comando para o roteiro.
 */
export function limparPedido(texto: string, max = 4000): string {
  return texto
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/\$\{\{[^}]*\}\}/g, "")
    .replace(/(sk-ant-|ghp_|github_pat_|GOCSPX-)[\w-]+/g, "[segredo removido]")
    .trim()
    .slice(0, max);
}

/** Estados do pedido e o que a tela mostra. */
export const ESTADOS = {
  na_fila: "Na fila",
  programando: "Programando",
  aguardando_aprovacao: "Esperando aprovação",
  publicando: "Publicando",
  publicada: "No ar",
  recusada: "Recusada",
  falhou: "Não deu certo",
  desfeita: "Desfeita",
} as const;
export type EstadoPedido = keyof typeof ESTADOS;

/** Chaves dos achados do Caçador de Erros que são bug de CÓDIGO (os de operação — cron parado, saldo da IA — não). */
export function achadoViraPedido(chaveDoCard: string, prioridade: string): boolean {
  if (prioridade !== "alta" && prioridade !== "urgente") return false;
  const risco = chaveDoCard.replace(/^cacador-erros:/, "");
  return /^(agente-erro|link-quebrado|esquema|status-desconhecido):/.test(risco);
}

/** Chave estável do achado (sem o id do gestor que recebeu o card). */
export function riscoDoCard(chaveDoCard: string): string {
  const partes = chaveDoCard.replace(/^cacador-erros:/, "").split(":");
  // A última parte é o id do mestre (uuid).
  if (partes.length > 1 && /^[0-9a-f-]{36}$/i.test(partes[partes.length - 1])) partes.pop();
  return partes.join(":");
}
