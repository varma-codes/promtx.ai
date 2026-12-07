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
            "Saving prompts to the cloud database requires Supabase configuration in .env.local and running database migrations."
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
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Sign in to save enhanced prompts to your workspace library."
          }
        },
        { status: 401 }
      );
    }

    const payload = await request.json();
    if (!payload?.originalPrompt || !payload?.enhancedPrompt) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Both originalPrompt and enhancedPrompt are required to save."
          }
        },
        { status: 400 }
      );
    }

    // Note: Table schema defined in supabase/migrations/0002_prompts_and_usage.sql
    const { error } = await (supabase as unknown as {
      from: (table: string) => { insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }> };
    })
      .from("prompts")
      .insert({
        user_id: authData.user.id,
        original_prompt: payload.originalPrompt,
        enhanced_prompt: payload.enhancedPrompt,
        detected_task: payload.detectedTask ?? null,
        improvement_summary: payload.improvementSummary ?? null,
        platform_id: payload.targetPlatform,
        category_id: payload.category,
        style: payload.style,
        depth: payload.depth,
        output_language: payload.outputLanguage ?? "English",
        quality_score: payload.qualityScore?.overall ?? 0,
        quality_dimensions: payload.qualityScore?.dimensions ?? {}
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
      {
        error: {
          code: "SAVE_FAILED",
          message: err instanceof Error ? err.message : "Failed to save prompt."
        }
      },
      { status: 500 }
    );
  }
}
