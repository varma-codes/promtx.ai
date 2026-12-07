import { z } from "zod";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { USER_CATEGORIES } from "@/config/categories";
import { ENHANCEMENT_DEPTHS, ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import type {
  EnhancementDepth,
  EnhancementStyle,
  PlatformId,
  PromptEnhancementResult,
  UserCategoryId
} from "@/types";
import { enhancePrompt, type EnhancePromptDependencies } from "./enhancement-engine";
import { getActiveSpeechService } from "./index";
import type { SpeechTranscriptionService } from "./provider.interface";

const platformIds = SUPPORTED_PLATFORMS.map((p) => p.id) as [PlatformId, ...PlatformId[]];
const categoryIds = USER_CATEGORIES.map((c) => c.id) as [UserCategoryId, ...UserCategoryId[]];
const styleIds = ENHANCEMENT_STYLES.map((s) => s.id) as [EnhancementStyle, ...EnhancementStyle[]];
const depthIds = ENHANCEMENT_DEPTHS.map((d) => d.id) as [EnhancementDepth, ...EnhancementDepth[]];

export const voiceToPromptRequestSchema = z.object({
  transcript: z.string().trim().min(3, "Transcript must be at least 3 characters.").max(8000),
  spokenLanguage: z.string().trim().min(2).max(40).default("English"),
  outputLanguage: z.string().trim().min(2).max(60).default("English"),
  platformId: z.enum(platformIds).default("chatgpt"),
  categoryId: z.enum(categoryIds).default("general-professional"),
  style: z.enum(styleIds).default("professional"),
  depth: z.enum(depthIds).default("standard")
});

export interface VoiceToPromptDeps extends EnhancePromptDependencies {
  speechService?: SpeechTranscriptionService;
}

export async function transformVoiceTranscriptToPrompt(
  rawInput: unknown,
  deps: VoiceToPromptDeps = {}
): Promise<{ transcript: string; enhancement: PromptEnhancementResult }> {
  const req = voiceToPromptRequestSchema.parse(rawInput);

  const enhancement = await enhancePrompt(
    {
      originalPrompt: req.transcript,
      platformId: req.platformId,
      categoryId: req.categoryId,
      style: req.style,
      depth: req.depth,
      outputLanguage: req.outputLanguage,
      additionalInstructions: `Origin: Spoken voice input in ${req.spokenLanguage}. Correct minor speech-to-text transcription errors while preserving exact speaker intent.`
    },
    deps
  );

  return {
    transcript: req.transcript,
    enhancement
  };
}

export async function transcribeAudioBuffer(
  params: { audioBuffer: ArrayBuffer; mimeType: string; language?: string },
  deps: { speechService?: SpeechTranscriptionService } = {}
): Promise<string> {
  const speech = deps.speechService ?? getActiveSpeechService();
  const res = await speech.transcribe(params);
  return res.transcript;
}
