import test from "node:test";
import assert from "node:assert/strict";
import { generateAlternativePrompts } from "@/services/ai/alternatives-service";
import { analyzeBeforeAfter } from "@/services/ai/before-after-analyzer";
import { refinePrompt } from "@/services/ai/refinement-service";
import { comparePrompts } from "@/services/ai/comparison-service";
import { assembleCustomPrompt } from "@/services/prompt-builder/assembler";
import { enhancePrompt } from "@/services/ai/enhancement-engine";
import { AIServiceError } from "@/services/ai/errors";
import { createAlternativesPostHandler } from "@/app/api/prompts/alternatives/handler";
import { createRefinePostHandler } from "@/app/api/prompts/refine/handler";
import { createComparePostHandler } from "@/app/api/prompts/compare/handler";
import type { LLMService } from "@/services/ai/provider.interface";

function createMockLLM(responseText: string): LLMService {
  return {
    providerId: "openai",
    async generate() {
      return {
        text: responseText,
        model: "gpt-4o-mini",
        provider: "openai",
        usage: { promptTokens: 100, completionTokens: 200, totalTokens: 300 }
      };
    }
  };
}

function createFailingLLM(): LLMService {
  return {
    providerId: "openai",
    async generate() {
      throw new AIServiceError("AI_PROVIDER_ERROR", "Upstream provider error", 502);
    }
  };
}

const VALID_ALTERNATIVES_JSON = JSON.stringify({
  simple: {
    description: "Beginner-friendly, concise website prompt.",
    prompt: "Create a clean 4-page website for my small bakery with Home, Menu, About, and Contact."
  },
  advanced: {
    description: "Structured prompt with audience, pages, and constraints.",
    prompt:
      "Role: Web Designer.\nObjective: Build a responsive small-business bakery website.\nAudience: Local customers.\nConstraints: Mobile-first, accessible.\nExpected Output: Sitemap and wireframe copy."
  },
  expert: {
    description: "Comprehensive specification with edge cases and technical stack.",
    prompt:
      "### Role\nSenior Full-Stack Architect\n### Objective\nDesign and specify a production-ready website for a local bakery.\n### Requirements\nInclude Home, Menu, Order Inquiry, and Contact pages with WCAG AA accessibility and SEO metadata.\n### Edge Cases\nHandle slow mobile connections and empty form submissions.\n### Output Format\nDeliver architecture spec, component list, and security checklist."
  }
});

// --- 1. ALTERNATIVE PROMPTS ---
test("A1. Alternative prompts: successful generation returns 3 distinct versions", async () => {
  const res = await generateAlternativePrompts(
    {
      originalPrompt: "Create a website for my bakery",
      enhancedPrompt: "Build a responsive website for a local bakery with Home, Menu, About, Contact.",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard"
    },
    { llmService: createMockLLM(VALID_ALTERNATIVES_JSON) }
  );

  assert.equal(res.alternatives.length, 3);
  assert.deepEqual(
    res.alternatives.map((a) => a.level),
    ["simple", "advanced", "expert"]
  );
  assert.notEqual(res.alternatives[0].prompt, res.alternatives[1].prompt);
  assert.notEqual(res.alternatives[1].prompt, res.alternatives[2].prompt);
  assert.ok(res.alternatives[0].prompt.toLowerCase().includes("bakery"));
  assert.ok(res.alternatives[0].wordCount > 0);
});

test("A2. Alternative prompts: AI provider failure propagates AIServiceError", async () => {
  await assert.rejects(
    () =>
      generateAlternativePrompts(
        {
          originalPrompt: "Create a website",
          enhancedPrompt: "Build a structured business website with clear deliverables.",
          platformId: "chatgpt",
          categoryId: "business",
          style: "professional",
          depth: "standard"
        },
        { llmService: createFailingLLM() }
      ),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_PROVIDER_ERROR"
  );
});

test("A3. Alternative prompts: malformed AI response throws AI_MALFORMED_OUTPUT", async () => {
  await assert.rejects(
    () =>
      generateAlternativePrompts(
        {
          originalPrompt: "Create a website",
          enhancedPrompt: "Build a structured business website with clear deliverables.",
          platformId: "chatgpt",
          categoryId: "business",
          style: "professional",
          depth: "standard"
        },
        { llmService: createMockLLM("{bad-json") }
      ),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_MALFORMED_OUTPUT"
  );
});

