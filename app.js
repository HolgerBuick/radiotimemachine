"use strict";
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- Sender, Epochen ----------
const STATIONS = [
  {k: "politik", name: "Politik", pos: .13}, {k: "nachrichten", name: "Nachrichten", pos: .37},
  {k: "geschichte", name: "Geschichte", pos: .63}, {k: "kultur", name: "Kultur", pos: .87}];
const ERAS = {
  "1920": {name: "Röhrenradio · Holzgehäuse", brand: "Æther", unit: v => Math.round(600 - v * 400) + " m", range: [600, 200], fmt: x => x + " m",
           hp: 320, lp: 2600, noise: .10, crackle: .5},
  "1950": {name: "Superhet mit magischem Auge", brand: "Orion", unit: v => Math.round(520 + v * 1090) + " kHz", range: [520, 1610], fmt: x => x,
           hp: 160, lp: 5200, noise: .055, crackle: .25},
  "1970": {name: "Stereo-Receiver · UKW", brand: "Tonmeister", unit: v => (87.5 + v * 20.5).toFixed(1) + " MHz", range: [88, 108], fmt: x => x,
           hp: 60, lp: 13000, noise: .022, crackle: .05},
  "1982": {name: "Digital-Tuner", brand: "T U N E R", unit: v => (87.5 + v * 20.5).toFixed(2) + " MHz", range: [88, 108], fmt: x => x,
           hp: 30, lp: 17000, noise: .01, crackle: 0}};
const eraOf = y => y < 1945 ? "1920" : y < 1965 ? "1950" : y < 1980 ? "1970" : "1982";

// ---------- Zustand ----------
let catalog = {}, on = false, year = 1950, tune = .5, vol = .6, ctx, nodes = {};
STATIONS.forEach(s => Object.assign(s, {q: 0, sig: 0, tracks: [], tok: 0, fail: 0}));

// ---------- Knöpfe ----------
function knob(el, get, set, {step = .01, spin = 270, onStart, onEnd}) {
  const draw = () => { el.style.setProperty("--a", (get() * spin - spin / 2) + "deg"); el.setAttribute("aria-valuenow", get().toFixed(3)); };
  // Drehen im Kreis: Winkel des Fingers um die Knopfmitte. Die Mitte wird bei JEDER Bewegung neu gemessen
  // und der Winkel des vorigen Punktes mit derselben Mitte berechnet, damit Layout-Wechsel keinen Sprung erzeugen.
  let lx, ly, drag = false;
  const angle = (x, y) => { const r = el.getBoundingClientRect(); return Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180 / Math.PI; };
  el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; drag = true; onStart && onStart(); e.preventDefault(); });
  el.addEventListener("pointermove", e => {
    if (!drag) return;
    let d = angle(e.clientX, e.clientY) - angle(lx, ly); lx = e.clientX; ly = e.clientY;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    set(clamp(get() + d / spin));
  });
  const end = () => { if (drag) { drag = false; onEnd && onEnd(); } };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  el.addEventListener("wheel", e => { e.preventDefault(); set(clamp(get() - Math.sign(e.deltaY) * step)); }, {passive: false});
  el.addEventListener("keydown", e => {
    const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key]; if (!d) return;
    e.preventDefault(); set(clamp(get() + d * step * (e.shiftKey ? 5 : 1)));
  });
  return draw;
}
const drawTune = knob($("kTune"), () => tune, v => { tune = v; update(); }, {step: .004, spin: 900});
const YEARS = [1920, 1990]; let yf = null; // yf: ungerundeter Knopfwert, sonst gehen kleine Drehungen verloren
const yv = () => yf ?? (year - YEARS[0]) / (YEARS[1] - YEARS[0]);
const drawYear = knob($("kYear"), yv, v => { yf = v; setYear(Math.round(YEARS[0] + v * (YEARS[1] - YEARS[0]))); drawYear(); }, {step: 1 / 70, spin: 720, onStart: () => yearDrag = true, onEnd: () => { yearDrag = false; skin(); }});
const drawVol = knob($("kVol"), () => vol, v => { vol = v; update(); }, {step: .04});
$("glass").addEventListener("pointerdown", e => {
  const mv = ev => { const r = $("glass").getBoundingClientRect(); tune = clamp((ev.clientX - r.left) / r.width); update(); };
  $("glass").setPointerCapture(e.pointerId); mv(e);
  const up = () => { $("glass").removeEventListener("pointermove", mv); $("glass").removeEventListener("pointerup", up); };
  $("glass").addEventListener("pointermove", mv); $("glass").addEventListener("pointerup", up);
});

