-- JustDoIT backend — 0005: deterministic filtering, equipment matching, injury screening, alternatives.
-- All functions are SECURITY INVOKER (RLS applies). No AI involved.

create or replace function public._jarr(j jsonb) returns text[]
language sql immutable as $$
  select case when j is null or jsonb_typeof(j) <> 'array' or jsonb_array_length(j) = 0 then null
              else array(select jsonb_array_elements_text(j)) end $$;

-- Resolve equipment / injuries / experience from request overrides + saved profile.
-- p keys: equipment[] ('all' | 'none' | slugs), injuries[] (slugs), experience, use_profile (default true)
create or replace function public._ctx(p jsonb, out owned text[], out cond_ids smallint[], out blocked bigint[], out experience text)
language plpgsql stable as $$
declare v_uid uuid := auth.uid(); v_prof boolean; arr text[]; saved text[]; slugs text[];
begin
  p := coalesce(p, '{}'::jsonb);
  v_prof := coalesce((p->>'use_profile')::boolean, true) and v_uid is not null;

  if p ? 'equipment' and jsonb_typeof(p->'equipment') = 'array' then
    arr := public._jarr(p->'equipment');
    owned := case when arr is null or 'all' = any(arr) then null else arr || array['none'] end;
  elsif v_prof then
    select array_agg(e.slug) into saved
    from user_equipment ue join equipment e on e.id = ue.equipment_id where ue.user_id = v_uid;
    owned := case when saved is null then null else saved || array['none'] end;
  end if;

  slugs := coalesce(public._jarr(p->'injuries'), '{}');
  blocked := '{}';
  if v_prof then
    slugs := slugs || array(select ic.slug from user_injuries ui join injury_conditions ic on ic.id = ui.condition_id where ui.user_id = v_uid);
    blocked := array(select distinct unnest(clinician_blocked_exercise_ids) from user_injuries where user_id = v_uid);
  end if;
  cond_ids := array(select id from injury_conditions where slug = any(slugs));

  experience := coalesce(nullif(p->>'experience',''),
    case when v_prof and not (p ? 'difficulty') then (select pr.experience from profiles pr where pr.id = v_uid) end);
end $$;

