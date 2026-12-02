// StockBox — 팀 재고 관리 서버 (의존성 없음: Node 22+ 내장 http, crypto, node:sqlite 사용)
'use strict';
process.removeAllListeners('warning');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const zlib = require('node:zlib');

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'stockbox.db');
const PUBLIC = path.join(__dirname, 'public');

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  pw_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, plan TEXT DEFAULT 'Business',
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS memberships (
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member', created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (team_id, user_id));
CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  email TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', invited_by INTEGER,
  created_at TEXT DEFAULT (datetime('now')), UNIQUE (team_id, email));
CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, memo TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT DEFAULT 'both', contact TEXT DEFAULT '', phone TEXT DEFAULT '',
  email TEXT DEFAULT '', memo TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, sku TEXT, barcode TEXT DEFAULT '', cost REAL DEFAULT 0, price REAL DEFAULT 0,
  brand TEXT DEFAULT '', category TEXT DEFAULT '', safety_stock INTEGER DEFAULT 0,
  memo TEXT DEFAULT '', image TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS stock (
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, location_id));
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  type TEXT NOT NULL, location_id INTEGER, to_location_id INTEGER, partner_id INTEGER,
  user_id INTEGER, memo TEXT DEFAULT '', date TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS tx_items (
  id INTEGER PRIMARY KEY, tx_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  product_id INTEGER, product_name TEXT, qty INTEGER NOT NULL, delta INTEGER NOT NULL,
  before_qty INTEGER, after_qty INTEGER);
CREATE INDEX IF NOT EXISTS idx_tx_team ON transactions(team_id, date);
CREATE TABLE IF NOT EXISTS attributes (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, sort INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
`);
// 기존 DB에 새 컬럼 추가 (마이그레이션)
function addColumn(table, col, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}
addColumn('products', 'attrs', "TEXT DEFAULT '{}'");
// 제품 사진은 목록 응답에 넣지 않고 /img/<해시>로 따로 받음. 사진이 바뀌면 트리거가 해시를 비우고, 다음 목록 조회 때 다시 계산.
addColumn('products', 'image_hash', 'TEXT');
addColumn('products', 'thumb', "TEXT DEFAULT ''"); // 목록용 작은 사진(112px, 브라우저가 만들어 올림)
db.exec(`CREATE INDEX IF NOT EXISTS products_image_hash ON products(image_hash);
CREATE TRIGGER IF NOT EXISTS products_image_changed AFTER UPDATE OF image ON products
  WHEN NEW.image IS NOT OLD.image BEGIN UPDATE products SET image_hash = NULL WHERE id = NEW.id; END;`);
db.exec(`CREATE TRIGGER IF NOT EXISTS products_thumb_reset AFTER UPDATE OF image ON products
  WHEN NEW.image IS NOT OLD.image BEGIN UPDATE products SET thumb = '' WHERE id = NEW.id; END;`);
addColumn('partners', 'address', "TEXT DEFAULT ''");
addColumn('teams', 'memo', "TEXT DEFAULT ''");
addColumn('teams', 'company', "TEXT DEFAULT '{}'");
addColumn('teams', 'invite_token', 'TEXT');
addColumn('teams', 'settings', "TEXT DEFAULT '{}'");
addColumn('teams', 'logo', "TEXT DEFAULT ''");
addColumn('transactions', 'order_id', 'INTEGER');
addColumn('transactions', 'order_role', 'TEXT');
addColumn('tx_items', 'order_item_id', 'INTEGER');
addColumn('transactions', 'edited_at', 'TEXT');
addColumn('transactions', 'edited_by', 'INTEGER');
// 기록 수정 이력: 누가 언제 무엇을 바꿨는지
db.exec(`
CREATE TABLE IF NOT EXISTS tx_edits (
  id INTEGER PRIMARY KEY, tx_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  user_id INTEGER, summary TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
`);
// 비밀번호 재설정 링크: 토큰 원문은 저장하지 않고 SHA-256만 보관
db.exec(`
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by INTEGER, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT DEFAULT (datetime('now')));
`);
// 구매(purchase) / 판매(sale) 주문서
db.exec(`
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, no TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', closed INTEGER DEFAULT 0,
  partner_id INTEGER, order_date TEXT NOT NULL, due_date TEXT, memo TEXT DEFAULT '', user_id INTEGER,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_orders_team ON orders(team_id, kind, order_date);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER, product_name TEXT, qty INTEGER NOT NULL, unit_price REAL DEFAULT 0,
  done_qty INTEGER DEFAULT 0, returned_qty INTEGER DEFAULT 0, sort INTEGER DEFAULT 0);
`);
// v8.18: 할인·세금·추가 비용·커스텀 필드, 반품서가 가리키는 판매서
addColumn('orders', 'disc_type', "TEXT DEFAULT 'pct'"); // pct(%) | amt(금액)
addColumn('orders', 'tax_type', "TEXT DEFAULT 'none'"); // none | excl(단가에 세금 별도) | incl(단가에 세금 포함)
addColumn('orders', 'charges', "TEXT DEFAULT '[]'"); // [{ name, amount }] 배송비 등
addColumn('orders', 'fields', "TEXT DEFAULT '[]'"); // [{ name, value }] 커스텀 필드
addColumn('orders', 'ref_order_id', 'INTEGER'); // 반품서 → 원래 판매서
addColumn('order_items', 'discount', 'REAL DEFAULT 0');
addColumn('order_items', 'tax_rate', 'REAL DEFAULT 0');
addColumn('order_items', 'ref_item_id', 'INTEGER'); // 반품서 줄 → 판매서 줄
// 재고 조사: 위치 하나에서 제품을 세고, 끝나면 차이를 '조정' 내역 1건으로 반영
db.exec(`
CREATE TABLE IF NOT EXISTS counts (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  title TEXT NOT NULL, location_id INTEGER, status TEXT NOT NULL DEFAULT 'counting', scope TEXT DEFAULT 'all',
  memo TEXT DEFAULT '', user_id INTEGER, tx_id INTEGER, created_at TEXT DEFAULT (datetime('now')), done_at TEXT, done_by INTEGER);
