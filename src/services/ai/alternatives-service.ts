import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import {
  aiAlternativesOutputSchema,
  alternativesRequestSchema
} from "@/lib/validation/prompt-schema";
import type { AlternativesGenerationResult, AlternativePromptVariant } from "@/types";
import { AIServiceError } from "./errors";
import { buildUsageMetrics } from "./usage-tracker";
import { getActiveLLMService } from "./index";
import type { EnhancePromptDependencies } from "./enhancement-engine";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function generateAlternativePrompts(
  rawInput: unknown,
  deps: EnhancePromptDependencies = {}
): Promise<AlternativesGenerationResult> {
  const req = alternativesRequestSchema.parse(rawInput);
  const llm = deps.llmService ?? getActiveLLMService();
  const platform = getPlatformById(req.platformId);
  const category = getCategoryById(req.categoryId);

  let ragSnippets: string[] = [];
  if (deps.ragService) {
    const chunks = await deps.ragService.retrieveRelevantContext({
      query: req.originalPrompt,
      platformId: req.platformId,
      categoryId: req.categoryId,
      topK: 3
    });
    ragSnippets = chunks.map((c) => c.content);
  }

  const systemPrompt = [
    "You are PromptX AI. Generate THREE distinct alternative versions of the user's prompt:",
    "1. simple: Concise, beginner-friendly, plain language, preserves core intent without complexity.",
    "2. advanced: Detailed, structured instructions, context, constraints, expected output, and quality criteria.",
    "3. expert: Comprehensive specification with role framing, objectives, edge cases, output schema, and platform optimization.",
    "Do NOT make them mere longer copies of each other; each must serve its audience level.",
    `Target Platform: ${platform?.name ?? req.platformId} (${(platform?.formattingGuidance ?? []).join(" ")})`,
    `Category: ${category?.name ?? req.categoryId}`,
    'Return ONLY valid JSON: {"simple":{"description":string,"prompt":string},"advanced":{"description":string,"prompt":string},"expert":{"description":string,"prompt":string}}.'
  ].join("\n");

  const userPrompt = [
    `Original Prompt:\n${req.originalPrompt}`,
    `Current Enhanced Prompt:\n${req.enhancedPrompt}`,
    req.additionalInstructions ? `Additional Instructions:\n${req.additionalInstructions}` : null,
    ragSnippets.length > 0 ? `RAG Context:\n${ragSnippets.join("\n")}` : null
  ]
    .filter(Boolean)
    .join("\n\n");

  const startedAt = Date.now();
  const llmOut = await llm.generate({ systemPrompt, userPrompt, temperature: 0.4, maxTokens: 2600 });
  const latencyMs = Date.now() - startedAt;

  const cleaned = llmOut.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AIServiceError(
      "AI_MALFORMED_OUTPUT",
      "The AI provider returned malformed JSON for alternative prompts.",
      502
    );
  }

  const validated = aiAlternativesOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new AIServiceError(
      "AI_OUTPUT_VALIDATION_FAILED",
      `Alternative prompts failed validation: ${validated.error.issues[0]?.message ?? "invalid structure"}`,
      502
    );
  }

  const alternatives: AlternativePromptVariant[] = [
    {
      level: "simple",
      title: "Simple Version",
      description: validated.data.simple.description,
      prompt: validated.data.simple.prompt,
      wordCount: countWords(validated.data.simple.prompt),
      targetPlatform: req.platformId
    },
    {
      level: "advanced",
      title: "Advanced Version",
      description: validated.data.advanced.description,
      prompt: validated.data.advanced.prompt,
      wordCount: countWords(validated.data.advanced.prompt),
      targetPlatform: req.platformId
    },
    {
      level: "expert",
      title: "Expert Version",
      description: validated.data.expert.description,
      prompt: validated.data.expert.prompt,
      wordCount: countWords(validated.data.expert.prompt),
      targetPlatform: req.platformId
    }
  ];

  return {
    alternatives,
    usage: buildUsageMetrics({
      provider: llmOut.provider,
      model: llmOut.model,
      promptTokens: llmOut.usage?.promptTokens,
      completionTokens: llmOut.usage?.completionTokens,
      totalTokens: llmOut.usage?.totalTokens,
      latencyMs
    }),
    createdAt: new Date().toISOString()
  };
}
