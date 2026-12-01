import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import fs from "node:fs";
import { getEmpresaAutenticada } from "@/lib/auth-empresa";
import { CONFIG_RCLONE, PASTA_NO_DRIVE, REMOTO_DRIVE } from "@/lib/backup/executar";
import { aplicarNaSecao } from "@/lib/backup/rclone-conf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Google Drive do backup: trocar a chave do rclone pelo próprio AURA.
 *
 * 01/12/2026: o rclone usava a chave do Google que vem com ele (compartilhada
 * por todo mundo que usa rclone e limitada pelo Google): "rateLimitExceeded"
 * em 27 e 28/11 e o envio travado em 30/11. O dono criou uma chave própria no
 * Google Cloud, mas entrar na VPS por SSH não deu certo — então a troca é
 * feita aqui, só pelo gestor mestre.
 *
 * GET  → a situação: o remote existe? usa chave própria? o Drive responde?
 * POST { clientId, clientSecret, token } → grava no rclone.conf (cópia do
 *      anterior antes) e testa listando o Drive.
 *
 * O segredo e o token NUNCA voltam na resposta nem vão para o log: o rclone
 * recebe pela lista de argumentos (sem shell) e o resultado devolvido são só
 * os nomes das pastas do Drive.
 */
function rclone(args: string[], tempoMs = 60_000): Promise<{ ok: boolean; saida: string; erro: string }> {
  const comConfig = fs.existsSync(CONFIG_RCLONE) ? [...args, "--config", CONFIG_RCLONE] : args;
  return new Promise((resolve) => {
    execFile("rclone", comConfig, { timeout: tempoMs, maxBuffer: 1024 * 1024 }, (e, stdout, stderr) => {
      resolve({ ok: !e, saida: String(stdout ?? ""), erro: String(stderr ?? "").trim().split("\n").pop() ?? "" });
    });
  });
}

async function situacao() {
  const remotos = await rclone(["listremotes"], 20_000);
  if (!remotos.ok) return { rcloneInstalado: false, conectado: false, chavePropria: false, pastas: [] as string[], erro: "rclone não está instalado na VPS." };
  const existe = remotos.saida.split("\n").some((r) => r.trim() === `${REMOTO_DRIVE}:`);
  if (!existe) return { rcloneInstalado: true, conectado: false, chavePropria: false, pastas: [], erro: `Falta o remote "${REMOTO_DRIVE}" no rclone.` };
  // Só o client_id interessa (o resto da configuração tem segredo e não sai daqui).
  const conf = await rclone(["config", "show", REMOTO_DRIVE], 20_000);
  const clientId = /^client_id\s*=\s*(.+)$/m.exec(conf.saida)?.[1]?.trim() ?? "";
  const lista = await rclone(["lsd", `${REMOTO_DRIVE}:`, "--timeout", "30s", "--contimeout", "15s"], 60_000);
  const pastas = lista.saida
    .split("\n")
    .map((l) => l.trim().split(/\s+/).slice(4).join(" "))
    .filter(Boolean);
  return {
    rcloneInstalado: true,
    conectado: lista.ok,
    chavePropria: !!clientId,
    clientIdFinal: clientId ? clientId.slice(0, 12) : null,
    temPastaDoBackup: pastas.includes(PASTA_NO_DRIVE),
    pastas: pastas.slice(0, 20),
    erro: lista.ok ? null : lista.erro.slice(0, 300),
  };
}

export async function GET(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  if (!auth?.gestorMestre) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });
  return NextResponse.json(await situacao());
}

export async function POST(request: Request) {
  const auth = await getEmpresaAutenticada(request);
  if (!auth?.gestorMestre) return NextResponse.json({ erro: "Só o gestor mestre." }, { status: 403 });

  const corpo = (await request.json().catch(() => null)) as { clientId?: string; clientSecret?: string; token?: string } | null;
  const clientId = String(corpo?.clientId ?? "").trim();
  const clientSecret = String(corpo?.clientSecret ?? "").trim();
  const tokenBruto = String(corpo?.token ?? "").trim();

  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
    return NextResponse.json({ erro: "ID do cliente inválido (termina em .apps.googleusercontent.com)." }, { status: 400 });
  }
  if (!/^GOCSPX-[\w-]{10,}$/.test(clientSecret)) {
    return NextResponse.json({ erro: "Segredo inválido (começa com GOCSPX-)." }, { status: 400 });
  }
  // A autorização é a linha {...} que o rclone authorize imprime.
  const linha = tokenBruto.split(/\r?\n/).map((l) => l.trim()).find((l) => l.startsWith("{") && l.endsWith("}")) ?? tokenBruto;
  let token: Record<string, unknown>;
  try {
    token = JSON.parse(linha);
  } catch {
    return NextResponse.json({ erro: "A autorização precisa ser a linha inteira de { até }." }, { status: 400 });
  }
  if (typeof token.access_token !== "string" || typeof token.refresh_token !== "string") {
    return NextResponse.json({ erro: "A autorização não tem access_token e refresh_token. Gere de novo com o rclone authorize." }, { status: 400 });
  }

  // Cópia da configuração atual antes de mexer.
  try {
    if (fs.existsSync(CONFIG_RCLONE)) fs.copyFileSync(CONFIG_RCLONE, `${CONFIG_RCLONE}.antes-da-chave-propria`);
  } catch {
    /* sem permissão para a cópia: segue, o rclone ainda pode gravar */
  }

  const tokenJson = JSON.stringify(token);
  let conteudo = "";
  try {
    conteudo = fs.existsSync(CONFIG_RCLONE) ? fs.readFileSync(CONFIG_RCLONE, "utf8") : "";
  } catch (e) {
    return NextResponse.json({ erro: `O AURA não consegue ler ${CONFIG_RCLONE} na VPS (${e instanceof Error ? e.message : e}).` }, { status: 500 });
  }
  const valores: Record<string, string> = { type: "drive", client_id: clientId, client_secret: clientSecret, token: tokenJson };
  if (!conteudo.includes(`[${REMOTO_DRIVE}]`)) valores.scope = "drive";
  try {
    fs.writeFileSync(CONFIG_RCLONE, aplicarNaSecao(conteudo, REMOTO_DRIVE, valores), { mode: 0o600 });
  } catch (e) {
    return NextResponse.json(
      { erro: `O AURA não tem permissão para gravar em ${CONFIG_RCLONE} na VPS (${e instanceof Error ? e.message : e}).` },
      { status: 500 },
    );
  }
  const s = await situacao();
  return NextResponse.json({ ok: s.conectado, ...s });
}
