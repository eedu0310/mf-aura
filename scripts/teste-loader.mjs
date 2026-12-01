/**
 * Carregador para rodar os testes (*.teste.ts) direto no Node, sem build:
 * resolve o atalho "@/..." para src/ e aceita import sem extensão.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/teste-loader.mjs src/lib/aparencia.teste.ts
 */
import { register } from "node:module";
import { existsSync, statSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");

export async function resolve(spec, ctx, next) {
  let alvo = spec;
  if (spec.startsWith("@/")) alvo = pathToFileURL(path.join(RAIZ, spec.slice(2))).href;
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL) alvo = new URL(spec, ctx.parentURL).href;
  if (alvo.startsWith("file:")) {
    const p = fileURLToPath(alvo);
    for (const c of [p, p + ".ts", p + ".tsx", path.join(p, "index.ts")]) {
      if (existsSync(c) && statSync(c).isFile()) return next(pathToFileURL(c).href, ctx);
    }
  }
  return next(spec, ctx);
}

// Este mesmo arquivo é o gancho: registra a si próprio só quando é o --import.
if (!globalThis.__auraTesteLoader) {
  globalThis.__auraTesteLoader = true;
  register(import.meta.url);
}
