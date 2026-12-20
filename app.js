"use strict";
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- Epochen / Modelle ----------
const KHZ = v => Math.round(520 + v * 1090) + " kHz", MTR = v => Math.round(600 - v * 400) + " m";
const MHZ = v => (87.5 + v * 20.5).toFixed(1) + " MHz", MHZ2 = v => (87.5 + v * 20.5).toFixed(2) + " MHz";
const ERAS = [
  {key: "1920", from: 1920, name: "Batterie-Empfänger im Holzkasten", brand: "Æther", max: 5, unit: MTR, range: [600, 200], hp: 420, lp: 2200, noise: .12},
  {key: "1931", from: 1931, name: "Kathedral-Radio", brand: "Nordlicht", max: 7, unit: MTR, range: [600, 200], hp: 300, lp: 2800, noise: .10},
  {key: "1939", from: 1939, name: "Bakelit-Kleinsuper", brand: "Weltklang", max: 8, unit: KHZ, range: [520, 1610], hp: 220, lp: 3600, noise: .08},
  {key: "1949", from: 1949, name: "Superhet mit magischem Auge", brand: "Orion", max: 11, unit: KHZ, range: [520, 1610], hp: 150, lp: 5500, noise: .055},
  {key: "1960", from: 1960, name: "Transistor-Koffergerät", brand: "Sonett", max: 8, unit: MHZ, range: [88, 108], hp: 200, lp: 5000, noise: .05},
  {key: "1970", from: 1970, name: "Stereo-Receiver, Teakgehäuse", brand: "Tonmeister", max: 14, unit: MHZ, range: [88, 108], hp: 60, lp: 13000, noise: .022},
  {key: "1980", from: 1980, name: "Digital-Tuner", brand: "T U N E R", max: 16, unit: MHZ2, range: [88, 108], hp: 30, lp: 17000, noise: .01}];
const eraOf = y => ERAS.filter(e => y >= e.from).pop();
const CATS = {politik: "Politik", nachrichten: "Nachrichten", geschichte: "Zeitgeschichte", kultur: "Kultur"};
const CITIES = ["Berlin", "Hamburg", "Leipzig", "München", "Wien", "Hilversum", "London", "Paris", "Luxemburg", "Beromünster", "Prag", "Warschau", "Rom",
  "Stockholm", "Kopenhagen", "Brüssel", "Straßburg", "Sottens", "Budapest", "Königsberg", "Köln", "Stuttgart", "Frankfurt", "Breslau", "Monte Ceneri", "Oslo"];

// ---------- Zustand ----------
let gate_ = 1, catalog = {}, on = false, year = 1949, tune = .5, tuneRaw = .5, vol = .6, tone = .5, squelch = 0, afc = false, ctx, nodes = {}, shownEra = "1949", STATIONS = [];

const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function buildStations() {
  const E = ERAS.find(e => e.key === shownEra), r = seeded(year * 7919 + 13);
  const groups = [];
  Object.keys(CATS).forEach(k => { const t = catalog[year]?.[k] || []; for (let i = 0; i < t.length; i += 3) groups.push({k, tracks: t.slice(i, i + 3)}); });
  for (let i = groups.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [groups[i], groups[j]] = [groups[j], groups[i]]; }
  groups.length = Math.min(groups.length, E.max);
  const cities = CITIES.slice(); for (let i = cities.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [cities[i], cities[j]] = [cities[j], cities[i]]; }
  const n = groups.length;
  STATIONS = groups.map((g, i) => ({k: g.k, tag: CATS[g.k], tracks: g.tracks, name: cities[i], pos: n > 1 ? .10 + .80 * i / (n - 1) : .5,
    q: 0, sig: 0, tok: 0, fail: 0, idx: r() * g.tracks.length | 0}));
  STATIONS.W = n > 1 ? Math.min(.045, .45 * .80 / (n - 1)) : .045;
}
function stopAll() {
  STATIONS.forEach(s => { s.tok++; clearTimeout(s.timer); s.timer = 0; if (s.el) { s.el.pause(); s.el = null; } if (s.gain) { s.gain.disconnect(); s.gain = null; } });
}