// ---------- Skala ----------
function buildScale() {
  const era = ERAS[eraOf(year)], sc = $("scale"); let h = "";
  for (let i = 0; i <= 50; i++) h += `<i class="tick${i % 5 === 0 ? " maj" : ""}" style="left:${i * 2}%"></i>`;
  for (let i = 0; i <= 5; i++) { const x = era.range[0] + (era.range[1] - era.range[0]) * i / 5; h += `<span class="num${i === 0 ? " first" : i === 5 ? " last" : ""}" style="left:${i * 20}%">${Math.round(x)}</span>`; }
  STATIONS.forEach(s => h += `<span class="stn${s.tracks.length ? "" : " mute"}" style="left:${s.pos * 100}%">${s.name}<small>${era.unit(s.pos)}</small></span>`);
  sc.innerHTML = h;
  const keys = $("keys"); keys.innerHTML = "";
  STATIONS.forEach(s => { const b = document.createElement("button"); b.textContent = s.name; b.onclick = () => goTo(s.pos); keys.append(b); });
}
function goTo(pos) {
  const from = tune, t0 = performance.now();
  (function step(t) { const p = clamp((t - t0) / 600); tune = from + (pos - from) * (1 - Math.pow(1 - p, 3)); update(); if (p < 1) requestAnimationFrame(step); })(t0);
}

// ---------- Audio ----------
function initAudio() {
  ctx = new AudioContext();
  const n = nodes;
  n.hp = ctx.createBiquadFilter(); n.hp.type = "highpass"; n.lp = ctx.createBiquadFilter(); n.lp.type = "lowpass";
  n.master = ctx.createGain(); n.hp.connect(n.lp).connect(n.master).connect(ctx.destination);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .0008 ? 4 : 1); // Rauschen + Knistern
  n.noise = ctx.createGain(); n.noise.gain.value = 0;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(n.noise).connect(n.hp); src.start();
  n.whistle = ctx.createGain(); n.whistle.gain.value = 0; n.osc = ctx.createOscillator(); n.osc.connect(n.whistle).connect(n.hp); n.osc.start();
  STATIONS.forEach(s => { s.gain = ctx.createGain(); s.gain.gain.value = 0; s.gain.connect(n.hp); });
}
function applyEra() {
  if (!ctx) return; const e = ERAS[eraOf(year)], t = ctx.currentTime;
  nodes.hp.frequency.setTargetAtTime(e.hp, t, .1); nodes.lp.frequency.setTargetAtTime(e.lp, t, .1);
}
function whoosh() {
  document.body.classList.add("warp"); setTimeout(() => document.body.classList.remove("warp"), 900);
  if (!ctx || !on) return; const t = ctx.currentTime;
  nodes.lp.frequency.cancelScheduledValues(t); nodes.lp.frequency.setValueAtTime(250, t);
  nodes.lp.frequency.exponentialRampToValueAtTime(ERAS[eraOf(year)].lp, t + 1);
  nodes.boost = performance.now() + 900;
}
async function loadStation(s) {
  s.loading = true; const tok = ++s.tok, t = s.tracks[Math.random() * s.tracks.length | 0]; s.track = t; setStatus("Empfang …");
  let url = t.url, direct = false, cached = false;
  try {
    if (!window.caches) throw 0;
    const c = await caches.open("rtm-audio"); let r = await c.match(t.url); cached = !!r;
    if (!r) { r = await fetch(t.url); if (!r.ok) throw 0; await c.put(t.url, r.clone()); }
    url = URL.createObjectURL(await r.blob());
  } catch { direct = true; }
  if (tok !== s.tok) return;
  const el = new Audio(); el.src = url; el.preload = "auto";
  if (!direct) ctx.createMediaElementSource(el).connect(s.gain);
  el.addEventListener("loadedmetadata", () => { if (isFinite(el.duration) && el.duration > 240) el.currentTime = Math.random() * el.duration * .6; });
  el.addEventListener("ended", () => { s.el = null; s.loading = false; update(); });
  el.addEventListener("error", () => { s.el = null; s.loading = false; if (++s.fail > 3) { s.tracks = []; buildScale(); } update(); });
  s.el = el; s.direct = direct; s.loading = false;
  s.saved = direct ? "nur Stream (Speichern nicht möglich)" : cached ? "💾 lokal gespeichert" : "📡 gestreamt, jetzt lokal gespeichert";
  update();
}
function resetStations() {
  STATIONS.forEach(s => { s.tok++; if (s.el) { s.el.pause(); s.el = null; } s.loading = false; s.fail = 0; s.track = null; s.tracks = catalog[year]?.[s.k] || []; if (s.gain) s.gain.gain.value = 0; });
  buildScale(); update();
}

