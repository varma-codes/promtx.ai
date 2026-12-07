import { NextResponse } from "next/server";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";

const verifyAdmin = createAdminGuard();

export async function GET(_req: Request, context: { params: { id: string } }) {
  const src = sharedIngestionManager.getSource(context.params.id);
  if (!src) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Knowledge source not found." } }, { status: 404 });
  }
  if (src.accessScope !== "public") {
    const user = await getAuthenticatedUserFromSupabase();
    const isAdmin = user?.role === "admin" && user.accountStatus === "active";
    if (!isAdmin && !(src.accessScope === "private" && user && src.ownerId === user.userId)) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Access denied." } }, { status: 403 });
    }
  }
  return NextResponse.json({ data: src });
}

export async function DELETE(_req: Request, context: { params: { id: string } }) {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const deleted = sharedIngestionManager.deleteSource(context.params.id);
  if (!deleted) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Knowledge source not found." } }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
