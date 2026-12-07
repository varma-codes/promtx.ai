import type {
  RAGAssembledContext,
  RAGChunkRecord,
  RAGRetrievedCandidate,
  RetrievalMethod
} from "@/types";
import type { EmbeddingService, RerankingService } from "@/services/ai/provider.interface";
import type { RAGDocumentChunk, RAGEngineService, RAGRetrievalQuery } from "./rag.interface";
import { cosineSimilarity, getActiveEmbeddingService } from "./embeddings";
import { getActiveRerankingService } from "./reranker";
import { assembleRAGContext } from "./context-assembler";
import { getRAGSettings } from "./settings";

export interface HybridRetrievalFilter {
  query: string;
  platformId?: string;
  categoryId?: string;
  sourceId?: string;
  requestingUserId?: string | null;
  topK?: number;
  method?: RetrievalMethod;
}

export interface RetrievalAnalyticsEntry {
  categoryId?: string;
  platformId?: string;
  searchMethod: RetrievalMethod;
  rerankingUsed: boolean;
  resultCount: number;
  latencyMs: number;
  createdAt: string;
}

function keywordScoreText(query: string, text: string): number {
  const queryTerms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
  if (queryTerms.length === 0) return 0;
  const lower = text.toLowerCase();
  let hits = 0;
  for (const term of queryTerms) {
    if (lower.includes(term)) hits++;
  }
  return hits / queryTerms.length;
}

export class HybridRAGEngine implements RAGEngineService {
  private readonly chunks: RAGChunkRecord[] = [];
  private readonly logs: RetrievalAnalyticsEntry[] = [];

  constructor(
    private readonly deps: {
      embeddingService?: EmbeddingService | null;
      rerankingService?: RerankingService | null;
    } = {}
  ) {}

  addChunks(newChunks: RAGChunkRecord[]) {
    this.chunks.push(...newChunks);
  }

