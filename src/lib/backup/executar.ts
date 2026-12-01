import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFile } from "node:child_process";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Backup noturno do banco.
 *
 * ONDE E POR QUÊ: o banco vive no Supabase e a aplicação na VPS. Gravar o
 * arquivo no disco da VPS já coloca a cópia em outra casa — se o Supabase cair
 * ou alguém apagar dado por engano, o arquivo está em outro fornecedor.
 * Guardar dentro do próprio banco não seria backup. Desde 27/11/2026 vai também
 * para o Google Drive do dono, pelo rclone da VPS (enviarParaDrive): o
 * resultado aparece no log de toda noite ("drive: ok" ou o motivo), então se
 * a credencial vencer, aparece — em vez de falhar calado.
 */

export const PASTA_PADRAO = path.join(process.cwd(), ".backups");

/*
 * FICA SÓ O BACKUP MAIS RECENTE — no disco da VPS, no bucket e no Drive
 * (pedido do dono, 27/11/2026: "fez backup hoje, apaga todos que tem
 * anteriormente; um por dia. Mas se daqui a 5 dias não foi feito backup, a
 * gente mantém esse de hoje").
 *
 * Por isso a limpeza nunca é por idade (o "apaga o que tem mais de 3 dias"
 * do Drive esvaziaria a pasta se o backup parasse): um arquivo antigo só sai
 * quando o NOVO do mesmo tipo já está salvo naquele lugar. Se o de hoje
 * falhou, o mais recente que existe fica.
 */

/** Se o arquivo de hoje de cada tipo ficou salvo naquele lugar. */
export interface SalvosHoje {
  dados: boolean;
  sessoes: boolean;
  sistema: boolean;
}

/**
 * Quais arquivos de backup apagar: de cada tipo (banco, sessões, sistema),
 * todos os de dias anteriores quando o de hoje foi salvo; senão, todos menos
 * o mais recente — para nunca ficar sem nenhum. Função pura: apagar backup
 * não perdoa engano.
 */
export function antigosParaApagar(nomes: string[], hoje: string, salvos: SalvosHoje): string[] {
  const velhos = (dia: (n: string) => string | null) =>
    nomes
      .filter((n) => {
        const d = dia(n);
        return d !== null && d !== hoje;
      })
      .sort()
      .reverse();
  const apagar: string[] = [];
  const tipos: [(n: string) => string | null, boolean][] = [
    [diaDoArquivo, salvos.dados],
    [diaDasSessoes, salvos.sessoes],
    [diaDoSistema, salvos.sistema],
  ];
  for (const [dia, salvoHoje] of tipos) {
    const v = velhos(dia);
    apagar.push(...(salvoHoje ? v : v.slice(1)));
  }
  return apagar;
}

/**
 * Pastas de dia do Drive ("AAAA-MM-DD") que podem sair: só depois que a de
 * hoje subiu inteira, e todas as outras com nome de dia. Pasta com outro nome
 * (alguém guardou algo lá) nunca é tocada.
 */
export function pastasAntigasNoDrive(pastas: string[], hoje: string, hojeSubiuInteiro: boolean): string[] {
  if (!hojeSubiuInteiro) return [];
  return [...new Set(pastas.map((p) => p.replace(/\/$/, "")))].filter(
    (p) => /^\d{4}-\d{2}-\d{2}$/.test(p) && p !== hoje,
  );
}

/** Acima disto o arquivo nem é lido para subir (o Node não carrega mais de 2 GiB num Buffer). */
const MAIOR_ARQUIVO_NA_NUVEM = 1.5 * 1024 ** 3;

const PAGINA = 1000;

export interface ResultadoBackup {
  arquivo: string;
  bytes: number;
  tabelas: number;
  linhas: number;
  apagados: string[];
  /** Tamanho do SQL do esquema que foi junto (0 = não veio). */
  esquemaBytes: number;
  /** Quantas migrações aplicadas foram junto. */
  migracoes: number;
  /** Arquivo .tar.gz com as sessões do WhatsApp, ou null se não havia pasta. */
  sessoes: string | null;
  /** Arquivo .tar.gz com o programa (a pasta do AURA, sem node_modules/.next), ou null se falhou. */
  sistema: string | null;
  /** O que subiu para o Supabase Storage (bucket "backups"), ou o motivo de não ter subido. */
  nuvem: { enviados: string[]; apagados: string[]; erro: string | null; soNoDrive: string[] };
  /** Cópia no Google Drive do dono, pelo rclone: "ok: …", "não configurado (…)" ou "FALHOU: …". */
  drive: string;
}

