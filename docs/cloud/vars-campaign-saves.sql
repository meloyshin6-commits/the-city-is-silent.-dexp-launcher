-- VΛRS: private campaign backups only. Not a trusted online wallet.
begin;
create table if not exists public.vars_campaign_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 131072),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.vars_campaign_saves enable row level security;
revoke all on public.vars_campaign_saves from anon, authenticated;
grant select, insert, update, delete on public.vars_campaign_saves to authenticated;
drop policy if exists vars_read_own on public.vars_campaign_saves;
create policy vars_read_own on public.vars_campaign_saves for select to authenticated using (auth.uid() = user_id);
drop policy if exists vars_insert_own on public.vars_campaign_saves;
create policy vars_insert_own on public.vars_campaign_saves for insert to authenticated with check (auth.uid() = user_id and revision = 1);
drop policy if exists vars_update_own on public.vars_campaign_saves;
create policy vars_update_own on public.vars_campaign_saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists vars_delete_own on public.vars_campaign_saves;
create policy vars_delete_own on public.vars_campaign_saves for delete to authenticated using (auth.uid() = user_id);
create or replace function public.vars_save_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then raise exception 'Revision conflict'; end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists vars_save_revision on public.vars_campaign_saves;
create trigger vars_save_revision before update on public.vars_campaign_saves for each row execute function public.vars_save_revision();
commit;
