-- Aprovação manual: todo cadastro começa "pendente" e só um administrador libera o acesso.

alter table public.perfis
  add column email text not null default '',
  add column status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  add column admin boolean not null default false,
  add column decidido_em timestamptz;

-- E-mails que viram administradores ao se cadastrar. Fica fora da API (sem RLS para anon/authenticated).
create table public.admins_email (email text primary key);
alter table public.admins_email enable row level security;
revoke all on public.admins_email from anon, authenticated;

-- O usuário só pode mudar o próprio nome; status e admin só mudam pela função abaixo.
revoke update on public.perfis from anon, authenticated;
grant update (nome) on public.perfis to authenticated;

create function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select admin from public.perfis where id = (select auth.uid())), false);
$$;
revoke execute on function public.eh_admin() from public, anon;
grant execute on function public.eh_admin() to authenticated;

create policy "admin le todos os perfis" on public.perfis
  for select to authenticated using ((select public.eh_admin()));

create function public.definir_status(usuario uuid, novo_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.eh_admin() then
    raise exception 'Apenas administradores podem aprovar usuários';
  end if;
  if novo_status not in ('pendente', 'aprovado', 'recusado') then
    raise exception 'Status inválido';
  end if;
  update public.perfis set status = novo_status, decidido_em = now()
   where id = usuario and not admin;
end;
$$;
revoke execute on function public.definir_status(uuid, text) from public, anon;
grant execute on function public.definir_status(uuid, text) to authenticated;

create or replace function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e_admin boolean := exists (select 1 from public.admins_email a where lower(a.email) = lower(new.email));
begin
  insert into public.perfis (id, nome, email, status, admin)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'nome', ''), 120), coalesce(new.email, ''),
          case when e_admin then 'aprovado' else 'pendente' end, e_admin);
  return new;
end;
$$;
revoke execute on function public.criar_perfil() from public, anon, authenticated;