/** Bucket privado criado na migração 088. Só o service_role lê e grava. */
export const BUCKET_NUVEM = "backups";

function diaBR(quando = new Date()) {
  return quando.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/**
 * Lê uma tabela inteira em páginas.
 *
 * Sem paginar, o PostgREST corta em mil linhas e o backup sairia
 * silenciosamente incompleto — o pior tipo, o que só parece existir.
 */
async function lerTabela(sb: SupabaseClient, tabela: string): Promise<Record<string, unknown>[]> {
  /**
   * Paginar SEM ordem não é confiável: o Postgres não garante a mesma ordem
   * entre um pedido e o seguinte, e uma linha gravada no meio do backup (o
   * WhatsApp e os crons escrevem o tempo todo) empurra as outras — a página
   * 2 repetia linhas da 1 e pulava outras. Ordena pelo id; a tabela que não
   * tiver coluna id cai na leitura sem ordem, como antes.
   */
  let ordenar = true;
  const todas: Record<string, unknown>[] = [];
  for (let de = 0; ; de += PAGINA) {
    let consulta = sb.from(tabela).select("*");
    if (ordenar) consulta = consulta.order("id", { ascending: true });
    const { data, error } = await consulta.range(de, de + PAGINA - 1);
    if (error) {
      // 42703 = coluna não existe. Só faz sentido trocar na primeira página.
      if (ordenar && de === 0 && (error as { code?: string }).code === "42703") {
        ordenar = false;
        de -= PAGINA;
        continue;
      }
      throw new Error(error.message);
    }
    const lote = data ?? [];
    todas.push(...lote);
    if (lote.length < PAGINA) break;
  }
  return todas;
}

/** AAAA-MM-DD do nome do arquivo, ou null se não for um backup nosso. */
export function diaDoArquivo(nome: string): string | null {
  const m = /^aura-(\d{4}-\d{2}-\d{2})\.json\.gz$/.exec(nome);
  return m ? m[1] : null;
}

/** AAAA-MM-DD do arquivo de sessões do WhatsApp, ou null. */
export function diaDasSessoes(nome: string): string | null {
  const m = /^aura-sessoes-(\d{4}-\d{2}-\d{2})\.tar\.gz$/.exec(nome);
  return m ? m[1] : null;
}

/** AAAA-MM-DD do pacote do sistema (o programa), ou null. */
export function diaDoSistema(nome: string): string | null {
  const m = /^aura-sistema-(\d{4}-\d{2}-\d{2})\.tar\.gz$/.exec(nome);
  return m ? m[1] : null;
}

/** Dia de qualquer um dos três arquivos do backup, ou null se não for nosso. */
export function diaDoBackup(nome: string): string | null {
  return diaDoArquivo(nome) ?? diaDasSessoes(nome) ?? diaDoSistema(nome);
}

/** Nomes dos três arquivos de um dia. */
export function nomesDoDia(dia: string) {
  return {
    dados: `aura-${dia}.json.gz`,
    sessoes: `aura-sessoes-${dia}.tar.gz`,
    sistema: `aura-sistema-${dia}.tar.gz`,
  };
}

/**
 * Esquema (DDL) e migrações, via as funções da migração 088.
 *
 * Por quê: dados sem esquema não se restauram. Antes o backup tinha as linhas
 * de cada tabela, mas as tabelas, triggers e políticas só existiam dentro do
 * Supabase — perdido o projeto, ninguém recriava a casa para pôr os dados.
 * Se as funções não existirem (migração 088 não aplicada), o backup avisa e
 * segue sem esquema em vez de parar: dados sem esquema ainda valem mais do
 * que nada.
 */
async function lerEsquema(sb: SupabaseClient): Promise<{ esquema: string; migracoes: unknown[]; aviso: string | null }> {
  const [ddl, mig] = await Promise.all([sb.rpc("aura_esquema_ddl"), sb.rpc("aura_migracoes")]);
  const avisos: string[] = [];
  if (ddl.error) avisos.push(`esquema: ${ddl.error.message}`);
  if (mig.error) avisos.push(`migrações: ${mig.error.message}`);
  return {
    esquema: typeof ddl.data === "string" ? ddl.data : "",
    migracoes: Array.isArray(mig.data) ? mig.data : [],
    aviso: avisos.length ? avisos.join(" | ") : null,
  };
}

/**
 * Empacota as pastas de sessão do WhatsApp (.whatsapp-sessions) num .tar.gz.
 *
 * Fora do backup, perder a VPS significava 12 pessoas pareando o celular de
 * novo. O log de diagnóstico fica de fora: cresce, não serve para restaurar.
 * A pasta _media também (27/11/2026): é o cache das fotos, áudios e vídeos
 * das conversas — 6,4 GB que não religam sessão nenhuma e impediam o pacote
 * de subir para a nuvem. Sem ela o pacote tem o que importa: as credenciais
 * de cada aparelho e o _store das conversas.
 * Usa o `tar` do sistema; na VPS (Linux) ele sempre existe. Se não existir
 * (Windows de desenvolvimento), devolve null em vez de quebrar o backup.
 */
async function empacotarSessoes(pastaSessoes: string, destino: string): Promise<string | null> {
  if (!fs.existsSync(pastaSessoes)) return null;
  const temporario = `${destino}.tmp`;
  /*
   * Assíncrono (27/11/2026). Era spawnSync: enquanto o tar empacotava, o
   * Node inteiro ficava parado — o AURA não respondia ninguém. Com os 6,4 GB
   * da pasta _media isso levava minutos toda noite.
   */
  try {
    /*
     * O WhatsApp continua gravando enquanto o tar lê: o GNU tar então sai com
     * código 1 ("file changed as we read it") e o pacote, que está inteiro,
     * era jogado fora (revisão de 27/11/2026). Código 1 é aviso; só 2+ é erro.
     */
    await rodar(
      "tar",
      [
        "-czf",
        temporario,
        "--warning=no-file-changed",
        "--ignore-failed-read",
        "--exclude=diagnostico.log",
        "--exclude=_media",
        "-C",
        path.dirname(pastaSessoes),
        path.basename(pastaSessoes),
      ],
      10 * 60_000,
      [0, 1],
    );
  } catch {
    try { fs.unlinkSync(temporario); } catch { /* não chegou a existir */ }
    return null;
  }
  fs.renameSync(temporario, destino);
  return destino;
}

/*
 * O SISTEMA INTEIRO (pedido do dono, 27/11/2026: "fazer sempre backup do
 * sistema do Aura também, o sistema todo — caso eu perca algum arquivo ou
 * precise do programa de novo, vai ter no Drive").
 *
 * Empacota a pasta do AURA na VPS como ela está rodando: o código, as
 * migrações, os guias de instalação (DEPLOY.md, docs/, deploy/) e o .git com
 * todo o histórico de versões. Com ele dá para reinstalar o AURA numa máquina
 * nova sem depender do GitHub.
 *
 * Fica de fora só o que se refaz sozinho ou já está em outro pacote:
 * node_modules (o `npm ci` baixa de novo), .next (o build gera), .backups (os
 * próprios backups), .whatsapp-sessions (vão no pacote de sessões), logs e
 * temporários. Pesa poucos MB.
 */
/**
 * As chaves (.env.local: Supabase, IA, Meta, push, CRON_SECRET) vão junto?
 * Sem elas o programa restaurado não liga até alguém buscar cada chave de
 * novo nos painéis dos fornecedores; com elas, o pacote no Drive passa a
 * guardar senhas de serviço — decisão do dono (27/11/2026: "publica com as
 * chaves"; o Drive já guarda o banco inteiro e as sessões do WhatsApp).
 */
export const SISTEMA_LEVA_CHAVES = true;

export const EXCLUIDOS_DO_SISTEMA = [
  "node_modules",
  ".next",
  ".backups",
  ".whatsapp-sessions",
  ".data",
  "*.log",
  "*.tmp",
  "tsconfig.tsbuildinfo",
];

async function empacotarSistema(raiz: string, destino: string): Promise<string | null> {
  if (!fs.existsSync(path.join(raiz, "package.json"))) return null;
  const temporario = `${destino}.tmp`;
  const fora = [...EXCLUIDOS_DO_SISTEMA, ...(SISTEMA_LEVA_CHAVES ? [] : [".env*"])];
  try {
    await rodar(
      "tar",
      [
        "-czf",
        temporario,
        "--warning=no-file-changed",
        "--ignore-failed-read",
        ...fora.map((p) => `--exclude=${p}`),
        "-C",
        raiz,
        ".",
      ],
      10 * 60_000,
      [0, 1],
    );
  } catch {
    try { fs.unlinkSync(temporario); } catch { /* não chegou a existir */ }
    return null;
  }
  fs.renameSync(temporario, destino);
  return destino;
}

/** Roda um programa sem travar o servidor; rejeita com o fim do stderr se falhar. */
function rodar(programa: string, args: string[], tempoMs: number, codigosOk: number[] = [0]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(programa, args, { timeout: tempoMs, maxBuffer: 4 * 1024 * 1024 }, (erro, stdout, stderr) => {
      const codigo = typeof (erro as { code?: unknown } | null)?.code === "number" ? (erro as { code: number }).code : null;
      const cortado = !!(erro as { killed?: boolean } | null)?.killed;
      if (erro && !(codigo !== null && codigosOk.includes(codigo) && !cortado)) {
        const ultimaLinha = String(stderr || "").trim().split("\n").pop() || "";
        // Cortado pelo tempo: o rclone não chega a escrever o motivo e a
        // mensagem do Node é só "Command failed: <comando>" (30/11/2026).
        const motivo = cortado ? `tempo esgotado (${Math.round(tempoMs / 60_000)} min)${ultimaLinha ? `: ${ultimaLinha}` : ""}` : ultimaLinha || erro.message;
        reject(new Error(motivo.slice(0, 300)));
      }
      else resolve(String(stdout));
    });
  });
}

