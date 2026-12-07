import type { EnhancementDepth, EnhancementStyle } from "@/types";

export interface StyleConfig {
  id: EnhancementStyle;
  name: string;
  description: string;
  instruction: string;
}

export interface DepthConfig {
  id: EnhancementDepth;
  name: string;
  tagline: string;
  description: string;
  rules: string[];
}

export const ENHANCEMENT_STYLES: readonly StyleConfig[] = [
  { id: "general", name: "General", description: "Balanced, clear, and adaptable tone.", instruction: "Use clear, natural, well-organized language suitable for general use." },
  { id: "professional", name: "Professional", description: "Polished, structured, and workplace-ready.", instruction: "Use polished, executive-ready, objective phrasing with clear accountability." },
  { id: "expert", name: "Expert", description: "Domain-authoritative with rigorous criteria.", instruction: "Adopt senior domain-expert framing with rigorous quality standards and precision." },
  { id: "creative", name: "Creative", description: "Expressive, imaginative, and original.", instruction: "Encourage vivid, original ideation while keeping instructions concrete and actionable." },
  { id: "detailed", name: "Detailed", description: "Thorough specifications and explicit coverage.", instruction: "Spell out sub-tasks, parameters, and formatting expectations in thorough detail." },
  { id: "simple", name: "Simple", description: "Plain, accessible, jargon-free phrasing.", instruction: "Use plain, beginner-friendly language and avoid unnecessary jargon." },
  { id: "academic", name: "Academic", description: "Scholarly rigor, methodology, and citations.", instruction: "Apply scholarly precision, formal structure, and explicit evidence/citation expectations." },
  { id: "technical", name: "Technical", description: "Engineering precision, specs, and edge cases.", instruction: "Use precise technical terminology, explicit interfaces, constraints, and failure-mode checks." },
  { id: "business", name: "Business", description: "ROI, stakeholders, and strategic outcomes.", instruction: "Frame requirements around business objectives, user value, KPIs, and operational constraints." },
  { id: "marketing", name: "Marketing", description: "Persuasive positioning, audience, and conversion.", instruction: "Emphasize audience pain points, messaging hierarchy, brand voice, and conversion goals." },
  { id: "research", name: "Research", description: "Analytical inquiry, evidence, and synthesis.", instruction: "Structure around hypotheses, source evaluation, methodology, and objective synthesis." },
  { id: "storytelling", name: "Storytelling", description: "Narrative arc, pacing, voice, and imagery.", instruction: "Highlight character, conflict, pacing, sensory detail, and narrative voice." },
  { id: "coding", name: "Coding", description: "Clean code specs, architecture, and tests.", instruction: "Specify stack, types, architecture boundaries, edge cases, and automated test expectations." },
  { id: "seo", name: "SEO", description: "Search intent, keywords, structure, and metadata.", instruction: "Incorporate search intent, semantic structure, headings, and on-page SEO deliverables." },
  { id: "custom", name: "Custom", description: "Define your own preferred output style.", instruction: "Follow the user's custom style instruction faithfully." }
] as const;

export const ENHANCEMENT_DEPTHS: readonly DepthConfig[] = [
  {
    id: "quick",
    name: "Quick",
    tagline: "Crisp & ambiguity-free",
    description: "Improve clarity and wording without unnecessary expansion.",
    rules: [
      "Correct unclear wording and remove ambiguity.",
      "Preserve the original intent and keep the prompt concise.",
      "Do not add heavy multi-section boilerplate."
    ]
  },
  {
    id: "standard",
    name: "Standard",
    tagline: "Structured & balanced",
    description: "Produce a properly structured prompt with context, constraints, and output format.",
    rules: [
      "Improve clarity and add useful task context.",
      "Organize instructions cleanly with relevant constraints.",
      "Define the expected output format."
    ]
  },
  {
    id: "deep",
    name: "Deep",
    tagline: "Detailed & comprehensive",
    description: "Analyze user intent and build a multi-section prompt with audience and quality criteria.",
    rules: [
      "Analyze the user's underlying intention and add relevant context.",
      "Structure the task into clear sections.",
      "Include constraints, requirements, target audience, expected output, and quality criteria."
    ]
  },
  {
    id: "ultra",
    name: "Ultra",
    tagline: "Exhaustive & platform-tuned",
    description: "Deeper task analysis, edge cases, assumptions, and full platform optimization.",
    rules: [
      "Perform deep task analysis and surface missing information or sensible assumptions.",
      "Include detailed instructions, constraints, edge cases, and quality requirements.",
      "Define exact output format and optimize structure for the selected AI platform."
    ]
  }
] as const;

export function getStyleById(id: EnhancementStyle): StyleConfig | undefined {
  return ENHANCEMENT_STYLES.find((s) => s.id === id);
}

export function getDepthById(id: EnhancementDepth): DepthConfig | undefined {
  return ENHANCEMENT_DEPTHS.find((d) => d.id === id);
}
