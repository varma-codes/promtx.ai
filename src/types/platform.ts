export type PlatformId =
  | "chatgpt"
  | "gemini"
  | "claude"
  | "antigravity"
  | "github-copilot"
  | "cursor"
  | "midjourney"
  | "dalle-image"
  | "ai-video"
  | "universal";

export type PlatformModality = "text" | "code" | "image" | "video" | "multimodal";

export interface PlatformCapabilities {
  supportsSystemInstructions: boolean;
  supportsStructuredXmlTags: boolean;
  supportsMarkdownFormatting: boolean;
  supportsParameterFlags: boolean;
  supportsCodeContext: boolean;
  supportsVisualParameters: boolean;
  supportsTemporalMotionCues: boolean;
}

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  shortName: string;
  vendor: string;
  modality: PlatformModality;
  description: string;
  formattingGuidance: string[];
  recommendedStructure: string[];
  capabilities: PlatformCapabilities;
  enabled: boolean;
}
