// Run node scripts/live-cron-local.mjs from the repository root after npm run build:cf:live.
// Uses an in-memory Miniflare Worker. The outbound service handles every request locally.
import { readFileSync as read, readdirSync } from 'node:fs';
import { Miniflare, Response, convertV4MiniflareOptions, Log, LogLevel } from 'miniflare';
import assert from 'node:assert/strict';
const root = 'dist-live/server/', config = JSON.parse(read(root + 'wrangler.json'));
assert.equal(config.vars.LUKEMAP_PHASE, 'live');
assert.equal(config.vars.CRON_OWNER, 'cloudflare');
assert.deepEqual(config.triggers.crons.slice().sort(), ['0 18 * * *', '0 21 * * *', '10 1,3,5,7,9,11,13,15,17,19,21,23 * * *', '40 21 * * *'].sort());
const modules = ['index.js', ...readdirSync(root, { recursive: true }).filter(f => f !== 'index.js' && /\.(js|wasm)$/.test(f))].map(file => ({ path: file.replaceAll('\\', '/'), type: file.endsWith('js') ? 'ESModule' : 'CompiledWasm', contents: file.endsWith('js') ? Buffer.from(read(root + file, 'utf8').replace(/https:\/\/[a-z0-9]{20}\.supabase\.co/g, 'https://offlinefixture000001.supabase.co').replace(/sb_publishable_[\w-]+/g, 'sb_publishable_local_fixture')) : read(root + file) }));
let mode = "success", seen = [], failed = 0, denied = 0;
const json = x => new Response(JSON.stringify(x), { headers: { 'Content-Type': 'application/json' } });
const mock = async (req) => {
    const u = new URL(req.url), key = u.pathname.split('/').pop();
    if (u.hostname === 'offlinefixture000001.supabase.co') {
        const b = req.method === 'POST' ? await req.json() : {};
        if (key === 'claim_shop_run') {
            seen.push([b.p_source, b.p_platform, b.p_slot].join('-'));
            if (mode === 'mixed' || mode === 'private' || mode === 'full') {
                return json({status:'claimed',budget:mode==='full'?8:3,id:'00000000-1111-2222-3333-444444444444',
                    candidates:[1,2,3].map(i=>({key:'draft-'+i,keyword:'draft-'+i}))});
            }
            if (['duplicate', 'busy', 'wrong_slot'].includes(mode))
                return json({ status: mode });
            return json({ status: 'claimed', budget: 1, id: '00000000-1111-2222-3333-444444444444' });
        }
        if (key === 'finish_shop_run') {
            if (mode === 'full') {
                assert.equal(b.p_rows.length, 8);
                assert.equal(new Set(b.p_rows.map(r => r.key)).size, 8);
                assert.ok(b.p_rows.every(r => r.key !== 'item-0'));
                assert.ok(b.p_rows.every(r => !r.private_candidate));
            }
            if (mode === 'mixed' || mode === 'private') {
                assert.deepEqual(b.p_rows.map(r=>r.key),mode==='mixed' ?
                    ['local-item','draft-1','draft-2'] : ['draft-1','draft-2','draft-3']);
                assert.ok(b.p_rows.every(r => !!r.private_candidate === r.key.startsWith('draft-')));
            }
            seen.push(b.p_outcome + '-' + b.p_rows?.[0]?.results?.length);
            if (mode === 'finish_error')
                return json({ status: 'store_failed' });
            return json({ status: 'completed' });
        }
        if (key === 'shop_items' && mode === 'private') return json([]);
        if (key === 'shop_items' && mode === 'full')
            return json(Array.from({length: 11}, (_, i) => ({id: 'item-'+i, keyword:'query-'+i, category:'book',status:'published', name:'test',tags:[],sort:i})));
        if (key === 'shop_products' && mode === 'full')
            return json([{item_key:'item-0', attempted_at:new Date(Date.now()-10*3600000).toISOString()}]);
        if (key === 'shop_items')
            return json([{ id: 'local-item', category: 'book', status: 'published', name: 'internal', note: 'test', keyword: 'test', tags: [], sort: 1 }]);
        if (key === 'weather_cells') {
            seen.push(key);
            return json([{ cell_lat: 37, cell_lon: 127 }]);
        }
        if (['blog_posts', 'shop_products'].includes(key)) {
            seen.push(key);
            return json([]);
        }
        if (['rollup_analytics_daily', 'purge_analytics_hits', 'store_blog_posts', 'store_weather'].includes(key)) {
            seen.push(key);
            return json(1);
        }
    }
    if (u.hostname === 'api.open-meteo.com') {
        seen.push("forecast");
        return json({ daily: { time: ["2026-12-24"], weather_code: [1] } });
    }
    if (u.hostname === 'api-gateway.coupang.com') {
        seen.push('search');
        if (mode === 'rate_limit')
            return new Response(null, { status: 429 });
        if (mode === 'empty_result')
            return json({ rCode: '0', data: { productData: [] } });
        return json({ rCode: '0', data: { productData: [{ productId: 123, productName: 'fixture', productPrice: 15000, productUrl: 'https://link.coupang.com/a/local-only' }] } });
    }
    if (u.hostname === 'api.notion.com') {
        seen.push('notion');
        return json({ results: [], has_more: false, next_cursor: null });
    }
    denied++;
    return new Response(null, { status: 403 });
};
const options = convertV4MiniflareOptions({ name: 'mock-cron', modules, bindings: { ...config.vars, CRON_SECRET: 'local', ANALYTICS_WRITE_KEY: 'fixture', NOTION_TOKEN: 'fixture', NOTION_BLOG_DATABASE_ID: 'f'.repeat(32), COUPANG_ACCESS_KEY: 'fixture', COUPANG_SECRET_KEY: 'fixture' }, outboundService: mock, host: '127.0.0.1', port: 0, cf: false, log: new Log(LogLevel.NONE), compatibilityFlags: config.compatibility_flags, compatibilityDate: config.compatibility_date });
assert.equal(options.workers[0].dev.outboundService?.type, 'fetcher');
const mf = new Miniflare(options);
try {
    const worker = await mf.getWorker('mock-cron');
    for (const cron of config.triggers.crons) {
        const [m, hs] = cron.split(' ');
        for (const h of hs.split(',')) {
            seen = [];
            const result = await worker.scheduled({ cron, scheduledTime: new Date(Date.UTC(2026, 11, 24, +h, +m)) }).catch(() => ({ outcome: 'thrown' }));
            const slot = m === "10" ? [15, 17, 19, 21, 23, 1, 3, 5, 7, 9, 11, 13].indexOf(+h) + 1 : 0;
            const ok = result.outcome === 'ok' && (slot ? seen.includes('cron-cloudflare-' + slot) && seen.includes('completed-1') : (h === '18' ? seen.join() === 'rollup_analytics_daily,purge_analytics_hits' : m === '40' ? seen.includes('notion') : seen.join() === 'weather_cells,forecast,store_weather'));
            if (!ok)
                failed++;
            console.log(h, m, result.outcome, seen.join(), ok);
        }
    }
    const cron = config.triggers.crons.find(c => c.startsWith('10 '));
    mode = 'full';
    seen = [];
    const full = await worker.scheduled({cron, scheduledTime: new Date(Date.UTC(2026,11,24,7,10))});
    assert.equal(full.outcome, 'ok');
    assert.equal(seen.filter(entry => entry === 'search').length, 8);
    console.log('full batch, shared budget and fresh item exclusion OK');
    for (const kind of ['mixed','private']) {
        mode = kind;
        seen = [];
        const run = await worker.scheduled({cron, scheduledTime: new Date(Date.UTC(2026,11,24,9,10))});
        assert.equal(run.outcome,'ok');
        assert.equal(seen.filter(entry => entry === 'search').length,3);
        assert.ok(seen.includes('completed-1'));
        console.log(kind,'spare candidate selection OK');
    }
    for (const kind of ['duplicate', 'busy', 'wrong_slot', 'rate_limit', 'finish_error', 'empty_result']) {
        mode = kind;
        seen = [];
        const result = await worker.scheduled({ cron, scheduledTime: new Date(Date.UTC(2026, 11, 24, 15, 10)) }).catch(() => ({ outcome: 'thrown' }));
        const ok = (['duplicate', 'empty_result'].includes(kind) === (result.outcome === 'ok')) &&
            (['duplicate', 'busy', 'wrong_slot'].includes(kind) ? seen.length === 1 : seen.includes('search') && (kind === 'empty_result' ? seen.includes('completed-0') : kind === 'finish_error' ? seen.includes('completed-1') : seen.includes('stopped-undefined')));
        if (!ok)
            failed++;
        console.log(kind, result.outcome, seen.join(), ok);
    }
    const blocked = await mf.dispatchFetch("https://lukearound.com/api/cron/shop/1", { headers: { authorization: "Bearer local" } });
    console.log("public route blocked", blocked.status === 404);
    if (blocked.status !== 404)
        failed++;
    console.log({ failed, denied });
    if (failed || denied)
        process.exitCode = 1;
}
finally {
    await mf.dispose();
}
