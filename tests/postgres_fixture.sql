-- CI only: disposable PostgreSQL fixture representing Supabase roles and storage.
-- Never run this file on a hosted Supabase project.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(id bigserial primary key,bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql immutable as $$
select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1]
$$;
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;
grant usage,select on sequence storage.objects_id_seq to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
