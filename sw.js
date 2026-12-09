const CACHE_NAME = 'ciframaster-v115';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/base.css',
  '/css/home.css',
  '/css/settings.css',
  '/css/tuner.css',
  '/css/home-sections.css',
  '/css/reader.css',
  '/css/modals.css',
  '/js/state.js',
  '/js/chords.js',
  '/js/storage-drive.js',
  '/js/home.js',
  '/js/reader.js',
  '/js/chord-modal-and-direct-edit.js',
  '/js/editor-playlists.js',
  '/js/online-search.js',
  '/js/tuner.js',
  '/js/settings.js',
  '/js/home-search.js',
  '/js/app.js',
  '/launchericon-192x192.png',
  '/launchericon-512x512.png',
  '/icon-maskable-192x192.png',
  '/icon-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((resp) => {
              if (resp && resp.ok) return cache.put(url, resp);
            })
            .catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Never intercept API calls, repertorio.json, or external domains
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/repertorio.json'
  ) {
    return;
  }

  // Network-first with 3s timeout, guaranteed offline fallback to cached app shell
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const networkResp = await fetch(event.request, { signal: controller.signal });
        clearTimeout(timer);
        if (networkResp && networkResp.ok) {
          cache.put(event.request, networkResp.clone());
          if (event.request.mode === 'navigate') {
            cache.put('/index.html', networkResp.clone());
          }
        }
        return networkResp;
      } catch (err) {
        const cached = await cache.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const fallback = (await cache.match('/index.html')) || (await cache.match('/'));
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })()
  );
});
