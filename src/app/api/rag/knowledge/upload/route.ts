import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { validateKnowledgeFile } from "@/services/rag/security";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";
import type { KnowledgeAccessScope } from "@/types";

const verifyAdmin = createAdminGuard();
const ALLOWED_SCOPES: KnowledgeAccessScope[] = ["public", "private", "admin"];

export async function POST(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  try {
    const form = await request.formData();
    const file = form.get("file");
    const title = String(form.get("title") || "").trim();
    const categoryId = String(form.get("categoryId") || "general-ai-prompting");
    const platformId = form.get("platformId") ? String(form.get("platformId")) : undefined;
    const description = form.get("description") ? String(form.get("description")) : undefined;
    const rawScope = String(form.get("accessScope") || "public") as KnowledgeAccessScope;
    const accessScope: KnowledgeAccessScope = ALLOWED_SCOPES.includes(rawScope) ? rawScope : "public";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "MISSING_FILE", message: "Upload a knowledge file (PDF, DOCX, TXT, MD, CSV)." } },
        { status: 400 }
      );
    }

    const check = validateKnowledgeFile({ fileName: file.name, sizeBytes: file.size });
    if (!check.valid || !check.fileType) {
      return NextResponse.json(
        { error: { code: "INVALID_FILE", message: check.error } },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const { source, job, duplicate } = sharedIngestionManager.enqueueSource({
      title: title || file.name,
      fileNameOrUrl: file.name,
      fileType: check.fileType,
      categoryId,
      platformId,
      description,
      ownerId: auth.user.userId,
      accessScope,
      bytes
    });

    if (!duplicate) {
      // Trigger background processing asynchronously without blocking HTTP response
      setTimeout(() => {
        sharedIngestionManager.processJob(job.id).catch(() => {});
      }, 0);
    }

    return NextResponse.json({ source, job, duplicate }, { status: duplicate ? 200 : 202 });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "UPLOAD_ERROR", message: err instanceof Error ? err.message : "Upload failed." } },
      { status: 500 }
    );
  }
}
