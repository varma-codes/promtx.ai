import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type UserRole = "user" | "moderator" | "admin";

export interface AuthenticatedUser {
  userId: string;
  email?: string;
  role: UserRole;
  accountStatus: "active" | "suspended" | "disabled";
}

export class AuthError extends Error {
  constructor(
    public readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "ACCOUNT_DISABLED" | "AUTH_NOT_CONFIGURED",
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export function isEmailAdmin(email?: string): boolean {
  if (!email) return false;
  const env = getServerEnv();
  const admins = env.ADMIN_EMAILS.split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

export async function getAuthenticatedUserFromSupabase(): Promise<AuthenticatedUser | null> {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }

  let role: UserRole = isEmailAdmin(data.user.email) ? "admin" : "user";
  let accountStatus: AuthenticatedUser["accountStatus"] = "active";

  try {
    const { data: roleRow } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: { role?: string } | null }> } } };
    })
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .single();

    if (roleRow?.role === "admin" || roleRow?.role === "moderator" || roleRow?.role === "user") {
      role = roleRow.role;
    }

    const { data: profileRow } = await (supabase as unknown as {
      from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: { account_status?: string } | null }> } } };
    })
      .from("profiles")
      .select("account_status")
      .eq("id", data.user.id)
      .single();

    if (
      profileRow?.account_status === "suspended" ||
      profileRow?.account_status === "disabled"
    ) {
      accountStatus = profileRow.account_status;
    }
  } catch {
    // Fallback to default role if tables aren't migrated yet
  }

  return {
    userId: data.user.id,
    email: data.user.email,
    role,
    accountStatus
  };
}

export function assertActiveUser(user: AuthenticatedUser | null): AuthenticatedUser {
  if (!user) {
    throw new AuthError("UNAUTHORIZED", "Authentication is required.", 401);
  }
  if (user.accountStatus !== "active") {
    throw new AuthError(
      "ACCOUNT_DISABLED",
      `Account is ${user.accountStatus}. Contact support.`,
      403
    );
  }
  return user;
}

export function assertAdminUser(user: AuthenticatedUser | null): AuthenticatedUser {
  const active = assertActiveUser(user);
  if (active.role !== "admin") {
    throw new AuthError("FORBIDDEN", "Administrator privileges are required.", 403);
  }
  return active;
}
