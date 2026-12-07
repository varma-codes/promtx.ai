import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAlternativesPostHandler } from "./handler";

async function authenticateWithSupabase() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? { userId: data.user.id } : null;
}

export const POST = createAlternativesPostHandler({ authenticateRequest: authenticateWithSupabase });
