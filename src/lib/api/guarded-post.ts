import { ZodError } from "zod";
import { getServerEnv } from "@/config/env";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { AIServiceError } from "@/services/ai/errors";
import type { EnhancePromptDependencies } from "@/services/ai/enhancement-engine";
import {
  enforceUserUsageQuota,
  QuotaExceededError,
  sharedUsageEngine
} from "@/services/subscriptions/usage-engine";
import type { UsageCategory } from "@/config/plans";

export interface GuardedPostDeps extends EnhancePromptDependencies {
  rateLimiter?: SlidingWindowRateLimiter;
  requireAuth?: boolean;
  authenticateRequest?: (request: Request) => Promise<{ userId: string } | null>;
  usageCategory?: UsageCategory;
}

const sharedLimiter = new SlidingWindowRateLimiter(30, 60_000);
const inFlight = new Set<string>();

function getClientKey(request: Request, userId?: string | null): string {
  if (userId) return `user:${userId}`;
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return `ip:${fwd.split(",")[0].trim()}`;
  return `ip:${request.headers.get("x-real-ip") || "local"}`;
}

async function resolveDefaultUser(request: Request, deps: GuardedPostDeps): Promise<{ userId: string } | null> {
  if (deps.authenticateRequest) {
    return deps.authenticateRequest(request);
  }
  const user = await getAuthenticatedUserFromSupabase();
  if (!user || user.accountStatus !== "active") return null;
  return { userId: user.userId };
}

export function createGuardedPostHandler<TResult>(
  actionName: string,
  executor: (body: unknown, deps: GuardedPostDeps, userId: string | null) => Promise<TResult>,
  deps: GuardedPostDeps = {}
) {
  const limiter = deps.rateLimiter ?? sharedLimiter;

  return async function handlePost(request: Request): Promise<Response> {
    const env = getServerEnv();
    const requireAuth = deps.requireAuth ?? env.REQUIRE_AUTH_FOR_ENHANCE === "true";

    const authResult =
      requireAuth || deps.authenticateRequest || (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
        ? await resolveDefaultUser(request, deps)
        : null;

    if (requireAuth && !authResult) {
      return Response.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: `Authentication is required for ${actionName}.`
          }
        },
        { status: 401 }
      );
    }
    const userId = authResult?.userId ?? null;

    const clientKey = `${actionName}:${getClientKey(request, userId)}`;
    const rate = limiter.check(clientKey);
    if (!rate.allowed) {
      const retrySec = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
      return Response.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Rate limit exceeded. Please wait before submitting again."
          }
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retrySec),
            "X-RateLimit-Limit": String(rate.limit),
            "X-RateLimit-Remaining": "0"
          }
        }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } },
        { status: 400 }
      );
    }

    const dedupeKey = `${clientKey}:${JSON.stringify(body)}`;
    if (inFlight.has(dedupeKey)) {
      return Response.json(
        {
          error: {
            code: "DUPLICATE_IN_FLIGHT",
            message: "An identical request is already being processed."
          }
        },
        { status: 409 }
      );
    }

    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let reservedInMemory = false;
    inFlight.add(dedupeKey);
    try {
      if (userId) {
        const quotaRes = await enforceUserUsageQuota({
          userId,
          category: deps.usageCategory ?? "prompt",
          feature: actionName,
          requestId
        });
        reservedInMemory = !quotaRes.persisted;
      }

      const data = await executor(body, { ...deps, requestingUserId: deps.requestingUserId ?? userId }, userId);
      if (reservedInMemory) {
        sharedUsageEngine.markCompleted(requestId);
      }

      return Response.json(
        { data },
        {
          status: 200,
          headers: {
            "X-RateLimit-Limit": String(rate.limit),
            "X-RateLimit-Remaining": String(rate.remaining)
          }
        }
      );
    } catch (error) {
      if (reservedInMemory) {
        sharedUsageEngine.rollbackReservation(requestId);
      }
      if (error instanceof QuotaExceededError) {
        return Response.json(
          { error: { code: error.code, message: error.message } },
          { status: error.statusCode }
        );
      }
      if (error instanceof ZodError) {
        return Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: error.issues[0]?.message ?? "Invalid request parameters.",
              issues: error.issues
            }
          },
          { status: 400 }
        );
      }
      if (error instanceof AIServiceError) {
        return Response.json(
          { error: { code: error.code, message: error.message } },
          { status: error.statusCode }
        );
      }
      return Response.json(
        {
          error: {
            code: "INTERNAL_ERROR",
            message: error instanceof Error ? error.message : "Unexpected server error."
          }
        },
        { status: 500 }
      );
    } finally {
      inFlight.delete(dedupeKey);
    }
  };
}
