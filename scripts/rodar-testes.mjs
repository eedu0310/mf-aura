/**
 * Roda todos os testes do AURA (src/**\/*.teste.ts) direto no Node, um por
 * vez, e falha se algum falhar. Usado pelo Agente Programador no GitHub antes
 * de abrir o pull request (e serve para rodar à mão: npm run teste).
 */
import { readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOADER = pathToFileURL(path.join(RAIZ, "scripts", "teste-loader.mjs")).href;

/** Testes que precisam de banco ou rede de verdade ficam de fora aqui. */
const FORA = [/simulacao\.teste\.ts$/];

function achar(dir) {
  const saida = [];
  for (const nome of readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) saida.push(...achar(p));
    else if (nome.endsWith(".teste.ts") && !FORA.some((r) => r.test(p.replace(/\\/g, "/")))) saida.push(p);
  }
  return saida;
}

const arquivos = achar(path.join(RAIZ, "src")).sort();
const falharam = [];
for (const arq of arquivos) {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "--import", LOADER, arq], {
    cwd: RAIZ,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120_000,
  });
  const rel = path.relative(RAIZ, arq);
  if (r.status === 0) console.log(`ok     ${rel}`);
  else {
    falharam.push(rel);
    console.log(`FALHOU ${rel}\n${(r.stdout + r.stderr).split("\n").slice(-25).join("\n")}`);
  }
}
console.log(`\n${arquivos.length - falharam.length}/${arquivos.length} arquivos de teste passaram.`);
if (falharam.length) process.exit(1);
