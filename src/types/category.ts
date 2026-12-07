export type UserCategoryId =
  | "students-education"
  | "coding-programming"
  | "business"
  | "marketing"
  | "content-creation"
  | "research"
  | "storytelling"
  | "image-generation"
  | "video-generation"
  | "general-professional";

export interface CategoryConfig {
  id: UserCategoryId;
  name: string;
  shortName: string;
  description: string;
  primaryUseCases: string[];
  recommendedPlatforms: string[];
  /** Category-specific prompt structure sections used by the enhancement engine */
  structureSections: string[];
  /** Guidance injected into the enhancement system prompt */
  enhancementGuidance: string[];
  /** Future update extension hooks */
  templateCollectionKey: string;
  toolSuiteKey: string;
  enabled: boolean;
}
