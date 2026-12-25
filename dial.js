"use strict";
// Bedienteile: Knöpfe, Skala, Grammophon mit Tonarm, Nadel fahren.
// app.js, dial.js, player.js und ui.js teilen sich die globalen Namen und werden in dieser Reihenfolge geladen.
let raw = .5;   // beim Grammophon rastet die Nadel auf eine Platte ein; "raw" ist die freie Knopfstellung
const snapOn = () => (shownEra === "1900" || shownEra === "antike") && STATIONS.some(s => s.tracks.length);
const setTune = v => { wantDe = false; goal = null; goalRun++; if (Math.abs(v - raw) > .001) dir = v > raw ? 1 : -1; raw = clamp(v); tune = snapOn() ? closest(raw).pos : raw; update(); };

// ---------- Knöpfe (Drehen im Kreis) ----------
function knob(el, get, set, {step = .01, spin = 270}) {
  const draw = () => { el.style.setProperty("--a", (get() * spin - spin / 2) + "deg"); el.setAttribute("aria-valuemin", 0); el.setAttribute("aria-valuemax", 1); el.setAttribute("aria-valuenow", get().toFixed(3)); };
  // Der Winkel des Fingers um die Knopfmitte steuert die Drehung. Die Mitte wird bei jeder Bewegung neu gemessen.
  let lx, ly, drag = false;
  const angle = (x, y) => { const r = el.getBoundingClientRect(); return Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180 / Math.PI; };
  el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; drag = true; e.preventDefault(); });
  el.addEventListener("pointermove", e => {
    if (!drag) return;
    let d = angle(e.clientX, e.clientY) - angle(lx, ly); lx = e.clientX; ly = e.clientY;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    set(clamp(get() + d / spin));
  });
  const end = () => { drag = false; };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  el.addEventListener("wheel", e => { e.preventDefault(); set(clamp(get() - Math.sign(e.deltaY) * step)); }, {passive: false});
  el.addEventListener("keydown", e => {
    const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key]; if (!d) return;
    e.preventDefault(); set(clamp(get() + d * step * (e.shiftKey ? 5 : 1)));
  });
  return draw;
}
const drawTune = knob($("kTune"), () => snapOn() ? raw : tune, setTune, {step: .004, spin: 900});
const drawTone = knob($("kTone"), () => tone, v => { tone = v; applyEra(); update(); }, {step: .05});
const drawVol = knob($("kVol"), () => vol, v => { vol = v; keepVol(); update(); }, {step: .04});
$("glass").addEventListener("pointerdown", e => {
  if (shownEra === "1900") return;   // Grammophon: Platten wählt man im Stapel oder mit den Tasten
  const g = $("glass"), x0 = e.clientX, y0 = e.clientY; let axis = special === "live" ? null : "x";   // im Weltempfänger: hoch/runter wischen klappt die Skalenwalze um
  const mv = ev => {
    if (!axis) { const dx = Math.abs(ev.clientX - x0), dy = Math.abs(ev.clientY - y0); if (dx < 8 && dy < 8) return; axis = dy > dx ? "y" : "x"; }
    if (axis === "y") { if (Math.abs(ev.clientY - y0) > 26) { flipScale(ev.clientY < y0 ? 1 : -1); axis = "done"; } return; }
    if (axis === "x") { const r = g.getBoundingClientRect(); setTune((ev.clientX - r.left) / r.width); }
  };
  g.setPointerCapture(e.pointerId); if (axis === "x") mv(e);
  const up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); };
  g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up);
});

