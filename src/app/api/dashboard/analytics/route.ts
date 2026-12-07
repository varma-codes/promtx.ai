import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { getCurrentBillingPeriod } from "@/services/subscriptions/subscription-service";
import {
  aggregateUserAnalytics,
  type PromptRowSummary,
  type UsageRowSummary
} from "@/services/dashboard/user-dashboard-service";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Usage analytics requires Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => {
            eq?: (k2: string, v2: string) => Promise<{ data: unknown[] | null }>;
            single?: () => Promise<{ data: Record<string, unknown> | null }>;
          } & Promise<{ data: unknown[] | null }>;
        };
      };
    };

    const [promptsRes, usageRes, subRes] = await Promise.all([
      supabase.from("prompts").select("id, platform_id, category_id, source_type, created_at").eq("user_id", user.userId),
      supabase.from("usage_records").select("usage_category, quantity, created_at").eq("user_id", user.userId).eq!("billing_period", getCurrentBillingPeriod()),
      supabase.from("user_subscriptions").select("plan_id").eq("user_id", user.userId).single!()
    ]);

    const analytics = aggregateUserAnalytics({
      prompts: (promptsRes.data || []) as PromptRowSummary[],
      usageRows: (usageRes.data || []) as UsageRowSummary[],
      planId: String(subRes.data?.plan_id || "free")
    });

    return apiSuccess(analytics, "User analytics retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load user analytics.", 500);
  }
}