/* ------------------------------------------------------------ google drive */

/*
 * CÓPIA NO GOOGLE DRIVE DO DONO (pedido do Elton, 27/11/2026: "coloca o
 * backup diário no meu Google Drive, tenho 400 GB; já usei o rclone em outro
 * sistema e deu certo").
 *
 * Pelo rclone instalado na VPS, com um "remote" configurado pelo próprio
 * dono para o usuário do serviço (aura). O token do Google fica no
 * rclone.conf da VPS e nunca passa pelo código nem pelo banco. Sem o rclone
 * ou sem o remote, o backup segue normal e o log diz "drive: não
 * configurado" — não quebra nada.
 *
 * No Drive fica uma pasta por dia em "AURA Backups" — e só a mais recente:
 * quando a de hoje sobe inteira, as dos dias anteriores saem (só dentro
 * dessa pasta, ver pastasAntigasNoDrive).
 */
export const REMOTO_DRIVE = (process.env.AURA_RCLONE_REMOTO || "aura-drive").replace(/:$/, "");
/**
 * Onde fica a configuração do rclone: num lugar fixo, e não na pasta do
 * usuário do serviço (o mesmo jeito do sistema de assinaturas, que usa
 * /etc/assinatura/rclone.conf). Se o arquivo não existir, o rclone procura
 * no lugar padrão dele.
 */
