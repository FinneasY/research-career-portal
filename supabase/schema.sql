-- Run once as project owner in Supabase SQL editor. No public grants.
create table if not exists public.portal_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state)='object'),
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.portal_state enable row level security;
alter table public.portal_state force row level security;
revoke all on public.portal_state from anon, authenticated;
grant select, insert, update on public.portal_state to authenticated;
create policy "read own" on public.portal_state for select to authenticated using ((select auth.uid())=user_id);
create policy "insert own" on public.portal_state for insert to authenticated with check ((select auth.uid())=user_id and revision=0);
create policy "update own" on public.portal_state for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Conditional update by revision protects against accidental concurrent overwrite.
-- Storage bucket is private. Owner-scoped path: <auth.uid()>/<filename>.
insert into storage.buckets (id,name,public) values ('portal-materials','portal-materials',false) on conflict (id) do nothing;
create policy "portal materials read" on storage.objects for select to authenticated using (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "portal materials insert" on storage.objects for insert to authenticated with check (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "portal materials delete" on storage.objects for delete to authenticated using (bucket_id='portal-materials' and (storage.foldername(name))[1]=(select auth.uid()::text));
