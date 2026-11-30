// API 통합 테스트: node test.js (임시 DB 사용)
'use strict';
const os = require('node:os'), path = require('node:path'), fs = require('node:fs'), assert = require('node:assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'));
process.env.DB_FILE = path.join(dir, 't.db');
const { server } = require('./server');
server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (m, p, b, tok) => {
    const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b && JSON.stringify(b) });
    return { status: r.status, body: await r.json() };
  };
  try {
    const a = (await call('POST', '/auth/signup', { email: 'A@x.com', name: 'A', password: 'secret1' })).body.token;
    assert.equal((await call('POST', '/auth/signup', { email: 'a@x.com', name: 'A', password: 'secret1' })).status, 409);
    assert.equal((await call('POST', '/auth/login', { email: 'a@x.com', password: 'wrong!' })).status, 401);
    const { id: tid } = (await call('POST', '/teams', { name: '팀' }, a)).body;
    const loc1 = (await call('GET', `/t/${tid}/locations`, null, a)).body[0].id;
    const loc2 = (await call('POST', `/t/${tid}/locations`, { name: '2창고' }, a)).body.id;
    const pid = (await call('POST', `/t/${tid}/products`, { name: '상품1', barcode: '111' }, a)).body.id;
    // in 10, out 3, move 2, adjust to 4
    assert.equal((await call('POST', `/t/${tid}/transactions`, { type: 'in', location_id: loc1, items: [{ product_id: pid, qty: 10 }] }, a)).status, 200);
    assert.equal((await call('POST', `/t/${tid}/transactions`, { type: 'out', location_id: loc1, items: [{ product_id: pid, qty: 30 }] }, a)).status, 400);
    await call('POST', `/t/${tid}/transactions`, { type: 'out', location_id: loc1, items: [{ product_id: pid, qty: 3 }] }, a);
    const mv = (await call('POST', `/t/${tid}/transactions`, { type: 'move', location_id: loc1, to_location_id: loc2, items: [{ product_id: pid, qty: 2 }] }, a)).body;
    await call('POST', `/t/${tid}/transactions`, { type: 'adjust', location_id: loc1, items: [{ product_id: pid, qty: 4 }] }, a);
    let p = (await call('GET', `/t/${tid}/products/${pid}`, null, a)).body;
    assert.deepEqual([p.stock[loc1], p.stock[loc2], p.total], [4, 2, 6]);
    // delete move → reverts
    await call('DELETE', `/t/${tid}/transactions/${mv.id}`, null, a);
    p = (await call('GET', `/t/${tid}/products/${pid}`, null, a)).body;
    assert.deepEqual([p.stock[loc1], p.stock[loc2]], [6, 0]);
    // team: invite B, B accepts, B (member) cannot delete tx, outsider blocked
    await call('POST', `/t/${tid}/members`, { email: 'b@x.com' }, a);
    const b = (await call('POST', '/auth/signup', { email: 'b@x.com', name: 'B', password: 'secret1' })).body.token;
    assert.equal((await call('GET', `/t/${tid}/products`, null, b)).status, 403);
    const me = (await call('GET', '/me', null, b)).body;
    assert.equal(me.invites.length, 1);
    await call('POST', `/invites/${me.invites[0].id}/accept`, null, b);
    assert.equal((await call('GET', `/t/${tid}/products`, null, b)).status, 200);
    assert.equal((await call('POST', `/t/${tid}/transactions`, { type: 'out', location_id: loc1, items: [{ product_id: pid, qty: 1 }] }, b)).status, 200);
    const hist = (await call('GET', `/t/${tid}/transactions`, null, a)).body;
    assert.equal(hist[0].user_name, 'B');
    assert.equal((await call('DELETE', `/t/${tid}/transactions/${hist[0].id}`, null, b)).status, 403);
    assert.equal((await call('GET', `/t/${tid}/analytics`, null, a)).status, 200);
    const imp = (await call('POST', `/t/${tid}/products/import`, { rows: [{ name: 'X', sku: 'S1' }, { name: 'Y' }] }, a)).body;
    assert.deepEqual(imp, { created: 2, updated: 0 });
    // attributes + reports
    const at = (await call('POST', `/t/${tid}/attributes`, { name: '타입' }, a)).body.id;
    const p2 = (await call('POST', `/t/${tid}/products`, { name: '속성상품', attrs: { [at]: '헥사', 999: 'x' } }, a)).body.id;
    let pp = (await call('GET', `/t/${tid}/products/${p2}`, null, a)).body;
    assert.deepEqual(pp.attrs, { [at]: '헥사' });
    const before = new Date(Date.now() - 1000).toISOString();
    await new Promise((r) => setTimeout(r, 20));
    await call('POST', `/t/${tid}/transactions`, { type: 'in', location_id: loc1, items: [{ product_id: p2, qty: 5 }] }, a);
    const past = (await call('GET', `/t/${tid}/reports/past?date=${before}`, null, a)).body.find((r) => r.id === p2);
    assert.equal(past.stock[loc1] || 0, 0);
    const sum = (await call('GET', `/t/${tid}/reports/summary?from=${before}&to=${new Date(Date.now() + 1000).toISOString()}`, null, a)).body.find((r) => r.id === p2);
    assert.deepEqual([sum.start, sum.in, sum.end], [0, 5, 5]);
    await call('DELETE', `/t/${tid}/attributes/${at}`, null, a);
    pp = (await call('GET', `/t/${tid}/products/${p2}`, null, a)).body;
    assert.deepEqual(pp.attrs, {});
    await call('PUT', `/t/${tid}`, { company: { name: '와이제이', biz_no: '123' } }, a);
    assert.equal((await call('GET', `/t/${tid}`, null, a)).body.company.name, '와이제이');
    // bulk edit
    const b1 = (await call('POST', `/t/${tid}/products`, { name: 'B1' }, a)).body.id;
    const b2 = (await call('POST', `/t/${tid}/products`, { name: 'B2' }, a)).body.id;
    await call('POST', `/t/${tid}/products/bulk`, { ids: [b1, b2], field: 'price', value: 4500 }, a);
    await call('POST', `/t/${tid}/products/bulk`, { ids: [b1, b2], field: 'barcode_auto' }, a);
    const bl = (await call('GET', `/t/${tid}/products`, null, a)).body.filter((x) => x.id === b1 || x.id === b2);
    assert.ok(bl.every((x) => x.price === 4500 && /^\d{13}$/.test(x.barcode)) && bl[0].barcode !== bl[1].barcode);
    assert.equal((await call('POST', `/t/${tid}/products/bulk`, { ids: [b1], field: 'sku; DROP', value: 1 }, a)).status, 400);
    // multi invite + invite link + analysis
    const mi = (await call('POST', `/t/${tid}/members`, { emails: 'c@x.com, d@x.com\nb@x.com', role: 'member' }, a)).body;
    assert.deepEqual([mi.invited.length, mi.already.length], [2, 1]);
    const tok = (await call('GET', `/t/${tid}/invite-link?create=1`, null, a)).body.token;
    const e = (await call('POST', '/auth/signup', { email: 'e@x.com', name: 'E', password: 'secret1' })).body.token;
    assert.equal((await call('GET', `/join/${tok}`, null, e)).body.member, false);
    assert.equal((await call('POST', `/join/${tok}`, null, e)).body.team_id, tid);
    assert.equal((await call('GET', `/t/${tid}/products`, null, e)).status, 200);
    await call('POST', `/t/${tid}/invite-link/reset`, null, a);
    assert.equal((await call('POST', `/join/${tok}`, null, e)).status, 404);
    await call('POST', `/t/${tid}/products/safety`, { items: [{ id: b1, safety_stock: 9 }] }, a);
    assert.equal((await call('GET', `/t/${tid}/products/${b1}`, null, a)).body.safety_stock, 9);
    const an = (await call('GET', `/t/${tid}/reports/analysis?from=${new Date(Date.now() - 864e5 * 3).toISOString()}&to=${new Date().toISOString()}`, null, a)).body;
    const ap = an.rows.find((r) => r.id === p2);
    assert.equal(ap.in, 5); assert.equal(ap.current, 5);
    // team settings + import key
    await call('PUT', `/t/${tid}`, { settings: { currency: 'USD', import_key: 'name', gs1: true }, logo: 'data:image/png;base64,AAA' }, a);
    const ts = (await call('GET', `/t/${tid}`, null, a)).body;
    assert.deepEqual([ts.settings.currency, ts.settings.import_key, ts.settings.gs1, ts.settings.timezone, ts.logo.length > 0], ['USD', 'name', true, 'Asia/Seoul', true]);
    assert.equal((await call('PUT', `/t/${tid}`, { settings: { timezone: 'Mars/Base' } }, a)).status, 400);
    const before2 = (await call('GET', `/t/${tid}/products`, null, a)).body.length;
    const imp2 = (await call('POST', `/t/${tid}/products/import`, { rows: [{ name: 'B1', price: 9999 }] }, a)).body;
    assert.deepEqual(imp2, { created: 0, updated: 1 });
    assert.equal((await call('GET', `/t/${tid}`, null, a)).body.usage.products, before2);
    console.log('✓ all API tests passed');
  } catch (e) { console.error('✗', e); process.exitCode = 1; }
  server.close(); fs.rmSync(dir, { recursive: true, force: true });
});
