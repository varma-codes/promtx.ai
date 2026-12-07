import test from "node:test";
import assert from "node:assert/strict";
import { promptEnhancementRequestSchema } from "@/lib/validation/prompt-schema";
import { evaluatePromptQuality } from "@/services/ai/quality-scorer";
import { enhancePrompt, parseAndValidateAIOutput } from "@/services/ai/enhancement-engine";
import { OpenAICompatibleProvider } from "@/services/ai/providers";
import { AIServiceError } from "@/services/ai/errors";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";
import { createEnhancePostHandler } from "@/app/api/prompts/enhance/handler";
import type { LLMService } from "@/services/ai/provider.interface";

function createMockLLM(responseText: string, delayMs = 0): LLMService {
  return {
    providerId: "openai",
    async generate() {
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
      return {
        text: responseText,
        model: "gpt-4o-mini",
        provider: "openai",
        usage: { promptTokens: 120, completionTokens: 240, totalTokens: 360 }
      };
    }
  };
}

const VALID_AI_JSON = JSON.stringify({
  detectedTask: "Design and build a responsive business website",
  enhancedPrompt:
    "Role: Senior Web Architect.\nObjective: Create a responsive, accessible website for a small business.\nTarget Audience: Prospective local customers.\nRequirements:\n- Home, Services, About, and Contact pages.\n- Mobile-first layout with WCAG AA accessibility.\nConstraints: Do not include unrequested third-party trackers.\nExpected Output: Provide site architecture, copy outline, and semantic HTML/CSS structure.",
  improvementSummary:
    "Added role framing, target audience, required pages, accessibility constraints, and expected deliverables."
});

// 1. Empty prompt validation
test("1. Empty prompt validation fails with 400", async () => {
  const parsed = promptEnhancementRequestSchema.safeParse({
    originalPrompt: "  ",
    platformId: "chatgpt",
    categoryId: "business",
    style: "professional",
    depth: "standard"
  });
  assert.equal(parsed.success, false);
});

// 2. Invalid platform selection
test("2. Invalid platform selection fails validation", async () => {
  const parsed = promptEnhancementRequestSchema.safeParse({
    originalPrompt: "Create a website for my business.",
    platformId: "unknown-ai",
    categoryId: "business",
    style: "professional",
    depth: "standard"
  });
  assert.equal(parsed.success, false);
});

// 3. Invalid enhancement style
test("3. Invalid enhancement style fails validation", async () => {
  const parsed = promptEnhancementRequestSchema.safeParse({
    originalPrompt: "Create a website for my business.",
    platformId: "chatgpt",
    categoryId: "business",
    style: "invalid-style",
    depth: "standard"
  });
  assert.equal(parsed.success, false);
});

// 4. Invalid enhancement depth
test("4. Invalid enhancement depth fails validation", async () => {
  const parsed = promptEnhancementRequestSchema.safeParse({
    originalPrompt: "Create a website for my business.",
    platformId: "chatgpt",
    categoryId: "business",
    style: "professional",
    depth: "extreme"
  });
  assert.equal(parsed.success, false);
});

// 5. Quick enhancement
test("5. Quick enhancement succeeds across education category", async () => {
  const res = await enhancePrompt(
    {
      originalPrompt: "Explain photosynthesis",
      platformId: "gemini",
      categoryId: "students-education",
      style: "simple",
      depth: "quick"
    },
    { llmService: createMockLLM(VALID_AI_JSON) }
  );
  assert.equal(res.depth, "quick");
  assert.equal(res.targetPlatform, "gemini");
  assert.ok(res.qualityScore.overall >= 0 && res.qualityScore.overall <= 100);
});

// 6. Standard enhancement
test("6. Standard enhancement succeeds for business category", async () => {
  const res = await enhancePrompt(
    {
      originalPrompt: "Create a website for my business.",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard"
    },
    { llmService: createMockLLM(VALID_AI_JSON) }
  );
  assert.equal(res.depth, "standard");
  assert.ok(res.enhancedPrompt.length > res.originalPrompt.length);
});

// 7. Deep enhancement
test("7. Deep enhancement succeeds for coding category and Cursor AI", async () => {
  const res = await enhancePrompt(
    {
      originalPrompt: "Build an auth middleware",
      platformId: "cursor",
      categoryId: "coding-programming",
      style: "coding",
      depth: "deep"
    },
    { llmService: createMockLLM(VALID_AI_JSON) }
  );
  assert.equal(res.depth, "deep");
  assert.equal(res.category, "coding-programming");
});

// 8. Ultra enhancement
test("8. Ultra enhancement succeeds for Claude with XML-capable profile", async () => {
  const res = await enhancePrompt(
    {
      originalPrompt: "Analyze climate policy trade-offs",
      platformId: "claude",
      categoryId: "research",
      style: "academic",
      depth: "ultra"
    },
    { llmService: createMockLLM(VALID_AI_JSON) }
  );
  assert.equal(res.depth, "ultra");
  assert.equal(res.targetPlatform, "claude");
});

