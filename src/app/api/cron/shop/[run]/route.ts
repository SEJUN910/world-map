import { NextRequest, NextResponse } from "next/server";
import { refreshShop } from "@/lib/shop-refresh";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One slot per two hours. The database also checks the slot and the shared budget.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse(null, { status: 401 });
  const slot = /^\/api\/cron\/shop\/([1-9]|1[0-2])\/?$/.exec(request.nextUrl.pathname)?.[1];
  if (!slot) return new NextResponse(null, { status: 404 });
  const result = await refreshShop(new Date(), {
    slot: Number(slot), catchUp: request.headers.get("x-lukemap-catch-up") === "1",
  });
  if (!result.ok && result.reason === "duplicate") return NextResponse.json({ ok: true, skipped: "duplicate" });
  if (!result.ok) return NextResponse.json(result, { status: result.reason === "wrong_slot" ? 409 : 503 });
  return NextResponse.json(result);
}
