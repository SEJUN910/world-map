import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Replace only the I/O boundary. Exercise each real loader inside its cache
// callback to distinguish a database outage from a successful empty read.
for (const group of ["shop", "blog"]) {
  test(group + " retries failed reads and accepts legitimate empty results", async () => {
    const source = await readFile(new URL("../src/lib/" + group + "-data.ts", import.meta.url), "utf8");
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    let failure = true;
    const query = {
      from() { return this; }, select() { return this; }, order() { return this; }, eq() { return this; },
      maybeSingle() { return { data: null, error: this.error }; },
      get error() { return failure ? { code: "offline" } : null; }, data: [],
    };
    const modules = {
      "server-only": {}, "./shop": { itemFrom: row => row }, "./event-repository": { publicClient: () => query },
      "next/cache": { unstable_cache(fn, keys, options) {
        assert.equal(options.revalidate, 300);
        assert.deepEqual(options.tags, [group]);
        return fn;
      } },
    };
    const loaders = {};
    new Function("require", "exports", code)(id => modules[id], loaders);
    const expected = group === "shop" ? { shopItems: [], shopRows: {} } : { blogPosts: [], blogPost: null };
    for (const [name, empty] of Object.entries(expected)) {
      failure = true;
      await assert.rejects(loaders[name]("test"), /read failed/);
      failure = false;
      assert.deepEqual(await loaders[name]("test"), empty);
    }
  });
}
