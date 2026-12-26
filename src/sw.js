/* Keeps the app itself on the device, so it opens without a connection. The forecast is kept by the page. */
const FILES = __FILES__, CACHE = 'skycast-__VERSION__';

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((all) => Promise.all(all.filter((k) => k.startsWith('skycast-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname === '/here') return;
  // The page comes from the network when there is one, so a new version is seen at once.
  if (request.mode === 'navigate') return e.respondWith(fetch(request).catch(() => caches.match('/')));
  e.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit ?? fetch(request)));
});
