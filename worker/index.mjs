import app from "vinext/server/fetch-handler";
import { WorkerEntrypoint } from "cloudflare:workers";
import { cronPath, currentShopSlot } from "./schedules.mjs";
import { productionRequest } from "./ingress.mjs";
import { eventUrl, historyUrl, landingRenderer, landingUrl, renderPublicPage } from "./public-pages.mjs";
import { COUNTRY_PATHS } from "../src/lib/countries.ts";

const renderLanding = landingRenderer();
const publishedHistory = new Set(["/church/journeys", "/church/people", ...__HISTORY_PATHS__]);
const calendars = new Set(["/festivals", ...COUNTRY_PATHS.map(path => "/festivals" + path), ...__FESTIVAL_GUIDES__]);

const phase = import.meta.env.MODE.startsWith("cf-") ? import.meta.env.MODE.slice(3) : "preview";
const target = phase === "preview" ? "preview" : "production";

function schedulerReady(env) {
  return phase === "live" && env.LUKEMAP_PHASE === phase && env.LUKEMAP_STAGE === target &&
    env.CRON_OWNER === "cloudflare" && !!env.CRON_SECRET;
}

async function invokeJob(path, env, ctx, catchUp = false) {
  if (!schedulerReady(env)) throw new Error("Cron disabled");
  const request = new Request(new URL(path, env.NEXT_PUBLIC_SITE_URL), {
    headers: { authorization: "Bearer " + env.CRON_SECRET, ...(catchUp && { "x-lukemap-catch-up": "1" }) },
  });
  const response = await app.fetch(request, env, ctx);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || result.ok === false || result.failed || result.stopped) {
    throw new Error("Scheduled job failed: " + path);
  }
  return result;
}

// Private service binding only. Never add this method to the public fetch handler.
export class ShopCatchUp extends WorkerEntrypoint {
  async runCurrentSlot() {
    const slot = currentShopSlot(new Date());
    if (!slot || !schedulerReady(this.env)) return { available: false };
    const result = await invokeJob("/api/cron/shop/" + slot, this.env, this.ctx, true);
    return { slot, duplicate: result.skipped === "duplicate", searched: result.searched ?? 0 };
  }
}

export default {
  async fetch(request, env, ctx) {
    if (env.LUKEMAP_STAGE !== target) return new Response(null, { status: 503 });
    if (target === "production" && (env.LUKEMAP_PHASE !== phase ||
        env.CRON_OWNER !== (phase === "live" ? "cloudflare" : "vercel"))) {
      return new Response(null, { status: 503 });
    }
    const preview = target === "preview";
    // Check the original headers before preview/production remove credentials.
    const guestPage = landingUrl(request, preview);
    const path = new URL(request.url).pathname;
    if (preview) {
      const headers = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };
      if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers });
      if (!["GET", "HEAD"].includes(request.method) ||
          /^\/(?:admin|auth|me|api\/cron|api\/traffic)(?:\/|$)/i.test(path)) {
        return new Response(null, { status: 403, headers });
      }
      const clean = new Headers(request.headers);
      clean.delete("authorization");
      clean.delete("cookie");
      request = new Request(request, { headers: clean });
    }
    if (!preview) {
      const incoming = productionRequest(request, env);
      if (incoming instanceof Response) return incoming;
      // Decide eligibility before replacing any incoming credentials or headers.
      const page = path.startsWith("/church/") ? historyUrl(request, publishedHistory)
        : calendars.has(path) ? historyUrl(request, calendars) : eventUrl(request, COUNTRY_PATHS);
      if (page) return renderPublicPage(page, clean => app.fetch(clean, env, ctx),
        work => ctx.waitUntil(work), caches.default, __PAGE_CACHE_BUILD__);
      request = incoming;
    }
    // Sitemap contents are public and independent of the visitor. Never vary
    // this cached response by a browser's cookies or other incoming headers.
    if (path === "/sitemap.xml" && request.method === "GET") {
      const canonical = new Request(new URL(path, request.url));
      const cacheKey = new URL("?format=16", canonical.url).href;
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
      const result = await app.fetch(canonical, env, ctx);
      if (result.status === 200 && result.headers.get("content-type")?.includes("xml")) {
        const response = new Response(result.body, result);
        response.headers.delete("set-cookie");
        response.headers.set("Cache-Control", "public, max-age=300, s-maxage=3600");
        if (preview) response.headers.set("X-Robots-Tag", "noindex, nofollow");
        ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
        return response;
      }
      return result;
    }
    const result = guestPage
      ? await renderLanding(guestPage, clean => app.fetch(clean, env, ctx), work => ctx.waitUntil(work))
      : await app.fetch(request, env, ctx);
    if (!preview) return result;
    const response = new Response(result.body, result);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.delete("set-cookie");
    return response;
  },

  async scheduled(controller, env, ctx) {
    const path = cronPath(controller.cron, controller.scheduledTime);
    await invokeJob(path, env, ctx);
  },
};
