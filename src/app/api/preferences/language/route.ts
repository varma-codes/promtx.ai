import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ uiLanguage: "en", defaultOutputLanguage: "English", persisted: false });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ uiLanguage: "en", defaultOutputLanguage: "English", persisted: false });
  }

  const { data } = await (supabase as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: Record<string, string> | null }> } } };
  })
    .from("user_preferences")
    .select("*")
    .eq("user_id", auth.user.id)
    .single();

  return NextResponse.json({
    uiLanguage: data?.ui_language || "en",
    defaultOutputLanguage: data?.default_output_language || "English",
    persisted: Boolean(data)
  });
}

export async function PUT(request: Request) {
  const body = await request.json();
  const uiLanguage = String(body?.uiLanguage || "en");
  const defaultOutputLanguage = String(body?.defaultOutputLanguage || "English");

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json({ uiLanguage, defaultOutputLanguage, persisted: false });
  }
  const supabase = createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ uiLanguage, defaultOutputLanguage, persisted: false });
  }

  await (supabase as unknown as {
    from: (t: string) => { upsert: (r: Record<string, unknown>) => Promise<unknown> };
  })
    .from("user_preferences")
    .upsert({
      user_id: auth.user.id,
      ui_language: uiLanguage,
      default_output_language: defaultOutputLanguage,
      updated_at: new Date().toISOString()
    });

  return NextResponse.json({ uiLanguage, defaultOutputLanguage, persisted: true });
}
