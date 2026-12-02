/**
 * GUARDIÃO DO WHATSAPP — vigia as conexões da equipe a cada minuto.
 *
 * Pedido do dono (01/12/2026): "não podemos deixar cair o WhatsApp
 * novamente". Na noite de 30/11 o WhatsApp passou a recusar a versão que a
 * biblioteca anunciava (código 405) e as 13 conexões ficaram tentando de novo
 * sem parar até de manhã, sem ninguém saber.
 *
 * A cada minuto, dentro do próprio servidor (sobe junto, em instrumentation):
 *   1. confere cada conexão com login salvo (regras em guardiao-regras.ts);
 *   2. RELIGA sozinho quem travou em "conectando" ou caiu, uma de cada vez e
 *      no máximo a cada 5 minutos por vendedor, buscando de novo a versão
 *      viva do WhatsApp Web;
 *   3. SEGURA as tentativas de quem o WhatsApp está recusando demais (25
 *      fechamentos em 15 min), para o servidor não ser bloqueado;
 *   4. de 30 em 30 minutos (e na hora, se vier recusa 405) confere a versão
 *      viva do WhatsApp Web; se mudou, religa quem estiver caído com a nova;
 *   5. AVISA no sino e no celular: o gestor mestre quando várias conexões caem
 *      (e quando voltam), o vendedor quando precisa ler o QR de novo, e o
 *      gestor mestre quando a equipe inteira está conectada mas "muda";
 *   7. DESCONECTA quem saiu da empresa: conexão de usuário desativado ou
 *      excluído é encerrada (02/12/2026, Jucelane: o acesso foi desativado,
 *      mas o WhatsApp dela continuava ligado e as conversas eram lidas).
 *   6. grava um retrato a cada 5 minutos em aura_execucoes_cron
 *      ("guardiao-whatsapp"): a Sentinela e o agente Guardião do WhatsApp leem
 *      dali, e se o próprio Guardião parar, a Sentinela acusa.
 *
 * Nunca manda mensagem para cliente e não muda como a conexão funciona: só
 * religa pelo mesmo caminho que o botão "Conectar" usa.
 */
import { getSupabaseServiceClient } from "@/lib/supabase/service";
import {
  anotarDoGuardiao,
  logout,
  reabrirSessao,
  resumoDasSessoes,
  versaoVivaDoWhatsapp,
} from "@/lib/whatsapp/live-manager";
import { avaliarSaude, equipeMuda, quedaGeral, versaoMudou, type Saude } from "./guardiao-regras";

export const NOME_NO_DIARIO = "guardiao-whatsapp";
const MINUTO = 60_000;

type Estado = {
  ligado: boolean;
  rodando: boolean;
  ultimaReabertura: Map<string, number>;
  versao: number[] | null;
  versaoConferidaEm: number;
  quedaDesde: number | null;
  avisouQueda: boolean;
  avisouMuda: number;
  qrAvisado: Map<string, number>;
  ultimoRetrato: number;
  conferiuDesligados: number;
  eventos: string[];
};
const g = globalThis as typeof globalThis & { __auraGuardiaoWa?: Estado };
const estado: Estado = (g.__auraGuardiaoWa ??= {
  ligado: false,
  rodando: false,
  ultimaReabertura: new Map(),
  versao: null,
  versaoConferidaEm: 0,
  quedaDesde: null,
  avisouQueda: false,
  avisouMuda: 0,
  qrAvisado: new Map(),
  ultimoRetrato: 0,
  conferiuDesligados: 0,
  eventos: [],
});

function evento(texto: string) {
  estado.eventos = [...estado.eventos, `${new Date().toISOString()} ${texto}`].slice(-30);
  anotarDoGuardiao(texto);
}

async function nomes(ids: string[]): Promise<Map<string, { nome: string; empresa: string }>> {
  const sb = getSupabaseServiceClient();
  if (!sb || !ids.length) return new Map();
  const { data } = await sb.from("profiles").select("id, nome, empresa").in("id", ids);
  return new Map((data ?? []).map((p) => [String(p.id), { nome: String(p.nome ?? ""), empresa: String(p.empresa ?? "") }]));
}

