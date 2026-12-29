-- ============================================================================
-- Sanskrit Football Tournament Management System
-- Migration 0002: Row Level Security (RLS) Policies & Transactional RPCs
-- ============================================================================

-- Enable RLS on ALL tables
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Role check helper functions (SECURITY DEFINER with locked search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_role(allowed_roles public.admin_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
      AND role = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_admin_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.admin_users
  WHERE user_id = auth.uid()
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- RLS POLICIES
-- ----------------------------------------------------------------------------

-- schools: anon can only see active school names; admins manage all
DROP POLICY IF EXISTS schools_anon_select_active ON public.schools;
CREATE POLICY schools_anon_select_active ON public.schools
  FOR SELECT TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS schools_admin_select ON public.schools;
CREATE POLICY schools_admin_select ON public.schools
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS schools_admin_insert ON public.schools;
CREATE POLICY schools_admin_insert ON public.schools
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS schools_admin_update ON public.schools;
CREATE POLICY schools_admin_update ON public.schools
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS schools_admin_delete ON public.schools;
CREATE POLICY schools_admin_delete ON public.schools
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- tournament_settings: anon can read public status; super_admin/admin update
DROP POLICY IF EXISTS settings_public_select ON public.tournament_settings;
CREATE POLICY settings_public_select ON public.tournament_settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS settings_admin_update ON public.tournament_settings;
CREATE POLICY settings_admin_update ON public.tournament_settings
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- registrations: NO anon access; admins only
DROP POLICY IF EXISTS registrations_admin_select ON public.registrations;
CREATE POLICY registrations_admin_select ON public.registrations
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS registrations_admin_insert ON public.registrations;
CREATE POLICY registrations_admin_insert ON public.registrations
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS registrations_admin_update ON public.registrations;
CREATE POLICY registrations_admin_update ON public.registrations
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS registrations_admin_delete ON public.registrations;
CREATE POLICY registrations_admin_delete ON public.registrations
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- players: NO anon access; admins only
DROP POLICY IF EXISTS players_admin_select ON public.players;
CREATE POLICY players_admin_select ON public.players
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS players_admin_insert ON public.players;
CREATE POLICY players_admin_insert ON public.players
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS players_admin_update ON public.players;
CREATE POLICY players_admin_update ON public.players
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS players_admin_delete ON public.players;
CREATE POLICY players_admin_delete ON public.players
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- admin_users: admins can read directory; super_admin manages
DROP POLICY IF EXISTS admin_users_select ON public.admin_users;
CREATE POLICY admin_users_select ON public.admin_users
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS admin_users_super_insert ON public.admin_users;
CREATE POLICY admin_users_super_insert ON public.admin_users
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin']::public.admin_role[]));

DROP POLICY IF EXISTS admin_users_super_update ON public.admin_users;
CREATE POLICY admin_users_super_update ON public.admin_users
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin']::public.admin_role[]));

DROP POLICY IF EXISTS admin_users_super_delete ON public.admin_users;
CREATE POLICY admin_users_super_delete ON public.admin_users
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin']::public.admin_role[]));

-- matches: NO anon direct access; admins read; scorekeepers/admins write
DROP POLICY IF EXISTS matches_admin_select ON public.matches;
CREATE POLICY matches_admin_select ON public.matches
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS matches_admin_insert ON public.matches;
CREATE POLICY matches_admin_insert ON public.matches
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS matches_admin_update ON public.matches;
CREATE POLICY matches_admin_update ON public.matches
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]));

DROP POLICY IF EXISTS matches_admin_delete ON public.matches;
CREATE POLICY matches_admin_delete ON public.matches
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- match_goals: NO anon direct access; admins read; scorekeepers/admins write
DROP POLICY IF EXISTS match_goals_admin_select ON public.match_goals;
CREATE POLICY match_goals_admin_select ON public.match_goals
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS match_goals_admin_insert ON public.match_goals;
CREATE POLICY match_goals_admin_insert ON public.match_goals
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]));

DROP POLICY IF EXISTS match_goals_admin_update ON public.match_goals;
CREATE POLICY match_goals_admin_update ON public.match_goals
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]));

DROP POLICY IF EXISTS match_goals_admin_delete ON public.match_goals;
CREATE POLICY match_goals_admin_delete ON public.match_goals
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin', 'scorekeeper']::public.admin_role[]));

