-- Annual goals are deliberately separate from journal documents and task links.
create table habbit.goal_spaces (
 id uuid primary key default gen_random_uuid(),
 year integer not null default 2027 check(year=2027),
 first_id uuid not null references auth.users(id) on delete cascade,
 second_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 check(first_id<>second_id)
);
create index goal_spaces_first on habbit.goal_spaces(first_id,year);
create index goal_spaces_second on habbit.goal_spaces(second_id,year);
create table habbit.goal_invites (
 token_hash text primary key,
 inviter_id uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null default now()+interval '7 days',
 used_by uuid references auth.users(id) on delete set null,
 revoked boolean not null default false,
 created_at timestamptz not null default now()
);
create index goal_invites_inviter on habbit.goal_invites(inviter_id);
create table habbit.annual_goals (
 id uuid primary key default gen_random_uuid(),
 year integer not null default 2027 check(year=2027),
 owner_id uuid not null references auth.users(id) on delete cascade,
 space_id uuid references habbit.goal_spaces(id) on delete cascade,
 details jsonb not null,
 revision integer not null default 1 check(revision>0),
 updated_by uuid not null references auth.users(id) on delete cascade,
 updated_by_name text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index annual_goals_owner on habbit.annual_goals(owner_id,year) where space_id is null;
create index annual_goals_space on habbit.annual_goals(space_id,year) where space_id is not null;
create index annual_goals_updated_by on habbit.annual_goals(updated_by);
create table habbit.goal_history (
 id uuid primary key default gen_random_uuid(),
 goal_id uuid not null references habbit.annual_goals(id) on delete cascade,
 revision integer not null,
 actor_id uuid not null references auth.users(id) on delete cascade,
 actor_name text not null,
 action text not null check(action in ('created','edited','progress')),
 before_details jsonb,
 after_details jsonb not null,
 created_at timestamptz not null default now(),
 unique(goal_id,revision)
);
create index goal_history_actor on habbit.goal_history(actor_id);
alter table habbit.goal_spaces enable row level security;
alter table habbit.goal_invites enable row level security;
alter table habbit.annual_goals enable row level security;
alter table habbit.goal_history enable row level security;
-- All access goes through the narrowly checked RPC. No direct DML can bypass audit.
revoke all on habbit.goal_spaces,habbit.goal_invites,habbit.annual_goals,habbit.goal_history from public,anon,authenticated;

create function habbit.goal_details(p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result jsonb; deadline date; target numeric; current_value numeric; steps jsonb; item jsonb; done_count integer; status text; category text;
begin
 if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'title') is distinct from 'string' or char_length(trim(p->>'title')) not between 1 and 160 then
  raise exception 'Informe um título de até 160 caracteres.' using errcode='22023';
 end if;
 category:=coalesce(p->>'category','Vida pessoal');
 if category not in ('Vida pessoal','Carreira','Estudos','Saúde','Finanças','Experiências','Relacionamento') then raise exception 'Categoria inválida.' using errcode='22023';end if;
 if coalesce(p->>'due_date','')<>'' then
  begin deadline:=(p->>'due_date')::date;exception when others then raise exception 'Informe uma data válida em 2027.' using errcode='22023';end;
  if deadline not between date '2027-01-01' and date '2027-12-31' then raise exception 'O prazo deve estar em 2027.' using errcode='22023';end if;
 end if;
 status:=coalesce(p->>'status','planned');
 if status not in ('planned','active','done') then raise exception 'Situação inválida.' using errcode='22023';end if;
 if coalesce(p->>'mode','')='number' then
  if jsonb_typeof(p->'target') is distinct from 'number' or jsonb_typeof(p->'current') is distinct from 'number' then raise exception 'Informe valores numéricos válidos.' using errcode='22023';end if;
  target:=(p->>'target')::numeric;current_value:=(p->>'current')::numeric;
  if target<=0 or target>1000000000000 or current_value<0 or current_value>target or char_length(coalesce(p->>'unit',''))>24 then raise exception 'Revise o valor atual, a meta e a unidade.' using errcode='22023';end if;
  status:=case when current_value>=target then 'done' when current_value>0 or status in ('active','done') then 'active' else 'planned' end;
  result:=jsonb_build_object('mode','number','target',target,'current',current_value,'unit',trim(coalesce(p->>'unit','')));
 elsif coalesce(p->>'mode','')='steps' then
  steps:=p->'steps';
  if jsonb_typeof(steps) is distinct from 'array' or jsonb_array_length(steps) not between 1 and 40 then raise exception 'Adicione entre 1 e 40 etapas.' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(steps) loop
   if jsonb_typeof(item) is distinct from 'object' or coalesce(item->>'id','') !~ '^[a-f0-9-]{36}$' or jsonb_typeof(item->'title') is distinct from 'string' or char_length(trim(item->>'title')) not between 1 and 200 or jsonb_typeof(item->'done') is distinct from 'boolean' then raise exception 'Revise os títulos e a conclusão das etapas.' using errcode='22023';end if;
  end loop;
  if (select count(distinct value->>'id') from jsonb_array_elements(steps))<>jsonb_array_length(steps) then raise exception 'As etapas precisam ser únicas.' using errcode='22023';end if;
  select jsonb_agg(jsonb_build_object('id',value->>'id','title',trim(value->>'title'),'done',value->'done')),count(*) filter(where (value->>'done')::boolean) into steps,done_count from jsonb_array_elements(steps);
  status:=case when done_count=jsonb_array_length(steps) then 'done' when done_count>0 or status in ('active','done') then 'active' else 'planned' end;
  result:=jsonb_build_object('mode','steps','steps',steps);
 else raise exception 'Escolha como acompanhar o progresso.' using errcode='22023';end if;
 if char_length(coalesce(p->>'notes',''))>2000 then raise exception 'Use até 2000 caracteres na descrição.' using errcode='22023';end if;
 return result||jsonb_build_object('title',trim(p->>'title'),'category',category,'notes',trim(coalesce(p->>'notes','')),'due_date',deadline,'status',status);
end $$;
revoke all on function habbit.goal_details(jsonb) from public,anon,authenticated;

-- Definer is necessary for token acceptance and immutable audit. Every branch
-- checks auth.uid() and membership; public wrapper is an invoker, not a definer.
create function habbit.goals_action(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
<<goal_request>>
declare me uuid:=(select auth.uid()); actor text; space habbit.goal_spaces%rowtype; invite habbit.goal_invites%rowtype; g habbit.annual_goals%rowtype; previous jsonb; details jsonb; scope text; code text; history_action text; peer uuid; create_id uuid;
begin
 if me is null then raise exception 'Entre na sua conta para acessar as metas.' using errcode='42501';end if;
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Dados inválidos.' using errcode='22023';end if;
 select coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),60),''),'Pessoa participante') into actor from auth.users where id=me;
 if not found then raise exception 'Conta indisponível.' using errcode='42501';end if;
 select * into space from habbit.goal_spaces where year=2027 and (first_id=me or second_id=me);
 if p_action='list' then
  return jsonb_build_object('me',me,'year',2027,
   'space',case when space.id is null then null else jsonb_build_object('id',space.id,'partner_name',(select coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),60),''),'Pessoa participante') from auth.users where id=case when space.first_id=me then space.second_id else space.first_id end)) end,
   'goals',coalesce((select jsonb_agg(to_jsonb(a)||jsonb_build_object('scope',case when a.space_id is null then 'personal' else 'shared' end) order by a.created_at desc,a.id) from habbit.annual_goals a where a.year=2027 and ((a.space_id is null and a.owner_id=me) or a.space_id=space.id)),'[]'::jsonb));
 elsif p_action='invite' then
  perform pg_advisory_xact_lock(2027,hashtext(me::text));
  if exists(select 1 from habbit.goal_spaces where year=2027 and (first_id=me or second_id=me)) then raise exception 'Você já tem uma pessoa vinculada às metas de 2027.' using errcode='22023';end if;
  update habbit.goal_invites set revoked=true where inviter_id=me and used_by is null and not revoked;
  code:=replace(gen_random_uuid()::text,'-','');
  insert into habbit.goal_invites(token_hash,inviter_id) values(encode(sha256(convert_to(code,'UTF8')),'hex'),me) returning * into invite;
  return jsonb_build_object('code',code,'expires_at',invite.expires_at);
 elsif p_action='accept' then
  code:=lower(replace(trim(p_data->>'code'),'-',''));
  if code is null or code !~ '^[a-f0-9]{32}$' then raise exception 'Código inválido, vencido ou já utilizado.' using errcode='22023';end if;
  -- Read inviter first, lock both accounts in a deterministic order, then re-read
  -- and lock the invitation. Generating an invitation uses the same account lock.
  select inviter_id into peer from habbit.goal_invites where token_hash=encode(sha256(convert_to(code,'UTF8')),'hex');
  if peer is null or peer=me then raise exception 'Código inválido, vencido ou já utilizado.' using errcode='22023';end if;
  perform pg_advisory_xact_lock(2027,key) from (select distinct hashtext(x::text) as key from unnest(array[me,peer]) x order by key) locks;
  select * into invite from habbit.goal_invites where token_hash=encode(sha256(convert_to(code,'UTF8')),'hex') for update;
  if not found or invite.expires_at<=now() or invite.revoked or invite.used_by is not null then raise exception 'Código inválido, vencido ou já utilizado.' using errcode='22023';end if;
  if exists(select 1 from habbit.goal_spaces where year=2027 and (first_id in (me,peer) or second_id in (me,peer))) then raise exception 'Uma das contas já está vinculada às metas de 2027.' using errcode='22023';end if;
  insert into habbit.goal_spaces(first_id,second_id) values(peer,me) returning * into space;
  update habbit.goal_invites set used_by=me,revoked=true where token_hash=invite.token_hash;
  update habbit.goal_invites set revoked=true where inviter_id in (me,peer) and used_by is null;
  return jsonb_build_object('id',space.id);
 elsif p_action in ('save','history') then
  if p_action='save' and nullif(p_data->>'id','') is null and nullif(p_data->>'create_id','') is not null then
   create_id:=(p_data->>'create_id')::uuid;
   perform pg_advisory_xact_lock(2027,hashtext(create_id::text));
   select * into g from habbit.annual_goals where id=create_id;
   if found then
    if g.owner_id<>me or not coalesce((g.space_id is null and p_data->>'scope'='personal') or (space.id is not null and g.space_id=space.id and p_data->>'scope'='shared'),false) then raise exception 'Esta meta não está disponível para sua conta.' using errcode='42501';end if;
    if g.details<>habbit.goal_details(p_data->'details') then raise exception 'A meta já foi criada. Feche o formulário e confira a versão salva.' using errcode='40001';end if;
    return to_jsonb(g)||jsonb_build_object('scope',p_data->>'scope');
   end if;
  end if;
  if nullif(p_data->>'id','') is not null then
   select * into g from habbit.annual_goals where id=(p_data->>'id')::uuid for update;
   if not found or not coalesce((g.space_id is null and g.owner_id=me) or (space.id is not null and g.space_id=space.id),false) then raise exception 'Esta meta não está disponível para sua conta.' using errcode='42501';end if;
  elsif p_action='history' then raise exception 'Esta meta não está disponível para sua conta.' using errcode='42501';end if;
  if p_action='history' then
   return coalesce((select jsonb_agg(to_jsonb(h) order by h.revision desc) from habbit.goal_history h where h.goal_id=g.id),'[]'::jsonb);
  end if;
  scope:=p_data->>'scope';
  if scope is null or scope not in ('personal','shared') then raise exception 'Escolha onde criar a meta.' using errcode='22023';end if;
  if g.id is null and scope='shared' and space.id is null then raise exception 'Vincule sua conta à outra pessoa antes de criar uma meta compartilhada.' using errcode='42501';end if;
  if g.id is not null then
   if (scope='personal')<>(g.space_id is null) then raise exception 'O compartilhamento de uma meta não pode mudar na edição.' using errcode='22023';end if;
   if (p_data->>'revision')::integer is distinct from g.revision then raise exception 'Esta meta foi atualizada em outro aparelho. Revise a versão mais recente antes de salvar.' using errcode='40001';end if;
  end if;
  details:=habbit.goal_details(p_data->'details');previous:=g.details;
  if g.id is null then
   insert into habbit.annual_goals(id,owner_id,space_id,details,updated_by,updated_by_name) values(coalesce(create_id,gen_random_uuid()),me,case when scope='shared' then space.id else null end,details,me,actor) returning * into g;
   history_action:='created';
  else
   if g.details=details then return to_jsonb(g)||jsonb_build_object('scope',scope);end if;
   history_action:=case when (g.details-array['current','steps','status'])=(details-array['current','steps','status']) and coalesce((select jsonb_agg(value-'done') from jsonb_array_elements(g.details->'steps')),'[]'::jsonb)=coalesce((select jsonb_agg(value-'done') from jsonb_array_elements(details->'steps')),'[]'::jsonb) then 'progress' else 'edited' end;
   update habbit.annual_goals set details=goal_request.details,revision=revision+1,updated_by=me,updated_by_name=actor,updated_at=clock_timestamp() where id=g.id returning * into g;
  end if;
  insert into habbit.goal_history(goal_id,revision,actor_id,actor_name,action,before_details,after_details) values(g.id,g.revision,me,actor,history_action,previous,details);
  return to_jsonb(g)||jsonb_build_object('scope',scope);
 else raise exception 'Operação de metas inválida.' using errcode='22023';end if;
end $$;
revoke all on function habbit.goals_action(text,jsonb) from public,anon;
grant execute on function habbit.goals_action(text,jsonb) to authenticated;
create function public.habbit_goals(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select habbit.goals_action(p_action,p_data)$$;
revoke all on function public.habbit_goals(text,jsonb) from public,anon;
grant execute on function public.habbit_goals(text,jsonb) to authenticated;
notify pgrst,'reload schema';
