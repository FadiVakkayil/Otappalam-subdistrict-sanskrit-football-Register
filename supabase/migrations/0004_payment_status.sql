-- ============================================================================
-- Sanskrit Football Tournament Management System
-- Migration 0004: Team Registration Payment Tracking (Additive & Idempotent)
-- ============================================================================

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid';

DO $$ BEGIN
  ALTER TABLE public.registrations
    ADD CONSTRAINT chk_registrations_payment_status
    CHECK (payment_status IN ('paid', 'unpaid'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_registrations_payment_status
  ON public.registrations (payment_status, category);
