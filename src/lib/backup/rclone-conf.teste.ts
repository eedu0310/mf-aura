/**
 * Gravação da chave no rclone.conf (src/lib/backup/rclone-conf.ts).
 */
import { aplicarNaSecao } from "./rclone-conf";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

console.log("rclone.conf:");
const atual = "[outro]\ntype = s3\n\n[aura-drive]\ntype = drive\nscope = drive\ntoken = {\"velho\":1}\nroot_folder_id = abc\n\n[mais]\ntype = local\n";
const novo = aplicarNaSecao(atual, "aura-drive", { type: "drive", client_id: "ID", client_secret: "SEG", token: '{"novo":2}' });
igual(novo.includes("[outro]\ntype = s3"), true, "outro remote antes fica igual");
igual(novo.includes("[mais]\ntype = local"), true, "outro remote depois fica igual");
igual(novo.includes('token = {"novo":2}') && !novo.includes("velho"), true, "token trocado");
igual(novo.includes("root_folder_id = abc") && novo.includes("scope = drive"), true, "o resto da seção fica");
igual(novo.includes("client_id = ID") && novo.includes("client_secret = SEG"), true, "chave própria entra na seção");
igual(novo.indexOf("client_id = ID") < novo.indexOf("[mais]"), true, "chave nova fica dentro da seção certa");
const vazio = aplicarNaSecao("", "aura-drive", { type: "drive", token: "{}" });
igual(vazio, "[aura-drive]\ntype = drive\ntoken = {}\n", "arquivo vazio: cria a seção");
const semSecao = aplicarNaSecao("[outro]\ntype = s3\n", "aura-drive", { type: "drive" });
igual(semSecao, "[outro]\ntype = s3\n\n[aura-drive]\ntype = drive\n", "sem a seção: acrescenta no fim");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
