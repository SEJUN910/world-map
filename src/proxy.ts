import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/session";
import { isLocale } from "@/lib/i18n";
import { searchIndexingEnabled } from "@/lib/site";

export async function proxy(request: NextRequest) {
  // Always overwrite this internal header; never trust one sent by a client.
  const locale = request.nextUrl.searchParams.get("lang");
  request.headers.delete("x-festiva-locale");
  if (isLocale(locale)) request.headers.set("x-festiva-locale", locale);
  // Only a signed-in visitor (a Supabase "sb-…" auth cookie) has a session to check and refresh.
  // Everyone else, crawlers included, skips the Supabase client and the token check.
  const signedIn = request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  const response = signedIn ? await updateSession(request) : NextResponse.next({ request });
  if (!searchIndexingEnabled) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|assets/|images/|api/cron/|robots.txt|sitemap.xml|rss.xml|og/|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|txt|xml|json|woff2?)$).*)",
  ],
};
