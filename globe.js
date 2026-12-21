// ---------- Weltempfänger: Erdkugel mit dem Daumen drehen, Sender rund um das Fadenkreuz kommen auf die Skala ----------
// Datenquelle: radio-browser.info (freies Verzeichnis mit Geo-Suche). Landumrisse: Natural Earth 1:110m (land.json).
// Die Kugel wird Pixel für Pixel berechnet (keine Fehlflächen am Horizont), darauf Gradnetz, Senderpunkte und Fadenkreuz.
const GLOBE = (() => {
  const $g = id => document.getElementById(id);
  const cv = $g("globe"), g = cv.getContext("2d"), info = $g("gInfo"), ring = $g("zring"), flap = $g("flap"), win = cv.parentElement;
  let sound = null; const D = Math.PI / 180, PAGE = 40, SERVERS = ["https://de1.api.radio-browser.info", "https://de2.api.radio-browser.info", "https://fi1.api.radio-browser.info"];
  let lon0 = 10, lat0 = 50, vx = 0, vy = 0, drag = null, raf = 0, mask = null, MW = 1024, MH = 512, active = false, settleT = 0, onList = () => {}, hot = null;
  let pool = [], poolAt = null, poolR = 350, page = [], offset = 0, seen = [], closed = false, favs = [], zoom = 1, ringA = 0, glow = 0, pick = null, sorted = [], flapP = 0;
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
      const on = hot === s.uuid, pg = inPage.has(s.uuid), r = (on ? 5 : pg ? 2.6 : 1.5) * dpx * Math.min(1.8, Math.sqrt(zoom));
      ctx.fillStyle = on ? "#ff5a3a" : pg ? "#ffcf5a" : "#ffcf5a88"; ctx.shadowColor = on ? "#ff5a3a" : "#ffb347"; ctx.shadowBlur = on ? 14 : pg ? 6 : 0;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      if (on || (zoom > 2.2 && pg && labels < 12 && Math.hypot(x - S / 2, y - S / 2) < S * .4 && ++labels)) {
        ctx.font = `${on ? 700 : 500} ${Math.round(S / 26)}px system-ui,sans-serif`; ctx.fillStyle = on ? "#fff" : "#fff4d8"; ctx.textAlign = "left";
        ctx.shadowColor = "#000"; ctx.shadowBlur = 4; ctx.fillText(s.name.slice(0, on ? 22 : 16), x + r + 3, y + 4); ctx.shadowBlur = 0;
      }
    }
  }
  function draw() {
    if (!active) return;
    const w = cv.clientWidth || 220, S = Math.round(w * Math.min(1.5, devicePixelRatio || 1)); if (cv.width !== S) cv.width = cv.height = S;
    const P = sphere(g, S, lat0, lon0, zoom);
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
    if (glow > .01) { g.fillStyle = `rgba(160,230,255,${glow * .55})`; g.beginPath(); g.arc(P.cx, P.cx, Math.min(P.R, S), 0, 7); g.fill(); }
    ring.style.transform = `rotate(${ringA}deg)`;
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
    if (!drag || drag.kind !== "spin") return; drag.moved = (drag.moved || 0) + Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); const k = 180 / Math.PI / (cv.clientWidth * .44 * zoom) * .85, dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, performance.now() - drag.t);
    lon0 -= dx * k; lat0 = Math.max(-75, Math.min(80, lat0 + dy * k)); vx = dx * k * 16 / dt; vy = dy * k * 16 / dt; drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now(); schedule();
  });
  const up = e => {
    if (!drag) return; const tap = (drag.moved || 0) < 6; if (performance.now() - drag.t > 90 || tap) vx = vy = 0; drag = null; loop();
    if (tap && e && e.clientX !== undefined) { const p = geoAt(e.clientX, e.clientY), list = closed ? favs : pool; if (p && list.length) { const b = list.slice().sort((a, c) => km(a, p) - km(c, p))[0]; if (km(b, p) < 9000 / zoom) choose(b.uuid); } }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  // Antippen der Kugel: Sender an dieser Stelle einstellen
  const geoAt = (cx0, cy0) => {
    const r = cv.getBoundingClientRect(), S = cv.width, Rr = S * .44 * zoom, x = ((cx0 - r.left) / r.width * S - S / 2) / Rr, y = (S / 2 - (cy0 - r.top) / r.height * S) / Rr, rr = x * x + y * y;
    if (rr > 1) return null; const B = basis(lat0, lon0), z = Math.sqrt(1 - rr), W = [0, 1, 2].map(i => x * B.e[i] + y * B.n[i] + z * B.c[i]); return {lat: Math.asin(W[2]) / D, lon: Math.atan2(W[1], W[0]) / D};
  };
  // Zoom-Rändelring: im Uhrzeigersinn = näher heran, gegen den Uhrzeigersinn = weiter weg
  const setZoom = z => { zoom = Math.max(1, Math.min(14, z)); draw(); };
  let rdrag = null;
  const angAt = e => { const r = ring.parentElement.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) / D; };
  ring.addEventListener("pointerdown", e => { ring.setPointerCapture(e.pointerId); rdrag = angAt(e); e.preventDefault(); });
  ring.addEventListener("pointermove", e => { if (rdrag === null) return; let a = angAt(e), d = a - rdrag; if (d > 180) d -= 360; if (d < -180) d += 360; rdrag = a; ringA += d; setZoom(zoom * Math.exp(d / 90)); tickRing(d); });
  const rup = () => { rdrag = null; }; ring.addEventListener("pointerup", rup); ring.addEventListener("pointercancel", rup);
  let ringAcc = 0; const tickRing = d => { ringAcc += Math.abs(d); if (ringAcc > 9) { ringAcc = 0; try { navigator.vibrate && navigator.vibrate(3); } catch {} sound && sound("tick"); } };
  ring.addEventListener("wheel", e => { e.preventDefault(); ringA -= e.deltaY / 6; setZoom(zoom * Math.exp(-e.deltaY / 500)); }, {passive: false});
  // Jalousie aus Holzleisten: oben schaut immer ein Stück heraus; mit dem Daumen auf- und zuziehen. Zu = Favoriten.
  const PEEK = .16, flapY = p => flap.style.transform = `translateY(${(-1 + PEEK + (1 - PEEK) * p) * 100}%)`;
  const animFlap = (to, ms = 450, done) => {
    const from = flapP, t0 = performance.now();
    const f = now => { const k = Math.min(1, (now - t0) / ms), e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; flapP = from + (to - from) * e; flapY(flapP); if (k < 1) requestAnimationFrame(f); else done && done(); };
    requestAnimationFrame(f);
  };
  const setFlap = (v, animate = true) => {
    const was = closed; closed = v; SS("rtm-flap", v); win.classList.toggle("closed", v);
    $g("flapCount").textContent = favs.length ? `${favs.length} Sender` : "noch leer – ☆ beim Sender";
    animate ? animFlap(v ? 1 : 0) : (flapP = v ? 1 : 0, flapY(flapP));
    if (was !== v && animate) sound && sound("flap");
    if (!active || was === v) return; offset = 0; if (!v && !poolAt) { query(); return; } publish();
  };
  let fdrag = null;
  flap.addEventListener("pointerdown", e => { flap.setPointerCapture(e.pointerId); fdrag = {y: e.clientY, p: flapP, t: performance.now(), v: 0, moved: 0}; e.preventDefault(); e.stopPropagation(); });
  flap.addEventListener("pointermove", e => {
    if (!fdrag) return; const h = win.clientHeight * (1 - PEEK), dy = e.clientY - fdrag.y; fdrag.moved = Math.max(fdrag.moved, Math.abs(dy));
    const p = Math.max(0, Math.min(1, fdrag.p + dy / h)), now = performance.now(); fdrag.v = (p - flapP) / Math.max(8, now - fdrag.t); fdrag.t = now; flapP = p; flapY(p);
  });
  const fup = () => { if (!fdrag) return; const f = fdrag; fdrag = null; const target = f.moved < 6 ? !closed : (Math.abs(f.v) > .002 ? f.v > 0 : flapP > .5); setFlap(target); };
  flap.addEventListener("pointerup", fup); flap.addEventListener("pointercancel", fup);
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
    if (pick && !src.slice(offset, offset + PAGE).some(s => s.uuid === pick)) { const i = src.findIndex(s => s.uuid === pick); if (i >= 0) offset = Math.floor(i / PAGE) * PAGE; }
    page = src.slice(offset, offset + PAGE);
    if (closed) info.textContent = favs.length ? `★ Favoriten · ${favs.length} Sender` : "★ Noch keine Favoriten – beim Sender ☆ antippen";
    else { const nr = src[0]; info.textContent = !src.length ? "Hier sendet niemand – weiterdrehen" : `📍 ${[nr.state, nr.country].filter(Boolean).join(", ")} · ${src.length} Sender`; }
    onList(page, pick, {page: Math.floor(offset / PAGE), pages: Math.max(1, Math.ceil(src.length / PAGE))}); pick = null; draw();
  }
  function choose(uuid) { pick = uuid; publish(); }
  return {
    start(cb, intro) {
      onList = cb; active = true; setFlap(intro ? true : closed, false); if (intro) { closed = false; SS("rtm-flap", false); win.classList.remove("closed"); }
      if (!mask) fetch("land.json").then(r => r.json()).then(d => { buildMask(d); draw(); }).catch(() => {});
      requestAnimationFrame(draw); if (closed) publish(); else { poolAt = null; query(); }
      if (intro) setTimeout(() => {   // Vorführung: Jalousie geht auf, Kugel leuchtet, Zoom-Ring dreht hin und zurück
        sound && sound("flap"); animFlap(0, 1600, () => {
          const t0 = performance.now(), f = now => { const k = (now - t0) / 2600; if (k >= 1) { glow = 0; zoom = 1; draw(); return; }
            glow = Math.max(0, 1 - k * 4); const z = Math.sin(Math.min(1, k) * Math.PI); zoom = 1 + 1.6 * z; ringA = 70 * Math.sin(k * Math.PI * 2) ; draw(); requestAnimationFrame(f); };
          requestAnimationFrame(f);
        });
      }, 700);
    },
    flip(dir) {   // Skalenwalze umklappen: nächste/vorige Seite
      const src = closed ? favs : sorted, n = Math.ceil(src.length / PAGE); if (n < 2) return false;
      offset = ((Math.floor(offset / PAGE) + dir + n) % n) * PAGE; publish(); return true;
    },
    setSound(fn) { sound = fn; },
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
