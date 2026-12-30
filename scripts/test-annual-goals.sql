-- Run inside a transaction, after the migration. Always roll back the fixtures.
select set_config('habbit.goal_a',gen_random_uuid()::text,true);
select set_config('habbit.goal_b',gen_random_uuid()::text,true);
select set_config('habbit.goal_c',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data)
select current_setting('habbit.goal_'||x)::uuid,'goal-test-'||current_setting('habbit.goal_'||x)||'@example.invalid',jsonb_build_object('display_name',case x when 'a' then 'Vini teste' when 'b' then 'Vitória teste' else 'Outra pessoa' end)
from unnest(array['a','b','c']) x;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_a'),'role','authenticated')::text,true);
select set_config('habbit.create_request',gen_random_uuid()::text,true);
select set_config('habbit.goal_private',public.habbit_goals('save',jsonb_build_object('create_id',current_setting('habbit.create_request'))||'{"scope":"personal","details":{"title":"Ler livros","mode":"number","target":12,"current":0,"unit":"livros","category":"Estudos","status":"planned"}}'::jsonb)->>'id',true);
do $$declare retried jsonb;begin
 retried:=public.habbit_goals('save',jsonb_build_object('create_id',current_setting('habbit.create_request'),'scope','personal','details',jsonb_build_object('title','Ler livros','mode','number','target',12,'current',0,'unit','livros','category','Estudos','status','planned')));
 if retried->>'id'<>current_setting('habbit.goal_private') or jsonb_array_length(public.habbit_goals('list')->'goals')<>1 then raise exception 'Retry duplicated goal';end if;
end $$;
select set_config('habbit.goal_code',public.habbit_goals('invite')->>'code',true);
do $$begin
 begin perform public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.goal_code')));raise exception 'Self invitation accepted';exception when invalid_parameter_value then null;end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_b'),'role','authenticated')::text,true);
select public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.goal_code')));
select set_config('habbit.goal_shared',public.habbit_goals('save','{"scope":"shared","updated_by_name":"Spoofed","details":{"title":"Viagem juntos","mode":"number","target":5000,"current":500,"unit":"R$","category":"Experiências","status":"active","due_date":"2027-08-01"}}')->>'id',true);
do $$declare listed jsonb;begin
 listed:=public.habbit_goals('list');
 if jsonb_array_length(listed->'goals')<>1 then raise exception 'Partner can read private goal or cannot read shared goal';end if;
 if listed->'goals'->0->>'updated_by_name'<>'Vitória teste' then raise exception 'Client spoofed author';end if;
 begin perform public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.goal_code')));raise exception 'Invitation reused';exception when invalid_parameter_value then null;end;
 begin perform public.habbit_goals('save',jsonb_build_object('id',current_setting('habbit.goal_private'),'revision',1,'scope','personal','details','{"title":"Stolen","mode":"number","target":1,"current":0}'::jsonb));raise exception 'Partner edited private goal';exception when insufficient_privilege then null;end;
 begin perform public.habbit_goals('history',jsonb_build_object('id',current_setting('habbit.goal_private')));raise exception 'Partner read private history';exception when insufficient_privilege then null;end;
 begin update habbit.annual_goals set revision=99;raise exception 'Direct mutation bypassed audit';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_a'),'role','authenticated')::text,true);
select public.habbit_goals('save',jsonb_build_object('id',current_setting('habbit.goal_shared'),'revision',1,'scope','shared','details','{"title":"Viagem juntos","mode":"number","target":5000,"current":1500,"unit":"R$","category":"Experiências","due_date":"2027-08-01"}'::jsonb));
do $$declare g jsonb; h jsonb; d jsonb;begin
 h:=public.habbit_goals('history',jsonb_build_object('id',current_setting('habbit.goal_shared')));
 if jsonb_array_length(h)<>2 or h->0->>'actor_name'<>'Vini teste' or h->1->>'actor_name'<>'Vitória teste' then raise exception 'Audit lacks ordered server authors';end if;
 if (h->0->'before_details'->>'current')::numeric<>500 or (h->0->'after_details'->>'current')::numeric<>1500 then raise exception 'Audit lacks before/after values';end if;
 d:=h->0->'after_details';
 begin perform public.habbit_goals('save',jsonb_build_object('id',current_setting('habbit.goal_shared'),'revision',1,'scope','shared','details',d||'{"current":2000}'));raise exception 'Stale edit overwrote progress';exception when serialization_failure then null;end;
 if jsonb_array_length(public.habbit_goals('history',jsonb_build_object('id',current_setting('habbit.goal_shared'))))<>2 then raise exception 'Failed edit appended audit';end if;
 begin perform public.habbit_goals('save',jsonb_build_object('id',current_setting('habbit.goal_shared'),'revision',2,'scope','personal','details',d));raise exception 'Shared goal converted to private';exception when invalid_parameter_value then null;end;
 foreach d in array array[
 '{"title":" ","mode":"number","target":1,"current":0}'::jsonb,
 '{"title":"Invalid","mode":"number","target":0,"current":0}'::jsonb,
 '{"title":"Invalid","mode":"number","target":1,"current":-1}'::jsonb,
 '{"title":"Invalid","mode":"number","target":"NaN","current":0}'::jsonb,
 '{"title":"Invalid","mode":"number","target":1,"current":2}'::jsonb,
 '{"title":"Invalid","mode":"number","target":1,"current":0,"due_date":"2028-01-01"}'::jsonb,
 '{"title":"Invalid","mode":"steps","steps":[]}'::jsonb,
 '{"title":"Invalid","mode":"steps","steps":[{"id":"x","title":"Etapa","done":"false"}]}'::jsonb
 ] loop
  begin perform public.habbit_goals('save',jsonb_build_object('scope','personal','details',d));raise exception 'Invalid goal accepted: %',d;exception when invalid_parameter_value then null;end;
 end loop;
