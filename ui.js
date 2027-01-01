"use strict";
// Oberfläche: Jahr wählen, Momente, Suche, Listen, Teilen, Timer, Start.
// app.js, dial.js, player.js und ui.js teilen sich die globalen Namen und werden in dieser Reihenfolge geladen.
// ---------- Jahr (Zeitmaschine), Ein/Aus ----------
let yTimer;
function skin() {
  const E = special ? (MOMENTS[special] ? eraOf(clamp(+MOMENTS[special].from.slice(0, 4), 1920, 1990)) : ERAS.find(e => e.key === (special === "antike" ? "antike" : special === "zukunft" ? "2100" : "1980"))) : eraOf(year); shownEra = E.key; document.body.dataset.era = E.key;
  document.body.classList.toggle("globe", special === "live");
  if (E.key === "1900") setTimeout(() => ARM.start(), 60);
  $("brand").textContent = (special && modeTxt(special).brand) || E.brand; $("eraName").textContent = (special && modeTxt(special).era) || E.name;
  document.querySelector("#kTune + label").textContent = E.key === "1900" ? "Platte" : E.key === "antike" ? "Rolle" : E.key === "2100" ? "Frequenz" : "Sender";
}
const FLAT = matchMedia("(orientation:landscape) and (min-width:560px) and (max-height:500px)");   // Handy quer: Radio links, Sendertasten und Zeitwalze rechts daneben
const WIDE = matchMedia("(min-width:1100px) and (min-height:501px)");   // Computer und Tablet quer: Anordnung wie sonst, das Radio darf dabei wachsen
function fitWide(st, avail) {   // Radio so groß, wie zwischen oberem Rand und Sendertasten Platz ist; was übrig bleibt, verteilt sich oben und unten
  const room = document.querySelector(".room"); room.style.paddingBottom = $("dock").offsetHeight + "px"; st.style.cssText = "";
  const w = Math.max(...[...$("radio").children].map(c => c.offsetWidth), 1), h = st.offsetHeight, k = clamp(Math.min(avail / h, (room.clientWidth - 40) / w), .5, 1.5);
  st.style.transform = `scale(${k.toFixed(4)})`; st.style.transformOrigin = "50% 0"; st.style.marginTop = Math.max(0, (avail - h * k) / 2) + "px"; st.style.marginBottom = (k - 1) * h + (k > 1 ? 14 : 0) + "px";   // größer: der Abstand zu den Sendertasten bliebe sonst weg
}
function fitRadio() {   // Radio so weit verkleinern, dass es samt Sendertasten über die Zeitwalze passt – ohne Scrollen
  const st = document.querySelector(".stage"), tn = document.querySelector(".tuner"), flat = FLAT.matches, narrow = flat || innerWidth <= 720, w0 = $("glass").clientWidth, kopf = flat || !narrow ? 0 : Math.max(0, parseFloat(getComputedStyle(document.querySelector(".room")).paddingTop) - 8), avail = flat ? innerHeight - 14 : innerHeight - $("dock").offsetHeight - tn.offsetHeight - kopf - (narrow ? 26 : 44);   // kopf: Platz der Leiste mit Name und Knöpfen
  if (WIDE.matches) { fitWide(st, avail); ARM.stale(); return $("glass").clientWidth !== w0; }
  let k = 1; st.style.cssText = "";
  for (let i = 0; i < 4; i++) {
    const h = st.offsetHeight, q = clamp(avail / h, flat ? .4 : narrow ? .56 : .6, 1); if (Math.abs(q - k) < .004) break; k = q;
    if (k < 1) { const w = narrow ? 1 / k : 1; st.style.width = w * 100 + "%"; st.style.marginLeft = (1 - w) * 50 + "%"; } else st.style.cssText = "";   // schmales Display: dafür breiter, damit die Skala volle Breite behält
  }
  if (k < 1) { st.style.transform = `scale(${k.toFixed(4)})`; st.style.transformOrigin = "50% 0"; st.style.marginBottom = -(1 - k) * st.offsetHeight + "px"; }
  document.querySelector(".room").style.paddingBottom = flat ? 0 : $("dock").offsetHeight + "px";
  ARM.stale(); return $("glass").clientWidth !== w0;
}
let fitT; const refit = ms => { clearTimeout(fitT); fitT = setTimeout(() => { if (fitRadio()) { buildScale(); update(); } }, ms); };
addEventListener("resize", () => refit(150));
document.querySelector(".cabinet").addEventListener("transitionend", e => { if (e.target === e.currentTarget) refit(50); });   // nach dem Umbau der Epoche stimmt erst dann die Höhe
function placeRadio(smooth, again) {   // Radio so hinschieben, dass die Sendertasten knapp über der Zeitleiste sichtbar sind
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const t = document.querySelector(".tuner"); if (!t) return; if (fitRadio()) { buildScale(); update(); }
    const y = t.getBoundingClientRect().bottom + scrollY - (innerHeight - $("dock").offsetHeight - 10);
    scrollTo({top: FLAT.matches || WIDE.matches ? 0 : Math.max(0, y), behavior: smooth ? "smooth" : "auto"});
    if (!again) setTimeout(() => placeRadio(smooth, true), 450);   // nach dem Nachladen von Schrift/Skala noch einmal nachjustieren
  }));
}
function enter(fn) {
  const was = shownEra; settling = true; stopAll(); fn(); if (special !== "live") GLOBE.stop(); skin(); buildStations(); buildScale(); applyEra(); update();
  if (shownEra !== was) placeRadio(true);
  clearTimeout(yTimer); yTimer = setTimeout(() => { settling = false; whoosh(); saveHash(); update(); land(); }, 350);
}
function setYear(y) {
  y = clamp(Math.round(y), 1900, 1990); if (y === year && !special) return;
  if (langPass !== y) langPass = 0; wantDe = true; enter(() => { special = null; year = y; }); needYear();
}
const VIDEO = /\.(mp4|m4v|ogv|webm|mpe?g|mov)(\?|$)/i;   // nie Videos abspielen: zu viel Datenvolumen (greift auch bei älteren, noch gespeicherten Listen)
let todayKey = "";
async function loadToday() {   // „Heute vor … Jahren“: Aufnahmen zum heutigen Kalendertag; true, wenn ein neuer Tag geladen wurde
  try {
    const n = new Date(), k = String(n.getMonth() + 1).padStart(2, 0) + "-" + String(n.getDate()).padStart(2, 0), tracks = k === todayKey ? null : unroll(await (await fetch(`data/days/${k}.json`)).json());
    if (!tracks) return false; todayKey = k;
    MOMENTS.heute = {id: "heute", title: "Heute vor … Jahren", shown: `Aufnahmen rund um den ${n.toLocaleDateString("de-DE", {day: "numeric", month: "long"})}`, from: "1949-01-01", tracks}; specials.heute = {tracks, chrono: true};
    return true;
  } catch { return false; }
}
let momentsLoaded = null;
function loadMoments() {   // specials.json (9/11, Antike, Zukunft) + moments.json (historische Momente) einmal laden
  return momentsLoaded ||= (async () => {
    let ok = true;
    try { const j = await (await fetch("specials.json", {cache: "no-cache"})).json(); Object.values(j).forEach(s => s.tracks = s.tracks.filter(t => !t.gone && !VIDEO.test(t.url))); Object.assign(specials, j); } catch { ok = false; }
    if (specials["911"]) MOMENTS["911"] = {id: "911", title: "11. September 2001", shown: "11.–20.09.2001", from: "2001-09-11"};
    try { (await (await fetch("moments.json", {cache: "no-cache"})).json()).moments.filter(m => (m.tracks = m.tracks.filter(t => !t.gone)).length >= (m.fest ? 1 : 2)).forEach(m => { MOMENTS[m.id] = m; specials[m.id] = {tracks: m.tracks}; }); } catch { ok = false; }
    await loadToday();
    buildMenu();
    if (!ok) momentsLoaded = null;   // ohne Netz geladen: beim nächsten Öffnen noch einmal versuchen
  })();
}
async function setSpecial(key) {
  if (special === key) return;
  if (!specials[key] && key !== "live") await loadMoments();
  if (key === "live") {
    if (!specials.live) specials.live = {tracks: []};   // die Sender selbst kommen vom Globus
  }
  if (!specials[key]) return;
  enter(() => { special = key; });
  tune = STATIONS.length ? STATIONS[0].pos : .5; update();
  if (key === "live") { GLOBE.start(globeArrived, introNext); introNext = false; }
}
const goSeq = i => { const v = SEQ[clamp(i, 0, SEQ.length - 1)]; typeof v === "number" ? setYear(v) : setSpecial(v); };
function buildMenu() {
  const ul = $("momentList"); if (!ul) return; ul.innerHTML = "";
  Object.values(MOMENTS).sort((a, b) => (b.id === "heute") - (a.id === "heute") || (b.id === "merk") - (a.id === "merk") || a.from.localeCompare(b.from)).forEach(m => {
    if (m.id === "merk" && !KEEP.length) return;
    const li = document.createElement("li"), b = document.createElement("button");
    b.innerHTML = `<span class="mi">${m.id === "merk" ? hbZ("stern-voll") : m.id === "heute" ? "Heute" : String(m.from || "").slice(0, 4)}</span><span class="mt"><b>${m.title}</b><small>${m.shown}</small></span><span class="mc">${m.tracks ? m.tracks.length : (specials[m.id]?.tracks.length || "")}</span>`;
    b.onclick = () => { closeMenu(); setSpecial(m.id); };
    li.append(b); ul.append(li);
  });
}
const openMenu = () => { newDay(); closeSheets("momentMenu"); loadMoments().then(() => { histDraw(); $("momentMenu").hidden = false; $("menuBtn").setAttribute("aria-expanded", "true"); }); };
// ---------- Suche: Ereignisse der Bücher, Momente, Jahre und jede Aufnahme. Lupe oben (menue.js), das Fenster „Historische Momente“ und das Suchfeld der Konsole finden dasselbe ----------
const fold = s => String(s || "").toLowerCase().replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const ALSO = Object.fromEntries("mauer:berlin wall|mauerfall:berlin wall|mond:moon|mondlandung:apollo 11|krieg:war|weltkrieg:world war|frieden:peace|weihnacht:christmas|weihnachten:christmas|weihnachtslied:christmas|rede:speech,address|ansprache:address,speech|nachrichten:news|hoerspiel:radio play,theater,theatre|praesident:president|koenig:king|koenigin:queen|fruehling:spring|sommer:summer|herbst:autumn|winter:winter|liebe:love|walzer:waltz,valse|marsch:march|lied:song|maerchen:fairy tale|boxen:boxing,fight|fussball:football,soccer|olympia:olympic|wahl:election|frauen:women|frauenrechte:suffrage|kirche:church|papst:pope|juden:jewish,jews|atombombe:atomic bomb,hiroshima|raumfahrt:space,apollo|russland:russia|sowjetunion:soviet|amerika:america|wetter:weather|werbung:commercial,advertis|geschichte:history|musik:music|orchester:orchestra|angriff:attack|invasion:d-day,invasion|flugzeug:airplane,aviation|zeppelin:hindenburg|kurzwelle:shortwave|gedicht:poem,poetry|interview:interview".split("|").map(x => { const [k, v] = x.split(":"); return [k, v.split(",")]; }));   // deutsche Suchwörter finden auch englische Titel
let EREIGNISSE = [], AUFNAHMEN = [], findJob = null, findT, findAuf = false;   // findAuf: Die Aufnahmen sind da
const findEreignis = hbRegister(() => EREIGNISSE, e => [e.name, ...e.auch, MOMENTS[e.radio]?.title]);
let MOMENTLISTE = []; const findMoment = hbRegister(() => MOMENTLISTE, m => [m.title]);
const findAufnahme = hbRegister(() => AUFNAHMEN, x => [x.title, `${x.title} ${x.c || ""} ${x.y}`]);
const loadFind = () => findJob ||= Promise.all([
  Promise.all([fetch("ereignisse.json").then(r => r.json()), Promise.race([loadMoments(), new Promise(ja => setTimeout(ja, 6000))])]).then(([l]) => {
    const mit = new Set(l.map(e => e.radio)); EREIGNISSE = l;
    MOMENTLISTE = [...Object.values(MOMENTS).filter(m => !["merk", "heute"].includes(m.id) && !mit.has(m.id)), ...["antike", "zukunft"].filter(k => specials[k]).map(k => ({id: k, title: modeTxt(k).era, shown: "Sonderprogramm"}))];
  }).catch(() => { findJob = null; }),
  fetch("data/search.json").then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { const da = new Set(); AUFNAHMEN = Object.entries(j).flatMap(([y, l]) => l.flatMap(([title, c, lang]) => da.has(y + title) ? [] : (da.add(y + title), [{y: +y, title, c, lang}]))); findAuf = true; }).catch(() => { findJob = null; })
]);
// Viele Titel sind englisch: „Mond“ findet auch „Moon“
function uebersetzt(text) { const w = fold(text).split(/\s+/); return w.some(x => ALSO[x]) ? [0, 1, 2].flatMap(i => { const n = w.map(x => ALSO[x]?.[Math.min(i, ALSO[x].length - 1)] || x).join(" "); return w.some(x => ALSO[x]?.[i]) ? [n] : []; }) : []; }
/** → [{name, text, id, guete, auch, jahr, tu}], das Beste zuerst; Aufnahmen eine Stufe hinter Ereignissen und Momenten, deutsche vor fremdsprachigen */
function finde(text, anzahl = 40) {
  const stelle = r => /^\d{4}$/.test(r) ? setYear(+r) : setSpecial(r), wert = r => /^\d{4}$/.test(r) ? "Radio von " + r : MOMENTS[r]?.shown || modeTxt(r).year || "";
  const l = findEreignis(text, {anzahl}).map(({ding: e, guete, auch}) => ({name: e.name, text: wert(e.radio), id: e.id, guete, auch, jahr: e.jahr, tu: () => stelle(e.radio)}));
  l.push(...findMoment(text, {anzahl}).map(({ding: m, guete}) => ({name: m.title, text: m.shown, guete, jahr: String(m.from || "").slice(0, 4), tu: () => setSpecial(m.id)})));
  const j = text.trim(); if (/^\d{4}$/.test(j) && +j >= 1900 && +j <= 1990) l.push({name: j, text: "Das Radio dieses Jahres", guete: 0, jahr: j, tu: () => setYear(+j)});
  const da = new Map(), malus = (x, g) => 1 + (x.lang === "de" ? 0 : .1);
  [text, ...uebersetzt(text)].forEach((t, i) => findAufnahme(t, {anzahl, malus}).forEach(f => { if (!da.has(f.ding)) da.set(f.ding, {...f, guete: f.guete + (i ? .3 : 0)}); }));
  l.push(...[...da.values()].map(({ding: x, guete}) => ({name: recTitle(x), text: [x.y, x.c && !recTitle(x).includes(x.c) && x.c, x.lang && langName(x.lang)].filter(Boolean).join(" · "), guete, jahr: x.y, tu: () => playFrom(x)})));
  return l.map((x, i) => [x, i]).sort(([a, i], [b, k]) => a.guete - b.guete || i - k).slice(0, anzahl).map(([x]) => x);
}
window.hbSuche = text => { loadFind(); return Object.assign(finde(text), {laedt: !!findJob && !findAuf}); };
window.hbSuche.alles = true;
async function find() {
  const text = $("find").value.trim(), has = hbWort(text).p.length > 1, ul = $("findList");
  $("findBox").hidden = !has; $("momentBox").hidden = has; if (!has) return;
  if (!findAuf) $("findInfo").textContent = "Suche …"; await loadFind();
  if ($("find").value.trim() !== text) return;   // inzwischen weitergetippt
  const hit = finde(text, 100); ul.innerHTML = "";
  $("findInfo").textContent = !findAuf ? "Nach Aufnahmen suchen braucht gerade Internet." : !hit.length ? "Nichts gefunden. Viele Titel sind englisch – probier das englische Wort oder nur einen Namen." : hit.length > 99 ? "Die ersten 100" : `${hit.length} gefunden`;
  hit.forEach(x => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.innerHTML = `<span class="mi">${x.jahr || ""}</span><span class="mt"><b>${esc(x.name)}</b><small>${esc([x.auch && `auch „${x.auch}“`, x.text].filter(Boolean).join(" · "))}</small></span>`;
    b.onclick = () => { $("find").blur(); closeMenu(); x.tu(); }; li.append(b); ul.append(li);
  });
  $("momentMenu").scrollTop = 0;
}
$("find").oninput = () => { clearTimeout(findT); findT = setTimeout(find, 180); }; $("find").onfocus = () => { loadFind(); $("momentMenu").classList.add("searching"); };
async function playFrom({y, sp, id, title, pos = 0}) {   // Jahr (oder Sonderprogramm) und Sender einstellen und genau diese Aufnahme spielen
  const hit = t => id ? t.id === id : t.title === title || t.first === title, find = () => { for (const s of STATIONS) { const i = s.tracks.findIndex(hit); if (i >= 0) return [s, i]; } };
  if (sp) await setSpecial(sp); else { setYear(y); await loadYear(y); }
  while (settling) await new Promise(r => setTimeout(r, 60));
  wantDe = false; if (sp ? special !== sp : special || year !== y) return false;   // inzwischen woanders hingedreht
  if (!find() && !sp && onlyDe) { langPass = y; rebuild(); }   // fremdsprachige Aufnahme trotz „Nur Deutsch“
  const f = find(); if (f) playTrack(f[0], f[1], pos); if (!on) powerOn(); return !!f;
}
const closeMenu = () => { $("momentMenu").classList.remove("searching"); $("momentMenu").hidden = true; $("menuBtn").setAttribute("aria-expanded", "false"); };
$("menuBtn").onclick = () => $("momentMenu").hidden ? openMenu() : closeMenu();
$("menuClose").onclick = closeMenu;
addEventListener("keydown", e => {   // Computer: Pfeile = Sender und Jahr, Leertaste = Ein/Aus, Esc schließt Fenster
  if (e.key === "Escape") { if (!$("labelBox").hidden) $("labelBox").click(); return closeSheets(); } if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,[role=slider],[role=dialog]")) return;
  const f = {ArrowRight: () => jump(1), ArrowLeft: () => jump(-1), ArrowUp: () => special || setYear(year + 1), ArrowDown: () => special || setYear(year - 1), " ": () => $("power").onclick()}[e.key];
  if (!f || (e.key === " " && e.target.closest("button,a,[role=button]"))) return; e.preventDefault(); f();
});
function closeSheets(but) { if (but !== "momentMenu") closeMenu(); if (but !== "progSheet") closeProg(); if (but !== "infoSheet") { $("infoSheet").hidden = true; $("infoBtn").setAttribute("aria-expanded", "false"); } }
$("randomBtn").onclick = () => { closeMenu(); let y; do y = 1900 + Math.random() * 91 | 0; while (y === year && !special); setYear(y); loadYear(y).then(() => setTimeout(() => { const L = STATIONS.filter(s => s.tracks.length); if (year === y && L.length) goTo(L[Math.random() * L.length | 0].pos); }, 400)); if (!on) powerOn(); };
// ---------- Zeitwalze: ein drehbarer Zylinder, mit dem Daumen auf/ab wischen, rastet auf einem Jahr ein ----------
const DRUM = (() => {
  // höhere Jahre oben; Daumen nach unten = vorwärts in der Zeit. Die ganze Leiste ist Wischfläche.
  const box = $("drum"), inner = $("drumIn"), area = $("dock"), N = SEQ.length, STEP = 26, IH = 38, R = IH / 2 / Math.tan(STEP / 2 * Math.PI / 180);
  const label = v => typeof v === "number" ? v : {antike: "Antike", live: "● Live", zukunft: "Zukunft"}[v];
  const items = SEQ.map(v => { const d = document.createElement("div"); d.className = "di" + (typeof v === "number" ? (v % 10 ? "" : " dec") : " mode"); d.textContent = label(v); inner.append(d); return d; });
  let pos = 0, vel = 0, drag = null, raf = 0, lastInt = 0, committed = -1, busy = false, inited = false, actx = null;
  const curIdx = () => { if (!special) return SEQ.indexOf(year); if (SEQ.includes(special)) return SEQ.indexOf(special); const m = MOMENTS[special]; return SEQ.indexOf(clamp(m ? +m.from.slice(0, 4) : 1990, 1900, 1990)); };
  const render = () => {
    items.forEach((el, i) => {
      const a = (i - pos) * STEP;   // positiver Winkel = oben: höhere Jahre liegen oben
      if (Math.abs(a) > 92) { el.style.display = "none"; return; }
      const c = Math.cos(a * Math.PI / 180);
      el.style.display = ""; el.style.transform = `translateY(-50%) rotateX(${a}deg) translateZ(${R}px)`;
      el.style.filter = `brightness(${(.25 + .85 * c * c).toFixed(2)})`; el.classList.toggle("cur", Math.abs(i - pos) < .5);
    });
    const r = Math.round(pos); if (r !== lastInt) { lastInt = r; click(); }
    box.setAttribute("aria-valuetext", String(label(SEQ[clamp(r, 0, N - 1)])));
  };
  const click = () => {   // Einrast-Klicken – auch bei ausgeschaltetem Radio
    try { navigator.vibrate && navigator.vibrate(4); } catch {}
    try {
      const c = ctx || (actx ||= new (window.AudioContext || window.webkitAudioContext)()); if (c.state === "suspended") c.resume();
      const t = c.currentTime, len = Math.floor(c.sampleRate * .012), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 4);
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = buf; f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 1.2; g.gain.value = Math.abs(vel) > .02 ? .18 : .32;
      src.connect(f).connect(g).connect(c.destination); src.start(t);
    } catch {}
  };
  const commit = k => { k = clamp(k, 0, N - 1); if (k === committed && k === curIdx()) return; committed = k; if (k !== curIdx()) goSeq(k); };
  const animate = () => {   // Schwung, dann weich einrasten
    cancelAnimationFrame(raf); let last = performance.now();
    const f = now => {
      const dt = Math.min(40, now - last); last = now;
      if (Math.abs(vel) > .003) { pos += vel * dt; vel *= Math.pow(.9975, dt); if (pos < 0 || pos > N - 1) { pos = clamp(pos, 0, N - 1); vel = 0; } }
      else { vel = 0; const tg = Math.round(pos), d = tg - pos; if (Math.abs(d) < .004) { pos = tg; render(); busy = false; commit(tg); return; } pos += d * Math.min(1, dt / 70); }
      render(); raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };
  area.addEventListener("pointerdown", e => {
    if (e.target.closest("button,a,.momentmenu")) return;
    cancelAnimationFrame(raf); busy = true; vel = 0; area.setPointerCapture(e.pointerId);
    drag = {y: e.clientY, ly: e.clientY, lt: performance.now(), moved: 0, hist: [[performance.now(), pos]], onDrum: !!e.target.closest("#drum")}; e.preventDefault();
  });
  area.addEventListener("pointermove", e => {
    if (!drag) return; const now = performance.now(), dy = e.clientY - drag.ly, sp = Math.abs(dy) / Math.max(8, now - drag.lt);   // px/ms
    drag.moved = Math.max(drag.moved, Math.abs(e.clientY - drag.y)); drag.ly = e.clientY; drag.lt = now;
    pos = clamp(pos + dy / IH * (1 + Math.min(4, sp * 1.6)), -.45, N - .55);   // schneller Daumen = beschleunigt
    drag.hist.push([now, pos]); if (drag.hist.length > 6) drag.hist.shift(); render();
  });
  const up = e => {
    if (!drag) return; const h = drag.hist, [t0, p0] = h[0], [t1, p1] = h[h.length - 1];
    if (drag.moved < 5) {
      if (drag.onDrum) { const r = box.getBoundingClientRect(), off = (r.top + r.height / 2 - e.clientY) / IH; pos = clamp(Math.round(pos) + (Math.abs(off) > .6 ? Math.sign(off) * Math.min(2, Math.round(Math.abs(off))) : 0), 0, N - 1); }
      vel = 0;
    } else vel = performance.now() - t1 > 90 ? 0 : clamp((p1 - p0) / Math.max(16, t1 - t0) * 1.5, -.09, .09);
    drag = null; animate();
  };
  area.addEventListener("pointerup", up); area.addEventListener("pointercancel", up);
  let wt = 0; area.addEventListener("wheel", e => { if (e.target.closest(".momentmenu")) return; e.preventDefault(); cancelAnimationFrame(raf); busy = true; vel = 0; pos = clamp(pos - e.deltaY / 120, 0, N - 1); render(); clearTimeout(wt); wt = setTimeout(animate, 120); }, {passive: false});
  box.addEventListener("keydown", e => { const d = {ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10}[e.key]; if (d) { e.preventDefault(); busy = true; vel = 0; pos = clamp(Math.round(pos) + d, 0, N - 1); animate(); } });
  return {sync() { if (busy) return; const k = curIdx(); if (k < 0 || (inited && pos === k)) return; inited = true; cancelAnimationFrame(raf); pos = k; committed = k; lastInt = k; render(); }};
})();
$("power").onclick = () => {
  on = !on; document.body.classList.toggle("off", !on);
  if (on) { if (!ctx) initAudio(); ctx.resume(); applyEra(); whoosh(); }
  else { ctx && nodes.master.gain.setTargetAtTime(0, ctx.currentTime, .1); STATIONS.forEach(s => s.el && s.el.pause()); }
  update(); land();
};
let startSpecial = false, introNext = false;
function powerOn(quiet) {   // Radio einschalten; Browser erlauben Ton erst nach der ersten Berührung – dann geht es von selbst los
  if (on) return; if (quiet && !volKept) vol = .3; $("power").onclick();
  if (ctx && ctx.state !== "running") { const go = () => { ctx.resume(); update(); removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true); }; addEventListener("pointerdown", go, true); addEventListener("keydown", go, true); }
}
// In der Konsole (anderes Projekt, gleiche Adresse) läuft die Seite in einem Rahmen: sie folgt seinem #… und meldet, wohin gedreht wurde
const RAHMEN = parent !== window, melde = (method, params) => { if (RAHMEN) parent.postMessage({jsonrpc: "2.0", method, params}, location.origin); };
if (RAHMEN) document.documentElement.classList.add("drin");   // dort fehlt die Leiste oben
// Im kleinen Fenster einer anderen App liegt der Schalter sonst über dem sichtbaren Rand: dann sitzt er über der Zeitleiste
const KLEIN = matchMedia("(max-height:500px)"), platzSchalter = () => { const klein = RAHMEN && KLEIN.matches && !FLAT.matches, b = $("power"); if (klein !== (b.parentNode === document.body)) klein ? document.body.append(b) : document.querySelector(".controls").insertBefore(b, $("bandSel")); };
if (RAHMEN) { platzSchalter(); KLEIN.addEventListener("change", platzSchalter); FLAT.addEventListener("change", platzSchalter); }
// Ein offenes Fenster (Momente, Senderliste, Info) braucht mehr Höhe, als die Konsole einer halben Seite gibt: Er macht das Radio solange groß
if (RAHMEN) { const blaetter = ["momentMenu", "progSheet", "infoSheet"].map($); let ganz = false;
  const wache = new MutationObserver(() => { const offen = blaetter.some(b => !b.hidden) && (ganz || innerHeight < 560); if (offen !== ganz) melde("platz", {ganz: ganz = offen}); });
  blaetter.forEach(b => wache.observe(b, {attributes: true, attributeFilter: ["hidden"]}));
  let hoehe = innerHeight; addEventListener("resize", () => { if (Math.abs(innerHeight - hoehe) > 80) { hoehe = innerHeight; placeRadio(false); } }); }   // danach steht das Radio wieder richtig
