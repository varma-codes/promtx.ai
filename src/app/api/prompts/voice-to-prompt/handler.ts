import { ZodError } from "zod";
import { getServerEnv } from "@/config/env";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { validateAudioUpload } from "@/lib/validation/media-validation";
import { AIServiceError } from "@/services/ai/errors";
import {
  transcribeAudioBuffer,
  transformVoiceTranscriptToPrompt,
  type VoiceToPromptDeps
} from "@/services/ai/voice-to-prompt-service";
import {
  enforceUserUsageQuota,
  QuotaExceededError,
  sharedUsageEngine
} from "@/services/subscriptions/usage-engine";

const voiceLimiter = new SlidingWindowRateLimiter(20, 60_000);

export interface VoiceToPromptHandlerDeps extends VoiceToPromptDeps {
  rateLimiter?: SlidingWindowRateLimiter;
  requireAuth?: boolean;
  authenticateRequest?: (request: Request) => Promise<{ userId: string } | null>;
}

export function createVoiceToPromptHandler(deps: VoiceToPromptHandlerDeps = {}) {
  const limiter = deps.rateLimiter ?? voiceLimiter;

  return async function handleVoiceToPrompt(request: Request): Promise<Response> {
    const requestId = `vox_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
          { error: { code: "UNAUTHORIZED", message: "Authentication is required for voice-to-prompt." } },
          { status: 401 }
        );
      }
      const userId = authResult?.userId ?? null;
      const clientKey = userId
        ? `voice:user:${userId}`
        : `voice:ip:${request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local"}`;
      const rate = limiter.check(clientKey);
      if (!rate.allowed) {
        return Response.json(
          { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many voice-to-prompt requests. Please wait." } },
          { status: 429 }
        );
      }

      if (userId) {
        const quotaRes = await enforceUserUsageQuota({
          userId,
          category: "voice",
          feature: "voice-to-prompt",
          requestId
        });
        reservedInMemory = !quotaRes.persisted;
      }

      const contentType = request.headers.get("content-type") || "";
      let payload: Record<string, unknown>;

      if (contentType.includes("multipart/form-data")) {
        const form = await request.formData();
        const audio = form.get("audio");
        if (!(audio instanceof File)) {
          if (reservedInMemory) sharedUsageEngine.rollbackReservation(requestId);
          return Response.json(
            { error: { code: "MISSING_AUDIO", message: "Upload an audio recording." } },
            { status: 400 }
          );
        }
        const check = validateAudioUpload({ mimeType: audio.type, sizeBytes: audio.size });
        if (!check.valid) {
          if (reservedInMemory) sharedUsageEngine.rollbackReservation(requestId);
          return Response.json(
            { error: { code: "INVALID_AUDIO", message: check.error } },
            { status: 400 }
          );
        }
        const spokenLanguage = String(form.get("spokenLanguage") || "English");
        const transcript = await transcribeAudioBuffer(
          {
            audioBuffer: await audio.arrayBuffer(),
            mimeType: audio.type,
            language: spokenLanguage
          },
          { speechService: deps.speechService }
        );
        payload = {
          transcript,
          spokenLanguage,
          outputLanguage: String(form.get("outputLanguage") || "English"),
          platformId: String(form.get("platformId") || "chatgpt"),
          categoryId: String(form.get("categoryId") || "general-professional"),
          style: String(form.get("style") || "professional"),
          depth: String(form.get("depth") || "standard")
        };
      } else {
        payload = await request.json();
      }

      const data = await transformVoiceTranscriptToPrompt(payload, {
        ...deps,
        requestingUserId: deps.requestingUserId ?? userId
      });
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