async function avisar(destinos: string[], titulo: string, mensagem: string, acaoUrl = "/whatsapp") {
  const sb = getSupabaseServiceClient();
  if (!sb || !destinos.length) return;
  const { error } = await sb.from("notificacoes").insert(
    [...new Set(destinos)].map((id) => ({ vendedor_id: id, titulo, mensagem, tipo: "alerta", acao_url: acaoUrl })),
  );
  if (error) console.error("[guardião whatsapp] aviso:", error.message);
}

async function mestres(): Promise<string[]> {
  const sb = getSupabaseServiceClient();
  if (!sb) return [];
  const { data } = await sb
    .from("profiles")
    .select("id")
    .eq("gestor_mestre", true)
    .eq("gestor_aprovado", true)
    .eq("ativo", true)
    .is("excluido_em", null);
  return (data ?? []).map((p) => String(p.id));
}

async function conferirVersao(forcar: boolean): Promise<boolean> {
  if (!forcar && Date.now() - estado.versaoConferidaEm < 30 * MINUTO) return false;
  estado.versaoConferidaEm = Date.now();
  const viva = await versaoVivaDoWhatsapp().catch(() => null);
  if (!viva) return false;
  const mudou = versaoMudou(estado.versao, viva);
  if (mudou) evento(`versão do WhatsApp Web mudou: ${estado.versao?.join(".")} → ${viva.join(".")}`);
  estado.versao = viva;
  return mudou;
}

async function gravarRetrato(saude: Saude, extra: Record<string, unknown>) {
  if (Date.now() - estado.ultimoRetrato < 5 * MINUTO) return;
  estado.ultimoRetrato = Date.now();
  const sb = getSupabaseServiceClient();
  if (!sb) return;
  const quem = await nomes([...saude.caidas]);
  const nome = (id: string) => quem.get(id)?.nome ?? id;
  const agora = new Date().toISOString();
  const { error } = await sb.from("aura_execucoes_cron").insert({
    nome: NOME_NO_DIARIO,
    inicio: agora,
    fim: agora,
    ok: !quedaGeral(saude),
    detalhe: {
      vigiadas: saude.vigiadas.length,
      conectadas: saude.conectadas.length,
      caidas: saude.caidas.map(nome),
      precisamDeQr: saude.precisamDeQr.map(nome),
      emEspera: saude.emEspera.map(nome),
      versao: estado.versao?.join(".") ?? null,
      eventos: estado.eventos.slice(-10),
      ...extra,
    },
  });
  if (error) console.error("[guardião whatsapp] retrato:", error.message);
}

/**
 * Conexão de quem não está mais ativo no AURA: desconecta (a cada 5 min).
 * Desconectar apaga o login salvo — para voltar, só lendo o QR de novo.
 */
async function desligarQuemSaiu(ids: string[]) {
  if (!ids.length || Date.now() - estado.conferiuDesligados < 5 * MINUTO) return;
  estado.conferiuDesligados = Date.now();
  const sb = getSupabaseServiceClient();
  if (!sb) return;
  const { data, error } = await sb.from("profiles").select("id, nome, ativo, excluido_em").in("id", ids);
  if (error || !data) return;
  // Só quem o banco diz que saiu; perfil que não veio na resposta fica como está.
  for (const p of data) {
    if (p.ativo !== false && !p.excluido_em) continue;
    await logout(String(p.id)).catch(() => {});
    evento(`desconectou o WhatsApp de ${p.nome ?? p.id} (acesso desativado)`);
  }
}

