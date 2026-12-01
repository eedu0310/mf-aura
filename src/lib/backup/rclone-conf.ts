/**
 * Grava a seção do remote direto no rclone.conf (arquivo INI simples).
 *
 * A VPS tem um rclone antigo, sem "config update --non-interactive"
 * (01/12/2026: "unknown flag: --non-interactive"), e sem essa opção o rclone
 * antigo pode abrir o assistente interativo ao trocar a chave. Escrever o
 * arquivo funciona em qualquer versão: troca só as chaves da seção do
 * remote e mantém o resto (outros remotes, root_folder_id…).
 */
export function aplicarNaSecao(conteudo: string, remoto: string, valores: Record<string, string>): string {
  const linhas = conteudo.replace(/\r\n/g, "\n").split("\n");
  const cabecalho = `[${remoto}]`;
  let ini = linhas.findIndex((l) => l.trim() === cabecalho);
  if (ini < 0) {
    const base = linhas.join("\n").replace(/\n*$/, "");
    const corpo = Object.entries(valores).map(([k, v]) => `${k} = ${v}`).join("\n");
    return `${base}${base ? "\n\n" : ""}${cabecalho}\n${corpo}\n`;
  }
  let fim = linhas.findIndex((l, i) => i > ini && /^\s*\[.+\]\s*$/.test(l));
  if (fim < 0) fim = linhas.length;
  const secao = linhas.slice(ini + 1, fim);
  const restantes = new Set(Object.keys(valores));
  const nova = secao.map((l) => {
    const m = /^\s*([\w-]+)\s*=/.exec(l);
    if (m && m[1] in valores) {
      restantes.delete(m[1]);
      return `${m[1]} = ${valores[m[1]]}`;
    }
    return l;
  });
  // Chaves que ainda não existiam entram logo depois das que já estavam.
  let ultimaComValor = nova.length - 1;
  while (ultimaComValor >= 0 && !nova[ultimaComValor].trim()) ultimaComValor--;
  nova.splice(ultimaComValor + 1, 0, ...[...restantes].map((k) => `${k} = ${valores[k]}`));
  return [...linhas.slice(0, ini + 1), ...nova, ...linhas.slice(fim)].join("\n");
}
