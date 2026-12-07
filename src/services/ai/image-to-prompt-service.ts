import { z } from "zod";
import { getPlatformById } from "@/config/platforms";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import type { EnhancementStyle, PlatformId, PromptQualityScore, PromptUsageMetrics } from "@/types";
import { AIServiceError } from "./errors";
import { evaluatePromptQuality } from "./quality-scorer";
import { buildUsageMetrics } from "./usage-tracker";
import { getActiveVisionService } from "./index";
import type { VisionService } from "./provider.interface";

const platformIds = SUPPORTED_PLATFORMS.map((p) => p.id) as [PlatformId, ...PlatformId[]];
const styleIds = ENHANCEMENT_STYLES.map((s) => s.id) as [EnhancementStyle, ...EnhancementStyle[]];

export const imageToPromptRequestSchema = z.object({
  imageDataUrl: z.string().min(20, "Valid image data URL is required."),
  platformId: z.enum(platformIds).default("midjourney"),
  style: z.enum(styleIds).default("detailed"),
  outputLanguage: z.string().trim().min(2).max(60).default("English")
});

const visionAnalysisOutputSchema = z.object({
  mainPrompt: z.string().trim().min(10),
  detailedDescription: z.string().trim().min(10),
  subjectAndEnvironment: z.string().trim().min(3),
  compositionAndPerspective: z.string().trim().min(3),
  lightingAndColor: z.string().trim().min(3),
  styleAndAtmosphere: z.string().trim().min(3),
  visibleText: z.string().trim().optional(),
  technicalDetails: z.string().trim().min(3)
});

export interface ImageToPromptResult {
  platformId: PlatformId;
  style: EnhancementStyle;
  outputLanguage: string;
  analysis: z.infer<typeof visionAnalysisOutputSchema>;
  qualityScore: PromptQualityScore;
  usage: PromptUsageMetrics;
  createdAt: string;
}

export async function generatePromptFromImage(
  rawInput: unknown,
  deps: { visionService?: VisionService } = {}
): Promise<ImageToPromptResult> {
  const req = imageToPromptRequestSchema.parse(rawInput);
  const vision = deps.visionService ?? getActiveVisionService();
  const platform = getPlatformById(req.platformId);

  const instruction = [
    "Analyze ONLY what is visibly present in this image. Do NOT invent unobservable details.",
    `Format the mainPrompt for ${platform?.name ?? req.platformId}: ${(platform?.formattingGuidance ?? []).join(" ")}`,
    `Style: ${req.style}. Output language: ${req.outputLanguage}.`,
    'Return ONLY valid JSON with fields: {"mainPrompt":string,"detailedDescription":string,"subjectAndEnvironment":string,"compositionAndPerspective":string,"lightingAndColor":string,"styleAndAtmosphere":string,"visibleText":string,"technicalDetails":string}.'
  ].join("\n");

  const startedAt = Date.now();
  const out = await vision.analyzeImage({ imageBase64OrUrl: req.imageDataUrl, instruction });
  const latencyMs = Date.now() - startedAt;

  const cleaned = out.description.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AIServiceError("AI_MALFORMED_OUTPUT", "Vision model returned malformed JSON.", 502);
  }

  const validated = visionAnalysisOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new AIServiceError(
      "AI_OUTPUT_VALIDATION_FAILED",
      `Vision output failed validation: ${validated.error.issues[0]?.message ?? "invalid fields"}`,
      502
    );
  }

  const qualityScore = evaluatePromptQuality({
    originalPrompt: validated.data.subjectAndEnvironment,
    enhancedPrompt: validated.data.mainPrompt,
    platformId: req.platformId,
    categoryId: "image-generation",
    depth: "standard"
  });

  return {
    platformId: req.platformId,
    style: req.style,
    outputLanguage: req.outputLanguage,
    analysis: validated.data,
    qualityScore,
    usage: buildUsageMetrics({
      provider: vision.providerId ?? "openai",
      model: vision.model ?? "vision-model",
      latencyMs
    }),
    createdAt: new Date().toISOString()
  };
}
