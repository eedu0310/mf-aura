@AGENTS.md

# AURA — manual para quem mexe no código (gente ou agente)

Este arquivo é lido por qualquer Claude que trabalhe no repositório — inclusive
o **Agente Programador** do próprio AURA (GitHub Actions,
`.github/workflows/agente-programador.yml`). Leia inteiro antes de mudar algo.
Depois leia também `docs/aprendizados-do-programador.md`: são as lições que o
próprio agente foi anotando a cada correção.

## O que é o AURA

CRM de vendas (o "Sales OS") de quatro lojas de aquecimento do RS, do mesmo dono:
**MF International** (fábrica de lareiras), **LF Lareiras**, **A&G Aquecimento**
(às vezes escrito AEG) e **Sole Aquecimento / Sole Ferro e Fogo**. Os usuários são
vendedores, gestores de loja e gestores mestres (veem as quatro lojas). Tudo em
**português do Brasil**: telas, mensagens, comentários e nomes de variáveis.

No ar em https://crm.mflaser.com.br (VPS própria). Versão no ar: `/api/versao`.

## Stack

- **Next.js 16** (App Router, build com `--webpack`) + **React 19** + Tailwind.
  ⚠️ Não é o Next.js do seu treino: veja `node_modules/next/dist/docs/`.
- **Supabase** (Postgres + Auth + Storage). Cliente do navegador em
  `src/lib/supabase/client.ts`, do servidor com a sessão em
  `src/lib/supabase/server.ts`, com a chave de serviço em
  `src/lib/supabase/service.ts` (só em rota/servidor, nunca no navegador).
- **Claude (Anthropic)** para a IA: `src/lib/aura/ia.ts` e companhia. Toda
  chamada passa por `podeChamarIA()` (`src/lib/aura/custo-ia.ts`) e fica
  registrada em `ia_uso` — há saldo e orçamento por função.
- **WhatsApp** por Baileys, dentro do próprio servidor
  (`src/lib/whatsapp/live-manager.ts`). Supervisor das conversas em
  `src/lib/whatsapp/supervisor.ts`; vigia das conexões em
  `src/lib/whatsapp/guardiao.ts`.
- Crons da VPS (`deploy/aura-crons`) batem em `/api/cron/*` com `CRON_SECRET`.
  Diário dos crons: tabela `aura_execucoes_cron`.

## Mapa rápido

| Onde | O quê |
|---|---|
| `src/app/(vendedor)/*` | telas do vendedor (meu-dia, pipeline, leads, relacionamentos, vendas, whatsapp, configuracoes…) |
| `src/app/gestor` + `src/components/gestor/*` | Painel do Gestor (abas registradas em `src/components/gestor/areas.ts`) |
| `src/components/vendor-sidebar.tsx`, `area-de-trabalho.tsx`, `mobile-navbar.tsx` | menus: do vendedor, do Painel do Gestor e do celular |
| `src/app/api/*` | rotas; `api/cron/*` são os crons; `api/gestor/*` só gestor |
| `src/lib/agentes/*` | equipe de agentes: `motor.ts`, `tipos.ts`, `nativos/*` (um arquivo por agente, registrados em `nativos/index.ts`), Diretora em `diretora.ts`, mesas de rotinas em `sistema.ts` |
| `src/lib/programador/*` | o Agente Programador (regras, GitHub, cofre). **O agente não pode mexer aqui.** |
| `src/lib/funil.ts` | etapas do funil por loja (`acharEtapa`, `ehFechada`, `ehPosVenda`…) — nunca compare nome de etapa "na mão" |
| `src/lib/fuso.ts`, `src/lib/periodo.ts`, `src/lib/data-futura.ts` | datas SEMPRE no fuso de São Paulo |
| `src/lib/aparencia.ts` | paletas, datas comemorativas e paleta pessoal |
| `supabase/migrations/NNN_*.sql` | migrações numeradas (a próxima é a maior + 1) |
| `docs/` | `agentes.md` (desenho da equipe), `design-system.md`, `vps-nova.md`, `aprendizados-do-programador.md` |

## Regras que não se quebram

1. **Nenhum código manda mensagem para cliente sozinho.** A IA e os agentes
   SUGEREM; o vendedor envia. Vale para WhatsApp, Instagram, e-mail e chat.
2. **Agentes não alteram dado de negócio** (venda, cliente, etapa, dono). Eles
   escrevem só nas tabelas da equipe (`aura_recomendacoes`, `notificacoes`,
   escritório, propostas, conhecimento sugerido).
