/**
 * Regras do Agente Programador (src/lib/programador/regras.ts).
 */
import {
  achadoViraPedido,
  classificarMudanca,
  limparPedido,
  precisaAprovacao,
  PUBLICACOES_AUTOMATICAS_POR_DIA,
  riscoDoCard,
  type ArquivoMudado,
} from "./regras";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}
const arq = (arquivo: string, linhas = 10, status = "modified"): ArquivoMudado => ({ arquivo, adicionadas: linhas, removidas: 0, status });
const grav = (a: ArquivoMudado[]) => classificarMudanca(a).gravidade;

console.log("agente programador:");
igual(grav([arq("src/components/vendas-view.tsx".replace("vendas", "lista"))]), "leve", "tela comum, poucas linhas: leve");
igual(grav([arq("src/lib/periodo.ts"), arq("src/lib/periodo.teste.ts")]), "leve", "regra + teste: leve");
igual(grav([arq(".github/workflows/agente-programador.yml")]), "proibida", "mexer no próprio roteiro: proibido");
igual(grav([arq("src/lib/programador/regras.ts")]), "proibida", "mexer nas próprias travas: proibido");
igual(grav([arq(".env.local")]), "proibida", ".env: proibido");
igual(grav([arq("supabase/migrations/200_x.sql")]), "proibida", "migração: proibido");
igual(grav([arq("deploy/aura-crons")]), "proibida", "configuração da VPS: proibido");
igual(grav([]), "proibida", "sem arquivo: não publica");
igual(grav([arq("src/lib/whatsapp/live-manager.ts", 2)]), "grave", "conexão do WhatsApp: grave");
igual(grav([arq("src/lib/auth-empresa.ts", 2)]), "grave", "login: grave");
igual(grav([arq("src/components/vendas-view.tsx", 2)]), "grave", "vendas: grave");
igual(grav([arq("src/lib/metas-mensais.ts", 2)]), "grave", "metas: grave");
igual(grav([arq("package.json", 1)]), "grave", "dependências: grave");
igual(grav([arq("src/lib/agentes/motor.ts", 3)]), "grave", "motor dos agentes: grave");
igual(grav([arq("CLAUDE.md", 3)]), "grave", "mudar o manual do agente: grave");
igual(grav([arq("docs/aprendizados-do-programador.md", 2), arq("src/lib/periodo.ts", 5)]), "leve", "anotar lição no caderno: leve");
igual(grav([arq("src/lib/a.ts", 200)]), "grave", "mais de 150 linhas: grave");
igual(grav(Array.from({ length: 7 }, (_, i) => arq(`src/lib/x${i}.ts`, 2))), "grave", "mais de 6 arquivos: grave");
igual(grav([arq("src/lib/velho.ts", 5, "removed")]), "grave", "apagar arquivo: grave");
igual(classificarMudanca([arq("src/lib/a.ts", 20), arq("src/lib/b.ts", 30)]).linhas, 50, "conta as linhas");

const leve = classificarMudanca([arq("src/lib/a.ts")]);
igual(precisaAprovacao(leve, 0), false, "leve no começo do dia: sobe sozinha");
igual(precisaAprovacao(leve, PUBLICACOES_AUTOMATICAS_POR_DIA), true, "leve depois do limite do dia: pede aprovação");
igual(precisaAprovacao(classificarMudanca([arq("src/lib/auth.ts")]), 0), true, "grave: sempre pede aprovação");

igual(achadoViraPedido("cacador-erros:agente-erro:pipeline:0b5f7c2e-1111-2222-3333-444455556666", "alta"), true, "erro de agente alto: vira pedido");
igual(achadoViraPedido("cacador-erros:cron-parou:backup:0b5f7c2e-1111-2222-3333-444455556666", "alta"), false, "cron parado (operação): não vira");
igual(achadoViraPedido("cacador-erros:link-quebrado:/x:0b5f7c2e-1111-2222-3333-444455556666", "media"), false, "média: não vira");
igual(riscoDoCard("cacador-erros:agente-erro:pipeline:0b5f7c2e-1111-2222-3333-444455556666"), "agente-erro:pipeline", "chave estável sem o gestor");

igual(limparPedido("arrume ${{ secrets.X }} isso sk-ant-abc123 e ghp_zzzz"), "arrume  isso [segredo removido] e [segredo removido]", "tira expressão do Actions e segredo");
igual(limparPedido("a".repeat(5000)).length, 4000, "corta o tamanho");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