CREATE INDEX IF NOT EXISTS idx_counts_team ON counts(team_id, id);
CREATE TABLE IF NOT EXISTS count_items (
  id INTEGER PRIMARY KEY, count_id INTEGER NOT NULL REFERENCES counts(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL, counted INTEGER, counted_by INTEGER, counted_at TEXT, before_qty INTEGER,
  UNIQUE(count_id, product_id));
`);

// ---------- helpers ----------
const q = (sql) => db.prepare(sql);
const one = (sql, ...a) => q(sql).get(...a);
const all = (sql, ...a) => q(sql).all(...a);
const run = (sql, ...a) => q(sql).run(...a);
let txDepth = 0;
function tx(fn) {
  if (txDepth) return fn();
  db.exec('BEGIN'); txDepth++;
  try { const r = fn(); txDepth--; db.exec('COMMIT'); return r; } catch (e) { txDepth--; db.exec('ROLLBACK'); throw e; }
}
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (s, m) => { throw new HttpError(s, m); };

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function checkPw(pw, stored) {
  const [salt, h] = stored.split(':');
  const a = Buffer.from(h, 'hex');
  const b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const normEmail = (e) => String(e || '').trim().toLowerCase();
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const genSku = () => 'SKU-' + crypto.randomBytes(6).toString('base64').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8).padEnd(8, 'X');
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const int = (v) => Math.trunc(num(v));
// 사진·로고: 이미지 data URL만 허용 (그 밖의 문자열은 화면에서 코드로 실행될 수 있음)
const IMG_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;
function imageVal(v, max, label = '사진') {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (!IMG_RE.test(s)) fail(400, `${label} 형식이 올바르지 않습니다. PNG·JPG 이미지를 올려 주세요.`);
  if (s.length > max) fail(400, `${label}이 너무 큽니다.`);
  return s;
}
const safeStoredImage = (v) => (IMG_RE.test(String(v || '')) ? v : '');

// ---------- 로그인 시도 제한 (서버 메모리, 재시작하면 초기화) ----------
// 같은 이메일로 5번 틀리면 15분, 같은 IP에서 20번 틀리면 15분 잠금. 가입은 IP당 1시간에 10번.
const LIMITS = {
  email: { max: Number(process.env.LOGIN_MAX_FAILS) || 5, windowMs: 15 * 60e3, lockMs: 15 * 60e3 },
  ip: { max: Number(process.env.LOGIN_MAX_FAILS_IP) || 20, windowMs: 15 * 60e3, lockMs: 15 * 60e3 },
  signup: { max: Number(process.env.SIGNUP_MAX) || 10, windowMs: 60 * 60e3, lockMs: 60 * 60e3 },
  reset: { max: 20, windowMs: 15 * 60e3, lockMs: 15 * 60e3 },
};
const attempts = new Map(); // key -> { count, first, lockUntil }
const clientIp = (req) => (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '?';
function lockedFor(key) {
  const a = attempts.get(key);
  return a && a.lockUntil > Date.now() ? a.lockUntil - Date.now() : 0;
}
function bump(key, rule) {
  const now = Date.now();
  let a = attempts.get(key);
  if (!a || now - a.first > rule.windowMs) a = { count: 0, first: now, lockUntil: 0 };
  a.count++;
  if (a.count >= rule.max) a.lockUntil = now + rule.lockMs;
  attempts.set(key, a);
}
const tooMany = (ms, what = '로그인 시도') => fail(429, `${what}가 너무 많습니다. ${Math.max(1, Math.ceil(ms / 60e3))}분 후에 다시 시도하세요.`);
setInterval(() => { const now = Date.now(); for (const [k, a] of attempts) if (a.lockUntil < now && now - a.first > 2 * 60 * 60e3) attempts.delete(k); }, 10 * 60e3).unref();

// ---------- 비밀번호 재설정 링크 ----------
const RESET_HOURS = 24;
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
function createResetToken(userId, createdBy) {
  const token = crypto.randomBytes(24).toString('base64url');
  run('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL', userId); // 이전 링크는 무효
  const expires = new Date(Date.now() + RESET_HOURS * 3600e3).toISOString();
  run('INSERT INTO password_resets (token_hash, user_id, created_by, expires_at) VALUES (?, ?, ?, ?)', sha256(token), userId, createdBy || null, expires);
  return { token, expires_at: expires };
}
function findReset(token) {
  const r = one(`SELECT r.*, u.email, u.name FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ?`, sha256(String(token || '')));
  if (!r || r.used_at || r.expires_at < new Date().toISOString()) fail(404, '만료되었거나 이미 사용한 링크입니다. 관리자에게 새 링크를 요청하세요.');
  return r;
}
const maskEmail = (e) => e.replace(/^(.{1,2})[^@]*(@.*)$/, (_, a, b) => a + '***' + b);

function newSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  run('INSERT INTO sessions (token, user_id) VALUES (?, ?)', token, userId);
  return token;
}
function authUser(req) {
  const m = /^Bearer (\w+)$/.exec(req.headers.authorization || '');
  if (!m) return null;
  return one('SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', m[1]) || null;
}
function membership(teamId, userId) {
  return one('SELECT role FROM memberships WHERE team_id = ? AND user_id = ?', teamId, userId);
}
const ROLE_RANK = { member: 1, manager: 2, owner: 3 };
function requireRole(ctx, min) {
  if (ROLE_RANK[ctx.role] < ROLE_RANK[min]) fail(403, '권한이 없습니다.');
}

// ---------- stock ----------
function getQty(pid, lid) {
  const r = one('SELECT qty FROM stock WHERE product_id = ? AND location_id = ?', pid, lid);
  return r ? r.qty : 0;
}
function setQty(pid, lid, qty) {
  run(`INSERT INTO stock (product_id, location_id, qty) VALUES (?, ?, ?)
       ON CONFLICT(product_id, location_id) DO UPDATE SET qty = excluded.qty`, pid, lid, qty);
}
function teamLocation(teamId, id) {
  const l = one('SELECT * FROM locations WHERE id = ? AND team_id = ?', int(id), teamId);
  if (!l) fail(400, '위치를 선택하세요.');
  return l;
}

// link(내부용): { order_id, role: 'fulfill'|'return', items: { [product_id]: order_item_id } }
function createTransaction(ctx, b, link = null) {
  const type = b.type;
  if (!['in', 'out', 'move', 'adjust'].includes(type)) fail(400, '잘못된 유형입니다.');
  const loc = teamLocation(ctx.teamId, b.location_id);
  let toLoc = null;
  if (type === 'move') {
    toLoc = teamLocation(ctx.teamId, b.to_location_id);
    if (toLoc.id === loc.id) fail(400, '현재 위치와 새 위치가 같습니다.');
  }
  let partnerId = null;
  if (b.partner_id && (type === 'in' || type === 'out')) {
    const p = one('SELECT id FROM partners WHERE id = ? AND team_id = ?', int(b.partner_id), ctx.teamId);
    if (p) partnerId = p.id;
  }
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) fail(400, '제품을 추가하세요.');
  const allowNegative = !!b.allow_negative;
  const date = b.date ? new Date(b.date) : new Date();
  if (isNaN(date)) fail(400, '날짜가 올바르지 않습니다.');

  return tx(() => {
    const r = run(`INSERT INTO transactions (team_id, type, location_id, to_location_id, partner_id, user_id, memo, date, order_id, order_role)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ctx.teamId, type, loc.id, toLoc ? toLoc.id : null, partnerId, ctx.user.id, str(b.memo, 2000), date.toISOString(),
      link ? link.order_id : null, link ? link.role : null);
    const txId = Number(r.lastInsertRowid);
    const seen = new Set();
    for (const it of items) {
      const p = one('SELECT id, name FROM products WHERE id = ? AND team_id = ?', int(it.product_id), ctx.teamId);
      if (!p) fail(400, '존재하지 않는 제품이 포함되어 있습니다.');
      if (seen.has(p.id)) fail(400, `중복된 제품: ${p.name}`);
      seen.add(p.id);
      if (!Number.isInteger(Number(it.qty))) fail(400, `수량은 정수로 입력하세요: ${p.name}`);
      const qty = int(it.qty);
      if (type === 'adjust' ? qty < 0 : qty <= 0) fail(400, `수량을 확인하세요: ${p.name}`);
      const before = getQty(p.id, loc.id);
      let after, delta;
      if (type === 'in') { delta = qty; after = before + qty; }
      else if (type === 'out' || type === 'move') { delta = -qty; after = before - qty; }
      else { after = qty; delta = qty - before; }
      if (after < 0 && !allowNegative) fail(400, `재고가 부족합니다: ${p.name} (현재고 ${before})`);
      setQty(p.id, loc.id, after);
      if (type === 'move') setQty(p.id, toLoc.id, getQty(p.id, toLoc.id) + qty);
      run(`INSERT INTO tx_items (tx_id, product_id, product_name, qty, delta, before_qty, after_qty, order_item_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, txId, p.id, p.name, qty, delta, before, after, link ? link.items[p.id] ?? null : null);
    }
    return getTransaction(ctx.teamId, txId);
  });
}

function getTransaction(teamId, id) {
  const t = one(`SELECT t.*, l.name AS location_name, l2.name AS to_location_name, p.name AS partner_name,
                   u.name AS user_name, u.email AS user_email, o.no AS order_no, o.kind AS order_kind
                 FROM transactions t
                 LEFT JOIN orders o ON o.id = t.order_id
                 LEFT JOIN locations l ON l.id = t.location_id
                 LEFT JOIN locations l2 ON l2.id = t.to_location_id
                 LEFT JOIN partners p ON p.id = t.partner_id
                 LEFT JOIN users u ON u.id = t.user_id
                 WHERE t.id = ? AND t.team_id = ?`, int(id), teamId);
  if (!t) fail(404, '내역을 찾을 수 없습니다.');
  t.items = all(`SELECT i.*, pr.sku, pr.barcode FROM tx_items i LEFT JOIN products pr ON pr.id = i.product_id
                 WHERE i.tx_id = ? ORDER BY i.id`, t.id);
  t.edits = all(`SELECT e.summary, e.created_at, u.name AS user_name FROM tx_edits e LEFT JOIN users u ON u.id = e.user_id
                 WHERE e.tx_id = ? ORDER BY e.id`, t.id);
  return t;
}

// 기록 수정(관리자): 날짜·메모·거래처·제품별 수량. 수량을 바꾸면 그 차이만큼 재고를 다시 맞추고 이력을 남김.
// 주문서에서 만든 기록은 수량을 바꿀 수 없음(주문서 입고/출고 수량과 어긋나므로).
function editTransaction(ctx, id, b) {
  const t = getTransaction(ctx.teamId, id);
  const changes = [];
  let date = t.date;
  if (b.date) {
    const d = new Date(b.date); if (isNaN(d)) fail(400, '날짜가 올바르지 않습니다.');
    // 입력칸은 분 단위라 초가 다를 뿐이면 바뀐 것으로 보지 않음
    if (Math.floor(d / 60000) !== Math.floor(new Date(t.date) / 60000)) { date = d.toISOString(); changes.push('날짜'); }
  }
  let memo = t.memo;
  if (b.memo !== undefined && str(b.memo, 2000) !== (t.memo || '')) { memo = str(b.memo, 2000); changes.push('메모'); }
  let partnerId = t.partner_id;
  if (b.partner_id !== undefined && (t.type === 'in' || t.type === 'out')) {
    const next = b.partner_id ? one('SELECT id FROM partners WHERE id = ? AND team_id = ?', int(b.partner_id), ctx.teamId)?.id : null;
    if (b.partner_id && !next) fail(400, '거래처를 찾을 수 없습니다.');
    if ((next || null) !== (t.partner_id || null)) { partnerId = next || null; changes.push('거래처'); }
  }
  const byId = new Map(t.items.map((i) => [i.id, i]));
  const qtyChanges = [];
  for (const x of Array.isArray(b.items) ? b.items : []) {
    const it = byId.get(int(x.id)); if (!it) fail(400, '기록에 없는 제품입니다.');
    if (!Number.isInteger(Number(x.qty))) fail(400, `수량은 정수로 입력하세요: ${it.product_name}`);
    const qty = int(x.qty);
    if (qty === it.qty) continue;
    if (t.order_id) fail(400, '주문서에서 만든 기록은 수량을 고칠 수 없습니다. 기록을 삭제한 뒤 주문서에서 다시 처리하세요.');
    if (t.type === 'adjust' ? qty < 0 : qty <= 0) fail(400, `수량을 확인하세요: ${it.product_name}`);
    if (!it.product_id || !one('SELECT id FROM products WHERE id = ?', it.product_id)) fail(400, `삭제된 제품은 수량을 고칠 수 없습니다: ${it.product_name}`);
    if (!one('SELECT id FROM locations WHERE id = ?', t.location_id) || (t.type === 'move' && !one('SELECT id FROM locations WHERE id = ?', t.to_location_id))) fail(400, '삭제된 위치의 기록은 수량을 고칠 수 없습니다.');
    qtyChanges.push({ it, qty });
  }
  if (!changes.length && !qtyChanges.length) return t;
  return tx(() => {
    for (const { it, qty } of qtyChanges) {
      const newDelta = t.type === 'in' ? qty : t.type === 'adjust' ? qty - it.before_qty : -qty;
      const diff = newDelta - it.delta;
      const cur = getQty(it.product_id, t.location_id);
      if (cur + diff < 0 && diff < 0 && !b.allow_negative) fail(400, `재고가 부족합니다: ${it.product_name} (현재고 ${cur})`);
      setQty(it.product_id, t.location_id, cur + diff);
      if (t.type === 'move') {
        const toCur = getQty(it.product_id, t.to_location_id);
        if (toCur + (qty - it.qty) < 0 && !b.allow_negative) fail(400, `받는 위치의 재고가 부족해집니다: ${it.product_name} (현재고 ${toCur})`);
        setQty(it.product_id, t.to_location_id, toCur + (qty - it.qty));
      }
      run('UPDATE tx_items SET qty = ?, delta = ?, after_qty = ? WHERE id = ?', qty, newDelta, it.before_qty + newDelta, it.id);
      changes.push(`${it.product_name} ${it.qty}→${qty}`);
    }
    run("UPDATE transactions SET date = ?, memo = ?, partner_id = ?, edited_at = datetime('now'), edited_by = ? WHERE id = ?", date, memo, partnerId, ctx.user.id, t.id);
    run('INSERT INTO tx_edits (tx_id, user_id, summary) VALUES (?, ?, ?)', t.id, ctx.user.id, changes.join(', '));
    return getTransaction(ctx.teamId, t.id);
  });
}

function deleteTransaction(ctx, id) {
  const t = getTransaction(ctx.teamId, id);
  tx(() => {
    for (const it of t.items) {
      if (!it.product_id) continue;
      const exists = one('SELECT id FROM products WHERE id = ?', it.product_id);
      if (!exists) continue;
      if (t.location_id && one('SELECT id FROM locations WHERE id = ?', t.location_id)) {
        setQty(it.product_id, t.location_id, getQty(it.product_id, t.location_id) - it.delta);
      }
      if (t.type === 'move' && t.to_location_id && one('SELECT id FROM locations WHERE id = ?', t.to_location_id)) {
        setQty(it.product_id, t.to_location_id, getQty(it.product_id, t.to_location_id) - it.qty);
      }
    }
    // 주문서에서 생성된 내역이면 주문서의 입고/출고·반품 수량도 되돌림
    for (const it of t.items) {
      if (!it.order_item_id) continue;
      const col = t.order_role === 'return' ? 'returned_qty' : 'done_qty';
      run(`UPDATE order_items SET ${col} = MAX(0, ${col} - ?) WHERE id = ?`, it.qty, it.order_item_id);
      const ref = t.order_role !== 'return' ? one('SELECT ref_item_id FROM order_items WHERE id = ?', it.order_item_id)?.ref_item_id : null;
      if (ref) run('UPDATE order_items SET returned_qty = MAX(0, returned_qty - ?) WHERE id = ?', it.qty, ref);
    }
    run('DELETE FROM transactions WHERE id = ?', t.id);
    if (t.order_id) refreshOrderStatus(t.order_id);
  });
}

// ---------- products ----------
function cleanAttrs(teamId, input, prev = {}) {
  const ids = new Set(all('SELECT id FROM attributes WHERE team_id = ?', teamId).map((a) => String(a.id)));
  const out = {};
  const src = { ...(typeof prev === 'string' ? JSON.parse(prev || '{}') : prev), ...(input || {}) };
  for (const [k, v] of Object.entries(src)) if (ids.has(String(k)) && str(v, 200)) out[k] = str(v, 200);
  return JSON.stringify(out);
}
function productFields(b, existing = {}, teamId) {
  const f = {
    name: str(b.name ?? existing.name, 200),
    sku: str(b.sku ?? existing.sku, 100),
    barcode: str(b.barcode ?? existing.barcode, 100),
    cost: num(b.cost ?? existing.cost),
    price: num(b.price ?? existing.price),
    brand: str(b.brand ?? existing.brand, 100),
    category: str(b.category ?? existing.category, 100),
    safety_stock: int(b.safety_stock ?? existing.safety_stock),
    memo: str(b.memo ?? existing.memo, 2000),
    image: b.image !== undefined ? (resolveImage(b.image, teamId, existing.image) ?? imageVal(b.image, 400000)) : safeStoredImage(existing.image),
    attrs: teamId ? cleanAttrs(teamId, b.attrs, existing.attrs) : (existing.attrs || '{}'),
  };
  if (!f.name) fail(400, '제품명을 입력하세요.');
  if (!f.sku) f.sku = genSku();
  return f;
}
// 같은 팀에서 바코드는 한 제품에만 (스캔하면 어느 제품인지 하나로 정해져야 함)
function assertBarcodeFree(teamId, barcode, selfId) {
  if (!barcode) return;
  const dup = one('SELECT name FROM products WHERE team_id = ? AND barcode = ? AND id != ?', teamId, barcode, selfId || 0);
  if (dup) fail(400, `이미 다른 제품(${dup.name})에 등록된 바코드입니다: ${barcode}`);
}
function insertProduct(teamId, b) {
  const f = productFields(b, {}, teamId);
  if (one('SELECT id FROM products WHERE team_id = ? AND sku = ?', teamId, f.sku)) fail(400, `이미 사용 중인 SKU입니다: ${f.sku}`);
  assertBarcodeFree(teamId, f.barcode, 0);
  const r = run(`INSERT INTO products (team_id, name, sku, barcode, cost, price, brand, category, safety_stock, memo, image, attrs)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    teamId, f.name, f.sku, f.barcode, f.cost, f.price, f.brand, f.category, f.safety_stock, f.memo, f.image, f.attrs);
  return Number(r.lastInsertRowid);
}

// 사진(data URL)의 내용 해시 → '/img/<해시>' 주소. 해시가 비어 있으면 계산해 저장.
const imageHashOf = (data) => crypto.createHash('sha256').update(data).digest('hex').slice(0, 32);
const IMG_REF_RE = /^\/img\/([0-9a-f]{32})$/;
function imageRef(id, hash) {
  if (hash) return '/img/' + hash;
  const row = one('SELECT image FROM products WHERE id = ?', id);
  if (!row?.image) return '';
  const h = imageHashOf(row.image);
  run('UPDATE products SET image_hash = ? WHERE id = ?', h, id);
  return '/img/' + h;
}
// 화면이 돌려보낸 '/img/<해시>'는 '사진 그대로'라는 뜻 → 같은 팀의 그 사진을 찾아 씀
function resolveImage(v, teamId, fallback) {
  const m = IMG_REF_RE.exec(String(v ?? '').trim());
  if (!m) return null;
  const row = teamId ? one('SELECT image FROM products WHERE team_id = ? AND image_hash = ? AND image != \'\' LIMIT 1', teamId, m[1]) : null;
  return row ? row.image : safeStoredImage(fallback);
}
let PRODUCT_COLS = null; // 사진 본문을 뺀 열 목록
function listProducts(teamId, locationId) {
  PRODUCT_COLS ||= all('PRAGMA table_info(products)').map((c) => c.name).filter((c) => c !== 'image' && c !== 'thumb').join(', ');
  const products = all(`SELECT ${PRODUCT_COLS}, image != '' AS has_image, thumb != '' AS has_thumb FROM products WHERE team_id = ? ORDER BY name COLLATE NOCASE`, teamId);
  for (const p of products) {
    p.image = p.has_image ? imageRef(p.id, p.image_hash) : '';
    p.thumb = p.image && p.has_thumb ? p.image + '/t' : '';
    delete p.has_image; delete p.has_thumb; delete p.image_hash;
  }
  const stocks = all(`SELECT s.product_id, s.location_id, s.qty FROM stock s JOIN products p ON p.id = s.product_id
                      WHERE p.team_id = ?`, teamId);
  const map = new Map();
  for (const s of stocks) {
    if (!map.has(s.product_id)) map.set(s.product_id, {});
    map.get(s.product_id)[s.location_id] = s.qty;
  }
  for (const p of products) {
    p.stock = map.get(p.id) || {};
    p.total = Object.values(p.stock).reduce((a, b) => a + b, 0);
    p.qty = locationId ? (p.stock[locationId] || 0) : p.total;
    try { p.attrs = JSON.parse(p.attrs || '{}'); } catch { p.attrs = {}; }
  }
  return products;
}

// ---------- routing ----------
const routes = [];
const route = (method, pattern, handler, opts = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler, ...opts });
};

// auth
route('POST', '/api/auth/signup', ({ req, body }) => {
  const ipKey = 'signup:' + clientIp(req);
  const wait = lockedFor(ipKey); if (wait) tooMany(wait, '가입 시도');
  bump(ipKey, LIMITS.signup);
  const email = normEmail(body.email);
  const name = str(body.name, 50);
  const pw = String(body.password || '');
  if (!isEmail(email)) fail(400, '올바른 이메일을 입력하세요.');
  if (!name) fail(400, '이름을 입력하세요.');
  if (pw.length < 6) fail(400, '비밀번호는 6자 이상이어야 합니다.');
  if (one('SELECT id FROM users WHERE email = ?', email)) fail(409, '이미 가입된 이메일입니다.');
  const r = run('INSERT INTO users (email, name, pw_hash) VALUES (?, ?, ?)', email, name, hashPw(pw));
  return { token: newSession(Number(r.lastInsertRowid)) };
}, { public: true });

