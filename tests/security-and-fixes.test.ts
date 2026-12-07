import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { validateApprovedKnowledgeUrl } from "@/services/rag/security";
import { IdempotentWebhookProcessor } from "@/services/payments/webhook-processor";
import { GeminiSpeechProvider, OpenAISpeechProvider } from "@/services/ai/media-providers";
import { getServerEnv } from "@/config/env";
import { getActiveLLMService, getActiveSpeechService, getActiveVisionService } from "@/services/ai";
import { GeminiEmbeddingProvider, getActiveEmbeddingService } from "@/services/rag/embeddings";
import { createTranslatePostHandler } from "@/app/api/prompts/translate/handler";
import { createImageToPromptHandler } from "@/app/api/prompts/image-to-prompt/handler";
import { createVoiceToPromptHandler } from "@/app/api/prompts/voice-to-prompt/handler";
import { PATCH as ragSettingsPatch } from "@/app/api/rag/settings/route";
import { DELETE as ragDeleteHandler } from "@/app/api/rag/knowledge/[id]/route";
import { POST as webhookPost } from "@/app/api/subscriptions/webhook/route";

test("SEC-1. SSRF validation blocks decimal, hex, 0.0.0.0, IPv6-mapped, and credentialed URLs", () => {
  assert.equal(validateApprovedKnowledgeUrl("http://0.0.0.0/secret").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("http://2130706433/secret").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("http://0x7f000001/secret").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("http://[::ffff:127.0.0.1]/secret").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("https://user:pass@example.com/doc").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("http://metadata.google.internal/computeMetadata/v1").valid, false);
  assert.equal(validateApprovedKnowledgeUrl("https://platform.openai.com/docs/guides/prompt-engineering").valid, true);
});

test("SEC-2. Unauthenticated callers are rejected on admin RAG settings and delete endpoints", async () => {
  const settingsRes = await ragSettingsPatch(
    new Request("http://localhost:3000/api/rag/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chunkSize: 1000 })
    })
  );
  assert.equal(settingsRes.status, 401);

  const delRes = await ragDeleteHandler(
    new Request("http://localhost:3000/api/rag/knowledge/src_1", { method: "DELETE" }),
    { params: { id: "src_1" } }
  );
  assert.equal(delRes.status, 401);
});

test("SEC-3. Translate, image-to-prompt, and voice-to-prompt enforce requireAuth when enabled", async () => {
  const translateUnauth = createTranslatePostHandler({ requireAuth: true });
  const tRes = await translateUnauth(
    new Request("http://localhost:3000/api/prompts/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Hello", targetLanguage: "Hindi" })
    })
  );
  assert.equal(tRes.status, 401);

  const imgUnauth = createImageToPromptHandler({ requireAuth: true });
  const iRes = await imgUnauth(
    new Request("http://localhost:3000/api/prompts/image-to-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageDataUrl: "invalid" })
    })
  );
  assert.equal(iRes.status, 401);

  const voiceUnauth = createVoiceToPromptHandler({ requireAuth: true });
  const vRes = await voiceUnauth(
    new Request("http://localhost:3000/api/prompts/voice-to-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "hello world" })
    })
  );
  assert.equal(vRes.status, 401);
});

test("PAY-1. Webhook processor rejects missing userId on payment.succeeded", () => {
  const processor = new IdempotentWebhookProcessor();
  const res = processor.process({
    provider: "stripe",
    eventId: "evt_no_user",
    eventType: "payment.succeeded",
    userId: "",
    planId: "pro",
    billingFrequency: "monthly",
    transactionId: "pi_123",
    amount: 15,
    currency: "USD"
  });
  assert.equal(res.status, "rejected");
});

test("PAY-2. Webhook route rejects invalid JSON and ignores non-payment-success events without granting pro", async () => {
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_rzp";
  try {
    const badJson = "{not-json";
    const badSig = crypto.createHmac("sha256", "whsec_test_rzp").update(badJson).digest("hex");
    const badRes = await webhookPost(
      new Request("http://localhost:3000/api/subscriptions/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": badSig },
        body: badJson
      })
    );
    assert.equal(badRes.status, 400);

    const unknownEvt = JSON.stringify({ event: "order.created", event_id: "evt_order_1" });
    const okSig = crypto.createHmac("sha256", "whsec_test_rzp").update(unknownEvt).digest("hex");
    const ignoredRes = await webhookPost(
      new Request("http://localhost:3000/api/subscriptions/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": okSig },
        body: unknownEvt
      })
    );
    assert.equal(ignoredRes.status, 200);
    const body = await ignoredRes.json();
    assert.equal(body.data.status, "ignored");
  } finally {
    if (prevSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
  }
});

