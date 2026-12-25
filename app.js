"use strict";
// Grundlagen: Epochen, Zustand, Sendeuhr, Sender aufbauen.
// app.js, dial.js, player.js und ui.js teilen sich die globalen Namen und werden in dieser Reihenfolge geladen.
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- Epochen / Modelle ----------
const KHZ = v => Math.round(520 + v * 1090) + " kHz", MTR = v => Math.round(600 - v * 400) + " m";
const MHZ = v => (87.5 + v * 20.5).toFixed(1) + " MHz", MHZ2 = v => (87.5 + v * 20.5).toFixed(2) + " MHz";
const ERAS = [
  {key: "1900", from: 1900, name: "Grammophon – Platten wechseln", brand: "Phonograph", max: 9, unit: v => { const l = STATIONS.filter(s => s.tracks.length), i = l.findIndex(s => Math.abs(s.pos - v) < .002); return i < 0 ? "–" : `Platte ${i + 1}/${l.length}`; }, range: [0, 1], hp: 520, lp: 2400, noise: .17},
  {key: "1920", from: 1920, name: "Batterie-Empfänger im Holzkasten", brand: "Æther", max: 10, unit: MTR, range: [600, 200], hp: 420, lp: 2200, noise: .12},
  {key: "1931", from: 1931, name: "Kathedral-Radio", brand: "Nordlicht", max: 14, unit: MTR, range: [600, 200], hp: 300, lp: 2800, noise: .10},
  {key: "1939", from: 1939, name: "Bakelit-Kleinsuper", brand: "Weltklang", max: 20, unit: KHZ, range: [520, 1610], hp: 220, lp: 3600, noise: .08},
  {key: "1949", from: 1949, name: "Superhet mit magischem Auge", brand: "Orion", max: 28, unit: KHZ, range: [520, 1610], hp: 150, lp: 5500, noise: .055},
  {key: "1960", from: 1960, name: "Transistor-Koffergerät", brand: "Sonett", max: 18, unit: MHZ, range: [88, 108], hp: 200, lp: 5000, noise: .05},
  {key: "1970", from: 1970, name: "Stereo-Receiver, Teakgehäuse", brand: "Tonmeister", max: 32, unit: MHZ, range: [88, 108], hp: 60, lp: 13000, noise: .022},
  {key: "antike", from: 9999, name: "Orakel – Schriftrollen", brand: "ΔΕΛΦΟΙ", max: 8, unit: v => { const l = STATIONS.filter(s => s.tracks.length), i = l.findIndex(s => Math.abs(s.pos - v) < .002); return i < 0 ? "–" : `Rolle ${i + 1}/${l.length}`; }, range: [0, 1], hp: 200, lp: 3200, noise: .08},
  {key: "2100", from: 9999, name: "Holo-Resonator", brand: "AETHER-9", max: 20, unit: v => (2100 + v * 900).toFixed(2) + " THz", range: [2100, 3000], hp: 40, lp: 18000, noise: .004},
  {key: "1980", from: 1980, name: "Digital-Tuner", brand: "T U N E R", max: 36, unit: MHZ2, range: [88, 108], hp: 30, lp: 17000, noise: .01}];
const eraOf = y => ERAS.filter(e => y >= e.from).pop();
const PROG = {h: "Hörspiel", p: "Schallplatten", r: "Radioshow", m: "Musik", c: "Chronik"};
const CATS = {politik: "Politik", nachrichten: "Nachrichten", geschichte: "Zeitgeschichte", kultur: "Kultur"};
const CITIES = ["Berlin", "Hamburg", "Leipzig", "München", "Wien", "Hilversum", "London", "Paris", "Luxemburg", "Beromünster", "Prag", "Warschau", "Rom",
  "Stockholm", "Kopenhagen", "Brüssel", "Straßburg", "Sottens", "Budapest", "Königsberg", "Köln", "Stuttgart", "Frankfurt", "Breslau", "Monte Ceneri", "Oslo",
  "Dresden", "Bremen", "Hannover", "Nürnberg", "Saarbrücken", "Zürich", "Bern", "Basel", "Graz", "Innsbruck", "Amsterdam", "Rotterdam", "Lyon", "Marseille", "Madrid", "Lissabon", "Athen", "Helsinki", "Riga", "Danzig", "Bukarest", "Sofia", "Belgrad", "Triest"];

