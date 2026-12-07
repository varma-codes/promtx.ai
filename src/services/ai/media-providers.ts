import { SUPPORTED_LANGUAGES } from "@/config/i18n";
import type { AIProviderId, SpeechTranscriptionInput, VisionAnalysisInput } from "@/types";
import type { SpeechTranscriptionService, VisionService } from "./provider.interface";
import { AIServiceError } from "./errors";
import type { FetchLike } from "./providers";

const LANGUAGE_NAME_TO_ISO: Record<string, string> = {
  ...Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.name.toLowerCase(), l.code])),
  ...Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code.toLowerCase(), l.code])),
  spanish: "es",
  french: "fr",
  german: "de",
  japanese: "ja",
  chinese: "zh",
  portuguese: "pt",
  korean: "ko"
};

function toWhisperLanguageCode(language?: string): string | undefined {
  if (!language) return undefined;
  const trimmed = language.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (/^[a-z]{2}$/.test(trimmed)) return trimmed;
  if (/^[a-z]{2}-[a-z]{2}$/.test(trimmed)) return trimmed.slice(0, 2);
  return LANGUAGE_NAME_TO_ISO[trimmed];
}

export class OpenAIVisionProvider implements VisionService {
  readonly providerId: AIProviderId = "openai";

  constructor(
    private readonly config: {
      apiKey: string;
      model: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  get model(): string {
    return this.config.model;
  }

  async analyzeImage(input: VisionAnalysisInput): Promise<{ description: string }> {
    const fetchFn = this.config.fetchImpl ?? fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetchFn("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0.2,
          max_tokens: 1800,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: input.instruction || "Analyze this image and return JSON."
                },
                {
                  type: "image_url",
                  image_url: { url: input.imageBase64OrUrl }
                }
              ]
            }
          ]
        })
      });
      clearTimeout(timer);

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new AIServiceError(
          "AI_PROVIDER_ERROR",
          `Vision API error HTTP ${response.status}: ${text.slice(0, 200)}`,
          502
        );
      }
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new AIServiceError("AI_MALFORMED_OUTPUT", "Empty vision analysis output.", 502);
      }
      return { description: content };
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof AIServiceError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIServiceError("AI_TIMEOUT", "Vision analysis timed out.", 504);
      }
      throw new AIServiceError(
        "AI_PROVIDER_ERROR",
        error instanceof Error ? error.message : "Vision request failed.",
        502
      );
    }
  }
}

export class GeminiVisionProvider implements VisionService {
  readonly providerId: AIProviderId = "gemini";

  constructor(
    private readonly config: {
      apiKey: string;
      model: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  get model(): string {
    return this.config.model;
  }

  async analyzeImage(input: VisionAnalysisInput): Promise<{ description: string }> {
    const fetchFn = this.config.fetchImpl ?? fetch;
    const match = input.imageBase64OrUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new AIServiceError("AI_PROVIDER_ERROR", "Expected base64 data URL for Gemini vision.", 400);
    }
    const [, mimeType, base64Data] = match;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.config.model
    )}:generateContent?key=${encodeURIComponent(this.config.apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetchFn(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: input.instruction || "Analyze this image and return JSON." },
                { inlineData: { mimeType, data: base64Data } }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json"
          }
        })
      });
      clearTimeout(timer);
      if (!response.ok) {
        const txt = await response.text().catch(() => "");
        throw new AIServiceError("AI_PROVIDER_ERROR", `Gemini Vision HTTP ${response.status}: ${txt.slice(0, 200)}`, 502);
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string" || !text.trim()) {
        throw new AIServiceError("AI_MALFORMED_OUTPUT", "Empty Gemini vision output.", 502);
      }
      return { description: text };
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof AIServiceError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIServiceError("AI_TIMEOUT", "Gemini vision request timed out.", 504);
      }
      throw new AIServiceError("AI_PROVIDER_ERROR", error instanceof Error ? error.message : "Vision error", 502);
    }
  }
}

export class OpenAISpeechProvider implements SpeechTranscriptionService {
  constructor(
    private readonly config: {
      apiKey: string;
      model: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async transcribe(input: SpeechTranscriptionInput): Promise<{ transcript: string }> {
    const fetchFn = this.config.fetchImpl ?? fetch;
    const form = new FormData();
    const blob = new Blob([input.audioBuffer], { type: input.mimeType });
    form.append("file", blob, "recording.webm");
    form.append("model", this.config.model);
    const isoLang = toWhisperLanguageCode(input.language);
    if (isoLang) {
      form.append("language", isoLang);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetchFn("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        signal: controller.signal,
        headers: { Authorization: `Bearer ${this.config.apiKey}` },
        body: form
      });
      clearTimeout(timer);

      if (!response.ok) {
        const txt = await response.text().catch(() => "");
        throw new AIServiceError("AI_PROVIDER_ERROR", `Speech API HTTP ${response.status}: ${txt.slice(0, 200)}`, 502);
      }
      const data = await response.json();
      if (typeof data?.text !== "string" || !data.text.trim()) {
        throw new AIServiceError("AI_MALFORMED_OUTPUT", "Transcription returned empty text.", 502);
      }
      return { transcript: data.text.trim() };
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof AIServiceError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIServiceError("AI_TIMEOUT", "Speech transcription timed out.", 504);
      }
      throw new AIServiceError("AI_PROVIDER_ERROR", error instanceof Error ? error.message : "Speech error", 502);
    }
  }
}

export class GeminiSpeechProvider implements SpeechTranscriptionService {
  constructor(
    private readonly config: {
      apiKey: string;
      model: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async transcribe(input: SpeechTranscriptionInput): Promise<{ transcript: string }> {
    const fetchFn = this.config.fetchImpl ?? fetch;
    const base64Audio = Buffer.from(input.audioBuffer).toString("base64");
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.config.model
    )}:generateContent?key=${encodeURIComponent(this.config.apiKey)}`;
    const langHint = input.language ? ` The spoken language is ${input.language}.` : "";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetchFn(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Transcribe the following audio accurately into plain text without commentary or markdown.${langHint}`
                },
                {
                  inlineData: {
                    mimeType: input.mimeType || "audio/webm",
                    data: base64Audio
                  }
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1
          }
        })
      });
      clearTimeout(timer);

      if (!response.ok) {
        const txt = await response.text().catch(() => "");
        throw new AIServiceError("AI_PROVIDER_ERROR", `Gemini Speech HTTP ${response.status}: ${txt.slice(0, 200)}`, 502);
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text !== "string" || !text.trim()) {
        throw new AIServiceError("AI_MALFORMED_OUTPUT", "Gemini transcription returned empty text.", 502);
      }
      return { transcript: text.trim() };
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof AIServiceError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIServiceError("AI_TIMEOUT", "Gemini speech transcription timed out.", 504);
      }
      throw new AIServiceError("AI_PROVIDER_ERROR", error instanceof Error ? error.message : "Speech error", 502);
    }
  }
}
