import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { schedules, cronPath } from "../worker/schedules.mjs";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
test("four Cloudflare schedules dispatch exactly the nine Vercel routes in UTC", async () => {
  const { crons } = JSON.parse(await read("vercel.json"));
  const minutes = [];
  for (const cron of Object.keys(schedules)) {
    const [minute, hours, ...days] = cron.split(" ");
    assert.deepEqual(days, ["*", "*", "*"]);
    for (const hour of hours.split(",")) {
      const scheduled = Date.UTC(2026, 11, 23, Number(hour), Number(minute));
      minutes.push({ schedule: minute + " " + hour + " * * *", path: cronPath(cron, scheduled) });
    }
  }
  const byPath = (a, b) => a.path.localeCompare(b.path);
  assert.equal(Object.keys(schedules).length, 4);
  assert.deepEqual(minutes.sort(byPath), crons.sort(byPath));
  assert.throws(() => cronPath("unknown", 0));
});

test("staging has no production routes, triggers or secrets", async () => {
  const config = JSON.parse(await read("wrangler.jsonc"));
  assert.equal(config.name, "lukemap-stage");
  assert.equal(config.vars.LUKEMAP_STAGE, "preview");
  assert.equal(config.triggers, undefined);
  assert.equal(config.route, undefined);
  assert.equal(config.routes, undefined);
  assert.equal(config.vars.CRON_SECRET, undefined);
});