-- tournament_awards: NO anon direct access; admins read; admin/super_admin write
DROP POLICY IF EXISTS awards_admin_select ON public.tournament_awards;
CREATE POLICY awards_admin_select ON public.tournament_awards
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS awards_admin_insert ON public.tournament_awards;
CREATE POLICY awards_admin_insert ON public.tournament_awards
  FOR INSERT TO authenticated
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS awards_admin_update ON public.tournament_awards;
CREATE POLICY awards_admin_update ON public.tournament_awards
  FOR UPDATE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

DROP POLICY IF EXISTS awards_admin_delete ON public.tournament_awards;
CREATE POLICY awards_admin_delete ON public.tournament_awards
  FOR DELETE TO authenticated
  USING (public.has_admin_role(ARRAY['super_admin', 'admin']::public.admin_role[]));

-- audit_logs: append-only, admins can SELECT only; writes happen via service role
DROP POLICY IF EXISTS audit_logs_admin_select ON public.audit_logs;
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- rate_limits: intentionally NO anon/authenticated policies (default deny; service role only)

-- ----------------------------------------------------------------------------
-- TRANSACTIONAL RPC FUNCTIONS (called via trusted server-only client)
-- ----------------------------------------------------------------------------

-- 1. Serverless rate limiter (service role only)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key text,
  p_max_hits integer,
  p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.rate_limits%ROWTYPE;
  v_retry integer;
BEGIN
  IF p_max_hits < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid rate limit arguments';
  END IF;

  INSERT INTO public.rate_limits AS rl (bucket_key, hit_count, window_started_at)
  VALUES (p_bucket_key, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
    SET
      hit_count = CASE
        WHEN rl.window_started_at + make_interval(secs => p_window_seconds) <= v_now THEN 1
        ELSE rl.hit_count + 1
      END,
      window_started_at = CASE
        WHEN rl.window_started_at + make_interval(secs => p_window_seconds) <= v_now THEN v_now
        ELSE rl.window_started_at
      END
  RETURNING * INTO v_row;

  IF v_row.hit_count > p_max_hits THEN
    v_retry := GREATEST(
      1,
      CEIL(EXTRACT(EPOCH FROM (v_row.window_started_at + make_interval(secs => p_window_seconds) - v_now)))::integer
    );
    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retry_after_seconds', v_retry
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', GREATEST(0, p_max_hits - v_row.hit_count),
    'retry_after_seconds', 0
  );
END;
$$;

