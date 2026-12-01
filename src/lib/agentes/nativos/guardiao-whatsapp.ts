/**
 * GUARDIÃO DO WHATSAPP — a mesa do escritório do vigia das conexões.
 *
 * O trabalho em tempo real (a cada minuto) é feito dentro do servidor, em
 * src/lib/whatsapp/guardiao.ts: religa quem cai, troca a versão quando o
 * WhatsApp muda e avisa no celular. Esta mesa, a cada 30 minutos:
 *
 *   1. lê os retratos que o vigia grava (aura_execucoes_cron,
 *      "guardiao-whatsapp") e mostra no escritório quantas conexões estão
 *      ligadas;
 *   2. vendedor com o WhatsApp fora do ar há mais de 1 hora vira card para os
 *      gestores mestres (com o que fazer);
 *   3. uma vez por dia, confere as ATUALIZAÇÕES do WhatsApp: se saiu versão
 *      nova da biblioteca de conexão (Baileys) e se outros sistemas estão
 *      relatando queda (problemas abertos nas últimas 48 h no repositório da
 *      biblioteca com 405, "connection failure", versão recusada…). Se achar,
 *      avisa a Diretora e põe card para os gestores mestres.
 *
 * Só lê. Não usa IA. Nunca mexe na conexão — quem religa é o vigia.
 */
import { createRequire } from "node:module";
import type { ContextoAgente, DefinicaoAgente, ResultadoAgente, Achado, MensagemEscritorio } from "../tipos";
import { equipeAtiva, mestres } from "../pessoas";

export const ID_GUARDIAO_WHATSAPP = "guardiao-whatsapp";

const HORA = 3_600_000;
const RE_PROBLEMA = /\b405\b|connection failure|rejected|recus|version|vers[aã]o|connection closed|stream errored|can'?t connect|not connecting|logged out|401/i;

interface Retrato {
  inicio: string;
  ok: boolean;
  detalhe: { vigiadas?: number; conectadas?: number; caidas?: string[]; precisamDeQr?: string[]; versao?: string | null };
}

/** Versão da biblioteca instalada (lida do package.json dela). */
function versaoInstalada(): string | null {
  try {
    const require = createRequire(import.meta.url);
    return String(require("@whiskeysockets/baileys/package.json").version);
  } catch {
    return null;
  }
}

