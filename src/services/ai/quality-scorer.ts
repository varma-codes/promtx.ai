import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import type {
  EnhancementDepth,
  PlatformId,
  PromptQualityScore,
  QualityScoreDimensions,
  UserCategoryId
} from "@/types";

const QUALITY_DISCLAIMER =
  "Internal quality estimate based on prompt structure, clarity, and platform alignment; not a guarantee of output quality on external AI platforms.";

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function countPatternMatches(text: string, patterns: RegExp[]): number {
  return patterns.reduce((acc, regex) => (regex.test(text) ? acc + 1 : acc), 0);
}

/**
 * Deterministic, explainable 8-dimension Prompt Quality Scorer (0–100).
 * Evaluates actual prompt content and platform/category alignment without random numbers.
 */
export function evaluatePromptQuality(params: {
  originalPrompt: string;
  enhancedPrompt: string;
  platformId: PlatformId;
  categoryId: UserCategoryId;
  depth: EnhancementDepth;
}): PromptQualityScore {
  const text = params.enhancedPrompt.trim();
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lineCount = text.split(/\r?\n/).filter((l) => l.trim().length > 0).length;

  const platform = getPlatformById(params.platformId);
  const category = getCategoryById(params.categoryId);
  const isVisualOrVideo = platform?.modality === "image" || platform?.modality === "video";

  // 1. Clarity
  const hasActionVerbs = /\b(create|build|design|write|analyze|explain|generate|implement|summarize|compare|produce|develop|render|depict|illustrate|film|capture)\b/i.test(text);
  const hasVisualSubjectLead = isVisualOrVideo && wordCount >= 8;
  const vagueFillerMatches = (lower.match(/\b(stuff|things|something|etc\.|whatever|maybe)\b/g) || []).length;
  const clarity = clampScore(
    55 + (hasActionVerbs || hasVisualSubjectLead ? 25 : 0) + (wordCount >= 20 ? 15 : 5) - vagueFillerMatches * 10
  );

  // 2. Context
  const contextSignals = isVisualOrVideo
    ? countPatternMatches(lower, [
        /\b(background|setting|environment|scene|atmosphere|mood|era|location)\b/,
        /\b(lighting|sunlight|neon|cinematic|golden hour|shadow|studio|ambient)\b/,
        /\b(style|medium|photography|illustration|watercolor|3d|editorial|film)\b/
      ])
    : countPatternMatches(lower, [
        /\b(context|background|audience|user|goal|objective|purpose|scenario|domain)\b/,
        /\b(for|aimed at|intended for|targeting)\b/,
        /\b(stack|environment|level|tone|industry)\b/
      ]);
  const context = clampScore(35 + contextSignals * 20 + (wordCount >= 40 ? 10 : 0));

  // 3. Specificity
  const specificitySignals = isVisualOrVideo
    ? countPatternMatches(lower, [
        /\b(lens|mm|f\/\d|focal|angle|close-up|wide shot|macro|bokeh|composition|palette|texture)\b/,
        /\d+/,
        /[,:\-•]/
      ])
    : countPatternMatches(lower, [
        /\b(include|must|require|specifically|sections?|pages?|steps?|examples?)\b/,
        /\d+/,
        /[:\-•]/
      ]);
  const specificity = clampScore(30 + specificitySignals * 20 + Math.min(15, Math.floor(wordCount / 15)));

  // 4. Structure
  const headingsOrTags = (text.match(/(^|\n)\s*(#{1,4}\s+|<[a-z_]+>|[A-Z][A-Za-z &/]{2,30}:|\d+\.\s+|- )/g) || []).length;
  const visualClauseCount = text.split(/[,.]\s+/).filter((s) => s.trim().length > 4).length;
  const structure = clampScore(
    isVisualOrVideo
      ? 55 + Math.min(30, visualClauseCount * 6) + (headingsOrTags >= 1 ? 10 : 0)
      : params.depth === "quick"
        ? 60 + (lineCount >= 2 ? 25 : 10) + (headingsOrTags >= 1 ? 10 : 0)
        : 30 + Math.min(50, headingsOrTags * 10) + (lineCount >= 4 ? 20 : 0)
  );

  // 5. Completeness (coverage of category structure sections)
  const expectedSections = category?.structureSections ?? [];
  const matchedSections = expectedSections.filter((sec) => {
    const keywords = sec
      .toLowerCase()
      .split(/[\s&/]+/)
      .filter((k) => k.length > 3);
    return keywords.some((kw) => lower.includes(kw));
  }).length;
  const completenessRatio = expectedSections.length > 0 ? matchedSections / expectedSections.length : 0.6;
  const completeness = clampScore(35 + completenessRatio * 60);

  // 6. Constraints
  const constraintSignals = isVisualOrVideo
    ? countPatternMatches(lower, [
        /--no\b|\b(avoid|without|no text|no watermark|exclude|clean|sharp focus)\b/,
        /\b(aspect|ratio|--ar|resolution|4k|framing|centered|rule of thirds)\b/,
        /\b(palette|color|tone|realism|minimalist)\b/
      ])
    : countPatternMatches(lower, [
        /\b(constraint|avoid|do not|don't|never|must not|limit|maximum|minimum|accessible|security|responsive)\b/,
        /\b(edge case|error handling|compliance|boundary|scope)\b/,
        /\b(tone|length|word count|deadline|budget)\b/
      ]);
  const constraints = clampScore(25 + constraintSignals * 25);

  // 7. Expected Output
  const outputSignals = isVisualOrVideo
    ? countPatternMatches(lower, [
        /\b(aspect|ratio|--ar|portrait|landscape|square|wide|vertical|resolution|render|shot|frame)\b/,
        /\b(medium|photorealistic|cinematic|illustration|vector|3d|editorial|style)\b/
      ])
    : countPatternMatches(lower, [
        /\b(output|deliverable|format|return|provide|structure as|json|markdown|table|checklist|code)\b/,
        /\b(criteria|acceptance|testing|verification|summary)\b/
      ]);
  const expectedOutput = clampScore(30 + outputSignals * 32);

  // 8. Platform Suitability
  let platformScore = 65;
  if (platform) {
    if (platform.capabilities.supportsStructuredXmlTags) {
      const hasOpenCloseXml = /<([a-z_]+)>[\s\S]*<\/\1>/i.test(text);
      platformScore += hasOpenCloseXml ? 30 : /<[a-z_]+>/i.test(text) ? 20 : 5;
    } else if (platform.capabilities.supportsParameterFlags) {
      platformScore += /--[a-z]+/i.test(text) ? 30 : /\b(lighting|composition|lens|aspect)\b/i.test(lower) ? 18 : 5;
    } else if (platform.capabilities.supportsTemporalMotionCues) {
      platformScore += /\b(camera|pan|tracking|motion|shot|lighting|pacing|scene|dolly|zoom)\b/i.test(lower) ? 30 : 5;
    } else if (platform.modality === "image") {
      const hasRawMidjourneyFlags = /--(?:ar|stylize|v|no|chaos)\b/i.test(text);
      platformScore += hasRawMidjourneyFlags
        ? 0
        : /\b(lighting|composition|framing|palette|style|subject|background)\b/i.test(lower)
          ? 28
          : 10;
    } else if (platform.modality === "code") {
      const codeSignals = countPatternMatches(lower, [
        /\b(file|function|type|interface|component|module|endpoint|schema)\b/,
        /\b(test|lint|build|verify|edge case|error handling|constraint)\b/
      ]);
      platformScore += Math.min(30, codeSignals * 15);
    } else if (platform.id === "gemini") {
      const geminiSignals = countPatternMatches(lower, [
        /\b(persona|role|audience|context|input)\b/,
        /\b(example|format|constraint|table|json|markdown)\b/
      ]);
      platformScore += Math.min(30, geminiSignals * 12 + (headingsOrTags >= 2 ? 6 : 0));
    } else {
      platformScore += headingsOrTags >= 2 ? 25 : 10;
    }
  }
  const platformSuitability = clampScore(platformScore);

  const dimensions: QualityScoreDimensions = {
    clarity,
    context,
    specificity,
    structure,
    completeness,
    constraints,
    expectedOutput,
    platformSuitability
  };

  const overall = clampScore(
    clarity * 0.14 +
      context * 0.13 +
      specificity * 0.14 +
      structure * 0.12 +
      completeness * 0.13 +
      constraints * 0.11 +
      expectedOutput * 0.12 +
      platformSuitability * 0.11
  );

  const entries: Array<[string, number, string, string]> = [
    ["Clarity", clarity, "Clear, unambiguous action framing.", "Tighten vague phrasing and state the primary action upfront."],
    ["Context", context, "Strong background and audience framing.", "Add target audience, domain context, or background inputs."],
    ["Specificity", specificity, "Concrete requirements and actionable details.", "Add concrete parameters, scope boundaries, or examples."],
    ["Structure", structure, "Well-organized, scannable prompt layout.", "Organize instructions into clear headings, bullets, or sections."],
    ["Completeness", completeness, "Covers key category expectations.", "Cover missing category dimensions such as audience or deliverables."],
    ["Constraints", constraints, "Includes clear boundaries and guardrails.", "Specify explicit constraints, edge cases, or what to avoid."],
    ["Expected Output", expectedOutput, "Defines the desired output format clearly.", "State the exact output format, length, or acceptance criteria."],
    ["Platform Suitability", platformSuitability, `Well-aligned with ${platform?.name ?? "target platform"}.`, `Tailor formatting further to ${platform?.name ?? "the selected platform"}'s strengths.`]
  ];

  const strengths = entries.filter(([, score]) => score >= 75).map(([, , msg]) => msg);
  const weaknesses = entries.filter(([, score]) => score < 60).map(([label, score]) => `${label} scored ${score}/100 and needs stronger detail.`);
  const suggestions = entries.filter(([, score]) => score < 75).slice(0, 3).map(([, , , tip]) => tip);

  if (strengths.length === 0) {
    strengths.push("Preserves the core intent of the original prompt.");
  }

  return {
    overall,
    dimensions,
    strengths,
    weaknesses,
    suggestions,
    disclaimer: QUALITY_DISCLAIMER
  };
}
