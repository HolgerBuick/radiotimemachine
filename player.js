"use strict";
// Ton: laden, abspielen, Lautstärke, Empfang, Anzeige des Laufenden.
// app.js, dial.js, player.js und ui.js teilen sich die globalen Namen und werden in dieser Reihenfolge geladen.
// ---------- Audio ----------
function initAudio() {
  ctx = new AudioContext(); const n = nodes; ctx.onstatechange = () => ctx.state === "interrupted" || setTimeout(wake, 300);
  n.hp = ctx.createBiquadFilter(); n.hp.type = "highpass"; n.lp = ctx.createBiquadFilter(); n.lp.type = "lowpass";
  n.master = ctx.createGain(); n.limit = ctx.createDynamicsCompressor(); Object.entries({threshold: -8, knee: 6, ratio: 12, attack: .004, release: .2}).forEach(([k, v]) => n.limit[k].value = v);
  n.hp.connect(n.lp).connect(n.limit).connect(n.master).connect(ctx.destination);   // der Begrenzer fängt Spitzen ab, wenn leise Aufnahmen angehoben werden
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .0008 ? 4 : 1); // Rauschen + Knistern
  n.noise = ctx.createGain(); n.noise.gain.value = 0;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(n.noise).connect(n.hp); src.start();
  n.whistle = ctx.createGain(); n.whistle.gain.value = 0; n.osc = ctx.createOscillator(); n.osc.connect(n.whistle).connect(n.hp); n.osc.start();
}
// ---------- Warten: Glühfaden um den Einschaltknopf und ein ganz leiser, langsam wiederkehrender Ton, solange ein Sender noch unterwegs ist ----------
const BUSY = (() => {
  let since = 0, timer = 0, n = 0;
  function tick() {   // Ring nach 0,3 s, Ton erst nach 0,9 s: kurze Wechsel bleiben ungestört
    const ms = performance.now() - since; document.body.classList.add("busy");
    if (ms > 850 && ctx && ctx.state === "running") {
      const t = ctx.currentTime + .02, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = n++ % 2 ? 587 : 440;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.04, t + .18); g.gain.exponentialRampToValueAtTime(.0005, t + 1.1);
      o.connect(g).connect(nodes.hp); o.start(t); o.stop(t + 1.15); me.tones++;
    }
    timer = setTimeout(tick, ms < 850 ? 600 : 1500);
  }
  const me = {tones: 0, set(w) {
    if (w === !!since) return; clearTimeout(timer);
    if (w) { since = performance.now(); n = 0; timer = setTimeout(tick, 300); } else { since = 0; document.body.classList.remove("busy"); }
  }};
  return me;
})();
// ---------- Gleiche Lautstärke: misst laufend, wie laut eine Aufnahme ist, und regelt sie langsam auf ein gemeinsames Maß ----------
const LEVEL = new Map(), LOUD = .11, levBuf = new Float32Array(2048);
function leveler(s, src, t) {
  const g = ctx.createGain(), a = ctx.createAnalyser(); a.fftSize = 2048; src.connect(g); src.connect(a); g.connect(s.gain);
  g.gain.value = LEVEL.get(t.id) || 1; s.lev = {g, a, id: t.id, avg: 0, n: 0, el: s.el};
}
setInterval(() => {
  if (!on || !ctx || ctx.state !== "running") return;
  STATIONS.forEach(s => {
    const L = s.lev; if (!L || !s.el || s.el.paused || s.sig < .03) return;
    L.a.getFloatTimeDomainData(levBuf); let p = 0; for (const v of levBuf) p += v * v; p /= levBuf.length;
    if (p < 1e-5) return;   // Stille und reines Grundrauschen nicht hochziehen
    L.n++; L.avg += (p - L.avg) / Math.min(L.n, 40);   // gleitender Mittelwert über rund 8 Sekunden
    if (L.n < 3) return; const k = clamp(LOUD / Math.sqrt(L.avg), .35, 4); L.g.gain.setTargetAtTime(k, ctx.currentTime, L.n < 15 ? .25 : 1.5); LEVEL.set(L.id, k);
  });
}, 200);
// ---------- Schalltrichter und Membran bewegen sich mit dem Ton (nur wenn er wirklich läuft und messbar ist) ----------
const PULSE = (() => {
  const buf = new Float32Array(1024), calm = matchMedia("(prefers-reduced-motion:reduce)"), horn = $("horn"), cones = [...document.querySelectorAll(".speaker i")], me = {live: false, v: 0, start};
  let raf = 0, env = 0, t0 = 0;
  const soon = () => { raf = setTimeout(() => requestAnimationFrame(step), 22); };   // rund 30 Bilder pro Sekunde, dazwischen darf das Gerät ruhen
  const source = () => { const s = !me.off && on && !document.hidden && !calm.matches && ctx && ctx.state === "running" && nearest(); return s && s.lev && s.started && s.el && !s.el.paused && s.sig > .3 && (shownEra !== "1900" || ARM.isDown()) ? s : null; };
  function start() { if (!raf && source()) raf = requestAnimationFrame(step); }
  function step(t) {
    const s = source(); let x = 0;
    if (s) { s.lev.a.getFloatTimeDomainData(buf); for (const v of buf) x += v * v; x = clamp(Math.sqrt(x / buf.length) * s.lev.g.gain.value / LOUD / 2.2); }
    const dt = Math.min(100, t - t0 || 16); t0 = t; env += (x - env) * (1 - Math.exp(-dt / (x > env ? 25 : 140)));   // schnell hinaus, langsamer zurück
    if (!s && env < .01) { env = 0; raf = 0; } else soon();
    const v = me.v = env * Math.sqrt(vol) * 1.2, shake = Math.sin(t * .06) * v; me.live = raf > 0;   // leiser gedreht = weniger Bewegung
    if (shownEra === "1900") horn.style.transform = raf ? `rotate(${(shake * .7).toFixed(3)}deg) scale(${(1 + v * .022).toFixed(4)})` : "";
    else { const cloth = shownEra === "1931"; cones.forEach(c => { c.style.transform = raf ? `scale(${(1 + v * (cloth ? .022 : .16) + shake * .01).toFixed(4)})` : ""; c.style.opacity = raf && !cloth ? (.45 + v * .55).toFixed(3) : ""; }); }
  }
  document.addEventListener("visibilitychange", start); return me;
})();
// ---------- Pausenzeichen: jeder Sender hat ein eigenes kleines Klangmotiv zwischen zwei Aufnahmen (frei erfunden, nicht historisch) ----------
function chime(s) {
  const r = seeded(phase(s)), root = 392 * Math.pow(2, (r() * 5 | 0) / 12), steps = [0, 4, 7, 12, 9], t0 = ctx.currentTime + .15, n = 4 + (r() * 2 | 0); let last = -1;
  for (let i = 0; i < n; i++) {
    let k = r() * steps.length | 0; if (k === last) k = (k + 1) % steps.length; last = i === n - 1 ? 0 : k; const f = root * Math.pow(2, steps[last] / 12), at = t0 + i * .42;
    [[1, .16], [2.76, .035], [5.4, .012]].forEach(([m, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .008); g.gain.exponentialRampToValueAtTime(.0004, at + 1.5 / Math.sqrt(m)); o.connect(g).connect(nodes.hp); o.start(at); o.stop(at + 1.6); });
  }
  return n * 420 + 500;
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
// Server, die nur ohne Klangfilter abspielbar sind. Gemerkt wird ein Server erst, wenn es ohne Filter nachweislich klappt;
// ein einzelner Ladefehler darf den Filter nicht dauerhaft abschalten. Das Internet Archive erlaubt den Filter immer.
const NOCORS = (() => { try { localStorage.removeItem("rtm-nocors"); return new Set(JSON.parse(localStorage.getItem("rtm-nocors2") || "[]")); } catch { return new Set(); } })();
function noCors(host) { if (!host || /(^|\.)archive\.org$/.test(host) || NOCORS.has(host)) return; NOCORS.add(host); try { localStorage.setItem("rtm-nocors2", JSON.stringify([...NOCORS].slice(-300))); } catch {} }
// ---------- Offline gespeicherte Aufnahmen: nur auf ausdrücklichen Wunsch, nichts wird heimlich ein zweites Mal geladen ----------
const SAVED = new Set(), SAVING = new Map(), SAVE_MAX = 200e6;
(async () => { try { await caches.delete("rtm-audio"); (await (await caches.open("rtm-saved")).keys()).forEach(k => SAVED.add(k.url)); redrawSaves(); } catch {} })();
const redrawSaves = () => document.querySelectorAll(".save").forEach(b => b.draw());
const roughMB = t => Math.max(1, Math.round(dur(t) * 16000 / 1e6));   // Schätzung: die meisten Aufnahmen haben rund 128 kbit/s
async function saveTrack(t) {
  const c = new AbortController(), job = {c, p: 0}; SAVING.set(t.url, job); redrawSaves();
  try {
    const r = await fetch(t.url, {signal: c.signal}), n = +r.headers.get("content-length") || 0; if (!r.ok || n > SAVE_MAX) throw 0;
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; if (got > SAVE_MAX) throw 0; const p = n ? got / n : 0; if (p - job.p >= .01) { job.p = p; redrawSaves(); } }
    if (!got || n && got < n) throw 0;
    const type = r.headers.get("content-type") || "audio/mpeg"; await (await caches.open("rtm-saved")).put(t.url, new Response(new Blob(parts, {type}), {headers: {"content-type": type, "content-length": got}}));
    SAVED.add(new URL(t.url, location.href).href); if (!kept(t)) keep(t); try { navigator.storage.persist(); } catch {}
  } catch { if (!c.signal.aborted) job.err = true; c.abort(); }
  SAVING.delete(t.url); if (job.err) { SAVING.set(t.url, job); setTimeout(() => { if (SAVING.get(t.url) === job) SAVING.delete(t.url); redrawSaves(); }, 4000); }
  document.querySelectorAll(".star").forEach(b => b.draw()); keepSync(); redrawSaves();
}
const isSaved = t => SAVED.has(new URL(t.url, location.href).href);
async function dropSaved(t) { SAVED.delete(new URL(t.url, location.href).href); try { await (await caches.open("rtm-saved")).delete(t.url); } catch {} keepSync(); redrawSaves(); }
function saveBtn(t) {
  const b = document.createElement("button"); b.className = "star save";
  b.draw = () => { const j = SAVING.get(t.url), k = isSaved(t); b.textContent = j ? j.err ? "Speichern nicht möglich" : `lädt ${Math.round(j.p * 100)} % – abbrechen` : k ? "✓ offline – löschen" : `Offline speichern (ca. ${roughMB(t)} MB)`; b.classList.toggle("on", k); };
  b.onclick = () => { const j = SAVING.get(t.url); if (j) j.c.abort(); else if (isSaved(t)) dropSaved(t); else saveTrack(t); }; b.draw(); return b;
}
// Vorladen mit wenig Datenvolumen: Nachbarsender holen mit preload="metadata" nur Kopfdaten und den ersten Ton an der Sendestelle
// (rund 0,15 MB statt mehrerer MB). Nur wenn der Browser das Vorladen ganz verweigert (manche Handys), spielt der Sender kurz stumm an.
// Ohne CORS darf der Browser bei gesperrten Sendern (401) nach einem Passwort fragen. Darum erst mit fetch ohne Anmeldedaten anklopfen:
// Eine Fehlerseite ist sofort zu Ende geladen, ein echter Stream hört nicht auf.
const ALIVE = new Set();
const probe = url => ALIVE.has(url) ? Promise.resolve(true) : new Promise(res => {
  const c = new AbortController(), name = new URL(url, location.href).href; let po = null, over = false; const t0 = performance.now() - 1;   // Meldungen früherer Versuche mit derselben Adresse zählen nicht
 
  const done = v => { if (over) return; over = true; clearTimeout(t); po && po.disconnect(); c.abort(); if (v) ALIVE.add(url); res(v); }, t = setTimeout(done, 7000, false);
  try { po = new PerformanceObserver(l => l.getEntries().some(e => e.name === name && e.initiatorType === "fetch" && e.startTime >= t0) && done(false)); po.observe({type: "resource"}); } catch {}
  fetch(url, {mode: "no-cors", credentials: "omit", cache: "no-store", signal: c.signal}).then(() => setTimeout(done, 600, true), () => done(false));
});
// Livesender, die nicht senden, verschwinden für sechs Stunden von der Skala; in der Liste kann man sie trotzdem antippen.
const DEAD = (() => { try { return new Map(JSON.parse(localStorage.getItem("rtm-dead") || "[]")); } catch { return new Map(); } })();
const isDead = id => Date.now() - (DEAD.get(id) || 0) < 216e5;
const keepDead = () => { try { localStorage.setItem("rtm-dead", JSON.stringify([...DEAD].filter(([k]) => isDead(k)).slice(-800))); } catch {} };
let chosen = null, skips = 0, netOk = -1e6;   // chosen: in der Liste angetippter Sender, der bekommt mehr Geduld; skips: Zeitüberschreitungen in Folge
async function dropStation(s, brief) {   // brief: nur für 20 Minuten, z. B. wenn er bloß zu langsam war
  if (special !== "live" || !s.tracks.length || navigator.onLine === false) return;
  if (performance.now() - netOk > 15000) { if (!await GLOBE.online()) return; netOk = performance.now(); }   // eigenes Netz weg: der Sender kann nichts dafür
  if (special !== "live" || !STATIONS.includes(s) || s.started || !s.tracks.length) return;
  const here = s === want, to = dir; release(s); s.off = s.tracks; s.tracks = []; s.cool = 0; DEAD.set(s.uuid, Date.now() - (brief ? 204e5 : 0)); keepDead(); if (s.uuid === chosen) chosen = null; buildScale();
  if (here && on) jump(to, s.pos); update();
}
// Kundschafter: während ein Sender spielt, wird bei den nächsten auf der Skala kurz angeklopft (einmal je Sender). Tote sind so schon weg,
// bevor man dort ankommt; um die direkten Nachbarn kümmert sich das Vorladen.
function scout() {
  if (special !== "live" || !on || !want || document.hidden || navigator.connection?.saveData || !(want.started || performance.now() - wantAt > 1500)) return;
  const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(want), n = L.length; if (n < 4) return;
  let free = 2 - L.filter(s => s.asking).length;
  for (const k of [2, 3, -2, 4, 5, -3]) {
    const s = L[((i + k * dir) % n + n) % n]; if (free < 1) return;
    if (s === want || s.okAt || s.asking || s.el || s.loading || s.askAt > performance.now()) continue;
    free--; s.asking = performance.now();
    probe(s.tracks[0].url).then(ok => {
      s.asking = 0; if (!STATIONS.includes(s) || s.started) return;
      if (ok) { s.okAt = performance.now(); s.doubt = 0; } else { s.doubt = (s.doubt || 0) + 1; s.askAt = performance.now() + 2500; if (s.doubt > 1 && s !== want) dropStation(s); }
      scout();
    });
  }
}
const shaky = s => { const t = performance.now(); return special === "live" && !(s.el && s.el.readyState > 1) && !!(s.bgFail || s.doubt || (s.asking && t - s.asking > 2500) || (!s.okAt && (s.el || s.loading) && t - s.t0 > 2500)); };   // meldet sich nicht oder nur zäh
function revive(x) { chosen = x.uuid; DEAD.delete(x.uuid); keepDead(); const s = STATIONS.find(t => t.uuid === x.uuid); if (s && s.off) { s.tracks = s.off; s.off = null; s.bgFail = s.doubt = s.fail = 0; buildScale(); } }
// Live-Sender mancher Dienste beginnen jede Verbindung mit Werbung (passend zum Land des Hörers). Als Nachbarn laufen sie deshalb stumm
// so lange vor, bis die Werbung vorbei sein dürfte, und warten dann angehalten hinter ihr. Kostet rund 0,1 MB je Sender.
const ADS = {sec: 6, re: /(^|\.)(zeno\.fm|zenolive\.com|streamtheworld\.com|amperwave\.net|live365\.com|ihrhls\.com|revma\.com)$/};
const hasAds = t => { try { return !!t.live && ADS.re.test(new URL(t.url).hostname); } catch { return false; } };
function standBy(s, el) {
  if (on && s !== want && hasAds(s.track) && !navigator.connection?.saveData) {
    s.adRun = true; el.addEventListener("timeupdate", () => { if (s.el === el && s.adRun && s.warm && el.currentTime >= ADS.sec) { coolDown(s); update(); } });
    warmUp(s, el); return;
  }
  const look = n => setTimeout(() => {
    if (s.el !== el || s.started || !el.paused || el.readyState > 1) return;
    if (el.networkState === 2 && n < 8) return look(n + 1);   // lädt noch
    if (!s.warm) warmUp(s, el);
  }, 700); look(0);
}
function warmUp(s, el) {
  s.warm = true; el.muted = true;
  Promise.resolve(el.play()).catch(() => { if (s.el === el && s.warm) coolDown(s); });
}
function coolDown(s, keep) { s.warm = s.adRun = false; if (!s.el) return; if (!keep) s.el.pause(); s.el.muted = false; }
async function loadStation(s, cont = false) {   // cont: nächste Aufnahme von vorn; sonst dort einsteigen, wo die Sendeuhr steht
  if (!ctx) return; let seek = 0;
  s.resumed = s.resumeAt != null;
  if (s.resumed) { seek = s.resumeAt; s.resumeAt = null; if (clocked(s)) airNow(s, s.idx %= s.tracks.length, seek); }   // genau dort weiter, wo es unterbrochen wurde
  else if (!cont && clocked(s)) { const a = onAir(s); s.idx = a.i; seek = a.off < 4 || !s.tracks[a.i].d ? 0 : a.off; }   // ohne bekannte Länge (Sendeuhr rechnet mit 10 min) lieber von vorn, sonst landet man am Ende
  s.loading = true; s.live = true; s.from = seek; const tok = ++s.tok, t = s.tracks[s.idx % s.tracks.length]; s.track = t; s.t0 = performance.now(); s.status = "lädt …";
  let url = t.u2 || t.url, cached = false, viaDirect = !!t.u2;   // u2 = direkte Server-Adresse (spart die langsame archive.org-Weiterleitung)
  try {   // schon lokal gespeichert?
    if (window.caches && isSaved(t)) { const r = await (await caches.open("rtm-saved")).match(t.url); if (r) { url = URL.createObjectURL(await r.blob()); cached = true; } }
  } catch {}
  if (tok !== s.tok) return;
  const next = reason => {
    if (s.el) killEl(s.el); s.el = null; s.loading = false;
    if (reason && navigator.onLine === false && !cached) {
      const j = s.tracks.findIndex(isSaved); if (j >= 0) { s.idx = j; loadStation(s, true); if (clocked(s)) airNow(s, j); return; }   // ohne Netz: gespeicherte Aufnahme dieses Senders spielen
      s.resumeAt = seek; s.cool = performance.now() + 4000; s.status = "Keine Internetverbindung"; update(); return; }   // kein Netz: Stelle merken statt Aufnahmen zu überspringen
    if (t.live && s !== want) { release(s); s.quiet = true; s.bgFail = (s.bgFail || 0) + 1; s.cool = performance.now() + (s.bgFail < 2 ? 4000 : 60000); if (s.bgFail > 1) dropStation(s); else setTimeout(update, 4050); return; }   // Fehler beim Vorladen: kein Urteil über den Sender, beim Einstellen wird frisch verbunden
    if (t.live && reason && (s.okAt || s.uuid === chosen) && ++s.fail < 2) { s.cool = performance.now() + 1000; s.status = "neuer Versuch …"; setTimeout(update, 1030); update(); return; }   // ein Livesender, der schon einmal ging, bekommt einen zweiten Versuch; unbekannte nicht
    s.idx = (s.idx + 1) % s.tracks.length;
    if (reason) {
      t.bad = true; s.status = reason;
      if (++s.fail > 3 || s.tracks.length < 2) { s.fail = 0; s.cool = performance.now() + (t.live ? 10000 : 20000); s.tracks.forEach(x => delete x.bad); s.status = "Sender gestört – neuer Versuch gleich"; update(); if (t.live) dropStation(s, true); return; }
    }
    if (!reason && on && !special && s.sig > .5 && !document.hidden && clocked(s) && year >= 1923 && !(t.p === "c" && s.tracks[s.idx].p === "c") && !(t.ser && t.ser === s.tracks[s.idx].ser)) {   // Pausenzeichen, dann die nächste Aufnahme (im Hintergrund ohne Pause, sonst hält das Handy die App an)
      s.loading = true; s.started = false; s.track = null; s.status = ""; s.chime = true; airNow(s, s.idx); const k = ++s.tok; setTimeout(() => { if (k !== s.tok) return; s.chime = false; wantAt = performance.now(); loadStation(s, true); airNow(s, s.idx); }, chime(s)); update(); return;
    }
    loadStation(s, true); if (clocked(s)) airNow(s, s.idx);
  };
  const host = (() => { try { return new URL(t.url, location.href).host; } catch { return ""; } })();
  const direct = () => {   // ohne Klangfilter; Livesender nur, wenn dort wirklich gesendet wird
    if (!t.live || cached) return start(false);
    s.el = null; s.loading = true; probe(url).then(ok => { if (tok === s.tok) ok ? start(false) : next("Sender nicht erreichbar"); });
  };
  const start = viaGraph => {
    let dead = false; const el = new Audio(); if (viaGraph && !cached) el.crossOrigin = "anonymous"; el.preload = on && s === want ? "auto" : "metadata"; el.src = url;
    if (viaGraph) {
      s.gain = s.gain || (() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(nodes.hp); return g; })();
      leveler(s, ctx.createMediaElementSource(el), t);
    }
    s.el = el; s.direct = !viaGraph; s.loading = false;
    if (seek) {   // gleich an der Sendestelle einsteigen; die Datei muss dafür nicht von vorn geladen werden
      const at = () => isFinite(el.duration) && el.duration > 0 ? Math.max(0, Math.min(seek, el.duration - 5)) : seek;
      try { el.currentTime = seek; } catch {}
      el.addEventListener("loadedmetadata", () => { if (s.from && Math.abs(el.currentTime - at()) > 3) try { el.currentTime = at(); } catch {} });
    }
    let ready = 0; el.addEventListener("canplay", () => { if (!ready) { s.bgFail = s.doubt = 0; s.okAt = performance.now(); ready = performance.now(); setTimeout(update, 0); } });   // Platten: Wartezeit auf die Nadel zählt nicht als Ladezeit
    el.addEventListener("playing", () => {
      if (s.el !== el) return; if (s.warm && s.adRun) { if (!viaGraph) noCors(host); return; } if (s.warm) { coolDown(s); update(); return; }   // nur vorgeladen: bereit, aber still
      if (!s.started) { const w = Math.max(0, (s.rec && ready || performance.now()) - (cont ? s.t0 : wantAt)) / 1000, sec = w.toFixed(1).replace(".", ","); s.status = cached ? "offline gespeichert" : ""; $("loadinfo").textContent = `Ladezeit zuletzt: ${sec} s${cached ? " (lokal gespeichert)" : s.from ? " (Einstieg mitten in der Aufnahme)" : " (vom Anfang)"}`; }
      s.started = true; s.fail = 0; s.waitSince = 0; skips = 0; if (!viaGraph) noCors(host); update();
    });
    el.addEventListener("ended", () => { if (dead || tok !== s.tok) return; s.started = false;
      if (s.rec) { if (s.sig > .5) setTimeout(() => { if (s.sig > .5) jump(1); }, 1500); s.done = true; return; }   // Plattenwechsler: nächste Platte auflegen
      next(); });   // Programm läuft live weiter
    el.addEventListener("error", () => {
      if (tok !== s.tok || dead) return; dead = true;
      if (s.started && !cached && performance.now() - (s.againAt || -1e6) > 30000) { again(s, el.currentTime); return; }   // Verbindung mitten im Spielen abgerissen
      el.pause(); el.removeAttribute("src");
      if (viaDirect && !cached && !s.started) { viaDirect = false; url = t.url; start(viaGraph); return; }   // direkter Link veraltet: normalen Link nehmen
      if (viaGraph && !cached && !s.started && !(t.live && el.currentTime > 0)) { direct(); return; }   // ohne CORS-Anfrage noch einmal versuchen
      s.started = false; next("Datei nicht abrufbar – nächste Aufnahme");
    });
    if (on && s === want && s.sig > .03 && (!s.rec || ARM.isDown())) { s.heard = true; el.play().catch(() => {}); }   // sonst startet ihn update(), sobald er hörbar wird
    else if (s !== want || !on || s.rec) standBy(s, el);
    update();
  };
  if (NOCORS.has(host)) direct(); else start(true);
}