-- 2. Atomic public school registration submission (service role only)
CREATE OR REPLACE FUNCTION public.submit_registration(
  p_school_id uuid,
  p_category public.tournament_category,
  p_teacher_name text,
  p_teacher_phone text,
  p_terms_accepted boolean,
  p_players jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reg_open boolean;
  v_year smallint;
  v_school_active boolean;
  v_school_name text;
  v_seq bigint;
  v_reg_number text;
  v_reg_id uuid;
  v_starting_count integer;
  v_sub_count integer;
  v_total_count integer;
  v_distinct_reg_nums integer;
  v_player jsonb;
  v_order smallint := 0;
  v_submitted_at timestamptz := now();
BEGIN
  IF p_terms_accepted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'TERMS_NOT_ACCEPTED';
  END IF;

  SELECT registration_open, tournament_year
  INTO v_reg_open, v_year
  FROM public.tournament_settings
  WHERE id = 1;

  IF COALESCE(v_reg_open, false) = false THEN
    RAISE EXCEPTION 'REGISTRATION_CLOSED';
  END IF;

  SELECT name, is_active
  INTO v_school_name, v_school_active
  FROM public.schools
  WHERE id = p_school_id AND category = p_category;

  IF v_school_name IS NULL THEN
    RAISE EXCEPTION 'SCHOOL_NOT_FOUND';
  END IF;

  IF v_school_active = false THEN
    RAISE EXCEPTION 'SCHOOL_DISABLED';
  END IF;

  IF jsonb_typeof(p_players) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_PLAYERS';
  END IF;

  SELECT
    count(*) FILTER (WHERE (el->>'player_type') = 'starting'),
    count(*) FILTER (WHERE (el->>'player_type') = 'substitute'),
    count(*),
    count(DISTINCT lower(btrim(COALESCE(el->>'register_number', ''))))
  INTO v_starting_count, v_sub_count, v_total_count, v_distinct_reg_nums
  FROM jsonb_array_elements(p_players) AS el;

  IF v_starting_count <> 9 THEN
    RAISE EXCEPTION 'EXACTLY_NINE_STARTING_REQUIRED';
  END IF;

  IF v_sub_count > 6 OR v_total_count < 9 OR v_total_count > 15 THEN
    RAISE EXCEPTION 'INVALID_SQUAD_SIZE';
  END IF;

  IF v_distinct_reg_nums <> v_total_count THEN
    RAISE EXCEPTION 'DUPLICATE_PLAYER_REGISTER_NUMBER';
  END IF;

  IF p_category = 'UP' THEN
    v_seq := nextval('public.seq_reg_up');
  ELSE
    v_seq := nextval('public.seq_reg_hs');
  END IF;

  v_reg_number := format('SFT-%s-%s-%s', v_year, p_category::text, lpad(v_seq::text, 4, '0'));

  INSERT INTO public.registrations (
    registration_number,
    school_id,
    category,
    escorting_teacher_name,
    escorting_teacher_phone,
    status,
    terms_accepted,
    submitted_at
  )
  VALUES (
    v_reg_number,
    p_school_id,
    p_category,
    btrim(p_teacher_name),
    regexp_replace(p_teacher_phone, '\D', '', 'g'),
    'pending',
    true,
    v_submitted_at
  )
  RETURNING id INTO v_reg_id;

  FOR v_player IN SELECT * FROM jsonb_array_elements(p_players)
  LOOP
    v_order := v_order + 1;
    INSERT INTO public.players (
      registration_id,
      name,
      class,
      division,
      register_number,
      player_type,
      shirt_order
    )
    VALUES (
      v_reg_id,
      btrim(v_player->>'name'),
      (v_player->>'class')::smallint,
      upper(btrim(v_player->>'division')),
      btrim(v_player->>'register_number'),
      (v_player->>'player_type')::public.player_type,
      v_order
    );
  END LOOP;

  RETURN jsonb_build_object(
    'id', v_reg_id,
    'registration_number', v_reg_number,
    'school_name', v_school_name,
    'category', p_category,
    'submitted_at', v_submitted_at
  );
END;
$$;

-- 3. Atomic admin update of a full registration + squad
CREATE OR REPLACE FUNCTION public.update_registration_full(
  p_registration_id uuid,
  p_teacher_name text,
  p_teacher_phone text,
  p_status public.registration_status,
  p_players jsonb,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_category public.tournament_category;
  v_reg_number text;
  v_starting_count integer;
  v_sub_count integer;
  v_total_count integer;
  v_distinct_reg_nums integer;
  v_player jsonb;
  v_existing_id uuid;
  v_kept_ids uuid[] := ARRAY[]::uuid[];
  v_order smallint := 0;
  v_has_goals_removed boolean;
BEGIN
  SELECT category, registration_number
  INTO v_category, v_reg_number
  FROM public.registrations
  WHERE id = p_registration_id
  FOR UPDATE;

  IF v_category IS NULL THEN
    RAISE EXCEPTION 'REGISTRATION_NOT_FOUND';
  END IF;

  SELECT
    count(*) FILTER (WHERE (el->>'player_type') = 'starting'),
    count(*) FILTER (WHERE (el->>'player_type') = 'substitute'),
    count(*),
    count(DISTINCT lower(btrim(COALESCE(el->>'register_number', ''))))
  INTO v_starting_count, v_sub_count, v_total_count, v_distinct_reg_nums
  FROM jsonb_array_elements(p_players) AS el;

  IF v_starting_count <> 9 THEN
    RAISE EXCEPTION 'EXACTLY_NINE_STARTING_REQUIRED';
  END IF;

  IF v_sub_count > 6 OR v_total_count < 9 OR v_total_count > 15 THEN
    RAISE EXCEPTION 'INVALID_SQUAD_SIZE';
  END IF;

  IF v_distinct_reg_nums <> v_total_count THEN
    RAISE EXCEPTION 'DUPLICATE_PLAYER_REGISTER_NUMBER';
  END IF;

  -- First update registration metadata
  UPDATE public.registrations
  SET
    escorting_teacher_name = btrim(p_teacher_name),
    escorting_teacher_phone = regexp_replace(p_teacher_phone, '\D', '', 'g'),
    status = p_status
  WHERE id = p_registration_id;

  -- Preserve IDs for existing players (so match_goals/awards FK stay intact)
  FOR v_player IN SELECT * FROM jsonb_array_elements(p_players)
  LOOP
    v_existing_id := NULLIF(v_player->>'id', '')::uuid;
    IF v_existing_id IS NOT NULL THEN
      v_kept_ids := array_append(v_kept_ids, v_existing_id);
    END IF;
  END LOOP;

  -- Ensure we do not remove a player referenced by recorded goals or awards
  SELECT EXISTS (
    SELECT 1 FROM public.players p
    WHERE p.registration_id = p_registration_id
      AND NOT (p.id = ANY(v_kept_ids))
      AND (
        EXISTS (SELECT 1 FROM public.match_goals mg WHERE mg.player_id = p.id)
        OR EXISTS (SELECT 1 FROM public.tournament_awards ta WHERE ta.player_id = p.id)
      )
  ) INTO v_has_goals_removed;

  IF v_has_goals_removed THEN
    RAISE EXCEPTION 'PLAYER_REFERENCED_IN_MATCH_OR_AWARD';
  END IF;

  DELETE FROM public.players
  WHERE registration_id = p_registration_id
    AND NOT (id = ANY(v_kept_ids));

  -- Allow swapping starting/substitute roles atomically; counts are validated above and verified below
  PERFORM set_config('app.updating_squad', 'on', true);

  -- Clear register numbers temporarily to avoid swap collisions during updates
  UPDATE public.players
  SET register_number = '__tmp_' || id::text,
      shirt_order = 0
  WHERE registration_id = p_registration_id;

  -- Temporarily move updated players to avoid hitting the 9/6 cap mid-loop
  -- Delete non-kept done above; update existing rows by matching id or insert new ones
  -- Note: because validate_player_integrity excludes self on UPDATE and caps 9 starting,
  -- we mark updated rows sequentially after deleting stale rows and resetting swapped types cleanly.
  FOR v_player IN SELECT * FROM jsonb_array_elements(p_players)
  LOOP
    v_order := v_order + 1;
    v_existing_id := NULLIF(v_player->>'id', '')::uuid;
    IF v_existing_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.players WHERE id = v_existing_id AND registration_id = p_registration_id
    ) THEN
      UPDATE public.players
      SET
        name = btrim(v_player->>'name'),
        class = (v_player->>'class')::smallint,
        division = upper(btrim(v_player->>'division')),
        register_number = btrim(v_player->>'register_number'),
        player_type = (v_player->>'player_type')::public.player_type,
        shirt_order = v_order
      WHERE id = v_existing_id AND registration_id = p_registration_id;
    ELSE
      INSERT INTO public.players (
        registration_id,
        name,
        class,
        division,
        register_number,
        player_type,
        shirt_order
      )
      VALUES (
        p_registration_id,
        btrim(v_player->>'name'),
        (v_player->>'class')::smallint,
        upper(btrim(v_player->>'division')),
        btrim(v_player->>'register_number'),
        (v_player->>'player_type')::public.player_type,
        v_order
      );
    END IF;
  END LOOP;

  PERFORM set_config('app.updating_squad', 'off', true);

  -- Final post-condition integrity check
  SELECT
    count(*) FILTER (WHERE player_type = 'starting'),
    count(*) FILTER (WHERE player_type = 'substitute'),
    count(*)
  INTO v_starting_count, v_sub_count, v_total_count
  FROM public.players
  WHERE registration_id = p_registration_id;

  IF v_starting_count <> 9 OR v_sub_count > 6 OR v_total_count > 15 THEN
    RAISE EXCEPTION 'FINAL_SQUAD_INTEGRITY_FAILED';
  END IF;

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    'registration.updated',
    'registration',
    p_registration_id::text,
    jsonb_build_object('registration_number', v_reg_number, 'status', p_status, 'player_count', v_total_count)
  );

  RETURN jsonb_build_object('id', p_registration_id, 'registration_number', v_reg_number);
