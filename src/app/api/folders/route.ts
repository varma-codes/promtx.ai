import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase required." } }, { status: 503 });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });

  const { data, error } = await (supabase as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { order: (col: string, opts: { ascending: boolean }) => Promise<{ data: unknown[]; error: { message: string } | null }> } } };
  })
    .from("prompt_folders")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("name", { ascending: true });

  if (error) return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  return NextResponse.json({ items: data || [] });
}

export async function POST(request: Request) {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: { code: "SUPABASE_NOT_CONFIGURED", message: "Supabase required." } }, { status: 503 });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });

  const body = await request.json();
  const name = String(body?.name || "").trim();
  if (name.length < 1 || name.length > 80) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Folder name must be 1–80 characters." } }, { status: 400 });
  }

  const { data, error } = await (supabase as unknown as {
    from: (t: string) => { insert: (r: Record<string, unknown>) => { select: () => { single: () => Promise<{ data: unknown; error: { message: string } | null }> } } };
  })
    .from("prompt_folders")
    .insert({ user_id: auth.user.id, name })
    .select()
    .single();

  if (error) return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  return NextResponse.json({ data }, { status: 201 });
}
