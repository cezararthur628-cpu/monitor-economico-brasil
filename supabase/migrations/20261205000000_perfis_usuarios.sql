-- Perfil de cada usuário, criado automaticamente no cadastro.
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 120),
  criado_em timestamptz not null default now()
);

alter table public.perfis enable row level security;

create policy "usuario le o proprio perfil" on public.perfis
  for select to authenticated using ((select auth.uid()) = id);

create policy "usuario edita o proprio perfil" on public.perfis
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfis (id, nome)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'nome', ''), 120));
  return new;
end;
$$;

revoke execute on function public.criar_perfil() from public, anon, authenticated;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();
