import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { error: { code: "SUPABASE_NOT_CONFIGURED", message: "Prompt history requires Supabase configuration." } },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to view your prompt history." } },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() || "";
  const platformId = searchParams.get("platformId");
  const categoryId = searchParams.get("categoryId");
  const sourceType = searchParams.get("sourceType");
  const folderId = searchParams.get("folderId");
  const tag = searchParams.get("tag");
  const favoritesOnly = searchParams.get("favorites") === "true";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 20)));

  const { data, error } = await (supabase as unknown as {
    from: (t: string) => {
      select: (c: string) => {
        eq: (k: string, v: string) => {
          order: (col: string, opts: { ascending: boolean }) => Promise<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>;
        };
      };
    };
  })
    .from("prompts")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }

  const filtered = (data || []).filter((row) => {
    if (platformId && platformId !== "all" && row.platform_id !== platformId) return false;
    if (categoryId && categoryId !== "all" && row.category_id !== categoryId) return false;
    if (sourceType && sourceType !== "all" && row.source_type !== sourceType) return false;
    if (folderId && row.folder_id !== folderId) return false;
    if (favoritesOnly && !row.is_favorite) return false;
    if (tag && (!Array.isArray(row.tags) || !row.tags.includes(tag))) return false;
    if (q) {
      const text = `${row.title || ""} ${row.original_prompt || ""} ${row.enhanced_prompt || ""}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const start = (page - 1) * pageSize;
  return NextResponse.json({
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize
  });
}
