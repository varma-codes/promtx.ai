import type { RAGSettings } from "@/types";

export const DEFAULT_RAG_SETTINGS: RAGSettings = {
  chunkingMethod: "heading",
  chunkSize: 800,
  chunkOverlap: 120,
  minChunkSize: 100,
  maxChunkSize: 1800,
  vectorCandidateCount: 20,
  keywordCandidateCount: 20,
  finalCandidateCount: 5,
  similarityThreshold: 0.2,
  vectorWeight: 0.6,
  keywordWeight: 0.4,
  rrfK: 60,
  enableReranking: false,
  maxContextTokens: 1500
};

let activeSettings: RAGSettings = { ...DEFAULT_RAG_SETTINGS };

export function getRAGSettings(): RAGSettings {
  return { ...activeSettings };
}

export function updateRAGSettings(patch: Partial<RAGSettings>): RAGSettings {
  activeSettings = { ...activeSettings, ...patch };
  return { ...activeSettings };
}
