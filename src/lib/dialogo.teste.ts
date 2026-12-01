/**
 * Avisos e confirmações no visual da AURA (src/lib/dialogo.ts).
 */
import { botaoDaPergunta, ehAcaoPerigosa, tomDoTexto } from "./dialogo";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

console.log("diálogo:");
igual(tomDoTexto("Rascunho salvo com sucesso!"), "sucesso", "salvo: verde");
igual(tomDoTexto("Erro ao exportar PDF. Tente novamente."), "erro", "erro: vermelho");
igual(tomDoTexto("Sua sessão expirou. Entre de novo para continuar."), "erro", "sessão expirou: vermelho");
igual(tomDoTexto("Falta preencher: Meta de faturamento (R$)."), "atencao", "falta preencher: amarelo");
igual(tomDoTexto("Preencha pelo menos faturamento e clientes novos"), "atencao", "preencha: amarelo");
igual(tomDoTexto("Sem dados para exportar"), "atencao", "sem dados: amarelo");
igual(tomDoTexto("Link copiado!"), "sucesso", "copiado: verde");
igual(tomDoTexto("A AURA está analisando a conversa."), "info", "resto: informativo");

igual(ehAcaoPerigosa("Excluir o lead Ana?"), true, "excluir é perigoso");
igual(ehAcaoPerigosa("Desconectar o WhatsApp deste computador?"), true, "desconectar é perigoso");
igual(ehAcaoPerigosa("Restaurar o lead Ana?"), false, "restaurar não é perigoso");
igual(ehAcaoPerigosa("Confirmar o fechamento desta oportunidade?"), false, "fechar venda não é perigoso");

igual(botaoDaPergunta("Excluir o lead Ana?"), "Excluir", "botão diz a ação");
igual(botaoDaPergunta("Trazer Ana de volta para a equipe?"), "Trazer de volta", "trazer de volta");
igual(botaoDaPergunta("Tem certeza que deseja excluir esta oportunidade?"), "Confirmar", "pergunta sem verbo no começo: Confirmar");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
