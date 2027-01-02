const CACHE_NAME = 'sunopulse-pro-pwa-v9.4';
const CORE_ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

function getIndexUrl() {
  return new URL('./index.html', self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((rel) => {
          const abs = new URL(rel, self.registration.scope).href;
          return fetch(abs, { cache: 'no-cache' })
            .then((res) => (res && res.ok ? cache.put(abs, res.clone()) : null))
            .catch(() => null);
        })
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Không cache API proxy stream/download
  if (url.pathname.startsWith('/api/')) return;

  // Điều hướng trang: vá 500 Invalid Location & ERR_CONNECTION_REFUSED trên Android 127.0.0.1
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (!res || res.status >= 400) {
            return caches.match(getIndexUrl()).then((cached) => cached || res);
          }
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(getIndexUrl(), copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(getIndexUrl()))
    );
    return;
  }

  // Tài nguyên tĩnh cùng nguồn (Cache-first, tự cập nhật nếu chưa có)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => caches.match(getIndexUrl()));
      })
    );
  }
});
