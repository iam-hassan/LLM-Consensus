-- ============================================================
-- LLM Consensus Chain - Supabase SQL Migration
-- Run this entire script in your Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLE: sessions
-- Top level context for each user submitted prompt
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_prompt  TEXT        NOT NULL,
  status       TEXT        NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: rounds
-- Each deliberation round within a session
-- ============================================================
CREATE TABLE IF NOT EXISTS rounds (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id      UUID        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  round_number    INTEGER     NOT NULL,
  consensus_score FLOAT       NOT NULL DEFAULT 0,
  phase_status    TEXT        NOT NULL DEFAULT 'pre_prepare'
                              CHECK (phase_status IN ('pre_prepare','prepare','commit','finalized')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: model_responses
-- Individual LLM responses per round
-- ============================================================
CREATE TABLE IF NOT EXISTS model_responses (
  id                   UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  round_id             UUID        NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  model_id             TEXT        NOT NULL,
  model_display_name   TEXT        NOT NULL,
  answer               TEXT        NOT NULL,
  reasoning            TEXT        NOT NULL,
  confidence           FLOAT       NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  is_hallucinating     BOOLEAN     NOT NULL DEFAULT FALSE,
  hallucination_details TEXT,
  reputation_score     FLOAT       NOT NULL DEFAULT 1.0,
  processing_time_ms   INTEGER     NOT NULL DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: critiques
-- One model critiquing another within a round
-- ============================================================
CREATE TABLE IF NOT EXISTS critiques (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  round_id        UUID        NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  source_model_id TEXT        NOT NULL,
  target_model_id TEXT        NOT NULL,
  critique        TEXT        NOT NULL,
  agreement_score FLOAT       NOT NULL DEFAULT 0 CHECK (agreement_score >= 0 AND agreement_score <= 1),
  contradictions  TEXT[]      NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE: consensus_records
-- Finalized consensus results with blockchain proofs
-- ============================================================
CREATE TABLE IF NOT EXISTS consensus_records (
  id                    UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id            UUID        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  final_answer          TEXT        NOT NULL,
  consensus_score       FLOAT       NOT NULL,
  rounds_completed      INTEGER     NOT NULL,
  participating_models  TEXT[]      NOT NULL DEFAULT '{}',
  faulty_models         TEXT[]      NOT NULL DEFAULT '{}',
  weighted_votes        JSONB       NOT NULL DEFAULT '{}',
  blockchain_tx_hash    TEXT,
  blockchain_consensus_id INTEGER,
  prompt_hash           TEXT,
  answer_hash           TEXT,
  block_number          INTEGER,
  gas_used              TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES for performance
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_rounds_session     ON rounds(session_id);
CREATE INDEX IF NOT EXISTS idx_responses_round    ON model_responses(round_id);
CREATE INDEX IF NOT EXISTS idx_critiques_round    ON critiques(round_id);
CREATE INDEX IF NOT EXISTS idx_consensus_session  ON consensus_records(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status    ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_created   ON sessions(created_at DESC);

-- ============================================================
-- FUNCTION: auto-update updated_at on sessions
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sessions_updated_at
  BEFORE UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY (optional, enable if using Supabase Auth)
-- ============================================================
ALTER TABLE sessions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE rounds           ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_responses  ENABLE ROW LEVEL SECURITY;
ALTER TABLE critiques        ENABLE ROW LEVEL SECURITY;
ALTER TABLE consensus_records ENABLE ROW LEVEL SECURITY;

-- Allow all operations from service_role (backend uses service role key)
CREATE POLICY "service_role_full_access_sessions"
  ON sessions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "service_role_full_access_rounds"
  ON rounds FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "service_role_full_access_responses"
  ON model_responses FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "service_role_full_access_critiques"
  ON critiques FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "service_role_full_access_consensus"
  ON consensus_records FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Allow anonymous read for frontend public queries
CREATE POLICY "anon_read_sessions"
  ON sessions FOR SELECT TO anon USING (true);

CREATE POLICY "anon_read_rounds"
  ON rounds FOR SELECT TO anon USING (true);

CREATE POLICY "anon_read_responses"
  ON model_responses FOR SELECT TO anon USING (true);

CREATE POLICY "anon_read_critiques"
  ON critiques FOR SELECT TO anon USING (true);

CREATE POLICY "anon_read_consensus"
  ON consensus_records FOR SELECT TO anon USING (true);
