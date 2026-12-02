/* StockBox client — vanilla JS SPA */
'use strict';

// ---------------- utilities ----------------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const teamSet = () => (typeof S !== 'undefined' && S.team && S.team.settings) || {};
function won(n) {
  const st = teamSet(), cur = (typeof CURRENCIES !== 'undefined' && CURRENCIES[st.currency]) || ['₩', 0];
  const dec = st.decimals && st.decimals !== 'auto' ? +st.decimals : cur[1];
  return cur[0] + (Number(n) || 0).toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
const fmtNum = (n) => (Number(n) || 0).toLocaleString('ko-KR');
const negCls = (n) => ((Number(n) || 0) < 0 ? 'qty-neg' : '');
const pad = (n) => String(n).padStart(2, '0');
// 팀 시간대 기준 날짜/시각 표시
const _dtf = {};
function tzParts(iso) {
  const tz = teamSet().timezone;
  const d = new Date(iso);
  if (!tz) return { y: d.getFullYear(), m: pad(d.getMonth() + 1), d: pad(d.getDate()), h: pad(d.getHours()), mi: pad(d.getMinutes()) };
  const f = (_dtf[tz] ||= new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const o = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute };
}
const fmtDate = (iso) => { const p = tzParts(iso); return `${p.y}-${p.m}-${p.d}`; };
const fmtTime = (iso) => { const p = tzParts(iso); return `${p.h}:${p.mi}`; };
const fmtDT = (iso) => `${fmtDate(iso)} ${fmtTime(iso)}`;
const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const ICON_PATHS = {
  list: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M9 4v5"/>',
  in: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  out: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  move: '<path d="M3 12h3M9 12h2M14 12h7M17 8l4 4-4 4"/>',
  adjust: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
  history: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 15v-3M12 15V9M16 15v-5"/>',
  barcode: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M7 9v6M10 9v6M13 9v6M16 9v6"/>',
  chart: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-7"/>',
  data: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  caret: '<path d="M6 9l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M11 9v6M14 9v6M17 9v6"/>',
  excel: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9l6 6M15 9l-6 6"/>',
  export: '<path d="M12 14V4M8 8l4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
  batch: '<path d="M4 7h10M4 12h10M4 17h6M17 14v6M14 17h6"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  updown: '<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
  sort: '<path d="M7 4v16M3 16l4 4 4-4M17 4v16"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  addon: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13.5v6M13.5 16.5h6"/>',
  cart: '<path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  home: '<path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 3.8 2.8 20h18.4L12 3.8z"/><path d="M12 10v4.4M12 17.4v.1"/>',
  minus: '<path d="M5 12h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  partner: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICON_PATHS[n] || ''}</svg>`;
const BRAND_MARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/></svg>';
const teamInitial = (name) => esc((name || '?').trim().charAt(0).toUpperCase());

const TYPE = {
  in: { label: '입고', color: 'var(--in)', icon: 'in' },
  out: { label: '출고', color: 'var(--out)', icon: 'out' },
  move: { label: '이동', color: 'var(--move)', icon: 'move' },
  adjust: { label: '조정', color: 'var(--adjust)', icon: 'adjust' },
};
const ROLE_LABEL = { owner: '소유자', manager: '관리자', member: '멤버' };
const ROLE_RANK = { member: 1, manager: 2, owner: 3 };

// ---------------- API ----------------
const store = {
  get token() { return localStorage.getItem('sb_token'); },
  set token(v) { v ? localStorage.setItem('sb_token', v) : localStorage.removeItem('sb_token'); },
};
async function api(method, path, body) {
  // 20초 안에 답이 없으면 멈추고 알려줌 (휴대폰 데이터가 약할 때 무한 대기 방지)
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch('/api' + path, {
      method, signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(store.token ? { Authorization: 'Bearer ' + store.token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? '서버 응답이 너무 늦습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요. (입력한 내용은 그대로 있습니다)'
      : navigator.onLine === false ? '인터넷에 연결되어 있지 않습니다. 연결한 뒤 다시 시도하세요. (입력한 내용은 그대로 있습니다)'
      : '서버에 연결할 수 없습니다. 서버가 켜져 있는지, 인터넷 연결을 확인한 뒤 다시 시도하세요.');
  } finally { clearTimeout(timer); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/')) { store.token = null; S.me = null; go('/login'); throw new Error(data.error || '로그인이 만료되었습니다. 다시 로그인하세요.'); }
  if (!res.ok) {
    if (data.error) throw new Error(data.error);
    throw new Error(res.status === 403 ? '이 작업을 할 권한이 없습니다. 팀 관리자에게 문의하세요.'
      : res.status === 404 ? '찾는 항목이 없습니다. 다른 사람이 지웠을 수 있습니다. 새로고침해 보세요.'
      : res.status === 429 ? '요청이 너무 많습니다. 잠시 후 다시 시도하세요.'
      : res.status >= 500 ? `서버에서 오류가 났습니다 (${res.status}). 잠시 후 다시 시도하세요.` : '요청을 처리하지 못했습니다.');
  }
  return data;
}
const tapi = (method, path, body) => api(method, `/t/${S.teamId}${path}`, body);

// ---------------- state ----------------
const S = {
  me: null, teamId: null, team: null,
  products: [], locations: [], partners: [], members: [], scanStack: [],
  drafts: {}, // tx drafts per type
  hist: { period: 'all', order: 'desc', type: '', location: '', user: '', partner: '', selected: null, showFilters: false },
  invLoc: '', invQuery: '', prodQuery: '', prodSort: { key: 'name', dir: 1 }, prodSel: new Set(),
  cols: JSON.parse(localStorage.getItem('sb_cols') || 'null') || { image: 1, sku: 1, barcode: 1, cost: 1, price: 1, brand: 1, category: 1, safety: 0 },
  openGroups: new Set(JSON.parse(localStorage.getItem('sb_nav_open') || '[]')),
  collapsed: localStorage.getItem('sb_collapsed') === '1',
};
const can = (min) => S.team && ROLE_RANK[S.team.role] >= ROLE_RANK[min];

async function loadMe() { S.me = await api('GET', '/me'); return S.me; }
async function loadTeamData(force) {
  if (!force && S._loadedTeam === S.teamId) return;
  const [team, products, locations, partners, mem, attributes] = await Promise.all([
    tapi('GET', ''), tapi('GET', '/products'), tapi('GET', '/locations'), tapi('GET', '/partners'), tapi('GET', '/members'), tapi('GET', '/attributes'),
  ]);
  Object.assign(S, { team, products, locations, partners, attributes, members: mem.members, invitesPending: mem.invites, _loadedTeam: S.teamId });
}
async function refreshProducts() { S.products = await tapi('GET', '/products'); }
async function refreshLocations() { S.locations = await tapi('GET', '/locations'); }

// ---------------- toast / modal / menu ----------------
function toast(msg, err) {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  if ([...box.children].some((x) => x.textContent === msg)) return; // 같은 알림이 떠 있으면 또 띄우지 않음
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2600);
}
const errToast = (e) => toast(e.message || String(e), true);
// 버튼 동작 등에서 놓친 오류도 조용히 묻히지 않게 알림으로 보여줌
window.addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r && r.message) { errToast(r); e.preventDefault(); } });

// 휴대폰 뒤로가기: 열린 창(팝업·서랍·선택 화면)을 먼저 닫는다. 창마다 방문 기록을 하나 쌓고, 버튼으로 닫으면 그 기록을 지운다.
const Layers = { stack: [], pendingBacks: 0, queued: [], pendingGo: null };
function openLayer(onBack) {
  const L = { onBack, alive: true };
  const push = () => { if (!L.alive) return; history.pushState({ sbLayer: 1 }, ''); Layers.stack.push(L); };
  if (Layers.pendingBacks) Layers.queued.push(push); else push();
  L.done = () => { // 화면의 버튼으로 닫았을 때
    if (!L.alive) return; L.alive = false;
    const i = Layers.stack.indexOf(L); if (i < 0) return;
    Layers.stack.splice(i, 1);
    if (i === Layers.stack.length) { Layers.pendingBacks++; history.back(); }
  };
  L.drop = () => { L.alive = false; const i = Layers.stack.indexOf(L); if (i >= 0) Layers.stack.splice(i, 1); }; // 다른 화면으로 이동하며 닫힐 때
  return L;
}
window.addEventListener('popstate', () => {
  if (Layers.pendingBacks > 0) {
    if (--Layers.pendingBacks === 0) {
      Layers.queued.splice(0).forEach((f) => f());
      if (Layers.pendingGo) { const g = Layers.pendingGo; Layers.pendingGo = null; go(g); }
    }
    return;
  }
  const L = Layers.stack.pop();
  if (L) { L.alive = false; L.onBack(); }
});
function modal({ title, body, foot = '', wide = false, drawer = false, onMount, onClose }) {
  const ov = document.createElement('div');
  ov.className = 'overlay' + (drawer ? ' drawer-overlay' : '');
  ov.innerHTML = `<div class="${drawer ? 'drawer' : 'modal' + (wide ? ' wide' : '')}" role="dialog" aria-modal="true" aria-label="${esc(String(title).replace(/<[^>]*>/g, ''))}">
    <div class="modal-head"><h2>${title}</h2><button class="btn btn-ghost btn-icon" data-close aria-label="닫기">${icon('x')}</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
  const opener = document.activeElement;
  let shut = false;
  const finish = () => { ov.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); opener?.focus?.(); };
  const layer = openLayer(() => { if (shut) return; shut = true; finish(); });
  const close = () => { if (shut) return; shut = true; finish(); layer.done(); };
  const onKey = (e) => { if (e.key === 'Escape' && [...document.querySelectorAll('.overlay')].pop() === ov) { e.stopImmediatePropagation(); close(); } };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  ov.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(ov);
  const m = ov.firstElementChild;
  m.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = [...m.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  onMount && onMount(m, close);
  if (!m.contains(document.activeElement)) (m.querySelector('[data-autofocus]') || m.querySelector('.modal-body input, .modal-body select, .modal-body textarea') || m.querySelector('[data-ok], .modal-foot .btn-primary') || m.querySelector('[data-close]'))?.focus();
  return { el: m, close };
}
// 입력칸 아래에 오류를 보여주고 그 칸으로 이동 (토스트만으로는 어느 칸인지 모름)
function fieldError(input, msg) {
  if (!input) return toast(msg, true);
  const host = input.closest('.pf-row, .field') || input.parentElement;
  let e = host.querySelector(':scope > .field-err.inline');
  if (!e) { e = document.createElement('div'); e.className = 'field-err inline'; e.setAttribute('role', 'alert'); host.appendChild(e); }
  e.textContent = msg;
  input.classList.add('is-bad'); input.setAttribute('aria-invalid', 'true');
  input.scrollIntoView({ block: 'center', behavior: 'smooth' }); input.focus({ preventScroll: true });
  input.addEventListener('input', () => { input.classList.remove('is-bad'); input.removeAttribute('aria-invalid'); e.remove(); }, { once: true });
}
// 닫기 버튼 이름: 확인 버튼에 '취소'가 들어가면 [취소][취소하기]처럼 헷갈리니 '닫기'로
function confirmBox(msg, { ok = '확인', danger = false, title = '확인', cancel = /취소/.test(ok) ? '닫기' : '취소' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    modal({
      title, body: `<p style="margin:0;line-height:1.6">${msg}</p>`,
      foot: `<button class="btn" data-close ${danger ? 'data-autofocus' : ''}>${cancel}</button><button class="btn ${danger ? 'btn-danger-fill' : 'btn-primary'}" data-ok>${ok}</button>`,
      onMount: (m, close) => { $('[data-ok]', m).onclick = () => { done = true; close(); resolve(true); }; },
      onClose: () => { if (!done) resolve(false); },
    });
  });
}
function popMenu(anchor, items, { up = false } = {}) {
  closeMenus();
  const m = document.createElement('div');
  m.className = 'menu';
  m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : it.head ? `<div class="m-head">${esc(it.head)}</div>` :
    `<button type="button" role="menuitem" class="m-item ${it.active ? 'active' : ''} ${it.danger ? 'btn-danger' : ''}" data-i="${i}">${it.icon ? icon(it.icon) : ''}${esc(it.label)}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  const w = m.offsetWidth;
  let left = r.left + window.scrollX;
  if (left + w > window.innerWidth - 8) left = r.right + window.scrollX - w;
  m.style.left = Math.max(8, left) + 'px';
  m.style.top = (up ? r.top + window.scrollY - m.offsetHeight - 6 : r.bottom + window.scrollY + 6) + 'px';
  if (up) m.style.position = 'absolute';
  m.addEventListener('click', (e) => {
    const el = e.target.closest('[data-i]');
    if (el) { closeMenus(); items[+el.dataset.i].onClick(); }
  });
  const btns = $$('.m-item', m);
  m.addEventListener('keydown', (e) => {
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeMenus(); anchor.focus?.(); }
    else if (e.key === 'Tab') closeMenus();
  });
  if (anchor.matches?.(':focus-visible') || document.activeElement === anchor) (btns.find((b) => b.classList.contains('active')) || btns[0])?.focus();
  setTimeout(() => document.addEventListener('click', closeMenus, { once: true }), 0);
}
function closeMenus() { $$('.menu').forEach((m) => m.remove()); }

// ---------------- spreadsheet import/export ----------------
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim()));
  const [head, ...body] = nonEmpty;
  if (!head) return [];
  const keys = head.map((h) => h.replace(/^﻿/, '').trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}
async function readSheet(file) {
  if (/\.csv$/i.test(file.name)) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('\uFFFD')) text = new TextDecoder('euc-kr').decode(buf);
    return parseCSV(text);
  }
  if (/\.xls$/i.test(file.name)) throw new Error('예전 엑셀 형식(.xls)은 지원하지 않습니다. 엑셀에서 "다른 이름으로 저장 → .xlsx"로 저장한 뒤 가져오세요.');
  return window.SimpleXlsx.readXlsx(await file.arrayBuffer());
}
async function exportSheet(name, rows) {
  if (!rows.length) return toast('내보낼 데이터가 없습니다.', true);
  try { window.SimpleXlsx.writeXlsx(rows, `${name}_${fmtDate(new Date())}.xlsx`, name.split('_')[0]); }
  catch (e) { errToast(e); }
}
function pickFile(accept = '.xlsx,.csv') {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => resolve(inp.files[0]);
    inp.click();
  });
}
const pickVal = (row, ...keys) => {
  for (const k of keys) {
    const hit = Object.keys(row).find((rk) => rk.trim().toLowerCase() === k.toLowerCase());
    if (hit !== undefined && String(row[hit]).trim() !== '') return String(row[hit]).trim();
  }
  return '';
};

// ---------------- barcode (Code 128) ----------------
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232 2331112').split(' ');
function barcodeSVG(text, { height = 50, showText = true } = {}) {
  text = String(text || '');
  if (!text) return '';
  let codes;
  if (/^\d+$/.test(text) && text.length % 2 === 0 && text.length >= 4) {
    codes = [105]; for (let i = 0; i < text.length; i += 2) codes.push(+text.slice(i, i + 2));
  } else {
    codes = [104]; for (const ch of text) { const c = ch.charCodeAt(0) - 32; codes.push(c >= 0 && c < 95 ? c : 0); }
  }
  codes.push(codes.reduce((s, c, i) => s + c * (i || 1), 0) % 103, 106);
  let x = 10, bars = '';
  for (const c of codes) {
    const p = C128[c];
    for (let i = 0; i < p.length; i++) { const w = +p[i]; if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="${height}"/>`; x += w; }
  }
  const W = x + 10, H = height + (showText ? 14 : 0);
  return `<svg class="barcode-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${bars}</g>` +
    (showText ? `<text x="${W / 2}" y="${H - 1}" font-size="11" text-anchor="middle" font-family="monospace">${esc(text)}</text>` : '') + '</svg>';
}

// ---------------- router ----------------
const view = () => $('#app');
function go(path) {
  if (Layers.pendingBacks) { Layers.pendingGo = path; return; } // 창을 닫는 뒤로가기가 끝난 뒤에 이동
  if (location.hash !== '#' + path) location.hash = path; else render();
}
// 방문 기록을 남기지 않고 이동 (로그인 직후: 뒤로가기로 로그인 화면이 다시 나오지 않게)
function goReplace(path) { if (location.hash !== '#' + path) location.replace('#' + path); else render(); }
window.addEventListener('hashchange', () => render());

async function render() {
  closeMenus();
  $$('.overlay').forEach((o) => o.remove());
  Layers.stack.splice(0).forEach((L) => { L.alive = false; });
  S.scanStack = []; S.scanPage = null;
  const path = location.hash.slice(1) || '/';
  if (S.curPath !== path) { S.prevPath = S.curPath; S.curPath = path; }
  try {
    const rm = /^\/reset\/([\w-]+)/.exec(path);
    if (rm) return renderReset(rm[1]);
    const jm = /^\/join\/([\w-]+)/.exec(path);
    if (jm) localStorage.setItem('sb_join', jm[1]);
    if (!store.token) {
      if (path === '/signup') return renderAuth('signup');
      return renderAuth('login');
    }
    if (!S.me) await loadMe();
    if (localStorage.getItem('sb_join')) return renderJoin(localStorage.getItem('sb_join'));
    if (path === '/login' || path === '/signup' || path === '/' || path === '/teams') return renderTeams();
    if (path === '/account') return renderAccountPage();
    const m = /^\/t\/(\d+)\/?([\w-]*)\/?([\w-]*)/.exec(path);
    if (!m) return go('/teams');
    const tid = +m[1];
    if (S.teamId !== tid) { S.teamId = tid; S._loadedTeam = null; S.drafts = {}; S.hist.selected = null; }
    await loadTeamData();
    localStorage.setItem('sb_last_team', tid);
    renderShell(m[2] || startPage(), m[3] || '');
  } catch (e) {
    if (String(e.message).includes('권한')) { toast(e.message, true); S.teamId = null; return go('/teams'); }
    errToast(e);
  }
}

// ---------------- auth ----------------
function renderAuth(mode) {
  const signup = mode === 'signup';
  view().innerHTML = `<div class="auth-wrap"><form class="auth-card" novalidate>
    <div class="brand"><div class="brand-logo">${BRAND_MARK}</div>StockBox</div>
    <h1>${signup ? '회원가입' : '로그인'}</h1>
    <p class="sub">${signup ? '이메일로 가입하고 팀과 함께 재고를 관리하세요.' : '이메일과 비밀번호로 로그인하세요.'}</p>
    ${signup ? '<div class="field"><label>이름</label><input class="input" name="name" autocomplete="name" placeholder="홍길동"></div>' : ''}
    <div class="field"><label>이메일</label><input class="input" name="email" type="email" autocomplete="email" placeholder="name@company.com"></div>
    <div class="field"><label>비밀번호</label><input class="input" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="${signup ? '6자 이상' : ''}"></div>
    <div class="error-msg" role="alert"></div>
    <button class="btn btn-primary btn-lg btn-block">${signup ? '가입하기' : '로그인'}</button>
    ${signup ? '' : '<div class="auth-forgot"><button type="button" class="link" id="forgot">비밀번호를 잊으셨나요?</button></div>'}
    <div class="auth-foot">${signup ? '이미 계정이 있나요? <a class="link" href="#/login">로그인</a>' : '계정이 없나요? <a class="link" href="#/signup">회원가입</a>'}</div>
  </form></div>`;
  const f = $('form', view());
  $('#forgot', f)?.addEventListener('click', () => modal({
    title: '비밀번호를 잊으셨나요?',
    body: `<p style="margin:0 0 12px;line-height:1.7">팀의 <b>소유자나 관리자</b>에게 비밀번호 재설정 링크를 요청하세요.
      소유자·관리자는 <b>설정 › 멤버 설정</b>에서 링크를 만들 수 있습니다.</p>
      <p style="margin:0;line-height:1.7" class="muted">팀 소유자 본인이라면, 서버를 실행하는 PC의 StockBox 폴더에서 아래 명령을 실행하면 재설정 링크가 나옵니다.</p>
      <pre class="code-line">node reset-password.js 내이메일@example.com</pre>`,
    foot: '<button class="btn btn-primary" data-close>확인</button>',
  }));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(f));
    const missing = signup && !String(body.name || '').trim() ? '이름을 입력하세요.' : !String(body.email || '').trim() ? '이메일을 입력하세요.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email).trim()) ? '이메일 주소 형식이 올바르지 않습니다. (예: name@company.com)' : !body.password ? '비밀번호를 입력하세요.' : '';
    if (missing) { $('.error-msg', f).textContent = missing; return; }
    const btn = $('button', f); btn.disabled = true;
    try {
      const r = await api('POST', signup ? '/auth/signup' : '/auth/login', body);
      store.token = r.token;
      await loadMe();
      const last = +localStorage.getItem('sb_last_team');
      const only = S.me.teams.length === 1 ? S.me.teams[0].id : null;
      if (!signup && S.me.invites.length === 0 && (only || (last && S.me.teams.some((t) => t.id === last)))) goReplace(`/t/${only || last}/${startPage()}`);
      else goReplace('/teams');
    } catch (err) { $('.error-msg', f).textContent = err.message; btn.disabled = false; }
  };
  $('input', f).focus();
}
async function logout() {
  try { await api('POST', '/auth/logout'); } catch {}
  store.token = null; S.me = null; S.teamId = null; S._loadedTeam = null;
  go('/login');
}
function avatarHTML(user, extra = '') {
  const letter = (user?.name || '?').trim().charAt(0).toUpperCase();
  return `<button class="avatar letter" ${extra} title="${esc(user?.email)}">${esc(letter)}</button>`;
}
function userMenu(anchor) {
  popMenu(anchor, [
    { head: `${S.me.user.name} · ${S.me.user.email}` },
    { label: '팀 선택', icon: 'box', onClick: () => go('/teams') },
    { label: '내 계정', icon: 'user', onClick: () => go('/account') },
    '-',
    { label: '로그아웃', icon: 'logout', onClick: logout },
  ]);
}

// ---------------- team select ----------------
async function renderTeams() {
  await loadMe();
  const { teams, invites, user } = S.me;
  view().innerHTML = `<div class="teams-page">
    <div class="teams-head"><h1>팀을 선택하세요.</h1>
      <button class="btn btn-primary" id="new-team">${icon('plus')} 새 팀 추가</button>${avatarHTML(user, 'id="me-btn"')}</div>
    ${invites.length ? `<div class="section-label">받은 초대</div>${invites.map((i) => `
      <div class="team-card invite-card"><div class="team-icon">${BRAND_MARK}</div>
        <div style="flex:1"><div class="t-name">${esc(i.team_name)} <span class="badge gray">${ROLE_LABEL[i.role]}</span></div>
        <div class="t-meta">${esc(i.invited_by_name || '팀')}님이 초대했습니다.</div></div>
        <button class="btn btn-sm" data-decline="${i.id}">거절</button><button class="btn btn-sm btn-primary" data-accept="${i.id}">수락</button></div>`).join('')}
      <div class="section-label">내 팀</div>` : ''}
    ${teams.map((t) => `<div class="team-card" data-team="${t.id}"><div class="team-icon">${t.logo ? `<img src="${esc(t.logo)}" alt="">` : `<span class="team-letter">${teamInitial(t.name)}</span>`}</div>
      <div style="flex:1;min-width:0"><div class="t-name">${esc(t.name)} <span class="badge gray">${ROLE_LABEL[t.role] || ''}</span></div>
      <div class="t-meta">품목 ${t.product_count} • 위치 ${t.location_count} • 멤버 ${t.member_count}</div></div></div>`).join('')}
    ${!teams.length && !invites.length ? `<div class="empty">${icon('box')}<div>아직 소속된 팀이 없습니다.<br>새 팀을 만들거나 팀 관리자에게 <b>${esc(user.email)}</b>로 초대를 요청하세요.</div></div>` : ''}
  </div>`;
  $('#me-btn').onclick = (e) => { e.stopPropagation(); userMenu(e.currentTarget); };
  $('#new-team').onclick = newTeamModal;
  $$('[data-team]').forEach((el) => (el.onclick = () => go(`/t/${el.dataset.team}/${startPage()}`)));
  $$('[data-accept]').forEach((el) => (el.onclick = async () => {
    try { const r = await api('POST', `/invites/${el.dataset.accept}/accept`); toast('팀에 참여했습니다.'); go(`/t/${r.team_id}/${startPage()}`); } catch (e) { errToast(e); }
  }));
  $$('[data-decline]').forEach((el) => (el.onclick = async () => { await api('DELETE', `/invites/${el.dataset.decline}`); renderTeams(); }));
}
function newTeamModal() {
  modal({
    title: '새 팀 추가',
    body: `<div class="field"><label class="req">팀 이름</label><input class="input" id="team-name" placeholder="예: 와이제이 물류팀"></div>
      <p class="muted" style="margin:0;font-size:13px">팀을 만들면 기본 위치(기본 창고)가 생성되고, 멤버 설정에서 이메일로 팀원을 초대할 수 있습니다.</p>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="mk">만들기</button>',
    onMount: (m, close) => {
      const inp = $('#team-name', m); inp.focus();
      const submit = async () => {
        try { const r = await api('POST', '/teams', { name: inp.value }); close(); go(`/t/${r.id}/${startPage()}`); } catch (e) { errToast(e); }
      };
      $('#mk', m).onclick = submit;
      inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); };
    },
  });
}

// ---------------- shell ----------------
// 사이드 메뉴: 구역 이름 없이 한 목록. 매일 쓰는 것은 바로, 가끔 쓰는 것은 묶음(처음엔 접힘)으로.
const NAV = [
  { id: 'home', label: '홈', icon: 'home' },
  { id: 'inventory', label: '제품 목록', icon: 'list' },
  { id: 'in', label: '입고', icon: 'in' },
  { id: 'out', label: '출고', icon: 'out' },
  { id: 'move', label: '이동', icon: 'move' },
  { id: 'adjust', label: '조정', icon: 'adjust' },
  { id: 'history', label: '히스토리', icon: 'history' },
  { group: 'orders', label: '구매·판매', icon: 'cart', children: [{ id: 'purchases', label: '구매 (발주서)' }, { id: 'sales', label: '판매 (판매서)' }, { id: 'returns', label: '반품 (고객)' }] },
  { group: 'analytics', label: '분석', icon: 'chart', children: [{ id: 'analytics', label: '대시보드' }, { id: 'summary', label: '입출고 요약' }, { id: 'salesreport', label: '매출 분석' }, { id: 'past', label: '과거 수량 조회' }, { id: 'stockanalysis', label: '재고 분석' }] },
  { group: 'extra', label: '추가기능', icon: 'addon', children: [{ id: 'lowstock', label: '재고 부족 알림' }, { id: 'counts', label: '재고 조사' }] },
  { id: 'labels', label: '바코드 인쇄', icon: 'barcode' },
  { group: 'data', label: '데이터 관리', icon: 'data', children: [{ id: 'products', label: '제품' }, { id: 'locations', label: '위치' }, { id: 'attributes', label: '속성' }, { id: 'partners', label: '거래처' }] },
  { group: 'settings', label: '설정', icon: 'settings', children: [{ id: 'team', label: '팀 설정' }, { id: 'members', label: '멤버 설정' }] },
];
const isPhone = () => window.matchMedia('(max-width: 900px)').matches;
// 받침이 있으면 a(은·이·을), 없으면 b(는·가·를)
function josa(word, a, b) {
  const c = String(word || '').trim().slice(-1).charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? a : b;
  return /[013678lmnr]$/i.test(String(word || '').trim()) ? a : b;
}
const startPage = () => (isPhone() ? 'home' : 'inventory');
const PAGE_TITLES = { home: '홈',  inventory: '제품 목록', in: '입고', out: '출고', move: '이동', adjust: '조정', history: '히스토리', labels: '바코드 인쇄',
  analytics: '대시보드', stockanalysis: '재고 분석', summary: '입출고 요약', past: '과거 수량 조회', lowstock: '재고 부족 알림', products: '제품', locations: '위치', attributes: '속성',
  partners: '거래처', team: '팀 설정', members: '멤버 설정', product: '제품', purchases: '구매', sales: '판매', purchase: '구매', sale: '판매', salesreport: '매출 분석',
  returns: '반품', return: '반품', counts: '재고 조사', count: '재고 조사' };
const NAV_ALIAS = { product: 'inventory', purchase: 'purchases', sale: 'sales', return: 'returns', count: 'counts' };
const PARENT_PAGE = { product: 'inventory', purchase: 'purchases', sale: 'sales', return: 'returns', count: 'counts' };

// 멤버에게는 바꿀 수 없는 관리 메뉴(위치·속성·팀 설정·멤버 설정)를 숨긴다
const NAV_MIN_ROLE = { locations: 'manager', attributes: 'manager', team: 'manager', members: 'manager' };
function renderShell(page, sub = '') {
  let navPage = NAV_ALIAS[page] || page;
  S.page = page;
  if (NAV_MIN_ROLE[page] && !can(NAV_MIN_ROLE[page])) {
    toast(`'${PAGE_TITLES[page]}'${josa(PAGE_TITLES[page], '은', '는')} 관리자만 볼 수 있습니다.`, true);
    history.replaceState(null, '', `#/t/${S.teamId}/inventory`); page = navPage = 'inventory'; S.page = page;
  }
  const nav = NAV.map((n) => (n.group ? { ...n, children: n.children.filter((c) => !NAV_MIN_ROLE[c.id] || can(NAV_MIN_ROLE[c.id])) } : n)).filter((n) => !n.group || n.children.length);
  const navHTML = nav.map((n) => {
    if (n.section) return `<div class="nav-sec" role="presentation">${n.section}</div>`;
    if (!n.group) return `<a class="nav-item ${navPage === n.id ? 'active' : ''}" href="#/t/${S.teamId}/${n.id}">${icon(n.icon)}${n.label}</a>`;
    const open = S.openGroups.has(n.group) || n.children.some((c) => c.id === navPage);
    return `<div class="nav-group ${open ? 'open' : ''}" data-group="${n.group}">
      <button type="button" class="nav-item" data-toggle aria-expanded="${open}">${icon(n.icon)}${n.label}${icon('caret', 'caret')}</button>
      <div class="nav-sub">${n.children.map((c) => `<a class="nav-item ${navPage === c.id ? 'active' : ''}" href="#/t/${S.teamId}/${c.id}">${c.label}</a>`).join('')}</div></div>`;
  }).join('');
  const bottom = [['home', '홈', 'home'], ['inventory', '제품', 'box'], ['history', '히스토리', 'history']];
  const tabOf = { home: 'home', inventory: 'inventory', product: 'inventory', history: 'history' }[page];
  view().innerHTML = `<button type="button" class="skip-link" id="skip">본문으로 건너뛰기</button><div class="app ${S.collapsed ? 'collapsed' : ''}">
    <aside class="sidebar">
      <button type="button" class="team-switch" id="team-switch" aria-label="팀 전환">${S.team.logo ? `<img class="team-logo" src="${esc(S.team.logo)}" alt="">` : `<span class="team-letter sm">${teamInitial(S.team.name)}</span>`}
        <span class="name">${esc(S.team.name)}</span>${icon('updown', 'updown')}</button>
      <nav class="nav">${navHTML}</nav>
      <div class="sidebar-foot">${avatarHTML(S.me.user, 'id="me-btn"')}<div class="who"><div><b>${esc(S.me.user.name)}</b></div><div class="muted">${ROLE_LABEL[S.team.role]}</div></div></div>
    </aside>
    <button class="collapse-btn" id="collapse" title="사이드바 접기">${icon('left')}</button>
    <header class="mobile-top">${PARENT_PAGE[page] ? `<button class="btn btn-ghost btn-icon" id="m-back" aria-label="뒤로">${icon('left')}</button>` : ''}<button class="btn btn-ghost btn-icon ${PARENT_PAGE[page] ? 'hide-m-strict' : ''}" id="burger" aria-label="메뉴">${icon('menu')}</button><div class="title">${page === 'home' ? esc(S.team.name) : PAGE_TITLES[page] || ''}</div>${avatarHTML(S.me.user, 'id="me-btn-m"')}</header>
    <main class="main" id="page" tabindex="-1"></main>
    <nav class="bottom-nav">${bottom.map(([id, l, ic]) => `<a href="#/t/${S.teamId}/${id}" class="${tabOf === id ? 'active' : ''}" ${tabOf === id ? 'aria-current="page"' : ''}>${icon(ic)}${l}</a>`).join('')}
      <a href="javascript:void 0" id="more-tab" role="button" aria-expanded="false">${icon('menu')}메뉴</a></nav>
  </div>`;
  const app = $('.app');
  $('#skip').onclick = () => { const f = $('#page input, #page select, #page button, #page [tabindex="0"]'); (f || $('#page')).focus(); };
  $$('[data-toggle]').forEach((el) => (el.onclick = () => {
    const g = el.parentElement; g.classList.toggle('open'); el.setAttribute('aria-expanded', g.classList.contains('open'));
    g.classList.contains('open') ? S.openGroups.add(g.dataset.group) : S.openGroups.delete(g.dataset.group);
    localStorage.setItem('sb_nav_open', JSON.stringify([...S.openGroups]));
  }));
  $('#collapse').onclick = () => { S.collapsed = !S.collapsed; localStorage.setItem('sb_collapsed', S.collapsed ? '1' : ''); app.classList.toggle('collapsed', S.collapsed); };
  let drawerLayer = null;
  const setOpen = (on) => { app.classList.toggle('drawer-open', on); $('#more-tab').setAttribute('aria-expanded', on); };
  const openDrawer = () => { setOpen(true); drawerLayer = openLayer(() => { setOpen(false); drawerLayer = null; }); };
  const closeDrawer = () => { setOpen(false); if (drawerLayer) { drawerLayer.done(); drawerLayer = null; } };
  $('#burger').onclick = $('#more-tab').onclick = () => (app.classList.contains('drawer-open') ? closeDrawer() : openDrawer());
  S.closeDrawer = closeDrawer;
  app.addEventListener('click', (e) => {
    if (!app.classList.contains('drawer-open')) return;
    if (e.target === app) return closeDrawer();
    const a = e.target.closest('.sidebar a[href^="#"]');
    if (a) { e.preventDefault(); closeDrawer(); go(a.getAttribute('href').slice(1)); } // 서랍 기록을 지운 뒤 이동
  });
  $('#m-back')?.addEventListener('click', () => {
    if (S.prevPath && S.prevPath.startsWith(`/t/${S.teamId}/`) && S.prevPath !== location.hash.slice(1)) history.back();
    else go(`/t/${S.teamId}/${PARENT_PAGE[page]}`);
  });
  $('#me-btn').onclick = (e) => { e.stopPropagation(); userMenu(e.currentTarget); };
  $('#me-btn-m').onclick = (e) => { e.stopPropagation(); userMenu(e.currentTarget); };
  $('#team-switch').onclick = (e) => {
    e.stopPropagation();
    popMenu(e.currentTarget, [
      { head: '팀 전환' },
      ...S.me.teams.map((t) => ({ label: t.name, active: t.id === S.teamId, onClick: () => go(`/t/${t.id}/${startPage()}`) })),
      '-', { label: '새 팀 추가', icon: 'plus', onClick: newTeamModal }, { label: '팀 선택 화면', icon: 'box', onClick: () => go('/teams') },
    ]);
  };
  const pages = { home: pageHome, inventory: pageInventory, in: pageTx, out: pageTx, move: pageTx, adjust: pageTx, history: pageHistory, labels: pageLabels,
    analytics: pageAnalytics, lowstock: pageLowStock, summary: pageSummary, past: pagePast, stockanalysis: pageStockAnalysis, attributes: pageAttributes, product: pageProductForm, products: pageProducts, locations: pageLocations, partners: pagePartners, team: pageTeam, members: pageMembers,
    purchases: pageOrders, sales: pageOrders, purchase: pageOrder, sale: pageOrder, salesreport: pageSalesReport,
    returns: pageOrders, return: pageOrder, counts: pageCounts, count: pageCount };
  (pages[page] || pageInventory)($('#page'), page, sub);
}
const pageHead = (title, crumb = '', right = '') =>
  `<div class="page-head">${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h1 class="${title === PAGE_TITLES[S.page] ? 'dup-m' : ''}">${title}</h1><div class="spacer"></div>${right}</div>`;
const locName = (id) => S.locations.find((l) => l.id === +id)?.name || '-';

async function productDrawer(id) {
  let p;
  try { p = await tapi('GET', `/products/${id}`); } catch (e) { return errToast(e); }
  modal({
    drawer: true, title: esc(p.name),
    body: `<div style="display:flex;gap:16px;margin-bottom:20px">
        ${p.image ? `<img src="${esc(p.image)}" style="width:96px;height:96px;border-radius:10px;object-fit:cover">` : `<div class="img-drop" style="cursor:default">${icon('box')}</div>`}
        <div style="flex:1;min-width:0"><div class="muted fs-xs">${esc(p.sku)}</div>
          <div class="pd-total">${fmtNum(p.total)}<span style="font-size:14px;color:var(--text-3);font-weight:500"> 개</span></div>
          ${p.safety_stock ? `<span class="badge ${p.total < p.safety_stock ? 'red' : 'green'}">안전재고 ${fmtNum(p.safety_stock)}</span>` : ''}</div></div>
      <div class="stock-grid">${S.locations.map((l) => `<div class="s-cell"><div class="muted">${esc(l.name)}</div><div class="${negCls(p.stock[l.id])}">${fmtNum(p.stock[l.id] || 0)}</div></div>`).join('')}</div>
      <dl class="kv"><dt>바코드</dt><dd>${esc(p.barcode) || '-'}</dd><dt>구매가</dt><dd>${won(p.cost)}</dd><dt>판매가</dt><dd>${won(p.price)}</dd>
        <dt>브랜드</dt><dd>${esc(p.brand) || '-'}</dd><dt>카테고리</dt><dd>${esc(p.category) || '-'}</dd>${(S.attributes || []).map((a) => `<dt>${esc(a.name)}</dt><dd>${esc(p.attrs?.[a.id]) || '-'}</dd>`).join('')}<dt>메모</dt><dd class="pre-wrap">${esc(p.memo) || '-'}</dd></dl>
      ${p.barcode ? `<div style="max-width:260px;margin-bottom:24px">${barcodeSVG(p.barcode)}</div>` : ''}
      <h3 style="font-size:15px;margin:0 0 8px">최근 히스토리</h3>
      ${p.history.length ? p.history.map((h) => `<div class="list-row"><div><b class="c-${h.type}">${TYPE[h.type].label}</b>
          <span class="muted" style="font-size:12px;margin-left:6px">${fmtDT(h.date)} · ${esc(h.user_name || '')}</span>
          <div class="muted fs-sm">${esc(h.location_name || '')}${h.type === 'move' ? ' → ' + esc(h.to_location_name || '') : ''}</div></div>
          <div class="ta-r"><b>${h.type === 'adjust' ? fmtNum(h.qty) : (h.delta > 0 ? '+' : '') + fmtNum(h.type === 'move' ? h.qty : h.delta)}</b>
          <div class="muted fs-xs">${h.type === 'move' ? '이동' : '→ ' + fmtNum(h.after_qty)}</div></div></div>`).join('') : '<div class="muted">내역이 없습니다.</div>'}`,
    foot: `<button class="btn" id="d-edit">${icon('edit')} 편집</button><div style="flex:1"></div>
      ${['in', 'out', 'move', 'adjust'].map((t) => `<button class="btn btn-sm" data-go="${t}" style="color:${TYPE[t].color}">${TYPE[t].label}</button>`).join('')}`,
    onMount: (m, close) => {
      $('#d-edit', m).onclick = () => { close(); productModal(S.products.find((x) => x.id === id), () => render()); };
      const prefill = (type) => { close(); const d = getDraft(type); if (!d.items.some((i) => i.product_id === id)) d.items.push({ product_id: id, qty: type === 'adjust' ? (d.location_id ? p.stock[d.location_id] || 0 : 0) : 1 }); go(`/t/${S.teamId}/${type}`); };
      $$('[data-go]', m).forEach((b) => (b.onclick = () => prefill(b.dataset.go)));
    },
  });
}

// ---------------- 제품 추가 / 편집 (전체 화면) ----------------
const genSku = () => 'SKU-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'[b % 34]).join('');
function genBarcode() {
  const base = '20' + String(Date.now()).slice(-10);
  let sum = 0; for (let i = 0; i < 12; i++) sum += +base[i] * (i % 2 ? 3 : 1);
  return base + ((10 - (sum % 10)) % 10);
}
function blankProduct() {
  return { name: '', sku: genSku(), barcode: '', cost: '', price: '', brand: '', category: '', attrs: {}, safety_stock: '', memo: '', image: '', initial: [] };
}
function productModal(p, after) {
  S.pf = { id: p?.id || null, back: location.hash, v: p ? { ...p, attrs: { ...(p.attrs || {}) }, initial: [] } : blankProduct() };
  go(`/t/${S.teamId}/product`);
}
function pageProductForm(el) {
  if (!S.pf) S.pf = { id: null, back: `#/t/${S.teamId}/inventory`, v: blankProduct() };
  const isNew = !S.pf.id;
  const v = S.pf.v;
  const cur = isNew ? null : S.products.find((x) => x.id === S.pf.id);
  if (!isNew && !cur) { S.pf = null; return go(`/t/${S.teamId}/inventory`); }
  const opts = (vals) => [...new Set(vals.filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('');
  const attrRow = (label, key, val, list) => `<div class="pf-row"><label>${esc(label)}</label><div><input class="input" data-k="${key}" list="dl-${key}" value="${esc(val)}" placeholder="텍스트 입력"><datalist id="dl-${key}">${list}</datalist></div></div>`;
  const usedLocs = new Set(v.initial.map((i) => +i.location_id));
  el.innerHTML = `<div class="pf">
    <div class="page-head"><div class="crumb">제품 목록</div><h1>${isNew ? '제품 추가' : '제품 편집'}</h1><div class="spacer"></div>${isNew ? '<button class="text-btn" id="pf-reset">초기화</button>' : ''}</div>
    <section class="pf-sec"><h2>제품 정보</h2>
      <div class="pf-top"><div class="pf-fields">
        <div class="pf-row"><label class="req">SKU</label><div class="pf-inline"><input class="input" data-k="sku" value="${esc(v.sku)}"><button class="btn" id="pf-sku">자동 생성</button></div></div>
        <div class="pf-row"><label class="req">제품명</label><div><input class="input" data-k="name" value="${esc(v.name)}" placeholder="제품명"></div></div>
        <div class="pf-row"><label>바코드</label><div class="pf-inline"><input class="input" data-k="barcode" value="${esc(v.barcode)}" placeholder="바코드가 없어도 자동 생성할 수 있습니다.">
          <button class="btn btn-icon" id="pf-scan" title="바코드 스캔">${icon('scan')}</button><button class="btn" id="pf-bc">자동 생성</button></div></div>
      </div><div class="pf-photo" id="pf-photo" title="사진 추가">${v.image ? `<img src="${esc(v.image)}"><button class="pf-photo-x" id="pf-img-x" title="사진 삭제">${icon('x')}</button>` : `<span class="cam">${icon('camera')}</span>`}</div></div></section>
    <section class="pf-sec"><h2>제품 속성<span class="spacer"></span><a class="link pf-edit-attr" href="#/t/${S.teamId}/attributes">제품 속성 편집 ›</a></h2>
      ${attrRow('브랜드', 'brand', v.brand, opts(S.products.map((x) => x.brand)))}
      ${attrRow('카테고리', 'category', v.category, opts(S.products.map((x) => x.category)))}
      ${(S.attributes || []).map((a) => attrRow(a.name, 'attr' + a.id, v.attrs[a.id] || '', opts(S.products.map((x) => x.attrs?.[a.id])))).join('')}</section>
    <section class="pf-sec"><h2>가격 정보</h2>
      <div class="pf-row"><label>구매가</label><div class="pf-money"><span>₩</span><input class="input" data-k="cost" type="number" min="0" inputmode="numeric" value="${esc(v.cost)}" placeholder="0"></div></div>
      <div class="pf-row"><label>판매가</label><div class="pf-money"><span>₩</span><input class="input" data-k="price" type="number" min="0" inputmode="numeric" value="${esc(v.price)}" placeholder="0"></div></div></section>
    ${isNew ? `<section class="pf-sec"><h2>초기 수량</h2>
      <table class="pf-table"><thead><tr><th>위치</th><th style="width:200px">수량</th><th style="width:48px"></th></tr></thead><tbody>
      ${v.initial.map((it, i) => `<tr><td>${icon('pin')} ${esc(locName(it.location_id))}</td><td><input class="input qty-input" type="number" min="0" inputmode="numeric" data-iq="${i}" aria-label="${esc(locName(it.location_id))} 초기 수량" value="${esc(it.qty)}"></td>
        <td><button class="x-btn" data-ix="${i}">${icon('x')}</button></td></tr>`).join('')}
      ${S.locations.some((l) => !usedLocs.has(l.id)) ? `<tr><td colspan="3"><select class="input pf-loc-add" id="pf-loc-add" aria-label="초기 수량을 넣을 위치 추가"><option value="">＋ 위치 검색</option>${S.locations.filter((l) => !usedLocs.has(l.id)).map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></td></tr>` : ''}
      </tbody></table></section>`
    : `<section class="pf-sec"><h2>현재 수량 <span class="muted" style="font-size:13px;font-weight:400;margin-left:8px">수량은 입고·출고·조정으로 변경합니다.</span></h2>
      ${S.locations.map((l) => `<div class="pf-row"><label>${esc(l.name)}</label><div class="qty-strong" style="padding-top:9px">${fmtNum(cur.stock[l.id] || 0)}</div></div>`).join('')}</section>`}
    <section class="pf-sec"><h2>추가 정보</h2>
      <div class="pf-row"><label>안전재고</label><div><input class="input" data-k="safety_stock" type="number" min="0" value="${esc(v.safety_stock)}" placeholder="이 수량보다 적으면 재고 부족 알림에 표시"></div></div>
      <div class="pf-row"><label>메모</label><div><textarea class="input" data-k="memo" rows="3">${esc(v.memo)}</textarea></div></div></section>
    <div class="pf-actions"><button class="btn btn-primary btn-lg" id="pf-save">입력 완료</button><button class="btn btn-lg" id="pf-cancel">취소</button>
      ${!isNew && can('manager') ? `<div class="spacer"></div><button class="btn btn-lg btn-danger" id="pf-del">${icon('trash')} 삭제</button>` : ''}</div></div>`;

  // 입력값 보존 (속성 편집 화면에 다녀와도 유지)
  el.querySelector('.pf').addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) { if (k.startsWith('attr')) v.attrs[k.slice(4)] = e.target.value; else v[k] = e.target.value; }
    if (e.target.dataset.iq !== undefined) v.initial[+e.target.dataset.iq].qty = e.target.value;
  });
  const back = () => { const b = S.pf?.back; S.pf = null; location.hash = b && !b.endsWith('/product') ? b : `#/t/${S.teamId}/inventory`; };
  $('#pf-sku', el).onclick = () => { v.sku = genSku(); $('[data-k=sku]', el).value = v.sku; };
  $('#pf-bc', el).onclick = () => { v.barcode = genBarcode(); $('[data-k=barcode]', el).value = v.barcode; };
  $('#pf-scan', el).onclick = () => scanModal((code) => { v.barcode = scanValue(code); $('[data-k=barcode]', el).value = v.barcode; }, { once: true });
  $('#pf-photo', el).onclick = async (e) => {
    if (e.target.closest('#pf-img-x')) { v.image = ''; return pageProductForm(el); }
    const f = await pickFile('image/*'); if (!f) return;
    v.image = await resizeImage(f, 320); pageProductForm(el);
  };
  $('#pf-reset', el)?.addEventListener('click', () => { S.pf.v = blankProduct(); pageProductForm(el); });
  $('#pf-loc-add', el)?.addEventListener('change', (e) => { if (e.target.value) { v.initial.push({ location_id: +e.target.value, qty: '' }); pageProductForm(el); $$('[data-iq]', el).pop()?.focus(); } });
  $$('[data-ix]', el).forEach((b) => (b.onclick = () => { v.initial.splice(+b.dataset.ix, 1); pageProductForm(el); }));
  $('#pf-cancel', el).onclick = back;
  $('#pf-save', el).onclick = async () => {
    const others = S.products.filter((x) => x.id !== S.pf.id);
    const sku = String(v.sku).trim(), bc = String(v.barcode || '').trim();
    if (!sku) return fieldError($('[data-k=sku]', el), 'SKU를 입력하거나 자동 생성을 누르세요.');
    if (others.some((x) => x.sku === sku)) return fieldError($('[data-k=sku]', el), `이미 다른 제품(${others.find((x) => x.sku === sku).name})이 쓰는 SKU입니다.`);
    if (!String(v.name).trim()) return fieldError($('[data-k=name]', el), '제품명을 입력하세요.');
    if (bc && others.some((x) => x.barcode === bc)) return fieldError($('[data-k=barcode]', el), `이미 다른 제품(${others.find((x) => x.barcode === bc).name})에 등록된 바코드입니다.`);
    const body = { ...v, cost: +v.cost || 0, price: +v.price || 0, safety_stock: +v.safety_stock || 0,
      initial: v.initial.filter((i) => +i.qty > 0).map((i) => ({ location_id: i.location_id, qty: +i.qty })) };
    const btn = $('#pf-save', el); btn.disabled = true;
    try {
      if (isNew) await tapi('POST', '/products', body); else await tapi('PUT', `/products/${S.pf.id}`, body);
      await Promise.all([refreshProducts(), refreshLocations()]);
      toast(isNew ? '제품을 추가했습니다.' : '저장했습니다.');
      back();
    } catch (e) {
      btn.disabled = false;
      if (/SKU/.test(e.message)) fieldError($('[data-k=sku]', el), e.message);
      else if (/바코드/.test(e.message)) fieldError($('[data-k=barcode]', el), e.message);
      else errToast(e);
    }
  };
  $('#pf-del', el)?.addEventListener('click', async () => {
    if (!(await confirmBox(`'${esc(cur.name)}' 제품을 삭제할까요?<br><span class="muted">재고 정보도 함께 삭제됩니다. 히스토리는 유지됩니다.</span>`, { ok: '삭제', danger: true }))) return;
    try { await tapi('POST', '/products/delete', { ids: [cur.id] }); await refreshProducts(); toast('삭제했습니다.'); back(); } catch (e) { errToast(e); }
  });
  if (isNew && !v.name) $('[data-k=name]', el).focus();
}
function resizeImage(file, max) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.82)); URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });
}

// ---------------- barcode scan ----------------
function gs1Gtin(code) {
  const c = String(code).replace(/\u001d/g, '').trim();
  let m = /\(01\)(\d{14})/.exec(c) || /^\]?[A-Za-z0-9]{0,2}01(\d{14})/.exec(c.replace(/^\][A-Za-z]\d/, ''));
  return m ? m[1] : null;
}
function scanValue(code) { // GS1 사용 시 GTIN(앞자리 0 제외 = EAN-13)으로 변환
  const g = teamSet().gs1 ? gs1Gtin(code) : null;
  return g ? g.replace(/^0/, '') : String(code).trim();
}
// 검색칸에서 Enter: 정확히 맞는 바코드/SKU면 그 제품, 바코드처럼 생긴 숫자인데 없으면 아무것도 넣지 않고 알림
const looksLikeCode = (v) => /^[\d()]{6,}$/.test(String(v).replace(/\s/g, ''));
function enterPick(inp, results, hl, moved, pick) {
  const v = inp.value.trim();
  const exact = v && findByCode(v);
  if (exact) return pick(exact, true);
  if (!moved && looksLikeCode(v)) { toast(`등록되지 않은 바코드: ${v}`, true); inp.select(); return; }
  if (results[hl]) return pick(results[hl]);
  if (v) { toast(`'${v}'에 맞는 제품이 없습니다.`, true); inp.select(); }
}
function findByCode(code) {
  const raw = String(code).trim(), v = scanValue(raw);
  return S.products.find((x) => (x.barcode && (x.barcode === raw || x.barcode === v || x.barcode === '0' + v)) || x.sku === raw);
}
function scanModal(onCode, { once = false } = {}) {
  let stream, timer, last = '', lastAt = 0;
  const supported = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
  modal({
    title: '바코드 스캔',
    body: `${supported ? '<video class="scan-video" autoplay playsinline muted></video>' : '<div class="muted" style="margin-bottom:12px;font-size:13px">이 브라우저는 카메라 바코드 인식을 지원하지 않습니다. (Android Chrome 권장) 바코드 스캐너 기기를 사용하거나 직접 입력하세요.</div>'}
      <div style="display:flex;gap:8px;margin-top:12px"><input class="input" id="scan-in" placeholder="바코드 / SKU 입력 후 Enter"><button class="btn btn-primary" id="scan-ok">확인</button></div>
      <div class="muted" style="font-size:12px;margin-top:8px" id="scan-msg"></div>`,
    onClose: () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); },
    onMount: async (m, close) => {
      const handle = (code) => {
        code = String(code).trim(); if (!code) return;
        if (code === last && Date.now() - lastAt < 1500) return;
        last = code; lastAt = Date.now();
        navigator.vibrate?.(60);
        const said = onCode(code);
        $('#scan-msg', m).textContent = typeof said === 'string' ? said : '인식됨: ' + code;
        if (once) close();
      };
      const inp = $('#scan-in', m); inp.focus();
      inp.onkeydown = (e) => { if (e.key === 'Enter') { handle(inp.value); inp.value = ''; } };
      $('#scan-ok', m).onclick = () => { handle(inp.value); inp.value = ''; inp.focus(); };
      if (!supported) return;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const video = $('video', m); video.srcObject = stream;
        const det = new window.BarcodeDetector();
        timer = setInterval(async () => {
          if (video.readyState < 2) return;
          try { const r = await det.detect(video); if (r[0]) handle(r[0].rawValue); } catch {}
        }, 300);
      } catch { $('#scan-msg', m).textContent = '카메라를 사용할 수 없습니다. 직접 입력하세요.'; }
    },
  });
}

// ---------------- 입고 / 출고 / 이동 / 조정 ----------------
function getDraft(type) {
  if (!S.drafts[type]) {
    const saved = JSON.parse(localStorage.getItem(`sb_draft_${S.teamId}_${type}`) || 'null');
    S.drafts[type] = saved || { location_id: S.locations[0]?.id || '', to_location_id: '', partner_id: '', date: null, items: [], memo: '' };
  }
  return S.drafts[type];
}
function pageTx(el, type) {
  const T = TYPE[type];
  const d = getDraft(type);
  const prodById = (id) => S.products.find((p) => p.id === id);
  const stockAt = (p) => (d.location_id ? p.stock[d.location_id] || 0 : 0);
  // 조정: 'count' = 세어 본 수량으로 맞추기, 'delta' = +/- 증감으로 입력
  const delta = type === 'adjust' && d.adjMode === 'delta';
  const qtyOk = (raw) => (delta ? /^-?\d+$/.test(String(raw)) && +raw !== 0 : /^\d+$/.test(String(raw)) && (type === 'adjust' || +raw > 0));
  const afterOf = (p, raw) => { const cur = stockAt(p), q = Number(raw) || 0; return type === 'in' ? cur + q : type === 'adjust' ? (delta ? cur + q : q) : cur - q; };
  const qtyLabel = type === 'adjust' ? (delta ? '증감 수량' : '실사 수량') : T.label + ' 수량';
  const partnerLabel = type === 'in' ? '공급처' : '고객';
  const partners = S.partners.filter((p) => p.kind === 'both' || p.kind === (type === 'in' ? 'supplier' : 'customer'));
  el.innerHTML = `<div class="tx-page ${type}">
    <div class="tx-head"><h1>${T.label}</h1><div class="spacer"></div><span class="autosave" id="autosave" role="status"></span><button class="text-btn" id="reset">초기화</button></div>
    <div id="tx-done"></div>
    <div class="tx-row ${type === 'move' ? 'move-row' : ''}"><label class="req">${type === 'move' ? '<span class="hide-m">위치</span><span class="show-m">현재 위치</span>' : '위치'}</label>
      <select class="input" id="loc"><option value="">${type === 'move' ? '현재 위치' : '선택하세요'}</option>${S.locations.map((l) => `<option value="${l.id}" ${+d.location_id === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      ${type === 'move' ? `<span class="arrow hide-m">${icon('arrowRight')}</span><span class="to-loc-label show-m req">새 위치</span><select class="input" id="to-loc" aria-label="새 위치"><option value="">새 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+d.to_location_id === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` : ''}
    </div>
    ${type === 'in' || type === 'out' ? `<div class="tx-row"><label>${partnerLabel}</label><select class="input" id="partner"><option value="">선택 안 함</option>${partners.map((p) => `<option value="${p.id}" ${+d.partner_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__new">＋ 새 거래처 추가</option></select>
      <button class="text-btn hide-m" id="add-partner">${icon('plus')} 거래처 추가</button></div>` : ''}
    <div class="tx-row"><label>날짜</label>${d.date ? `<input class="input" id="date" type="datetime-local" value="${d.date}">` : '<input class="input" id="date" disabled placeholder="현재 시간">'}
      <button class="date-btn" id="date-btn" title="${d.date ? '현재 시각으로' : '날짜 지정'}">${d.date ? icon('x') : icon('calendar')}</button></div>
    ${type === 'adjust' ? `<div class="tx-row"><label>입력 방식</label><div class="seg-toggle" role="group" aria-label="조정 입력 방식">
      <button type="button" class="${delta ? '' : 'on'}" data-mode="count" aria-pressed="${!delta}">실사 수량으로 맞추기</button>
      <button type="button" class="${delta ? 'on' : ''}" data-mode="delta" aria-pressed="${delta}">증감(+/−)으로 입력</button></div>
      <span class="muted mode-hint">${delta ? '파손 2개를 빼려면 -2, 2개를 더하려면 2' : '창고에서 세어 본 실제 수량을 입력'}</span></div>` : ''}
    <div class="items-head"><div class="items-label">제품 목록</div>
      <button class="btn hide-m" id="batch">${icon('batch')} 일괄 선택</button><button class="btn hide-m" id="import">${icon('excel')} 엑셀 가져오기</button>
      <button class="btn show-m" id="pick-m">${icon('plus')} 제품 선택</button><button class="btn" id="scan">${icon('scan')} 바코드 스캔</button></div>
    <table class="items-table"><thead><tr><th class="col-x"></th><th>제품</th>${type === 'adjust' ? '<th class="col-stock">현재고</th>' : '<th class="col-stock">현재고</th>'}
      <th class="col-qty"><span class="req">${qtyLabel}</span></th><th class="col-after">${type === 'move' ? '' : '변경 후'}</th></tr></thead>
      <tbody id="items"></tbody></table>
    <div class="items-summary"><span id="cnt"></span><span>${type === 'adjust' ? (delta ? '증감 합계' : '조정 후 합계') : '총 수량'}<b id="sum"></b></span></div>
    <div class="memo-box"><textarea id="memo" placeholder="메모 입력">${esc(d.memo)}</textarea><div class="memo-foot">메모는 히스토리에서 함께 확인할 수 있습니다.</div></div>
    <div class="tx-actions"><button class="btn btn-accent btn-lg" id="submit">${T.label} 완료</button><span class="why" id="why" role="status"></span></div>
  </div>`;

  const drawItems = () => {
    const rows = d.items.map((it, idx) => {
      const p = prodById(it.product_id);
      if (!p) return '';
      const cur = stockAt(p);
      const after = afterOf(p, it.qty);
      const bad = it.qty !== '' && !qtyOk(it.qty) && !(type !== 'adjust' && String(it.qty) === '0');
      return `<tr class="item-row" data-idx="${idx}"><td class="col-x"><button class="x-btn" data-rm="${idx}">${icon('x')}</button></td>
        <td class="col-name"><div class="p-name">${esc(p.name)}</div><div class="p-sub">${esc(productInfo(p))}</div></td>
        <td class="col-stock">${d.location_id ? `${fmtNum(cur)}` : '-'}</td>
        <td class="col-qty"><div class="stepper"><button type="button" class="step-btn show-m" data-step="-1" data-i="${idx}" aria-label="${esc(p.name)} 1개 빼기">${icon('minus')}</button><input class="input qty-input ${bad ? 'is-bad' : ''}" type="number" inputmode="numeric" ${delta ? '' : 'min="0"'} step="1" data-qty="${idx}" value="${esc(it.qty)}" aria-label="${esc(p.name)} ${qtyLabel}" aria-invalid="${bad}"><button type="button" class="step-btn show-m" data-step="1" data-i="${idx}" aria-label="${esc(p.name)} 1개 더하기">${icon('plus')}</button></div></td>
        <td class="col-after ${after < 0 ? 'qty-low' : ''}">${type === 'move' || !d.location_id ? '' : fmtNum(after)}</td></tr>`;
    }).join('');
    const noProducts = !S.products.length ? `<tr><td colspan="5"><div class="empty" style="padding:28px 12px">등록된 제품이 없습니다. <a class="link" href="#/t/${S.teamId}/inventory">제품 목록</a>에서 먼저 제품을 추가하세요.</div></td></tr>` : '';
    const emptyM = !d.items.length && S.products.length ? `<tr class="empty-m"><td colspan="5">제품 선택이나 바코드 스캔으로 ${T.label}할 제품을 추가하세요.</td></tr>` : '';
    $('#items', el).innerHTML = rows + noProducts + emptyM + `<tr class="search-row"><td class="col-x col-pad"></td><td colspan="4"><div class="prod-search">${icon('search')}
      <input class="input" id="psearch" placeholder="제품명·바코드·브랜드 등으로 검색, Enter로 추가" autocomplete="off"><div class="dropdown hidden" id="pdrop"></div></div></td></tr>`;
    bindSearch();
    summary();
  };
  const summary = () => {
    persist();
    if (d.items.length) $('#tx-done', el)?.replaceChildren();
    $('#cnt', el).textContent = `${d.items.length}개 품목`;
    const total = d.items.reduce((a, i) => a + (Number(i.qty) || 0), 0);
    $('#sum', el).textContent = (delta && total > 0 ? '+' : '') + fmtNum(total);
    const badItem = d.items.find((i) => !qtyOk(i.qty));
    const zeroCount = type === 'adjust' ? 0 : d.items.filter((i) => i.qty === '' || String(i.qty) === '0').length;
    const belowZero = type === 'adjust' && d.location_id && d.items.find((i) => qtyOk(i.qty) && afterOf(prodById(i.product_id), i.qty) < 0);
    const ok = d.location_id && d.items.length && (type !== 'move' || (d.to_location_id && d.to_location_id !== d.location_id)) && !badItem && !belowZero;
    $('#submit', el).disabled = !ok;
    const why = !d.location_id ? '위치를 선택하세요.' : type === 'move' && !d.to_location_id ? '새 위치를 선택하세요.'
      : type === 'move' && d.to_location_id === d.location_id ? '현재 위치와 새 위치가 같습니다.' : !d.items.length ? '제품을 추가하세요.'
      : belowZero ? `조정 후 수량이 0보다 작아집니다: ${prodById(belowZero.product_id).name}`
      : badItem ? (badItem.qty === '' || (type !== 'adjust' && String(badItem.qty) === '0') ? `${qtyLabel}을 입력하세요.${zeroCount > 1 ? ` (0개인 품목 ${zeroCount}개)` : ` (${prodById(badItem.product_id)?.name || ''})`}` : delta ? '증감은 0이 아닌 정수로 입력하세요. (예: -2, 3)' : type === 'adjust' ? '실사 수량은 0 이상의 정수로 입력하세요.' : '수량은 1 이상의 정수로 입력하세요.')
      : '';
    $('#why', el).textContent = why;
  };
  // 목록에서 고른 제품은 수량 0으로 넣고 수량 칸으로 이동. 바코드로 찍으면 찍을 때마다 1개씩.
  const addProduct = (p, qty, scanned = false) => {
    const ex = d.items.find((i) => i.product_id === p.id);
    if (ex) { if (scanned && type !== 'adjust') ex.qty = (Number(ex.qty) || 0) + 1; else if (qty !== undefined) ex.qty = qty; }
    else d.items.push({ product_id: p.id, qty: qty ?? (type === 'adjust' ? (delta ? '' : stockAt(p)) : 1) });
  };
  const focusQty = (pid) => setTimeout(() => {
    const i = d.items.findIndex((x) => x.product_id === pid);
    const q = $(`[data-qty="${i}"]`, el); if (q) { q.focus(); q.select(); }
  }, 0);
  const bindSearch = () => {
    const inp = $('#psearch', el), drop = $('#pdrop', el);
    let hl = 0, results = [], moved = false;
    const show = () => {
      const qy = inp.value.trim().toLowerCase();
      results = S.products.filter((p) => matchProduct(p, qy)).slice(0, 40);
      hl = 0; moved = false;
      drop.innerHTML = results.length ? results.map((p, i) => `<div class="opt ${i === hl ? 'hl' : ''}" data-pid="${p.id}"><div class="o-main"><div>${esc(p.name)}</div><div class="o-sub">${esc(productInfo(p))}</div></div>
        <div class="o-qty">${d.location_id ? '현재고 ' + fmtNum(stockAt(p)) : '총 ' + fmtNum(p.total)}</div></div>`).join('') : '<div class="opt muted">검색 결과가 없습니다.</div>';
      drop.classList.remove('hidden');
    };
    const pick = (p, scanned = false) => {
      addProduct(p, undefined, scanned); drawItems();
      if (scanned || type === 'adjust' && !delta) setTimeout(() => $('#psearch', el).focus(), 0); else focusQty(p.id);
    };
    inp.onclick = show;
    inp.oninput = show;
    inp.onblur = () => setTimeout(() => drop.classList.add('hidden'), 150);
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); moved = true; hl = Math.max(0, Math.min(results.length - 1, hl + (e.key === 'ArrowDown' ? 1 : -1)));
        $$('.opt', drop).forEach((o, i) => o.classList.toggle('hl', i === hl)); $$('.opt', drop)[hl]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        enterPick(inp, results, hl, moved, pick);
      } else if (e.key === 'Escape') drop.classList.add('hidden');
    };
    drop.onmousedown = (e) => { const o = e.target.closest('[data-pid]'); if (o) { e.preventDefault(); pick(prodById(+o.dataset.pid)); } };
  };

  $('#items', el).addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { d.items.splice(+rm.dataset.rm, 1); drawItems(); }
  });
  S.scanPage = (code) => {
    const p = findByCode(code);
    if (!p) return toast(`등록되지 않은 바코드: ${code}`, true);
    addProduct(p, undefined, true); drawItems(); toast(`${p.name} +1`);
  };
  if (!isPhone()) setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) $('#psearch', el)?.focus(); }, 0);
  // 휴대폰: −/＋로 수량 조절
  $('#items', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]'); if (!b) return;
    const it = d.items[+b.dataset.i]; if (!it) return;
    let n = (/^-?\d+$/.test(String(it.qty)) ? +it.qty : 0) + +b.dataset.step;
    if (!delta && n < 0) n = 0;
    const q = $(`[data-qty="${b.dataset.i}"]`, el); q.value = String(n); q.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#pick-m', el)?.addEventListener('click', () => productPickerScreen({
    title: `${d.location_id ? locName(d.location_id) + '에서 ' : ''}${T.label}할 제품`,
    stockOf: (p) => (d.location_id ? stockAt(p) : p.total),
    selected: d.items.map((i) => [i.product_id, i.qty]),
    emptyQty: type === 'adjust' ? (p) => (delta ? '' : stockAt(p)) : () => 1,
    allowNegative: delta,
    onDone: (list) => {
      const old = new Map(d.items.map((i) => [i.product_id, i]));
      d.items = list.map(([pid, qty]) => ({ ...(old.get(pid) || {}), product_id: pid, qty }));
      drawItems();
    },
  }));
  $('#items', el).addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('[data-qty]') && !e.isComposing) { e.preventDefault(); $('#psearch', el)?.focus(); }
  });
  $('#items', el).addEventListener('input', (e) => {
    const q = e.target.closest('[data-qty]');
    if (!q) return;
    d.items[+q.dataset.qty].qty = q.value;
    const tr = q.closest('tr'); const it = d.items[+q.dataset.qty]; const p = prodById(it.product_id);
    const bad = q.value !== '' && !qtyOk(q.value) && !(type !== 'adjust' && q.value === '0');
    q.classList.toggle('is-bad', bad); q.setAttribute('aria-invalid', bad);
    if (type !== 'move' && d.location_id) {
      const after = afterOf(p, it.qty);
      const c = $('.col-after', tr); c.textContent = fmtNum(after); c.classList.toggle('qty-low', after < 0);
    }
    summary();
  });
  $('#loc', el).onchange = (e) => { d.location_id = e.target.value ? +e.target.value : ''; drawItems(); };
  $$('[data-mode]', el).forEach((b) => (b.onclick = () => {
    const next = b.dataset.mode; if ((d.adjMode || 'count') === next) return;
    for (const it of d.items) { // 바꾼 방식에 맞게 입력값을 옮겨 적음
      const p = prodById(it.product_id); if (!p || it.qty === '' || !/^-?\d+$/.test(String(it.qty))) continue;
      it.qty = next === 'delta' ? String(+it.qty - stockAt(p)) : String(stockAt(p) + +it.qty);
    }
    d.adjMode = next; pageTx(el, type);
  }));
  $('#to-loc', el)?.addEventListener('change', (e) => { d.to_location_id = e.target.value ? +e.target.value : ''; summary(); });
  $('#partner', el)?.addEventListener('change', (e) => {
    if (e.target.value === '__new') { e.target.value = d.partner_id || ''; return $('#add-partner', el).click(); }
    d.partner_id = e.target.value ? +e.target.value : '';
  });
  $('#add-partner', el)?.addEventListener('click', () => partnerModal({ kind: type === 'in' ? 'supplier' : 'customer' }, async (id) => {
    S.partners = await tapi('GET', '/partners'); d.partner_id = id; pageTx(el, type);
  }));
  $('#date-btn', el).onclick = () => { d.date = d.date ? null : toLocalInput(new Date()); pageTx(el, type); };
  $('#date', el).onchange = (e) => { d.date = e.target.value || null; };
  $('#memo', el).oninput = (e) => { d.memo = e.target.value; };
  $('#reset', el).onclick = async () => {
    if ((d.items.length || d.memo) && !(await confirmBox(`입력한 ${d.items.length}개 품목과 메모를 모두 지울까요?`, { ok: '초기화', danger: true }))) return;
    S.drafts[type] = null; localStorage.removeItem(`sb_draft_${S.teamId}_${type}`); pageTx(el, type);
  };
  // 작성 중인 내용은 이 기기(브라우저)에 자동 보관. 완료하거나 초기화하면 지워짐.
  var persistT; // persist()는 함수 선언이라 summary()에서 먼저 불려도 됨
  function persist() {
    clearTimeout(persistT);
    persistT = setTimeout(() => {
      if (S.drafts[type] !== d) return; // 이미 완료·초기화됨
      const has = d.items.length || d.memo;
      if (has) localStorage.setItem(`sb_draft_${S.teamId}_${type}`, JSON.stringify(d)); else localStorage.removeItem(`sb_draft_${S.teamId}_${type}`);
      const a = $('#autosave', el); if (a) a.textContent = has ? '이 기기에 자동 보관됨' : '';
    }, 300);
  }
  const txPage = $('.tx-page', el);
  txPage.addEventListener('input', persist); txPage.addEventListener('change', persist); txPage.addEventListener('click', persist);
  $('#autosave', el).textContent = d.items.length || d.memo ? '이 기기에 자동 보관됨' : '';
  if (S.txDone && S.txDone.type === type) txReceipt($('#tx-done', el), S.txDone);
  S.txDone = null;
  $('#batch', el).onclick = () => batchSelectModal((ids) => { ids.forEach((id) => { if (!d.items.some((i) => i.product_id === id)) addProduct(prodById(id)); }); drawItems(); });
  $('#scan', el).onclick = () => scanModal((code) => {
    const p = findByCode(code);
    if (!p) return toast(`등록되지 않은 바코드: ${code}`, true);
    addProduct(p, undefined, true); drawItems(); toast(`${p.name} 추가`);
  });
  $('#import', el).onclick = async () => {
    const f = await pickFile(); if (!f) return;
    try {
      const rows = await readSheet(f);
      let ok = 0; const miss = [];
      for (const r of rows) {
        const ik = teamSet().import_key || 'barcode';
        const prefer = { barcode: ['바코드', 'barcode'], sku: ['SKU', 'sku'], name: ['제품명', 'name'] }[ik];
        const key = pickVal(r, ...prefer) || pickVal(r, 'SKU', '바코드', 'barcode', '제품명', 'name');
        const qty = Math.trunc(+pickVal(r, '수량', 'qty', 'quantity', type === 'adjust' ? '조정 수량' : `${T.label} 수량`));
        const field = { barcode: 'barcode', sku: 'sku', name: 'name' }[ik];
        const p = S.products.find((x) => x[field] && x[field] === key) || findByCode(key) || S.products.find((x) => x.name === key);
        if (!p || !Number.isFinite(qty)) { if (key) miss.push(key); continue; }
        const ex = d.items.find((i) => i.product_id === p.id);
        if (ex) ex.qty = qty; else d.items.push({ product_id: p.id, qty });
        ok++;
      }
      drawItems();
      toast(`${ok}개 품목을 가져왔습니다.${miss.length ? ` (찾을 수 없음 ${miss.length}개)` : ''}`, ok === 0);
    } catch (e) { errToast(e); }
  };
  $('#submit', el).onclick = async () => {
    const btn = $('#submit', el);
    const shortage = type === 'out' || type === 'move' ? d.items.filter((i) => stockAt(prodById(i.product_id)) - i.qty < 0) : [];
    let allow = false;
    if (shortage.length) {
      allow = await confirmBox(`재고가 부족한 품목이 ${shortage.length}개 있습니다.<br><span class="muted">${shortage.map((i) => esc(prodById(i.product_id).name)).slice(0, 5).join(', ')}</span><br>그래도 진행할까요? (재고가 마이너스가 됩니다)`, { ok: '진행', danger: true });
      if (!allow) return;
    }
    btn.disabled = true;
    try {
      const done = await tapi('POST', '/transactions', { type, ...d, date: d.date ? new Date(d.date).toISOString() : null, allow_negative: allow,
        memo: delta && !d.memo ? '증감 입력' : d.memo,
        items: d.items.map((i) => ({ product_id: i.product_id, qty: type === 'adjust' ? afterOf(prodById(i.product_id), i.qty) : Number(i.qty) })) });
      S.drafts[type] = null; localStorage.removeItem(`sb_draft_${S.teamId}_${type}`);
      const keep = { location_id: d.location_id, to_location_id: d.to_location_id, adjMode: d.adjMode };
      await Promise.all([refreshProducts(), refreshLocations()]);
      Object.assign(getDraft(type), keep);
      S.txDone = done; // 다음 화면 맨 위에 '완료 영수증'으로 한 번 보여줌
      pageTx(el, type);
    } catch (e) { errToast(e); btn.disabled = false; }
  };
  drawItems();
}

// 휴대폰 전체 화면 제품 선택: 눌러서 고르고 −/＋로 수량, 아래 '선택 완료'. 휴대폰 뒤로가기는 이 화면만 닫음.
function productPickerScreen({ title, stockOf, selected = [], emptyQty = () => 0, allowNegative = false, onDone }) {
  const sel = new Map(selected);
  const order = selected.map(([pid]) => pid);
  let qy = '', inStock = false, closed = false;
  const ov = document.createElement('div');
  ov.className = 'overlay picker-screen';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
  ov.innerHTML = `<div class="pk-head"><button class="btn btn-ghost btn-icon" data-pk-back aria-label="닫기">${icon('left')}</button><h2>${esc(title)}</h2>
      <button class="btn btn-ghost btn-icon" data-pk-scan aria-label="바코드 스캔">${icon('scan')}</button></div>
    <div class="pk-search"><div class="search-box">${icon('search')}<input class="input" placeholder="제품명·바코드·브랜드 등으로 검색" autocomplete="off" enterkeyhint="search"></div>
      <button type="button" class="pk-chip" data-pk-stock aria-pressed="false">재고 있는 것만</button></div>
    <div class="pk-list" role="list"></div>
    <div class="pk-flash" role="status" aria-live="polite"></div>
    <div class="pk-bar"><div class="pk-count"></div><button class="btn btn-primary btn-lg" data-pk-done>선택 완료</button></div>`;
  document.body.appendChild(ov);
  const list = $('.pk-list', ov), inp = $('.pk-search input', ov);
  const qtyNum = (v) => (/^-?\d+$/.test(String(v)) ? +v : 0);
  const count = () => {
    const total = [...sel.values()].reduce((a, v) => a + qtyNum(v), 0);
    $('.pk-count', ov).innerHTML = `<b>${sel.size}개 품목</b><span>수량 ${fmtNum(total)}개</span>`;
  };
  const rowHTML = (p) => {
    const on = sel.has(p.id), st = stockOf(p);
    return `<div class="pk-row ${on ? 'on' : ''}" role="listitem" data-pid="${p.id}">
      ${on ? `<button type="button" class="pk-off" data-pk-off="${p.id}" aria-label="${esc(p.name)} 선택 해제"><span class="pk-check" aria-hidden="true">${icon('check')}</span></button>` : ''}
      <button type="button" class="pk-pick" data-pk-toggle="${p.id}" ${on ? `aria-label="${esc(p.name)} 1개 더하기"` : `aria-pressed="false"`}>
        ${on ? '' : '<span class="pk-check" aria-hidden="true"></span>'}
        <span class="pk-main"><span class="pk-name">${esc(p.name)}</span><span class="pk-sub">${esc(productSub(p) || p.sku)}</span></span>
        <span class="pk-stock ${st < 0 ? 'qty-neg' : ''}"><small>현재고</small>${fmtNum(st)}</span></button>
      ${on ? `<div class="stepper pk-stepper"><button type="button" class="step-btn" data-pk-step="-1" data-pid="${p.id}" aria-label="1개 빼기">${icon('minus')}</button>
        <input class="input qty-input" type="number" inputmode="numeric" step="1" data-pk-qty="${p.id}" value="${esc(sel.get(p.id))}" aria-label="${esc(p.name)} 수량">
        <button type="button" class="step-btn" data-pk-step="1" data-pid="${p.id}" aria-label="1개 더하기">${icon('plus')}</button></div>` : ''}</div>`;
  };
  const draw = () => {
    const words = qy.trim();
    const items = S.products.filter((p) => matchProduct(p, words.toLowerCase()) && (!inStock || stockOf(p) > 0));
    list.innerHTML = items.length ? items.map(rowHTML).join('')
      : `<div class="empty">${icon('box')}<div>${S.products.length ? '검색 결과가 없습니다.' : '등록된 제품이 없습니다.'}</div></div>`;
    count();
  };
  const redrawRow = (pid) => { const r = $(`.pk-row[data-pid="${pid}"]`, list); const p = S.products.find((x) => x.id === pid); if (r && p) r.outerHTML = rowHTML(p); count(); };
  // 줄 안에서 바로 알려주는 짧은 안내 (토스트는 선택 화면 아래 바와 겹쳐 안 보임)
  let flashT = 0;
  const flash = (msg, bad = false) => {
    const f = $('.pk-flash', ov); f.textContent = msg; f.classList.toggle('bad', bad); f.classList.add('on');
    clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('on'), 1800);
  };
  const toggle = (pid, add = false) => {
    const p = S.products.find((x) => x.id === pid); if (!p) return;
    if (sel.has(pid)) sel.set(pid, qtyNum(sel.get(pid)) + 1);
    else { sel.set(pid, add ? 1 : emptyQty(p)); order.push(pid); }
    redrawRow(pid);
    const r = $(`.pk-row[data-pid="${pid}"]`, list);
    if (r) { r.classList.add('hit'); setTimeout(() => r.classList.remove('hit'), 500); if (add) r.scrollIntoView({ block: 'nearest' }); }
  };
  const unselect = (pid) => { sel.delete(pid); order.splice(order.indexOf(pid), 1); redrawRow(pid); };
  const close = () => { if (closed) return; closed = true; ov.remove(); S.scanStack.pop(); };
  const layer = openLayer(close);
  const leave = () => { if (closed) return; close(); layer.done(); };
  const scanned = (code) => {
    const p = findByCode(code);
    const msg = p ? (toggle(p.id, true), `${p.name} +1 → ${fmtNum(qtyNum(sel.get(p.id)))}개`) : `등록되지 않은 바코드: ${code}`;
    flash(msg, !p); return msg;
  };
  S.scanStack.push(scanned);
  list.addEventListener('click', (e) => {
    const off = e.target.closest('[data-pk-off]'); if (off) return unselect(+off.dataset.pkOff);
    const t = e.target.closest('[data-pk-toggle]');
    if (t) { const pid = +t.dataset.pkToggle, was = sel.has(pid); toggle(pid); if (was) flash(`${S.products.find((x) => x.id === pid)?.name || ''} +1 → ${fmtNum(qtyNum(sel.get(pid)))}개`); return; }
    const st = e.target.closest('[data-pk-step]');
    if (st) {
      const pid = +st.dataset.pid; let n = qtyNum(sel.get(pid)) + +st.dataset.pkStep;
      if (!allowNegative && n < 0) n = 0;
      sel.set(pid, n); const q = $(`[data-pk-qty="${pid}"]`, list); if (q) q.value = n; count();
    }
  });
  list.addEventListener('input', (e) => {
    const q = e.target.closest('[data-pk-qty]'); if (!q) return;
    const bad = !allowNegative && /^-/.test(q.value);
    q.classList.toggle('is-bad', bad);
    if (bad) flash('수량은 0보다 작게 할 수 없습니다.', true);
    sel.set(+q.dataset.pkQty, bad ? 0 : q.value); count();
  });
  list.addEventListener('change', (e) => { const q = e.target.closest('[data-pk-qty]'); if (q && !allowNegative && /^-/.test(q.value)) { q.value = '0'; q.classList.remove('is-bad'); } });
  inp.oninput = debounce(() => { qy = inp.value; draw(); }, 120);
  inp.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    const p = findByCode(inp.value.trim());
    if (p) { const code = inp.value.trim(); inp.value = ''; qy = ''; draw(); scanned(code); }
    else if (looksLikeCode(inp.value)) flash(`등록되지 않은 바코드: ${inp.value.trim()}`, true);
    else inp.blur();
  };
  $('[data-pk-stock]', ov).onclick = (e) => { inStock = !inStock; e.currentTarget.classList.toggle('on', inStock); e.currentTarget.setAttribute('aria-pressed', inStock); draw(); };
  $('[data-pk-scan]', ov).onclick = () => scanModal(scanned);
  $('[data-pk-back]', ov).onclick = leave;
  $('[data-pk-done]', ov).onclick = () => { onDone(order.filter((pid) => sel.has(pid)).map((pid) => [pid, sel.get(pid)])); leave(); };
  ov.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('.overlay:not(.picker-screen)')) leave(); });
  draw();
}
function batchSelectModal(onPick) {
  const sel = new Set();
  let qy = '';
  modal({
    title: '일괄 선택', wide: true,
    body: `<div class="search-box">${icon('search')}<input class="input" id="b-q" placeholder="이름, SKU, 바코드, 브랜드, 카테고리 검색"></div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:10px"><label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" class="check" id="b-all"> 전체 선택</label>
      <span class="muted" id="b-cnt" style="margin-left:auto"></span></div><div class="pick-list" id="b-list"></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="b-ok">추가</button>',
    onMount: (m, close) => {
      const filtered = () => S.products.filter((p) => matchProduct(p, qy));
      const draw = () => {
        const list = filtered();
        $('#b-list', m).innerHTML = list.map((p) => `<label class="pick-row"><input type="checkbox" class="check" data-id="${p.id}" aria-label="${esc(p.name)} 선택" ${sel.has(p.id) ? 'checked' : ''}>
          <div class="grow"><div>${esc(p.name)}</div><div class="muted fs-xs">${esc(p.sku)} · ${esc(p.category)}</div></div><div class="muted">${fmtNum(p.total)}</div></label>`).join('') || '<div class="empty">결과 없음</div>';
        $('#b-cnt', m).textContent = `${sel.size}개 선택됨`;
        $('#b-all', m).checked = list.length > 0 && list.every((p) => sel.has(p.id));
      };
      $('#b-q', m).oninput = (e) => { qy = e.target.value.trim().toLowerCase(); draw(); };
      $('#b-list', m).onchange = (e) => { const id = +e.target.dataset.id; e.target.checked ? sel.add(id) : sel.delete(id); $('#b-cnt', m).textContent = `${sel.size}개 선택됨`; };
      $('#b-all', m).onchange = (e) => { filtered().forEach((p) => (e.target.checked ? sel.add(p.id) : sel.delete(p.id))); draw(); };
      $('#b-ok', m).onclick = () => { onPick([...sel]); close(); };
      draw(); $('#b-q', m).focus();
    },
  });
}

// ---------------- 히스토리 ----------------
function periodRange(p) {
  const now = new Date(); const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (p === 'today') return { from: start };
  const days = { '7d': 7, '30d': 30, '90d': 90 }[p];
  if (days) { start.setDate(start.getDate() - days + 1); return { from: start }; }
  if (p === 'month') { start.setDate(1); return { from: start }; }
  return {};
}
const PERIODS = { all: '전체 기간', today: '오늘', '7d': '최근 7일', '30d': '최근 30일', '90d': '최근 90일', month: '이번 달' };
async function fetchHistory(extra = {}) {
  const H = S.hist; const r = periodRange(H.period);
  const qs = new URLSearchParams({ order: H.order, limit: 500, ...extra });
  if (r.from) qs.set('from', r.from.toISOString());
  for (const k of ['type', 'location', 'user', 'partner']) if (H[k]) qs.set(k, H[k]);
  return tapi('GET', '/transactions?' + qs);
}
async function pageHistory(el) {
  const H = S.hist;
  const filterCount = ['type', 'location', 'user', 'partner'].filter((k) => H[k]).length;
  el.innerHTML = `${pageHead('히스토리', '', `<button class="btn" id="h-export">${icon('export')} 엑셀 내보내기</button>`)}
    <div class="toolbar"><select class="input" id="h-period" aria-label="기간" style="width:150px">${Object.entries(PERIODS).map(([k, v]) => `<option value="${k}" ${H.period === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="btn" id="h-filter">${icon('plus')} 필터 추가${filterCount ? ` <span class="badge">${filterCount}</span>` : ''}</button>
      <div class="spacer"></div><button class="text-btn" id="h-refresh" aria-label="새로고침">${icon('refresh')}<span class="hide-m"> 새로고침</span></button>
      <button class="btn btn-icon show-m" id="h-export-m" aria-label="엑셀 내보내기">${icon('export')}</button></div>
    <div class="filter-bar ${H.showFilters || filterCount ? '' : 'hidden'}" id="h-fbar">
      <select class="input" data-f="type"><option value="">모든 유형</option>${Object.entries(TYPE).map(([k, v]) => `<option value="${k}" ${H.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
      <select class="input" data-f="location"><option value="">모든 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+H.location === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <select class="input" data-f="user"><option value="">모든 멤버</option>${S.members.map((u) => `<option value="${u.id}" ${+H.user === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
      <select class="input" data-f="partner"><option value="">모든 거래처</option>${S.partners.map((p) => `<option value="${p.id}" ${+H.partner === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      ${filterCount ? '<button class="text-btn" id="h-clear">필터 초기화</button>' : ''}</div>
    <div class="hist"><div class="hist-list"><div class="hist-sort" id="h-sort">거래일순 ${icon(H.order === 'desc' ? 'caret' : 'caret')}</div><div id="h-items"><div class="empty">불러오는 중…</div></div></div>
      <div class="hist-detail" id="h-detail"><div class="placeholder">왼쪽 목록에서 내역을 선택해 주세요.</div></div></div>`;
  $('#h-sort svg', el).style.transform = H.order === 'asc' ? 'rotate(180deg)' : '';
  $('#h-period', el).onchange = (e) => { H.period = e.target.value; pageHistory(el); };
  $('#h-filter', el).onclick = () => { H.showFilters = !H.showFilters; $('#h-fbar', el).classList.toggle('hidden', !H.showFilters && !filterCount); };
  $$('[data-f]', el).forEach((s) => (s.onchange = () => { H[s.dataset.f] = s.value; pageHistory(el); }));
  $('#h-clear', el)?.addEventListener('click', () => { Object.assign(H, { type: '', location: '', user: '', partner: '' }); pageHistory(el); });
  $('#h-sort', el).onclick = () => { H.order = H.order === 'desc' ? 'asc' : 'desc'; pageHistory(el); };
  $('#h-refresh', el).onclick = () => pageHistory(el);
  $('#h-export', el).onclick = async () => {
  $('#h-export-m', el).onclick = () => $('#h-export', el).click();
    const rows = await fetchHistory({ items: '1', limit: 2000 });
    exportSheet('히스토리', rows.flatMap((t) => t.items.map((i) => ({
      일시: fmtDT(t.date), 유형: TYPE[t.type].label, 위치: t.location_name || '', 이동위치: t.to_location_name || '', 거래처: t.partner_name || '',
      제품명: i.product_name, SKU: i.sku || '', 수량: i.qty, 변동: t.type === 'move' ? null : i.delta,
      '변경 전': t.type === 'move' ? null : i.before_qty, '변경 후': t.type === 'move' ? null : i.after_qty, 작성자: t.user_name || '', 메모: t.memo,
    }))));
  };
  let rows;
  try { rows = await fetchHistory(); } catch (e) { return errToast(e); }
  const list = $('#h-items', el);
  if (!rows.length) {
    const filtered = H.period !== 'all' || ['type', 'location', 'user', 'partner'].some((k) => H[k]);
    list.innerHTML = filtered
      ? `<div class="empty">${icon('history')}<div>조건에 맞는 내역이 없습니다.</div><div class="empty-actions"><button class="btn" id="h-empty-reset">전체 기간·필터 해제</button></div></div>`
      : `<div class="empty">${icon('history')}<div>아직 기록이 없습니다.<br>입고나 출고를 기록하면 여기에 쌓입니다.</div>
        <div class="empty-actions"><a class="btn" href="#/t/${S.teamId}/in">입고 기록</a><a class="btn" href="#/t/${S.teamId}/out">출고 기록</a></div></div>`;
    $('#h-empty-reset', el)?.addEventListener('click', () => { Object.assign(H, { period: 'all', type: '', location: '', user: '', partner: '' }); pageHistory(el); });
    return;
  }
  let lastDay = '';
  list.innerHTML = rows.map((t) => {
    const T = TYPE[t.type];
    const day = fmtDate(t.date);
    const head = day !== lastDay ? `<div class="h-day">${esc(day)} <span>${'일월화수목금토'[new Date(day + 'T12:00:00').getDay()]}요일</span></div>` : '';
    lastDay = day;
    const locs = t.type === 'move' ? `${esc(t.location_name || '')} → ${esc(t.to_location_name || '')}` : esc(t.location_name || '');
    const qty = t.type === 'in' ? '+' + fmtNum(t.total_qty) : t.type === 'out' ? '−' + fmtNum(t.total_qty) : t.type === 'move' ? fmtNum(t.total_qty) : `${t.item_count}품목`;
    return head + `<div class="hist-item h2 ${H.selected === t.id ? 'active' : ''}" data-tx="${t.id}">
      <span class="h-ico" style="color:${T.color}" aria-hidden="true"><svg class="i" viewBox="0 0 24 24">${ICON_PATHS[T.icon]}</svg></span>
      <div class="h-main"><div class="h-l1"><b class="c-${t.type}">${T.label}</b><span class="h-names">${esc(t.product_names || '')}${t.item_count > 3 ? ` 외 ${t.item_count - 3}개` : ''}</span></div>
        <div class="h-l2">${locs}${t.partner_name ? ` · ${esc(t.partner_name)}` : ''}${t.order_no ? ` · ${esc(t.order_no)}${t.order_role === 'return' || t.order_kind === 'return' ? ' 반품' : ''}` : ''} · ${esc(t.user_name || '')}${t.edited_at ? ' <span class="badge gray">수정됨</span>' : ''}</div></div>
      <div class="h-end"><b class="c-${t.type}">${qty}</b><span>${fmtTime(t.date)}</span></div></div>`;
  }).join('');
  list.onclick = (e) => { const it = e.target.closest('[data-tx]'); if (it) selectTx(el, +it.dataset.tx); };
  if (H.selected && rows.some((r) => r.id === H.selected)) selectTx(el, H.selected, true);
  else if (!isPhone() && rows[0]) selectTx(el, rows[0].id, true);
}
async function selectTx(el, id, silent) {
  S.hist.selected = id;
  $$('.hist-item', el).forEach((x) => x.classList.toggle('active', +x.dataset.tx === id));
  let t;
  try { t = await tapi('GET', `/transactions/${id}`); } catch (e) { return errToast(e); }
  const T = TYPE[t.type];
  const html = `<div class="detail-head"><svg class="i" viewBox="0 0 24 24" style="color:${T.color};width:24px;height:24px;stroke-width:2.2">${ICON_PATHS[T.icon]}</svg>
      <h2>${T.label}</h2><div style="flex:1"></div>${can('manager') ? `<button class="btn btn-sm" id="tx-edit">${icon('edit')} 수정</button><button class="btn btn-sm btn-danger" id="tx-del">${icon('trash')} 삭제</button>` : ''}</div>
    <dl class="kv"><dt>거래일</dt><dd>${fmtDT(t.date)}</dd><dt>작성자</dt><dd>${esc(t.user_name || '-')} <span class="muted">${esc(t.user_email || '')}</span></dd>
      <dt>${t.type === 'move' ? '현재 위치' : '위치'}</dt><dd>${esc(t.location_name || '(삭제된 위치)')}</dd>
      ${t.type === 'move' ? `<dt>새 위치</dt><dd>${esc(t.to_location_name || '(삭제된 위치)')}</dd>` : ''}
      ${t.partner_name ? `<dt>${(t.order_kind ? t.order_kind === 'purchase' : t.type === 'in') ? '공급처' : '고객'}</dt><dd>${esc(t.partner_name)}</dd>` : ''}
      ${t.order_no ? `<dt>주문서</dt><dd><a class="link" href="#/t/${S.teamId}/${t.order_kind}/${t.order_id}">${esc(t.order_no)}</a> <span class="muted">${t.order_role === 'return' ? '반품' : OK[t.order_kind].done}</span></dd>` : ''}
      <dt>등록 시각</dt><dd>${fmtDT(t.created_at.replace(' ', 'T') + 'Z')}</dd>
      <dt>메모</dt><dd class="pre-wrap">${esc(t.memo) || '-'}</dd>
      ${t.edits?.length ? `<dt>수정 이력</dt><dd class="edit-log">${t.edits.map((e) => `<div><b>${esc(e.user_name || '-')}</b> <span class="muted">${fmtDT(e.created_at.replace(' ', 'T') + 'Z')}</span><br>${esc(e.summary)}</div>`).join('')}</dd>` : ''}</dl>
    <table class="tbl" style="min-width:0"><thead><tr><th>제품</th><th class="num">${t.type === 'adjust' ? '조정 수량' : '수량'}</th>${t.type === 'move' ? '' : '<th class="num">변경 전</th><th class="num">변경 후</th>'}</tr></thead>
      <tbody>${t.items.map((i) => `<tr><td class="name-cell"><div>${esc(i.product_name)}</div><div class="muted fs-xs">${esc(productInfoById(i.product_id, i.sku || ''))}</div></td>
        <td class="num qty-strong" style="color:${T.color}">${t.type === 'adjust' ? `${fmtNum(i.qty)} <span class="muted" style="font-weight:400">(${i.delta >= 0 ? '+' : ''}${fmtNum(i.delta)})</span>` : (t.type === 'in' ? '+' : t.type === 'move' ? '' : '-') + fmtNum(i.qty)}</td>
        ${t.type === 'move' ? '' : `<td class="num ${negCls(i.before_qty)}">${fmtNum(i.before_qty)}</td><td class="num ${negCls(i.after_qty)}">${fmtNum(i.after_qty)}</td>`}</tr>`).join('')}</tbody></table>`;
  const del = async (close) => {
    if (!(await confirmBox(`이 내역을 삭제할까요?<br><span class="muted">삭제하면 해당 내역으로 변경된 재고 수량이 되돌려집니다.${t.order_no ? `<br>주문서 ${esc(t.order_no)}의 처리 수량도 함께 되돌려집니다.` : ''}</span>`, { ok: '삭제', danger: true }))) return;
    try { await tapi('DELETE', `/transactions/${t.id}`); S.hist.selected = null; await Promise.all([refreshProducts(), refreshLocations()]); close && close(); toast('삭제했습니다.'); pageHistory(el); } catch (e) { errToast(e); }
  };
  const edit = (close) => txEditModal(t, async () => { close && close(); await Promise.all([refreshProducts(), refreshLocations()]); pageHistory(el); });
  if (window.matchMedia('(max-width: 900px)').matches) {
    if (silent && !S.hist.openOnLoad) return;
    S.hist.openOnLoad = false;
    modal({ drawer: true, title: '내역 상세', body: html, onMount: (m, close) => { $('#tx-del', m)?.addEventListener('click', () => del(close)); $('#tx-edit', m)?.addEventListener('click', () => edit(close)); } });
  } else {
    S.hist.openOnLoad = false;
    $('#h-detail', el).innerHTML = html;
    $('#tx-del', el)?.addEventListener('click', () => del());
    $('#tx-edit', el)?.addEventListener('click', () => edit());
  }
}
// 입출고 완료 영수증: 방금 기록으로 제품마다 재고가 어떻게 바뀌었는지(전 → 후) 보여줘서 '맞게 들어갔다'는 확신을 줌.
// 바뀐 숫자는 한 번만 굴러가며 자리를 잡음(움직임 줄이기 설정이면 바로 표시). 다음 기록을 시작하면 접힘.
function txReceipt(box, t) {
  const T = TYPE[t.type];
  const where = t.type === 'move' ? `${esc(t.location_name || '')} → ${esc(t.to_location_name || '')}` : esc(t.location_name || '');
  const shown = t.items.slice(0, 4);
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtNum(Math.abs(n));
  box.innerHTML = `<section class="tx-receipt rc-${t.type}" role="status" aria-label="${T.label} 완료">
    <div class="rc-head"><span class="rc-ico" aria-hidden="true">${icon('check')}</span>
      <div class="rc-title"><b>${T.label} 완료</b><span>${where} · ${t.items.length}개 품목 · ${fmtTime(t.date)}</span></div>
      <a class="rc-link" href="#/t/${S.teamId}/history" data-rc-open>기록 보기</a>
      <button type="button" class="btn btn-ghost btn-icon rc-x" aria-label="완료 안내 닫기">${icon('x')}</button></div>
    <ul class="rc-items">${shown.map((i) => { const dlt = i.after_qty - i.before_qty;
      return `<li><span class="rc-name">${esc(i.product_name)}</span>
        <span class="rc-flow"><span class="rc-before">${fmtNum(i.before_qty)}</span>${icon('arrowRight')}<b class="rc-after ${i.after_qty < 0 ? 'neg' : ''}" data-from="${i.before_qty}" data-to="${i.after_qty}">${fmtNum(i.after_qty)}</b></span>
        <span class="rc-delta">${t.type === 'move' ? `${fmtNum(i.qty)}개 이동` : sign(dlt)}</span></li>`; }).join('')}</ul>
    ${t.items.length > shown.length ? `<div class="rc-more">외 ${t.items.length - shown.length}개 품목은 기록에서 볼 수 있습니다.</div>` : ''}</section>`;
  $('.rc-x', box).onclick = () => box.replaceChildren();
  $('[data-rc-open]', box).onclick = () => Object.assign(S.hist, { selected: t.id, openOnLoad: true, period: 'all', type: '', location: '', user: '', partner: '' });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nums = $$('.rc-after', box), t0 = performance.now(), dur = 650;
  const ease = (x) => 1 - Math.pow(2, -10 * x); // 빠르게 다가가서 부드럽게 멈춤
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    nums.forEach((n) => { const a = +n.dataset.from, b = +n.dataset.to; n.textContent = fmtNum(Math.round(a + (b - a) * ease(k))); });
    if (k < 1 && box.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// 막대 차트: 도형은 SVG로 화면 폭에 맞춰 늘리고, 글자(축 이름)는 HTML이라 모양이 그대로.
// series: [{ k: 'YYYY-MM-DD', ...값 }], bars: [[값 이름, CSS 클래스, 이름표]], fmt: 축 숫자 형식
function barChart({ series, bars, max, fmt, label }) {
  // 기간이 짧아도 막대가 너무 넓어지지 않게 최소 12칸으로 그리고 가운데 정렬
  const n = Math.max(12, series.length), off = (n - series.length) / 2, slot = 10, top = 95;
  const y = (v) => 100 - (Math.max(0, v) / max) * top;
  const bw = (slot - 2) / bars.length;
  const shapes = series.map((s, i) => bars.map(([key, cls, name], j) => {
    const v = s[key] || 0, x = (i + off) * slot + 1 + j * bw;
    return `<rect x="${x}" y="${y(v)}" width="${Math.max(0.6, bw - 0.4)}" height="${100 - y(v)}" class="${cls}"><title>${s.k} ${name} ${fmt(v)}</title></rect>`;
  }).join('')).join('');
  const ticks = [...new Set([0, max / 2, max].map((v) => Math.round(v)))];
  const every = Math.ceil(series.length / 8);
  return `<div class="bchart" role="img" aria-label="${esc(label)}">
    <div class="bc-y" aria-hidden="true">${ticks.map((t) => `<span style="bottom:${(t / max) * top}%">${fmt(t)}</span>`).join('')}</div>
    <div class="bc-plot"><svg viewBox="0 0 ${n * slot} 100" preserveAspectRatio="none" aria-hidden="true">
      ${ticks.map((t) => `<line x1="0" x2="${n * slot}" y1="${y(t)}" y2="${y(t)}" class="ch-grid" vector-effect="non-scaling-stroke"/>`).join('')}${shapes}</svg></div>
    <div class="bc-x" aria-hidden="true">${series.map((s, i) => (i % every === 0 ? `<span style="left:${((i + off + 0.5) / n) * 100}%">${esc(s.k.slice(5))}</span>` : '')).join('')}</div></div>`;
}
// 기록 수정 창 (관리자): 날짜·거래처·메모·수량. 수량을 바꾸면 차이만큼 재고가 다시 맞춰짐.
function txEditModal(t, after) {
  const T = TYPE[t.type];
  const partners = S.partners.filter((p) => p.kind === 'both' || p.kind === (t.type === 'in' ? 'supplier' : 'customer'));
  const locked = !!t.order_id;
  modal({
    title: `${T.label} 기록 수정`, wide: true,
    body: `<p class="muted" style="margin:0 0 14px;line-height:1.6">수량을 바꾸면 그 차이만큼 ${esc(t.location_name || '')} 재고가 다시 맞춰지고, 수정 이력에 남습니다.${locked ? `<br><b>주문서 ${esc(t.order_no)}에서 만든 기록이라 수량은 고칠 수 없습니다.</b> 수량이 틀렸다면 기록을 삭제하고 주문서에서 다시 처리하세요.` : ''}</p>
      <div class="grid-2"><div class="field"><label for="te-date">거래일</label><input class="input" id="te-date" type="datetime-local" value="${toLocalInput(new Date(t.date))}"></div>
      ${t.type === 'in' || t.type === 'out' ? `<div class="field"><label for="te-partner">${t.type === 'in' ? '공급처' : '고객'}</label><select class="input" id="te-partner"><option value="">선택 안 함</option>${partners.map((p) => `<option value="${p.id}" ${t.partner_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>` : ''}</div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>제품</th><th class="num">기존</th><th class="num" style="width:140px">${t.type === 'adjust' ? '조정 후 수량' : '수량'}</th></tr></thead><tbody>
      ${t.items.map((i) => `<tr><td class="name-cell">${esc(i.product_name)}</td><td class="num">${fmtNum(i.qty)}</td>
        <td class="num"><input class="input qty-input" type="number" step="1" min="${t.type === 'adjust' ? 0 : 1}" data-te="${i.id}" value="${i.qty}" ${locked ? 'disabled' : ''} aria-label="${esc(i.product_name)} 수량" style="width:120px;text-align:right"></td></tr>`).join('')}</tbody></table></div>
      <div class="field-err" id="te-err" role="alert"></div>
      <div class="field" style="margin-top:12px"><label for="te-memo">메모</label><textarea class="input" id="te-memo" rows="2">${esc(t.memo || '')}</textarea></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="te-save">수정 저장</button>',
    onMount: (m, close) => {
      const save = async (allow) => {
        const items = $$('[data-te]', m).map((x) => ({ id: +x.dataset.te, qty: x.value }));
        const bad = items.find((x) => !/^\d+$/.test(String(x.qty)) || (t.type !== 'adjust' && +x.qty < 1));
        $$('[data-te]', m).forEach((x) => x.classList.toggle('is-bad', !/^\d+$/.test(x.value) || (t.type !== 'adjust' && +x.value < 1)));
        if (bad && !locked) { $('#te-err', m).textContent = t.type === 'adjust' ? '수량은 0 이상의 정수로 입력하세요.' : '수량은 1 이상의 정수로 입력하세요.'; return; }
        const d = $('#te-date', m).value;
        const body = { date: d && d !== toLocalInput(new Date(t.date)) ? new Date(d).toISOString() : undefined, memo: $('#te-memo', m).value, allow_negative: allow, items: locked ? [] : items.map((x) => ({ id: x.id, qty: +x.qty })) };
        if ($('#te-partner', m)) body.partner_id = $('#te-partner', m).value || null;
        const btn = $('#te-save', m); btn.disabled = true;
        try { await tapi('PUT', `/transactions/${t.id}`, body); close(); toast('기록을 수정했습니다.'); after(); }
        catch (e) {
          btn.disabled = false;
          if (/재고가 부족/.test(e.message) && !allow && await confirmBox(`${esc(e.message)}<br>그래도 수정할까요? (재고가 마이너스가 됩니다)`, { ok: '수정', danger: true })) return save(true);
          $('#te-err', m).textContent = e.message;
        }
      };
      $('#te-save', m).onclick = () => save(false);
    },
  });
}

// ---------------- 분석 ----------------
async function pageAnalytics(el) {
  const days = S.anDays ||= 30;
  el.innerHTML = `${pageHead('대시보드', '분석', `<select class="input" id="an-days" aria-label="기간" style="width:130px">${[7, 30, 90, 365].map((d) => `<option value="${d}" ${days === d ? 'selected' : ''}>최근 ${d}일</option>`).join('')}</select>`)}<div class="empty">불러오는 중…</div>`;
  $('#an-days', el).onchange = (e) => { S.anDays = +e.target.value; pageAnalytics(el); };
  let a;
  try { a = await tapi('GET', `/analytics?days=${days}`); } catch (e) { return errToast(e); }
  const dayKeys = []; for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); dayKeys.push(fmtDate(d)); }
  const byDay = {}; a.daily.forEach((r) => { (byDay[r.day] ||= { in: 0, out: 0 })[r.type] = r.qty; });
  // daily stored as UTC day; acceptable approximation
  const series = dayKeys.map((k) => ({ k, in: byDay[k]?.in || 0, out: byDay[k]?.out || 0 }));
  const max = Math.max(4, ...series.map((s) => Math.max(s.in, s.out)));
  const svg = barChart({ series, max, fmt: fmtNum, label: `일별 입출고 수량: 입고 ${fmtNum(series.reduce((t, x) => t + x.in, 0))}, 출고 ${fmtNum(series.reduce((t, x) => t + x.out, 0))}`,
    bars: [['in', 'ch-in', '입고'], ['out', 'ch-out', '출고']] });
  el.innerHTML = `${pageHead('대시보드', '분석', `<select class="input" id="an-days" aria-label="기간" style="width:130px">${[7, 30, 90, 365].map((d) => `<option value="${d}" ${days === d ? 'selected' : ''}>최근 ${d}일</option>`).join('')}</select>`)}
    <div class="kpis">
      <div class="card kpi"><div class="k-label">총 품목</div><div class="k-val">${fmtNum(a.product_count)}</div></div>
      <div class="card kpi"><div class="k-label">총 재고 수량</div><div class="k-val">${fmtNum(a.total_qty)}</div></div>
      <div class="card kpi"><div class="k-label">재고 가치 (구매가)</div><div class="k-val">${won(a.stock_value)}</div></div>
      <div class="card kpi"><div class="k-label">안전재고 미달</div><div class="k-val" style="color:${a.low_stock.length ? 'var(--out)' : 'inherit'}">${fmtNum(a.low_stock.length)}</div></div></div>
    <div class="card"><h2 class="h3">일별 입출고 수량</h2><div class="legend"><span><i class="lg-in"></i>입고 ${fmtNum(series.reduce((s, x) => s + x.in, 0))}</span><span><i class="lg-out"></i>출고 ${fmtNum(series.reduce((s, x) => s + x.out, 0))}</span>
      <span class="muted">· 입고 ${a.counts.in || 0}건 · 출고 ${a.counts.out || 0}건 · 이동 ${a.counts.move || 0}건 · 조정 ${a.counts.adjust || 0}건</span></div>${svg}</div>
    <div class="cards-2"><div class="card"><h2 class="h3">출고 많은 제품 TOP 10</h2>${a.top_out.map((t, i) => `<div class="list-row"><span><span class="muted">${i + 1}.</span> ${esc(t.name)}</span><b>${fmtNum(t.qty)}</b></div>`).join('') || '<div class="muted">출고 내역이 없습니다.</div>'}</div>
      <div class="card"><h2 class="h3">위치별 재고</h2>${S.locations.map((l) => `<div class="list-row"><span>${esc(l.name)}</span><b>${fmtNum(l.total_qty)}</b></div>`).join('')}</div></div>`;
  $('#an-days', el).onchange = (e) => { S.anDays = +e.target.value; pageAnalytics(el); };
}
function renderAccountPage() {
  const u = S.me.user;
  view().innerHTML = `<div class="teams-page"><div class="teams-head"><button class="btn btn-ghost btn-icon" onclick="history.back()">${icon('left')}</button><h1>내 계정</h1></div>
    <div class="card" style="margin-bottom:16px"><h3>프로필</h3><div class="field"><label>이메일</label><input class="input" value="${esc(u.email)}" disabled></div>
      <div class="field"><label>이름</label><input class="input" id="a-name" value="${esc(u.name)}"></div><button class="btn btn-primary" id="a-save">저장</button></div>
    <div class="card" style="margin-bottom:16px"><h3>비밀번호 변경</h3><div class="field"><label>현재 비밀번호</label><input class="input" type="password" id="a-pw"></div>
      <div class="field"><label>새 비밀번호</label><input class="input" type="password" id="a-npw" placeholder="6자 이상"></div><button class="btn btn-primary" id="a-pwsave">변경</button></div>
    <button class="btn btn-block" id="a-logout">${icon('logout')} 로그아웃</button></div>`;
  $('#a-save').onclick = async () => { try { await api('PUT', '/me', { name: $('#a-name').value }); await loadMe(); toast('저장했습니다.'); } catch (e) { errToast(e); } };
  $('#a-pwsave').onclick = async () => {
    try { await api('PUT', '/me', { password: $('#a-pw').value, new_password: $('#a-npw').value }); $('#a-pw').value = $('#a-npw').value = ''; toast('비밀번호를 변경했습니다.'); } catch (e) { errToast(e); }
  };
  $('#a-logout').onclick = logout;
}

// ---------------- 속성 helpers ----------------
function attrList() {
  return [{ key: 'brand', name: '브랜드', builtin: true }, { key: 'category', name: '카테고리', builtin: true },
    ...(S.attributes || []).map((a) => ({ key: 'a' + a.id, id: a.id, name: a.name }))];
}
const attrVal = (p, a) => (a.builtin ? p[a.key] : p.attrs?.[a.id]) || '';
const productSub = (p) => { const d = teamSet().display || 'all'; if (d === 'none') return '';
  return [...(d === 'all' || d === 'price' ? [won(p.cost), won(p.price)] : []), ...(d === 'all' || d === 'attrs' ? attrList().map((a) => attrVal(p, a)).filter(Boolean) : [])].join(' / '); };
// 제품명 아래 정보 줄: 팀 설정 '제품 표시 형식'(구매가 / 판매가 / 브랜드 / 카테고리 / 속성). 표시 안 함이면 SKU
const productInfo = (p, fb = '') => (p ? productSub(p) || p.sku || fb : fb);
const productInfoById = (id, fb = '') => productInfo(S.products.find((x) => x.id === id), fb);
// 검색어를 띄어쓰기로 나눠 각 단어가 어느 칸에든 있으면 찾는다 (순서 무관, 띄어쓰기·괄호 무시)
const squash = (t) => t.replace(/[\s()[\]{}\-_/·.,]+/g, '');
function matchText(fields, qy) {
  const words = String(qy || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.map((v) => String(v ?? '')).join(' ').toLowerCase();
  const flat = squash(hay);
  return words.every((w) => hay.includes(w) || flat.includes(squash(w)));
}
const productFields = (p) => [p.name, p.sku, p.barcode, p.brand, p.category, p.memo, ...Object.values(p.attrs || {})];
const matchProduct = (p, qy) => matchText(productFields(p), qy);
// 재고 상태: 색만이 아니라 글자로도 알려줌 (부족·없음·마이너스)
function stockState(p, q) {
  if (q < 0) return { k: 'neg', label: '마이너스' };
  if (p.safety_stock > 0 && p.total < p.safety_stock) return { k: 'low', label: '부족' };
  if (q === 0) return { k: 'zero', label: '없음' };
  return { k: 'ok', label: '' };
}
const stockChip = (st) => (st.label ? `<span class="st-chip st-${st.k}">${st.k === 'zero' ? '' : icon('alert')}${st.label}</span>` : '');
// 사진이 없으면 제품명 첫 글자로 자리 표시
function thumbHTML(p, lg = false) {
  if (p.image) return `<img class="thumb ${lg ? 'lg' : ''}" src="${esc(p.image)}" alt="" loading="lazy" decoding="async" width="${lg ? 56 : 36}" height="${lg ? 56 : 36}">`;
  return `<span class="thumb ph ${lg ? 'lg' : ''}" aria-hidden="true">${icon('box')}</span>`;
}
async function refreshAttributes() { S.attributes = await tapi('GET', '/attributes'); }

// ---------------- 제품 목록 (inventory, 2단 화면) ----------------
function pageInventory(el) {
  const V = (S.inv ||= { loc: '', q: '', inStock: false, group: '', sort: 'name', sel: null });
  const SORTS = { name: '이름순', qtyDesc: '수량 많은순', qtyAsc: '수량 적은순', newest: '최근 등록순' };
  const qtyOf = (p) => (V.loc ? p.stock[V.loc] || 0 : p.total);
  const isMobile = () => window.matchMedia('(max-width: 900px)').matches;
  el.innerHTML = `${pageHead('제품 목록', '', `<button class="btn btn-primary" id="add-p">${icon('plus')} 제품 추가</button>
      <a class="btn hide-m" href="#/t/${S.teamId}/products">${icon('data')} 데이터 관리</a>`)}
    <div class="toolbar"><select class="input" id="iv-loc" aria-label="위치" style="width:170px"><option value="">모든 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+V.loc === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <div class="search-box" style="width:360px;max-width:100%">${icon('search')}<input class="input" id="iv-q" placeholder="이름, 바코드, 속성 검색" value="${esc(V.q)}"></div>
      <button class="btn btn-icon" id="iv-scan" title="바코드 스캔">${icon('scan')}</button>
      <label class="check-label hide-m"><input type="checkbox" class="check" id="iv-stock" ${V.inStock ? 'checked' : ''}> 재고 보유</label>
      <button type="button" class="pk-chip show-m ${V.inStock ? 'on' : ''}" id="iv-stock-m" aria-pressed="${V.inStock}">재고 있는 것만</button>
      <button class="btn btn-icon show-m" id="iv-more" title="더보기">${icon('more')}</button>
      <div class="spacer hide-m"></div><button class="text-btn hide-m" id="iv-refresh">${icon('refresh')} 새로고침</button><button class="text-btn hide-m" id="iv-export">${icon('export')} 엑셀 내보내기</button></div>
    <div class="inv2"><div class="inv-list"><div class="inv-list-head"><button class="text-btn" id="iv-group">묶어보기${V.group ? ': ' + esc(attrList().find((a) => a.key === V.group)?.name || '') : ''} ${icon('caret')}</button>
        <div class="spacer"></div><button class="text-btn" id="iv-sort" title="정렬">${esc(SORTS[V.sort])} ${icon('sort')}</button></div>
      <div class="inv-count" id="iv-count"></div><div id="iv-rows"></div></div>
      <div class="inv-detail" id="iv-detail"></div></div>`;
  const anyImg = S.products.some((p) => p.image);
  const rowHTML = (p) => { const q = qtyOf(p), st = stockState(p, q);
    return `<div class="inv-row ${V.sel === p.id ? 'active' : ''}" data-id="${p.id}">${anyImg ? thumbHTML(p) : ''}
    <div class="ir-main"><div class="ir-name">${esc(p.name)}</div><div class="ir-sub">${esc(productSub(p))}</div></div>
    <div class="ir-end"><div class="ir-qty st-${st.k}">${fmtNum(q)}</div>${stockChip(st)}</div></div>`; };
  const draw = () => {
    const qy = V.q.trim().toLowerCase();
    let list = S.products.filter((p) => matchProduct(p, qy) && (!V.inStock || qtyOf(p) > 0));
    const cmp = { name: (a, b) => a.name.localeCompare(b.name, 'ko'), qtyDesc: (a, b) => qtyOf(b) - qtyOf(a), qtyAsc: (a, b) => qtyOf(a) - qtyOf(b), newest: (a, b) => b.id - a.id }[V.sort];
    list = list.sort(cmp);
    V.lastList = list;
    $('#iv-count', el).innerHTML = `<span>${fmtNum(list.length)}개 품목</span><span>총 ${fmtNum(list.reduce((a, p) => a + qtyOf(p), 0))}</span>`;
    let html = '';
    if (V.group) {
      const a = attrList().find((x) => x.key === V.group);
      const groups = new Map();
      for (const p of list) { const k = attrVal(p, a) || '(없음)'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
      for (const [k, ps] of [...groups].sort((x, y) => x[0].localeCompare(y[0], 'ko')))
        html += `<div class="inv-group"><span>${esc(k)} <span class="muted">${ps.length}</span></span><span>${fmtNum(ps.reduce((s, p) => s + qtyOf(p), 0))}</span></div>` + ps.map(rowHTML).join('');
    } else html = list.map(rowHTML).join('');
    $('#iv-rows', el).innerHTML = html || (S.products.length ? `<div class="empty">${icon('box')}<div>검색 결과가 없습니다.</div></div>`
      : `<div class="empty">${icon('box')}<div>아직 등록된 제품이 없습니다.<br>제품을 추가하면 입고·출고를 기록할 수 있습니다.</div>
        <div class="empty-actions"><button class="btn btn-primary" data-empty="add">${icon('plus')} 제품 추가</button><a class="btn" href="#/t/${S.teamId}/products">${icon('excel')} 엑셀로 가져오기</a></div></div>`);
    $('[data-empty="add"]', el)?.addEventListener('click', () => $('#add-p', el).click());
    if (!isMobile() && (!V.sel || !list.some((p) => p.id === V.sel))) V.sel = list[0]?.id || null;
    $$('.inv-row', el).forEach((r) => r.classList.toggle('active', +r.dataset.id === V.sel));
    detail();
  };
  const detail = async () => {
    const box = $('#iv-detail', el);
    const p = S.products.find((x) => x.id === V.sel);
    if (!p) { box.innerHTML = '<div class="placeholder">제품을 선택하세요.</div>'; return; }
    const st = stockState(p, p.total), maxLoc = Math.max(1, ...S.locations.map((l) => p.stock[l.id] || 0));
    box.innerHTML = `<div class="ivd-head">${thumbHTML(p, true)}
        <div class="ir-main"><div class="ivd-name">${esc(p.name)}</div><div class="ir-sub">${esc(productSub(p))}</div><div class="ir-sub">${esc(p.sku)}${p.barcode ? ' · ' + esc(p.barcode) : ''}</div></div>
        <button class="btn btn-ghost btn-icon" id="ivd-edit" title="제품 편집" aria-label="제품 편집">${icon('edit')}</button></div>
      <div class="ivd-kpis"><div><span>총 재고</span><b class="st-${st.k}">${fmtNum(p.total)}</b>${stockChip(st)}</div>
        <div><span>안전 재고</span><b>${p.safety_stock ? fmtNum(p.safety_stock) : '-'}</b></div>
        <div><span>구매가 / 판매가</span><b class="ivd-price">${won(p.cost)} / ${won(p.price)}</b></div></div>
      <div class="ivd-actions">${['in', 'out', 'move', 'adjust'].map((t) => `<button class="btn" data-go="${t}"><svg class="i" viewBox="0 0 24 24" style="color:${TYPE[t].color}" aria-hidden="true">${ICON_PATHS[TYPE[t].icon]}</svg>${TYPE[t].label}</button>`).join('')}</div>
      <div class="ivd-sec"><span>위치별 재고</span><span>${S.locations.length}곳</span></div>
      ${S.locations.map((l) => { const n = p.stock[l.id] || 0; return `<div class="ivd-loc ${+V.loc === l.id ? 'hl' : ''}"><span class="ivd-lname">${esc(l.name)}</span>
        <span class="ivd-bar" aria-hidden="true"><i style="width:${n > 0 ? Math.max(3, (n / maxLoc) * 100) : 0}%"></i></span><b class="${n < 0 ? 'st-neg' : n === 0 ? 'st-zero' : ''}">${fmtNum(n)}</b></div>`; }).join('')}
      <div class="ivd-sec">최근 히스토리</div><div id="ivd-hist" class="muted" style="padding:12px 16px">불러오는 중…</div>`;
    $('#ivd-edit', box).onclick = () => productModal(p, () => pageInventory(el));
    $$('[data-go]', box).forEach((b) => (b.onclick = () => {
      const t = b.dataset.go, d = getDraft(t);
      if (V.loc) d.location_id = +V.loc;
      if (!d.items.some((i) => i.product_id === p.id)) d.items.push({ product_id: p.id, qty: t === 'adjust' ? (d.location_id ? p.stock[d.location_id] || 0 : 0) : 1 });
      go(`/t/${S.teamId}/${t}`);
    }));
    try {
      const full = await tapi('GET', `/products/${p.id}`);
      if (V.sel !== p.id || !$('#ivd-hist', el)) return;
      $('#ivd-hist', el).outerHTML = full.history.slice(0, 8).map((h) => `<div class="ivd-hrow"><span><b class="c-${h.type}">${TYPE[h.type].label}</b> <span class="muted fs-xs">${fmtDT(h.date)} · ${esc(h.user_name || '')}</span></span>
        <b>${h.type === 'adjust' ? '→ ' + fmtNum(h.qty) : h.type === 'move' ? fmtNum(h.qty) : (h.delta > 0 ? '+' : '') + fmtNum(h.delta)}</b></div>`).join('') || '<div class="muted" style="padding:12px 16px">내역이 없습니다.</div>';
    } catch {}
  };
  draw();
  $('#iv-q', el).oninput = debounce((e) => { V.q = e.target.value; draw(); }, 120);
  $('#iv-loc', el).onchange = (e) => { V.loc = e.target.value; draw(); };
  $('#iv-stock', el).onchange = (e) => { V.inStock = e.target.checked; draw(); };
  $('#iv-stock-m', el).onclick = (e) => { V.inStock = !V.inStock; e.currentTarget.classList.toggle('on', V.inStock); e.currentTarget.setAttribute('aria-pressed', V.inStock); $('#iv-stock', el).checked = V.inStock; draw(); };
  const mt = $('.mobile-top #me-btn-m');
  if (mt) { const b = document.createElement('button'); b.className = 'btn btn-ghost btn-icon m-top-add'; b.setAttribute('aria-label', '제품 추가'); b.innerHTML = icon('plus'); b.onclick = () => $('#add-p', el).click(); mt.before(b); }
  $('#iv-more', el).onclick = (e) => {
    e.stopPropagation();
    popMenu(e.currentTarget, [
      { label: V.inStock ? '재고 있는 제품만 보기 해제' : '재고 있는 제품만 보기', icon: 'filter', active: V.inStock, onClick: () => { V.inStock = !V.inStock; $('#iv-stock', el).checked = V.inStock; draw(); } },
      { label: '새로고침', icon: 'refresh', onClick: () => $('#iv-refresh', el).click() },
      { label: '엑셀 내보내기', icon: 'export', onClick: () => $('#iv-export', el).click() },
      { label: '데이터 관리', icon: 'data', onClick: () => go(`/t/${S.teamId}/products`) },
    ]);
  };
  $('#iv-rows', el).onclick = (e) => {
    const r = e.target.closest('.inv-row'); if (!r) return;
    if (isMobile()) return productDrawer(+r.dataset.id);
    V.sel = +r.dataset.id; $$('.inv-row', el).forEach((x) => x.classList.toggle('active', x === r)); detail();
  };
  $('#iv-group', el).onclick = (e) => { e.stopPropagation(); popMenu(e.currentTarget, [{ label: '묶지 않음', active: !V.group, onClick: () => { V.group = ''; pageInventory(el); } },
    ...attrList().map((a) => ({ label: a.name, active: V.group === a.key, onClick: () => { V.group = a.key; pageInventory(el); } }))]); };
  $('#iv-sort', el).onclick = (e) => { e.stopPropagation(); popMenu(e.currentTarget, Object.entries(SORTS).map(([k, v]) => ({ label: v, active: V.sort === k, onClick: () => { V.sort = k; pageInventory(el); } }))); };
  $('#add-p', el).onclick = () => productModal(null, () => pageInventory(el));
  $('#iv-scan', el).onclick = () => scanModal((code) => {
    const p = findByCode(code);
    if (!p) return toast(`등록되지 않은 바코드: ${code}`, true);
    if (isMobile()) productDrawer(p.id); else { V.q = ''; V.sel = p.id; pageInventory(el); $(`.inv-row[data-id="${p.id}"]`, el)?.scrollIntoView({ block: 'center' }); }
  }, { once: true });
  $('#iv-refresh', el).onclick = async () => { await Promise.all([refreshProducts(), refreshLocations()]); pageInventory(el); toast('최신 재고를 불러왔습니다.'); };
  $('#iv-export', el).onclick = () => {
    const list = V.lastList || S.products;
    exportSheet(V.loc ? `재고현황_${locName(V.loc)}` : '재고현황', list.map((p) => ({
      제품명: p.name, SKU: p.sku, 바코드: p.barcode,
      ...Object.fromEntries(attrList().map((a) => [a.name, attrVal(p, a)])),
      구매가: p.cost, 판매가: p.price,
      ...(V.loc ? { [locName(V.loc)]: p.stock[V.loc] || 0 } : { '총 수량': p.total, ...Object.fromEntries(S.locations.map((l) => [l.name, p.stock[l.id] || 0])) }),
    })));
  };
}

// ---------------- 데이터 관리 › 제품 ----------------
function productCols() {
  return [['image', '사진'], ['sku', 'SKU'], ['barcode', '바코드'], ['cost', '구매가'], ['price', '판매가'], ['brand', '브랜드'], ['category', '카테고리'],
    ...(S.attributes || []).map((a) => ['a' + a.id, a.name]), ['safety', '안전재고'], ['total', '총 수량'], ['locs', '위치별 수량'], ['created', '생성일']];
}
const colOn = (k) => (S.cols[k] === undefined ? (k === 'safety' ? 0 : 1) : S.cols[k]);
const productRow = (p) => ({ 제품명: p.name, SKU: p.sku, 바코드: p.barcode, 구매가: p.cost, 판매가: p.price, 브랜드: p.brand, 카테고리: p.category,
  ...Object.fromEntries((S.attributes || []).map((a) => [a.name, p.attrs?.[a.id] || ''])), 안전재고: p.safety_stock, 메모: p.memo, 총수량: p.total });
function pageProducts(el) {
  S.prodPer ||= 100; S.prodPage ||= 1;
  const draw = () => {
    const qy = S.prodQuery.trim().toLowerCase();
    const { key, dir } = S.prodSort;
    const val = (p) => (/^a\d+$/.test(key) ? p.attrs?.[key.slice(1)] || '' : p[key]);
    const list = S.products.filter((p) => matchProduct(p, qy))
      .sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'number' ? x - y : String(x || '').localeCompare(String(y || ''), 'ko')) * dir; });
    const pages = Math.max(1, Math.ceil(list.length / S.prodPer));
    S.prodPage = Math.min(S.prodPage, pages);
    const startI = (S.prodPage - 1) * S.prodPer, view = list.slice(startI, startI + S.prodPer);
    const arrow = (k) => (S.prodSort.key === k ? (dir > 0 ? ' ↑' : ' ↓') : '');
    const th = (k, label, sortKey = k, cls = '') => (colOn(k) ? `<th class="sortable ${cls}" data-sort="${sortKey}">${esc(label)}${arrow(sortKey)}</th>` : '');
    const attrs = S.attributes || [];
    const allSel = view.length && view.every((p) => S.prodSel.has(p.id)), someSel = view.some((p) => S.prodSel.has(p.id));
    $('#p-table', el).innerHTML = `<thead><tr><th class="chk"><input type="checkbox" id="p-all" aria-label="모두 선택" ${allSel ? 'checked' : ''}></th>
      ${colOn('image') ? '<th style="width:60px">사진</th>' : ''}<th class="sortable split" data-sort="name">제품명${arrow('name')}</th>
      ${th('sku', 'SKU')}${th('barcode', '바코드')}${th('cost', '구매가')}${th('price', '판매가')}${th('brand', '브랜드')}${th('category', '카테고리')}
      ${attrs.map((a) => th('a' + a.id, a.name)).join('')}${th('safety', '안전재고', 'safety_stock')}${th('total', '총 수량', 'total', 'num')}
      ${colOn('locs') ? S.locations.map((l) => `<th class="num">${esc(l.name)}</th>`).join('') : ''}${th('created', '생성일', 'created_at')}</tr></thead>
      <tbody>${view.map((p) => `<tr class="${S.prodSel.has(p.id) ? 'selected' : ''}" data-id="${p.id}"><td class="chk"><input type="checkbox" data-sel="${p.id}" aria-label="${esc(p.name)} 선택" ${S.prodSel.has(p.id) ? 'checked' : ''}></td>
        ${colOn('image') ? `<td>${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : S.products.some((x) => x.image) ? '<div class="thumb"></div>' : ''}</td>` : ''}<td class="name-cell split"><a class="p-name-link" data-edit="${p.id}">${esc(p.name)}</a></td>
        ${colOn('sku') ? `<td>${esc(p.sku)}</td>` : ''}${colOn('barcode') ? `<td>${esc(p.barcode)}</td>` : ''}${colOn('cost') ? `<td class="num">${won(p.cost)}</td>` : ''}${colOn('price') ? `<td class="num">${won(p.price)}</td>` : ''}
        ${colOn('brand') ? `<td>${esc(p.brand)}</td>` : ''}${colOn('category') ? `<td>${esc(p.category)}</td>` : ''}${attrs.map((a) => (colOn('a' + a.id) ? `<td>${esc(p.attrs?.[a.id] || '')}</td>` : '')).join('')}
        ${colOn('safety') ? `<td class="num">${fmtNum(p.safety_stock)}</td>` : ''}${colOn('total') ? `<td class="num qty-strong">${fmtNum(p.total)}</td>` : ''}
        ${colOn('locs') ? S.locations.map((l) => `<td class="num ${negCls(p.stock[l.id])}">${fmtNum(p.stock[l.id] || 0)}</td>`).join('') : ''}${colOn('created') ? `<td>${fmtDate(p.created_at.replace(' ', 'T') + 'Z')}</td>` : ''}</tr>`).join('')
        || `<tr><td colspan="30"><div class="empty">${icon('box')}<div>${S.products.length ? '검색 결과가 없습니다.' : '제품을 추가하거나 엑셀로 가져오세요.'}</div></div></td></tr>`}</tbody>`;
    $('#p-all', el).indeterminate = !allSel && someSel;
    $('#p-pageinfo', el).textContent = `${list.length ? startI + 1 : 0} - ${startI + view.length} / ${fmtNum(list.length)}`;
    $('#p-prev', el).disabled = S.prodPage <= 1; $('#p-next', el).disabled = S.prodPage >= pages;
    // 선택 작업 바
    for (const id of [...S.prodSel]) if (!S.products.some((p) => p.id === id)) S.prodSel.delete(id);
    $('#p-bulk', el).classList.toggle('show', S.prodSel.size > 0);
    $('#p-selcnt', el).textContent = `${fmtNum(S.prodSel.size)}개 선택됨`;
    $('#p-all', el).onchange = (e) => { view.forEach((p) => (e.target.checked ? S.prodSel.add(p.id) : S.prodSel.delete(p.id))); draw(); };
  };
  const selected = () => S.products.filter((p) => S.prodSel.has(p.id));
  el.innerHTML = `${pageHead('제품', '데이터 관리', `<div class="split-btn"><button class="btn btn-primary" id="p-add">${icon('plus')} 제품 추가</button><button class="btn btn-primary btn-caret" id="p-add-more" aria-label="제품 추가 방법 더 보기">${icon('caret')}</button></div>
      <button class="btn" id="p-import">${icon('excel')} 엑셀 가져오기 ${icon('caret', 'caret-sm')}</button><button class="btn btn-icon" id="p-more" aria-label="더보기">${icon('more')}</button>`)}
    <div class="toolbar"><div class="search-box" style="width:440px;max-width:100%">${icon('search')}<input class="input" id="p-q" placeholder="이름, 바코드, 속성 검색" value="${esc(S.prodQuery)}"></div>
      <button class="btn btn-icon" id="p-scan" aria-label="바코드 스캔">${icon('scan')}</button>
      <div class="spacer"></div><button class="text-btn" id="p-export">${icon('export')} 엑셀 내보내기</button><button class="text-btn" id="p-cols">${icon('settings')} 컬럼 설정</button></div>
    <div class="table-wrap"><table class="tbl" id="p-table"></table></div>
    <div class="pager"><span class="muted">보기</span><select class="input" id="p-per" aria-label="쪽당 개수" style="width:80px">${[30, 50, 100, 200].map((n) => `<option ${S.prodPer === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <div class="spacer"></div><span id="p-pageinfo" class="muted"></span><button class="btn btn-sm btn-icon" id="p-prev" aria-label="이전 쪽">${icon('left')}</button><button class="btn btn-sm btn-icon" id="p-next" aria-label="다음 쪽" style="transform:scaleX(-1)">${icon('left')}</button></div>
    <div class="bulk-bar" id="p-bulk"><span class="bb-count" id="p-selcnt"></span>
      <button class="bb-btn" id="bb-edit">${icon('edit')} 수정 ${icon('caret', 'caret-sm')}</button>
      <button class="bb-btn" id="bb-label">${icon('print')} 라벨 인쇄</button>
      <button class="bb-btn" id="bb-export">${icon('export')} 내보내기 ${icon('caret', 'caret-sm')}</button>
      ${can('manager') ? `<button class="bb-btn" id="bb-del">${icon('trash')} 삭제</button>` : ''}
      <button class="bb-btn bb-x" id="bb-clear" title="선택 해제">${icon('x')}</button></div>`;
  draw();
  $('#p-q', el).oninput = debounce((e) => { S.prodQuery = e.target.value; S.prodPage = 1; draw(); }, 120);
  $('#p-per', el).onchange = (e) => { S.prodPer = +e.target.value; S.prodPage = 1; draw(); };
  $('#p-prev', el).onclick = () => { S.prodPage--; draw(); };
  $('#p-next', el).onclick = () => { S.prodPage++; draw(); };
  $('#p-table', el).onclick = (e) => {
    const th = e.target.closest('[data-sort]');
    if (th) { const k = th.dataset.sort; S.prodSort = { key: k, dir: S.prodSort.key === k ? -S.prodSort.dir : 1 }; return draw(); }
    const ed = e.target.closest('[data-edit]');
    if (ed) return productQuickEdit(S.products.find((p) => p.id === +ed.dataset.edit), draw);
    const cb = e.target.closest('[data-sel]');
    if (cb) { const id = +cb.dataset.sel; cb.checked ? S.prodSel.add(id) : S.prodSel.delete(id); return draw(); }
    const tr = e.target.closest('tr[data-id]');
    if (tr && !e.target.closest('.chk')) { const id = +tr.dataset.id; S.prodSel.has(id) ? S.prodSel.delete(id) : S.prodSel.add(id); draw(); }
  };
  $('#p-add', el).onclick = () => productModal(null);
  $('#p-add-more', el).onclick = (e) => { e.stopPropagation(); popMenu(e.currentTarget, [
    { label: '제품 1개 추가', icon: 'plus', onClick: () => productModal(null) },
    { label: '엑셀로 여러 제품 추가', icon: 'excel', onClick: () => importProducts(draw) },
  ]); };
  const template = () => exportSheet('제품_양식', [{ 제품명: '예시 제품', SKU: '', 바코드: '', 구매가: 1000, 판매가: 2000, 브랜드: '', 카테고리: '',
    ...Object.fromEntries((S.attributes || []).map((a) => [a.name, ''])), 안전재고: 0, 메모: '' }]);
  $('#p-import', el).onclick = (e) => { e.stopPropagation(); popMenu(e.currentTarget, [
    { label: '엑셀 파일로 추가·업데이트', icon: 'excel', onClick: () => importProducts(draw) },
    { label: '엑셀 양식 다운로드', icon: 'export', onClick: template },
  ]); };
  $('#p-scan', el).onclick = () => scanModal((code) => { $('#p-q', el).value = S.prodQuery = code; draw(); }, { once: true });
  $('#p-export', el).onclick = () => exportSheet('제품', S.products.map((p) => ({ ...productRow(p), ...Object.fromEntries(S.locations.map((l) => [l.name, p.stock[l.id] || 0])) })));
  $('#p-more', el).onclick = (e) => {
    e.stopPropagation();
    popMenu(e.currentTarget, [
      { label: '속성 관리', icon: 'data', onClick: () => go(`/t/${S.teamId}/attributes`) },
      { label: '현재 페이지 전체 선택', icon: 'list', onClick: () => { $('#p-all', el).checked = true; $('#p-all', el).onchange({ target: { checked: true } }); } },
    ]);
  };
  $('#p-cols', el).onclick = () => modal({
    title: '컬럼 설정',
    body: productCols().map(([k, v]) => `<label class="pick-row"><input type="checkbox" class="check" data-col="${k}" ${colOn(k) ? 'checked' : ''}><div class="grow">${esc(v)}</div></label>`).join(''),
    foot: '<button class="btn btn-primary" data-close>완료</button>',
    onMount: (m) => { m.onchange = (e) => { S.cols[e.target.dataset.col] = e.target.checked ? 1 : 0; localStorage.setItem('sb_cols', JSON.stringify(S.cols)); draw(); }; },
  });
  // ----- 선택 작업 바 -----
  $('#bb-clear', el).onclick = () => { S.prodSel.clear(); draw(); };
  $('#bb-label', el).onclick = () => { S.labelSel = new Map([...S.prodSel].map((id) => [id, 1])); go(`/t/${S.teamId}/labels`); };
  $('#bb-del', el)?.addEventListener('click', async () => {
    if (!(await confirmBox(`선택한 ${S.prodSel.size}개 제품을 삭제할까요?<br><span class="muted">재고 정보도 함께 삭제됩니다. 히스토리는 유지됩니다.</span>`, { ok: '삭제', danger: true }))) return;
    try { await tapi('POST', '/products/delete', { ids: [...S.prodSel] }); S.prodSel.clear(); await refreshProducts(); draw(); toast('삭제했습니다.'); } catch (e) { errToast(e); }
  });
  $('#bb-edit', el).onclick = (e) => {
    e.stopPropagation();
    const fields = [['name', '이름', 'text'], ['image', '사진', 'image'], ['cost', '구매가', 'money'], ['price', '판매가', 'money'], ['brand', '브랜드', 'text'], ['category', '카테고리', 'text'],
      ...(S.attributes || []).map((a) => [`attr:${a.id}`, a.name, 'text']), ['safety_stock', '안전재고', 'number']];
    popMenu(e.currentTarget, [
      { label: '바코드 자동 생성', icon: 'barcode', onClick: () => bulkBarcode() },
      '-',
      ...fields.map(([f, label, type]) => ({ label: `${label} 수정`, onClick: () => bulkEditModal(f, label, type) })),
    ], { up: true });
  };
  const bulkSend = async (field, value) => {
    const r = await tapi('POST', '/products/bulk', { ids: [...S.prodSel], field, value });
    await refreshProducts(); draw(); toast(`${fmtNum(r.updated)}개 제품을 수정했습니다.`);
  };
  const bulkBarcode = async () => {
    const n = S.prodSel.size, has = selected().filter((p) => p.barcode).length;
    if (!(await confirmBox(`선택된 제품 ${n}개에 새 바코드를 만들까요?${has ? `<br><span class="muted">이미 바코드가 있는 ${has}개 제품도 새 바코드로 바뀝니다.</span>` : ''}`, { ok: '생성' }))) return;
    try { await bulkSend('barcode_auto'); } catch (er) { errToast(er); }
  };
  const bulkEditModal = (field, label, type) => {
    let image = '';
    const n = S.prodSel.size;
    const listVals = field === 'brand' || field === 'category' ? S.products.map((x) => x[field]) : field.startsWith('attr:') ? S.products.map((x) => x.attrs?.[field.slice(5)]) : [];
    modal({
      title: `${label} 수정`,
      body: (type === 'image' ? `<div class="pf-photo" id="be-img" style="width:110px;height:110px;margin:0 auto"><span class="cam">${icon('camera')}</span></div>`
        : type === 'money' ? `<div class="pf-money"><span>₩</span><input class="input" id="be-val" type="number" min="0" placeholder="0"></div>`
        : `<input class="input" id="be-val" ${type === 'number' ? 'type="number" min="0"' : ''} placeholder="${esc(label)}" list="be-dl"><datalist id="be-dl">${[...new Set(listVals.filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`)
        + `<p class="muted" style="text-align:center;font-size:13px;margin:12px 0 0">선택된 제품 ${fmtNum(n)}개의 ${esc(label)}을(를) 한 번에 변경합니다.${type === 'text' && field !== 'name' ? '<br>비워두면 값이 지워집니다.' : ''}</p>`,
      foot: '<button class="btn btn-primary" id="be-ok">수정 완료</button>',
      onMount: (m, close) => {
        $('#be-val', m)?.focus();
        $('#be-img', m)?.addEventListener('click', async () => {
          const f = await pickFile('image/*'); if (!f) return;
          image = await resizeImage(f, 320); $('#be-img', m).innerHTML = `<img src="${esc(image)}">`;
        });
        const submit = async () => {
          const value = type === 'image' ? image : $('#be-val', m).value;
          if (field === 'name' && !value.trim()) return toast('이름을 입력하세요.', true);
          try { await bulkSend(field, type === 'money' || type === 'number' ? +value || 0 : value); close(); } catch (er) { errToast(er); }
        };
        $('#be-ok', m).onclick = submit;
        $('#be-val', m)?.addEventListener('keydown', (ev) => ev.key === 'Enter' && submit());
      },
    });
  };
  $('#bb-export', el).onclick = (e) => {
    e.stopPropagation();
    popMenu(e.currentTarget, [
      { label: '엑셀 내보내기', icon: 'excel', onClick: () => exportSheet('제품_선택', selected().map((p) => ({ ...productRow(p), ...Object.fromEntries(S.locations.map((l) => [l.name, p.stock[l.id] || 0])) }))) },
      { label: '사진 일괄 다운로드', icon: 'export', onClick: () => downloadPhotos(selected()) },
      { label: 'HTML로 내보내기', icon: 'list', onClick: () => exportHtml(selected()) },
    ], { up: true });
  };
}
// 사진 주소(/img/…)를 실제 데이터로 (내보내기 파일 안에 넣기 위해)
async function imageDataURL(src) {
  if (!src || src.startsWith('data:')) return src || '';
  const blob = await (await fetch(src)).blob();
  return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
}
async function downloadPhotos(list) {
  const withImg = list.filter((p) => p.image);
  if (!withImg.length) return toast('선택한 제품에 사진이 없습니다.', true);
  const safe = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  const used = new Set();
  const files = await Promise.all(withImg.map(async (p) => {
    const [head, b64] = (await imageDataURL(p.image)).split(',');
    const ext = /png/.test(head) ? 'png' : 'jpg';
    let name = `${safe(p.name)}_${safe(p.sku)}.${ext}`; while (used.has(name)) name = '_' + name; used.add(name);
    return { name, data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) };
  }));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(window.SimpleXlsx.zip(files, 'application/zip'));
  a.download = `제품사진_${fmtDate(new Date())}.zip`;
  document.body.appendChild(a); a.click(); a.remove();
  toast(`사진 ${withImg.length}장을 내려받았습니다.${withImg.length < list.length ? ` (사진 없는 제품 ${list.length - withImg.length}개 제외)` : ''}`);
}
async function exportHtml(list) {
  list = await Promise.all(list.map(async (p) => (p.image ? { ...p, image: await imageDataURL(p.image) } : p)));
  const cols = attrList();
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>제품 목록</title><style>
    body{font-family:-apple-system,'Malgun Gothic',sans-serif;margin:24px;color:#1f2329}h1{font-size:20px}table{border-collapse:collapse;width:100%;font-size:13px}
    th,td{border:1px solid #e5e8eb;padding:6px 8px;text-align:left;vertical-align:middle}th{background:#f4f6f8}td.n{text-align:right}img{width:48px;height:48px;object-fit:cover;border-radius:4px}
    @media print{body{margin:0}}</style></head><body><h1>${esc(S.team.name)} · 제품 목록 (${list.length}개)</h1><p>${fmtDT(new Date().toISOString())}</p>
    <table><thead><tr><th>사진</th><th>제품명</th><th>SKU</th><th>바코드</th>${cols.map((a) => `<th>${esc(a.name)}</th>`).join('')}<th>구매가</th><th>판매가</th><th>총 수량</th>
    ${S.locations.map((l) => `<th>${esc(l.name)}</th>`).join('')}</tr></thead><tbody>${list.map((p) => `<tr><td>${p.image ? `<img src="${esc(p.image)}">` : ''}</td><td>${esc(p.name)}</td><td>${esc(p.sku)}</td><td>${esc(p.barcode)}</td>
    ${cols.map((a) => `<td>${esc(attrVal(p, a))}</td>`).join('')}<td class="n">${won(p.cost)}</td><td class="n">${won(p.price)}</td><td class="n">${fmtNum(p.total)}</td>
    ${S.locations.map((l) => `<td class="n">${fmtNum(p.stock[l.id] || 0)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  a.download = `제품목록_${fmtDate(new Date())}.html`;
  document.body.appendChild(a); a.click(); a.remove();
}
// 제품명 클릭 → 빠른 수정 창
function productQuickEdit(p, after) {
  const v = { ...p, attrs: { ...(p.attrs || {}) } };
  const opts = (vals) => [...new Set(vals.filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('');
  const row = (label, key, val, list = '') => `<div class="pf-row"><label>${esc(label)}</label><div><input class="input" data-k="${key}" ${list ? `list="qe-${key}"` : ''} value="${esc(val)}" placeholder="텍스트 입력">${list ? `<datalist id="qe-${key}">${list}</datalist>` : ''}</div></div>`;
  modal({
    title: '제품 수정', wide: true,
    body: `<div class="pf-top"><div class="pf-fields">
        <div class="pf-row"><label class="req">SKU</label><div class="pf-inline"><input class="input" data-k="sku" value="${esc(v.sku)}"><button class="btn" id="qe-sku">자동 생성</button></div></div>
        <div class="pf-row"><label class="req">제품명</label><div><input class="input" data-k="name" value="${esc(v.name)}"></div></div>
        <div class="pf-row"><label>바코드</label><div class="pf-inline"><input class="input" data-k="barcode" value="${esc(v.barcode)}"><button class="btn btn-icon" id="qe-scan">${icon('scan')}</button><button class="btn" id="qe-bc">자동 생성</button></div></div>
      </div><div class="pf-photo" id="qe-photo">${v.image ? `<img src="${esc(v.image)}">` : `<span class="cam">${icon('camera')}</span>`}</div></div>
      <hr class="qe-hr">
      ${row('브랜드', 'brand', v.brand, opts(S.products.map((x) => x.brand)))}${row('카테고리', 'category', v.category, opts(S.products.map((x) => x.category)))}
      ${(S.attributes || []).map((a) => row(a.name, 'attr' + a.id, v.attrs[a.id] || '', opts(S.products.map((x) => x.attrs?.[a.id])))).join('')}
      <hr class="qe-hr">
      <div class="pf-row"><label>구매가</label><div class="pf-money"><span>₩</span><input class="input" data-k="cost" type="number" min="0" value="${esc(v.cost)}"></div></div>
      <div class="pf-row"><label>판매가</label><div class="pf-money"><span>₩</span><input class="input" data-k="price" type="number" min="0" value="${esc(v.price)}"></div></div>`,
    foot: `<button class="btn" id="qe-full">제품 정보 보기</button><div style="flex:1"></div><button class="btn btn-primary" id="qe-save">수정 완료</button>`,
    onMount: (m, close) => {
      m.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; if (k.startsWith('attr')) v.attrs[k.slice(4)] = e.target.value; else v[k] = e.target.value; });
      const setVal = (k, x) => { v[k] = x; $(`[data-k=${k}]`, m).value = x; };
      $('#qe-sku', m).onclick = () => setVal('sku', genSku());
      $('#qe-bc', m).onclick = () => setVal('barcode', genBarcode());
      $('#qe-scan', m).onclick = () => scanModal((code) => setVal('barcode', scanValue(code)), { once: true });
      $('#qe-photo', m).onclick = async () => {
        const f = await pickFile('image/*'); if (!f) return;
        v.image = await resizeImage(f, 320); $('#qe-photo', m).innerHTML = `<img src="${esc(v.image)}">`;
      };
      $('#qe-full', m).onclick = () => { close(); productModal(p); };
      $('#qe-save', m).onclick = async () => {
        if (!String(v.sku).trim() || !String(v.name).trim()) return toast('SKU와 제품명을 입력하세요.', true);
        try { await tapi('PUT', `/products/${p.id}`, { ...v, cost: +v.cost || 0, price: +v.price || 0 }); await refreshProducts(); close(); toast('저장했습니다.'); after && after(); } catch (e) { errToast(e); }
      };
    },
  });
}
async function importProducts(after) {
  const f = await pickFile(); if (!f) return;
  try {
    const rows = (await readSheet(f)).map((r) => ({
      name: pickVal(r, '제품명', 'name', '상품명', '품명'), sku: pickVal(r, 'SKU'), barcode: pickVal(r, '바코드', 'barcode'),
      cost: pickVal(r, '구매가', 'cost', '원가') || 0, price: pickVal(r, '판매가', 'price') || 0, brand: pickVal(r, '브랜드', 'brand'),
      category: pickVal(r, '카테고리', 'category', '분류'), safety_stock: pickVal(r, '안전재고', 'safety_stock') || 0, memo: pickVal(r, '메모', 'memo'),
      attrs: Object.fromEntries((S.attributes || []).map((a) => [a.id, pickVal(r, a.name)]).filter(([, v]) => v)),
    })).filter((r) => r.name);
    if (!rows.length) return toast('가져올 제품이 없습니다. 첫 행에 "제품명" 열이 있어야 합니다.', true);
    if (!(await confirmBox(`${rows.length}개 제품을 가져올까요?<br><span class="muted">SKU가 같은 기존 제품은 정보가 업데이트됩니다. 속성 열은 속성 이름과 같으면 함께 가져옵니다.</span>`, { ok: '가져오기' }))) return;
    const r = await tapi('POST', '/products/import', { rows });
    await refreshProducts(); toast(`추가 ${r.created}개 · 업데이트 ${r.updated}개`); after && after();
  } catch (e) { errToast(e); }
}

// ---------------- 속성 ----------------
function pageAttributes(el) {
  el.innerHTML = `${pageHead('속성', '데이터 관리')}<p class="muted" style="margin-top:-8px">제품에 붙일 정보 항목입니다. 추가한 속성은 제품 등록·검색·묶어보기·엑셀에 사용됩니다.</p>
    <div class="table-wrap"><table class="tbl" style="min-width:420px"><thead><tr><th style="width:40px"></th><th>이름</th><th>종류</th><th style="width:150px"></th></tr></thead>
    <tbody>${attrList().map((a) => `<tr><td class="muted">≡</td><td class="name-cell">${esc(a.name)}</td><td>텍스트</td>
      <td class="ta-r">${a.builtin ? '<span class="badge gray">기본</span>' : can('manager') ? `<button class="btn btn-sm" data-ren="${a.id}">수정</button> <button class="btn btn-sm btn-danger" data-del="${a.id}">삭제</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    ${can('manager') ? `<div style="text-align:center;padding:14px"><button class="link" id="at-add">${icon('plus')} 항목 추가</button></div>` : ''}`;
  const edit = (a) => modal({
    title: a ? '속성 수정' : '속성 추가',
    body: `<div class="field"><label class="req">속성 이름</label><input class="input" id="at-name" value="${esc(a?.name || '')}" placeholder="예: 타입, 총량, 원산지"></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="at-save">저장</button>',
    onMount: (m, close) => {
      const inp = $('#at-name', m); inp.focus();
      const save = async () => {
        try { a ? await tapi('PUT', `/attributes/${a.id}`, { name: inp.value }) : await tapi('POST', '/attributes', { name: inp.value }); await refreshAttributes(); close(); pageAttributes(el); } catch (e) { errToast(e); }
      };
      $('#at-save', m).onclick = save; inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) save(); };
    },
  });
  $('#at-add', el)?.addEventListener('click', () => edit());
  $$('[data-ren]', el).forEach((b) => (b.onclick = () => edit(S.attributes.find((a) => a.id === +b.dataset.ren))));
  $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox('이 속성을 삭제할까요?<br><span class="muted">모든 제품에서 이 속성 값이 함께 삭제됩니다.</span>', { ok: '삭제', danger: true }))) return;
    try { await tapi('DELETE', `/attributes/${b.dataset.del}`); await Promise.all([refreshAttributes(), refreshProducts()]); pageAttributes(el); } catch (e) { errToast(e); }
  }));
}

// ---------------- 위치 ----------------
function pageLocations(el) {
  let qy = '';
  el.innerHTML = `${pageHead('위치', '데이터 관리', can('manager') ? `<button class="btn btn-primary" id="l-add">${icon('plus')} 위치 추가</button>` : '')}
    <div class="toolbar"><div class="search-box" style="width:320px;max-width:100%">${icon('search')}<input class="input" id="l-q" placeholder="위치 검색"></div>
      <div class="spacer"></div><button class="text-btn" id="l-export">${icon('export')} 엑셀 내보내기</button></div>
    <div class="table-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>이름</th><th>메모</th><th class="num">보유 품목</th><th class="num">재고 수량</th><th style="width:140px"></th></tr></thead><tbody id="l-body"></tbody></table></div>`;
  const draw = () => {
    $('#l-body', el).innerHTML = S.locations.filter((l) => matchText([l.name, l.memo], qy)).map((l) => `<tr><td class="name-cell">${esc(l.name)}</td><td>${esc(l.memo)}</td>
      <td class="num">${fmtNum(l.product_count)}</td><td class="num qty-strong">${fmtNum(l.total_qty)}</td>
      <td class="ta-r">${can('manager') ? `<button class="btn btn-sm" data-edit="${l.id}">수정</button> <button class="btn btn-sm btn-danger" data-del="${l.id}">삭제</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="5"><div class="empty">검색 결과가 없습니다.</div></td></tr>';
  };
  draw();
  $('#l-q', el).oninput = (e) => { qy = e.target.value.trim().toLowerCase(); draw(); };
  $('#l-export', el).onclick = () => exportSheet('위치', S.locations.map((l) => ({ 이름: l.name, 메모: l.memo, 보유품목: l.product_count, 재고수량: l.total_qty })));
  const edit = (l) => modal({
    title: l ? '위치 수정' : '위치 추가',
    body: `<div class="field"><label class="req">위치명</label><input class="input" id="l-name" value="${esc(l?.name || '')}" placeholder="예: 월산리 창고"></div>
      <div class="field"><label>메모</label><input class="input" id="l-memo" value="${esc(l?.memo || '')}" placeholder="주소 등"></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="l-save">저장</button>',
    onMount: (m, close) => {
      $('#l-name', m).focus();
      $('#l-save', m).onclick = async () => {
        const body = { name: $('#l-name', m).value, memo: $('#l-memo', m).value };
        try { l ? await tapi('PUT', `/locations/${l.id}`, body) : await tapi('POST', '/locations', body); await refreshLocations(); close(); pageLocations(el); } catch (e) { errToast(e); }
      };
    },
  });
  $('#l-add', el)?.addEventListener('click', () => edit());
  $('#l-body', el).onclick = async (e) => {
    const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
    if (ed) edit(S.locations.find((l) => l.id === +ed.dataset.edit));
    if (del) {
      if (!(await confirmBox('이 위치를 삭제할까요?', { ok: '삭제', danger: true }))) return;
      try { await tapi('DELETE', `/locations/${del.dataset.del}`); await Promise.all([refreshLocations(), refreshProducts()]); pageLocations(el); } catch (er) { errToast(er); }
    }
  };
}

// ---------------- 거래처 ----------------
const KIND = { supplier: '공급처', customer: '고객', both: '공급처·고객' };
function partnerModal(p, after) {
  p = p || {};
  modal({
    title: p.id ? '거래처 수정' : '거래처 추가',
    body: `<div class="field"><label>종류</label><select class="input" name="kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${(p.kind || 'both') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label class="req">이름</label><input class="input" name="name" value="${esc(p.name || '')}"></div>
      <div class="grid-2"><div class="field"><label>담당자</label><input class="input" name="contact" value="${esc(p.contact || '')}"></div>
      <div class="field"><label>전화번호</label><input class="input" name="phone" value="${esc(p.phone || '')}"></div></div>
      <div class="field"><label>이메일</label><input class="input" name="email" value="${esc(p.email || '')}"></div>
      <div class="field"><label>주소</label><input class="input" name="address" value="${esc(p.address || '')}"></div>
      <div class="field"><label>메모</label><textarea class="input" name="memo" rows="2">${esc(p.memo || '')}</textarea></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="pt-save">저장</button>',
    onMount: (m, close) => {
      $('[name=name]', m).focus();
      $('#pt-save', m).onclick = async () => {
        const body = Object.fromEntries($$('[name]', m).map((i) => [i.name, i.value]));
        if (!body.name.trim()) return fieldError($('[name=name]', m), '거래처 이름을 입력하세요.');
        try { const r = p.id ? await tapi('PUT', `/partners/${p.id}`, body) : await tapi('POST', '/partners', body); close(); after && after(r.id || p.id); } catch (e) { errToast(e); }
      };
    },
  });
}
function pagePartners(el) {
  let qy = '';
  el.innerHTML = `${pageHead('거래처', '데이터 관리', `<button class="btn btn-primary" id="pt-add">${icon('plus')} 거래처 추가</button>`)}
    <div class="toolbar"><div class="search-box" style="width:360px;max-width:100%">${icon('search')}<input class="input" id="pt-q" placeholder="이름, 전화번호, 이메일, 주소, 메모 검색"></div>
      <div class="spacer"></div><button class="text-btn" id="pt-export">${icon('export')} 엑셀 내보내기</button></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>종류</th><th>이름</th><th>담당자</th><th>전화번호</th><th>이메일</th><th>주소</th><th>메모</th><th style="width:60px"></th></tr></thead><tbody id="pt-body"></tbody></table></div>`;
  const draw = () => {
    const list = S.partners.filter((p) => matchText([p.name, p.contact, p.phone, p.email, p.address, p.memo], qy));
    $('#pt-body', el).innerHTML = list.map((p) => `<tr class="clickable" data-id="${p.id}"><td><span class="badge ${p.kind === 'customer' ? 'red' : p.kind === 'supplier' ? '' : 'gray'}">${KIND[p.kind]}</span></td>
      <td class="name-cell">${esc(p.name)}</td><td>${esc(p.contact)}</td><td>${esc(p.phone)}</td><td>${esc(p.email)}</td><td>${esc(p.address)}</td><td>${esc(p.memo)}</td>
      <td><button class="btn btn-sm btn-ghost btn-danger" data-del="${p.id}" aria-label="삭제">${icon('trash')}</button></td></tr>`).join('')
      || `<tr><td colspan="8"><div class="empty">${icon('partner')}<div>${S.partners.length ? '검색 결과가 없습니다.' : '등록된 거래처가 없습니다.'}</div></div></td></tr>`;
  };
  draw();
  const reload = async () => { S.partners = await tapi('GET', '/partners'); draw(); };
  $('#pt-q', el).oninput = (e) => { qy = e.target.value.trim().toLowerCase(); draw(); };
  $('#pt-add', el).onclick = () => partnerModal(null, reload);
  $('#pt-export', el).onclick = () => exportSheet('거래처', S.partners.map((p) => ({ 종류: KIND[p.kind], 이름: p.name, 담당자: p.contact, 전화번호: p.phone, 이메일: p.email, 주소: p.address, 메모: p.memo })));
  $('#pt-body', el).onclick = async (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { if (await confirmBox('이 거래처를 삭제할까요?', { ok: '삭제', danger: true })) { await tapi('DELETE', `/partners/${del.dataset.del}`); reload(); } return; }
    const tr = e.target.closest('tr[data-id]');
    if (tr) partnerModal(S.partners.find((p) => p.id === +tr.dataset.id), reload);
  };
}

// ---------------- 구매 & 판매 ----------------
const OK = {
  purchase: { label: '구매', list: 'purchases', page: 'purchase', done: '입고', doc: '발주서', partner: '공급처', pkind: 'supplier', tx: 'in', ret: 'out', priceKey: 'cost', priceLabel: '구매 단가',
    dateLabel: '발주일', noLabel: '발주 번호', amountLabel: '총액', newLabel: '발주서 작성' },
  sale: { label: '판매', list: 'sales', page: 'sale', done: '출고', doc: '판매서', partner: '고객', pkind: 'customer', tx: 'out', ret: 'in', priceKey: 'price', priceLabel: '판매 단가',
    dateLabel: '판매일', noLabel: '주문 번호', amountLabel: '총액', newLabel: '판매서 작성' },
  return: { label: '반품', list: 'returns', page: 'return', done: '입고', doc: '반품서', partner: '고객', pkind: 'customer', tx: 'in', ret: 'out', priceKey: 'price', priceLabel: '환불 단가',
    dateLabel: '반품일', noLabel: '반품 번호', amountLabel: '환불액', newLabel: '반품서 작성' },
};
const kindOfPage = (page) => (/^purchases?$/.test(page) ? 'purchase' : /^returns?$/.test(page) ? 'return' : 'sale');
const ORDER_ST = ['draft', 'open', 'partial', 'done', 'canceled'];
const stLabel = (st, kind) => ({ draft: '임시 저장', open: `${OK[kind].done} 대기`, partial: `부분 ${OK[kind].done}`, done: `${OK[kind].done} 완료`, canceled: '취소' }[st] || st);
const stBadge = (st, kind) => `<span class="badge st st-${st}">${stLabel(st, kind)}</span>`;
const today = () => dateInput(new Date());
const partnersFor = (kind) => S.partners.filter((p) => p.kind === 'both' || p.kind === OK[kind].pkind);

// 제품 검색 입력 (드롭다운) — 주문서 작성용
function productPicker(box, { onPick, meta = () => '' }) {
  box.innerHTML = `<div class="prod-search">${icon('search')}<input class="input" placeholder="제품명·바코드·브랜드 등으로 검색, Enter로 추가" autocomplete="off"><div class="dropdown hidden"></div></div>`;
  const inp = $('input', box), drop = $('.dropdown', box);
  let hl = 0, results = [], moved = false;
  const show = () => {
    const qy = inp.value.trim().toLowerCase();
    results = S.products.filter((p) => matchProduct(p, qy)).slice(0, 40); hl = 0; moved = false;
    drop.innerHTML = results.length ? results.map((p, i) => `<div class="opt ${i === hl ? 'hl' : ''}" data-pid="${p.id}"><div class="o-main"><div>${esc(p.name)}</div><div class="o-sub">${esc(productInfo(p))}</div></div>
      <div class="o-qty">${meta(p)}</div></div>`).join('') : '<div class="opt muted">검색 결과가 없습니다.</div>';
    drop.classList.remove('hidden');
  };
  const pick = (p) => { if (!p) return; inp.value = ''; drop.classList.add('hidden'); onPick(p); };
  inp.onclick = show; inp.oninput = show;
  inp.onblur = () => setTimeout(() => drop.classList.add('hidden'), 150);
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); moved = true; hl = Math.max(0, Math.min(results.length - 1, hl + (e.key === 'ArrowDown' ? 1 : -1)));
      $$('.opt', drop).forEach((o, i) => o.classList.toggle('hl', i === hl)); $$('.opt', drop)[hl]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enterPick(inp, results, hl, moved, pick); }
    else if (e.key === 'Escape') drop.classList.add('hidden');
  };
  drop.onmousedown = (e) => { const o = e.target.closest('[data-pid]'); if (o) { e.preventDefault(); pick(S.products.find((p) => p.id === +o.dataset.pid)); } };
  return inp;
}

// 목록
// ---------------- 홈 (휴대폰 첫 화면) ----------------
async function pageHome(el) {
  const total = S.products.reduce((a, p) => a + p.total, 0);
  const low = S.products.filter((p) => p.safety_stock > 0 && p.total < p.safety_stock);
  const acts = [['in', '들어온 재고 기록'], ['out', '나간 재고 기록'], ['move', '위치 옮기기'], ['adjust', '실사·증감 맞추기']];
  el.innerHTML = `<h1 class="sr-only">${esc(S.team.name)} 홈</h1><div class="home">
    ${S.products.length ? '' : `<section class="card home-start"><h2>첫 제품을 등록해 보세요</h2>
      <p class="muted">제품을 등록하면 바코드로 입고·출고를 기록하고 재고를 위치별로 볼 수 있습니다.</p>
      <div class="empty-actions"><button class="btn btn-primary" id="hm-first">${icon('plus')} 제품 추가</button><a class="btn" href="#/t/${S.teamId}/products">${icon('excel')} 엑셀로 가져오기</a></div></section>`}
    <section class="card home-sum" aria-label="오늘 요약">
      <div><span>총 재고</span><b>${fmtNum(total)}</b></div>
      <div class="c-in"><span>오늘 입고</span><b id="hm-in">-</b></div>
      <div class="c-out"><span>오늘 출고</span><b id="hm-out">-</b></div></section>
    <form class="home-search" role="search"><div class="search-box">${icon('search')}<input class="input" id="hm-q" placeholder="제품 검색 또는 바코드" enterkeyhint="search" aria-label="제품 검색"></div>
      <button type="button" class="btn btn-icon" id="hm-scan" aria-label="바코드 스캔">${icon('scan')}</button></form>
    <nav class="home-acts" aria-label="재고 기록">${acts.map(([t, d]) => `<a class="home-act" href="#/t/${S.teamId}/${t}">
      <span class="ha-ico ha-${t}">${icon(TYPE[t].icon)}</span><span class="ha-txt"><b>${TYPE[t].label}</b><small>${d}</small></span></a>`).join('')}</nav>
    <section class="card home-list"><h2 class="h3">확인할 일</h2><div id="hm-todo"><div class="muted">불러오는 중…</div></div></section>
    <section class="card home-list"><h2 class="h3">최근 기록 <a class="link hl-more" href="#/t/${S.teamId}/history">전체 보기</a></h2><div id="hm-recent"><div class="muted">불러오는 중…</div></div></section>
    <section class="card home-list"><h2 class="h3">바로가기</h2>
      <a class="home-row" href="javascript:void 0" id="hm-add">${icon('plus')}<span>제품 추가</span>${icon('arrowRight', 'hr-go')}</a>
      <a class="home-row" href="#/t/${S.teamId}/purchases">${icon('cart')}<span>구매 (발주서)</span>${icon('arrowRight', 'hr-go')}</a>
      <a class="home-row" href="#/t/${S.teamId}/sales">${icon('doc')}<span>판매 (판매서)</span>${icon('arrowRight', 'hr-go')}</a>
      <a class="home-row" href="#/t/${S.teamId}/counts">${icon('check')}<span>재고 조사</span>${icon('arrowRight', 'hr-go')}</a>
      <a class="home-row" href="#/t/${S.teamId}/past">${icon('calendar')}<span>과거 수량 조회</span>${icon('arrowRight', 'hr-go')}</a></section>
  </div>`;
  const openFound = (code) => {
    const p = findByCode(code);
    if (p) return productDrawer(p.id);
    if (looksLikeCode(code)) return toast(`등록되지 않은 바코드: ${code}`, true);
    (S.inv ||= { loc: '', q: '', inStock: false, group: '', sort: 'name', sel: null }).q = code;
    go(`/t/${S.teamId}/inventory`);
  };
  $('.home-search', el).onsubmit = (e) => { e.preventDefault(); const v = $('#hm-q', el).value.trim(); if (v) openFound(v); else go(`/t/${S.teamId}/inventory`); };
  $('#hm-scan', el).onclick = () => scanModal((code) => openFound(code), { once: true });
  S.scanPage = openFound;
  $('#hm-add', el).onclick = () => productModal(null, () => go(`/t/${S.teamId}/home`));
  $('#hm-first', el)?.addEventListener('click', () => $('#hm-add', el).click());
  const start = new Date(); start.setHours(0, 0, 0, 0);
  try {
    const [today, recent, po, so, counts] = await Promise.all([
      tapi('GET', `/transactions?from=${start.toISOString()}&limit=2000`), tapi('GET', '/transactions?limit=5'),
      tapi('GET', '/orders?kind=purchase'), tapi('GET', '/orders?kind=sale'), tapi('GET', '/counts').catch(() => [])]);
    if (!el.isConnected || !$('#hm-in', el)) return;
    const sumOf = (t) => today.filter((r) => r.type === t).reduce((a, r) => a + (r.total_qty || 0), 0);
    $('#hm-in', el).textContent = fmtNum(sumOf('in')); $('#hm-out', el).textContent = fmtNum(sumOf('out'));
    const waitP = po.filter((o) => o.status === 'open' || o.status === 'partial').length;
    const waitS = so.filter((o) => o.status === 'open' || o.status === 'partial').length;
    const counting = counts.filter((c) => c.status === 'counting');
    // 누르면 그 상태 탭이 열리게: 대기만 있으면 '대기', 부분만 있으면 '부분', 섞여 있으면 전체
    const tabOf = (list) => { const o = list.filter((x) => x.status === 'open').length, p = list.filter((x) => x.status === 'partial').length; return p === 0 ? 'open' : o === 0 ? 'partial' : ''; };
    const todo = [
      low.length && `<a class="home-row warn" href="#/t/${S.teamId}/lowstock">${icon('box')}<span>재고 부족 <b>${fmtNum(low.length)}</b>개 제품</span>${icon('arrowRight', 'hr-go')}</a>`,
      counting.length && `<a class="home-row" href="${counting.length === 1 ? `#/t/${S.teamId}/count/${counting[0].id}` : `#/t/${S.teamId}/counts`}" data-todo="counts">${icon('check')}<span>진행 중인 재고 조사 <b>${fmtNum(counting.length)}</b>건${counting.length === 1 ? ` <small class="muted">${esc(counting[0].title)}</small>` : ''}</span>${icon('arrowRight', 'hr-go')}</a>`,
      waitP && `<a class="home-row" href="#/t/${S.teamId}/purchases" data-todo="purchase:${tabOf(po)}">${icon('in')}<span>입고 기다리는 발주서 <b>${fmtNum(waitP)}</b>건</span>${icon('arrowRight', 'hr-go')}</a>`,
      waitS && `<a class="home-row" href="#/t/${S.teamId}/sales" data-todo="sale:${tabOf(so)}">${icon('out')}<span>출고 기다리는 판매서 <b>${fmtNum(waitS)}</b>건</span>${icon('arrowRight', 'hr-go')}</a>`,
    ].filter(Boolean);
    $('#hm-todo', el).innerHTML = todo.join('') || '<div class="muted home-none">지금 확인할 일이 없습니다.</div>';
    $$('#hm-todo [data-todo]', el).forEach((a) => (a.onclick = () => {
      const [k, st] = a.dataset.todo.split(':');
      if (k === 'counts') (S.countF ||= { st: '' }).st = 'counting';
      else Object.assign(ordFilter(k), { status: st, period: 'all', q: '', extra: [], partner: '', user: '', overdue: false, page: 0 });
    }));
    $('#hm-recent', el).innerHTML = recent.map((t) => `<a class="home-row" href="#/t/${S.teamId}/history" data-hx="${t.id}">
        <span class="hr-type c-${t.type}">${TYPE[t.type].label}</span><span class="hr-main"><span>${esc(t.product_names || '')}${t.item_count > 3 ? ` 외 ${t.item_count - 3}개` : ''}</span>
        <small>${fmtDT(t.date)}, ${esc(t.user_name || '')}</small></span>${icon('arrowRight', 'hr-go')}</a>`).join('')
      || `<div class="muted home-none">아직 기록이 없습니다. 위에서 입고나 출고를 기록해 보세요.</div>`;
    $$('[data-hx]', el).forEach((a) => (a.onclick = () => { Object.assign(S.hist, { selected: +a.dataset.hx, openOnLoad: true, period: 'all', type: '', location: '', user: '', partner: '' }); }));
  } catch (e) { errToast(e); }
}

// ---------------- 구매·판매·반품 목록 (v8.18) ----------------
// 할인·세금 계산은 서버 lineCalc 와 같은 규칙: 할인 → (세금 포함이면 공급가 역산) → 세금
const r2c = (x) => Math.round(x * 100) / 100;
function orderLineCalc(i, o) {
  const gross = (+i.qty || 0) * (+i.unit_price || 0);
  const disc = Math.min(gross, Math.max(0, o.disc_type === 'amt' ? +i.discount || 0 : (gross * (+i.discount || 0)) / 100));
  const after = gross - disc;
  const rate = o.tax_type === 'none' || !o.tax_type ? 0 : (+i.tax_rate || 0) / 100;
  const supply = o.tax_type === 'incl' ? after / (1 + rate) : after;
  const tax = o.tax_type === 'incl' ? after - supply : after * rate;
  return { gross: r2c(gross), disc: r2c(disc), supply: r2c(supply), tax: r2c(tax), total: r2c(supply + tax) };
}
function orderTotalsC(o, items) {
  const t = { gross: 0, disc: 0, supply: 0, tax: 0, subtotal: 0, charges: 0, total: 0, qty: 0 };
  for (const i of items) { const c = orderLineCalc(i, o); t.gross += c.gross; t.disc += c.disc; t.supply += c.supply; t.tax += c.tax; t.subtotal += c.total; t.qty += +i.qty || 0; }
  t.charges = (o.charges || []).reduce((a, c) => a + (+c.amount || 0), 0);
  t.total = t.subtotal + t.charges;
  return t;
}
// 금액 입력칸: 보일 때는 1,000 단위 쉼표, 계산할 때는 숫자
const moneyIn = (v) => (v === '' || v == null || !Number.isFinite(+v) ? (v ?? '') : (+v).toLocaleString('ko-KR', { maximumFractionDigits: 2 }));
const moneyOut = (t) => { const x = String(t).replace(/[,\s₩$¥€]/g, ''); return x === '' ? '' : Number(x); };
const TAX_LABEL = { none: '세금 없음', excl: '단가에 세금 별도', incl: '단가에 세금 포함' };
const curSym = () => (CURRENCIES[teamSet().currency] || ['₩'])[0];
const ORDER_STATUSES = (kind) => (kind === 'return' ? ['open', 'partial', 'done', 'canceled'] : ORDER_ST);
const ORDER_COLS = (kind) => { const K = OK[kind]; return [['status', '상태'], ['date', K.dateLabel], ['no', K.noLabel], ['partner', K.partner], ['items', '품목 수'],
  ['progress', `${K.done} 현황`], ['amount', K.amountLabel], ...(kind === 'return' ? [['ref', '판매서']] : [['due', `${K.done} 예정일`]]), ['products', '제품'], ['memo', '메모'], ['user', '작성자']]; };
const ORDER_COLS_DEFAULT = (kind) => ['status', 'date', 'no', 'partner', 'products', 'progress', 'amount', kind === 'return' ? 'ref' : 'due', 'user'];
const ordFilter = (kind) => ((S.ordF ||= {})[kind] ||= { status: '', period: 'all', q: '', partner: '', user: '', overdue: false, extra: [], page: 0 });
const ORDER_PAGE_SIZE = 50;

async function pageOrders(el, page) {
  const kind = kindOfPage(page), K = OK[kind];
  const F = ordFilter(kind);
  F.extra ||= []; F.page ||= 0;
  if (!ORDER_STATUSES(kind).includes(F.status)) F.status = '';
  let colKeys; try { colKeys = JSON.parse(localStorage.getItem(`sb_ocols_${kind}`)); } catch {}
  if (!Array.isArray(colKeys) || !colKeys.length) colKeys = ORDER_COLS_DEFAULT(kind);
  const COLS = ORDER_COLS(kind).filter(([k]) => colKeys.includes(k));
  const FILTERS = { partner: K.partner, user: '작성자', ...(kind !== 'return' ? { overdue: `${K.done} 예정일 지남` } : {}) };
  const sel = new Set();
  el.innerHTML = `${pageHead(K.label, '구매·판매', `<button class="btn" id="o-export">${icon('export')} 엑셀 내보내기</button><button class="btn btn-primary" id="o-new">${icon('plus')} ${K.newLabel}</button>`)}
    ${kind === 'return' ? '<p class="muted c-intro">고객에게서 돌려받는 반품입니다. 공급처로 돌려보내는 반품은 발주서 화면의 [반품]에서 처리합니다.</p>' : ''}
    <div class="tabs" id="o-tabs" role="tablist">${['', ...ORDER_STATUSES(kind)].map((st) => `<button class="tab ${F.status === st ? 'active' : ''}" role="tab" aria-selected="${F.status === st}" data-st="${st}">${st ? stLabel(st, kind) : '전체'} <span class="tab-n" data-n="${st}"></span></button>`).join('')}</div>
    <div class="toolbar o-toolbar"><div class="search-box o-search">${icon('search')}<input class="input" id="o-q" placeholder="번호, ${K.partner}, 제품명, 메모 검색" aria-label="${K.doc} 검색" value="${esc(F.q)}"></div>
      <select class="input o-period" id="o-period" aria-label="기간">${Object.entries(PERIODS).map(([k, v]) => `<option value="${k}" ${F.period === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <div class="o-filters" id="o-filters"></div><button type="button" class="btn btn-sm o-addf" id="o-addf">${icon('plus')} 필터 추가</button>
      <div class="spacer"></div><button type="button" class="text-btn hide-m" id="o-cols">${icon('settings')} 컬럼 설정</button><button type="button" class="text-btn" id="o-refresh">${icon('refresh')}<span class="hide-m">새로고침</span></button></div>
    <div class="o-bulk hide-m" id="o-bulk" hidden></div><div class="sr-only" id="o-live" role="status" aria-live="polite"></div>
    <div class="m-cards" id="o-cards" role="list"></div>
    <div class="table-wrap hide-m"><table class="tbl orders-tbl"><thead><tr><th class="col-ck"><input type="checkbox" class="check" id="o-all" aria-label="이 페이지 모두 선택"></th>${COLS.map(([k, l]) => `<th class="oc-${k} ${['items', 'progress', 'amount'].includes(k) ? 'num' : ''}">${l}</th>`).join('')}</tr></thead>
      <tbody id="o-body"><tr><td colspan="${COLS.length + 1}"><div class="empty">불러오는 중…</div></td></tr></tbody></table></div>
    <div class="o-pager" id="o-pager"></div>`;
  $('#o-new', el).onclick = () => { S.of = null; go(`/t/${S.teamId}/${K.page}/new`); };
  $$('#o-tabs [data-st]', el).forEach((b) => (b.onclick = () => { F.status = b.dataset.st; F.page = 0; pageOrders(el, page); }));
  $('#o-q', el).oninput = debounce((e) => { F.q = e.target.value; F.page = 0; load(); }, 250);
  $('#o-period', el).onchange = (e) => { F.period = e.target.value; F.page = 0; load(); };
  $('#o-refresh', el).onclick = () => load();
  // ---- 필터 칩 ----
  const drawFilters = () => {
    $('#o-filters', el).innerHTML = F.extra.filter((k) => FILTERS[k]).map((k) => `<div class="f-chip">${k === 'partner'
      ? `<select class="input" data-fv="partner" aria-label="${K.partner}"><option value="">모든 ${K.partner}</option>${partnersFor(kind).map((p) => `<option value="${p.id}" ${+F.partner === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`
      : k === 'user' ? `<select class="input" data-fv="user" aria-label="작성자"><option value="">모든 작성자</option>${(S.members || []).map((u) => `<option value="${u.id}" ${+F.user === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>`
      : `<span>${FILTERS[k]}</span>`}<button type="button" class="f-x" data-fx="${k}" aria-label="${FILTERS[k]} 필터 빼기">${icon('x')}</button></div>`).join('');
    $('#o-addf', el).hidden = Object.keys(FILTERS).every((k) => F.extra.includes(k));
  };
  $('#o-filters', el).onchange = (e) => { const k = e.target.dataset.fv; if (!k) return; F[k] = e.target.value; F.page = 0; load(); };
  $('#o-filters', el).onclick = (e) => { const x = e.target.closest('[data-fx]'); if (!x) return; const k = x.dataset.fx;
    F.extra = F.extra.filter((f) => f !== k); if (k === 'overdue') F.overdue = false; else F[k] = ''; F.page = 0; drawFilters(); load(); };
  $('#o-addf', el).onclick = (e) => { e.stopPropagation(); popMenu(e.currentTarget, Object.entries(FILTERS).filter(([k]) => !F.extra.includes(k)).map(([k, l]) => ({ label: l, onClick: () => {
    F.extra.push(k); if (k === 'overdue') F.overdue = true; drawFilters(); if (k === 'overdue') load(); else $(`[data-fv="${k}"]`, el)?.focus();
  } }))); };
  drawFilters();
  // ---- 컬럼 설정 ----
  $('#o-cols', el).onclick = () => modal({
    title: '컬럼 설정',
    body: `<p class="muted" style="margin:0 0 12px">목록에 보일 칸을 고르세요.</p><div class="col-pick">${ORDER_COLS(kind).map(([k, l]) => `<label class="check-label"><input type="checkbox" class="check" data-col="${k}" ${colKeys.includes(k) ? 'checked' : ''} ${k === 'no' ? 'disabled' : ''}> ${l}</label>`).join('')}</div>`,
    foot: `<button class="btn btn-ghost" id="oc-reset">기본값으로</button><div class="spacer"></div><button class="btn" data-close>닫기</button><button class="btn btn-primary" id="oc-ok">적용</button>`,
    onMount: (m, close) => {
      $('#oc-reset', m).onclick = () => { $$('[data-col]', m).forEach((c) => { c.checked = ORDER_COLS_DEFAULT(kind).includes(c.dataset.col) || c.dataset.col === 'no'; }); };
      $('#oc-ok', m).onclick = () => { localStorage.setItem(`sb_ocols_${kind}`, JSON.stringify($$('[data-col]', m).filter((c) => c.checked).map((c) => c.dataset.col))); close(); pageOrders(el, page); };
    },
  });
  // ---- 목록 ----
  let rows = [], allRows = [];
  const fetchRows = async () => {
    const qs = new URLSearchParams({ kind });
    const r = periodRange(F.period); if (r.from) qs.set('from', dateInput(r.from));
    if (F.q.trim()) qs.set('q', F.q.trim());
    if (F.extra.includes('partner') && F.partner) qs.set('partner', F.partner);
    if (F.extra.includes('user') && F.user) qs.set('user', F.user);
    let list = await tapi('GET', '/orders?' + qs);
    if (F.overdue) list = list.filter(overdue);
    return list;
  };
  const overdue = (o) => o.due_date && o.due_date < today() && ['open', 'partial'].includes(o.status);
  const cell = (o, k) => {
    const pct = o.total_qty ? Math.min(100, Math.round((o.done_qty / o.total_qty) * 100)) : 0;
    return ({
      status: stBadge(o.status, kind), date: esc(o.order_date), no: `<a class="o-no" href="#/t/${S.teamId}/${K.page}/${o.id}">${esc(o.no)}</a>`, partner: esc(o.partner_name || '-'), items: fmtNum(o.item_count),
      progress: `<div class="o-prog ${pct >= 100 ? 'full' : ''}" title="${K.done} ${fmtNum(o.done_qty)} / 주문 ${fmtNum(o.total_qty)}"><span>${fmtNum(o.done_qty)} / ${fmtNum(o.total_qty)}</span><i><b style="width:${pct}%"></b></i></div>`,
      amount: won(o.amount), due: `<span class="${overdue(o) ? 'qty-low' : ''}">${esc(o.due_date || '-')}</span>`, ref: esc(o.ref_order_no || '-'),
      products: `${esc(o.product_names || '')}${o.item_count > 3 ? ` <span class="muted">외 ${o.item_count - 3}개</span>` : ''}`,
      memo: `<span class="o-memo" title="${esc(o.memo || '')}">${esc(o.memo || '')}</span>`, user: esc(o.user_name || ''),
    })[k];
  };
  const drawBulk = () => {
    const box = $('#o-bulk', el); box.hidden = !sel.size;
    $('#o-live', el).textContent = sel.size ? `${sel.size}건 선택됨` : '';
    box.innerHTML = sel.size ? `<b>${fmtNum(sel.size)}건 선택</b><button class="btn btn-sm" id="ob-export">${icon('export')} 엑셀 내보내기</button><button class="btn btn-sm" id="ob-print">${icon('print')} 인쇄</button>
      ${can('manager') ? `<button class="btn btn-sm btn-danger" id="ob-del">${icon('trash')} 삭제</button>` : ''}<button class="text-btn" id="ob-clear">선택 해제</button>` : '';
    const pageIds = rows.slice(F.page * ORDER_PAGE_SIZE, (F.page + 1) * ORDER_PAGE_SIZE).map((o) => o.id);
    const all = $('#o-all', el); all.checked = pageIds.length > 0 && pageIds.every((id) => sel.has(id)); all.indeterminate = !all.checked && pageIds.some((id) => sel.has(id));
  };
  const draw = () => {
    const pages = Math.max(1, Math.ceil(rows.length / ORDER_PAGE_SIZE)); F.page = Math.min(F.page, pages - 1);
    const view = rows.slice(F.page * ORDER_PAGE_SIZE, (F.page + 1) * ORDER_PAGE_SIZE);
    const emptyHTML = `<div class="empty">${icon('doc')}<div>${F.q || F.extra.length || F.status || F.period !== 'all' ? '조건에 맞는 문서가 없습니다.' : `등록된 ${K.doc}가 없습니다.`}</div><button class="btn btn-primary" style="margin-top:12px" data-o-new>${icon('plus')} ${K.newLabel}</button></div>`;
    $('#o-body', el).innerHTML = view.map((o) => `<tr class="clickable ${sel.has(o.id) ? 'selected' : ''}" data-id="${o.id}"><td class="col-ck"><input type="checkbox" class="check" data-ck="${o.id}" aria-label="${esc(o.no)} 선택" ${sel.has(o.id) ? 'checked' : ''}></td>
      ${COLS.map(([k]) => `<td class="oc-${k} ${['items', 'progress', 'amount'].includes(k) ? 'num' : ''}">${cell(o, k)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${COLS.length + 1}">${emptyHTML}</td></tr>`;
    $('#o-cards', el).innerHTML = view.map((o) => `<a class="m-card" role="listitem" href="#/t/${S.teamId}/${K.page}/${o.id}">
        <div class="mc-top"><b>${esc(o.no)}</b>${stBadge(o.status, kind)}</div>
        <div class="mc-sub">${esc(o.partner_name || `${K.partner} 없음`)} · ${esc(o.order_date)}${o.due_date ? ` · <span class="${overdue(o) ? 'qty-low' : ''}">예정 ${esc(o.due_date)}</span>` : ''}</div>
        <div class="mc-prod">${esc(o.product_names || '')}${o.item_count > 3 ? ` 외 ${o.item_count - 3}개` : ''}</div>
        <div class="mc-foot"><span>${K.done} ${fmtNum(o.done_qty)} / ${fmtNum(o.total_qty)}</span><b>${won(o.amount)}</b></div></a>`).join('') || emptyHTML;
    $$('[data-o-new]', el).forEach((b) => (b.onclick = () => $('#o-new', el).click()));
    const a = rows.length ? F.page * ORDER_PAGE_SIZE + 1 : 0, b = Math.min(rows.length, (F.page + 1) * ORDER_PAGE_SIZE);
    $('#o-pager', el).innerHTML = `<button type="button" class="btn btn-sm" data-pg="first" ${F.page ? '' : 'disabled'}>처음으로</button><div class="spacer"></div>
      <span class="muted">${fmtNum(a)}–${fmtNum(b)} / ${fmtNum(rows.length)}건 · ${F.page + 1} / ${pages}쪽</span><button type="button" class="btn btn-sm" data-pg="prev" ${F.page ? '' : 'disabled'}>이전</button><button type="button" class="btn btn-sm" data-pg="next" ${F.page < pages - 1 ? '' : 'disabled'}>다음</button>`;
    drawBulk();
  };
  const load = async () => {
    try { allRows = await fetchRows(); } catch (e) { return errToast(e); }
    if (!el.isConnected) return;
    rows = F.status ? allRows.filter((o) => o.status === F.status) : allRows;
    $$('[data-n]', el).forEach((n) => { const c = n.dataset.n ? allRows.filter((o) => o.status === n.dataset.n).length : allRows.length; n.textContent = c || ''; });
    for (const id of [...sel]) if (!rows.some((o) => o.id === id)) sel.delete(id);
    draw();
  };
  $('#o-pager', el).onclick = (e) => { const b = e.target.closest('[data-pg]'); if (!b) return; F.page = b.dataset.pg === 'first' ? 0 : F.page + (b.dataset.pg === 'next' ? 1 : -1); draw(); window.scrollTo(0, 0); };
  $('#o-body', el).onclick = (e) => {
    const ck = e.target.closest('[data-ck]');
    if (ck) { const id = +ck.dataset.ck; ck.checked ? sel.add(id) : sel.delete(id); ck.closest('tr').classList.toggle('selected', ck.checked); drawBulk(); return; }
    if (e.target.closest('.col-ck') || e.target.closest('a')) return; // 번호는 링크(새 탭 열기 가능)
    const tr = e.target.closest('tr[data-id]'); if (tr) go(`/t/${S.teamId}/${K.page}/${tr.dataset.id}`);
  };
  $('#o-all', el).onchange = (e) => { rows.slice(F.page * ORDER_PAGE_SIZE, (F.page + 1) * ORDER_PAGE_SIZE).forEach((o) => (e.target.checked ? sel.add(o.id) : sel.delete(o.id))); draw(); };
  const fullOf = async (list) => Promise.all(list.map((o) => tapi('GET', `/orders/${o.id}`)));
  $('#o-bulk', el).onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const list = rows.filter((o) => sel.has(o.id));
    if (b.id === 'ob-clear') { sel.clear(); draw(); }
    else if (b.id === 'ob-export') { b.disabled = true; try { exportOrders(kind, await fullOf(list)); } catch (err) { errToast(err); } b.disabled = false; }
    else if (b.id === 'ob-print') { b.disabled = true; try { printOrders(await fullOf(list)); } catch (err) { errToast(err); } b.disabled = false; }
    else if (b.id === 'ob-del') {
      if (!(await confirmBox(`선택한 ${K.doc} <b>${list.length}건</b>을 삭제할까요? 되돌릴 수 없습니다.<br><span class="muted">${K.done}·반품 내역이 있는 문서는 삭제되지 않습니다. 재고는 바뀌지 않습니다.</span>`, { ok: '삭제', danger: true, title: `${K.doc} 삭제` }))) return;
      let ok = 0; const bad = [];
      for (const o of list) { try { await tapi('DELETE', `/orders/${o.id}`); ok++; sel.delete(o.id); } catch (err) { bad.push([o.no, err.message]); } }
      load();
      if (!bad.length) toast(`${ok}건 삭제했습니다.`);
      else modal({ title: `${bad.length}건은 삭제하지 못했습니다`, body: `<p class="muted" style="margin:0 0 10px">${ok}건은 삭제했습니다.</p><ul class="cv-diffs">${bad.map(([no, m]) => `<li><b>${esc(no)}</b><span>${esc(m)}</span></li>`).join('')}</ul>`, foot: '<button class="btn btn-primary" data-close>확인</button>' });
    }
  };
  $('#o-export', el).onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { exportOrders(kind, await fullOf(rows)); } catch (err) { errToast(err); } b.disabled = false; };
  load();
}
function exportOrders(kind, full) {
  const K = OK[kind];
  exportSheet(K.label, full.flatMap((o) => o.items.map((i) => ({ 번호: o.no, 상태: stLabel(o.status, kind), [K.partner]: o.partner_name || '', [K.dateLabel]: o.order_date,
    ...(kind === 'return' ? { 판매서: o.ref_order_no || '' } : { 예정일: o.due_date || '' }), 제품명: i.product_name, SKU: i.sku || '', 수량: i.qty, [`${K.done}수량`]: i.done_qty,
    ...(kind === 'return' ? {} : { 반품수량: i.returned_qty }), 단가: i.unit_price, [`할인${o.disc_type === 'amt' ? '(금액)' : '(%)'}`]: i.discount || 0, '세율(%)': o.tax_type === 'none' ? 0 : i.tax_rate || 0,
    공급가액: i.calc.supply, 세금: i.calc.tax, 금액: i.calc.total, 추가비용: o.totals.charges, 문서총액: o.totals.total,
    커스텀필드: (o.fields || []).map((f) => `${f.name}: ${f.value}`).join('; '), 작성자: o.user_name || '', 메모: o.memo }))));
}

// ---------------- 문서 보기 ----------------
async function pageOrder(el, page, sub) {
  const kind = kindOfPage(page), K = OK[kind];
  if (sub === 'new' || /-edit$/.test(sub)) return orderForm(el, kind, sub === 'new' ? null : parseInt(sub, 10));
  let o;
  try { o = await tapi('GET', `/orders/${parseInt(sub, 10)}`); } catch (e) { errToast(e); return go(`/t/${S.teamId}/${K.list}`); }
  if (o.kind !== kind) return goReplace(`/t/${S.teamId}/${OK[o.kind].page}/${o.id}`);
  const remain = (i) => Math.max(0, i.qty - i.done_qty);
  const canReturn = kind !== 'return' && o.items.some((i) => i.done_qty - i.returned_qty > 0) && !['draft', 'canceled'].includes(o.status);
  const doneAny = o.items.some((i) => i.done_qty > 0);
  const tot = o.items.reduce((a, i) => ({ qty: a.qty + i.qty, done: a.done + i.done_qty, ret: a.ret + i.returned_qty }), { qty: 0, done: 0, ret: 0 });
  const T = o.totals, taxOn = o.tax_type !== 'none', discOn = o.items.some((i) => +i.discount > 0);
  const discTxt = (i) => (+i.discount ? (o.disc_type === 'amt' ? `−${won(i.discount)}` : `${+i.discount}%`) : '-');
  const primary = o.status === 'draft' ? `<button class="btn btn-primary" id="od-confirm">주문 확정</button>`
    : ['open', 'partial'].includes(o.status) ? `<button class="btn btn-primary" id="od-fulfill">${icon(K.tx)} ${K.done} 처리</button>` : '';
  const refLink = o.ref_order_id ? `<a class="link" href="#/t/${S.teamId}/sale/${o.ref_order_id}">${esc(o.ref_order_no || '판매서')}</a>` : '<span class="muted">연결 안 함</span>';
  el.innerHTML = `<div class="order-view">${pageHead(`${esc(o.no)} ${stBadge(o.status, kind)}`, `<a class="link" href="#/t/${S.teamId}/${K.list}">${K.label}</a>`,
      `${canReturn ? `<button class="btn hide-m" id="od-return">${icon(K.ret)} ${kind === 'sale' ? '반품서 작성' : '반품'}</button>` : ''}
       ${o.status !== 'canceled' ? `<button class="btn hide-m" id="od-edit">${icon('edit')} 편집</button>` : ''}
       <button class="btn hide-m" id="od-print">${icon('print')} 인쇄</button>${primary}
       <button class="btn btn-icon" id="od-more" title="더보기" aria-label="더보기">${icon('more')}</button>`)}
    <div class="order-grid"><div class="card"><dl class="kv">
      <dt>${K.partner}</dt><dd>${o.partner_name ? `<b>${esc(o.partner_name)}</b>${o.partner_phone ? ` <span class="muted">${esc(o.partner_phone)}</span>` : ''}` : '<span class="muted">-</span>'}</dd>
      ${kind === 'return' ? `<dt>판매서</dt><dd>${refLink}</dd>` : ''}
      <dt>${K.dateLabel}</dt><dd>${esc(o.order_date)}</dd>${kind === 'return' ? '' : `<dt>${K.done} 예정일</dt><dd>${esc(o.due_date || '-')}</dd>`}
      <dt>세금</dt><dd>${TAX_LABEL[o.tax_type] || '-'}</dd>
      ${(o.fields || []).map((f) => `<dt>${esc(f.name)}</dt><dd>${esc(f.value) || '-'}</dd>`).join('')}
      <dt>작성자</dt><dd>${esc(o.user_name || '-')}</dd><dt>메모</dt><dd class="pre-wrap">${esc(o.memo) || '-'}</dd></dl></div>
      <div class="card order-sum"><div><span>${kind === 'return' ? '반품 수량' : '주문 수량'}</span><b>${fmtNum(tot.qty)}</b></div><div><span>${K.done} 완료</span><b>${fmtNum(tot.done)}</b></div>
        ${kind === 'return' ? '' : `<div><span>반품</span><b>${fmtNum(tot.ret)}</b></div>`}
        ${discOn ? `<div class="sub"><span>할인</span><b>−${won(T.disc)}</b></div>` : ''}${taxOn ? `<div class="sub"><span>공급가액</span><b>${won(T.supply)}</b></div><div class="sub"><span>세금</span><b>${won(T.tax)}</b></div>` : ''}
        ${(o.charges || []).map((c) => `<div class="sub"><span>${esc(c.name)}</span><b>${won(c.amount)}</b></div>`).join('')}
        <div class="total"><span>${K.amountLabel}</span><b>${won(T.total)}</b></div>
        <div class="progress ${tot.qty && tot.done >= tot.qty ? 'full' : ''}"><i style="width:${tot.qty ? Math.min(100, (tot.done / tot.qty) * 100) : 0}%"></i></div></div></div>
    <div class="m-cards" role="list">${o.items.map((i) => `<div class="m-card static" role="listitem">
        <div class="mc-top"><b>${esc(i.product_name)}</b><b>${won(i.calc.total)}</b></div>
        <div class="mc-sub">${esc(productInfoById(i.product_id, i.sku || '(삭제된 제품)'))} · ${K.priceLabel} ${won(i.unit_price)}${+i.discount ? ` · 할인 ${discTxt(i)}` : ''}${taxOn ? ` · 세금 ${+i.tax_rate || 0}%` : ''}</div>
        <div class="mc-stats"><span>${kind === 'return' ? '반품' : '주문'} <b>${fmtNum(i.qty)}</b></span><span>${K.done} <b>${fmtNum(i.done_qty)}</b></span>
          <span>남음 <b class="${remain(i) && o.status !== 'done' ? 'qty-strong' : ''}">${fmtNum(remain(i))}</b></span>${i.returned_qty ? `<span>반품 <b>${fmtNum(i.returned_qty)}</b></span>` : ''}</div></div>`).join('')}</div>
    <div class="table-wrap hide-m"><table class="tbl"><thead><tr><th>제품</th><th class="num">${kind === 'return' ? '반품 수량' : '주문 수량'}</th><th class="num">${K.done} 완료</th><th class="num">남은 수량</th>${kind === 'return' ? '' : '<th class="num">반품</th>'}
        <th class="num">${K.priceLabel}</th>${discOn ? '<th class="num">할인</th>' : ''}${taxOn ? '<th class="num">세금</th>' : ''}<th class="num">금액</th></tr></thead>
      <tbody>${o.items.map((i) => `<tr><td class="name-cell"><div>${esc(i.product_name)}</div><div class="muted fs-xs">${esc(productInfoById(i.product_id, i.sku || '(삭제된 제품)'))}</div></td>
        <td class="num">${fmtNum(i.qty)}</td><td class="num">${fmtNum(i.done_qty)}</td><td class="num ${remain(i) && o.status !== 'done' ? 'qty-strong' : 'muted'}">${fmtNum(remain(i))}</td>
        ${kind === 'return' ? '' : `<td class="num">${i.returned_qty ? fmtNum(i.returned_qty) : '-'}</td>`}<td class="num">${won(i.unit_price)}</td>
        ${discOn ? `<td class="num">${discTxt(i)}</td>` : ''}${taxOn ? `<td class="num">${won(i.calc.tax)} <span class="muted fs-xs">${+i.tax_rate || 0}%</span></td>` : ''}<td class="num">${won(i.calc.total)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>합계</td><td class="num">${fmtNum(tot.qty)}</td><td class="num">${fmtNum(tot.done)}</td><td class="num">${fmtNum(tot.qty - tot.done)}</td>${kind === 'return' ? '' : `<td class="num">${fmtNum(tot.ret)}</td>`}<td></td>
        ${discOn ? `<td class="num">−${won(T.disc)}</td>` : ''}${taxOn ? `<td class="num">${won(T.tax)}</td>` : ''}<td class="num"><b>${won(T.subtotal)}</b></td></tr></tfoot></table></div>
    ${kind === 'sale' && o.returns?.length ? `<h2 class="sec-title">반품서</h2><div class="o-links">${o.returns.map((r) => `<a class="o-link" href="#/t/${S.teamId}/return/${r.id}"><b>${esc(r.no)}</b>${stBadge(r.status, 'return')}<span class="muted">${esc(r.order_date)} · ${fmtNum(r.qty)}개</span></a>`).join('')}</div>` : ''}
    <h2 class="sec-title">${K.done}${kind === 'return' ? '' : '·반품'} 내역</h2>
    ${o.transactions.length ? `<div class="m-cards" role="list">${o.transactions.map((t) => `<button type="button" class="m-card" role="listitem" data-tx="${t.id}">
        <div class="mc-top"><span><span class="badge t-${t.type}">${t.order_role === 'return' ? '반품' : K.done}</span> ${esc(t.location_name || '-')}</span><b>${fmtNum(t.total_qty)}개</b></div>
        <div class="mc-sub">${fmtDT(t.date)} · ${esc(t.user_name || '')}</div></button>`).join('')}</div>
      <div class="table-wrap hide-m"><table class="tbl"><thead><tr><th>일시</th><th>구분</th><th>위치</th><th class="num">수량</th><th>작성자</th></tr></thead><tbody>
      ${o.transactions.map((t) => `<tr class="clickable" data-tx="${t.id}"><td>${fmtDT(t.date)}</td><td><span class="badge t-${t.type}">${t.order_role === 'return' ? '반품' : K.done}</span></td>
        <td>${esc(t.location_name || '-')}</td><td class="num">${fmtNum(t.total_qty)}</td><td>${esc(t.user_name || '')}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted fs-sm">${can('manager') ? '' : '내역 삭제는 관리자만 할 수 있습니다. '}내역을 잘못 입력했다면 ${can('manager') ? '' : '관리자에게 '}히스토리에서 삭제${can('manager') ? '하세요' : '를 요청하세요'}. 삭제하면 재고와 이 ${K.doc}의 ${K.done} 수량이 함께 되돌려집니다.</p>`
      : `<div class="muted" style="padding:12px 0">${o.status === 'draft' ? `주문을 확정하면 ${K.done} 처리를 할 수 있습니다.` : `아직 ${K.done}된 내역이 없습니다.`}</div>`}</div>`;
  const reload = () => pageOrder(el, page, sub);
  const status = async (action, msg) => { try { await tapi('POST', `/orders/${o.id}/status`, { action }); toast(msg); reload(); } catch (e) { errToast(e); } };
  $('#od-confirm', el)?.addEventListener('click', () => status('confirm', '주문을 확정했습니다.'));
  $('#od-fulfill', el)?.addEventListener('click', () => orderMoveModal(o, 'fulfill', reload));
  $('#od-return', el)?.addEventListener('click', () => {
    if (kind === 'purchase') return orderMoveModal(o, 'return', reload);
    S.of = { id: null, kind: 'return', v: returnDraftFromSale(o) }; go(`/t/${S.teamId}/return/new`); // 판매 반품은 반품서로
  });
  $('#od-edit', el)?.addEventListener('click', () => { S.of = null; go(`/t/${S.teamId}/${K.page}/${o.id}-edit`); });
  $('#od-print', el).onclick = () => printOrders([o]);
  $$('[data-tx]', el).forEach((tr) => (tr.onclick = () => { S.hist.selected = +tr.dataset.tx; Object.assign(S.hist, { period: 'all', type: '', location: '', user: '', partner: '' }); go(`/t/${S.teamId}/history`); }));
  $('#od-more', el).onclick = (e) => {
    e.stopPropagation();
    const phone = isPhone() ? [ // 휴대폰은 머리 버튼을 한 줄로: 주 버튼만 두고 나머지는 여기로
      ...(canReturn ? [{ label: kind === 'sale' ? '반품서 작성' : '반품', icon: K.ret, onClick: () => $('#od-return', el).click() }] : []),
      ...(o.status !== 'canceled' ? [{ label: '편집', icon: 'edit', onClick: () => $('#od-edit', el).click() }] : []),
      { label: '인쇄', icon: 'print', onClick: () => printOrders([o]) }, '-'] : [];
    const items = kind === 'return' ? [...phone] : [...phone, { label: '복사해서 새로 작성', icon: 'plus', onClick: () => {
      S.of = { id: null, kind, v: { ...orderBlank(kind), partner_id: o.partner_id || '', memo: o.memo, disc_type: o.disc_type, tax_type: o.tax_type, charges: o.charges.map((c) => ({ ...c })), fields: o.fields.map((f) => ({ ...f })),
        items: o.items.filter((i) => S.products.some((p) => p.id === i.product_id)).map((i) => ({ product_id: i.product_id, qty: i.qty, unit_price: i.unit_price, discount: i.discount, tax_rate: i.tax_rate })) } };
      go(`/t/${S.teamId}/${K.page}/new`);
    } }];
    if (o.status === 'partial' || (o.status === 'open' && doneAny)) items.push({ label: `완료 처리 (남은 수량 ${K.done} 안 함)`, icon: 'edit', onClick: async () => {
      if (await confirmBox(`남은 수량을 더 ${K.done}하지 않고 이 ${K.doc}를 완료 처리할까요?`, { ok: '완료 처리' })) status('close', '완료 처리했습니다.');
    } });
    if (['draft', 'open'].includes(o.status) && !doneAny) items.push({ label: kind === 'return' ? '반품 취소' : '주문 취소', icon: 'x', danger: true, onClick: async () => {
      if (await confirmBox(`${esc(o.no)} ${K.doc}를 취소할까요? 재고는 바뀌지 않고, 나중에 [다시 열기]로 되살릴 수 있습니다.`, { ok: kind === 'return' ? '반품 취소' : '주문 취소', danger: true, title: `${K.doc} 취소` })) status('cancel', '취소했습니다.');
    } });
    if (o.status === 'canceled' || (o.status === 'done' && o.closed)) items.push({ label: '다시 열기', icon: 'refresh', onClick: () => status('reopen', '다시 열었습니다.') });
    if (can('manager')) items.push(...(items.length ? ['-'] : []), { label: '삭제', icon: 'trash', danger: true, onClick: async () => {
      if (!(await confirmBox(`${esc(o.no)} ${K.doc}를 삭제할까요? 목록에서 사라지고 되돌릴 수 없습니다.<br><span class="muted">재고는 바뀌지 않습니다. ${K.done}·반품 기록이 있으면 삭제되지 않으니, 히스토리에서 그 기록을 먼저 지우세요.</span>`, { ok: '삭제', danger: true, title: `${K.doc} 삭제` }))) return;
      try { await tapi('DELETE', `/orders/${o.id}`); toast('삭제했습니다.'); go(`/t/${S.teamId}/${K.list}`); } catch (err) { errToast(err); }
    } });
    if (!items.length) return toast('할 수 있는 작업이 없습니다.');
    popMenu(e.currentTarget, items);
  };
}
// 판매서 → 반품서 초안: 반품할 수 있는 줄만, 수량은 반품 가능 수량으로
function returnDraftFromSale(so) {
  return { ...orderBlank('return'), partner_id: so.partner_id || '', ref_order_id: so.id, ref_no: so.no, disc_type: so.disc_type, tax_type: so.tax_type,
    items: so.items.filter((i) => i.done_qty - i.returned_qty > 0 && S.products.some((p) => p.id === i.product_id)).map((i) => {
      const can = i.done_qty - i.returned_qty;
      const unitDisc = so.disc_type === 'amt' ? (+i.discount || 0) / i.qty : null;
      return { product_id: i.product_id, qty: can, unit_price: i.unit_price, tax_rate: i.tax_rate, ref_item_id: i.id, ref_max: can,
        discount: unitDisc != null ? r2c(unitDisc * can) : i.discount, ...(unitDisc ? { unit_disc: unitDisc } : {}) };
    }) };
}
function orderBlank(kind) {
  let t = {}; try { t = JSON.parse(localStorage.getItem(`sb_otax_${kind}`)) || {}; } catch {}
  return { partner_id: '', order_date: today(), due_date: '', memo: '', no: '', disc_type: t.disc_type || 'pct', tax_type: t.tax_type || 'none', charges: [], fields: [], ref_order_id: null, ref_no: '', items: [] };
}

// ---------------- 작성 / 편집 ----------------
function orderForm(el, kind, id) {
  const K = OK[kind];
  const key = `${kind}:${id || 'new'}`;
  const draftKey = `sb_odraft_${S.teamId}_${kind}`;
  if (!S.of || S.of.key !== key) {
    if (id) {
      el.innerHTML = '<div class="empty">불러오는 중…</div>';
      tapi('GET', `/orders/${id}`).then(async (o) => {
        const ref = o.kind === 'return' && o.ref_order_id ? await tapi('GET', `/orders/${o.ref_order_id}`).catch(() => null) : null;
        S.of = { key, id, kind, no: o.no, status: o.status, ref, v: { ...orderBlank(kind), partner_id: o.partner_id || '', order_date: o.order_date, due_date: o.due_date || '', memo: o.memo, no: o.no,
          disc_type: o.disc_type, tax_type: o.tax_type, charges: o.charges, fields: o.fields, ref_order_id: o.ref_order_id, ref_no: o.ref_order_no || '',
          items: o.items.map((i) => { const ri = ref?.items.find((x) => x.id === i.ref_item_id);
            return { id: i.id, product_id: i.product_id, product_name: i.product_name, qty: i.qty, unit_price: i.unit_price, discount: i.discount, tax_rate: i.tax_rate,
              ref_item_id: i.ref_item_id, ref_max: ri ? ri.done_qty - ri.returned_qty + i.done_qty : null, done_qty: i.done_qty, returned_qty: i.returned_qty }; }) } };
        S.of.orig = JSON.stringify(S.of.v);
        orderForm(el, kind, id);
      }).catch((e) => { errToast(e); go(`/t/${S.teamId}/${K.list}`); });
      return;
    }
    let saved = null; try { saved = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch {}
    const preset = S.of?.kind === kind && !S.of.key ? S.of.v : null;
    S.of = { key, id: null, kind, status: 'draft', v: { ...orderBlank(kind), ...(preset || saved || {}) } };
  }
  const st = S.of, v = st.v;
  v.charges ||= []; v.fields ||= [];
  const prod = (pid) => S.products.find((p) => p.id === pid);
  const nm = (it) => prod(it.product_id)?.name || it.product_name;
  const defRate = () => +(localStorage.getItem('sb_tax_rate') || 10);
  const isRet = kind === 'return';
  const lineErr = (it, f) => {
    if (f === 'qty') {
      if (!/^\d+$/.test(String(it.qty)) || +it.qty < 1) return `수량은 1 이상의 정수로 입력하세요: ${nm(it)}`;
      if (it.done_qty && +it.qty < it.done_qty) return `이미 ${K.done}된 ${fmtNum(it.done_qty)}개보다 적게 줄일 수 없습니다: ${nm(it)}`;
      if (it.ref_max != null && +it.qty > it.ref_max) return `판매서에서 반품할 수 있는 수량은 ${fmtNum(it.ref_max)}개입니다: ${nm(it)}`;
    } else if (f === 'unit_price') { if (it.unit_price !== '' && !(+it.unit_price >= 0)) return `단가는 0 이상으로 입력하세요: ${nm(it)}`; }
    else if (f === 'discount') {
      if (it.discount !== '' && !(+it.discount >= 0)) return `할인은 0 이상으로 입력하세요: ${nm(it)}`;
      if (v.disc_type === 'pct' && +it.discount > 100) return `할인율은 100% 이하로 입력하세요: ${nm(it)}`;
      if (v.disc_type === 'amt' && +it.discount > (+it.qty || 0) * (+it.unit_price || 0)) return `할인 금액이 금액보다 큽니다: ${nm(it)}`;
    } else if (f === 'tax_rate') { if (it.tax_rate !== '' && !(+it.tax_rate >= 0 && +it.tax_rate <= 100)) return `세율은 0~100%로 입력하세요: ${nm(it)}`; }
    return '';
  };
  const firstErr = () => {
    for (const it of v.items) for (const f of ['qty', 'unit_price', 'discount', 'tax_rate']) { const e = lineErr(it, f); if (e) return e; }
    if (v.charges.some((c) => !String(c.name || '').trim() && +c.amount)) return '추가 비용의 이름을 입력하세요.';
    if (v.fields.some((f) => !String(f.name || '').trim() && String(f.value || '').trim())) return '커스텀 필드의 이름을 입력하세요.';
    return '';
  };
  const taxOn = () => v.tax_type !== 'none';
  const optSummary = () => `할인 ${v.disc_type === 'amt' ? '금액' : '%'} · ${TAX_LABEL[v.tax_type]}${taxOn() ? ` (기본 ${defRate()}%)` : ''}`;
  const seg = (name, val, opts) => `<div class="seg-toggle" role="group" aria-label="${name}">${opts.map(([k, l]) => `<button type="button" data-${name}="${k}" aria-pressed="${val === k}" class="${val === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const nextNoHint = `${({ purchase: 'PO', sale: 'SO', return: 'RT' })[kind]}-0000`;
  el.innerHTML = `<div class="tx-page order-form ${K.tx} ${isRet ? 'ret' : ''}">
    <div class="tx-head"><h1>${id ? `${esc(st.no)} 편집` : isRet ? '반품서 작성' : `${K.doc} 작성`}</h1><div class="spacer"></div>${id ? '' : '<button class="text-btn" id="of-reset">초기화</button>'}</div>
    <div class="tx-row"><label for="of-partner">${K.partner}</label><select class="input" id="of-partner" ${isRet && v.ref_order_id ? 'disabled' : ''}><option value="">선택 안 함</option>${partnersFor(kind).map((p) => `<option value="${p.id}" ${+v.partner_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__new">＋ 새 거래처 추가</option></select>
      ${isRet && v.ref_order_id ? '' : `<button type="button" class="text-btn hide-m" id="of-add-partner">${icon('plus')} 거래처 추가</button>`}</div>
    ${isRet ? `<div class="tx-row"><label for="of-ref">판매서</label>${v.ref_order_id ? `<div class="of-ref"><b>${esc(v.ref_no || '판매서')}</b> <span class="muted">에서 반품 — 판매서에서 출고된 수량까지만 반품할 수 있습니다.</span>${id ? '' : ' <button type="button" class="btn btn-sm" id="of-ref-x">연결 끊기</button>'}</div>`
      : `<select class="input" id="of-ref"><option value="">연결 안 함 (판매서 없이 반품)</option></select><span class="muted fs-sm hide-m">판매서를 고르면 반품할 제품과 단가를 불러옵니다.</span>`}</div>`
      : `<div class="tx-row"><label for="of-basis">가격 기준</label><select class="input" id="of-basis"><option value="default">기본 가격 (제품의 ${K.priceKey === 'cost' ? '구매가' : '판매가'})</option><option value="last" ${v.basis === 'last' ? 'selected' : ''}>이 ${K.partner} 최근 거래 단가</option></select></div>`}
    <div class="tx-row"><label for="of-no">${K.noLabel}</label><input class="input" id="of-no" value="${esc(v.no)}" maxlength="40" placeholder="비우면 자동 생성 (${nextNoHint})" autocomplete="off"></div>
    <div class="tx-row"><label class="req" for="of-date">${K.dateLabel}</label><input class="input" type="date" id="of-date" value="${esc(v.order_date)}"></div>
    ${isRet ? '' : `<div class="tx-row"><label for="of-due">${K.done} 예정일</label><input class="input" type="date" id="of-due" value="${esc(v.due_date)}"></div>`}
    <div class="items-head"><div class="items-label">제품 목록</div><button class="btn hide-m" id="of-batch">${icon('batch')} 일괄 선택</button><button class="btn hide-m" id="of-import" title="바코드(또는 SKU·제품명), 수량, 단가, 할인 열이 있는 엑셀·CSV">${icon('excel')} 엑셀 가져오기</button>
      <button class="btn show-m" id="of-pick-m">${icon('plus')} 제품 선택</button><button class="btn" id="of-scan">${icon('scan')} 바코드 스캔</button></div>
    <details class="of-opts" ${v.disc_type === 'amt' || taxOn() ? 'open' : ''}><summary>세금·할인 설정 <span class="muted" id="of-opt-sum">${optSummary()}</span></summary>
      <div class="of-opts-body"><div class="of-opt"><span>할인 입력</span>${seg('disc', v.disc_type, [['pct', '%'], ['amt', '금액']])}</div>
        <div class="of-opt"><span>세금</span>${seg('tax', v.tax_type, [['none', '없음'], ['excl', '별도'], ['incl', '포함']])}</div>
        <label class="of-opt"><span>기본 세율</span><input class="input" type="number" min="0" max="100" step="0.1" id="of-rate" value="${defRate()}"><span>%</span></label>
        <p class="muted fs-sm">별도: 단가에 세금을 더함 · 포함: 단가 안에 세금이 들어 있음(공급가액을 거꾸로 계산). 세율은 줄마다 바꿀 수 있습니다(면세 0%).</p></div></details>
    <table class="items-table of-items-tbl"><thead><tr><th class="col-x"></th><th>제품</th><th class="col-qty"><span class="req">수량</span></th><th class="col-qty">${K.priceLabel}</th>
      <th class="col-disc">할인 <span class="muted" id="of-disc-u">(${v.disc_type === 'amt' ? curSym() : '%'})</span></th><th class="col-tax" ${taxOn() ? '' : 'hidden'}>세율 (%)</th><th class="col-amt">금액</th></tr></thead><tbody id="of-items"></tbody></table>
    <div class="field-err of-err" id="of-err" role="alert"></div>
    <div class="of-sumwrap"><div class="of-count" id="of-cnt"></div><div class="of-totals" id="of-totals"></div></div>
    <section class="of-sec"><h2>커스텀 필드 <span class="muted fs-sm">이 ${K.doc}와 인쇄물에 함께 표시됩니다 (예: 주문 채널, 결제 방법)</span></h2><div id="of-fields"></div>
      <button type="button" class="text-btn of-add" id="of-add-field">${icon('plus')} 필드 추가</button><datalist id="of-field-names"></datalist></section>
    <div class="memo-box"><textarea id="of-memo" placeholder="메모 입력" aria-label="메모">${esc(v.memo)}</textarea><div class="memo-foot">메모는 ${K.doc}와 인쇄물에 표시됩니다.</div></div>
    ${st.status === 'draft' ? `<p class="of-note">${isRet ? '반품서를 등록해도 재고는 바로 바뀌지 않습니다. 고객에게서 물건을 받으면 반품서 화면의 [입고 처리]에서 재고가 늘어납니다.'
      : `주문을 확정해도 재고는 바로 바뀌지 않습니다. 물건이 ${K.tx === 'in' ? '들어오면' : '나갈 때'} ${K.doc} 화면의 [${K.done} 처리]에서 재고가 ${K.tx === 'in' ? '늘어' : '줄어'}납니다.`}</p>` : ''}
    <div class="tx-actions">${id ? `<button class="btn btn-accent btn-lg" id="of-save">저장</button>${st.status === 'draft' ? `<button class="btn btn-lg" id="of-save-open">저장 후 주문 확정</button>` : ''}`
      : isRet ? `<button class="btn btn-accent btn-lg" id="of-open">반품 등록</button>`
      : `<button class="btn btn-accent btn-lg" id="of-open">주문 확정</button><button class="btn btn-lg" id="of-draft" title="확정하지 않고 '임시 저장' 상태로 팀 목록에 저장합니다. 재고는 바뀌지 않습니다.">임시 저장</button>`}
      <button class="btn btn-lg btn-ghost" id="of-cancel">취소</button></div></div>`;
  const persist = () => { if (!id && S.of === st) localStorage.setItem(draftKey, JSON.stringify(v)); };
  // ---- 금액 ----
  const sum = () => {
    const t = orderTotalsC(v, v.items);
    $('#of-cnt', el).innerHTML = `<b>${fmtNum(v.items.length)}개 품목</b> · 총 수량 <b>${fmtNum(t.qty)}</b>`;
    $('#of-totals', el).innerHTML = `
      ${t.disc ? `<div class="ot-row"><span>할인</span><span>−${won(t.disc)}</span></div>` : ''}
      ${taxOn() ? `<div class="ot-row"><span>공급가액</span><span>${won(t.supply)}</span></div><div class="ot-row"><span>세금</span><span>${won(t.tax)}</span></div>` : ''}
      <div class="ot-row ot-sub"><span>소계</span><span>${won(t.subtotal)}</span></div>
      ${v.charges.map((c, i) => `<div class="ot-charge"><input class="input" data-ch="name" data-i="${i}" value="${esc(c.name)}" placeholder="비용 이름 (예: 배송비)" aria-label="추가 비용 이름" maxlength="60">
        <input class="input" type="text" inputmode="decimal" data-money data-ch="amount" data-i="${i}" value="${esc(moneyIn(c.amount))}" aria-label="${esc(c.name || '추가 비용')} 금액">
        <button type="button" class="x-btn" data-ch-x="${i}" aria-label="비용 빼기">${icon('x')}</button></div>`).join('')}
      <button type="button" class="text-btn of-add" id="of-add-charge">${icon('plus')} 비용 추가 <span class="muted fs-xs">(배송비·수수료 등)</span></button>
      <div class="ot-row ot-total"><span>${K.amountLabel} (${esc(teamSet().currency || 'KRW')})</span><b id="of-amt">${won(t.total)}</b></div>`;
  };
  const sumLite = () => { // 입력 중에는 칸을 다시 그리지 않고 숫자만 바꿈 (커서 유지)
    const t = orderTotalsC(v, v.items);
    $('#of-cnt', el).innerHTML = `<b>${fmtNum(v.items.length)}개 품목</b> · 총 수량 <b>${fmtNum(t.qty)}</b>`;
    const rowsEl = $$('#of-totals .ot-row', el); const vals = [...(t.disc ? [`−${won(t.disc)}`] : []), ...(taxOn() ? [won(t.supply), won(t.tax)] : []), won(t.subtotal)];
    if (rowsEl.length - 1 !== vals.length) return sum();
    vals.forEach((x, i) => { rowsEl[i].lastElementChild.textContent = x; });
    $('#of-amt', el).textContent = won(t.total);
  };
  // ---- 제품 줄 ----
  const draw = () => {
    $('#of-items', el).innerHTML = v.items.map((it, idx) => {
      const p = prod(it.product_id), locked = it.done_qty > 0 || it.returned_qty > 0, c = orderLineCalc(it, v);
      return `<tr class="item-row"><td class="col-x">${locked ? '' : `<button class="x-btn" data-rm="${idx}" aria-label="${esc(nm(it))} 빼기">${icon('x')}</button>`}</td>
        <td class="col-name"><div class="p-name">${esc(p ? p.name : it.product_name)}</div><div class="p-sub">${p ? esc(productInfo(p)) + ' · 현재고 ' + fmtNum(p.total) : '(삭제된 제품)'}${it.ref_max != null ? ` · <span class="c-in">반품 가능 ${fmtNum(it.ref_max)}</span>` : ''}${locked ? ` · <span class="c-${K.tx}">${K.done} ${fmtNum(it.done_qty)}</span>` : ''}</div></td>
        <td class="col-qty"><div class="stepper"><button type="button" class="step-btn show-m" data-ostep="-1" data-i="${idx}" aria-label="1개 빼기">${icon('minus')}</button><input class="input qty-input ${lineErr(it, 'qty') ? 'is-bad' : ''}" type="number" min="${it.done_qty || 1}" ${it.ref_max != null ? `max="${it.ref_max}"` : ''} step="1" inputmode="numeric" data-f="qty" data-i="${idx}" value="${esc(it.qty)}" aria-label="${esc(nm(it))} 수량"><button type="button" class="step-btn show-m" data-ostep="1" data-i="${idx}" aria-label="1개 더하기">${icon('plus')}</button></div></td>
        <td class="col-qty"><input class="input qty-input ${lineErr(it, 'unit_price') ? 'is-bad' : ''}" type="text" inputmode="decimal" data-money data-f="unit_price" data-i="${idx}" value="${esc(moneyIn(it.unit_price))}" aria-label="${esc(nm(it))} 단가"></td>
        <td class="col-disc"><input class="input qty-input ${lineErr(it, 'discount') ? 'is-bad' : ''}" type="text" inputmode="decimal" ${v.disc_type === 'amt' ? 'data-money' : ''} data-f="discount" data-i="${idx}" value="${esc(v.disc_type === 'amt' ? moneyIn(it.discount ?? 0) : it.discount ?? 0)}" aria-label="${esc(nm(it))} 할인 ${v.disc_type === 'amt' ? '금액' : '%'}"></td>
        <td class="col-tax" ${taxOn() ? '' : 'hidden'}><input class="input qty-input ${lineErr(it, 'tax_rate') ? 'is-bad' : ''}" type="number" min="0" max="100" step="0.1" inputmode="decimal" data-f="tax_rate" data-i="${idx}" value="${esc(it.tax_rate ?? 0)}" aria-label="${esc(nm(it))} 세율"></td>
        <td class="col-amt" data-amt="${idx}">${won(c.total)}${c.disc ? `<div class="p-sub">할인 −${won(c.disc)}</div>` : ''}</td></tr>`;
    }).join('') + (v.items.length ? '' : `<tr class="empty-m"><td colspan="7">${isPhone() ? '[제품 선택]이나 [바코드 스캔]으로' : '제품 검색, 일괄 선택, 엑셀 가져오기, 바코드 스캔으로'} ${K.doc}에 넣을 제품을 추가하세요.</td></tr>`)
      + '<tr class="search-row"><td class="col-x"></td><td colspan="6" id="of-search"></td></tr>';
    productPicker($('#of-search', el), { onPick: (p) => { add(p); draw(); setTimeout(() => $('#of-search input', el)?.focus(), 0); }, meta: (p) => `현재고 ${fmtNum(p.total)} · ${won(priceOf(p))}` });
    sum(); persist();
  };
  const drawFields = () => {
    $('#of-fields', el).innerHTML = v.fields.map((f, i) => `<div class="of-field"><input class="input" list="of-field-names" data-cf="name" data-i="${i}" value="${esc(f.name)}" placeholder="필드 이름" aria-label="필드 이름" maxlength="40">
      <input class="input" data-cf="value" data-i="${i}" value="${esc(f.value)}" placeholder="값" aria-label="${esc(f.name || '필드')} 값" maxlength="200"><button type="button" class="x-btn" data-cf-x="${i}" aria-label="필드 빼기">${icon('x')}</button></div>`).join('');
    let names = []; try { names = JSON.parse(localStorage.getItem(`sb_ofields_${S.teamId}`)) || []; } catch {}
    $('#of-field-names', el).innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
  };
  // ---- 가격 기준 ----
  let lastPrices = null;
  const loadLast = async () => { lastPrices = v.basis === 'last' && v.partner_id ? await tapi('GET', `/order-prices?kind=${kind}&partner=${v.partner_id}`).catch(() => ({})) : null; };
  const priceOf = (p) => (st.ref ? st.ref.items.find((x) => x.product_id === p.id)?.unit_price : null) ?? (lastPrices && lastPrices[p.id] != null ? lastPrices[p.id] : p[K.priceKey] || 0);
  const add = (p, qty = 1) => {
    const ex = v.items.find((i) => i.product_id === p.id);
    if (ex) { ex.qty = (+ex.qty || 0) + qty; return; }
    const ri = st.ref?.items.find((x) => x.product_id === p.id && x.done_qty - x.returned_qty > 0);
    v.items.push({ product_id: p.id, qty, unit_price: priceOf(p), discount: ri ? (v.disc_type === 'amt' ? 0 : ri.discount) : 0, tax_rate: ri ? ri.tax_rate : taxOn() ? defRate() : 0,
      ...(ri ? { ref_item_id: ri.id, ref_max: ri.done_qty - ri.returned_qty } : {}) });
  };
  // ---- 이벤트: 줄 ----
  $('#of-items', el).addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]'); if (rm) { v.items.splice(+rm.dataset.rm, 1); draw(); return; }
    const b = e.target.closest('[data-ostep]'); if (!b) return;
    const it = v.items[+b.dataset.i]; if (!it) return;
    const n = Math.max(it.done_qty || 1, (/^\d+$/.test(String(it.qty)) ? +it.qty : 0) + +b.dataset.ostep);
    const q = $(`[data-f="qty"][data-i="${b.dataset.i}"]`, el); q.value = String(n); q.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#of-items', el).addEventListener('input', (e) => {
    const f = e.target.dataset.f; if (!f) return;
    const it = v.items[+e.target.dataset.i]; it[f] = e.target.value === '' ? '' : moneyOut(e.target.value);
    if (f === 'discount') delete it.unit_disc; // 직접 고치면 자동 비례 끔
    if (f === 'qty' && it.unit_disc && v.disc_type === 'amt' && /^\d+$/.test(String(it.qty))) { // 판매서 개당 할인 × 수량
      it.discount = r2c(it.unit_disc * +it.qty);
      const di = $(`[data-f="discount"][data-i="${e.target.dataset.i}"]`, el); if (di) di.value = moneyIn(it.discount);
    }
    for (const g of f === 'qty' || f === 'unit_price' ? ['qty', 'unit_price', 'discount'] : [f]) {
      const inp = $(`[data-f="${g}"][data-i="${e.target.dataset.i}"]`, el); if (!inp) continue;
      const bad = lineErr(it, g); inp.classList.toggle('is-bad', !!bad); inp.setAttribute('aria-invalid', !!bad);
    }
    $('#of-err', el).textContent = firstErr();
    const c = orderLineCalc(it, v);
    $(`[data-amt="${e.target.dataset.i}"]`, el).innerHTML = `${won(c.total)}${c.disc ? `<div class="p-sub">할인 −${won(c.disc)}</div>` : ''}`;
    sumLite(); persist();
  });
  // ---- 세금·할인 설정 ----
  const setOpt = () => { $('#of-opt-sum', el).textContent = optSummary(); $('#of-disc-u', el).textContent = `(${v.disc_type === 'amt' ? curSym() : '%'})`; $$('.col-tax', el).forEach((c) => (c.hidden = !taxOn())); };
  $('.of-opts-body', el).addEventListener('click', (e) => {
    const d = e.target.closest('[data-disc]'), t = e.target.closest('[data-tax]');
    if (d && d.dataset.disc !== v.disc_type) { // 할인 방식을 바꾸면 같은 금액이 되게 값을 바꿔 줌
      for (const it of v.items) { const g = (+it.qty || 0) * (+it.unit_price || 0); it.discount = d.dataset.disc === 'amt' ? r2c((g * (+it.discount || 0)) / 100) : g ? r2c(((+it.discount || 0) / g) * 100) : 0; }
      v.disc_type = d.dataset.disc; v.items.forEach((it) => delete it.unit_disc);
    } else if (t && t.dataset.tax !== v.tax_type) {
      if (v.tax_type === 'none') for (const it of v.items) if (!+it.tax_rate) it.tax_rate = defRate();
      v.tax_type = t.dataset.tax;
    } else return;
    $$('[data-disc]', el).forEach((x) => { const on = x.dataset.disc === v.disc_type; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    $$('[data-tax]', el).forEach((x) => { const on = x.dataset.tax === v.tax_type; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    setOpt(); draw();
  });
  $('#of-rate', el).oninput = (e) => { const r = +e.target.value; if (r >= 0 && r <= 100) { localStorage.setItem('sb_tax_rate', r); setOpt(); } };
  // ---- 추가 비용 / 커스텀 필드 ----
  $('#of-totals', el).addEventListener('input', (e) => { const k = e.target.dataset.ch; if (!k) return; const c = v.charges[+e.target.dataset.i]; c[k] = k === 'amount' ? (e.target.value === '' ? '' : moneyOut(e.target.value)) : e.target.value; $('#of-err', el).textContent = firstErr(); $('#of-amt', el).textContent = won(orderTotalsC(v, v.items).total); persist(); });
  $('#of-totals', el).addEventListener('click', (e) => {
    if (e.target.closest('#of-add-charge')) { v.charges.push({ name: '', amount: '' }); sum(); $$('[data-ch="name"]', el).pop()?.focus(); persist(); return; }
    const x = e.target.closest('[data-ch-x]'); if (x) { v.charges.splice(+x.dataset.chX, 1); sum(); persist(); }
  });
  $('#of-fields', el).addEventListener('input', (e) => { const k = e.target.dataset.cf; if (!k) return; v.fields[+e.target.dataset.i][k] = e.target.value; $('#of-err', el).textContent = firstErr(); persist(); });
  $('#of-fields', el).addEventListener('click', (e) => { const x = e.target.closest('[data-cf-x]'); if (x) { v.fields.splice(+x.dataset.cfX, 1); drawFields(); persist(); } });
  $('#of-add-field', el).onclick = () => { v.fields.push({ name: '', value: '' }); drawFields(); $$('[data-cf="name"]', el).pop()?.focus(); };
  // ---- 머리 부분 ----
  $('#of-partner', el).onchange = async (e) => {
    if (e.target.value === '__new') { e.target.value = v.partner_id || ''; return partnerModal({ kind: K.pkind }, async (pid) => { S.partners = await tapi('GET', '/partners'); v.partner_id = pid; orderForm(el, kind, id); }); }
    v.partner_id = e.target.value ? +e.target.value : ''; persist();
    if (v.basis === 'last') { await loadLast(); repriceAsk(); }
    if (isRet && !v.ref_order_id) fillRefOptions();
  };
  $('#of-add-partner', el)?.addEventListener('click', () => partnerModal({ kind: K.pkind }, async (pid) => { S.partners = await tapi('GET', '/partners'); v.partner_id = pid; orderForm(el, kind, id); }));
  const repriceAsk = async () => {
    const open = v.items.filter((i) => !(i.done_qty > 0));
    if (!open.length) return;
    const changes = open.filter((i) => { const p = prod(i.product_id); return p && priceOf(p) !== +i.unit_price; });
    if (!changes.length) return;
    if (!(await confirmBox(`이미 넣은 ${changes.length}개 품목의 단가도 '${v.basis === 'last' ? '최근 거래 단가' : '기본 가격'}'으로 바꿀까요?`, { ok: '단가 바꾸기' }))) return;
    for (const i of changes) i.unit_price = priceOf(prod(i.product_id));
    draw();
  };
  $('#of-basis', el)?.addEventListener('change', async (e) => {
    v.basis = e.target.value; persist();
    if (v.basis === 'last' && !v.partner_id) toast(`${K.partner}를 고르면 그 ${K.partner}와 마지막으로 거래한 단가를 씁니다.`);
    await loadLast(); repriceAsk();
  });
  // 반품서: 판매서 고르기
  const fillRefOptions = async () => {
    const box = $('#of-ref', el); if (!box) return;
    const list = (await tapi('GET', `/orders?kind=sale${v.partner_id ? `&partner=${v.partner_id}` : ''}`).catch(() => []))
      .filter((o) => o.done_qty - o.returned_qty > 0 && !['draft', 'canceled'].includes(o.status));
    box.innerHTML = `<option value="">연결 안 함 (판매서 없이 반품)</option>${list.map((o) => `<option value="${o.id}">${esc(o.no)} · ${esc(o.partner_name || '고객 없음')} · ${esc(o.order_date)} · 출고 ${fmtNum(o.done_qty)}개</option>`).join('')}`;
  };
  $('#of-ref', el)?.addEventListener('change', async (e) => {
    if (!e.target.value) return;
    try {
      const so = await tapi('GET', `/orders/${e.target.value}`);
      if (v.items.length && !(await confirmBox(`넣은 ${v.items.length}개 품목을 지우고 ${esc(so.no)}의 반품 가능한 제품으로 채울까요?`, { ok: '불러오기' }))) { e.target.value = ''; return; }
      st.ref = so; Object.assign(v, returnDraftFromSale(so), { order_date: v.order_date, memo: v.memo, no: v.no, fields: v.fields, charges: v.charges });
      persist(); orderForm(el, kind, id);
    } catch (err) { errToast(err); }
  });
  $('#of-ref-x', el)?.addEventListener('click', async () => {
    if (!(await confirmBox('판매서 연결을 끊을까요?<br><span class="muted">반품 가능 수량 제한이 없어지고, 입고해도 판매서의 반품 수량에 반영되지 않습니다.</span>', { ok: '연결 끊기', danger: true, title: '판매서 연결 끊기' }))) return;
    st.ref = null; v.ref_order_id = null; v.ref_no = ''; v.items.forEach((i) => { delete i.ref_item_id; i.ref_max = null; }); persist(); orderForm(el, kind, id); });
  if (isRet && !v.ref_order_id) fillRefOptions();
  if (isRet && v.ref_order_id && !st.ref && !id) tapi('GET', `/orders/${v.ref_order_id}`).then((so) => { st.ref = so; }).catch(() => {});
  $('#of-no', el).oninput = (e) => { v.no = e.target.value; persist(); };
  $('#of-date', el).onchange = (e) => { v.order_date = e.target.value; persist(); };
  $('#of-due', el)?.addEventListener('change', (e) => { v.due_date = e.target.value; persist(); });
  $('#of-memo', el).oninput = (e) => { v.memo = e.target.value; persist(); };
  // ---- 제품 넣기 ----
  $('#of-pick-m', el).onclick = () => productPickerScreen({
    title: `${K.doc}에 넣을 제품`, stockOf: (p) => p.total,
    selected: v.items.map((i) => [i.product_id, i.qty]), emptyQty: () => 1,
    onDone: (list) => {
      const old = new Map(v.items.map((i) => [i.product_id, i]));
      const kept = v.items.filter((i) => (i.done_qty || i.returned_qty) && !list.some(([pid]) => pid === i.product_id)); // 처리된 줄은 빼지 않음
      v.items = []; for (const [pid, qty] of list) { if (old.has(pid)) v.items.push({ ...old.get(pid), qty }); else if (prod(pid)) add(prod(pid), qty); }
      v.items.push(...kept);
      if (kept.length) toast('이미 처리된 제품은 빼지 않았습니다.', true);
      draw();
    },
  });
  $('#of-batch', el).onclick = () => batchSelectModal((ids) => { ids.forEach((pid) => { if (!v.items.some((i) => i.product_id === pid) && prod(pid)) add(prod(pid)); }); draw(); });
  $('#of-import', el).onclick = async () => {
    const f = await pickFile(); if (!f) return;
    try {
      const rows = await readSheet(f);
      let ok = 0; const miss = [];
      const ik = teamSet().import_key || 'barcode', field = { barcode: 'barcode', sku: 'sku', name: 'name' }[ik];
      for (const r of rows) {
        const key = pickVal(r, ...({ barcode: ['바코드', 'barcode'], sku: ['SKU', 'sku'], name: ['제품명', 'name'] }[ik])) || pickVal(r, 'SKU', '바코드', 'barcode', '제품명', 'name');
        const qty = Math.trunc(+pickVal(r, '수량', 'qty', 'quantity'));
        const p = S.products.find((x) => x[field] && x[field] === key) || findByCode(key) || S.products.find((x) => x.name === key);
        if (!p || !(qty > 0)) { if (key) miss.push(key); continue; }
        const price = pickVal(r, '단가', K.priceLabel, 'price', 'unit_price'), disc = pickVal(r, '할인', 'discount');
        const ex = v.items.find((i) => i.product_id === p.id);
        if (ex) ex.qty = qty; else add(p, qty);
        const it = v.items.find((i) => i.product_id === p.id);
        if (price !== '' && +price >= 0) it.unit_price = +price;
        if (disc !== '' && +disc >= 0) it.discount = +disc;
        ok++;
      }
      draw();
      toast(`${ok}개 품목을 가져왔습니다.${miss.length ? ` (찾을 수 없음 ${miss.length}개: ${miss.slice(0, 3).join(', ')})` : ''}`, ok === 0);
    } catch (e) { errToast(e); }
  };
  const onCode = (code) => { const p = findByCode(code); if (!p) { toast(`등록되지 않은 바코드: ${code}`, true); return `등록되지 않은 바코드: ${code}`; } add(p); draw(); toast(`${p.name} 추가`); return `${p.name} 추가`; };
  $('#of-scan', el).onclick = () => scanModal(onCode);
  S.scanPage = onCode;
  $('#of-reset', el)?.addEventListener('click', async () => {
    if ((v.items.length || v.memo) && !(await confirmBox(`입력한 ${v.items.length}개 품목과 메모를 모두 지울까요?`, { ok: '초기화', danger: true }))) return;
    localStorage.removeItem(draftKey); S.of = null; orderForm(el, kind, id);
  });
  const back = (oid) => { if (!id) localStorage.removeItem(draftKey); S.of = null; go(`/t/${S.teamId}/${K.page}/${oid}`); };
  $('#of-cancel', el).onclick = async () => {
    const changed = id ? JSON.stringify(v) !== st.orig : v.items.length > 0 || !!v.memo;
    if (changed && !(await confirmBox(id ? '고친 내용을 저장하지 않고 나갈까요?' : `작성 중인 ${K.doc}(${v.items.length}개 품목)를 지우고 나갈까요?`, { ok: id ? '저장 안 하고 나가기' : '지우고 나가기', danger: true }))) return;
    if (!id) localStorage.removeItem(draftKey);
    S.of = null; go(id ? `/t/${S.teamId}/${K.page}/${id}` : `/t/${S.teamId}/${K.list}`);
  };
  const save = async (btn, status) => {
    if (!v.order_date) return fieldError($('#of-date', el), `${K.dateLabel}을 입력하세요.`);
    if (!v.items.length) return toast('제품을 추가하세요.', true);
    const err = firstErr(); if (err) { $('#of-err', el).textContent = err; return toast(err, true); }
    const body = { kind, partner_id: v.partner_id || null, order_date: v.order_date, due_date: v.due_date || null, memo: v.memo, status, no: String(v.no || '').trim(),
      disc_type: v.disc_type, tax_type: v.tax_type, ref_order_id: v.ref_order_id || null,
      charges: v.charges.filter((c) => String(c.name || '').trim() || +c.amount).map((c) => ({ name: String(c.name).trim(), amount: +c.amount || 0 })),
      fields: v.fields.filter((f) => String(f.name || '').trim() || String(f.value || '').trim()).map((f) => ({ name: String(f.name).trim(), value: String(f.value || '').trim() })),
      items: v.items.map((i) => ({ id: i.id, product_id: i.product_id, qty: +i.qty, unit_price: +i.unit_price || 0, discount: +i.discount || 0, tax_rate: +i.tax_rate || 0, ref_item_id: i.ref_item_id || null })) };
    btn.disabled = true;
    try {
      const o = id ? await tapi('PUT', `/orders/${id}`, body) : await tapi('POST', '/orders', body);
      localStorage.setItem(`sb_otax_${kind}`, JSON.stringify({ disc_type: v.disc_type, tax_type: v.tax_type }));
      let names = []; try { names = JSON.parse(localStorage.getItem(`sb_ofields_${S.teamId}`)) || []; } catch {}
      localStorage.setItem(`sb_ofields_${S.teamId}`, JSON.stringify([...new Set([...body.fields.map((f) => f.name), ...names])].slice(0, 30)));
      toast(id ? '저장했습니다.' : isRet ? `${o.no} 반품을 등록했습니다.` : status === 'open' ? `${o.no} 주문을 확정했습니다.` : `${o.no} 임시 저장했습니다.`);
      back(o.id);
    } catch (e) { errToast(e); btn.disabled = false; }
  };
  $('#of-open', el)?.addEventListener('click', (e) => save(e.currentTarget, 'open'));
  $('#of-draft', el)?.addEventListener('click', (e) => save(e.currentTarget, 'draft'));
  $('#of-save', el)?.addEventListener('click', (e) => save(e.currentTarget));
  $('#of-save-open', el)?.addEventListener('click', (e) => save(e.currentTarget, 'open'));
  // 쉼표: 칸을 벗어나면 1,000 단위로 정리
  el.querySelector('.order-form').addEventListener('focusout', (e) => { const t = e.target; if (t.matches('[data-money]') && t.value.trim() !== '' && Number.isFinite(moneyOut(t.value))) t.value = moneyIn(moneyOut(t.value)); });
  drawFields(); draw();
  if (v.basis === 'last') loadLast();
}

// 입고/출고 처리 · 반품 창
function orderMoveModal(o, role, after) {
  const K = OK[o.kind];
  const type = role === 'fulfill' ? K.tx : K.ret;
  const title = role === 'fulfill' ? `${K.done} 처리` : `${K.label} 반품`;
  const max = (i) => (role === 'fulfill' ? Math.max(0, i.qty - i.done_qty) : Math.max(0, i.done_qty - i.returned_qty));
  const items = o.items.filter((i) => max(i) > 0 && S.products.some((p) => p.id === i.product_id));
  const qty = Object.fromEntries(items.map((i) => [i.id, role === 'fulfill' ? max(i) : 0]));
  const lastLoc = localStorage.getItem(`sb_oloc_${S.teamId}`);
  let loc = S.locations.some((l) => l.id === +lastLoc) ? +lastLoc : S.locations[0]?.id;
  const stockAt = (i) => S.products.find((p) => p.id === i.product_id)?.stock[loc] || 0;
  const afterHTML = (i) => { const n = Number.isNaN(qty[i.id]) ? 0 : qty[i.id] || 0, a = stockAt(i) + (type === 'in' ? n : -n);
    return n ? `<b class="${a < 0 ? 'qty-low' : ''}">${fmtNum(a)}</b>` : `<span class="muted">${fmtNum(stockAt(i))}</span>`; };
  const verb = role === 'fulfill' ? K.done : '반품';
  const hint = role === 'return' ? (o.kind === 'sale' ? '고객에게서 돌려받은 수량만큼 선택한 위치에 재고가 늘어납니다.' : '공급처로 돌려보낸 수량만큼 선택한 위치에서 재고가 줄어듭니다.')
    : (o.kind === 'purchase' ? '입력한 수량만큼 선택한 위치에 입고됩니다.' : '입력한 수량만큼 선택한 위치에서 출고됩니다.');
  modal({
    title, wide: true,
    body: `<p class="muted" style="margin:0 0 14px">${hint}</p>
      <div class="grid-2"><div class="field"><label class="req">위치</label><select class="input" id="om-loc">${S.locations.map((l) => `<option value="${l.id}" ${l.id === loc ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
      <div class="field"><label>날짜 <span class="muted">(비우면 현재 시각)</span></label><input class="input" type="datetime-local" id="om-date"></div></div>
      <div style="display:flex;gap:12px;margin:4px 0 8px"><button class="text-btn" id="om-all">모두 최대 수량</button><button class="text-btn" id="om-zero">모두 0</button></div>
      <div class="table-wrap"><table class="tbl om-tbl"><thead><tr><th>제품</th><th class="num">${role === 'fulfill' ? '남은 수량' : '반품 가능'}</th><th class="num">위치 현재고</th><th class="num" style="width:130px">${verb} 수량</th><th class="num">처리 후</th></tr></thead>
        <tbody id="om-body"></tbody></table></div>
      <div class="field-err" id="om-err" role="alert"></div>
      <div class="field" style="margin-top:12px"><label>메모</label><input class="input" id="om-memo" placeholder="히스토리에 함께 기록됩니다"></div>`,
    foot: `<button class="btn" data-close>닫기</button><button class="btn btn-primary" id="om-ok">${verb} 완료</button>`,
    onMount: (m, close) => {
      const draw = () => {
        $('#om-body', m).innerHTML = items.map((i) => `<tr><td class="name-cell"><div>${esc(i.product_name)}</div><div class="muted fs-xs">${esc(productInfoById(i.product_id, i.sku || ''))}</div></td>
          <td class="num" data-l="${role === 'fulfill' ? '남은' : '반품 가능'}">${fmtNum(max(i))}</td><td class="num" data-l="현재고" data-stock="${i.id}">${fmtNum(stockAt(i))}</td>
          <td class="num"><input class="input qty-input" type="number" min="0" max="${max(i)}" step="1" inputmode="numeric" data-q="${i.id}" value="${Number.isNaN(qty[i.id]) ? '' : qty[i.id]}" style="width:110px;text-align:right" aria-label="${esc(i.product_name)} ${verb} 수량"></td>
          <td class="num" data-l="처리 후" data-after="${i.id}">${afterHTML(i)}</td></tr>`).join('')
          || `<tr><td colspan="5"><div class="empty">${verb}할 수 있는 제품이 없습니다.</div></td></tr>`;
      };
      draw();
      $('#om-loc', m).onchange = (e) => { loc = +e.target.value; draw(); };
      const raw = {};
      const check = () => {
        const notInt = items.filter((i) => Number.isNaN(qty[i.id]));
        const over = items.filter((i) => qty[i.id] > max(i));
        $$('[data-q]', m).forEach((inp) => { const it = items.find((i) => i.id === +inp.dataset.q); const bad = Number.isNaN(qty[it.id]) || qty[it.id] > max(it); inp.classList.toggle('is-bad', bad); inp.setAttribute('aria-invalid', bad); });
        $('#om-err', m).textContent = notInt.length ? `수량은 0 이상의 정수로 입력하세요: ${notInt.map((i) => i.product_name).join(', ')}`
          : over.length ? `남은 수량을 넘었습니다: ${over.map((i) => `${i.product_name} 최대 ${fmtNum(max(i))}개`).join(', ')}` : '';
        $('#om-ok', m).disabled = notInt.length > 0 || over.length > 0 || !items.some((i) => qty[i.id] > 0);
      };
      $('#om-body', m).oninput = (e) => { const q = e.target.dataset.q; if (q) { raw[q] = e.target.value; qty[q] = /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value === '' ? 0 : NaN;
        const it = items.find((x) => x.id === +q); const c = $(`[data-after="${q}"]`, m); if (it && c) c.innerHTML = afterHTML(it); } check(); };
      $('#om-all', m).onclick = () => { items.forEach((i) => (qty[i.id] = max(i))); draw(); check(); };
      $('#om-zero', m).onclick = () => { items.forEach((i) => (qty[i.id] = 0)); draw(); check(); };
      check();
      $('#om-ok', m).onclick = async () => {
        const picks = items.filter((i) => qty[i.id] > 0);
        if (!picks.length) return toast('수량을 입력하세요.', true);
        const over = picks.find((i) => qty[i.id] > max(i)); if (over) return toast(`최대 ${fmtNum(max(over))}개까지 ${verb}할 수 있습니다: ${over.product_name}`, true);
        let allow = false;
        if (type === 'out') {
          const short = picks.filter((i) => stockAt(i) - qty[i.id] < 0);
          if (short.length) {
            allow = await confirmBox(`재고가 부족한 품목이 ${short.length}개 있습니다.<br><span class="muted">${short.slice(0, 5).map((i) => esc(i.product_name)).join(', ')}</span><br>그래도 진행할까요? (재고가 마이너스가 됩니다)`, { ok: '진행', danger: true });
            if (!allow) return;
          }
        }
        const d = $('#om-date', m).value;
        const btn = $('#om-ok', m); btn.disabled = true;
        try {
          await tapi('POST', `/orders/${o.id}/${role}`, { location_id: loc, date: d ? new Date(d).toISOString() : null, memo: $('#om-memo', m).value, allow_negative: allow,
            items: picks.map((i) => ({ item_id: i.id, qty: qty[i.id] })) });
          localStorage.setItem(`sb_oloc_${S.teamId}`, loc);
          await Promise.all([refreshProducts(), refreshLocations()]);
          close(); toast(`${verb} 처리했습니다.`); after();
        } catch (e) { errToast(e); btn.disabled = false; }
      };
    },
  });
}

// 발주서 / 판매서 / 반품서 인쇄 (여러 건을 한 창에서 한 장씩)
function printOrders(list) {
  if (!list.length) return;
  const c = S.team.company || {};
  const w = window.open('', '_blank');
  if (!w) return toast('팝업이 차단되었습니다. 브라우저에서 팝업을 허용해 주세요.', true);
  const party = (title, rows) => `<div class="party"><h3>${title}</h3><table>${rows.filter((r) => r[1]).map(([k, val]) => `<tr><th>${k}</th><td>${esc(val).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table></div>`;
  const me = [['상호', c.name || S.team.name], ['사업자번호', c.biz_no], ['대표자', c.ceo], ['전화', c.phone], ['이메일', c.email], ['주소', c.address]];
  const doc = (o) => {
    const K = OK[o.kind], T = o.totals, taxOn = o.tax_type !== 'none', discOn = o.items.some((i) => +i.discount > 0);
    const them = [['상호', o.partner_name || '-'], ['담당자', o.partner_contact], ['전화', o.partner_phone], ['이메일', o.partner_email], ['주소', o.partner_address]];
    const cols = 5 + (discOn ? 1 : 0) + (taxOn ? 2 : 0);
    return `<section class="doc"><h1>${K.doc}</h1><div class="meta">번호 ${esc(o.no)} · ${K.dateLabel} ${esc(o.order_date)}${o.due_date ? ` · ${K.done} 예정일 ${esc(o.due_date)}` : ''}${o.ref_order_no ? ` · 판매서 ${esc(o.ref_order_no)}` : ''}</div>
      <div class="parties">${o.kind === 'purchase' ? party('발주처', me) + party('공급처', them) : party('공급자', me) + party('고객', them)}</div>
      ${(o.fields || []).length ? `<table class="fields">${o.fields.map((f) => `<tr><th>${esc(f.name)}</th><td>${esc(f.value)}</td></tr>`).join('')}</table>` : ''}
      <table class="items"><thead><tr><th style="width:36px">No</th><th>제품명</th><th>SKU</th><th class="num">수량</th><th class="num">단가</th>${discOn ? `<th class="num">할인</th>` : ''}${taxOn ? '<th class="num">공급가액</th><th class="num">세금</th>' : ''}<th class="num">금액</th></tr></thead><tbody>
      ${o.items.map((i, n) => `<tr><td class="num">${n + 1}</td><td>${esc(i.product_name)}</td><td>${esc(i.sku || '')}</td><td class="num">${fmtNum(i.qty)}</td><td class="num">${won(i.unit_price)}</td>
        ${discOn ? `<td class="num">${+i.discount ? (o.disc_type === 'amt' ? won(i.discount) : `${+i.discount}%`) : ''}</td>` : ''}${taxOn ? `<td class="num">${won(i.calc.supply)}</td><td class="num">${won(i.calc.tax)}</td>` : ''}<td class="num">${won(i.calc.total)}</td></tr>`).join('')}
      <tr class="total"><td colspan="3">합계</td><td class="num">${fmtNum(o.items.reduce((a, i) => a + i.qty, 0))}</td><td colspan="${cols - 4}"></td><td class="num">${won(T.subtotal)}</td></tr></tbody></table>
      <table class="sums">${discOn ? `<tr><th>할인</th><td>−${won(T.disc)}</td></tr>` : ''}${taxOn ? `<tr><th>공급가액</th><td>${won(T.supply)}</td></tr><tr><th>세금</th><td>${won(T.tax)}</td></tr>` : ''}
        ${(o.charges || []).map((ch) => `<tr><th>${esc(ch.name)}</th><td>${won(ch.amount)}</td></tr>`).join('')}<tr class="grand"><th>${K.amountLabel}</th><td>${won(T.total)}</td></tr></table>
      ${o.memo ? `<div class="memo"><b>메모</b><br>${esc(o.memo)}</div>` : ''}</section>`;
  };
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${list.length > 1 ? `${OK[list[0].kind].doc} ${list.length}건` : `${OK[list[0].kind].doc} ${esc(list[0].no)}`}</title><style>
    body{font-family:'Pretendard Variable',Pretendard,'Malgun Gothic',sans-serif;color:#111;margin:32px;font-size:13px}
    h1{text-align:center;letter-spacing:12px;font-size:28px;margin:0 0 6px}.meta{text-align:center;color:#555;margin-bottom:24px}
    .parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}.party h3{margin:0 0 6px;font-size:14px}
    table{width:100%;border-collapse:collapse}.party th,.party td,.fields th,.fields td{border:1px solid #999;padding:5px 8px;text-align:left;vertical-align:top}.party th,.fields th{width:90px;background:#f3f3f3;font-weight:500}
    .fields{margin-bottom:16px}table.items th,table.items td{border:1px solid #999;padding:6px 8px}table.items th{background:#f3f3f3;font-weight:500}
    .num{text-align:right}.total td{font-weight:700;background:#fafafa}
    .sums{width:300px;margin:10px 0 0 auto}.sums th,.sums td{padding:4px 8px;border-bottom:1px solid #ddd;text-align:right}.sums th{font-weight:500;color:#444}.sums .grand th,.sums .grand td{font-size:15px;font-weight:800;color:#111;border-bottom:2px solid #111}
    .memo{margin-top:16px;border:1px solid #999;padding:8px;min-height:40px;white-space:pre-wrap}
    .doc{break-after:page;page-break-after:always}.doc:last-child{break-after:auto;page-break-after:auto}
    @media print{body{margin:12mm}}</style></head><body>${list.map(doc).join('')}
    <script>window.onload=()=>setTimeout(()=>window.print(),200)<\/script></body></html>`);
  w.document.close();
}

// ---------------- 재고 조사 (추가기능) ----------------
// 위치 하나에서 실제 수량을 세고(팀원이 함께, 스캔은 +1씩 더해짐), 끝나면 차이를 '조정' 1건으로 반영
const COUNT_ST = { counting: ['진행 중', 'partial'], done: ['완료', 'done'], canceled: ['취소', 'canceled'] };
const countBadge = (s) => `<span class="badge st st-${COUNT_ST[s]?.[1] || 'draft'}">${COUNT_ST[s]?.[0] || esc(s)}</span>`;
async function pageCounts(el) {
  const F = (S.countF ||= { st: '' });
  el.innerHTML = `${pageHead('재고 조사', '추가기능', `<button class="btn btn-primary" id="c-new">${icon('plus')} 재고 조사 시작</button>`)}
    <p class="muted c-intro">위치 하나를 정해 실제 수량을 세고, 끝나면 차이를 한 번에 재고에 반영합니다. 팀원과 함께 세거나 바코드로 스캔할 수 있습니다.</p>
    <div class="tabs" id="c-tabs" role="tablist">${[['', '전체'], ['counting', '진행 중'], ['done', '완료'], ['canceled', '취소']].map(([k, l]) => `<button class="tab ${F.st === k ? 'active' : ''}" role="tab" aria-selected="${F.st === k}" data-st="${k}">${l} <span class="tab-n" data-n="${k}"></span></button>`).join('')}</div>
    <div class="m-cards" id="c-cards" role="list"></div>
    <div class="table-wrap hide-m"><table class="tbl counts-tbl"><thead><tr><th>제목</th><th>위치</th><th>상태</th><th class="num">제품 (센 수 / 전체)</th><th>시작일</th><th>시작한 사람</th></tr></thead>
      <tbody id="c-body"><tr><td colspan="6"><div class="empty">불러오는 중…</div></td></tr></tbody></table></div>`;
  $('#c-new', el).onclick = () => go(`/t/${S.teamId}/count/new`);
  $$('#c-tabs [data-st]', el).forEach((b) => (b.onclick = () => { F.st = b.dataset.st; pageCounts(el); }));
  let list;
  try { list = await tapi('GET', '/counts'); } catch (e) { return errToast(e); }
  if (!el.isConnected) return;
  $$('[data-n]', el).forEach((n) => { const c = n.dataset.n ? list.filter((x) => x.status === n.dataset.n).length : list.length; n.textContent = c || ''; });
  const rows = F.st ? list.filter((x) => x.status === F.st) : list;
  const prog = (c) => { const pct = c.item_count ? Math.round((c.counted_count / c.item_count) * 100) : 0;
    if (c.status === 'done') return `<span class="c-done-txt">${fmtNum(c.counted_count)}개 반영${c.item_count > c.counted_count ? ` · ${fmtNum(c.item_count - c.counted_count)}개 그대로` : ''}</span>`;
    return `<div class="o-prog ${pct >= 100 ? 'full' : ''}"><span>${fmtNum(c.counted_count)} / ${fmtNum(c.item_count)}</span><i><b style="width:${pct}%"></b></i></div>`; };
  const empty = `<div class="empty">${icon('check')}<div>${list.length ? '이 상태의 재고 조사가 없습니다.' : '등록된 재고 조사가 없습니다.<br>팀원과 함께 실제 재고를 확인하고 수량을 정확하게 맞춰 보세요.'}</div>
    ${list.length ? '' : `<button class="btn btn-primary" style="margin-top:12px" data-c-new>${icon('plus')} 재고 조사 시작</button>`}</div>`;
  $('#c-body', el).innerHTML = rows.map((c) => `<tr class="clickable" data-id="${c.id}"><td class="name-cell"><b>${esc(c.title)}</b></td><td>${esc(c.location_name || '(삭제된 위치)')}</td>
    <td>${countBadge(c.status)}</td><td class="num">${prog(c)}</td><td>${fmtDate(c.created_at.replace(' ', 'T') + 'Z')}</td><td>${esc(c.user_name || '')}</td></tr>`).join('') || `<tr><td colspan="6">${empty}</td></tr>`;
  $('#c-cards', el).innerHTML = rows.map((c) => `<a class="m-card" role="listitem" href="#/t/${S.teamId}/count/${c.id}"><div class="mc-top"><b>${esc(c.title)}</b>${countBadge(c.status)}</div>
    <div class="mc-sub">${esc(c.location_name || '(삭제된 위치)')} · ${fmtDate(c.created_at.replace(' ', 'T') + 'Z')} · ${esc(c.user_name || '')}</div><div class="mc-foot"><span>센 제품</span>${prog(c)}</div></a>`).join('') || empty;
  $('#c-body', el).onclick = (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) go(`/t/${S.teamId}/count/${tr.dataset.id}`); };
  $$('[data-c-new]', el).forEach((b) => (b.onclick = () => $('#c-new', el).click()));
}
async function pageCount(el, page, sub) {
  if (sub === 'new') return countForm(el);
  let c;
  try { c = await tapi('GET', `/counts/${parseInt(sub, 10)}`); } catch (e) { errToast(e); return go(`/t/${S.teamId}/counts`); }
  if (!el.isConnected) return;
  const live = c.status === 'counting';
  const F = { tab: 'all', q: '' };
  const diff = (i) => (i.counted == null ? null : i.counted - i.expected);
  const stat = () => { const counted = c.items.filter((i) => i.counted != null && !i.deleted); const dif = counted.filter((i) => diff(i) !== 0);
    return { total: c.items.filter((i) => !i.deleted).length, counted: counted.length, diff: dif.length, plus: dif.filter((i) => diff(i) > 0).length, minus: dif.filter((i) => diff(i) < 0).length }; };
  el.innerHTML = `<div class="count-view">${pageHead(`${esc(c.title)} ${countBadge(c.status)}`, `<a class="link" href="#/t/${S.teamId}/counts">재고 조사</a>`,
      `${live ? `<button class="btn hide-m" id="cv-scan">${icon('scan')} 바코드 스캔</button><button class="btn btn-primary hide-m" id="cv-done">${icon('check')} 완료하고 반영</button>` : ''}
       <button class="btn btn-icon" id="cv-more" title="더보기" aria-label="더보기">${icon('more')}</button>`)}
    <div class="card cv-info"><dl class="kv cv-kv"><dt>위치</dt><dd><b>${esc(c.location_name || '(삭제된 위치)')}</b></dd><dt>시작</dt><dd>${fmtDT(c.created_at.replace(' ', 'T') + 'Z')} · ${esc(c.user_name || '')}</dd>
      ${c.status === 'done' ? `<dt>완료</dt><dd>${fmtDT(c.done_at.replace(' ', 'T') + 'Z')} · ${esc(c.done_by_name || '')}${c.tx_id ? ` · <a class="link" href="#/t/${S.teamId}/history" id="cv-tx">조정 기록 보기</a>` : ' · 바뀐 재고 없음'}</dd>` : ''}
      ${c.memo ? `<dt>메모</dt><dd class="pre-wrap">${esc(c.memo)}</dd>` : ''}</dl>
      <div class="cv-prog" id="cv-prog"></div></div>
    <div class="toolbar cv-toolbar"><div class="seg-toggle" role="group" aria-label="보기" id="cv-tabs">${[['all', '전체'], ['todo', '안 셈'], ['diff', '차이 있음'], ['same', '일치']].map(([k, l]) => `<button type="button" data-tab="${k}" class="${k === 'all' ? 'on' : ''}" aria-pressed="${k === 'all'}">${l} <span data-tn="${k}"></span></button>`).join('')}</div>
      <div class="search-box cv-search">${icon('search')}<input class="input" id="cv-q" placeholder="제품명·SKU·바코드 검색" aria-label="제품 검색"></div><div class="spacer"></div>
      ${live ? `<span class="muted fs-sm" id="cv-save" role="status"></span><button type="button" class="text-btn" id="cv-refresh">${icon('refresh')}<span class="hide-m">새로고침</span></button>` : ''}</div>
    <div class="m-cards" id="cv-cards" role="list"></div>
    <div class="table-wrap hide-m"><table class="tbl cv-tbl"><thead><tr><th>제품</th><th class="num">${live ? '전산 수량' : '조사 당시 전산'}</th><th class="num cv-col-count">실사 수량</th><th class="num">차이</th><th>센 사람</th></tr></thead><tbody id="cv-body"></tbody></table></div>
    ${live ? `<div class="cv-mbar"><button type="button" class="btn" id="cv-scan-m">${icon('scan')} 바코드 스캔</button><button type="button" class="btn btn-primary" id="cv-done-m">${icon('check')} 완료하고 반영</button></div>` : ''}
    ${live ? '<p class="muted fs-sm">수량은 입력하는 즉시 저장되어 팀원에게도 보입니다. 스캔하면 1개씩 더해집니다. 목록에 없는 제품을 스캔하면 목록에 추가됩니다.</p>' : ''}</div>`;
  const view = () => c.items.filter((i) => {
    const d = diff(i);
    if (F.tab === 'todo' && i.counted != null) return false;
    if (F.tab === 'diff' && !(d !== null && d !== 0)) return false;
    if (F.tab === 'same' && d !== 0) return false;
    return matchText([i.name, i.sku, i.barcode], F.q);
  });
  const diffHTML = (i) => { const d = diff(i); return d === null ? '<span class="muted">-</span>' : d === 0 ? `<span class="cv-same">${icon('check')} 일치</span>` : `<b class="${d > 0 ? 'cv-plus' : 'cv-minus'}">${d > 0 ? '+' : ''}${fmtNum(d)}</b>`; };
  const countCell = (i) => live && !i.deleted ? `<div class="stepper cv-stepper"><button type="button" class="step-btn" data-cadd="-1" data-p="${i.product_id}" aria-label="${esc(i.name)} 1개 빼기">${icon('minus')}</button>
      <input class="input qty-input" type="number" min="0" step="1" inputmode="numeric" data-cnt="${i.product_id}" value="${i.counted ?? ''}" placeholder="안 셈" aria-label="${esc(i.name)} 실사 수량">
      <button type="button" class="step-btn" data-cadd="1" data-p="${i.product_id}" aria-label="${esc(i.name)} 1개 더하기">${icon('plus')}</button></div>${i.counted == null ? `<button type="button" class="text-btn cv-match" data-match="${i.product_id}">전산과 같음 (${fmtNum(i.expected)})</button>` : ''}`
    : `<b>${i.counted == null ? '<span class="muted">안 셈</span>' : fmtNum(i.counted)}</b>`;
  const rowHTML = (i) => `<tr data-row="${i.product_id}" class="${i.counted != null ? 'cv-done' : ''}"><td class="name-cell"><div>${esc(i.name || '(삭제된 제품)')}</div><div class="muted fs-xs">${esc(productInfoById(i.product_id, i.sku || ''))}</div></td>
    <td class="num">${fmtNum(i.expected ?? 0)}</td><td class="num cv-col-count">${countCell(i)}</td><td class="num" data-diff="${i.product_id}">${diffHTML(i)}</td><td class="muted fs-sm" data-by="${i.product_id}">${esc(i.counted_by_name || '')}</td></tr>`;
  const cardHTML = (i) => `<div class="m-card static cv-card ${i.counted != null ? 'cv-done' : ''}" role="listitem" data-card="${i.product_id}"><div class="mc-top"><b>${esc(i.name || '(삭제된 제품)')}</b><span data-diff="${i.product_id}">${diffHTML(i)}</span></div>
    <div class="mc-sub">${esc(productInfoById(i.product_id, i.sku || ''))} · ${live ? '전산' : '조사 당시'} ${fmtNum(i.expected ?? 0)}</div><div class="cv-card-count">${live && !i.deleted ? '' : '<span class="cv-lbl">실사 수량</span>'}${countCell(i)}</div></div>`;
  const drawStats = () => {
    const s = stat(), pct = s.total ? Math.round((s.counted / s.total) * 100) : 0;
    $('#cv-prog', el).innerHTML = `<div class="cv-nums"><div><span>센 제품</span><b>${fmtNum(s.counted)} <small>/ ${fmtNum(s.total)}</small></b></div><div><span>차이 있음</span><b>${fmtNum(s.diff)}</b></div>
      <div><span>늘어남</span><b class="cv-plus">${fmtNum(s.plus)}</b></div><div><span>줄어듦</span><b class="cv-minus">${fmtNum(s.minus)}</b></div></div>${live
        ? `<div class="progress ${pct >= 100 ? 'full' : ''}"><i style="width:${pct}%"></i></div>`
        : c.status === 'done' && s.total > s.counted ? `<p class="muted fs-sm cv-left">안 센 ${fmtNum(s.total - s.counted)}개는 재고를 바꾸지 않았습니다.</p>` : ''}`;
    const n = { all: c.items.length, todo: c.items.filter((i) => i.counted == null).length, diff: s.diff, same: c.items.filter((i) => diff(i) === 0).length };
    $$('[data-tn]', el).forEach((x) => { x.textContent = fmtNum(n[x.dataset.tn]); });
  };
  const draw = () => {
    const list = view();
    const none = `<div class="empty">${F.q ? '검색 결과가 없습니다.' : F.tab === 'todo' ? '모든 제품을 셌습니다.' : '해당하는 제품이 없습니다.'}</div>`;
    $('#cv-body', el).innerHTML = list.map(rowHTML).join('') || `<tr><td colspan="5">${none}</td></tr>`;
    $('#cv-cards', el).innerHTML = list.map(cardHTML).join('') || none;
    drawStats();
  };
  const patchRow = (i) => { // 입력 중인 칸은 다시 그리지 않음 (커서 유지)
    const act = document.activeElement;
    for (const [sel, html] of [[`tr[data-row="${i.product_id}"]`, rowHTML(i)], [`[data-card="${i.product_id}"]`, cardHTML(i)]]) {
      const old = $(sel, el); if (!old) continue;
      if (old.contains(act) && act.matches('[data-cnt]')) { $$(`[data-diff="${i.product_id}"]`, old).forEach((d) => (d.innerHTML = diffHTML(i))); old.classList.toggle('cv-done', i.counted != null); continue; }
      const t = document.createElement(old.tagName === 'TR' ? 'tbody' : 'div'); t.innerHTML = html; old.replaceWith(t.firstElementChild);
    }
    drawStats();
  };
  const merge = (items) => { let added = false; for (const n of items) { const k = c.items.findIndex((x) => x.product_id === n.product_id); if (k >= 0) c.items[k] = n; else { c.items.push(n); added = true; } } return added; };
  const saveState = (t) => { const s = $('#cv-save', el); if (s) s.textContent = t; };
  const send = async (body) => {
    saveState('저장 중…');
    try { const r = await tapi('POST', `/counts/${c.id}/items`, body); const added = merge(r.items); if (added) draw(); else r.items.forEach(patchRow); saveState('저장됨'); return r.items; }
    catch (e) { saveState(''); errToast(e); return null; }
  };
  const timers = {};
  const onInput = (e) => {
    const inp = e.target.closest('[data-cnt]'); if (!inp) return;
    const pid = +inp.dataset.cnt, raw = inp.value.trim();
    if (raw !== '' && !/^\d+$/.test(raw)) { inp.classList.add('is-bad'); return; }
    inp.classList.remove('is-bad');
    const it = c.items.find((x) => x.product_id === pid); it.counted = raw === '' ? null : +raw;
    $$(`[data-diff="${pid}"]`, el).forEach((d) => (d.innerHTML = diffHTML(it))); drawStats(); saveState('입력 중…');
    clearTimeout(timers[pid]); timers[pid] = setTimeout(() => send({ set: [{ product_id: pid, counted: raw === '' ? null : +raw }] }), 450);
  };
  const onClick = (e) => {
    const a = e.target.closest('[data-cadd]');
    if (a) { const pid = +a.dataset.p; clearTimeout(timers[pid]); send({ add: [{ product_id: pid, n: +a.dataset.cadd }] }); return; }
    const m = e.target.closest('[data-match]');
    if (m) { const it = c.items.find((x) => x.product_id === +m.dataset.match); send({ set: [{ product_id: it.product_id, counted: it.expected }] }); }
  };
  if (live) for (const box of [$('#cv-body', el), $('#cv-cards', el)]) { box.addEventListener('input', onInput); box.addEventListener('click', onClick); }
  $$('#cv-tabs [data-tab]', el).forEach((b) => (b.onclick = () => { F.tab = b.dataset.tab; $$('#cv-tabs [data-tab]', el).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); draw(); }));
  $('#cv-q', el).oninput = debounce((e) => { F.q = e.target.value.trim(); draw(); }, 150);
  const reload = async () => { try { const n = await tapi('GET', `/counts/${c.id}`); if (n.status !== c.status) return pageCount(el, page, sub); c.items = n.items; draw(); saveState('최신 상태'); } catch (e) { errToast(e); } };
  $('#cv-refresh', el)?.addEventListener('click', reload);
  // 스캔: 1개씩 더함 (여러 명이 동시에 스캔해도 서버에서 더해짐)
  const onCode = (code) => {
    const p = findByCode(code);
    if (!p) { toast(`등록되지 않은 바코드: ${code}`, true); return `등록되지 않은 바코드: ${code}`; }
    send({ add: [{ product_id: p.id, n: 1 }] }).then((items) => {
      if (!items) return;
      const it = c.items.find((x) => x.product_id === p.id);
      const row = $(`tr[data-row="${p.id}"]`, el) || $(`[data-card="${p.id}"]`, el);
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' }); row?.classList.add('cv-flash'); setTimeout(() => row?.classList.remove('cv-flash'), 900);
      toast(`${p.name} → ${fmtNum(it?.counted ?? 0)}개`);
    });
    return `${p.name} +1`;
  };
  if (live) { $('#cv-scan', el).onclick = $('#cv-scan-m', el).onclick = () => scanModal(onCode); S.scanPage = onCode; $('#cv-done-m', el).onclick = () => $('#cv-done', el).click(); }
  // 팀원이 센 것도 보이게: 화면을 보고 있고 입력 중이 아닐 때 20초마다 새로 읽음
  if (live) { const iv = setInterval(() => { if (!el.isConnected || c.status !== 'counting') return clearInterval(iv); if (document.hidden || document.activeElement?.matches('[data-cnt]')) return; reload(); }, 20000); }
  $('#cv-tx', el)?.addEventListener('click', (e) => { e.preventDefault(); S.hist.selected = c.tx_id; Object.assign(S.hist, { period: 'all', type: '', location: '', user: '', partner: '' }); go(`/t/${S.teamId}/history`); });
  $('#cv-done', el)?.addEventListener('click', () => {
    const s = stat(), todo = c.items.filter((i) => i.counted == null && !i.deleted);
    const difs = c.items.filter((i) => diff(i)).slice(0, 6);
    if (!s.counted) return toast('아직 센 제품이 없습니다. 수량을 입력하거나 스캔하세요.', true);
    modal({
      title: '재고 조사 완료',
      body: `<div class="cv-sum"><div><span>센 제품</span><b>${fmtNum(s.counted)} / ${fmtNum(s.total)}</b></div><div><span>차이 있는 제품</span><b>${fmtNum(s.diff)}</b></div></div>
        ${difs.length ? `<ul class="cv-diffs">${difs.map((i) => `<li><span>${esc(i.name)}</span><span>${fmtNum(i.expected)} → <b>${fmtNum(i.counted)}</b> <b class="${diff(i) > 0 ? 'cv-plus' : 'cv-minus'}">(${diff(i) > 0 ? '+' : ''}${fmtNum(diff(i))})</b></span></li>`).join('')}${s.diff > difs.length ? `<li class="muted">… 외 ${fmtNum(s.diff - difs.length)}개</li>` : ''}</ul>` : '<p class="muted">센 수량이 모두 전산 수량과 같습니다.</p>'}
        ${todo.length ? `<fieldset class="cv-todo"><legend>안 센 제품 ${fmtNum(todo.length)}개는</legend>
          <label class="check-label"><input type="radio" name="cv-un" value="keep" checked> 그대로 두기 <span class="muted">(재고를 바꾸지 않음)</span></label>
          <label class="check-label"><input type="radio" name="cv-un" value="zero"> 0개로 맞추기 <span class="muted">(이 위치에 없는 것으로)</span></label></fieldset>` : ''}
        <p class="muted fs-sm">반영하면 ${esc(c.location_name || '')}의 재고가 센 수량으로 바뀌고, 히스토리에 '조정' 기록 1건이 남습니다. 완료 후에는 수량을 고칠 수 없습니다.</p>`,
      foot: `<button class="btn" data-close>닫기</button><button class="btn btn-primary" id="cv-ok">완료하고 반영</button>`,
      onMount: (m, close) => {
        $('#cv-ok', m).onclick = async (e) => {
          e.currentTarget.disabled = true;
          try {
            const r = await tapi('POST', `/counts/${c.id}/complete`, { uncounted: $('[name=cv-un]:checked', m)?.value || 'keep' });
            await refreshProducts(); close(); toast(r.tx_id ? '재고 조사를 완료하고 재고에 반영했습니다.' : '재고 조사를 완료했습니다. 바뀐 재고는 없습니다.'); pageCount(el, page, sub);
          } catch (err) { e.currentTarget.disabled = false; errToast(err); }
        };
      },
    });
  });
  $('#cv-more', el).onclick = (e) => {
    e.stopPropagation();
    const st = async (action, msg) => { try { await tapi('POST', `/counts/${c.id}/status`, { action }); toast(msg); pageCount(el, page, sub); } catch (err) { errToast(err); } };
    popMenu(e.currentTarget, [
      { label: '제목·메모 고치기', icon: 'edit', onClick: () => modal({
        title: '제목·메모 고치기', body: `<div class="field"><label for="ce-title" class="req">제목</label><input class="input" id="ce-title" maxlength="100" value="${esc(c.title)}"></div><div class="field"><label for="ce-memo">메모</label><textarea class="input" id="ce-memo" rows="3">${esc(c.memo || '')}</textarea></div>`,
        foot: `<button class="btn" data-close>닫기</button><button class="btn btn-primary" id="ce-ok">저장</button>`,
        onMount: (m, close) => { $('#ce-ok', m).onclick = async () => { const t = $('#ce-title', m).value.trim(); if (!t) return fieldError($('#ce-title', m), '제목을 입력하세요.');
          try { await tapi('PUT', `/counts/${c.id}`, { title: t, memo: $('#ce-memo', m).value }); close(); toast('저장했습니다.'); pageCount(el, page, sub); } catch (err) { errToast(err); } }; },
      }) },
      { label: '엑셀 내보내기', icon: 'export', onClick: () => exportSheet(`재고조사_${c.title}`, c.items.map((i) => ({ 제품명: i.name || '(삭제된 제품)', SKU: i.sku || '', 바코드: i.barcode || '',
        [live ? '전산수량' : '조사당시전산']: i.expected ?? '', 실사수량: i.counted ?? '', 차이: diff(i) ?? '', 센사람: i.counted_by_name || '' }))) },
      ...(live ? [{ label: '조사 취소', icon: 'x', danger: true, onClick: async () => { if (await confirmBox('이 재고 조사를 취소할까요? 센 수량은 남아 있고, 나중에 [다시 열기]로 이어서 셀 수 있습니다. 재고는 바뀌지 않습니다.', { ok: '조사 취소', danger: true, title: '재고 조사 취소' })) st('cancel', '취소했습니다.'); } }] : []),
      ...(c.status === 'canceled' ? [{ label: '다시 열기', icon: 'refresh', onClick: () => st('reopen', '다시 열었습니다.') }] : []),
      ...(can('manager') ? ['-', { label: '삭제', icon: 'trash', danger: true, onClick: async () => {
        if (!(await confirmBox(`'${esc(c.title)}' 재고 조사를 삭제할까요? 센 수량 기록이 사라지고 되돌릴 수 없습니다.${c.status === 'done' ? '<br><span class="muted">이미 반영한 재고와 히스토리의 조정 기록은 그대로 남습니다.</span>' : ''}`, { ok: '삭제', danger: true, title: '재고 조사 삭제' }))) return;
        try { await tapi('DELETE', `/counts/${c.id}`); toast('삭제했습니다.'); go(`/t/${S.teamId}/counts`); } catch (err) { errToast(err); }
      } }] : []),
    ]);
  };
  draw();
}
function countForm(el) {
  const now = new Date(), stamp = `${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const autoTitle = (lid) => `${S.locations.find((l) => l.id === +lid)?.name ? S.locations.find((l) => l.id === +lid).name + ' ' : ''}${stamp} 재고 조사`;
  const v = { title: '', location_id: S.locations.length === 1 ? S.locations[0].id : '', scope: 'all', ids: [], memo: '' };
  v.title = autoTitle(v.location_id); let titleTouched = false;
  el.innerHTML = `${pageHead('재고 조사 시작', `<a class="link" href="#/t/${S.teamId}/counts">재고 조사</a>`)}
    <div class="card c-form">
      <div class="field"><label for="cf-title" class="req">제목</label><input class="input" id="cf-title" maxlength="100" value="${esc(v.title)}"></div>
      <div class="field"><label for="cf-loc" class="req">위치</label><select class="input" id="cf-loc"><option value="">위치 선택</option>${S.locations.map((l) => `<option value="${l.id}" ${v.location_id === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
        <p class="muted fs-sm">이 위치에 있는 재고를 셉니다. 여러 위치라면 위치마다 따로 시작하세요.</p></div>
      <fieldset class="field cf-scope"><legend class="req">제품</legend>
        <label class="check-label"><input type="radio" name="cf-scope" value="all" checked> 전체 제품 <span class="muted">(${fmtNum(S.products.length)}개)</span></label>
        <label class="check-label"><input type="radio" name="cf-scope" value="some"> 일부 제품</label>
        <div class="cf-some" id="cf-some" hidden><div class="cf-some-bar"><button type="button" class="btn btn-sm" id="cf-pick">${icon('batch')} 제품 고르기</button><button type="button" class="btn btn-sm" id="cf-scan">${icon('scan')} 스캔해서 넣기</button><span class="muted" id="cf-n"></span></div><div class="cf-chips" id="cf-chips"></div></div></fieldset>
      <div class="field"><label for="cf-memo">메모</label><textarea class="input" id="cf-memo" rows="3" placeholder="메모를 입력하세요 (예: 연말 정기 조사, 2층 창고만)"></textarea></div>
      <div class="c-actions"><button type="button" class="btn" id="cf-back">취소</button><button type="button" class="btn btn-primary" id="cf-save">저장하고 세기 시작</button></div></div>`;
  const drawSome = () => {
    $('#cf-n', el).textContent = `${fmtNum(v.ids.length)}개 선택`;
    $('#cf-chips', el).innerHTML = v.ids.map((id) => { const p = S.products.find((x) => x.id === id); return p ? `<span class="cf-chip">${esc(p.name)}<button type="button" data-unpick="${id}" aria-label="${esc(p.name)} 빼기">${icon('x')}</button></span>` : ''; }).join('');
  };
  $$('[name=cf-scope]', el).forEach((r) => (r.onchange = () => { v.scope = r.value; $('#cf-some', el).hidden = v.scope !== 'some'; drawSome(); }));
  $('#cf-pick', el).onclick = () => batchSelectModal((ids) => { v.ids = [...new Set([...v.ids, ...ids])]; drawSome(); });
  $('#cf-scan', el).onclick = () => scanModal((code) => { const p = findByCode(code); if (!p) return `등록되지 않은 바코드: ${code}`; if (!v.ids.includes(p.id)) v.ids.push(p.id); drawSome(); return `${p.name} 추가`; });
  $('#cf-chips', el).onclick = (e) => { const b = e.target.closest('[data-unpick]'); if (b) { v.ids = v.ids.filter((x) => x !== +b.dataset.unpick); drawSome(); } };
  $('#cf-back', el).onclick = () => go(`/t/${S.teamId}/counts`);
  // 제목을 직접 고치지 않았으면, 위치를 고를 때 '위치 + 날짜·시각'으로 바꿔 줌 (같은 날 여러 번 해도 구별됨)
  $('#cf-title', el).oninput = () => { titleTouched = true; };
  $('#cf-loc', el).onchange = (e) => { if (!titleTouched) $('#cf-title', el).value = autoTitle(e.target.value); };
  $('#cf-save', el).onclick = async (e) => {
    const title = $('#cf-title', el).value.trim(), loc = $('#cf-loc', el).value;
    if (!title) return fieldError($('#cf-title', el), '제목을 입력하세요.');
    if (!loc) return fieldError($('#cf-loc', el), '재고 조사를 진행할 위치를 선택하세요.');
    if (v.scope === 'some' && !v.ids.length) return toast('조사할 제품을 고르세요.', true);
    if (v.scope === 'all' && !S.products.length) return toast('등록된 제품이 없습니다. 제품을 먼저 추가하세요.', true);
    const b = e.currentTarget; b.disabled = true;
    try {
      const c = await tapi('POST', '/counts', { title, location_id: +loc, scope: v.scope, product_ids: v.ids, memo: $('#cf-memo', el).value });
      toast('재고 조사를 시작했습니다. 실제 수량을 입력하거나 스캔하세요.'); goReplace(`/t/${S.teamId}/count/${c.id}`);
    } catch (err) { b.disabled = false; errToast(err); }
  };
}

// 매출 분석
async function pageSalesReport(el) {
  const now = new Date();
  const F = (S.salesF ||= { from: dateInput(new Date(now.getFullYear(), now.getMonth(), 1)), to: dateInput(now), tab: 'products' });
  el.innerHTML = `${pageHead('매출 분석', '분석', `<button class="btn" id="sr-export">${icon('export')} 엑셀 내보내기</button>`)}
    <div class="toolbar"><input class="input" type="date" id="sr-from" aria-label="시작일" value="${F.from}" style="width:160px"><span>~</span><input class="input" type="date" id="sr-to" aria-label="종료일" value="${F.to}" style="width:160px">
      ${[['month', '이번 달'], ['last', '지난 달'], ['30', '최근 30일'], ['year', '올해']].map(([k, l]) => `<button class="btn btn-sm" data-q="${k}">${l}</button>`).join('')}</div>
    <div id="sr-body"><div class="empty">불러오는 중…</div></div>
    <p class="muted fs-sm">판매서 출고와 반품(반품서 입고 포함)을 기준으로, 할인과 세금을 뺀 공급가액으로 계산합니다. 매출원가는 제품의 현재 구매가를 사용합니다.</p>`;
  const set = (from, to) => { F.from = dateInput(from); F.to = dateInput(to); pageSalesReport(el); };
  $$('[data-q]', el).forEach((b) => (b.onclick = () => {
    const y = now.getFullYear(), mo = now.getMonth();
    ({ month: () => set(new Date(y, mo, 1), now), last: () => set(new Date(y, mo - 1, 1), new Date(y, mo, 0)),
      30: () => set(new Date(now - 29 * 864e5), now), year: () => set(new Date(y, 0, 1), now) })[b.dataset.q]();
  }));
  $('#sr-from', el).onchange = (e) => { F.from = e.target.value; pageSalesReport(el); };
  $('#sr-to', el).onchange = (e) => { F.to = e.target.value; pageSalesReport(el); };
  const from = new Date(F.from + 'T00:00:00'), to = new Date(F.to + 'T23:59:59.999');
  let r;
  try { r = await tapi('GET', `/reports/sales?from=${from.toISOString()}&to=${to.toISOString()}`); } catch (e) { $('#sr-body', el).innerHTML = ''; return errToast(e); }
  const t = r.total;
  const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toFixed(1) + '%' : '-');
  const days = []; for (let d = new Date(from); d <= to && days.length < 400; d.setDate(d.getDate() + 1)) days.push(dateInput(d));
  const byDay = {}; for (const [k, val] of Object.entries(r.daily)) { const lk = fmtDate(k + 'T12:00:00Z'); byDay[lk] = (byDay[lk] || 0) + val; }
  const series = days.map((k) => ({ k, v: byDay[k] || 0 }));
  const max = Math.max(10000, ...series.map((s) => s.v));
  const chart = barChart({ series, max, fmt: (v) => won(Math.round(v)), label: `일별 순매출 합계 ${won(series.reduce((t, x) => t + x.v, 0))}`, bars: [['v', 'ch-primary', '순매출']] });
  const prodRows = r.products, partRows = r.partners;
  $('#sr-body', el).innerHTML = `<div class="kpis kpis-6">
      <div class="card kpi"><div class="k-label">판매액</div><div class="k-val">${won(t.sales)}</div></div>
      <div class="card kpi"><div class="k-label">반품액</div><div class="k-val" style="color:${t.returns ? 'var(--out)' : 'inherit'}">${won(t.returns)}</div></div>
      <div class="card kpi"><div class="k-label">순매출</div><div class="k-val">${won(t.net)}</div></div>
      <div class="card kpi"><div class="k-label">매출원가</div><div class="k-val">${won(t.cost)}</div></div>
      <div class="card kpi"><div class="k-label">매출총이익 <span class="muted">(${pct(t.profit, t.net)})</span></div><div class="k-val" style="color:${t.profit < 0 ? 'var(--out)' : 'inherit'}">${won(t.profit)}</div></div>
      <div class="card kpi"><div class="k-label">구매 입고액</div><div class="k-val">${won(t.purchase)}</div></div></div>
    <div class="card"><h2 class="h3">일별 순매출</h2>${chart}</div>
    <div class="tabs" style="margin-top:20px"><button class="tab ${F.tab === 'products' ? 'active' : ''}" data-tab="products">제품별</button><button class="tab ${F.tab === 'partners' ? 'active' : ''}" data-tab="partners">고객별</button></div>
    <div class="table-wrap"><table class="tbl">${F.tab === 'products'
      ? `<thead><tr><th>제품</th><th class="num">판매 수량</th><th class="num">반품 수량</th><th class="num">순매출</th><th class="num">매출원가</th><th class="num">매출총이익</th><th class="num">이익률</th></tr></thead><tbody>
        ${prodRows.map((p) => `<tr><td class="name-cell"><div>${esc(p.name)}</div><div class="muted fs-xs">${esc(p.sku)}</div></td><td class="num">${fmtNum(p.qty)}</td><td class="num">${p.returned ? fmtNum(p.returned) : '-'}</td>
          <td class="num">${won(p.net)}</td><td class="num">${won(p.cost)}</td><td class="num ${p.profit < 0 ? 'qty-low' : ''}">${won(p.profit)}</td><td class="num">${pct(p.profit, p.net)}</td></tr>`).join('')
          || '<tr><td colspan="7"><div class="empty">이 기간에 판매 내역이 없습니다.</div></td></tr>'}</tbody>`
      : `<thead><tr><th>고객</th><th class="num">순 판매 수량</th><th class="num">순매출</th><th class="num">매출원가</th><th class="num">매출총이익</th><th class="num">비중</th></tr></thead><tbody>
        ${partRows.map((p) => `<tr><td class="name-cell">${esc(p.name)}</td><td class="num">${fmtNum(p.qty)}</td><td class="num">${won(p.net)}</td><td class="num">${won(p.cost)}</td>
          <td class="num ${p.profit < 0 ? 'qty-low' : ''}">${won(p.profit)}</td><td class="num">${pct(p.net, t.net)}</td></tr>`).join('')
          || '<tr><td colspan="6"><div class="empty">이 기간에 판매 내역이 없습니다.</div></td></tr>'}</tbody>`}</table></div>`;
  $$('[data-tab]', el).forEach((b) => (b.onclick = () => { F.tab = b.dataset.tab; pageSalesReport(el); }));
  $('#sr-export', el).onclick = () => exportSheet(`매출분석_${F.from}_${F.to}`, F.tab === 'products'
    ? prodRows.map((p) => ({ 제품명: p.name, SKU: p.sku, 판매수량: p.qty, 반품수량: p.returned, 순매출: p.net, 매출원가: p.cost, 매출총이익: p.profit }))
    : partRows.map((p) => ({ 고객: p.name, 순판매수량: p.qty, 순매출: p.net, 매출원가: p.cost, 매출총이익: p.profit })));
}

// ---------------- 분석 › 입출고 요약 / 과거 수량 조회 ----------------
const dateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
async function pageSummary(el) {
  const now = new Date();
  const F = (S.sumF ||= { from: dateInput(new Date(now.getFullYear(), now.getMonth(), 1)), to: dateInput(now), loc: '', q: '' });
  el.innerHTML = `${pageHead('입출고 요약', '분석', `<button class="btn" id="sm-export">${icon('export')} 엑셀 내보내기</button>`)}
    <div class="toolbar"><input class="input" type="date" id="sm-from" aria-label="시작일" value="${F.from}" style="width:160px"> ~ <input class="input" type="date" id="sm-to" aria-label="종료일" value="${F.to}" style="width:160px">
      <select class="input" id="sm-loc" aria-label="위치" style="width:160px"><option value="">모든 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+F.loc === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <div class="search-box" style="width:260px">${icon('search')}<input class="input" id="sm-q" placeholder="제품 검색" value="${esc(F.q)}"></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>제품명</th><th>SKU</th><th class="num">기초 재고</th><th class="num c-in">입고</th><th class="num c-out">출고</th>
      ${F.loc ? '<th class="num c-move">이동 입</th><th class="num c-move">이동 출</th>' : ''}<th class="num c-adjust">조정</th><th class="num">기말 재고</th></tr></thead><tbody id="sm-body"><tr><td colspan="9"><div class="empty">불러오는 중…</div></td></tr></tbody></table></div>`;
  const reload = () => pageSummary(el);
  $('#sm-from', el).onchange = (e) => { F.from = e.target.value; reload(); };
  $('#sm-to', el).onchange = (e) => { F.to = e.target.value; reload(); };
  $('#sm-loc', el).onchange = (e) => { F.loc = e.target.value; reload(); };
  const from = new Date(F.from + 'T00:00:00'), to = new Date(F.to + 'T23:59:59.999');
  let rows;
  try { rows = await tapi('GET', `/reports/summary?from=${from.toISOString()}&to=${to.toISOString()}${F.loc ? '&location=' + F.loc : ''}`); } catch (e) { return errToast(e); }
  const draw = () => {
    const qy = F.q.trim().toLowerCase();
    const list = rows.filter((r) => matchProduct({ ...(S.products.find((p) => p.id === r.id) || {}), ...r }, qy));
    const sum = (k) => list.reduce((a, r) => a + r[k], 0);
    const sign = (n) => (n > 0 ? '+' : '') + fmtNum(n);
    $('#sm-body', el).innerHTML = list.map((r) => `<tr><td class="name-cell">${esc(r.name)}</td><td>${esc(r.sku)}</td><td class="num">${fmtNum(r.start)}</td>
      <td class="num">${r.in ? '+' + fmtNum(r.in) : '-'}</td><td class="num">${r.out ? '-' + fmtNum(r.out) : '-'}</td>
      ${F.loc ? `<td class="num">${r.move_in ? '+' + fmtNum(r.move_in) : '-'}</td><td class="num">${r.move_out ? '-' + fmtNum(r.move_out) : '-'}</td>` : ''}
      <td class="num">${r.adjust ? sign(r.adjust) : '-'}</td><td class="num qty-strong">${fmtNum(r.end)}</td></tr>`).join('')
      + `<tr class="total-row"><td>합계</td><td></td><td class="num">${fmtNum(sum('start'))}</td><td class="num">+${fmtNum(sum('in'))}</td><td class="num">-${fmtNum(sum('out'))}</td>
      ${F.loc ? `<td class="num">+${fmtNum(sum('move_in'))}</td><td class="num">-${fmtNum(sum('move_out'))}</td>` : ''}<td class="num">${sign(sum('adjust'))}</td><td class="num">${fmtNum(sum('end'))}</td></tr>`;
  };
  draw();
  $('#sm-q', el).oninput = debounce((e) => { F.q = e.target.value; draw(); }, 120);
  $('#sm-export', el).onclick = () => exportSheet(`입출고요약_${F.from}_${F.to}`, rows.map((r) => ({ 제품명: r.name, SKU: r.sku, 기초재고: r.start, 입고: r.in, 출고: -r.out,
    ...(F.loc ? { 이동입: r.move_in, 이동출: -r.move_out } : {}), 조정: r.adjust, 기말재고: r.end })));
}
// ---------------- 설정 ----------------
// ---------------- 팀 설정 (섹션별 저장) ----------------
const TZ_LIST = [['Asia/Seoul', 'GMT+09:00 서울'], ['Asia/Tokyo', 'GMT+09:00 도쿄'], ['Asia/Shanghai', 'GMT+08:00 베이징·상하이'], ['Asia/Ho_Chi_Minh', 'GMT+07:00 호찌민'],
  ['Asia/Bangkok', 'GMT+07:00 방콕'], ['Asia/Singapore', 'GMT+08:00 싱가포르'], ['Europe/London', 'GMT+00:00 런던'], ['Europe/Paris', 'GMT+01:00 파리'],
  ['America/New_York', 'GMT−05:00 뉴욕'], ['America/Los_Angeles', 'GMT−08:00 로스앤젤레스'], ['UTC', 'UTC']];
const CURRENCIES = { KRW: ['₩', 0, 'KRW (₩) — 대한민국 원'], USD: ['$', 2, 'USD ($) — 미국 달러'], JPY: ['¥', 0, 'JPY (¥) — 일본 엔'], CNY: ['¥', 2, 'CNY (¥) — 중국 위안'],
  EUR: ['€', 2, 'EUR (€) — 유로'], VND: ['₫', 0, 'VND (₫) — 베트남 동'], THB: ['฿', 2, 'THB (฿) — 태국 바트'] };
async function pageTeam(el) {
  el.innerHTML = `${pageHead('팀 설정', '설정')}<div class="empty">불러오는 중…</div>`;
  let mem;
  try { [S.team, mem] = await Promise.all([tapi('GET', ''), tapi('GET', '/members')]); } catch (e) { return errToast(e); } // 항상 최신 사용량
  const soleOwner = S.team.role === 'owner' && mem.members.filter((u) => u.role === 'owner').length <= 1;
  const t = S.team, c = t.company || {}, st = t.settings || {}, owner = can('owner');
  const dis = owner ? '' : 'disabled';
  let logo = t.logo || '';
  const opt = (pairs, cur) => pairs.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const save = (id) => (owner ? `<button class="btn btn-primary" id="${id}" disabled>저장</button>` : '');
  el.innerHTML = `${pageHead('팀 설정', '설정')}<div class="settings ts">${owner ? '' : '<p class="ro-note">팀 설정은 소유자만 변경할 수 있습니다.</p>'}
    <section class="set-sec"><h3>사용량</h3>
      <table class="usage-tbl"><thead><tr><th>품목 수</th><th>멤버 수</th><th>위치 수</th></tr></thead>
      <tbody><tr><td>${fmtNum(t.usage.products)}</td><td>${fmtNum(t.usage.members)}</td><td>${fmtNum(t.usage.locations)}</td></tr></tbody></table></section>
    <section class="set-sec" data-sec="info"><h3>팀 정보</h3>
      <div class="ts-info"><div class="ts-fields">
        <div class="set-row"><label>팀 이름</label><input class="input" id="t-name" value="${esc(t.name)}" ${dis}></div>
        <div class="set-row"><label>팀 메모</label><textarea class="input" id="t-memo" rows="4" placeholder="팀에 대한 메모를 간단히 적어주세요." ${dis}>${esc(t.memo || '')}</textarea></div>
        <div class="set-row"><label>시간대</label><select class="input" id="t-tz" ${dis}>${opt(TZ_LIST.some(([z]) => z === st.timezone) ? TZ_LIST : [[st.timezone, st.timezone], ...TZ_LIST], st.timezone)}</select></div>
      </div><div class="ts-logo ${owner ? '' : 'ro'}" id="t-logo" title="팀 로고">${logo ? `<img src="${esc(logo)}">` : icon('camera')}</div></div>
      ${save('s-info')}</section>
    <section class="set-sec" data-sec="co"><h3>회사 정보</h3>
      ${[['name', '상호'], ['biz_no', '등록번호'], ['address', '주소'], ['ceo', '대표자명'], ['phone', '전화번호'], ['email', '이메일']].map(([k, l]) =>
        `<div class="set-row"><label>${l}</label>${k === 'address' ? `<textarea class="input" data-co="${k}" rows="3" placeholder="${l}" ${dis}>${esc(c[k] || '')}</textarea>`
          : `<input class="input" data-co="${k}" value="${esc(c[k] || '')}" placeholder="${k === 'email' ? 'business@company.com' : l}" ${dis}>`}</div>`).join('')}
      ${save('s-co')}</section>
    <section class="set-sec" data-sec="disp"><h3>표시 설정</h3>
      <div class="set-row"><label>통화</label><select class="input" id="t-cur" ${dis}>${opt(Object.entries(CURRENCIES).map(([k, v]) => [k, v[2]]), st.currency)}</select></div>
      <div class="set-row"><label>소수점 자릿수</label><select class="input" id="t-dec" ${dis}>${opt([['auto', '자동 (통화 기준)'], ['0', '0'], ['1', '1'], ['2', '2'], ['3', '3']], st.decimals)}</select></div>
      <div class="set-row"><label>제품 표시 형식</label><select class="input" id="t-disp" ${dis}>${opt([['all', '가격 + 전체 속성'], ['attrs', '전체 속성'], ['price', '가격'], ['none', '표시 안 함']], st.display)}</select></div>
      <p class="muted ts-hint">제품 목록·재고 분석 등에서 제품명 아래에 표시되는 정보입니다. 예: <span id="t-disp-ex"></span></p>
      ${save('s-disp')}</section>
    <section class="set-sec" data-sec="xl"><h3>엑셀 가져오기</h3>
      <div class="set-row"><label>제품 식별 방법</label><select class="input" id="t-key" ${dis}>${opt([['barcode', '바코드'], ['sku', 'SKU'], ['name', '제품명']], st.import_key)}</select></div>
      <p class="muted ts-hint">엑셀로 제품을 가져오거나 입고·출고 엑셀을 불러올 때 이 값으로 기존 제품을 찾습니다. 같은 값이 있으면 새로 만들지 않고 업데이트합니다.</p>
      ${save('s-xl')}</section>
    <section class="set-sec" data-sec="scan"><h3>바코드 스캔</h3>
      <div class="set-row"><label>GS1 GTIN 사용</label><label class="switch"><input type="checkbox" id="t-gs1" ${st.gs1 ? 'checked' : ''} ${dis}><span></span></label></div>
      <p class="muted ts-hint">켜면 GS1 바코드(예: <code>(01)08801234567890(10)LOT…</code>)를 스캔했을 때 GTIN만 읽어 제품 바코드와 맞춰 봅니다.</p>
      ${save('s-scan')}</section>
    <section class="set-sec"><h3>데이터 삭제</h3>
      ${soleOwner ? '<div class="list-row"><span>이 팀의 유일한 소유자라 팀에서 나갈 수 없습니다. 나가려면 <a class="link" href="#/t/' + S.teamId + '/members">멤버 설정</a>에서 다른 멤버를 소유자로 지정하세요.</span></div>'
        : '<div class="list-row"><span>팀에서 나갈 수 있으며, 관리자의 초대로 다시 합류할 수 있습니다.</span><button class="btn btn-sm btn-danger" id="t-leave">팀 나가기</button></div>'}
      ${owner ? '<div class="list-row"><span>팀 정보 및 데이터가 모두 삭제됩니다.</span><button class="btn btn-sm btn-danger" id="t-del">팀 삭제</button></div>' : ''}</section></div>`;
  // 변경이 있을 때만 저장 버튼 활성화
  $$('[data-sec]', el).forEach((sec) => { const btn = $('.btn-primary', sec); if (!btn) return;
    const on = () => { btn.disabled = false; }; sec.addEventListener('input', on); sec.addEventListener('change', on); });
  const example = () => { const p = S.products[0]; const saveSt = S.team.settings; S.team.settings = { ...saveSt, display: $('#t-disp', el).value, currency: $('#t-cur', el).value, decimals: $('#t-dec', el).value };
    $('#t-disp-ex', el).textContent = p ? productSub(p) || '(표시 안 함)' : `${won(12500)} / 브랜드 / 카테고리`; S.team.settings = saveSt; };
  example(); ['#t-disp', '#t-cur', '#t-dec'].forEach((s) => $(s, el).addEventListener('change', example));
  const put = async (body, btn) => {
    try { await tapi('PUT', '', body); S.team = await tapi('GET', ''); await loadMe(); btn.disabled = true; toast('저장했습니다.'); return true; } catch (e) { errToast(e); return false; }
  };
  if (owner) {
    $('#t-logo', el).onclick = async (e) => {
      const f = await pickFile('image/*'); if (!f) return;
      logo = await resizeImage(f, 200); $('#t-logo', el).innerHTML = `<img src="${esc(logo)}">`; $('#s-info', el).disabled = false;
    };
    $('#s-info', el).onclick = async (e) => { if (await put({ name: $('#t-name', el).value, memo: $('#t-memo', el).value, logo, settings: { timezone: $('#t-tz', el).value } }, e.currentTarget)) renderShell('team'); };
    $('#s-co', el).onclick = (e) => put({ company: Object.fromEntries($$('[data-co]', el).map((i) => [i.dataset.co, i.value])) }, e.currentTarget);
    $('#s-disp', el).onclick = (e) => put({ settings: { currency: $('#t-cur', el).value, decimals: $('#t-dec', el).value, display: $('#t-disp', el).value } }, e.currentTarget);
    $('#s-xl', el).onclick = (e) => put({ settings: { import_key: $('#t-key', el).value } }, e.currentTarget);
    $('#s-scan', el).onclick = (e) => put({ settings: { gs1: $('#t-gs1', el).checked } }, e.currentTarget);
  }
  $('#t-leave', el)?.addEventListener('click', async () => {
    if (!(await confirmBox('이 팀에서 나갈까요?', { ok: '나가기', danger: true }))) return;
    try { await tapi('DELETE', `/members/${S.me.user.id}`); S.teamId = null; go('/teams'); } catch (e) { errToast(e); }
  });
  $('#t-del', el)?.addEventListener('click', async () => {
    if (!(await confirmBox(`'${esc(t.name)}' 팀과 모든 제품·재고·히스토리를 영구 삭제할까요?`, { ok: '영구 삭제', danger: true }))) return;
    try { await tapi('DELETE', ''); S.teamId = null; localStorage.removeItem('sb_last_team'); go('/teams'); } catch (e) { errToast(e); }
  });
}
const ROLE_DESC = { owner: '모든 권한이 있습니다.', manager: '멤버 초대, 위치·속성 관리, 제품·내역 삭제 권한을 포함합니다.', member: '제품 관리, 입고, 출고, 이동, 조정 권한을 포함합니다.' };
async function pageMembers(el) {
  const mem = await tapi('GET', '/members');
  S.members = mem.members;
  el.innerHTML = `${pageHead('멤버 설정', '설정')}<div class="settings" style="max-width:900px">
    ${can('manager') ? `<button class="btn btn-primary" id="m-invite" style="margin-bottom:16px">${icon('plus')} 멤버 초대</button>` : ''}
    <div class="table-wrap"><table class="tbl" style="min-width:560px"><thead><tr><th>이름</th><th style="width:130px">권한</th><th></th><th></th></tr></thead><tbody>
    ${mem.members.map((u) => `<tr><td><div style="display:flex;align-items:center;gap:10px">${avatarHTML(u, 'tabindex="-1" style="cursor:default;width:30px;height:30px;font-size:12px"')}
        <div><div style="color:var(--text)">${esc(u.name)}${u.id === S.me.user.id ? ' <span class="badge gray">나</span>' : ''}</div><div class="muted fs-xs">${esc(u.email)}</div></div></div></td>
      <td>${can('owner') ? `<select class="input" data-role="${u.id}" aria-label="${esc(u.name)} 권한" style="height:32px">${['owner', 'manager', 'member'].map((k) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${ROLE_LABEL[k]}</option>`).join('')}</select>` : `<span class="badge gray">${ROLE_LABEL[u.role]}</span>`}</td>
      <td class="muted" style="white-space:normal">${ROLE_DESC[u.role]}</td>
      <td style="text-align:right;white-space:nowrap">${u.id !== S.me.user.id && can('manager') && ROLE_RANK[u.role] < ROLE_RANK[S.team.role] ? `<button class="btn btn-sm" data-reset="${u.id}">비밀번호 재설정</button> ` : ''}${u.id === S.me.user.id ? (u.role === 'owner' && mem.members.filter((x) => x.role === 'owner').length <= 1 ? '<span class="muted fs-xs">유일한 소유자</span>' : '<button class="btn btn-sm btn-danger" data-leave>나가기</button>') : can('owner') ? `<button class="btn btn-sm btn-danger" data-rm="${u.id}">제거</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    ${mem.invites.length ? `<h3 style="margin:28px 0 8px;font-size:15px">대기 중인 초대</h3>${mem.invites.map((i) => `<div class="member-row"><div class="m-info"><div>${esc(i.email)}</div><div class="m-email">${ROLE_LABEL[i.role]} · ${fmtDate(i.created_at.replace(' ', 'T') + 'Z')}</div></div>
      ${can('manager') ? `<button class="btn btn-sm" data-cancel="${i.id}">초대 취소</button>` : ''}</div>`).join('')}` : ''}</div>`;
  $('#m-invite', el)?.addEventListener('click', () => inviteModal(() => pageMembers(el)));
  $$('[data-reset]', el).forEach((b) => (b.onclick = async () => {
    const u = mem.members.find((x) => x.id === +b.dataset.reset);
    if (!(await confirmBox(`${esc(u.name)}님의 비밀번호 재설정 링크를 만들까요?<br><span class="muted">링크를 연 사람이 새 비밀번호를 정할 수 있습니다. 본인에게만 전달하세요.</span>`, { ok: '링크 만들기' }))) return;
    try { resetLinkModal(await tapi('POST', `/members/${u.id}/reset-link`)); } catch (e) { errToast(e); }
  }));
  $$('[data-role]', el).forEach((s) => (s.onchange = async () => {
    try { await tapi('PUT', `/members/${s.dataset.role}`, { role: s.value }); toast('권한을 변경했습니다.'); S.team = await tapi('GET', ''); pageMembers(el); } catch (e) { errToast(e); pageMembers(el); }
  }));
  $$('[data-rm]', el).forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox('이 멤버를 팀에서 제거할까요?', { ok: '제거', danger: true }))) return;
    try { await tapi('DELETE', `/members/${b.dataset.rm}`); pageMembers(el); } catch (e) { errToast(e); }
  }));
  $('[data-leave]', el)?.addEventListener('click', async () => {
    if (!(await confirmBox('이 팀에서 나갈까요?', { ok: '나가기', danger: true }))) return;
    try { await tapi('DELETE', `/members/${S.me.user.id}`); S.teamId = null; go('/teams'); } catch (e) { errToast(e); }
  });
  $$('[data-cancel]', el).forEach((b) => (b.onclick = async () => { await tapi('DELETE', `/invites/${b.dataset.cancel}`); pageMembers(el); }));
}

// ---------------- 바코드 라벨 인쇄 ----------------
// 용지(라벨 용지 98종·감열지·사용자 정의) + 디자인(바코드·QR·글자, {{제품명}} 같은 값 넣기) = 템플릿. 템플릿은 팀이 함께 씀(서버 저장).
// 크기는 모두 mm로 계산. 화면 미리보기는 --mm(1mm당 px), 인쇄는 --mm: 1mm 로 같은 마크업을 씀.
// 라벨 용지 규격 (mm). 출처: 폼텍 — 워드 레이블 설정값 공개 자료, Avery — 공개 템플릿 측정값. [id, 제조사, 이름, 용지, 용지폭, 용지높이, 라벨폭, 라벨높이, 가로개수, 세로개수, 위여백, 왼쪽여백, 가로간격, 세로간격]
const LABEL_PAPER_ROWS = [
  ["formtec-3100", "Formtec (폼텍)", "Formtec 3100", "A4", 210, 297, 38.1, 21.2, 5, 13, 10.7, 4.6, 2.5, 0],
  ["formtec-3101", "Formtec (폼텍)", "Formtec 3101", "A4", 210, 297, 37.9, 19.2, 5, 12, 24.0, 5.8, 2.1, 1.9],
  ["formtec-3102", "Formtec (폼텍)", "Formtec 3102", "A4", 210, 297, 47.0, 26.9, 4, 10, 14.2, 7.0, 2.5, 0],
  ["formtec-3104", "Formtec (폼텍)", "Formtec 3104", "A4", 210, 297, 62.7, 30.1, 3, 9, 11.0, 8.4, 2.5, 0],
  ["formtec-3105", "Formtec (폼텍)", "Formtec 3105", "A4", 210, 297, 63.5, 38.1, 3, 7, 15.8, 8.0, 2.5, 0],
  ["formtec-3106", "Formtec (폼텍)", "Formtec 3106", "A4", 210, 297, 64.0, 33.9, 3, 8, 12.5, 6.5, 2.5, 0],
  ["formtec-3107", "Formtec (폼텍)", "Formtec 3107", "A4", 210, 297, 99.1, 33.9, 2, 8, 14.2, 4.7, 2.5, 0],
  ["formtec-3108", "Formtec (폼텍)", "Formtec 3108", "A4", 210, 297, 99.1, 38.1, 2, 7, 13.8, 5.0, 2.5, 0],
  ["formtec-3109", "Formtec (폼텍)", "Formtec 3109", "A4", 210, 297, 100.0, 29.9, 2, 9, 13.5, 3.7, 2.5, 0],
  ["formtec-3110", "Formtec (폼텍)", "Formtec 3110", "A4", 210, 297, 26.0, 29.5, 6, 9, 7.0, 17.0, 4.0, 2.0],
  ["formtec-3111", "Formtec (폼텍)", "Formtec 3111", "A4", 210, 297, 20.0, 20.0, 8, 13, 18.0, 14.5, 3.0, 0],
  ["formtec-3112", "Formtec (폼텍)", "Formtec 3112", "A4", 210, 297, 63.5, 70.0, 3, 4, 7.9, 7.0, 2.5, 0],
  ["formtec-3114", "Formtec (폼텍)", "Formtec 3114", "A4", 210, 297, 99.1, 67.7, 2, 4, 13.0, 4.0, 2.5, 0],
  ["formtec-3116", "Formtec (폼텍)", "Formtec 3116", "A4", 210, 297, 99.1, 93.1, 2, 3, 7.0, 4.5, 2.5, 0],
  ["formtec-3118", "Formtec (폼텍)", "Formtec 3118", "A4", 210, 297, 99.1, 140.0, 2, 2, 8.0, 5.0, 2.5, 5.0],
  ["formtec-3120", "Formtec (폼텍)", "Formtec 3120", "A4", 210, 297, 200.0, 140.0, 1, 2, 8.0, 5.0, 0, 5.0],
  ["formtec-3130", "Formtec (폼텍)", "Formtec 3130", "A4", 210, 297, 209.0, 296.0, 1, 1, 0.0, 0.0, 1.0, 1.0],
  ["formtec-3136", "Formtec (폼텍)", "Formtec 3136", "A4", 210, 297, 46.0, 8.0, 4, 34, 10.5, 8.5, 3.0, 0],
  ["formtec-3142", "Formtec (폼텍)", "Formtec 3142", "A4", 210, 297, 72.0, 13.0, 2, 21, 11.0, 28.0, 10.0, 0],
  ["formtec-3145", "Formtec (폼텍)", "Formtec 3145", "A4", 210, 297, 30.0, 9.0, 5, 29, 18.0, 20.0, 5.0, 0],
  ["formtec-3154", "Formtec (폼텍)", "Formtec 3154", "A4", 210, 297, 62.5, 15.0, 3, 18, 11.0, 8.4, 2.5, 0],
  ["formtec-3181", "Formtec (폼텍)", "Formtec 3181", "A4", 210, 297, 53.0, 10.0, 3, 27, 12.0, 15.5, 10.0, 0],
  ["formtec-3189", "Formtec (폼텍)", "Formtec 3189", "A4", 210, 297, 25.4, 10.0, 7, 27, 12.0, 8.2, 2.6, 0],
  ["formtec-3203", "Formtec (폼텍)", "Formtec 3203", "A4", 210, 297, 200.0, 93.0, 1, 3, 9.0, 5.0, 0, 0],
  ["formtec-3212", "Formtec (폼텍)", "Formtec 3212", "A4", 210, 297, 100.0, 45.0, 2, 6, 10.0, 3.7, 2.5, 0],
  ["formtec-3216", "Formtec (폼텍)", "Formtec 3216", "A4", 210, 297, 20.0, 10.0, 8, 27, 12.0, 14.5, 3.0, 0],
  ["formtec-3218", "Formtec (폼텍)", "Formtec 3218", "A4", 210, 297, 63.5, 45.0, 3, 6, 10.0, 7.2, 2.5, 0],
  ["formtec-3219", "Formtec (폼텍)", "Formtec 3219", "A4", 210, 297, 100.0, 24.5, 2, 11, 13.0, 4.0, 2.0, 0],
  ["formtec-3510", "Formtec (폼텍)", "Formtec 3510", "A4", 210, 297, 88.9, 52.0, 2, 5, 17.5, 11.9, 8.5, 0],
  ["formtec-3610", "Formtec (폼텍)", "Formtec 3610", "A4", 210, 297, 69.8, 69.8, 2, 4, 7.0, 31.0, 8.0, 2.0],
  ["formtec-3615", "Formtec (폼텍)", "Formtec 3615", "A4", 210, 297, 70.0, 52.0, 2, 5, 18.5, 31.0, 8.0, 0],
  ["formtec-3620", "Formtec (폼텍)", "Formtec 3620", "A4", 210, 297, 119.3, 42.8, 1, 6, 19.0, 45.0, 0, 0],
  ["formtec-3621", "Formtec (폼텍)", "Formtec 3621", "A4", 210, 297, 95.0, 14.0, 2, 18, 22.5, 9.0, 2.0, 0],
  ["formtec-3622", "Formtec (폼텍)", "Formtec 3622", "A4", 210, 297, 30.0, 14.0, 6, 16, 21.5, 10.0, 2.0, 2.0],
  ["formtec-3623", "Formtec (폼텍)", "Formtec 3623", "A4", 210, 297, 46.0, 11.0, 4, 21, 16.5, 5.7, 4.6, 1.6],
  ["formtec-3624", "Formtec (폼텍)", "Formtec 3624", "A4", 210, 297, 150.0, 28.0, 1, 9, 25.0, 30.0, 0, 0],
  ["formtec-3625", "Formtec (폼텍)", "Formtec 3625", "A4", 210, 297, 160.0, 38.0, 1, 7, 15.5, 25.0, 0, 0],
  ["formtec-3626", "Formtec (폼텍)", "Formtec 3626", "A4", 210, 297, 160.0, 60.0, 1, 4, 28.5, 25.0, 0, 0],
  ["formtec-3627", "Formtec (폼텍)", "Formtec 3627", "A4", 210, 297, 48.0, 130.0, 4, 2, 15.0, 9.0, 0, 7.0],
  ["formtec-3628", "Formtec (폼텍)", "Formtec 3628", "A4", 210, 297, 12.0, 130.0, 15, 2, 15.0, 15.0, 0, 7.0],
  ["formtec-3630", "Formtec (폼텍)", "Formtec 3630", "A4", 210, 297, 89.0, 42.0, 2, 6, 23.0, 14.7, 2.5, 0],
  ["formtec-3639", "Formtec (폼텍)", "Formtec 3639", "A4", 210, 297, 38.0, 38.0, 4, 5, 28.0, 22.2, 4.5, 12.7],
  ["formtec-3640", "Formtec (폼텍)", "Formtec 3640", "A4", 210, 297, 63.0, 63.0, 3, 4, 15.0, 5.0, 5.1, 4.7],
  ["formtec-3641", "Formtec (폼텍)", "Formtec 3641", "A4", 210, 297, 20.0, 20.0, 9, 12, 14.0, 5.0, 2.5, 2.5],
  ["formtec-3667", "Formtec (폼텍)", "Formtec 3667", "A4", 210, 297, 76.0, 44.0, 2, 6, 10.0, 27.0, 4.0, 2.0],
  ["formtec-3676", "Formtec (폼텍)", "Formtec 3676", "A4", 210, 297, 40.0, 14.0, 4, 19, 14.0, 17.5, 5.0, 0],
  ["formtec-3677", "Formtec (폼텍)", "Formtec 3677", "A4", 210, 297, 30.0, 21.0, 6, 13, 10.0, 8.75, 2.5, 0],
  ["formtec-3700", "Formtec (폼텍)", "Formtec 3700", "A4", 210, 297, 90.1, 50.2, 2, 5, 23.5, 15.0, 0, 0],
  ["formtec-3710", "Formtec (폼텍)", "Formtec 3710", "A4", 210, 297, 90.1, 54.2, 2, 5, 14.0, 15.0, 0, 0],
  ["formtec-3910f", "Formtec (폼텍)", "Formtec 3910F", "A4", 210, 297, 76.0, 44.0, 2, 6, 10.0, 27.0, 4.0, 2.0],
  ["formtec-3910s", "Formtec (폼텍)", "Formtec 3910S", "A4", 210, 297, 146.0, 17.8, 1, 13, 19.0, 32.0, 0, 2.0],
  ["formtec-3990", "Formtec (폼텍)", "Formtec 3990", "A4", 210, 297, 40.0, 40.0, 4, 7, 7.0, 20.5, 3.0, 0],
  ["formtec-2308", "Formtec (폼텍)", "Formtec 2308", "A4", 210, 297, 90.0, 60.0, 2, 4, 13.5, 7.5, 15.0, 10.0],
  ["formtec-200", "Formtec (폼텍)", "Formtec 200", "A6", 105, 148, 75.0, 38.0, 1, 3, 13.0, 15.0, 0, 4.0],
  ["formtec-205", "Formtec (폼텍)", "Formtec 205", "A6", 105, 148, 87.0, 40.0, 1, 3, 10.0, 9.0, 0, 4.0],
  ["formtec-210", "Formtec (폼텍)", "Formtec 210", "A6", 105, 148, 32.0, 52.0, 2, 2, 19.0, 18.5, 4.0, 6.0],
  ["formtec-220", "Formtec (폼텍)", "Formtec 220", "A6", 105, 148, 75.0, 25.0, 1, 5, 5.5, 15.0, 0, 3.0],
  ["formtec-225", "Formtec (폼텍)", "Formtec 225", "A6", 105, 148, 75.0, 20.0, 1, 6, 6.5, 15.0, 0, 3.0],
  ["formtec-230", "Formtec (폼텍)", "Formtec 230", "A6", 105, 148, 21.0, 52.0, 4, 2, 16.0, 6.0, 3.0, 12.0],
  ["formtec-235", "Formtec (폼텍)", "Formtec 235", "A6", 105, 148, 22.0, 32.0, 4, 4, 5.5, 4.0, 3.0, 3.0],
  ["formtec-240", "Formtec (폼텍)", "Formtec 240", "A6", 105, 148, 45.0, 13.0, 2, 9, 3.5, 5.5, 4.0, 3.0],
  ["formtec-245", "Formtec (폼텍)", "Formtec 245", "A6", 105, 148, 23.0, 23.0, 4, 6, 5.0, 6.5, 0, 0],
  ["formtec-275", "Formtec (폼텍)", "Formtec 275", "A6", 105, 148, 86.0, 34.0, 1, 3, 13.0, 9.5, 0, 10.0],
  ["formtec-3915f", "Formtec (폼텍)", "Formtec 3915F", "A6", 105, 148, 36.0, 53.0, 2, 2, 20.0, 12.0, 9.0, 0],
  ["formtec-3916f", "Formtec (폼텍)", "Formtec 3916F", "A6", 105, 148, 28.0, 21.0, 3, 5, 15.0, 10.5, 0, 3.0],
  ["formtec-3916s", "Formtec (폼텍)", "Formtec 3916S", "A6", 105, 148, 42.0, 9.0, 2, 9, 15.0, 10.5, 0, 4.0],
  ["formtec-3918f", "Formtec (폼텍)", "Formtec 3918F", "A6", 105, 148, 85.0, 12.0, 1, 10, 14.0, 10.0, 0, 0],
  ["formtec-3918s", "Formtec (폼텍)", "Formtec 3918S", "A6", 105, 148, 75.0, 10.0, 1, 11, 18.0, 15.0, 0, 0],
  ["formtec-3301", "Formtec (폼텍)", "Formtec 3301", "A6", 100, 148, 77.0, 106.0, 1, 1, 21.0, 11.5, 0, 0],
  ["formtec-3304", "Formtec (폼텍)", "Formtec 3304", "A6", 100, 148, 37.0, 51.5, 2, 2, 21.0, 11.5, 3.0, 3.0],
  ["formtec-3316", "Formtec (폼텍)", "Formtec 3316", "A6", 100, 148, 17.0, 24.3, 4, 4, 21.0, 11.5, 3.0, 3.0],
  ["formtec-3320", "Formtec (폼텍)", "Formtec 3320", "A6", 100, 148, 23.0, 23.0, 3, 4, 23.5, 12.5, 3.0, 3.0],
  ["formtec-7001", "Formtec (폼텍)", "Formtec 7001", "Letter", 215.9, 279.4, 215.0, 278.0, 1, 1, 0.0, 0.0, 1.0, 1.0],
  ["formtec-7002", "Formtec (폼텍)", "Formtec 7002", "Letter", 215.9, 279.4, 215.9, 139.7, 1, 2, 0.0, 0.0, 0, 0],
  ["formtec-7006", "Formtec (폼텍)", "Formtec 7006", "Letter", 215.9, 279.4, 101.6, 84.7, 2, 3, 12.7, 4.0, 4.8, 0],
  ["formtec-7008", "Formtec (폼텍)", "Formtec 7008", "Letter", 215.9, 279.4, 85.7, 59.2, 2, 4, 14.8, 17.5, 9.6, 4.3],
  ["formtec-7010", "Formtec (폼텍)", "Formtec 7010", "Letter", 215.9, 279.4, 101.6, 50.8, 2, 5, 12.7, 4.0, 4.8, 0],
  ["formtec-7012", "Formtec (폼텍)", "Formtec 7012", "Letter", 215.9, 279.4, 101.6, 38.1, 2, 6, 25.4, 4.2, 3.2, 0],
  ["formtec-7014", "Formtec (폼텍)", "Formtec 7014", "Letter", 215.9, 279.4, 101.6, 33.8, 2, 7, 21.1, 4.0, 4.8, 0],
  ["formtec-7020", "Formtec (폼텍)", "Formtec 7020", "Letter", 215.9, 279.4, 101.6, 25.4, 2, 10, 12.7, 4.0, 4.8, 0],
  ["formtec-7030", "Formtec (폼텍)", "Formtec 7030", "Letter", 215.9, 279.4, 66.6, 25.4, 3, 10, 12.7, 4.7, 3.2, 0],
  ["formtec-7032", "Formtec (폼텍)", "Formtec 7032", "Letter", 215.9, 279.4, 44.4, 31.7, 4, 8, 12.7, 11.9, 4.8, 0],
  ["formtec-7080", "Formtec (폼텍)", "Formtec 7080", "Letter", 215.9, 279.4, 44.4, 12.7, 4, 20, 12.7, 7.9, 7.7, 0],
  ["formtec-7130", "Formtec (폼텍)", "Formtec 7130", "Letter", 215.9, 279.4, 87.3, 16.9, 2, 15, 12.7, 13.4, 14.3, 0],
  ["formtec-7210", "Formtec (폼텍)", "Formtec 7210", "Letter", 215.9, 279.4, 88.9, 50.8, 2, 5, 12.7, 19.0, 0, 0],
  ["formtec-7412", "Formtec (폼텍)", "Formtec 7412", "Letter", 215.9, 279.4, 62.1, 62.1, 3, 4, 13.4, 7.1, 7.7, 1.4],
  ["formtec-7424", "Formtec (폼텍)", "Formtec 7424", "Letter", 215.9, 279.4, 41.3, 41.3, 4, 6, 12.4, 11.1, 9.2, 1.4],
  ["formtec-7710", "Formtec (폼텍)", "Formtec 7710", "Letter", 215.9, 279.4, 77.8, 46.5, 2, 5, 23.3, 27.1, 6.0, 0],
  ["formtec-7712", "Formtec (폼텍)", "Formtec 7712", "Letter", 215.9, 279.4, 88.9, 42.3, 2, 6, 12.7, 12.7, 12.7, 0],
  ["formtec-7715", "Formtec (폼텍)", "Formtec 7715", "Letter", 215.9, 279.4, 147.6, 16.9, 1, 15, 12.7, 34.1, 0, 0],
  ["formtec-7815", "Formtec (폼텍)", "Formtec 7815", "Letter", 215.9, 279.4, 68.3, 50.8, 3, 5, 12.7, 3.2, 2.3, 0],
  ["avery-l7160", "Avery", "Avery L7160", "A4", 210, 297, 63.5, 38.1, 3, 7, 15.15, 7.21, 2.54, 0.0],
  ["avery-l7159", "Avery", "Avery L7159", "A4", 210, 297, 63.5, 33.9, 3, 8, 12.9, 6.5, 2.5, 0.0],
  ["avery-l7162", "Avery", "Avery L7162", "A4", 210, 297, 99.1, 33.9, 2, 8, 12.9, 4.7, 2.5, 0.0],
  ["avery-l7163", "Avery", "Avery L7163", "A4", 210, 297, 99.1, 38.1, 2, 7, 15.2, 4.7, 2.5, 0.0],
  ["avery-l7651", "Avery", "Avery L7651", "A4", 210, 297, 38.1, 21.2, 5, 13, 10.7, 4.8, 2.5, 0.0],
  ["avery-5160", "Avery", "Avery 5160", "Letter", 215.9, 279.4, 66.7, 25.4, 3, 10, 12.7, 4.8, 3.2, 0.0],
  ["avery-5167", "Avery", "Avery 5167", "Letter", 215.9, 279.4, 44.45, 12.7, 4, 20, 12.7, 7.1, 7.95, 0.0]
];
const LABEL_PAPERS = LABEL_PAPER_ROWS.map(([id, maker, name, paper, pw, ph, lw, lh, cols, rows, top, left, gx, gy]) => ({ id, maker, name, paper, pw, ph, lw, lh, cols, rows, top, left, gx, gy }));
const THERMAL_SIZES = [[40, 20], [40, 30], [50, 20], [50, 30], [60, 30], [60, 40], [70, 40], [80, 50], [100, 50], [100, 100], [100, 150]];
const PAPER_FIELDS = [['pw', '용지 너비', 'mm'], ['ph', '용지 높이', 'mm'], ['lw', '라벨 너비', 'mm'], ['lh', '라벨 높이', 'mm'], ['cols', '가로 개수', '개'], ['rows', '세로 개수', '개'],
  ['top', '위쪽 여백', 'mm'], ['left', '왼쪽 여백', 'mm'], ['gx', '가로 간격', 'mm'], ['gy', '세로 간격', 'mm']];
// 라벨에 넣을 수 있는 값: {{제품명}} 처럼 씀. 팀이 만든 속성도 이름으로 넣을 수 있음.
function labelTokens() {
  const base = [['제품명', (p) => p.name], ['SKU', (p) => p.sku], ['바코드', (p) => p.barcode || p.sku], ['구매가', (p) => won(p.cost)], ['판매가', (p) => won(p.price)],
    ['브랜드', (p) => p.brand], ['카테고리', (p) => p.category], ['재고', (p) => fmtNum(p.total)]];
  return [...base, ...(S.attributes || []).filter((a) => !base.some(([n]) => n === a.name)).map((a) => [a.name, (p) => p.attrs?.[a.id] || ''])];
}
const fillTokens = (text, p, toks) => String(text || '').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, k) => { const t = toks.find(([n]) => n === k); return t ? String(t[1](p) ?? '') : ''; });
// 기본 디자인 (골라서 그대로 쓰거나, 고쳐서 템플릿으로 저장)
const T_TEXT = (text = '', o = {}) => ({ text, size: 8, bold: false, align: 'center', lines: 1, ...o });
const LABEL_DESIGNS = [
  { key: 'bc', kind: '바코드', name: '바코드만', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT(), bottom: T_TEXT() },
  { key: 'bc-name', kind: '바코드', name: '제품명 + 바코드', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{제품명}}', { bold: true }), bottom: T_TEXT() },
  { key: 'bc-name-price', kind: '바코드', name: '제품명 + 바코드 + 판매가', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{제품명}}', { bold: true }), bottom: T_TEXT('{{판매가}}', { bold: true, size: 9 }) },
  { key: 'bc-sku', kind: '바코드', name: 'SKU + 바코드', code: { sym: 'code128', value: '{{바코드}}', human: true }, top: T_TEXT('{{SKU}}'), bottom: T_TEXT() },
  { key: 'qr-name', kind: 'QR 코드', name: 'QR + 제품명·SKU', code: { sym: 'qr', value: '{{바코드}}', human: false }, top: T_TEXT('{{제품명}}', { bold: true, align: 'left', lines: 2 }), bottom: T_TEXT('{{SKU}}', { align: 'left', size: 7 }) },
  { key: 'qr', kind: 'QR 코드', name: 'QR만', code: { sym: 'qr', value: '{{바코드}}', human: false }, top: T_TEXT(), bottom: T_TEXT() },
  { key: 'text', kind: '글자', name: '제품명·SKU·판매가', code: { sym: 'none', value: '', human: false }, top: T_TEXT('{{제품명}}\n{{SKU}}\n{{판매가}}', { lines: 3, size: 9 }), bottom: T_TEXT() },
];
// ---- 코드 그리기 ----
// Code 128: 숫자만 짝수 자리면 C, 그 밖은 B. 영문·숫자·기호만 담을 수 있음(한글 불가).
function code128Bars(text) {
  let codes;
  if (/^\d+$/.test(text) && text.length % 2 === 0 && text.length >= 4) { codes = [105]; for (let i = 0; i < text.length; i += 2) codes.push(+text.slice(i, i + 2)); }
  else { codes = [104]; for (const ch of text) codes.push(ch.charCodeAt(0) - 32); }
  codes.push(codes.reduce((s, c, i) => s + c * (i || 1), 0) % 103, 106);
  const mods = []; for (const c of codes) { const p = C128[c]; for (let i = 0; i < p.length; i++) mods.push([i % 2 === 0, +p[i]]); }
  return { mods, quiet: 10 };
}
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const EAN_PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const eanCheck = (d12) => (10 - ([...d12].reduce((s, c, i) => s + +c * (i % 2 ? 3 : 1), 0) % 10)) % 10;
function ean13Bars(text) {
  if (!/^\d{12,13}$/.test(text)) return { err: 'EAN-13은 숫자 12~13자리만 됩니다.' };
  const d = text.length === 12 ? text + eanCheck(text) : text;
  if (+d[12] !== eanCheck(d.slice(0, 12))) return { err: 'EAN-13 마지막 자리(검사 숫자)가 맞지 않습니다.' };
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (EAN_PAR[+d[0]][i - 1] === 'L' ? EAN_L : EAN_G)[+d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += [...EAN_L[+d[i]]].map((b) => (b === '1' ? '0' : '1')).join('');
  bits += '101';
  const mods = []; for (const b of bits) { const on = b === '1'; if (mods.length && mods[mods.length - 1][0] === on) mods[mods.length - 1][1]++; else mods.push([on, 1]); }
  return { mods, quiet: 11, text: d };
}
// 막대 바코드 SVG. 글자는 HTML로 따로 그림. 가로로 늘려도 막대 비율은 그대로라 스캔됨.
function barsSVG({ mods, quiet }) {
  let x = quiet, rects = '';
  for (const [on, w] of mods) { if (on) rects += `<rect x="${x}" y="0" width="${w}" height="10"/>`; x += w; }
  return `<svg viewBox="0 0 ${x + quiet} 10" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"><g fill="#000">${rects}</g></svg>`;
}
// 값 + 코드 종류 → { svg, text(사람이 읽는 글자), square(QR), err }
function labelCode(value, sym) {
  value = String(value || '').trim();
  if (sym === 'none') return {};
  if (!value) return { err: '코드에 넣을 값이 비어 있습니다.' };
  if (sym === 'qr') { const svg = qrSVG(value); return svg ? { svg, square: true } : { err: 'QR에 담기에 너무 깁니다 (한글 약 70자까지).' }; }
  if (sym === 'ean13') { const b = ean13Bars(value); return b.err ? { err: b.err } : { svg: barsSVG(b), text: b.text }; }
  if (/[^\x20-\x7e]/.test(value)) return { err: 'Code 128에는 영문·숫자·기호만 넣을 수 있습니다. QR 코드를 쓰세요.' };
  return { svg: barsSVG(code128Bars(value)), text: value };
}
// ---------------- QR 코드 (바이트 모드, 오류 복원 M, 버전 1~10) ----------------
// 외부 라이브러리 없이 만든 QR 인코더: 제품명(한글)·URL·바코드 값 정도(최대 213바이트)를 담음.
const QR_M = [null, [16, 10, [[1, 16]]], [28, 16, [[1, 28]]], [44, 26, [[1, 44]]], [64, 18, [[2, 32]]], [86, 24, [[2, 43]]],
  [108, 16, [[4, 27]]], [124, 18, [[4, 31]]], [154, 22, [[2, 38], [2, 39]]], [182, 22, [[3, 36], [2, 37]]], [216, 26, [[4, 43], [1, 44]]]];
const QR_ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; })();
const gfMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);
function rsEncode(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= gfMul(c, GF_EXP[i]); }); gen = g; }
  const res = new Array(n).fill(0);
  for (const d of data) { const f = d ^ res.shift(); res.push(0); for (let j = 0; j < n; j++) res[j] ^= gfMul(gen[j + 1], f); }
  return res;
}
function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  let ver = 1;
  while (ver <= 10 && QR_M[ver][0] < Math.ceil((4 + (ver < 10 ? 8 : 16) + bytes.length * 8) / 8)) ver++;
  if (ver > 10) return null; // 너무 김
  const [dataCw, ecCw, groups] = QR_M[ver];
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, dataCw * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; cw.length < dataCw; pad ^= 0xec ^ 0x11) cw.push(pad);
  const blocks = []; let off = 0;
  for (const [cnt, len] of groups) for (let i = 0; i < cnt; i++) { const d = cw.slice(off, off + len); off += len; blocks.push({ d, e: rsEncode(d, ecCw) }); }
  const seq = [];
  for (let i = 0; i < Math.max(...blocks.map((b) => b.d.length)); i++) blocks.forEach((b) => { if (i < b.d.length) seq.push(b.d[i]); });
  for (let i = 0; i < ecCw; i++) blocks.forEach((b) => seq.push(b.e[i]));
  const N = ver * 4 + 17;
  const m = Array.from({ length: N }, () => new Array(N).fill(null));
  const fn = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (r, c, v) => { m[r][c] = v; fn[r][c] = true; };
  const finder = (r0, c0) => { for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) { const rr = r0 + r, cc = c0 + c; if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
    set(rr, cc, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))); } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const al = QR_ALIGN[ver];
  // 위치 찾기 무늬와 겹치는 자리만 건너뜀 (타이밍 줄 위의 정렬 무늬는 그려야 함)
  for (const r of al) for (const c of al) { if ((r < 9 && c < 9) || (r < 9 && c > N - 10) || (r > N - 10 && c < 9)) continue; for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1); }
  set(N - 8, 8, true); // 어두운 모듈
  for (let i = 0; i < 9; i++) { if (!fn[8][i]) fn[8][i] = true; if (!fn[i][8]) fn[i][8] = true; }
  for (let i = 0; i < 8; i++) { fn[8][N - 1 - i] = true; fn[N - 1 - i][8] = true; }
  if (ver >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { fn[i][N - 11 + j] = true; fn[N - 11 + j][i] = true; }
  // 데이터 배치 (오른쪽 아래부터 지그재그)
  const dbits = []; seq.forEach((b) => { for (let i = 7; i >= 0; i--) dbits.push((b >> i) & 1); });
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) {
      const c = right - j, up = ((right + 1) & 2) === 0, r = up ? N - 1 - vert : vert;
      if (!fn[r][c]) m[r][c] = k < dbits.length ? dbits[k++] === 1 : false;
    }
  }
  const MASKS = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];
  const bch = (data, poly, deg) => { let v = data << deg; for (let i = 30; i >= deg; i--) if ((v >> i) & 1) v ^= poly << (i - deg); return (data << deg) | v; };
  const drawInfo = (mm, mask) => {
    const f = bch((0 << 3) | mask, 0x537, 10) ^ 0x5412; // 오류 복원 M = 00
    for (let i = 0; i < 15; i++) {
      const b = ((f >> i) & 1) === 1;
      if (i < 6) mm[i][8] = b; else if (i < 8) mm[i + 1][8] = b; else mm[N - 15 + i][8] = b;
      if (i < 8) mm[8][N - 1 - i] = b; else if (i < 9) mm[8][15 - i] = b; else mm[8][14 - i] = b;
    }
    mm[N - 8][8] = true;
    if (ver >= 7) { const v = bch(ver, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = ((v >> i) & 1) === 1; mm[Math.floor(i / 3)][N - 11 + (i % 3)] = b; mm[N - 11 + (i % 3)][Math.floor(i / 3)] = b; } }
  };
  const penalty = (mm) => {
    let p = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { let run = 1;
      for (let j = 1; j < N; j++) { const a = pass ? mm[j][i] : mm[i][j], b = pass ? mm[j - 1][i] : mm[i][j - 1];
        if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) { const v = mm[r][c]; if (v === mm[r][c + 1] && v === mm[r + 1][c] && v === mm[r + 1][c + 1]) p += 3; }
    const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let i = 0; i < N; i++) for (let j = 0; j <= N - 11; j++) for (const pt of [pat, pat2]) {
      if (pt.every((v, x) => +mm[i][j + x] === v)) p += 40;
      if (pt.every((v, x) => +mm[j + x][i] === v)) p += 40;
    }
    const dark = mm.flat().filter(Boolean).length;
    p += Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
    return p;
  };
  let best = null, bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const mm = m.map((row, r) => row.map((v, c) => (fn[r][c] ? v : v !== MASKS[mask](r, c))));
    drawInfo(mm, mask);
    const pp = penalty(mm);
    if (pp < bestP) { bestP = pp; best = mm; }
  }
  return best;
}
function qrSVG(text) {
  const q = qrMatrix(text); if (!q) return null;
  const N = q.length; let d = '';
  q.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return `<svg class="qr-svg" viewBox="0 0 ${N + 8} ${N + 8}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${N + 8}" height="${N + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
// ---- 라벨 한 칸 ----
function labelTextHTML(t, p, toks) {
  const s = fillTokens(t.text, p, toks).trim();
  if (!s) return '';
  const lines = Math.max(1, +t.lines || 1);
  return `<div class="lt ${lines === 1 ? 'one' : ''}" style="--fs:${+t.size || 8};text-align:${t.align};font-weight:${t.bold ? 700 : 400};-webkit-line-clamp:${lines}">${esc(s).replace(/\n/g, '<br>')}</div>`;
}
function labelInnerHTML(p, D, toks) {
  const c = labelCode(fillTokens(D.code.value, p, toks), D.code.sym);
  const top = labelTextHTML(D.top, p, toks), bottom = labelTextHTML(D.bottom, p, toks);
  const code = c.err ? `<div class="l-err">${esc(c.err)}</div>` : c.svg ? `<div class="lc ${c.square ? 'sq' : ''}">${c.svg}</div>` : '';
  const human = c.text && D.code.human ? `<div class="lh">${esc(c.text)}</div>` : '';
  if (c.square && (top || bottom)) return `<div class="l-side">${code}<div class="l-texts">${top}${bottom}</div></div>`;
  return `${top}${code}${human}${bottom}`;
}
// ---- 용지 계산 ----
function labelLayout(o) {
  if (o.mode === 'thermal') return { pw: +o.tw, ph: +o.th, lw: +o.tw, lh: +o.th, cols: 1, rows: 1, top: 0, left: 0, gx: 0, gy: 0 };
  if (o.mode === 'custom') return Object.fromEntries(PAPER_FIELDS.map(([k]) => [k, Math.max(0, +o.custom[k] || 0)]));
  return LABEL_PAPERS.find((x) => x.id === o.paper) || LABEL_PAPERS[0];
}
function layoutProblem(L) {
  if (!(L.cols >= 1 && L.rows >= 1 && L.lw > 0 && L.lh > 0 && L.pw > 0 && L.ph > 0)) return '용지·라벨 크기와 개수를 모두 입력하세요.';
  const right = L.left + L.cols * L.lw + (L.cols - 1) * L.gx, bottom = L.top + L.rows * L.lh + (L.rows - 1) * L.gy;
  if (right > L.pw + 0.5) return `라벨이 용지 오른쪽 밖으로 ${(right - L.pw).toFixed(1)}mm 나갑니다. 라벨 너비·가로 개수·여백·간격을 줄이세요.`;
  if (bottom > L.ph + 0.5) return `라벨이 용지 아래쪽 밖으로 ${(bottom - L.ph).toFixed(1)}mm 나갑니다. 라벨 높이·세로 개수·여백·간격을 줄이세요.`;
  return '';
}
const LABEL_DEFAULT = () => ({ mode: 'sheet', paper: 'formtec-3100', tw: 50, th: 30, custom: Object.fromEntries(PAPER_FIELDS.map(([k]) => [k, LABEL_PAPERS[0][k]])),
  skip: 0, dx: 0, dy: 0, design: JSON.parse(JSON.stringify(LABEL_DESIGNS[1])), tplId: null });
const LB_DIAGRAM = `<svg viewBox="0 0 320 170" role="img" aria-label="용지 여백, 라벨 크기, 간격이 어디인지 보여주는 그림">
  <defs><marker id="lb-ar" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z"/></marker></defs>
  <rect class="d-paper" x="1" y="1" width="318" height="168" rx="4"/>
  <rect class="d-label" x="64" y="44" width="96" height="48" rx="3"/><rect class="d-label" x="172" y="44" width="96" height="48" rx="3"/>
  <rect class="d-label" x="64" y="104" width="96" height="48" rx="3"/><rect class="d-label" x="172" y="104" width="96" height="48" rx="3"/>
  <g class="d-dim"><line x1="40" y1="3" x2="40" y2="42"/><line x1="3" y1="128" x2="62" y2="128"/><line x1="67" y1="60" x2="157" y2="60"/>
    <line x1="186" y1="47" x2="186" y2="89"/><line x1="160" y1="34" x2="172" y2="34"/><line x1="110" y1="92" x2="110" y2="104"/></g>
  <g class="d-txt"><text x="45" y="26">위쪽 여백</text><text x="6" y="121">왼쪽 여백</text><text x="112" y="78" text-anchor="middle">라벨 너비</text>
    <text x="192" y="72">라벨 높이</text><text x="166" y="27" text-anchor="middle">가로 간격</text><text x="116" y="101.5" class="sm">세로 간격</text></g></svg>`;

async function pageLabels(el) {
  S.labelSel ||= new Map();
  let o = S.labelOpt;
  if (!o) {
    let saved = null; try { saved = JSON.parse(localStorage.getItem('sb_label_opt2') || 'null'); } catch {}
    o = S.labelOpt = saved && saved.design ? { ...LABEL_DEFAULT(), ...saved } : LABEL_DEFAULT();
  }
  const save = () => localStorage.setItem('sb_label_opt2', JSON.stringify(o));
  let templates = [];
  try { templates = await tapi('GET', '/label-templates'); } catch (e) { errToast(e); }
  if (!el.isConnected) return; // 불러오는 사이 다른 화면으로 감
  if (o.tplId && !templates.some((t) => t.id === o.tplId)) o.tplId = null;
  const toks = labelTokens();
  let qy = '', paperQ = '', lastField = null;
  const D = () => o.design;
  const R = document.createElement('div'); // 다시 그릴 때 이벤트가 겹치지 않게 매번 새 상자에 붙임
  el.replaceChildren(R);
  R.innerHTML = `${pageHead('바코드 라벨 인쇄', '바코드 인쇄', `<button class="btn btn-primary" id="lb-print">${icon('print')} 인쇄</button>`)}
    <div class="lb2">
        <section class="card lb-c-prod"><h2 class="h3">1. 인쇄할 제품 <span class="muted fs-sm fw-4" id="lb-total"></span></h2>
          <div class="search-box">${icon('search')}<input class="input" id="lb-q" placeholder="제품 검색" aria-label="제품 검색"></div>
          <div class="lb-bulk"><button type="button" class="text-btn" id="lb-fill-all">선택한 제품마다 용지 한 장씩 가득</button><button type="button" class="text-btn" id="lb-clear">선택 모두 해제</button></div>
          <div class="pick-list lb-list" id="lb-list"></div></section>
        <section class="card lb-c-paper"><h2 class="h3">2. 용지</h2>
          <div class="seg-toggle lb-mode" role="group" aria-label="용지 종류">${[['sheet', '라벨 용지'], ['thermal', '라벨 프린터'], ['custom', '사용자 정의']].map(([k, v]) => `<button type="button" data-mode="${k}" aria-pressed="${o.mode === k}" class="${o.mode === k ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div id="lb-paper"></div>
          <details class="lb-adv"><summary>인쇄 위치 보정</summary><p class="muted fs-sm">인쇄물이 라벨 칸에서 밀려 나오면 그만큼 옮깁니다. (+ 는 오른쪽·아래)</p>
            <div class="grid-2"><div class="field"><label for="lb-dx">가로 (mm)</label><input class="input" id="lb-dx" type="number" step="0.5" value="${+o.dx || 0}"></div>
            <div class="field"><label for="lb-dy">세로 (mm)</label><input class="input" id="lb-dy" type="number" step="0.5" value="${+o.dy || 0}"></div></div></details></section>
        <section class="card lb-c-design"><h2 class="h3">3. 라벨 디자인</h2>
          <div class="field"><label for="lb-tpl">저장한 템플릿 <span class="muted fw-4">(용지 + 디자인, 팀이 함께 씀)</span></label>
            <div class="lb-tpl-row"><select class="input" id="lb-tpl"><option value="">— 새로 만들기 —</option>${templates.map((t) => `<option value="${t.id}" ${o.tplId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
            <button type="button" class="btn btn-icon" id="lb-tpl-del" aria-label="템플릿 삭제" title="템플릿 삭제" ${o.tplId ? '' : 'disabled'}>${icon('trash')}</button></div></div>
          <div class="lb-designs" id="lb-designs" role="group" aria-label="기본 디자인"></div>
          <div class="lb-tokens"><p class="muted fs-sm">값 넣기 — 누르면 마지막으로 고른 칸에 들어갑니다. 직접 <code>{{제품명}}</code>처럼 써도 됩니다.</p>${toks.map(([n]) => `<button type="button" class="tok" data-tok="${esc(n)}">${esc(n)}</button>`).join('')}</div>
          <div class="lb-el"><h3>코드</h3>
            <div class="lb-el-row"><select class="input" id="lb-sym" aria-label="코드 종류">${[['code128', 'Code 128 바코드'], ['ean13', 'EAN-13 (상품 바코드 13자리)'], ['qr', 'QR 코드'], ['none', '코드 없음']].map(([k, v]) => `<option value="${k}" ${D().code.sym === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
              <input class="input" id="lb-code" data-f="code" value="${esc(D().code.value)}" aria-label="코드에 넣을 값" placeholder="{{바코드}}"></div>
            <label class="check-label"><input type="checkbox" class="check" id="lb-human" ${D().code.human ? 'checked' : ''}> 바코드 아래에 숫자·글자 표시</label></div>
          ${['top', 'bottom'].map((k) => `<div class="lb-el"><h3>${k === 'top' ? '위쪽 글자' : '아래쪽 글자'}</h3>
            <textarea class="input" rows="2" data-f="${k}" aria-label="${k === 'top' ? '위쪽' : '아래쪽'} 글자" placeholder="비우면 표시 안 함">${esc(D()[k].text)}</textarea>
            <div class="lb-fmt"><label>크기<input class="input" type="number" min="4" max="40" step="0.5" data-fmt="${k}.size" value="${D()[k].size}"><span>pt</span></label>
              <label>최대<input class="input" type="number" min="1" max="6" data-fmt="${k}.lines" value="${D()[k].lines}"><span>줄</span></label>
              <button type="button" class="btn btn-icon lb-bold ${D()[k].bold ? 'on' : ''}" data-bold="${k}" aria-pressed="${D()[k].bold}" aria-label="굵게" title="굵게">가</button>
              <div class="seg-toggle" role="group" aria-label="정렬">${[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']].map(([a, l]) => `<button type="button" data-align="${k}.${a}" aria-pressed="${D()[k].align === a}" class="${D()[k].align === a ? 'on' : ''}">${l}</button>`).join('')}</div></div></div>`).join('')}
          <div class="lb-save"><input class="input" id="lb-tpl-name" placeholder="템플릿 이름 (예: 매장 가격표)" aria-label="템플릿 이름" maxlength="60" value="${esc(templates.find((t) => t.id === o.tplId)?.name || '')}">
            <div class="lb-save-btns"><button type="button" class="btn" id="lb-save-new">새 템플릿으로 저장</button><button type="button" class="btn btn-primary" id="lb-save" ${o.tplId ? '' : 'hidden'}>이 템플릿에 덮어쓰기</button></div></div></section>
      <section class="card lb-prev-card"><h2 class="h3">미리보기 <span class="muted fs-sm fw-4" id="lb-pages"></span></h2>
        <div class="lb-one" id="lb-one"></div><p class="muted fs-sm lb-hint" id="lb-hint"></p><div class="lb-preview" id="lb-preview"></div></section>
    </div>`;
  const L0 = () => labelLayout(o);
  const per = () => Math.max(1, L0().cols * L0().rows);
  const skipNow = () => (o.mode === 'thermal' ? 0 : Math.min(o.skip || 0, per() - 1));
  // ---- 용지 영역 ----
  const paperOptions = () => {
    const list = LABEL_PAPERS.filter((x) => matchText([x.name, x.maker, x.paper, `${x.cols * x.rows}칸`, `${x.lw}x${x.lh}`, `${x.lw}×${x.lh}`], paperQ));
    return [...new Set(list.map((x) => x.maker))].map((m) => `<optgroup label="${esc(m)}">${list.filter((x) => x.maker === m).map((x) =>
      `<option value="${x.id}" ${o.paper === x.id ? 'selected' : ''}>${esc(x.name)} · ${x.paper} · ${x.cols * x.rows}칸 · ${x.lw}×${x.lh}mm</option>`).join('')}</optgroup>`).join('');
  };
  const paperInfo = () => { const L = L0(); return `${L.name} — ${L.paper} 용지 한 장에 ${L.cols}×${L.rows} = ${L.cols * L.rows}칸, 라벨 ${L.lw}×${L.lh}mm`; };
  const drawPaper = () => {
    const box = $('#lb-paper', R);
    if (o.mode === 'sheet') {
      box.innerHTML = `<div class="search-box">${icon('search')}<input class="input" id="lb-paper-q" placeholder="품번·크기로 찾기 (예: 3102, 47×26.9, Avery)" value="${esc(paperQ)}" aria-label="라벨 용지 찾기"></div>
        <select class="input lb-paper-list" id="lb-paper-sel" size="8" aria-label="라벨 용지">${paperOptions()}</select>
        <p class="lb-paper-info" id="lb-paper-info">${esc(paperInfo())}</p>`;
      $('#lb-paper-q', box).oninput = debounce((e) => {
        paperQ = e.target.value.trim();
        const sel = $('#lb-paper-sel', box); sel.innerHTML = paperOptions() || '<option disabled>찾는 용지가 없습니다. 사용자 정의로 직접 입력하세요.</option>';
      }, 120);
      $('#lb-paper-sel', box).onchange = (e) => { if (!LABEL_PAPERS.some((x) => x.id === e.target.value)) return; o.paper = e.target.value; o.skip = 0; save(); $('#lb-paper-info', box).textContent = paperInfo(); refresh(); };
      $('#lb-paper-sel', box).querySelector('option:checked')?.scrollIntoView({ block: 'nearest' });
    } else if (o.mode === 'thermal') {
      box.innerHTML = `<div class="lb-chips" role="group" aria-label="자주 쓰는 라벨 크기">${THERMAL_SIZES.map(([w, h]) => { const on = +o.tw === w && +o.th === h;
          return `<button type="button" class="pk-chip ${on ? 'on' : ''}" data-tsize="${w}x${h}" aria-pressed="${on}">${w}×${h}</button>`; }).join('')}</div>
        <div class="grid-2"><div class="field"><label for="lb-tw">라벨 너비 (mm)</label><input class="input" type="number" min="10" step="0.5" id="lb-tw" value="${o.tw}"></div>
        <div class="field"><label for="lb-th">라벨 높이 (mm)</label><input class="input" type="number" min="10" step="0.5" id="lb-th" value="${o.th}"></div></div>
        <p class="muted fs-sm">감열지 라벨 프린터는 라벨 1개를 종이 1장으로 인쇄합니다. 인쇄 창의 용지 크기도 같은 크기로 고르세요.</p>`;
      $$('[data-tsize]', box).forEach((b) => (b.onclick = () => { [o.tw, o.th] = b.dataset.tsize.split('x').map(Number); save(); drawPaper(); refresh(); }));
      $('#lb-tw', box).oninput = (e) => { o.tw = Math.max(10, +e.target.value || 50); save(); refresh(); };
      $('#lb-th', box).oninput = (e) => { o.th = Math.max(10, +e.target.value || 30); save(); refresh(); };
    } else {
      box.innerHTML = `<figure class="lb-diagram">${LB_DIAGRAM}</figure>
        <select class="input" id="lb-from" aria-label="기존 용지 값 불러오기"><option value="">기존 용지 값에서 시작하기…</option>${LABEL_PAPERS.map((x) => `<option value="${x.id}">${esc(x.name)} · ${x.cols * x.rows}칸 · ${x.lw}×${x.lh}mm</option>`).join('')}</select>
        <div class="dim-grid">${PAPER_FIELDS.map(([k, l, u]) => `<div class="dim-f"><label for="lb-c-${k}">${l}</label><div class="pf-money mm"><input class="input" id="lb-c-${k}" type="number" inputmode="decimal" step="${u === '개' ? 1 : 0.1}" min="${u === '개' ? 1 : 0}" data-c="${k}" value="${o.custom[k]}"><span>${u}</span></div></div>`).join('')}</div>
        <p class="field-err" id="lb-custom-err" role="alert">${esc(layoutProblem(L0()))}</p>`;
      $('#lb-from', box).onchange = (e) => { const x = LABEL_PAPERS.find((p) => p.id === e.target.value); if (!x) return; PAPER_FIELDS.forEach(([k]) => { o.custom[k] = x[k]; }); o.skip = 0; save(); drawPaper(); refresh(); };
      $$('[data-c]', box).forEach((i) => (i.oninput = () => { o.custom[i.dataset.c] = +i.value || 0; o.skip = 0; save(); $('#lb-custom-err', R).textContent = layoutProblem(L0()); refresh(); }));
    }
  };
  // ---- 디자인 ----
  const sample = () => { for (const id of S.labelSel.keys()) { const p = S.products.find((x) => x.id === id); if (p) return p; }
    return S.products[0] || { name: '제품명 예시', sku: 'SKU-0001', barcode: '8801234567893', price: 5900, cost: 3000, total: 12, attrs: {} }; };
  const drawDesigns = () => {
    const p = sample();
    $('#lb-designs', R).innerHTML = LABEL_DESIGNS.map((d) => `<button type="button" class="lb-design ${D().key === d.key ? 'on' : ''}" data-design="${d.key}" aria-pressed="${D().key === d.key}">
      <span class="lb-thumb"><span class="label">${labelInnerHTML(p, d, toks)}</span></span><span class="lb-design-name"><small>${d.kind}</small>${d.name}</span></button>`).join('');
  };
  const syncFields = () => {
    $('#lb-sym', R).value = D().code.sym; $('#lb-code', R).value = D().code.value; $('#lb-human', R).checked = D().code.human;
    $('#lb-code', R).disabled = D().code.sym === 'none'; $('#lb-human', R).disabled = D().code.sym === 'none' || D().code.sym === 'qr';
    for (const k of ['top', 'bottom']) {
      $(`[data-f="${k}"]`, R).value = D()[k].text;
      $(`[data-fmt="${k}.size"]`, R).value = D()[k].size; $(`[data-fmt="${k}.lines"]`, R).value = D()[k].lines;
      const b = $(`[data-bold="${k}"]`, R); b.classList.toggle('on', !!D()[k].bold); b.setAttribute('aria-pressed', !!D()[k].bold);
      $$(`[data-align^="${k}."]`, R).forEach((x) => { const on = x.dataset.align.split('.')[1] === D()[k].align; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    }
  };
  const edited = () => { D().key = 'custom'; save(); drawDesigns(); refresh(); };
  // ---- 인쇄할 목록과 페이지 ----
  const queue = () => { const q = []; for (const [id, n] of S.labelSel) { const p = S.products.find((x) => x.id === id); if (p) for (let i = 0; i < n; i++) q.push(p); } return q; };
  const buildPages = (preview) => {
    const L = L0(), n = per(), skip = skipNow();
    const items = [...Array(skip).fill(null), ...queue()];
    const pages = [];
    for (let i = 0; i < Math.max(items.length, 1); i += n) pages.push(items.slice(i, i + n));
    const cell = (i) => `left:calc(var(--mm)*${L.left + (i % L.cols) * (L.lw + L.gx)});top:calc(var(--mm)*${L.top + Math.floor(i / L.cols) * (L.lh + L.gy)});width:calc(var(--mm)*${L.lw});height:calc(var(--mm)*${L.lh})`;
    const html = (preview ? pages.slice(0, 1) : pages).map((pg, pi) => `<div class="lb-page" style="width:calc(var(--mm)*${L.pw});height:calc(var(--mm)*${L.ph})">
      <div class="lb-shift" style="transform:translate(calc(var(--mm)*${+o.dx || 0}),calc(var(--mm)*${+o.dy || 0}))">${Array.from({ length: preview ? n : pg.length }, (_, i) => {
        const p = pg[i], skipped = pi === 0 && i < skip;
        const pick = preview && o.mode !== 'thermal' ? `data-cell="${i}" role="button" tabindex="0" aria-label="${i + 1}번째 칸부터 인쇄"` : '';
        return `<div class="label ${p ? '' : skipped ? 'blank' : 'empty'}" style="${cell(i)}" ${pick}>${p ? labelInnerHTML(p, D(), toks) : ''}</div>`;
      }).join('')}</div></div>`).join('');
    return { html, count: pages.length, L };
  };
  // 코드를 만들 수 없는 제품 (예: EAN-13 검사 숫자 틀림, Code 128에 한글)
  const codeProblems = () => { const seen = new Set(), bad = [];
    for (const p of queue()) { if (seen.has(p.id)) continue; seen.add(p.id); const c = labelCode(fillTokens(D().code.value, p, toks), D().code.sym); if (c.err) bad.push([p, c.err]); }
    return bad; };
  const refresh = () => {
    const box = $('#lb-preview', R), one = $('#lb-one', R), L = L0(), prob = layoutProblem(L), total = queue().length;
    $('#lb-total', R).textContent = total ? `· 라벨 ${fmtNum(total)}장` : '';
    if (prob) { box.innerHTML = `<div class="empty">${esc(prob)}</div>`; one.innerHTML = ''; $('#lb-hint', R).textContent = ''; $('#lb-pages', R).textContent = ''; return; }
    if (o.mode === 'thermal') one.innerHTML = '';
    else { // 라벨 하나를 크게: 글자·바코드가 잘리는지 확인용
      const k1 = Math.min(((one.clientWidth || 300) - 2) / L.lw, 150 / L.lh, 9);
      one.innerHTML = `<div class="lb-one-box" style="--mm:${k1}px"><div class="label" style="width:calc(var(--mm)*${L.lw});height:calc(var(--mm)*${L.lh})">${labelInnerHTML(queue()[0] || sample(), D(), toks)}</div></div>
        <div class="lb-one-cap">라벨 1칸 확대 · 실제 ${L.lw}×${L.lh}mm${total ? '' : ' · 예시 제품'}</div>`;
    }
    const k = Math.min(((box.clientWidth || 360) - 24) / L.pw, 560 / L.ph, 8);
    box.style.setProperty('--mm', `${k}px`);
    const r = buildPages(true);
    box.innerHTML = r.html;
    $('#lb-pages', R).textContent = total ? `· ${o.mode === 'thermal' ? `종이 ${fmtNum(total)}장` : `용지 ${fmtNum(r.count)}장`}${r.count > 1 ? ' 중 첫 장' : ''}` : '';
    const hint = $('#lb-hint', R);
    if (!total) hint.textContent = '인쇄할 제품을 고르세요. 제품마다 매수를 정하거나 [한 장]을 누르면 용지 한 장을 그 제품으로 채웁니다.';
    else if (o.mode === 'thermal') hint.textContent = '라벨 1개가 종이 1장으로 인쇄됩니다.';
    else hint.innerHTML = `이미 쓴 칸이 있는 용지라면, 인쇄를 시작할 칸을 누르세요.${skipNow() ? ` 지금은 <b>${skipNow() + 1}번째 칸</b>부터 인쇄합니다. <button type="button" class="text-btn" id="lb-skip-reset">처음 칸부터</button>` : ''}`;
    const bad = codeProblems();
    if (bad.length) hint.insertAdjacentHTML('beforeend', `<span class="lb-warn" role="status">${icon('alert')} 제품 ${bad.length}개는 코드를 만들 수 없습니다 — ${esc(bad[0][0].name)}: ${esc(bad[0][1])}</span>`);
  };
  const drawList = () => {
    const list = S.products.filter((p) => matchProduct(p, qy)), thermal = o.mode === 'thermal';
    $('#lb-fill-all', R).hidden = thermal;
    $('#lb-list', R).innerHTML = list.map((p) => `
      <div class="pick-row"><input type="checkbox" class="check" id="lb-ck-${p.id}" data-id="${p.id}" ${S.labelSel.has(p.id) ? 'checked' : ''}><label class="grow" for="lb-ck-${p.id}"><span class="lb-pname">${esc(p.name)}</span><span class="muted fs-xs lb-pcode">${esc(p.barcode || p.sku)}</span></label>
      <input class="input lb-n" type="number" min="1" inputmode="numeric" data-n="${p.id}" aria-label="${esc(p.name)} 인쇄 매수" value="${S.labelSel.get(p.id) || 1}">
      ${thermal ? '' : `<button type="button" class="btn btn-sm lb-fill" data-fill="${p.id}" title="이 제품 라벨로 용지 한 장을 채웁니다">한 장</button>`}</div>`).join('') || `<div class="empty">${S.products.length ? '검색 결과가 없습니다.' : '등록된 제품이 없습니다.'}</div>`;
    refresh();
  };
  // ---- 이벤트: 제품 ----
  $('#lb-q', R).oninput = debounce((e) => { qy = e.target.value.trim(); drawList(); }, 120);
  const setQty = (id, n, check = true) => {
    S.labelSel.set(id, n);
    const inp = $(`[data-n="${id}"]`, R); if (inp && +inp.value !== n) inp.value = n;
    if (check) { const c = $(`[data-id="${id}"]`, R); if (c) c.checked = true; }
  };
  $('#lb-list', R).addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.id) { const id = +t.dataset.id; t.checked ? setQty(id, Math.max(1, Math.round(+$(`[data-n="${id}"]`, R).value) || 1)) : S.labelSel.delete(id); drawDesigns(); refresh(); }
    else if (t.dataset.n) { const n = Math.max(1, Math.round(+t.value) || 1); t.value = n; }
  });
  $('#lb-list', R).addEventListener('input', (e) => { // 매수를 바꾸면 그 제품을 자동으로 고름
    const t = e.target; if (!t.dataset.n || t.value === '') return;
    const n = Math.max(1, Math.round(+t.value) || 1), id = +t.dataset.n, was = S.labelSel.has(id);
    setQty(id, n); if (!was) drawDesigns(); refresh();
  });
  $('#lb-list', R).addEventListener('click', (e) => {
    const b = e.target.closest('[data-fill]'); if (!b) return;
    const id = +b.dataset.fill, others = [...S.labelSel.keys()].some((k) => k !== id);
    const n = per() - (others ? 0 : skipNow()); // 이 제품만 인쇄하면, 건너뛴 칸을 빼고 남은 칸을 채움
    const was = S.labelSel.has(id); setQty(id, n); if (!was) drawDesigns(); refresh();
    toast(`${b.closest('.pick-row').querySelector('.lb-pname').textContent} ${n}장 — 용지 한 장을 채웁니다.`);
  });
  $('#lb-fill-all', R).onclick = () => {
    if (!S.labelSel.size) return toast('먼저 인쇄할 제품을 고르세요.', true);
    o.skip = 0; save();
    for (const id of S.labelSel.keys()) setQty(id, per(), false);
    refresh(); toast(`제품마다 ${per()}장씩, 용지 ${S.labelSel.size}장을 채웁니다.`);
  };
  $('#lb-clear', R).onclick = () => { S.labelSel.clear(); drawList(); drawDesigns(); };
  // ---- 이벤트: 용지 ----
  $$('[data-mode]', R).forEach((b) => (b.onclick = () => {
    if (o.mode === b.dataset.mode) return;
    o.mode = b.dataset.mode; o.skip = 0; save();
    $$('[data-mode]', R).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    drawPaper(); drawList();
  }));
  const pickCell = (c) => { o.skip = +c.dataset.cell; save(); refresh(); $(`[data-cell="${o.skip}"]`, R)?.focus(); };
  $('#lb-preview', R).addEventListener('click', (e) => { const c = e.target.closest('[data-cell]'); if (c) pickCell(c); });
  $('#lb-preview', R).addEventListener('keydown', (e) => { const c = e.target.closest('[data-cell]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickCell(c); } });
  $('#lb-hint', R).addEventListener('click', (e) => { if (e.target.id === 'lb-skip-reset') { o.skip = 0; save(); refresh(); } });
  ['dx', 'dy'].forEach((k) => ($(`#lb-${k}`, R).oninput = (e) => { o[k] = Math.max(-20, Math.min(20, +e.target.value || 0)); save(); refresh(); }));
  // ---- 이벤트: 디자인 ----
  $('#lb-designs', R).onclick = (e) => {
    const b = e.target.closest('[data-design]'); if (!b) return;
    o.design = JSON.parse(JSON.stringify(LABEL_DESIGNS.find((d) => d.key === b.dataset.design)));
    syncFields(); save(); drawDesigns(); refresh();
  };
  R.addEventListener('focusin', (e) => { if (e.target.matches('[data-f]')) lastField = e.target; });
  $('.lb-tokens', R).onclick = (e) => {
    const b = e.target.closest('[data-tok]'); if (!b) return;
    const f = lastField && !lastField.disabled ? lastField : $('[data-f="top"]', R), ins = `{{${b.dataset.tok}}}`;
    const s = f.selectionStart ?? f.value.length, en = f.selectionEnd ?? f.value.length;
    f.value = f.value.slice(0, s) + ins + f.value.slice(en); f.focus(); f.setSelectionRange(s + ins.length, s + ins.length);
    f.dispatchEvent(new Event('input', { bubbles: true }));
  };
  R.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.f === 'code') { D().code.value = t.value; edited(); }
    else if (t.dataset.f) { D()[t.dataset.f].text = t.value; edited(); }
    else if (t.dataset.fmt && t.value !== '') { const [k, f] = t.dataset.fmt.split('.'); D()[k][f] = f === 'lines' ? Math.max(1, Math.min(6, Math.round(+t.value) || 1)) : Math.max(4, Math.min(40, +t.value || 8)); edited(); }
  });
  $('#lb-sym', R).onchange = (e) => {
    D().code.sym = e.target.value;
    if (e.target.value === 'qr') D().code.human = false;
    else if (e.target.value !== 'none' && !D().code.value) D().code.value = '{{바코드}}';
    syncFields(); edited();
  };
  $('#lb-human', R).onchange = (e) => { D().code.human = e.target.checked; edited(); };
  R.addEventListener('click', (e) => {
    const bb = e.target.closest('[data-bold]');
    if (bb) { const k = bb.dataset.bold; D()[k].bold = !D()[k].bold; syncFields(); edited(); return; }
    const ab = e.target.closest('[data-align]');
    if (ab) { const [k, a] = ab.dataset.align.split('.'); D()[k].align = a; syncFields(); edited(); }
  });
  // ---- 템플릿 ----
  const tplData = () => ({ mode: o.mode, paper: o.paper, tw: o.tw, th: o.th, custom: o.custom, dx: o.dx, dy: o.dy, design: o.design });
  $('#lb-tpl', R).onchange = (e) => {
    const t = templates.find((x) => x.id === +e.target.value);
    if (!t) { o.tplId = null; save(); return pageLabels(el); }
    Object.assign(o, LABEL_DEFAULT(), JSON.parse(JSON.stringify(t.data)), { tplId: t.id, skip: 0 });
    if (!o.design || !o.design.code) o.design = LABEL_DEFAULT().design;
    save(); pageLabels(el);
  };
  const saveTpl = async (asNew, btn) => {
    const inp = $('#lb-tpl-name', R), name = inp.value.trim();
    if (!name) return fieldError(inp, '템플릿 이름을 입력하세요.');
    const prob = layoutProblem(L0()); if (prob) return toast(prob, true);
    if (asNew && templates.some((t) => t.name === name)) return fieldError(inp, '같은 이름의 템플릿이 있습니다. 덮어쓰려면 그 템플릿을 고른 뒤 [이 템플릿에 덮어쓰기]를 누르세요.');
    btn.disabled = true;
    try {
      const t = asNew || !o.tplId ? await tapi('POST', '/label-templates', { name, data: tplData() }) : await tapi('PUT', `/label-templates/${o.tplId}`, { name, data: tplData() });
      o.tplId = t.id; save(); toast(`'${name}' 템플릿을 저장했습니다. 팀원도 쓸 수 있습니다.`); pageLabels(el);
    } catch (err) { btn.disabled = false; errToast(err); }
  };
  $('#lb-save-new', R).onclick = (e) => saveTpl(true, e.currentTarget);
  $('#lb-save', R).onclick = (e) => saveTpl(false, e.currentTarget);
  $('#lb-tpl-del', R).onclick = async () => {
    const t = templates.find((x) => x.id === o.tplId); if (!t) return;
    if (!(await confirmBox(`'${esc(t.name)}' 템플릿을 삭제할까요? 팀원 모두에게서 사라집니다.`, { ok: '삭제', danger: true }))) return;
    try { await tapi('DELETE', `/label-templates/${t.id}`); o.tplId = null; save(); toast('템플릿을 삭제했습니다.'); pageLabels(el); } catch (err) { errToast(err); }
  };
  // ---- 인쇄 ----
  $('#lb-print', R).onclick = async () => {
    if (!queue().length) return toast('인쇄할 제품을 고르세요.', true);
    const prob = layoutProblem(L0()); if (prob) return toast(prob, true);
    const bad = codeProblems();
    if (bad.length && !(await confirmBox(`<b>제품 ${bad.length}개</b>는 코드를 만들 수 없어 코드 자리가 비어서 인쇄됩니다.<br>${bad.slice(0, 3).map(([p, e]) => `· ${esc(p.name)}: ${esc(e)}`).join('<br>')}${bad.length > 3 ? '<br>…' : ''}<br><br>코드 종류를 바꾸거나 제품의 바코드 값을 고친 뒤 인쇄하는 것이 좋습니다.`, { ok: '그래도 인쇄' }))) return;
    const r = buildPages(false);
    let area = $('#print-area'); if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.innerHTML = `<style>@page { size: ${r.L.pw}mm ${r.L.ph}mm; margin: 0; }</style>${r.html}`;
    window.print();
  };
  drawPaper(); drawDesigns(); syncFields(); drawList();
  if (S.lbResize) window.removeEventListener('resize', S.lbResize);
  S.lbResize = debounce(() => { if (R.isConnected) refresh(); else { window.removeEventListener('resize', S.lbResize); S.lbResize = null; } }, 150);
  window.addEventListener('resize', S.lbResize);
}

// ---------------- 재고 부족 알림 ----------------
async function pageLowStock(el) {
  const F = (S.lowF ||= { loc: '', q: '', all: false });
  await refreshProducts();
  const qtyOf = (p) => (F.loc ? p.stock[F.loc] || 0 : p.total);
  const draw = () => {
    const qy = F.q.trim().toLowerCase();
    const list = S.products.filter((p) => matchProduct(p, qy) && (F.all ? p.safety_stock > 0 : p.safety_stock > 0 && qtyOf(p) < p.safety_stock))
      .sort((a, b) => qtyOf(a) / a.safety_stock - qtyOf(b) / b.safety_stock);
    const hasSafety = S.products.some((p) => p.safety_stock > 0);
    const allClear = () => { const n = S.products.filter((p) => p.safety_stock > 0).length;
      return `<span class="all-clear">${icon('check')}</span><div><b>모두 충분합니다</b><br>안전 재고를 정한 ${fmtNum(n)}개 제품이 모두 안전 재고 이상입니다.</div>`; };
    $('#ls-body', el).innerHTML = list.map((p) => { const q = qtyOf(p), lack = p.safety_stock - q;
      return `<tr class="clickable" data-id="${p.id}"><td class="name-cell">${esc(p.name)}<div class="muted fs-xs">${esc(productSub(p))}</div></td><td>${esc(p.sku)}</td>
        <td class="num ${lack > 0 ? 'qty-low' : 'qty-strong'}">${fmtNum(q)}</td><td class="num">${fmtNum(p.safety_stock)}</td><td class="num">${lack > 0 ? fmtNum(lack) : '-'}</td>
        <td>${lack > 0 ? '<span class="badge red">부족</span>' : '<span class="badge green">충분</span>'}</td></tr>`; }).join('')
      || `<tr><td colspan="6"><div class="empty">${hasSafety ? allClear() : '설정된 안전 재고가 없습니다.<br>"안전 재고 설정"으로 제품별 안전 재고를 정하고 재고 부족 알림을 받아보세요.'}</div></td></tr>`;
    $('#ls-cards', el).innerHTML = list.map((p) => { const q = qtyOf(p), lack = p.safety_stock - q;
      return `<button type="button" class="m-card" role="listitem" data-id="${p.id}"><div class="mc-top"><b>${esc(p.name)}</b>${lack > 0 ? '<span class="badge red">부족</span>' : '<span class="badge green">충분</span>'}</div>
        <div class="mc-sub">${esc(productSub(p) || p.sku)}</div>
        <div class="mc-stats"><span>${F.loc ? esc(locName(F.loc)) : '현재'} <b class="${lack > 0 ? 'qty-low' : ''}">${fmtNum(q)}</b></span><span>안전 <b>${fmtNum(p.safety_stock)}</b></span>${lack > 0 ? `<span>부족 <b>${fmtNum(lack)}</b></span>` : ''}</div></button>`; }).join('')
      || `<div class="empty">${hasSafety ? allClear() : '설정된 안전 재고가 없습니다.<br>"안전 재고 설정"으로 제품별 안전 재고를 정하고 재고 부족 알림을 받아보세요.'}</div>`;
  };
  el.innerHTML = `${pageHead('재고 부족 알림', '추가기능', `<button class="btn btn-primary" id="ls-set">${icon('settings')} 안전 재고 설정</button>`)}
    <div class="toolbar"><select class="input" id="ls-loc" aria-label="위치" style="width:170px"><option value="">전체 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+F.loc === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <div class="search-box" style="width:320px;max-width:100%">${icon('search')}<input class="input" id="ls-q" placeholder="이름, 바코드, 속성 검색" value="${esc(F.q)}"></div>
      <label class="check-label"><input type="checkbox" class="check" id="ls-all" ${F.all ? 'checked' : ''}> 안전 재고 설정된 제품 모두 보기</label></div>
    <div class="m-cards" id="ls-cards" role="list"></div>
    <div class="table-wrap hide-m"><table class="tbl" style="min-width:640px"><thead><tr><th>제품명</th><th>SKU</th><th class="num">${F.loc ? esc(locName(F.loc)) + ' 재고' : '현재 재고'}</th><th class="num">안전 재고</th><th class="num">부족 수량</th><th>상태</th></tr></thead><tbody id="ls-body"></tbody></table></div>`;
  draw();
  $('#ls-loc', el).onchange = (e) => { F.loc = e.target.value; pageLowStock(el); };
  $('#ls-q', el).oninput = debounce((e) => { F.q = e.target.value; draw(); }, 120);
  $('#ls-all', el).onchange = (e) => { F.all = e.target.checked; draw(); };
  $('#ls-body', el).onclick = $('#ls-cards', el).onclick = (e) => { const tr = e.target.closest('[data-id]'); if (tr) productDrawer(+tr.dataset.id); };
  $('#ls-set', el).onclick = () => safetyModal(() => pageLowStock(el));
}
function safetyModal(after) {
  const vals = new Map(S.products.map((p) => [p.id, p.safety_stock]));
  let qy = '';
  modal({
    title: '안전 재고 설정', wide: true,
    body: `<p class="muted" style="margin:0 0 10px;font-size:13px">재고가 안전 재고보다 적어지면 재고 부족 알림 목록에 표시됩니다. 0이면 알림을 받지 않습니다.</p>
      <div style="display:flex;gap:8px"><div class="search-box" style="flex:1">${icon('search')}<input class="input" id="sf-q" placeholder="제품 검색"></div>
      <input class="input" type="number" min="0" id="sf-all" placeholder="일괄 값" style="width:110px"><button class="btn" id="sf-apply">검색 결과에 적용</button></div>
      <div class="pick-list" id="sf-list"></div>`,
    foot: '<button class="btn" data-close>취소</button><button class="btn btn-primary" id="sf-save">저장</button>',
    onMount: (m, close) => {
      const filtered = () => S.products.filter((p) => matchProduct(p, qy));
      const draw = () => {
        $('#sf-list', m).innerHTML = filtered().map((p) => `<div class="pick-row" style="cursor:default"><div class="grow">${esc(p.name)}<div class="muted fs-xs">${esc(p.sku)} · 현재 ${fmtNum(p.total)}</div></div>
          <input class="input" type="number" min="0" style="width:100px;text-align:right" data-sf="${p.id}" value="${vals.get(p.id) || ''}" placeholder="0"></div>`).join('') || '<div class="empty">결과 없음</div>';
      };
      draw();
      $('#sf-q', m).oninput = (e) => { qy = e.target.value.trim().toLowerCase(); draw(); };
      $('#sf-list', m).oninput = (e) => { const id = +e.target.dataset.sf; if (id) vals.set(id, Math.max(0, Math.trunc(+e.target.value || 0))); };
      $('#sf-apply', m).onclick = () => { const v = Math.max(0, Math.trunc(+$('#sf-all', m).value || 0)); filtered().forEach((p) => vals.set(p.id, v)); draw(); };
      $('#sf-save', m).onclick = async () => {
        const items = S.products.filter((p) => vals.get(p.id) !== p.safety_stock).map((p) => ({ id: p.id, safety_stock: vals.get(p.id) || 0 }));
        try { if (items.length) await tapi('POST', '/products/safety', { items }); await refreshProducts(); close(); toast(`${items.length}개 제품의 안전 재고를 저장했습니다.`); after && after(); } catch (e) { errToast(e); }
      };
    },
  });
}

// ---------------- 과거 수량 조회 (날짜 이동) ----------------
async function pagePast(el) {
  const F = (S.pastF2 ||= { date: dateInput(new Date(Date.now() - 864e5)), loc: '', q: '', inStock: true });
  el.innerHTML = `${pageHead('과거 수량 조회', '분석', `<button class="btn" id="ps-export">${icon('export')} 엑셀 내보내기</button>`)}
    <div class="toolbar"><div class="date-nav"><button class="btn btn-icon" id="ps-prev" aria-label="이전 날">${icon('left')}</button><input class="input" type="date" id="ps-date" aria-label="날짜" value="${F.date}" max="${dateInput(new Date())}"><button class="btn btn-icon" id="ps-next" aria-label="다음 날" style="transform:scaleX(-1)">${icon('left')}</button></div>
      <select class="input" id="ps-loc" aria-label="위치" style="width:160px"><option value="">모든 위치</option>${S.locations.map((l) => `<option value="${l.id}" ${+F.loc === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <div class="search-box" style="width:260px">${icon('search')}<input class="input" id="ps-q" placeholder="이름, 바코드, 속성 검색" value="${esc(F.q)}"></div>
      <label class="check-label"><input type="checkbox" class="check" id="ps-stock" ${F.inStock ? 'checked' : ''}> 재고 보유</label><span class="muted" id="ps-sum"></span></div>
    <p class="muted" style="margin:-4px 0 12px;font-size:13px">${esc(F.date)} 하루가 끝난 시점(23:59)의 수량입니다.</p>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>제품명</th><th>SKU</th><th class="num split">${F.loc ? esc(locName(F.loc)) : '총 수량'}</th>
      ${F.loc ? '' : S.locations.map((l) => `<th class="num">${esc(l.name)}</th>`).join('')}</tr></thead><tbody id="ps-body"><tr><td colspan="9"><div class="empty">불러오는 중…</div></td></tr></tbody></table></div>`;
  const shift = (d) => { const t = new Date(F.date + 'T12:00:00'); t.setDate(t.getDate() + d); if (t <= new Date()) { F.date = dateInput(t); pagePast(el); } };
  $('#ps-prev', el).onclick = () => shift(-1);
  $('#ps-next', el).onclick = () => shift(1);
  $('#ps-date', el).onchange = (e) => { if (e.target.value) { F.date = e.target.value; pagePast(el); } };
  $('#ps-loc', el).onchange = (e) => { F.loc = e.target.value; pagePast(el); };
  let rows;
  try { rows = await tapi('GET', `/reports/past?date=${new Date(F.date + 'T23:59:59.999').toISOString()}`); } catch (e) { return errToast(e); }
  const tot = (r) => (F.loc ? r.stock[F.loc] || 0 : Object.values(r.stock).reduce((a, b) => a + b, 0));
  const filtered = () => { const qy = F.q.trim().toLowerCase(); return rows.filter((r) => matchProduct({ ...(S.products.find((p) => p.id === r.id) || {}), ...r }, qy) && (!F.inStock || tot(r) > 0)); };
  const draw = () => {
    const list = filtered();
    $('#ps-sum', el).textContent = `${fmtNum(list.length)}개 품목 · 총 ${fmtNum(list.reduce((a, r) => a + tot(r), 0))}개`;
    $('#ps-body', el).innerHTML = list.map((r) => `<tr><td class="name-cell">${esc(r.name)}</td><td>${esc(r.sku)}</td><td class="num split qty-strong">${fmtNum(tot(r))}</td>
      ${F.loc ? '' : S.locations.map((l) => `<td class="num">${fmtNum(r.stock[l.id] || 0)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="9"><div class="empty">해당 날짜에 재고가 있는 제품이 없습니다.</div></td></tr>';
  };
  draw();
  $('#ps-q', el).oninput = debounce((e) => { F.q = e.target.value; draw(); }, 120);
  $('#ps-stock', el).onchange = (e) => { F.inStock = e.target.checked; draw(); };
  $('#ps-export', el).onclick = () => exportSheet(`과거수량_${F.date}`, filtered().map((r) => ({ 제품명: r.name, SKU: r.sku, 바코드: r.barcode, 총수량: tot(r),
    ...(F.loc ? {} : Object.fromEntries(S.locations.map((l) => [l.name, r.stock[l.id] || 0]))) })));
}

// ---------------- 재고 분석 (표) ----------------
async function pageStockAnalysis(el) {
  const now = new Date();
  const F = (S.saF ||= { from: dateInput(new Date(now.getTime() - 29 * 864e5)), to: dateInput(now), locs: [], q: '', sort: { key: 'name', dir: 1 } });
  const COLS = [['current', '현재 재고량'], ['avg', '기간 중 평균 재고량'], ['turnover', '재고 회전율'], ['days_left', '예상 재고 소진일수'],
    ['in', '총 입고량'], ['out', '총 출고량'], ['daily_in', '일 평균 입고량'], ['daily_out', '일 평균 출고량']];
  const locLabel = !F.locs.length ? '모든 위치' : F.locs.length === 1 ? locName(F.locs[0]) : `${locName(F.locs[0])} 외 ${F.locs.length - 1}개`;
  el.innerHTML = `${pageHead('재고 분석', '분석', `<button class="btn" id="sa-export">${icon('export')} 엑셀 내보내기</button>`)}
    <div class="toolbar"><div class="date-nav"><button class="btn btn-icon" id="sa-prev" aria-label="이전 기간">${icon('left')}</button><input class="input" type="date" id="sa-from" aria-label="시작일" value="${F.from}"><span>~</span><input class="input" type="date" id="sa-to" aria-label="종료일" value="${F.to}" max="${dateInput(now)}"><button class="btn btn-icon" id="sa-next" aria-label="다음 기간" style="transform:scaleX(-1)">${icon('left')}</button></div>
      <button class="btn" id="sa-loc">${icon('pin')} ${esc(locLabel)} ${icon('caret', 'caret-sm')}</button>
      <div class="search-box" style="width:260px">${icon('search')}<input class="input" id="sa-q" placeholder="이름, 바코드, 속성 검색" value="${esc(F.q)}"></div></div>
    <div class="table-wrap"><table class="tbl sa-tbl"><thead><tr><th class="sortable split" data-sort="name">제품 정보</th>${COLS.map(([k, l]) => `<th class="num sortable" data-sort="${k}">${l}</th>`).join('')}</tr>
      <tr class="sa-sum" id="sa-sum"></tr></thead><tbody id="sa-body"><tr><td colspan="9"><div class="empty">계산 중…</div></td></tr></tbody></table></div>
    <p class="muted" style="font-size:12px;margin-top:10px">재고 회전율 = 총 출고량 ÷ 기간 중 평균 재고량 · 예상 재고 소진일수 = 현재 재고량 ÷ 일 평균 출고량 · 평균 재고량은 매일 마감 수량의 평균입니다.</p>`;
  const span = Math.round((new Date(F.to) - new Date(F.from)) / 864e5);
  const shift = (dir) => { const f = new Date(F.from + 'T12:00:00'), t = new Date(F.to + 'T12:00:00'); f.setDate(f.getDate() + dir * (span + 1)); t.setDate(t.getDate() + dir * (span + 1));
    if (t > now) return; F.from = dateInput(f); F.to = dateInput(t); pageStockAnalysis(el); };
  $('#sa-prev', el).onclick = () => shift(-1);
  $('#sa-next', el).onclick = () => shift(1);
  $('#sa-from', el).onchange = (e) => { F.from = e.target.value; pageStockAnalysis(el); };
  $('#sa-to', el).onchange = (e) => { F.to = e.target.value; pageStockAnalysis(el); };
  $('#sa-loc', el).onclick = () => modal({
    title: '위치 선택',
    body: S.locations.map((l) => `<label class="pick-row"><input type="checkbox" class="check" data-l="${l.id}" ${F.locs.includes(l.id) ? 'checked' : ''}><div class="grow">${esc(l.name)}</div></label>`).join('')
      + '<p class="muted" style="font-size:12px;margin:10px 0 0">아무것도 선택하지 않으면 모든 위치를 합산합니다.</p>',
    foot: '<button class="btn btn-primary" id="sa-lok">적용</button>',
    onMount: (m, close) => { $('#sa-lok', m).onclick = () => { F.locs = $$('[data-l]', m).filter((c) => c.checked).map((c) => +c.dataset.l); close(); pageStockAnalysis(el); }; },
  });
  let data;
  try { data = await tapi('GET', `/reports/analysis?from=${new Date(F.from + 'T00:00:00').toISOString()}&to=${new Date(F.to + 'T23:59:59.999').toISOString()}&locations=${F.locs.join(',')}`); } catch (e) { return errToast(e); }
  const fmt = (v) => (v === null || v === undefined ? '-' : fmtNum(v));
  const filtered = () => { const qy = F.q.trim().toLowerCase(); const { key, dir } = F.sort;
    return data.rows.filter((r) => matchProduct(r, qy)).sort((a, b) => (key === 'name' ? a.name.localeCompare(b.name, 'ko') : (a[key] ?? -1) - (b[key] ?? -1)) * dir); };
  const draw = () => {
    const list = filtered();
    const sum = (k) => list.reduce((a, r) => a + (r[k] || 0), 0);
    const avgSum = sum('avg'), outSum = sum('out'), dOut = outSum / data.days;
    const agg = { current: sum('current'), avg: Math.round(avgSum * 100) / 100, turnover: avgSum ? Math.round((outSum / avgSum) * 100) / 100 : null,
      days_left: dOut ? Math.round((sum('current') / dOut) * 10) / 10 : null, in: sum('in'), out: outSum, daily_in: Math.round((sum('in') / data.days) * 100) / 100, daily_out: Math.round(dOut * 100) / 100 };
    $('#sa-sum', el).innerHTML = `<th class="split"><span class="muted">합계 · ${data.days}일</span><br>${fmtNum(list.length)}개 품목</th>${COLS.map(([k]) => `<th class="num">${fmt(agg[k])}</th>`).join('')}`;
    $$('[data-sort]', el).forEach((th) => th.classList.toggle('sorted', th.dataset.sort === F.sort.key));
    $('#sa-body', el).innerHTML = list.map((r) => `<tr><td class="name-cell split"><div style="display:flex;gap:10px;align-items:center">${r.image ? `<img class="thumb" src="${esc(r.image)}" alt="">` : list.some((x) => x.image) ? '<div class="thumb"></div>' : ''}
      <div style="min-width:0"><div>${esc(r.name)}</div><div class="muted" style="font-size:12px;overflow:hidden;text-overflow:ellipsis">${esc(productSub(r))}</div></div></div></td>
      ${COLS.map(([k]) => `<td class="num ${k === 'current' ? 'qty-strong' : ''}">${fmt(r[k])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="9"><div class="empty">결과 없음</div></td></tr>';
  };
  draw();
  $('#sa-q', el).oninput = debounce((e) => { F.q = e.target.value; draw(); }, 120);
  $('thead', el).onclick = (e) => { const th = e.target.closest('[data-sort]'); if (!th) return; const k = th.dataset.sort; F.sort = { key: k, dir: F.sort.key === k ? -F.sort.dir : k === 'name' ? 1 : -1 }; draw(); };
  $('#sa-export', el).onclick = () => exportSheet(`재고분석_${F.from}_${F.to}`, filtered().map((r) => ({ 제품명: r.name, SKU: r.sku, ...Object.fromEntries(COLS.map(([k, l]) => [l, r[k] ?? null])) })));
}

// ---------------- 멤버 초대 (이메일 / 링크) ----------------
function inviteModal(after) {
  modal({
    title: '멤버 초대',
    body: `<div class="tabs"><button class="tab active" data-tab="email">이메일로 초대</button><button class="tab" data-tab="link">링크로 초대</button></div>
      <div data-pane="email"><div class="inv-email-row"><textarea class="input" id="inv-emails" rows="3" placeholder="name@company.com, name@company.com, ..."></textarea>
        <div class="inv-side"><select class="input" id="inv-role"><option value="member">멤버</option><option value="manager">관리자</option></select><button class="btn btn-primary" id="inv-send" disabled>초대</button></div></div>
        <p class="muted" style="font-size:12px;margin:10px 0 0">여러 명은 쉼표나 줄바꿈으로 구분하세요. 초대받은 사람이 이 이메일로 가입·로그인하면 팀 선택 화면에서 수락할 수 있습니다. (초대 메일은 발송되지 않으니 직접 알려주세요.)</p></div>
      <div data-pane="link" class="hidden"><p style="margin:0 0 10px;font-size:13px">이 링크를 받은 사람은 로그인(또는 가입) 후 <b>멤버</b> 권한으로 바로 팀에 참여합니다.</p>
        <div id="inv-link-box" class="muted">불러오는 중…</div></div>`,
    onMount: (m, close) => {
      const ta = $('#inv-emails', m), btn = $('#inv-send', m);
      ta.focus();
      ta.oninput = () => { btn.disabled = !ta.value.trim(); };
      btn.onclick = async () => {
        try {
          const r = await tapi('POST', '/members', { emails: ta.value, role: $('#inv-role', m).value });
          close();
          toast(`${r.invited.length}명을 초대했습니다.${r.already.length ? ` (이미 멤버 ${r.already.length}명 제외)` : ''}`);
          after();
        } catch (e) { errToast(e); }
      };
      const linkUrl = (t) => `${location.origin}/#/join/${t}`;
      const drawLink = (t) => {
        $('#inv-link-box', m).innerHTML = t
          ? `<div style="display:flex;gap:8px"><input class="input" id="inv-url" readonly value="${esc(linkUrl(t))}"><button class="btn btn-primary" id="inv-copy">복사</button></div>
             <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-sm" id="inv-reset">새 링크 만들기</button><button class="btn btn-sm btn-danger" id="inv-off">링크 비활성화</button></div>
             <p class="muted" style="font-size:12px;margin:8px 0 0">새 링크를 만들거나 비활성화하면 이전 링크로는 참여할 수 없습니다.</p>`
          : `<button class="btn btn-primary" id="inv-make">초대 링크 만들기</button>`;
        $('#inv-copy', m)?.addEventListener('click', async () => {
          const u = $('#inv-url', m); u.select();
          try { await navigator.clipboard.writeText(u.value); } catch { document.execCommand('copy'); }
          toast('링크를 복사했습니다.');
        });
        $('#inv-make', m)?.addEventListener('click', async () => drawLink((await tapi('GET', '/invite-link?create=1')).token));
        $('#inv-reset', m)?.addEventListener('click', async () => { if (await confirmBox('새 링크를 만들까요? 이전 링크는 더 이상 사용할 수 없습니다.')) drawLink((await tapi('POST', '/invite-link/reset')).token); });
        $('#inv-off', m)?.addEventListener('click', async () => { await tapi('DELETE', '/invite-link'); drawLink(null); toast('링크를 비활성화했습니다.'); });
      };
      let loaded = false;
      $$('.tab', m).forEach((t) => (t.onclick = async () => {
        $$('.tab', m).forEach((x) => x.classList.toggle('active', x === t));
        $$('[data-pane]', m).forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== t.dataset.tab));
        if (t.dataset.tab === 'link' && !loaded) { loaded = true; try { drawLink((await tapi('GET', '/invite-link')).token); } catch (e) { errToast(e); } }
      }));
    },
  });
}
function resetLinkModal(r) {
  const url = `${location.origin}/#/reset/${r.token}`;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  modal({
    title: '비밀번호 재설정 링크',
    body: `<p style="margin:0 0 12px;line-height:1.7"><b>${esc(r.name)}</b>님(${esc(r.email)})에게 카카오톡이나 문자로 이 링크를 보내 주세요.
      링크를 열면 새 비밀번호를 정할 수 있습니다.</p>
      <div class="copy-row"><input class="input" id="rl-url" readonly value="${esc(url)}" aria-label="재설정 링크"><button class="btn btn-primary" id="rl-copy">${icon('copy')} 복사</button></div>
      <p class="muted" style="margin:10px 0 0;font-size:13px;line-height:1.6">${fmtDT(r.expires_at)}까지 한 번만 쓸 수 있습니다. 새 링크를 만들면 이 링크는 쓸 수 없게 됩니다.</p>
      ${local ? '<p class="warn-note">지금 주소가 localhost라서 다른 기기에서는 이 링크가 열리지 않습니다. 보낼 때 localhost 부분을 직원이 접속하는 주소(예: 192.168.0.10:3000)로 바꿔 주세요.</p>' : ''}`,
    foot: '<button class="btn" data-close>닫기</button>',
    onMount: (m) => {
      const inp = $('#rl-url', m);
      inp.onfocus = () => inp.select();
      $('#rl-copy', m).onclick = async () => {
        try { await navigator.clipboard.writeText(inp.value); toast('링크를 복사했습니다.'); }
        catch { inp.focus(); inp.select(); document.execCommand?.('copy') ? toast('링크를 복사했습니다.') : toast('링크를 길게 눌러 복사하세요.'); }
      };
    },
  });
}
async function renderReset(token) {
  view().innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="brand"><div class="brand-logo">${BRAND_MARK}</div>StockBox</div><div class="empty">확인하는 중…</div></div></div>`;
  let info;
  try { info = await api('GET', `/reset/${token}`); } catch (e) {
    $('.auth-card').innerHTML = `<div class="brand"><div class="brand-logo">${BRAND_MARK}</div>StockBox</div><h1>링크를 쓸 수 없습니다</h1>
      <p class="sub">${esc(e.message)}</p><a class="btn btn-primary btn-lg btn-block" href="#/login">로그인 화면으로</a>`;
    return;
  }
  $('.auth-card').outerHTML = `<form class="auth-card" novalidate><div class="brand"><div class="brand-logo">${BRAND_MARK}</div>StockBox</div>
    <h1>새 비밀번호 정하기</h1><p class="sub"><b>${esc(info.name)}</b> (${esc(info.email)}) 계정의 새 비밀번호를 입력하세요.</p>
    <div class="field"><label for="rp-1">새 비밀번호</label><input class="input" id="rp-1" type="password" autocomplete="new-password" placeholder="6자 이상"></div>
    <div class="field"><label for="rp-2">새 비밀번호 확인</label><input class="input" id="rp-2" type="password" autocomplete="new-password"></div>
    <div class="error-msg" role="alert"></div>
    <button class="btn btn-primary btn-lg btn-block">비밀번호 바꾸기</button>
    <div class="auth-foot"><a class="link" href="#/login">로그인 화면으로</a></div></form>`;
  const f = $('form', view());
  $('#rp-1', f).focus();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const a = $('#rp-1', f).value, b = $('#rp-2', f).value;
    const err = a.length < 6 ? '비밀번호는 6자 이상이어야 합니다.' : a !== b ? '두 비밀번호가 다릅니다.' : '';
    if (err) { $('.error-msg', f).textContent = err; return; }
    const btn = $('button.btn-primary', f); btn.disabled = true;
    try {
      await api('POST', `/reset/${token}`, { password: a });
      store.token = null; S.me = null; S.teamId = null; S._loadedTeam = null;
      toast('비밀번호를 바꿨습니다. 새 비밀번호로 로그인하세요.');
      go('/login');
    } catch (er) { $('.error-msg', f).textContent = er.message; btn.disabled = false; }
  };
}
async function renderJoin(token) {
  let info;
  try { info = await api('GET', `/join/${token}`); } catch (e) { toast(e.message, true); localStorage.removeItem('sb_join'); return go('/teams'); }
  localStorage.removeItem('sb_join');
  if (info.member) { toast('이미 참여한 팀입니다.'); return go(`/t/${info.team_id}/${startPage()}`); }
  view().innerHTML = `<div class="auth-wrap"><div class="auth-card"><div class="brand"><div class="brand-logo">${BRAND_MARK}</div>StockBox</div>
    <h1>팀 초대</h1><p class="sub"><b>${esc(info.name)}</b> 팀에 멤버로 참여할까요?</p>
    <button class="btn btn-primary btn-lg btn-block" id="jn-ok">참여하기</button><button class="btn btn-block" style="margin-top:8px" id="jn-no">취소</button></div></div>`;
  $('#jn-ok').onclick = async () => { try { const r = await api('POST', `/join/${token}`); await loadMe(); toast('팀에 참여했습니다.'); go(`/t/${r.team_id}/${startPage()}`); } catch (e) { errToast(e); } };
  $('#jn-no').onclick = () => go('/teams');
}

// ---------------- 키보드: 클릭으로 여는 행을 Tab으로 가고 Enter로 열기 ----------------
const KB_ROWS = '.inv-row, .hist-item, tr.clickable, .pf-photo, .ts-logo:not(.ro), .hist-sort, .team-card[data-team]';
let kbQueued = false;
new MutationObserver(() => {
  if (kbQueued) return;
  kbQueued = true;
  requestAnimationFrame(() => { kbQueued = false; for (const r of document.querySelectorAll(KB_ROWS)) if (!r.hasAttribute('tabindex')) r.tabIndex = 0; });
}).observe(document.body, { childList: true, subtree: true });
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.(KB_ROWS)) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape') {
    if ($('.menu')) closeMenus();
    const app = $('.app.drawer-open'); if (app && !$('.overlay')) { S.closeDrawer ? S.closeDrawer() : app.classList.remove('drawer-open'); $('#burger')?.focus(); }
  }
});

// ---------------- 접근성 보강: 화면이 바뀔 때마다 ----------------
// 1) <label>이 칸과 연결 안 된 곳(같은 .field/.tx-row/.pf-row/.set-row 안)을 for/id로 연결 → 화면 읽기가 이름을 읽고, 이름표를 눌러도 칸으로 감
// 2) 이름이 전혀 없는 칸은 placeholder를 이름으로
// 3) 휴대폰에서 보이는 h1이 없으면 위쪽 바 제목이 제목(h1) 역할
let a11yId = 0;
function a11yPass() {
  for (const lab of document.querySelectorAll('label:not([for])')) {
    if (lab.querySelector('input, select, textarea')) continue;
    const box = lab.closest('.field, .tx-row, .pf-row, .set-row'); if (!box) continue;
    const ctl = box.querySelector('input:not([type=hidden]):not([aria-label]), select:not([aria-label]), textarea:not([aria-label])'); if (!ctl) continue;
    if (!ctl.id) ctl.id = 'f-' + ++a11yId;
    lab.htmlFor = ctl.id;
  }
  for (const c of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
    if (c.getAttribute('aria-label') || c.labels?.length || c.closest('label')) continue;
    const name = c.placeholder || c.title; if (name) c.setAttribute('aria-label', name.replace(/, Enter.*$/, ''));
  }
  const t = document.querySelector('.mobile-top .title');
  if (t) {
    const pageH1 = [...document.querySelectorAll('#page h1')].some((h) => h.offsetParent !== null); // 숨김 h1(홈)도 제목으로 침
    if (isPhone() && !pageH1) { t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '1'); } else { t.removeAttribute('role'); t.removeAttribute('aria-level'); }
  }
}
let a11yQueued = false;
new MutationObserver(() => { if (a11yQueued) return; a11yQueued = true; requestAnimationFrame(() => { a11yQueued = false; a11yPass(); }); })
  .observe(document.body, { childList: true, subtree: true });

// ---------------- 바코드 스캐너 (키보드처럼 입력하는 스캐너) ----------------
// 입력칸 밖에서 아주 빠르게 들어온 글자 + Enter = 스캔. 사람이 치는 속도는 걸러짐. 화면마다 S.scanStack 맨 위의 처리기로 보냄.
const Scanner = { buf: '', last: 0 };
document.addEventListener('keydown', (e) => {
  const a = document.activeElement;
  if (a && a.matches?.('input, textarea, select, [contenteditable="true"]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const now = performance.now();
  if (now - Scanner.last > 60) Scanner.buf = '';
  Scanner.last = now;
  if (e.key === 'Enter') {
    const code = Scanner.buf; Scanner.buf = '';
    if (code.length >= 4) { e.preventDefault(); e.stopPropagation(); onScanned(code.trim()); }
    return;
  }
  if (e.key.length === 1) Scanner.buf += e.key;
}, true);
function onScanned(code) {
  if ($('.overlay:not(.picker-screen)')) return; // 다른 창이 떠 있으면 무시
  const h = S.scanStack[S.scanStack.length - 1] || S.scanPage;
  if (h) return h(code);
  if (!S.teamId || !S.products) return;
  const p = findByCode(code);
  if (p) productDrawer(p.id); else toast(`등록되지 않은 바코드: ${code}`, true);
}

// ---------------- boot ----------------
window.addEventListener('focus', debounce(async () => {
  // 다른 팀원이 변경한 재고를 반영
  if (S.teamId && S._loadedTeam === S.teamId && /\/(inventory|history|lowstock)$/.test(location.hash)) {
    try { await Promise.all([refreshProducts(), refreshLocations()]); if (!$('.overlay')) render(); } catch {}
  }
}, 300));
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
render();
