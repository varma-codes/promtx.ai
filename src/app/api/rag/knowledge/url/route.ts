import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { resolveAndValidateKnowledgeUrl } from "@/services/rag/security";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";
import type { KnowledgeAccessScope } from "@/types";

const verifyAdmin = createAdminGuard();
const ALLOWED_SCOPES: KnowledgeAccessScope[] = ["public", "private", "admin"];
const MAX_HTML_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const url = String(body?.url || "").trim();
    const title = String(body?.title || url).trim();
    const categoryId = String(body?.categoryId || "general-ai-prompting");
    const platformId = body?.platformId ? String(body.platformId) : undefined;
    const rawScope = String(body?.accessScope || "public") as KnowledgeAccessScope;
    const accessScope: KnowledgeAccessScope = ALLOWED_SCOPES.includes(rawScope) ? rawScope : "public";

    const urlCheck = await resolveAndValidateKnowledgeUrl(url);
    if (!urlCheck.valid) {
      return NextResponse.json(
        { error: { code: "INVALID_URL", message: urlCheck.error } },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { "User-Agent": "PromptX-AI-RAG-Ingestor/1.0" },
        redirect: "manual",
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      return NextResponse.json(
        { error: { code: "REDIRECT_BLOCKED", message: "HTTP redirects are blocked during URL ingestion for security." } },
        { status: 400 }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: { code: "FETCH_FAILED", message: `Approved URL returned HTTP ${res.status}.` } },
        { status: 502 }
      );
    }

    const contentLength = Number(res.headers.get("content-length") || 0);
    if (contentLength > MAX_HTML_BYTES) {
      return NextResponse.json(
        { error: { code: "PAYLOAD_TOO_LARGE", message: "Fetched webpage exceeds 5 MB limit." } },
        { status: 413 }
      );
    }

    const html = await res.text();
    if (Buffer.byteLength(html, "utf8") > MAX_HTML_BYTES) {
      return NextResponse.json(
        { error: { code: "PAYLOAD_TOO_LARGE", message: "Fetched webpage exceeds 5 MB limit." } },
        { status: 413 }
      );
    }

    const { source, job, duplicate } = sharedIngestionManager.enqueueSource({
      title,
      fileNameOrUrl: url,
      fileType: "url",
      categoryId,
      platformId,
      ownerId: auth.user.userId,
      accessScope,
      rawText: html
    });

    if (!duplicate) {
      setTimeout(() => {
        sharedIngestionManager.processJob(job.id).catch(() => {});
      }, 0);
    }

    return NextResponse.json({ source, job, duplicate }, { status: duplicate ? 200 : 202 });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "URL_INGEST_ERROR", message: err instanceof Error ? err.message : "Failed." } },
      { status: 500 }
    );
  }
}
