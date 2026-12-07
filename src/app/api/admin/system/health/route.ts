import { getEnvironmentReadiness } from "@/config/env";
import { apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const readiness = getEnvironmentReadiness();
  const jobs = sharedIngestionManager.listJobs();

  return apiSuccess(
    {
      apiStatus: "operational",
      database: readiness.supabaseConfigured ? "configured" : "not_configured",
      aiProvider: readiness.aiProviderConfigured ? "configured" : "not_configured",
      ragService: readiness.ragEnabled ? "enabled" : "standby",
      backgroundJobs: {
        total: jobs.length,
        failed: jobs.filter((j) => j.status === "failed").length,
        pending: jobs.filter((j) => j.status === "pending" || j.status === "processing").length
      },
      checkedAt: new Date().toISOString()
    },
    "System health retrieved."
  );
}
