import { getServerEnv } from "@/config/env";
import type { EmbeddingInput, EmbeddingOutput } from "@/types";
import type { EmbeddingService } from "@/services/ai/provider.interface";
import { AIServiceError } from "@/services/ai/errors";
import type { FetchLike } from "@/services/ai/providers";

const embeddingCache = new Map<string, number[]>();

export class OpenAIEmbeddingProvider implements EmbeddingService {
  constructor(
    private readonly config: {
      apiKey: string;
      model: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async embed(input: EmbeddingInput): Promise<EmbeddingOutput> {
    const model = input.model || this.config.model;
    const uncachedTexts: string[] = [];
    const results: Array<number[] | null> = input.texts.map((t) => {
      const hit = embeddingCache.get(`${model}:${t}`);
      if (hit) return hit;
      uncachedTexts.push(t);
      return null;
    });

    if (uncachedTexts.length > 0) {
      const fetchFn = this.config.fetchImpl ?? fetch;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

      try {
        const res = await fetchFn("https://api.openai.com/v1/embeddings", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.config.apiKey}`
          },
          body: JSON.stringify({ model, input: uncachedTexts })
        });
        clearTimeout(timer);

        if (!res.ok) {
          const msg = await res.text().catch(() => "");
          throw new AIServiceError("AI_PROVIDER_ERROR", `Embedding API HTTP ${res.status}: ${msg.slice(0, 200)}`, 502);
        }
        const data = await res.json();
        const vectors: number[][] = (data?.data || []).map((d: { embedding: number[] }) => d.embedding);
        if (vectors.length !== uncachedTexts.length) {
          throw new AIServiceError("AI_MALFORMED_OUTPUT", "Embedding vector count mismatch.", 502);
        }

        let vIdx = 0;
        for (let i = 0; i < results.length; i++) {
          if (results[i] === null) {
            const vec = vectors[vIdx++];
            embeddingCache.set(`${model}:${input.texts[i]}`, vec);
            results[i] = vec;
          }
        }
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof AIServiceError) throw err;
        throw new AIServiceError(
          "AI_PROVIDER_ERROR",
          err instanceof Error ? err.message : "Embedding request failed.",
          502
        );
      }
    }

    const finalVectors = results as number[][];
    return {
      vectors: finalVectors,
      model,
      dimensions: finalVectors[0]?.length || 0
    };
  }
}

export function getActiveEmbeddingService(fetchImpl?: FetchLike): EmbeddingService | null {
  const env = getServerEnv();
  if (!env.OPENAI_API_KEY) return null;
  return new OpenAIEmbeddingProvider({
    apiKey: env.OPENAI_API_KEY,
    model: env.AI_EMBEDDING_MODEL || "text-embedding-3-small",
    timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
    fetchImpl
  });
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
