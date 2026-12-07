import type { AIProviderId, PromptUsageMetrics } from "@/types";

const MODEL_PRICING_PER_1K_USD: Record<string, { input: number; output: number }> = {
  "rule-based-v2": { input: 0, output: 0 },
  "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
  "gpt-4o": { input: 0.0025, output: 0.01 },
  "gemini-2.5-flash": { input: 0.00015, output: 0.0006 },
  "gemini-3.5-flash-lite": { input: 0.00015, output: 0.0006 },
  "gemini-2.5-pro": { input: 0.00125, output: 0.005 },
  "claude-3-5-sonnet-latest": { input: 0.003, output: 0.015 },
  "claude-3-5-haiku-latest": { input: 0.0008, output: 0.004 }
};

export function estimateCostUsd(
  model: string,
  promptTokens?: number,
  completionTokens?: number
): number | undefined {
  if (promptTokens === undefined || completionTokens === undefined) {
    return undefined;
  }
  const pricing = MODEL_PRICING_PER_1K_USD[model];
  if (!pricing) return undefined;

  const cost =
    (promptTokens / 1000) * pricing.input + (completionTokens / 1000) * pricing.output;
  return Number(cost.toFixed(6));
}

export function buildUsageMetrics(params: {
  provider: AIProviderId;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs: number;
}): PromptUsageMetrics {
  const totalTokens =
    params.totalTokens ??
    (params.promptTokens !== undefined && params.completionTokens !== undefined
      ? params.promptTokens + params.completionTokens
      : undefined);

  return {
    provider: params.provider,
    model: params.model,
    promptTokens: params.promptTokens,
    completionTokens: params.completionTokens,
    totalTokens,
    estimatedCostUsd: estimateCostUsd(params.model, params.promptTokens, params.completionTokens),
    latencyMs: params.latencyMs
  };
}
