import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";

const verifyAdmin = createAdminGuard();

export async function POST(_req: Request, context: { params: { id: string } }) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  try {
    const job = await sharedIngestionManager.reprocessSource(context.params.id);
    return NextResponse.json({ job }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "REPROCESS_FAILED", message: err instanceof Error ? err.message : "Failed." } },
      { status: 404 }
    );
  }
}