end $$;
select set_config('habbit.goal_steps',public.habbit_goals('save',jsonb_build_object('scope','shared','details',jsonb_build_object('title','Passeio','mode','steps','steps',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'title','Reservar','done',false)))))->>'id',true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_b'),'role','authenticated')::text,true);
do $$declare g jsonb;begin
 select x into g from jsonb_array_elements(public.habbit_goals('list')->'goals') x where x->>'id'=current_setting('habbit.goal_steps');
 g:=public.habbit_goals('save',jsonb_build_object('id',g->>'id','revision',1,'scope','shared','details',jsonb_set(g->'details','{steps,0,done}','true'::jsonb)));
 if g->'details'->>'status'<>'done' then raise exception 'Partner cannot complete checklist';end if;
 g:=public.habbit_goals('save',jsonb_build_object('id',g->>'id','revision',2,'scope','shared','details',jsonb_set(g->'details','{steps,0,done}','false'::jsonb)));
 if g->'details'->>'status'<>'active' then raise exception 'Partner cannot reopen completed goal';end if;
 g:=public.habbit_goals('save',jsonb_build_object('id',g->>'id','revision',3,'scope','shared','details',jsonb_set(g->'details','{steps,0,title}','"Reservar hotel"'::jsonb)));
 if public.habbit_goals('history',jsonb_build_object('id',g->>'id'))->0->>'action'<>'edited' then raise exception 'Step title edit misclassified as progress';end if;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_c'),'role','authenticated')::text,true);
do $$begin
 if jsonb_array_length(public.habbit_goals('list')->'goals')<>0 then raise exception 'Stranger can list goals';end if;
 begin perform public.habbit_goals('history',jsonb_build_object('id',current_setting('habbit.goal_shared')));raise exception 'Stranger read history';exception when insufficient_privilege then null;end;
 begin perform public.habbit_goals('save',jsonb_build_object('id',current_setting('habbit.goal_shared'),'revision',2,'scope','shared','details','{}'::jsonb));raise exception 'Stranger edited goal';exception when insufficient_privilege then null;end;
 begin perform public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.goal_code')));raise exception 'Stranger reused invitation';exception when invalid_parameter_value then null;end;
 begin perform public.habbit_goals('save','{"scope":"shared","details":{}}');raise exception 'Shared creation without partner';exception when insufficient_privilege then null;end;
end $$;
select set_config('habbit.expired_code',public.habbit_goals('invite')->>'code',true);
reset role;
update habbit.goal_invites set expires_at=now()-interval '1 second' where inviter_id=current_setting('habbit.goal_c')::uuid;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_a'),'role','authenticated')::text,true);
do $$begin
 begin perform public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.expired_code')));raise exception 'Expired invitation accepted';exception when invalid_parameter_value then null;end;
end $$;
set local role anon;
do $$begin
 begin perform public.habbit_goals('list');raise exception 'Anonymous access allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
-- Deleting an accepting account must never make its consumed code reusable.
reset role;
delete from auth.users where id=current_setting('habbit.goal_b')::uuid;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('habbit.goal_c'),'role','authenticated')::text,true);
do $$begin
 begin perform public.habbit_goals('accept',jsonb_build_object('code',current_setting('habbit.goal_code')));raise exception 'Consumed invitation reused after account deletion';exception when invalid_parameter_value then null;end;
end $$;
reset role;
select 'PASS: both partners edit, private isolation, authoritative audit, invitation guards, validation and revision conflicts' as result;
