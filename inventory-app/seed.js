// 데모 데이터: node seed.js  →  owner@demo.com / demo1234 , staff@demo.com / demo1234
'use strict';
const { db, hashPw, createTransaction, insertProduct } = require('./server');

const run = (sql, ...a) => db.prepare(sql).run(...a);
const get = (sql, ...a) => db.prepare(sql).get(...a);
function user(email, name) {
  const u = get('SELECT id FROM users WHERE email = ?', email);
  if (u) return u.id;
  return Number(run('INSERT INTO users (email, name, pw_hash) VALUES (?, ?, ?)', email, name, hashPw('demo1234')).lastInsertRowid);
}
const owner = user('owner@demo.com', '김대표');
const staff = user('staff@demo.com', 'Park_EH');
if (get("SELECT id FROM teams WHERE name = '데모 팀'")) { console.log('이미 시드되어 있습니다.'); process.exit(0); }
const teamId = Number(run("INSERT INTO teams (name) VALUES ('데모 팀')").lastInsertRowid);
run("INSERT INTO memberships (team_id, user_id, role) VALUES (?, ?, 'owner')", teamId, owner);
run("INSERT INTO memberships (team_id, user_id, role) VALUES (?, ?, 'member')", teamId, staff);
const locs = ['본사 창고', '월산리 창고', '매장', '반품 보관'].map((n) => Number(run('INSERT INTO locations (team_id, name) VALUES (?, ?)', teamId, n).lastInsertRowid));
const sup = Number(run("INSERT INTO partners (team_id, name, kind, contact, phone) VALUES (?, '한빛 무역', 'supplier', '이과장', '02-123-4567')", teamId).lastInsertRowid);
const cus = Number(run("INSERT INTO partners (team_id, name, kind) VALUES (?, '온라인 스토어', 'customer')", teamId).lastInsertRowid);
const scents = ['라벤더', '샌달우드', '유칼립투스', '레몬그라스', '로터스', '화이트머스크', '코코넛', '팔로산토', '찬단', '포레스트'];
const pids = [];
scents.forEach((s, i) => {
  pids.push(insertProduct(teamId, { name: `아로마 ${s}(헥사)`, barcode: String(2015030000001 + i), brand: 'AROMA', category: '인센스 스틱', cost: 2500, price: 5900, safety_stock: 20 }));
  pids.push(insertProduct(teamId, { name: `아로마 ${s} (콘)`, barcode: String(2015030000101 + i), brand: 'AROMA', category: '인센스 콘', cost: 3000, price: 6900, safety_stock: 10 }));
});
const ctx = (uid) => ({ teamId, user: { id: uid } });
const day = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
createTransaction(ctx(owner), { type: 'in', location_id: locs[0], partner_id: sup, date: day(20), memo: '초기 입고', items: pids.map((p) => ({ product_id: p, qty: 50 })) });
createTransaction(ctx(owner), { type: 'move', location_id: locs[0], to_location_id: locs[1], date: day(15), items: pids.slice(0, 10).map((p) => ({ product_id: p, qty: 20 })) });
for (let n = 14; n >= 0; n--) {
  const pick = pids.filter((_, i) => (i + n) % 4 === 0);
  createTransaction(ctx(staff), { type: 'out', location_id: locs[n % 2], partner_id: cus, date: day(n, 11), items: pick.slice(0, 3).map((p, i) => ({ product_id: p, qty: 1 + ((n + i) % 4) })), allow_negative: true });
}
createTransaction(ctx(staff), { type: 'adjust', location_id: locs[0], date: day(2), memo: '재고 실사', items: [{ product_id: pids[1], qty: 5 }] });
// 구매·판매 주문서 예시 (API 핸들러와 같은 규칙으로 직접 기록)
const po = (no, status, d, items, done) => {
  const oid = Number(run(`INSERT INTO orders (team_id, kind, no, status, partner_id, order_date, due_date, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    teamId, no.startsWith('PO') ? 'purchase' : 'sale', no, status, no.startsWith('PO') ? sup : cus, day(d).slice(0, 10), day(d - 7).slice(0, 10), owner).lastInsertRowid);
  items.forEach(([pi, qty, price], i) => run('INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, done_qty, sort) VALUES (?, ?, ?, ?, ?, ?, ?)',
    oid, pids[pi], get('SELECT name FROM products WHERE id = ?', pids[pi]).name, qty, price, done ? done[i] : 0, i));
};
po('PO-0001', 'open', 3, [[0, 100, 2500], [2, 50, 2500], [4, 50, 2500]]);
po('PO-0002', 'draft', 1, [[1, 30, 3000], [3, 30, 3000]]);
po('SO-0001', 'open', 1, [[0, 10, 5900], [1, 5, 6900]]);
console.log('데모 데이터 생성 완료: owner@demo.com / staff@demo.com (비밀번호 demo1234)');
