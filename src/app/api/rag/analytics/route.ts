import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";
import { sharedRAGEngine } from "@/services/rag/retrieval-engine";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const sources = sharedIngestionManager.listSources();
  const jobs = sharedIngestionManager.listJobs();
  const chunks = sharedRAGEngine.getAllChunks();
  const logs = sharedRAGEngine.getAnalyticsLogs();

  const avgLatencyMs =
    logs.length > 0
      ? Math.round(logs.reduce((acc, l) => acc + l.latencyMs, 0) / logs.length)
      : 0;

  return NextResponse.json({
    knowledgeBase: {
      totalDocuments: sources.length,
      totalChunks: chunks.length,
      totalEmbeddings: chunks.filter((c) => Array.isArray(c.embedding) && c.embedding.length > 0).length,
      completedDocuments: sources.filter((s) => s.status === "completed").length,
      failedDocuments: sources.filter((s) => s.status === "failed").length,
      pendingJobs: jobs.filter((j) => j.status === "pending" || j.status === "processing").length
    },
    retrieval: {
      requestCount: logs.length,
      avgLatencyMs,
      rerankingUsedCount: logs.filter((l) => l.rerankingUsed).length
    }
  });
}
