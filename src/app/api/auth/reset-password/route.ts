import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";

const resetSchema = z.object({ email: z.string().email() });

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase Auth is not configured.", 503);
  }
  try {
    const { email } = resetSchema.parse(await request.json());
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${env.NEXT_PUBLIC_APP_URL}/login`
    });
    if (error) return apiError("AUTH_ERROR", error.message, 400);
    return apiSuccess({ sent: true }, "Password reset email dispatched if account exists.");
  } catch (err) {
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", "Valid email is required.", 400);
    return apiError("INTERNAL_ERROR", "Password reset failed.", 500);
  }
}