route('POST', '/api/auth/login', ({ req, body }) => {
  const email = normEmail(body.email);
  const eKey = 'login:' + email, iKey = 'loginip:' + clientIp(req);
  const wait = Math.max(lockedFor(eKey), lockedFor(iKey));
  if (wait) tooMany(wait);
  const u = one('SELECT * FROM users WHERE email = ?', email);
  if (!u || !checkPw(String(body.password || ''), u.pw_hash)) {
    bump(eKey, LIMITS.email); bump(iKey, LIMITS.ip);
    const left = LIMITS.email.max - (attempts.get(eKey)?.count || 0);
    if (lockedFor(eKey)) tooMany(lockedFor(eKey));
    fail(401, `이메일 또는 비밀번호가 올바르지 않습니다.${left > 0 && left <= 2 ? ` (${left}번 더 틀리면 ${LIMITS.email.lockMs / 60e3}분 동안 로그인할 수 없습니다)` : ''}`);
  }
  attempts.delete(eKey);
  return { token: newSession(u.id) };
}, { public: true });

// 재설정 링크 확인 / 새 비밀번호 저장 (로그인 없이)
route('GET', '/api/reset/:token', ({ req, params }) => {
  const key = 'reset:' + clientIp(req);
  const wait = lockedFor(key); if (wait) tooMany(wait, '요청');
  try { const r = findReset(params.token); return { email: maskEmail(r.email), name: r.name, expires_at: r.expires_at }; }
  catch (e) { bump(key, LIMITS.reset); throw e; }
}, { public: true });
route('POST', '/api/reset/:token', ({ req, params, body }) => {
  const key = 'reset:' + clientIp(req);
  const wait = lockedFor(key); if (wait) tooMany(wait, '요청');
  let r;
  try { r = findReset(params.token); } catch (e) { bump(key, LIMITS.reset); throw e; }
  const pw = String(body.password || '');
  if (pw.length < 6) fail(400, '비밀번호는 6자 이상이어야 합니다.');
  tx(() => {
    run('UPDATE users SET pw_hash = ? WHERE id = ?', hashPw(pw), r.user_id);
    run("UPDATE password_resets SET used_at = datetime('now') WHERE token_hash = ?", r.token_hash);
    run('DELETE FROM sessions WHERE user_id = ?', r.user_id); // 다른 기기 로그인도 모두 끊음
  });
  attempts.delete('login:' + r.email);
  return { ok: true, email: r.email };
}, { public: true });

route('POST', '/api/auth/logout', ({ req }) => {
  const m = /^Bearer (\w+)$/.exec(req.headers.authorization || '');
  if (m) run('DELETE FROM sessions WHERE token = ?', m[1]);
  return { ok: true };
});

route('GET', '/api/me', ({ user }) => {
  const teams = all(`SELECT t.id, t.name, t.plan, t.logo, m.role,
      (SELECT COUNT(*) FROM products WHERE team_id = t.id) AS product_count,
      (SELECT COUNT(*) FROM locations WHERE team_id = t.id) AS location_count,
      (SELECT COUNT(*) FROM memberships WHERE team_id = t.id) AS member_count
    FROM teams t JOIN memberships m ON m.team_id = t.id WHERE m.user_id = ? ORDER BY t.created_at`, user.id);
  const invites = all(`SELECT i.id, i.role, t.name AS team_name, u.name AS invited_by_name
    FROM invites i JOIN teams t ON t.id = i.team_id LEFT JOIN users u ON u.id = i.invited_by
    WHERE i.email = ?`, user.email);
  return { user, teams, invites };
});

route('PUT', '/api/me', ({ req, user, body }) => {
  const name = str(body.name, 50);
  if (name) run('UPDATE users SET name = ? WHERE id = ?', name, user.id);
  if (body.new_password) {
    const u = one('SELECT pw_hash FROM users WHERE id = ?', user.id);
    if (!checkPw(String(body.password || ''), u.pw_hash)) fail(400, '현재 비밀번호가 올바르지 않습니다.');
    if (String(body.new_password).length < 6) fail(400, '비밀번호는 6자 이상이어야 합니다.');
    run('UPDATE users SET pw_hash = ? WHERE id = ?', hashPw(String(body.new_password)), user.id);
    const cur = /^Bearer (\w+)$/.exec(req.headers.authorization || '')?.[1];
    run('DELETE FROM sessions WHERE user_id = ? AND token != ?', user.id, cur || ''); // 다른 기기는 로그아웃
  }
  return { ok: true };
});

route('POST', '/api/teams', ({ user, body }) => {
  const name = str(body.name, 60);
  if (!name) fail(400, '팀 이름을 입력하세요.');
  return tx(() => {
    const r = run('INSERT INTO teams (name) VALUES (?)', name);
    const id = Number(r.lastInsertRowid);
    run("INSERT INTO memberships (team_id, user_id, role) VALUES (?, ?, 'owner')", id, user.id);
    run('INSERT INTO locations (team_id, name) VALUES (?, ?)', id, '기본 창고');
    return { id };
  });
});

route('GET', '/api/join/:token', ({ user, params }) => {
  const t = one('SELECT id, name FROM teams WHERE invite_token = ?', params.token);
  if (!t) fail(404, '만료되었거나 올바르지 않은 초대 링크입니다.');
  return { team_id: t.id, name: t.name, member: !!membership(t.id, user.id) };
});
route('POST', '/api/join/:token', ({ user, params }) => {
  const t = one('SELECT id FROM teams WHERE invite_token = ?', params.token);
  if (!t) fail(404, '만료되었거나 올바르지 않은 초대 링크입니다.');
  run("INSERT OR IGNORE INTO memberships (team_id, user_id, role) VALUES (?, ?, 'member')", t.id, user.id);
  run('DELETE FROM invites WHERE team_id = ? AND email = ?', t.id, user.email);
  return { team_id: t.id };
});
route('POST', '/api/invites/:id/accept', ({ user, params }) => {
  const inv = one('SELECT * FROM invites WHERE id = ? AND email = ?', int(params.id), user.email);
  if (!inv) fail(404, '초대를 찾을 수 없습니다.');
  tx(() => {
    run('INSERT OR IGNORE INTO memberships (team_id, user_id, role) VALUES (?, ?, ?)', inv.team_id, user.id, inv.role);
    run('DELETE FROM invites WHERE id = ?', inv.id);
  });
  return { team_id: inv.team_id };
});
route('DELETE', '/api/invites/:id', ({ user, params }) => {
  run('DELETE FROM invites WHERE id = ? AND email = ?', int(params.id), user.email);
  return { ok: true };
});

// team-scoped (prefix /api/t/:tid)
const T = (method, p, handler, opts) => route(method, '/api/t/:tid' + p, handler, { team: true, ...opts });

const COMPANY_KEYS = ['name', 'biz_no', 'ceo', 'phone', 'email', 'address'];
const SETTING_DEFAULTS = { timezone: 'Asia/Seoul', currency: 'KRW', decimals: 'auto', display: 'all', import_key: 'barcode', gs1: false };
const SETTING_RULES = {
  timezone: (v) => { try { new Intl.DateTimeFormat('en', { timeZone: String(v) }); return String(v); } catch { return null; } },
  currency: (v) => (['KRW', 'USD', 'JPY', 'CNY', 'EUR', 'VND', 'THB'].includes(v) ? v : null),
  decimals: (v) => (['auto', '0', '1', '2', '3'].includes(String(v)) ? String(v) : null),
  display: (v) => (['all', 'attrs', 'price', 'none'].includes(v) ? v : null),
  import_key: (v) => (['barcode', 'sku', 'name'].includes(v) ? v : null),
  gs1: (v) => !!v,
};
function teamSettings(t) {
  let s = {}; try { s = JSON.parse(t.settings || '{}'); } catch {}
  return { ...SETTING_DEFAULTS, ...s };
}
T('GET', '', (ctx) => {
  const t = one('SELECT * FROM teams WHERE id = ?', ctx.teamId);
  let company = {}; try { company = JSON.parse(t.company || '{}'); } catch {}
  t.settings = teamSettings(t);
  const usage = {
    products: one('SELECT COUNT(*) AS c FROM products WHERE team_id = ?', ctx.teamId).c,
    members: one('SELECT COUNT(*) AS c FROM memberships WHERE team_id = ?', ctx.teamId).c,
    locations: one('SELECT COUNT(*) AS c FROM locations WHERE team_id = ?', ctx.teamId).c,
  };
  return { ...t, company, usage, role: ctx.role };
});
T('PUT', '', (ctx) => {
  requireRole(ctx, 'owner');
  const b = ctx.body;
  if (b.name !== undefined) {
    const name = str(b.name, 60);
    if (!name) fail(400, '팀 이름을 입력하세요.');
    run('UPDATE teams SET name = ? WHERE id = ?', name, ctx.teamId);
  }
  if (b.memo !== undefined) run('UPDATE teams SET memo = ? WHERE id = ?', str(b.memo, 1000), ctx.teamId);
  if (b.logo !== undefined) run('UPDATE teams SET logo = ? WHERE id = ?', imageVal(b.logo, 300000, '로고'), ctx.teamId);
  if (b.settings) {
    const cur = teamSettings(one('SELECT settings FROM teams WHERE id = ?', ctx.teamId));
    for (const [k, rule] of Object.entries(SETTING_RULES)) {
      if (b.settings[k] === undefined) continue;
      const v = rule(b.settings[k]);
      if (v === null) fail(400, `설정 값이 올바르지 않습니다: ${k}`);
      cur[k] = v;
    }
    run('UPDATE teams SET settings = ? WHERE id = ?', JSON.stringify(cur), ctx.teamId);
  }
  if (b.company) run('UPDATE teams SET company = ? WHERE id = ?',
    JSON.stringify(Object.fromEntries(COMPANY_KEYS.map((k) => [k, str(b.company[k], 200)]))), ctx.teamId);
  return { ok: true };
});

// attributes (속성)
T('GET', '/attributes', (ctx) => all('SELECT id, name, sort FROM attributes WHERE team_id = ? ORDER BY sort, id', ctx.teamId));
T('POST', '/attributes', (ctx) => {
  requireRole(ctx, 'manager');
  const name = str(ctx.body.name, 40);
  if (!name) fail(400, '속성 이름을 입력하세요.');
  if (['브랜드', '카테고리'].includes(name) || one('SELECT id FROM attributes WHERE team_id = ? AND name = ?', ctx.teamId, name)) fail(409, '이미 있는 속성입니다.');
  const sort = one('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM attributes WHERE team_id = ?', ctx.teamId).s;
  return { id: Number(run('INSERT INTO attributes (team_id, name, sort) VALUES (?, ?, ?)', ctx.teamId, name, sort).lastInsertRowid) };
});
T('PUT', '/attributes/:id', (ctx) => {
  requireRole(ctx, 'manager');
  const name = str(ctx.body.name, 40);
  if (!name) fail(400, '속성 이름을 입력하세요.');
  run('UPDATE attributes SET name = ? WHERE id = ? AND team_id = ?', name, int(ctx.params.id), ctx.teamId);
  return { ok: true };
});
T('DELETE', '/attributes/:id', (ctx) => {
  requireRole(ctx, 'manager');
  const id = int(ctx.params.id);
  tx(() => {
    run('DELETE FROM attributes WHERE id = ? AND team_id = ?', id, ctx.teamId);
    for (const p of all("SELECT id, attrs FROM products WHERE team_id = ? AND attrs LIKE ?", ctx.teamId, `%"${id}"%`)) {
      const a = JSON.parse(p.attrs || '{}'); delete a[id];
      run('UPDATE products SET attrs = ? WHERE id = ?', JSON.stringify(a), p.id);
    }
  });
  return { ok: true };
});
T('DELETE', '', (ctx) => {
  requireRole(ctx, 'owner');
  run('DELETE FROM teams WHERE id = ?', ctx.teamId);
  return { ok: true };
});

// members
T('GET', '/members', (ctx) => ({
  members: all(`SELECT u.id, u.email, u.name, m.role, m.created_at FROM memberships m JOIN users u ON u.id = m.user_id
                WHERE m.team_id = ? ORDER BY m.created_at`, ctx.teamId),
  invites: all('SELECT id, email, role, created_at FROM invites WHERE team_id = ? ORDER BY created_at', ctx.teamId),
}));
T('POST', '/members', (ctx) => {
  requireRole(ctx, 'manager');
  const role = ['member', 'manager'].includes(ctx.body.role) ? ctx.body.role : 'member';
  const raw = Array.isArray(ctx.body.emails) ? ctx.body.emails.join(',') : String(ctx.body.emails ?? ctx.body.email ?? '');
  const emails = [...new Set(raw.split(/[\s,;]+/).map(normEmail).filter(Boolean))];
  if (!emails.length) fail(400, '초대할 이메일을 입력하세요.');
  const bad = emails.filter((e) => !isEmail(e));
  if (bad.length) fail(400, `올바르지 않은 이메일: ${bad.join(', ')}`);
  if (emails.length > 50) fail(400, '한 번에 50명까지 초대할 수 있습니다.');
  const result = { invited: [], already: [] };
  tx(() => {
    for (const email of emails) {
      const u = one('SELECT id FROM users WHERE email = ?', email);
      if (u && membership(ctx.teamId, u.id)) { result.already.push(email); continue; }
      run(`INSERT INTO invites (team_id, email, role, invited_by) VALUES (?, ?, ?, ?)
           ON CONFLICT(team_id, email) DO UPDATE SET role = excluded.role`, ctx.teamId, email, role, ctx.user.id);
      result.invited.push(email);
    }
  });
  return result;
});

