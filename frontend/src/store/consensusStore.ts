import { create } from "zustand";

// ============================================================
// Type Definitions
// ============================================================

export interface ModelResponseData {
  modelId: string;
  displayName: string;
  answer: string;
  reasoning: string;
  confidence: number;
  processingTimeMs: number;
  isHallucinating: boolean;
  hallucinationDetails?: string;
  hallucinationSeverity?: "none" | "mild" | "moderate" | "severe";
  hallucinationScore?: number;
  reputationScore?: number;
  error?: string;
}

export interface CritiqueData {
  sourceModelId: string;
  targetModel: string;
  critique: string;
  agreementScore: number;
  contradictions: string[];
  keyDisagreement?: string;
  suggestedMiddleGround?: string;
}

export interface RoundData {
  roundNumber: number;
  roundId?: string;
  consensusScore: number;
  phase: string;
  responses: ModelResponseData[];
  critiques: CritiqueData[];
  validNodes: string[];
  faultyNodes: string[];
  pbftValid: boolean;
  thresholdMet: boolean;
}

export interface BlockchainData {
  txHash?: string;
  blockNumber?: number;
  gasUsed?: string;
  consensusId?: number;
  success: boolean;
  error?: string;
  promptHash?: string;
  answerHash?: string;
}

export type ConsensusPhase =
  | "idle"
  | "pre_prepare"
  | "prepare"
  | "commit"
  | "forced_consensus"
  | "blockchain"
  | "finalized"
  | "error";

export interface ConsensusState {
  // Session
  sessionId: string | null;
  userPrompt: string;
  status: "idle" | "processing" | "completed" | "failed";
  currentPhase: ConsensusPhase;
  phaseMessage: string;

  // Rounds
  rounds: RoundData[];
  currentRound: number;

  // Final result
  finalAnswer: string;
  finalConsensusScore: number;
  weightedVotes: Record<string, number>;
  participatingModels: string[];
  faultyModels: string[];

  // Blockchain
  blockchain: BlockchainData | null;

  // Similarity & hallucination
  similarityMatrix: Record<string, Record<string, number>>;
  agreementMatrix: Record<string, Record<string, number>>;
  hallucinationDetails: Array<{
    modelId: string;
    isHallucinating: boolean;
    severity: string;
    details: string;
    score: number;
  }>;

  // Live event log
  eventLog: Array<{
    id: string;
    type: string;
    message: string;
    timestamp: string;
    severity?: "info" | "warning" | "error" | "success";
  }>;

  // WebSocket
  wsConnected: boolean;
}

export interface ConsensusActions {
  setSessionId: (id: string) => void;
  setUserPrompt: (prompt: string) => void;
  setStatus: (status: ConsensusState["status"]) => void;
  setCurrentPhase: (phase: ConsensusPhase, message?: string) => void;
  addModelResponse: (roundNumber: number, response: ModelResponseData) => void;
  addCritique: (roundNumber: number, critique: CritiqueData) => void;
  updateRoundPBFT: (
    roundNumber: number,
    data: {
      consensusScore: number;
      phase: string;
      validNodes: string[];
      faultyNodes: string[];
      pbftValid: boolean;
      thresholdMet: boolean;
    }
  ) => void;
  markHallucination: (
    modelId: string,
    severity: string,
    details: string,
    score: number,
    round: number
  ) => void;
  setFinalResult: (data: {
    finalAnswer: string;
    consensusScore: number;
    faultyModels: string[];
    participatingModels?: string[];
  }) => void;
  setBlockchain: (data: BlockchainData) => void;
  setSimilarityMatrix: (matrix: Record<string, Record<string, number>>) => void;
  setAgreementMatrix: (matrix: Record<string, Record<string, number>>) => void;
  addEventLog: (
    type: string,
    message: string,
    severity?: ConsensusState["eventLog"][0]["severity"]
  ) => void;
  setWsConnected: (connected: boolean) => void;
  resetState: () => void;
}

// ============================================================
// Initial State
// ============================================================
const initialState: ConsensusState = {
  sessionId: null,
  userPrompt: "",
  status: "idle",
  currentPhase: "idle",
  phaseMessage: "",
  rounds: [],
  currentRound: 0,
  finalAnswer: "",
  finalConsensusScore: 0,
  weightedVotes: {},
  participatingModels: [],
  faultyModels: [],
  blockchain: null,
  similarityMatrix: {},
  agreementMatrix: {},
  hallucinationDetails: [],
  eventLog: [],
  wsConnected: false,
};