let flipping = false;
function flipScale(dir, to) {   // Skalenwalze (Achteck) eine Seite weiter klappen (oder auf Seite „to“) – mit Geräusch
  if (flipping || special !== "live") return; const sc = $("scale"); flipping = true;
  sc.className = sc.className.replace(/ ?flip\S*/g, "") + (dir > 0 ? " flipout-up" : " flipout-down"); sfx("flip");
  setTimeout(() => {
    if (!GLOBE.flip(dir, to)) { sc.className = sc.className.replace(/ ?flip\S*/g, ""); flipping = false; return; }
    const s2 = $("scale"); s2.className = s2.className.replace(/ ?flip\S*/g, "") + (dir > 0 ? " flipin-up" : " flipin-down");
    setTimeout(() => { s2.className = s2.className.replace(/ ?flip\S*/g, ""); flipping = false; }, 190);
  }, 170);
}
$("bandNear").onclick = () => GLOBE.list().fav && flipScale(-1, 0);   // Umschalter neben der Kugel
$("bandFav").onclick = () => !GLOBE.list().fav && flipScale(1, 1);
function sfx(kind) {   // mechanisches Geräusch: Walze klappt, Nadel setzt auf
  try {
    if (!ctx) return; if (ctx.state === "suspended") ctx.resume(); const t = ctx.currentTime, sr = ctx.sampleRate;
    const burst = (at, dur, freq, q, gain) => {
      const len = Math.floor(sr * dur), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
      s.connect(f).connect(g).connect(ctx.destination); s.start(t + at);
    };
    if (kind === "flip") { burst(0, .04, 900, 1.5, .5); burst(.12, .05, 500, 1.2, .6); }
  } catch {}
}
// ---------- Skala ----------
let lastRec = null;
function showLabel(t) {   // Etikettenfoto groß ansehen; Antippen schließt
  if (!t || !t.img) return; const id = t.id.slice(3), box = $("labelBox");
  $("lbImg").style.backgroundImage = `url("${t.img}"), url("https://archive.org/services/img/${id}")`;
  $("lbTitle").textContent = recTitle(t); $("lbSrc").href = webUrl(t.source); box.hidden = false; requestAnimationFrame(() => box.classList.add("open"));
}
$("labelBox").onclick = e => { if (e.target.id === "lbSrc") return; const box = $("labelBox"); box.classList.remove("open"); setTimeout(() => box.hidden = true, 250); };
const labelIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const b = e.target; b.style.setProperty("--lab", `url("${b.dataset.lab}")`); b.classList.add("photo"); labelIO.unobserve(b); } }), {rootMargin: "200px"});
// Tonarm: fährt beim Abspielen von außen nach innen; mit dem Daumen ziehen = andere Stelle anspielen
const ARM = (() => {
  const arm = $("arm"), rod = $("armRod"); let G = null, ang = null, drag = false, loadUntil = 0;
  function layout() {
    const gl = $("glass"), gr = gl.getBoundingClientRect(), pr = document.querySelector(".platter").getBoundingClientRect(); if (!pr.width) return null; const z = gr.width / gl.offsetWidth || 1, gw = gr.width / z, gh = gr.height / z;
    const cx = (pr.left + pr.width / 2 - gr.left) / z, cy = (pr.top + pr.height / 2 - gr.top) / z, rx = pr.width / z / 2 * .9, ry = pr.height / z / 2 * .9;
    const px = Math.min(gw - 30, cx + rx * 1.18), py = Math.max(30, cy - ry * 1.05), L = Math.hypot(px - cx, py - cy) * .93;
    const e = a => Math.hypot((px + L * Math.cos(a) - cx) / rx, (py + L * Math.sin(a) - cy) / ry), ac = Math.atan2(cy - py, cx - px);
    const solve = t => { let lo = 0, hi = Math.PI * .7; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; e(ac - m) < t ? lo = m : hi = m; } return ac - lo; };
    const aOut = solve(.96), aIn = Math.min(ac, solve(.44));
    arm.style.left = px + "px"; arm.style.top = py + "px"; rod.style.width = L + 24 + "px"; rod.innerHTML = armSvg(L);
    $("horn").innerHTML = hornSvg(gw, gh, px, py, cx, rx); $("horn").style.transformOrigin = `${px}px ${py}px`;   // schwingt um seinen Fuß
    return G = {z, aOut, aIn, aRest: aOut - .38, cx, cy, rx, ry, px, py, L};
  }
  // Tonarm im Stil alter Grammophone: vernickeltes, sich verjüngendes Rohr mit Schwanenhals und runder Schalldose
  function armSvg(L) {
    const W = L + 24;
    return `<svg width="${W}" height="56" viewBox="-2 -28 ${W} 56" overflow="visible" aria-hidden="true"><defs>
      <linearGradient id="nk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a5a"/><stop offset=".25" stop-color="#fdfdfd"/><stop offset=".5" stop-color="#b9b9b9"/><stop offset=".85" stop-color="#4a4a4a"/><stop offset="1" stop-color="#2a2a2a"/></linearGradient>
      <radialGradient id="sb" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#c8c8c8"/><stop offset="1" stop-color="#3c3c3c"/></radialGradient>
      <radialGradient id="mica" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e9d9a2"/><stop offset=".6" stop-color="#8a6a2a"/><stop offset="1" stop-color="#3a2a10"/></radialGradient></defs>
      <g filter="drop-shadow(0 6px 4px rgba(0,0,0,.55))">
      <path d="M0,-7 L${L - 30},-4.5 Q${L - 18},-4.5 ${L - 14},-1 L${L - 14},5 Q${L - 20},4.5 ${L - 30},4.5 L0,7 Z" fill="url(#nk)" stroke="#222" stroke-width=".6"/>
      <rect x="10" y="-8.5" width="6" height="17" rx="2" fill="url(#nk)" stroke="#222" stroke-width=".5"/>
      <rect x="${L * .55}" y="-6.5" width="4" height="13" rx="1.5" fill="url(#nk)" stroke="#222" stroke-width=".5"/>
      <circle cx="${L - 4}" cy="-2" r="15" fill="url(#sb)" stroke="#2a2a2a" stroke-width="1"/>
      <circle cx="${L - 4}" cy="-2" r="11.5" fill="#1a1a1a"/><circle cx="${L - 4}" cy="-2" r="10" fill="url(#mica)"/>
      <circle cx="${L - 4}" cy="-2" r="6" fill="none" stroke="#5a4214" stroke-width=".7"/><circle cx="${L - 4}" cy="-2" r="2.2" fill="url(#sb)" stroke="#222" stroke-width=".5"/>
      </g></svg>`;
  }
  // Trichter (Blütenhorn) aus Messing: wächst aus dem Tonarmfuß nach oben und öffnet sich zum Zuhörer
  function hornSvg(W, H, px, py, cx, rx) {
    const R = Math.min(W * .24, 92), M = [Math.max(R + 8, cx - rx * .55), Math.max(R * .58 + 6, py - 70)], N = [Math.min(W - 14, px + 4), Math.max(14, py - 52)];
    let d = [M[0] - N[0], M[1] - N[1]]; const len = Math.hypot(...d); d = [d[0] / len, d[1] / len]; const p = [-d[1], d[0]], rot = Math.atan2(p[1], p[0]) * 180 / Math.PI, ry = R * .62;
    const P = (o, k, s = 0) => [o[0] + p[0] * k + d[0] * s, o[1] + p[1] * k + d[1] * s].map(v => v.toFixed(1)).join(",");
    const E = t => [M[0] + p[0] * R * Math.cos(t) + d[0] * ry * Math.sin(t), M[1] + p[1] * R * Math.cos(t) + d[1] * ry * Math.sin(t)];
    const seams = [1.2, 1.45, 1.7, 1.95].map(f => { const e = E(Math.PI * f); return `<path d="M${P(N, 0)} Q${P(N, 0, len * .7)} ${e[0].toFixed(1)},${e[1].toFixed(1)}" stroke="#5a3a08" stroke-opacity=".45" stroke-width="1.2" fill="none"/>`; }).join("");
    return `<defs><linearGradient id="br" gradientUnits="userSpaceOnUse" x1="${P(M, -R).split(",")[0]}" y1="${P(M, -R).split(",")[1]}" x2="${P(M, R).split(",")[0]}" y2="${P(M, R).split(",")[1]}">
        <stop offset="0" stop-color="#6a4410"/><stop offset=".3" stop-color="#e8c060"/><stop offset=".45" stop-color="#fff1c0"/><stop offset=".6" stop-color="#d4a640"/><stop offset="1" stop-color="#5a3a08"/></linearGradient>
        <radialGradient id="th" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#050302"/><stop offset=".55" stop-color="#2a1a06"/><stop offset=".9" stop-color="#8a6420"/><stop offset="1" stop-color="#d8b050"/></radialGradient></defs>
      <g filter="drop-shadow(0 10px 8px rgba(0,0,0,.6))">
      <path d="M${px},${py} C${px + 18},${py - 18} ${N[0] + 10},${N[1] + 22} ${N[0]},${N[1]}" stroke="#4a2e06" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M${px},${py} C${px + 18},${py - 18} ${N[0] + 10},${N[1] + 22} ${N[0]},${N[1]}" stroke="#d8b050" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M${px - 1},${py - 2} C${px + 15},${py - 19} ${N[0] + 7},${N[1] + 20} ${N[0] - 1},${N[1] - 1}" stroke="#fff3c8" stroke-opacity=".7" stroke-width="2" fill="none"/>
      <path d="M${P(N, 5)} Q${P(N, 7, len * .8)} ${P(M, R)} A${R},${ry} ${rot} 0 1 ${P(M, -R)} Q${P(N, -7, len * .8)} ${P(N, -5)} Z" fill="url(#br)" stroke="#4a2e06" stroke-width="1"/>
      ${seams}
      <ellipse cx="${M[0]}" cy="${M[1]}" rx="${R}" ry="${ry}" transform="rotate(${rot} ${M[0]} ${M[1]})" fill="url(#th)" stroke="#f4d98a" stroke-width="3"/>
      <ellipse cx="${M[0]}" cy="${M[1]}" rx="${R - 2.5}" ry="${ry - 2}" transform="rotate(${rot} ${M[0]} ${M[1]})" fill="none" stroke="#5a3a08" stroke-width="1"/>
      </g>`;
  }
  let wasDown = false;
  const isDown = () => !!G && ang !== null && performance.now() > loadUntil && Math.abs(ang - G.aRest) > .2;
  const rec = () => lastRec && lastRec.el && lastRec.sig > .3 ? lastRec : null;
  let shownA = null, loop = 0;
  const next = (id, ms) => { const go = () => id === loop && frame(id); ms ? setTimeout(go, ms) : requestAnimationFrame(go); };
  function setA(a, smooth) { if (ang === null || !smooth || Math.abs(a - ang) < .0015) ang = a; else ang += (a - ang) * .18; if (ang === shownA) return; shownA = ang; rod.style.transform = `rotate(${ang}rad)`; }
  function frame(id) {
    if (shownEra !== "1900") return;
    if (!G || G.stale) { layout(); shownA = null; } if (!G) return next(id, 50);
    const s = rec(), now = performance.now(); let still = false;
    if (!drag) {
      let target = G.aRest;
      if (s && on && now > loadUntil && !s.done) { const d = s.el.duration, p = isFinite(d) && d > 0 ? s.el.currentTime / d : 0; target = G.aOut + (G.aIn - G.aOut) * Math.min(1, p); }
      setA(target, true); still = ang === target; arm.classList.toggle("down", target !== G.aRest);
      const dn = isDown(); if (dn !== wasDown) { wasDown = dn; update(); }   // Nadel setzt auf bzw. hebt ab: Ton an/aus
    }
    next(id, still ? 100 : 0);   // Arm in Ruhe oder nur langsam mit der Rille: zehnmal pro Sekunde nachsehen genügt
  }
  // Stelle auf der Platte: außen = Anfang, innen am Etikett = Ende
  const pAt = e => { const r = $("glass").getBoundingClientRect(), q = Math.hypot(((e.clientX - r.left) / G.z - G.cx) / G.rx, ((e.clientY - r.top) / G.z - G.cy) / G.ry); return Math.max(0, Math.min(1, (.96 - q) / (.96 - .44))); };
  // Daumen irgendwo auf Platte oder Arm: der Arm folgt dem Daumen (kein Plattenwechsel durch Antippen)
  const gl = $("glass");
  // Am Arm angefasst: der Arm dreht sich um seinen Fuß und bleibt dort unter dem Daumen, wo man ihn gegriffen hat.
  // Auf die Platte getippt: die Nadel springt an diese Stelle.
  let grip = null;
  const fAng = e => { const r = gl.getBoundingClientRect(); return Math.atan2((e.clientY - r.top) / G.z - G.py, (e.clientX - r.left) / G.z - G.px); };
  const onArm = e => { const r = gl.getBoundingClientRect(), x = (e.clientX - r.left) / G.z - G.px, y = (e.clientY - r.top) / G.z - G.py, a = ang ?? G.aRest, along = x * Math.cos(a) + y * Math.sin(a), across = -x * Math.sin(a) + y * Math.cos(a); return along > -20 && along < G.L + 22 && Math.abs(across) < 26; };
  const clampA = a => { const lo = Math.min(G.aOut, G.aIn) - .02, hi = Math.max(G.aOut, G.aIn) + .02; return Math.max(lo, Math.min(hi, a)); };
  const moveTo = e => setA(grip !== null ? clampA(fAng(e) - grip) : G.aOut + (G.aIn - G.aOut) * pAt(e), false);
  gl.addEventListener("pointerdown", e => {
    if (shownEra !== "1900" || !G || !rec()) return; e.stopImmediatePropagation(); e.preventDefault();
    if (!onArm(e) && rec().tracks[0].img) { const r = gl.getBoundingClientRect(), q = Math.hypot(((e.clientX - r.left) / G.z - G.cx) / G.rx, ((e.clientY - r.top) / G.z - G.cy) / G.ry); if (q < .42) { showLabel(rec().tracks[0]); return; } }   // aufs Etikett getippt: groß zeigen
    gl.setPointerCapture(e.pointerId);
    grip = onArm(e) ? fAng(e) - (ang ?? G.aRest) : null; drag = true; arm.classList.add("lift"); moveTo(e);
  }, true);
  gl.addEventListener("pointermove", e => { if (drag) moveTo(e); });
  const up = e => {
    if (!drag) return; drag = false; arm.classList.remove("lift"); const s = rec(), p = Math.max(0, Math.min(1, (ang - G.aOut) / (G.aIn - G.aOut)));
    // Arm ans Ende (aufs Etikett) gesetzt = Platte ist zu Ende: kurz vor Schluss anspielen, dann wechselt der Plattenwechsler wie sonst auch
    if (s) { const go = () => { const d = s.el.duration; if (!(isFinite(d) && d > 0)) return; s.el.currentTime = p > .96 ? Math.max(0, d - .4) : p * d; if (s.el.paused && on) s.el.play().catch(() => {}); }; s.el.readyState ? go() : s.el.addEventListener("loadedmetadata", go, {once: true}); sfx("flip"); }
  };
  gl.addEventListener("pointerup", up); gl.addEventListener("pointercancel", up);
  return {stale() { if (G) G.stale = true; }, start() { G = null; ang = null; next(++loop, 0); }, load(ms) { loadUntil = performance.now() + ms; wasDown = false; }, isDown: () => drag || isDown()};
})();
function showRecord(near) {   // aufgelegte Platte beschriften und im Stapel markieren
  const s = near && near.rec && Math.abs(near.pos - tune) < .002 ? near : null; if (s === lastRec) return; const prev = lastRec; lastRec = s;
  const dl = $("dload"), had = prev && !$("disc").classList.contains("empty");
  if (had) {   // alte Platte abnehmen: sie hebt sich vom Teller und gleitet zurück in den Stapel
    document.querySelectorAll(".dload.leaving").forEach(x => x.remove());
    const old = dl.cloneNode(true); old.removeAttribute("id"); old.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    old.classList.remove("loading"); old.classList.add("leaving"); dl.parentNode.append(old); setTimeout(() => old.remove(), 1300);
  }
  dl.classList.toggle("after", !!had);
  STATIONS.forEach(x => x.sleeve && x.sleeve.classList.toggle("out", x === s));
  $("disc").classList.toggle("empty", !s);
  if (s) { dl.classList.remove("loading"); void dl.offsetWidth; dl.classList.add("loading"); ARM.load(had ? 2300 : 1300); }
  if (s) {   // echtes Etikettenfoto der Schellackplatte, falls vorhanden – es dreht sich mit
    const t = s.tracks[0], d = document.querySelector("#disc .dlabel"), id = t.img && t.id.slice(3);   // das Foto zeigt nur das Etikett: es kommt in die Mitte der Platte
    d.classList.toggle("photo", !!t.img); d.style.backgroundImage = t.img ? `url("${t.img}"), url("https://archive.org/services/img/${id}")` : "";
  }
  if (s) { const t = s.tracks[0]; $("discTitle").textContent = recTitle(t); $("discSub").textContent = `${year} · ${s.tag}`; $("disc").style.setProperty("--h", s.sleeve ? s.sleeve.style.getPropertyValue("--h") : 0); s.sleeve && s.sleeve.scrollIntoView({block: "nearest", inline: "center", behavior: "smooth"}); }
}
function buildScale() {
  const E = ERAS.find(e => e.key === shownEra); let h = "";
  for (let i = 0; i <= 50; i++) h += `<i class="tick${i % 5 === 0 ? " maj" : ""}" style="left:${i * 2}%"></i>`;
  for (let i = 0; i <= 5; i++) { const x = E.range[0] + (E.range[1] - E.range[0]) * i / 5; h += `<span class="num${i === 0 ? " first" : i === 5 ? " last" : ""}" style="left:${i * 20}%">${Math.round(x)}</span>`; }
  const nS = STATIONS.length, rows = nS > 12 ? 3 : nS > 6 ? 2 : 1, gw = ($("glass").clientWidth || 360) * (nS > 30 ? 2 : 1), mw = Math.max(34, Math.round(gw * .8 / Math.max(1, nS - 1) * rows - 6));   // Platz pro Name, damit nichts überlappt
  STATIONS.forEach((s, i) => h += s.off ? "" : `<span class="stn${s.de || s.pri ? " de" : ""}${STATIONS.length > 30 && i % 2 && !s.pri ? " lo" : ""} row${STATIONS.length > 12 ? i % 3 : STATIONS.length > 6 ? i % 2 : 0}" style="left:${s.pos * 100}%" title="${esc(s.name)} · ${esc(s.tag)}"><span class="sn" style="max-width:${mw}px">${esc(s.name)}</span><small style="max-width:${mw}px">${esc(s.tag)}${s.de ? " · DE" : ""}</small></span>`);
  $("scale").classList.toggle("dense", STATIONS.length > 12); $("scale").classList.toggle("huge", STATIONS.length > 30); $("scale").innerHTML = h;
  const st = $("stack"); st.innerHTML = "";
  if (shownEra === "1900") STATIONS.forEach((s, i) => {
    const b = document.createElement("button"), hue = [...s.tracks[0].id].reduce((h, c) => h * 31 + c.charCodeAt(0) >>> 0, 7) % 360;
    // alte Papierhülle vom Flohmarkt: vergilbt, Ringabdruck der Platte, Flecken, eingerissene Ecke – jede etwas anders
    const r = k => ((hue * 9301 + k * 49297) % 233280) / 233280, heads = ["Schallplatte", "Sprechplatte", "Neueste Aufnahmen", "Disque", "Record", "Sprechmaschinen-Platte", "Phono-Haus"];
    b.className = "sleeve" + (r(5) < .35 ? " torn" : "") + (r(6) < .3 ? " dark" : "");
    [["--h", hue], ["--ph", 28 + r(1) * 18 | 0], ["--sx", 15 + r(2) * 70 + "%"], ["--sy", 15 + r(3) * 70 + "%"], ["--rot", (r(4) - .5) * 4 + "deg"], ["--st", .1 + r(7) * .25]].forEach(([k, v]) => b.style.setProperty(k, v));
    b.innerHTML = `<em>${heads[hue % heads.length]}</em><i>${i + 1}</i><span>${esc(s.name)}</span><small>${s.tag}${s.de ? " · deutsch" : ""}</small>`;
    b.title = recTitle(s.tracks[0]); b.onclick = () => goTo(s.pos); s.sleeve = b; st.append(b);
    if (s.tracks[0].img) {
      b.dataset.lab = `https://archive.org/services/img/${s.tracks[0].id.slice(3)}`; labelIO.observe(b);
      let tm = 0; b.addEventListener("pointerdown", () => { tm = setTimeout(() => { tm = -1; showLabel(s.tracks[0]); }, 550); });   // lange drücken: Etikett groß
      const stop = () => { if (tm > 0) clearTimeout(tm); }; b.addEventListener("pointerup", stop); b.addEventListener("pointerleave", stop); b.addEventListener("pointercancel", stop);
      b.addEventListener("click", e => { if (tm === -1) { e.stopImmediatePropagation(); tm = 0; } }, true); b.addEventListener("contextmenu", e => e.preventDefault());
    }   // Etikett im Hüllenloch, erst laden wenn sichtbar
  });
  lastRec = null;
  const keys = $("keys"); keys.innerHTML = ""; keys.classList.remove("presets");
  if (special === "live") return;   // Weltempfänger: keine Tasten, Favoriten liegen auf der Skalenwalze (Umschalter neben der Kugel)
  const n = STATIONS.length, picks = n <= 5 ? STATIONS : [0, 1, 2, 3, 4].map(i => STATIONS[Math.round(i * (n - 1) / 4)]);
  picks.forEach(s => { const b = document.createElement("button"); b.textContent = s.name; b.onclick = () => goTo(s.pos); keys.append(b); });
}
let goal = null, goalRun = 0, dir = 1;
function goTo(pos) {   // der Zielsender lädt schon, während die Nadel noch wandert
  const from = tune, t0 = performance.now(), run = ++goalRun; wantDe = false; if (pos !== from) dir = pos > from ? 1 : -1;
  goal = closest(pos) || null;
  (function step(t) { if (run !== goalRun) return; const p = clamp((t - t0) / 450); if (p >= 1) goal = null; tune = from + (pos - from) * (1 - Math.pow(1 - p, 3)); raw = tune; update(); if (p < 1) requestAnimationFrame(step); })(t0);
}

let wantDe = false;   // nach einem Jahreswechsel bei der nächsten deutschen Station anhalten (gibt es keine, bei der nächsten überhaupt)
function land() {   // nach dem Einschalten oder einem Jahreswechsel nicht im Rauschen stehen bleiben: die Nadel gleitet zum nächsten Sender
  if (wantDe && !settling && STATIONS.some(s => s.tracks.length)) {
    wantDe = false; const by = L => L.filter(s => s.tracks.length).sort((x, y) => Math.abs(x.pos - tune) - Math.abs(y.pos - tune))[0], d = !special && !goal && (by(STATIONS.filter(s => s.de)) || by(STATIONS));
    if (d && Math.abs(d.pos - tune) > .001) { if (on) goTo(d.pos); else { tune = raw = d.pos; update(); } saveHash(); return; }
  }
  const s = on && !settling && !goal && special !== "live" && closest(); if (s && s.q < .5) goTo(s.pos);
}
