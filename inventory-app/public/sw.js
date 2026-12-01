// 네트워크 우선, 오프라인일 때 앱 화면(셸)만 캐시에서 제공. API는 캐시하지 않음.
const CACHE = 'stockbox-v9';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/xlsx.js', '/icon.svg', '/manifest.webmanifest', '/fonts/SUIT-Variable.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/index.html'))));
});