export async function rodadaDoGuardiao(): Promise<Saude> {
  await desligarQuemSaiu(resumoDasSessoes().filter((s) => s.temLoginSalvo || s.status === "connected").map((s) => s.userId)).catch(() => {});
  const sessoes = resumoDasSessoes();
  let saude = avaliarSaude(sessoes, estado.ultimaReabertura);

  // Versão: de 30 em 30 min, ou já, se o WhatsApp estiver recusando (405).
  const mudou = await conferirVersao(saude.recusaDeVersao);
  if (mudou) {
    // Versão nova: quem estava caído ou segurado tenta já com ela.
    for (const id of [...saude.paraReabrir, ...saude.emEspera]) estado.ultimaReabertura.delete(id);
    saude = avaliarSaude(sessoes, estado.ultimaReabertura);
    saude.paraReabrir = [...new Set([...saude.paraReabrir, ...saude.emEspera])];
  }

  // Presa em recusa (muitos 405): a cada 10 minutos, um recomeço limpo com a
  // versão viva (reabrirSessao zera o "usar a embutida" que a escada ligou).
  // 01/12/2026: uma conexão ficou nesse laço depois de um reinício.
  for (const id of saude.emEspera) {
    if (Date.now() - (estado.ultimaReabertura.get(id) ?? 0) >= 10 * MINUTO && !saude.paraReabrir.includes(id)) {
      saude.paraReabrir.push(id);
    }
  }

  // Religar: uma por vez, com intervalo (dez de uma vez parece ataque).
  for (const id of saude.paraReabrir) {
    estado.ultimaReabertura.set(id, Date.now());
    const ok = await reabrirSessao(id).catch(() => false);
    if (ok) evento(`religou ${id}`);
    await new Promise((r) => setTimeout(r, 2000));
  }

  // Queda geral: avisa os mestres depois de 3 minutos (e uma vez só).
  const mestresIds = await mestres();
  if (quedaGeral(saude)) {
    estado.quedaDesde ??= Date.now();
    if (!estado.avisouQueda && Date.now() - estado.quedaDesde >= 3 * MINUTO) {
      estado.avisouQueda = true;
      const n = await nomes(saude.caidas);
      const lista = saude.caidas.map((id) => n.get(id)?.nome ?? id).join(", ");
      evento(`queda geral: ${saude.caidas.length} de ${saude.vigiadas.length}`);
      await avisar(
        mestresIds,
        `WhatsApp caiu: ${saude.caidas.length} de ${saude.vigiadas.length} conexões fora`,
        `Fora: ${lista}. O Guardião está religando sozinho e avisa quando voltar. Detalhes em Gestor › Saúde do sistema.`,
        "/gestor",
      );
    }
  } else if (estado.quedaDesde) {
    if (estado.avisouQueda) {
      evento("conexões de volta");
      await avisar(
        mestresIds,
        "WhatsApp de volta",
        `${saude.conectadas.length} de ${saude.vigiadas.length} conexões ligadas de novo.`,
        "/gestor",
      );
    }
    estado.quedaDesde = null;
    estado.avisouQueda = false;
  }

  // Quem precisa de QR: o próprio vendedor resolve (uma vez por dia).
  for (const id of saude.precisamDeQr) {
    if (Date.now() - (estado.qrAvisado.get(id) ?? 0) < 24 * 60 * MINUTO) continue;
    estado.qrAvisado.set(id, Date.now());
    await avisar(
      [id],
      "Seu WhatsApp desconectou da AURA",
      "Abra a tela WhatsApp com o celular em mãos e leia o QR code de novo. Enquanto isso a AURA não vê suas conversas.",
    );
  }

  // Conectada mas muda: avisa os mestres (no máximo a cada 3 horas).
  if (equipeMuda(sessoes) && Date.now() - estado.avisouMuda > 3 * 60 * MINUTO) {
    estado.avisouMuda = Date.now();
    evento("equipe conectada mas sem mensagens há 1 hora");
    await avisar(
      mestresIds,
      "WhatsApp conectado, mas sem mensagens há 1 hora",
      "Todas as conexões estão ligadas e nenhuma mensagem chegou na última hora em horário comercial. Pode ser só movimento fraco; se os vendedores estão recebendo mensagens no celular, avise o suporte.",
      "/gestor",
    );
  }

  await gravarRetrato(saude, { religadasAgora: saude.paraReabrir.length });
  return saude;
}

/** Liga o Guardião (uma vez, quando o servidor sobe). Só na VPS em produção. */
export function ligarGuardiaoDoWhatsapp() {
  if (estado.ligado) return;
  if (process.env.NODE_ENV !== "production" || process.env.VERCEL) return;
  estado.ligado = true;
  // Espera o religamento do início terminar antes da primeira rodada.
  setTimeout(() => {
    setInterval(async () => {
      if (estado.rodando) return;
      estado.rodando = true;
      try {
        await rodadaDoGuardiao();
      } catch (e) {
        console.error("[guardião whatsapp] rodada falhou:", e instanceof Error ? e.message : e);
      } finally {
        estado.rodando = false;
      }
    }, MINUTO);
  }, 2 * MINUTO);
}
