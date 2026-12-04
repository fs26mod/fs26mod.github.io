/* FS26 MOD - büyük dosyaları belleğe/blob'a bağlamadan doğrudan diske akıtan indirme Service Worker'ı.
   index.html ile AYNI klasöre (sitenin köküne) koy. */
const pending = new Map();   // id -> { name, size, body }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'fsdl') {
    pending.set(d.id, { name: d.name, size: d.size, body: d.blob || d.stream });
    setTimeout(() => pending.delete(d.id), 600000);   // 10 dk sonra temizle
    if (e.ports && e.ports[0]) e.ports[0].postMessage(1);   // onay
  }
  /* d.type === 'ping': yalnızca Service Worker'ı canlı tutar */
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), i = u.pathname.indexOf('/__fsdl/');
  if (i < 0) return;
  const id = u.pathname.slice(i + 8), it = pending.get(id);
  if (!it) { e.respondWith(new Response('Bulunamadı', { status: 404 })); return; }
  // Not: kaydı ilk istekte SİLMİYORUZ. Chrome indirmeyi yeniden başlatır / devam ettirirse aynı adrese tekrar istek gelebilir.
  const base = {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(it.name),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store'
  };
  const range = e.request.headers.get('Range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m && it.body && typeof it.body.slice === 'function') {
    const size = it.size;
    let start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
    let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
    if (start > end || start >= size) {
      e.respondWith(new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } }));
      return;
    }
    e.respondWith(new Response(it.body.slice(start, end + 1), {
      status: 206,
      headers: Object.assign({}, base, { 'Content-Length': String(end - start + 1), 'Content-Range': 'bytes ' + start + '-' + end + '/' + size })
    }));
    return;
  }
  e.respondWith(new Response(it.body, { headers: Object.assign({}, base, { 'Content-Length': String(it.size) }) }));
});
