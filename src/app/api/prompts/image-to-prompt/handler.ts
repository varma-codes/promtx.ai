import { ZodError } from "zod";
import { getServerEnv } from "@/config/env";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { validateImageUpload } from "@/lib/validation/media-validation";
import { AIServiceError } from "@/services/ai/errors";
import { generatePromptFromImage } from "@/services/ai/image-to-prompt-service";
import type { VisionService } from "@/services/ai/provider.interface";
import {
  enforceUserUsageQuota,
  QuotaExceededError,
  sharedUsageEngine
} from "@/services/subscriptions/usage-engine";

const imageLimiter = new SlidingWindowRateLimiter(20, 60_000);

export interface ImageToPromptHandlerDeps {
  visionService?: VisionService;
  rateLimiter?: SlidingWindowRateLimiter;
  requireAuth?: boolean;
  authenticateRequest?: (request: Request) => Promise<{ userId: string } | null>;
}

export function createImageToPromptHandler(deps: ImageToPromptHandlerDeps = {}) {
  const limiter = deps.rateLimiter ?? imageLimiter;

  return async function handleImageToPrompt(request: Request): Promise<Response> {
    const requestId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let reservedInMemory = false;
    try {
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
          { error: { code: "UNAUTHORIZED", message: "Authentication is required for image-to-prompt." } },
          { status: 401 }
        );
      }
      const userId = authResult?.userId ?? null;
      const clientKey = userId
        ? `image:user:${userId}`
        : `image:ip:${request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local"}`;
      const rate = limiter.check(clientKey);
      if (!rate.allowed) {
        return Response.json(
          { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many image-to-prompt requests. Please wait." } },
          { status: 429 }
        );
      }

      const contentType = request.headers.get("content-type") || "";
      let payload: Record<string, unknown>;

      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        const file = form.get("image");
        if (!(file instanceof File)) {
          return Response.json(
            { error: { code: "MISSING_FILE", message: "Upload an image file." } },
            { status: 400 }
          );
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const validation = validateImageUpload({
          mimeType: file.type,
          sizeBytes: file.size,
          bytes
        });
        if (!validation.valid) {
          return Response.json(
            { error: { code: "INVALID_IMAGE", message: validation.error } },
            { status: 400 }
          );
        }
        const base64 = Buffer.from(bytes).toString("base64");
        payload = {
          imageDataUrl: `data:${file.type};base64,${base64}`,
          platformId: String(form.get("platformId") || "midjourney"),
          style: String(form.get("style") || "detailed"),
          outputLanguage: String(form.get("outputLanguage") || "English")
        };
      } else {
        payload = await request.json();
        const dataUrl = String(payload?.imageDataUrl || "");
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) {
          return Response.json(
            { error: { code: "INVALID_IMAGE", message: "Image must be a valid base64 data URL." } },
            { status: 400 }
          );
        }
        const rawBytes = Buffer.from(match[2], "base64");
        const validation = validateImageUpload({
          mimeType: match[1],
          sizeBytes: rawBytes.length,
          bytes: new Uint8Array(rawBytes)
        });
        if (!validation.valid) {
          return Response.json(
            { error: { code: "INVALID_IMAGE", message: validation.error } },
            { status: 400 }
          );
        }
      }

      if (userId) {
        const quotaRes = await enforceUserUsageQuota({
          userId,
          category: "image",
          feature: "image-to-prompt",
          requestId
        });
        reservedInMemory = !quotaRes.persisted;
      }

      const data = await generatePromptFromImage(payload, { visionService: deps.visionService });
      if (reservedInMemory) sharedUsageEngine.markCompleted(requestId);
      return Response.json({ data }, { status: 200 });
    } catch (error) {
      if (reservedInMemory) sharedUsageEngine.rollbackReservation(requestId);
      if (error instanceof QuotaExceededError) {
        return Response.json(
          { error: { code: error.code, message: error.message } },
          { status: error.statusCode }
        );
      }
      if (error instanceof ZodError) {
        return Response.json(
          { error: { code: "VALIDATION_ERROR", message: error.issues[0]?.message || "Invalid input." } },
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
        { error: { code: "INTERNAL_ERROR", message: error instanceof Error ? error.message : "Failed." } },
        { status: 500 }
      );
    }
  };
}