  removeChunksBySource(sourceId: string) {
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      if (this.chunks[i].sourceId === sourceId) {
        this.chunks.splice(i, 1);
      }
    }
  }

  getAllChunks(): readonly RAGChunkRecord[] {
    return this.chunks;
  }

  getAnalyticsLogs(): readonly RetrievalAnalyticsEntry[] {
    return this.logs;
  }

  async retrieveAndAssemble(filter: HybridRetrievalFilter): Promise<RAGAssembledContext> {
    const startedAt = Date.now();
    const settings = getRAGSettings();
    const method: RetrievalMethod = filter.method ?? "hybrid";

    // 1. Metadata + Permission Filtering
    const authorized = this.chunks.filter((chunk) => {
      if (chunk.accessScope === "private" && chunk.ownerId !== filter.requestingUserId) {
        return false;
      }
      if (filter.sourceId && chunk.sourceId !== filter.sourceId) return false;
      if (filter.categoryId && chunk.categoryId !== filter.categoryId) return false;
      if (filter.platformId && chunk.platformId && chunk.platformId !== filter.platformId) {
        return false;
      }
      return true;
    });

    if (authorized.length === 0) {
      this.logs.push({
        categoryId: filter.categoryId,
        platformId: filter.platformId,
        searchMethod: method,
        rerankingUsed: false,
        resultCount: 0,
        latencyMs: Date.now() - startedAt,
        createdAt: new Date().toISOString()
      });
      return assembleRAGContext({
        query: filter.query,
        candidates: [],
        maxContextTokens: settings.maxContextTokens,
        retrievalMethod: method,
        rerankingUsed: false
      });
    }

    // 2. Vector Search (when embeddings exist & embedding service is available)
    const vecRanks = new Map<string, { rank: number; score: number }>();
    const embSvc =
      this.deps.embeddingService !== undefined
        ? this.deps.embeddingService
        : getActiveEmbeddingService();

    if ((method === "vector" || method === "hybrid") && embSvc) {
      const embeddedChunks = authorized.filter((c) => Array.isArray(c.embedding) && c.embedding.length > 0);
      if (embeddedChunks.length > 0) {
        try {
          const qEmb = await embSvc.embed({ texts: [filter.query] });
          const qVec = qEmb.vectors[0];
          const scored = embeddedChunks
            .map((c) => ({
              id: c.id,
              score: cosineSimilarity(qVec, c.embedding!)
            }))
            .filter((s) => s.score >= settings.similarityThreshold)
            .sort((a, b) => b.score - a.score)
            .slice(0, settings.vectorCandidateCount);
          scored.forEach((s, idx) => vecRanks.set(s.id, { rank: idx + 1, score: s.score }));
        } catch {
          // Graceful fallback to keyword search if embedding provider fails
        }
      }
    }

    // 3. Keyword Search
    const kwRanks = new Map<string, { rank: number; score: number }>();
    if (method === "keyword" || method === "hybrid" || vecRanks.size === 0) {
      const kwScored = authorized
        .map((c) => ({ id: c.id, score: keywordScoreText(filter.query, `${c.heading || ""} ${c.text}`) }))
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, settings.keywordCandidateCount);
      kwScored.forEach((s, idx) => kwRanks.set(s.id, { rank: idx + 1, score: s.score }));
    }

    // 4. Reciprocal Rank Fusion (RRF)
    const candidates: RAGRetrievedCandidate[] = [];
    for (const chunk of authorized) {
      const v = vecRanks.get(chunk.id);
      const k = kwRanks.get(chunk.id);
      if (!v && !k) continue;
      const fusedScore =
        (v ? settings.vectorWeight / (settings.rrfK + v.rank) : 0) +
        (k ? settings.keywordWeight / (settings.rrfK + k.rank) : 0);

      candidates.push({
        chunk,
        vectorScore: v?.score,
        keywordScore: k?.score,
        fusedScore,
        retrievalMethod: method
      });
    }

    candidates.sort((a, b) => b.fusedScore - a.fusedScore);
    let topCandidates = candidates.slice(0, filter.topK ?? settings.finalCandidateCount);

    // 5. Optional Reranking
    let rerankingUsed = false;
    const reranker =
      this.deps.rerankingService !== undefined
        ? this.deps.rerankingService
        : settings.enableReranking
          ? getActiveRerankingService()
          : null;

    if (reranker && topCandidates.length > 1) {
      const reranked = await reranker.rerank({
        query: filter.query,
        documents: topCandidates.map((c) => c.chunk.text),
        topK: topCandidates.length
      });
      if (reranked.length > 0) {
        rerankingUsed = true;
        topCandidates = reranked.map((r) => ({
          ...topCandidates[r.index],
          rerankScore: r.score
        }));
      }
    }

    this.logs.push({
      categoryId: filter.categoryId,
      platformId: filter.platformId,
      searchMethod: method,
      rerankingUsed,
      resultCount: topCandidates.length,
      latencyMs: Date.now() - startedAt,
      createdAt: new Date().toISOString()
    });

    return assembleRAGContext({
      query: filter.query,
      candidates: topCandidates,
      maxContextTokens: settings.maxContextTokens,
      retrievalMethod: method,
      rerankingUsed
    });
  }

  async retrieveRelevantContext(query: RAGRetrievalQuery): Promise<RAGDocumentChunk[]> {
    const assembled = await this.retrieveAndAssemble({
      query: query.query,
      platformId: query.platformId,
      categoryId: query.categoryId,
      requestingUserId: query.requestingUserId,
      topK: query.topK
    });
    return assembled.citations.map((c, idx) => ({
      id: `${c.sourceId}_${idx}`,
      documentId: c.sourceId,
      content: assembled.contextText,
      metadata: {
        documentTitle: c.documentTitle,
        categoryId: c.categoryId,
        platformId: c.platformId,
        heading: c.heading,
        pageNumber: c.pageNumber,
        sourceUrl: c.sourceUrl,
        sourceVersion: c.sourceVersion
      },
      similarityScore: c.relevanceScore
    }));
  }
}

export const sharedRAGEngine = new HybridRAGEngine();
