import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";

const verifyAdmin = createAdminGuard();

export async function GET(_req: Request, context: { params: { id: string } }) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const job = sharedIngestionManager.getJob(context.params.id);
  if (!job) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Job not found." } }, { status: 404 });
  }
  return NextResponse.json({ data: job });
}
