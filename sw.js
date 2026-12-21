/* Jogo dos carros coloridos — service worker (instalável/PWA).
   Cacheia só o app shell da própria origem. O placar ao vivo
   (MQTT/WebSockets e bibliotecas via CDN) passa direto, sem cache,
   para não quebrar a sincronização em tempo real. */
var CACHE = "carros-coloridos-v1";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  // Só a própria origem: MQTT, CDNs e fontes passam direto.
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;

  var isPage = event.request.mode === "navigate" ||
    url.pathname.endsWith("/") || url.pathname.endsWith("index.html");

  if (isPage) {
    // HTML network-first: atualização chega na hora; offline abre a última cópia.
    event.respondWith(
      fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return response;
      }).catch(function () {
        return caches.match("./index.html");
      })
    );
  } else {
    // Ícones e manifest: cache-first.
    event.respondWith(
      caches.match(event.request).then(function (cached) {
        return cached || fetch(event.request).then(function (response) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
          return response;
        });
      })
    );
  }
});
