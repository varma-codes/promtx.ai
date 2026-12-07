import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  validateAudioUpload,
  validateImageUpload
} from "@/lib/validation/media-validation";
import { generatePromptFromImage } from "@/services/ai/image-to-prompt-service";
import { transformVoiceTranscriptToPrompt } from "@/services/ai/voice-to-prompt-service";
import { translatePromptText } from "@/services/ai/language-service";
import { filterAndPaginateTemplates, getSeedTemplateById } from "@/services/library/template-service";
import { SEED_TEMPLATES, TEMPLATE_CATEGORIES } from "@/config/templates-seed";
import { getTranslations, SUPPORTED_LANGUAGES } from "@/config/i18n";
import { AIServiceError } from "@/services/ai/errors";
import { createImageToPromptHandler } from "@/app/api/prompts/image-to-prompt/handler";
import { createVoiceToPromptHandler } from "@/app/api/prompts/voice-to-prompt/handler";
import type { LLMService, VisionService } from "@/services/ai/provider.interface";

function createMockVision(jsonText: string): VisionService {
  return {
    async analyzeImage() {
      return { description: jsonText };
    }
  };
}

function createMockLLM(jsonText: string): LLMService {
  return {
    providerId: "openai",
    async generate() {
      return {
        text: jsonText,
        model: "gpt-4o-mini",
        provider: "openai",
        usage: { promptTokens: 90, completionTokens: 160, totalTokens: 250 }
      };
    }
  };
}

const VALID_PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const FAKE_BYTES = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0, 0, 0, 0, 0, 0, 0, 0]);

const VALID_VISION_JSON = JSON.stringify({
  mainPrompt: "Minimalist ceramic coffee mug on warm oak table, soft morning window light --ar 4:5",
  detailedDescription: "A matte cream ceramic mug on a natural oak surface next to soft window shadows.",
  subjectAndEnvironment: "Matte ceramic mug on an oak desk",
  compositionAndPerspective: "Three-quarter eye-level close-up",
  lightingAndColor: "Soft directional daylight, warm neutral palette",
  styleAndAtmosphere: "Editorial product photography, calm morning mood",
  visibleText: "",
  technicalDetails: "85mm lens, shallow depth of field"
});

// --- 1. IMAGE-TO-PROMPT ---
test("I1. Image upload validation accepts valid PNG and rejects unsupported/spoofed/oversized files", () => {
  assert.equal(
    validateImageUpload({ mimeType: "image/png", sizeBytes: 1024, bytes: VALID_PNG_HEADER }).valid,
    true
  );
  assert.equal(
    validateImageUpload({ mimeType: "image/gif", sizeBytes: 1024 }).valid,
    false
  );
  assert.equal(
    validateImageUpload({ mimeType: "image/png", sizeBytes: MAX_IMAGE_BYTES + 1, bytes: VALID_PNG_HEADER }).valid,
    false
  );
  assert.equal(
    validateImageUpload({ mimeType: "image/png", sizeBytes: 1024, bytes: FAKE_BYTES }).valid,
    false
  );
});

test("I2. Image-to-prompt service generates structured analysis and quality score", async () => {
  const res = await generatePromptFromImage(
    {
      imageDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
      platformId: "midjourney",
      style: "detailed",
      outputLanguage: "English"
    },
    { visionService: createMockVision(VALID_VISION_JSON) }
  );
  assert.equal(res.platformId, "midjourney");
  assert.ok(res.analysis.mainPrompt.includes("--ar 4:5"));
  assert.ok(res.qualityScore.overall > 0);
});

test("I3. Image-to-prompt API handler rejects invalid base64 payload and succeeds on valid PNG", async () => {
  const handler = createImageToPromptHandler({ visionService: createMockVision(VALID_VISION_JSON) });

  const badRes = await handler(
    new Request("http://localhost:3000/api/prompts/image-to-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageDataUrl: "not-a-data-url" })
    })
  );
  assert.equal(badRes.status, 400);

  const validBase64 = Buffer.from(VALID_PNG_HEADER).toString("base64");
  const okRes = await handler(
    new Request("http://localhost:3000/api/prompts/image-to-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageDataUrl: `data:image/png;base64,${validBase64}`,
        platformId: "midjourney",
        style: "detailed"
      })
    })
  );
  assert.equal(okRes.status, 200);
});

