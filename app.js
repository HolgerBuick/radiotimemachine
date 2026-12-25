"use strict";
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
  const pages = pg ? pg.pages : 1, cur0 = pg ? pg.page : 0, lab = i => i ? `★ Favoriten${pages > 2 ? " " + i : ""}` : "🌍 Sender in der Nähe";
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
function flipScale(dir) {   // Skalenwalze (Achteck) eine Seite weiter klappen – mit Geräusch
  if (flipping || special !== "live") return; const sc = $("scale"); flipping = true;
  sc.className = sc.className.replace(/ ?flip\S*/g, "") + (dir > 0 ? " flipout-up" : " flipout-down"); sfx("flip");
  setTimeout(() => {
    if (!GLOBE.flip(dir)) { sc.className = sc.className.replace(/ ?flip\S*/g, ""); flipping = false; return; }
    const s2 = $("scale"); s2.className = s2.className.replace(/ ?flip\S*/g, "") + (dir > 0 ? " flipin-up" : " flipin-down");
    setTimeout(() => { s2.className = s2.className.replace(/ ?flip\S*/g, ""); flipping = false; }, 190);
  }, 170);
}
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
    const W = L + 24, t = (x, w) => `${x},${-w}`;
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
  if (special === "live") return;   // Weltempfänger: keine Tasten, Favoriten liegen auf der Skalenwalze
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
    const h = (best.status ? esc(best.status) + " · " : "") + (isNsDoc(t) ? `<a class="nsnote" href="hinweise.html#geschichte" title="Historisches Dokument aus der NS-Zeit – nur zur Dokumentation. Der Inhalt gibt nicht die Haltung dieser App wieder.">⚠ NS-Zeitdokument</a> · ` : "")
      + `<span class="lic">${licenseBadge(t.license)}</span> <a href="${esc(webUrl(t.source))}" target="_blank" rel="noopener">Quelle</a>${t.live ? "" : ` · <a href="hinweise.html#rechte" class="report">Rechte / melden</a>`}`;
    if (M.html !== h || !M.firstElementChild) { M.html = h; M.innerHTML = h; }
  } else if (best && bq > .5) { T.textContent = best.chime ? `♪ Pausenzeichen von ${best.name}` : `${best.name}: Empfang wird aufgebaut …`; M.textContent = best.status || ""; }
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

