import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    openapi: "3.0.3",
    info: {
      title: "PromptX AI Backend API",
      version: "0.6.0",
      description: "Consolidated API specification for PromptX AI (Updates 1–6)."
    },
    paths: {
      "/api/health": { get: { summary: "Environment and registry readiness check" } },
      "/api/platforms": { get: { summary: "List supported AI platforms" } },
      "/api/categories": { get: { summary: "List prompt user categories" } },
      "/api/prompts/enhance": { post: { summary: "Enhance prompt and compute 8-dimension quality score" } },
      "/api/prompts/alternatives": { post: { summary: "Generate Simple, Advanced, and Expert alternatives" } },
      "/api/prompts/refine": { post: { summary: "Iteratively refine prompt and create immutable version" } },
      "/api/prompts/compare": { post: { summary: "Compare 2–5 prompts across 8 quality criteria" } },
      "/api/prompts/image-to-prompt": { post: { summary: "Analyze image and generate platform-ready prompt" } },
      "/api/prompts/voice-to-prompt": { post: { summary: "Transform speech/transcript into structured prompt" } },
      "/api/prompts/translate": { post: { summary: "Translate prompts preserving technical terms" } },
      "/api/templates": { get: { summary: "Search and paginate prompt templates" }, post: { summary: "Create personal template" } },
      "/api/history": { get: { summary: "List authenticated user's prompt history" } },
      "/api/folders": { get: { summary: "List user folders" }, post: { summary: "Create folder" } },
      "/api/tags": { get: { summary: "List user tags" }, post: { summary: "Create tag" } },
      "/api/user/profile": { get: { summary: "Get user profile" }, patch: { summary: "Update user profile" } },
      "/api/user/preferences": { get: { summary: "Get language preferences" }, patch: { summary: "Update language preferences" } },
      "/api/rag/knowledge/upload": { post: { summary: "Upload knowledge document for RAG ingestion" } },
      "/api/rag/knowledge/url": { post: { summary: "Ingest approved HTTPS URL into RAG" } },
      "/api/rag/search": { post: { summary: "Hybrid vector + keyword + RRF retrieval" } },
      "/api/subscriptions/plans": { get: { summary: "List Free, Pro, and Premium subscription plans" } },
      "/api/subscriptions/current": { get: { summary: "Get current user subscription" } },
      "/api/usage": { get: { summary: "Get current billing period usage & quota" } }
    }
  });
}
