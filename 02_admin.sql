-- Ilma Quran Quiz - 02_admin.sql (run AFTER 01_security.sql)
-- First: Authentication > Users > Add user (your email + password).
-- Then paste this whole file in the SQL Editor and press Run. Nothing to edit.
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security;          -- no policies: nobody reads it directly
revoke all on public.admins from anon, authenticated;
-- the account(s) that already exist become admin (only while the list is empty)
insert into public.admins (email)
  select lower(email) from auth.users
  where email is not null and not exists (select 1 from public.admins);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['categories','courses','questions','attempts','attempt_answers'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "admin all" on public.%I', t);
    execute format('create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- Account page: only an admin can see, add or remove admins
create or replace function public.list_admins() returns setof text
language sql stable security definer set search_path = public as $$
  select email from public.admins where public.is_admin() order by email;
$$;
create or replace function public.add_admin(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  insert into public.admins (email) values (lower(trim(p_email))) on conflict do nothing;
end $$;
create or replace function public.remove_admin(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if lower(p_email) = lower(auth.jwt() ->> 'email') then raise exception 'You cannot remove yourself'; end if;
  delete from public.admins where email = lower(p_email);
end $$;
revoke all on function public.list_admins(), public.add_admin(text), public.remove_admin(text) from public, anon;
grant execute on function public.list_admins(), public.add_admin(text), public.remove_admin(text) to authenticated;
