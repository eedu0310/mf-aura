-- 126: motivo de fechamento do card da AURA.
--
-- O Revisor de Pendências (agente "revisor-pendencias", 01/12/2026) tira
-- sozinho os cards que perderam o sentido (retorno marcado, negócio decidido,
-- conversa sem ação…) e anota aqui por quê — para o gestor conferir depois.
alter table public.aura_recomendacoes
  add column if not exists motivo_fechamento text;

comment on column public.aura_recomendacoes.motivo_fechamento is
  'Por que o card foi fechado automaticamente (ex.: "Revisor de Pendências: o vendedor marcou o retorno para 10/12/2026").';
