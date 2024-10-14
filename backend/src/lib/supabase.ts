import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables."
  );
}

// Service role client: bypasses RLS. Only used server-side.
export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// ============================================================
// Type definitions matching the database schema
// ============================================================

export interface Session {
  id: string;
  user_prompt: string;
  status: "pending" | "processing" | "completed" | "failed";
  created_at: string;
  updated_at: string;
}

export interface Round {
  id: string;
  session_id: string;
  round_number: number;
  consensus_score: number;
  phase_status: "pre_prepare" | "prepare" | "commit" | "finalized";
  created_at: string;
}

export interface ModelResponse {
  id: string;
  round_id: string;
  model_id: string;
  model_display_name: string;
  answer: string;
  reasoning: string;
  confidence: number;
  is_hallucinating: boolean;
  hallucination_details: string | null;
  reputation_score: number;
  processing_time_ms: number;
  created_at: string;
}

export interface Critique {
  id: string;
  round_id: string;
  source_model_id: string;
  target_model_id: string;
  critique: string;
  agreement_score: number;
  contradictions: string[];
  created_at: string;
}

export interface ConsensusRecord {
  id: string;
  session_id: string;
  final_answer: string;
  consensus_score: number;
  rounds_completed: number;
  participating_models: string[];
  faulty_models: string[];
  weighted_votes: Record<string, number>;
  blockchain_tx_hash: string | null;
  blockchain_consensus_id: number | null;
  prompt_hash: string | null;
  answer_hash: string | null;
  block_number: number | null;
  gas_used: string | null;
  created_at: string;
}
