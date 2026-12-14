const CACHE_NAME = 'roue-musicale-v1';
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/wheel.css",
  "./js/jquery.min.js",
  "./js/jquery-ui.min.js",
  "./js/jquery.ui.touch-punch.min.js",
  "./js/data.js",
  "./js/wheel.js",
  "./js/app.js",
  "./img/musicapp-favicon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./img/keys/0.svg",
  "./img/keys/1b.svg",
  "./img/keys/1s.svg",
  "./img/keys/2b.svg",
  "./img/keys/2s.svg",
  "./img/keys/3b.svg",
  "./img/keys/3s.svg",
  "./img/keys/4b.svg",
  "./img/keys/4s.svg",
  "./img/keys/5b.svg",
  "./img/keys/5s.svg",
  "./img/keys/6b.svg",
  "./img/keys/6s.svg",
  "./img/keys/7b.svg",
  "./img/keys/7s.svg"
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('roue-musicale-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Ne pas intercepter les requêtes externes (par exemple Google Fonts).
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (request.method === 'GET') {
    // Réseau en priorité pour récupérer les mises à jour ; cache en secours hors ligne.
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request))
    );
  }
});
