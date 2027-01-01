-- Throwaway authenticated accounts. This script never commits.
begin;
select set_config('habbit.test_owner',gen_random_uuid()::text,true);
select set_config('habbit.test_peer',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data)
select id, 'workout-'||id||'@example.invalid','{"display_name":"Teste"}'::jsonb
from (values (current_setting('habbit.test_owner')::uuid),(current_setting('habbit.test_peer')::uuid)) as test(id);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('habbit.test_owner'),'role','authenticated')::text,true);
select public.habbit_account_initialize('{"habits":[],"sessions":[],"events":[],"money":[]}');
select set_config('habbit.test_gym',public.habbit_goals('save','{"scope":"personal","details":{"title":"Força","target":2,"current":0,"mode":"number"}}')->>'id',true);
select set_config('habbit.test_run',public.habbit_goals('save','{"scope":"personal","details":{"title":"Corrida","target":100,"current":0,"mode":"number"}}')->>'id',true);
select set_config('habbit.test_invite',public.habbit_goals('invite')->>'code',true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('habbit.test_peer'),'role','authenticated')::text,true);
select public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.test_invite')));
select public.habbit_account_initialize('{"habits":[],"sessions":[],"events":[],"money":[]}');
select set_config('habbit.test_shared',public.habbit_goals('save','{"scope":"shared","details":{"title":"Corrida","target":100,"current":0,"mode":"number"}}')->>'id',true);
reset role;
update habbit.annual_goals set workout_habit=case when id=current_setting('habbit.test_gym')::uuid then '0' else '1' end,
 workout_months=array_fill(0,array[12]) where owner_id=current_setting('habbit.test_owner')::uuid and space_id is null;
set local role authenticated;
do $$
declare
 owner_claims jsonb:=jsonb_build_object('sub',current_setting('habbit.test_owner'),'role','authenticated');
 gym_id text:=current_setting('habbit.test_gym');
 run_id text:=current_setting('habbit.test_run');
 doc jsonb:='{"habits":[],"sessions":[
 {"id":"a","date":"2027-01-03","habit":"0","seconds":60},
 {"id":"b","date":"2027-01-03","habit":"0","seconds":30},
 {"id":"b","date":"2027-01-03","habit":"0","seconds":30},
 {"id":"x","date":"2026-12-31","habit":"1","seconds":20},
 {"id":"m","date":"2027-02-30","habit":"1","seconds":10},
 {"id":"n","date":"2027-01-03","habit":"1","seconds":0},
 {"id":"read","date":"2027-01-03","habit":"2","seconds":60},
 {"id":"run","date":"2027-02-03","habit":"1","seconds":120}],
 "events":[],"money":[]}';
 gym jsonb; run jsonb; audit jsonb; rev bigint;
begin
 -- Another account's document cannot update the owner's goals.
 perform public.habbit_account_write(doc,(public.habbit_account_read()->>'revision')::bigint);
 perform set_config('request.jwt.claims',owner_claims::text,true);
 select (public.habbit_account_read()->>'revision')::bigint into rev;
 if jsonb_array_length(public.habbit_goals('history',jsonb_build_object('id',gym_id)))<>1 then raise exception 'Account isolation';end if;
 perform public.habbit_account_write(doc,rev);
 if public.habbit_account_write(doc,rev)->>'conflict' is distinct from 'true' then raise exception 'Stale write';end if;
 perform public.habbit_account_write(jsonb_set(doc,'{sessions,0,seconds}','120'),rev+1);
 select value into gym from jsonb_array_elements(public.habbit_goals('list')->'goals') where value->>'id'=gym_id;
 select value into run from jsonb_array_elements(public.habbit_goals('list')->'goals') where value->>'id'=run_id;
 if gym->>'revision' is distinct from '2' or gym#>>'{details,status}' is distinct from 'done'
    or gym#>>'{workout_months,0}' is distinct from '2' or run#>>'{workout_months,1}' is distinct from '1'
    or run#>>'{details,current}' is distinct from '1' then raise exception 'Session totals or revision';end if;
 begin
   perform public.habbit_goals('save',jsonb_set(run,'{details,current}','2'));
   raise exception 'Manual progress accepted';
 exception when invalid_parameter_value then null; end;
 perform public.habbit_goals('save',jsonb_set(run,'{details,title}','"Renomeada"'));
 doc:=jsonb_set(doc,'{sessions,7,date}','"2027-04-01"');
 doc:=jsonb_set(doc,'{sessions}',(doc->'sessions')||'[{"id":"c","date":"2027-02-01","habit":"0","seconds":60}]');
 perform public.habbit_account_write(doc,rev+2);
 select value into run from jsonb_array_elements(public.habbit_goals('list')->'goals') where value->>'id'=run_id;
 select value into gym from jsonb_array_elements(public.habbit_goals('list')->'goals') where value->>'id'=gym_id;
 if run#>>'{workout_months,3}' is distinct from '1' or run#>>'{workout_months,1}' is distinct from '0'
    or gym#>>'{workout_months,1}' is distinct from '1' or gym#>>'{details,current}' is distinct from '2' then raise exception 'Month moves or target cap';end if;
 perform public.habbit_account_write(jsonb_set(doc,'{sessions}','[]'),rev+3);
 audit:=public.habbit_goals('history',jsonb_build_object('id',run_id));
 if audit#>>'{0,after_details,current}' is distinct from '0' or audit#>>'{0,after_details,status}' is distinct from 'planned'
    or audit#>>'{0,actor_id}' is distinct from current_setting('habbit.test_owner')
    or jsonb_array_length(audit)<>5 then raise exception 'Removal / actor / audit';end if;
 if jsonb_array_length(public.habbit_goals('history',jsonb_build_object('id',current_setting('habbit.test_shared'))))<>1 then raise exception 'Shared goal mutated';end if;
end $$;
rollback;
