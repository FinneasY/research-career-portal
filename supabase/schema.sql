-- Run as project owner in Supabase SQL editor. Safe to rerun. No public grants.
begin;
create table if not exists public.portal_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state)='object'),
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.portal_state enable row level security;
alter table public.portal_state force row level security;
revoke all on public.portal_state from public, anon, authenticated;
grant select, insert, update on public.portal_state to authenticated;
drop policy if exists "read own" on public.portal_state;
create policy "read own" on public.portal_state for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "insert own" on public.portal_state;
create policy "insert own" on public.portal_state for insert to authenticated with check ((select auth.uid())=user_id and revision=0);
drop policy if exists "update own" on public.portal_state;
create policy "update own" on public.portal_state for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Conditional update by revision protects against accidental concurrent overwrite.
-- Storage bucket is private. Owner-scoped path: <auth.uid()>/<filename>.
insert into storage.buckets (id,name,public) values ('portal-materials','portal-materials',false) on conflict (id) do update set public=false;
drop policy if exists "portal materials read" on storage.objects;
create policy "portal materials read" on storage.objects for select to authenticated using (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "portal materials insert" on storage.objects;
create policy "portal materials insert" on storage.objects for insert to authenticated with check (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "portal materials delete" on storage.objects;
create policy "portal materials delete" on storage.objects for delete to authenticated using (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));

-- Enforce monotone revisions at the database, not merely in the browser.
create or replace function public.portal_revision_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id is distinct from old.user_id or new.revision <> old.revision + 1 then
    raise exception 'Invalid owner or stale revision' using errcode='40001';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists portal_revision_guard on public.portal_state;
create trigger portal_revision_guard before update on public.portal_state
for each row execute function public.portal_revision_guard();
commit;
