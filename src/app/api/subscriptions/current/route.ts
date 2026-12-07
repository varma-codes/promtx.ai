import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { getPlanById } from "@/services/subscriptions/subscription-service";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiSuccess({ plan: getPlanById("free"), status: "active", source: "default" }, "Default free plan.");
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient();
    const { data } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: Record<string, unknown> | null }> } } };
    })
      .from("user_subscriptions")
      .select("*")
      .eq("user_id", user.userId)
      .single();

    const planId = String(data?.plan_id || "free");
    return apiSuccess({ subscription: data, plan: getPlanById(planId) }, "Current subscription retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load subscription.", 500);
  }
}
