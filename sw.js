/* Temanii — service worker: menyimpan tampilan aplikasi klien agar cepat dibuka. Data API tidak pernah disimpan. */
var CACHE = 'temanii-v1.1.0';
var SHELL = [
  'klien.html', 'manifest.webmanifest', 'assets/css/app.css', 'assets/js/config.js', 'assets/js/core.js', 'assets/js/klien.js',
  'assets/vendor/qrcode.js', 'assets/img/icon.svg', 'assets/img/icon-192.png',
  'assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // jaringan dulu (agar pembaruan cepat sampai), cadangan dari cache saat offline
  e.respondWith(fetch(e.request).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return res;
  }).catch(function () { return caches.match(e.request); }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (list) {
    for (var i = 0; i < list.length; i++) if ('focus' in list[i]) return list[i].focus();
    return self.clients.openWindow('klien.html');
  }));
});