// 링크로 초대: 링크를 받은 사람은 로그인 후 '멤버' 권한으로 참여
T('GET', '/invite-link', (ctx) => {
  requireRole(ctx, 'manager');
  let t = one('SELECT invite_token FROM teams WHERE id = ?', ctx.teamId).invite_token;
  if (!t && ctx.query.get('create') === '1') {
    t = crypto.randomBytes(18).toString('base64url');
    run('UPDATE teams SET invite_token = ? WHERE id = ?', t, ctx.teamId);
  }
  return { token: t || null };
});
T('POST', '/invite-link/reset', (ctx) => {
  requireRole(ctx, 'manager');
  const t = crypto.randomBytes(18).toString('base64url');
  run('UPDATE teams SET invite_token = ? WHERE id = ?', t, ctx.teamId);
  return { token: t };
});
T('DELETE', '/invite-link', (ctx) => {
  requireRole(ctx, 'manager');
  run('UPDATE teams SET invite_token = NULL WHERE id = ?', ctx.teamId);
  return { ok: true };
});
T('DELETE', '/invites/:iid', (ctx) => {
  requireRole(ctx, 'manager');
  run('DELETE FROM invites WHERE id = ? AND team_id = ?', int(ctx.params.iid), ctx.teamId);
  return { ok: true };
});
T('PUT', '/members/:uid', (ctx) => {
  requireRole(ctx, 'owner');
  const uid = int(ctx.params.uid);
  const role = ctx.body.role;
  if (!ROLE_RANK[role]) fail(400, '잘못된 권한입니다.');
  if (uid === ctx.user.id && role !== 'owner') {
    const owners = one("SELECT COUNT(*) AS c FROM memberships WHERE team_id = ? AND role = 'owner'", ctx.teamId).c;
    if (owners <= 1) fail(400, '팀에는 최소 1명의 소유자가 필요합니다.');
  }
  run('UPDATE memberships SET role = ? WHERE team_id = ? AND user_id = ?', role, ctx.teamId, uid);
  return { ok: true };
});
// 비밀번호 재설정 링크 발급: 소유자는 관리자·멤버, 관리자는 멤버만. 본인과 다른 팀의 관리자 이상은 안 됨.
T('POST', '/members/:uid/reset-link', (ctx) => {
  requireRole(ctx, 'manager');
  const uid = int(ctx.params.uid);
  if (uid === ctx.user.id) fail(400, '내 비밀번호는 내 계정에서 바꾸세요.');
  const target = membership(ctx.teamId, uid);
  if (!target) fail(404, '멤버를 찾을 수 없습니다.');
  if (ROLE_RANK[target.role] >= ROLE_RANK[ctx.role]) fail(403, '나보다 권한이 같거나 높은 멤버의 비밀번호는 재설정할 수 없습니다.');
  const elsewhere = one("SELECT COUNT(*) AS c FROM memberships WHERE user_id = ? AND team_id != ? AND role IN ('owner', 'manager')", uid, ctx.teamId).c;
  if (elsewhere) fail(403, '다른 팀의 소유자·관리자인 계정은 여기서 재설정할 수 없습니다. 그 팀에서 요청하세요.');
  const u = one('SELECT email, name FROM users WHERE id = ?', uid);
  return { ...createResetToken(uid, ctx.user.id), email: u.email, name: u.name, hours: RESET_HOURS };
});
T('DELETE', '/members/:uid', (ctx) => {
  const uid = int(ctx.params.uid);
  if (uid !== ctx.user.id) requireRole(ctx, 'owner');
  const target = membership(ctx.teamId, uid);
  if (!target) fail(404, '멤버를 찾을 수 없습니다.');
  if (target.role === 'owner') {
    const owners = one("SELECT COUNT(*) AS c FROM memberships WHERE team_id = ? AND role = 'owner'", ctx.teamId).c;
    if (owners <= 1) fail(400, '마지막 소유자는 팀을 떠날 수 없습니다. 다른 멤버를 소유자로 지정하세요.');
  }
  run('DELETE FROM memberships WHERE team_id = ? AND user_id = ?', ctx.teamId, uid);
  return { ok: true };
});

// locations
T('GET', '/locations', (ctx) => all(`SELECT l.*, COALESCE((SELECT SUM(qty) FROM stock WHERE location_id = l.id), 0) AS total_qty,
  (SELECT COUNT(*) FROM stock WHERE location_id = l.id AND qty != 0) AS product_count
  FROM locations l WHERE team_id = ? ORDER BY id`, ctx.teamId));
T('POST', '/locations', (ctx) => {
  requireRole(ctx, 'manager');
  const name = str(ctx.body.name, 60);
  if (!name) fail(400, '위치 이름을 입력하세요.');
  const r = run('INSERT INTO locations (team_id, name, memo) VALUES (?, ?, ?)', ctx.teamId, name, str(ctx.body.memo));
  return { id: Number(r.lastInsertRowid) };
});
T('PUT', '/locations/:id', (ctx) => {
  requireRole(ctx, 'manager');
  const name = str(ctx.body.name, 60);
  if (!name) fail(400, '위치 이름을 입력하세요.');
  run('UPDATE locations SET name = ?, memo = ? WHERE id = ? AND team_id = ?', name, str(ctx.body.memo), int(ctx.params.id), ctx.teamId);
  return { ok: true };
});
T('DELETE', '/locations/:id', (ctx) => {
  requireRole(ctx, 'manager');
  const id = int(ctx.params.id);
  const has = one('SELECT COUNT(*) AS c FROM stock WHERE location_id = ? AND qty != 0', id).c;
  if (has) fail(400, '재고가 남아있는 위치는 삭제할 수 없습니다. 재고를 이동하거나 조정하세요.');
  run('DELETE FROM locations WHERE id = ? AND team_id = ?', id, ctx.teamId);
  return { ok: true };
});

// partners
T('GET', '/partners', (ctx) => all('SELECT * FROM partners WHERE team_id = ? ORDER BY name COLLATE NOCASE', ctx.teamId));
const partnerFields = (b) => {
  const f = { name: str(b.name, 100), kind: ['supplier', 'customer', 'both'].includes(b.kind) ? b.kind : 'both',
    contact: str(b.contact, 60), phone: str(b.phone, 40), email: str(b.email, 100), address: str(b.address, 200), memo: str(b.memo, 1000) };
  if (!f.name) fail(400, '거래처 이름을 입력하세요.');
  return f;
};
T('POST', '/partners', (ctx) => {
  const f = partnerFields(ctx.body);
  const r = run('INSERT INTO partners (team_id, name, kind, contact, phone, email, address, memo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ctx.teamId, f.name, f.kind, f.contact, f.phone, f.email, f.address, f.memo);
  return { id: Number(r.lastInsertRowid) };
});
T('PUT', '/partners/:id', (ctx) => {
  const f = partnerFields(ctx.body);
  run('UPDATE partners SET name = ?, kind = ?, contact = ?, phone = ?, email = ?, address = ?, memo = ? WHERE id = ? AND team_id = ?',
    f.name, f.kind, f.contact, f.phone, f.email, f.address, f.memo, int(ctx.params.id), ctx.teamId);
  return { ok: true };
});
// ---------- 라벨 템플릿 (용지 + 디자인, 팀이 함께 씀) ----------
db.exec(`CREATE TABLE IF NOT EXISTS label_templates (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}', user_id INTEGER,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));`);
function labelTplBody(b) {
  const name = str(b.name, 60);
  if (!name) fail(400, '템플릿 이름을 입력하세요.');
  if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) fail(400, '템플릿 내용이 올바르지 않습니다.');
  const data = JSON.stringify(b.data);
  if (data.length > 20000) fail(400, '템플릿 내용이 너무 깁니다.');
  return { name, data };
}
const labelTplOut = (t) => { let data = {}; try { data = JSON.parse(t.data); } catch {} return { ...t, data }; };
function labelTplOwned(ctx, id) {
  const t = one('SELECT * FROM label_templates WHERE id = ? AND team_id = ?', int(id), ctx.teamId);
  if (!t) fail(404, '템플릿을 찾을 수 없습니다.');
  if (t.user_id !== ctx.user.id && ROLE_RANK[ctx.role] < ROLE_RANK.manager) fail(403, '다른 사람이 만든 템플릿은 관리자만 고치거나 지울 수 있습니다.');
  return t;
}
T('GET', '/label-templates', (ctx) => all(`SELECT l.*, u.name AS user_name FROM label_templates l LEFT JOIN users u ON u.id = l.user_id
  WHERE l.team_id = ? ORDER BY l.name COLLATE NOCASE`, ctx.teamId).map(labelTplOut));
T('POST', '/label-templates', (ctx) => {
  const { name, data } = labelTplBody(ctx.body);
  if (one('SELECT COUNT(*) AS c FROM label_templates WHERE team_id = ?', ctx.teamId).c >= 100) fail(400, '템플릿은 팀당 100개까지 저장할 수 있습니다.');
  const r = run('INSERT INTO label_templates (team_id, name, data, user_id) VALUES (?, ?, ?, ?)', ctx.teamId, name, data, ctx.user.id);
  return labelTplOut(one('SELECT * FROM label_templates WHERE id = ?', r.lastInsertRowid));
});
T('PUT', '/label-templates/:id', (ctx) => {
  const t = labelTplOwned(ctx, ctx.params.id);
  const { name, data } = labelTplBody(ctx.body);
  run("UPDATE label_templates SET name = ?, data = ?, updated_at = datetime('now') WHERE id = ?", name, data, t.id);
  return labelTplOut(one('SELECT * FROM label_templates WHERE id = ?', t.id));
});
T('DELETE', '/label-templates/:id', (ctx) => { const t = labelTplOwned(ctx, ctx.params.id); run('DELETE FROM label_templates WHERE id = ?', t.id); return { ok: true }; });

T('DELETE', '/partners/:id', (ctx) => {
  run('DELETE FROM partners WHERE id = ? AND team_id = ?', int(ctx.params.id), ctx.teamId);
  return { ok: true };
});

// products
T('GET', '/products', (ctx) => listProducts(ctx.teamId, int(ctx.query.get('location')) || null));
T('GET', '/products/:id', (ctx) => {
  const p = listProducts(ctx.teamId).find((x) => x.id === int(ctx.params.id));
  if (!p) fail(404, '제품을 찾을 수 없습니다.');
  p.history = all(`SELECT t.id, t.type, t.date, t.location_id, t.to_location_id, i.qty, i.delta, i.after_qty,
                     l.name AS location_name, l2.name AS to_location_name, u.name AS user_name
                   FROM tx_items i JOIN transactions t ON t.id = i.tx_id
                   LEFT JOIN locations l ON l.id = t.location_id LEFT JOIN locations l2 ON l2.id = t.to_location_id
                   LEFT JOIN users u ON u.id = t.user_id
                   WHERE i.product_id = ? ORDER BY t.date DESC LIMIT 50`, p.id);
  return p;
});
T('POST', '/products', (ctx) => {
  const id = tx(() => {
    const id = insertProduct(ctx.teamId, ctx.body);
    // 초기 수량: [{ location_id, qty }] (위치별 1건씩 '초기 재고' 입고 내역 생성)
    let initial = Array.isArray(ctx.body.initial) ? ctx.body.initial : [];
    if (!initial.length && ctx.body.initial_location_id) initial = [{ location_id: ctx.body.initial_location_id, qty: ctx.body.initial_qty }];
    const seenLoc = new Set();
    for (const it of initial) {
      const loc = teamLocation(ctx.teamId, it.location_id);
      const qty = int(it.qty);
      if (qty <= 0 || seenLoc.has(loc.id)) continue;
      seenLoc.add(loc.id);
      setQty(id, loc.id, qty);
      const r = run(`INSERT INTO transactions (team_id, type, location_id, user_id, memo, date) VALUES (?, 'in', ?, ?, '초기 재고', ?)`,
        ctx.teamId, loc.id, ctx.user.id, new Date().toISOString());
      run('INSERT INTO tx_items (tx_id, product_id, product_name, qty, delta, before_qty, after_qty) VALUES (?, ?, ?, ?, ?, 0, ?)',
        Number(r.lastInsertRowid), id, str(ctx.body.name, 200), qty, qty, qty);
    }
    return id;
  });
  return { id };
});
T('POST', '/products/import', (ctx) => {
  const rows = Array.isArray(ctx.body.rows) ? ctx.body.rows : [];
  if (!rows.length) fail(400, '가져올 데이터가 없습니다.');
  const key = teamSettings(one('SELECT settings FROM teams WHERE id = ?', ctx.teamId)).import_key;
  let created = 0, updated = 0;
  tx(() => {
    for (const row of rows) {
      if (!str(row.name)) continue;
      const col = { barcode: 'barcode', sku: 'sku', name: 'name' }[key];
      const val = str(row[col], 200);
      let ex = val ? one(`SELECT * FROM products WHERE team_id = ? AND ${col} = ?`, ctx.teamId, val) : null;
      if (!ex && row.sku) ex = one('SELECT * FROM products WHERE team_id = ? AND sku = ?', ctx.teamId, str(row.sku, 100));
      if (ex) {
        const f = productFields(row, ex, ctx.teamId);
        assertBarcodeFree(ctx.teamId, f.barcode, ex.id);
        run(`UPDATE products SET name=?, barcode=?, cost=?, price=?, brand=?, category=?, safety_stock=?, memo=?, attrs=? WHERE id=?`,
          f.name, f.barcode, f.cost, f.price, f.brand, f.category, f.safety_stock, f.memo, f.attrs, ex.id);
        updated++;
      } else { insertProduct(ctx.teamId, row); created++; }
    }
  });
  return { created, updated };
});
// 목록용 작은 사진 저장 (브라우저가 원본에서 만든 112px JPEG)
T('PUT', '/products/:id/thumb', (ctx) => {
  const p = one('SELECT id, image, image_hash FROM products WHERE id = ? AND team_id = ?', int(ctx.params.id), ctx.teamId);
  if (!p) fail(404, '제품을 찾을 수 없습니다.');
  if (!p.image) fail(400, '사진이 없는 제품입니다.');
  const t = String(ctx.body.thumb || '');
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(t) || t.length > 40000) fail(400, '작은 사진 형식이 올바르지 않습니다.');
  run('UPDATE products SET thumb = ? WHERE id = ?', t, p.id);
  return { thumb: imageRef(p.id, p.image_hash) + '/t' };
});
T('PUT', '/products/:id', (ctx) => {
  const ex = one('SELECT * FROM products WHERE id = ? AND team_id = ?', int(ctx.params.id), ctx.teamId);
  if (!ex) fail(404, '제품을 찾을 수 없습니다.');
  const f = productFields(ctx.body, ex, ctx.teamId);
  if (one('SELECT id FROM products WHERE team_id = ? AND sku = ? AND id != ?', ctx.teamId, f.sku, ex.id)) fail(400, '이미 사용 중인 SKU입니다.');
  assertBarcodeFree(ctx.teamId, f.barcode, ex.id);
  run(`UPDATE products SET name=?, sku=?, barcode=?, cost=?, price=?, brand=?, category=?, safety_stock=?, memo=?, image=?, attrs=? WHERE id=?`,
    f.name, f.sku, f.barcode, f.cost, f.price, f.brand, f.category, f.safety_stock, f.memo, f.image, f.attrs, ex.id);
  return { ok: true };
});
// 선택한 제품 일괄 수정: { ids, field, value }
function ean13(base12) {
  let sum = 0; for (let i = 0; i < 12; i++) sum += +base12[i] * (i % 2 ? 3 : 1);
  return base12 + ((10 - (sum % 10)) % 10);
}
T('POST', '/products/bulk', (ctx) => {
  const ids = [...new Set((ctx.body.ids || []).map(int))];
  const field = String(ctx.body.field || '');
  const value = ctx.body.value;
  if (!ids.length) fail(400, '제품을 선택하세요.');
  const products = ids.map((id) => one('SELECT * FROM products WHERE id = ? AND team_id = ?', id, ctx.teamId)).filter(Boolean);
  if (products.length !== ids.length) fail(400, '존재하지 않는 제품이 포함되어 있습니다.');
  const simple = { name: (v) => { const t = str(v, 200); if (!t) fail(400, '이름을 입력하세요.'); return t; },
    cost: num, price: num, safety_stock: int, brand: (v) => str(v, 100), category: (v) => str(v, 100), memo: (v) => str(v, 2000),
    image: (v) => resolveImage(v, ctx.teamId, '') ?? imageVal(v, 400000) };
  tx(() => {
    if (simple[field]) {
      const v = simple[field](value);
      for (const p of products) run(`UPDATE products SET ${field} = ? WHERE id = ?`, v, p.id);
    } else if (field === 'barcode_auto') {
      let seq = Date.now() % 1e10;
      for (const p of products) {
        let code;
        do { code = ean13('20' + String(seq++).padStart(10, '0').slice(-10)); } while (one('SELECT id FROM products WHERE team_id = ? AND barcode = ?', ctx.teamId, code));
        run('UPDATE products SET barcode = ? WHERE id = ?', code, p.id);
      }
    } else if (/^attr:\d+$/.test(field)) {
      const aid = field.slice(5);
      if (!one('SELECT id FROM attributes WHERE id = ? AND team_id = ?', int(aid), ctx.teamId)) fail(400, '속성을 찾을 수 없습니다.');
      for (const p of products) {
        const a = JSON.parse(p.attrs || '{}');
        const v = str(value, 200);
        if (v) a[aid] = v; else delete a[aid];
        run('UPDATE products SET attrs = ? WHERE id = ?', JSON.stringify(a), p.id);
      }
    } else fail(400, '수정할 항목이 올바르지 않습니다.');
  });
  return { updated: products.length };
});
T('POST', '/products/safety', (ctx) => {
  const items = Array.isArray(ctx.body.items) ? ctx.body.items : [];
  tx(() => { for (const it of items) run('UPDATE products SET safety_stock = ? WHERE id = ? AND team_id = ?', Math.max(0, int(it.safety_stock)), int(it.id), ctx.teamId); });
  return { updated: items.length };
});
T('POST', '/products/delete', (ctx) => {
  requireRole(ctx, 'manager');
  const ids = (ctx.body.ids || []).map(int);
  tx(() => { for (const id of ids) run('DELETE FROM products WHERE id = ? AND team_id = ?', id, ctx.teamId); });
  return { deleted: ids.length };
});

