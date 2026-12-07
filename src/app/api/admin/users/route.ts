import { getServerEnv } from "@/config/env";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { createAdminUsersPatchHandler } from "./handler";

const verifyAdmin = createAdminGuard();

export async function GET(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiSuccess({ items: [], total: 0, note: "Supabase not configured." }, "No user database connected.");
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() || "";
  const status = searchParams.get("status");

  const supabase = (createSupabaseAdminClient() ?? createSupabaseServerClient()) as unknown as {
    from: (t: string) => { select: (c: string) => Promise<{ data: Array<Record<string, unknown>> | null; error: { message: string } | null }> };
  };
  const { data, error } = await supabase.from("profiles").select("*");
  if (error) {
    return apiError("DB_ERROR", error.message, 500);
  }
  const filtered = (data || []).filter((u) => {
    if (status && status !== "all" && u.account_status !== status) return false;
    if (q && !`${u.id} ${u.display_name || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return apiSuccess({ items: filtered, total: filtered.length }, "Users retrieved.");
}

export const PATCH = createAdminUsersPatchHandler();
