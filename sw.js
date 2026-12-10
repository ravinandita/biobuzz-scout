// Offline cache. Bump CACHE_NAME any time you publish an update so devices
// pick up the new files instead of an old cached copy.
const CACHE_NAME = 'biobuzz-scout-v13';
const PRECACHE_URLS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/utils.js',
  'js/db.js',
  'js/state.js',
  'js/model.js',
  'js/scoring.js',
  'js/qr.js',
  'js/transfer.js',
  'js/seed.js',
  'js/ui-setup.js',
  'js/ui-match.js',
  'js/ui-pit.js',
  'js/ui-sync.js',
  'js/ui-dashboard.js',
  'js/app.js',
  'vendor/qrcode.js',
  'vendor/jsQR.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) => fetch(url, { cache: 'reload' }).then((resp) => cache.put(url, resp)))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match('index.html'));
    })
  );
});
