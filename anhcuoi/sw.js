// Service Worker riêng của app Ảnh Cưới — chỉ xử lý request trong /anhcuoi/ và cache có tiền tố "anh-cuoi-"
const CACHE = 'anh-cuoi-1.1.3';
const SHELL = ['./', 'index.html', 'drive-scan.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const SCOPE = self.registration.scope;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(new Request(u, { cache: 'reload' })).then(r => r.ok && c.put(u, r)).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('anh-cuoi-') && k !== CACHE && !k.startsWith('anh-cuoi-lib-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const url = new URL(req.url);
  // Bộ dò khuôn mặt (~7MB, không đổi): lấy từ cache trước, đỡ tải lại
  if (url.pathname.includes('/lib/')) {
    const LIB = 'anh-cuoi-lib-1';
    e.respondWith(caches.open(LIB).then(c => c.match(req).then(r => r || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  // Còn lại: lấy bản mới nhất từ mạng, mất mạng thì dùng bản đã lưu
  e.respondWith(fetch(new Request(req, { cache: 'no-cache' })).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
