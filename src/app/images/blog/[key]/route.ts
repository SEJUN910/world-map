import { NextResponse } from "next/server";
import { coverUrl, fileUrl, IMAGE_KEY } from "@/lib/blog";
import { NOTION_FILES } from "@/lib/csp";
import { publicClient } from "@/lib/event-repository";
import { getBlock, getPage, notionConfig } from "@/lib/notion";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 룩픽 블로그 photos stay in Notion, whose file links expire within an hour. This asks Notion for a
// fresh link and sends the browser there; the CDN keeps the answer for 45 minutes, so Notion is
// asked at most about once per photo per 45 minutes. Only photos of stored (published) posts are
// served (blog_posts.image_keys). A photo linked from another site is passed through, up to 4 MB.
const NOTION_HOSTS = new Set(NOTION_FILES.map((origin) => new URL(origin).host));
const MAX_BYTES = 4 * 1024 * 1024;
const none = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const key = (await params).key;
  const config = notionConfig();
  if (!IMAGE_KEY.test(key) || !config) return none();
  const { data, error } = await publicClient().from("blog_posts").select("notion_id").contains("image_keys", [key]).limit(1);
  if (error || !data?.length) return none();
  const id = key.slice(1);
  let url: string | null;
  try {
    url = key.startsWith("c") ? coverUrl(await getPage(config.token, id))
      : await getBlock(config.token, id).then((block) => block.type === "image" ? fileUrl(block.image) : null);
  } catch (failure) {
    console.error("[blog] image link failed", failure instanceof Error ? failure.message.slice(0, 80) : "");
    return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  if (!url) return none();
  const target = new URL(url);
  if (NOTION_HOSTS.has(target.host)) return NextResponse.redirect(target, { status: 302, headers: { "Cache-Control": "public, max-age=600, s-maxage=2700" } });
  const response = await fetch(target, { signal: AbortSignal.timeout(10_000), redirect: "follow" }).catch(() => null);
  const type = response?.headers.get("content-type") ?? "";
  if (!response?.ok || !/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return none();
  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return none();
  return new NextResponse(body, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, s-maxage=2592000", "X-Content-Type-Options": "nosniff" } });
}