// Einrasten: Die Nadel springt magnetisch auf den nächsten Sender. tuneRaw ist die echte Knopfstellung.
function snapTo(v) {
  let b = null, bd = 1; STATIONS.forEach(s => { const d = Math.abs(v - s.pos); if (s.tracks.length && d < bd) { bd = d; b = s; } });
  return b && bd < .022 ? b.pos : v;
}
function setTune(v) { tuneRaw = clamp(v); tune = afc ? snapTo(tuneRaw) : tuneRaw; update(); }

// ---------- Knöpfe (Drehen im Kreis) ----------
function knob(el, get, set, {step = .01, spin = 270}) {
  const draw = () => { el.style.setProperty("--a", (get() * spin - spin / 2) + "deg"); el.setAttribute("aria-valuenow", get().toFixed(3)); };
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
const drawTune = knob($("kTune"), () => tuneRaw, setTune, {step: .004, spin: 900});
const drawSq = knob($("kSq"), () => squelch, v => { squelch = v; update(); }, {step: .05});
const drawTone = knob($("kTone"), () => tone, v => { tone = v; applyEra(); update(); }, {step: .05});
const drawVol = knob($("kVol"), () => vol, v => { vol = v; update(); }, {step: .04});
$("glass").addEventListener("pointerdown", e => {
  const g = $("glass"), mv = ev => { const r = g.getBoundingClientRect(); setTune((ev.clientX - r.left) / r.width); };
  g.setPointerCapture(e.pointerId); mv(e);
  const up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); };
  g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up);
});

// ---------- Skala ----------
function buildScale() {
  const E = ERAS.find(e => e.key === shownEra); let h = "";
  for (let i = 0; i <= 50; i++) h += `<i class="tick${i % 5 === 0 ? " maj" : ""}" style="left:${i * 2}%"></i>`;
  for (let i = 0; i <= 5; i++) { const x = E.range[0] + (E.range[1] - E.range[0]) * i / 5; h += `<span class="num${i === 0 ? " first" : i === 5 ? " last" : ""}" style="left:${i * 20}%">${Math.round(x)}</span>`; }
  STATIONS.forEach((s, i) => h += `<span class="stn row${STATIONS.length > 6 ? i % 2 : 0}" style="left:${s.pos * 100}%" title="${s.tag}">${s.name}<small>${s.tag}</small></span>`);
  $("scale").innerHTML = h; buildStickers();
  const keys = $("keys"); keys.innerHTML = "";
  const n = STATIONS.length, picks = n <= 5 ? STATIONS : [0, 1, 2, 3, 4].map(i => STATIONS[Math.round(i * (n - 1) / 4)]);
  picks.forEach(s => { const b = document.createElement("button"); b.textContent = s.name; b.onclick = () => goTo(s.pos); keys.append(b); });
}
function goTo(pos) {
  const from = tune, t0 = performance.now();
  (function step(t) { const p = clamp((t - t0) / 600); tuneRaw = tune = from + (pos - from) * (1 - Math.pow(1 - p, 3)); update(); if (p < 1) requestAnimationFrame(step); })(t0);
}

