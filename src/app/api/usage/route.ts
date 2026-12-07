import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { getCurrentBillingPeriod, isWithinUsageQuota } from "@/services/subscriptions/subscription-service";

export async function GET() {
  const period = getCurrentBillingPeriod();
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Usage tracking requires Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => {
            eq?: (k2: string, v2: string) => Promise<{ data: Array<{ usage_category: string; quantity: number }> | null }>;
            single?: () => Promise<{ data: { plan_id?: string; status?: string; current_period_end?: string | null } | null }>;
          };
        };
      };
    };

    const [usageRes, subRes] = await Promise.all([
      supabase.from("usage_records").select("usage_category, quantity").eq("user_id", user.userId).eq!("billing_period", period),
      supabase.from("user_subscriptions").select("plan_id, status, current_period_end").eq("user_id", user.userId).single!()
    ]);

    let planId = String(subRes.data?.plan_id || "free");
    if (
      subRes.data?.status === "expired" ||
      (subRes.data?.status === "canceled" &&
        subRes.data.current_period_end &&
        new Date(subRes.data.current_period_end).getTime() < Date.now())
    ) {
      planId = "free";
    }

    const promptCount = (usageRes.data || [])
      .filter((r) => r.usage_category === "prompt")
      .reduce((acc, r) => acc + r.quantity, 0);

    return apiSuccess(
      {
        billingPeriod: period,
        planId,
        promptUsage: promptCount,
        quota: isWithinUsageQuota({ planId, currentUsageCount: promptCount, usageCategory: "prompt" })
      },
      "Usage retrieved."
    );
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load usage.", 500);
  }
}
