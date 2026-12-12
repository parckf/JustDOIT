-- JustDoIT backend — 0002: injury-rule engine tables + sync columns (idempotent, additive)

alter table public.exercises          add column if not exists is_compound boolean not null default false;
alter table public.exercise_restrictions add column if not exists source text not null default 'rule';
alter table public.routine_sessions   add column if not exists completed boolean not null default false;
alter table public.routine_exercises  add column if not exists done boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'exercise_restrictions_source_check') then
    alter table public.exercise_restrictions add constraint exercise_restrictions_source_check check (source in ('rule','clinician'));
  end if;
end $$;

-- movement-risk tags per exercise, and per-condition rules over those tags
create table if not exists public.exercise_tags (
  exercise_id bigint not null references public.exercises(id) on delete cascade,
  tag         text   not null,
  primary key (exercise_id, tag)
);
create index if not exists exercise_tags_tag_idx on public.exercise_tags (tag);

create table if not exists public.condition_tag_rules (
  condition_id smallint not null references public.injury_conditions(id) on delete cascade,
  tag          text     not null,
  level        text     not null check (level in ('restricted','caution')),
  reason       text     not null,
  primary key (condition_id, tag)
);

-- one row per (user, routine, client id) so frontend syncs are upserts
create unique index if not exists routine_sessions_client_uq  on public.routine_sessions  (routine_id, client_id) where client_id is not null;
create unique index if not exists routine_exercises_client_uq on public.routine_exercises (session_id, client_id) where client_id is not null;

-- RLS: engine tables readable by authenticated users, no write policies
alter table public.exercise_tags enable row level security;
alter table public.condition_tag_rules enable row level security;
drop policy if exists exercise_tags_read on public.exercise_tags;
drop policy if exists condition_tag_rules_read on public.condition_tag_rules;
create policy exercise_tags_read on public.exercise_tags for select to authenticated using (true);
create policy condition_tag_rules_read on public.condition_tag_rules for select to authenticated using (true);

-- Derive exercise_restrictions (source='rule') from tags x rules. Worst level wins per condition.
-- Rows with source='clinician' are never touched. Run after changing tags or rules.
create or replace function public.rebuild_exercise_restrictions() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from exercise_restrictions where source = 'rule';
  insert into exercise_restrictions (exercise_id, condition_id, level, rule_tag, reason, source)
  select t.exercise_id, r.condition_id,
         case when bool_or(r.level = 'restricted') then 'restricted' else 'caution' end,
         (array_agg(r.tag order by (r.level = 'restricted') desc, r.tag))[1],
         string_agg(r.reason, ' ' order by (r.level = 'restricted') desc, r.tag),
         'rule'
  from exercise_tags t join condition_tag_rules r on r.tag = t.tag
  group by t.exercise_id, r.condition_id
  on conflict (exercise_id, condition_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.rebuild_exercise_restrictions() from public, anon, authenticated;
