import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

const deleteSchema = z.object({
  confirm: z.literal(true),
  reason: z.string().trim().max(500).optional()
});

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Account deletion requests require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = deleteSchema.parse(await request.json());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => { insert: (r: Record<string, unknown>) => Promise<{ error: { message: string } | null }> };
    };
    const { error } = await supabase
      .from("account_deletion_requests")
      .insert({ user_id: user.userId, reason: body.reason || null });

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess(
      {
        requested: true,
        retentionNote:
          "Prompt data will be queued for deletion; verified payment/invoice records are retained as required by accounting regulations."
      },
      "Account deletion request recorded.",
      201
    );
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", "Explicit confirmation is required.", 400);
    return apiError("INTERNAL_ERROR", "Failed to record deletion request.", 500);
  }
}
