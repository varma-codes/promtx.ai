import { NextResponse } from "next/server";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";

export async function GET() {
  return NextResponse.json({
    count: SUPPORTED_PLATFORMS.length,
    platforms: SUPPORTED_PLATFORMS
  });
}
