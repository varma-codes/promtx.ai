import { apiError } from "@/lib/api/response";
import { logEvent } from "@/lib/logger";
import {
  assertAdminUser,
  AuthError,
  getAuthenticatedUserFromSupabase,
  type AuthenticatedUser
} from "./auth-service";

export interface AdminGuardDeps {
  getUser?: () => Promise<AuthenticatedUser | null>;
}

export function createAdminGuard(deps: AdminGuardDeps = {}) {
  return async function verifyAdmin(): Promise<
    { ok: true; user: AuthenticatedUser } | { ok: false; response: Response }
  > {
    try {
      const user = deps.getUser
        ? await deps.getUser()
        : await getAuthenticatedUserFromSupabase();
      const admin = assertAdminUser(user);
      return { ok: true, user: admin };
    } catch (err) {
      if (err instanceof AuthError) {
        logEvent("warn", "admin_access_denied", {
          code: err.code,
          statusCode: err.statusCode
        });
        return {
          ok: false,
          response: apiError(err.code, err.message, err.statusCode)
        };
      }
      return {
        ok: false,
        response: apiError("INTERNAL_ERROR", "Authorization check failed.", 500)
      };
    }
  };
}