END;
$$;

-- 4. Atomic knockout bracket creation (service role only)
-- p_matches array elements:
-- { client_key, round_number, round_label, match_number, bracket_position, match_stage,
--   team_a_registration_id, team_b_registration_id, is_bye, winner_registration_id,
--   next_match_client_key, next_match_slot, loser_next_match_client_key, loser_next_match_slot }
CREATE OR REPLACE FUNCTION public.save_knockout_bracket(
  p_category public.tournament_category,
  p_matches jsonb,
  p_replace_unstarted boolean,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_count integer;
  v_started_count integer;
  v_m jsonb;
  v_key_map jsonb := '{}'::jsonb;
  v_new_id uuid;
  v_next_id uuid;
  v_loser_next_id uuid;
  v_inserted integer := 0;
BEGIN
  IF jsonb_typeof(p_matches) <> 'array' OR jsonb_array_length(p_matches) < 1 THEN
    RAISE EXCEPTION 'INVALID_BRACKET_PAYLOAD';
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE status IN ('live', 'paused', 'completed'))
  INTO v_existing_count, v_started_count
  FROM public.matches
  WHERE category = p_category;

  IF v_existing_count > 0 THEN
    IF v_started_count > 0 THEN
      RAISE EXCEPTION 'BRACKET_LOCKED_MATCHES_STARTED';
    END IF;
    IF NOT COALESCE(p_replace_unstarted, false) THEN
      RAISE EXCEPTION 'BRACKET_ALREADY_EXISTS';
    END IF;
    DELETE FROM public.tournament_awards WHERE category = p_category;
    DELETE FROM public.matches WHERE category = p_category;
  END IF;

  -- Pass 1: Insert match rows without links
  FOR v_m IN SELECT * FROM jsonb_array_elements(p_matches)
  LOOP
    INSERT INTO public.matches (
      category,
      round_number,
      round_label,
      match_number,
      bracket_position,
      match_stage,
      team_a_registration_id,
      team_b_registration_id,
      status,
      winner_registration_id
    )
    VALUES (
      p_category,
      (v_m->>'round_number')::smallint,
      v_m->>'round_label',
      (v_m->>'match_number')::smallint,
      (v_m->>'bracket_position')::smallint,
      (v_m->>'match_stage')::public.match_stage,
      NULLIF(v_m->>'team_a_registration_id', '')::uuid,
      NULLIF(v_m->>'team_b_registration_id', '')::uuid,
      CASE WHEN COALESCE((v_m->>'is_bye')::boolean, false) THEN 'bye'::public.match_status ELSE 'scheduled'::public.match_status END,
      NULLIF(v_m->>'winner_registration_id', '')::uuid
    )
    RETURNING id INTO v_new_id;

    v_key_map := jsonb_set(v_key_map, ARRAY[v_m->>'client_key'], to_jsonb(v_new_id::text));
    v_inserted := v_inserted + 1;
  END LOOP;

  -- Pass 2: Link next_match_id and loser_next_match_id
  FOR v_m IN SELECT * FROM jsonb_array_elements(p_matches)
  LOOP
    v_new_id := (v_key_map->>(v_m->>'client_key'))::uuid;
    v_next_id := NULLIF(v_key_map->>(v_m->>'next_match_client_key'), '')::uuid;
    v_loser_next_id := NULLIF(v_key_map->>(v_m->>'loser_next_match_client_key'), '')::uuid;

    IF v_next_id IS NOT NULL OR v_loser_next_id IS NOT NULL THEN
      UPDATE public.matches
      SET
        next_match_id = v_next_id,
        next_match_slot = NULLIF(v_m->>'next_match_slot', ''),
        loser_next_match_id = v_loser_next_id,
        loser_next_match_slot = NULLIF(v_m->>'loser_next_match_slot', '')
      WHERE id = v_new_id;
    END IF;
  END LOOP;

  -- Pass 3: Advance BYE winners immediately into their next match slot
  FOR v_m IN
    SELECT * FROM jsonb_array_elements(p_matches)
    WHERE COALESCE((value->>'is_bye')::boolean, false) = true
      AND NULLIF(value->>'winner_registration_id', '') IS NOT NULL
      AND NULLIF(value->>'next_match_client_key', '') IS NOT NULL
  LOOP
    v_next_id := (v_key_map->>(v_m->>'next_match_client_key'))::uuid;
    IF (v_m->>'next_match_slot') = 'a' THEN
      UPDATE public.matches
      SET team_a_registration_id = (v_m->>'winner_registration_id')::uuid
      WHERE id = v_next_id;
    ELSE
      UPDATE public.matches
      SET team_b_registration_id = (v_m->>'winner_registration_id')::uuid
      WHERE id = v_next_id;
    END IF;
  END LOOP;

  -- Reset published status when regenerating bracket
  IF p_category = 'UP' THEN
    UPDATE public.tournament_settings SET up_results_published = false WHERE id = 1;
  ELSE
    UPDATE public.tournament_settings SET hs_results_published = false WHERE id = 1;
  END IF;

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    CASE WHEN v_existing_count > 0 THEN 'bracket.regenerated' ELSE 'bracket.generated' END,
    'bracket',
    p_category::text,
    jsonb_build_object('category', p_category, 'match_count', v_inserted)
  );

  RETURN jsonb_build_object('category', p_category, 'match_count', v_inserted);
