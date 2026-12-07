import type {
  KnowledgeAccessScope,
  KnowledgeSourceType,
  RAGChunkRecord,
  RAGIngestionJob,
  RAGKnowledgeSource
} from "@/types";
import type { EmbeddingService } from "@/services/ai/provider.interface";
import { computeChecksum } from "./security";
import { parseDocumentContent } from "./document-parser";
import { chunkDocumentText } from "./chunker";
import { getRAGSettings } from "./settings";
import { getActiveEmbeddingService } from "./embeddings";
import { HybridRAGEngine, sharedRAGEngine } from "./retrieval-engine";

export class RAGIngestionManager {
  private readonly sources = new Map<string, RAGKnowledgeSource>();
  private readonly rawPayloads = new Map<string, { bytes?: Uint8Array; rawText?: string }>();
  private readonly jobs = new Map<string, RAGIngestionJob>();

  constructor(
    private readonly engine: HybridRAGEngine = sharedRAGEngine,
    private readonly embeddingService?: EmbeddingService | null
  ) {}

  listSources(): RAGKnowledgeSource[] {
    return Array.from(this.sources.values());
  }

  getSource(id: string): RAGKnowledgeSource | undefined {
    return this.sources.get(id);
  }

  listJobs(): RAGIngestionJob[] {
    return Array.from(this.jobs.values());
  }

  getJob(id: string): RAGIngestionJob | undefined {
    return this.jobs.get(id);
  }

  enqueueSource(params: {
    title: string;
    fileNameOrUrl: string;
    fileType: KnowledgeSourceType;
    categoryId: string;
    platformId?: string;
    description?: string;
    ownerId: string | null;
    accessScope: KnowledgeAccessScope;
    bytes?: Uint8Array;
    rawText?: string;
  }): { source: RAGKnowledgeSource; job: RAGIngestionJob; duplicate: boolean } {
    const checksum = computeChecksum(params.bytes ?? params.rawText ?? params.fileNameOrUrl);
    const existing = Array.from(this.sources.values()).find(
      (s) => s.checksum === checksum && s.ownerId === params.ownerId
    );
    if (existing) {
      const existingJob = Array.from(this.jobs.values()).find((j) => j.sourceId === existing.id)!;
      return { source: existing, job: existingJob, duplicate: true };
    }

    const now = new Date().toISOString();
    const source: RAGKnowledgeSource = {
      id: `rag_src_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: params.title,
      fileNameOrUrl: params.fileNameOrUrl,
      fileType: params.fileType,
      categoryId: params.categoryId,
      platformId: params.platformId,
      description: params.description,
      ownerId: params.ownerId,
      accessScope: params.accessScope,
      status: "pending",
      version: 1,
      checksum,
      createdAt: now,
      updatedAt: now
    };
    this.sources.set(source.id, source);
    this.rawPayloads.set(source.id, { bytes: params.bytes, rawText: params.rawText });

    const job: RAGIngestionJob = {
      id: `rag_job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceId: source.id,
      status: "pending",
      attempts: 0,
      maxAttempts: 3,
      createdAt: now
    };
    this.jobs.set(job.id, job);

    return { source, job, duplicate: false };
  }

  async processJob(jobId: string): Promise<RAGIngestionJob> {
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    const source = this.sources.get(job.sourceId);
    if (!source) throw new Error(`Source ${job.sourceId} not found.`);
    const payload = this.rawPayloads.get(source.id);
    if (!payload) throw new Error(`Payload for ${source.id} missing.`);

    job.status = "processing";
    job.attempts += 1;
    job.startedAt = new Date().toISOString();
    source.status = "processing";
    source.updatedAt = job.startedAt;

    try {
      const parsed = parseDocumentContent({
        fileType: source.fileType,
        bytes: payload.bytes,
        rawText: payload.rawText
      });

      if (parsed.requiresOcr || !parsed.text) {
        throw new Error(parsed.warnings[0] || "No extractable text found in document.");
      }

      const settings = getRAGSettings();
      const rawChunks = chunkDocumentText(parsed.text, {
        method: settings.chunkingMethod,
        chunkSize: settings.chunkSize,
        chunkOverlap: settings.chunkOverlap,
        minChunkSize: settings.minChunkSize,
        maxChunkSize: settings.maxChunkSize
      });

      const embSvc =
        this.embeddingService !== undefined
          ? this.embeddingService
          : getActiveEmbeddingService();

      let vectors: number[][] = [];
      let embeddingModel = "keyword-only";
      if (embSvc && rawChunks.length > 0) {
        const embOut = await embSvc.embed({ texts: rawChunks.map((c) => c.text) });
        vectors = embOut.vectors;
        embeddingModel = embOut.model;
      }

      // Remove old chunks if reprocessing
      this.engine.removeChunksBySource(source.id);

      const chunkRecords: RAGChunkRecord[] = rawChunks.map((c, idx) => ({
        id: `${source.id}_v${source.version}_c${idx}`,
        sourceId: source.id,
        chunkIndex: c.chunkIndex,
        text: c.text,
        documentTitle: source.title,
        categoryId: source.categoryId,
        platformId: source.platformId,
        heading: c.heading,
        sourceUrl: source.fileType === "url" ? source.fileNameOrUrl : undefined,
        sourceVersion: source.version,
        accessScope: source.accessScope,
        ownerId: source.ownerId,
        embedding: vectors[idx],
        embeddingModel,
        embeddingVersion: "v1",
        createdAt: new Date().toISOString()
      }));

      this.engine.addChunks(chunkRecords);

      source.status = "completed";
      source.errorMessage = null;
      source.updatedAt = new Date().toISOString();
      job.status = "completed";
      job.errorMessage = null;
      job.completedAt = source.updatedAt;
      return job;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Ingestion failed";
      source.status = "failed";
      source.errorMessage = msg;
      source.updatedAt = new Date().toISOString();
      job.status = "failed";
      job.errorMessage = msg;
      return job;
    }
  }

  async reprocessSource(sourceId: string): Promise<RAGIngestionJob> {
    const source = this.sources.get(sourceId);
    if (!source) throw new Error("Source not found.");
    source.version += 1;
    source.status = "reprocessing";
    const job: RAGIngestionJob = {
      id: `rag_job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceId: source.id,
      status: "reprocessing",
      attempts: 0,
      maxAttempts: 3,
      createdAt: new Date().toISOString()
    };
    this.jobs.set(job.id, job);
    return this.processJob(job.id);
  }

  deleteSource(sourceId: string): boolean {
    this.engine.removeChunksBySource(sourceId);
    this.rawPayloads.delete(sourceId);
    return this.sources.delete(sourceId);
  }
}

export const sharedIngestionManager = new RAGIngestionManager();
