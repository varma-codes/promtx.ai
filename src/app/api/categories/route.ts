import { NextResponse } from "next/server";
import { USER_CATEGORIES } from "@/config/categories";

export async function GET() {
  return NextResponse.json({
    count: USER_CATEGORIES.length,
    categories: USER_CATEGORIES
  });
}
