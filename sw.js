// App: Netz zuerst (immer aktuell), offline aus dem Cache. Jahresdaten: sofort aus dem Cache, im Hintergrund erneuert. Audio liegt separat in "rtm-audio".
const SHELL = "rtm-shell-v62", DATA = "rtm-data";
const FILES = ["./", "index.html", "hinweise.html", "style.css", "app.js", "globe.js", "lib/d3-geo.min.js", "world.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "specials.json", "moments.json", "live.json"];
self.addEventListener("install", e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("rtm-shell") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/data/")) {
    e.respondWith(caches.open(DATA).then(async c => {
      const hit = await c.match(e.request), net = fetch(e.request, {cache: "no-cache"}).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net;
    }));
    return;
  }
  e.respondWith(fetch(e.request, {cache: "no-cache"}).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); } return r; }).catch(async () => (await caches.match(e.request)) || caches.match(e.request, {ignoreSearch: true})));
});
