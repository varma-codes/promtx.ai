import { getServerEnv } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

export async function POST() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Subscription cancellation requires Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const adminDb = createSupabaseAdminClient() as unknown as {
      from: (t: string) => {
        update: (r: Record<string, unknown>) => {
          eq: (k: string, v: string) => {
            select: (c: string) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
          };
        };
      };
    } | null;

    if (!adminDb) {
      return apiError(
        "SERVICE_ROLE_REQUIRED",
        "Subscription cancellation requires SUPABASE_SERVICE_ROLE_KEY on the server.",
        503
      );
    }

    const { data, error } = await adminDb
      .from("user_subscriptions")
      .update({
        cancel_at_period_end: true,
        canceled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("user_id", user.userId)
      .select("id");

    if (error) return apiError("DB_ERROR", error.message, 500);
    if (!data || data.length === 0) {
      return apiError("NOT_FOUND", "No active subscription found for this account.", 404);
    }
    return apiSuccess({ cancelAtPeriodEnd: true }, "Subscription scheduled for cancellation at period end.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Cancellation failed.", 500);
  }
}
