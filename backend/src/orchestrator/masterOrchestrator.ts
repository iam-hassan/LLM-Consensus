import { LLMRawResponse, queryAllModels, runCritiqueRound, runRevisionRound, CritiqueResult, RevisionResult } from "../services/openRouterService";
import { runPBFTPhase, updateReputationScores, PBFTState } from "../services/consensusEngine";
import { runForcedConsensus } from "../services/forcedConsensus";
import { submitConsensusToBlockchain } from "../services/blockchainService";
import { LLM_MODELS, PBFT_CONFIG } from "../config/models";
import { broadcastToSession } from "../services/wsService";
import * as db from "../services/databaseService";

// ============================================================
// Master Orchestrator
// Controls the full consensus pipeline from prompt to blockchain
// ============================================================

export interface OrchestrationResult {
  sessionId: string;
  finalAnswer: string;
  consensusScore: number;
  roundsCompleted: number;
  participatingModels: string[];
  faultyModels: string[];
  weightedVotes: Record<string, number>;
  blockchainResult: {
    txHash?: string;
    blockNumber?: number;
    gasUsed?: string;
    consensusId?: number;
    success: boolean;
    error?: string;
  };
  similarityMatrix: Record<string, Record<string, number>>;
  hallucinationDetails: Array<{
    modelId: string;
    isHallucinating: boolean;
    severity: string;
    details: string;
    score: number;
  }>;
  roundHistory: Array<{
    roundNumber: number;
    consensusScore: number;
    phase: string;
    faultyCount: number;
  }>;
}

