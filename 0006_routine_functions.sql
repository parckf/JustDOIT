-- JustDoIT backend — 0006: routine save/load (frontend sync) and deterministic routine checker.
-- SECURITY INVOKER: RLS limits everything to the caller's own data.

create or replace function public._avg_reps(r text) returns numeric
language plpgsql immutable as $$
declare m text[];
begin
  if r is null then return null; end if;
  m := regexp_match(r, '(\d+)\s*[–-]\s*(\d+)');
  if m is not null then return (m[1]::numeric + m[2]::numeric) / 2; end if;
  if r ~* '^\s*\d+\s*(s|sec|min|m)\y' then return null; end if;   -- durations/distances are not reps
  m := regexp_match(r, '(\d+)');
  return case when m is null then null else m[1]::numeric end;
end $$;

-- Save one frontend split object ({id,name,description,days:{Mon:[session...]}}). Upserts by client ids;
-- sessions/exercises missing from the payload are removed (that is the frontend's own delete).
create or replace function public.upsert_routine(p jsonb) returns bigint
language plpgsql as $$
declare
  v_uid uuid := auth.uid(); v_rid bigint; v_sid bigint; v_day text; v_s jsonb; v_x jsonb; i int; j int;
  keep_s text[] := '{}'; keep_x text[]; v_days text[] := array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p->>'id' is null then raise exception 'split id required'; end if;
  insert into profiles (id) values (v_uid) on conflict do nothing;

  select id into v_rid from workout_routines where user_id = v_uid and split_key = p->>'id';
  if v_rid is null then
    insert into workout_routines (user_id, name, split_key, description)
    values (v_uid, coalesce(p->>'name', p->>'id'), p->>'id', p->>'description') returning id into v_rid;
  else
    update workout_routines set name = coalesce(p->>'name', name), description = coalesce(p->>'description', description) where id = v_rid;
  end if;
  if coalesce((p->>'active')::boolean, false) then
    update workout_routines set is_active = false where user_id = v_uid and id <> v_rid and is_active;
    update workout_routines set is_active = true where id = v_rid;
    update profiles set current_routine_id = v_rid where id = v_uid;
  end if;

  foreach v_day in array v_days loop
    i := 0;
    for v_s in select * from jsonb_array_elements(coalesce(p->'days'->v_day, '[]'::jsonb)) loop
      i := i + 1;
      insert into routine_sessions (routine_id, user_id, client_id, day, title, time_label, session_type, duration_min, muscles, notes, position, completed)
      values (v_rid, v_uid, v_s->>'id', v_day, coalesce(v_s->>'title', 'Session'), v_s->>'time', coalesce(v_s->>'type', 'Strength'),
              nullif(v_s->>'duration', '')::smallint, array(select jsonb_array_elements_text(coalesce(v_s->'muscles', '[]'::jsonb))),
              v_s->>'notes', i, coalesce((v_s->>'completed')::boolean, false))
      on conflict (routine_id, client_id) where client_id is not null do update set
        day = excluded.day, title = excluded.title, time_label = excluded.time_label, session_type = excluded.session_type,
        duration_min = excluded.duration_min, muscles = excluded.muscles, notes = excluded.notes,
        position = excluded.position, completed = excluded.completed
      returning id into v_sid;
      keep_s := keep_s || (v_s->>'id');

      keep_x := '{}'; j := 0;
      for v_x in select * from jsonb_array_elements(coalesce(v_s->'exercises', '[]'::jsonb)) loop
        j := j + 1;
        insert into routine_exercises (session_id, user_id, client_id, exercise_id, name, muscle, sets, reps, weight, rpe, rest_sec, note, position, done)
        values (v_sid, v_uid, v_x->>'id',
                (select id from exercises where lower(name) = lower(v_x->>'name') limit 1),
                coalesce(v_x->>'name', 'Exercise'), v_x->>'muscle', coalesce(nullif(v_x->>'sets', '')::smallint, 3),
                coalesce(v_x->>'reps', '10'), v_x->>'weight', v_x->>'rpe', nullif(v_x->>'rest', '')::smallint,
                v_x->>'note', j, coalesce((v_x->>'done')::boolean, false))
        on conflict (session_id, client_id) where client_id is not null do update set
          exercise_id = excluded.exercise_id, name = excluded.name, muscle = excluded.muscle, sets = excluded.sets,
          reps = excluded.reps, weight = excluded.weight, rpe = excluded.rpe, rest_sec = excluded.rest_sec,
          note = excluded.note, position = excluded.position, done = excluded.done;
        keep_x := keep_x || (v_x->>'id');
      end loop;
      delete from routine_exercises where session_id = v_sid and client_id is not null and not (client_id = any(keep_x));
    end loop;
  end loop;
  delete from routine_sessions where routine_id = v_rid and client_id is not null and not (client_id = any(keep_s));
  return v_rid;
end $$;

-- Load a split in the frontend's shape; null if none saved.
create or replace function public.get_routine(p_split_key text) returns jsonb
language plpgsql stable as $$
declare r record; v_days text[] := array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
begin
  select * into r from workout_routines where user_id = auth.uid() and split_key = p_split_key;
  if not found then return null; end if;
  return jsonb_build_object('id', r.split_key, 'name', r.name, 'description', coalesce(r.description, ''), 'routine_id', r.id, 'active', r.is_active,
    'days', (select jsonb_object_agg(d, coalesce((
        select jsonb_agg(jsonb_build_object('id', coalesce(s.client_id, s.id::text), 'title', s.title, 'time', s.time_label, 'type', s.session_type,
          'duration', s.duration_min, 'muscles', to_jsonb(s.muscles), 'completed', s.completed, 'notes', coalesce(s.notes, ''),
          'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', coalesce(x.client_id, x.id::text), 'name', x.name, 'muscle', x.muscle,
              'sets', x.sets, 'reps', x.reps, 'weight', coalesce(x.weight, ''), 'rpe', coalesce(x.rpe, ''), 'rest', coalesce(x.rest_sec, 0),
              'note', coalesce(x.note, ''), 'done', x.done, 'exercise_id', x.exercise_id) order by x.position)
              from routine_exercises x where x.session_id = s.id), '[]'::jsonb)) order by s.position)
        from routine_sessions s where s.routine_id = r.id and s.day = d), '[]'::jsonb))
      from unnest(v_days) d));
