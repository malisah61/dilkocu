/*
 * Dil Koçu — servis çalışanı (çevrimdışı kullanım)
 * Önce ağ, olmazsa önbellek: güncellemeler hemen gelir, internet yokken uygulama yine açılır.
 * Yeni sürümde CACHE adını değiştir.
 */
var CACHE = 'dilkocu-v0.1.0';
var ASSETS = [
  './',
  'index.html',
  'css/style.css',
  'js/text.js',
  'js/fsrs.js',
  'js/store.js',
  'js/speech.js',
  'js/app.js',
  'data/en.js',
  'data/en-sozluk.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined);
        });
      })
  );
});
