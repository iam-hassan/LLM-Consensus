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
    id: "nemotron",
    displayName: "Nemotron Nano",
    openRouterId: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    specialty: "Reasoning & Logic",
    baseReputationScore: 1.0,
  },
  {
    id: "deepseek",
    displayName: "DeepSeek V4 Flash",
    openRouterId: "deepseek/deepseek-v4-flash:free",
    specialty: "Code & Analysis",
    baseReputationScore: 1.0,
  },
  {
    id: "gemma",
    displayName: "Gemma 4 31B",
    openRouterId: "google/gemma-4-31b-it:free",
    specialty: "General Knowledge",
    baseReputationScore: 1.0,
  },
  {
    id: "minimax",
    displayName: "MiniMax M2.5",
    openRouterId: "minimax/minimax-m2.5:free",
    specialty: "Creative Reasoning",
    baseReputationScore: 1.0,
  },
  {
    id: "qwen",
    displayName: "Qwen3 Coder",
    openRouterId: "qwen/qwen3-coder:free",
    specialty: "Technical Precision",
    baseReputationScore: 1.0,
  },
  {
    id: "llama",
    displayName: "Llama 3.3 70B",
    openRouterId: "meta-llama/llama-3.3-70b-instruct:free",
    specialty: "Instruction Following",
    baseReputationScore: 1.0,
  },
  {
    id: "gpt-oss",
    displayName: "GPT-OSS 120B",
    openRouterId: "openai/gpt-oss-120b:free",
    specialty: "Broad Knowledge",
    baseReputationScore: 1.0,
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
