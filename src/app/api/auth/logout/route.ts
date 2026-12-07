import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";

export async function POST() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase Auth is not configured.", 503);
  }
  const supabase = createSupabaseServerClient();
  await supabase.auth.signOut();
  return apiSuccess({ signedOut: true }, "Signed out successfully.");
}
