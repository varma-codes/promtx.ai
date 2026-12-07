import { createAdminGuard } from "@/lib/auth/admin-guard";
import { GET as getRagAnalytics } from "../../../rag/analytics/route";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;
  return getRagAnalytics();
}
