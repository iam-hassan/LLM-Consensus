import { OpenRouter } from "@openrouter/sdk";
import { LLM_MODELS, OPENROUTER_CONFIG, ModelConfig } from "../config/models";
import * as dotenv from "dotenv";

dotenv.config();

// ============================================================
// Initialize OpenRouter SDK
// ============================================================
const openrouter = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY || OPENROUTER_CONFIG.apiKey,
});

export interface LLMResponse {
  modelId: string;
  displayName: string;
  answer: string;
  reasoning: string;
  confidence: number;
  processingTimeMs: number;
}

export interface ModelCritique {
  sourceModelId: string;
  targetModel: string;
  critique: string;
  agreementScore: number;
  contradictions: string[];
}

export type LLMRawResponse = LLMResponse;

export interface CritiqueResult {
  sourceModelId: string;
  critiques: ModelCritique[];
  revisedReasoning?: string;
  revisedConfidence: number;
}

/**
 * Prompts a specific LLM to answer the user query
 */
export async function generateResponse(
  model: ModelConfig,
  prompt: string
): Promise<LLMResponse> {
  const startTime = Date.now();

  try {
    const systemPrompt = `You are a validator in a decentralized AI consensus network. 
Answer the user's prompt objectively and concisely. 
You MUST provide your response in JSON format:
{
  "answer": "Your final answer here",
  "reasoning": "Brief explanation of your logic",
  "confidence": 0.95 // Score between 0.0 and 1.0
}`;

    const completion = await openrouter.chat.send({
      chatRequest: {
        model: model.openRouterId,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
      }
    });

    const content = completion.choices[0]?.message?.content || "";
    const parsed = parseLLMResponse(content);

    return {
      modelId: model.id,
      displayName: model.displayName,
      answer: parsed.answer || content.slice(0, 500),
      reasoning: parsed.reasoning || "No reasoning provided.",
      confidence: parsed.confidence || 0.5,
      processingTimeMs: Date.now() - startTime,
    };
  } catch (error: any) {
    console.error(`Error calling ${model.id}:`, error.message);
    throw new Error(`Model ${model.id} failed: ${error.message}`);
  }
}

/**
 * Prompts an LLM to critique responses from other models
 */
export async function generateCritiques(
  model: ModelConfig,
  userPrompt: string,
  otherResponses: LLMResponse[]
): Promise<ModelCritique[]> {
  try {
    const systemPrompt = `You are a validator peer-reviewing other models. 
Compare your own logic against the provided answers.
Detect hallucinations, logic errors, or factual mistakes.
Output a JSON array of critiques:
[{
  "targetModel": "Model Name",
  "critique": "Your evaluation",
  "agreementScore": 0.8, // 0 to 1
  "contradictions": ["list any specific points of disagreement"]
}]`;

    const peerData = otherResponses
      .map((r) => `${r.displayName}: ${r.answer}`)
      .join("\n\n");
    const userMsg = `Original Prompt: ${userPrompt}\n\nResponses to critique:\n${peerData}`;

    const completion = await openrouter.chat.send({
      chatRequest: {
        model: model.openRouterId,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMsg },
        ],
      }
    });

    const content = completion.choices[0]?.message?.content || "";
    const critiques = parseCritiqueResponse(content);

    return critiques.map((c: any) => ({
      sourceModelId: model.id,
      targetModel: c.targetModel,
      critique: c.critique,
      agreementScore: c.agreementScore || 0.5,
      contradictions: c.contradictions || [],
    }));
  } catch (error: any) {
    console.error(`Critique error for ${model.id}:`, error.message);
    return [];
  }
}

// ============================================================
// Helpers
// ============================================================

function parseLLMResponse(content: string) {
  try {
    // Try to extract JSON if model wrapped it in markdown
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[0] : content;
    return JSON.parse(jsonStr);
  } catch {
    return { answer: content };
  }
}

function parseCritiqueResponse(content: string) {
  try {
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    const jsonStr = jsonMatch ? jsonMatch[0] : content;
    return JSON.parse(jsonStr);
  } catch {
    return [];
  }
}

// ============================================================
// Orchestrator Wrappers
// ============================================================

export async function queryAllModels(
  userPrompt: string,
  onProgress?: (modelId: string, response: LLMRawResponse) => void
): Promise<LLMRawResponse[]> {
  const promises = LLM_MODELS.map(async (model) => {
    try {
      const response = await generateResponse(model, userPrompt);
      if (onProgress) onProgress(model.id, response);
      return response;
    } catch (err: any) {
      // Fallback on error
      const errResponse: LLMRawResponse = {
        modelId: model.id,
        displayName: model.displayName,
        answer: "Error: " + err.message,
        reasoning: "Error generating response.",
        confidence: 0,
        processingTimeMs: 0,
        error: err.message,
      } as any; // Ignore error field type for now
      if (onProgress) onProgress(model.id, errResponse);
      return errResponse;
    }
  });

  return Promise.all(promises);
}

export async function runCritiqueRound(
  userPrompt: string,
  currentResponses: LLMRawResponse[],
  onProgress?: (modelId: string, result: CritiqueResult) => void
): Promise<CritiqueResult[]> {
  const promises = LLM_MODELS.map(async (model) => {
    try {
      const otherResponses = currentResponses.filter((r) => r.modelId !== model.id);
      const critiques = await generateCritiques(model, userPrompt, otherResponses);
      
      const result: CritiqueResult = {
        sourceModelId: model.id,
        critiques,
        revisedConfidence: 0.8, // Simplification for new SDK logic
      };
      
      if (onProgress) onProgress(model.id, result);
      return result;
    } catch (err: any) {
      const result: CritiqueResult = {
        sourceModelId: model.id,
        critiques: [],
        revisedConfidence: 0.5,
      };
      if (onProgress) onProgress(model.id, result);
      return result;
    }
  });

  return Promise.all(promises);
}
