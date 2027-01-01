-- Only explicitly linked personal goals follow workouts. Links never depend
-- on a title or the user's display name. Neither column is writable by the RPC.
alter table habbit.annual_goals
 add column workout_habit text,
 add column workout_months integer[],
 add constraint annual_goal_workout_source check (
   (workout_habit is null and workout_months is null) or
   (workout_habit is not null and workout_habit in ('0','1')
    and space_id is null and details->>'mode'='number'
    and workout_months is not null and cardinality(workout_months)=12
    and array_position(workout_months,null) is null and 0<=all(workout_months))
 );
create unique index annual_goal_one_per_workout
 on habbit.annual_goals(owner_id,year,workout_habit) where workout_habit is not null;

-- Rebuild from stable session IDs rather than incrementing on delivery.
-- A saved date is a calendar date, not a timestamp. Missing IDs in legacy
-- sessions are counted by array position. Ignore malformed/zero-length rows.
create function habbit.workout_counts(sessions jsonb, activity text, goal_year integer)
returns integer[] language sql immutable security invoker set search_path='' as $$
 with candidates as (
   select distinct on (coalesce('id:'||nullif(s->>'id',''),'row:'||ord::text))
     substring(s->>'date',6,2)::int as m,ord
   from jsonb_array_elements(case when jsonb_typeof(sessions)='array' then sessions else '[]'::jsonb end)
     with ordinality as items(s,ord)
   where s->>'habit'=activity
     and jsonb_typeof(s->'seconds')='number' and s->'seconds'>'0'::jsonb
     and s->>'date' ~ ('^'||goal_year::text||'-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$')
     and case when s->>'date' ~ ('^'||goal_year::text||'-(0[1-9]|1[0-2])-[0-9]{2}$')
       then substring(s->>'date',9,2)::int <= extract(day from
         make_date(goal_year,substring(s->>'date',6,2)::int,1)+interval '1 month - 1 day')
       else false end
   order by coalesce('id:'||nullif(s->>'id',''),'row:'||ord::text),ord
 ), counts as (
   select month_no,count(c.ord)::integer as n from generate_series(1,12) as month_no
   left join candidates c on c.m=month_no group by month_no
 )
 select array_agg(n order by month_no) from counts;
$$;
revoke all on function habbit.workout_counts(jsonb,text,integer) from public,anon,authenticated;

-- A stale client cannot add a second manual increment or change the source
-- by changing the tracking mode. Normal edits still go through goals_action.
create function habbit.check_workout_progress() returns trigger
language plpgsql security invoker set search_path='' as $$
declare sessions integer;
begin
 select sum(n) into sessions from unnest(new.workout_months) as n;
 if new.details->>'mode' is distinct from 'number'
    or (new.details->>'current')::numeric is distinct from least(sessions,(new.details->>'target')::numeric)
    or (new.details->>'target')::numeric<>trunc((new.details->>'target')::numeric) then
   raise exception 'O progresso desta meta vem das sessões de treino. Atualize os treinos para corrigir o total.' using errcode='22023';
 end if;
 return new;
end $$;
revoke all on function habbit.check_workout_progress() from public,anon,authenticated;
create trigger validate_workout_goal before insert or update on habbit.annual_goals
 for each row when (new.workout_habit is not null) execute function habbit.check_workout_progress();

-- The narrow trigger is the only cross-table write. It runs after a successful
-- version-checked document update, with the same transaction and audit revision.
create function habbit.sync_workout_goals() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 g habbit.annual_goals%rowtype;
 counts integer[];
 total integer;
 changed jsonb;
 actor text;
begin
 if me is null or not exists (
  select 1 from habbit.account_links l where l.auth_user_id=me and l.document_owner=new.owner_id
 ) then return new; end if;
 for g in select * from habbit.annual_goals
          where owner_id=me and space_id is null and workout_habit is not null
          order by id for update
 loop
  counts:=habbit.workout_counts(new.payload->'sessions',g.workout_habit,g.year);
  if counts=g.workout_months then continue; end if;
  select sum(n) into total from unnest(counts) as n;
  changed:=habbit.goal_details(g.details||jsonb_build_object(
    'current',least(total,(g.details->>'target')::numeric),'status','planned'));
  select coalesce(nullif(left(trim(raw_user_meta_data->>'display_name'),60),''),'Pessoa participante')
    into actor from auth.users where id=me;
  update habbit.annual_goals set details=changed,workout_months=counts,
   revision=g.revision+1,updated_by=me,updated_by_name=actor,updated_at=clock_timestamp()
   where id=g.id;
  insert into habbit.goal_history(goal_id,revision,actor_id,actor_name,action,before_details,after_details)
   values(g.id,g.revision+1,me,actor,'progress',
    g.details||jsonb_build_object('workout_months',g.workout_months),
    changed||jsonb_build_object('workout_months',counts));
 end loop;
 return new;
end $$;
revoke all on function habbit.sync_workout_goals() from public,anon,authenticated;
create trigger sync_workout_goals after update of payload on habbit.documents
 for each row when ((old.payload->'sessions') is distinct from (new.payload->'sessions'))
 execute function habbit.sync_workout_goals();
