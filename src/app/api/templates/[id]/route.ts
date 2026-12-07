import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSeedTemplateById } from "@/services/library/template-service";

export async function GET(_request: Request, context: { params: { id: string } }) {
  const seed = getSeedTemplateById(context.params.id);
  if (seed) {
    return NextResponse.json({ data: seed });
  }

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Template not found." } }, { status: 404 });
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await (supabase as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } } };
  })
    .from("prompt_templates")
    .select("*")
    .eq("id", context.params.id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Template not found." } }, { status: 404 });
  }
  return NextResponse.json({ data });
}

export async function PUT(request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase configuration required." } },
      { status: 503 }
    );
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const body = await request.json();
  const { error } = await (supabase as unknown as {
    from: (t: string) => { update: (r: Record<string, unknown>) => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
  })
    .from("prompt_templates")
    .update({
      title: body.title,
      description: body.description,
      prompt_content: body.promptContent,
      tags: body.tags,
      updated_at: new Date().toISOString()
    })
    .eq("id", context.params.id)
    .eq("user_id", auth.user.id);

  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ updated: true });
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase configuration required." } },
      { status: 503 }
    );
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { error } = await (supabase as unknown as {
    from: (t: string) => { delete: () => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
  })
    .from("prompt_templates")
    .delete()
    .eq("id", context.params.id)
    .eq("user_id", auth.user.id);

  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ deleted: true });
}
