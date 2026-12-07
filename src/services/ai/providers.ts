import type { AIProviderId, LLMGenerationInput, LLMGenerationOutput } from "@/types";
import type { LLMService } from "./provider.interface";
import { AIServiceError } from "./errors";

export type FetchLike = typeof fetch;

interface ProviderRequestOptions {
  timeoutMs: number;
  maxRetries: number;
  fetchImpl?: FetchLike;
}

async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  options: ProviderRequestOptions
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? fetch;
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const response = await fetchFn(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (response.ok) {
        return response;
      }

      const retryable = response.status === 429 || response.status >= 500;
      const bodyText = await response.text().catch(() => "");
      if (!retryable || attempt === options.maxRetries) {
        throw new AIServiceError(
          "AI_PROVIDER_ERROR",
          `AI provider returned HTTP ${response.status}: ${bodyText.slice(0, 240)}`,
          response.status >= 500 ? 502 : response.status,
          retryable
        );
      }
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof AIServiceError) {
        throw error;
      }

      const isAbort =
        error instanceof Error &&
        (error.name === "AbortError" || error.message.toLowerCase().includes("abort"));
      if (isAbort) {
        lastError = new AIServiceError(
          "AI_TIMEOUT",
          `AI provider request timed out after ${options.timeoutMs}ms.`,
          504,
          true
        );
      } else {
        lastError = new AIServiceError(
          "AI_PROVIDER_ERROR",
          error instanceof Error ? error.message : "Unknown AI network error",
          502,
          true
        );
      }

      if (attempt === options.maxRetries) {
        throw lastError;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AIServiceError("AI_PROVIDER_ERROR", "AI provider request failed.", 502, false);
}

export class OpenAICompatibleProvider implements LLMService {
  readonly providerId: AIProviderId;

  constructor(
    private readonly config: {
      providerId?: AIProviderId;
      apiKey: string;
      baseUrl?: string;
      defaultModel: string;
      timeoutMs: number;
      maxRetries: number;
      fetchImpl?: FetchLike;
    }
  ) {
    this.providerId = config.providerId ?? "openai";
  }

  async generate(input: LLMGenerationInput): Promise<LLMGenerationOutput> {
    const model = input.model || this.config.defaultModel;
    const baseUrl = (this.config.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
    const messages = [
      ...(input.systemPrompt ? [{ role: "system", content: input.systemPrompt }] : []),
      { role: "user", content: input.userPrompt }
    ];

    const response = await fetchWithTimeoutAndRetry(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: input.temperature ?? 0.3,
          max_tokens: input.maxTokens ?? 2000,
          response_format: { type: "json_object" }
        })
      },
      {
        timeoutMs: this.config.timeoutMs,
        maxRetries: this.config.maxRetries,
        fetchImpl: this.config.fetchImpl
      }
    );

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new AIServiceError(
        "AI_MALFORMED_OUTPUT",
        "AI provider returned an empty or invalid completion payload.",
        502
      );
    }

    return {
      text,
      model: data?.model || model,
      provider: this.providerId,
      usage: {
        promptTokens: data?.usage?.prompt_tokens,
        completionTokens: data?.usage?.completion_tokens,
        totalTokens: data?.usage?.total_tokens
      }
    };
  }
}

export class GeminiProvider implements LLMService {
  readonly providerId: AIProviderId = "gemini";

  constructor(
    private readonly config: {
      apiKey: string;
      defaultModel: string;
      timeoutMs: number;
      maxRetries: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async generate(input: LLMGenerationInput): Promise<LLMGenerationOutput> {
    const model = input.model || this.config.defaultModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(this.config.apiKey)}`;

    const response = await fetchWithTimeoutAndRetry(
      endpoint,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(input.systemPrompt
            ? { systemInstruction: { parts: [{ text: input.systemPrompt }] } }
            : {}),
          contents: [{ role: "user", parts: [{ text: input.userPrompt }] }],
          generationConfig: {
            temperature: input.temperature ?? 0.3,
            maxOutputTokens: input.maxTokens ?? 2048,
            responseMimeType: "application/json"
          }
        })
      },
      {
        timeoutMs: this.config.timeoutMs,
        maxRetries: this.config.maxRetries,
        fetchImpl: this.config.fetchImpl
      }
    );

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string" || !text.trim()) {
      throw new AIServiceError(
        "AI_MALFORMED_OUTPUT",
        "Gemini returned an empty or malformed candidate response.",
        502
      );
    }

    return {
      text,
      model,
      provider: "gemini",
      usage: {
        promptTokens: data?.usageMetadata?.promptTokenCount,
        completionTokens: data?.usageMetadata?.candidatesTokenCount,
        totalTokens: data?.usageMetadata?.totalTokenCount
      }
    };
  }
}

export class AnthropicProvider implements LLMService {
  readonly providerId: AIProviderId = "anthropic";

  constructor(
    private readonly config: {
      apiKey: string;
      defaultModel: string;
      timeoutMs: number;
      maxRetries: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async generate(input: LLMGenerationInput): Promise<LLMGenerationOutput> {
    const model = input.model || this.config.defaultModel;
    const response = await fetchWithTimeoutAndRetry(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.config.apiKey,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model,
          max_tokens: input.maxTokens ?? 2048,
          temperature: input.temperature ?? 0.3,
          ...(input.systemPrompt ? { system: input.systemPrompt } : {}),
          messages: [{ role: "user", content: input.userPrompt }]
        })
      },
      {
        timeoutMs: this.config.timeoutMs,
        maxRetries: this.config.maxRetries,
        fetchImpl: this.config.fetchImpl
      }
    );

    const data = await response.json();
    const text = data?.content?.[0]?.text;
    if (typeof text !== "string" || !text.trim()) {
      throw new AIServiceError(
        "AI_MALFORMED_OUTPUT",
        "Anthropic returned an empty or malformed message response.",
        502
      );
    }

    return {
      text,
      model: data?.model || model,
      provider: "anthropic",
      usage: {
        promptTokens: data?.usage?.input_tokens,
        completionTokens: data?.usage?.output_tokens,
        totalTokens:
          data?.usage?.input_tokens !== undefined && data?.usage?.output_tokens !== undefined
            ? data.usage.input_tokens + data.usage.output_tokens
            : undefined
      }
    };
  }
}