async function buscarJson(url: string): Promise<any | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": "aura-guardiao" }, signal: AbortSignal.timeout(10_000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function executar(ctx: ContextoAgente): Promise<ResultadoAgente> {
  const { sb, agora } = ctx;
  const achados: Achado[] = [];
  const mensagens: MensagemEscritorio[] = [];
  const equipe = await equipeAtiva(sb);
  const paraMestres = (a: Omit<Achado, "destinatarioId" | "empresa">) => {
    for (const m of mestres(equipe)) achados.push({ ...a, destinatarioId: m.id, empresa: m.empresa });
  };

  // ---------- 1. retratos do vigia ----------
  const { data } = await sb
    .from("aura_execucoes_cron")
    .select("inicio, ok, detalhe")
    .eq("nome", "guardiao-whatsapp")
    .gte("inicio", new Date(agora.getTime() - 3 * HORA).toISOString())
    .order("inicio", { ascending: false })
    .limit(40);
  const retratos = (data ?? []) as Retrato[];
  const ultimo = retratos[0];

  if (!ultimo) {
    paraMestres({
      chave: "guardiao-whatsapp:sem-retrato",
      titulo: "O vigia do WhatsApp não está gravando",
      descricao:
        "Há mais de 3 horas o Guardião do WhatsApp não grava o retrato das conexões. Pode ser que o servidor tenha reiniciado agora; se continuar, o vigia parou e ninguém está cuidando das conexões.",
      prioridade: "alta",
      acaoUrl: "/gestor",
      expiraEmDias: 1,
    });
  } else {
    // Quem está fora em TODOS os retratos da última hora = fora há 1 hora.
    const daUltimaHora = retratos.filter((r) => Date.parse(r.inicio) >= agora.getTime() - HORA);
    const foraSempre = (ultimo.detalhe.caidas ?? []).filter(
      (nome) => daUltimaHora.length >= 6 && daUltimaHora.every((r) => (r.detalhe.caidas ?? []).includes(nome)),
    );
    for (const nome of foraSempre) {
      const qr = (ultimo.detalhe.precisamDeQr ?? []).includes(nome);
      paraMestres({
        chave: `guardiao-whatsapp:fora:${nome}`,
        titulo: `${nome} está sem WhatsApp na AURA há mais de 1 hora`,
        descricao: qr
          ? `A conexão de ${nome} pede um QR novo. Peça para abrir a tela WhatsApp com o celular em mãos e ler o QR. Até lá a AURA não vê as conversas dessa pessoa.`
          : `O Guardião está tentando religar a conexão de ${nome} sozinho. Se não voltar, peça para abrir a tela WhatsApp e clicar em Conectar.`,
        prioridade: "alta",
        acaoUrl: "/gestor",
        expiraEmDias: 1,
      });
    }
  }

  // ---------- 2. atualizações do WhatsApp (uma vez por dia, às 8h) ----------
  const horaSp = Number(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }));
  let novidades = 0;
  if (horaSp === 8 && agora.getMinutes() < 30) {
    const instalada = versaoInstalada();
    const npm = await buscarJson("https://registry.npmjs.org/@whiskeysockets/baileys");
    const ultima = npm?.["dist-tags"]?.latest as string | undefined;
    if (instalada && ultima && ultima !== instalada) {
      novidades += 1;
      paraMestres({
        chave: `guardiao-whatsapp:biblioteca:${ultima}`,
        titulo: `Saiu versão nova da conexão do WhatsApp (${ultima})`,
        descricao: `O AURA usa a ${instalada}. Versão nova costuma trazer correção para mudanças do WhatsApp. Peça ao suporte para atualizar e testar antes de publicar.`,
        prioridade: "media",
        acaoUrl: "/gestor",
        expiraEmDias: 7,
      });
    }
    const desde = new Date(agora.getTime() - 48 * HORA).toISOString().slice(0, 10);
    const busca = await buscarJson(
      `https://api.github.com/search/issues?q=repo:WhiskeySockets/Baileys+is:issue+created:>=${desde}&sort=created&order=desc&per_page=30`,
    );
    const problemas = ((busca?.items ?? []) as Array<{ title: string; html_url: string; comments: number }>).filter((i) =>
      RE_PROBLEMA.test(i.title),
    );
    if (problemas.length >= 2 || problemas.some((p) => p.comments >= 5)) {
      novidades += 1;
      const lista = problemas.slice(0, 5).map((p) => `• ${p.title} (${p.comments} comentários)`).join("\n");
      mensagens.push({
        de: ID_GUARDIAO_WHATSAPP,
        tipo: "alerta",
        texto: `Outros sistemas estão relatando problema de conexão com o WhatsApp nas últimas 48 h:\n${lista}`,
      });
      paraMestres({
        chave: `guardiao-whatsapp:relatos:${desde}`,
        titulo: "Outros sistemas relatam queda de conexão com o WhatsApp",
        descricao: `Nas últimas 48 h apareceram relatos no repositório da biblioteca de conexão:\n${lista}\nO Guardião já troca a versão sozinho quando o WhatsApp muda; fique atento a avisos de queda.`,
        prioridade: "media",
        acaoUrl: "/gestor",
        expiraEmDias: 2,
      });
    }
  }

  const d = ultimo?.detalhe ?? {};
  const conectadas = d.conectadas ?? 0;
  const vigiadas = d.vigiadas ?? 0;
  const resumo = ultimo
    ? `${conectadas} de ${vigiadas} conexões de WhatsApp ligadas${(d.caidas ?? []).length ? ` (fora: ${(d.caidas ?? []).join(", ")})` : ""}.${novidades ? " Há novidade sobre o WhatsApp." : ""}`
    : "O vigia do WhatsApp não gravou retrato nas últimas 3 horas.";
  return { resumo, achados, mensagens, metricas: { conectadas, vigiadas, fora: (d.caidas ?? []).length } };
}

export const agenteGuardiaoWhatsapp: DefinicaoAgente = {
  id: ID_GUARDIAO_WHATSAPP,
  nome: "Guardião do WhatsApp",
  cargo: "Vigia das conexões do WhatsApp",
  setor: "atendimento",
  icone: "ShieldCheck",
  missao:
    "Não deixa o WhatsApp da equipe cair. Um vigia dentro do servidor confere as conexões a cada minuto, religa quem cai, troca a versão quando o WhatsApp muda e avisa no celular. Esta mesa mostra a saúde das conexões, cobra quem está fora há mais de 1 hora e confere todo dia se saiu atualização do WhatsApp ou se outros sistemas estão relatando queda.",
  agenda: { tipo: "intervalo", minutos: 30 },
  usaIA: false,
  orcamentoMensalUsd: 0,
  tipo: "nativo",
  executar,
};
