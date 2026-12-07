// Cache del "app shell" para que la app abra sin internet.
// Los datos (precios, pendientes) los maneja js/supabase-client.js con localStorage;
// esto solo cachea los archivos de la aplicacion.
var CACHE = "tienda-shell-v1";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./js/config.js",
  "./js/supabase-client.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL) }).then(function () { return self.skipWaiting() })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE }).map(function (k) { return caches.delete(k) }));
    }).then(function () { return self.clients.claim() })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  // Nunca cachear llamadas a Supabase: esas deben ir siempre a la red (o fallar y usar localStorage).
  if (url.hostname.indexOf("supabase.co") > -1) return;
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(e.request).then(function (cached) {
      var network = fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy) });
        }
        return res;
      }).catch(function () { return cached });
      return cached || network;
    })
  );
});
