export type AIProviderId = "rule-based" | "openai" | "gemini" | "anthropic" | "custom";

export interface LLMGenerationInput {
  systemPrompt?: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMGenerationOutput {
  text: string;
  model: string;
  provider: AIProviderId;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface EmbeddingInput {
  texts: string[];
  model?: string;
}

export interface EmbeddingOutput {
  vectors: number[][];
  model: string;
  dimensions: number;
}

export interface VisionAnalysisInput {
  imageBase64OrUrl: string;
  instruction?: string;
}

export interface SpeechTranscriptionInput {
  audioBuffer: ArrayBuffer;
  mimeType: string;
  language?: string;
}

export interface RerankInput {
  query: string;
  documents: string[];
  topK?: number;
}

export interface RerankResult {
  index: number;
  score: number;
  document: string;
}
