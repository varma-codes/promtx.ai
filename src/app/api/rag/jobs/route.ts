import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const jobs = sharedIngestionManager.listJobs();
  return NextResponse.json({ items: jobs, total: jobs.length });
}