// transactions
T('GET', '/transactions', (ctx) => {
  const qs = ctx.query;
  const where = ['t.team_id = ?']; const args = [ctx.teamId];
  if (qs.get('type')) { where.push('t.type = ?'); args.push(qs.get('type')); }
  if (qs.get('from')) { where.push('t.date >= ?'); args.push(new Date(qs.get('from')).toISOString()); }
  if (qs.get('to')) { where.push('t.date <= ?'); args.push(new Date(qs.get('to')).toISOString()); }
  if (qs.get('location')) { where.push('(t.location_id = ? OR t.to_location_id = ?)'); args.push(int(qs.get('location')), int(qs.get('location'))); }
  if (qs.get('user')) { where.push('t.user_id = ?'); args.push(int(qs.get('user'))); }
  if (qs.get('partner')) { where.push('t.partner_id = ?'); args.push(int(qs.get('partner'))); }
  if (qs.get('product')) { where.push('EXISTS (SELECT 1 FROM tx_items x WHERE x.tx_id = t.id AND x.product_id = ?)'); args.push(int(qs.get('product'))); }
  const order = qs.get('order') === 'asc' ? 'ASC' : 'DESC';
  const limit = Math.min(int(qs.get('limit')) || 200, 2000);
  const rows = all(`SELECT t.*, l.name AS location_name, l2.name AS to_location_name, p.name AS partner_name, u.name AS user_name, o.no AS order_no, o.kind AS order_kind,
      (SELECT COUNT(*) FROM tx_items WHERE tx_id = t.id) AS item_count,
      (SELECT SUM(qty) FROM tx_items WHERE tx_id = t.id) AS total_qty,
      (SELECT GROUP_CONCAT(product_name, ', ') FROM (SELECT product_name FROM tx_items WHERE tx_id = t.id LIMIT 3)) AS product_names
    FROM transactions t
    LEFT JOIN locations l ON l.id = t.location_id LEFT JOIN locations l2 ON l2.id = t.to_location_id
    LEFT JOIN partners p ON p.id = t.partner_id LEFT JOIN users u ON u.id = t.user_id LEFT JOIN orders o ON o.id = t.order_id
    WHERE ${where.join(' AND ')} ORDER BY t.date ${order}, t.id ${order} LIMIT ?`, ...args, limit);
  if (qs.get('items') === '1') for (const r of rows) r.items = all('SELECT i.*, pr.sku FROM tx_items i LEFT JOIN products pr ON pr.id = i.product_id WHERE i.tx_id = ? ORDER BY i.id', r.id);
  return rows;
});
T('GET', '/transactions/:id', (ctx) => getTransaction(ctx.teamId, ctx.params.id));
T('POST', '/transactions', (ctx) => createTransaction(ctx, ctx.body));
T('PUT', '/transactions/:id', (ctx) => { requireRole(ctx, 'manager'); return editTransaction(ctx, ctx.params.id, ctx.body); });
T('DELETE', '/transactions/:id', (ctx) => { requireRole(ctx, 'manager'); deleteTransaction(ctx, ctx.params.id); return { ok: true }; });

