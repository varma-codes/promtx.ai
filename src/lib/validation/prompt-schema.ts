import { z } from "zod";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { USER_CATEGORIES } from "@/config/categories";
import { ENHANCEMENT_DEPTHS, ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import type { EnhancementDepth, EnhancementStyle, PlatformId, UserCategoryId } from "@/types";

const platformIds = SUPPORTED_PLATFORMS.map((p) => p.id) as [PlatformId, ...PlatformId[]];
const categoryIds = USER_CATEGORIES.map((c) => c.id) as [UserCategoryId, ...UserCategoryId[]];
const styleIds = ENHANCEMENT_STYLES.map((s) => s.id) as [EnhancementStyle, ...EnhancementStyle[]];
const depthIds = ENHANCEMENT_DEPTHS.map((d) => d.id) as [EnhancementDepth, ...EnhancementDepth[]];

export const promptEnhancementRequestSchema = z
  .object({
    originalPrompt: z
      .string()
      .trim()
      .min(3, "Enter at least 3 characters for your prompt.")
      .max(8000, "Prompt must be 8,000 characters or fewer."),
    platformId: z.enum(platformIds),
    categoryId: z.enum(categoryIds),
    style: z.enum(styleIds),
    depth: z.enum(depthIds),
    customStyleInstruction: z.string().trim().max(500).optional(),
    additionalInstructions: z.string().trim().max(2000).optional(),
    outputLanguage: z.string().trim().min(2).max(60).default("English")
  })
  .superRefine((data, ctx) => {
    if (
      data.style === "custom" &&
      (!data.customStyleInstruction || data.customStyleInstruction.length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customStyleInstruction"],
        message:
          "Provide a custom style description (at least 3 characters) when Custom style is selected."
      });
    }
  });

export const aiStructuredEnhancementOutputSchema = z.object({
  detectedTask: z.string().trim().min(3).max(400),
  enhancedPrompt: z.string().trim().min(10).max(20000),
  improvementSummary: z.string().trim().min(10).max(1500)
});

export const alternativesRequestSchema = z.object({
  originalPrompt: z.string().trim().min(3).max(8000),
  enhancedPrompt: z.string().trim().min(10).max(20000),
  platformId: z.enum(platformIds),
  categoryId: z.enum(categoryIds),
  style: z.enum(styleIds),
  depth: z.enum(depthIds),
  additionalInstructions: z.string().trim().max(2000).optional()
});

export const aiAlternativesOutputSchema = z.object({
  simple: z.object({
    description: z.string().trim().min(5).max(300),
    prompt: z.string().trim().min(10).max(10000)
  }),
  advanced: z.object({
    description: z.string().trim().min(5).max(300),
    prompt: z.string().trim().min(10).max(15000)
  }),
  expert: z.object({
    description: z.string().trim().min(5).max(300),
    prompt: z.string().trim().min(10).max(20000)
  })
});

export const refinePromptRequestSchema = z.object({
  promptId: z.string().trim().min(1).max(120).optional(),
  currentPrompt: z.string().trim().min(5, "Current prompt is required.").max(20000),
  refinementInstruction: z
    .string()
    .trim()
    .min(3, "Enter a refinement instruction (at least 3 characters).")
    .max(2000),
  platformId: z.enum(platformIds),
  categoryId: z.enum(categoryIds).default("general-professional"),
  style: z.enum(styleIds).default("professional"),
  depth: z.enum(depthIds).default("standard"),
  outputLanguage: z.string().trim().min(2).max(60).default("English"),
  currentVersionNumber: z.coerce.number().int().min(1).default(1)
});

export const aiRefineOutputSchema = z.object({
  refinedPrompt: z.string().trim().min(10).max(20000),
  improvementNotes: z.string().trim().min(5).max(1000)
});

export const comparePromptsRequestSchema = z.object({
  prompts: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        prompt: z.string().trim().min(3, "Each prompt must be at least 3 characters.").max(15000)
      })
    )
    .min(2, "Provide at least two prompts to compare.")
    .max(5, "Compare up to 5 prompts at a time."),
  platformId: z.enum(platformIds),
  categoryId: z.enum(categoryIds)
});

export const aiCompareOutputSchema = z.object({
  keyDifferences: z.array(z.string().trim().min(3)).min(1).max(8),
  missingInformation: z.array(z.string().trim().min(3)).max(8),
  suggestedImprovements: z.array(z.string().trim().min(3)).min(1).max(8),
  reasoning: z.string().trim().min(10).max(2000),
  combinedPrompt: z.string().trim().min(10).max(20000).optional()
});

export type ValidatedPromptEnhancementRequest = z.infer<typeof promptEnhancementRequestSchema>;
export type ValidatedAIOutput = z.infer<typeof aiStructuredEnhancementOutputSchema>;
export type ValidatedAlternativesRequest = z.infer<typeof alternativesRequestSchema>;
export type ValidatedRefineRequest = z.infer<typeof refinePromptRequestSchema>;
export type ValidatedCompareRequest = z.infer<typeof comparePromptsRequestSchema>;
