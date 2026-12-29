-- ============================================================================
-- Sanskrit Football Tournament Management System
-- Migration 0001: Initial Normalized Schema, Constraints, Indexes & Triggers
-- ============================================================================

-- Enums
DO $$ BEGIN
  CREATE TYPE public.tournament_category AS ENUM ('UP', 'HS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.registration_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.player_type AS ENUM ('starting', 'substitute');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.admin_role AS ENUM ('super_admin', 'admin', 'scorekeeper');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.match_status AS ENUM ('scheduled', 'live', 'paused', 'completed', 'bye');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.match_stage AS ENUM ('knockout', 'final', 'third_place');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.award_type AS ENUM ('top_scorer', 'best_player', 'best_goalkeeper');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tournament_status AS ENUM ('upcoming', 'registration', 'live', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Atomic registration number sequences
CREATE SEQUENCE IF NOT EXISTS public.seq_reg_up START 1 INCREMENT 1;
CREATE SEQUENCE IF NOT EXISTS public.seq_reg_hs START 1 INCREMENT 1;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. schools
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 160),
  category public.tournament_category NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_schools_name_category UNIQUE (name, category),
  CONSTRAINT uq_schools_id_category UNIQUE (id, category)
);

CREATE INDEX IF NOT EXISTS idx_schools_category_active
  ON public.schools (category, is_active, name);

DROP TRIGGER IF EXISTS trg_schools_updated_at ON public.schools;
CREATE TRIGGER trg_schools_updated_at
  BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. registrations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number text NOT NULL UNIQUE,
  school_id uuid NOT NULL,
  category public.tournament_category NOT NULL,
  escorting_teacher_name text NOT NULL CHECK (char_length(btrim(escorting_teacher_name)) BETWEEN 2 AND 120),
  escorting_teacher_phone text NOT NULL CHECK (escorting_teacher_phone ~ '^[0-9]{10,12}$'),
  status public.registration_status NOT NULL DEFAULT 'pending',
  terms_accepted boolean NOT NULL CHECK (terms_accepted = true),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_registrations_school_category
    FOREIGN KEY (school_id, category)
    REFERENCES public.schools (id, category)
    ON DELETE RESTRICT,
  CONSTRAINT uq_registrations_id_category UNIQUE (id, category)
);

-- Allow re-registration only if the previous submission was rejected
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_reg_school_cat
  ON public.registrations (school_id, category)
  WHERE status <> 'rejected';

