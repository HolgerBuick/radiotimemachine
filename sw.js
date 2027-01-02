// Mit Version (?v=) aufgerufene Dateien und Daten: sofort aus dem Cache, im Hintergrund erneuert. Seiten: Netz zuerst, bei lahmer
// Verbindung nach 2,5 s aus dem Cache. Offline gespeicherte Aufnahmen liegen in "rtm-saved".
const SHELL = "rtm-shell-v119", DATA = "rtm-data";
const FILES = ["./", "index.html", "hinweise.html", "style.css", "/baukasten/aussehen.js", "/baukasten/stand.js", "/baukasten/menue.js", "/baukasten/drehen.js", "app.js", "dial.js", "player.js", "ui.js", "globe.js", "lib/d3-geo.min.js", "world.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "specials.json", "moments.json", "live.json", "jahre.json", "ereignisse.json"];
self.addEventListener("install", e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("rtm-shell") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const data = /\/data\/|\/(specials|moments|live|world|jahre|ereignisse)\.json$/.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(data ? DATA : SHELL), hit = await c.match(e.request);
    const net = fetch(e.request, {cache: "no-cache"}).then(async r => { if (r.ok) await c.put(e.request, r.clone()); return r; });
    e.waitUntil(net.catch(() => {}));
    if (hit && (data || u.searchParams.has("v"))) return hit;
    const old = async () => hit || caches.match(e.request, {ignoreSearch: true});
    try {
      const r = await Promise.race([net, new Promise(ok => setTimeout(ok, 2500))]); if (r) return r;
      return await old() || await net;
    } catch (x) { const o = await old(); if (o) return o; throw x; }
  })());
});
