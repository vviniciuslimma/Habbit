-- Limite global conservador: 400 reservas de US$0,005 = US$2 por mês.
create table if not exists habbit.eevee_api_budget (
 month text primary key check(month ~ '^\d{4}-\d{2}$'),
 calls integer not null default 0 check(calls between 0 and 400),
 last_call timestamptz
);
alter table habbit.eevee_api_budget enable row level security;
revoke all on habbit.eevee_api_budget from public, anon, authenticated;
grant usage on schema habbit to service_role;
grant select,insert,update on habbit.eevee_api_budget to service_role;
create or replace function public.habbit_eevee_reserve() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare m text := to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM'); n integer;
begin
 insert into habbit.eevee_api_budget(month) values(m) on conflict do nothing;
 update habbit.eevee_api_budget set calls=calls+1,last_call=now()
 where month=m and calls<400 and (last_call is null or last_call<now()-interval '3 seconds') returning calls into n;
 if n is null then return jsonb_build_object('allowed',false);end if;
 return jsonb_build_object('allowed',true,'calls',n,'reserved_usd',n*0.005,'limit_usd',2);
end $$;
revoke all on function public.habbit_eevee_reserve() from public,anon,authenticated;
grant execute on function public.habbit_eevee_reserve() to service_role;
