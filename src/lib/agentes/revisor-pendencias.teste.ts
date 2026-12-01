/**
 * Regras do Revisor de Pendências (src/lib/agentes/revisor-pendencias-regras.ts).
 */
import { avaliarCard, ehCobrancaDeCliente, resumoDosMotivos, type CardAberto, type SituacaoDoSistema } from "./revisor-pendencias-regras";

let falhas = 0;
let total = 0;
function igual(a: unknown, b: unknown, o_que: string) {
  total++;
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    falhas++;
    console.error(`  FALHOU: ${o_que}\n    deu:      ${JSON.stringify(a)}\n    esperava: ${JSON.stringify(b)}`);
  }
}

const AGORA = Date.parse("2026-12-01T15:00:00Z");
const FUTURO = "2026-12-10T12:00:00Z";
const PASSADO = "2026-11-20T12:00:00Z";
const R1 = "11111111-1111-1111-1111-111111111111";
const R2 = "22222222-2222-2222-2222-222222222222";
const O1 = "33333333-3333-3333-3333-333333333333";
const O2 = "44444444-4444-4444-4444-444444444444";
const W1 = "55555555-5555-5555-5555-555555555555";
const W2 = "66666666-6666-6666-6666-666666666666";

const situacao: SituacaoDoSistema = {
  agora: AGORA,
  pessoaAtiva: (id) => id !== "saiu",
  relacionamento: (id) => ({ [R1]: { proximoContatoEm: FUTURO }, [R2]: { proximoContatoEm: PASSADO } } as Record<string, { proximoContatoEm: string | null }>)[id],
  oportunidade: (id) =>
    ({
      [O1]: { etapa: "Follow-up", emAberto: true, relacionamentoId: R1 },
      [O2]: { etapa: "Fechamento", emAberto: false, relacionamentoId: R2 },
    } as Record<string, { etapa: string; emAberto: boolean; relacionamentoId: string | null }>)[id],
  conversa: (id) =>
    ({
      [W1]: { pedeAcao: false, relacionamentoId: R2, oportunidadeId: null },
      [W2]: { pedeAcao: true, relacionamentoId: R1, oportunidadeId: null },
    } as Record<string, { pedeAcao: boolean; relacionamentoId: string | null; oportunidadeId: string | null }>)[id],
};
const card = (c: Partial<CardAberto>): CardAberto => ({
  id: "x", agente: "followup", chave: `followup:vencido:${R2}`, vendedorId: "v1", entidadeTipo: "relacionamento", entidadeId: R2, titulo: "Follow-up vencido: Ana", ...c,
});
const motivo = (c: Partial<CardAberto>) => avaliarCard(card(c), situacao)?.motivo ?? null;

console.log("revisor de pendências:");
igual(ehCobrancaDeCliente({ agente: "followup", chave: "followup:vencido:x", titulo: "" }), true, "follow-up vencido é cobrança");
igual(ehCobrancaDeCliente({ agente: "pipeline", chave: "pipeline:x", titulo: "Negócio sem valor: Ana" }), false, "negócio sem valor é cadastro");
igual(ehCobrancaDeCliente({ agente: "pipeline", chave: "pipeline:x", titulo: "Negócio parado há 9 dias: Ana" }), true, "negócio parado é cobrança");
igual(ehCobrancaDeCliente({ agente: "conversas", chave: "conversas:x", titulo: "Confirme a venda: Ana" }), false, "confirmar venda não é cobrança");
igual(ehCobrancaDeCliente({ agente: "qualidade", chave: "qualidade:sem-cidade:x", titulo: "" }), false, "cadastro não é cobrança");

igual(motivo({}), null, "follow-up vencido com retorno no passado: continua");
igual(motivo({ chave: `followup:vencido:${R1}`, entidadeId: R1 }), "retorno_marcado", "follow-up com retorno futuro: sai");
igual(motivo({ vendedorId: "saiu" }), "pessoa_inativa", "pessoa que saiu: sai");
igual(motivo({ entidadeId: "99999999-9999-9999-9999-999999999999" }), "sem_entidade", "cliente apagado: sai");
igual(
  motivo({ agente: "pipeline", chave: `pipeline:${O1}`, entidadeTipo: "oportunidade", entidadeId: O1, titulo: "Negócio parado há 55 dias: Ana" }),
  "retorno_marcado",
  "negócio parado com retorno futuro no cliente: sai",
);
igual(
  motivo({ agente: "pipeline", chave: `pipeline:${O1}`, entidadeTipo: "oportunidade", entidadeId: O1, titulo: "Negócio sem valor: Ana" }),
  null,
  "negócio sem valor com retorno futuro: continua (é cadastro)",
);
igual(
  motivo({ agente: "pipeline", chave: `pipeline:${O2}`, entidadeTipo: "oportunidade", entidadeId: O2, titulo: "Negócio parado há 9 dias: Ana" }),
  "negocio_decidido",
  "negócio já fechado: sai",
);
igual(
  motivo({ agente: "conversas", chave: `conversas:${W1}`, entidadeTipo: null, entidadeId: null, titulo: "Risco de perder: Ana" }),
  "conversa_sem_acao",
  "conversa que não pede mais ação: sai",
);
igual(
  motivo({ agente: "conversas", chave: `conversas:${W2}`, entidadeTipo: null, entidadeId: null, titulo: "Cliente esperando resposta: Ana" }),
  "retorno_marcado",
  "conversa esperando, mas cliente com retorno futuro: sai",
);
igual(
  motivo({ agente: "conversas", chave: `conversas:${W2}`, entidadeTipo: null, entidadeId: null, titulo: "Confirme a venda: Ana" }),
  null,
  "confirmar venda com retorno futuro: continua",
);
igual(
  motivo({ agente: "conversas", chave: "conversas:77777777-7777-7777-7777-777777777777", entidadeTipo: null, entidadeId: null, titulo: "Risco de perder: Ana" }),
  "sem_entidade",
  "conversa apagada: sai",
);
igual(
  motivo({ agente: "qualidade", chave: "qualidade:sem-cidade:v1", entidadeTipo: "perfil", entidadeId: "v1", titulo: "Cadastro: 7 clientes sem cidade" }),
  null,
  "card de cadastro: continua",
);
igual(
  avaliarCard(card({ chave: `followup:vencido:${R1}`, entidadeId: R1 }), situacao)?.texto.includes("10/12/2026"),
  true,
  "o motivo diz a data do retorno",
);
igual(resumoDosMotivos({ retorno_marcado: 3, negocio_decidido: 1 }), "3 com retorno marcado, 1 negócio já decidido", "resumo para o escritório");
igual(resumoDosMotivos({}), "", "resumo vazio");

console.log(`  ${total - falhas}/${total} conferências ok`);
if (falhas) process.exit(1);
