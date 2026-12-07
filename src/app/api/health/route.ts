import { NextResponse } from "next/server";
import { getEnvironmentReadiness } from "@/config/env";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { USER_CATEGORIES } from "@/config/categories";
import { PLATFORM_MODULES } from "@/config/modules";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "PromptX AI",
    stage: "update-1-foundation",
    timestamp: new Date().toISOString(),
    registries: {
      platforms: SUPPORTED_PLATFORMS.length,
      categories: USER_CATEGORIES.length,
      plannedModules: PLATFORM_MODULES.length
    },
    environment: getEnvironmentReadiness()
  });
}