// --- 2. VOICE-TO-PROMPT ---
test("V1. Audio upload validation accepts webm/mp3 and rejects unsupported or oversized audio", () => {
  assert.equal(validateAudioUpload({ mimeType: "audio/webm;codecs=opus", sizeBytes: 4096 }).valid, true);
  assert.equal(validateAudioUpload({ mimeType: "video/avi", sizeBytes: 4096 }).valid, false);
  assert.equal(validateAudioUpload({ mimeType: "audio/mpeg", sizeBytes: MAX_AUDIO_BYTES + 1 }).valid, false);
});

test("V2. Voice-to-prompt transforms multilingual transcript using core enhancement engine", async () => {
  const res = await transformVoiceTranscriptToPrompt(
    {
      transcript: "నా వ్యాపారం కోసం ఒక వెబ్‌సైట్ తయారు చేయండి",
      spokenLanguage: "Telugu",
      outputLanguage: "Telugu",
      platformId: "chatgpt",
      categoryId: "business",
      style: "professional",
      depth: "standard"
    },
    {
      llmService: createMockLLM(
        JSON.stringify({
          detectedTask: "Create a business website in Telugu",
          enhancedPrompt: "లక్ష్య ప్రేక్షకులు మరియు అవసరమైన పేజీలతో వ్యాపార వెబ్‌సైట్ రూపొందించండి.",
          improvementSummary: "Preserved Telugu intent and added structured website requirements."
        })
      )
    }
  );
  assert.equal(res.enhancement.outputLanguage, "Telugu");
  assert.ok(res.enhancement.qualityScore.overall > 0);
});

test("V3. Voice-to-prompt API handler returns 200 for valid transcript", async () => {
  const handler = createVoiceToPromptHandler({
    llmService: createMockLLM(
      JSON.stringify({
        detectedTask: "Draft marketing email",
        enhancedPrompt: "Objective: Draft a concise product launch email with clear CTA.",
        improvementSummary: "Structured spoken request into clear email prompt."
      })
    )
  });
  const res = await handler(
    new Request("http://localhost:3000/api/prompts/voice-to-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: "write an email for our new product launch",
        spokenLanguage: "English",
        outputLanguage: "English",
        platformId: "chatgpt"
      })
    })
  );
  assert.equal(res.status, 200);
});

// --- 3. PROMPT LIBRARY ---
test("L1. Prompt library supports 12 categories, search, platform filters, and pagination", () => {
  assert.equal(TEMPLATE_CATEGORIES.length, 12);

  const searchRes = filterAndPaginateTemplates(SEED_TEMPLATES, { q: "Midjourney" });
  assert.ok(searchRes.items.length >= 1);
  assert.ok(searchRes.items.some((t) => t.platformId === "midjourney"));

  const catRes = filterAndPaginateTemplates(SEED_TEMPLATES, { category: "Education" });
  assert.ok(catRes.items.every((t) => t.category === "Education"));

  const paged = filterAndPaginateTemplates(SEED_TEMPLATES, { page: 1, pageSize: 5 });
  assert.equal(paged.items.length, 5);
  assert.equal(paged.total, SEED_TEMPLATES.length);

  assert.ok(getSeedTemplateById("tpl-edu-concept"));
});

// --- 4. MULTI-LANGUAGE SUPPORT ---
test("M1. Multi-language config supports English, Telugu, Hindi, Tamil, Kannada, and Malayalam", () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ["en", "te", "hi", "ta", "kn", "ml"]
  );
  const te = getTranslations("te");
  assert.notEqual(te.nav.library, "Library");
});

test("M2. Prompt translation service preserves structure and rejects malformed JSON", async () => {
  const ok = await translatePromptText(
    { promptText: "Build a React dashboard", targetLanguage: "Hindi", preserveTechnicalTerms: true },
    {
      llmService: createMockLLM(
        JSON.stringify({
          detectedLanguage: "English",
          translatedPrompt: "एक React डैशबोर्ड बनाएं"
        })
      )
    }
  );
  assert.equal(ok.detectedLanguage, "English");
  assert.ok(ok.translatedPrompt.includes("React"));

  await assert.rejects(
    () =>
      translatePromptText(
        { promptText: "Build a React dashboard", targetLanguage: "Hindi" },
        { llmService: createMockLLM("not-json") }
      ),
    (err: unknown) => err instanceof AIServiceError && err.code === "AI_MALFORMED_OUTPUT"
  );
});
