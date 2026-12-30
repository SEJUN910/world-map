import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import journeys from "./content/church-history/journeys.json";
import readingGuides from "./content/reading-guides.json";
import { paulGuide } from "./src/lib/journey-index";
import { churchCountryPath, historyIsos, historyStories, historyPeople } from "./src/lib/church-history";

export default defineConfig(({ mode }) => {
  const phase = mode.startsWith("cf-") ? mode.slice(3) : "preview";
  if (!["preview", "production", "web", "live", "offline"].includes(phase)) {
    throw new Error("Unknown Worker build phase");
  }
  const productionWorker = phase !== "preview";
  const offline = phase === "offline";
  const env = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_");
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SITE_URL"]) {
    if (!env[name]) throw new Error("Worker build requires " + name);
  }
  if (productionWorker && env.NEXT_PUBLIC_SITE_URL !== "https://lukearound.com") {
    throw new Error("Production Worker requires the canonical LukeMap URL");
  }
  const fixtureUrl = env.NEXT_PUBLIC_SUPABASE_URL === "https://offlinefixture000001.supabase.co";
  const fixtureKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === "sb_publishable_offlinefixture0000000000000000";
  if (fixtureUrl !== offline || fixtureKey !== offline) {
    throw new Error("Offline builds require isolated fixtures. Never use them for deployment.");
  }
  return {
    // The existing CSP permits same-origin fonts. Keep small font subsets
    // in static files as well, so the browser never needs data: for fonts.
    build: {
      outDir: productionWorker ? "dist-" + phase : "dist",
      assetsInlineLimit: (file) => /\.woff2?$/i.test(file) ? false : undefined,
    },
    resolve: { alias: { sharp: fileURLToPath(new URL("./worker/no-sharp.mjs", import.meta.url)) } },
    define: {
      __PAGE_CACHE_BUILD__: JSON.stringify(Date.now().toString(36)),
      __FESTIVAL_GUIDES__: JSON.stringify(readingGuides.map(g => g.path).filter(p => p.startsWith("/festivals/"))),
      // Keep the history corpus out of the Worker entrypoint's cold-start path.
      __HISTORY_PATHS__: JSON.stringify([...historyIsos().map(churchCountryPath), ...historyStories().map(story => story.path),
        ...readingGuides.map(g => g.path).filter(p => p.startsWith("/church/")),
        ...historyPeople.map(person => person.path), paulGuide.path, ...journeys.map(journey => "/church/journeys/" + journey.slug)]),
      "process.env.NEXT_PUBLIC_CF_WORKER": JSON.stringify("1"),
      "process.env.LUKEMAP_STAGE": JSON.stringify(productionWorker ? "production" : "preview"),
    },
    plugins: [
      // Rotate client URLs once to recover browsers holding immutable script
      // 404s from the old wildcard rule. Keep the salt stable across releases.
      {
        name: "lukemap-client-cache-version",
        applyToEnvironment: environment => environment.name === "client",
        augmentChunkHash: () => "exact-asset-headers-v1",
      },
      vinext(),
      cloudflare({
        configPath: productionWorker ? `wrangler.${offline ? "production" : phase}.jsonc` : "wrangler.jsonc",
        ...(offline && { config: { name: "lukemap-offline", vars: { LUKEMAP_PHASE: "offline" } } }),
        viteEnvironment: {
          name: "rsc",
          childEnvironments: ["ssr"],
        },
      }),
    ],
  };
});