// ---------- Audio ----------
function initAudio() {
  ctx = new AudioContext(); const n = nodes;
  n.hp = ctx.createBiquadFilter(); n.hp.type = "highpass"; n.lp = ctx.createBiquadFilter(); n.lp.type = "lowpass";
  n.master = ctx.createGain(); n.hp.connect(n.lp).connect(n.master).connect(ctx.destination);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .0008 ? 4 : 1); // Rauschen + Knistern
  n.noise = ctx.createGain(); n.noise.gain.value = 0;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(n.noise).connect(n.hp); src.start();
  n.whistle = ctx.createGain(); n.whistle.gain.value = 0; n.osc = ctx.createOscillator(); n.osc.connect(n.whistle).connect(n.hp); n.osc.start();
}
const toneMul = () => Math.pow(2, (tone - .5) * 2);
function applyEra() {
  if (!ctx) return; const E = ERAS.find(e => e.key === shownEra), t = ctx.currentTime;
  nodes.hp.frequency.setTargetAtTime(E.hp, t, .1); nodes.lp.frequency.setTargetAtTime(Math.min(20000, E.lp * toneMul()), t, .1);
}
function whoosh() {
  document.body.classList.add("warp"); setTimeout(() => document.body.classList.remove("warp"), 900);
  if (!ctx || !on) return; const t = ctx.currentTime, E = ERAS.find(e => e.key === shownEra);
  nodes.lp.frequency.cancelScheduledValues(t); nodes.lp.frequency.setValueAtTime(250, t);
  nodes.lp.frequency.exponentialRampToValueAtTime(Math.min(20000, E.lp * toneMul()), t + 1); nodes.boost = performance.now() + 900;
}
async function loadStation(s) {
  if (!ctx) return;
  s.loading = true; s.live = true; const tok = ++s.tok, t = s.tracks[s.idx % s.tracks.length]; s.track = t;
  let url = t.url, direct = false, cached = false;
  try {
    if (!window.caches) throw 0;
    const c = await caches.open("rtm-audio"); let r = await c.match(t.url); cached = !!r;
    if (!r) { r = await fetch(t.url); if (!r.ok) throw 0; await c.put(t.url, r.clone()); }
    url = URL.createObjectURL(await r.blob());
  } catch { direct = true; }
  if (tok !== s.tok) return;
  const el = new Audio(); el.src = url; el.preload = "auto";
  if (!direct) { s.gain = s.gain || (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(nodes.hp); return g; })(); ctx.createMediaElementSource(el).connect(s.gain); }
  el.addEventListener("loadedmetadata", () => { if (isFinite(el.duration) && el.duration > 240) el.currentTime = Math.random() * el.duration * .6; });
  el.addEventListener("ended", () => { s.el = null; s.loading = false; s.idx++; loadStation(s); });   // Programm läuft live weiter
  el.addEventListener("error", () => { s.el = null; s.loading = false; s.idx++; if (++s.fail > 3) { s.tracks = []; s.sig = 0; } else loadStation(s); update(); });
  s.el = el; s.direct = direct; s.loading = false;
  s.saved = direct ? "nur Stream (Speichern nicht möglich)" : cached ? "💾 lokal gespeichert" : "📡 gestreamt, jetzt lokal gespeichert";
  update();
}

