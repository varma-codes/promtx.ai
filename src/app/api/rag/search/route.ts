import { NextResponse } from "next/server";
import { getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { sharedRAGEngine } from "@/services/rag/retrieval-engine";
import type { RetrievalMethod } from "@/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = String(body?.query || "").trim();
    if (query.length < 2) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Search query must be at least 2 characters." } },
        { status: 400 }
      );
    }

    const user = await getAuthenticatedUserFromSupabase();
    const requestingUserId = user?.accountStatus === "active" ? user.userId : null;

    const assembled = await sharedRAGEngine.retrieveAndAssemble({
      query,
      categoryId: body.categoryId || undefined,
      platformId: body.platformId || undefined,
      sourceId: body.sourceId || undefined,
      requestingUserId,
      topK: body.topK ? Number(body.topK) : undefined,
      method: (body.method as RetrievalMethod) || "hybrid"
    });

    return NextResponse.json({ data: assembled });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "SEARCH_ERROR", message: err instanceof Error ? err.message : "Search failed." } },
      { status: 500 }
    );
  }
}