// Der Knopf oben nimmt Jahr oder Anlass mit in die Konsole, auch bevor gedreht wurde
const zumKasten = () => { $("kasten").href = "https://holgerbuick.github.io/baukasten/?apps=radio&von=radio&" + [special, year].filter(Boolean).map(w => "wert=" + w).join("&"); };
$("kasten").hidden = RAHMEN; $("kasten").addEventListener("click", zumKasten);
let gemeldet = "";
function saveHash() {
  const wert = String(special || year); history.replaceState(null, "", `#${wert}/${Math.round(tune * 1000)}`);
  // In der Konsole steht das Radio neben dem Globus. Er findet zum besonderen Datum oder sonst zum Jahr das Ereignis.
  zumKasten();
  if (wert !== gemeldet) melde("gewaehlt", {wert: gemeldet = wert});
}
let ort = false;   // der Link nennt auch die Stelle auf der Skala (#mond/500)
let deep = null;   // Link auf eine bestimmte Aufnahme (#1963/~id) oder einen Live-Sender (#live/~uuid@Breite,Länge)
function readHash() {
  deep = null; startSpecial = false; const m = location.hash.match(/^#(\d{4}|[a-z0-9][a-z0-9-]*)(?:\/(?:~(.+)|(\d{1,4})))?$/);
  if (!m || (m[1] === "live" && !m[2])) { startSpecial = "live"; introNext = !m; if (!window.hbStart?.offen) try { const l = JSON.parse(localStorage.getItem("rtm-last")); if (l && l.uuid && isFinite(l.lat) && isFinite(l.lon) && !isDead(l.uuid)) GLOBE.resume(l); } catch {} if (m) { ort = !!m[3]; if (ort) tune = clamp(+m[3] / 1000); } return; }   // ohne Link: Start im Weltempfänger mit kleiner Vorführung
  const y = /^\d{4}$/.test(m[1]) ? clamp(+m[1], 1900, 1990) : 0; if (y) year = y; else startSpecial = m[1];
  ort = !!m[3]; if (ort) tune = clamp(+m[3] / 1000); if (!m[2]) return;
  let id = m[2]; try { id = decodeURIComponent(id); } catch {}
  if (startSpecial === "live") { const l = id.match(/^([\w-]+)@(-?[\d.]+),(-?[\d.]+)$/); if (l) { deep = {live: true}; GLOBE.aim(l[1], +l[2], +l[3]); } }
  else deep = {y, sp: startSpecial || undefined, id};
}
const homeOf = t => MOMENTS[special] && specials[special]?.chrono && /^\d{4}$/.test(t.station || "") ? {y: +t.station} : special ? {sp: special} : {y: year};   // wo man eine Aufnahme wiederfindet („Heute“ und Merkliste wechseln ihren Inhalt)
function shareData() {
  const s = nearest(), base = location.href.split("#")[0], data = {title: "Radio", text: "Dreh das Radio in ein anderes Jahr.", url: `${base}#${special || year}`};
  if (s && special === "live") { const g = globeList.find(x => x.uuid === s.uuid); if (g) { data.url = `${base}#live/~${g.uuid}@${g.lat.toFixed(3)},${g.lon.toFixed(3)}`; data.text = `${g.name} live im Radio`; } }
  else if (s) { const t = s.track || s.tracks[clocked(s) ? onAir(s).i : 0], h = homeOf(t); data.url = `${base}#${h.sp || h.y}/~${encodeURIComponent(t.id)}`; data.text = `„${recTitle(t)}“${h.y ? ` (${h.y})` : ""} im Radio`; }
  return data;
}
async function shareNow(btn) {
  const d = shareData(), was = btn.textContent; if (navigator.share) return navigator.share(d).catch(() => {});
  try { await navigator.clipboard.writeText(d.url); hbZeige(btn, "haken", "Link kopiert"); } catch { prompt("Link zum Kopieren:", d.url); } setTimeout(() => btn.textContent = was, 2500);
}

// ---------- Katalog, PWA, Teilen ----------
const rebuild = () => { stopAll(); buildStations(); buildScale(); fitRadio(); update(); land(); };
const yearJobs = {}, yearWait = {};
function loadYear(y) {   // Aufnahmen eines Jahres holen; danach still die Nachbarjahre
  if (catalog[y]) return Promise.resolve(); if (y < 1900 || y > 1990) return Promise.resolve();
  return yearJobs[y] ||= (async () => {
    try {
      const r = await fetch(`data/years/${y}.json`); if (!r.ok) throw 0; const j = await r.json(); for (const k in j) j[k] = unroll(j[k]); catalog[y] = j; failed.delete(y); delete yearWait[y];
    } catch {
      failed.add(y); yearWait[y] = Math.min(60000, (yearWait[y] || 2500) * 2);   // auch ohne „online“-Meldung (Server kurz weg) von selbst neu versuchen
      setTimeout(() => { if (year === y && !special && !catalog[y]) loadYear(y); }, yearWait[y]);
    }
    delete yearJobs[y]; if (!special && year === y) { rebuild(); }
  })();
}
const failed = new Set(); let nearT;
function needYear() { if (special) return; loadYear(year); clearTimeout(nearT); nearT = setTimeout(() => { if (!special) [year + 1, year - 1].forEach(loadYear); }, 900); }
async function loadIndex() {
  try {
    const c = await (await fetch("data/index.json")).json();
    $("catinfo").textContent = `Katalog: ${c.n.toLocaleString("de-DE")} Aufnahmen${c.updated ? " · Stand " + new Date(c.updated).toLocaleDateString("de-DE") : ""}`;
  } catch { $("catinfo").textContent = "Katalog nicht erreichbar"; }
}
addEventListener("online", () => { failed.clear(); STATIONS.forEach(s => s.cool = 0); needYear(); GLOBE.retry(); update(); });
if ("serviceWorker" in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then(r => setInterval(() => r.update(), 36e5));
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { $("updated").hidden = false; setTimeout(() => $("updated").hidden = true, 12000); } });
}
$("reload").onclick = e => { e.preventDefault(); location.reload(); };