test("A4. Alternative prompts API route returns 200 with 3 alternatives", async () => {
  const handler = createAlternativesPostHandler({
    requireAuth: false,
    llmService: createMockLLM(VALID_ALTERNATIVES_JSON)
  });
  const req = new Request("http://localhost:3000/api/prompts/alternatives", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      originalPrompt: "Create a website for my bakery",
      enhancedPrompt: "Build a responsive website for a local bakery.",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard"
    })
  });
  const res = await handler(req);
  assert.equal(res.status, 200);
});

// --- 2. BEFORE-AND-AFTER COMPARISON ---
test("B1. Before-and-after comparison displays prompts, accurate word counts, and real improvements", () => {
  const original = "Create a website";
  const enhanced =
    "Role: Web Architect.\nObjective: Create a responsive website for a small business.\nTarget Audience: Local shoppers.\nConstraints: Must be mobile-first and accessible; avoid heavy scripts.\nExpected Output: Provide a Markdown sitemap and page requirements.";

  const cmp = analyzeBeforeAfter({
    originalPrompt: original,
    enhancedPrompt: enhanced,
    platformId: "chatgpt",
    categoryId: "business",
    depth: "standard"
  });

  assert.equal(cmp.originalPrompt, original);
  assert.equal(cmp.enhancedPrompt, enhanced);
  assert.equal(cmp.originalWordCount, 3);
  assert.equal(cmp.enhancedWordCount, enhanced.split(/\s+/).length);
  assert.ok(cmp.highlightedImprovements.length > 0);
  for (const h of cmp.highlightedImprovements) {
    assert.ok(h.afterScore > h.beforeScore);
  }
});

// --- 3. INTERACTIVE REFINEMENT & VERSION HISTORY ---
test("R1. Interactive refinement creates immutable v2 preserving earlier version", async () => {
  const v1 = {
    id: "v1",
    promptId: "p1",
    versionNumber: 1,
    content: "Create a responsive business website with Home, About, and Contact pages.",
    refinementInstruction: "Initial",
    targetPlatform: "chatgpt" as const,
    settings: {
      categoryId: "business" as const,
      style: "professional" as const,
      depth: "standard" as const,
      outputLanguage: "English"
    },
    qualityScore: {
      overall: 70,
      dimensions: {
        clarity: 75,
        context: 65,
        specificity: 70,
        structure: 70,
        completeness: 70,
        constraints: 60,
        expectedOutput: 70,
        platformSuitability: 75
      },
      strengths: [],
      weaknesses: [],
      suggestions: [],
      disclaimer: "estimate"
    },
    createdAt: new Date().toISOString()
  };

  const refined = await refinePrompt(
    {
      promptId: v1.promptId,
      currentPrompt: v1.content,
      refinementInstruction: "Add security constraints and JSON output format",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard",
      currentVersionNumber: 1
    },
    {
      llmService: createMockLLM(
        JSON.stringify({
          refinedPrompt:
            "Create a responsive business website with Home, About, and Contact pages. Constraints: Enforce HTTPS and input validation. Expected Output: Return a JSON specification.",
          improvementNotes: "Added security constraints and JSON output requirement."
        })
      )
    }
  );

  assert.equal(refined.version.versionNumber, 2);
  assert.equal(refined.version.promptId, "p1");
  assert.notEqual(refined.version.content, v1.content);
  assert.ok(refined.version.content.includes("Home, About, and Contact"));
});

test("R2. Interactive refinement rejects invalid instruction and enforces auth", async () => {
  const handler = createRefinePostHandler({
    requireAuth: true,
    authenticateRequest: async () => null
  });
  const unauthRes = await handler(
    new Request("http://localhost:3000/api/prompts/refine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPrompt: "Create a website",
        refinementInstruction: "Make it shorter",
        platformId: "chatgpt"
      })
    })
  );
  assert.equal(unauthRes.status, 401);

  const openHandler = createRefinePostHandler({ requireAuth: false });
  const badRes = await openHandler(
    new Request("http://localhost:3000/api/prompts/refine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPrompt: "Create a website",
        refinementInstruction: "x",
        platformId: "chatgpt"
      })
    })
  );
  assert.equal(badRes.status, 400);
});

// --- 4. PROMPT COMPARISON ---
const VALID_COMPARE_JSON = JSON.stringify({
  keyDifferences: ["Prompt B defines target audience and output format while Prompt A does not."],
  missingInformation: ["Neither prompt specifies budget or timeline."],
  suggestedImprovements: ["Add explicit accessibility and testing constraints."],
  reasoning: "Prompt B is more actionable due to clearer structure and constraints.",
  combinedPrompt: "Build a responsive business website for local customers with WCAG AA compliance."
});

