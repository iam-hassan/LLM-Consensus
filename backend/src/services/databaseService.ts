import { supabase } from "../lib/supabase";
import { Session, Round, ModelResponse, Critique, ConsensusRecord } from "../lib/supabase";

// Re-export supabase for direct access in other modules
export { supabase };

// ============================================================
// Database service: all Supabase interactions
// ============================================================

// ============================================================
// Sessions
// ============================================================
export async function createSession(userPrompt: string): Promise<Session> {
  const { data, error } = await supabase
    .from("sessions")
    .insert({ user_prompt: userPrompt, status: "pending" })
    .select()
    .single();

  if (error) throw new Error(`Failed to create session: ${error.message}`);
  return data;
}

export async function updateSessionStatus(
  sessionId: string,
  status: Session["status"]
): Promise<void> {
  const { error } = await supabase
    .from("sessions")
    .update({ status })
    .eq("id", sessionId);

  if (error) throw new Error(`Failed to update session status: ${error.message}`);
}

export async function getSession(sessionId: string): Promise<Session | null> {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (error) return null;
  return data;
}

export async function listSessions(limit = 20): Promise<Session[]> {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to list sessions: ${error.message}`);
  return data || [];
}

// ============================================================
// Rounds
// ============================================================
export async function createRound(
  sessionId: string,
  roundNumber: number
): Promise<Round> {
  const { data, error } = await supabase
    .from("rounds")
    .insert({
      session_id: sessionId,
      round_number: roundNumber,
      phase_status: "pre_prepare",
      consensus_score: 0,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create round: ${error.message}`);
  return data;
}

export async function updateRound(
  roundId: string,
  updates: Partial<Pick<Round, "consensus_score" | "phase_status">>
): Promise<void> {
  const { error } = await supabase
    .from("rounds")
    .update(updates)
    .eq("id", roundId);

  if (error) throw new Error(`Failed to update round: ${error.message}`);
}

export async function getRoundsForSession(sessionId: string): Promise<Round[]> {
  const { data, error } = await supabase
    .from("rounds")
    .select("*")
    .eq("session_id", sessionId)
    .order("round_number", { ascending: true });

  if (error) throw new Error(`Failed to get rounds: ${error.message}`);
  return data || [];
}

// ============================================================
// Model Responses
// ============================================================
export async function createModelResponse(
  roundId: string,
  response: {
    modelId: string;
    modelDisplayName: string;
    answer: string;
    reasoning: string;
    confidence: number;
    isHallucinating: boolean;
    hallucinationDetails?: string;
    reputationScore: number;
    processingTimeMs: number;
  }
): Promise<ModelResponse> {
  const { data, error } = await supabase
    .from("model_responses")
    .insert({
      round_id: roundId,
      model_id: response.modelId,
      model_display_name: response.modelDisplayName,
      answer: response.answer,
      reasoning: response.reasoning,
      confidence: response.confidence,
      is_hallucinating: response.isHallucinating,
      hallucination_details: response.hallucinationDetails || null,
      reputation_score: response.reputationScore,
      processing_time_ms: response.processingTimeMs,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create model response: ${error.message}`);
  return data;
}

export async function getResponsesForRound(
  roundId: string
): Promise<ModelResponse[]> {
  const { data, error } = await supabase
    .from("model_responses")
    .select("*")
    .eq("round_id", roundId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Failed to get responses: ${error.message}`);
  return data || [];
}

// ============================================================
// Critiques
// ============================================================
export async function createCritique(
  roundId: string,
  critique: {
    sourceModelId: string;
    targetModelId: string;
    critique: string;
    agreementScore: number;
    contradictions: string[];
  }
): Promise<Critique> {
  const { data, error } = await supabase
    .from("critiques")
    .insert({
      round_id: roundId,
      source_model_id: critique.sourceModelId,
      target_model_id: critique.targetModelId,
      critique: critique.critique,
      agreement_score: critique.agreementScore,
      contradictions: critique.contradictions,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create critique: ${error.message}`);
  return data;
}

export async function getCritiquesForRound(
  roundId: string
): Promise<Critique[]> {
  const { data, error } = await supabase
    .from("critiques")
    .select("*")
    .eq("round_id", roundId);

  if (error) throw new Error(`Failed to get critiques: ${error.message}`);
  return data || [];
}

// ============================================================
// Consensus Records
// ============================================================
export async function createConsensusRecord(record: {
  sessionId: string;
  finalAnswer: string;
  consensusScore: number;
  roundsCompleted: number;
  participatingModels: string[];
  faultyModels: string[];
  weightedVotes: Record<string, number>;
  blockchainTxHash?: string;
  blockchainConsensusId?: number;
  promptHash?: string;
  answerHash?: string;
  blockNumber?: number;
  gasUsed?: string;
}): Promise<ConsensusRecord> {
  const { data, error } = await supabase
    .from("consensus_records")
    .insert({
      session_id: record.sessionId,
      final_answer: record.finalAnswer,
      consensus_score: record.consensusScore,
      rounds_completed: record.roundsCompleted,
      participating_models: record.participatingModels,
      faulty_models: record.faultyModels,
      weighted_votes: record.weightedVotes,
      blockchain_tx_hash: record.blockchainTxHash || null,
      blockchain_consensus_id: record.blockchainConsensusId || null,
      prompt_hash: record.promptHash || null,
      answer_hash: record.answerHash || null,
      block_number: record.blockNumber || null,
      gas_used: record.gasUsed || null,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create consensus record: ${error.message}`);
  return data;
}

export async function getConsensusForSession(
  sessionId: string
): Promise<ConsensusRecord | null> {
  const { data, error } = await supabase
    .from("consensus_records")
    .select("*")
    .eq("session_id", sessionId)
    .single();

  if (error) return null;
  return data;
}

// ============================================================
// Full session detail query (all related data)
// ============================================================
export async function getFullSessionDetail(sessionId: string) {
  const [session, rounds, consensus] = await Promise.all([
    getSession(sessionId),
    getRoundsForSession(sessionId),
    getConsensusForSession(sessionId),
  ]);

  if (!session) return null;

  // Get responses and critiques for each round in parallel
  const roundDetails = await Promise.all(
    rounds.map(async (round) => {
      const [responses, critiques] = await Promise.all([
        getResponsesForRound(round.id),
        getCritiquesForRound(round.id),
      ]);
      return { ...round, responses, critiques };
    })
  );

  return { session, rounds: roundDetails, consensus };
}