// ---------- Aktualisierung ----------
function update() {
  const E = ERAS.find(e => e.key === shownEra);
  $("needle").style.left = tune * 100 + "%"; drawTune(); drawTone(); drawSq(); drawVol();
  $("freq").textContent = E.unit(tune); $("year").textContent = year;
  $("yearSlider").value = year; $("dockEra").textContent = E.name;
  let best = null, bq = 0; const W = STATIONS.W || .045;
  STATIONS.forEach(s => {
    s.d = Math.abs(tune - s.pos); s.q = s.d >= W ? 0 : Math.pow(1 - s.d / W, 1.6); s.sig = s.tracks.length ? s.q : 0;
    if (s.sig > bq) { bq = s.sig; best = s; }
  });
  document.querySelectorAll("#keys button").forEach(b => b.classList.toggle("on", STATIONS.some(s => s.name === b.textContent && s.q > .85)));
  const thr = squelch * .85, gate = squelch < .03 ? 1 : clamp((bq - (thr - .05)) / .1);   // Rauschsperre: unter der Schwelle ist alles stumm
  gate_ = gate * gate * (3 - 2 * gate);
  const lvl = on ? bq : 0;
  $("eye").style.setProperty("--w", (1 - lvl) * 95 + "deg"); $("eye").style.setProperty("--lvl", lvl);
  $("smeter").style.setProperty("--s", (-48 + lvl * 96) + "deg");
  document.querySelectorAll("#meter i").forEach((i, k, a) => i.classList.toggle("lit", on && bq * a.length > a.length - 1 - k));
  $("status").textContent = !on ? "AUS" : squelch >= .03 && gate_ < .5 ? "Sperre" : bq > .5 ? "● EMPFANG" : bq > .05 ? "~ schwach" : "Rauschen";
  if (ctx && on) {
    const t = ctx.currentTime;
    nodes.master.gain.setTargetAtTime(vol * vol * 1.3 * gate_, t, .03);
    STATIONS.forEach(s => {
      const g = s.sig * s.sig;
      if (s.direct && s.el) s.el.volume = clamp(g * vol * gate_); else if (s.gain) s.gain.gain.setTargetAtTime(g, t, .04);
      if (s.d < .07 && !s.el && !s.loading && !s.timer && s.tracks.length)   // erst laden, wenn die Nadel kurz verweilt
        s.timer = setTimeout(() => { s.timer = 0; if (on && STATIONS.includes(s) && Math.abs(tune - s.pos) < .08 && !s.el) loadStation(s); }, 250);
      if (s.el && s.el.paused && (s.q > .03 || !s.parked)) { s.parked = false; s.el.play().catch(() => {}); }
    });
    const running = STATIONS.filter(s => s.el && !s.el.paused);   // höchstens 6 Sender laufen parallel
    running.sort((a, b) => b.d - a.d).slice(0, Math.max(0, running.length - 6)).forEach(s => { s.el.pause(); s.parked = true; });
    const boost = nodes.boost && performance.now() < nodes.boost ? 2.5 : 1;
    nodes.noise.gain.setTargetAtTime(E.noise * (1 - .92 * bq * bq) * boost + .002, t, .05);
    const w = bq > .02 && bq < .55 ? Math.sin(Math.PI * bq / .55) * .02 : 0; // Pfeifen beim Abstimmen
    nodes.whistle.gain.setTargetAtTime(w, t, .03); nodes.osc.frequency.setTargetAtTime(300 + (1 - bq) * 2800, t, .03);
  }
  info(best, bq);
}
function licenseBadge(l = "") {
  l = l.toLowerCase();
  return /publicdomain|public domain|gemeinfrei|^pd/.test(l) ? "gemeinfrei" : /creativecommons|^cc[ -]/.test(l) ? "Creative Commons" : "Lizenz unklar";
}
function info(best, bq) {
  const T = $("title"), M = $("meta");
  if (!on) { T.textContent = "Radio einschalten, mit dem Zeitregler unten ein Jahr wählen und Sender suchen."; M.textContent = ""; return; }
  if (best && bq > .5 && best.track) {
    const t = best.track; T.textContent = `${best.name} · ${best.tag} – ${t.title}`;
    const a = document.createElement("a"); a.href = t.source; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Quelle";
    M.innerHTML = `<span class="lic">${licenseBadge(t.license)}</span>`; M.append(a, " · " + (best.saved || ""));
  } else if (best && bq > .5) { T.textContent = `${best.name}: Empfang wird aufgebaut …`; M.textContent = ""; }
  else if (STATIONS.length === 0) { T.textContent = `${year}: In unserem Archiv gibt es für dieses Jahr noch keine Aufnahmen – nur Rauschen.`; M.textContent = ""; }
  else { T.textContent = `${year}: ${STATIONS.length} Sender empfangbar – drehe an der Sendersuche.`; M.textContent = ""; }
}

// ---------- Aufkleber an der Skala ----------
const NOTES_KEY = "rtm-notes", TAPES = ["#f4e9a8", "#fffdf4", "#cfe6f2", "#f6d3d3", "#d9efc9"];
const loadNotes = () => { try { return JSON.parse(localStorage.getItem(NOTES_KEY) || "{}"); } catch { return {}; } };
function buildStickers() {
  const box = $("stickers"); box.innerHTML = ""; const r = seeded(year * 31 + 5), picks = [];
  const pool = STATIONS.filter(s => s.tracks.length); for (let i = pool.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  pool.forEach(s => { if (picks.length < 5 && picks.every(p => Math.abs(p.pos - s.pos) > .14)) picks.push(s); });
  const word = {politik: "Reden!", nachrichten: "News", geschichte: "Zeitzeugen", kultur: "Hörspiel"}, tail = ["", "!", " ✓", " ★", " ?"];
  const add = (pos, text, mine, k) => {
    const e = document.createElement("span"); e.className = "sticker" + (mine ? " mine" : ""); e.textContent = text;
    e.style.left = pos * 100 + "%"; e.style.top = (k % 2 ? 4 : -9) + "px"; e.style.setProperty("--r", (r() * 7 - 3.5).toFixed(1) + "deg");
    e.style.setProperty("--tape", mine ? "#fff3a0" : TAPES[r() * TAPES.length | 0]); box.append(e); return e;
  };
  picks.forEach((s, k) => add(s.pos, r() < .4 ? word[s.k] : s.name + tail[r() * tail.length | 0], false, k));
  const mine = loadNotes()[year] || [];
  mine.forEach((n, i) => add(n.pos, n.text, true, i + 1).addEventListener("dblclick", e => {
    e.stopPropagation(); if (!confirm(`Aufkleber „${n.text}“ entfernen?`)) return;
    const all = loadNotes(); all[year].splice(i, 1); localStorage.setItem(NOTES_KEY, JSON.stringify(all)); buildStickers();
  }));
}
$("note").onclick = () => {
  const near = STATIONS.find(s => s.d < .03), t = prompt("Notiz für diese Stelle der Skala (Doppelklick auf den Zettel entfernt ihn):", near ? near.name : "");
  if (!t || !t.trim()) return;
  const all = loadNotes(); (all[year] = all[year] || []).push({pos: tune, text: t.trim().slice(0, 16)});
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(all)); } catch {} buildStickers();
};
$("afc").onclick = () => { afc = !afc; $("afc").classList.toggle("on", afc); $("afc").setAttribute("aria-pressed", afc); document.body.classList.toggle("afcon", afc); setTune(tuneRaw); };