// ---------- Aktualisierung ----------
function update() {
  const era = ERAS[shownEra || eraOf(year)];
  $("needle").style.left = tune * 100 + "%"; drawTune(); drawYear(); drawVol();
  $("freq").textContent = era.unit(tune); $("year").textContent = year;
  let best = null, bq = 0;
  STATIONS.forEach(s => {
    const d = Math.abs(tune - s.pos); s.q = d >= .07 ? 0 : Math.pow(1 - d / .07, 1.6); s.sig = s.tracks.length ? s.q : 0;
    if (s.sig > bq) { bq = s.sig; best = s; }
  });
  document.querySelectorAll(".keys button").forEach((b, i) => b.classList.toggle("on", STATIONS[i].q > .85));
  $("eye").style.setProperty("--open", on ? bq : 0);
  document.querySelectorAll("#meter i").forEach((i, k, a) => i.classList.toggle("lit", on && bq * a.length > a.length - 1 - k));
  setStatus(!on ? "AUS" : bq > .5 ? "● EMPFANG" : bq > .05 ? "~ schwach" : "Rauschen");
  if (ctx && on) {
    const t = ctx.currentTime, master = vol * vol * 1.3;
    nodes.master.gain.setTargetAtTime(master, t, .05);
    STATIONS.forEach(s => {
      const g = s.sig * s.sig;
      if (s.direct && s.el) s.el.volume = clamp(g * vol); else s.gain.gain.setTargetAtTime(g, t, .04);
      if (s.q > .03 && s.tracks.length) {
        if (!s.el && !s.loading) loadStation(s); else if (s.el && s.el.paused) s.el.play().catch(() => {});
      } else if (s.el && !s.el.paused) s.el.pause();
    });
    const boost = nodes.boost && performance.now() < nodes.boost ? 2.5 : 1;
    nodes.noise.gain.setTargetAtTime(era.noise * (1 - .92 * bq * bq) * boost + .002, t, .05);
    const w = bq > .02 && bq < .55 ? Math.sin(Math.PI * bq / .55) * .02 : 0; // Pfeifen beim Abstimmen
    nodes.whistle.gain.setTargetAtTime(w, t, .03); nodes.osc.frequency.setTargetAtTime(300 + (1 - bq) * 2800, t, .03);
  }
  info(best, bq);
}
function setStatus(t) { $("status").textContent = t; }
function licenseBadge(l = "") {
  l = l.toLowerCase();
  return /publicdomain|pd|public domain|gemeinfrei/.test(l) ? "gemeinfrei" : /creativecommons|cc[ -]/.test(l) ? "Creative Commons" : "Lizenz unklar";
}
function info(best, bq) {
  const T = $("title"), M = $("meta");
  if (!on) { T.textContent = "Radio einschalten, am Jahresknopf drehen und Sender suchen."; M.textContent = ""; return; }
  if (best && bq > .5 && best.track) {
    const t = best.track; T.textContent = `${best.name} · ${t.title}`;
    const a = document.createElement("a"); a.href = t.source; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Quelle";
    M.innerHTML = `<span class="lic">${licenseBadge(t.license)}</span>`; M.append(a, " · " + (best.saved || ""));
  } else if (best && bq > .5) { T.textContent = `${best.name}: Empfang wird aufgebaut …`; M.textContent = ""; }
  else if (STATIONS.some(s => s.q > .5)) { T.textContent = "Dieser Sender schweigt in diesem Jahr – nur Rauschen."; M.textContent = ""; }
  else { T.textContent = `${year}: Zwischen den Sendern – drehe an der Sendersuche.`; M.textContent = ""; }
}

