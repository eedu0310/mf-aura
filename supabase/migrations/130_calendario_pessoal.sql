-- 130: calendário do iPhone dentro da Agenda do AURA (04/12/2026).
--
-- Guarda só o link público do iCloud que a pessoa colou, CIFRADO
-- (src/lib/programador/cofre.ts). Os compromissos dela não ficam no banco: são
-- lidos do iCloud quando ela abre a Agenda, e só ela vê.
-- RLS ligado e nenhuma política: só o servidor lê e grava.
create table if not exists public.calendarios_pessoais (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  link_cifrado text not null,
  conectado_em timestamptz not null default now()
);
alter table public.calendarios_pessoais enable row level security;
revoke all on public.calendarios_pessoais from anon, authenticated;
