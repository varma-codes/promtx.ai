import test from "node:test";
import assert from "node:assert/strict";
import { getEnvironmentReadiness, getServerEnv } from "@/config/env";
import { getActiveLLMService, getActiveVisionService } from "@/services/ai";
import { generateAlternativePrompts } from "@/services/ai/alternatives-service";
import { comparePrompts } from "@/services/ai/comparison-service";
import { enhancePrompt } from "@/services/ai/enhancement-engine";
import { generatePromptFromImage } from "@/services/ai/image-to-prompt-service";
import { translatePromptText } from "@/services/ai/language-service";
import { refinePrompt } from "@/services/ai/refinement-service";
import { RuleBasedProvider, RuleBasedVisionProvider } from "@/services/ai/rule-based-provider";

const SAMPLE_PNG_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

test("RB-1. Zero-API-key configuration resolves automatically to rule-based provider", () => {
  const prev = {
    AI_DEFAULT_PROVIDER: process.env.AI_DEFAULT_PROVIDER,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    AI_CUSTOM_BASE_URL: process.env.AI_CUSTOM_BASE_URL,
    AI_CUSTOM_API_KEY: process.env.AI_CUSTOM_API_KEY
  };

  try {
    delete process.env.AI_DEFAULT_PROVIDER;
    process.env.OPENAI_API_KEY = "";
    process.env.GEMINI_API_KEY = "";
    process.env.ANTHROPIC_API_KEY = "";
    process.env.AI_CUSTOM_BASE_URL = "";
    process.env.AI_CUSTOM_API_KEY = "";

    const env = getServerEnv();
    assert.equal(env.AI_DEFAULT_PROVIDER, "rule-based");
    assert.equal(getEnvironmentReadiness().aiProviderConfigured, true);
    assert.equal(getActiveLLMService().providerId, "rule-based");
    assert.equal(getActiveVisionService().providerId, "rule-based");
  } finally {
    for (const [key, val] of Object.entries(prev)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  }
});

test("RB-2. RuleBasedProvider adapts formatting across text, Claude XML, Midjourney, DALL-E, and Video", async () => {
  const llm = new RuleBasedProvider();

  const claude = await enhancePrompt(
    {
      originalPrompt: "Please help me build a TypeScript REST API for invoices",
      platformId: "claude",
      categoryId: "coding-programming",
      style: "technical",
      depth: "deep",
      outputLanguage: "English"
    },
    { llmService: llm }
  );
  assert.equal(claude.usage.provider, "rule-based");
  assert.match(claude.enhancedPrompt, /<role>[\s\S]*<\/role>/);
  assert.match(claude.enhancedPrompt, /<instructions>[\s\S]*<\/instructions>/);
  assert.match(claude.enhancedPrompt, /TypeScript/);
  assert.ok(claude.qualityScore.overall >= 75);

  const mj = await enhancePrompt(
    {
      originalPrompt: "A cozy cyberpunk coffee shop in rain",
      platformId: "midjourney",
      categoryId: "image-generation",
      style: "creative",
      depth: "standard"
    },
    { llmService: llm }
  );
  assert.match(mj.enhancedPrompt, /--ar 16:9/);

  const dalle = await enhancePrompt(
    {
      originalPrompt: "A cozy cyberpunk coffee shop in rain",
      platformId: "dalle-image",
      categoryId: "image-generation",
      style: "creative",
      depth: "standard"
    },
    { llmService: llm }
  );
  assert.doesNotMatch(dalle.enhancedPrompt, /--ar/);

  const video = await enhancePrompt(
    {
      originalPrompt: "A drone flying over misty pine mountains at sunrise",
      platformId: "ai-video",
      categoryId: "video-generation",
      style: "storytelling",
      depth: "deep"
    },
    { llmService: llm }
  );
  assert.match(video.enhancedPrompt, /Camera movement:/i);
});

test("RB-3. Rule-based alternatives, refinement, comparison, translation, and vision work offline", async () => {
  const llm = new RuleBasedProvider();

  const alts = await generateAlternativePrompts(
    {
      originalPrompt: "Create a product launch email",
      enhancedPrompt: "Write a structured product launch email with CTA.",
      platformId: "chatgpt",
      categoryId: "marketing",
      style: "professional",
      depth: "standard"
    },
    { llmService: llm }
  );
  assert.equal(alts.alternatives.length, 3);
  assert.ok(alts.alternatives[2].wordCount > alts.alternatives[0].wordCount);

  const refined = await refinePrompt(
    {
      currentPrompt: "### Role\nBackend Engineer\n### Objective\nBuild an auth API.",
      refinementInstruction: "Add security constraints and JSON output format",
      platformId: "chatgpt",
      categoryId: "coding-programming",
      style: "technical",
      depth: "standard"
    },
    { llmService: llm }
  );
  assert.match(refined.version.content, /JSON/i);
  assert.match(refined.version.content, /input validation/i);

  const compared = await comparePrompts(
    {
      prompts: [
        { label: "Short", prompt: "Write a blog post about AI" },
        {
          label: "Structured",
          prompt: "Role: Editor. Context: B2B SaaS leaders. Constraints: Avoid hype. Output Format: Markdown."
        }
      ],
      platformId: "chatgpt",
      categoryId: "marketing"
    },
    { llmService: llm }
  );
  assert.equal(compared.keyDifferences.length, 2);
  assert.ok(Boolean(compared.combinedPrompt));

  const translated = await translatePromptText(
    { promptText: "### Role\nEngineer\n### Objective\nBuild API", targetLanguage: "Hindi" },
    { llmService: llm }
  );
  assert.match(translated.translatedPrompt, /भूमिका/);

  const vision = await generatePromptFromImage(
    { imageDataUrl: SAMPLE_PNG_BASE64, platformId: "midjourney", style: "detailed" },
    { visionService: new RuleBasedVisionProvider() }
  );
  assert.match(vision.analysis.mainPrompt, /1x1 PNG/);
  assert.match(vision.analysis.mainPrompt, /--ar 16:9/);
});
