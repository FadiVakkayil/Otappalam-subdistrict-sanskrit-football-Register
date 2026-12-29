-- ============================================================================
-- Sanskrit Football Tournament Management System
-- Migration 0003: Default Tournament Settings & Exact School Lists
-- ============================================================================

INSERT INTO public.tournament_settings (
  id,
  tournament_name,
  tournament_year,
  registration_open,
  tournament_status,
  up_results_published,
  hs_results_published
)
VALUES (
  1,
  'Sanskrit Football Tournament',
  2026,
  true,
  'registration',
  false,
  false
)
ON CONFLICT (id) DO NOTHING;

-- Upper Primary Section (23 schools — exact names preserved)
INSERT INTO public.schools (name, category, is_active) VALUES
  ('A. U. P. S. MANISSERY', 'UP', true),
  ('A. U. P. S. PALAKKODE', 'UP', true),
  ('G. H. S. S. Kadambur', 'UP', true),
  ('T. R. K. H. S.S.Vaniyamkulam', 'UP', true),
  ('A. U. P. S. CHERUMUNDASSERY', 'UP', true),
  ('A. U. P. S. PANAMANNA', 'UP', true),
  ('S. S. O. H. S. Lakkidi', 'UP', true),
  ('A. U. P. S. MANNANNUR', 'UP', true),
  ('L. S. N. G. H. S. S. Ottapalam', 'UP', true),
  ('A. U. P. S. VARODE', 'UP', true),
  ('H. S. Ananganadi', 'UP', true),
  ('A. M. U. P. S. CHUNANGAD', 'UP', true),
  ('B. E. M. U. P. S THRIKKDERI', 'UP', true),
  ('N. V. A. U. P. S. PANAMANNA SOUTH', 'UP', true),
  ('K. M. S. B. S. LAKKIDI', 'UP', true),
  ('A. S. B. S. PERUR', 'UP', true),
  ('M. S. V. M. U. P. S. CHUNANGAD', 'UP', true),
  ('A. V. M. H. S. Chunangad', 'UP', true),
  ('V. K. M. U. P. S. VENGASSERI', 'UP', true),
  ('S. B. S. MEETNA', 'UP', true),
  ('GHS Akalur', 'UP', true),
  ('N. S. S. K. P. T. H.S.Ottapalam', 'UP', true),
  ('A. U. P. S. KANNIAMPURAM', 'UP', true)
ON CONFLICT (name, category) DO NOTHING;

-- High School Section (10 schools — exact names preserved)
INSERT INTO public.schools (name, category, is_active) VALUES
  ('P. T. M. H. S. Thrikkadeeri', 'HS', true),
  ('S. S. O. H. S. Lakkidi', 'HS', true),
  ('G. H. S. S. Kadambur', 'HS', true),
  ('T. R. K. H. S.S.Vaniyamkulam', 'HS', true),
  ('L. S. N. G. H. S. S. Ottapalam', 'HS', true),
  ('H. S. Ananganadi', 'HS', true),
  ('A. V. M. H. S. Chunangad', 'HS', true),
  ('K. P. S. M. M. V. H. S. S.Varode', 'HS', true),
  ('N. S. S. K. P. T. H.S.Ottapalam', 'HS', true),
  ('GHS Akalur', 'HS', true)
ON CONFLICT (name, category) DO NOTHING;
