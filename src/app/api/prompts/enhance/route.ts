import { getServerEnv } from "@/config/env";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createEnhancePostHandler } from "./handler";

const env = getServerEnv();
const routeLimiter = new SlidingWindowRateLimiter(
  env.RATE_LIMIT_MAX_REQUESTS,
  env.RATE_LIMIT_WINDOW_MS
);

async function authenticateWithSupabase() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { userId: data.user.id } : null;
}

export const POST = createEnhancePostHandler({
  rateLimiter: routeLimiter,
  authenticateRequest: authenticateWithSupabase
});
