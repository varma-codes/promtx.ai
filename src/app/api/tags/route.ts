import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

const tagSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().trim().max(20).optional()
});

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Tags require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient();
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { order: (col: string, opts: { ascending: boolean }) => Promise<{ data: unknown[]; error: { message: string } | null }> } } };
    })
      .from("prompt_tags")
      .select("*")
      .eq("user_id", user.userId)
      .order("name", { ascending: true });

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess(data || [], "Tags retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to list tags.", 500);
  }
}

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Tags require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = tagSchema.parse(await request.json());
    const supabase = createSupabaseServerClient();
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => { insert: (r: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } } };
    })
      .from("prompt_tags")
      .insert({ user_id: user.userId, name: body.name, color: body.color || "#22d3ee" })
      .select()
      .single();

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess(data, "Tag created.", 201);
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid tag.", 400);
    return apiError("INTERNAL_ERROR", "Failed to create tag.", 500);
  }
}
