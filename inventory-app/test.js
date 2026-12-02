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
    // 구매·판매 주문서: 확정 → 부분 입고 → 입고 → 판매 출고 → 반품 → 내역 삭제 시 원복
    const op = (await call('POST', `/t/${tid}/products`, { name: '주문상품', cost: 1000 }, a)).body.id;
    const sup = (await call('POST', `/t/${tid}/partners`, { name: '공급처A', kind: 'supplier' }, a)).body.id;
    let po = (await call('POST', `/t/${tid}/orders`, { kind: 'purchase', partner_id: sup, items: [{ product_id: op, qty: 10, unit_price: 1000 }] }, a)).body;
    assert.deepEqual([po.no, po.status, po.amount], ['PO-0001', 'draft', 10000]);
    assert.equal((await call('POST', `/t/${tid}/orders/${po.id}/fulfill`, { location_id: loc1, items: [{ item_id: po.items[0].id, qty: 1 }] }, a)).status, 400);
    po = (await call('POST', `/t/${tid}/orders/${po.id}/status`, { action: 'confirm' }, a)).body;
    assert.equal(po.status, 'open');
    let fr = (await call('POST', `/t/${tid}/orders/${po.id}/fulfill`, { location_id: loc1, items: [{ item_id: po.items[0].id, qty: 4 }] }, a)).body;
    assert.deepEqual([fr.order.status, fr.order.items[0].done_qty], ['partial', 4]);
    assert.equal((await call('POST', `/t/${tid}/orders/${po.id}/fulfill`, { location_id: loc1, items: [{ item_id: po.items[0].id, qty: 7 }] }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/orders/${po.id}/status`, { action: 'cancel' }, a)).status, 400);
    assert.equal((await call('PUT', `/t/${tid}/orders/${po.id}`, { items: [{ id: po.items[0].id, product_id: op, qty: 3, unit_price: 1000 }] }, a)).status, 400);
    fr = (await call('POST', `/t/${tid}/orders/${po.id}/fulfill`, { location_id: loc1, items: [{ item_id: po.items[0].id, qty: 6 }] }, a)).body;
    assert.equal(fr.order.status, 'done');
    assert.equal((await call('GET', `/t/${tid}/products/${op}`, null, a)).body.stock[loc1], 10);
    const htx = (await call('GET', `/t/${tid}/transactions/${fr.transaction_id}`, null, a)).body;
    assert.deepEqual([htx.order_no, htx.partner_id], ['PO-0001', sup]);
    await call('DELETE', `/t/${tid}/transactions/${fr.transaction_id}`, null, a);
    po = (await call('GET', `/t/${tid}/orders/${po.id}`, null, a)).body;
    assert.deepEqual([po.status, po.items[0].done_qty, po.transactions.length], ['partial', 4, 1]);
    assert.equal((await call('GET', `/t/${tid}/products/${op}`, null, a)).body.stock[loc1], 4);
    assert.equal((await call('POST', `/t/${tid}/orders/${po.id}/status`, { action: 'close' }, a)).body.status, 'done');
    assert.equal((await call('DELETE', `/t/${tid}/orders/${po.id}`, null, a)).status, 400);
    let so = (await call('POST', `/t/${tid}/orders`, { kind: 'sale', status: 'open', items: [{ product_id: op, qty: 3, unit_price: 2500 }] }, b)).body;
    assert.deepEqual([so.no, so.status], ['SO-0001', 'open']);
    await call('POST', `/t/${tid}/orders/${so.id}/fulfill`, { location_id: loc1, items: [{ item_id: so.items[0].id, qty: 3 }] }, b);
    assert.equal((await call('POST', `/t/${tid}/orders/${so.id}/return`, { location_id: loc1, items: [{ item_id: so.items[0].id, qty: 4 }] }, b)).status, 400);
    so = (await call('POST', `/t/${tid}/orders/${so.id}/return`, { location_id: loc1, items: [{ item_id: so.items[0].id, qty: 1 }] }, b)).body.order;
    assert.deepEqual([so.status, so.items[0].returned_qty], ['done', 1]);
    assert.equal((await call('GET', `/t/${tid}/products/${op}`, null, a)).body.stock[loc1], 2);
    const rs = (await call('GET', `/t/${tid}/reports/sales?from=${new Date(Date.now() - 864e5).toISOString()}&to=${new Date(Date.now() + 1000).toISOString()}`, null, a)).body;
    assert.deepEqual([rs.total.sales, rs.total.returns, rs.total.net, rs.total.cost, rs.total.profit, rs.total.purchase], [7500, 2500, 5000, 2000, 3000, 4000]);
    assert.equal((await call('GET', `/t/${tid}/orders?kind=sale&q=주문상품`, null, a)).body.length, 1);
    assert.equal((await call('DELETE', `/t/${tid}/orders/${so.id}`, null, b)).status, 403);
    const so2 = (await call('POST', `/t/${tid}/orders`, { kind: 'sale', items: [{ product_id: op, qty: 1 }] }, a)).body;
    assert.equal(so2.no, 'SO-0002');
    assert.equal((await call('DELETE', `/t/${tid}/orders/${so2.id}`, null, a)).status, 200);
    // v8.3: 사진·로고 형식, 중복 바코드, 정수 수량, 음수 단가
    assert.equal((await call('POST', `/t/${tid}/products`, { name: 'XSS', image: 'x" onerror="alert(1)' }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/products`, { name: '사진OK', image: 'data:image/jpeg;base64,AAAA' }, a)).status, 200);
    assert.equal((await call('PUT', `/t/${tid}`, { logo: 'javascript:alert(1)' }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/products`, { name: '중복바코드', barcode: '111' }, a)).status, 400);
    assert.equal((await call('PUT', `/t/${tid}/products/${b1}`, { barcode: '111' }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/transactions`, { type: 'in', location_id: loc1, items: [{ product_id: pid, qty: 2.5 }] }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/orders`, { kind: 'purchase', items: [{ product_id: op, qty: 1.5 }] }, a)).status, 400);
    assert.equal((await call('POST', `/t/${tid}/orders`, { kind: 'purchase', items: [{ product_id: op, qty: 1, unit_price: -100 }] }, a)).status, 400);
    // 기록 수정: 관리자만, 수량 차이만큼 재고 반영, 이력 남김, 주문서 기록은 수량 수정 불가
    const ep = (await call('POST', `/t/${tid}/products`, { name: '수정상품' }, a)).body.id;
    const et = (await call('POST', `/t/${tid}/transactions`, { type: 'in', location_id: loc1, items: [{ product_id: ep, qty: 10 }] }, a)).body;
    await call('POST', `/t/${tid}/transactions`, { type: 'out', location_id: loc1, items: [{ product_id: ep, qty: 4 }] }, a);
    assert.equal((await call('PUT', `/t/${tid}/transactions/${et.id}`, { items: [{ id: et.items[0].id, qty: 7 }] }, b)).status, 403);
    let ed = (await call('PUT', `/t/${tid}/transactions/${et.id}`, { memo: '수정함', items: [{ id: et.items[0].id, qty: 7 }] }, a)).body;
    assert.deepEqual([ed.items[0].qty, ed.items[0].after_qty, ed.memo, ed.edits.length], [7, 7, '수정함', 1]);
    assert.ok(ed.edits[0].summary.includes('10→7'));
    assert.equal((await call('GET', `/t/${tid}/products/${ep}`, null, a)).body.stock[loc1], 3);
    assert.equal((await call('PUT', `/t/${tid}/transactions/${et.id}`, { items: [{ id: et.items[0].id, qty: 2 }] }, a)).status, 400);
    assert.equal((await call('PUT', `/t/${tid}/transactions/${et.id}`, { items: [{ id: et.items[0].id, qty: 2 }], allow_negative: true }, a)).status, 200);
    assert.equal((await call('GET', `/t/${tid}/products/${ep}`, null, a)).body.stock[loc1], -2);
    const otx = (await call('GET', `/t/${tid}/transactions?limit=500`, null, a)).body.find((x) => x.order_id);
    const otxFull = (await call('GET', `/t/${tid}/transactions/${otx.id}`, null, a)).body;
    assert.equal((await call('PUT', `/t/${tid}/transactions/${otx.id}`, { items: [{ id: otxFull.items[0].id, qty: otxFull.items[0].qty + 1 }] }, a)).status, 400);
    assert.equal((await call('PUT', `/t/${tid}/transactions/${otx.id}`, { memo: '주문 메모 수정' }, a)).status, 200);
    // 라벨 템플릿: 멤버도 만들 수 있고, 남이 만든 것은 관리자만 고침
    const lt = (await call('POST', `/t/${tid}/label-templates`, { name: '기본 라벨', data: { mode: 'sheet', paper: 'formtec-3102' } }, b));
    assert.equal(lt.status, 200);
    assert.equal(lt.body.data.paper, 'formtec-3102');
    assert.equal((await call('POST', `/t/${tid}/label-templates`, { name: '', data: {} }, a)).status, 400);
    assert.equal((await call('PUT', `/t/${tid}/label-templates/${lt.body.id}`, { name: '고침', data: { mode: 'custom' } }, a)).status, 200);
    const lt2 = (await call('POST', `/t/${tid}/label-templates`, { name: '관리자 것', data: {} }, a)).body;
    assert.equal((await call('DELETE', `/t/${tid}/label-templates/${lt2.id}`, null, b)).status, 403);
    assert.equal((await call('GET', `/t/${tid}/label-templates`, null, b)).body.length, 2);
    // 로그인 시도 제한: 5번 틀리면 잠김 (맞는 비밀번호도 잠금 동안 거부)
    await call('POST', '/auth/signup', { email: 'lock@x.com', name: 'L', password: 'secret1' });
    for (let i = 0; i < 4; i++) assert.equal((await call('POST', '/auth/login', { email: 'lock@x.com', password: 'nope!!' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: 'lock@x.com', password: 'nope!!' })).status, 429);
    assert.equal((await call('POST', '/auth/login', { email: 'lock@x.com', password: 'secret1' })).status, 429);
    // 비밀번호 재설정 링크: 소유자 → 멤버 B
    assert.equal((await call('POST', `/t/${tid}/members/${me.user.id}/reset-link`, null, b)).status, 403);
    const aId = (await call('GET', '/me', null, a)).body.user.id;
    assert.equal((await call('POST', `/t/${tid}/members/${aId}/reset-link`, null, a)).status, 400);
    const rl = (await call('POST', `/t/${tid}/members/${me.user.id}/reset-link`, null, a)).body;
    assert.ok(rl.token && rl.email === 'b@x.com');
    assert.equal((await call('GET', `/reset/${rl.token}`)).body.name, 'B');
    assert.equal((await call('POST', `/reset/${rl.token}`, { password: '123' })).status, 400);
    assert.equal((await call('POST', `/reset/${rl.token}`, { password: 'newpass1' })).status, 200);
    assert.equal((await call('GET', '/me', null, b)).status, 401);
    assert.equal((await call('POST', `/reset/${rl.token}`, { password: 'again11' })).status, 404);
    assert.equal((await call('POST', '/auth/login', { email: 'b@x.com', password: 'newpass1' })).status, 200);
    console.log('✓ all API tests passed');
  } catch (e) { console.error('✗', e); process.exitCode = 1; }
  server.close(); fs.rmSync(dir, { recursive: true, force: true });
});