3. **A conexão do WhatsApp (Baileys, `live-manager.ts`) não muda** a não ser
   que o pedido seja exatamente sobre ela. Um erro ali derruba as conexões da
   equipe inteira.
4. **Segredo nunca vai para código, log, resposta de API nem tela.** Chaves
   ficam no `.env.local` da VPS ou cifradas em `aura_segredos`
   (`src/lib/programador/cofre.ts`).
5. **Toda rota confere quem chama** (`getEmpresaAutenticada` em
   `src/lib/auth-empresa.ts`): vendedor vê a própria carteira, gestor a loja,
   gestor mestre (`gestorMestre && gestorAprovado`) as quatro.
6. O Agente Programador **não mexe** em: `.github/`, `.env*`, `deploy/`,
   `supabase/` (migração é aplicada por gente, no Supabase, antes do deploy),
   `src/lib/programador/`, `src/app/api/gestor/programador/`,
   `src/lib/agentes/nativos/programador.ts`. Mudança em WhatsApp, login,
   permissões, vendas, metas, motor dos agentes, dependências ou neste
   `CLAUDE.md` é **grave** e espera um gestor mestre aprovar.

## Como o código é escrito aqui

- **Arquivos em CRLF.** Ao editar, mantenha o fim de linha do arquivo.
- Comentário explica o **porquê** e, quando é correção, a data e o que
  aconteceu ("01/12/2026: o gestor salvou o Azul-marinho e…"). Mantenha os
  comentários existentes atualizados.
- Regra de negócio fica numa função **pura** num arquivo `*-regras.ts` ou em
  `src/lib/*.ts`, com teste `*.teste.ts` ao lado. Tela e rota só chamam.
- Datas: use `src/lib/fuso.ts` / `hojeSP()` — `toISOString()` é UTC e já
  causou meta gravada no mês errado e alerta no ano errado.
- Rotas do Next 16: arquivo `route.ts` **só pode exportar** `GET`/`POST`/…,
  `runtime`, `dynamic` etc. Função auxiliar vai para `src/lib`. Parâmetro
  dinâmico chega como Promise: `ctx: { params: Promise<{ id: string }> }`.
- Leitura grande do PostgREST passa de 1000 linhas: use `todasAsLinhas`
  (`src/lib/supabase/todas-as-linhas.ts`) ou `lerTudo`/`lerPorIds`
  (`src/lib/agentes/nativos/comum.ts`, blocos de 150 ids no `.in()`).
- Componentes de UI prontos em `src/components/ui` (`Card`, `CardHeader`,
  `Alerta`, `Selo`, `classeBotao`…) e classes `aura-*` (`aura-input`,
  `aura-card`). Cores pelas variáveis do tema (`text-aura-graphite`,
  `bg-aura-sunken`…), nunca cor fixa — há tema claro, escuro e várias paletas.
- Texto de tela curto, direto, sem jargão técnico — quem lê é vendedor.

## Testes e conferência (rode antes de entregar)

```bash
npm run teste                      # todos os src/**/*.teste.ts (Node, sem build)
npx tsc --noEmit -p .              # tipos
AURA_PULAR_CONFERENCIA_ENV=1 node node_modules/next/dist/bin/next build --webpack
```

Teste é um arquivo `*.teste.ts` com a função `igual(a, b, "o que confere")` e
`process.exit(1)` se algo falhar (veja `src/lib/periodo.teste.ts`). Um teste só:
`node --experimental-strip-types --no-warnings --import ./scripts/teste-loader.mjs src/lib/x.teste.ts`.
Mudou uma regra? Acrescente a conferência que pegaria o defeito.

## Publicação

`main` no GitHub = produção. A VPS puxa o `main` sozinha (`deploy/auto-deploy.sh`),
faz o build e reinicia (alguns minutos). O ramo `main` é protegido contra
apagar e reescrever histórico. O Agente Programador nunca empurra no `main`:
ele abre pull request e o AURA decide (leve entra sozinha, grave espera
aprovação, proibida é fechada). Tudo pode ser desfeito pela tela
Gestor › Agentes › Agente Programador.

## Quando o pedido não estiver claro

Não adivinhe. Se não der para reproduzir ou o pedido for vago (ex.: "o botão
não funciona" sem dizer onde), **procure a causa no código**, e se não achar
uma causa concreta, não mude nada e explique no resumo o que conferiu e o que
precisa de mais detalhe (tela, aparelho, o que aparece). Mudança "por via das
dúvidas" é pior que nenhuma.