end $$;

-- Flattened routine rows (non-rest sessions) with per-exercise screening.
create or replace function public._routine_rows(p_routine_id bigint, p_cond smallint[], p_blocked bigint[], p_owned text[])
returns table (day text, day_idx int, session text, spos int, epos int, ex_id bigint, name text, sets int, reps text,
               is_lib boolean, is_iso boolean, safety jsonb, missing text[])
language sql stable as $$
  select s.day, array_position(array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], s.day), s.title, s.position::int, x.position::int,
         x.exercise_id, x.name, x.sets::int, x.reps, x.exercise_id is not null,
         (e.id is not null and not e.is_compound and e.exercise_type in ('strength','hypertrophy','endurance') and s.session_type = 'Strength'),
         case when e.id is null then null else public.exercise_safety(e.id, p_cond, p_blocked) end,
         case when e.id is null then '{}'::text[] else public.missing_equipment(e.id, p_owned) end
  from routine_sessions s
  join routine_exercises x on x.session_id = s.id
  left join exercises e on e.id = x.exercise_id
  where s.routine_id = p_routine_id and s.session_type <> 'Rest' $$;

-- Deterministic routine report. Never edits the routine; suggestions are explained, not applied.
create or replace function public.check_routine(p_routine_id bigint, p jsonb default '{}') returns jsonb
language plpgsql stable as $$
declare
  c record; v_name text; v_issues jsonb := '[]'; v_balance jsonb; v_restricted jsonb; v_caution jsonb; v_unavail jsonb;
  v_unclass jsonb; v_recovery jsonb := '[]'; v_sugg jsonb := '[]'; v_tot jsonb; v_rating text; v_summary text;
  r record; v_alts jsonb; n_rest int; n_caut int; n_high int; n_med int; v_days int;
  v_major text[] := array['chest','back','shoulders','quads','hamstrings','glutes','biceps','triceps','abs_core','calves'];
