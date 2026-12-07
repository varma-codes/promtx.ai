export type KnowledgeSourceType = "pdf" | "docx" | "txt" | "md" | "csv" | "url" | "manual";
export type IngestionStatus = "pending" | "processing" | "completed" | "failed" | "reprocessing";
export type KnowledgeAccessScope = "public" | "private" | "admin";
export type ChunkingMethod = "fixed" | "recursive" | "paragraph" | "heading" | "semantic";
export type RetrievalMethod = "vector" | "keyword" | "hybrid";

export interface RAGKnowledgeCategory {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
}

export interface RAGKnowledgeSource {
  id: string;
  title: string;
  fileNameOrUrl: string;
  fileType: KnowledgeSourceType;
  categoryId: string;
  platformId?: string;
  description?: string;
  ownerId: string | null;
  accessScope: KnowledgeAccessScope;
  status: IngestionStatus;
  version: number;
  checksum: string;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RAGChunkRecord {
  id: string;
  sourceId: string;
  chunkIndex: number;
  text: string;
  documentTitle: string;
  categoryId: string;
  platformId?: string;
  heading?: string;
  pageNumber?: number;
  sourceUrl?: string;
  sourceVersion: number;
  accessScope: KnowledgeAccessScope;
  ownerId?: string | null;
  embedding?: number[];
  embeddingModel?: string;
  embeddingVersion?: string;
  createdAt: string;
}

export interface RAGIngestionJob {
  id: string;
  sourceId: string;
  status: IngestionStatus;
  attempts: number;
  maxAttempts: number;
  errorMessage?: string | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface RAGSettings {
  chunkingMethod: ChunkingMethod;
  chunkSize: number;
  chunkOverlap: number;
  minChunkSize: number;
  maxChunkSize: number;
  vectorCandidateCount: number;
  keywordCandidateCount: number;
  finalCandidateCount: number;
  similarityThreshold: number;
  vectorWeight: number;
  keywordWeight: number;
  rrfK: number;
  enableReranking: boolean;
  maxContextTokens: number;
}

export interface RAGRetrievedCandidate {
  chunk: RAGChunkRecord;
  vectorScore?: number;
  keywordScore?: number;
  fusedScore: number;
  rerankScore?: number;
  retrievalMethod: RetrievalMethod;
}

export interface RAGSourceCitation {
  sourceId: string;
  documentTitle: string;
  categoryId: string;
  platformId?: string;
  heading?: string;
  pageNumber?: number;
  sourceUrl?: string;
  sourceVersion: number;
  relevanceScore?: number;
}

export interface RAGAssembledContext {
  query: string;
  contextText: string;
  citations: RAGSourceCitation[];
  retrievalMethod: RetrievalMethod;
  rerankingUsed: boolean;
  estimatedTokens: number;
  selectedCategories: string[];
  hasSuspiciousContent: boolean;
}