test("C1. Prompt comparison compares 2 and 3 prompts with valid scores", async () => {
  const twoPromptRes = await comparePrompts(
    {
      prompts: [
        { label: "Prompt A", prompt: "Create a website" },
        {
          label: "Prompt B",
          prompt:
            "Role: Architect. Objective: Build a responsive business website. Constraints: WCAG AA. Expected Output: Markdown spec."
        }
      ],
      platformId: "chatgpt",
      categoryId: "business"
    },
    { llmService: createMockLLM(VALID_COMPARE_JSON) }
  );

  assert.equal(twoPromptRes.items.length, 2);
  assert.equal(twoPromptRes.criterionMatrix.length, 8);
  assert.ok(twoPromptRes.items[1].qualityScore.overall >= twoPromptRes.items[0].qualityScore.overall);

  const threePromptRes = await comparePrompts(
    {
      prompts: [
        { label: "Prompt A", prompt: "Create a website" },
        { label: "Prompt B", prompt: "Build a modern bakery website with menu and contact pages" },
        { label: "Prompt C", prompt: "Design a mobile-first bakery site with JSON sitemap output" }
      ],
      platformId: "chatgpt",
      categoryId: "business"
    },
    { llmService: createMockLLM(VALID_COMPARE_JSON) }
  );
  assert.equal(threePromptRes.items.length, 3);
});

test("C2. Prompt comparison handles malformed AI response and missing prompts", async () => {
  await assert.rejects(
    () =>
      comparePrompts(
        {
          prompts: [
            { label: "Prompt A", prompt: "Create a website" },
            { label: "Prompt B", prompt: "Build a website" }
          ],
          platformId: "chatgpt",
          categoryId: "business"
        },
        { llmService: createMockLLM("not json") }
      ),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_MALFORMED_OUTPUT"
  );

  const handler = createComparePostHandler({ requireAuth: false });
  const badReq = await handler(
    new Request("http://localhost:3000/api/prompts/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompts: [{ label: "Only One", prompt: "Create a website" }],
        platformId: "chatgpt",
        categoryId: "business"
      })
    })
  );
  assert.equal(badReq.status, 400);
});

// --- 5. CUSTOM PROMPT BUILDER ---
test("CB1. Custom prompt builder handles empty optional fields, deduplication, and platform formatting", () => {
  const assembledClaude = assembleCustomPrompt({
    platformId: "claude",
    sectionOrder: ["role", "objective", "constraints", "examples"],
    fields: {
      role: "Senior Architect",
      objective: "Design a SaaS onboarding flow",
      constraints: "",
      examples: "  "
    }
  });
  assert.ok(assembledClaude.includes("<role>\nSenior Architect\n</role>"));
  assert.ok(assembledClaude.includes("<objective>\nDesign a SaaS onboarding flow\n</objective>"));
  assert.ok(!assembledClaude.includes("<constraints>"));

  const deduplicated = assembleCustomPrompt({
    platformId: "chatgpt",
    sectionOrder: ["objective", "task"],
    fields: {
      objective: "Write a clean API spec",
      task: "Write a clean API spec"
    }
  });
  assert.equal(deduplicated.match(/Write a clean API spec/g)?.length, 1);
});

test("CB2. Custom prompt builder integrates with core AI enhancement engine", async () => {
  const built = assembleCustomPrompt({
    platformId: "chatgpt",
    fields: {
      role: "Marketing Strategist",
      objective: "Launch a new AI productivity app"
    }
  });

  const enhanced = await enhancePrompt(
    {
      originalPrompt: built,
      platformId: "chatgpt",
      categoryId: "marketing",
      style: "marketing",
      depth: "standard"
    },
    {
      llmService: createMockLLM(
        JSON.stringify({
          detectedTask: "Plan a product launch marketing strategy",
          enhancedPrompt:
            "Role: Senior Marketing Strategist.\nObjective: Launch an AI productivity app.\nAudience: Remote professionals.\nExpected Output: 30-day launch plan.",
          improvementSummary: "Added target audience and 30-day launch deliverable."
        })
      )
    }
  );

  assert.equal(enhanced.targetPlatform, "chatgpt");
  assert.ok(enhanced.qualityScore.overall > 0);
});
