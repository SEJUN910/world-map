import { test } from "node:test";
import assert from "node:assert/strict";
import { createBrowserClient, createServerClient } from "@supabase/ssr";
import { sessionCookieOptions } from "../src/lib/supabase/cookie-options.ts";

test("only explicitly local HTTP development can relax Secure", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    assert.equal(sessionCookieOptions("http://" + host + ":3000", true).secure, false);
    assert.equal(sessionCookieOptions("http://" + host, false).secure, true);
    assert.equal(sessionCookieOptions("https://" + host, true).secure, true);
  }
  for (const url of ["https://lukearound.com", "http://localhost.example", "http://localhost@invalid.test", "invalid"]) {
    assert.equal(sessionCookieOptions(url, true).secure, true);
  }
  assert.equal(sessionCookieOptions("", false).secure, true);
});

for (const [side, create] of [["server", createServerClient], ["browser", createBrowserClient]]) {
  test(side + " refresh, split, shrink and logout use the same host-only session scope", async () => {
    const origin = "https://offlinefixture000001.supabase.co";
    const jar = new Map();
    const writes = [];
    let run = 0;
    const client = create(origin, "fixture", {
      isSingleton: false,
      cookieOptions: sessionCookieOptions("https://lukearound.com", false),
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: changes => {
          for (const { name, value, options } of changes) {
            writes.push({ name, options });
            if (options.maxAge === 0) jar.delete(name);
            else jar.set(name, value);
          }
        },
      },
      global: {
        fetch: async url => {
          const dest = new URL(url);
          assert.equal(dest.origin, origin);
          if (dest.pathname === "/auth/v1/logout") return new Response(null, { status: 204 });
          assert.equal(dest.pathname, "/auth/v1/token");
          assert.equal(dest.searchParams.get("grant_type"), "refresh_token");
          run++;
          return Response.json({
            access_token: "fixture-" + run, refresh_token: "refresh-" + run, expires_in: 3600,
            token_type: "bearer", user: { id: "test", user_metadata: { pad: run === 1 ? "a".repeat(8500) : "" } },
          });
        },
      },
    });
    const refreshed = await client.auth.refreshSession({ refresh_token: "offline" });
    assert.ok(!refreshed.error);
    const chunks = [...jar.keys()];
    assert.ok(chunks.length > 1 && chunks.every(name => /\.\d+$/.test(name)));
    assert.ok(!(await client.auth.refreshSession()).error);
    assert.equal(run, 2);
    assert.equal(jar.size, 1);
    assert.ok(chunks.every(chunk => writes.some(({ name, options }) => chunk === name && options.maxAge === 0)));
    assert.ok(!(await client.auth.signOut({ scope: "local" })).error);
    assert.equal(jar.size, 0);
    for (const { options } of writes) {
      assert.equal(options.secure, true);
      assert.equal(options.sameSite, "lax");
      assert.equal(options.path, "/");
      assert.equal(options.domain, undefined);
    }
  });
}
