import { apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { getSafeProviderStatuses } from "@/services/admin/admin-service";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;
  return apiSuccess(getSafeProviderStatuses(), "AI provider statuses retrieved.");
}