// ============================================================
// Zustand Store
// ============================================================
export const useConsensusStore = create<ConsensusState & ConsensusActions>(
  (set, get) => ({
    ...initialState,

    setSessionId: (id) => set({ sessionId: id }),
    setUserPrompt: (prompt) => set({ userPrompt: prompt }),
    setStatus: (status) => set({ status }),

    setCurrentPhase: (phase, message) =>
      set({ currentPhase: phase, phaseMessage: message || "" }),

    addModelResponse: (roundNumber, response) =>
      set((state) => {
        const rounds = [...state.rounds];
        let round = rounds.find((r) => r.roundNumber === roundNumber);
        if (!round) {
          round = {
            roundNumber,
            consensusScore: 0,
            phase: "pre_prepare",
            responses: [],
            critiques: [],
            validNodes: [],
            faultyNodes: [],
            pbftValid: false,
            thresholdMet: false,
          };
          rounds.push(round);
        }
        // Update existing or add new
        const existingIdx = round.responses.findIndex(
          (r) => r.modelId === response.modelId
        );
        if (existingIdx >= 0) {
          round.responses[existingIdx] = { ...round.responses[existingIdx], ...response };
        } else {
          round.responses.push(response);
        }
        return { rounds, currentRound: roundNumber };
      }),

    addCritique: (roundNumber, critique) =>
      set((state) => {
        const rounds = [...state.rounds];
        const round = rounds.find((r) => r.roundNumber === roundNumber);
        if (round) {
          round.critiques.push(critique);
        }
        return { rounds };
      }),

    updateRoundPBFT: (roundNumber, data) =>
      set((state) => {
        const rounds = [...state.rounds];
        let round = rounds.find((r) => r.roundNumber === roundNumber);
        if (!round) {
          round = {
            roundNumber,
            consensusScore: 0,
            phase: "pre_prepare",
            responses: [],
            critiques: [],
            validNodes: [],
            faultyNodes: [],
            pbftValid: false,
            thresholdMet: false,
          };
          rounds.push(round);
        }
        const updated = { ...round, ...data };
        return { rounds: rounds.map((r) => (r.roundNumber === roundNumber ? updated : r)), currentRound: roundNumber };
      }),

    markHallucination: (modelId, severity, details, score, round) =>
      set((state) => {
        const rounds = state.rounds.map((r) => {
          if (r.roundNumber === round) {
            return {
              ...r,
              responses: r.responses.map((resp) =>
                resp.modelId === modelId
                  ? {
                      ...resp,
                      isHallucinating: true,
                      hallucinationDetails: details,
                      hallucinationSeverity: severity as any,
                      hallucinationScore: score,
                    }
                  : resp
              ),
            };
          }
          return r;
        });

        const hallucinationDetails = [...state.hallucinationDetails];
        const existing = hallucinationDetails.findIndex(
          (h) => h.modelId === modelId
        );
        const newEntry = {
          modelId,
          isHallucinating: true,
          severity,
          details,
          score,
        };
        if (existing >= 0) {
          hallucinationDetails[existing] = newEntry;
        } else {
          hallucinationDetails.push(newEntry);
        }

        return { rounds, hallucinationDetails };
      }),

    setFinalResult: (data) =>
      set({
        finalAnswer: data.finalAnswer,
        finalConsensusScore: data.consensusScore,
        faultyModels: data.faultyModels,
        participatingModels: data.participatingModels || [],
        status: "completed",
        currentPhase: "finalized",
      }),

    setBlockchain: (data) => set({ blockchain: data }),

    setSimilarityMatrix: (matrix) => set({ similarityMatrix: matrix }),

    setAgreementMatrix: (matrix) => set({ agreementMatrix: matrix }),

    addEventLog: (type, message, severity = "info") =>
      set((state) => ({
        eventLog: [
          ...state.eventLog.slice(-99), // keep last 100 events
          {
            id: `${Date.now()}-${Math.random()}`,
            type,
            message,
            timestamp: new Date().toISOString(),
            severity,
          },
        ],
      })),

    setWsConnected: (connected) => set({ wsConnected: connected }),

    resetState: () => set(initialState),
  })
);
