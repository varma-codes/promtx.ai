import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase required.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = await request.json();
    const supabase = createSupabaseServerClient();
    const { error } = await (supabase as unknown as {
      from: (t: string) => { update: (r: Record<string, unknown>) => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
    })
      .from("prompt_tags")
      .update({ name: body.name, color: body.color })
      .eq("id", context.params.id)
      .eq("user_id", user.userId);

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess({ updated: true }, "Tag updated.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to update tag.", 500);
  }
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Supabase required.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient();
    const { error } = await (supabase as unknown as {
      from: (t: string) => { delete: () => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
    })
      .from("prompt_tags")
      .delete()
      .eq("id", context.params.id)
      .eq("user_id", user.userId);

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess({ deleted: true }, "Tag deleted.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to delete tag.", 500);
  }
}