// ---------- Aktualisierung ----------
function update() {
  if (typeof seiteNeu === "function" && typeof seiteStand === "string") try { seiteNeu(); } catch {}   // feste Senderliste am Rechner (ui.js) geht mit
  const E = ERAS.find(e => e.key === shownEra);
  const near = closest();
  if (near) near.d = Math.abs(near.pos - tune);
  if (clocked(near) && !near.el && !near.loading && near.resumeAt == null) near.idx = onAir(near).i;
  if (document.activeElement !== $("volSlider")) $("volSlider").value = vol;
  $("needle").style.left = tune * 100 + "%"; drawTune(); drawTone(); drawVol();
  $("freq").textContent = E.unit(tune); $("year").textContent = !special ? "Jahr" : special === "live" ? "● " + new Date().toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit", year: "2-digit"}) : MOMENTS[special] ? (near && near.d < .03 && (near.track || near.tracks[0]).date && /^\d{4}-\d\d-\d\d/.test((near.track || near.tracks[0]).date) ? (near.track || near.tracks[0]).nodate ? near.name : (near.track || near.tracks[0]).date.slice(0, 10).split("-").reverse().join(".") : MOMENTS[special].shown) : MODE_TXT[special].year;
  $("year").classList.toggle("long", $("year").textContent.length > 7);
  try { DRUM.sync(); } catch {} $("dockEra").textContent = special ? modeTxt(special).dock : E.name;
    document.querySelector(".dock").classList.toggle("special", !!special);
  if (shownEra === "1900") showRecord(near);
  if (special === "live") GLOBE.mark(near && Math.abs(near.pos - tune) < .03 ? near.uuid : null);
  $("stnWord").textContent = shownEra === "1900" ? "Platte" : shownEra === "antike" ? "Rolle" : "Sender";
  { const L = STATIONS.filter(s => s.tracks.length), i = near && Math.abs(near.pos - tune) < .03 ? L.indexOf(near) : -1; $("stnIdx").textContent = (i >= 0 ? `${i + 1} / ${L.length}` : L.length ? `– / ${L.length}` : "") + (i >= 0 && near.tracks.length > 1 ? ` · Beitrag ${near.idx % near.tracks.length + 1}/${near.tracks.length}` : ""); }
  $("stnName").textContent = near && Math.abs(near.pos - tune) < .03 ? special === "live" ? near.name : `${near.name} · ${near.tag}` : STATIONS.some(s => s.tracks.length) ? "zwischen den Sendern" : special === "live" ? globeSeen ? "hier keine Sender – Kugel weiterdrehen" : "Sender werden gesucht …" : special || catalog[year] ? "keine Sender in diesem Jahr" : failed.has(year) ? "keine Verbindung" : `${year} wird geladen …`;
  let best = null, bq = 0; const W = STATIONS.W || .045;
  STATIONS.forEach(s => {
    s.d = Math.abs(tune - s.pos); s.q = s.d >= W ? 0 : Math.pow(1 - s.d / W, 1.6); s.sig = s.tracks.length ? s.q : 0;
    if (s.sig > bq) { bq = s.sig; best = s; }
  });
  document.querySelectorAll("#keys button").forEach(b => b.classList.toggle("on", STATIONS.some(s => s.name === b.textContent && s.q > .85)));
  const lvl = on ? bq : 0;
  $("eye").style.setProperty("--w", (1 - lvl) * 95 + "deg"); $("eye").style.setProperty("--lvl", lvl);
  $("smeter").style.setProperty("--s", (-48 + lvl * 96) + "deg");
  document.querySelectorAll("#meter i").forEach((i, k, a) => i.classList.toggle("lit", on && bq * a.length > a.length - 1 - k)); PULSE.start();   // Empfangsstärke, bewusst ruhig
  tuneIn(best, bq); const wait = !!best && bq > .5 && (!best.started || best.stuck > 2) && !best.done && !best.chime;   // Sender eingestellt, aber der Ton ist noch unterwegs
  BUSY.set(on && wait && ctx.state === "running" && !(best.cool > performance.now() && !best.fail) && !(best.rec && !ARM.isDown()));
  $("status").textContent = !on ? "AUS" : shownEra === "1900" ? (ARM.isDown() ? "● spielt" : "– Platte wird aufgelegt") : bq > .5 ? (wait ? (best.cool > performance.now() && !best.fail ? "– gestört" : "lädt") : "● EMPFANG") : bq > .05 ? "~ schwach" : "Rauschen";
  if (ctx && on) {
    const t = ctx.currentTime;
    nodes.master.gain.setTargetAtTime(vol * vol * 1.3 * (sleepAt ? clamp((sleepAt - Date.now()) / 30000) : 1), t, .05);   // Einschlaftimer: die letzte halbe Minute wird leiser
    const loud = STATIONS.filter(s => s.sig > .03).sort((a, b) => b.sig - a.sig).slice(0, 2);   // hörbar sind nie mehr als 2 Sender (die beiden nächsten)
    STATIONS.forEach(s => {
      const g = loud.includes(s) && !(s.rec && !ARM.isDown()) ? s.sig * s.sig : 0, fade = sleepAt ? clamp((sleepAt - Date.now()) / 30000) : 1;   // Grammophon: erst hörbar, wenn die Nadel aufsitzt
      if (s.direct && s.el) {   // ohne Klangfilter: iPhones ignorieren .volume, deshalb stumm schalten bzw. pausieren
        s.el.muted = g === 0 || !!s.warm; s.el.volume = clamp(g * vol * fade);
      } else if (s.gain) s.gain.gain.setTargetAtTime(g, t, .04);
      if (!s.el) return;
      if (!loud.includes(s)) s.done = false;   // erst wenn die Platte nicht mehr aufliegt, darf sie wieder von vorn spielen
      if (g > 0 && s.warm) { if (s.adRun && s.el.currentTime > 0) { s.started = true; s.fail = 0; s.waitSince = 0; s.status = ""; } coolDown(s, true); s.heard = true; s.el.play().catch(() => {}); }   // beim Vorladen eingestellt: einfach laut weiterspielen
      if (g === 0 && !s.el.paused && !s.warm) s.el.pause();   // nicht hörbar: anhalten, damit die Leitung frei bleibt
      else if (g > 0 && s.el.paused && !s.done) { if (clocked(s) && s.el.readyState) catchUp(s); s.heard = true; if (s.el) s.el.play().catch(() => {}); }
    });
    if (best && bq > .5 && on) {   // Wächter: kommt der eingestellte Sender nach 9 s nicht, nächste Aufnahme versuchen
      if (best.started || !best.tracks.length || best.cool > performance.now() || best.chime) best.waitSince = 0;
      else if (!best.waitSince) best.waitSince = performance.now();
      else if (performance.now() - best.waitSince > (special === "live" ? best.uuid === chosen ? 10000 : Math.min(12000, 5000 + 2500 * skips) : best.resumed ? 25000 : 9000)) {
        if (best.tracks[0].live) { release(best); best.cool = performance.now() + 10000; best.status = "Sender antwortet nicht"; skips++; dropStation(best, true); }
        else if (best.from) { const i = best.idx; release(best); best.idx = i; airNow(best, i); loadStation(best, true); best.status = "Einstieg dauert zu lange – von vorn"; }   // Sprung in die Mitte klappt nicht: Anfang spielen
        else if (best.tracks.length > 1) { const i = (best.idx + 1) % best.tracks.length; release(best); best.idx = i; if (clocked(best)) airNow(best, i); loadStation(best, true); best.status = "Server zu langsam – nächste Aufnahme"; }
      }
    }
    const boost = nodes.boost && performance.now() < nodes.boost ? 2.5 : 1;
    const gram = shownEra === "1900";   // Grammophon: kein Senderrauschen
    nodes.noise.gain.setTargetAtTime(gram ? 0 : E.noise * (wait ? .6 : 1 - .92 * bq * bq) * boost + .002, t, .05);
    const w = bq > .02 && bq < .55 ? Math.sin(Math.PI * bq / .55) * .02 : 0; // Pfeifen beim Abstimmen
    nodes.whistle.gain.setTargetAtTime(gram ? 0 : w, t, .03); nodes.osc.frequency.setTargetAtTime(300 + (1 - bq) * 2800, t, .03);
  }
  info(best, bq); mediaInfo(best && bq > .5 ? best : null);
}
// Zurück auf einem schon geladenen Sender: nach kurzer Pause (oder frisch vorgeladen) geht es sofort weiter und die Sendeuhr richtet
// sich danach; nach längerer Pause springt er dorthin, wo das Programm inzwischen steht.
function again(s, pos) {   // denselben Beitrag an derselben Stelle neu laden
  const i = s.idx; release(s); s.idx = i; s.againAt = wantAt = performance.now(); s.resumeAt = s.tracks[i % s.tracks.length].live ? null : Math.max(0, pos - 1); loadStation(s); s.status = "Verbindung wird erneuert …"; update();
}
function watch(s) {   // läuft der Ton wirklich weiter? Nach einem Netzwechsel bleibt ein Stream sonst stumm stehen
  const el = s.el; if (!s.started || s.done || !el || el.paused || ctx.state !== "running") { s.stuck = 0; return; }
  if (el.currentTime !== s.lastT) { s.lastT = el.currentTime; if (s.stuck > 2) { s.stuck = 0; update(); } s.stuck = 0; return; }
  s.stuck = (s.stuck || 0) + 1; if (s.stuck === 3) update(); if (s.stuck >= 10) again(s, el.currentTime);
}
const wake = () => { if (on && ctx && ctx.state !== "running" && !document.hidden) ctx.resume().then(update, () => {}); };   // nach Anruf oder Sperrbildschirm halten Handys den Ton an
document.addEventListener("visibilitychange", wake);
const newDay = async () => { if (momentsLoaded && special !== "heute" && await loadToday()) buildMenu(); };   // App blieb über Mitternacht offen (wer „Heute“ gerade hört, wird nicht unterbrochen)
document.addEventListener("visibilitychange", () => { if (!document.hidden) newDay(); });
function catchUp(s) {
  const pos = startOf(s, s.idx) + s.el.currentTime, T = total(s), late = ((clockPos(s) - pos) % T + T) % T, a = onAir(s);
  if (!s.heard || late < 90 || late > T - 30) { s.shift = (s.shift || 0) + pos - clockPos(s); return; }
  s.started = false; s.t0 = performance.now();
  if (a.i === s.idx) { s.from = a.off; try { s.el.currentTime = a.off; } catch {} } else { release(s); loadStation(s); }
}
// Gezieltes Vorladen: Der eingestellte Sender hat Vorrang. Erst wenn er spielt, werden nacheinander die Nachbarn an ihrer
// Sendestelle geladen – zuerst in der Richtung, in die zuletzt geschaltet wurde. Alles andere wird geschlossen.
const DWELL = 120; let settling = false, want = null, wantAt = 0, everOn = false;
function neighbours(b) {
  const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(b), n = L.length;
  const steps = navigator.connection?.saveData ? [dir] : special === "live" ? [dir, -dir] : [dir, -dir, 2 * dir, -2 * dir];
  return [...new Set(steps.map(k => L[((i + k) % n + n) % n]))].filter(s => s !== b);
}
function tuneIn(best, bq) {
  if (!ctx) return; everOn ||= on;
  const idle = settling || (!on && everOn), b = idle ? null : goal || (bq > .5 ? best : null);
  const near = b ? neighbours(b) : idle ? [] : STATIONS.filter(s => s.tracks.length).sort((x, y) => x.d - y.d).slice(0, 2),   // zwischen zwei Sendern: beide bereithalten
    cooling = s => s.cool && performance.now() < s.cool;
  if (b !== want) { if (b && b.quiet) { b.quiet = false; b.cool = b.fail = 0; } want = b; wantAt = performance.now(); setTimeout(update, DWELL + 10); }
  const busy = s => s.loading || (s.el && (s.warm || s.el.readyState < 2)), ok = !b ? !idle : (b.started || b.done || (!on && b.el && !busy(b)));
  STATIONS.forEach(s => { if ((s.el || s.loading) && s !== b && !(s.sig > .03 && s.started && on) && !(near.includes(s) && (ok || s.adRun || !busy(s)))) release(s); });
  if (idle || (!b && performance.now() - wantAt < DWELL)) return;
  if (b && !b.el && !b.loading) { if (!cooling(b) && (goal || performance.now() - wantAt >= DWELL)) loadStation(b); return; }
  if (!ok || near.filter(s => busy(s) && performance.now() - s.t0 < 6000).length > 1) return;   // höchstens zwei zugleich; ein hängender Nachbar hält die anderen nicht auf
  const nx = near.find(s => !s.el && !s.loading && !cooling(s)); if (nx) { loadStation(nx); setTimeout(update, 0); }
}
const webUrl = u => /^https?:\/\//i.test(u || "") ? u : "#";   // Adressen aus fremden Verzeichnissen: nur echte Webseiten verlinken
function licenseBadge(l = "") {
  l = l.toLowerCase(); if (l.includes("live")) return "Live-Stream";
  return /publicdomain|public domain|gemeinfrei|^pd/.test(l) ? "gemeinfrei" : /creativecommons|^cc[ -]/.test(l) ? "Creative Commons" : "Lizenz unklar";
}
// Aufnahmen aus der NS-Zeit (und Propaganda) als historisches Dokument kennzeichnen
const NS_RE = /hitler|goebbels|himmler|g[öo]e?ring|\bhe(ß|ss)\b|nsdap|reichsparteitag|sportpalast|f[üu]hrer|reichsminister|reichsrundfunk|reichskanzler|horst.wessel|gro(ß|ss)deutsch|endsieg|wehrmacht|\bss-|volkssturm|nazi|third reich|drittes reich|propaganda/i;
function isNsDoc(t) { const y = t.date ? +t.date.slice(0, 4) : special && MOMENTS[special] ? +String(MOMENTS[special].from).slice(0, 4) : year; return NS_RE.test(t.title || "") || (!special || MOMENTS[special]) && y >= 1933 && y <= 1945 && t.lang === "de"; }
function info(best, bq) {
  const T = $("title"), M = $("meta"), about = (a, b) => { const h = b ? `<span>${esc(a)}</span><span class="kurz">${esc(b)}</span>` : ""; if (!b) { T.textContent = a; T.html = ""; } else if (T.html !== h || !T.firstElementChild) T.innerHTML = T.html = h; };
  $("tuner").classList.toggle("rx", !!(on && best && bq > .5));   // eine gemeinsame Anzeige: Sender, Aufnahme, Quelle
  const air = !on && !special && best && bq > .5 && clocked(best) && best.tracks[onAir(best).i];
  if (air) { T.textContent = recTitle(air); T.title = air.title; M.html = ""; M.textContent = "gerade auf Sendung"; return; }
  if (!on && special === "live") { T.textContent = "Einschalten und die Kugel drehen."; M.textContent = ""; return; }
  if (!on) { T.textContent = "Einschalten und unten ein Jahr wählen."; M.textContent = ""; return; }
  if (best && bq > .5 && best.track) {
    const t = best.track; if (best.started && best.rec) heardTick(t); const nt = recTitle(t); about(t.live ? t.sub || "Live" : best.rec && nt === best.name ? `${t.c ? t.c + " · " : ""}Schallplatte von ${year}` : nt, t.de); T.title = t.title;
    const h = (best.status ? esc(best.status) + " · " : "") + (isNsDoc(t) ? `<a class="nsnote" href="hinweise.html#geschichte" title="Historisches Dokument aus der NS-Zeit – nur zur Dokumentation. Der Inhalt gibt nicht die Haltung dieser App wieder.">${hbZ("warnung")} NS-Zeitdokument</a> · ` : "")
      + `<span class="lic">${licenseBadge(t.license)}</span> <a href="${esc(webUrl(t.source))}" target="_blank" rel="noopener">Quelle</a>${t.live ? "" : ` · <a href="hinweise.html#rechte" class="report">Rechte / melden</a>`}`;
    if (M.html !== h || !M.firstElementChild) { M.html = h; M.innerHTML = h; }
  } else if (best && bq > .5) { T.textContent = best.chime ? `Pausenzeichen von ${best.name}` : `${best.name}: Empfang wird aufgebaut …`; M.textContent = best.status || ""; }
  else if (special) { T.textContent = modeTxt(special).info + (specials[special]?.chrono ? "" : " Sprachen: " + [...new Set(STATIONS.map(s => s.tag.split(" · ")[0]))].join(" · ") + "."); M.textContent = special === "live" ? "Live-Streams: Verfügbarkeit hängt vom jeweiligen Sender ab." : "Archivmaterial, Lizenz unklar."; }
  else if (STATIONS.length === 0) { T.textContent = !catalog[year] ? (failed.has(year) ? "Das Archiv ist gerade nicht erreichbar. Sobald wieder Internet da ist, geht es weiter." : "") : `${year}: In unserem Archiv gibt es für dieses Jahr noch keine Aufnahmen – nur Rauschen.`; M.textContent = ""; }
  else { T.textContent = shownEra === "1900" ? `${year}: ${STATIONS.length} Schallplatten im Stapel – such dir eine aus.` : `${year}: ${STATIONS.length} Sender empfangbar${onlyDe && !deYear() ? ", alle Sprachen" : ""} – drehe an der Sendersuche.`; M.textContent = ""; }
}

// ---------- Sender springen (Tasten in der unteren Leiste) ----------
function jump(step, from = goal ? goal.pos : tune) {   // vom Ziel aus zählen, auch wenn die Nadel noch unterwegs ist
  const list = STATIONS.filter(s => s.tracks.length); if (!list.length) return;
  const e = .004, row = step > 0 ? list : [...list].reverse(), i = row.findIndex(s => step > 0 ? s.pos > from + e : s.pos < from - e), k = i < 0 ? 0 : i;
  const way = row.slice(k).concat(row.slice(0, k)); goTo((way.slice(0, 8).find(s => !shaky(s)) || way[0]).pos); dir = step;   // am Ende springt es auf der anderen Seite weiter
}
$("favBtn").onclick = () => GLOBE.toggleFav();

$("volSlider").oninput = e => { vol = +e.target.value; keepVol(); update(); };
$("prevStn").onclick = () => jump(-1); $("nextStn").onclick = () => jump(1);