async function boot() {
  readHash(); skin(); initAudio(); buildStations(); buildScale(); update(); loadIndex();
  melde("bereit"); gemeldet = String(startSpecial || year);
  if (!startSpecial) { await loadYear(year); needYear(); } else setTimeout(() => loadYear(year), 8000);   // Live zuerst: das Jahr kommt nach, wenn die Leitung frei ist
  placeRadio(false);
  if (deep && !deep.live) return playFrom(deep);
  if (!startSpecial) return;
  const t = tune, intro = introNext; await setSpecial(startSpecial);
  if (special !== startSpecial) { await loadYear(year); return needYear(); }   // Link auf ein unbekanntes Sonderprogramm: das Jahr zeigen
  if (intro) setTimeout(() => powerOn(true), 2400); else { if (ort) tune = t; update(); if (deep) powerOn(); }
}
addEventListener("hashchange", async () => {   // Link geöffnet, während die App schon läuft
  const was = year; readHash(); const y = year; gemeldet = String(startSpecial || y); year = was; introNext = false; if (deep && !deep.live) return playFrom(deep);
  if (startSpecial) { if (special === "live" && startSpecial === "live") GLOBE.start(globeArrived, false); await setSpecial(startSpecial); } else setYear(y);
  if (deep) powerOn();
});

