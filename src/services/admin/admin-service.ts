import { getServerEnv } from "@/config/env";
import type { UserRole } from "@/lib/auth/auth-service";

export function validateAdminRoleTransition(params: {
  actorUserId: string;
  targetUserId: string;
  currentTargetRole: UserRole;
  newRole: UserRole;
  totalAdminCount: number;
}): { allowed: boolean; reason?: string } {
  if (
    params.currentTargetRole === "admin" &&
    params.newRole !== "admin" &&
    params.totalAdminCount <= 1
  ) {
    return {
      allowed: false,
      reason: "Cannot remove the last authorized administrator."
    };
  }
  return { allowed: true };
}

export function getSafeProviderStatuses() {
  const env = getServerEnv();
  return [
    {
      id: "openai",
      name: "OpenAI",
      configured: Boolean(env.OPENAI_API_KEY),
      activeDefault: env.AI_DEFAULT_PROVIDER === "openai",
      model: env.AI_DEFAULT_PROVIDER === "openai" ? env.AI_DEFAULT_MODEL || "gpt-4o-mini" : "gpt-4o-mini",
      capabilities: ["text", "vision", "embeddings", "speech"]
    },
    {
      id: "gemini",
      name: "Google Gemini",
      configured: Boolean(env.GEMINI_API_KEY),
      activeDefault: env.AI_DEFAULT_PROVIDER === "gemini",
      model: env.AI_DEFAULT_PROVIDER === "gemini" ? env.AI_DEFAULT_MODEL || "gemini-3.5-flash-lite" : "gemini-3.5-flash-lite",
      capabilities: ["text", "vision", "embeddings"]
    },
    {
      id: "anthropic",
      name: "Anthropic Claude",
      configured: Boolean(env.ANTHROPIC_API_KEY),
      activeDefault: env.AI_DEFAULT_PROVIDER === "anthropic",
      model: env.AI_DEFAULT_PROVIDER === "anthropic" ? env.AI_DEFAULT_MODEL || "claude-3-5-sonnet-latest" : "claude-3-5-sonnet-latest",
      capabilities: ["text"]
    },
    {
      id: "custom",
      name: "Custom OpenAI-Compatible",
      configured: Boolean(env.AI_CUSTOM_BASE_URL && env.AI_CUSTOM_API_KEY),
      activeDefault: env.AI_DEFAULT_PROVIDER === "custom",
      model: env.AI_DEFAULT_MODEL || "custom",
      capabilities: ["text"]
    }
  ];
}
