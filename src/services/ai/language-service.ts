import { z } from "zod";
import { getActiveLLMService } from "./index";
import { AIServiceError } from "./errors";
import type { LLMService } from "./provider.interface";

export const translatePromptRequestSchema = z.object({
  promptText: z.string().trim().min(3).max(20000),
  targetLanguage: z.string().trim().min(2).max(60),
  preserveTechnicalTerms: z.boolean().default(true)
});

export async function translatePromptText(
  rawInput: unknown,
  deps: { llmService?: LLMService } = {}
): Promise<{ translatedPrompt: string; detectedLanguage: string }> {
  const req = translatePromptRequestSchema.parse(rawInput);
  const llm = deps.llmService ?? getActiveLLMService();

  const systemPrompt = [
    "You are PromptX AI performing high-precision prompt translation.",
    `Target Language: ${req.targetLanguage}.`,
    req.preserveTechnicalTerms
      ? "Preserve code blocks, variable names, XML tags, Midjourney flags, and technical terms."
      : "",
    'Return ONLY valid JSON: {"detectedLanguage": string, "translatedPrompt": string}.'
  ]
    .filter(Boolean)
    .join("\n");

  const out = await llm.generate({
    systemPrompt,
    userPrompt: req.promptText,
    temperature: 0.2,
    maxTokens: 2200
  });

  const cleaned = out.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed: { detectedLanguage?: string; translatedPrompt?: string };
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AIServiceError("AI_MALFORMED_OUTPUT", "Translation returned malformed JSON.", 502);
  }

  if (!parsed.translatedPrompt || !parsed.detectedLanguage) {
    throw new AIServiceError("AI_OUTPUT_VALIDATION_FAILED", "Translation output missing fields.", 502);
  }

  return {
    detectedLanguage: parsed.detectedLanguage,
    translatedPrompt: parsed.translatedPrompt
  };
}