export const CONFIG_RCLONE = process.env.AURA_RCLONE_CONFIG || "/etc/aura/rclone.conf";
const comConfig = (args: string[]) => (fs.existsSync(CONFIG_RCLONE) ? [...args, "--config", CONFIG_RCLONE] : args);
export const PASTA_NO_DRIVE = "AURA Backups";

/**
 * Falha que passa sozinha: limite do Google, envio travado (cortado pelo
 * tempo) ou conexão caída. Vale tentar de novo; erro de configuração não.
 */
export function ehFalhaPassageira(mensagem: string): boolean {
  return ehLimiteDoGoogle(mensagem) || /tempo esgotado|timeout|timed out|connection reset|broken pipe|unexpected EOF|no such host|\b50[023]\b/i.test(mensagem);
}

/** O Google respondeu "devagar" (limite de uso da API do Drive)? */
export function ehLimiteDoGoogle(mensagem: string): boolean {
  return /rateLimitExceeded|userRateLimitExceeded|quotaExceeded|\b(403|429)\b|too many requests/i.test(mensagem);
}

/*
 * Nos dias 27 e 28/11/2026 o Drive recusou o envio com "rateLimitExceeded"
 * (limite de velocidade da API do Google) e a noite ficou sem cópia fora da
 * VPS. Agora: no máximo 4 operações por segundo, mais tentativas internas do
 * rclone e, se o Google ainda assim recusar, até 3 rodadas com espera de 20
 * e 40 segundos entre elas.
 */