END;
$$;

-- Helper: recalculate a match's scores from match_goals
CREATE OR REPLACE FUNCTION public.recalculate_match_scores(p_match_id uuid)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches%ROWTYPE;
  v_score_a smallint;
  v_score_b smallint;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_NOT_FOUND';
  END IF;

  SELECT
    COALESCE(count(*) FILTER (WHERE registration_id = v_match.team_a_registration_id), 0)::smallint,
    COALESCE(count(*) FILTER (WHERE registration_id = v_match.team_b_registration_id), 0)::smallint
  INTO v_score_a, v_score_b
  FROM public.match_goals
  WHERE match_id = p_match_id;

  UPDATE public.matches
  SET
    team_a_score = v_score_a,
    team_b_score = v_score_b,
    manual_score_override = false
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

-- 5. Record a goal & atomically recalculate score
CREATE OR REPLACE FUNCTION public.record_match_goal(
  p_match_id uuid,
  p_registration_id uuid,
  p_player_id uuid,
  p_goal_minute smallint,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches%ROWTYPE;
  v_goal_id uuid;
  v_player_name text;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_NOT_FOUND';
  END IF;

  IF v_match.status = 'bye' THEN
    RAISE EXCEPTION 'CANNOT_SCORE_BYE_MATCH';
  END IF;

  IF v_match.team_a_registration_id IS NULL OR v_match.team_b_registration_id IS NULL THEN
    RAISE EXCEPTION 'TEAMS_NOT_SET';
  END IF;

  IF v_match.status = 'completed' THEN
    RAISE EXCEPTION 'MATCH_ALREADY_COMPLETED';
  END IF;

  SELECT name INTO v_player_name
  FROM public.players
  WHERE id = p_player_id AND registration_id = p_registration_id;

  IF v_player_name IS NULL THEN
    RAISE EXCEPTION 'PLAYER_NOT_IN_TEAM_SQUAD';
  END IF;

  INSERT INTO public.match_goals (match_id, registration_id, player_id, goal_minute)
  VALUES (p_match_id, p_registration_id, p_player_id, p_goal_minute)
  RETURNING id INTO v_goal_id;

  v_match := public.recalculate_match_scores(p_match_id);

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    'goal.recorded',
    'match',
    p_match_id::text,
    jsonb_build_object(
      'goal_id', v_goal_id,
      'player_name', v_player_name,
      'minute', p_goal_minute,
      'team_a_score', v_match.team_a_score,
      'team_b_score', v_match.team_b_score
    )
  );

  RETURN jsonb_build_object(
    'goal_id', v_goal_id,
    'team_a_score', v_match.team_a_score,
    'team_b_score', v_match.team_b_score
  );
