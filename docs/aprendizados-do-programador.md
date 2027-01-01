# Caderno do Agente Programador

O Agente Programador lê este caderno antes de cada correção e, no fim, acrescenta
aqui o que aprendeu que vale para as próximas (uma linha por lição, com a data).
É a memória dele: o que funcionou, o que quebrou, armadilhas do código.

Regras do caderno:
- Só lição que ajuda numa correção FUTURA (onde fica algo, um cuidado, um padrão).
  Não descreva a correção em si — isso já está no pull request.
- Uma linha cada, começando pela data: `- 01/12/2026 — ...`
- Nunca coloque segredo, nome de cliente, telefone ou dado pessoal.
- Lição que ficou errada: risque com `~~...~~` e escreva a certa embaixo.

## Lições

- 01/12/2026 — A tela do gestor salva a paleta em `aparencia_config`, mas uma data comemorativa ligada vence a paleta escolhida (`paletaDoDia` em `src/lib/aparencia.ts`); salvar no meio da data pausa a data até ela acabar (`pausadaAte`).
- 01/12/2026 — A engrenagem de Configurações fica no rodapé do menu do vendedor (`src/components/vendor-sidebar.tsx`); no Painel do Gestor o rodapé é um menu que abre para cima (`src/components/area-de-trabalho.tsx`); no celular é `src/components/mobile-navbar.tsx`. As três levam para `/configuracoes`.
- 01/12/2026 — Testes rodam no Node puro com `--experimental-strip-types`: não use sintaxe que só o TypeScript entende em tempo de execução (enum, namespace, parameter properties).
- 01/12/2026 — Pop-up com fundo escuro em `fixed inset-0` cobre o menu lateral e "rouba" o clique (a engrenagem ficava à vista mas não respondia). No computador o menu tem `w-60`: fundo de pop-up começa em `lg:left-60`, e clicar fora fecha. A trava da meta mensal cobre a tela inteira de propósito.
- 01/01/2027 — `AbortController` com `clearTimeout` no `finally` logo depois do `fetch` só limita até o cabeçalho: o `arrayBuffer()` do corpo fica sem prazo. Em agente com prazo de rodada (200 s, `comPrazo` em `motor.ts`), o prazo tem de cobrir até ler o corpo e caber no `ctx.prazo`.
