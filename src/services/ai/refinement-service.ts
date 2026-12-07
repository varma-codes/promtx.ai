import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import { getStyleById } from "@/config/styles-and-depths";
import { aiRefineOutputSchema, refinePromptRequestSchema } from "@/lib/validation/prompt-schema";
import type { RefinePromptResult } from "@/types";
import {
  formatPlatformDirectives,
  getDepthSpecification,
  parseStructuredJsonOutput
} from "./prompt-mechanics";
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
  const category = getCategoryById(req.categoryId);
  const style = getStyleById(req.style);

  const systemPrompt = [
    "You are PromptX AI, performing a targeted refinement of an existing prompt based on the user's follow-up instruction.",
    "RULES:",
    "1. Preserve the core task intention, concrete entities, and unaffected constraints from Current Prompt unless the user explicitly asks to remove or replace them.",
    "2. Apply the Refinement Instruction accurately without introducing unrelated bloat or conversational preamble.",
    "3. Return refinedPrompt strictly ready-to-paste (no 'Here is the updated prompt:' wrapper).",
    formatPlatformDirectives(platform),
    `Category: ${category?.name ?? req.categoryId}`,
    `Style (${style?.name ?? req.style}): ${style?.instruction ?? "Use clear, structured language."}`,
    getDepthSpecification(req.depth),
    `Output language: ${req.outputLanguage}.`,
    'Return ONLY valid JSON: {"refinedPrompt": string, "improvementNotes": string}. Keep improvementNotes specific to what changed.'
  ].join("\n");

  const userPrompt = [
    `Current Prompt:\n"""\n${req.currentPrompt}\n"""`,
    `Refinement Instruction:\n"""\n${req.refinementInstruction}\n"""`
  ].join("\n\n");

  const startedAt = Date.now();
  const llmOut = await llm.generate({ systemPrompt, userPrompt, temperature: 0.25, maxTokens: 2200 });
  const latencyMs = Date.now() - startedAt;

  const validatedData = parseStructuredJsonOutput(
    llmOut.text,
    aiRefineOutputSchema,
    "Refinement output"
  );

  const qualityScore = evaluatePromptQuality({
    originalPrompt: req.currentPrompt,
    enhancedPrompt: validatedData.refinedPrompt,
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
      content: validatedData.refinedPrompt,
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
    improvementNotes: validatedData.improvementNotes,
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
