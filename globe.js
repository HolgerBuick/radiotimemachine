// ---------- Weltempfänger: Erdkugel mit dem Daumen drehen, Sender rund um das Fadenkreuz kommen auf die Skala ----------
// Datenquelle: radio-browser.info (freies Verzeichnis mit Geo-Suche). Landumrisse: Natural Earth 1:110m (land.json).
// Die Kugel wird Pixel für Pixel berechnet (keine Fehlflächen am Horizont), darauf Gradnetz, Senderpunkte und Fadenkreuz.
const GLOBE = (() => {
  const $g = id => document.getElementById(id);
  const cv = $g("globe"), g = cv.getContext("2d"), lens = $g("lens"), lg = lens.getContext("2d"), info = $g("gInfo"), more = $g("gMore");
  const D = Math.PI / 180, PAGE = 40, SERVERS = ["https://de1.api.radio-browser.info", "https://de2.api.radio-browser.info", "https://fi1.api.radio-browser.info"];
  let lon0 = 10, lat0 = 50, vx = 0, vy = 0, drag = null, raf = 0, mask = null, MW = 1024, MH = 512, active = false, settleT = 0, onList = () => {}, hot = null;
  let pool = [], poolAt = null, poolR = 350, page = [], offset = 0, seen = [], closed = false, favs = [], lensOn = false, lensPos = {x: .62, y: .38}, pick = null, sorted = [];
  const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } }, SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  { const p = LS("rtm-globe", null); if (p) { lon0 = p[0]; lat0 = p[1]; } }
  seen = LS("rtm-globe-dots", []).slice(-2000); favs = LS("rtm-favs", []); closed = !!LS("rtm-flap", false);
  const km = (a, b) => { const p1 = a.lat * D, p2 = b.lat * D, dl = (b.lon - a.lon) * D; return 6371 * Math.acos(Math.min(1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl))); };
  // Blickrichtung: Mittelpunkt c, Ost e, Nord n (Weltkoordinaten)
  const basis = (la, lo) => { const p = la * D, l = lo * D; return {c: [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)], e: [-Math.sin(l), Math.cos(l), 0], n: [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)]}; };
  const vec = (la, lo) => { const p = la * D, l = lo * D; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Landmaske (Plattkarte) aus land.json
  function buildMask(rings) {
    const c = document.createElement("canvas"); c.width = MW; c.height = MH; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, MW, MH); x.fillStyle = "#fff";
    for (const r of rings) {
      const pts = []; let off = 0, prev = null;
      for (let i = 0; i < r.length; i += 2) { let lo = r[i]; if (prev !== null && Math.abs(lo + off - prev) > 180) off += lo + off > prev ? -360 : 360; prev = lo + off; pts.push([lo + off, r[i + 1]]); }
      for (const sh of [-360, 0, 360]) { x.beginPath(); pts.forEach(([lo, la], i) => { const X = (lo + sh + 180) / 360 * MW, Y = (90 - la) / 180 * MH; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.fill(); }
    }
    const d = x.getImageData(0, 0, MW, MH).data; mask = new Uint8Array(MW * MH); for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4] > 127 ? 1 : 0;
  }
  // Kugel pixelgenau zeichnen (Mittelpunkt la/lo, Zoom = wie stark vergrößert)
  function sphere(ctx, S, la, lo, zoom) {
    const img = ctx.createImageData(S, S), px = img.data, R = S * .44 * zoom, cx = S / 2, B = basis(la, lo), L = [-.45, .55, .7];
    for (let j = 0; j < S; j++) {
      const y = (cx - j - .5) / R;
      for (let i = 0; i < S; i++) {
        const x = (i + .5 - cx) / R, rr = x * x + y * y; if (rr > 1) continue;
        const z = Math.sqrt(1 - rr), W0 = x * B.e[0] + y * B.n[0] + z * B.c[0], W1 = x * B.e[1] + y * B.n[1] + z * B.c[1], W2 = x * B.e[2] + y * B.n[2] + z * B.c[2];
        const lat = Math.asin(Math.max(-1, Math.min(1, W2))) / D, lon = Math.atan2(W1, W0) / D;
        const shade = .38 + .72 * Math.max(0, x * L[0] + y * L[1] + z * L[2]), k = (j * S + i) * 4;
        let r, gg, b;
        if (mask && mask[((90 - lat) / 180 * MH | 0) * MW + ((lon + 180) / 360 * MW | 0)]) {
          const a = Math.abs(lat);
          if (lat < -62 || a > 74 || (lat > 59 && lon > -74 && lon < -12)) { r = 228; gg = 236; b = 240; }   // Eis
          else if (a > 14 && a < 34 && !(lon > 90 && lon < 125 && lat > 0)) { r = 196; gg = 170; b = 110; }   // Trockengürtel
          else if (a < 14) { r = 70; gg = 128; b = 60; } else { r = 104; gg = 142; b = 72; }
        } else { r = 22; gg = 78; b = 140; }
        const rim = 1 - Math.pow(1 - z, 3) * .55;
        px[k] = r * shade * rim; px[k + 1] = gg * shade * rim; px[k + 2] = b * shade * rim; px[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return {R, cx, B};
  }
  const toScreen = (P, la, lo) => { const v = vec(la, lo); return [P.cx + P.R * dot(v, P.B.e), P.cx - P.R * dot(v, P.B.n), dot(v, P.B.c)]; };
  function overlay(ctx, P, S, small) {
    ctx.strokeStyle = "#cfe9ff26"; ctx.lineWidth = Math.max(1, S / 420);
    const line = pts => { ctx.beginPath(); let on = false; pts.forEach(([la, lo]) => { const [x, y, z] = toScreen(P, la, lo); if (z > 0) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false; }); ctx.stroke(); };
    if (small) { for (let lo = -180; lo < 180; lo += 30) line(Array.from({length: 37}, (_, i) => [-90 + i * 5, lo])); for (let la = -60; la <= 60; la += 30) line(Array.from({length: 73}, (_, i) => [la, -180 + i * 5])); }
    const dpx = S / 260;
    ctx.fillStyle = "#ffd27a40"; for (const [la, lo] of seen) { const [x, y, z] = toScreen(P, la, lo); if (z > .05) ctx.fillRect(x - dpx * .5, y - dpx * .5, dpx, dpx); }
    const list = closed ? favs : pool, inPage = new Set(page.map(s => s.uuid)); let labels = 0;
    for (const s of list) {
      const [x, y, z] = toScreen(P, s.lat, s.lon); if (z <= 0 || x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
      const on = hot === s.uuid, pg = inPage.has(s.uuid), r = (on ? 5 : pg ? 2.6 : 1.5) * dpx * (small ? 1 : 1.6);
      ctx.fillStyle = on ? "#ff5a3a" : pg ? "#ffcf5a" : "#ffcf5a88"; ctx.shadowColor = on ? "#ff5a3a" : "#ffb347"; ctx.shadowBlur = on ? 14 : pg ? 6 : 0;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      if (on || (!small && labels < 9 && Math.hypot(x - S / 2, y - S / 2) < S * .42 && ++labels)) {
        ctx.font = `${on ? 700 : 500} ${Math.round(small ? S / 26 : S / 15)}px system-ui,sans-serif`; ctx.fillStyle = on ? "#fff" : "#fff4d8"; ctx.textAlign = "left";
        ctx.shadowColor = "#000"; ctx.shadowBlur = 4; ctx.fillText(s.name.slice(0, small ? 22 : 16), x + r + 3, y + 4); ctx.shadowBlur = 0;
      }
    }
  }
  function draw() {
    if (!active) return;
    const w = cv.clientWidth || 220, S = Math.round(w * Math.min(1.5, devicePixelRatio || 1)); if (cv.width !== S) cv.width = cv.height = S;
    const P = sphere(g, S, lat0, lon0, 1);
    g.save(); g.beginPath(); g.arc(P.cx, P.cx, P.R, 0, 7); g.clip(); overlay(g, P, S, true); g.restore();
    let gr = g.createRadialGradient(P.cx - P.R * .45, P.cx - P.R * .5, 0, P.cx - P.R * .45, P.cx - P.R * .5, P.R); gr.addColorStop(0, "#ffffff3a"); gr.addColorStop(1, "#fff0");
    g.fillStyle = gr; g.beginPath(); g.arc(P.cx, P.cx, P.R, 0, 7); g.fill();
    gr = g.createRadialGradient(P.cx, P.cx, P.R * .98, P.cx, P.cx, P.R * 1.12); gr.addColorStop(0, "#6fd0ff88"); gr.addColorStop(1, "#6fd0ff00");
    g.fillStyle = gr; g.beginPath(); g.arc(P.cx, P.cx, P.R * 1.12, 0, 7); g.arc(P.cx, P.cx, P.R, 0, 7, true); g.fill();
    // Fadenkreuz: Kreis so groß wie das Gebiet der Sender auf der Skala
    if (!closed) {
      const far = page.length ? Math.max(...page.map(s => s.dist)) : 300, rr = Math.max(S * .03, P.R * Math.sin(Math.min(far, 3000) / 6371));
      g.strokeStyle = "#ff5a3acc"; g.lineWidth = Math.max(1.2, S / 260); g.setLineDash([S / 90, S / 120]); g.beginPath(); g.arc(P.cx, P.cx, rr, 0, 7); g.stroke(); g.setLineDash([]);
      const k = Math.max(rr * .45, S * .04); g.beginPath(); g.moveTo(P.cx - k, P.cx); g.lineTo(P.cx + k, P.cx); g.moveTo(P.cx, P.cx - k); g.lineTo(P.cx, P.cx + k); g.stroke();
    }
    if (lensOn) drawLens(P, S);
  }
  // Lupe: zeigt den Ausschnitt darunter vierfach vergrößert, mit Sendernamen
  function lensGeo(P, S) {
    const x = (lensPos.x * S - P.cx) / P.R, y = (P.cx - lensPos.y * S) / P.R, rr = x * x + y * y; if (rr > 1) return null;
    const z = Math.sqrt(1 - rr), W = [0, 1, 2].map(i => x * P.B.e[i] + y * P.B.n[i] + z * P.B.c[i]); return {la: Math.asin(W[2]) / D, lo: Math.atan2(W[1], W[0]) / D};
  }
  function drawLens(P, S) {
    const box = cv.parentElement.getBoundingClientRect(), w = cv.clientWidth;
    lens.style.left = (lensPos.x * w - lens.offsetWidth / 2) + "px"; lens.style.top = (lensPos.y * w - lens.offsetHeight / 2) + "px";
    const L = Math.round(lens.clientWidth * Math.min(1.5, devicePixelRatio || 1)); if (lens.width !== L) lens.width = lens.height = L;
    const geo = lensGeo(P, S); lg.clearRect(0, 0, L, L); if (!geo) return;
    const Q = sphere(lg, L, geo.la, geo.lo, 4.2 * S / L * (lens.clientWidth / w));
    overlay(lg, Q, L, false);
  }
  const loop = () => {
    cancelAnimationFrame(raf);
    const f = () => {
      if (!drag && (Math.abs(vx) > .02 || Math.abs(vy) > .02)) { lon0 -= vx; lat0 = Math.max(-75, Math.min(80, lat0 + vy)); vx *= .9; vy *= .9; schedule(); }
      lon0 = ((lon0 + 540) % 360) - 180; draw();
      raf = (drag && drag.kind === "spin") || Math.abs(vx) > .02 || Math.abs(vy) > .02 ? requestAnimationFrame(f) : 0;
    };
    raf = requestAnimationFrame(f);
  };
  const schedule = () => { if (closed) return; clearTimeout(settleT); settleT = setTimeout(query, 600); };
  cv.addEventListener("pointerdown", e => { if (closed) return; cv.setPointerCapture(e.pointerId); drag = {kind: "spin", x: e.clientX, y: e.clientY, t: performance.now()}; vx = vy = 0; loop(); e.preventDefault(); });
  cv.addEventListener("pointermove", e => {
    if (!drag || drag.kind !== "spin") return; const k = 180 / Math.PI / (cv.clientWidth * .44) * .85, dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, performance.now() - drag.t);
    lon0 -= dx * k; lat0 = Math.max(-75, Math.min(80, lat0 + dy * k)); vx = dx * k * 16 / dt; vy = dy * k * 16 / dt; drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now(); schedule();
  });
  const up = () => { if (!drag) return; if (performance.now() - drag.t > 90) vx = vy = 0; drag = null; loop(); };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  // Lupe verschieben; Antippen = Sender unter der Lupe einstellen
  lens.addEventListener("pointerdown", e => { lens.setPointerCapture(e.pointerId); drag = {kind: "lens", x: e.clientX, y: e.clientY, moved: 0}; e.preventDefault(); e.stopPropagation(); });
  lens.addEventListener("pointermove", e => {
    if (!drag || drag.kind !== "lens") return; const w = cv.clientWidth, dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    lensPos.x = Math.max(.05, Math.min(.95, lensPos.x + dx / w)); lensPos.y = Math.max(.05, Math.min(.95, lensPos.y + dy / w)); draw();
  });
  lens.addEventListener("pointerup", e => {
    if (!drag || drag.kind !== "lens") return; const tap = drag.moved < 6; drag = null; if (!tap) return;
    const S = cv.width, P = {R: S * .44, cx: S / 2, B: basis(lat0, lon0)}, geo = lensGeo(P, S); if (!geo) return;
    const r = lens.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width - .5, fy = (e.clientY - r.top) / r.height - .5, list = closed ? favs : pool;
    const zoomKm = 6371 * Math.asin(Math.min(1, 1 / (4.2 * S / lens.width * (lens.clientWidth / cv.clientWidth)))) * 2;   // Breite des Lupenausschnitts
    const target = {lat: geo.la - fy * zoomKm / 111, lon: geo.lo + fx * zoomKm / 111 / Math.max(.2, Math.cos(geo.la * D))};
    const best = list.slice().sort((a, b) => km(a, target) - km(b, target))[0]; if (best) choose(best.uuid);
  });
  $g("lensBtn").onclick = () => { lensOn = !lensOn; lens.hidden = !lensOn; $g("lensBtn").classList.toggle("on", lensOn); draw(); };
  // Klappe: zu = Favoriten statt Erdkugel
  const flapBtn = $g("flapBtn"), flap = $g("flap");
  const setFlap = v => {
    closed = v; SS("rtm-flap", v); cv.parentElement.classList.toggle("closed", v);
    if (v && lensOn) $g("lensBtn").click(); $g("lensBtn").disabled = v; flapBtn.textContent = v ? "▲ Klappe öffnen" : "▼ Klappe zu · Favoriten";
    $g("flapCount").textContent = favs.length ? `${favs.length} Sender` : "noch leer – ☆ beim Sender antippen";
    if (!active) return; offset = 0; publish();
  };
  flapBtn.onclick = () => setFlap(!closed);
  flap.addEventListener("click", () => setFlap(false));
  async function api(path) {
    for (const s of SERVERS) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); const r = await fetch(s + path, {signal: c.signal}); clearTimeout(t); if (r.ok) return await r.json(); } catch {} }
    return null;
  }
  const norm = x => ({uuid: x.stationuuid, name: String(x.name || "").replace(/\s+/g, " ").trim(), url: x.url_resolved || x.url, home: x.homepage || "https://www.radio-browser.info/",
    lat: +x.geo_lat, lon: +x.geo_long, cc: x.countrycode || "", country: x.country || "", state: x.state || "", lang: String(x.language || "").split(",")[0].trim(), tags: x.tags || "", clicks: +x.clickcount || 0});
  async function query() {
    const here = {lat: lat0, lon: lon0}; SS("rtm-globe", [lon0, lat0]);
    if (!(poolAt && km(poolAt, here) < poolR * .4)) {   // nur neu laden, wenn wir weit genug gedreht haben
      info.textContent = "… Sender werden gesucht";
      let got = null, ok = false, used = 350;
      const get = r => api(`/json/stations/search?geo_lat=${lat0.toFixed(3)}&geo_long=${lon0.toFixed(3)}&geo_distance=${r * 1000}&has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=1200`);
      const moved = () => Math.abs(here.lat - lat0) > .01 || Math.abs(here.lon - lon0) > .01;
      for (const r of [350, 120, 40]) {   // dichte Gegend (Liste voll): enger suchen, damit wirklich ALLE Sender im Gebiet dabei sind
        const j = await get(r); if (moved()) return; if (!j) break; got = j; ok = true; used = r; if (j.length < 1200) break;
      }
      if (ok && got.length < PAGE && used === 350) for (const r of [1200, 3500, 9000]) { const j = await get(r); if (moved()) return; if (!j) break; got = j; used = r; if (j.length >= PAGE) break; }   // leere Gegend: weiter suchen
      if (!ok) { info.textContent = "Senderverzeichnis nicht erreichbar"; return; }
      const names = new Set(); pool = [];
      for (const x of got) { const s = norm(x); const key = s.name.toLowerCase(); if (!s.url || !s.url.startsWith("https://") || !s.name || names.has(key) || /\.m3u8?$|\.pls$/i.test(s.url)) continue; names.add(key); pool.push(s); }
      poolAt = here; poolR = used;
      pool.forEach(s => seen.push([+s.lat.toFixed(2), +s.lon.toFixed(2)])); seen = seen.slice(-2000); SS("rtm-globe-dots", seen);
    }
    pool.forEach(s => s.dist = km(s, here));
    sorted = pool.slice().sort((a, b) => Math.round(a.dist / 15) - Math.round(b.dist / 15) || b.clicks - a.clicks);   // nach Nähe zum Fadenkreuz; gleich nah: beliebtere zuerst
    offset = 0; publish();
  }
  function publish() {   // aktuelle Seite (bis 40 Sender) an das Radio geben
    const src = closed ? favs : sorted;
    if (closed) { page = favs.slice(); more.hidden = true; info.textContent = favs.length ? `★ Favoriten · ${favs.length} Sender` : "★ Noch keine Favoriten – beim Sender ☆ antippen"; }
    else {
      if (pick && !src.slice(offset, offset + PAGE).some(s => s.uuid === pick)) { const i = src.findIndex(s => s.uuid === pick); if (i >= 0) offset = Math.floor(i / PAGE) * PAGE; }
      page = src.slice(offset, offset + PAGE); more.hidden = src.length <= PAGE;
      const nr = page[0]; info.textContent = !src.length ? "Hier sendet niemand – weiterdrehen" : `📍 ${[nr.state, nr.country].filter(Boolean).join(", ")} · ${offset + 1}–${offset + page.length} von ${src.length}`;
    }
    onList(page, pick); pick = null; draw();
  }
  more.onclick = () => { offset = offset + PAGE >= sorted.length ? 0 : offset + PAGE; publish(); };
  function choose(uuid) { pick = uuid; if (closed || page.some(s => s.uuid === uuid)) { onList(page, uuid); pick = null; draw(); } else publish(); }
  return {
    start(cb) {
      onList = cb; active = true; setFlap(closed);
      if (!mask) fetch("land.json").then(r => r.json()).then(d => { buildMask(d); draw(); }).catch(() => {});
      requestAnimationFrame(draw); if (closed) publish(); else { poolAt = null; query(); }
    },
    stop() { active = false; clearTimeout(settleT); cancelAnimationFrame(raf); },
    mark(uuid) { if (hot !== uuid) { hot = uuid; draw(); $g("favBtn").classList.toggle("on", !!uuid && favs.some(f => f.uuid === uuid)); $g("favBtn").disabled = !uuid; } },
    toggleFav(uuid) {
      const i = favs.findIndex(f => f.uuid === uuid);
      if (i >= 0) favs.splice(i, 1); else { const s = pool.find(x => x.uuid === uuid) || page.find(x => x.uuid === uuid); if (!s) return; favs.push({...s, dist: 0}); }
      SS("rtm-favs", favs); $g("favBtn").classList.toggle("on", i < 0); $g("flapCount").textContent = favs.length ? `${favs.length} Sender` : "noch leer – ☆ beim Sender antippen";
      if (closed) publish();
    },
  };
})();
