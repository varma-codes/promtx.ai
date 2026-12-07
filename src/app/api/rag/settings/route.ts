import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { getRAGSettings, updateRAGSettings } from "@/services/rag/settings";

const verifyAdmin = createAdminGuard();

const ragSettingsPatchSchema = z.object({
  chunkingMethod: z.enum(["fixed", "recursive", "paragraph", "heading", "semantic"]).optional(),
  chunkSize: z.number().int().min(100).max(4000).optional(),
  chunkOverlap: z.number().int().min(0).max(1000).optional(),
  minChunkSize: z.number().int().min(20).max(1000).optional(),
  maxChunkSize: z.number().int().min(200).max(8000).optional(),
  vectorCandidateCount: z.number().int().min(1).max(100).optional(),
  keywordCandidateCount: z.number().int().min(1).max(100).optional(),
  finalCandidateCount: z.number().int().min(1).max(30).optional(),
  similarityThreshold: z.number().min(0).max(1).optional(),
  vectorWeight: z.number().min(0).max(2).optional(),
  keywordWeight: z.number().min(0).max(2).optional(),
  rrfK: z.number().int().min(1).max(200).optional(),
  enableReranking: z.boolean().optional(),
  maxContextTokens: z.number().int().min(100).max(16000).optional()
});

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  return NextResponse.json({ data: getRAGSettings() });
}

export async function PATCH(request: Request) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  try {
    const patch = ragSettingsPatchSchema.parse(await request.json());
    const updated = updateRAGSettings(patch);
    return NextResponse.json({ data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: err.issues[0]?.message || "Invalid RAG settings." } },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } },
      { status: 400 }
    );
  }
}
