-- CI-only verification: real PostgreSQL RLS, simulated auth claims.
\set ON_ERROR_STOP on
set role anon;
do $$ begin
  begin perform * from public.portal_state; raise exception 'anonymous read allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.portal_state(user_id,state) values ('00000000-0000-0000-0000-000000000001','{"test":"owner1"}');
insert into storage.objects(bucket_id,name) values ('portal-materials','00000000-0000-0000-0000-000000000001/test.txt');
update public.portal_state set state='{"test":"updated"}',revision=1 where revision=0;
do $$ begin
  if (select revision from public.portal_state)<>1 then raise exception 'revision not saved'; end if;
  begin update public.portal_state set state='{}',revision=1; raise exception 'bad revision allowed';
  exception when serialization_failure then null; end;
  begin insert into public.portal_state(user_id,state) values ('00000000-0000-0000-0000-000000000002','{}'); raise exception 'cross-owner insert allowed';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects(bucket_id,name) values ('portal-materials','00000000-0000-0000-0000-000000000002/test.txt'); raise exception 'cross-owner storage insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ declare n int; begin
  if (select count(*) from public.portal_state)<>0 then raise exception 'cross-owner read allowed'; end if;
  if (select count(*) from storage.objects)<>0 then raise exception 'cross-owner storage read allowed'; end if;
  update public.portal_state set state='{}',revision=2; get diagnostics n=row_count;
  if n<>0 then raise exception 'cross-owner update allowed'; end if;
  delete from storage.objects; get diagnostics n=row_count;
  if n<>0 then raise exception 'cross-owner storage deletion allowed'; end if;
end $$;
insert into public.portal_state(user_id,state) values ('00000000-0000-0000-0000-000000000002','{"test":"owner2"}');
reset role;
do $$ begin
  if (select count(*) from public.portal_state)<>2 then raise exception 'owner rows missing'; end if;
  if (select public from storage.buckets where id='portal-materials') is distinct from false then raise exception 'public bucket'; end if;
end $$;
select 'RLS / owner separation / revision / private storage checks passed' as result;
