import { getServerEnv } from "@/config/env";
import type { RerankInput, RerankResult } from "@/types";
import type { RerankingService } from "@/services/ai/provider.interface";
import type { FetchLike } from "@/services/ai/providers";

export class CohereRerankProvider implements RerankingService {
  constructor(
    private readonly config: {
      apiKey: string;
      timeoutMs: number;
      fetchImpl?: FetchLike;
    }
  ) {}

  async rerank(input: RerankInput): Promise<RerankResult[]> {
    const fetchFn = this.config.fetchImpl ?? fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const res = await fetchFn("https://api.cohere.com/v1/rerank", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model: "rerank-english-v3.0",
          query: input.query,
          documents: input.documents,
          top_n: input.topK ?? input.documents.length
        })
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`Rerank HTTP ${res.status}`);
      const data = await res.json();
      return (data?.results || []).map((r: { index: number; relevance_score: number }) => ({
        index: r.index,
        score: r.relevance_score,
        document: input.documents[r.index]
      }));
    } catch {
      clearTimeout(timer);
      return [];
    }
  }
}

export function getActiveRerankingService(fetchImpl?: FetchLike): RerankingService | null {
  const env = getServerEnv();
  if (!env.AI_RERANK_API_KEY) return null;
  return new CohereRerankProvider({
    apiKey: env.AI_RERANK_API_KEY,
    timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
    fetchImpl
  });
}
