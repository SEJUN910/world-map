// Integration test against disposable Postgres and real Supabase Auth.
// Containers share only loopback. No host ports or external auth providers.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { Response as WorkerResponse } from "miniflare";
import { fixtureWorker, ref } from "./fixture-worker.mjs";
import { sessionCookieOptions } from "../src/lib/supabase/cookie-options.ts";

const suffix = randomUUID().slice(0, 10);
const db = "luke-pg-" + suffix, auth = "luke-auth-" + suffix, bridge = "luke-http-" + suffix;
const started = [];
function docker(args, input) {
  const result = spawnSync("docker", args, { input, encoding: "utf8", timeout: 60000, windowsHide: true });
  // Never include input, SQL, sessions or container output in errors.
  if (result.status !== 0) throw Error((result.stderr.match(/ERROR:\s+[A-Z0-9]{5}\b/)?.[0] ?? "") + " Docker step failed: " + args[0] + " " + (args[1] === "-i" ? args[2] : ""));
  return result.stdout.trim();
}
function start(name, ...args) {
  docker(["run", "--pull=never", "--rm", "-d", "--name", name, "--network", name === db ? "none" : "container:" + db, ...args]);
  started.push(name);
}
const sql = input => docker(["exec", "-i", db, "psql", "-h", "127.0.0.1", "-XAtq", "-v", "VERBOSITY=sqlstate", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], input);
async function ready(check, service) {
  for (let i = 0; i < 35; i++) {
    try { if (check()) return; } catch { /* booting */ }
    await delay(500);
  }
  throw Error(service + " not ready");
}

const transport = `
  let raw = "";
  for await (const part of process.stdin) raw += part;
  const req = JSON.parse(raw);
  const r = await fetch("http://127.0.0.1:9999" + req.path, {
    method:req.method, headers:req.headers, body:req.body, redirect:"error",
    signal:AbortSignal.timeout(5000)
  });
  console.log(JSON.stringify([r.status,await r.text()]));
`;
const endpoint = "https://" + ref + ".supabase.co";
async function authFetch(input, init) {
  const req = new Request(input, init);
  const url = new URL(req.url);
  assert.ok(url.origin === endpoint && url.pathname.startsWith("/auth/v1/"));
  const payload = {
    path: url.pathname.slice("/auth/v1".length) + url.search,
    method: req.method,
    headers: { "content-type": "application/json", authorization: req.headers.get("authorization") ?? "" },
    body: req.method === "GET" ? undefined : await req.text(),
  };
  if (!payload.headers.authorization || payload.headers.authorization === "Bearer local-placeholder") delete payload.headers.authorization;
  const [status, body] = JSON.parse(docker(["exec", "-i", bridge, "node", "--input-type=module", "-e", transport], JSON.stringify(payload)));
  return new Response(body || null, { status, headers: { "content-type": "application/json" } });
}

async function account(label) {
  const jar = new Map();
  const client = createServerClient(endpoint, "local-placeholder", {
    global: { fetch: authFetch }, cookieOptions: sessionCookieOptions("https://lukearound.com", false),
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: updates => updates.forEach(({ name, value, options }) => {
        assert.ok(options.secure && options.path === "/");
        if (options.maxAge === 0) jar.delete(name); else jar.set(name, value);
      }),
    },
  });
  const fixture = { email: label + "@example.org", password: randomUUID() + "aA4!" };
  const signup = await client.auth.signUp(fixture);
  assert.ok(signup.data.user && !signup.error, "local signup");
  const id = signup.data.user.id;
  assert.match(id, /^[a-f0-9-]{36}$/);
  if (label === "administrator") sql(`update auth.users set raw_app_meta_data=raw_app_meta_data || '{"role":"admin"}'::jsonb where id='${id}';`);
  assert.ok(!(await client.auth.signOut({scope:"local"})).error);
  const result = await client.auth.signInWithPassword(fixture);
  assert.ok(!result.error && result.data.user?.id === id, "local sign in");
  const cookie = () => [...jar].map(([k,v]) => k + "=" + v).join("; ");
  assert.ok(cookie());
  return { id, client, cookie };
}

