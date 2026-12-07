import { apiSuccess } from "@/lib/api/response";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

export async function GET() {
  const user = await getAuthenticatedUserFromSupabase();
  return apiSuccess({ authenticated: Boolean(user), user }, "Session status retrieved.");
}
