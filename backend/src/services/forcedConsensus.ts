import { LLMRawResponse } from "./openRouterService";
import { PBFTState } from "./consensusEngine";
import { LLM_MODELS } from "../config/models";

export interface ForcedConsensusResult {
  finalAnswer: string;
  consensusScore: number;
  weightedVotes: Record<string, number>;
  faultyModels: string[];
}

export async function runForcedConsensus(
  userPrompt: string,
  currentResponses: LLMRawResponse[],
  finalPBFTState: PBFTState,
  reputationScores: Record<string, number>,
  roundsCompleted: number
): Promise<ForcedConsensusResult> {
  console.log("[Forced Consensus] Synthesizing final answer from weighted votes");

  // Calculate weighted votes for valid models
  const weightedVotes: Record<string, number> = {};
  let totalValidWeight = 0;

  for (const resp of currentResponses) {
    if (finalPBFTState.faultyNodes.includes(resp.modelId)) {
      weightedVotes[resp.modelId] = 0;
      continue;
    }
    const reputation = reputationScores[resp.modelId] || 1.0;
    const weight = resp.confidence * reputation;
    weightedVotes[resp.modelId] = weight;
    totalValidWeight += weight;
  }

  // Normalize weights
  if (totalValidWeight > 0) {
    for (const modelId in weightedVotes) {
      weightedVotes[modelId] = weightedVotes[modelId] / totalValidWeight;
    }
  }

  // Find the model with the highest weight
  const validResponses = currentResponses.filter(r => !finalPBFTState.faultyNodes.includes(r.modelId));
  const sortedResponses = validResponses.sort((a, b) => (weightedVotes[b.modelId] || 0) - (weightedVotes[a.modelId] || 0));

  // The final answer is primarily derived from the highest weighted valid response,
  // appended with a forced consensus notice.
  const topResponse = sortedResponses[0];
  const finalAnswer = topResponse 
    ? `[FORCED CONSENSUS SYNTHESIS (Threshold not met naturally)]\n\n${topResponse.answer}`
    : "Error: No valid models remaining to synthesize a forced consensus.";

  return {
    finalAnswer,
    consensusScore: finalPBFTState.consensusScore,
    weightedVotes,
    faultyModels: finalPBFTState.faultyNodes,
  };
}
