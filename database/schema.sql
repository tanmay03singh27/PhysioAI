-- Physio AI database schema (PostgreSQL)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  age INT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY, -- matches the client-side exercise catalog id, e.g. 'knee-extension'
  name TEXT NOT NULL,
  body_area TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  description TEXT,
  target_reps INT NOT NULL DEFAULT 10,
  target_sets INT NOT NULL DEFAULT 3,
  estimated_duration_min INT NOT NULL DEFAULT 5
);

-- A workout session groups one or more exercise sessions performed together
-- (e.g. a single sitting where the patient does several exercises back-to-back).
CREATE TABLE IF NOT EXISTS workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);

-- One completed run of a single exercise (what the Live Exercise screen produces).
CREATE TABLE IF NOT EXISTS exercise_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workout_session_id UUID REFERENCES workout_sessions(id) ON DELETE SET NULL,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  average_form_score NUMERIC(5,2) NOT NULL,
  duration_seconds INT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rep_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES exercise_sessions(id) ON DELETE CASCADE,
  rep_number INT NOT NULL,
  form_score NUMERIC(5,2) NOT NULL,
  violations JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reserved for a future detailed analytics/reporting layer. The MVP keeps
-- rep_records as the source of truth and derives progress dynamically, so
-- this table must not be written until its update contract is implemented.
CREATE TABLE IF NOT EXISTS form_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES exercise_sessions(id) ON DELETE CASCADE,
  range_of_motion NUMERIC(5,2),
  joint_alignment NUMERIC(5,2),
  movement_control NUMERIC(5,2),
  stability NUMERIC(5,2)
);

CREATE TABLE IF NOT EXISTS progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  sessions_completed INT NOT NULL DEFAULT 0,
  total_reps INT NOT NULL DEFAULT 0,
  average_form_score NUMERIC(5,2),
  UNIQUE(user_id, week_start)
);

-- Reserved for a future materialized weekly summary when dashboard queries
-- require pre-aggregation. Current MVP progress is derived from sessions and
-- reps to avoid duplicated, drift-prone metrics.

CREATE TABLE IF NOT EXISTS personalized_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  body_area TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  duration_minutes INT NOT NULL,
  goal TEXT NOT NULL,
  exercise_ids TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keep existing installations compatible with plan create/list/update queries.
ALTER TABLE personalized_plans ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE personalized_plans ADD COLUMN IF NOT EXISTS description TEXT;

CREATE INDEX IF NOT EXISTS idx_exercise_sessions_user ON exercise_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_rep_records_session ON rep_records(session_id);
CREATE INDEX IF NOT EXISTS idx_progress_user_week ON progress(user_id, week_start);
