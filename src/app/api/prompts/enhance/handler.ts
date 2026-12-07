import { ZodError } from "zod";
import { getServerEnv } from "@/config/env";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { AIServiceError } from "@/services/ai/errors";
import { enhancePrompt, type EnhancePromptDependencies } from "@/services/ai/enhancement-engine";
import {
  enforceUserUsageQuota,
  QuotaExceededError,
  sharedUsageEngine
} from "@/services/subscriptions/usage-engine";

export interface EnhanceHandlerDeps extends EnhancePromptDependencies {
  rateLimiter?: SlidingWindowRateLimiter;
  requireAuth?: boolean;
  authenticateRequest?: (request: Request) => Promise<{ userId: string } | null>;
  logUsage?: (entry: {
    userId: string | null;
    provider: string;
    model: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    estimatedCostUsd?: number;
    latencyMs: number;
  }) => Promise<void>;
}

const defaultRateLimiter = new SlidingWindowRateLimiter(20, 60_000);
const inFlightRequests = new Set<string>();

function getClientIdentifier(request: Request, userId?: string | null): string {
  if (userId) return `user:${userId}`;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return `ip:${forwarded.split(",")[0].trim()}`;
  return `ip:${request.headers.get("x-real-ip") || "local"}`;
}

export function createEnhancePostHandler(deps: EnhanceHandlerDeps = {}) {
  const limiter = deps.rateLimiter ?? defaultRateLimiter;

  return async function handleEnhancePost(request: Request): Promise<Response> {
    const env = getServerEnv();
    const requireAuth = deps.requireAuth ?? env.REQUIRE_AUTH_FOR_ENHANCE === "true";

    let authResult: { userId: string } | null = null;
    if (deps.authenticateRequest) {
      authResult = await deps.authenticateRequest(request);
    } else if (requireAuth || (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
      const user = await getAuthenticatedUserFromSupabase();
      if (user && user.accountStatus === "active") {
        authResult = { userId: user.userId };
      }
    }

    if (requireAuth && !authResult) {
      return Response.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication is required to enhance prompts."
          }
        },
        { status: 401 }
      );
    }
    const userId = authResult?.userId ?? null;

    const clientKey = getClientIdentifier(request, userId);
    const rateCheck = limiter.check(clientKey);
    if (!rateCheck.allowed) {
      const retryAfterSec = Math.max(1, Math.ceil((rateCheck.resetAt - Date.now()) / 1000));
      return Response.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many prompt enhancement requests. Please wait before trying again."
          }
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSec),
            "X-RateLimit-Limit": String(rateCheck.limit),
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
        {
          error: {
            code: "INVALID_JSON",
            message: "Request body must be valid JSON."
          }
        },
        { status: 400 }
      );
    }

    const dedupeKey = `${clientKey}:${JSON.stringify(body)}`;
    if (inFlightRequests.has(dedupeKey)) {
      return Response.json(
        {
          error: {
            code: "DUPLICATE_IN_FLIGHT",
            message: "An identical prompt enhancement request is already in progress."
          }
        },
        { status: 409 }
      );
    }

    const requestId = `enh_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let reservedInMemory = false;
    inFlightRequests.add(dedupeKey);
    try {
      if (userId) {
        const quotaRes = await enforceUserUsageQuota({
          userId,
          category: "prompt",
          feature: "enhance",
          requestId
        });
        reservedInMemory = !quotaRes.persisted;
      }

      const result = await enhancePrompt(body, {
        llmService: deps.llmService,
        ragService: deps.ragService,
        requestingUserId: deps.requestingUserId ?? userId
      });

      if (reservedInMemory) {
        sharedUsageEngine.markCompleted(requestId);
      }

      if (deps.logUsage) {
        await deps.logUsage({
          userId,
          provider: result.usage.provider,
          model: result.usage.model,
          promptTokens: result.usage.promptTokens,
          completionTokens: result.usage.completionTokens,
          totalTokens: result.usage.totalTokens,
          estimatedCostUsd: result.usage.estimatedCostUsd,
          latencyMs: result.usage.latencyMs
        });
      }

      return Response.json(
        { data: result },
        {
          status: 200,
          headers: {
            "X-RateLimit-Limit": String(rateCheck.limit),
            "X-RateLimit-Remaining": String(rateCheck.remaining)
          }
        }
      );
    } catch (error) {
      if (reservedInMemory) {
        sharedUsageEngine.rollbackReservation(requestId);
      }
      if (error instanceof QuotaExceededError) {
        return Response.json(
          {
            error: {
              code: error.code,
              message: error.message
            }
          },
          { status: error.statusCode }
        );
      }
      if (error instanceof ZodError) {
        return Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: error.issues[0]?.message ?? "Invalid prompt enhancement input.",
              issues: error.issues
            }
          },
          { status: 400 }
        );
      }

      if (error instanceof AIServiceError) {
        return Response.json(
          {
            error: {
              code: error.code,
              message: error.message
            }
          },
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
      inFlightRequests.delete(dedupeKey);
    }
  };
}
