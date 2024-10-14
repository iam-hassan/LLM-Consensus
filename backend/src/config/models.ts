// LLM model configurations for OpenRouter

export interface ModelConfig {
  id: string;
  displayName: string;
  openRouterId: string;
  specialty: string;
  baseReputationScore: number;
}

export const LLM_MODELS: ModelConfig[] = [
  {
    id: "trinity",
    displayName: "Trinity Large",
    openRouterId: "arcee-ai/trinity-large-thinking:free",
    specialty: "Reasoning & Logic",
    baseReputationScore: 1.0,
  },
  {
    id: "nemotron-nano",
    displayName: "Nemotron Nano",
    openRouterId: "nvidia/nemotron-3-nano-30b-a3b:free",
    specialty: "Fast Instructions",
    baseReputationScore: 1.0,
  },
  {
    id: "nemotron-omni",
    displayName: "Nemotron Omni",
    openRouterId: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    specialty: "Complex Reasoning",
    baseReputationScore: 1.0,
  },
  {
    id: "liquid-lfm",
    displayName: "Liquid LFM 1.2B",
    openRouterId: "liquid/lfm-2.5-1.2b-instruct:free",
    specialty: "Lightning Fast",
    baseReputationScore: 0.9, // Slightly lower rep due to small parameter size
  },
  {
    id: "gpt-oss-120",
    displayName: "GPT-OSS 120B",
    openRouterId: "openai/gpt-oss-120b:free",
    specialty: "Broad Knowledge",
    baseReputationScore: 1.1, // Higher rep due to 120B parameters
  },
  {
    id: "gpt-oss-20",
    displayName: "GPT-OSS 20B",
    openRouterId: "openai/gpt-oss-20b:free",
    specialty: "General Knowledge",
    baseReputationScore: 1.0,
  },
  {
    id: "laguna-xs",
    displayName: "Laguna XS",
    openRouterId: "poolside/laguna-xs.2:free",
    specialty: "Fast Validation",
    baseReputationScore: 0.9, 
  },
];

// PBFT constants
// n = 7 models, f = max 2 faulty (n >= 3f+1 => 7 >= 7)
export const PBFT_CONFIG = {
  totalNodes: LLM_MODELS.length,
  maxFaultyNodes: 2,
  consensusThreshold: 0.6667, // 66.67%
  maxRounds: 5,
  forcedConsensusRound: 4,    // activate forced consensus at round 4
};

export const OPENROUTER_CONFIG = {
  baseUrl: process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY || "",
  siteUrl: "http://localhost:3000",
  siteName: "LLM Consensus Chain",
};
