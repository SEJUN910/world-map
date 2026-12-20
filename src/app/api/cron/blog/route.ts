import { NextRequest, NextResponse } from "next/server";
import { syncBlog } from "@/lib/blog-sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 룩픽 블로그: once a day (vercel.json, 06:40 KST) the posts marked 발행 in Notion are brought over
// (src/lib/blog-sync.ts). The admin's "노션에서 지금 반영" does the same at once.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });
  const result = await syncBlog();
  if (!result.ok) return NextResponse.json(result, { status: result.reason === "no-notion" ? 200 : 500 });
  return NextResponse.json(result);
}
