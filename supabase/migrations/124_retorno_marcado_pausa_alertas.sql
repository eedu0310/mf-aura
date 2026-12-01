-- =============================================================================
-- 124 — Retorno marcado pelo vendedor pausa os alertas do WhatsApp
--
-- Jociane (01/12/2026): registrava o contato com o próximo retorno lá para a
-- frente (18/12, 15/01, 20/02) e o WhatsApp continuava com "hora do
-- follow-up" e os avisos da IA. O código passou a respeitar a data
-- (filtrarPeloRetorno em src/lib/whatsapp/stage-rules.ts). Aqui, o banco:
-- os avisos que a IA já tinha gravado saem quando o vendedor marca um
-- retorno no futuro — é o que a contagem de "leads em alerta" dos painéis
-- do gestor lê. Quando a data chega e a conversa é analisada de novo, os
-- avisos voltam se ainda fizerem sentido.
-- =============================================================================

create or replace function public.aura_retorno_marcado_limpa_alertas()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.proximo_contato_em is not null
     and new.proximo_contato_em > now()
     and new.proximo_contato_em is distinct from old.proximo_contato_em then
    update public.whatsapp_ia_leads
       set alertas = '[]'::jsonb
     where (relacionamento_id = new.id or carteira_relacionamento_id = new.id)
       and alertas is not null
       and alertas <> '[]'::jsonb;
  end if;
  return new;
end $$;

drop trigger if exists trg_aura_retorno_marcado_limpa_alertas on public.relacionamentos;
create trigger trg_aura_retorno_marcado_limpa_alertas
  after update of proximo_contato_em on public.relacionamentos
  for each row execute function public.aura_retorno_marcado_limpa_alertas();

revoke execute on function public.aura_retorno_marcado_limpa_alertas() from public, anon, authenticated;

-- Os que já estão com retorno no futuro hoje.
update public.whatsapp_ia_leads l
   set alertas = '[]'::jsonb
  from public.relacionamentos r
 where r.id = coalesce(l.relacionamento_id, l.carteira_relacionamento_id)
   and r.proximo_contato_em > now()
   and l.alertas is not null
   and l.alertas <> '[]'::jsonb;
