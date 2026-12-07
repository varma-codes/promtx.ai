import { getServerEnv } from "@/config/env";
import { AIServiceError } from "./errors";
import type {
  LLMService,
  SpeechTranscriptionService,
  VisionService
} from "./provider.interface";
import {
  AnthropicProvider,
  GeminiProvider,
  OpenAICompatibleProvider,
  type FetchLike
} from "./providers";
import {
  GeminiSpeechProvider,
  GeminiVisionProvider,
  OpenAISpeechProvider,
  OpenAIVisionProvider
} from "./media-providers";
import { RuleBasedProvider, RuleBasedVisionProvider } from "./rule-based-provider";

export function getActiveLLMService(fetchImpl?: FetchLike): LLMService {
  const env = getServerEnv();
  const timeoutMs = env.AI_REQUEST_TIMEOUT_MS;
  const maxRetries = env.AI_MAX_RETRIES;

  switch (env.AI_DEFAULT_PROVIDER) {
    case "rule-based": {
      return new RuleBasedProvider(env.AI_DEFAULT_MODEL || "rule-based-v2");
    }
    case "openai": {
      if (!env.OPENAI_API_KEY) {
        throw new AIServiceError(
          "AI_PROVIDER_NOT_CONFIGURED",
          "OpenAI API key is not configured. Set OPENAI_API_KEY in .env.local or switch AI_DEFAULT_PROVIDER.",
          503
        );
      }
      return new OpenAICompatibleProvider({
        providerId: "openai",
        apiKey: env.OPENAI_API_KEY,
        defaultModel: env.AI_DEFAULT_MODEL || "gpt-4o-mini",
        timeoutMs,
        maxRetries,
        fetchImpl
      });
    }
    case "gemini": {
      if (!env.GEMINI_API_KEY) {
        throw new AIServiceError(
          "AI_PROVIDER_NOT_CONFIGURED",
          "Gemini API key is not configured. Set GEMINI_API_KEY in .env.local or switch AI_DEFAULT_PROVIDER.",
          503
        );
      }
      return new GeminiProvider({
        apiKey: env.GEMINI_API_KEY,
        defaultModel: env.AI_DEFAULT_MODEL || "gemini-3.5-flash-lite",
        timeoutMs,
        maxRetries,
        fetchImpl
      });
    }
    case "anthropic": {
      if (!env.ANTHROPIC_API_KEY) {
        throw new AIServiceError(
          "AI_PROVIDER_NOT_CONFIGURED",
          "Anthropic API key is not configured. Set ANTHROPIC_API_KEY in .env.local or switch AI_DEFAULT_PROVIDER.",
          503
        );
      }
      return new AnthropicProvider({
        apiKey: env.ANTHROPIC_API_KEY,
        defaultModel: env.AI_DEFAULT_MODEL || "claude-3-5-sonnet-latest",
        timeoutMs,
        maxRetries,
        fetchImpl
      });
    }
    case "custom": {
      if (!env.AI_CUSTOM_BASE_URL || !env.AI_CUSTOM_API_KEY) {
        throw new AIServiceError(
          "AI_PROVIDER_NOT_CONFIGURED",
          "Custom AI provider requires AI_CUSTOM_BASE_URL and AI_CUSTOM_API_KEY in .env.local.",
          503
        );
      }
      return new OpenAICompatibleProvider({
        providerId: "custom",
        apiKey: env.AI_CUSTOM_API_KEY,
        baseUrl: env.AI_CUSTOM_BASE_URL,
        defaultModel: env.AI_DEFAULT_MODEL || "gpt-4o-mini",
        timeoutMs,
        maxRetries,
        fetchImpl
      });
    }
  }
}

export function getActiveVisionService(fetchImpl?: FetchLike): VisionService {
  const env = getServerEnv();
  if (env.GEMINI_API_KEY && (env.AI_DEFAULT_PROVIDER === "gemini" || !env.OPENAI_API_KEY)) {
    return new GeminiVisionProvider({
      apiKey: env.GEMINI_API_KEY,
      model: env.AI_VISION_MODEL || env.AI_DEFAULT_MODEL || "gemini-3.5-flash-lite",
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
      fetchImpl
    });
  }
  if (env.OPENAI_API_KEY) {
    return new OpenAIVisionProvider({
      apiKey: env.OPENAI_API_KEY,
      model: env.AI_VISION_MODEL || "gpt-4o-mini",
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
      fetchImpl
    });
  }
  return new RuleBasedVisionProvider();
}

export function getActiveSpeechService(fetchImpl?: FetchLike): SpeechTranscriptionService {
  const env = getServerEnv();
  if (env.GEMINI_API_KEY && (env.AI_DEFAULT_PROVIDER === "gemini" || !env.OPENAI_API_KEY)) {
    return new GeminiSpeechProvider({
      apiKey: env.GEMINI_API_KEY,
      model: env.AI_SPEECH_MODEL || env.AI_DEFAULT_MODEL || "gemini-3.5-flash-lite",
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
      fetchImpl
    });
  }
  if (env.OPENAI_API_KEY) {
    return new OpenAISpeechProvider({
      apiKey: env.OPENAI_API_KEY,
      model: env.AI_SPEECH_MODEL || "whisper-1",
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
      fetchImpl
    });
  }
  throw new AIServiceError(
    "AI_PROVIDER_NOT_CONFIGURED",
    "No speech transcription provider is configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local.",
    503
  );
}

export * from "./provider.interface";
export * from "./errors";
export * from "./providers";
export * from "./media-providers";
export * from "./rule-based-provider";
export * from "./usage-tracker";