END;
$$;

-- 6. Update an existing goal & recalculate score
CREATE OR REPLACE FUNCTION public.update_match_goal(
  p_goal_id uuid,
  p_registration_id uuid,
  p_player_id uuid,
  p_goal_minute smallint,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match_id uuid;
  v_status public.match_status;
  v_match public.matches%ROWTYPE;
BEGIN
  SELECT mg.match_id, m.status
  INTO v_match_id, v_status
  FROM public.match_goals mg
  JOIN public.matches m ON m.id = mg.match_id
  WHERE mg.id = p_goal_id
  FOR UPDATE;

  IF v_match_id IS NULL THEN
    RAISE EXCEPTION 'GOAL_NOT_FOUND';
  END IF;

  IF v_status = 'completed' THEN
    RAISE EXCEPTION 'MATCH_ALREADY_COMPLETED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.players WHERE id = p_player_id AND registration_id = p_registration_id
  ) THEN
    RAISE EXCEPTION 'PLAYER_NOT_IN_TEAM_SQUAD';
  END IF;

  UPDATE public.match_goals
  SET
    registration_id = p_registration_id,
    player_id = p_player_id,
    goal_minute = p_goal_minute
  WHERE id = p_goal_id;

  v_match := public.recalculate_match_scores(v_match_id);

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    'goal.updated',
    'match',
    v_match_id::text,
    jsonb_build_object(
      'goal_id', p_goal_id,
      'minute', p_goal_minute,
      'team_a_score', v_match.team_a_score,
      'team_b_score', v_match.team_b_score
    )
  );

  RETURN jsonb_build_object(
    'goal_id', p_goal_id,
    'team_a_score', v_match.team_a_score,
    'team_b_score', v_match.team_b_score
  );
END;
$$;

