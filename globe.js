// ---------- Weltempfänger: Erdkugel mit dem Daumen drehen, Sender rund um das Fadenkreuz kommen auf die Skala ----------
// Datenquelle: radio-browser.info (freies Verzeichnis mit Geo-Suche). Karte: Natural Earth 1:110m (world.json), gezeichnet mit d3-geo.
// Bedienung: ein Finger dreht, zwei Finger (oder Mausrad) zoomen und kippen (wie in allen Apps: /baukasten/drehen.js), Antippen stellt den Sender an der Stelle ein.
// Skalenwalze: vorne die 40 nächsten Sender am Fadenkreuz, dahinter (umklappen) die Favoriten, je 40 pro Seite.
const GLOBE = (() => {
  const $g = id => document.getElementById(id);
  const cv = $g("globe"), g = cv.getContext("2d"), info = $g("gInfo");
  const PAGE = 40, SERVERS = ["https://de1.api.radio-browser.info", "https://fi1.api.radio-browser.info"];
  let lon0 = 10, lat0 = 50, zoom = 1, kipp = 0, vx = 0, vy = 0, raf = 0, world = null, active = false, settleT = 0, onList = () => {}, hot = null, glow = 0;
  let retryMs = 0, home = null, flyT = 0, fly = 0, flying = false, aimId = null, pool = [], poolAt = null, poolR = 350, page = [], fpage = 0, sorted = [], seen = [], pick = null, wantPick = null, favs = [];
  const ptr = new Map(); let gest = null;
  const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } }, SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  { const p = LS("rtm-globe", null); if (p) { lon0 = p[0]; lat0 = p[1]; } }
  seen = LS("rtm-globe-dots", []).slice(-2000);
  favs = LS("rtm-favs", null);
  if (!favs) { favs = []; for (const p of LS("rtm-presets", []) || []) if (p && !favs.some(f => f.uuid === p.uuid)) favs.push(p); SS("rtm-favs", favs); }   // alte Stationstasten nur einmal übernehmen,
  try { localStorage.removeItem("rtm-presets"); } catch {}   // sonst kämen gelöschte Favoriten bei jedem Start zurück
  const km = (a, b) => 6371 * d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]);
  const proj = d3.geoOrthographic().clipAngle(90).precision(.25), path = d3.geoPath(proj, g), grat = d3.geoGraticule10(), sphere = {type: "Sphere"};
  // Sonnenstand jetzt: Tag- und Nachtseite der Erde
  const sun = () => { const n = new Date(), doy = (n - Date.UTC(n.getUTCFullYear(), 0, 0)) / 864e5, dec = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)), h = n.getUTCHours() + n.getUTCMinutes() / 60; return [((180 - h * 15) + 540) % 360 - 180, dec]; };
  function size() { const w = cv.clientWidth || 220, S = Math.round(w * Math.min(2, devicePixelRatio || 1)); if (cv.width !== S) cv.width = cv.height = S; return S; }
  function draw() {
    if (!active) return;
    const S = size(), R = S * .46 * zoom, c = S / 2;
    proj.translate([c, c]).scale(R).rotate([-lon0, -lat0, kipp]);
    g.clearRect(0, 0, S, S);
    // Atmosphäre
    let gr = g.createRadialGradient(c, c, R * .96, c, c, R * 1.09); gr.addColorStop(0, "#7fd4ffaa"); gr.addColorStop(1, "#7fd4ff00");
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, R * 1.09, 0, 7); g.fill();
    // Meer
    gr = g.createRadialGradient(c - R * .35, c - R * .4, R * .1, c, c, R); gr.addColorStop(0, "#3d8fd0"); gr.addColorStop(.7, "#1b5c9c"); gr.addColorStop(1, "#0d3566");
    g.fillStyle = gr; g.beginPath(); path(sphere); g.fill();
    g.save(); g.beginPath(); path(sphere); g.clip();
    g.strokeStyle = "#ffffff1c"; g.lineWidth = S / 500; g.beginPath(); path(grat); g.stroke();
    if (world) {
      g.fillStyle = "#86b06a"; g.beginPath(); path(world.land); g.fill();
      g.strokeStyle = "#3f6b35"; g.lineWidth = S / 420; g.stroke();
      if (zoom > 1.6) { g.strokeStyle = "#2f4f2a88"; g.lineWidth = S / 700; g.beginPath(); path(world.borders); g.stroke(); }
    }
    // Nacht: weicher Dämmerungsrand
    const [sl, sd] = sun(), anti = [sl + 180, -sd];
    for (const [r, a] of [[96, .10], [93, .10], [90, .12], [86, .14]]) { g.fillStyle = `rgba(4,10,30,${a})`; g.beginPath(); path(d3.geoCircle().center(anti).radius(r)()); g.fill(); }
    // Lichter: gesehene Sender
    const dp = S / 260, ctr = [lon0, lat0];
    g.fillStyle = "#ffd27a55"; for (const [la, lo] of seen) { if (d3.geoDistance([lo, la], ctr) > 1.5) continue; const p = proj([lo, la]); g.fillRect(p[0] - dp * .5, p[1] - dp * .5, dp, dp); }
    const inPage = new Set(page.map(s => s.uuid)), fav = new Set(favs.map(s => s.uuid)); let labels = 0;
    for (const s of fpage ? pool.concat(favs.filter(f => !pool.some(p => p.uuid === f.uuid))) : pool) {
      if (d3.geoDistance([s.lon, s.lat], ctr) > 1.54) continue; const [x, y] = proj([s.lon, s.lat]); if (x < -9 || y < -9 || x > S + 9 || y > S + 9) continue;
      const on = hot === s.uuid, pg = inPage.has(s.uuid), r = (on ? 4.5 : pg ? 2.4 : 1.4) * dp * Math.min(1.7, Math.sqrt(zoom));
      g.fillStyle = on ? "#ff5a3a" : fav.has(s.uuid) ? "#fff" : pg ? "#ffcf5a" : "#ffcf5a77"; g.shadowColor = on ? "#ff5a3a" : "#ffb347"; g.shadowBlur = on ? 14 : pg ? 6 : 0;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0;
      if (on || (zoom > 2.5 && pg && labels < 14 && ++labels)) { g.font = `${on ? 700 : 500} ${Math.round(S / 27)}px system-ui,sans-serif`; g.fillStyle = on ? "#fff" : "#fff4d8"; g.shadowColor = "#000"; g.shadowBlur = 4; g.fillText(s.name.slice(0, on ? 24 : 16), x + r + 3, y + 4); g.shadowBlur = 0; }
    }
    g.restore();
    // Glanzlicht und Kugelschatten
    gr = g.createRadialGradient(c - R * .45, c - R * .5, 0, c - R * .45, c - R * .5, R * 1.1); gr.addColorStop(0, "#ffffff40"); gr.addColorStop(.5, "#ffffff00"); gr.addColorStop(1, "#00000055");
    g.fillStyle = gr; g.beginPath(); path(sphere); g.fill();
    if (glow > .01) { g.fillStyle = `rgba(170,230,255,${glow * .5})`; g.beginPath(); path(sphere); g.fill(); }
    // Fadenkreuz: Kreis um die Sender auf der Skala
    const far = page.length ? Math.max(...page.map(s => s.dist || 0)) : 300, rr = Math.max(S * .03, Math.min(S * .45, R * Math.sin(Math.min(far, 5000) / 6371)));
    g.strokeStyle = "#ff5a3acc"; g.lineWidth = Math.max(1.2, S / 240); g.setLineDash([S / 80, S / 110]); g.beginPath(); g.arc(c, c, rr, 0, 7); g.stroke(); g.setLineDash([]);
    const k = S * .035; g.beginPath(); g.moveTo(c - k, c); g.lineTo(c + k, c); g.moveTo(c, c - k); g.lineTo(c, c + k); g.stroke();
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function frame() {
    raf = 0;
    if (!ptr.size && (Math.abs(vx) > .01 || Math.abs(vy) > .01)) { dreh(vx, vy); vx *= hbDrehen.NACHLAUF; vy *= hbDrehen.NACHLAUF; schedule(); kick(); }
    lon0 = ((lon0 + 540) % 360) - 180; draw();
  }
  const schedule = () => { clearTimeout(settleT); settleT = setTimeout(query, 550); };
  // rechts, unten: um wie viel Grad die Erde dem Finger folgt, roll: Kippen im Bogenmaß. Frei, auch über die Pole
  function dreh(rechts, unten, roll = 0) { ({lon: lon0, lat: lat0, kipp} = hbDrehen.kugel({lon: lon0, lat: lat0, kipp}, rechts * Math.PI / 180, unten * Math.PI / 180, roll)); }
  // Gesten: ein Finger dreht, zwei Finger zoomen und kippen
  const degPerPx = () => 180 / Math.PI / (cv.clientWidth * .46 * zoom) * .9;
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, {x: e.clientX, y: e.clientY}); vx = vy = 0; clearTimeout(flyT);
    if (flying) { fly++; flying = false; wantPick = null; schedule(); }   // der Finger hat Vorrang vor der laufenden Drehung
    gest = ptr.size === 1 ? {kind: "spin", t: performance.now(), moved: 0} : {kind: "pinch", d: dist2(), z: zoom, moved: 99, twist: hbDrehen.verdreht()};
    if (gest.kind === "pinch") gest.twist(...two());
    e.preventDefault();
  });
  const two = () => [...ptr.values()].slice(0, 2);
  const dist2 = () => { const [a, b] = two(); return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  cv.addEventListener("pointermove", e => {
    const p = ptr.get(e.pointerId); if (!p || !gest) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (gest.kind === "pinch" && ptr.size >= 2) { zoom = Math.max(1, Math.min(10, gest.z * dist2() / gest.d)); const w = gest.twist(...two()); if (w) dreh(0, 0, w); kick(); return; }
    if (gest.kind !== "spin") return;
    gest.moved += Math.abs(dx) + Math.abs(dy); const k = degPerPx(), now = performance.now(), dt = Math.max(8, now - gest.t); gest.t = now;
    if (fpage && gest.moved > 6) { fpage = 0; publish(); } dreh(dx * k, dy * k); vx = dx * k * 16 / dt; vy = dy * k * 16 / dt; schedule(); kick();
  });
  const up = e => {
    if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId);
    if (!gest) return; const gs = gest;
    if (ptr.size) { gest = {kind: "none"}; return; }   // nach dem Zoomen: zweiter Finger hebt ab – nicht drehen
    gest = null;
    if (gs.kind === "spin" && performance.now() - gs.t > 80) vx = vy = 0;
    if (gs.kind === "spin" && gs.moved < 6) { vx = vy = 0; tapAt(e.clientX, e.clientY); }
    kick();
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.max(1, Math.min(10, zoom * Math.exp(-e.deltaY / 400))); kick(); }, {passive: false});
  cv.addEventListener("dblclick", () => { zoom = zoom > 1.5 ? 1 : 3; kick(); });
  function tapAt(x, y) {
    const r = cv.getBoundingClientRect(), S = cv.width, ll = proj.invert([(x - r.left) / r.width * S, (y - r.top) / r.height * S]); if (!ll || !pool.length) return;
    const p = {lon: ll[0], lat: ll[1]}; if (d3.geoDistance(ll, [lon0, lat0]) > 1.57) return;
    const best = pool.reduce((b, s) => { const d = km(s, p); return d < b[0] ? [d, s] : b; }, [1e9, null]);
    if (best[1] && best[0] < 2500 / zoom) go(best[1]);
  }
  // sanft zu einem Ort drehen
  function flyTo(lon, lat, z, then) {
    const ip = d3.geoInterpolate([lon0, lat0], [lon, lat]), z0 = zoom, k0 = kipp, t0 = performance.now(), run = ++fly, dur = Math.min(1600, 500 + d3.geoDistance([lon0, lat0], [lon, lat]) * 400);
    flying = true;
    const f = now => { if (run !== fly) return; const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; [lon0, lat0] = ip(e); kipp = k0 * (1 - e); zoom = z0 + (z - z0) * e; draw(); if (k < 1) requestAnimationFrame(f); else { flying = false; then && then(); } };
    vx = vy = 0; requestAnimationFrame(f);
  }
  async function api(path) {
    for (const s of SERVERS) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); const r = await fetch(s + path, {signal: c.signal}); clearTimeout(t); if (r.ok) return await r.json(); } catch {} }
    return null;
  }
  const lands = (() => { try { return new Intl.DisplayNames(["de"], {type: "region"}); } catch { return null; } })();
  const land = cc => { try { return lands && /^[A-Z]{2}$/.test(cc) ? lands.of(cc) : ""; } catch { return ""; } };
  const usable = s => !!s.url && s.url.startsWith("https://") && !!s.name && !/\.m3u8?$|\.pls$/i.test(s.url);
  const plain = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Sender weltweit nach Name, Land (deutsch geschrieben) oder Musikrichtung suchen
  async function find(q) {
    const codes = []; if (q.length > 3) for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), n = land(c); if (n && n !== c && plain(n).startsWith(plain(q))) codes.push(c); }
    const get = (k, v, n) => api(`/json/stations/search?${k}=${encodeURIComponent(v)}&has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=${n}`);
    const R = await Promise.all([get("name", q, 80), ...codes.slice(0, 2).map(c => get("countrycode", c, 120)), get("tag", q.toLowerCase(), 60)]); if (R.every(r => !r)) return null;
    const ids = new Set(); return R.flatMap(r => r || []).map(norm).filter(s => usable(s) && !ids.has(s.uuid) && ids.add(s.uuid));
  }
  const norm = x => ({uuid: x.stationuuid, name: String(x.name || "").replace(/\s+/g, " ").trim(), url: x.url_resolved || x.url, home: /^https?:\/\//i.test(x.homepage || "") ? x.homepage : "https://www.radio-browser.info/",
    lat: +x.geo_lat, lon: +x.geo_long, cc: x.countrycode || "", country: land(x.countrycode) || x.country || "", state: x.state || "", lang: String(x.language || "").split(",")[0].trim(), tags: x.tags || "", clicks: +x.clickcount || 0});
  const around = (lat, lon, r) => api(`/json/stations/search?geo_lat=${lat.toFixed(3)}&geo_long=${lon.toFixed(3)}&geo_distance=${r * 1000}&has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=1200`);
  let ahead = null;   // Senderliste des Ziels, schon während des Anflugs geholt
  async function query() {
    if (!active) return; const here = {lat: lat0, lon: lon0}; SS("rtm-globe", [lon0, lat0]);
    if (!(poolAt && km(poolAt, here) < poolR * .4)) {   // nur neu laden, wenn wir weit genug gedreht haben
      info.textContent = "… Sender werden gesucht";
      let got = null, ok = false, used = 350;
      const early = ahead; ahead = null;
      const get = async r => (r === 350 && early && km(early, here) < 1 && await early.list) || around(here.lat, here.lon, r);
      const moved = () => !active || Math.abs(here.lat - lat0) > .01 || Math.abs(here.lon - lon0) > .01;
      for (const r of [350, 120, 40]) {   // dichte Gegend: enger suchen, damit ALLE Sender im Gebiet dabei sind (nicht nur die beliebten)
        const j = await get(r); if (moved()) return; if (!j) break; got = j; ok = true; used = r; if (j.length < 1200) break;
      }
      if (ok && got.length < PAGE && used === 350) for (const r of [1200, 3500, 9000]) { const j = await get(r); if (moved()) return; if (!j) break; got = j; used = r; if (j.length >= PAGE) break; }   // leere Gegend: etwas weiter suchen
      if (!ok) {   // nicht erreichbar: von selbst neu versuchen, sonst bliebe die Skala leer, bis jemand die Kugel dreht
          info.textContent = "Senderverzeichnis nicht erreichbar – neuer Versuch folgt"; retryMs = Math.min(60000, (retryMs || 2500) * 2); clearTimeout(settleT); settleT = setTimeout(query, retryMs); return; }
        retryMs = 0; loadWorld();
      const names = new Set(); pool = [];
      for (const x of got) { const s = norm(x); const key = s.name.toLowerCase(); if (!usable(s) || names.has(key)) continue; names.add(key); pool.push(s); }
      if (used > 350) pool = pool.map(s => [km(s, here), s]).sort((a, b) => a[0] - b[0]).slice(0, 160).map(x => x[1]);   // abgelegene Gegend: nur die nächsten Sender, nicht die halbe Welt
      poolAt = here; poolR = used;
      pool.forEach(s => seen.push([+s.lat.toFixed(2), +s.lon.toFixed(2)])); seen = seen.slice(-2000); SS("rtm-globe-dots", seen);
    }
    if (wantPick && !pool.some(s => s.uuid === wantPick.uuid)) pool.push({...wantPick});
    if (aimId) { pick = aimId; aimId = null; fpage = 0; }
    if (wantPick) { pick = wantPick.uuid; wantPick = null; fpage = 0; }
    pool.forEach(s => s.dist = km(s, here));
    // nach Nähe zum Fadenkreuz – das Fadenkreuz ein Stück verschieben bringt andere Sender auf die Skala, ohne neu zu laden
    sorted = pool.slice().sort((a, b) => Math.round(a.dist / 10) - Math.round(b.dist / 10) || b.clicks - a.clicks);
    publish();   // wer inzwischen zu den Favoriten umgeklappt hat, bleibt dort
  }
  function publish() {
    const pages = 1 + Math.ceil(favs.length / PAGE); if (fpage >= pages) fpage = 0;
    if (fpage) { const a0 = (fpage - 1) * PAGE; page = favs.slice(a0, a0 + PAGE).filter(s => s.uuid === pick || !isDead(s.uuid)); info.textContent = `Favoriten · ${favs.length > PAGE ? `${a0 + 1}–${a0 + page.length} von ${favs.length}` : `${favs.length} Sender`}`; }
    else {
      page = sorted.filter(s => s.uuid === pick || !isDead(s.uuid)).slice(0, PAGE); const w = pick && !page.some(s => s.uuid === pick) && pool.find(s => s.uuid === pick); if (w) page[page.length - 1] = w;   // Großstadt mit über 40 Sendern: der gewählte kommt immer auf die Skala
      const nr = sorted[0], far = page.length ? Math.round(Math.max(...page.map(s => s.dist))) : 0;
      info.textContent = !sorted.length ? "Hier sendet niemand – weiterdrehen" : `${[nr.state, nr.country].filter(Boolean).join(", ")} · bis ${far < 10 ? "<10" : far} km`;
    }
    onList(page, pick, {page: fpage, pages}); pick = null; kick();
  }
  // Sender wählen: liegt er nicht unter den 40 nächsten, dreht sich die Kugel zu ihm hin
  function go(s) {
    if (page.some(x => x.uuid === s.uuid)) { pick = s.uuid; publish(); return; }
    wantPick = s; flyTo(s.lon, s.lat, zoom, () => { clearTimeout(settleT); query(); });
  }
  // Favoriten von einem anderen Gerät (stand.js)
  addEventListener("hb-stand", e => { if (!e.detail.keys.includes("rtm-favs")) return; favs = LS("rtm-favs", []); favState(); if (fpage) publish(); });
  const favState = () => { const b = $g("favBtn"); if (b) { b.classList.toggle("on", !!hot && favs.some(f => f.uuid === hot)); b.disabled = !hot; } };
  const loadWorld = () => { if (!world) fetch("world.json").then(r => r.json()).then(d => { world = d; kick(); }).catch(() => {}); };
  return {
    start(cb, intro) {
      onList = cb; active = true;
      loadWorld();
      if (intro) {   // Vorführung: die Kugel dreht sich aus der Ferne heran und leuchtet kurz auf
        const tl = lon0, ta = lat0; ahead = {lat: ta, lon: tl, list: around(ta, tl, 350)}; lon0 = tl - 140; lat0 = 15; zoom = 1; glow = 0;
        setTimeout(() => active && flyTo(tl, ta, 1, () => { const t0 = performance.now(), f = now => { const k = (now - t0) / 900; glow = k < .3 ? k / .3 : Math.max(0, 1 - (k - .3) / .7); draw(); if (k < 1) requestAnimationFrame(f); else { glow = 0; draw(); } }; requestAnimationFrame(f); }), 250);
        setTimeout(() => { poolAt = null; query(); }, 1900);
      } else { poolAt = null; query(); }
      kick();
    },
    stop() { active = false; fly++; flying = false; clearTimeout(settleT); clearTimeout(flyT); },
    resume(s) { wantPick = s; kipp = 0; lat0 = Math.max(-85, Math.min(85, s.lat)); lon0 = s.lon; },   // beim Öffnen: zuletzt gehörter Sender
    aim(uuid, lat, lon) { aimId = uuid; kipp = 0; lat0 = Math.max(-85, Math.min(85, lat || 0)); lon0 = lon || 0; },   // Link auf einen bestimmten Sender
    mark(uuid) {
      if (hot !== uuid) {
        hot = uuid; kick();
        const f = fpage && uuid && favs.find(x => x.uuid === uuid);   // Favorit eingestellt: die Kugel dreht sich dorthin, wo er sendet
        if (f && !ptr.size) { clearTimeout(flyT); flyT = setTimeout(() => flyTo(f.lon, f.lat, zoom), 250); }
      }
      favState();
    },
    toggleFav() {
      if (!hot) return; const i = favs.findIndex(f => f.uuid === hot);
      if (i >= 0) favs.splice(i, 1); else { const s = pool.find(x => x.uuid === hot) || page.find(x => x.uuid === hot); if (!s) return; favs.push({...s, dist: 0}); try { navigator.vibrate && navigator.vibrate(15); } catch {} }
      SS("rtm-favs", favs); favState(); if (fpage) publish(); else { const pages = 1 + Math.ceil(favs.length / PAGE); onList(page, null, {page: 0, pages}); }
    },
    flip(dir, to) {
      const n = 1 + Math.ceil(favs.length / PAGE); if (n < 2) { info.textContent = "Noch keine Favoriten – beim Sender den Stern antippen"; return false; }
      const was = fpage; fpage = to ?? (fpage + dir + n) % n;
      if (!was && fpage) home = {lon: lon0, lat: lat0, zoom};   // Blick merken …
      if (was && !fpage && home) { clearTimeout(flyT); flyTo(home.lon, home.lat, home.zoom); }   // … und beim Zurückklappen wieder dorthin drehen
      publish(); return true;
    },
    find,
    retry() { if (active) loadWorld(); if (active && retryMs) { clearTimeout(settleT); retryMs = 0; query(); } },
    online: async () => !!await api("/json/stats"),
    list() { return {all: fpage ? favs : sorted, page, fav: !!fpage}; },   // für die lesbare Senderliste
    go,
  };
})();
