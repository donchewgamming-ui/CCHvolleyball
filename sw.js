// Version comes from the registration URL (sw.js?v=...), set in index.html (APP_VERSION).
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = 'vb-checkin-' + VERSION;
const FILES = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', e => {
  // fetch fresh copies (skip the browser's HTTP cache) for the offline fallback
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' }).then(r => r.ok && c.put(f, r)).catch(() => {})))));
  self.skipWaiting();                 // activate the new version straight away
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys(); // delete caches from older versions
    await Promise.all(keys.filter(k => k.startsWith('vb-checkin-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// App files: always ask the server first ("no-cache" = revalidate, so GitHub's
// 10-minute browser cache never hides an update). Cache is only used offline.
// Supabase / other sites are never touched, so personal data is not cached.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) { const c = await caches.open(CACHE); c.put(e.request, res.clone()); }
      return res;
    } catch {
      return (await caches.match(e.request, { ignoreSearch: true })) || caches.match('./index.html');
    }
  })());
});