-- 7. Delete a goal & recalculate score
CREATE OR REPLACE FUNCTION public.delete_match_goal(
  p_goal_id uuid,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match_id uuid;
  v_status public.match_status;
  v_match public.matches%ROWTYPE;
BEGIN
  SELECT mg.match_id, m.status
  INTO v_match_id, v_status
  FROM public.match_goals mg
  JOIN public.matches m ON m.id = mg.match_id
  WHERE mg.id = p_goal_id
  FOR UPDATE;

  IF v_match_id IS NULL THEN
    RAISE EXCEPTION 'GOAL_NOT_FOUND';
  END IF;

  IF v_status = 'completed' THEN
    RAISE EXCEPTION 'MATCH_ALREADY_COMPLETED';
  END IF;

  DELETE FROM public.match_goals WHERE id = p_goal_id;

  v_match := public.recalculate_match_scores(v_match_id);

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    'goal.deleted',
    'match',
    v_match_id::text,
    jsonb_build_object(
      'goal_id', p_goal_id,
      'team_a_score', v_match.team_a_score,
      'team_b_score', v_match.team_b_score
    )
  );

  RETURN jsonb_build_object(
    'match_id', v_match_id,
    'team_a_score', v_match.team_a_score,
    'team_b_score', v_match.team_b_score
  );
END;
$$;

