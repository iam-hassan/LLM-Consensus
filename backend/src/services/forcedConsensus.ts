import { LLMRawResponse } from "./openRouterService";
import { PBFTState } from "./consensusEngine";
import { LLM_MODELS, PBFT_CONFIG, OPENROUTER_CONFIG } from "../config/models";
import OpenAI from "openai";

// ============================================================
// Forced Consensus Module
// Activates when PBFT cannot converge within normal rounds.
// Uses weighted voting, majority reinforcement, and
// confidence-based synthesis to force convergence.
// ============================================================

export interface ForcedConsensusResult {
  finalAnswer: string;
  consensusScore: number;
  method: string;
  weightedVotes: Record<string, number>;
  participatingModels: string[];
  faultyModels: string[];
}

// Synthesizer model: use the highest reputation model to synthesize
const SYNTHESIS_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

const openRouterClient = new OpenAI({
  baseURL: OPENROUTER_CONFIG.baseUrl,
  apiKey: OPENROUTER_CONFIG.apiKey,
  defaultHeaders: {
    "HTTP-Referer": OPENROUTER_CONFIG.siteUrl,
    "X-Title": OPENROUTER_CONFIG.siteName,
  },
});

// ============================================================
// Compute voting weights per model
// Weight = confidence * reputation * (1 if valid, 0.1 if faulty)
// ============================================================
function computeVotingWeights(
  responses: LLMRawResponse[],
  reputationScores: Record<string, number>,
  faultyModels: string[]
): Record<string, number> {
  const weights: Record<string, number> = {};
  let totalWeight = 0;

  for (const resp of responses) {
    const reputation = reputationScores[resp.modelId] ?? 1.0;
    const isFaulty = faultyModels.includes(resp.modelId);
    const faultyPenalty = isFaulty ? 0.1 : 1.0;
    const weight = resp.confidence * reputation * faultyPenalty;
    weights[resp.modelId] = weight;
    totalWeight += weight;
  }

  // Normalize weights to sum to 1
  if (totalWeight > 0) {
    for (const key of Object.keys(weights)) {
      weights[key] = weights[key] / totalWeight;
    }
  }

  return weights;
}

// ============================================================
// Select majority answer using weighted voting
// ============================================================
function selectMajorityAnswer(
  responses: LLMRawResponse[],
  weights: Record<string, number>
): { answer: string; score: number } {
  // Find the response with highest composite weight
  let bestAnswer = "";
  let bestWeight = 0;

  for (const resp of responses) {
    const w = weights[resp.modelId] || 0;
    if (w > bestWeight && resp.answer.trim().length > 50) {
      bestWeight = w;
      bestAnswer = resp.answer;
    }
  }

  return { answer: bestAnswer, score: bestWeight };
}

// ============================================================
// Synthesize final answer using LLM with all responses as context
// ============================================================
async function synthesizeFinalAnswer(
  userPrompt: string,
  responses: LLMRawResponse[],
  weights: Record<string, number>,
  faultyModels: string[]
): Promise<string> {
  const validResponses = responses.filter(
    (r) => !faultyModels.includes(r.modelId) && r.answer.trim().length > 50
  );

  const responsesContext = validResponses
    .map((r) => {
      const w = weights[r.modelId] || 0;
      return `Model: ${r.displayName} (weight: ${(w * 100).toFixed(1)}%, confidence: ${(r.confidence * 100).toFixed(0)}%)
Answer: ${r.answer}
Reasoning: ${r.reasoning.slice(0, 300)}`;
    })
    .join("\n\n---\n\n");

  const systemPrompt = `You are a consensus synthesizer in a multi-agent AI system.

Multiple AI models have analyzed the same question. Your job is to synthesize their responses into a single, authoritative final answer.

Rules:
- Weight higher-confidence models more heavily
- Resolve contradictions by finding the most evidence-supported position
- Do NOT simply average answers; produce the most accurate synthesis
- Be concise but complete (200-350 words)
- Respond with ONLY the final synthesized answer text, no JSON, no preamble`;

  const userMessage = `Original Question: ${userPrompt}

Model Responses:
${responsesContext}

Synthesize the above into a single authoritative consensus answer.`;

  try {
    const completion = await openRouterClient.chat.completions.create({
      model: SYNTHESIS_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.4,
      max_tokens: 800,
    });

    return completion.choices[0]?.message?.content?.trim() || "";
  } catch (err) {
    // Fallback to majority answer
    return validResponses.sort(
      (a, b) =>
        (weights[b.modelId] || 0) - (weights[a.modelId] || 0)
    )[0]?.answer || "Unable to synthesize consensus";
  }
}

// ============================================================
// Main forced consensus function
// ============================================================
export async function runForcedConsensus(
  userPrompt: string,
  responses: LLMRawResponse[],
  pbftState: PBFTState,
  reputationScores: Record<string, number>,
  roundNumber: number
): Promise<ForcedConsensusResult> {
  const weights = computeVotingWeights(
    responses,
    reputationScores,
    pbftState.faultyNodes
  );

  let method = "weighted_voting";
  let finalAnswer = "";
  let finalScore = pbftState.consensusScore;

  // Strategy 1: If majority agreement exists, use synthesis
  if (pbftState.validNodes.length >= Math.ceil(LLM_MODELS.length / 2)) {
    method = "synthesis_with_weighted_voting";
    finalAnswer = await synthesizeFinalAnswer(
      userPrompt,
      responses,
      weights,
      pbftState.faultyNodes
    );
    // Boost score since synthesis creates definitive answer
    finalScore = Math.max(
      pbftState.consensusScore,
      PBFT_CONFIG.consensusThreshold + 0.05
    );
  } else {
    // Strategy 2: Pure majority dominance
    method = "majority_dominance";
    const { answer } = selectMajorityAnswer(responses, weights);
    finalAnswer = answer;
    finalScore = PBFT_CONFIG.consensusThreshold + 0.01; // force threshold
  }

  // Final safety check: ensure we have an answer
  if (!finalAnswer || finalAnswer.trim().length < 10) {
    const fallback = responses.sort((a, b) => b.confidence - a.confidence)[0];
    finalAnswer = fallback?.answer || "Consensus could not be reached.";
    method = "confidence_fallback";
  }

  return {
    finalAnswer,
    consensusScore: Math.min(1.0, finalScore),
    method,
    weightedVotes: weights,
    participatingModels: responses.map((r) => r.modelId),
    faultyModels: pbftState.faultyNodes,
  };
}

// End of forced consensus module
