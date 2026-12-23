import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_");
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SITE_URL"]) {
    if (!env[name]) throw new Error("Worker build requires " + name);
  }
  return {
    // The existing CSP permits same-origin fonts. Keep small font subsets
    // in static files as well, so the browser never needs data: for fonts.
    build: { assetsInlineLimit: (file) => /\.woff2?$/i.test(file) ? false : undefined },
    resolve: { alias: { sharp: fileURLToPath(new URL("./worker/no-sharp.mjs", import.meta.url)) } },
    define: { "process.env.NEXT_PUBLIC_CF_WORKER": JSON.stringify("1") },
    plugins: [
      vinext(),
      cloudflare({
        viteEnvironment: {
          name: "rsc",
          childEnvironments: ["ssr"],
        },
      }),
    ],
  };
});
