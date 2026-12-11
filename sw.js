// service worker: เก็บเกมไว้เล่นแบบไม่มีเน็ต และให้ได้เวอร์ชันใหม่เสมอเมื่อมีเน็ต
const CACHE = 'guardian-v44', SOUNDS = 'guardian-sounds';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== SOUNDS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('version.json')) { e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } }))); return; }
  if (u.pathname.includes('/sounds/')) {
    e.respondWith(caches.open(SOUNDS).then(async c => {
      const key = u.origin + u.pathname, hit = await c.match(key);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.status === 200) c.put(key, r.clone()); else if (r.status === 206) fetch(key).then(f => { if (f.status === 200) c.put(key, f); }).catch(() => { });
      return r;
    }).catch(() => fetch(req)));
    return;
  }
  // หน้าเกม: ใช้เน็ตก่อน (เช็กกับเซิร์ฟเวอร์ทุกครั้ง) ไม่มีเน็ตใช้ของที่เก็บไว้
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? 'index.html' : req, cp)); } return r; })
    .catch(() => caches.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