let worker;
try {
  start(db, "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine");
  await ready(() => sql("select 1;") === "1", "Postgres");
  sql("create schema auth; alter role postgres in database postgres set search_path = auth, public; create role anon; create role authenticated;");
  start(bridge, "node:24-bookworm-slim", "sleep", "900");
  const config = {
    API_EXTERNAL_URL: "http://127.0.0.1:9999", GOTRUE_SITE_URL: "http://localhost",
    GOTRUE_API_HOST: "127.0.0.1", GOTRUE_API_PORT: "9999", GOTRUE_DB_DRIVER: "postgres",
    GOTRUE_DB_DATABASE_URL: "postgres://postgres@127.0.0.1:5432/postgres?sslmode=disable",
    GOTRUE_DB_NAMESPACE: "auth", GOTRUE_JWT_SECRET: randomUUID() + randomUUID(),
    GOTRUE_JWT_AUD: "authenticated", GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated",
    GOTRUE_EXTERNAL_EMAIL_ENABLED: "true", GOTRUE_MAILER_AUTOCONFIRM: "true",
  };
  start(auth, ...Object.entries(config).flatMap(([k,v]) => ["-e", k + "=" + v]), "supabase/gotrue:v2.200.0");
  await ready(() => docker(["exec", bridge, "node", "-e",
    "fetch('http://127.0.0.1:9999/health').then(r=>process.exit(r.ok?0:1))"]) === "", "Auth");
  console.log("OK isolated Postgres and Supabase Auth on loopback");
  const admin = await account("administrator"), member = await account("member");
  const migration = file => readFileSync(new URL("../supabase/migrations/" + file + ".sql", import.meta.url), "utf8");
  // Provide only the dependencies of the ledger in this disposable database.
  sql(`
    create or replace function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims',true)::jsonb $$;
    create or replace function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to authenticated;
    create function public.is_admin() returns boolean language sql stable as $$
      select coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false) $$;
    create table public.analytics_settings(write_key_hash text);
    create table public.shop_items(id text, keyword text, status text);
    create table public.shop_products(item_key text, attempted_at timestamptz);
    create function public.store_shop_products(text,jsonb) returns int language sql as $$
      select jsonb_array_length($2) $$;
    insert into public.analytics_settings values(encode(sha256(convert_to('local-test','UTF8')), 'hex'));
  `);
  sql(migration("202612240001_shop_run_history"));
  sql(migration("202612240002_shop_history_admin_policy"));
  sql(migration("202612240003_shop_full_day"));
  sql(migration("202612240004_shop_spare_candidates"));
  // Exercise the real claim function against all hours in this disposable DB.
  // The transaction rolls back the clock fixture as well as all test receipts.
  sql(`
    begin;
    create function shop_internal.fixture_clock() returns timestamptz language sql stable
      as $$select current_setting('fixture.instant')::timestamptz$$;
    alter table shop_internal.runs alter column started_at set default shop_internal.fixture_clock();
    ${migration("202612240004_shop_spare_candidates").slice(migration("202612240004_shop_spare_candidates").indexOf("create or replace function")).replaceAll("now()", "shop_internal.fixture_clock()")}
    do $test$
    declare j integer; detail jsonb;
    begin
      insert into public.shop_items values ('pub','one','published'),('private','two','hidden'),('fresh','three','hidden');
      insert into public.shop_products values('fresh',timestamptz '2026-12-24 23:00+09');
      for j in 1..12 loop
        perform set_config('fixture.instant', (timestamptz '2026-12-25 00:10+09' + (j-1)*interval '2 hours')::text, true);
        detail := public.claim_shop_run('local-test','cron','cloudflare',j%12+1,null);
        if detail->>'status' <> 'wrong_slot' then raise exception 'wrong slot accepted'; end if;
        detail := public.claim_shop_run('local-test','cron','cloudflare',j,gen_random_uuid());
        if detail->>'status' <> 'claimed' or (detail->>'budget')::int <> 8 then raise exception 'claim failed'; end if;
        if not exists (select from shop_internal.runs where slot=j and catch_up) then raise exception 'catch-up missing'; end if;
        if detail->'candidates' <> '[{"key":"private","keyword":"two"}]'::jsonb then
          raise exception 'invalid candidate selection';
        end if;
        if j=1 then
          perform public.finish_shop_run('local-test',(detail->>'id')::uuid,'completed',
            '[{"key":"pub","keyword":"one","results":[]},{"key":"private","keyword":"two","private_candidate":true,"results":[]}]');
          if not exists(select from shop_internal.runs where slot=1 and saved=2 and hidden_attempted=1)
            or exists(select from public.shop_items where id='private' and status<>'hidden') then
            raise exception 'mixed batch failed';
          end if;
        elsif j=2 then
          perform public.finish_shop_run('local-test',(detail->>'id')::uuid,'completed',
            '[{"key":"fresh","keyword":"three","private_candidate":true,"results":[]}]');
          if not exists(select from shop_internal.runs where slot=2 and status='store_failed') then
            raise exception 'unclaimed draft accepted';
          end if;
        else
          perform public.finish_shop_run('local-test',(detail->>'id')::uuid,'no_target','[]');
        end if;
        detail := public.claim_shop_run('local-test','cron','cloudflare',j,null);
        if detail->>'status' <> 'duplicate' then raise exception 'duplicate executed'; end if;
      end loop;
    end $test$;
    rollback;
  `);
  const historyCount = async who => {
    const { data, error } = await who.client.auth.getClaims();
    assert.ok(!error && data?.claims.sub === who.id);
    const claims = JSON.stringify({ sub: who.id, is_anonymous: data.claims.is_anonymous, app_metadata: data.claims.app_metadata });
    return sql(`begin; set local role authenticated; set local request.jwt.claims = '${claims.replaceAll("'", "''")}';
      select count(*) from public.admin_shop_runs(); rollback;`);
  };
  sql("insert into shop_internal.runs(request_key,source,platform,budget) values('fixture','admin_public','local',0);");
  assert.equal(await historyCount(admin), "1");
  assert.equal(await historyCount(member), "0");
  console.log("OK database RLS limits collection history to permanent administrators");
  let outbound = 0;
  worker = fixtureWorker({ ADMIN_USER_ID: admin.id, GOOGLE_AUTH_ENABLED: "true" }, async req => {
    const url = new URL(req.url);
    if (url.origin === endpoint && url.pathname === "/auth/v1/user") {
      const r = await authFetch(url.href, { headers: { authorization: req.headers.get("authorization") ?? "" } });
      return new WorkerResponse(await r.text(), { status: r.status, headers: { "content-type": "application/json" } });
    }
    if (url.origin === endpoint && url.pathname.startsWith("/rest/v1/"))
      return new WorkerResponse(req.method === "HEAD" ? null : "[]", { headers: { "content-type": "application/json", "content-range": "*/0" } });
    outbound++;
    return new WorkerResponse(null, { status: 403 });
  });
  const panel = async (expected, who) => {
    const response = await worker.dispatchFetch("https://lukearound.com/admin?tab=shop", {
      headers: { cookie: who?.cookie() ?? "" }, redirect: "manual",
    });
    const body = await response.text();
    assert.equal(response.status, expected);
    assert.equal(body.includes("adm-shop__"), expected === 200);
  };
  await panel(404);
  await panel(404, member);
  await panel(200, admin);
  console.log("OK anonymous and member denied, signed administrator admitted");
  assert.ok(!(await admin.client.auth.refreshSession()).error);
  await panel(200, admin);
  assert.ok(!(await admin.client.auth.signOut({scope:"local"})).error);
  assert.ok(!admin.cookie());
  await panel(404, admin);
  assert.equal(outbound, 0);
  console.log("OK refreshed, signed out, denied after logout, no unhandled destinations");
} finally {
  try { await worker?.dispose(); } finally {
    for (const name of started.reverse()) {
      try { docker(["stop", "-t", "1", name]); } catch { console.warn("Check container cleanup", name); }
    }
  }
}