// Info-Fenster (Teilen, Katalog, Impressum) hinter dem kleinen i-Knopf
$("infoBtn").onclick = () => { const s = $("infoSheet"); closeSheets("infoSheet"); s.hidden = !s.hidden; $("infoBtn").setAttribute("aria-expanded", String(!s.hidden)); };
$("infoClose").onclick = () => { $("infoSheet").hidden = true; $("infoBtn").setAttribute("aria-expanded", "false"); };

// ---------- Senderliste: alle Sender bzw. alle Beiträge lesbar, Antippen stellt ein ----------
function playTrack(s, i, at = 0) {   // Aufnahme von vorn (oder ab Sekunde „at“); die Sendeuhr dieses Senders wird darauf gestellt und läuft dann weiter
  release(s); s.idx = i; if (clocked(s)) airNow(s, i, at); if (at) s.resumeAt = at; want = null; goTo(s.pos);
}
const hhmm = ms => { const d = new Date(ms), days = Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return (days === 0 ? "" : days === 1 ? "morgen " : `in ${days} Tagen, `) + d.toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"}); };
function airInfo(s, ti) {   // „läuft gerade“ bzw. nächste Sendezeit
  const p = clockPos(s), a = startOf(s, ti), T = total(s), d = dur(s.tracks[ti]);
  return p >= a && p < a + d ? `● läuft gerade, noch ${Math.max(1, Math.round((a + d - p) / 60))} min` : `${hhmm(Date.now() + ((a - p + T) % T) * 1000)} Uhr · ${Math.max(1, Math.round(d / 60))} min`;
}
// ---------- Merkliste: Aufnahmen mit Stern, gespeichert auf dem Gerät ----------
let KEEP = []; try { KEEP = JSON.parse(localStorage.getItem("rtm-merk") || "[]"); } catch {}
const kept = t => KEEP.some(x => x.id === t.id);
function keep(t) {
  if (kept(t)) { KEEP = KEEP.filter(x => x.id !== t.id); if (isSaved(t)) dropSaved(t); }
  else { const {nice, bad, ...c} = t, y = t.date ? t.date.slice(0, 4) : /^\d{4}$/.test(t.station || "") ? t.station : MOMENTS[special] ? String(MOMENTS[special].from).slice(0, 4) : special ? "" : String(year); KEEP.push({...c, station: y || modeTxt(special).year || "Sonstige", date: t.date || (y ? y + "-01-01" : undefined), nodate: !t.date}); }
  try { localStorage.setItem("rtm-merk", JSON.stringify(KEEP)); } catch {} keepSync();
}
function keepSync() { MOMENTS.merk = {id: "merk", title: "Meine Aufnahmen", shown: "Gemerkte Aufnahmen" + (KEEP.some(isSaved) ? ` · ${KEEP.filter(isSaved).length} offline` : ""), from: "1949-01-01", tracks: KEEP}; specials.merk = {tracks: KEEP, chrono: true}; if (momentsLoaded) buildMenu(); }
function starBtn(t, text) {
  const b = document.createElement("button"), draw = () => { const k = kept(t); hbZeige(b, k ? "stern-voll" : "stern", text ? k ? "gemerkt" : "merken" : ""); b.classList.toggle("on", k); b.setAttribute("aria-label", k ? "Aus der Merkliste nehmen" : "Aufnahme merken"); b.setAttribute("aria-pressed", k); };
  b.className = "star"; b.onclick = e => { e.stopPropagation(); keep(t); document.querySelectorAll(".star").forEach(x => x.draw()); }; b.draw = draw; draw(); return b;
}
function nowCard(s) {   // was man gerade hört: Urheber, Sprache und Beschreibung aus dem Archiv
  const c = $("progNow"), t = s && (s.track || s.tracks[onAir(s).i]); c.hidden = !t; c.innerHTML = ""; if (!t) return;
  c.innerHTML = `<b>${esc(recTitle(t))}</b><small>${[t.c && !recTitle(t).includes(t.c) && esc(t.c), t.lang && esc(langName(t.lang)), `${Math.max(1, Math.round(dur(t) / 60))} min`].filter(Boolean).join(" · ")}</small>${t.de ? `<p class="kurz">${esc(t.de)}</p>` : ""}${t.x ? `<p>${esc(t.x)}</p>` : ""}`; c.dataset.id = t.id;
  if (!t.live) {
    const row = document.createElement("div"); row.className = "seekrow"; row.id = "seekRow"; row.hidden = true;
    row.innerHTML = `<button data-s="-30" aria-label="30 Sekunden zurück">−30 s</button><input type="range" id="seekBar" min="0" step="1" aria-label="Stelle in der Aufnahme"><button data-s="30" aria-label="30 Sekunden vor">+30 s</button><small id="seekTxt"></small>`;
    row.querySelectorAll("button").forEach(b => b.onclick = () => { const s = nearest(); if (s && s.el) seekTo(s, s.el.currentTime + +b.dataset.s); });
    const bar = row.querySelector("input"); bar.oninput = () => { seeking = true; $("seekTxt").textContent = `${mmss(+bar.value)} von ${mmss(+bar.max)}`; }; bar.onchange = () => { seeking = false; const s = nearest(); if (s) seekTo(s, +bar.value); };
    c.append(row);
  }
  const start = / \(Teil (?!1\/)\d+\/\d+\)$/.test(t.title || "") ? s.tracks.findIndex(x => x.ser === t.ser) : -1;   // mitten in ein Hörspiel geraten: von vorn beginnen
  if (start >= 0) { const b = document.createElement("button"); b.className = "star"; b.textContent = "Von Teil 1 an hören"; b.onclick = () => { playTrack(s, start); if (!on) powerOn(); closeProg(); }; c.append(b); }
  const sh = document.createElement("button"); sh.className = "star"; sh.textContent = "Teilen"; sh.draw = () => {}; sh.onclick = () => shareNow(sh); c.append(starBtn(t, true), sh); if (!t.live && window.caches) c.append(saveBtn(t)); progTick();
}
// ---------- Stelle in der Aufnahme: anzeigen, verschieben, merken ----------
let seeking = false;
const mmss = x => { x = Math.max(0, Math.round(x)); const h = x / 3600 | 0, m = (x % 3600) / 60 | 0, s = String(x % 60).padStart(2, 0); return h ? `${h}:${String(m).padStart(2, 0)}:${s}` : `${m}:${s}`; };
const recLen = s => s.el && isFinite(s.el.duration) && s.el.duration > 0 ? s.el.duration : dur(s.track);
function seekTo(s, sec) {
  if (!s.started || !s.el || !s.track || s.track.live) return; sec = clamp(sec, 0, Math.max(0, recLen(s) - 2));
  s.from = 0; try { s.el.currentTime = sec; } catch {} if (clocked(s)) airNow(s, s.idx % s.tracks.length, sec); progTick();
}
function progTick() {   // feine Linie unter dem Titel und Zeitleiste im Programmfenster
  const s = nearest(), ok = !!(on && s && s.started && s.el && s.track && !s.track.live), p = ok ? s.el.currentTime : 0, d = ok ? recLen(s) : 1;
  $("tunerInfo").style.setProperty("--p", ok ? clamp(p / d).toFixed(4) : 0);
  const c = $("progNow"); if ($("progSheet").hidden || c.hidden) return; if (ok && c.dataset.id !== s.track.id && !seeking) return nowCard(s);
  const row = $("seekRow"); if (!row) return; row.hidden = !ok; if (!ok || seeking) return;
  $("seekBar").max = Math.round(d); $("seekBar").value = p; $("seekTxt").textContent = `${mmss(p)} von ${mmss(d)}`;
}
// Weiterhören: lange Aufnahmen, die man mindestens zwei Minuten gehört und nicht beendet hat (nur auf dem Gerät gespeichert)
let HIST = [], histId = "", histSec = 0; try { HIST = JSON.parse(localStorage.getItem("rtm-hist") || "[]"); } catch {}
const histSave = () => { try { localStorage.setItem("rtm-hist", JSON.stringify(HIST)); } catch {} };
function histTick(s) {
  const t = s.track; if (!clocked(s) || !s.started || !s.el || s.el.paused || recLen(s) < 600) return;
  if (histId !== t.id) { histId = t.id; histSec = 0; } histSec++;
  const p = s.el.currentTime, d = recLen(s), old = HIST.find(x => x.id === t.id); if (p > d - 60) { if (old) { HIST = HIST.filter(x => x !== old); histSave(); } return; }
  if (histSec % 5 || histSec < (old ? 10 : 120)) return;
  HIST = [{id: t.id, title: t.title, c: t.c, ...homeOf(t), pos: Math.round(p), d: Math.round(d)}, ...HIST.filter(x => x.id !== t.id)].slice(0, 12); histSave();
}
function histDraw() {
  const ul = $("histList"); ul.innerHTML = ""; $("histBox").hidden = !HIST.length;
  HIST.slice(0, 3).forEach(x => {
    const li = document.createElement("li"), b = document.createElement("button"), del = document.createElement("button");
    b.innerHTML = `<span class="mi">${esc(x.y || String(MOMENTS[x.sp]?.from || "").slice(0, 4) || "") || hbZ("start")}</span><span class="mt"><b>${esc(recTitle({title: x.title}))}</b><small>noch ${Math.max(1, Math.round((x.d - x.pos) / 60))} von ${Math.round(x.d / 60)} min</small><i class="hp" style="--p:${clamp(x.pos / x.d).toFixed(3)}"></i></span>`;
    b.onclick = () => { closeMenu(); playFrom({...x, pos: Math.max(0, x.pos - 5)}); };
    del.className = "hdel"; del.textContent = "✕"; del.setAttribute("aria-label", "Aus der Liste nehmen"); del.onclick = () => { HIST = HIST.filter(h => h !== x); histSave(); histDraw(); };
    li.append(b, del); ul.append(li);
  });
}
function openProg(overview = false) {   // Programm des eingestellten Senders; overview: alle Sender mit dem, was dort gerade läuft
  const ul = $("progList"); if (SEITE.matches) progOver = overview; else closeSheets("progSheet"); ul.innerHTML = ""; $("liveFind").hidden = true;
  const L = STATIONS.filter(s => s.tracks.length), cur = nearest();
  const li = (html, cls, fn) => { const e = document.createElement("li"); if (fn) { const b = document.createElement("button"); b.innerHTML = html; b.onclick = () => { fn(); closeProg(); }; e.append(b); } else e.innerHTML = html; if (cls) e.className = cls; ul.append(e); return e; };
  const tab = $("progTab"); tab.hidden = true; ul.scrollTop = 0; nowCard(special === "live" || overview ? null : cur);
  if (special === "live") {
    const {all, page, fav} = GLOBE.list(), onScale = new Set(page.map(x => x.uuid));
    $("progHead").textContent = fav ? "Favoriten" : "Sender in Reichweite";
    $("progInfo").textContent = fav ? `${all.length} Favoriten. Antippen stellt den Sender ein.` : `${all.length} Sender rund um das Fadenkreuz, die nächsten zuerst.`;
    const lf = $("liveFind"); lf.hidden = false; lf.value = "";
    const show = (rows, far) => rows.slice(0, 400).forEach(x => {
      const where = [x.state, x.country].filter(Boolean).join(", "), tags = (x.tags || "").split(",").filter(Boolean).slice(0, 3).join(", ");
      const e = li(`<span class="pn">${esc(x.name)}</span><small>${esc(where)}${tags ? " · " + esc(tags) : ""}${!far && !fav && x.dist != null ? ` · ${Math.round(x.dist)} km` : ""}${isDead(x.uuid) ? " · sendet gerade nicht" : far || onScale.has(x.uuid) ? "" : " · ↻ Kugel dreht hin"}</small>`,
        cur && cur.uuid === x.uuid ? "on" : "", () => { revive(x); const s = STATIONS.find(t => t.uuid === x.uuid); if (s) goTo(s.pos); else GLOBE.go(x); });
      if (cur && cur.uuid === x.uuid && !far) setTimeout(() => e.scrollIntoView({block: "center"}), 30);
    });
    show(all); const text = $("progInfo").textContent; let lt = 0, job = 0;
    lf.oninput = () => { clearTimeout(lt); const q = lf.value.trim(), my = ++job;
      if (q.length < 2) { ul.innerHTML = ""; $("progInfo").textContent = text; show(all); return; }
      lt = setTimeout(async () => {
        $("progInfo").textContent = "Suche …"; const r = await GLOBE.find(q); if (my !== job || lf.hidden || special !== "live") return;
        ul.innerHTML = ""; ul.scrollTop = 0; $("progInfo").textContent = !r ? "Senderverzeichnis nicht erreichbar." : r.length ? `${r.length} Sender gefunden. Antippen dreht die Kugel hin.` : "Nichts gefunden."; show(r || [], true);
      }, 350); };
  } else if (shownEra === "1900") {   // Grammophon: der ganze Plattenstapel
    $("progHead").textContent = `Plattenstapel ${year}`; $("progInfo").textContent = `${L.length} Platten. Antippen legt sie auf.`;
    L.forEach((s, si) => {
      const t = s.tracks[0], e = li(`<span class="pn"><i>${si + 1}</i> ${esc(recTitle(t))}</span>${t.c ? `<small>${esc(t.c)}</small>` : ""}`, s === cur ? "on" : "", () => playTrack(s, 0)); e.append(starBtn(t));
      if (s === cur) setTimeout(() => e.scrollIntoView({block: "center"}), 30);
    });
  } else {
    const what = special ? modeTxt(special).dock : year; overview = overview || !cur;
    tab.hidden = !cur || L.length < 2; hbZeige(tab, overview ? "links" : "liste", overview ? `Programm von ${cur ? cur.name : ""}` : `Alle ${L.length} Sender${special ? "" : ` · Das Jahr ${year}`}`); tab.onclick = () => openProg(!overview);
    const all = scroll => L.forEach(s => {
      const i = onAir(s).i, e = li(`<span class="pn"><b>${esc(s.name)}</b> · ${esc(s.tag)}</span><span>${esc(recTitle(s.tracks[i]))}</span><small>${airInfo(s, i)} · ${s.tracks.length === 1 ? "1 Beitrag" : s.tracks.length + " Beiträge"}</small>`, s === cur ? "on" : "", () => goTo(s.pos));
      if (scroll && s === cur) setTimeout(() => e.scrollIntoView({block: "center"}), 30);
    });
    if (overview) {
      $("progHead").textContent = `Alle Sender · ${what}`; $("progInfo").textContent = L.length ? "Das läuft gerade. Antippen stellt den Sender ein." : "Hier gibt es keine Sender.";
      all(true);
    } else {
      const n = cur.tracks.length, now = onAir(cur).i, h = total(cur) / 3600;
      $("progHead").textContent = `${cur.name} · ${cur.tag}`;
      $("progInfo").textContent = n === 1 ? "Dieser Sender hat eine Aufnahme und wiederholt sie. Antippen spielt sie von vorn." : `${n} Beiträge · ${h < 1 ? Math.round(h * 60) + " Minuten" : h.toFixed(1).replace(".", ",") + " Stunden"} · Antippen spielt von vorn`;
      for (let k = 0; k < n; k++) {   // ab jetzt in Sendereihenfolge
        const i = (now + k) % n, t = cur.tracks[i];
        li(`<span class="pn">${esc(recTitle(t))}</span><small>${airInfo(cur, i)}${t.lang && t.lang !== "de" ? " · " + esc(langName(t.lang)) : ""}</small>`, k ? "" : "on", () => playTrack(cur, i)).append(starBtn(t));
      }
      if (n <= 5 && L.length > 1) { tab.hidden = true; li(`Das läuft auf allen ${L.length} Sendern`, "pg"); all(false); }   // kurzes Programm: die anderen Sender gleich darunter
    }
  }
  $("progSheet").hidden = false; progTick(); const whole = overview || shownEra === "1900"; $("progSheet").dataset.view = whole ? "all" : ""; yearCard(whole && special !== "live");
}
let YEARS = null;
async function yearCard(show) {   // was in diesem Jahr geschah, dazu passende historische Momente
  const c = $("progYear"), y = year; c.hidden = true; if (!show || special) return;
  try { YEARS ||= await (await fetch("jahre.json")).json(); } catch { return; } await loadMoments(); if (y !== year || special || $("progSheet").dataset.view !== "all") return;
  c.innerHTML = `<b>Das Jahr ${y}</b><ul>${(YEARS[y] || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  Object.values(MOMENTS).filter(m => m.id !== "heute" && m.id !== "merk" && String(m.from).startsWith(y)).forEach(m => { const b = document.createElement("button"); b.className = "progtab"; b.textContent = `Anhören: ${m.title}`; b.onclick = () => { closeProg(); setSpecial(m.id); }; c.append(b); });
  c.hidden = false;
}
const closeProg = () => { if (!SEITE.matches) $("progSheet").hidden = true; };
// Am Rechner steht die Senderliste fest neben dem Gerät (wie das Programm beim Fernseher) und geht von selbst mit; schmaler ist sie ein Fenster wie überall.
const SEITE = matchMedia("(min-width:1200px) and (min-height:600px)");
let progOver = false, seiteStand = "", seiteT = 0;
function seiteStelle() {
  const box = $("progSheet"), fest = SEITE.matches; document.body.classList.toggle("seite", fest); box.classList.toggle("hb-blatt", !fest); box.setAttribute("role", fest ? "region" : "dialog"); box.hidden = !fest; seiteStand = ""; if (fest) seiteNeu();
}
function seiteNeu() {   // nur neu zeichnen, wenn sich etwas Sichtbares geändert hat; während man darin sucht, bleibt die Liste stehen
  if (!SEITE.matches || seiteT) return; seiteT = setTimeout(() => { seiteT = 0;
    const cur = nearest(), stand = [shownEra, special, year, STATIONS.map(s => s.uuid || s.name + s.tracks.length).join(), cur && (cur.uuid || cur.name), cur && special !== "live" && cur.idx, Math.floor(Date.now() / 6e4)].join("|");
    if (stand === seiteStand || $("liveFind").value.trim() || $("progSheet").contains(document.activeElement) && document.activeElement.matches("input")) return; seiteStand = stand; openProg(progOver);
  }, 200);
}
SEITE.addEventListener("change", () => { seiteStelle(); refit(60); });
$("tunerInfo").onclick = e => { if (e.target.closest("a")) return; if (SEITE.matches) return openProg(!progOver); $("progSheet").hidden ? openProg() : closeProg(); };
$("tunerInfo").onkeydown = e => { if (e.target !== e.currentTarget) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openProg(); } };
$("progClose").onclick = closeProg;
$("restartBtn").onclick = () => { const s = nearest(); if (clocked(s)) playTrack(s, s.idx % s.tracks.length); };
setInterval(() => scout(), 1000);
let lastLive = "", lastSec = 0;
setInterval(() => {   // nach 20 s Hören merken, damit die App beim nächsten Öffnen mit diesem Livesender weitermacht
  const s = special === "live" && on && nearest(); if (!s || !s.started) return; if (s.uuid !== lastLive) { lastLive = s.uuid; lastSec = 0; }
  if (++lastSec === 20) { const g = globeList.find(x => x.uuid === s.uuid); if (g) try { localStorage.setItem("rtm-last", JSON.stringify(g)); } catch {} }
}, 1000);
setInterval(() => {   // Sekundentakt: hängende Sender anstoßen (Wächter) und gehörte Platten merken
  progTick(); if (!on) return; let b = null; STATIONS.forEach(s => { if (s.sig > .5 && (!b || s.sig > b.sig)) b = s; });
  if (b) { watch(b); mediaPos(b); histTick(b); }
  if (b && !b.started && !b.done) update();
  if (b && b.rec && b.started && ARM.isDown()) heardTick(b.track);
}, 1000);

// ---------- Sperrbildschirm / Kopfhörertasten ----------
let msKey = "";
function mediaInfo(s) {
  const ms = navigator.mediaSession; if (!ms || typeof MediaMetadata === "undefined") return; ms.playbackState = on ? "playing" : "paused";
  const t = s && s.track, key = t ? t.id + s.name : ""; if (!t || key === msKey) return; msKey = key;
  ms.metadata = new MediaMetadata({title: recTitle(t), artist: s.rec ? `${t.c || "Schallplatte"} · ${year}` : `${s.name} · ${s.tag}`, album: `Radio · ${special ? modeTxt(special).year || "Live" : year}`,
    artwork: [t.img ? {src: `https://archive.org/services/img/${t.id.slice(3)}`, sizes: "180x180"} : {src: "icon-512.png", sizes: "512x512", type: "image/png"}]});
}
function mediaPos(s) { const ms = navigator.mediaSession; if (!ms || !ms.setPositionState || !s.started || !s.el || !s.track || s.track.live) return; try { const d = recLen(s); ms.setPositionState({duration: d, position: Math.min(d, s.el.currentTime), playbackRate: 1}); } catch {} }
const seekBy = n => { const s = nearest(); if (s && s.el) seekTo(s, s.el.currentTime + n); };
if (navigator.mediaSession) for (const [k, f] of [["seekbackward", d => seekBy(-(d.seekOffset || 30))], ["seekforward", d => seekBy(d.seekOffset || 30)], ["seekto", d => { const s = nearest(); if (s) seekTo(s, d.seekTime); }], ["play", () => on || $("power").onclick()], ["pause", () => on && $("power").onclick()], ["stop", () => on && $("power").onclick()], ["nexttrack", () => jump(1)], ["previoustrack", () => jump(-1)]]) try { navigator.mediaSession.setActionHandler(k, f); } catch {}

// ---------- Sprache ----------
const langSync = () => document.querySelectorAll("#langSel button").forEach(b => b.classList.toggle("on", (b.dataset.l === "de") === onlyDe));
document.querySelectorAll("#langSel button").forEach(b => b.onclick = () => { onlyDe = b.dataset.l === "de"; langPass = 0; try { localStorage.setItem("rtm-lang", onlyDe ? "de" : "all"); } catch {} langSync(); if (!special) rebuild(); });
langSync();

// ---------- Fahrt durch die Zeit: das Radio dreht von selbst Jahr für Jahr weiter ----------
// Jeder Halt spielt eine Aufnahme des Jahres (deutsche bevorzugt) an und fährt nach der gewählten Zeit weiter. Andere Sender im selben Jahr darf man dabei einstellen; wer selbst ein Jahr wählt oder ausschaltet, beendet sie.
const TOUR = (() => {
  const START = 1900, END = 1990; let every = 0, waited = 0, at = 0, y = 0, busy = false, run = 0;
  const show = () => { const b = $("tourBar"); b.hidden = !every; if (every) $("tourTxt").textContent = busy || !at ? `Zeitfahrt · ${y}` : `${y} · weiter in ${mmss((at - Date.now()) / 1000)}`; };
  async function halt(to) {
    const r = ++run; busy = true; at = waited = 0; y = to; show(); setYear(y); await loadYear(y); while (settling) await new Promise(f => setTimeout(f, 60));
    if (r !== run || !every) return; if (year !== y || special) return stop();
    const L = STATIONS.filter(s => s.tracks.length), de = L.filter(s => s.de), P = de.length && Math.random() < .7 ? de : L, s = P[Math.random() * P.length | 0];
    if (s) goTo(s.pos); if (!on) powerOn(); busy = false; at = Date.now() + every * 1000; show();
  }
  function stop() { run++; every = 0; at = 0; busy = false; show(); }
  function tick() {
    if (!every || busy) return; if (!on || special || year !== y) return stop();
    const s = nearest(); if (s && !s.started && !s.done && ++waited < 40) at += 1000;   // Ladezeit zählt nicht mit, aber ein totes Jahr hält nicht auf
    if (Date.now() >= at) return y >= END ? stop() : void halt(y + 1); show();
  }
  setInterval(tick, 1000); $("tourStop").onclick = stop; $("tourNext").onclick = () => y >= END ? stop() : halt(y + 1);
  document.querySelectorAll("#tour button").forEach(b => b.onclick = () => { closeMenu(); every = +b.dataset.s; halt(special || year >= END ? START : year); });
  return {stop, get on() { return !!every; }};
})();

// ---------- Einschlaftimer ----------
document.querySelectorAll("#sleep button").forEach(b => b.onclick = () => {
  let ms = +b.dataset.m * 6e4;
  if (b.dataset.m === "end") {   // so lange, wie die laufende Aufnahme noch dauert
    const s = nearest(); if (!(on && s && s.started && s.el && s.track && !s.track.live)) { $("sleepInfo").textContent = "erst eine Aufnahme einstellen"; return; }
    ms = Math.max(5, recLen(s) - s.el.currentTime) * 1000;
  }
  sleepAt = ms ? Date.now() + ms : 0; sleepInfo(); if (ms && !on) powerOn(); update();
});
function sleepInfo() {
  const left = sleepAt ? Math.ceil((sleepAt - Date.now()) / 6e4) : 0; $("sleepInfo").textContent = sleepAt ? `aus in ${left} min` : "";
  document.querySelectorAll("#sleep button").forEach(b => b.classList.toggle("on", !sleepAt ? b.dataset.m === "0" : false));
}
setInterval(() => { if (!sleepAt) return; if (Date.now() >= sleepAt) { sleepAt = 0; if (on) $("power").onclick(); } else if (sleepAt - Date.now() < 31000) update(); sleepInfo(); }, 1000);
keepSync();
// Von einem anderen Gerät kam Neues (stand.js aus der Konsole): neu lesen, sonst schriebe das Nächste den alten Stand zurück
addEventListener("hb-stand", e => {
  const da = k => e.detail.keys.includes(k), lies = k => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch { return []; } };
  if (da("rtm-merk")) { KEEP = lies("rtm-merk"); keepSync(); document.querySelectorAll(".star").forEach(x => x.draw()); }
  if (da("rtm-hist")) { HIST = lies("rtm-hist"); histDraw(); }
  if (da("rtm-heard")) { HEARD.clear(); for (const id of lies("rtm-heard")) HEARD.add(id); }
});

// ---------- Fenster: der Tastaturfokus geht beim Öffnen hinein und beim Schließen dorthin zurück, wo er war ----------
["momentMenu", "progSheet", "infoSheet"].forEach(id => {
  const box = $(id); let from = null; box.tabIndex = -1;
  new MutationObserver(() => {
    if (!box.hidden) { if (id === "progSheet" && SEITE.matches) return; if (!box.contains(document.activeElement)) { from = document.activeElement; box.focus({preventScroll: true}); } }
    else if (from && (box.contains(document.activeElement) || document.activeElement === document.body)) { from.focus({preventScroll: true}); from = null; }
  }).observe(box, {attributeFilter: ["hidden"]});
});

// ---------- Start (ganz am Ende: alles oben ist dann definiert) ----------
seiteStelle(); setInterval(seiteNeu, 15000);
boot();
