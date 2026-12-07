import type {
  AIProviderId,
  EmbeddingInput,
  EmbeddingOutput,
  LLMGenerationInput,
  LLMGenerationOutput,
  RerankInput,
  RerankResult,
  SpeechTranscriptionInput,
  VisionAnalysisInput
} from "@/types";

export interface LLMService {
  readonly providerId: AIProviderId;
  generate(input: LLMGenerationInput): Promise<LLMGenerationOutput>;
}

export interface EmbeddingService {
  embed(input: EmbeddingInput): Promise<EmbeddingOutput>;
}

export interface VisionService {
  readonly providerId?: AIProviderId;
  readonly model?: string;
  analyzeImage(input: VisionAnalysisInput): Promise<{ description: string }>;
}

export interface SpeechTranscriptionService {
  transcribe(input: SpeechTranscriptionInput): Promise<{ transcript: string }>;
}

export interface RerankingService {
  rerank(input: RerankInput): Promise<RerankResult[]>;
}
