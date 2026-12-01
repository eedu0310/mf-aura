/**
 * Roda uma vez quando o servidor sobe (gancho oficial do Next).
 *
 * Existe por um motivo só: religar as sessões de WhatsApp da equipe depois de
 * um deploy. Antes disto, todo `systemctl restart aura` desconectava todo
 * mundo em silêncio, e cada vendedor só voltava quando abria a tela de
 * WhatsApp no CRM — um por um, sem aviso. Enquanto não abrissem, a AURA ficava
 * cega: não analisava conversa, não criava lead, não alertava ninguém.
 */
export async function register() {
  // O gancho também roda no runtime edge, onde não há disco nem WhatsApp.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Import dinâmico: fora do Node este módulo nem deve ser carregado.
  const { religarSessoesSalvas } = await import("@/lib/whatsapp/live-manager");

  /**
   * Sem await no register: ele segura o start do servidor, e religar dez
   * sessões com espaçamento leva dezenas de segundos. O servidor sobe e
   * atende normalmente enquanto as sessões voltam por trás.
   */
  void religarSessoesSalvas().catch((e) =>
    console.error("[instrumentation] religamento do WhatsApp falhou:", e),
  );

  // Guardião do WhatsApp: vigia as conexões a cada minuto, religa quem cai e
  // avisa o gestor (ver src/lib/whatsapp/guardiao.ts). Pedido de 01/12/2026,
  // depois que a equipe inteira ficou sem WhatsApp na noite de 30/11.
  try {
    const { ligarGuardiaoDoWhatsapp } = await import("@/lib/whatsapp/guardiao");
    ligarGuardiaoDoWhatsapp();
  } catch (e) {
    console.error("[instrumentation] guardião do WhatsApp não ligou:", e);
  }

  // Entregador das notificações push: o que cai no sino vai para o celular de
  // quem ligou os avisos (ver src/lib/push/servidor.ts). Fica à parte do
  // WhatsApp: se falhar ao carregar, o religamento acima segue normal.
  try {
    const { ligarEntregaDePush } = await import("@/lib/push/servidor");
    ligarEntregaDePush();
  } catch (e) {
    console.error("[instrumentation] entregador de push não ligou:", e);
  }
}
