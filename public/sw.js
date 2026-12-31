// רשת קודם, ואם אין חיבור – מהמטמון. כך עדכונים מגיעים מיד והיומן עובד גם בלי אינטרנט.
const CACHE = 'baby-diary-v2';
const FILES = ['/', '/style.css', '/app.js', '/icons/icon.svg', '/icons/icon-180.png', '/icons/icon-512.png',
  '/fonts/playpen-hebrew.woff2', '/fonts/assistant-hebrew.woff2', '/fonts/assistant-latin.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('baby-diary-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok) e.waitUntil(cache.put(page ? '/' : e.request, r.clone()));
      return r;
    } catch {
      return (await cache.match(page ? '/' : e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
