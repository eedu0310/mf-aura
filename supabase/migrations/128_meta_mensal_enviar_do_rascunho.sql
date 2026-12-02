-- 128: o vendedor que salvou a meta como RASCUNHO não conseguia ENVIAR.
--
-- 02/12/2026 (Alexsander, LF): "Não consegui enviar o compromisso". A política
-- de UPDATE só tinha USING (status rascunho/ajuste_solicitado) e nenhum WITH
-- CHECK — sem WITH CHECK o Postgres confere o USING também na linha NOVA, e a
-- linha nova tem status 'pendente_aprovacao': recusada. Quem enviou direto
-- (INSERT) passava; quem salvou rascunho antes ficava preso na trava do mês.
--
-- Agora: o vendedor edita enquanto a meta é dele e está em rascunho/ajuste, e
-- pode deixá-la em rascunho, ajuste_solicitado ou pendente_aprovacao (enviar).
-- Aprovar continua só com quem administra a loja.
drop policy if exists "Vendedor edita o próprio compromisso enquanto não aprovado" on public.compromissos_mensais;
create policy "Vendedor edita o próprio compromisso enquanto não aprovado"
  on public.compromissos_mensais
  for update
  using (
    ((vendedor_id = (select auth.uid())) and (status = any (array['rascunho'::text, 'ajuste_solicitado'::text])))
    or administro_a_loja(empresa)
  )
  with check (
    ((vendedor_id = (select auth.uid())) and (status = any (array['rascunho'::text, 'ajuste_solicitado'::text, 'pendente_aprovacao'::text])))
    or administro_a_loja(empresa)
  );
