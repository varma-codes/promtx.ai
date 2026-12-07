import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  avatarUrl: z.string().url().max(500).optional()
});

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "User profiles require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient();
    const { data } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: unknown }> } } };
    })
      .from("profiles")
      .select("*")
      .eq("id", user.userId)
      .single();

    return apiSuccess({ user, profile: data }, "Profile retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to fetch profile.", 500);
  }
}

export async function PATCH(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "User profiles require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = updateProfileSchema.parse(await request.json());
    const supabase = createSupabaseServerClient();
    const { error } = await (supabase as unknown as {
      from: (t: string) => { update: (r: Record<string, unknown>) => { eq: (k: string, v: string) => Promise<{ error: { message: string } | null }> } };
    })
      .from("profiles")
      .update({
        ...(body.displayName !== undefined ? { display_name: body.displayName } : {}),
        ...(body.avatarUrl !== undefined ? { avatar_url: body.avatarUrl } : {}),
        updated_at: new Date().toISOString()
      })
      .eq("id", user.userId);

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess({ updated: true }, "Profile updated.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid input.", 400);
    return apiError("INTERNAL_ERROR", "Failed to update profile.", 500);
  }
}
