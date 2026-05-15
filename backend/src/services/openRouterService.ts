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
  error?: string;
}

export interface ModelCritique {
  sourceModelId: string;
  targetModel: string;
  critique: string;
  agreementScore: number;
  contradictions: string[];
  keyDisagreement?: string;
  suggestedMiddleGround?: string;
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
Output a JSON array of critiques. Each critique MUST end with a structured verdict:
[{
  "targetModel": "Model Name",
  "critique": "Your detailed evaluation",
  "agreementScore": 0.8,
  "contradictions": ["list any specific points of disagreement"],
  "keyDisagreement": "One sentence describing what you disagree on",
  "suggestedMiddleGround": "One sentence of what a consensus answer should say"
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
      keyDisagreement: c.keyDisagreement || "",
      suggestedMiddleGround: c.suggestedMiddleGround || "",
    }));
  } catch (error: any) {
    console.error(`Critique error for ${model.id}:`, error.message);
    return [];
  }
}

/**
 * Prompts an LLM to revise its answer based on received critiques
 */
export async function generateRevision(
  model: ModelConfig,
  userPrompt: string,
  originalAnswer: string,
  receivedCritiques: ModelCritique[],
  middleGrounds: string[]
): Promise<{ revisedAnswer: string; revisedReasoning: string; revisedConfidence: number }> {
  const startTime = Date.now();

  const critiqueLines = receivedCritiques
    .map((c) => `- Validator ${c.sourceModelId} (${Math.round(c.agreementScore * 100)}% agreement): "${c.critique}"`)
    .join("\n");

  const middleGroundLines = middleGrounds.length > 0
    ? `\nSuggested middle ground positions from validators:\n${middleGrounds.map((m) => `- ${m}`).join("\n")}`
    : "";

  const systemPrompt = `You are a validator in a decentralized AI consensus network.
Your original answer was critiqued by other validators. Revise your answer to move toward consensus.
If a critique correctly identifies a flaw, incorporate that correction.
If multiple validators agree on a point you missed, add it.
Keep your answer concise. Output your revised answer in JSON format:
{
  "answer": "Your revised answer",
  "reasoning": "Brief explanation of what changed and why",
  "confidence": 0.9
}`;

  const userMsg = `Original Prompt: ${userPrompt}

Your original answer was: "${originalAnswer}"

You received the following critiques from other validators:
${critiqueLines}
${middleGroundLines}

Based on these critiques, revise your answer to move toward consensus with the other validators.`;

  try {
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
    const parsed = parseLLMResponse(content);

    return {
      revisedAnswer: parsed.answer || originalAnswer,
      revisedReasoning: parsed.reasoning || "Revised based on peer feedback.",
      revisedConfidence: parsed.confidence || 0.8,
    };
  } catch (error: any) {
    console.error(`Revision error for ${model.id}:`, error.message);
    return {
      revisedAnswer: originalAnswer,
      revisedReasoning: "Revision failed, keeping original.",
      revisedConfidence: 0.5,
    };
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

export interface RevisionResult {
  modelId: string;
  revisedAnswer: string;
  revisedReasoning: string;
  revisedConfidence: number;
}

export async function runRevisionRound(
  userPrompt: string,
  currentResponses: LLMRawResponse[],
  allCritiques: CritiqueResult[],
  middleGrounds: string[],
  onProgress?: (modelId: string, result: RevisionResult) => void
): Promise<RevisionResult[]> {
  const promises = LLM_MODELS.map(async (model) => {
    try {
      const originalResponse = currentResponses.find((r) => r.modelId === model.id);
      if (!originalResponse) {
        const fallback: RevisionResult = {
          modelId: model.id,
          revisedAnswer: "",
          revisedReasoning: "No original response found.",
          revisedConfidence: 0.5,
        };
        if (onProgress) onProgress(model.id, fallback);
        return fallback;
      }

      const receivedCritiques: ModelCritique[] = [];
      for (const cr of allCritiques) {
        for (const c of cr.critiques) {
          if (c.targetModel === originalResponse.displayName) {
            receivedCritiques.push(c);
          }
        }
      }

      const revision = await generateRevision(
        model,
        userPrompt,
        originalResponse.answer,
        receivedCritiques,
        middleGrounds
      );

      const result: RevisionResult = {
        modelId: model.id,
        revisedAnswer: revision.revisedAnswer,
        revisedReasoning: revision.revisedReasoning,
        revisedConfidence: revision.revisedConfidence,
      };

      if (onProgress) onProgress(model.id, result);
      return result;
    } catch (err: any) {
      const result: RevisionResult = {
        modelId: model.id,
        revisedAnswer: currentResponses.find((r) => r.modelId === model.id)?.answer || "",
        revisedReasoning: "Revision failed.",
        revisedConfidence: 0.5,
      };
      if (onProgress) onProgress(model.id, result);
      return result;
    }
  });

  return Promise.all(promises);
}
