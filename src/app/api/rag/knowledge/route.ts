import { NextResponse } from "next/server";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { sharedIngestionManager } from "@/services/rag/ingestion-pipeline";
import { sharedRAGEngine } from "@/services/rag/retrieval-engine";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() || "";
  const categoryId = searchParams.get("categoryId");
  const user = await getAuthenticatedUserFromSupabase();
  const isAdmin = user?.role === "admin" && user.accountStatus === "active";

  const sources = sharedIngestionManager.listSources().filter((s) => {
    if (s.accessScope === "admin" && !isAdmin) return false;
    if (s.accessScope === "private" && !isAdmin && s.ownerId !== user?.userId) return false;
    if (categoryId && categoryId !== "all" && s.categoryId !== categoryId) return false;
    if (q && !`${s.title} ${s.fileNameOrUrl} ${s.description || ""}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return NextResponse.json({
    items: sources,
    total: sources.length,
    totalChunks: isAdmin ? sharedRAGEngine.getAllChunks().length : undefined
  });
}
