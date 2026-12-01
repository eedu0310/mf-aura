/**
 * Conversa do AURA com o GitHub, para o Agente Programador.
 *
 * O token (fine-grained, só do repositório do AURA: Contents, Pull requests e
 * Actions com escrita) fica em aura_segredos ("github_token") CIFRADO pelo
 * cofre (cofre.ts), gravado pelo gestor mestre na tela do agente, ou na
 * variável AURA_GITHUB_TOKEN da VPS. Nunca volta para a tela nem vai para log.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { decifrar, segredoDoServidor } from "./cofre";
import { ramoDoPedido, tituloDaRodada, type ArquivoMudado } from "./regras";

export const REPOSITORIO = process.env.AURA_GITHUB_REPO || "eedu0310/mf-aura";
export const ROTEIRO = "agente-programador.yml";
const API = "https://api.github.com";

export async function tokenDoGithub(sb: SupabaseClient): Promise<string | null> {
  if (process.env.AURA_GITHUB_TOKEN) return process.env.AURA_GITHUB_TOKEN;
  const { data } = await sb.from("aura_segredos").select("valor").eq("nome", "github_token").maybeSingle();
  const guardado = data?.valor as string | undefined;
  const segredo = segredoDoServidor();
  if (!guardado || !segredo) return null;
  return decifrar(guardado, segredo);
}

export class ErroGithub extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

async function gh<T>(token: string, caminho: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(caminho.startsWith("http") ? caminho : `${API}${caminho}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "aura-agente-programador",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (r.status === 204) return undefined as T;
  const texto = await r.text();
  if (!r.ok) {
    let msg = texto.slice(0, 300);
    try {
      msg = (JSON.parse(texto) as { message?: string }).message ?? msg;
    } catch {
      /* texto puro */
    }
    throw new ErroGithub(r.status, `GitHub ${r.status}: ${msg}`);
  }
  return (texto ? JSON.parse(texto) : undefined) as T;
}

/** O token funciona e enxerga o repositório? (para a tela de conexão) */
export async function conferirAcesso(token: string): Promise<{ ok: boolean; erro?: string; roteiro: boolean }> {
  try {
    await gh(token, `/repos/${REPOSITORIO}`);
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e), roteiro: false };
  }
  try {
    await gh(token, `/repos/${REPOSITORIO}/actions/workflows/${ROTEIRO}`);
    return { ok: true, roteiro: true };
  } catch {
    return { ok: true, roteiro: false };
  }
}

export async function dispararRoteiro(token: string, id: string, pedido: string): Promise<void> {
  await gh(token, `/repos/${REPOSITORIO}/actions/workflows/${ROTEIRO}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: "main", inputs: { id, pedido } }),
  });
}

export interface Rodada {
  status: string; // queued | in_progress | completed
  conclusao: string | null; // success | failure | cancelled…
  url: string;
}

export async function rodadaDoPedido(token: string, id: string): Promise<Rodada | null> {
  const r = await gh<{ workflow_runs: Array<{ display_title: string; status: string; conclusion: string | null; html_url: string }> }>(
    token,
    `/repos/${REPOSITORIO}/actions/workflows/${ROTEIRO}/runs?event=workflow_dispatch&per_page=30`,
  );
  const run = r.workflow_runs.find((w) => w.display_title === tituloDaRodada(id));
  return run ? { status: run.status, conclusao: run.conclusion, url: run.html_url } : null;
}

export interface PullRequest {
  numero: number;
  url: string;
  estado: string; // open | closed
  juntado: boolean;
  nodeId: string;
  corpo: string;
}

export async function prDoPedido(token: string, id: string): Promise<PullRequest | null> {
  const [dono] = REPOSITORIO.split("/");
  const lista = await gh<Array<{ number: number; html_url: string; state: string; merged_at: string | null; node_id: string; body: string | null }>>(
    token,
    `/repos/${REPOSITORIO}/pulls?state=all&head=${encodeURIComponent(`${dono}:${ramoDoPedido(id)}`)}&per_page=5`,
  );
  const p = lista[0];
  return p ? { numero: p.number, url: p.html_url, estado: p.state, juntado: !!p.merged_at, nodeId: p.node_id, corpo: p.body ?? "" } : null;
}

export async function arquivosDoPr(token: string, numero: number): Promise<ArquivoMudado[]> {
  const saida: ArquivoMudado[] = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const lista = await gh<Array<{ filename: string; additions: number; deletions: number; status: string }>>(
      token,
      `/repos/${REPOSITORIO}/pulls/${numero}/files?per_page=100&page=${pagina}`,
    );
    saida.push(...lista.map((f) => ({ arquivo: f.filename, adicionadas: f.additions, removidas: f.deletions, status: f.status })));
    if (lista.length < 100) break;
  }
  return saida;
}

export async function juntarPr(token: string, numero: number, titulo: string): Promise<void> {
  await gh(token, `/repos/${REPOSITORIO}/pulls/${numero}/merge`, {
    method: "PUT",
    body: JSON.stringify({ merge_method: "squash", commit_title: `${titulo} (#${numero})`.slice(0, 250) }),
  });
}

export async function fecharPr(token: string, numero: number, comentario: string): Promise<void> {
  await gh(token, `/repos/${REPOSITORIO}/issues/${numero}/comments`, { method: "POST", body: JSON.stringify({ body: comentario }) }).catch(() => {});
  await gh(token, `/repos/${REPOSITORIO}/pulls/${numero}`, { method: "PATCH", body: JSON.stringify({ state: "closed" }) });
}

/**
 * Desfazer: o GitHub monta um pull request que reverte o que entrou (mutação
 * revertPullRequest) e o AURA junta esse no main. A VPS publica o código de
 * antes em ~25 min.
 */
export async function desfazerPr(token: string, pr: PullRequest): Promise<number> {
  const r = await gh<{ data?: { revertPullRequest?: { revertPullRequest?: { number: number } } }; errors?: Array<{ message: string }> }>(
    token,
    `${API}/graphql`,
    {
      method: "POST",
      body: JSON.stringify({
        query:
          "mutation($id: ID!) { revertPullRequest(input: { pullRequestId: $id, title: \"Desfazer correção do Agente Programador\" }) { revertPullRequest { number } } }",
        variables: { id: pr.nodeId },
      }),
    },
  );
  const numero = r.data?.revertPullRequest?.revertPullRequest?.number;
  if (!numero) throw new ErroGithub(500, `GitHub não montou a reversão: ${r.errors?.[0]?.message ?? "sem resposta"}`);
  await juntarPr(token, numero, `Desfazer #${pr.numero}`);
  return numero;
}
