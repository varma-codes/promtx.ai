import { apiSuccess } from "@/lib/api/response";
import { createAdminGuard, type AdminGuardDeps } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";
import { sharedRAGEngine } from "@/services/rag/retrieval-engine";
import { SEED_TEMPLATES } from "@/config/templates-seed";
import { getSafeProviderStatuses } from "@/services/admin/admin-service";
import { listRecentAdminAudits } from "@/services/admin/audit-service";

export function createAdminOverviewHandler(deps: AdminGuardDeps = {}) {
  const verifyAdmin = createAdminGuard(deps);

  return async function handleAdminOverview(): Promise<Response> {
    const auth = await verifyAdmin();
    if (!auth.ok) return auth.response;

    const ragSources = sharedIngestionManager.listSources();
    const ragChunks = sharedRAGEngine.getAllChunks();
    const providers = getSafeProviderStatuses();

    return apiSuccess(
      {
        adminUserId: auth.user.userId,
        rag: {
          totalDocuments: ragSources.length,
          totalChunks: ragChunks.length,
          failedDocuments: ragSources.filter((s) => s.status === "failed").length
        },
        templates: {
          seedCount: SEED_TEMPLATES.length
        },
        providers,
        recentAudits: listRecentAdminAudits().slice(-10)
      },
      "Admin overview retrieved."
    );
  };
}
