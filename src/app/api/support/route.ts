import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(150),
  category: z.string().trim().min(2).max(50).default("general"),
  message: z.string().trim().min(10).max(4000)
});

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Support tickets require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { order: (col: string, opts: { ascending: boolean }) => Promise<{ data: unknown[] | null }> } } };
    };
    const { data } = await supabase.from("support_tickets").select("*").eq("user_id", user.userId).order("created_at", { ascending: false });
    return apiSuccess(data || [], "Support tickets retrieved.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load tickets.", 500);
  }
}

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Support tickets require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = ticketSchema.parse(await request.json());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => { insert: (r: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } } };
    };
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: user.userId,
        subject: body.subject,
        category: body.category,
        message: body.message
      })
      .select()
      .single();

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess(data, "Support request submitted.", 201);
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid support ticket.", 400);
    return apiError("INTERNAL_ERROR", "Failed to submit support ticket.", 500);
  }
}
