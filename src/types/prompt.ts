import type { RAGSourceCitation } from "./rag";
import type { PlatformId } from "./platform";
import type { UserCategoryId } from "./category";

export type EnhancementStyle =
  | "general"
  | "professional"
  | "expert"
  | "creative"
  | "detailed"
  | "simple"
  | "academic"
  | "technical"
  | "business"
  | "marketing"
  | "research"
  | "storytelling"
  | "coding"
  | "seo"
  | "custom";

export type EnhancementDepth = "quick" | "standard" | "deep" | "ultra";

export interface PromptEnhancementRequest {
  originalPrompt: string;
  platformId: PlatformId;
  categoryId: UserCategoryId;
  style: EnhancementStyle;
  depth: EnhancementDepth;
  customStyleInstruction?: string;
  additionalInstructions?: string;
  outputLanguage?: string;
}

export interface QualityScoreDimensions {
  clarity: number;
  context: number;
  specificity: number;
  structure: number;
  completeness: number;
  constraints: number;
  expectedOutput: number;
  platformSuitability: number;
}

export interface PromptQualityScore {
  overall: number;
  dimensions: QualityScoreDimensions;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  disclaimer: string;
}

export interface PromptUsageMetrics {
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  latencyMs: number;
}

export type AlternativeLevel = "simple" | "advanced" | "expert";

export interface AlternativePromptVariant {
  level: AlternativeLevel;
  title: string;
  description: string;
  prompt: string;
  wordCount: number;
  targetPlatform: PlatformId;
}

export interface AlternativesGenerationResult {
  alternatives: AlternativePromptVariant[];
  usage: PromptUsageMetrics;
  createdAt: string;
}

export interface BeforeAfterHighlight {
  dimension: keyof QualityScoreDimensions;
  label: string;
  beforeScore: number;
  afterScore: number;
  explanation: string;
}

export interface BeforeAfterComparison {
  originalPrompt: string;
  enhancedPrompt: string;
  originalWordCount: number;
  enhancedWordCount: number;
  originalWeaknesses: string[];
  highlightedImprovements: BeforeAfterHighlight[];
  summary: {
    whatChanged: string;
    whyItChanged: string;
    howStructureHelps: string;
    weaknessesAddressed: string[];
  };
}

export interface PromptVersion {
  id: string;
  promptId: string;
  versionNumber: number;
  content: string;
  refinementInstruction: string;
  targetPlatform: PlatformId;
  settings: {
    categoryId: UserCategoryId;
    style: EnhancementStyle;
    depth: EnhancementDepth;
    outputLanguage: string;
  };
  qualityScore: PromptQualityScore;
  createdAt: string;
}

export interface RefinePromptResult {
  version: PromptVersion;
  improvementNotes: string;
  usage: PromptUsageMetrics;
}

export interface PromptComparisonEntry {
  id: string;
  label: string;
  prompt: string;
  wordCount: number;
  qualityScore: PromptQualityScore;
}

export interface PromptComparisonResult {
  targetPlatform: PlatformId;
  categoryId: UserCategoryId;
  items: PromptComparisonEntry[];
  criterionMatrix: Array<{
    criterion: keyof QualityScoreDimensions;
    label: string;
    scores: Record<string, number>;
  }>;
  keyDifferences: string[];
  missingInformation: string[];
  suggestedImprovements: string[];
  reasoning: string;
  combinedPrompt?: string;
  usage: PromptUsageMetrics;
  createdAt: string;
}

export type BuilderSectionKey =
  | "role"
  | "objective"
  | "context"
  | "task"
  | "instructions"
  | "constraints"
  | "examples"
  | "outputFormat"
  | "tone"
  | "targetAudience";

export interface CustomBuilderFields {
  role?: string;
  objective?: string;
  context?: string;
  task?: string;
  instructions?: string;
  constraints?: string;
  examples?: string;
  outputFormat?: string;
  tone?: string;
  targetAudience?: string;
}

export interface CustomBuilderDraft {
  id: string;
  title: string;
  targetPlatform: PlatformId;
  sectionOrder: BuilderSectionKey[];
  fields: CustomBuilderFields;
  assembledPrompt: string;
  updatedAt: string;
}

export interface PromptEnhancementResult {
  id: string;
  originalPrompt: string;
  enhancedPrompt: string;
  detectedTask: string;
  improvementSummary: string;
  targetPlatform: PlatformId;
  category: UserCategoryId;
  style: EnhancementStyle;
  depth: EnhancementDepth;
  outputLanguage: string;
  qualityScore: PromptQualityScore;
  usage: PromptUsageMetrics;
  createdAt: string;
  alternatives?: AlternativePromptVariant[];
  ragUsed?: boolean;
  ragCitations?: RAGSourceCitation[];
}
