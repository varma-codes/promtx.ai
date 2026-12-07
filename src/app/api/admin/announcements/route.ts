import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { recordAdminAudit } from "@/services/admin/audit-service";

const verifyAdmin = createAdminGuard();

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(2000),
  targetAudience: z.enum(["all", "free", "pro", "premium"]).default("all"),
  isPublished: z.boolean().default(true)
});

export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = announcementSchema.parse(await request.json());
    recordAdminAudit({
      adminUserId: auth.user.userId,
      action: "CREATE_ANNOUNCEMENT",
      targetType: "system_announcements",
      details: { title: body.title, targetAudience: body.targetAudience }
    });

    const env = getServerEnv();
    if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return apiError("SUPABASE_NOT_CONFIGURED", "Supabase required to persist announcements.", 503);
    }
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => { insert: (r: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } } };
    };
    const { data, error } = await supabase
      .from("system_announcements")
      .insert({
        title: body.title,
        message: body.message,
        target_audience: body.targetAudience,
        is_published: body.isPublished,
        created_by: auth.user.userId
      })
      .select()
      .single();

    if (error) return apiError("DB_ERROR", error.message, 500);
    return apiSuccess(data, "Announcement published.", 201);
  } catch (err) {
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid input.", 400);
    return apiError("INTERNAL_ERROR", "Failed to create announcement.", 500);
  }
}
