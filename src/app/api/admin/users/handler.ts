import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createAdminGuard, type AdminGuardDeps } from "@/lib/auth/admin-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { validateAdminRoleTransition } from "@/services/admin/admin-service";
import { recordAdminAudit } from "@/services/admin/audit-service";
import type { UserRole } from "@/lib/auth/auth-service";

const patchUserSchema = z.object({
  targetUserId: z.string().min(1),
  action: z.enum(["suspend", "reactivate", "assign_role"]),
  newRole: z.enum(["user", "moderator", "admin"]).optional(),
  currentTargetRole: z.enum(["user", "moderator", "admin"]).optional(),
  totalAdminCount: z.number().int().min(1).optional()
});

type AdminUsersDeps = AdminGuardDeps & {
  persistAction?: (params: {
    actorUserId: string;
    targetUserId: string;
    action: "suspend" | "reactivate" | "assign_role";
    newRole?: UserRole;
  }) => Promise<void>;
};

export function createAdminUsersPatchHandler(deps: AdminUsersDeps = {}) {
  const verifyAdmin = createAdminGuard(deps);

  return async function handleAdminUserPatch(request: Request): Promise<Response> {
    const auth = await verifyAdmin();
    if (!auth.ok) return auth.response;

    try {
      const body = patchUserSchema.parse(await request.json());
      const adminDb = createSupabaseAdminClient() as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (k: string, v: string) => Promise<{ data: Array<{ user_id?: string; role?: string }> | null; error: { message: string } | null }>;
          };
          update: (r: Record<string, unknown>) => {
            eq: (k: string, v: string) => Promise<{ error: { message: string } | null }>;
          };
          upsert: (r: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
          insert: (r: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
        };
      } | null;

      if (body.action === "assign_role") {
        if (!body.newRole) {
          return apiError("VALIDATION_ERROR", "newRole is required for assign_role.", 400);
        }

        let currentTargetRole = (body.currentTargetRole ?? "user") as UserRole;
        let totalAdminCount = body.totalAdminCount ?? 1;

        if (adminDb) {
          const [targetRoleRes, adminsRes] = await Promise.all([
            adminDb.from("user_roles").select("role").eq("user_id", body.targetUserId),
            adminDb.from("user_roles").select("user_id").eq("role", "admin")
          ]);
          const dbRole = targetRoleRes.data?.[0]?.role;
          if (dbRole === "user" || dbRole === "moderator" || dbRole === "admin") {
            currentTargetRole = dbRole;
          }
          if (adminsRes.data) {
            totalAdminCount = Math.max(1, adminsRes.data.length);
          }
        }

        const check = validateAdminRoleTransition({
          actorUserId: auth.user.userId,
          targetUserId: body.targetUserId,
          currentTargetRole,
          newRole: body.newRole,
          totalAdminCount
        });
        if (!check.allowed) {
          return apiError("LAST_ADMIN_PROTECTED", check.reason || "Action blocked.", 409);
        }
      }

      if (deps.persistAction) {
        await deps.persistAction({
          actorUserId: auth.user.userId,
          targetUserId: body.targetUserId,
          action: body.action,
          newRole: body.newRole
        });
      } else if (adminDb) {
        const now = new Date().toISOString();
        if (body.action === "suspend" || body.action === "reactivate") {
          const nextStatus = body.action === "suspend" ? "suspended" : "active";
          const { error } = await adminDb
            .from("profiles")
            .update({ account_status: nextStatus, updated_at: now })
            .eq("id", body.targetUserId);
          if (error) return apiError("DB_ERROR", error.message, 500);
        } else if (body.action === "assign_role" && body.newRole) {
          const { error } = await adminDb.from("user_roles").upsert({
            user_id: body.targetUserId,
            role: body.newRole,
            assigned_by: auth.user.userId,
            updated_at: now
          });
          if (error) return apiError("DB_ERROR", error.message, 500);
        }

        await adminDb.from("admin_audit_logs").insert({
          admin_user_id: auth.user.userId,
          action: `USER_${body.action.toUpperCase()}`,
          target_type: "user",
          target_id: body.targetUserId,
          details: body.newRole ? { newRole: body.newRole } : {}
        });
      }

      const audit = recordAdminAudit({
        adminUserId: auth.user.userId,
        action: `USER_${body.action.toUpperCase()}`,
        targetType: "user",
        targetId: body.targetUserId,
        details: body.newRole ? { newRole: body.newRole } : undefined
      });

      return apiSuccess({ updated: true, persisted: Boolean(adminDb || deps.persistAction), audit }, "Administrative user action recorded.");
    } catch (err) {
      if (err instanceof z.ZodError) {
        return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid payload.", 400);
      }
      return apiError("INTERNAL_ERROR", "Admin user update failed.", 500);
    }
  };
}