// ---------- 구매 & 판매 (발주서 / 판매서) ----------
// 상태: draft(임시 저장) → open(입고/출고 대기) → partial(부분 입고/출고) → done(완료), canceled(취소)
const ORDER_KIND = {
  purchase: { prefix: 'PO', label: '구매', tx: 'in', ret: 'out', doneLabel: '입고' },
  sale: { prefix: 'SO', label: '판매', tx: 'out', ret: 'in', doneLabel: '출고' },
  return: { prefix: 'RT', label: '반품', tx: 'in', ret: null, doneLabel: '입고' }, // 고객 반품서 (판매서와 연결 가능)
};
const r2 = (x) => Math.round(x * 100) / 100;
// 한 줄 금액: 할인 → (세금 포함이면 공급가 역산) → 세금
function lineCalc(i, o) {
  const gross = (i.qty || 0) * (i.unit_price || 0);
  const disc = Math.min(gross, Math.max(0, o.disc_type === 'amt' ? i.discount || 0 : (gross * (i.discount || 0)) / 100));
  const after = gross - disc;
  const rate = o.tax_type === 'none' || !o.tax_type ? 0 : (i.tax_rate || 0) / 100;
  const supply = o.tax_type === 'incl' ? after / (1 + rate) : after;
  const tax = o.tax_type === 'incl' ? after - supply : after * rate;
  return { gross: r2(gross), disc: r2(disc), supply: r2(supply), tax: r2(tax), total: r2(supply + tax) };
}
const parseJSONList = (v) => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
function orderTotals(o, items) {
  const t = { gross: 0, disc: 0, supply: 0, tax: 0, subtotal: 0, charges: 0, total: 0 };
  for (const i of items) { const c = lineCalc(i, o); t.gross += c.gross; t.disc += c.disc; t.supply += c.supply; t.tax += c.tax; t.subtotal += c.total; }
  t.charges = parseJSONList(o.charges).reduce((a, c) => a + num(c.amount), 0);
  t.total = t.subtotal + t.charges;
  for (const k of Object.keys(t)) t[k] = r2(t[k]);
  return t;
}
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(new Date(v));
function refreshOrderStatus(id) {
  const o = one('SELECT * FROM orders WHERE id = ?', id);
  if (!o || o.status === 'draft' || o.status === 'canceled') return;
  const t = one('SELECT COALESCE(SUM(qty), 0) AS qty, COALESCE(SUM(MIN(done_qty, qty)), 0) AS done FROM order_items WHERE order_id = ?', id);
  const status = o.closed ? 'done' : t.done <= 0 ? 'open' : t.done >= t.qty ? 'done' : 'partial';
  if (status !== o.status) run("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", status, id);
}
function orderNoTaken(teamId, kind, no, exceptId = 0) {
  return !!one('SELECT id FROM orders WHERE team_id = ? AND kind = ? AND no = ? AND id != ?', teamId, kind, no, exceptId);
}
function nextOrderNo(teamId, kind) {
  const nos = all('SELECT no FROM orders WHERE team_id = ? AND kind = ?', teamId, kind);
  const pre = ORDER_KIND[kind].prefix + '-';
  const max = nos.reduce((m, r) => (String(r.no).startsWith(pre) && /^\d+$/.test(String(r.no).slice(pre.length)) ? Math.max(m, int(String(r.no).slice(pre.length))) : m), 0);
  let n = max + 1, no;
  do { no = `${pre}${String(n++).padStart(4, '0')}`; } while (orderNoTaken(teamId, kind, no));
  return no;
}
function refSaleOrder(ctx, v) {
  if (!v) return null;
  const r = one("SELECT * FROM orders WHERE id = ? AND team_id = ? AND kind = 'sale'", int(v), ctx.teamId);
  if (!r) fail(400, '연결할 판매서를 찾을 수 없습니다.');
  r.items = all('SELECT * FROM order_items WHERE order_id = ?', r.id);
  return r;
}
function teamOrder(teamId, id) {
  const o = one('SELECT * FROM orders WHERE id = ? AND team_id = ?', int(id), teamId);
  if (!o) fail(404, '주문서를 찾을 수 없습니다.');
  return o;
}
function getOrder(teamId, id) {
  const o = one(`SELECT o.*, p.name AS partner_name, p.phone AS partner_phone, p.email AS partner_email, p.address AS partner_address,
      p.contact AS partner_contact, u.name AS user_name
    FROM orders o LEFT JOIN partners p ON p.id = o.partner_id LEFT JOIN users u ON u.id = o.user_id
    WHERE o.id = ? AND o.team_id = ?`, int(id), teamId);
  if (!o) fail(404, '주문서를 찾을 수 없습니다.');
  o.items = all(`SELECT i.*, pr.sku, pr.barcode, pr.cost, pr.price, pr.image != '' AS has_image, pr.image_hash FROM order_items i
    LEFT JOIN products pr ON pr.id = i.product_id WHERE i.order_id = ? ORDER BY i.sort, i.id`, o.id);
  for (const i of o.items) { i.image = i.has_image ? imageRef(i.product_id, i.image_hash) : ''; delete i.has_image; delete i.image_hash; }
  o.transactions = all(`SELECT t.id, t.type, t.date, t.order_role, l.name AS location_name, u.name AS user_name,
      (SELECT SUM(qty) FROM tx_items WHERE tx_id = t.id) AS total_qty
    FROM transactions t LEFT JOIN locations l ON l.id = t.location_id LEFT JOIN users u ON u.id = t.user_id
    WHERE t.order_id = ? ORDER BY t.date, t.id`, o.id);
  o.charges = parseJSONList(o.charges); o.fields = parseJSONList(o.fields);
  for (const i of o.items) i.calc = lineCalc(i, o);
  o.totals = orderTotals({ ...o, charges: JSON.stringify(o.charges) }, o.items);
  o.amount = o.totals.total;
  if (o.kind === 'return' && o.ref_order_id) o.ref_order_no = one('SELECT no FROM orders WHERE id = ?', o.ref_order_id)?.no || null;
  if (o.kind === 'sale') {
    o.returns = all("SELECT id, no, status, order_date FROM orders WHERE kind = 'return' AND ref_order_id = ? ORDER BY id", o.id);
    for (const r of o.returns) r.qty = one('SELECT COALESCE(SUM(qty), 0) AS q FROM order_items WHERE order_id = ?', r.id).q;
  }
  return o;
}
function orderItemsInput(ctx, items, existing = [], opt = {}) {
  if (!Array.isArray(items) || !items.length) fail(400, '제품을 추가하세요.');
  const byId = new Map(existing.map((i) => [i.id, i]));
  const seen = new Set();
  const out = items.map((it, idx) => {
    const p = one('SELECT id, name FROM products WHERE id = ? AND team_id = ?', int(it.product_id), ctx.teamId);
    const ex = it.id ? byId.get(int(it.id)) : null;
    if (it.id && !ex) fail(400, '주문서에 없는 항목입니다.');
    if (!p && !(ex && ex.product_id === int(it.product_id))) fail(400, '존재하지 않는 제품이 포함되어 있습니다.');
    const name = p ? p.name : ex.product_name;
    const pid = int(it.product_id);
    if (seen.has(pid)) fail(400, `중복된 제품: ${name}`);
    seen.add(pid);
    if (!Number.isInteger(Number(it.qty))) fail(400, `수량은 정수로 입력하세요: ${name}`);
    const qty = int(it.qty);
    if (qty <= 0) fail(400, `수량을 확인하세요: ${name}`);
    if (num(it.unit_price) < 0) fail(400, `단가는 0 이상으로 입력하세요: ${name}`);
    const discount = Math.max(0, num(it.discount)), taxRate = Math.max(0, num(it.tax_rate));
    if (num(it.discount) < 0) fail(400, `할인은 0 이상으로 입력하세요: ${name}`);
    if (opt.disc_type !== 'amt' && discount > 100) fail(400, `할인율은 100% 이하로 입력하세요: ${name}`);
    if (opt.disc_type === 'amt' && discount > qty * Math.max(0, num(it.unit_price)) + 1e-9) fail(400, `할인 금액이 금액보다 큽니다: ${name}`);
    if (taxRate > 100) fail(400, `세율은 100% 이하로 입력하세요: ${name}`);
    let refItem = null;
    if (opt.ref && it.ref_item_id) {
      refItem = opt.ref.items.find((x) => x.id === int(it.ref_item_id));
      if (!refItem || refItem.product_id !== pid) fail(400, `판매서에 없는 제품입니다: ${name}`);
      // 이 반품서에서 이미 입고된 만큼은 판매서 반품 수량에 들어가 있으니 다시 더해서 비교
      const can = refItem.done_qty - refItem.returned_qty + (ex && ex.ref_item_id === refItem.id ? ex.done_qty : 0);
      if (qty > can) fail(400, `반품할 수 있는 수량(${Math.max(0, can)})을 넘었습니다: ${name}`);
    }
    if (ex) {
      if (ex.product_id !== pid && (ex.done_qty || ex.returned_qty)) fail(400, `처리된 수량이 있는 항목의 제품은 바꿀 수 없습니다: ${ex.product_name}`);
      if (qty < ex.done_qty) fail(400, `이미 처리된 수량(${ex.done_qty})보다 적게 줄일 수 없습니다: ${name}`);
    }
    return { id: ex ? ex.id : null, product_id: pid, product_name: name, qty, unit_price: Math.max(0, num(it.unit_price)), sort: idx,
      discount, tax_rate: taxRate, ref_item_id: refItem ? refItem.id : ex ? ex.ref_item_id || null : null };
  });
  for (const ex of existing) {
    if ((ex.done_qty || ex.returned_qty) && !out.some((i) => i.id === ex.id)) fail(400, `처리된 수량이 있는 항목은 삭제할 수 없습니다: ${ex.product_name}`);
  }
  return out;
}
function saveOrderItems(orderId, items, existing = []) {
  const keep = new Set(items.filter((i) => i.id).map((i) => i.id));
  for (const ex of existing) if (!keep.has(ex.id)) run('DELETE FROM order_items WHERE id = ?', ex.id);
  for (const i of items) {
    if (i.id) run('UPDATE order_items SET product_id = ?, product_name = ?, qty = ?, unit_price = ?, sort = ?, discount = ?, tax_rate = ?, ref_item_id = ? WHERE id = ?',
      i.product_id, i.product_name, i.qty, i.unit_price, i.sort, i.discount, i.tax_rate, i.ref_item_id, i.id);
    else run('INSERT INTO order_items (order_id, product_id, product_name, qty, unit_price, sort, discount, tax_rate, ref_item_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      orderId, i.product_id, i.product_name, i.qty, i.unit_price, i.sort, i.discount, i.tax_rate, i.ref_item_id);
  }
}
// 주문서 머리 부분 입력: 할인 방식·세금 방식·추가 비용·커스텀 필드·번호
function orderHeadInput(ctx, b, kind, o = null) {
  const disc_type = b.disc_type === undefined ? o?.disc_type || 'pct' : b.disc_type === 'amt' ? 'amt' : 'pct';
  const tax_type = b.tax_type === undefined ? o?.tax_type || 'none' : ['excl', 'incl'].includes(b.tax_type) ? b.tax_type : 'none';
  const list = (v, max) => { if (v !== undefined && !Array.isArray(v)) fail(400, '입력 형식이 올바르지 않습니다.'); if ((v || []).length > max) fail(400, `최대 ${max}개까지 넣을 수 있습니다.`); return v || []; };
  const charges = b.charges === undefined ? o?.charges || '[]' : JSON.stringify(list(b.charges, 20).map((c) => ({ name: str(c.name, 60), amount: r2(num(c.amount)) })).filter((c) => c.name || c.amount));
  if (b.charges && JSON.parse(charges).some((c) => !c.name)) fail(400, '추가 비용의 이름을 입력하세요.');
  const fields = b.fields === undefined ? o?.fields || '[]' : JSON.stringify(list(b.fields, 20).map((f) => ({ name: str(f.name, 40), value: str(f.value, 200) })).filter((f) => f.name || f.value));
  if (b.fields && JSON.parse(fields).some((f) => !f.name)) fail(400, '커스텀 필드의 이름을 입력하세요.');
  let no = b.no === undefined ? o?.no : str(b.no, 40);
  if (no && orderNoTaken(ctx.teamId, kind, no, o?.id || 0)) fail(400, `이미 쓰고 있는 번호입니다: ${no}`);
  return { disc_type, tax_type, charges, fields, no: no || null };
}
function orderPartner(ctx, v) {
  if (!v) return null;
  const p = one('SELECT id FROM partners WHERE id = ? AND team_id = ?', int(v), ctx.teamId);
  if (!p) fail(400, '거래처를 찾을 수 없습니다.');
  return p.id;
}

T('GET', '/orders', (ctx) => {
  const qs = ctx.query;
  const kind = qs.get('kind');
  if (!ORDER_KIND[kind]) fail(400, '잘못된 유형입니다.');
  const where = ['o.team_id = ?', 'o.kind = ?']; const args = [ctx.teamId, kind];
  if (qs.get('status')) { where.push('o.status = ?'); args.push(qs.get('status')); }
  if (qs.get('partner')) { where.push('o.partner_id = ?'); args.push(int(qs.get('partner'))); }
  if (qs.get('user')) { where.push('o.user_id = ?'); args.push(int(qs.get('user'))); }
  if (qs.get('ref')) { where.push('o.ref_order_id = ?'); args.push(int(qs.get('ref'))); }
  if (qs.get('from')) { where.push('o.order_date >= ?'); args.push(qs.get('from')); }
  if (qs.get('to')) { where.push('o.order_date <= ?'); args.push(qs.get('to')); }
  if (qs.get('q')) {
    const like = '%' + qs.get('q').trim() + '%';
    where.push('(o.no LIKE ? OR p.name LIKE ? OR o.memo LIKE ? OR EXISTS (SELECT 1 FROM order_items x WHERE x.order_id = o.id AND x.product_name LIKE ?))');
    args.push(like, like, like, like);
  }
  const rows = all(`SELECT o.*, p.name AS partner_name, u.name AS user_name,
      (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count,
      (SELECT COALESCE(SUM(qty), 0) FROM order_items WHERE order_id = o.id) AS total_qty,
      (SELECT COALESCE(SUM(done_qty), 0) FROM order_items WHERE order_id = o.id) AS done_qty,
      (SELECT COALESCE(SUM(returned_qty), 0) FROM order_items WHERE order_id = o.id) AS returned_qty,
      (SELECT GROUP_CONCAT(product_name, ', ') FROM (SELECT product_name FROM order_items WHERE order_id = o.id ORDER BY sort, id LIMIT 3)) AS product_names,
      r.no AS ref_order_no
    FROM orders o LEFT JOIN partners p ON p.id = o.partner_id LEFT JOIN users u ON u.id = o.user_id LEFT JOIN orders r ON r.id = o.ref_order_id
    WHERE ${where.join(' AND ')} ORDER BY o.order_date DESC, o.id DESC LIMIT 2000`, ...args);
  const byOrder = new Map();
  for (const i of all(`SELECT i.order_id, i.qty, i.unit_price, i.discount, i.tax_rate FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.team_id = ? AND o.kind = ?`, ctx.teamId, kind)) (byOrder.get(i.order_id) || byOrder.set(i.order_id, []).get(i.order_id)).push(i);
  for (const o of rows) { o.amount = orderTotals(o, byOrder.get(o.id) || []).total; o.fields = parseJSONList(o.fields); delete o.charges; }
  return rows;
});
// 거래처별 최근 단가 (가격 기준 '최근 거래 단가'): { product_id: unit_price }
T('GET', '/order-prices', (ctx) => {
  const kind = ctx.query.get('kind'), partner = int(ctx.query.get('partner'));
  if (!ORDER_KIND[kind]) fail(400, '잘못된 유형입니다.');
  const out = {};
  for (const r of all(`SELECT i.product_id, i.unit_price FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.team_id = ? AND o.kind = ? AND o.partner_id = ? AND o.status != 'canceled' ORDER BY o.order_date DESC, o.id DESC, i.id`, ctx.teamId, kind, partner)) {
    if (!(r.product_id in out)) out[r.product_id] = r.unit_price;
  }
  return out;
});
T('GET', '/orders/:id', (ctx) => getOrder(ctx.teamId, ctx.params.id));
T('POST', '/orders', (ctx) => {
  const b = ctx.body;
  if (!ORDER_KIND[b.kind]) fail(400, '잘못된 유형입니다.');
  const orderDate = b.order_date || new Date().toISOString().slice(0, 10);
  if (!isDay(orderDate)) fail(400, '주문일을 확인하세요.');
  if (b.due_date && !isDay(b.due_date)) fail(400, '예정일을 확인하세요.');
  const status = b.status === 'open' ? 'open' : 'draft';
  const partnerId = orderPartner(ctx, b.partner_id);
  const head = orderHeadInput(ctx, b, b.kind);
  const ref = b.kind === 'return' ? refSaleOrder(ctx, b.ref_order_id) : null;
  const items = orderItemsInput(ctx, b.items, [], { disc_type: head.disc_type, ref });
  return tx(() => {
    const r = run(`INSERT INTO orders (team_id, kind, no, status, partner_id, order_date, due_date, memo, user_id, disc_type, tax_type, charges, fields, ref_order_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ctx.teamId, b.kind, head.no || nextOrderNo(ctx.teamId, b.kind), status, partnerId, orderDate, b.due_date || null, str(b.memo, 2000), ctx.user.id,
      head.disc_type, head.tax_type, head.charges, head.fields, ref ? ref.id : null);
    const id = Number(r.lastInsertRowid);
    saveOrderItems(id, items);
    return getOrder(ctx.teamId, id);
  });
});
T('PUT', '/orders/:id', (ctx) => {
  const o = teamOrder(ctx.teamId, ctx.params.id);
  const b = ctx.body;
  if (o.status === 'canceled') fail(400, '취소된 주문서는 수정할 수 없습니다.');
  const orderDate = b.order_date ?? o.order_date;
  if (!isDay(orderDate)) fail(400, '주문일을 확인하세요.');
  const due = b.due_date === undefined ? o.due_date : b.due_date || null;
  if (due && !isDay(due)) fail(400, '예정일을 확인하세요.');
  const partnerId = b.partner_id === undefined ? o.partner_id : orderPartner(ctx, b.partner_id);
  const existing = all('SELECT * FROM order_items WHERE order_id = ?', o.id);
  const head = orderHeadInput(ctx, b, o.kind, o);
  const ref = o.kind === 'return' && o.ref_order_id ? refSaleOrder(ctx, o.ref_order_id) : null;
  const items = b.items ? orderItemsInput(ctx, b.items, existing, { disc_type: head.disc_type, ref }) : null;
  const status = o.status === 'draft' && b.status === 'open' ? 'open' : o.status;
  return tx(() => {
    run(`UPDATE orders SET partner_id = ?, order_date = ?, due_date = ?, memo = ?, status = ?, no = ?, disc_type = ?, tax_type = ?, charges = ?, fields = ?, updated_at = datetime('now') WHERE id = ?`,
      partnerId, orderDate, due, b.memo === undefined ? o.memo : str(b.memo, 2000), status, head.no || o.no, head.disc_type, head.tax_type, head.charges, head.fields, o.id);
    if (items) saveOrderItems(o.id, items, existing);
    refreshOrderStatus(o.id);
    return getOrder(ctx.teamId, o.id);
  });
});
// 입고/출고 처리(fulfill) 또는 반품(return): { location_id, date, memo, items: [{ item_id, qty }], allow_negative }
function orderMovement(ctx, role) {
  const o = teamOrder(ctx.teamId, ctx.params.id);
  const K = ORDER_KIND[o.kind];
  const b = ctx.body;
  if (role === 'fulfill' && !['open', 'partial'].includes(o.status)) {
    fail(400, o.status === 'draft' ? `임시 저장 상태입니다. 먼저 주문을 확정하세요.` : `${K.doneLabel}할 수 없는 상태입니다.`);
  }
  if (role === 'return' && ['draft', 'canceled'].includes(o.status)) fail(400, '반품할 수 없는 상태입니다.');
  if (role === 'return' && o.kind === 'return') fail(400, '반품서는 다시 반품할 수 없습니다.');
  const existing = new Map(all('SELECT * FROM order_items WHERE order_id = ?', o.id).map((i) => [i.id, i]));
  if ((Array.isArray(b.items) ? b.items : []).some((x) => !Number.isInteger(Number(x.qty)) || Number(x.qty) < 0)) fail(400, '수량은 0 이상의 정수로 입력하세요.');
  const picks = (Array.isArray(b.items) ? b.items : []).map((x) => ({ item: existing.get(int(x.item_id)), qty: int(x.qty) })).filter((x) => x.qty > 0);
  if (!picks.length) fail(400, '수량을 입력하세요.');
  for (const { item, qty } of picks) {
    if (!item) fail(400, '주문서에 없는 항목입니다.');
    if (!item.product_id || !one('SELECT id FROM products WHERE id = ?', item.product_id)) fail(400, `삭제된 제품입니다: ${item.product_name}`);
    const max = role === 'fulfill' ? item.qty - item.done_qty : item.done_qty - item.returned_qty;
    if (qty > max) fail(400, `${role === 'fulfill' ? `남은 ${K.doneLabel} 수량` : '반품 가능 수량'}(${Math.max(0, max)})을 초과했습니다: ${item.product_name}`);
    if (o.kind === 'return' && item.ref_item_id) {
      const ri = one('SELECT * FROM order_items WHERE id = ?', item.ref_item_id);
      if (ri && qty > ri.done_qty - ri.returned_qty) fail(400, `판매서에서 반품할 수 있는 수량(${Math.max(0, ri.done_qty - ri.returned_qty)})을 넘었습니다: ${item.product_name}`);
    }
  }
  const type = role === 'fulfill' ? K.tx : K.ret;
  const label = role === 'fulfill' ? `${K.label} ${K.doneLabel}` : `${K.label} 반품`;
  return tx(() => {
    const t = createTransaction(ctx, {
      type, location_id: b.location_id, partner_id: o.partner_id, date: b.date, allow_negative: b.allow_negative,
      memo: `${label} ${o.no}${str(b.memo, 1900) ? '\n' + str(b.memo, 1900) : ''}`,
      items: picks.map((x) => ({ product_id: x.item.product_id, qty: x.qty })),
    }, { order_id: o.id, role, items: Object.fromEntries(picks.map((x) => [x.item.product_id, x.item.id])) });
    const col = role === 'fulfill' ? 'done_qty' : 'returned_qty';
    for (const x of picks) run(`UPDATE order_items SET ${col} = ${col} + ? WHERE id = ?`, x.qty, x.item.id);
    if (o.kind === 'return') for (const x of picks) if (x.item.ref_item_id) run('UPDATE order_items SET returned_qty = returned_qty + ? WHERE id = ?', x.qty, x.item.ref_item_id);
    refreshOrderStatus(o.id);
    return { order: getOrder(ctx.teamId, o.id), transaction_id: t.id };
  });
}
T('POST', '/orders/:id/fulfill', (ctx) => orderMovement(ctx, 'fulfill'));
T('POST', '/orders/:id/return', (ctx) => orderMovement(ctx, 'return'));
// { action: confirm | cancel | close | reopen }
T('POST', '/orders/:id/status', (ctx) => {
  const o = teamOrder(ctx.teamId, ctx.params.id);
  const K = ORDER_KIND[o.kind];
  const done = one('SELECT COALESCE(SUM(done_qty), 0) AS d FROM order_items WHERE order_id = ?', o.id).d;
  const a = ctx.body.action;
  tx(() => {
    if (a === 'confirm') {
      if (o.status !== 'draft') fail(400, '임시 저장 상태에서만 확정할 수 있습니다.');
      run("UPDATE orders SET status = 'open', updated_at = datetime('now') WHERE id = ?", o.id);
      refreshOrderStatus(o.id);
    } else if (a === 'cancel') {
      if (done > 0) fail(400, `이미 ${K.doneLabel}된 수량이 있어 취소할 수 없습니다. '완료 처리'를 사용하세요.`);
      if (o.status === 'canceled') fail(400, '이미 취소된 주문서입니다.');
      run("UPDATE orders SET status = 'canceled', closed = 0, updated_at = datetime('now') WHERE id = ?", o.id);
    } else if (a === 'close') {
      if (!['open', 'partial'].includes(o.status)) fail(400, `${K.doneLabel} 대기 또는 부분 ${K.doneLabel} 상태에서만 완료 처리할 수 있습니다.`);
      run("UPDATE orders SET status = 'done', closed = 1, updated_at = datetime('now') WHERE id = ?", o.id);
    } else if (a === 'reopen') {
      if (o.status === 'canceled') run("UPDATE orders SET status = 'open', updated_at = datetime('now') WHERE id = ?", o.id);
      else if (o.closed) run("UPDATE orders SET closed = 0, status = 'open', updated_at = datetime('now') WHERE id = ?", o.id);
      else fail(400, '다시 열 수 없는 상태입니다.');
      refreshOrderStatus(o.id);
    } else fail(400, '잘못된 요청입니다.');
  });
  return getOrder(ctx.teamId, o.id);
});
T('DELETE', '/orders/:id', (ctx) => {
  requireRole(ctx, 'manager');
  const o = teamOrder(ctx.teamId, ctx.params.id);
  if (one('SELECT id FROM transactions WHERE order_id = ? LIMIT 1', o.id)) {
    fail(400, `${ORDER_KIND[o.kind].doneLabel}·반품 내역이 있는 주문서는 삭제할 수 없습니다. 히스토리에서 해당 내역을 먼저 삭제하세요.`);
  }
  if (one("SELECT id FROM orders WHERE kind = 'return' AND ref_order_id = ? LIMIT 1", o.id)) fail(400, '이 판매서와 연결된 반품서가 있어 삭제할 수 없습니다. 반품서를 먼저 삭제하세요.');
  run('DELETE FROM orders WHERE id = ?', o.id);
  return { ok: true };
});

// ---------- 재고 조사 ----------
function teamCount(teamId, id) {
  const c = one('SELECT * FROM counts WHERE id = ? AND team_id = ?', int(id), teamId);
  if (!c) fail(404, '재고 조사를 찾을 수 없습니다.');
  return c;
}
function countItemsOut(c, where = '', args = []) {
  const live = c.status === 'counting';
  const stock = live ? new Map(all('SELECT product_id, qty FROM stock WHERE location_id = ?', c.location_id).map((r) => [r.product_id, r.qty])) : null;
  return all(`SELECT ci.id, ci.product_id, ci.counted, ci.counted_at, ci.before_qty, u.name AS counted_by_name, p.name, p.sku, p.barcode
    FROM count_items ci LEFT JOIN products p ON p.id = ci.product_id LEFT JOIN users u ON u.id = ci.counted_by
    WHERE ci.count_id = ? ${where} ORDER BY p.name COLLATE NOCASE, ci.id`, c.id, ...args)
    .map((i) => ({ ...i, deleted: !i.name, expected: live ? stock.get(i.product_id) || 0 : i.before_qty }));
}
function getCount(teamId, id) {
  const c = one(`SELECT c.*, l.name AS location_name, u.name AS user_name, d.name AS done_by_name FROM counts c
    LEFT JOIN locations l ON l.id = c.location_id LEFT JOIN users u ON u.id = c.user_id LEFT JOIN users d ON d.id = c.done_by
    WHERE c.id = ? AND c.team_id = ?`, int(id), teamId);
  if (!c) fail(404, '재고 조사를 찾을 수 없습니다.');
  c.items = countItemsOut(c);
  return c;
}
T('GET', '/counts', (ctx) => all(`SELECT c.*, l.name AS location_name, u.name AS user_name,
    (SELECT COUNT(*) FROM count_items WHERE count_id = c.id) AS item_count,
    (SELECT COUNT(*) FROM count_items WHERE count_id = c.id AND counted IS NOT NULL) AS counted_count
  FROM counts c LEFT JOIN locations l ON l.id = c.location_id LEFT JOIN users u ON u.id = c.user_id
  WHERE c.team_id = ? ORDER BY c.id DESC LIMIT 500`, ctx.teamId));
T('GET', '/counts/:id', (ctx) => getCount(ctx.teamId, ctx.params.id));
T('POST', '/counts', (ctx) => {
  const b = ctx.body;
  const title = str(b.title, 100);
  if (!title) fail(400, '제목을 입력하세요.');
  if (!b.location_id) fail(400, '재고 조사를 할 위치를 선택하세요.');
  const loc = teamLocation(ctx.teamId, b.location_id);
  const scope = b.scope === 'some' ? 'some' : 'all';
  let pids;
  if (scope === 'all') pids = all('SELECT id FROM products WHERE team_id = ?', ctx.teamId).map((r) => r.id);
  else {
    if (!Array.isArray(b.product_ids) || !b.product_ids.length) fail(400, '조사할 제품을 고르세요.');
    const mine = new Set(all('SELECT id FROM products WHERE team_id = ?', ctx.teamId).map((r) => r.id));
    pids = [...new Set(b.product_ids.map(int))].filter((id) => mine.has(id));
    if (!pids.length) fail(400, '조사할 제품을 고르세요.');
  }
  if (!pids.length) fail(400, '등록된 제품이 없습니다. 제품을 먼저 추가하세요.');
  return tx(() => {
    const r = run('INSERT INTO counts (team_id, title, location_id, scope, memo, user_id) VALUES (?, ?, ?, ?, ?, ?)', ctx.teamId, title, loc.id, scope, str(b.memo, 2000), ctx.user.id);
    const id = Number(r.lastInsertRowid);
    for (const pid of pids) run('INSERT INTO count_items (count_id, product_id) VALUES (?, ?)', id, pid);
    return getCount(ctx.teamId, id);
  });
});
T('PUT', '/counts/:id', (ctx) => {
  const c = teamCount(ctx.teamId, ctx.params.id);
  const title = ctx.body.title === undefined ? c.title : str(ctx.body.title, 100);
  if (!title) fail(400, '제목을 입력하세요.');
  run('UPDATE counts SET title = ?, memo = ? WHERE id = ?', title, ctx.body.memo === undefined ? c.memo : str(ctx.body.memo, 2000), c.id);
  return getCount(ctx.teamId, c.id);
});
// 센 수량 저장: set = [{ product_id, counted(정수 또는 null=안 셈) }], add = [{ product_id, n }] (스캔: 여러 명이 동시에 세도 더해짐)
T('POST', '/counts/:id/items', (ctx) => {
  const c = teamCount(ctx.teamId, ctx.params.id);
  if (c.status !== 'counting') fail(400, c.status === 'done' ? '이미 완료된 재고 조사입니다.' : '취소된 재고 조사입니다.');
  const set = Array.isArray(ctx.body.set) ? ctx.body.set : [], add = Array.isArray(ctx.body.add) ? ctx.body.add : [];
  if (set.length + add.length > 5000) fail(400, '한 번에 너무 많이 보냈습니다.');
  const touched = new Set();
  const ensure = (pid) => {
    if (!one('SELECT id FROM products WHERE id = ? AND team_id = ?', pid, ctx.teamId)) fail(400, '존재하지 않는 제품입니다.');
    run('INSERT OR IGNORE INTO count_items (count_id, product_id) VALUES (?, ?)', c.id, pid);
  };
  tx(() => {
    for (const x of set) {
      const pid = int(x.product_id);
      if (x.counted !== null && x.counted !== '' && (!Number.isInteger(Number(x.counted)) || Number(x.counted) < 0 || Number(x.counted) > 1e9)) fail(400, '센 수량은 0 이상의 정수로 입력하세요.');
      ensure(pid);
      const v = x.counted === null || x.counted === '' ? null : int(x.counted);
      run("UPDATE count_items SET counted = ?, counted_by = ?, counted_at = CASE WHEN ? IS NULL THEN NULL ELSE datetime('now') END WHERE count_id = ? AND product_id = ?", v, v === null ? null : ctx.user.id, v, c.id, pid);
      touched.add(pid);
    }
    for (const x of add) {
      const pid = int(x.product_id), n = int(x.n || 1);
      if (n < -1e6 || n > 1e6) fail(400, '수량을 확인하세요.');
      ensure(pid);
      run("UPDATE count_items SET counted = MAX(0, COALESCE(counted, 0) + ?), counted_by = ?, counted_at = datetime('now') WHERE count_id = ? AND product_id = ?", n, ctx.user.id, c.id, pid);
      touched.add(pid);
    }
  });
  const ids = [...touched];
  return { items: ids.length ? countItemsOut(c, `AND ci.product_id IN (${ids.map(() => '?').join(',')})`, ids) : [] };
});
// 완료: 센 수량과 지금 재고가 다른 제품을 '조정' 1건으로 반영. uncounted: keep(그대로) | zero(0개로)
T('POST', '/counts/:id/complete', (ctx) => {
  const c = teamCount(ctx.teamId, ctx.params.id);
  if (c.status !== 'counting') fail(400, '진행 중인 재고 조사만 완료할 수 있습니다.');
  const zero = ctx.body.uncounted === 'zero';
  if (!one('SELECT id FROM locations WHERE id = ? AND team_id = ?', c.location_id, ctx.teamId)) fail(400, '조사하던 위치가 삭제되어 반영할 수 없습니다.');
  return tx(() => {
    const items = all('SELECT ci.* FROM count_items ci JOIN products p ON p.id = ci.product_id WHERE ci.count_id = ?', c.id);
    const adj = [];
    for (const i of items) {
      const before = getQty(i.product_id, c.location_id);
      const target = i.counted ?? (zero ? 0 : null);
      if (zero && i.counted === null) run("UPDATE count_items SET counted = 0, counted_at = datetime('now') WHERE id = ?", i.id);
      run('UPDATE count_items SET before_qty = ? WHERE id = ?', before, i.id);
      if (target !== null && target !== before) adj.push({ product_id: i.product_id, qty: target });
    }
    let txId = null;
    if (adj.length) txId = createTransaction(ctx, { type: 'adjust', location_id: c.location_id, memo: `재고 조사: ${c.title}`, items: adj, allow_negative: true }).id;
    run("UPDATE counts SET status = 'done', tx_id = ?, done_at = datetime('now'), done_by = ? WHERE id = ?", txId, ctx.user.id, c.id);
    return getCount(ctx.teamId, c.id);
  });
});
T('POST', '/counts/:id/status', (ctx) => {
  const c = teamCount(ctx.teamId, ctx.params.id);
  const a = ctx.body.action;
  if (c.user_id !== ctx.user.id && ROLE_RANK[ctx.role] < ROLE_RANK.manager) fail(403, '다른 사람이 시작한 재고 조사는 관리자만 취소하거나 다시 열 수 있습니다.');
  if (a === 'cancel') { if (c.status !== 'counting') fail(400, '진행 중인 재고 조사만 취소할 수 있습니다.'); run("UPDATE counts SET status = 'canceled' WHERE id = ?", c.id); }
  else if (a === 'reopen') { if (c.status !== 'canceled') fail(400, '취소된 재고 조사만 다시 열 수 있습니다.'); run("UPDATE counts SET status = 'counting' WHERE id = ?", c.id); }
  else fail(400, '잘못된 요청입니다.');
  return getCount(ctx.teamId, c.id);
});
T('DELETE', '/counts/:id', (ctx) => { requireRole(ctx, 'manager'); const c = teamCount(ctx.teamId, ctx.params.id); run('DELETE FROM counts WHERE id = ?', c.id); return { ok: true }; });

// 매출 분석: 판매서에서 출고(+)/반품(-)된 수량 × 판매 단가, 원가는 제품 구매가 기준
T('GET', '/reports/sales', (ctx) => {
  const from = new Date(ctx.query.get('from')), to = new Date(ctx.query.get('to'));
  if (isNaN(from) || isNaN(to) || to < from) fail(400, '기간을 확인하세요.');
  const rows = all(`SELECT o.kind, t.order_role AS role, t.date, t.partner_id, pa.name AS partner_name, i.product_id, i.product_name, i.qty,
      oi.unit_price, oi.qty AS oqty, oi.discount, oi.tax_rate, o.disc_type, o.tax_type, pr.cost, pr.sku
    FROM tx_items i JOIN transactions t ON t.id = i.tx_id JOIN orders o ON o.id = t.order_id
    LEFT JOIN order_items oi ON oi.id = i.order_item_id LEFT JOIN products pr ON pr.id = i.product_id
    LEFT JOIN partners pa ON pa.id = t.partner_id
    WHERE t.team_id = ? AND t.date >= ? AND t.date <= ?`, ctx.teamId, from.toISOString(), to.toISOString());
  const total = { sales: 0, returns: 0, net: 0, cost: 0, profit: 0, qty: 0, purchase: 0, purchase_qty: 0 };
  const byProduct = {}, byPartner = {}, daily = {};
  for (const r of rows) {
    // 한 개당 공급가(할인 뺌, 세금 뺌)
    const price = r.oqty ? lineCalc({ qty: r.oqty, unit_price: r.unit_price || 0, discount: r.discount, tax_rate: r.tax_rate }, r).supply / r.oqty : r.unit_price || 0;
    if (r.kind === 'purchase') {
      const s = r.role === 'return' ? -1 : 1;
      total.purchase += s * r.qty * price; total.purchase_qty += s * r.qty;
      continue;
    }
    const s = r.role === 'return' || r.kind === 'return' ? -1 : 1;
    const amt = s * r.qty * price, cost = s * r.qty * (r.cost || 0);
    if (s > 0) total.sales += amt; else total.returns -= amt;
    total.net += amt; total.cost += cost; total.qty += s * r.qty;
    const p = (byProduct[r.product_id ?? r.product_name] ||= { product_id: r.product_id, name: r.product_name, sku: r.sku || '', qty: 0, returned: 0, net: 0, cost: 0 });
    if (s > 0) p.qty += r.qty; else p.returned += r.qty;
    p.net += amt; p.cost += cost;
    const c = (byPartner[r.partner_id || 0] ||= { partner_id: r.partner_id, name: r.partner_name || '(거래처 없음)', qty: 0, net: 0, cost: 0 });
    c.qty += s * r.qty; c.net += amt; c.cost += cost;
    const d = r.date.slice(0, 10);
    daily[d] = (daily[d] || 0) + amt;
  }
  total.profit = total.net - total.cost;
  const fin = (x) => ({ ...x, profit: x.net - x.cost });
  return { total, products: Object.values(byProduct).map(fin).sort((a, b) => b.net - a.net),
    partners: Object.values(byPartner).map(fin).sort((a, b) => b.net - a.net), daily };
});

// reports: 과거 수량 조회 / 입출고 요약
function qtyAt(teamId, iso) {
  const map = {};
  for (const p of listProducts(teamId)) map[p.id] = { ...p.stock };
  const rows = all(`SELECT i.product_id, i.qty, i.delta, t.type, t.location_id, t.to_location_id
    FROM tx_items i JOIN transactions t ON t.id = i.tx_id WHERE t.team_id = ? AND t.date > ?`, teamId, iso);
  for (const r of rows) {
    const m = map[r.product_id]; if (!m) continue;
    m[r.location_id] = (m[r.location_id] || 0) - r.delta;
    if (r.type === 'move') m[r.to_location_id] = (m[r.to_location_id] || 0) - r.qty;
  }
  return map;
}
const sumQty = (m, loc) => (loc ? m[loc] || 0 : Object.values(m).reduce((a, b) => a + b, 0));
T('GET', '/reports/past', (ctx) => {
  const d = new Date(ctx.query.get('date') || Date.now());
  if (isNaN(d)) fail(400, '날짜가 올바르지 않습니다.');
  const map = qtyAt(ctx.teamId, d.toISOString());
  return listProducts(ctx.teamId).map((p) => ({ id: p.id, name: p.name, sku: p.sku, barcode: p.barcode, stock: map[p.id] || {} }));
});
T('GET', '/reports/summary', (ctx) => {
  const from = new Date(ctx.query.get('from')), to = new Date(ctx.query.get('to'));
  if (isNaN(from) || isNaN(to)) fail(400, '기간을 확인하세요.');
  const loc = int(ctx.query.get('location')) || null;
  const start = qtyAt(ctx.teamId, from.toISOString()), end = qtyAt(ctx.teamId, to.toISOString());
  const rows = all(`SELECT i.product_id, i.qty, i.delta, t.type, t.location_id, t.to_location_id
    FROM tx_items i JOIN transactions t ON t.id = i.tx_id WHERE t.team_id = ? AND t.date > ? AND t.date <= ?`,
    ctx.teamId, from.toISOString(), to.toISOString());
  const agg = {};
  for (const r of rows) {
    const a = (agg[r.product_id] ||= { in: 0, out: 0, adjust: 0, move_in: 0, move_out: 0 });
    const here = !loc || r.location_id === loc;
    if (r.type === 'in' && here) a.in += r.qty;
    if (r.type === 'out' && here) a.out += r.qty;
    if (r.type === 'adjust' && here) a.adjust += r.delta;
    if (r.type === 'move') { if (here) a.move_out += r.qty; if (!loc || r.to_location_id === loc) a.move_in += r.qty; }
  }
  return listProducts(ctx.teamId).map((p) => ({
    id: p.id, name: p.name, sku: p.sku, start: sumQty(start[p.id] || {}, loc), end: sumQty(end[p.id] || {}, loc),
    ...(agg[p.id] || { in: 0, out: 0, adjust: 0, move_in: 0, move_out: 0 }),
  }));
});

// 재고 분석: 기간 중 평균 재고량(일말 기준), 회전율, 예상 소진일수, 입출고 합계/일평균
T('GET', '/reports/analysis', (ctx) => {
  const from = new Date(ctx.query.get('from')), to = new Date(ctx.query.get('to'));
  if (isNaN(from) || isNaN(to) || to < from) fail(400, '기간을 확인하세요.');
  const locs = (ctx.query.get('locations') || '').split(',').map(int).filter(Boolean);
  const inLoc = (id) => !locs.length || locs.includes(id);
  const products = listProducts(ctx.teamId);
  const start = qtyAt(ctx.teamId, from.toISOString());
  const sum = (m) => Object.entries(m || {}).reduce((a, [l, q]) => a + (inLoc(+l) ? q : 0), 0);
  const rows = all(`SELECT i.product_id, i.qty, i.delta, t.type, t.location_id, t.to_location_id, t.date
    FROM tx_items i JOIN transactions t ON t.id = i.tx_id WHERE t.team_id = ? AND t.date > ? AND t.date <= ? ORDER BY t.date`,
    ctx.teamId, from.toISOString(), to.toISOString());
  const days = Math.max(1, Math.ceil((to - from) / 864e5));
  const byProduct = new Map();
  for (const r of rows) { if (!byProduct.has(r.product_id)) byProduct.set(r.product_id, []); byProduct.get(r.product_id).push(r); }
  return { days, rows: products.map((p) => {
    let qty = sum(start[p.id]); let inQ = 0, outQ = 0, acc = 0, idx = 0;
    const evs = byProduct.get(p.id) || [];
    for (let d = 1; d <= days; d++) {
      const dayEnd = new Date(Math.min(from.getTime() + d * 864e5, to.getTime())).toISOString();
      while (idx < evs.length && evs[idx].date <= dayEnd) {
        const r = evs[idx++];
        const here = inLoc(r.location_id);
        if (here) qty += r.delta;
        if (r.type === 'move' && inLoc(r.to_location_id)) qty += r.qty;
        if (r.type === 'in' && here) inQ += r.qty;
        if (r.type === 'out' && here) outQ += r.qty;
      }
      acc += qty;
    }
    const current = locs.length ? locs.reduce((a, l) => a + (p.stock[l] || 0), 0) : p.total;
    const avg = acc / days, dailyOut = outQ / days;
    return { id: p.id, name: p.name, sku: p.sku, image: p.image, cost: p.cost, price: p.price, brand: p.brand, category: p.category, attrs: p.attrs,
      current, avg: Math.round(avg * 100) / 100, turnover: avg > 0 ? Math.round((outQ / avg) * 100) / 100 : null,
      days_left: dailyOut > 0 ? Math.round((current / dailyOut) * 10) / 10 : null,
      in: inQ, out: outQ, daily_in: Math.round((inQ / days) * 100) / 100, daily_out: Math.round(dailyOut * 100) / 100 };
  }) };
});

// analytics
T('GET', '/analytics', (ctx) => {
  const days = Math.min(Math.max(int(ctx.query.get('days')) || 30, 7), 365);
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const products = listProducts(ctx.teamId);
  const daily = all(`SELECT substr(t.date, 1, 10) AS day, t.type, SUM(i.qty) AS qty
    FROM transactions t JOIN tx_items i ON i.tx_id = t.id
    WHERE t.team_id = ? AND t.date >= ? AND t.type IN ('in', 'out') GROUP BY day, t.type ORDER BY day`, ctx.teamId, since);
  const topOut = all(`SELECT i.product_id, i.product_name AS name, SUM(i.qty) AS qty
    FROM transactions t JOIN tx_items i ON i.tx_id = t.id
    WHERE t.team_id = ? AND t.date >= ? AND t.type = 'out' GROUP BY i.product_id ORDER BY qty DESC LIMIT 10`, ctx.teamId, since);
  const counts = all(`SELECT type, COUNT(*) AS c FROM transactions WHERE team_id = ? AND date >= ? GROUP BY type`, ctx.teamId, since);
  return {
    days,
    product_count: products.length,
    total_qty: products.reduce((a, p) => a + p.total, 0),
    stock_value: products.reduce((a, p) => a + p.total * p.cost, 0),
    low_stock: products.filter((p) => p.safety_stock > 0 && p.total < p.safety_stock)
      .map((p) => ({ id: p.id, name: p.name, sku: p.sku, total: p.total, safety_stock: p.safety_stock })),
    daily, top_out: topOut,
    counts: Object.fromEntries(counts.map((c) => [c.type, c.c])),
  };
});

// ---------- server ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

// 압축해 둔 정적 파일 (파일이 바뀌면 다시 압축)
const gzCache = new Map();
const wantsGzip = (req) => /\bgzip\b/.test(req.headers['accept-encoding'] || '');
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest', '.txt']);
function serveStatic(req, res, pathname) {
  let file = path.normalize(path.join(PUBLIC, decodeURIComponent(pathname)));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
  const st = fs.statSync(file), ext = path.extname(file);
  // 파일이 그대로면 '304 바뀐 것 없음'만 보냄 (다시 받지 않음)
  const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  // 글꼴 파일은 바뀌지 않으므로 오래 캐시, 나머지는 매번 확인
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache', ETag: etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  if (COMPRESSIBLE.has(ext) && wantsGzip(req)) {
    let c = gzCache.get(file);
    if (!c || c.etag !== etag) { c = { etag, body: zlib.gzipSync(fs.readFileSync(file), { level: 9 }) }; gzCache.set(file, c); }
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': c.body.length });
    return res.end(c.body);
  }
  res.writeHead(200, { ...headers, 'Content-Length': st.size });
  fs.createReadStream(file).pipe(res);
}
// 제품 사진: 주소가 내용 해시라서 바뀌지 않음 → 1년 캐시. 해시(128비트)를 모르면 찾을 수 없음.
function serveImage(req, res, hash, small = false) {
  const row = one('SELECT image, thumb FROM products WHERE image_hash = ? AND image != \'\' LIMIT 1', hash);
  const m = /^data:(image\/(?:png|jpe?g|webp|gif));base64,(.+)$/.exec((small && row?.thumb) || row?.image || '');
  if (!m) { res.writeHead(404, { 'Cache-Control': 'no-store' }); return res.end(); }
  const body = Buffer.from(m[2], 'base64');
  // 작은 사진이 아직 없으면 원본을 주되 오래 저장하지 않게 (나중에 작은 사진으로 바뀜)
  const cache = small && !row.thumb ? 'no-cache' : 'public, max-age=31536000, immutable';
  res.writeHead(200, { 'Content-Type': m[1], 'Content-Length': body.length, 'Cache-Control': cache, ETag: `"${hash}${small ? '-t' + (row.thumb ? '' : '0') : ''}"` });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 20e6) { reject(new HttpError(413, '요청이 너무 큽니다.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, '잘못된 JSON')); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const im = /^\/img\/([0-9a-f]{32})(\/t)?$/.exec(url.pathname);
  if (im) return serveImage(req, res, im[1], !!im[2]);
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url.pathname);
  const send = (status, data) => {
    const json = Buffer.from(JSON.stringify(data));
    if (json.length > 1024 && wantsGzip(req)) {
      const gz = zlib.gzipSync(json, { level: 6 });
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', 'Content-Length': gz.length, Vary: 'Accept-Encoding' });
      return res.end(gz);
    }
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': json.length });
    res.end(json);
  };
  try {
    let match = null, r;
    for (r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (m) { match = m; break; }
    }
    if (!match) fail(404, 'Not found');
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
    const ctx = { req, params, query: url.searchParams, body: ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : {} };
    if (!r.public) {
      ctx.user = authUser(req);
      if (!ctx.user) fail(401, '로그인이 필요합니다.');
    }
    if (r.team) {
      ctx.teamId = int(params.tid);
      const m = membership(ctx.teamId, ctx.user.id);
      if (!m) fail(403, '이 팀에 접근할 권한이 없습니다.');
      ctx.role = m.role;
    }
    send(200, (await r.handler(ctx)) ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.message });
    console.error(e);
    send(500, { error: '서버 오류가 발생했습니다.' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`StockBox running → http://localhost:${PORT}`));
}
module.exports = { server, db, hashPw, createTransaction, insertProduct, createResetToken };
