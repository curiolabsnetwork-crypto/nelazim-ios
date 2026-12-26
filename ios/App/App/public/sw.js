const S = "nelazim-v17";
const DOSYALAR = ["./", "index.html", "app.js", "urunler.js", "puanlama.js", "mendebur-crm.js", "mendebur-uzak.js", "mendebur-olcum.js", "rehber.css", "font/baloo2.woff2", "font/elyazi.woff2", "manifest.webmanifest", "icon-192.png", "icon.svg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(S).then((c) => c.addAll(DOSYALAR))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== S).map((x) => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.includes("googleapis.com")) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && (u.origin === location.origin || u.hostname.includes("gstatic.com") || u.hostname.includes("fonts."))) {
      const c = r.clone(); caches.open(S).then((x) => x.put(e.request, c));
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
