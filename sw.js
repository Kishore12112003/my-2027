// Keeps My 2027 working offline. The page itself is fetched fresh when online,
// so updates arrive on the next open; everything else is served from the cache.
const V = 'my2027-v2';
const FONTS = 'my2027-fonts';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('my2027-v') && k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Only keep good answers: an error page must never be saved and replayed offline.
// Font files come back "opaque" (cross-site, no-cors), so those are allowed too.
const keep = (cache, req, res) => {
  if (res.ok || (res.type === 'opaque' && cache === FONTS)) {
    const copy = res.clone();
    caches.open(cache).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
      // Network first for the page, cached copy when offline.
      e.respondWith(
        fetch(req).then(res => keep(V, req, res))
          .catch(() => caches.match(req).then(m => m || caches.match('./index.html')))
      );
      return;
    }
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => keep(V, req, res))));
    return;
  }

  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => keep(FONTS, req, res))));
  }
});
