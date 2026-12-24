import { NextRequest, NextResponse } from "next/server";
import { refreshShop } from "@/lib/shop-refresh";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 루크 쇼핑 refresh (vercel.json: six daily runs two hours apart, /api/cron/shop/1 … /6); the
// batch and its Coupang call limit are in src/lib/shop-refresh.ts. Six runs × 8 covers 48 items a day.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });
  const slot = /^\/api\/cron\/shop\/([1-6])\/?$/.exec(request.nextUrl.pathname)?.[1];
  if (!slot) return new NextResponse(null, { status: 404 });
  const result = await refreshShop(new Date(), { slot: Number(slot) });
  if (!result.ok && result.reason === "duplicate") return NextResponse.json({ ok: true, skipped: "duplicate" });
  if (!result.ok) return NextResponse.json(result, { status: result.reason === "wrong_slot" ? 409 : 503 });
  return NextResponse.json(result);
}