/*
 * 30/11/2026: o pacote das sessões (68 MB) travou no envio, o processo foi
 * cortado aos 15 minutos sem motivo nenhum no log e o resto nem foi tentado.
 * Agora: o rclone desiste sozinho de uma conexão parada há 2 minutos
 * (--timeout) e tenta de novo; manda em pedaços de 32 MB (menos chamadas à
 * API do Google); escreve o erro no stderr (--log-level ERROR); e cada
 * rodada tem até 20 minutos.
 */
export const ARGS_RCLONE_COPIA = [
  "--retries", "3",
  "--low-level-retries", "20",
  "--tpslimit", "4",
  "--timeout", "2m",
  "--contimeout", "30s",
  "--drive-chunk-size", "32M",
  "--log-level", "ERROR",
];

async function copiarComPaciencia(arquivo: string, destino: string): Promise<void> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      await rodar("rclone", comConfig(["copy", arquivo, destino, ...ARGS_RCLONE_COPIA]), 20 * 60_000);
      return;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (tentativa >= 3 || !ehFalhaPassageira(msg)) throw e;
      // Esperas curtas: o cron corta a chamada em 5 minutos.
      await new Promise((r) => setTimeout(r, tentativa * 20_000));
    }
  }
}

export async function enviarParaDrive(arquivos: string[], dia: string): Promise<string> {
  let remotos = "";
  try {
    remotos = await rodar("rclone", comConfig(["listremotes"]), 20_000);
  } catch {
    return "não configurado (rclone não instalado na VPS)";
  }
  if (!remotos.split("\n").some((r) => r.trim() === `${REMOTO_DRIVE}:`)) {
    return `não configurado (falta o remote "${REMOTO_DRIVE}" no rclone)`;
  }
  const destino = `${REMOTO_DRIVE}:${PASTA_NO_DRIVE}/${dia}`;
  try {
    // Cada arquivo por conta própria: um que trava não impede os outros de
    // subirem (30/11/2026 as sessões travaram e o pacote do sistema nem foi
    // tentado). Se qualquer um falhar, nada antigo é apagado.
    const subiram: string[] = [];
    const naoSubiram: string[] = [];
    for (const a of arquivos) {
      try {
        await copiarComPaciencia(a, destino);
        subiram.push(path.basename(a));
      } catch (e) {
        naoSubiram.push(`${path.basename(a)}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (naoSubiram.length) {
      return `FALHOU: ${naoSubiram.join(" | ")}${subiram.length ? ` (subiram: ${subiram.join(", ")})` : ""}`;
    }
    // Hoje subiu inteiro: saem as pastas dos dias anteriores (só dentro de "AURA Backups").
    const raiz = `${REMOTO_DRIVE}:${PASTA_NO_DRIVE}`;
    const listadas = (await rodar("rclone", comConfig(["lsf", raiz, "--dirs-only"]), 60_000).catch(() => "")).split("\n");
    const apagadas: string[] = [];
    const falhas: string[] = [];
    for (const p of pastasAntigasNoDrive(listadas, dia, true)) {
      try {
        await rodar("rclone", comConfig(["purge", `${raiz}/${p}`]), 5 * 60_000);
        apagadas.push(p);
      } catch (e) {
        falhas.push(`${p} (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    const limpeza = falhas.length
      ? `; NÃO consegui apagar: ${falhas.join(", ")}`
      : apagadas.length
        ? `; apagados: ${apagadas.join(", ")}`
        : "";
    return `ok: ${arquivos.map((a) => path.basename(a)).join(", ")} em ${PASTA_NO_DRIVE}/${dia}${limpeza}`;
  } catch (e) {
    return `FALHOU: ${e instanceof Error ? e.message : String(e)}`;
  }
}

/**
 * Sobe os arquivos do dia para o bucket "backups" e aplica lá a mesma
 * retenção do disco.
 *
 * Por quê: o disco da VPS é a mesma máquina que roda o app. Se ela for
 * perdida, o backup vai junto. O Storage do Supabase é outro lugar; e mesmo
 * sendo o mesmo fornecedor do banco, um `delete` por engano numa tabela não
 * apaga um arquivo num bucket.
 *
 * Nunca derruba o backup: se a nuvem falhar, o arquivo local já está salvo e
 * o motivo vai no resultado, para o log do cron.
 */
async function subirParaNuvem(
  sb: SupabaseClient,
  arquivos: string[],
  dia: string,
): Promise<ResultadoBackup["nuvem"]> {
  const enviados: string[] = [];
  const apagados: string[] = [];
  const falhas: string[] = [];
  /*
   * O bucket do Supabase tem teto por arquivo (50 MB no plano). O banco
   * (~20 MB) cabe; o pacote das sessões e o do sistema não. Esses vão inteiros
   * para o Drive, então aqui não é falha: a Sentinela acusava "Backup não
   * chegou à nuvem" (crítico) toda manhã por isso (30/11/2026).
   */
  const soNoDrive: string[] = [];
  /*
   * Cada arquivo sobe por conta própria: antes, o pacote de sessões grande
   * demais derrubava o envio inteiro e a limpeza dos antigos na nuvem nunca
   * rodava. Agora o banco sobe mesmo que as sessões falhem, e o motivo vai
   * para o log.
   */
  for (const caminho of arquivos) {
    const nome = path.basename(caminho);
    try {
      const tamanho = fs.statSync(caminho).size;
      if (tamanho > MAIOR_ARQUIVO_NA_NUVEM) {
        throw new Error(`grande demais para a nuvem (${(tamanho / 1024 ** 3).toFixed(1)} GB)`);
      }
      const { error } = await sb.storage
        .from(BUCKET_NUVEM)
        .upload(nome, fs.readFileSync(caminho), { contentType: "application/gzip", upsert: true });
      if (error) throw new Error(error.message);
      enviados.push(nome);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // O banco tem de caber sempre: só sessões e sistema podem ficar só no Drive.
      if (nome !== nomesDoDia(dia).dados && /exceeded the maximum allowed size|maximum allowed size|grande demais|Payload too large|\b413\b/i.test(msg)) {
        soNoDrive.push(nome);
      } else {
        falhas.push(`${nome}: ${msg}`);
      }
    }
  }
  try {

    const { data: lista, error: erroLista } = await sb.storage.from(BUCKET_NUVEM).list("", { limit: 1000 });
    if (erroLista) throw new Error(`listar: ${erroLista.message}`);
    const nomes = (lista ?? []).map((o) => o.name);
    // Só o mais recente de cada tipo fica; o antigo sai só se o de hoje subiu.
    const hoje = nomesDoDia(dia);
    const remover = antigosParaApagar(nomes, dia, {
      dados: enviados.includes(hoje.dados),
      sessoes: enviados.includes(hoje.sessoes),
      sistema: enviados.includes(hoje.sistema),
    });
    if (remover.length > 0) {
      const { error } = await sb.storage.from(BUCKET_NUVEM).remove(remover);
      if (error) throw new Error(`apagar antigos: ${error.message}`);
      apagados.push(...remover);
    }
  } catch (e) {
    falhas.push(e instanceof Error ? e.message : String(e));
  }
  return { enviados, apagados, erro: falhas.length ? falhas.join(" | ") : null, soNoDrive };
}

export async function executarBackup(
  sb: SupabaseClient,
  pasta = PASTA_PADRAO,
  quando = new Date(),
  /*
   * turbopackIgnore é obrigatório aqui. Sem ele o Turbopack trata o caminho
   * como padrão de arquivos e tenta mapear a pasta de sessões inteira
   * (67 mil arquivos) dentro do build — foi o que estourou a memória da VPS
   * em 20/10 e derrubou o deploy. O live-manager tem a mesma marcação.
   */
  pastaSessoes = path.join(/*turbopackIgnore: true*/ process.cwd(), ".whatsapp-sessions"),
  raizSistema = process.cwd(),
): Promise<ResultadoBackup> {
  const dia = diaBR(quando);

  const { data: lista, error: erroLista } = await sb.rpc("tabelas_para_backup");
  if (erroLista) throw new Error(`Não consegui listar as tabelas: ${erroLista.message}`);
  const tabelas = (lista ?? []).map((t: { tabela: string }) => String(t.tabela));
  if (tabelas.length === 0) throw new Error("A lista de tabelas voltou vazia; backup abortado.");

  const conteudo: Record<string, unknown[]> = {};
  const falhas: string[] = [];
  let linhas = 0;
  for (const tabela of tabelas) {
    try {
      const dados = await lerTabela(sb, tabela);
      conteudo[tabela] = dados;
      linhas += dados.length;
    } catch (e) {
      falhas.push(`${tabela}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /*
   * Falhou em ler alguma tabela? Não grava nada. Um arquivo com metade do
   * banco e nome de backup é pior do que arquivo nenhum: na hora do aperto,
   * ele dá a sensação de que o dado está salvo.
   */
  if (falhas.length > 0) {
    throw new Error(`Backup abortado, não consegui ler: ${falhas.join(" | ")}`);
  }

  const { esquema, migracoes, aviso: avisoEsquema } = await lerEsquema(sb);

  fs.mkdirSync(pasta, { recursive: true });
  const nomes = nomesDoDia(dia);
  const arquivo = path.join(pasta, nomes.dados);
  const corpo = JSON.stringify({
    gerado_em: new Date().toISOString(),
    dia,
    versao: 2,
    esquema_sql: esquema,
    migracoes,
    aviso_esquema: avisoEsquema,
    tabelas: conteudo,
  });
  /*
   * Grava em temporário e renomeia. Se a VPS cair no meio da escrita, não
   * sobra um .gz truncado com cara de backup bom.
   */
  const temporario = `${arquivo}.tmp`;
  fs.writeFileSync(temporario, zlib.gzipSync(Buffer.from(corpo, "utf8")));
  fs.renameSync(temporario, arquivo);
  const bytes = fs.statSync(arquivo).size;

  const sessoes = await empacotarSessoes(pastaSessoes, path.join(pasta, nomes.sessoes));
  const sistema = await empacotarSistema(raizSistema, path.join(pasta, nomes.sistema));

  // No disco fica só o de hoje (ver antigosParaApagar). Só chega aqui com o
  // arquivo do banco de hoje já gravado e conferido pelo rename.
  const apagados: string[] = [];
  // Pacote pela metade de um backup interrompido (reinício no deploy):
  // GBs que ninguém mais apagaria.
  for (const nome of fs.readdirSync(pasta)) {
    if (!nome.endsWith(".tmp")) continue;
    try {
      const caminho = path.join(pasta, nome);
      if (Date.now() - fs.statSync(caminho).mtimeMs > 6 * 3600_000) {
        fs.unlinkSync(caminho);
        apagados.push(nome);
      }
    } catch { /* outro processo cuidou */ }
  }
  for (const nome of antigosParaApagar(fs.readdirSync(pasta), dia, { dados: true, sessoes: sessoes !== null, sistema: sistema !== null })) {
    try {
      fs.unlinkSync(path.join(pasta, nome));
      const d = diaDoBackup(nome);
      if (d && !apagados.includes(d)) apagados.push(d);
    } catch {
      /* já não estava lá */
    }
  }

  const doDia = [arquivo, ...(sessoes ? [sessoes] : []), ...(sistema ? [sistema] : [])];
  const [nuvem, drive] = await Promise.all([subirParaNuvem(sb, doDia, dia), enviarParaDrive(doDia, dia)]);

  return {
    arquivo,
    bytes,
    tabelas: tabelas.length,
    linhas,
    apagados,
    esquemaBytes: esquema.length,
    migracoes: migracoes.length,
    sessoes,
    sistema,
    nuvem,
    drive,
  };
}
