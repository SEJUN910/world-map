import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import { buildCsp } from "./src/lib/csp";
import { RESIZABLE_POSTER_HOSTS } from "./src/lib/poster-hosts";
import { siteUrl } from "./src/lib/site";

// headers() is evaluated at build time: changing MAP_TILE_URL or the Supabase URL needs a redeploy.
const csp = buildCsp({ supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, mapTileUrl: process.env.MAP_TILE_URL });

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Content-Security-Policy", value: csp },
];

// The first address. Once NEXT_PUBLIC_SITE_URL names another host (lukearound.com), every
// page here moves there for good. /api and /auth stay so Vercel Cron and sign-ins already under
// way keep working. Evaluated at build time: changing the address needs a redeploy.
const LEGACY_HOST = "lukemap.vercel.app";
const movedFromLegacy = new URL(siteUrl).host !== LEGACY_HOST && siteUrl.startsWith("https://");

const config: NextConfig = {
  poweredByHeader: false,
  // Preserve Next’s default HTML-limited bots and include Kakao’s link scraper.
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|KakaoTalk|KakaoScrap|kakao-scrap`, "i"),
  // An isolated verification build does not overwrite the running dev server.
  distDir: process.env.FESTIVA_BUILD_DIR || ".next",
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Small public posters for lists, markers and cards (src/lib/poster-image.ts).
  // One format, one quality and two widths keep the Vercel transformation count
  // low; 31 days because a changed source image arrives under a new URL.
  images: {
    remotePatterns: RESIZABLE_POSTER_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname })),
    localPatterns: [{ pathname: "/assets/posters/**", search: "" }],
    formats: ["image/webp"],
    qualities: [70],
    imageSizes: [192],
    deviceSizes: [384],
    minimumCacheTTL: 2_678_400,
  },
  async redirects() {
    return movedFromLegacy ? [{ source: "/:path((?!api/|auth/).*)", has: [{ type: "host" as const, value: LEGACY_HOST }], destination: `${siteUrl}/:path`, permanent: true }] : [];
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};
export default config;
