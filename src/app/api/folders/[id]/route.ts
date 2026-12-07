import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase required." } }, { status: 503 });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });

  const body = await request.json();
  const name = String(body?.name || "").trim();
  if (!name) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Folder name required." } }, { status: 400 });

  const { error } = await (supabase as unknown as {
    from: (t: string) => { update: (r: Record<string, unknown>) => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
  })
    .from("prompt_folders")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", context.params.id)
    .eq("user_id", auth.user.id);

  if (error) return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  return NextResponse.json({ updated: true });
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase required." } }, { status: 503 });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });

  // prompts.folder_id uses ON DELETE SET NULL so prompts are preserved safely
  const { error } = await (supabase as unknown as {
    from: (t: string) => { delete: () => { eq: (k: string, v: string) => { eq: (k2: string, v2: string) => Promise<{ error: { message: string } | null }> } } };
  })
    .from("prompt_folders")
    .delete()
    .eq("id", context.params.id)
    .eq("user_id", auth.user.id);

  if (error) return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
