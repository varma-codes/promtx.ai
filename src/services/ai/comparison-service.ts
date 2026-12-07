import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import { aiCompareOutputSchema, comparePromptsRequestSchema } from "@/lib/validation/prompt-schema";
import type {
  PromptComparisonEntry,
  PromptComparisonResult,
  QualityScoreDimensions
} from "@/types";
import { formatPlatformDirectives, parseStructuredJsonOutput } from "./prompt-mechanics";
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
    "You are PromptX AI performing an objective, evidence-based prompt comparison.",
    "RULES:",
    "1. Do NOT assume the longer prompt is better; evaluate clarity, context, constraints, output definition, and platform fit.",
    "2. Ground every difference and improvement suggestion in the actual prompt labels and contents.",
    "3. Synthesize a ready-to-paste combinedPrompt that merges the strongest elements of all compared prompts while adhering to the target platform's syntax.",
    formatPlatformDirectives(platform),
    `Category: ${category?.name ?? req.categoryId} (expected sections: ${(category?.structureSections ?? []).join(", ")})`,
    'Return ONLY valid JSON: {"keyDifferences":string[],"missingInformation":string[],"suggestedImprovements":string[],"reasoning":string,"combinedPrompt"?:string}.'
  ].join("\n");

  const userPrompt = items
    .map((it) => {
      const dims = Object.entries(it.qualityScore.dimensions)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      return `### ${it.label} (Overall: ${it.qualityScore.overall}/100, Words: ${it.wordCount}; ${dims})\n"""\n${it.prompt}\n"""`;
    })
    .join("\n\n");

  const startedAt = Date.now();
  const llmOut = await llm.generate({ systemPrompt, userPrompt, temperature: 0.25, maxTokens: 2400 });
  const latencyMs = Date.now() - startedAt;

  const validatedData = parseStructuredJsonOutput(
    llmOut.text,
    aiCompareOutputSchema,
    "Comparison output"
  );

  return {
    targetPlatform: req.platformId,
    categoryId: req.categoryId,
    items,
    criterionMatrix,
    keyDifferences: validatedData.keyDifferences,
    missingInformation: validatedData.missingInformation,
    suggestedImprovements: validatedData.suggestedImprovements,
    reasoning: validatedData.reasoning,
    combinedPrompt: validatedData.combinedPrompt,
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
