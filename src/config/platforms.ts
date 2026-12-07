import type { PlatformConfig, PlatformId } from "@/types";

/**
 * Modular AI Platform Registry.
 * Add new platforms here without modifying core prompt orchestration logic.
 * Formatting guidance respects each platform's actual capabilities and syntax.
 */
export const SUPPORTED_PLATFORMS: readonly PlatformConfig[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    shortName: "ChatGPT",
    vendor: "OpenAI",
    modality: "multimodal",
    description: "General-purpose conversational, reasoning, writing, and coding assistant.",
    formattingGuidance: [
      "Use clear role framing, explicit task goals, and numbered constraints.",
      "Specify output format (Markdown sections, tables, JSON schema) and tone."
    ],
    recommendedStructure: ["Role", "Objective", "Context", "Constraints", "Output Format"],
    capabilities: {
      supportsSystemInstructions: true,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "gemini",
    name: "Google Gemini",
    shortName: "Gemini",
    vendor: "Google",
    modality: "multimodal",
    description: "Multimodal reasoning, long-context synthesis, and structured task execution.",
    formattingGuidance: [
      "Organize context cleanly with clear headings, explicit audience, and grounded constraints.",
      "Include few-shot examples when strict formatting or classification is needed."
    ],
    recommendedStructure: ["Persona", "Task", "Context & Inputs", "Constraints", "Format & Examples"],
    capabilities: {
      supportsSystemInstructions: true,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "claude",
    name: "Claude",
    shortName: "Claude",
    vendor: "Anthropic",
    modality: "multimodal",
    description: "Long-context analysis, nuanced writing, architecture design, and coding.",
    formattingGuidance: [
      "Use structured XML-style tags (e.g., <context>, <instructions>, <output_format>) to separate sections cleanly.",
      "State explicit quality criteria and edge-case rules."
    ],
    recommendedStructure: ["<role>", "<context>", "<instructions>", "<constraints>", "<output_format>"],
    capabilities: {
      supportsSystemInstructions: true,
      supportsStructuredXmlTags: true,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "antigravity",
    name: "Google Antigravity",
    shortName: "Antigravity",
    vendor: "Google",
    modality: "code",
    description: "Agentic development workspace for multi-step software engineering workflows.",
    formattingGuidance: [
      "Specify repository scope, target architecture, acceptance criteria, and verification steps.",
      "Separate planning requirements from implementation boundaries and non-goals."
    ],
    recommendedStructure: ["Objective", "Codebase Scope", "Architecture Rules", "Verification Criteria", "Deliverables"],
    capabilities: {
      supportsSystemInstructions: true,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "github-copilot",
    name: "GitHub Copilot",
    shortName: "Copilot",
    vendor: "GitHub",
    modality: "code",
    description: "IDE-integrated code generation, refactoring, debugging, and test authoring.",
    formattingGuidance: [
      "Reference exact file paths, function signatures, types, and framework conventions.",
      "Define edge cases, error handling expectations, and unit test coverage requirements."
    ],
    recommendedStructure: ["Target Files & Stack", "Implementation Spec", "Edge Cases", "Testing Requirements"],
    capabilities: {
      supportsSystemInstructions: false,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "cursor",
    name: "Cursor AI",
    shortName: "Cursor",
    vendor: "Anysphere",
    modality: "code",
    description: "AI-first code editor for multi-file edits, codebase search, and iterative refactoring.",
    formattingGuidance: [
      "Explicitly scope files to inspect vs. modify and preserve existing abstractions.",
      "Include strict TypeScript, lint, and build verification constraints."
    ],
    recommendedStructure: ["Goal", "Files & Context", "Constraints", "Step-by-Step Plan", "Validation"],
    capabilities: {
      supportsSystemInstructions: true,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "midjourney",
    name: "Midjourney",
    shortName: "Midjourney",
    vendor: "Midjourney",
    modality: "image",
    description: "Artistic and photorealistic image generation using descriptive visual prompts and flags.",
    formattingGuidance: [
      "Lead with subject, environment, lighting, composition, lens/medium, and color palette.",
      "Use Midjourney parameter flags (such as --ar, --stylize, --no) only when applicable."
    ],
    recommendedStructure: ["Subject", "Setting & Composition", "Lighting & Mood", "Style / Medium", "Parameters"],
    capabilities: {
      supportsSystemInstructions: false,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: false,
      supportsParameterFlags: true,
      supportsCodeContext: false,
      supportsVisualParameters: true,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "dalle-image",
    name: "DALL·E & Image Generation",
    shortName: "Image AI",
    vendor: "OpenAI & Others",
    modality: "image",
    description: "Natural-language image generation platforms (DALL·E, Imagen, Flux, Ideogram).",
    formattingGuidance: [
      "Describe the scene in clear natural language rather than comma-stuffed keyword lists.",
      "Specify subject placement, art direction, lighting, typography text (if any), and aspect ratio."
    ],
    recommendedStructure: ["Primary Subject", "Scene & Background", "Art Direction", "Lighting & Color", "Framing"],
    capabilities: {
      supportsSystemInstructions: false,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: false,
      supportsParameterFlags: false,
      supportsCodeContext: false,
      supportsVisualParameters: true,
      supportsTemporalMotionCues: false
    },
    enabled: true
  },
  {
    id: "ai-video",
    name: "AI Video Generation",
    shortName: "Video AI",
    vendor: "Veo, Sora, Runway & Others",
    modality: "video",
    description: "Text-to-video and image-to-video platforms requiring temporal, camera, and motion direction.",
    formattingGuidance: [
      "Describe subject action over time, camera movement, shot framing, pacing, and lighting.",
      "Keep motion beats coherent and specify ambience or audio mood where supported."
    ],
    recommendedStructure: ["Shot & Framing", "Subject & Action", "Camera Movement", "Lighting & Atmosphere", "Pacing / Audio"],
    capabilities: {
      supportsSystemInstructions: false,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: false,
      supportsParameterFlags: false,
      supportsCodeContext: false,
      supportsVisualParameters: true,
      supportsTemporalMotionCues: true
    },
    enabled: true
  },
  {
    id: "universal",
    name: "Universal AI Prompts",
    shortName: "Universal",
    vendor: "Platform-Agnostic",
    modality: "multimodal",
    description: "Clean, portable prompt structure compatible with any modern LLM or AI assistant.",
    formattingGuidance: [
      "Avoid platform-specific syntax or proprietary flags.",
      "Use universal sections: Role, Objective, Audience, Requirements, Constraints, and Expected Output."
    ],
    recommendedStructure: ["Role", "Objective", "Target Audience", "Requirements", "Constraints", "Deliverables"],
    capabilities: {
      supportsSystemInstructions: false,
      supportsStructuredXmlTags: false,
      supportsMarkdownFormatting: true,
      supportsParameterFlags: false,
      supportsCodeContext: true,
      supportsVisualParameters: false,
      supportsTemporalMotionCues: false
    },
    enabled: true
  }
] as const;

export function getPlatformById(id: PlatformId): PlatformConfig | undefined {
  return SUPPORTED_PLATFORMS.find((platform) => platform.id === id);
}