test("AI-1. OpenAISpeechProvider maps full language names to ISO-639-1 codes", async () => {
  let capturedLang: FormDataEntryValue | null = null;
  const provider = new OpenAISpeechProvider({
    apiKey: "test-key",
    model: "whisper-1",
    timeoutMs: 5000,
    fetchImpl: async (_url, init) => {
      const form = init?.body as FormData;
      capturedLang = form.get("language");
      return new Response(JSON.stringify({ text: "hello world" }), { status: 200 });
    }
  });

  const out = await provider.transcribe({
    audioBuffer: new ArrayBuffer(8),
    mimeType: "audio/webm",
    language: "Telugu"
  });
  assert.equal(out.transcript, "hello world");
  assert.equal(capturedLang, "te");
});

test("AI-2. getServerEnv and getActiveLLMService fall back to configured Gemini key when OpenAI key is missing", () => {
  const prevProvider = process.env.AI_DEFAULT_PROVIDER;
  const prevOpenAI = process.env.OPENAI_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  try {
    process.env.AI_DEFAULT_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    const env = getServerEnv();
    assert.equal(env.AI_DEFAULT_PROVIDER, "gemini");
    const llm = getActiveLLMService();
    assert.equal(llm.providerId, "gemini");
  } finally {
    if (prevProvider === undefined) delete process.env.AI_DEFAULT_PROVIDER;
    else process.env.AI_DEFAULT_PROVIDER = prevProvider;
    if (prevOpenAI === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevOpenAI;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  }
});

test("AI-3. All AI services (LLM, Vision, Speech, Embeddings) route to Gemini when GEMINI_API_KEY is configured", async () => {
  const prevProvider = process.env.AI_DEFAULT_PROVIDER;
  const prevEmbProvider = process.env.AI_EMBEDDING_PROVIDER;
  const prevOpenAI = process.env.OPENAI_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  try {
    delete process.env.AI_DEFAULT_PROVIDER;
    delete process.env.AI_EMBEDDING_PROVIDER;
    process.env.OPENAI_API_KEY = "";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    const env = getServerEnv();
    assert.equal(env.AI_DEFAULT_PROVIDER, "gemini");
    assert.equal(getActiveLLMService().providerId, "gemini");
    assert.equal(getActiveVisionService().providerId, "gemini");
    assert.ok(getActiveSpeechService() instanceof GeminiSpeechProvider);
    assert.ok(getActiveEmbeddingService() instanceof GeminiEmbeddingProvider);

    const speech = new GeminiSpeechProvider({
      apiKey: "test-gemini-key",
      model: "gemini-3.5-flash-lite",
      timeoutMs: 5000,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "hello gemini speech" }] } }] }),
          { status: 200 }
        )
    });
    const speechRes = await speech.transcribe({
      audioBuffer: new ArrayBuffer(4),
      mimeType: "audio/webm",
      language: "English"
    });
    assert.equal(speechRes.transcript, "hello gemini speech");

    const emb = new GeminiEmbeddingProvider({
      apiKey: "test-gemini-key",
      model: "text-embedding-004",
      timeoutMs: 5000,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ embeddings: [{ values: [0.1, 0.2, 0.3] }] }),
          { status: 200 }
        )
    });
    const embRes = await emb.embed({ texts: ["promptx"] });
    assert.equal(embRes.dimensions, 3);
    assert.deepEqual(embRes.vectors[0], [0.1, 0.2, 0.3]);
  } finally {
    if (prevProvider === undefined) delete process.env.AI_DEFAULT_PROVIDER;
    else process.env.AI_DEFAULT_PROVIDER = prevProvider;
    if (prevEmbProvider === undefined) delete process.env.AI_EMBEDDING_PROVIDER;
    else process.env.AI_EMBEDDING_PROVIDER = prevEmbProvider;
    if (prevOpenAI === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = prevOpenAI;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  }
});
