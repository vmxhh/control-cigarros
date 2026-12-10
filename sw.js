const CACHE_NAME = "control-cigarros-v5";
const ARCHIVOS_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./css/inicio.css",
  "./js/productos.js",
  "./js/app.js",
  "./js/panel-inicio.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./js/firebase-sync.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ARCHIVOS_CACHE);
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    })
  );
});

self.addEventListener("fetch", function (e) {
  e.respondWith(
    caches.match(e.request).then(function (resp) {
      return resp || fetch(e.request);
    })
  );
});