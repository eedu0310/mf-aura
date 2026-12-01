/**
 * Cofre dos segredos que o AURA guarda no banco (aura_segredos).
 *
 * O token do GitHub do Agente Programador fica CIFRADO (AES-256-GCM) com uma
 * chave que só existe nas variáveis da VPS (AURA_SEGREDOS_CHAVE, ou a chave
 * de serviço do Supabase quando ela não existe). Assim, uma cópia do banco —
 * o backup das 22h que vai para o Google Drive, por exemplo — não entrega o
 * token: sem a variável do servidor, o valor guardado é só ruído.
 *
 * O GCM também acusa adulteração: valor trocado no banco não decifra.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSAO = "v1";

function chave(segredoDoServidor: string): Buffer {
  return createHash("sha256").update(`aura-segredos-${VERSAO}|${segredoDoServidor}`).digest();
}

export function segredoDoServidor(): string | null {
  return process.env.AURA_SEGREDOS_CHAVE || process.env.SUPABASE_SERVICE_ROLE_KEY || null;
}

export function cifrar(valor: string, segredo: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(segredo), iv);
  const dados = Buffer.concat([c.update(valor, "utf8"), c.final()]);
  return [VERSAO, iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(":");
}

/** null = não é um valor do cofre, a chave do servidor mudou ou alguém mexeu no valor. */
export function decifrar(guardado: string, segredo: string): string | null {
  const [versao, iv, tag, dados] = guardado.split(":");
  if (versao !== VERSAO || !iv || !tag || !dados) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", chave(segredo), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