-- 8. Complete match, resolve shootout tiebreaker if needed, advance winner & SF loser
CREATE OR REPLACE FUNCTION public.complete_match(
  p_match_id uuid,
  p_team_a_penalties smallint,
  p_team_b_penalties smallint,
  p_admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches%ROWTYPE;
  v_winner uuid;
  v_loser uuid;
  v_pen_a smallint := NULL;
  v_pen_b smallint := NULL;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MATCH_NOT_FOUND';
  END IF;

  IF v_match.status = 'bye' THEN
    RAISE EXCEPTION 'CANNOT_COMPLETE_BYE_MATCH';
  END IF;

  IF v_match.team_a_registration_id IS NULL OR v_match.team_b_registration_id IS NULL THEN
    RAISE EXCEPTION 'TEAMS_NOT_SET';
  END IF;

  IF v_match.status = 'completed' THEN
    RAISE EXCEPTION 'MATCH_ALREADY_COMPLETED';
  END IF;

  IF v_match.team_a_score > v_match.team_b_score THEN
    v_winner := v_match.team_a_registration_id;
    v_loser := v_match.team_b_registration_id;
  ELSIF v_match.team_b_score > v_match.team_a_score THEN
    v_winner := v_match.team_b_registration_id;
    v_loser := v_match.team_a_registration_id;
  ELSE
    -- Draw requires valid penalty shootout scores
    IF p_team_a_penalties IS NULL OR p_team_b_penalties IS NULL THEN
      RAISE EXCEPTION 'DRAW_REQUIRES_PENALTIES';
    END IF;
    IF p_team_a_penalties < 0 OR p_team_b_penalties < 0 OR p_team_a_penalties = p_team_b_penalties THEN
      RAISE EXCEPTION 'INVALID_PENALTY_SCORES';
    END IF;
    v_pen_a := p_team_a_penalties;
    v_pen_b := p_team_b_penalties;
    IF v_pen_a > v_pen_b THEN
      v_winner := v_match.team_a_registration_id;
      v_loser := v_match.team_b_registration_id;
    ELSE
      v_winner := v_match.team_b_registration_id;
      v_loser := v_match.team_a_registration_id;
    END IF;
  END IF;

  UPDATE public.matches
  SET
    status = 'completed',
    team_a_penalties = v_pen_a,
    team_b_penalties = v_pen_b,
    winner_registration_id = v_winner,
    completed_at = now()
  WHERE id = p_match_id;

  -- Advance winner to next knockout match
  IF v_match.next_match_id IS NOT NULL THEN
    IF v_match.next_match_slot = 'a' THEN
      UPDATE public.matches
      SET team_a_registration_id = v_winner
      WHERE id = v_match.next_match_id;
    ELSE
      UPDATE public.matches
      SET team_b_registration_id = v_winner
      WHERE id = v_match.next_match_id;
    END IF;
  END IF;

  -- Route Semi-final loser to 3rd-place playoff if configured
  IF v_match.loser_next_match_id IS NOT NULL THEN
    IF v_match.loser_next_match_slot = 'a' THEN
      UPDATE public.matches
      SET team_a_registration_id = v_loser
      WHERE id = v_match.loser_next_match_id;
    ELSE
      UPDATE public.matches
      SET team_b_registration_id = v_loser
      WHERE id = v_match.loser_next_match_id;
    END IF;
  END IF;

  INSERT INTO public.audit_logs (admin_user_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_admin_user_id,
    'match.completed',
    'match',
    p_match_id::text,
    jsonb_build_object(
      'category', v_match.category,
      'stage', v_match.match_stage,
      'team_a_score', v_match.team_a_score,
      'team_b_score', v_match.team_b_score,
      'team_a_penalties', v_pen_a,
      'team_b_penalties', v_pen_b,
      'winner_registration_id', v_winner
    )
  );

  RETURN jsonb_build_object(
    'match_id', p_match_id,
    'winner_registration_id', v_winner,
    'loser_registration_id', v_loser
  );
END;
$$;

-- 9. Safe non-PII public tournament summary (NO register numbers, divisions, or teacher phones)
CREATE OR REPLACE FUNCTION public.get_public_tournament_summary(
  p_category public.tournament_category
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.tournament_settings%ROWTYPE;
  v_published boolean;
  v_matches jsonb;
  v_awards jsonb;
BEGIN
  SELECT * INTO v_settings FROM public.tournament_settings WHERE id = 1;
  v_published := CASE
    WHEN p_category = 'UP' THEN COALESCE(v_settings.up_results_published, false)
    ELSE COALESCE(v_settings.hs_results_published, false)
  END;

  IF NOT v_published THEN
    RETURN jsonb_build_object(
      'published', false,
      'category', p_category,
      'tournament_name', v_settings.tournament_name,
      'tournament_year', v_settings.tournament_year
    );
  END IF;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY round_number, match_stage, bracket_position), '[]'::jsonb)
  INTO v_matches
  FROM (
    SELECT
      m.round_number,
      m.match_stage,
      m.bracket_position,
      jsonb_build_object(
        'id', m.id,
        'round_number', m.round_number,
        'round_label', m.round_label,
        'match_number', m.match_number,
        'bracket_position', m.bracket_position,
        'match_stage', m.match_stage,
        'status', m.status,
        'team_a_registration_id', m.team_a_registration_id,
        'team_a_name', sa.name,
        'team_b_registration_id', m.team_b_registration_id,
        'team_b_name', sb.name,
        'team_a_score', m.team_a_score,
        'team_b_score', m.team_b_score,
        'team_a_penalties', m.team_a_penalties,
        'team_b_penalties', m.team_b_penalties,
        'winner_registration_id', m.winner_registration_id,
        'winner_name', sw.name,
        'next_match_id', m.next_match_id,
        'next_match_slot', m.next_match_slot
      ) AS row_data
    FROM public.matches m
    LEFT JOIN public.registrations ra ON ra.id = m.team_a_registration_id
    LEFT JOIN public.schools sa ON sa.id = ra.school_id
    LEFT JOIN public.registrations rb ON rb.id = m.team_b_registration_id
    LEFT JOIN public.schools sb ON sb.id = rb.school_id
    LEFT JOIN public.registrations rw ON rw.id = m.winner_registration_id
    LEFT JOIN public.schools sw ON sw.id = rw.school_id
    WHERE m.category = p_category
  ) sub;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'award_type', ta.award_type,
      'player_name', p.name,
      'school_name', s.name,
      'goal_count', (
        SELECT count(*)::integer
        FROM public.match_goals mg
        JOIN public.matches mm ON mm.id = mg.match_id
        WHERE mg.player_id = ta.player_id AND mm.category = p_category
      )
    )
  ), '[]'::jsonb)
  INTO v_awards
  FROM public.tournament_awards ta
  JOIN public.players p ON p.id = ta.player_id
  JOIN public.registrations r ON r.id = ta.registration_id
  JOIN public.schools s ON s.id = r.school_id
  WHERE ta.category = p_category;

  RETURN jsonb_build_object(
    'published', true,
    'category', p_category,
    'tournament_name', v_settings.tournament_name,
    'tournament_year', v_settings.tournament_year,
    'tournament_status', v_settings.tournament_status,
    'matches', v_matches,
    'awards', v_awards
  );
END;
$$;

-- Restrict RPC execute permissions strictly!
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.submit_registration(uuid, public.tournament_category, text, text, boolean, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_registration_full(uuid, text, text, public.registration_status, jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_knockout_bracket(public.tournament_category, jsonb, boolean, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recalculate_match_scores(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_match_goal(uuid, uuid, uuid, smallint, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_match_goal(uuid, uuid, uuid, smallint, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_match_goal(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_match(uuid, smallint, smallint, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.submit_registration(uuid, public.tournament_category, text, text, boolean, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_registration_full(uuid, text, text, public.registration_status, jsonb, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_knockout_bracket(public.tournament_category, jsonb, boolean, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.recalculate_match_scores(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_match_goal(uuid, uuid, uuid, smallint, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_match_goal(uuid, uuid, uuid, smallint, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_match_goal(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_match(uuid, smallint, smallint, uuid) TO service_role;

GRANT EXECUTE ON FUNCTION public.get_public_tournament_summary(public.tournament_category) TO anon, authenticated, service_role;