begin
  select name into v_name from workout_routines where id = p_routine_id;
  if not found then raise exception 'routine not found'; end if;
  select * into c from public._ctx(p);

  create temp table if not exists _rr on commit drop as select * from public._routine_rows(p_routine_id, c.cond_ids, c.blocked, c.owned) limit 0;
  truncate _rr;
  insert into _rr select * from public._routine_rows(p_routine_id, c.cond_ids, c.blocked, c.owned);

  select jsonb_build_object('training_days', count(distinct day), 'sessions', count(distinct (day, session)),
         'exercises', count(*), 'weekly_sets', coalesce(sum(sets), 0),
         'approx_weekly_reps', coalesce(round(sum(sets * public._avg_reps(reps))), 0))
    into v_tot from _rr;
  v_days := (v_tot->>'training_days')::int;

  -- muscle balance (primary = full sets, secondary = half)
  with ms as (
    select m.slug, m.name, em.role, r2.day, r2.day_idx, case em.role when 'primary' then r2.sets else r2.sets * 0.5 end as w
    from _rr r2 join exercise_muscles em on em.exercise_id = r2.ex_id join muscle_groups m on m.id = em.muscle_id
  ), agg as (
    select slug, sum(w) sets, count(distinct day) filter (where role = 'primary') freq from ms group by slug
  )
  select jsonb_agg(jsonb_build_object('muscle', m.slug, 'name', m.name, 'weekly_sets', coalesce(a.sets, 0), 'sessions_per_week', coalesce(a.freq, 0),
         'status', case when coalesce(a.sets, 0) = 0 then 'missing' when a.sets < 6 then 'low' when a.sets > 20 then 'high' else 'ok' end) order by m.id)
  into v_balance from muscle_groups m left join agg a on a.slug = m.slug where m.slug <> 'full_body';

  for r in select x->>'muscle' mu, x->>'name' nm, x->>'status' st, (x->>'weekly_sets')::numeric ws, (x->>'sessions_per_week')::int fq
           from jsonb_array_elements(v_balance) x loop
    if r.st = 'missing' and r.mu = any(v_major) then
      v_issues := v_issues || jsonb_build_object('severity', case when r.mu in ('abs_core','calves') then 'low' else 'medium' end, 'code', 'missing_muscle',
        'message', format('No direct weekly work for %s.', r.nm));
    elsif r.st = 'low' and r.mu = any(v_major) then
      v_issues := v_issues || jsonb_build_object('severity', 'low', 'code', 'low_volume',
        'message', format('%s gets only %s weekly sets (about 6–20 is a common range).', r.nm, r.ws));
    elsif r.st = 'high' then
      v_issues := v_issues || jsonb_build_object('severity', case when r.ws > 25 then 'high' else 'medium' end, 'code', 'overtraining_risk',
        'message', format('%s gets %s weekly sets — recovery may be insufficient.', r.nm, r.ws));
    end if;
    if r.mu = any(v_major) and r.ws >= 8 and r.fq = 1 then
      v_issues := v_issues || jsonb_build_object('severity', 'low', 'code', 'low_frequency',
        'message', format('%s is trained once a week with %s sets; splitting across 2 days is a common alternative.', r.nm, r.ws));
    end if;
  end loop;

  -- recovery: same primary muscle on consecutive days (Sun→Mon counts), >=3 sets each
  for r in
    with d as (
      select m.slug, m.name, r2.day, r2.day_idx, sum(r2.sets) s
      from _rr r2 join exercise_muscles em on em.exercise_id = r2.ex_id and em.role = 'primary' join muscle_groups m on m.id = em.muscle_id
      where m.slug not in ('full_body') group by 1, 2, 3, 4 having sum(r2.sets) >= 3)
    select a.name, a.day da, b.day db from d a join d b on a.slug = b.slug and (b.day_idx = a.day_idx + 1 or (a.day_idx = 7 and b.day_idx = 1))
  loop
    v_recovery := v_recovery || jsonb_build_object('muscle', r.name, 'days', jsonb_build_array(r.da, r.db),
      'message', format('%s is trained on %s and %s (under 48 h apart); consider spacing or lowering volume on one day.', r.name, r.da, r.db));
    v_issues := v_issues || jsonb_build_object('severity', 'medium', 'code', 'short_recovery', 'message', v_recovery->-1->>'message');
  end loop;
  if v_days = 7 then
    v_issues := v_issues || jsonb_build_object('severity', 'medium', 'code', 'no_rest_day', 'message', 'Training is scheduled on all 7 days; include at least one full rest day.');
  elsif v_days = 0 then
    v_issues := v_issues || jsonb_build_object('severity', 'high', 'code', 'empty', 'message', 'No exercises scheduled.');
  end if;

  -- exercise order: isolation work before a compound lift in the same strength session
  for r in
    select a.day, a.session, min(a.name) filter (where a.is_iso) first_iso, min(b.name) cmp
    from _rr a join _rr b on a.day = b.day and a.session = b.session and a.is_iso and b.is_lib and not b.is_iso
    join exercises e on e.id = b.ex_id and e.is_compound and e.exercise_type in ('strength','hypertrophy')
    where a.epos < b.epos group by a.day, a.session
  loop
    v_issues := v_issues || jsonb_build_object('severity', 'low', 'code', 'exercise_order', 'day', r.day, 'session', r.session,
      'message', format('%s: an isolation exercise (%s) comes before a compound lift (%s); heavy compounds are usually done first.', r.session, r.first_iso, r.cmp));
  end loop;

  -- screening lists
  select coalesce(jsonb_agg(jsonb_build_object('day', day, 'session', session, 'exercise', name, 'exercise_id', ex_id, 'flags', safety->'flags') order by day_idx, spos, epos), '[]')
    into v_restricted from _rr where safety->>'level' = 'restricted';
  select coalesce(jsonb_agg(jsonb_build_object('day', day, 'session', session, 'exercise', name, 'exercise_id', ex_id, 'flags', safety->'flags') order by day_idx, spos, epos), '[]')
    into v_caution from _rr where safety->>'level' = 'caution';
  select coalesce(jsonb_agg(jsonb_build_object('day', day, 'session', session, 'exercise', name, 'exercise_id', ex_id, 'missing_equipment', to_jsonb(missing)) order by day_idx, spos, epos), '[]')
    into v_unavail from _rr where c.owned is not null and cardinality(missing) > 0;
  select coalesce(jsonb_agg(jsonb_build_object('day', day, 'session', session, 'exercise', name,
      'note', 'Not in the exercise library, so it could not be screened against your restrictions or equipment.') order by day_idx, spos, epos), '[]')
    into v_unclass from _rr where not is_lib;

  n_rest := jsonb_array_length(v_restricted); n_caut := jsonb_array_length(v_caution);
  if n_rest > 0 then v_issues := v_issues || jsonb_build_object('severity', 'high', 'code', 'restricted_exercise', 'message', format('%s exercise(s) are Restricted for your profile.', n_rest)); end if;
  if n_caut > 0 then v_issues := v_issues || jsonb_build_object('severity', 'low', 'code', 'caution_exercise', 'message', format('%s exercise(s) need caution for your profile.', n_caut)); end if;
  if jsonb_array_length(v_unavail) > 0 then v_issues := v_issues || jsonb_build_object('severity', 'medium', 'code', 'missing_equipment', 'message', format('%s exercise(s) need equipment you have not listed.', jsonb_array_length(v_unavail))); end if;

  -- suggestions (never applied)
  for r in select distinct on (ex_id) ex_id, name, day, session, (safety->>'level') lv, missing from _rr
           where ex_id is not null and (safety->>'level' = 'restricted' or (c.owned is not null and cardinality(missing) > 0)) limit 10 loop
    v_alts := public.suggest_alternatives(r.ex_id, p, 3);
    v_sugg := v_sugg || jsonb_build_object('day', r.day, 'session', r.session, 'exercise', r.name, 'exercise_id', r.ex_id,
      'reason', case when r.lv = 'restricted' then 'Restricted for your profile' else 'Needs unavailable equipment: ' || array_to_string(r.missing, '; ') end,
      'options', (select coalesce(jsonb_agg(jsonb_build_object('id', a->'id', 'name', a->'name', 'why', a->'why', 'safety', a#>'{safety,label}')), '[]') from jsonb_array_elements(v_alts) a),
      'note', 'Suggestion only — your routine has not been changed.');
  end loop;

  select count(*) filter (where i->>'severity' = 'high'), count(*) filter (where i->>'severity' = 'medium') into n_high, n_med from jsonb_array_elements(v_issues) i;
  v_rating := case when n_rest > 0 then 'contains_restricted' when n_high > 0 or n_med >= 3 then 'needs_attention' else 'no_major_issues' end;
  v_summary := case v_rating
    when 'contains_restricted' then format('%s exercise(s) are Restricted for your saved profile; review them before training.', n_rest)
    when 'needs_attention' then format('%s significant issue(s) found; see the issues list.', n_high + n_med)
    else 'No major issues found by the rule checks.' end;

  return jsonb_build_object(
    'routine', jsonb_build_object('id', p_routine_id, 'name', v_name),
    'assessment', jsonb_build_object('rating', v_rating, 'summary', v_summary, 'issue_count', jsonb_array_length(v_issues),
       'injury_screened', coalesce(cardinality(c.cond_ids), 0) > 0, 'equipment_checked', c.owned is not null,
       'disclaimer', 'Rule-based screening only. It is not medical advice or a guarantee of safety; consult a qualified healthcare professional about any injury.'),
    'totals', v_tot, 'muscle_balance', v_balance, 'issues', v_issues,
    'restricted_exercises', v_restricted, 'caution_exercises', v_caution, 'unavailable_equipment', v_unavail,
    'unclassified_exercises', v_unclass, 'recovery', v_recovery, 'suggestions', v_sugg);
end $$;

grant execute on function public.upsert_routine(jsonb), public.get_routine(text), public.check_routine(bigint, jsonb) to authenticated;
