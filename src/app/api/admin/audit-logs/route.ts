import { apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { listRecentAdminAudits } from "@/services/admin/audit-service";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;
  return apiSuccess(listRecentAdminAudits(), "Audit logs retrieved.");
}
