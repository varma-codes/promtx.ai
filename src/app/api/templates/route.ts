import { NextResponse } from "next/server";
import { SEED_TEMPLATES } from "@/config/templates-seed";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { filterAndPaginateTemplates } from "@/services/library/template-service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || undefined;
  const category = searchParams.get("category") || undefined;
  const platformId = searchParams.get("platformId") || undefined;
  const featuredOnly = searchParams.get("featured") === "true";
  const sortBy = (searchParams.get("sortBy") as "popular" | "recent") || "popular";
  const page = Number(searchParams.get("page") || 1);
  const pageSize = Number(searchParams.get("pageSize") || 12);

  const env = getServerEnv();
  if (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = createSupabaseServerClient();
      const { data, error } = await (supabase as unknown as {
        from: (t: string) => { select: (cols: string) => Promise<{ data: unknown[] | null; error: { message: string } | null }> };
      })
        .from("prompt_templates")
        .select("*");

      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map((row: unknown) => {
          const r = row as Record<string, unknown>;
          return {
            id: String(r.id),
            title: String(r.title),
            description: String(r.description),
            category: String(r.category),
            platformId: String(r.platform_id) as (typeof SEED_TEMPLATES)[number]["platformId"],
            promptContent: String(r.prompt_content),
            requiredFields: (r.required_fields as string[]) || [],
            optionalFields: (r.optional_fields as string[]) || [],
            tags: (r.tags as string[]) || [],
            isPublic: Boolean(r.is_public),
            isFeatured: Boolean(r.is_featured),
            isVerifiedPlatform: Boolean(r.is_verified_platform),
            usageCount: Number(r.usage_count || 0),
            authorName: String(r.author_name || "Community"),
            createdAt: String(r.created_at)
          };
        });
        const dbIds = new Set(mapped.map((m) => m.id));
        const combined = [...mapped, ...SEED_TEMPLATES.filter((s) => !dbIds.has(s.id))];
        return NextResponse.json(
          filterAndPaginateTemplates(combined, { q, category, platformId, featuredOnly, sortBy, page, pageSize })
        );
      }
    } catch {
      // Fallback to verified seed catalog if table isn't migrated yet
    }
  }

  return NextResponse.json(
    filterAndPaginateTemplates(SEED_TEMPLATES, { q, category, platformId, featuredOnly, sortBy, page, pageSize })
  );
}

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { error: { code: "SUPABASE_NOT_CONFIGURED", message: "Personal templates require Supabase configuration." } },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to create personal templates." } },
      { status: 401 }
    );
  }

  const body = await request.json();
  if (!body?.title || !body?.promptContent || !body?.category || !body?.platformId) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Title, category, platform, and promptContent are required." } },
      { status: 400 }
    );
  }

  const { data, error } = await (supabase as unknown as {
    from: (t: string) => {
      insert: (r: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } };
    };
  })
    .from("prompt_templates")
    .insert({
      user_id: authData.user.id,
      title: String(body.title).trim(),
      description: String(body.description || "").trim(),
      category: String(body.category),
      platform_id: String(body.platformId),
      prompt_content: String(body.promptContent),
      required_fields: Array.isArray(body.requiredFields) ? body.requiredFields : [],
      optional_fields: Array.isArray(body.optionalFields) ? body.optionalFields : [],
      tags: Array.isArray(body.tags) ? body.tags : [],
      is_public: false,
      is_verified_platform: false,
      author_name: authData.user.email || "Personal"
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ data }, { status: 201 });
}