// ---------- Jahr (Zeitmaschine), Ein/Aus ----------
let yTimer;
function skin() {
  const E = eraOf(year); shownEra = E.key; document.body.dataset.era = E.key;
  $("brand").textContent = E.brand; $("eraName").textContent = E.name;
}
function setYear(y) {
  y = clamp(Math.round(y), 1920, 1990); if (y === year) return;
  year = y; stopAll(); skin(); buildStations(); buildScale(); applyEra(); update();
  clearTimeout(yTimer); yTimer = setTimeout(() => { whoosh(); saveHash(); update(); }, 350);
}
$("yearSlider").addEventListener("input", e => setYear(+e.target.value));
document.querySelectorAll(".step").forEach(b => b.onclick = () => setYear(year + +b.dataset.d));
(function ticks() { let h = ""; for (let y = 1920; y <= 1990; y += 10) h += `<span style="left:${(y - 1920) / 70 * 100}%">${y}</span>`; $("ticks").innerHTML = h; })();
$("power").onclick = () => {
  on = !on; document.body.classList.toggle("off", !on);
  if (on) { if (!ctx) initAudio(); ctx.resume(); applyEra(); whoosh(); }
  else { ctx && nodes.master.gain.setTargetAtTime(0, ctx.currentTime, .1); STATIONS.forEach(s => s.el && s.el.pause()); }
  update();
};
function saveHash() { history.replaceState(null, "", `#${year}/${Math.round(tune * 1000)}`); }
function readHash() {
  const m = location.hash.match(/^#(\d{4})(?:\/(\d{1,4}))?/); if (!m) return;
  year = clamp(+m[1], 1920, 1990); if (m[2]) tune = tuneRaw = clamp(+m[2] / 1000);
}

// ---------- Katalog, PWA, Teilen ----------
async function loadCatalog() {
  try {
    const c = await (await fetch("catalog.json", {cache: "no-cache"})).json(); catalog = c;
    const n = Object.entries(c).filter(([k]) => /^\d+$/.test(k)).reduce((a, [, v]) => a + Object.values(v).reduce((b, l) => b + l.length, 0), 0);
    const d = c._meta?.updated ? new Date(c._meta.updated).toLocaleDateString("de-DE") : "";
    $("catinfo").textContent = `Katalog: ${n} Aufnahmen${d ? " · Stand " + d : ""}`;
  } catch { $("catinfo").textContent = "Katalog nicht erreichbar"; }
  buildStations(); buildScale(); update();
}
if ("serviceWorker" in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(r => setInterval(() => r.update(), 36e5));
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) $("updated").hidden = false; });
}
let deferred;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").hidden = false; });
$("install").onclick = async () => { deferred.prompt(); await deferred.userChoice; $("install").hidden = true; };
$("share").onclick = async () => {
  saveHash(); const d = {title: "Radio-Zeitmaschine", text: "Dreh das Radio in ein anderes Jahr.", url: location.href};
  if (navigator.share) navigator.share(d).catch(() => {}); else { await navigator.clipboard.writeText(d.url); $("share").textContent = "✔ Link kopiert"; }
};

readHash(); skin(); buildStations(); buildScale(); update(); loadCatalog();
