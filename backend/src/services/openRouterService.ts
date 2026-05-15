import OpenAI from "openai";
import { LLM_MODELS, ModelConfig, OPENROUTER_CONFIG } from "../config/models";

// ============================================================
// OpenRouter service: wraps OpenAI SDK pointed at OpenRouter
// ============================================================

export interface LLMRawResponse {
  modelId: string;
  displayName: string;
  answer: string;
  reasoning: string;
  confidence: number;
  processingTimeMs: number;
  error?: string;
}

// Re-use a single OpenAI client for all OpenRouter calls
const openRouterClient = new OpenAI({
  baseURL: OPENROUTER_CONFIG.baseUrl,
  apiKey: OPENROUTER_CONFIG.apiKey,
  defaultHeaders: {
    "HTTP-Referer": OPENROUTER_CONFIG.siteUrl,
    "X-Title": OPENROUTER_CONFIG.siteName,
  },
});

// ============================================================
// Build the system prompt for initial response
// ============================================================
function buildInitialSystemPrompt(): string {
  return `You are a highly analytical AI agent participating in a multi-agent consensus system.

Your task is to independently analyze the user's question and provide a structured response.

You MUST respond ONLY in valid JSON format with this exact structure:
{
  "answer": "Your comprehensive answer here",
  "reasoning": "Your detailed step-by-step reasoning process here. Include key evidence, assumptions, and logical chain.",
  "confidence": 0.85
}

Rules:
- "answer" must be a clear, direct, factual response (200-400 words)
- "reasoning" must explain HOW you arrived at the answer with evidence (300-600 words)
- "confidence" must be a float between 0.0 and 1.0 reflecting your certainty
- Be honest about uncertainty; do not fabricate facts
- Do NOT add any text outside the JSON object`;
}

// ============================================================
// Build the critique system prompt
// ============================================================
function buildCritiqueSystemPrompt(otherResponses: LLMRawResponse[]): string {
  const responseSummaries = otherResponses
    .map(
      (r) =>
        `Model: ${r.displayName}\nAnswer: ${r.answer}\nConfidence: ${r.confidence}`
    )
    .join("\n\n---\n\n");

  return `You are a critical AI validator in a multi-agent consensus system.

You have already provided your initial answer. Now critique the responses of other AI models.

Other models' responses:
${responseSummaries}

Respond ONLY in valid JSON format:
{
  "critiques": [
    {
      "targetModel": "Model Display Name",
      "critique": "Specific critique of their reasoning and answer",
      "agreementScore": 0.7,
      "contradictions": ["contradiction 1", "contradiction 2"]
    }
  ],
  "revisedReasoning": "Your revised reasoning after seeing other responses",
  "revisedConfidence": 0.88
}

Rules:
- Be specific and rigorous in critiques; identify factual errors, logical gaps, hallucinations
- agreementScore: 0.0 = total disagreement, 1.0 = full agreement
- List specific contradictions between your answer and theirs
- Update your own reasoning if other models provided compelling evidence
- Do NOT simply agree with everyone; genuine consensus requires real evaluation`;
}

// ============================================================
// Call a single model via OpenRouter
// ============================================================
async function callModel(
  model: ModelConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<LLMRawResponse> {
  const startTime = Date.now();

  try {
    const completion = await openRouterClient.chat.completions.create({
      model: model.openRouterId,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const processingTimeMs = Date.now() - startTime;
    const content = completion.choices[0]?.message?.content || "";

    // Extract JSON from the response
    const parsed = extractJSON(content);

    if (!parsed) {
      return {
        modelId: model.id,
        displayName: model.displayName,
        answer: content.slice(0, 500),
        reasoning: "Failed to parse structured response",
        confidence: 0.3,
        processingTimeMs,
        error: "JSON_PARSE_FAILED",
      };
    }

    return {
      modelId: model.id,
      displayName: model.displayName,
      answer: String(parsed.answer || ""),
      reasoning: String(parsed.reasoning || ""),
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.5)),
      processingTimeMs,
    };
  } catch (err: any) {
    const processingTimeMs = Date.now() - startTime;
    console.error(`Error calling model ${model.displayName}:`, err.message);
    return {
      modelId: model.id,
      displayName: model.displayName,
      answer: "Error: failed to generate response",
      reasoning: "API call failed",
      confidence: 0,
      processingTimeMs,
      error: err.message,
    };
  }
}

// ============================================================
// Extract JSON from LLM output (may have markdown code fences)
// ============================================================
function extractJSON(text: string): Record<string, any> | null {
  // Try direct parse first
  try {
    return JSON.parse(text.trim());
  } catch {
    // Try extracting from markdown code block
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      try {
        return JSON.parse(codeBlockMatch[1].trim());
      } catch {
        // continue
      }
    }
    // Try finding JSON object boundaries
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

// ============================================================
// Query all 7 models in parallel for a given prompt
// ============================================================
export async function queryAllModels(
  userPrompt: string,
  onProgress?: (modelId: string, response: LLMRawResponse) => void
): Promise<LLMRawResponse[]> {
  const systemPrompt = buildInitialSystemPrompt();

  const promises = LLM_MODELS.map(async (model) => {
    const response = await callModel(model, systemPrompt, userPrompt);
    if (onProgress) onProgress(model.id, response);
    return response;
  });

  const results = await Promise.all(promises);
  return results;
}

// ============================================================
// Run critique round: each model critiques all others
// ============================================================
export interface CritiqueResult {
  sourceModelId: string;
  sourceDisplayName: string;
  critiques: Array<{
    targetModel: string;
    critique: string;
    agreementScore: number;
    contradictions: string[];
  }>;
  revisedReasoning: string;
  revisedConfidence: number;
}

export async function runCritiqueRound(
  userPrompt: string,
  initialResponses: LLMRawResponse[],
  onProgress?: (modelId: string, result: CritiqueResult) => void
): Promise<CritiqueResult[]> {
  const promises = LLM_MODELS.map(async (model) => {
    // Get other models' responses (exclude self)
    const otherResponses = initialResponses.filter(
      (r) => r.modelId !== model.id && !r.error
    );

    const systemPrompt = buildCritiqueSystemPrompt(otherResponses);
    const fullPrompt = `Original question: ${userPrompt}\n\nProvide your critiques of the other models as instructed.`;

    const startTime = Date.now();

    try {
      const completion = await openRouterClient.chat.completions.create({
        model: model.openRouterId,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: fullPrompt },
        ],
        temperature: 0.6,
        max_tokens: 2000,
      });

      const content = completion.choices[0]?.message?.content || "";
      const parsed = extractJSON(content);

      const result: CritiqueResult = {
        sourceModelId: model.id,
        sourceDisplayName: model.displayName,
        critiques: parsed?.critiques || [],
        revisedReasoning: parsed?.revisedReasoning || "",
        revisedConfidence: Math.min(
          1,
          Math.max(0, Number(parsed?.revisedConfidence) || 0.5)
        ),
      };

      if (onProgress) onProgress(model.id, result);
      return result;
    } catch (err: any) {
      console.error(`Critique error for ${model.displayName}:`, err.message);
      const result: CritiqueResult = {
        sourceModelId: model.id,
        sourceDisplayName: model.displayName,
        critiques: [],
        revisedReasoning: "",
        revisedConfidence: 0.5,
      };
      if (onProgress) onProgress(model.id, result);
      return result;
    }
  });

  const results = await Promise.all(promises);
  return results;
}
