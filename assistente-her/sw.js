/* Assistente HER: guarda a própria app para abrir sem internet. Nunca guarda chamadas à API. */
var CACHE = "assistente-her-v27";
var FILES = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      /* apaga só as caches antigas DESTA app; as das outras apps do mesmo endereço ficam */
      return Promise.all(keys.filter(function (k) { return k.indexOf("assistente-her-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  /* scripts do Firebase (ligação em tempo real): guardados para a app abrir também sem internet */
  if (url.hostname === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0) {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (m) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()).catch(function () {}); return res; });
        if (m) { net.catch(function () {}); return m; }
        return net;
      });
    }).catch(function () { return fetch(req); }));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (c) {
        return c.match(req).then(function (m) {
          if (m) return m;
          if (req.mode === "navigate") return c.match("index.html");
          return Response.error();
        });
      });
    })
  );
});
