import { getPlatformById } from "@/config/platforms";
import { aiRefineOutputSchema, refinePromptRequestSchema } from "@/lib/validation/prompt-schema";
import type { RefinePromptResult } from "@/types";
import { AIServiceError } from "./errors";
import { evaluatePromptQuality } from "./quality-scorer";
import { buildUsageMetrics } from "./usage-tracker";
import { getActiveLLMService } from "./index";
import type { EnhancePromptDependencies } from "./enhancement-engine";

export async function refinePrompt(
  rawInput: unknown,
  deps: EnhancePromptDependencies = {}
): Promise<RefinePromptResult> {
  const req = refinePromptRequestSchema.parse(rawInput);
  const llm = deps.llmService ?? getActiveLLMService();
  const platform = getPlatformById(req.platformId);

  const systemPrompt = [
    "You are PromptX AI, refining an existing prompt based on the user's follow-up instruction.",
    "RULES:",
    "1. Preserve the core task intention and critical requirements from the current prompt unless the user explicitly asks to remove or replace them.",
    "2. Apply the user's refinement instruction accurately.",
    `3. Optimize formatting for ${platform?.name ?? req.platformId}: ${(platform?.formattingGuidance ?? []).join(" ")}`,
    `4. Output language: ${req.outputLanguage}.`,
    '5. Return ONLY valid JSON: {"refinedPrompt": string, "improvementNotes": string}.'
  ].join("\n");

  const userPrompt = [
    `Current Prompt:\n"""\n${req.currentPrompt}\n"""`,
    `Refinement Instruction:\n"""\n${req.refinementInstruction}\n"""`
  ].join("\n\n");

  const startedAt = Date.now();
  const llmOut = await llm.generate({ systemPrompt, userPrompt, temperature: 0.3, maxTokens: 2200 });
  const latencyMs = Date.now() - startedAt;

  const cleaned = llmOut.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AIServiceError(
      "AI_MALFORMED_OUTPUT",
      "The AI provider returned malformed JSON during prompt refinement.",
      502
    );
  }

  const validated = aiRefineOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new AIServiceError(
      "AI_OUTPUT_VALIDATION_FAILED",
      `Refinement output failed validation: ${validated.error.issues[0]?.message ?? "invalid fields"}`,
      502
    );
  }

  const qualityScore = evaluatePromptQuality({
    originalPrompt: req.currentPrompt,
    enhancedPrompt: validated.data.refinedPrompt,
    platformId: req.platformId,
    categoryId: req.categoryId,
    depth: req.depth
  });

  const promptId = req.promptId || `px_prompt_${Date.now()}`;
  const versionNumber = req.currentVersionNumber + 1;

  return {
    version: {
      id: `px_ver_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      promptId,
      versionNumber,
      content: validated.data.refinedPrompt,
      refinementInstruction: req.refinementInstruction,
      targetPlatform: req.platformId,
      settings: {
        categoryId: req.categoryId,
        style: req.style,
        depth: req.depth,
        outputLanguage: req.outputLanguage
      },
      qualityScore,
      createdAt: new Date().toISOString()
    },
    improvementNotes: validated.data.improvementNotes,
    usage: buildUsageMetrics({
      provider: llmOut.provider,
      model: llmOut.model,
      promptTokens: llmOut.usage?.promptTokens,
      completionTokens: llmOut.usage?.completionTokens,
      totalTokens: llmOut.usage?.totalTokens,
      latencyMs
    })
  };
}