// ---------- Jahr, Ein/Aus ----------
let yTimer, yearDrag = false, shownEra = null;
// Der Skin (anderes Radiomodell) wechselt erst, wenn der Jahresknopf losgelassen wird; sonst springt der Knopf unter dem Finger weg.
function skin() {
  const k = eraOf(year), e = ERAS[k]; if (yearDrag) return;
  document.body.dataset.era = k; $("brand").textContent = e.brand; $("eraName").textContent = e.name;
  buildScale(); applyEra(); shownEra = k;
}
function setYear(y) {
  if (y === year) return; year = y;
  STATIONS.forEach(s => s.tracks = catalog[year]?.[s.k] || []); skin(); update();
  clearTimeout(yTimer); yTimer = setTimeout(function go() { if (yearDrag) { yTimer = setTimeout(go, 200); return; } whoosh(); resetStations(); saveHash(); }, 350);
}
$("power").onclick = () => {
  on = !on; document.body.classList.toggle("off", !on);
  if (on) { if (!ctx) initAudio(); ctx.resume(); applyEra(); whoosh(); resetStations(); }
  else { ctx && nodes.master.gain.setTargetAtTime(0, ctx.currentTime, .1); STATIONS.forEach(s => s.el && s.el.pause()); update(); }
};
function saveHash() {
  const near = STATIONS.find(s => s.q > .6); history.replaceState(null, "", `#${year}${near ? "/" + near.k : ""}`);
}
function readHash() {
  const m = location.hash.match(/^#(\d{4})(?:\/(\w+))?/); if (!m) return;
  year = clamp(+m[1], ...YEARS); yf = null; const s = STATIONS.find(x => x.k === m[2]); if (s) tune = s.pos;
}

// ---------- Katalog, PWA, Teilen ----------
async function loadCatalog() {
  try {
    const c = await (await fetch("catalog.json", {cache: "no-cache"})).json(); catalog = c;
    const n = Object.entries(c).filter(([k]) => /^\d+$/.test(k)).reduce((a, [, v]) => a + Object.values(v).reduce((b, l) => b + l.length, 0), 0);
    const d = c._meta?.updated ? new Date(c._meta.updated).toLocaleDateString("de-DE") : "";
    $("catinfo").textContent = `Katalog: ${n} Aufnahmen${d ? " · Stand " + d : ""}`;
  } catch { $("catinfo").textContent = "Katalog nicht erreichbar"; }
  STATIONS.forEach(s => s.tracks = catalog[year]?.[s.k] || []); buildScale(); update();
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

readHash(); const e0 = ERAS[eraOf(year)]; document.body.dataset.era = shownEra = eraOf(year);
$("brand").textContent = e0.brand; $("eraName").textContent = e0.name; buildScale(); update(); loadCatalog().then(resetStations);

// Radio an die Fenstergröße anpassen (größere Vorschau/Bildschirme → größeres Radio)
function fit() {
  const w = innerWidth, h = innerHeight;
  $("radio").parentElement.style.zoom = w <= 700 ? 1 : clamp(Math.min(w / 1000, h / 700), 1, 2.2, 1);
}
addEventListener("resize", fit); fit();