export async function orchestrateConsensus(
  userPrompt: string,
  sessionId: string
): Promise<OrchestrationResult> {
  console.log(`[Orchestrator] Starting consensus for session ${sessionId}`);

  // Update session to processing
  await db.updateSessionStatus(sessionId, "processing");

  // Track reputation scores across rounds
  let reputationScores: Record<string, number> = {};
  for (const model of LLM_MODELS) {
    reputationScores[model.id] = model.baseReputationScore;
  }

  let currentResponses: LLMRawResponse[] = [];
  let finalPBFTState: PBFTState | null = null;
  const roundHistory: OrchestrationResult["roundHistory"] = [];
  let roundsCompleted = 0;
  let priorCritiqueResults: CritiqueResult[] = [];
  let priorRevisions: RevisionResult[] = [];

  // Track best round for forced consensus fallback
  let bestRoundScore = 0;
  let bestRoundNumber = 0;
  let bestRoundTopAnswer = "";
  let bestRoundMiddleGrounds: string[] = [];

  // ============================================================
  // STEP 1 & 2: PRE-PREPARE PHASE
  // Send prompt to all 7 models simultaneously
  // ============================================================
  broadcastToSession(sessionId, {
    type: "pbft_phase_change",
    sessionId,
    payload: {
      phase: "pre_prepare",
      message: "Sending prompt to all 7 LLM validators simultaneously...",
    },
  });

  const round1 = await db.createRound(sessionId, 1);

  currentResponses = await queryAllModels(userPrompt, (modelId, response) => {
    broadcastToSession(sessionId, {
      type: "model_response",
      sessionId,
      payload: {
        roundId: round1.id,
        roundNumber: 1,
        modelId,
        displayName: response.displayName,
        answer: response.answer,
        reasoning: response.reasoning,
        confidence: response.confidence,
        processingTimeMs: response.processingTimeMs,
        error: response.error,
      },
    });
  });

  // ============================================================
  // MAIN CONSENSUS LOOP
  // ============================================================
  for (let roundNum = 1; roundNum <= PBFT_CONFIG.maxRounds; roundNum++) {
    roundsCompleted = roundNum;
    console.log(`[Orchestrator] Round ${roundNum} - PBFT Analysis`);

    const roundRecord = roundNum === 1
      ? round1
      : await db.createRound(sessionId, roundNum);

    // Save model responses to DB (round 1 only)
    if (roundNum === 1) {
      for (const resp of currentResponses) {
        await db.createModelResponse(roundRecord.id, {
          modelId: resp.modelId,
          modelDisplayName: resp.displayName,
          answer: resp.answer,
          reasoning: resp.reasoning,
          confidence: resp.confidence,
          isHallucinating: false,
          reputationScore: reputationScores[resp.modelId] || 1.0,
          processingTimeMs: resp.processingTimeMs,
        });
      }
    }

    // PREPARE PHASE: Run critiques in parallel
    broadcastToSession(sessionId, {
      type: "pbft_phase_change",
      sessionId,
      payload: {
        phase: "prepare",
        round: roundNum,
        message: `Round ${roundNum}: Models critiquing each other...`,
      },
    });

    let critiqueResults: CritiqueResult[] = [];
    if (roundNum > 1 || currentResponses.length > 0) {
      critiqueResults = await runCritiqueRound(
        userPrompt,
        currentResponses,
        (modelId, result) => {
          broadcastToSession(sessionId, {
            type: "critique_result",
            sessionId,
            payload: {
              roundId: roundRecord.id,
              roundNumber: roundNum,
              sourceModelId: modelId,
              critiques: result.critiques,
              revisedConfidence: result.revisedConfidence,
            },
          });
        }
      );

      // Save critiques to DB
      for (const critiqueResult of critiqueResults) {
        for (const c of critiqueResult.critiques) {
          const targetModel = LLM_MODELS.find(
            (m) => m.displayName === c.targetModel
          );
          if (targetModel) {
            await db.createCritique(roundRecord.id, {
              sourceModelId: critiqueResult.sourceModelId,
              targetModelId: targetModel.id,
              critique: c.critique,
              agreementScore: c.agreementScore,
              contradictions: c.contradictions,
            });
          }
        }
      }
      priorCritiqueResults = critiqueResults;
    }

    // DELIBERATION PHASE: Models revise their answers based on critiques
    if (roundNum < PBFT_CONFIG.forcedConsensusRound) {
      broadcastToSession(sessionId, {
        type: "pbft_phase_change",
        sessionId,
        payload: {
          phase: "prepare",
          round: roundNum,
          message: `Round ${roundNum}: Models revising answers based on feedback...`,
        },
      });

      // Extract suggested middle grounds from all critiques
      const middleGrounds: string[] = [];
      for (const cr of critiqueResults) {
        for (const c of cr.critiques) {
          if (c.suggestedMiddleGround && c.suggestedMiddleGround.trim().length > 0) {
            middleGrounds.push(c.suggestedMiddleGround);
          }
        }
      }

      const revisionResults = await runRevisionRound(
        userPrompt,
        currentResponses,
        critiqueResults,
        middleGrounds,
        (modelId, result) => {
          broadcastToSession(sessionId, {
            type: "model_revision",
            sessionId,
            payload: {
              roundId: roundRecord.id,
              roundNumber: roundNum,
              modelId,
              revisedAnswer: result.revisedAnswer.slice(0, 200),
              revisedConfidence: result.revisedConfidence,
            },
          });
        }
      );

      // Update currentResponses with revised answers for PBFT scoring
      for (const rev of revisionResults) {
        const resp = currentResponses.find((r) => r.modelId === rev.modelId);
        if (resp) {
          resp.answer = rev.revisedAnswer;
          resp.reasoning = rev.revisedReasoning;
          resp.confidence = rev.revisedConfidence;
        }
      }
      priorRevisions = revisionResults;
    }

    // COMMIT PHASE: Run PBFT analysis
    broadcastToSession(sessionId, {
      type: "pbft_phase_change",
      sessionId,
      payload: {
        phase: "commit",
        round: roundNum,
        message: `Round ${roundNum}: Running PBFT consensus validation...`,
      },
    });

    finalPBFTState = runPBFTPhase(
      currentResponses,
      critiqueResults,
      reputationScores
    );

    // Broadcast hallucination results
    for (const h of finalPBFTState.hallucinationResults) {
      if (h.isHallucinating) {
        broadcastToSession(sessionId, {
          type: "hallucination_detected",
          sessionId,
          payload: {
            modelId: h.modelId,
            severity: h.severity,
            score: h.score,
            details: h.details,
            round: roundNum,
          },
        });
      }
    }

    // Update reputation scores
    reputationScores = updateReputationScores(
      reputationScores,
      finalPBFTState.hallucinationResults,
      finalPBFTState.agreementMatrix
    );

    // Update round in DB
    await db.updateRound(roundRecord.id, {
      consensus_score: finalPBFTState.consensusScore,
      phase_status: finalPBFTState.phase,
    });

    // Update model responses with hallucination info
    for (const h of finalPBFTState.hallucinationResults) {
      if (h.isHallucinating) {
        // Find and update the response in DB
        const responses = await db.getResponsesForRound(roundRecord.id);
        const response = responses.find((r) => r.model_id === h.modelId);
        if (response) {
          await db.supabase
            .from("model_responses")
            .update({
              is_hallucinating: true,
              hallucination_details: h.details,
              reputation_score: reputationScores[h.modelId],
            })
            .eq("id", response.id);
        }
      }
    }

    roundHistory.push({
      roundNumber: roundNum,
      consensusScore: finalPBFTState.consensusScore,
      phase: finalPBFTState.phase,
      faultyCount: finalPBFTState.faultyNodes.length,
    });

    // Track best round for forced consensus fallback
    if (finalPBFTState && finalPBFTState.consensusScore > bestRoundScore) {
      bestRoundScore = finalPBFTState.consensusScore;
      bestRoundNumber = roundNum;
      const faultyNodes = finalPBFTState.faultyNodes;
      const validForBest = currentResponses.filter(
        (r) => !faultyNodes.includes(r.modelId)
      );
      const sortedForBest = validForBest.sort((a, b) => {
        const repA = reputationScores[a.modelId] || 1;
        const repB = reputationScores[b.modelId] || 1;
        return b.confidence * repB - a.confidence * repA;
      });
      bestRoundTopAnswer = sortedForBest[0]?.answer || "";

      // Collect middle grounds from this round's critiques
      bestRoundMiddleGrounds = [];
      for (const cr of critiqueResults) {
        for (const c of cr.critiques) {
          if (c.suggestedMiddleGround && c.suggestedMiddleGround.trim().length > 0) {
            bestRoundMiddleGrounds.push(c.suggestedMiddleGround);
          }
        }
      }
    }

    broadcastToSession(sessionId, {
      type: "round_complete",
      sessionId,
      payload: {
        round: roundNum,
        consensusScore: finalPBFTState.consensusScore,
        phase: finalPBFTState.phase,
        validNodes: finalPBFTState.validNodes,
        faultyNodes: finalPBFTState.faultyNodes,
        pbftValid: finalPBFTState.pbftValid,
        thresholdMet: finalPBFTState.thresholdMet,
        similarityMatrix: finalPBFTState.similarityMatrix,
        agreementMatrix: finalPBFTState.agreementMatrix,
      },
    });

    // Check if consensus reached
    if (finalPBFTState.thresholdMet && finalPBFTState.pbftValid) {
      console.log(`[Orchestrator] Consensus reached in round ${roundNum}`);
      break;
    }

    // If forced consensus round, break and force it
    if (roundNum >= PBFT_CONFIG.forcedConsensusRound) {
      console.log(`[Orchestrator] Activating forced consensus at round ${roundNum}`);
      break;
    }
  }

  // ============================================================
  // FORCED CONSENSUS (if threshold not met)
  // ============================================================
  let finalAnswer = "";
  let finalConsensusScore = finalPBFTState?.consensusScore || 0;
  let finalWeightedVotes: Record<string, number> = {};
  let finalFaultyModels: string[] = finalPBFTState?.faultyNodes || [];

  if (!finalPBFTState?.thresholdMet) {
    broadcastToSession(sessionId, {
      type: "pbft_phase_change",
      sessionId,
      payload: {
        phase: "forced_consensus",
        message: "Activating forced consensus mechanism...",
      },
    });

    const forcedResult = await runForcedConsensus(
      userPrompt,
      currentResponses,
      finalPBFTState!,
      reputationScores,
      roundsCompleted,
      bestRoundTopAnswer,
      bestRoundNumber,
      bestRoundScore,
      bestRoundMiddleGrounds
    );

    finalAnswer = forcedResult.finalAnswer;
    finalConsensusScore = forcedResult.consensusScore;
    finalWeightedVotes = forcedResult.weightedVotes;
    finalFaultyModels = forcedResult.faultyModels;
  } else {
    // Natural consensus: use the highest weighted valid model's answer
    // combined with synthesis
    const validResponses = currentResponses.filter(
      (r) => !finalPBFTState!.faultyNodes.includes(r.modelId)
    );
    const sorted = validResponses.sort((a, b) => {
      const repA = reputationScores[a.modelId] || 1;
      const repB = reputationScores[b.modelId] || 1;
      return b.confidence * repB - a.confidence * repA;
    });
    finalAnswer = sorted[0]?.answer || currentResponses[0]?.answer || "";
    finalWeightedVotes = {};
    for (const r of currentResponses) {
      finalWeightedVotes[r.modelId] =
        (reputationScores[r.modelId] || 1) * r.confidence;
    }
  }

  broadcastToSession(sessionId, {
    type: "consensus_reached",
    sessionId,
    payload: {
      finalAnswer,
      consensusScore: finalConsensusScore,
      roundsCompleted,
      faultyModels: finalFaultyModels,
      participatingModels: currentResponses.map((r) => r.modelId),
    },
  });

  // ============================================================
  // BLOCKCHAIN FINALIZATION
  // ============================================================
  broadcastToSession(sessionId, {
    type: "pbft_phase_change",
    sessionId,
    payload: {
      phase: "blockchain",
      message: "Submitting consensus proof to Ethereum blockchain...",
    },
  });

  const reasoningTexts = currentResponses.map((r) => r.reasoning);

  const blockchainResult = await submitConsensusToBlockchain(
    sessionId,
    userPrompt,
    finalAnswer,
    finalConsensusScore,
    roundsCompleted,
    currentResponses.map((r) => r.modelId),
    finalFaultyModels,
    reasoningTexts
  );

  broadcastToSession(sessionId, {
    type: "blockchain_submitted",
    sessionId,
    payload: {
      success: blockchainResult.success,
      txHash: blockchainResult.transactionHash,
      blockNumber: blockchainResult.blockNumber,
      gasUsed: blockchainResult.gasUsed,
      consensusId: blockchainResult.consensusId,
      error: blockchainResult.error,
    },
  });

  // ============================================================
  // PERSIST FINAL CONSENSUS TO SUPABASE
  // ============================================================
  await db.createConsensusRecord({
    sessionId,
    finalAnswer,
    consensusScore: finalConsensusScore,
    roundsCompleted,
    participatingModels: currentResponses.map((r) => r.modelId),
    faultyModels: finalFaultyModels,
    weightedVotes: finalWeightedVotes,
    blockchainTxHash: blockchainResult.transactionHash,
    blockchainConsensusId: blockchainResult.consensusId,
    promptHash: blockchainResult.promptHash,
    answerHash: blockchainResult.answerHash,
    blockNumber: blockchainResult.blockNumber,
    gasUsed: blockchainResult.gasUsed,
  });

  await db.updateSessionStatus(sessionId, "completed");

  return {
    sessionId,
    finalAnswer,
    consensusScore: finalConsensusScore,
    roundsCompleted,
    participatingModels: currentResponses.map((r) => r.modelId),
    faultyModels: finalFaultyModels,
    weightedVotes: finalWeightedVotes,
    blockchainResult: {
      txHash: blockchainResult.transactionHash,
      blockNumber: blockchainResult.blockNumber,
      gasUsed: blockchainResult.gasUsed,
      consensusId: blockchainResult.consensusId,
      success: blockchainResult.success,
      error: blockchainResult.error,
    },
    similarityMatrix: finalPBFTState?.similarityMatrix || {},
    hallucinationDetails: (finalPBFTState?.hallucinationResults || []).map((h) => ({
      modelId: h.modelId,
      isHallucinating: h.isHallucinating,
      severity: h.severity,
      details: h.details,
      score: h.score,
    })),
    roundHistory,
  };
}