// ---------- Jahr (Zeitmaschine), Ein/Aus ----------
let yTimer;
function skin() {
  const E = special ? (MOMENTS[special] ? eraOf(clamp(+MOMENTS[special].from.slice(0, 4), 1920, 1990)) : ERAS.find(e => e.key === (special === "antike" ? "antike" : special === "zukunft" ? "2100" : "1980"))) : eraOf(year); shownEra = E.key; document.body.dataset.era = E.key;
  document.body.classList.toggle("globe", special === "live");
  if (E.key === "1900") setTimeout(() => ARM.start(), 60);
  $("brand").textContent = (special && modeTxt(special).brand) || E.brand; $("eraName").textContent = (special && modeTxt(special).era) || E.name;
  document.querySelector("#kTune + label").textContent = E.key === "1900" ? "Platte" : E.key === "antike" ? "Rolle" : E.key === "2100" ? "Frequenz" : "Sender";
}
const FLAT = matchMedia("(orientation:landscape) and (max-height:500px)");   // Handy quer: Radio links, Sendertasten und Zeitwalze rechts daneben
const WIDE = matchMedia("(orientation:landscape) and (min-width:1100px) and (min-height:501px)");   // Computer und Tablet quer: ebenso nebeneinander, das Radio darf dabei wachsen
function fitWide(st) {
  const radio = $("radio"), room = document.querySelector(".room"); room.style.paddingBottom = "14px";
  document.body.style.setProperty("--dockh", $("dock").offsetHeight + "px"); st.style.cssText = "";
  const w = Math.max(...[...radio.children].map(c => c.offsetWidth), 1), h = st.offsetHeight, k = clamp(Math.min((innerHeight - 40) / h, (room.clientWidth - 40) / w), .6, 1.5);
  st.style.transform = `scale(${k.toFixed(4)})`; st.style.transformOrigin = "50% 0"; st.style.marginTop = Math.max(0, (innerHeight - 40 - h * k) / 2) + "px"; st.style.marginBottom = (k - 1) * h + "px";
}
function fitRadio() {   // Radio so weit verkleinern, dass es samt Sendertasten über die Zeitwalze passt – ohne Scrollen
  const st = document.querySelector(".stage"), tn = document.querySelector(".tuner"), flat = FLAT.matches, narrow = flat || innerWidth <= 720, w0 = $("glass").clientWidth, avail = flat ? innerHeight - 14 : innerHeight - $("dock").offsetHeight - tn.offsetHeight - (narrow ? 26 : 44);
  if (WIDE.matches) { fitWide(st); ARM.stale(); return $("glass").clientWidth !== w0; }
  let k = 1; st.style.cssText = "";
  for (let i = 0; i < 4; i++) {
    const h = st.offsetHeight, q = clamp(avail / h, flat ? .4 : narrow ? .66 : .6, 1); if (Math.abs(q - k) < .004) break; k = q;
    if (k < 1) { const w = narrow ? 1 / k : 1; st.style.width = w * 100 + "%"; st.style.marginLeft = (1 - w) * 50 + "%"; } else st.style.cssText = "";   // schmales Display: dafür breiter, damit die Skala volle Breite behält
  }
  if (k < 1) { st.style.transform = `scale(${k.toFixed(4)})`; st.style.transformOrigin = "50% 0"; st.style.marginBottom = -(1 - k) * st.offsetHeight + "px"; }
  document.querySelector(".room").style.paddingBottom = flat ? 0 : $("dock").offsetHeight + "px";
  ARM.stale(); return $("glass").clientWidth !== w0;
}
let fitT; addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(() => { if (fitRadio()) { buildScale(); update(); } }, 150); });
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
    if (specials["911"]) MOMENTS["911"] = {id: "911", icon: "✈", title: "11. September 2001", shown: "11.–20.09.2001", from: "2001-09-11"};
    try { (await (await fetch("moments.json", {cache: "no-cache"})).json()).moments.filter(m => (m.tracks = m.tracks.filter(t => !t.gone)).length >= 2).forEach(m => { MOMENTS[m.id] = m; specials[m.id] = {tracks: m.tracks}; }); } catch { ok = false; }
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
  if (key === "live") { nudged = false; GLOBE.setSound(sfx); GLOBE.start(globeArrived, introNext); introNext = false; }
}
const goSeq = i => { const v = SEQ[clamp(i, 0, SEQ.length - 1)]; typeof v === "number" ? setYear(v) : setSpecial(v); };
function buildMenu() {
  const ul = $("momentList"); if (!ul) return; ul.innerHTML = "";
  Object.values(MOMENTS).sort((a, b) => (b.id === "heute") - (a.id === "heute") || (b.id === "merk") - (a.id === "merk") || a.from.localeCompare(b.from)).forEach(m => {
    if (m.id === "merk" && !KEEP.length) return;
    const li = document.createElement("li"), b = document.createElement("button");
    b.innerHTML = `<span class="mi">${m.id === "merk" ? "★" : m.id === "heute" ? "Heute" : String(m.from || "").slice(0, 4)}</span><span class="mt"><b>${m.title}</b><small>${m.shown}</small></span><span class="mc">${m.tracks ? m.tracks.length : (specials[m.id]?.tracks.length || "")}</span>`;
    b.onclick = () => { closeMenu(); setSpecial(m.id); };
    li.append(b); ul.append(li);
  });
}
const openMenu = () => { newDay(); closeSheets("momentMenu"); loadMoments().then(() => { histDraw(); $("momentMenu").hidden = false; $("menuBtn").setAttribute("aria-expanded", "true"); }); };
// ---------- Suche im ganzen Katalog ----------
const fold = s => String(s || "").toLowerCase().replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const ALSO = Object.fromEntries("mauer:berlin wall|mauerfall:berlin wall|mond:moon|mondlandung:apollo 11|krieg:war|weltkrieg:world war|frieden:peace|weihnacht:christmas|weihnachten:christmas|weihnachtslied:christmas|rede:speech,address|ansprache:address,speech|nachrichten:news|hoerspiel:radio play,theater,theatre|praesident:president|koenig:king|koenigin:queen|fruehling:spring|sommer:summer|herbst:autumn|winter:winter|liebe:love|walzer:waltz,valse|marsch:march|lied:song|maerchen:fairy tale|boxen:boxing,fight|fussball:football,soccer|olympia:olympic|wahl:election|frauen:women|frauenrechte:suffrage|kirche:church|papst:pope|juden:jewish,jews|atombombe:atomic bomb,hiroshima|raumfahrt:space,apollo|russland:russia|sowjetunion:soviet|amerika:america|wetter:weather|werbung:commercial,advertis|geschichte:history|musik:music|orchester:orchestra|angriff:attack|invasion:d-day,invasion|flugzeug:airplane,aviation|zeppelin:hindenburg|kurzwelle:shortwave|gedicht:poem,poetry|interview:interview".split("|").map(x => { const [k, v] = x.split(":"); return [k, v.split(",")]; }));   // deutsche Suchwörter finden auch englische Titel
let findJob = null, findT;
const loadFind = () => findJob ||= fetch("data/search.json").then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => Object.entries(j).flatMap(([y, l]) => l.map(([title, c, lang]) => ({y: +y, title, c, lang, ft: fold(`${title} ${y}`), f: fold(`${title} ${c || ""} ${y}`)})))).catch(() => { findJob = null; return null; });
async function find() {
  const q = fold($("find").value).split(/\s+/).filter(Boolean), has = q.join("").length > 1, ul = $("findList");
  $("findBox").hidden = !has; $("momentBox").hidden = has; if (!has) return;
  if (!findJob) $("findInfo").textContent = "Suche …"; const L = await loadFind(); if (!L) { $("findInfo").textContent = "Die Suche braucht gerade Internet."; ul.innerHTML = ""; return; }
  if (fold($("find").value).split(/\s+/).filter(Boolean).join() !== q.join()) return;   // inzwischen weitergetippt
  const hit = L.filter(x => q.every(w => x.f.includes(w) || ALSO[w]?.some(v => x.f.includes(v)))).map(x => (x.r = (x.lang === "de" ? 2 : 0) + (q.every(w => x.ft.includes(w) || ALSO[w]?.some(v => x.ft.includes(v))) ? 1 : 0), x)).sort((a, b) => b.r - a.r || a.y - b.y);   // deutsch zuerst, dann Treffer im Titel vor Treffern beim Namen
  $("findInfo").textContent = hit.length ? `${hit.length} Aufnahme${hit.length > 1 ? "n" : ""}${hit.length > 100 ? ", die ersten 100" : ""}` : "Nichts gefunden. Viele Titel sind englisch – probier das englische Wort oder nur einen Namen."; ul.innerHTML = "";
  hit.slice(0, 100).forEach(x => {
    const li = document.createElement("li"), b = document.createElement("button"), t = recTitle(x);
    b.innerHTML = `<span class="mi">${x.y}</span><span class="mt"><b>${esc(t)}</b><small>${[x.c && !t.includes(x.c) && esc(x.c), x.lang && esc(langName(x.lang))].filter(Boolean).join(" · ")}</small></span>`;
    b.onclick = () => { $("find").blur(); closeMenu(); playFrom(x); }; li.append(b); ul.append(li);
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
  const label = v => typeof v === "number" ? v : {antike: "🏛 Antike", live: "● Live", zukunft: "🚀 Zukunft"}[v];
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
function saveHash() { history.replaceState(null, "", `#${special || year}/${Math.round(tune * 1000)}`); }
let deep = null;   // Link auf eine bestimmte Aufnahme (#1963/~id) oder einen Live-Sender (#live/~uuid@Breite,Länge)
function readHash() {
  deep = null; startSpecial = false; const m = location.hash.match(/^#(\d{4}|[a-z0-9][a-z0-9-]*)(?:\/(?:~(.+)|(\d{1,4})))?$/);
  if (!m) { startSpecial = "live"; introNext = true; try { const l = JSON.parse(localStorage.getItem("rtm-last")); if (l && l.uuid && isFinite(l.lat) && isFinite(l.lon) && !isDead(l.uuid)) GLOBE.resume(l); } catch {} return; }   // ohne Link: Start im Weltempfänger mit kleiner Vorführung
  const y = /^\d{4}$/.test(m[1]) ? clamp(+m[1], 1900, 1990) : 0; if (y) year = y; else startSpecial = m[1];
  if (m[3]) tune = clamp(+m[3] / 1000); if (!m[2]) return;
  let id = m[2]; try { id = decodeURIComponent(id); } catch {}
  if (startSpecial === "live") { const l = id.match(/^([\w-]+)@(-?[\d.]+),(-?[\d.]+)$/); if (l) { deep = {live: true}; GLOBE.aim(l[1], +l[2], +l[3]); } }
  else deep = {y, sp: startSpecial || undefined, id};
}
const homeOf = t => MOMENTS[special] && specials[special]?.chrono && /^\d{4}$/.test(t.station || "") ? {y: +t.station} : special ? {sp: special} : {y: year};   // wo man eine Aufnahme wiederfindet („Heute“ und Merkliste wechseln ihren Inhalt)
function shareData() {
  const s = nearest(), base = location.href.split("#")[0], data = {title: "Radio-Zeitmaschine", text: "Dreh das Radio in ein anderes Jahr.", url: `${base}#${special || year}`};
  if (s && special === "live") { const g = globeList.find(x => x.uuid === s.uuid); if (g) { data.url = `${base}#live/~${g.uuid}@${g.lat.toFixed(3)},${g.lon.toFixed(3)}`; data.text = `${g.name} live in der Radio-Zeitmaschine`; } }
  else if (s) { const t = s.track || s.tracks[clocked(s) ? onAir(s).i : 0], h = homeOf(t); data.url = `${base}#${h.sp || h.y}/~${encodeURIComponent(t.id)}`; data.text = `„${recTitle(t)}“${h.y ? ` (${h.y})` : ""} in der Radio-Zeitmaschine`; }
  return data;
}
async function shareNow(btn) {
  const d = shareData(), was = btn.textContent; if (navigator.share) return navigator.share(d).catch(() => {});
  try { await navigator.clipboard.writeText(d.url); btn.textContent = "✔ Link kopiert"; } catch { prompt("Link zum Kopieren:", d.url); } setTimeout(() => btn.textContent = was, 2500);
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
let deferred;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").hidden = false; });
$("install").onclick = async () => { deferred.prompt(); await deferred.userChoice; $("install").hidden = true; };
$("share").onclick = e => shareNow(e.currentTarget);

async function boot() {
  readHash(); skin(); initAudio(); buildStations(); buildScale(); update(); loadIndex();
  if (!startSpecial) { await loadYear(year); needYear(); } else setTimeout(() => loadYear(year), 8000);   // Live zuerst: das Jahr kommt nach, wenn die Leitung frei ist
  placeRadio(false);
  if (deep && !deep.live) return playFrom(deep);
  if (!startSpecial) return;
  const t = tune, intro = introNext; await setSpecial(startSpecial);
  if (special !== startSpecial) { await loadYear(year); return needYear(); }   // Link auf ein unbekanntes Sonderprogramm: das Jahr zeigen
  if (intro) setTimeout(() => powerOn(true), 2400); else { tune = t; update(); if (deep) powerOn(); }
}
addEventListener("hashchange", async () => {   // Link geöffnet, während die App schon läuft
  const was = year; readHash(); const y = year; year = was; introNext = false; if (deep && !deep.live) return playFrom(deep);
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
function keepSync() { MOMENTS.merk = {id: "merk", title: "Meine Aufnahmen", shown: "Mit ★ gemerkt" + (KEEP.some(isSaved) ? ` · ${KEEP.filter(isSaved).length} offline` : ""), from: "1949-01-01", tracks: KEEP}; specials.merk = {tracks: KEEP, chrono: true}; if (momentsLoaded) buildMenu(); }
function starBtn(t, text) {
  const b = document.createElement("button"), draw = () => { const k = kept(t); b.textContent = (k ? "★" : "☆") + (text ? k ? " gemerkt" : " merken" : ""); b.classList.toggle("on", k); b.setAttribute("aria-label", k ? "Aus der Merkliste nehmen" : "Aufnahme merken"); b.setAttribute("aria-pressed", k); };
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
    b.innerHTML = `<span class="mi">${esc(x.y || String(MOMENTS[x.sp]?.from || "").slice(0, 4) || "▶")}</span><span class="mt"><b>${esc(recTitle({title: x.title}))}</b><small>noch ${Math.max(1, Math.round((x.d - x.pos) / 60))} von ${Math.round(x.d / 60)} min</small><i class="hp" style="--p:${clamp(x.pos / x.d).toFixed(3)}"></i></span>`;
    b.onclick = () => { closeMenu(); playFrom({...x, pos: Math.max(0, x.pos - 5)}); };
    del.className = "hdel"; del.textContent = "✕"; del.setAttribute("aria-label", "Aus der Liste nehmen"); del.onclick = () => { HIST = HIST.filter(h => h !== x); histSave(); histDraw(); };
    li.append(b, del); ul.append(li);
  });
}
function openProg(overview = false) {   // Programm des eingestellten Senders; overview: alle Sender mit dem, was dort gerade läuft
  const ul = $("progList"); closeSheets("progSheet"); ul.innerHTML = ""; $("liveFind").hidden = true;
  const L = STATIONS.filter(s => s.tracks.length), cur = nearest();
  const li = (html, cls, fn) => { const e = document.createElement("li"); if (fn) { const b = document.createElement("button"); b.innerHTML = html; b.onclick = () => { fn(); closeProg(); }; e.append(b); } else e.innerHTML = html; if (cls) e.className = cls; ul.append(e); return e; };
  const tab = $("progTab"); tab.hidden = true; ul.scrollTop = 0; nowCard(special === "live" || overview ? null : cur);
  if (special === "live") {
    const {all, page, fav} = GLOBE.list(), onScale = new Set(page.map(x => x.uuid));
    $("progHead").textContent = fav ? "★ Favoriten" : "Sender in Reichweite";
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
    tab.hidden = !cur || L.length < 2; tab.textContent = overview ? `‹ Programm von ${cur ? cur.name : ""}` : `☰ Alle ${L.length} Sender${special ? "" : ` · Das Jahr ${year}`}`; tab.onclick = () => openProg(!overview);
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
const closeProg = () => { $("progSheet").hidden = true; };
$("tunerInfo").onclick = e => { if (e.target.closest("a")) return; $("progSheet").hidden ? openProg() : closeProg(); };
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
  ms.metadata = new MediaMetadata({title: recTitle(t), artist: s.rec ? `${t.c || "Schallplatte"} · ${year}` : `${s.name} · ${s.tag}`, album: `Radio-Zeitmaschine · ${special ? modeTxt(special).year || "Live" : year}`,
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

// ---------- Start (ganz am Ende: alles oben ist dann definiert) ----------
boot();
