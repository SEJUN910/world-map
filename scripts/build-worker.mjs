import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { staticHeaders, verifyWorker, workerFiles } from "./worker-config.mjs";
import { audit } from "./history-audit.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const phase = process.argv[2];
const report = audit();
if (report.failures.length) throw new Error("Church history audit failed\n" + report.failures.join("\n"));
console.log("History audit passed", report.events, "events,", report.profiles, "people,", report.stories, "features");
const { source, folder } = workerFiles(phase);
const offline = phase === "offline";
verifyWorker(offline ? "production" : phase, JSON.parse(readFileSync(source, "utf8")));
// Vite and Wrangler may independently load env files. Never mix local
// credentials into this test, even if the public input would be overridden.
if (offline && readdirSync(".").some(name => /^(\.env|\.dev\.vars)($|\.)/.test(name) && name !== ".env.example")) {
  throw new Error("Use a clean worktree without env files for the offline test");
}
const env = offline ? {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|USERPROFILE|TEMP|TMP|HOME|LOCALAPPDATA|APPDATA|PATHEXT)$/i.test(name))),
  CI: "true", WRANGLER_SEND_METRICS: "false", NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SITE_URL: "https://lukearound.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://offlinefixture000001.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_offlinefixture0000000000000000",
} : process.env;
const run = (...args) => execFileSync(process.execPath, args, { env, stdio: "inherit" });
// Do not leave a different deployment target selected after a local build.
const files = [".wrangler/deploy/config.json", "next-env.d.ts"];
const previous = files.map(file => existsSync(file) ? readFileSync(file) : null);
try {
  const require = createRequire(import.meta.url);
  run(require.resolve("vite/package.json").replace(/package\.json$/, "bin/vite.js"), "build", "--mode", "cf-" + phase);
  const headers = folder + "/client/_headers";
  const files = readdirSync(folder + "/client/_next/static", { recursive: true });
  writeFileSync(headers, staticHeaders(readFileSync(headers, "utf8"), files));
  run("scripts/check-worker.mjs", phase);
  if (offline) run("scripts/offline-worker.mjs");
} finally {
  files.forEach((file, i) => previous[i] ? writeFileSync(file, previous[i]) : rmSync(file, { force: true }));
}
