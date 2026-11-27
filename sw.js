self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  // Permite que las peticiones de red (noticias, clima, streaming) funcionen normalmente
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