CREATE INDEX IF NOT EXISTS idx_registrations_category_status_submitted
  ON public.registrations (category, status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_registrations_school_id
  ON public.registrations (school_id);

DROP TRIGGER IF EXISTS trg_registrations_updated_at ON public.registrations;
CREATE TRIGGER trg_registrations_updated_at
  BEFORE UPDATE ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. players
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES public.registrations (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  class smallint NOT NULL CHECK (class BETWEEN 5 AND 10),
  division text NOT NULL CHECK (char_length(btrim(division)) BETWEEN 1 AND 20),
  register_number text NOT NULL CHECK (char_length(btrim(register_number)) BETWEEN 1 AND 40),
  player_type public.player_type NOT NULL,
  shirt_order smallint NOT NULL DEFAULT 0 CHECK (shirt_order BETWEEN 0 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_players_id_registration UNIQUE (id, registration_id)
);

-- Case-insensitive trimmed uniqueness per team
CREATE UNIQUE INDEX IF NOT EXISTS uniq_player_reg_num_per_team
  ON public.players (registration_id, lower(btrim(register_number)));

CREATE INDEX IF NOT EXISTS idx_players_registration_type
  ON public.players (registration_id, player_type, shirt_order);

DROP TRIGGER IF EXISTS trg_players_updated_at ON public.players;
CREATE TRIGGER trg_players_updated_at
  BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Validate player class matches registration category and squad limits
CREATE OR REPLACE FUNCTION public.validate_player_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_category public.tournament_category;
  v_starting_count integer;
  v_sub_count integer;
  v_total_count integer;
BEGIN
  SELECT category INTO v_category
  FROM public.registrations
  WHERE id = NEW.registration_id
  FOR UPDATE;

  IF v_category IS NULL THEN
    RAISE EXCEPTION 'Invalid registration_id %', NEW.registration_id;
  END IF;

  IF v_category = 'UP' AND NEW.class NOT IN (5, 6, 7) THEN
    RAISE EXCEPTION 'Upper Primary players must be in class 5, 6, or 7 (got %)', NEW.class;
  END IF;

  IF v_category = 'HS' AND NEW.class NOT IN (8, 9, 10) THEN
    RAISE EXCEPTION 'High School players must be in class 8, 9, or 10 (got %)', NEW.class;
  END IF;

  IF current_setting('app.updating_squad', true) <> 'on' THEN
    SELECT
      count(*) FILTER (WHERE player_type = 'starting'),
      count(*) FILTER (WHERE player_type = 'substitute'),
      count(*)
    INTO v_starting_count, v_sub_count, v_total_count
    FROM public.players
    WHERE registration_id = NEW.registration_id
      AND (TG_OP = 'INSERT' OR id <> NEW.id);

    IF NEW.player_type = 'starting' AND v_starting_count >= 9 THEN
      RAISE EXCEPTION 'A team cannot have more than 9 starting players';
    END IF;

    IF NEW.player_type = 'substitute' AND v_sub_count >= 6 THEN
      RAISE EXCEPTION 'A team cannot have more than 6 substitute players';
    END IF;

    IF v_total_count >= 15 THEN
      RAISE EXCEPTION 'A team cannot have more than 15 players total';
    END IF;
  END IF;

  NEW.name := btrim(NEW.name);
  NEW.division := upper(btrim(NEW.division));
  NEW.register_number := btrim(NEW.register_number);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_player_integrity ON public.players;
CREATE TRIGGER trg_validate_player_integrity
  BEFORE INSERT OR UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.validate_player_integrity();

-- ----------------------------------------------------------------------------
-- 4. admin_users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  role public.admin_role NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. matches
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category public.tournament_category NOT NULL,
  round_number smallint NOT NULL CHECK (round_number >= 1),
  round_label text NOT NULL,
  match_number smallint NOT NULL CHECK (match_number >= 1),
  bracket_position smallint NOT NULL CHECK (bracket_position >= 1),
  match_stage public.match_stage NOT NULL DEFAULT 'knockout',
  team_a_registration_id uuid REFERENCES public.registrations (id) ON DELETE RESTRICT,
  team_b_registration_id uuid REFERENCES public.registrations (id) ON DELETE RESTRICT,
  team_a_score smallint NOT NULL DEFAULT 0 CHECK (team_a_score >= 0),
  team_b_score smallint NOT NULL DEFAULT 0 CHECK (team_b_score >= 0),
  team_a_penalties smallint CHECK (team_a_penalties >= 0),
  team_b_penalties smallint CHECK (team_b_penalties >= 0),
  status public.match_status NOT NULL DEFAULT 'scheduled',
  winner_registration_id uuid REFERENCES public.registrations (id) ON DELETE RESTRICT,
  next_match_id uuid REFERENCES public.matches (id) ON DELETE SET NULL,
  next_match_slot text CHECK (next_match_slot IN ('a', 'b')),
  loser_next_match_id uuid REFERENCES public.matches (id) ON DELETE SET NULL,
  loser_next_match_slot text CHECK (loser_next_match_slot IN ('a', 'b')),
  manual_score_override boolean NOT NULL DEFAULT false,
  scheduled_at timestamptz,
  started_at timestamptz,
  paused_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_match_slot UNIQUE (category, match_stage, round_number, match_number),
  CONSTRAINT chk_distinct_teams CHECK (
    team_a_registration_id IS NULL
    OR team_b_registration_id IS NULL
    OR team_a_registration_id <> team_b_registration_id
  ),
  CONSTRAINT chk_valid_winner CHECK (
    winner_registration_id IS NULL
    OR winner_registration_id = team_a_registration_id
    OR winner_registration_id = team_b_registration_id
  ),
  CONSTRAINT chk_penalty_pair CHECK (
    (team_a_penalties IS NULL) = (team_b_penalties IS NULL)
  ),
  CONSTRAINT chk_next_match_pair CHECK (
    (next_match_id IS NULL) = (next_match_slot IS NULL)
  ),
  CONSTRAINT chk_loser_next_match_pair CHECK (
    (loser_next_match_id IS NULL) = (loser_next_match_slot IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_matches_category_round_pos
  ON public.matches (category, round_number, bracket_position);

CREATE INDEX IF NOT EXISTS idx_matches_status
  ON public.matches (status, category);

DROP TRIGGER IF EXISTS trg_matches_updated_at ON public.matches;
CREATE TRIGGER trg_matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ensure participating teams belong to the match category
CREATE OR REPLACE FUNCTION public.validate_match_team_categories()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_cat public.tournament_category;
BEGIN
  IF NEW.team_a_registration_id IS NOT NULL THEN
    SELECT category INTO v_cat FROM public.registrations WHERE id = NEW.team_a_registration_id;
    IF v_cat IS DISTINCT FROM NEW.category THEN
      RAISE EXCEPTION 'Team A does not belong to category %', NEW.category;
    END IF;
  END IF;

  IF NEW.team_b_registration_id IS NOT NULL THEN
    SELECT category INTO v_cat FROM public.registrations WHERE id = NEW.team_b_registration_id;
    IF v_cat IS DISTINCT FROM NEW.category THEN
      RAISE EXCEPTION 'Team B does not belong to category %', NEW.category;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_match_team_categories ON public.matches;
CREATE TRIGGER trg_validate_match_team_categories
  BEFORE INSERT OR UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.validate_match_team_categories();

-- ----------------------------------------------------------------------------
-- 6. match_goals
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.match_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches (id) ON DELETE CASCADE,
  registration_id uuid NOT NULL REFERENCES public.registrations (id) ON DELETE RESTRICT,
  player_id uuid NOT NULL,
  goal_minute smallint NOT NULL CHECK (goal_minute BETWEEN 0 AND 150),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_goal_player_belongs_to_reg
    FOREIGN KEY (player_id, registration_id)
    REFERENCES public.players (id, registration_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_match_goals_match_id
  ON public.match_goals (match_id, goal_minute, created_at);

CREATE INDEX IF NOT EXISTS idx_match_goals_player_id
  ON public.match_goals (player_id);

DROP TRIGGER IF EXISTS trg_match_goals_updated_at ON public.match_goals;
CREATE TRIGGER trg_match_goals_updated_at
  BEFORE UPDATE ON public.match_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Verify scoring team actually participates in the referenced match
CREATE OR REPLACE FUNCTION public.validate_goal_team_in_match()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_team_a uuid;
  v_team_b uuid;
BEGIN
  SELECT team_a_registration_id, team_b_registration_id
  INTO v_team_a, v_team_b
  FROM public.matches
  WHERE id = NEW.match_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match % does not exist', NEW.match_id;
  END IF;

  IF NEW.registration_id IS DISTINCT FROM v_team_a
     AND NEW.registration_id IS DISTINCT FROM v_team_b THEN
    RAISE EXCEPTION 'Scoring team does not participate in this match';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_goal_team_in_match ON public.match_goals;
CREATE TRIGGER trg_validate_goal_team_in_match
  BEFORE INSERT OR UPDATE ON public.match_goals
  FOR EACH ROW EXECUTE FUNCTION public.validate_goal_team_in_match();

-- ----------------------------------------------------------------------------
-- 7. tournament_awards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournament_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category public.tournament_category NOT NULL,
  award_type public.award_type NOT NULL,
  registration_id uuid NOT NULL,
  player_id uuid NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_award_category_type UNIQUE (category, award_type),
  CONSTRAINT fk_award_reg_cat
    FOREIGN KEY (registration_id, category)
    REFERENCES public.registrations (id, category)
    ON DELETE RESTRICT,
  CONSTRAINT fk_award_player_belongs_to_reg
    FOREIGN KEY (player_id, registration_id)
    REFERENCES public.players (id, registration_id)
    ON DELETE RESTRICT
);

DROP TRIGGER IF EXISTS trg_tournament_awards_updated_at ON public.tournament_awards;
CREATE TRIGGER trg_tournament_awards_updated_at
  BEFORE UPDATE ON public.tournament_awards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. tournament_settings (Singleton row id = 1)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournament_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tournament_name text NOT NULL DEFAULT 'Sanskrit Football Tournament',
  tournament_year smallint NOT NULL DEFAULT 2026,
  registration_open boolean NOT NULL DEFAULT true,
  tournament_status public.tournament_status NOT NULL DEFAULT 'registration',
  up_results_published boolean NOT NULL DEFAULT false,
  hs_results_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_tournament_settings_updated_at ON public.tournament_settings;
CREATE TRIGGER trg_tournament_settings_updated_at
  BEFORE UPDATE ON public.tournament_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. audit_logs (Append-only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES public.admin_users (id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- 10. rate_limits (Serverless distributed rate limiting, service role only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key text PRIMARY KEY,
  hit_count integer NOT NULL CHECK (hit_count >= 1),
  window_started_at timestamptz NOT NULL
);
