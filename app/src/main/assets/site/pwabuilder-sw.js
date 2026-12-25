// Offline Android bundle: this service worker never loads remote scripts or network caches.
self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  event.respondWith(fetch(event.request).catch(function () {
    return new Response('', { status: 504, statusText: 'Offline' });
  }));
});
