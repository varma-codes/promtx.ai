export interface RAGDocumentChunk {
  id: string;
  documentId: string;
  content: string;
  metadata: Record<string, unknown>;
  similarityScore?: number;
}

export interface RAGRetrievalQuery {
  query: string;
  platformId?: string;
  categoryId?: string;
  topK?: number;
  requestingUserId?: string | null;
}

export interface RAGEngineService {
  retrieveRelevantContext(query: RAGRetrievalQuery): Promise<RAGDocumentChunk[]>;
}
