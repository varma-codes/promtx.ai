import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import { aiCompareOutputSchema, comparePromptsRequestSchema } from "@/lib/validation/prompt-schema";
import type {
  PromptComparisonEntry,
  PromptComparisonResult,
  QualityScoreDimensions
} from "@/types";
import { AIServiceError } from "./errors";
import { evaluatePromptQuality } from "./quality-scorer";
import { buildUsageMetrics } from "./usage-tracker";
import { getActiveLLMService } from "./index";
import type { EnhancePromptDependencies } from "./enhancement-engine";

const CRITERIA: Array<{ key: keyof QualityScoreDimensions; label: string }> = [
  { key: "clarity", label: "Clarity" },
  { key: "context", label: "Context" },
  { key: "specificity", label: "Specificity" },
  { key: "structure", label: "Structure" },
  { key: "completeness", label: "Completeness" },
  { key: "constraints", label: "Constraints" },
  { key: "expectedOutput", label: "Expected Output" },
  { key: "platformSuitability", label: "Platform Suitability" }
];

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function comparePrompts(
  rawInput: unknown,
  deps: EnhancePromptDependencies = {}
): Promise<PromptComparisonResult> {
  const req = comparePromptsRequestSchema.parse(rawInput);
  const llm = deps.llmService ?? getActiveLLMService();
  const platform = getPlatformById(req.platformId);
  const category = getCategoryById(req.categoryId);

  const items: PromptComparisonEntry[] = req.prompts.map((p, idx) => ({
    id: `cmp_${idx + 1}`,
    label: p.label,
    prompt: p.prompt,
    wordCount: countWords(p.prompt),
    qualityScore: evaluatePromptQuality({
      originalPrompt: p.prompt,
      enhancedPrompt: p.prompt,
      platformId: req.platformId,
      categoryId: req.categoryId,
      depth: "standard"
    })
  }));

  const criterionMatrix = CRITERIA.map(({ key, label }) => {
    const scores: Record<string, number> = {};
    for (const item of items) {
      scores[item.label] = item.qualityScore.dimensions[key];
    }
    return { criterion: key, label, scores };
  });

  const systemPrompt = [
    "You are PromptX AI performing an objective prompt comparison.",
    "RULES:",
    "1. Do NOT assume the longer prompt is better; evaluate clarity, constraints, structure, and platform fit.",
    "2. Identify concrete differences, missing information, and actionable improvements.",
    "3. When helpful, synthesize a combinedPrompt that merges the strongest elements of the compared prompts.",
    `Target Platform: ${platform?.name ?? req.platformId}`,
    `Category: ${category?.name ?? req.categoryId}`,
    'Return ONLY valid JSON: {"keyDifferences":string[],"missingInformation":string[],"suggestedImprovements":string[],"reasoning":string,"combinedPrompt"?:string}.'
  ].join("\n");

  const userPrompt = items
    .map(
      (it) =>
        `### ${it.label} (Estimated Score: ${it.qualityScore.overall}/100, Words: ${it.wordCount})\n${it.prompt}`
    )
    .join("\n\n");

  const startedAt = Date.now();
  const llmOut = await llm.generate({ systemPrompt, userPrompt, temperature: 0.3, maxTokens: 2400 });
  const latencyMs = Date.now() - startedAt;

  const cleaned = llmOut.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AIServiceError(
      "AI_MALFORMED_OUTPUT",
      "The AI provider returned malformed JSON during prompt comparison.",
      502
    );
  }

  const validated = aiCompareOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new AIServiceError(
      "AI_OUTPUT_VALIDATION_FAILED",
      `Comparison output failed validation: ${validated.error.issues[0]?.message ?? "invalid fields"}`,
      502
    );
  }

  return {
    targetPlatform: req.platformId,
    categoryId: req.categoryId,
    items,
    criterionMatrix,
    keyDifferences: validated.data.keyDifferences,
    missingInformation: validated.data.missingInformation,
    suggestedImprovements: validated.data.suggestedImprovements,
    reasoning: validated.data.reasoning,
    combinedPrompt: validated.data.combinedPrompt,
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
