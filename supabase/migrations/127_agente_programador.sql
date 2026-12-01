-- 127: Agente Programador (01/12/2026).
--
-- aura_correcoes: cada pedido de correção ou mudança no código do AURA — do
-- gestor mestre (caixa de pedido) ou dos caçadores de erro. O agente manda
-- para o GitHub Actions, lê o pull request que voltou e decide: leve entra
-- sozinha, grave espera aprovação de um gestor mestre.
--
-- aura_segredos: o token do GitHub que o AURA usa para isso. Só a chave de
-- serviço (servidor) lê: RLS ligado e nenhuma política.

create table if not exists public.aura_correcoes (
  id uuid primary key default gen_random_uuid(),
  origem text not null check (origem in ('gestor', 'cacador-erros', 'diretora')),
  pedido_por uuid references public.profiles(id) on delete set null,
  chave_origem text,
  titulo text not null,
  pedido text not null,
  status text not null default 'na_fila'
    check (status in ('na_fila', 'programando', 'aguardando_aprovacao', 'publicando', 'publicada', 'recusada', 'falhou', 'desfeita')),
  gravidade text check (gravidade in ('leve', 'grave', 'proibida')),
  motivos text[] not null default '{}',
  arquivos text[] not null default '{}',
  linhas integer,
  resumo text,
  pr_numero integer,
  pr_url text,
  rodada_url text,
  revert_pr_numero integer,
  enviado_em timestamptz,
  aprovado_por uuid references public.profiles(id) on delete set null,
  decidido_em timestamptz,
  publicado_em timestamptz,
  erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists aura_correcoes_status_idx on public.aura_correcoes (status, criado_em desc);
create unique index if not exists aura_correcoes_chave_aberta_idx
  on public.aura_correcoes (chave_origem)
  where chave_origem is not null and status in ('na_fila', 'programando', 'aguardando_aprovacao', 'publicando');

create or replace function public.aura_correcoes_atualizado_em() returns trigger
language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_aura_correcoes_atualizado_em on public.aura_correcoes;
create trigger trg_aura_correcoes_atualizado_em before update on public.aura_correcoes
  for each row execute function public.aura_correcoes_atualizado_em();

alter table public.aura_correcoes enable row level security;
-- Leitura só para gestor mestre aprovado; gravação só pelo servidor (chave de serviço).
drop policy if exists aura_correcoes_mestre_le on public.aura_correcoes;
create policy aura_correcoes_mestre_le on public.aura_correcoes for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.gestor_mestre = true and p.gestor_aprovado = true and p.ativo is not false and p.excluido_em is null
  ));

create table if not exists public.aura_segredos (
  nome text primary key,
  valor text not null,
  atualizado_por uuid references public.profiles(id) on delete set null,
  atualizado_em timestamptz not null default now()
);
alter table public.aura_segredos enable row level security;
revoke all on public.aura_segredos from anon, authenticated;