// 9. Custom style
test("9. Custom style requires customStyleInstruction and succeeds when provided", async () => {
  const missing = promptEnhancementRequestSchema.safeParse({
    originalPrompt: "Write a product launch post",
    platformId: "chatgpt",
    categoryId: "marketing",
    style: "custom",
    depth: "standard"
  });
  assert.equal(missing.success, false);

  const res = await enhancePrompt(
    {
      originalPrompt: "Write a product launch post",
      platformId: "chatgpt",
      categoryId: "marketing",
      style: "custom",
      customStyleInstruction: "Crisp founder-led storytelling with bullet takeaways",
      depth: "standard"
    },
    { llmService: createMockLLM(VALID_AI_JSON) }
  );
  assert.equal(res.style, "custom");
});

// 10. AI provider success (OpenAI-compatible adapter with mock fetch)
test("10. AI provider success parses token usage and response", async () => {
  const provider = new OpenAICompatibleProvider({
    apiKey: "test-key",
    defaultModel: "gpt-4o-mini",
    timeoutMs: 5000,
    maxRetries: 0,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          model: "gpt-4o-mini",
          choices: [{ message: { content: VALID_AI_JSON } }],
          usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300 }
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
  });

  const output = await provider.generate({ userPrompt: "Test" });
  assert.equal(output.provider, "openai");
  assert.equal(output.usage?.totalTokens, 300);
});

// 11. AI provider failure (HTTP 500 with bounded retries)
test("11. AI provider failure throws AIServiceError after retries", async () => {
  let attempts = 0;
  const provider = new OpenAICompatibleProvider({
    apiKey: "test-key",
    defaultModel: "gpt-4o-mini",
    timeoutMs: 5000,
    maxRetries: 1,
    fetchImpl: async () => {
      attempts++;
      return new Response("Upstream error", { status: 500 });
    }
  });

  await assert.rejects(
    () => provider.generate({ userPrompt: "Test" }),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_PROVIDER_ERROR"
  );
  assert.equal(attempts, 2);
});

// 12. Timeout handling
test("12. Timeout handling aborts slow provider request and returns AI_TIMEOUT", async () => {
  const provider = new OpenAICompatibleProvider({
    apiKey: "test-key",
    defaultModel: "gpt-4o-mini",
    timeoutMs: 30,
    maxRetries: 0,
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("The operation was aborted");
          err.name = "AbortError";
          reject(err);
        });
      })
  });

  await assert.rejects(
    () => provider.generate({ userPrompt: "Test" }),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_TIMEOUT"
  );
});

// 13. Malformed AI response
test("13. Malformed AI response throws AI_MALFORMED_OUTPUT", async () => {
  assert.throws(
    () => parseAndValidateAIOutput("not valid json {{{{"),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_MALFORMED_OUTPUT"
  );
});

// 14. Quality score calculation
test("14. Quality score calculation is deterministic and evaluates all 8 dimensions", () => {
  const scoreA = evaluatePromptQuality({
    originalPrompt: "Create a website",
    enhancedPrompt: JSON.parse(VALID_AI_JSON).enhancedPrompt,
    platformId: "chatgpt",
    categoryId: "business",
    depth: "standard"
  });
  const scoreB = evaluatePromptQuality({
    originalPrompt: "Create a website",
    enhancedPrompt: JSON.parse(VALID_AI_JSON).enhancedPrompt,
    platformId: "chatgpt",
    categoryId: "business",
    depth: "standard"
  });
  assert.deepEqual(scoreA, scoreB);
  assert.equal(Object.keys(scoreA.dimensions).length, 8);
  assert.ok(scoreA.overall >= 0 && scoreA.overall <= 100);
});

// 15. Output validation
test("15. Output validation rejects incomplete JSON missing required fields", () => {
  assert.throws(
    () => parseAndValidateAIOutput(JSON.stringify({ detectedTask: "Only task" })),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_OUTPUT_VALIDATION_FAILED"
  );
});

// 16. API authorization
test("16. API authorization rejects unauthenticated requests with 401 when required", async () => {
  const handler = createEnhancePostHandler({
    requireAuth: true,
    authenticateRequest: async () => null,
    llmService: createMockLLM(VALID_AI_JSON)
  });

  const req = new Request("http://localhost:3000/api/prompts/enhance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      originalPrompt: "Create a website for my business.",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard"
    })
  });

  const res = await handler(req);
  assert.equal(res.status, 401);
});

// 17. Rate limiting
test("17. Rate limiting blocks requests exceeding window quota with 429", async () => {
  const limiter = new SlidingWindowRateLimiter(1, 60_000);
  const handler = createEnhancePostHandler({
    requireAuth: false,
    rateLimiter: limiter,
    llmService: createMockLLM(VALID_AI_JSON)
  });

  const makeReq = () =>
    new Request("http://localhost:3000/api/prompts/enhance", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({
        originalPrompt: "Create a website for my business.",
        platformId: "chatgpt",
        categoryId: "business",
        style: "professional",
        depth: "standard"
      })
    });

  const first = await handler(makeReq());
  assert.equal(first.status, 200);

  const second = await handler(makeReq());
  assert.equal(second.status, 429);
});
