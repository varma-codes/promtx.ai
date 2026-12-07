import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().default("PromptX AI"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional().default("")
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  DATABASE_URL: z.string().optional().default(""),
  AI_DEFAULT_PROVIDER: z.enum(["openai", "gemini", "anthropic", "custom"]).default("gemini"),
  AI_DEFAULT_MODEL: z.string().optional().default(""),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(2000).max(120000).default(30000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(4).default(2),
  OPENAI_API_KEY: z.string().optional().default(""),
  GEMINI_API_KEY: z.string().optional().default(""),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  AI_CUSTOM_BASE_URL: z.string().optional().default(""),
  AI_CUSTOM_API_KEY: z.string().optional().default(""),
  AI_EMBEDDING_PROVIDER: z.string().optional().default("gemini"),
  AI_EMBEDDING_MODEL: z.string().optional().default(""),
  AI_VISION_MODEL: z.string().optional().default(""),
  AI_SPEECH_MODEL: z.string().optional().default(""),
  AI_RERANK_PROVIDER: z.string().optional().default(""),
  AI_RERANK_API_KEY: z.string().optional().default(""),
  ENABLE_RAG_ENGINE: z.enum(["true", "false"]).default("false"),
  REQUIRE_AUTH_FOR_ENHANCE: z.enum(["true", "false"]).default("false"),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).max(1000).default(20),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3600000).default(60000),
  PAYMENT_PROVIDER: z.enum(["razorpay", "stripe", "both"]).default("razorpay"),
  RAZORPAY_KEY_ID: z.string().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().optional().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(""),
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  ADMIN_EMAILS: z.string().optional().default("")
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  });
}

function hasProviderCredentials(
  provider: ServerEnv["AI_DEFAULT_PROVIDER"],
  parsed: ServerEnv
): boolean {
  switch (provider) {
    case "openai":
      return Boolean(parsed.OPENAI_API_KEY);
    case "gemini":
      return Boolean(parsed.GEMINI_API_KEY);
    case "anthropic":
      return Boolean(parsed.ANTHROPIC_API_KEY);
    case "custom":
      return Boolean(parsed.AI_CUSTOM_BASE_URL && parsed.AI_CUSTOM_API_KEY);
  }
}

function resolveEffectiveProvider(parsed: ServerEnv): ServerEnv["AI_DEFAULT_PROVIDER"] {
  if (process.env.AI_DEFAULT_PROVIDER && hasProviderCredentials(parsed.AI_DEFAULT_PROVIDER, parsed)) {
    return parsed.AI_DEFAULT_PROVIDER;
  }
  if (parsed.GEMINI_API_KEY) return "gemini";
  if (parsed.OPENAI_API_KEY) return "openai";
  if (parsed.ANTHROPIC_API_KEY) return "anthropic";
  if (parsed.AI_CUSTOM_BASE_URL && parsed.AI_CUSTOM_API_KEY) return "custom";
  return parsed.AI_DEFAULT_PROVIDER;
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }
  const parsed = serverEnvSchema.parse(process.env);
  return {
    ...parsed,
    AI_DEFAULT_PROVIDER: resolveEffectiveProvider(parsed)
  };
}

export function getEnvironmentReadiness() {
  const env = getServerEnv();
  return {
    supabaseConfigured: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    aiProviderConfigured: Boolean(
      env.OPENAI_API_KEY ||
        env.GEMINI_API_KEY ||
        env.ANTHROPIC_API_KEY ||
        (env.AI_CUSTOM_BASE_URL && env.AI_CUSTOM_API_KEY)
    ),
    activeAiProvider: env.AI_DEFAULT_PROVIDER,
    paymentsConfigured: Boolean(
      (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) || env.STRIPE_SECRET_KEY
    ),
    ragEnabled: env.ENABLE_RAG_ENGINE === "true",
    authRequiredForEnhance: env.REQUIRE_AUTH_FOR_ENHANCE === "true"
  };
}
