import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      {
        error: {
          code: "SUPABASE_NOT_CONFIGURED",
          message:
            "Cloud draft saving requires Supabase configuration in .env.local and running migrations."
        }
      },
      { status: 503 }
    );
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Sign in to save custom builder drafts." } },
        { status: 401 }
      );
    }

    const payload = await request.json();
    if (!payload?.assembledPrompt) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Add at least one section before saving." } },
        { status: 400 }
      );
    }

    const { error } = await (supabase as unknown as {
      from: (t: string) => { insert: (r: Record<string, unknown>) => Promise<{ error: { message: string } | null }> };
    })
      .from("builder_drafts")
      .insert({
        user_id: authData.user.id,
        title: payload.title || "Custom Prompt Draft",
        platform_id: payload.targetPlatform || "universal",
        section_order: payload.sectionOrder || [],
        fields: payload.fields || {},
        assembled_prompt: payload.assembledPrompt
      });

    if (error) {
      return NextResponse.json(
        { error: { code: "DB_ERROR", message: error.message } },
        { status: 500 }
      );
    }

    return NextResponse.json({ saved: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "SAVE_FAILED", message: err instanceof Error ? err.message : "Failed to save draft." } },
      { status: 500 }
    );
  }
}
