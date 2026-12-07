import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Transaction history requires Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => {
            order: (col: string, opts: { ascending: boolean }) => Promise<{ data: unknown[] | null }>;
          };
        };
      };
    };
    const [txs, invoices] = await Promise.all([
      supabase.from("payment_transactions").select("*").eq("user_id", user.userId).order("created_at", { ascending: false }),
      supabase.from("invoices").select("*").eq("user_id", user.userId).order("issued_at", { ascending: false })
    ]);
    return apiSuccess({ transactions: txs.data || [], invoices: invoices.data || [] }, "Transactions retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load transactions.", 500);
  }
}