-- Unsatisfied REQUIRED equipment groups (rows sharing alt_group are OR'd). Empty array = usable.
-- p_owned null = "all equipment" (never missing).
create or replace function public.missing_equipment(p_exercise_id bigint, p_owned text[]) returns text[]
language sql stable as $$
  select coalesce(array_agg(g.names order by g.names) filter (where not g.ok), '{}')
  from (
    select string_agg(q.name, ' or ' order by q.name) as names, bool_or(q.slug = any(p_owned)) as ok
    from exercise_equipment ee join equipment q on q.id = ee.equipment_id
    where ee.exercise_id = p_exercise_id and ee.role = 'required' and p_owned is not null
    group by coalesce(ee.alt_group::int, -ee.equipment_id::int)
  ) g $$;

-- Injury screening for one exercise. Never claims an exercise is "safe".
create or replace function public.exercise_safety(p_exercise_id bigint, p_cond_ids smallint[], p_blocked bigint[]) returns jsonb
language sql stable as $$
  with f as (
    select ic.name as condition, r.level, r.reason
    from exercise_restrictions r join injury_conditions ic on ic.id = r.condition_id
    where r.exercise_id = p_exercise_id and r.condition_id = any(coalesce(p_cond_ids, '{}'))
  ), b as (select p_exercise_id = any(coalesce(p_blocked, '{}')) as blocked),
  lvl as (
    select case when (select blocked from b) or exists (select 1 from f where level = 'restricted') then 'restricted'
                when exists (select 1 from f) then 'caution' else 'approved' end as level
  )
  select jsonb_build_object(
    'level', lvl.level,
    'label', case lvl.level when 'restricted' then 'Restricted' when 'caution' then 'Needs caution' else 'Approved for profile' end,
    'screened', coalesce(cardinality(p_cond_ids), 0) > 0,
    'flags', coalesce((select jsonb_agg(jsonb_build_object('condition', condition, 'level', level, 'reason', reason)
                       order by (level = 'restricted') desc, condition) from f), '[]'::jsonb)
             || case when (select blocked from b)
                     then jsonb_build_array(jsonb_build_object('condition', 'Healthcare professional restriction', 'level', 'restricted',
                          'reason', 'Blocked in your profile on professional advice.'))
                     else '[]'::jsonb end
  ) from lvl $$;

-- Combined filter. p keys (all optional):
--  q, muscles[], include_secondary, equipment[] ('all'|'none'|slugs), include_unavailable,
--  difficulty[], types[], location ('home'|'gym'), positions[], max_minutes, experience,
--  injuries[], include_restricted, use_profile, limit, offset
create or replace function public.search_exercises(p jsonb default '{}') returns jsonb
language plpgsql stable as $$
declare
  c record; res jsonb;
  v_muscles text[] := public._jarr(p->'muscles');
  v_diff    text[] := public._jarr(p->'difficulty');
  v_types   text[] := public._jarr(p->'types');
  v_pos     text[] := public._jarr(p->'positions');
  v_loc     text   := nullif(p->>'location', '');
  v_q       text   := nullif(trim(coalesce(p->>'q', '')), '');
  v_max     int    := nullif(p->>'max_minutes', '')::int;
  v_limit   int    := least(coalesce(nullif(p->>'limit', '')::int, 50), 200);
  v_offset  int    := coalesce(nullif(p->>'offset', '')::int, 0);
  v_unavail boolean := coalesce((p->>'include_unavailable')::boolean, false);
  v_restr   boolean := coalesce((p->>'include_restricted')::boolean, false);
  v_sec     boolean := coalesce((p->>'include_secondary')::boolean, false);
  v_rank    int;
begin
  p := coalesce(p, '{}'::jsonb);
  select * into c from public._ctx(p);
  v_rank := case c.experience when 'beginner' then 1 when 'intermediate' then 2 when 'advanced' then 3 end;

  with base as (
    select e.*,
           public.missing_equipment(e.id, c.owned) as missing,
           public.exercise_safety(e.id, c.cond_ids, c.blocked) as safety,
           ceil((coalesce(e.duration_sec, 45) * coalesce(e.rec_sets, 3) + 60 * coalesce(e.rec_sets, 3)) / 60.0)::int as est_min
    from exercises e
    where (v_q is null or e.name ilike '%' || v_q || '%')
      and (v_diff is null or e.difficulty = any(v_diff))
      and (v_types is null or e.exercise_type = any(v_types))
      and (v_pos is null or e.position = any(v_pos))
      and (v_loc is null or v_loc = any(e.locations))
      and (v_rank is null or (case e.difficulty when 'beginner' then 1 when 'intermediate' then 2 else 3 end) <= v_rank)
      and (v_muscles is null or exists (
            select 1 from exercise_muscles em join muscle_groups m on m.id = em.muscle_id
            where em.exercise_id = e.id and m.slug = any(v_muscles) and (v_sec or em.role = 'primary')))
  ), filt as (
    select * from base
    where (v_max is null or est_min <= v_max)
      and (c.owned is null or v_unavail or cardinality(missing) = 0)
      and (v_restr or safety->>'level' <> 'restricted')
  ), page as (
    select f.*, row_number() over (order by (cardinality(missing) > 0), (safety->>'level' = 'caution'), f.name) as rn
    from filt f order by rn limit v_limit offset v_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filt),
    'filters_applied', jsonb_build_object('equipment_filtered', c.owned is not null,
        'injury_screened', coalesce(cardinality(c.cond_ids), 0) > 0, 'experience', c.experience),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', pg.id, 'slug', pg.slug, 'name', pg.name, 'category', pg.category, 'type', pg.exercise_type,
        'difficulty', pg.difficulty, 'position', pg.position, 'locations', pg.locations,
        'instructions', pg.instructions, 'rec_sets', pg.rec_sets, 'rec_reps', pg.rec_reps,
        'duration_sec', pg.duration_sec, 'est_minutes', pg.est_min, 'precautions', pg.precautions,
        'media_url', pg.media_url, 'is_compound', pg.is_compound,
        'muscles', jsonb_build_object(
          'primary',   (select coalesce(jsonb_agg(m.slug order by m.slug), '[]') from exercise_muscles em join muscle_groups m on m.id = em.muscle_id where em.exercise_id = pg.id and em.role = 'primary'),
          'secondary', (select coalesce(jsonb_agg(m.slug order by m.slug), '[]') from exercise_muscles em join muscle_groups m on m.id = em.muscle_id where em.exercise_id = pg.id and em.role = 'secondary')),
        'equipment', (select coalesce(jsonb_agg(jsonb_build_object('slug', q.slug, 'name', q.name, 'role', ee.role,
                        'owned', c.owned is null or q.slug = any(c.owned)) order by ee.role desc, q.name), '[]')
                      from exercise_equipment ee join equipment q on q.id = ee.equipment_id where ee.exercise_id = pg.id),
        'available', cardinality(pg.missing) = 0, 'missing_equipment', to_jsonb(pg.missing),
        'safety', pg.safety) order by pg.rn) from page pg), '[]'::jsonb)
  ) into res;
  return res;
end $$;

-- Alternatives for one exercise: same primary muscle, usable with the user's equipment,
-- never Restricted for their profile. Curated alternatives rank first. Suggestions only.
create or replace function public.suggest_alternatives(p_exercise_id bigint, p jsonb default '{}', p_limit int default 5) returns jsonb
language plpgsql stable as $$
declare v_prim text[]; res jsonb;
begin
  select array_agg(m.slug) into v_prim from exercise_muscles em join muscle_groups m on m.id = em.muscle_id
  where em.exercise_id = p_exercise_id and em.role = 'primary';
  if v_prim is null then return '[]'::jsonb; end if;
  res := public.search_exercises(coalesce(p, '{}'::jsonb) || jsonb_build_object(
           'muscles', to_jsonb(v_prim), 'limit', 60, 'include_restricted', false, 'include_unavailable', false));
  return coalesce((
    select jsonb_agg(s.item || jsonb_build_object('curated', s.curated,
             'why', case when s.curated then coalesce(s.reason, 'Curated alternative.')
                         else 'Same primary muscle; works with your available equipment; not restricted for your profile.' end)
             order by s.rn)
    from (
      select x.item, x.curated, x.reason, row_number() over (order by x.curated desc, (x.item#>>'{safety,level}') = 'approved' desc, x.item->>'name') as rn
      from (
        select i as item,
               exists (select 1 from exercise_alternatives a where a.exercise_id = p_exercise_id and a.alternative_id = (i->>'id')::bigint) as curated,
               (select a.reason from exercise_alternatives a where a.exercise_id = p_exercise_id and a.alternative_id = (i->>'id')::bigint) as reason
        from jsonb_array_elements(res->'items') i
        where (i->>'id')::bigint <> p_exercise_id
      ) x
    ) s where s.rn <= p_limit), '[]'::jsonb);
end $$;

grant execute on function public.search_exercises(jsonb), public.suggest_alternatives(bigint, jsonb, int),
  public.exercise_safety(bigint, smallint[], bigint[]), public.missing_equipment(bigint, text[]) to authenticated;
