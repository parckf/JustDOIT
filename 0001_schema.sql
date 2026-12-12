-- JustDoIT backend — 0001: schema + RLS  (IDEMPOTENT / safe on partially-initialized databases)
-- Never drops or truncates existing tables or rows. Contains no seed data (seed files use ON CONFLICT DO NOTHING).
-- How it works: the desired schema is built in a scratch schema (_mig_shadow), then a reconciler
-- adds only what is MISSING in public (tables, columns, defaults, constraints, indexes). Existing objects
-- are kept; any mismatch it cannot safely fix (e.g. a different column type) is reported as a WARNING.
-- Read the Messages/Notices output after running.
--
-- Optional pre-check (read-only): what already exists?
--   select table_name from information_schema.tables where table_schema='public' order by 1;

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- 1. desired schema, built in a scratch schema ----------
drop schema if exists _mig_shadow cascade;   -- scratch schema owned by this script only
create schema _mig_shadow;
set search_path = _mig_shadow, public;

create table muscle_groups (
  id        smallint generated always as identity primary key,
  slug      text not null unique,
  name      text not null,
  ui_group  text
);

create table equipment (
  id            smallint generated always as identity primary key,
  slug          text not null unique,
  name          text not null,
  category      text not null check (category in ('free_weights','machines','resistance','bodyweight','cardio','none')),
  home_friendly boolean not null default false
);

create table exercises (
  id            bigint generated always as identity primary key,
  slug          text not null unique,
  name          text not null,
  category      text not null check (category in ('free_weights','machines','resistance','bodyweight','cardio')),
  exercise_type text not null check (exercise_type in ('strength','hypertrophy','endurance','mobility','cardio')),
  difficulty    text not null check (difficulty in ('beginner','intermediate','advanced')),
  position      text not null check (position in ('seated','standing','supported','lying','floor')),
  locations     text[] not null default '{gym}' check (locations <@ array['home','gym']),
  instructions  text not null,
  rec_sets      smallint,
  rec_reps      text,
  duration_sec  integer,
  precautions   text,
  media_url     text,
  created_at    timestamptz not null default now()
);
create index exercises_filter_idx on exercises (exercise_type, difficulty, position);
create index exercises_name_idx on exercises (lower(name));

create table exercise_muscles (
  exercise_id bigint   not null references exercises(id) on delete cascade,
  muscle_id   smallint not null references muscle_groups(id),
  role        text     not null default 'primary' check (role in ('primary','secondary')),
  primary key (exercise_id, muscle_id)
);
create index exercise_muscles_muscle_idx on exercise_muscles (muscle_id);

