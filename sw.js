// service worker: เก็บเกมไว้เล่นแบบไม่มีเน็ต และให้ได้เวอร์ชันใหม่เสมอเมื่อมีเน็ต
const CACHE = 'guardian-v104', SOUNDS = 'guardian-sounds';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== SOUNDS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
// โทรศัพท์บางรุ่น (โดยเฉพาะ iPhone) ขอไฟล์เพลงเป็นช่วง ๆ ต้องตอบเป็นช่วงด้วย ไม่อย่างนั้นเพลงจะไม่เล่น
async function ranged(resp, req) {
  const range = req.headers.get('range'); if (!range || resp.status !== 200) return resp;
  const buf = await resp.arrayBuffer(), n = buf.byteLength, m = /bytes=(\d*)-(\d*)/.exec(range);
  let s = m && m[1] !== '' ? +m[1] : 0, e = m && m[2] !== '' ? +m[2] : n - 1;
  if (m && m[1] === '' && m[2] !== '') { s = Math.max(0, n - +m[2]); e = n - 1; }
  e = Math.min(e, n - 1); if (s > e) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
  return new Response(buf.slice(s, e + 1), { status: 206, headers: { 'Content-Type': resp.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${s}-${e}/${n}`, 'Content-Length': String(e - s + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('version.json')) { e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } }))); return; }
  if (u.pathname.includes('/sounds/') && u.searchParams.has('nosw')) return; // เกมขอโหลดตรงจากเน็ต
  if (u.pathname.includes('/sounds/')) {
    e.respondWith(caches.open(SOUNDS).then(async c => {
      const key = u.origin + u.pathname, hit = await c.match(key);
      if (hit) return ranged(hit, req);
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
