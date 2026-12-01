/**
 * "Rodar agora" das rotinas do sistema (mesas "sistema-*" do escritório).
 *
 * 01/12/2026: o relatório mensal falhou de manhã por causa da MF sem vendedor
 * (já corrigido), mas a mesa "Relatórios" ficou "Com erro" até o próximo
 * sábado — o botão "Rodar agora" não fazia nada nas rotinas do sistema, porque
 * elas rodam pelo crontab da VPS e não pelo motor dos agentes.
 *
 * Só entram aqui as rotinas SEGURAS de repetir: não mandam nada para cliente
 * nem para vendedor e não refazem o que já foi feito.
 *   - Relatórios: o cron pula o relatório do período que já existe (não gasta
 *     IA de novo nem duplica);
 *   - Sentinelas: só conferem e registram.
 * Cobrança, briefing, metas e backup ficam de fora (avisariam a equipe de novo
 * ou pesam no servidor).
 *
 * A rota do cron é chamada por dentro do próprio servidor, com o CRON_SECRET
 * que só existe na VPS — a senha nunca vai para o navegador.
 */
export const ROTINAS_NA_MAO: Record<string, string> = {
  "sistema-relatorios": "/api/cron/gerar-relatorios",
  "sistema-sentinela": "/api/cron/sentinela",
};

export function rotinaPodeRodarNaMao(idDaMesa: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROTINAS_NA_MAO, idDaMesa);
}

export async function rodarRotinaNaMao(idDaMesa: string): Promise<{ ok: boolean; status: number; resposta: Record<string, unknown> }> {
  const caminho = ROTINAS_NA_MAO[idDaMesa];
  if (!caminho) return { ok: false, status: 400, resposta: { erro: "Esta rotina só roda no horário dela." } };
  const segredo = process.env.CRON_SECRET?.trim();
  if (!segredo) return { ok: false, status: 500, resposta: { erro: "O servidor está sem a senha dos crons (CRON_SECRET)." } };
  const porta = process.env.PORT || "3000";
  const r = await fetch(`http://127.0.0.1:${porta}${caminho}`, {
    headers: { Authorization: `Bearer ${segredo}` },
    cache: "no-store",
    signal: AbortSignal.timeout(280_000),
  });
  const resposta = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok && resposta.ok !== false, status: r.status, resposta };
}