-- role 'required' = must own (rows sharing an alt_group are OR'd); 'optional' never blocks
create table exercise_equipment (
  exercise_id  bigint   not null references exercises(id) on delete cascade,
  equipment_id smallint not null references equipment(id),
  role         text     not null default 'required' check (role in ('required','optional')),
  alt_group    smallint,
  primary key (exercise_id, equipment_id)
);
create index exercise_equipment_equip_idx on exercise_equipment (equipment_id);

create table exercise_alternatives (
  exercise_id    bigint not null references exercises(id) on delete cascade,
  alternative_id bigint not null references exercises(id) on delete cascade,
  reason         text,
  primary key (exercise_id, alternative_id),
  check (exercise_id <> alternative_id)
);

create table injury_conditions (
  id          smallint generated always as identity primary key,
  slug        text not null unique,
  name        text not null,
  body_region text not null check (body_region in ('lumbar','knee','ankle_foot','shoulder','elbow_wrist','neck','other')),
  description text
);

create table exercise_restrictions (
  exercise_id  bigint   not null references exercises(id) on delete cascade,
  condition_id smallint not null references injury_conditions(id) on delete cascade,
  level        text     not null check (level in ('restricted','caution')),
  rule_tag     text,
  reason       text     not null,
  primary key (exercise_id, condition_id)
);
create index exercise_restrictions_cond_idx on exercise_restrictions (condition_id, level);

create table profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  display_name       text,
  age                smallint check (age between 10 and 100),
  height_cm          numeric(5,1) check (height_cm > 0),
  weight_kg          numeric(5,1) check (weight_kg > 0),
  experience         text check (experience in ('beginner','intermediate','advanced')),
  goals              text[] not null default '{}',
  workout_location   text check (workout_location in ('home','gym')),
  workouts_per_week  smallint check (workouts_per_week between 0 and 14),
  preferences        jsonb not null default '{}',
  current_routine_id bigint,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table user_equipment (
  user_id      uuid     not null references profiles(id) on delete cascade,
  equipment_id smallint not null references equipment(id),
  primary key (user_id, equipment_id)
);

create table user_injuries (
  id             bigint generated always as identity primary key,
  user_id        uuid     not null references profiles(id) on delete cascade,
  condition_id   smallint not null references injury_conditions(id),
  severity       text check (severity in ('mild','moderate','severe','unknown')) default 'unknown',
  notes          text,
  clinician_blocked_exercise_ids bigint[] not null default '{}',
  clinician_notes text,
  created_at     timestamptz not null default now(),
  unique (user_id, condition_id)
);

create table workout_routines (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  name        text not null,
  split_key   text,
  description text,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index workout_routines_user_idx on workout_routines (user_id);
create unique index workout_routines_one_active on workout_routines (user_id) where is_active;

alter table profiles add constraint profiles_current_routine_fk
  foreign key (current_routine_id) references workout_routines(id) on delete set null;

create table routine_sessions (
  id           bigint generated always as identity primary key,
  routine_id   bigint not null references workout_routines(id) on delete cascade,
  user_id      uuid   not null references profiles(id) on delete cascade,
  client_id    text,
  day          text   not null check (day in ('Mon','Tue','Wed','Thu','Fri','Sat','Sun')),
  title        text   not null,
  time_label   text,
  session_type text   not null check (session_type in ('Strength','Conditioning','Mobility','Rest')),
  duration_min smallint,
  muscles      text[] not null default '{}',
  notes        text,
  position     smallint not null default 0
);
create index routine_sessions_routine_idx on routine_sessions (routine_id, day, position);

create table routine_exercises (
  id          bigint generated always as identity primary key,
  session_id  bigint not null references routine_sessions(id) on delete cascade,
  user_id     uuid   not null references profiles(id) on delete cascade,
  client_id   text,
  exercise_id bigint references exercises(id),
  name        text   not null,
  muscle      text,
  sets        smallint not null default 3 check (sets between 1 and 30),
  reps        text   not null default '10',
  weight      text,
  rpe         text,
  rest_sec    smallint check (rest_sec between 0 and 900),
  note        text,
  position    smallint not null default 0
);
create index routine_exercises_session_idx on routine_exercises (session_id, position);

create table workout_logs (
  id                  bigint generated always as identity primary key,
  user_id             uuid not null references profiles(id) on delete cascade,
  routine_session_id  bigint references routine_sessions(id) on delete set null,
  routine_exercise_id bigint references routine_exercises(id) on delete set null,
  logged_on           date not null default current_date,
  completed           boolean not null default true,
  sets_done           smallint,
  reps_done           text,
  weight_used         text,
  rpe_felt            text,
  notes               text,
  created_at          timestamptz not null default now()
);
create index workout_logs_user_date_idx on workout_logs (user_id, logged_on desc);

create table progress_logs (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references profiles(id) on delete cascade,
  logged_on date not null default current_date,
  weight_kg numeric(5,1),
  metrics   jsonb not null default '{}',
  notes     text,
  unique (user_id, logged_on)
);

create table ai_conversations (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  thread_id  uuid not null default gen_random_uuid(),
  role       text not null check (role in ('user','assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);
create index ai_conversations_thread_idx on ai_conversations (user_id, thread_id, created_at);

create table ai_usage (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references profiles(id) on delete cascade,
  request_hash  text not null,
  model         text not null,
  input_tokens  integer not null default 0,
  output_tokens integer not null default 0,
  created_at    timestamptz not null default now()
);
create index ai_usage_user_time_idx on ai_usage (user_id, created_at desc);
create index ai_usage_hash_idx on ai_usage (user_id, request_hash, created_at desc);

set search_path = public, extensions;

-- ---------- 2. reconcile public with the desired schema (additive only) ----------
do $mig$
declare
  t record; c record; k record; i record; ex record;
  pass int; ddl text; tbl regclass;
begin
  -- 2a. missing tables
  for t in select cl.relname from pg_class cl where cl.relnamespace = '_mig_shadow'::regnamespace and cl.relkind = 'r' order by 1 loop
    if to_regclass('public.' || quote_ident(t.relname)) is null then
      execute format('create table public.%I (like _mig_shadow.%I including defaults including identity including generated)', t.relname, t.relname);
      raise notice 'CREATED table %', t.relname;
    end if;
  end loop;

  -- 2b. missing columns / defaults / NOT NULL; report type mismatches
  for c in
    select s.relname tbl, a.attname col, format_type(a.atttypid, a.atttypmod) typ, a.attnotnull nn, a.attidentity idn,
           pg_get_expr(d.adbin, d.adrelid) dflt
    from pg_attribute a
    join pg_class s on s.oid = a.attrelid and s.relnamespace = '_mig_shadow'::regnamespace and s.relkind = 'r'
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attnum > 0 and not a.attisdropped
    order by s.relname, a.attnum
  loop
    tbl := ('public.' || quote_ident(c.tbl))::regclass;
    select format_type(a.atttypid, a.atttypmod) typ, a.attnotnull nn, a.attidentity idn, pg_get_expr(d.adbin, d.adrelid) dflt
      into ex
    from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = tbl and a.attname = c.col and a.attnum > 0 and not a.attisdropped;

    if not found then
      ddl := format('alter table public.%I add column %I %s', c.tbl, c.col, c.typ)
        || case c.idn when 'a' then ' generated always as identity' when 'd' then ' generated by default as identity' else '' end
        || coalesce(' default ' || c.dflt, '')
        || case when c.nn then ' not null' else '' end;
      begin
        execute ddl;
        raise notice 'ADDED column %.%', c.tbl, c.col;
      exception when others then
        begin
          execute format('alter table public.%I add column if not exists %I %s', c.tbl, c.col, c.typ)
            || coalesce(' default ' || c.dflt, '');
          raise warning 'ADDED column %.% as NULLABLE (% ) — backfill, then set NOT NULL', c.tbl, c.col, sqlerrm;
        exception when others then
          raise warning 'FAILED to add column %.%: %', c.tbl, c.col, sqlerrm;
        end;
      end;
    else
      if ex.typ is distinct from c.typ then
        raise warning 'TYPE MISMATCH %.%: existing %, expected % (not changed — review manually)', c.tbl, c.col, ex.typ, c.typ;
      end if;
      if c.dflt is not null and ex.dflt is null and c.idn = '' then
        begin
          execute format('alter table public.%I alter column %I set default %s', c.tbl, c.col, c.dflt);
          raise notice 'SET default on %.%', c.tbl, c.col;
        exception when others then raise warning 'default %.%: %', c.tbl, c.col, sqlerrm; end;
      end if;
      if c.nn and not ex.nn then
        begin
          execute format('alter table public.%I alter column %I set not null', c.tbl, c.col);
          raise notice 'SET NOT NULL on %.%', c.tbl, c.col;
        exception when others then raise warning 'NOT NULL skipped on %.% (existing NULLs?): %', c.tbl, c.col, sqlerrm; end;
      end if;
    end if;
  end loop;

  -- 2c. missing constraints (pass 1: PK/unique/check, pass 2: foreign keys)
  for pass in 1..2 loop
    for k in
      select s.relname tbl, con.conname, pg_get_constraintdef(con.oid) def
      from pg_constraint con
      join pg_class s on s.oid = con.conrelid and s.relnamespace = '_mig_shadow'::regnamespace
      where (pass = 1 and con.contype in ('p','u','c')) or (pass = 2 and con.contype = 'f')
      order by s.relname, con.conname
    loop
      tbl := ('public.' || quote_ident(k.tbl))::regclass;
      if not exists (select 1 from pg_constraint where conrelid = tbl and conname = k.conname) then
        begin
          execute format('alter table public.%I add constraint %I %s', k.tbl, k.conname, replace(k.def, '_mig_shadow.', 'public.'));
          raise notice 'ADDED constraint %.%', k.tbl, k.conname;
        exception when others then
          raise warning 'constraint %.% skipped: %', k.tbl, k.conname, sqlerrm;
        end;
      end if;
    end loop;
  end loop;

  -- 2d. missing indexes (those not backing a PK/unique constraint)
  for i in
    select indexname, indexdef from pg_indexes
    where schemaname = '_mig_shadow'
      and indexname not in (select conname from pg_constraint where connamespace = '_mig_shadow'::regnamespace and contype in ('p','u'))
  loop
    begin
      execute regexp_replace(replace(i.indexdef, '_mig_shadow.', 'public.'), '^CREATE (UNIQUE )?INDEX ', 'CREATE \1INDEX IF NOT EXISTS ');
    exception when others then raise warning 'index % skipped: %', i.indexname, sqlerrm; end;
  end loop;
end
$mig$;

drop schema _mig_shadow cascade;

-- ---------- 3. triggers & signup function ----------
drop trigger if exists profiles_updated on public.profiles;
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists workout_routines_updated on public.workout_routines;
create trigger workout_routines_updated before update on public.workout_routines
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 4. RLS (re-creates only this migration's own policies) ----------
do $$
declare t text;
begin
  foreach t in array array['muscle_groups','equipment','exercises','exercise_muscles','exercise_equipment',
                           'exercise_alternatives','injury_conditions','exercise_restrictions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
  end loop;

  foreach t in array array['user_equipment','user_injuries','workout_routines','routine_sessions',
                           'routine_exercises','workout_logs','progress_logs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format('create policy %I on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_own', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_update on public.profiles;
drop policy if exists profiles_insert on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());

alter table public.ai_conversations enable row level security;
alter table public.ai_usage enable row level security;
drop policy if exists ai_conv_read on public.ai_conversations;
drop policy if exists ai_conv_delete on public.ai_conversations;
drop policy if exists ai_usage_read on public.ai_usage;
create policy ai_conv_read on public.ai_conversations for select to authenticated using (user_id = auth.uid());
create policy ai_conv_delete on public.ai_conversations for delete to authenticated using (user_id = auth.uid());
create policy ai_usage_read on public.ai_usage for select to authenticated using (user_id = auth.uid());

drop policy if exists routine_sessions_parent on public.routine_sessions;
drop policy if exists routine_exercises_parent on public.routine_exercises;
create policy routine_sessions_parent on public.routine_sessions as restrictive for all to authenticated
  using (true) with check (exists (select 1 from public.workout_routines r where r.id = routine_id and r.user_id = auth.uid()));
create policy routine_exercises_parent on public.routine_exercises as restrictive for all to authenticated
  using (true) with check (exists (select 1 from public.routine_sessions s where s.id = session_id and s.user_id = auth.uid()));

-- ---------- 5. audit: policies NOT created by this migration (could widen access) ----------
do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('muscle_groups','equipment','exercises','exercise_muscles','exercise_equipment','exercise_alternatives',
        'injury_conditions','exercise_restrictions','profiles','user_equipment','user_injuries','workout_routines',
        'routine_sessions','routine_exercises','workout_logs','progress_logs','ai_conversations','ai_usage')
      and policyname not in (tablename || '_read', tablename || '_own', 'profiles_select','profiles_update','profiles_insert',
        'ai_conv_read','ai_conv_delete','ai_usage_read','routine_sessions_parent','routine_exercises_parent')
  loop
    raise warning 'EXTRA policy "%" on % — not created by this migration; review it', p.policyname, p.tablename;
  end loop;
end $$;