// ---------- Zustand ----------
let sleepAt = 0;
let special = null, specials = {}, catalog = {}, on = false, year = 1949, tune = .5, vol = .6, tone = .5, ctx, nodes = {}, shownEra = "1949", STATIONS = [];
let volKept = false, volT = 0; try { const v = parseFloat(localStorage.getItem("rtm-vol")); if (v >= .08 && v <= 1) { vol = v; volKept = true; } } catch {}   // zuletzt eingestellte Lautstärke; fast stumm wird nicht übernommen
const keepVol = () => { volKept = true; clearTimeout(volT); volT = setTimeout(() => { try { localStorage.setItem("rtm-vol", vol.toFixed(2)); } catch {} }, 300); };

const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pref = t => t.lang === "de" || t.lang === "ar" ? 1 : 0;
const SEQ = ["antike", ...Array.from({length: 91}, (_, i) => 1900 + i), "live", "zukunft"];
const MODE_TXT = {
  antike: {brand: "Chronos", era: "Ferne Vergangenheit – Hörspiele", dock: "Ferne Vergangenheit · Radio-Hörspiele", year: "🏛 Antike", era_key: "1920",
    info: "Ferne Vergangenheit – Reporter berichten live aus der Antike („You Are There“) und Hörspiele."},
  live: {brand: "Weltempfänger", era: "Jetzt – Erdkugel drehen, Sender rund um das Fadenkreuz", dock: "Jetzt · Weltempfänger: Kugel drehen", info: "Heute – Live-Sender aus aller Welt. Dreh die Erdkugel: die Sender rund um das Fadenkreuz erscheinen auf der Skala."},
  zukunft: {brand: "Futura", era: "Zukunft – Science-Fiction-Hörspiele", dock: "Zukunft · Science-Fiction-Hörspiele", year: "🚀 Zukunft",
    info: "Zukunft – Science-Fiction-Hörspiele aus dem Radio."}
};
let MOMENTS = {};
function modeTxt(k) {
  if (MODE_TXT[k]) return MODE_TXT[k];
  const m = MOMENTS[k]; if (!m) return {};
  return {brand: undefined, era: m.title, dock: "Historischer Moment · " + m.title, year: m.shown, info: `${m.title} (${m.shown}) – dreh an der Sendersuche.`};
}
// Rotation wie im echten Radio: was du schon gehört hast, kommt erst wieder, wenn der Rest dran war
const HEARD = (() => { try { return new Set(JSON.parse(localStorage.getItem("rtm-heard") || "[]")); } catch { return new Set(); } })();
function shuffle(l) { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }
function rotate(tracks) {   // ungehörte zuerst (gemischt), gehörte danach (gemischt); ist alles gehört, beginnt die Runde von vorn
  const fresh = shuffle(tracks.filter(t => !HEARD.has(t.id))), old = shuffle(tracks.filter(t => HEARD.has(t.id)));
  if (!fresh.length && old.length > 1) old.forEach(t => HEARD.delete(t.id));
  return fresh.concat(old);
}
let heardCur = null, heardSince = 0;
function heardTick(t) {   // als gehört zählt eine Aufnahme nach 20 s hörbarer Wiedergabe
  if (!t || t.live || HEARD.has(t.id)) return; const now = performance.now();
  if (heardCur !== t.id) { heardCur = t.id; heardSince = now; return; }
  if (now - heardSince > 20000) { HEARD.add(t.id); const l = [...HEARD]; try { localStorage.setItem("rtm-heard", JSON.stringify(l.slice(-20000))); } catch {} }
}
// ---------- Sendeuhr ----------
// Jeder Sender ist eine Endlos-Playlist in fester Reihenfolge. Aus der echten Uhrzeit und den Spieldauern (Feld "d") ergibt sich,
// welche Aufnahme gerade an welcher Stelle läuft – auch wenn die App zwischendurch geschlossen war.
const dur = t => Math.max(5, t.d || 600), total = s => s.total ||= s.tracks.reduce((k, t) => k + dur(t), 0);
const clocked = s => !!s && !s.rec && s.tracks.length > 0 && !s.tracks[0].live;   // Platten beginnen immer vorn, Livestreams haben ihre eigene Uhr
const startOf = (s, i) => s.tracks.slice(0, i).reduce((k, t) => k + dur(t), 0);
const phase = s => s.phase ??= [...(s.name + "|" + (special || year))].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const clockPos = s => { const T = total(s); return (((Date.now() / 1000 + phase(s) + (s.shift || 0)) % T) + T) % T; };
function onAir(s) {   // → {i: Nummer der laufenden Aufnahme, off: Sekunden seit ihrem Beginn}
  let p = clockPos(s), i = 0; while (i < s.tracks.length - 1 && p >= dur(s.tracks[i])) p -= dur(s.tracks[i++]);
  for (let n = 0; n < s.tracks.length && s.tracks[i].bad; n++) { i = (i + 1) % s.tracks.length; p = 0; }   // nicht abrufbare Aufnahmen überspringen
  return {i, off: p};
}
function closest(p = tune) { let b, d = 9; for (const s of STATIONS) if (s.tracks.length && Math.abs(s.pos - p) < d) { b = s; d = Math.abs(s.pos - p); } return b; }
const nearest = () => { const s = closest(); return s && Math.abs(s.pos - tune) < .03 ? s : undefined; };   // eingestellter Sender
function airNow(s, i, at = 0) { s.shift = (s.shift || 0) + startOf(s, i) + Math.min(at, dur(s.tracks[i]) - 1) - clockPos(s); }   // Uhr dieses Senders so stellen, dass Aufnahme i jetzt beginnt (bzw. bei Sekunde „at“ steht)
const seededShuffle = (l, seed) => { const r = seeded(seed), a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LANGS = {en: "EN", de: "DE", ar: "AR", es: "ES", nl: "NL", it: "IT", pl: "PL", el: "EL", fr: "FR", ru: "RU", ja: "JA", zh: "ZH"};
function buildSpecialStations() {
  const by = {}; (specials[special]?.tracks || []).forEach(t => (by[t.station || "Sender"] ||= []).push(t));
  const T = Object.entries(by), r = seeded(911);   // gleicher Sendername = ein Sender mit Playlist
  for (let i = T.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [T[i], T[j]] = [T[j], T[i]]; }
  const chrono = specials[special]?.chrono; if (chrono) T.sort((a, b) => (+a[0] || 9999) - (+b[0] || 9999));   // „Heute vor … Jahren“: die Skala ist ein Zeitstrahl
  else T.sort((a, b) => pref(b[1][0]) - pref(a[1][0]));   // deutsche und arabische Sender zuerst (am linken Rand der Skala)
  const n = T.length;
  STATIONS = T.map(([name, tr], i) => ({k: "geschichte", de: tr[0].lang === "de", pri: pref(tr[0]), tag: chrono && +name ? `vor ${new Date().getFullYear() - name} Jahren` : (LANGS[tr[0].lang] || "") + (tr[0].live ? " · LIVE" : ""), tracks: seededShuffle(units(tr), 77 + i).flat(), name, pos: n > 1 ? .10 + .80 * i / (n - 1) : .5,
    q: 0, sig: 0, tok: 0, fail: 0, idx: 0}));
  STATIONS.W = n > 1 ? Math.max(.012, Math.min(.045, .45 * .80 / (n - 1))) : .045;
}
const langName = l => { try { return new Intl.DisplayNames("de", {type: "language"}).of(l); } catch { return LANGS[l] || l; } };
const esc = x => String(x ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));   // Titel und Sendernamen kommen aus fremden Archiven
// Archivtitel lesbar machen: „Jack Benny Program 1942-10-11 Two Cadets“ → „Jack Benny Program: Two Cadets · 11.10.1942“
function recTitle(t) {
  if (t.nice) return t.nice;
  const raw = String(t.title || ""); let s = raw.replace(/\s*\(Schellack \d{4}\)\s*$/, "").replace(/\.(mp3|m4a|ogg|flac|wav)$/i, "").replace(/_+/g, " ").replace(/\s*[|(\[]\s*(FLAC|MP3|Audio|\d+m ?\d+s)\s*[)\]]?\s*$/i, "").replace(/\s+/g, " ").trim(), d = "";
  s = s.replace(/^R?adio 100: Festival 2017: (Hörstation: )?/, "Radio 100: ").replace(/^Radio 100: (?=Radio 100|Radio Glasnost)/, "").replace(/(Glasnost) (19\d\d)(\d\d)(\d\d)?\b/, (_, g, y, m, d) => `${g} · ${d ? d + "." : ""}${m}.${y}`);
  s = s.replace(/^(.+?) - (.+) - (19\d\d) (\p{Lu}[\p{L} .-]+)$/u, "$1: $2 ($3, mit $4)").replace(/(\d\d)-(\d\d)-(19\d\d)/, (x, d, m, y) => +m <= 12 ? `${d}.${m}.${y}` : x).replace(/\s+-\s+\((DE|AT|CH), ?([^)]*)\)?$/, " ($2)");   // Theater-Mitschnitte und Sportreportagen
  if (/^(to be deleted|test upload!*|untitled)$/i.test(s)) s = "Aufnahme ohne Titel";
  // Dateinamen und Katalognummern, die als Titel im Archiv stehen
  s = s.replace(/\s+-\s+DPLA\s+-\s+[0-9a-f]{20,}$/, "").replace(/^Gv (19\d\d)(\d\d)(\d\d) \d\d (\d\d)$/, (_, y, m, d, n) => `Aufnahme vom ${d}.${m}.${y}, Teil ${+n}`).replace(/^(\d\d)(0[1-9]|1[0-2])([0-2]\d|3[01]) (\p{Lu}.*)$/u, "$4 · $3.$2.19$1");
  if (/Schellack \d{4}\)/.test(raw)) s = s.replace(/(\s+(Berliner|Columbia))?\s+\d{5,}( ?X)?$/, "");
  if (!s.includes(" ") && (/^[a-z]+(-[a-z0-9]+){2,}$/.test(s) || s.split("-").length > 6 && s.length / s.split("-").length > 4)) s = s.replace(/-\d{5,}$/, "").replace(/-/g, " ").replace(/^\p{Ll}/u, c => c.toUpperCase());
  if (!s.includes(" ") && s.length > 14) s = s.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").replace(/(\p{Ll})(19\d\d)/u, "$1 $2 ").trim();
  const m = s.match(/^(.*?)[\s(\[,-]*\b(1[89]\d\d|20\d\d)[-. ](0[1-9]|1[0-2])[-. ](0[1-9]|[12]\d|3[01])\b[\s)\],:-]*(.*)$/);
  if (m) {
    d = `${m[4]}.${m[3]}.${m[2]}`; const show = m[1].replace(new RegExp("^" + m[2] + "\\s+"), "").replace(/[\s:–-]+$/, ""), rest = m[5].replace(/^\d{4}Z?\s+/, "");
    s = show && rest ? `${show}: ${rest}` : show || rest;
  }
  if (s.length > 8 && s === s.toUpperCase() && /[A-ZÄÖÜ]{4}/.test(s)) s = s.toLowerCase().replace(/(^|[\s("'.-])(\p{L})/gu, (_, p, c) => p + c.toUpperCase());
  s = s.trim(); return t.nice = (s || raw) + (d && s ? ` · ${d}` : "");
}
// Einstellung „nur Deutsch“: gilt, sobald ein Jahr deutsche Aufnahmen hat; ein Suchtreffer in anderer Sprache hebt sie für sein Jahr auf
let onlyDe = false, langPass = 0; try { onlyDe = localStorage.getItem("rtm-lang") === "de"; } catch {}
const deYear = () => onlyDe && langPass !== year && Object.values(catalog[year] || {}).some(l => l.some(t => t.lang === "de"));
// Mehrteilige Aufnahmen („parts“: [Datei, Sekunden, eigener Titel?]) werden zu einzelnen Aufnahmen, die auf einem Sender der Reihe nach laufen
const unroll = l => l.flatMap(({parts, ...t}) => !parts ? [t] : parts.map(([f, d, title, de = t.de], i) => {
  const item = t.url.split("/download/")[1].split("/")[0], file = f.split("/").map(encodeURIComponent).join("/"), at = t.u2 ? t.u2.indexOf(`/${item}/`) : -1, own = decodeURIComponent(t.url).endsWith(`/${f}`);
  return {...t, id: own ? t.id : `ia:${item}/${f}`, title: title || `${t.title} (Teil ${i + 1}/${parts.length})`, d, de, url: `https://archive.org/download/${item}/${file}`, u2: at < 0 ? undefined : t.u2.slice(0, at) + `/${item}/${file}`, ser: t.id, first: i ? undefined : t.title};
}));
const units = l => { const U = new Map(); l.forEach((t, i) => { const k = t.ser || i; U.has(k) ? U.get(k).push(t) : U.set(k, [t]); }); return [...U.values()]; };   // Folgen bleiben beim Verteilen und Mischen zusammen
const dayKey = t => { const s = t.title || "", m = /(\d\d)\.(\d\d)\.\d{4}$/.exec(s), i = /\b19\d\d-(\d\d)-(\d\d)\b/.exec(s); return m ? +(m[2] + m[1]) : i ? +(i[1] + i[2]) : 9999; };   // 17.06.1953 → 617
const yearList = k => { const l = catalog[year]?.[k] || []; return deYear() ? l.filter(t => t.lang === "de") : l; };
function buildRecords() {   // Grammophon: jede Aufnahme ist eine eigene Platte im Stapel – alle Aufnahmen des Jahres
  const all = []; Object.keys(CATS).forEach(k => yearList(k).forEach(t => all.push({k, t})));
  const order = rotate(all.map(x => x.t)), at = new Map(order.map((t, i) => [t, i])); all.sort((x, y) => at.get(x.t) - at.get(y.t));   // Plattenstapel: ungehörte Platten oben
  const n = all.length;
  STATIONS = all.map(({k, t}, i) => ({k, de: t.lang === "de", tag: CATS[k], tracks: [t], name: recTitle(t).slice(0, 40), rec: true, pos: n > 1 ? .04 + .92 * i / (n - 1) : .5, q: 0, sig: 0, tok: 0, fail: 0, idx: 0}));
  STATIONS.W = n > 1 ? Math.max(.004, Math.min(.045, .45 * .92 / (n - 1))) : .045;
  const s = closest(); if (s) tune = raw = s.pos;   // es liegt immer genau eine Platte bereit
}
let globeList = [], globeSeen = false;
function buildGlobeStations() {   // Weltempfänger: Sender rund um den Mittelpunkt der Erdkugel, von West nach Ost auf der Skala
  const L = globeList.slice().sort((a, b) => a.lon - b.lon || a.lat - b.lat), n = L.length;
  STATIONS = L.map((x, i) => ({k: "nachrichten", de: /^de/i.test(x.lang) || x.lang === "german", uuid: x.uuid, tag: [x.cc, x.state].filter(Boolean).join(" · ").slice(0, 26),
    tracks: [{id: "rb:" + x.uuid, title: `${x.name}${x.tags ? " (" + x.tags.split(",").slice(0, 3).join(", ") + ")" : ""}`, station: x.name, url: x.url, source: x.home, license: "Live-Stream", lang: x.lang, live: true, sub: [[...new Set([x.state, x.country])].filter(Boolean).join(", "), (x.tags || "").split(",").filter(Boolean).slice(0, 3).join(", ")].filter(Boolean).join(" · ")}],
    name: x.name.slice(0, 26), pos: n > 1 ? .05 + .90 * i / (n - 1) : .5, q: 0, sig: 0, tok: 0, fail: 0, idx: 0}));
  STATIONS.W = n > 1 ? Math.max(.006, Math.min(.045, .45 * .9 / (n - 1))) : .045;
}
let nudged = false;
function nudgeDrum() {   // Skalenwalze dreht sich ein Stück an und federt zurück – mit Klack-Geräusch
  if (special !== "live") return; const g = $("glass"); g.classList.remove("nudge"); void g.offsetWidth; g.classList.add("nudge");
  sfx("flip"); setTimeout(() => special === "live" && sfx("flip"), 700); setTimeout(() => g.classList.remove("nudge"), 1500);
}
function pagebar(pg) {   // Achteck-Walze: welche Seite oben liegt; oben und unten schauen die Nachbarflächen heraus
  const pages = pg ? pg.pages : 1, cur0 = pg ? pg.page : 0;
  if (!nudged) { nudged = true; setTimeout(nudgeDrum, 2200); }   // beim Öffnen kurz anwippen: zeigt, dass sich die Walze drehen lässt
  const b = $("pagebar"); b.hidden = false; const n = Math.min(pages, 12), cur = Math.round(cur0 * (n - 1) / Math.max(1, pages - 1));
  b.innerHTML = Array.from({length: Math.max(2, n)}, (_, i) => `<i class="${i === cur ? "on" : ""}${i ? " f" : ""}"></i>`).join("");
  $("glass").classList.toggle("favface", cur0 > 0);
}
function globeArrived(list, pick, pg) {   // neue Senderliste nach dem Drehen der Kugel (oder Favoriten bei geschlossener Klappe)
  const first = !globeList.length; if (special !== "live") return; globeSeen = true; pagebar(pg);
  const same = list.length === globeList.length && list.every((x, i) => x.uuid === globeList[i].uuid); globeList = list;
  if (first) placeRadio(true);
  if (!same) { stopAll(); buildStations(); buildScale(); applyEra(); }
  const want = pick || (list[0] && list[0].uuid), s = STATIONS.find(x => x.uuid === want) || (list[0] && STATIONS.find(x => x.uuid === list[0].uuid));   // Sender am Fadenkreuz bzw. angetippter Sender
  if (s && (pick || !same)) { tune = s.pos; raw = tune; }
  update();
}
function buildStations() {
  if (special === "live") return buildGlobeStations();
  if (special) return buildSpecialStations();
  if (shownEra === "1900") return buildRecords();
  const E = ERAS.find(e => e.key === shownEra), r = seeded(year * 7919 + 13);
  const cap = Math.max(4, Math.round(E.max * (innerWidth < 720 || FLAT.matches ? .55 : 1)));   // auf dem Handy passen weniger Namen auf die Skala
  // Jeder Sender hat ein Thema und eine Sprachgruppe (deutsch/andere). Wie viele Sender eine Gruppe bekommt, richtet sich nach ihrer
  // Spieldauer (deutsche zählen doppelt); kein Sender soll unter 15 Minuten Programm haben, solange sich das vermeiden lässt.
  // „Kultur“ ist nach Hörspiel, Radioshow, Musik und Schallplatten getrennt, damit jeder Sender ein erkennbares Profil hat.
  const chron = Object.keys(CATS).flatMap(yearList).filter(x => x.p === "c"); if (chron.length < 3) chron.length = 0;
  const G = []; Object.keys(CATS).forEach(k => { const l = yearList(k); [true, false].forEach(de => new Set(l.map(x => x.p || "")).forEach(p => { const tr = l.filter(x => (x.lang === "de") === de && (x.p || "") === p); if (tr.length && (p !== "c" || !chron.length)) G.push({k, p: p === "c" ? "" : p, de, tr, n: 1, D: tr.reduce((h, t) => h + dur(t), 0)}); })); });
  if (chron.length) G.push({k: "nachrichten", p: "c", de: true, tr: chron, n: 1, D: chron.reduce((h, t) => h + dur(t), 0)});   // ein Sender spielt die datierten Originalberichte des Jahres in zeitlicher Folge
  for (;;) {   // Kleinstgruppen (unter 15 min) in eine verwandte legen: gleiche Sprachgruppe, sonst gleiches Thema
    const s = G.filter(g => g.p === "c" ? g.D < 300 : g.D < 900 || G.length > cap * .75).sort((x, y) => x.D - y.D)[0]; if (!s) break;
    const free = G.some(g => g !== s && g.p !== "c" && g.de === s.de) ? g => g.p !== "c" : () => true;   // die Chronik bleibt möglichst unter sich
    const kin = G.filter(g => g !== s && free(g) && g.de === s.de && g.k === s.k).sort((x, y) => x.D - y.D)[0]; if (kin) { G.splice(G.indexOf(s), 1); kin.p = kin.D > 4 * s.D ? kin.p : ""; kin.tr = kin.tr.concat(s.tr); kin.D += s.D; continue; }
    const o = G.filter(g => g !== s && free(g) && g.de === s.de).sort((x, y) => x.D - y.D)[0] || (!s.de && G.find(g => g !== s && g.k === s.k)); if (!o) break;
    G.splice(G.indexOf(s), 1); if (o.k !== s.k) { o.mix = o.D < 5400 || o.mix; } o.tr = o.tr.concat(s.tr); o.D += s.D;
  }
  for (let left = cap - G.length; left > 0; left--) {
    const g = G.filter(g => g.p !== "c" && g.n < (g.u ||= units(g.tr).length) && g.D / (g.n + 1) >= 900).sort((x, y) => Math.sqrt(y.D) * (y.de ? 2 : 1) / (y.n + 1) - Math.sqrt(x.D) * (x.de ? 2 : 1) / (x.n + 1))[0];
    if (!g) break; g.n++;
  }
  const groups = [];
  G.forEach(g => {   // längste Aufnahme zuerst, immer auf den Sender mit dem kürzesten Programm
    const bins = Array.from({length: g.n}, () => ({k: g.k, p: g.p, de: g.de, mix: g.mix, tracks: [], D: 0}));
    units(g.tr).map(u => [u, u.reduce((k, t) => k + dur(t), 0)]).sort((x, y) => y[1] - x[1]).forEach(([u, d]) => { const b = bins.reduce((m, x) => x.D < m.D ? x : m); b.tracks.push(...u); b.D += d; });
    groups.push(...bins);
  });
  groups.forEach((g, i) => { const U = units(g.tracks); g.tracks = (g.p === "c" ? U.sort((a, b) => dayKey(a[0]) - dayKey(b[0])) : seededShuffle(U, year * 31 + i)).flat(); });   // feste Reihenfolge – wo das Programm gerade steht, bestimmt die Sendeuhr
  for (let i = groups.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [groups[i], groups[j]] = [groups[j], groups[i]]; }   // Reihenfolge auf der Skala mischen
  const cities = CITIES.filter(c => year <= 1945 || !/^(Königsberg|Breslau|Danzig)$/.test(c)); for (let i = cities.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [cities[i], cities[j]] = [cities[j], cities[i]]; }
  const DEC = /^(Berlin|Hamburg|M[üu]nchen|K[öo]ln|Frankfurt|Leipzig|Dresden|Stuttgart|Breslau|K[öo]nigsberg|Bremen|Hannover|N[üu]rnberg|Saarbr[üu]cken|Danzig|Wien|Graz|Innsbruck|Linz|Salzburg|Z[üu]rich|Basel|Bern|Berom[üu]nster)/, home = cities.filter(c => DEC.test(c)), away = cities.filter(c => !DEC.test(c));   // deutsche Programme kommen aus deutschsprachigen Städten
  const city = g => (g.de ? home.shift() || away.shift() : away.shift() || home.shift()) || cities[0];
  const n = groups.length;
  STATIONS = groups.map((g, i) => ({k: g.k, de: g.de, tag: g.mix ? "Gemischt" : PROG[g.p] || CATS[g.k], tracks: g.tracks, name: city(g), pos: n > 1 ? .10 + .80 * i / (n - 1) : .5,
    q: 0, sig: 0, tok: 0, fail: 0, idx: 0}));
  STATIONS.W = n > 1 ? Math.max(.012, Math.min(.045, .45 * .80 / (n - 1))) : .045;
}
const killEl = el => { try { if (el.src.startsWith("blob:")) URL.revokeObjectURL(el.src); el.pause(); el.removeAttribute("src"); el.load(); } catch {} };   // Verbindung wirklich schließen (pause() lässt den Download weiterlaufen)
function release(s) {   // Sender loslassen: Verbindung schließen, damit die Leitung für den nächsten frei ist
  s.tok++; clearTimeout(s.timer); s.timer = 0; if (s.el) { killEl(s.el); s.el = null; }
  s.started = s.loading = s.done = s.warm = s.adRun = false; s.heard = s.resumed = false; s.waitSince = s.stuck = 0; s.from = 0; s.resumeAt = null;
  if (s.gain) { s.gain.disconnect(); s.gain = null; } s.lev = null; s.chime = false;
}
function stopAll() {
  STATIONS.forEach(release); goal = null; want = null;
}
