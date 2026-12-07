import type {
  BeforeAfterComparison,
  BeforeAfterHighlight,
  EnhancementDepth,
  PlatformId,
  QualityScoreDimensions,
  UserCategoryId
} from "@/types";
import { evaluatePromptQuality } from "./quality-scorer";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const IMPROVEMENT_LABELS: Array<{
  key: keyof QualityScoreDimensions;
  label: string;
  explanation: string;
}> = [
  { key: "context", label: "Added Context", explanation: "Added background, audience, or scenario framing so the AI understands who and what the output is for." },
  { key: "clarity", label: "Better Clarity", explanation: "Replaced ambiguous wording with direct, actionable instructions." },
  { key: "structure", label: "Improved Structure", explanation: "Organized the request into scannable sections or clear formatting blocks." },
  { key: "specificity", label: "More Specific Instructions", explanation: "Added concrete requirements, scope, or parameters." },
  { key: "constraints", label: "Better-Defined Constraints", explanation: "Specified boundaries, edge cases, or rules on what to avoid." },
  { key: "expectedOutput", label: "Clearer Expected Output", explanation: "Defined the target deliverable format and acceptance criteria." },
  { key: "platformSuitability", label: "Improved Platform Suitability", explanation: "Aligned formatting with the selected AI platform's capabilities." }
];

export function analyzeBeforeAfter(params: {
  originalPrompt: string;
  enhancedPrompt: string;
  platformId: PlatformId;
  categoryId: UserCategoryId;
  depth: EnhancementDepth;
}): BeforeAfterComparison {
  const beforeScore = evaluatePromptQuality({
    originalPrompt: params.originalPrompt,
    enhancedPrompt: params.originalPrompt,
    platformId: params.platformId,
    categoryId: params.categoryId,
    depth: params.depth
  });

  const afterScore = evaluatePromptQuality({
    originalPrompt: params.originalPrompt,
    enhancedPrompt: params.enhancedPrompt,
    platformId: params.platformId,
    categoryId: params.categoryId,
    depth: params.depth
  });

  // Only highlight dimensions that genuinely improved
  const highlightedImprovements: BeforeAfterHighlight[] = [];
  for (const item of IMPROVEMENT_LABELS) {
    const beforeVal = beforeScore.dimensions[item.key];
    const afterVal = afterScore.dimensions[item.key];
    if (afterVal > beforeVal) {
      highlightedImprovements.push({
        dimension: item.key,
        label: item.label,
        beforeScore: beforeVal,
        afterScore: afterVal,
        explanation: item.explanation
      });
    }
  }

  const weaknessesAddressed = beforeScore.weaknesses.filter((w) => {
    const dimName = w.split(" scored ")[0];
    return highlightedImprovements.some((h) => h.label.toLowerCase().includes(dimName.toLowerCase()));
  });

  const whatChanged =
    highlightedImprovements.length > 0
      ? `The enhanced prompt improved ${highlightedImprovements.map((h) => h.label.toLowerCase()).join(", ")}.`
      : "The prompt wording was refined while preserving its original structure.";

  return {
    originalPrompt: params.originalPrompt,
    enhancedPrompt: params.enhancedPrompt,
    originalWordCount: countWords(params.originalPrompt),
    enhancedWordCount: countWords(params.enhancedPrompt),
    originalWeaknesses: beforeScore.weaknesses,
    highlightedImprovements,
    summary: {
      whatChanged,
      whyItChanged:
        "Short or unguided prompts force AI models to guess your audience, format, and constraints. Adding explicit structure reduces guesswork.",
      howStructureHelps:
        "Separating objective, context, constraints, and expected output lets the model follow each requirement consistently.",
      weaknessesAddressed:
        weaknessesAddressed.length > 0
          ? weaknessesAddressed
          : beforeScore.weaknesses.slice(0, 2)
    }
  };
}
