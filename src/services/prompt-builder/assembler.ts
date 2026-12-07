import { getPlatformById } from "@/config/platforms";
import type { BuilderSectionKey, CustomBuilderFields, PlatformId } from "@/types";

export const DEFAULT_BUILDER_SECTION_ORDER: BuilderSectionKey[] = [
  "role",
  "objective",
  "targetAudience",
  "context",
  "task",
  "instructions",
  "constraints",
  "examples",
  "tone",
  "outputFormat"
];

export const BUILDER_SECTION_LABELS: Record<BuilderSectionKey, { label: string; xmlTag: string; placeholder: string }> = {
  role: { label: "Role", xmlTag: "role", placeholder: "e.g., Senior Full-Stack Architect" },
  objective: { label: "Objective", xmlTag: "objective", placeholder: "e.g., Design a secure SaaS onboarding flow" },
  context: { label: "Context", xmlTag: "context", placeholder: "Background details, tech stack, or business stage" },
  task: { label: "Task", xmlTag: "task", placeholder: "Specific action the AI should perform" },
  instructions: { label: "Instructions", xmlTag: "instructions", placeholder: "Step-by-step guidance or priorities" },
  constraints: { label: "Constraints", xmlTag: "constraints", placeholder: "Boundaries, word limits, or things to avoid" },
  examples: { label: "Examples", xmlTag: "examples", placeholder: "Sample input/output or reference style" },
  outputFormat: { label: "Output Format", xmlTag: "output_format", placeholder: "e.g., Markdown table, JSON, or numbered checklist" },
  tone: { label: "Tone", xmlTag: "tone", placeholder: "e.g., Concise, executive, beginner-friendly" },
  targetAudience: { label: "Target Audience", xmlTag: "target_audience", placeholder: "Who will read or use the output" }
};

export function assembleCustomPrompt(params: {
  fields: CustomBuilderFields;
  sectionOrder?: BuilderSectionKey[];
  platformId: PlatformId;
}): string {
  const order = params.sectionOrder?.length ? params.sectionOrder : DEFAULT_BUILDER_SECTION_ORDER;
  const platform = getPlatformById(params.platformId);
  const useXml = Boolean(platform?.capabilities.supportsStructuredXmlTags);
  const isMediaPrompt = platform?.modality === "image" || platform?.modality === "video";

  const seenNormalized = new Set<string>();
  const blocks: string[] = [];

  for (const key of order) {
    const rawValue = params.fields[key]?.trim();
    if (!rawValue) continue;

    const normalized = rawValue.toLowerCase();
    if (seenNormalized.has(normalized)) continue;
    seenNormalized.add(normalized);

    const meta = BUILDER_SECTION_LABELS[key];
    if (useXml) {
      blocks.push(`<${meta.xmlTag}>\n${rawValue}\n</${meta.xmlTag}>`);
    } else if (isMediaPrompt) {
      blocks.push(`${meta.label}: ${rawValue}`);
    } else {
      blocks.push(`### ${meta.label}\n${rawValue}`);
    }
  }

  return blocks.join("\n\n");
}
