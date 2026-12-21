// ---------- Weltempfänger: Erdkugel mit dem Daumen drehen, Sender rund um den Mittelpunkt kommen auf die Skala ----------
// Datenquelle: radio-browser.info (freies Verzeichnis, Suche nach Geo-Position). Landumrisse: Natural Earth 1:110m (land.json).
const GLOBE = (() => {
  const cv = document.getElementById("globe"), g = cv.getContext("2d"), info = document.getElementById("gInfo");
  const D = Math.PI / 180, RADIUS_KM = 700, SERVERS = ["https://de1.api.radio-browser.info", "https://de2.api.radio-browser.info", "https://fi1.api.radio-browser.info"];
  let lon0 = 10, lat0 = 50, vx = 0, vy = 0, drag = null, raf = 0, land = null, list = [], seen = [], active = false, settleT = 0, lastQ = "", onList = () => {}, hot = null;
  try { const p = JSON.parse(localStorage.getItem("rtm-globe") || "null"); if (p) { lon0 = p[0]; lat0 = p[1]; } } catch {}
  try { seen = JSON.parse(localStorage.getItem("rtm-globe-dots") || "[]").slice(-1500); } catch {}
  const proj = (lon, lat, R, cx, cy) => {   // orthografische Projektion
    const l = (lon - lon0) * D, p = lat * D, p0 = lat0 * D, cp = Math.cos(p);
    const x = cp * Math.sin(l), y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cp * Math.cos(l), z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cp * Math.cos(l);
    return [cx + R * x, cy - R * y, z, x, y];
  };
  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth || 220; if (cv.width !== Math.round(w * dpr)) { cv.width = cv.height = Math.round(w * dpr); }
    const S = cv.width, R = S * .44, cx = S / 2, cy = S / 2; g.clearRect(0, 0, S, S);
    // Atmosphäre
    let gr = g.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.12); gr.addColorStop(0, "#4fc3ff66"); gr.addColorStop(1, "#4fc3ff00");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, 7); g.fill();
    // Ozean
    gr = g.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R); gr.addColorStop(0, "#2a7fc0"); gr.addColorStop(.6, "#0f4a80"); gr.addColorStop(1, "#06223f");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    // Gradnetz
    g.strokeStyle = "#9fd8ff22"; g.lineWidth = Math.max(1, S / 400);
    const line = pts => { g.beginPath(); let on = false; pts.forEach(([lo, la]) => { const [x, y, z] = proj(lo, la, R, cx, cy); if (z > 0) { on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } else on = false; }); g.stroke(); };
    for (let lo = -180; lo < 180; lo += 30) line(Array.from({length: 37}, (_, i) => [lo, -90 + i * 5]));
    for (let la = -60; la <= 60; la += 30) line(Array.from({length: 73}, (_, i) => [-180 + i * 5, la]));
    // Land (Punkte hinter dem Horizont werden auf den Rand gelegt)
    if (land) {
      gr = g.createRadialGradient(cx - R * .3, cy - R * .35, R * .1, cx, cy, R); gr.addColorStop(0, "#9bc27a"); gr.addColorStop(.55, "#5f8a45"); gr.addColorStop(1, "#2c4a22");
      g.fillStyle = gr; g.strokeStyle = "#d9f0b855"; g.lineWidth = Math.max(.7, S / 600);
      for (const r of land) {
        let vis = false; g.beginPath();
        for (let i = 0; i < r.length; i += 2) {
          let [x, y, z, ux, uy] = proj(r[i], r[i + 1], R, cx, cy);
          if (z > 0) vis = true; else { const n = Math.hypot(ux, uy) || 1; x = cx + R * ux / n; y = cy - R * uy / n; }
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        if (vis) { g.closePath(); g.fill(); g.stroke(); }
      }
    }
    // schon entdeckte Sender (schwach) und Sender in der Nähe (leuchtend)
    g.fillStyle = "#ffd27a55"; for (const [la, lo] of seen) { const [x, y, z] = proj(lo, la, R, cx, cy); if (z > .05) g.fillRect(x - S / 400, y - S / 400, S / 200, S / 200); }
    for (const s of list) {
      const [x, y, z] = proj(s.lon, s.lat, R, cx, cy); if (z <= 0) continue;
      const on = hot && hot === s.uuid, r = (on ? 5 : 2.6) * S / 260;
      g.fillStyle = on ? "#ff5a3a" : "#ffcf5a"; g.shadowColor = on ? "#ff5a3a" : "#ffb347"; g.shadowBlur = on ? 14 : 6;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0;
      if (on) { g.font = `700 ${Math.round(S / 26)}px system-ui,sans-serif`; g.fillStyle = "#fff"; g.textAlign = x > cx ? "right" : "left"; g.fillText(s.name.slice(0, 22), x + (x > cx ? -9 : 9) * S / 260, y - 6 * S / 260); }
    }
    g.restore();
    // Glanzlicht + Rand
    gr = g.createRadialGradient(cx - R * .45, cy - R * .5, 0, cx - R * .45, cy - R * .5, R * .9); gr.addColorStop(0, "#ffffff40"); gr.addColorStop(1, "#ffffff00");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    gr = g.createRadialGradient(cx, cy, R * .75, cx, cy, R); gr.addColorStop(0, "#0000"); gr.addColorStop(1, "#000a");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    // Fadenkreuz mit Empfangsradius
    const rr = R * Math.sin(RADIUS_KM / 6371);
    g.strokeStyle = "#ff5a3acc"; g.lineWidth = Math.max(1.2, S / 260); g.setLineDash([S / 90, S / 120]);
    g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(cx - rr * .45, cy); g.lineTo(cx + rr * .45, cy); g.moveTo(cx, cy - rr * .45); g.lineTo(cx, cy + rr * .45); g.stroke();
  }
  const loop = () => {
    cancelAnimationFrame(raf);
    const f = () => {
      if (!drag && (Math.abs(vx) > .01 || Math.abs(vy) > .01)) { lon0 -= vx; lat0 = Math.max(-75, Math.min(80, lat0 + vy)); vx *= .92; vy *= .92; schedule(); }
      lon0 = ((lon0 + 540) % 360) - 180; draw();
      if (drag || Math.abs(vx) > .01 || Math.abs(vy) > .01) raf = requestAnimationFrame(f); else raf = 0;
    };
    raf = requestAnimationFrame(f);
  };
  const schedule = () => { clearTimeout(settleT); settleT = setTimeout(query, 650); info.textContent = "… Sender werden gesucht"; };
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); drag = {x: e.clientX, y: e.clientY, t: performance.now()}; vx = vy = 0; loop(); e.preventDefault(); });
  cv.addEventListener("pointermove", e => {
    if (!drag) return; const k = 180 / Math.PI / (cv.clientWidth * .44), dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(8, performance.now() - drag.t);
    lon0 -= dx * k * .8; lat0 = Math.max(-75, Math.min(80, lat0 + dy * k));
    vx = dx * k * .8 * 16 / dt; vy = dy * k * 16 / dt; drag = {x: e.clientX, y: e.clientY, t: performance.now()}; schedule();
  });
  const up = () => { if (!drag) return; if (performance.now() - drag.t > 90) vx = vy = 0; drag = null; loop(); };   // Daumen ruhig losgelassen = kein Schwung
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  async function api(path) {
    for (const s of SERVERS) {
      try { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); const r = await fetch(s + path, {signal: c.signal}); clearTimeout(t); if (r.ok) return await r.json(); } catch {}
    }
    return null;
  }
  async function query() {
    const key = lat0.toFixed(1) + "," + lon0.toFixed(1); if (key === lastQ) { show(); return; } lastQ = key;
    try { localStorage.setItem("rtm-globe", JSON.stringify([lon0, lat0])); } catch {}
    const q = km => api(`/json/stations/search?geo_lat=${lat0.toFixed(3)}&geo_long=${lon0.toFixed(3)}&geo_distance=${km * 1000}&has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=60`);
    let j = await q(RADIUS_KM);
    if (j && !j.length && key === lastQ) j = await q(RADIUS_KM * 4);   // Ozean, Wüste, Polargebiet: im weiteren Umkreis suchen
    if (key !== lastQ) return;
    if (!j) { info.textContent = "Senderverzeichnis nicht erreichbar"; return; }
    const names = new Set(), out = [];
    for (const x of j) {
      const u = x.url_resolved || x.url, n = String(x.name || "").replace(/\s+/g, " ").trim();
      if (!u || !u.startsWith("https://") || !n || names.has(n.toLowerCase()) || /\.m3u8|\.pls$|\.m3u$/i.test(u)) continue;
      names.add(n.toLowerCase());
      out.push({uuid: x.stationuuid, name: n, url: u, home: x.homepage || "https://www.radio-browser.info/", lat: +x.geo_lat, lon: +x.geo_long, cc: x.countrycode || "", country: x.country || "", state: x.state || "", lang: String(x.language || "").split(",")[0].trim(), tags: x.tags || "", dist: +x.geo_distance || 0});
      if (out.length >= 40) break;
    }
    list = out;
    out.forEach(s => seen.push([+s.lat.toFixed(2), +s.lon.toFixed(2)])); seen = seen.slice(-1500); try { localStorage.setItem("rtm-globe-dots", JSON.stringify(seen)); } catch {}
    show(); draw(); onList(out);
  }
  function show() {
    if (!list.length) { info.textContent = "Hier sendet niemand – weiterdrehen"; return; }
    const near = list.slice().sort((a, b) => a.dist - b.dist)[0];
    info.textContent = `📍 ${[near.state, near.country].filter(Boolean).join(", ")} · ${list.length} Sender`;
  }
  return {
    start(cb) {
      onList = cb; active = true;
      if (!land) fetch("land.json").then(r => r.json()).then(d => { land = d; draw(); }).catch(() => {});
      requestAnimationFrame(draw); lastQ = ""; query();
    },
    stop() { active = false; clearTimeout(settleT); cancelAnimationFrame(raf); },
    near() { return list.slice().sort((a, b) => a.dist - b.dist)[0]; },
    mark(uuid) { if (hot !== uuid) { hot = uuid; if (active) draw(); } },
    redraw: () => active && draw(),
  };
})();
