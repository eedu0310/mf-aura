-- =============================================================================
-- 125 — Veredito do Supervisor: a conversa pede ação do vendedor?
--
-- Pedido de 01/12/2026: "todo agente lê a conversa; ele vai ver que não
-- precisa de alerta". A cada análise o Supervisor do WhatsApp diz se o
-- vendedor precisa fazer algo agora (precisa_resposta) e, quando não, o
-- porquê (sem_alerta_motivo: "cliente agradeceu e encerrou", "retorno
-- combinado para janeiro"). Os alertas automáticos respeitam esse veredito
-- até chegar mensagem nova (filtrarPeloVeredito em
-- src/lib/whatsapp/stage-rules.ts). Nulo = ainda não analisada com a regra.
-- =============================================================================
alter table public.whatsapp_ia_leads
  add column if not exists precisa_resposta boolean,
  add column if not exists sem_alerta_motivo text;

comment on column public.whatsapp_ia_leads.precisa_resposta is
  'Veredito da última análise do Supervisor: o vendedor precisa agir agora nesta conversa? false = sem alerta até mensagem nova.';
comment on column public.whatsapp_ia_leads.sem_alerta_motivo is
  'Quando precisa_resposta = false: o porquê, em poucas palavras.';
