import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Notifications require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (k: string, v: string) => {
            order: (col: string, opts: { ascending: boolean }) => Promise<{ data: unknown[] | null }>;
          };
        };
      };
    };

    const [notifs, announcements] = await Promise.all([
      supabase.from("notification_records").select("*").eq("user_id", user.userId).order("created_at", { ascending: false }),
      supabase.from("system_announcements").select("*").eq("is_published", "true").order("created_at", { ascending: false })
    ]);

    return apiSuccess(
      { notifications: notifs.data || [], announcements: announcements.data || [] },
      "Notifications retrieved."
    );
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to load notifications.", 500);
  }
}

export async function PATCH(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError("SUPABASE_NOT_CONFIGURED", "Notifications require Supabase configuration.", 503);
  }
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = await request.json();
    const supabase = createSupabaseServerClient() as unknown as {
      from: (t: string) => {
        update: (r: Record<string, unknown>) => {
          eq: (k: string, v: string) => { eq?: (k2: string, v2: string) => Promise<unknown> } & Promise<unknown>;
        };
      };
    };

    if (body.markAllRead) {
      await supabase.from("notification_records").update({ is_read: true }).eq("user_id", user.userId);
    } else if (body.id) {
      await supabase.from("notification_records").update({ is_read: true }).eq("id", String(body.id)).eq!("user_id", user.userId);
    }
    return apiSuccess({ updated: true }, "Notifications updated.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    return apiError("INTERNAL_ERROR", "Failed to update notifications.", 500);
  }
}
