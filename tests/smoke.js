// Durchlauf der wichtigsten Funktionen im echten Browser, mit künstlichem Ton und künstlichem Senderverzeichnis (braucht kein Internet).
// Start: node tests/smoke.js [Teil des Testnamens]   – benötigt Playwright mit Chromium
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), TYPES = {html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", webmanifest: "application/manifest+json"};
// Wie auf GitHub Pages: /baukasten/ ist das Nachbarprojekt (Menü, Farben, Abgleich)
const BAUKASTEN = path.resolve(ROOT, process.env.BAUKASTEN || "../baukasten");
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split(/[?#]/)[0]), f = u.startsWith("/baukasten/") ? path.join(BAUKASTEN, u.slice(11)) : path.join(ROOT, u.replace(/\/$/, "/index.html")); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, {"content-type": TYPES[f.split(".").pop()] || "application/octet-stream"}); r.end(e ? "" : b); }); });
function wav(sec, amp = 40, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n, 128); b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) b[44 + i] = 128 + amp * Math.sin(i / 6); return b; }
const TONE = wav(1800), QUIET = wav(1800, 8), BERLIN = Array.from({length: 90}, (_, i) => ({stationuuid: "u" + i, name: "Sender " + i, url_resolved: `https://radio.test/${i}`, homepage: i === 3 ? "javascript:alert(1)" : "https://radio.test/", geo_lat: 52.5, geo_long: 13.4, countrycode: "DE", country: "Germany", state: "Berlin", language: "german", tags: "", clickcount: 1000 - i}));
let browser, base;
async function page(hash = "", opt = {}) {
  const c = await browser.newContext({viewport: opt.size || {width: 390, height: 780}, serviceWorkers: opt.sw ? "allow" : "block"}), p = await c.newPage(); p.errs = []; p.dead = () => false; p.reqs = 0; p.on("pageerror", e => p.errs.push(e.message));
  if (opt.init) await p.addInitScript(opt.init);
  await c.route(u => u.hostname !== "localhost", async r => {
    const u = r.request().url(), cors = {"access-control-allow-origin": "*"};
    if (/radio-browser/.test(u)) return r.fulfill({json: BERLIN, headers: cors});
    if (/services\/img|\.jpe?g/.test(u) || p.dead(u)) return r.abort();
    p.reqs++; const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || ""), a = m ? +m[1] : 0, e = Math.min(TONE.length - 1, m && m[2] ? +m[2] : a + 4e5);
    r.fulfill({status: 206, body: (p.quiet && p.quiet(u) ? QUIET : TONE).subarray(a, e + 1), headers: {...cors, "content-type": "audio/wav", "accept-ranges": "bytes", "content-range": `bytes ${a}-${e}/${TONE.length}`}}).catch(() => {});
  });
  await p.addInitScript(() => { const f = window.fetch; window.fetch = (u, o) => f(o && o.mode === "no-cors" && !/localhost/.test(u) ? u + "?probe" : u, o); });   // künstliche Sender sind endlich: Anklopfen soll sie trotzdem für echte Streams halten
  await p.goto(`${base}/${hash}`); await p.waitForTimeout(700); return p;
}
const until = (p, f, a, ms = 12000) => p.waitForFunction(f, a, {timeout: ms, polling: 100});
const playing = (p, ms) => until(p, () => { const s = nearest(); return on && !goal && s && s.started && s.el && !s.el.paused && s.el.currentTime > 0; }, null, ms);
const st = p => p.evaluate(() => { const s = nearest(); return {id: s.track.id, name: s.name, cur: s.el ? s.el.currentTime : -1, clock: onAir(s).off, i: s.idx, air: onAir(s).i, status: $("status").textContent}; });
const longOne = (p, min = 1200, max = 1700) => p.evaluate(([a, b]) => { for (const s of STATIONS) { const i = s.tracks.findIndex(t => t.d > a && t.d < b); if (i >= 0) { playTrack(s, i); return s.tracks[i].id; } } }, [min, max]);

const TESTS = {
  "Ausgesuchte Momente": async () => {   // ein Ereignis öffnet passende Aufnahmen, die wichtigste zuerst
    const p = await page("#gagarin"); await until(p, () => special === "gagarin"); await p.waitForTimeout(600);
    assert.deepEqual(await p.evaluate(() => [nearest().name, STATIONS.map(s => s.name)]), ["Juri Gagarin", ["Juri Gagarin", "CBS", "Washington"]]);
    await p.evaluate(() => location.replace("#korea")); await until(p, () => special === "korea"); assert.equal(await p.evaluate(() => STATIONS.length), 1);   // auch ein einzelnes Tondokument zählt
    for (const m of JSON.parse(fs.readFileSync(path.join(ROOT, "moments.json"))).moments.filter(m => m.fest)) { await p.evaluate(id => setSpecial(id), m.id); assert.equal(await p.evaluate(() => special + "/" + nearest().name), m.id + "/" + m.tracks[0].station); }
    assert.deepEqual(p.errs, []);
  },
  "Im Rahmen des Baukastens": async () => {   // folgt einem neuen #… ohne Neuladen und meldet nur, was hier gedreht wurde
    const p = await page("#1953/500"); assert.equal(await p.evaluate(() => RAHMEN), false); assert.match(await p.evaluate(() => (saveHash(), $("kasten").href)), /baukasten\/\?apps=radio&von=radio&wert=1953$/);
    await p.evaluate(() => { window.post = []; addEventListener("message", e => post.push(e.data)); const f = document.createElement("iframe"); f.id = "r"; f.style = "position:fixed;inset:0;width:390px;height:330px;z-index:999"; f.src = location.pathname + "?rahmen#mond"; document.body.append(f); });
    const f = await (await p.waitForSelector("#r")).contentFrame(); await until(p, () => post.some(m => m.method === "bereit")); await until(f, () => special === "mond"); await f.waitForTimeout(900);
    assert(await f.evaluate(() => !FLAT.matches && (saveHash(), $("kasten").hidden))); await f.evaluate(() => { window.gleich = 1; location.replace("#1963"); }); await until(f, () => !special && year === 1963); await f.waitForTimeout(900);
    assert.deepEqual(await p.evaluate(() => post.filter(m => m.method === "gewaehlt")), []); await f.evaluate(() => setYear(1961)); await until(p, () => post.some(m => m.method === "gewaehlt"));
    assert.deepEqual(await p.evaluate(() => post.filter(m => m.method === "gewaehlt").map(m => m.params)), [{wert: "1961"}]); assert.equal(await f.evaluate(() => gleich), 1); await f.click("#power", {timeout: 4000}); assert.equal(await f.evaluate(() => on), true, "Schalter im kleinen Fenster nicht erreichbar"); await f.click("#power");
    const platz = () => p.evaluate(() => post.filter(m => m.method === "platz").map(m => m.params.ganz)), hoch = async h => { await p.evaluate(h => { $("r").style.height = h + "px"; }, h); await until(f, h => innerHeight > h - 9, h); };   // ein Fenster braucht Platz und gibt ihn zurück
    assert.deepEqual(await platz(), []); const stand = await f.evaluate(() => scrollY); await f.click("#menuBtn"); await until(p, () => post.some(m => m.method === "platz")); assert.deepEqual(await platz(), [true]); await hoch(700); await f.waitForTimeout(200); assert.deepEqual(await platz(), [true]);
    await f.evaluate(() => closeMenu()); await f.waitForTimeout(200); assert.deepEqual(await platz(), [true, false]); await f.evaluate(() => openMenu()); await f.waitForTimeout(300); assert.deepEqual(await platz(), [true, false]); await f.evaluate(() => closeMenu()); await hoch(330); await f.waitForTimeout(900); const jetzt = await f.evaluate(() => scrollY); assert(stand > 50 && Math.abs(jetzt - stand) < 60, `Radio verrutscht: ${stand}, ${jetzt}`); assert.deepEqual(p.errs, []);
  },
  "Chronik und Teil 1": async () => {
    const p = await page("#1953/500");
    for (const y of [1936, 1953, 1968]) { const r = await p.evaluate(async y => { setYear(y); await loadYear(y); await new Promise(r => setTimeout(r, 1000)); const L = STATIONS.filter(s => s.tag === "Chronik"), k = L[0]?.tracks.map(dayKey) || []; return {n: L.length, len: k.length, sorted: k.every((x, i) => !i || x >= k[i - 1]), all: Object.values(catalog[y]).flat().filter(t => t.p === "c").length}; }, y); assert.equal(r.n, 1, `${y}: ${r.n} Chroniken`); assert(r.sorted && r.len >= r.all && r.all > 20, `${y}: ${JSON.stringify(r)}`); }
    await p.evaluate(async () => { setYear(1965); await loadYear(1965); }); await p.waitForTimeout(1000);
    await p.evaluate(() => { for (const s of STATIONS) { const i = s.tracks.findIndex(t => /\(Teil 5\/35\)/.test(t.title)); if (i >= 0) return playTrack(s, i); } }); await p.click("#power"); await playing(p); await p.click("#tunerInfo"); await p.click("text=Von Teil 1 an hören"); await p.waitForTimeout(700); await playing(p);
    assert(/\(Teil 1\/35\)/.test(await p.evaluate(() => nearest().track.title))); assert((await st(p)).cur < 5); assert.deepEqual(p.errs, []);
  },
  "Mehrteilige Sendungen": async () => {
    const p = await page("#1953/500"); await p.evaluate(async () => { setYear(1953); await loadYear(1953); }); await p.waitForTimeout(700);
    for (const y of [1953, 1965, 1968, 1977]) assert(await p.evaluate(async y => { setYear(y); await loadYear(y); await new Promise(r => setTimeout(r, 1000));
      const all = Object.values(catalog[y]).flat().filter(t => t.ser), S = new Map(); all.forEach(t => S.has(t.ser) ? S.get(t.ser).push(t.id) : S.set(t.ser, [t.id]));
      return S.size > 0 && new Set(all.map(t => t.id)).size === all.length && all.every(t => t.d > 0 && !t.parts && /^https:/.test(t.u2 || t.url)) && [...S].every(([k, ids]) => { const s = STATIONS.find(s => s.tracks.some(t => t.id === ids[0])); if (!s) return onlyDe; const i = s.tracks.findIndex(t => t.id === ids[0]); return ids.every((id, n) => s.tracks[i + n]?.id === id); }); }, y), `${y}: Folge zerrissen`);
    await p.evaluate(() => { setYear(1953); return loadYear(1953); }); await p.waitForTimeout(900); await p.click("#power"); await playing(p);
    assert(await p.evaluate(() => playFrom({y: 1953, title: Object.values(catalog[1953]).flat().find(t => /Potsdamer Platz/.test(t.title) && t.ser).title})), "Teil nicht gefunden"); await playing(p); const a = await p.evaluate(() => { const s = nearest(), t = s.track, n = s.tracks[(s.idx + 1) % s.tracks.length]; seekTo(s, 1e6); return [t.ser, n.ser, n.id]; });
    if (a[0] === a[1]) { await p.evaluate(() => nearest().el.dispatchEvent(new Event("ended"))); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => !!nearest().chime), false, "Pausenzeichen mitten in der Folge"); await playing(p); assert.equal((await st(p)).id, a[2]); }
    await p.evaluate(() => setSpecial("juni53")); await p.waitForTimeout(1500); await playing(p, 15000); assert(await p.evaluate(() => STATIONS.length >= 3 && STATIONS.every(s => { const d = s.tracks.map(t => t.date); return d.every((x, i) => !i || x >= d[i - 1]); })), "nicht in zeitlicher Folge");
    assert.deepEqual(p.errs, []);
  },
  "Alle Epochen und Größen": async () => {
    for (const size of [{width: 390, height: 664}, {width: 1366, height: 768}]) {
      const p = await page("#1905/500", {size});
      for (const y of [1905, 1925, 1935, 1945, 1955, 1965, 1975, 1985]) {
        const r = await p.evaluate(async y => { setYear(y); await loadYear(y); await new Promise(r => setTimeout(r, 1100)); const all = Object.values(catalog[y]).flat().length; return {all, n: STATIONS.reduce((k, s) => k + s.tracks.length, 0), order: STATIONS.every((s, i, a) => !i || a[i - 1].pos <= s.pos), over: document.querySelector(".tuner").getBoundingClientRect().bottom + scrollY - (innerHeight - $("dock").offsetHeight)}; }, y);
        assert.equal(r.n, r.all, `${y}: Aufnahmen fehlen`); assert(r.order, `${y}: Sender nicht geordnet`); assert(r.over < 6, `${y}: Radio verdeckt (${r.over})`);
      }
      assert.deepEqual(p.errs, []);
    }
  },
  "Sendeuhr, Spulen, Zeitleiste": async () => {
    const p = await page("#1962/500"); await p.click("#power"); await playing(p); let s = await st(p); assert.equal(s.i, s.air); 
    const id = await longOne(p); await p.waitForTimeout(700); await playing(p); s = await st(p); assert.equal(s.id, id); assert(s.cur < 5, "nicht von vorn");
    await p.click("#tunerInfo"); await p.click("#seekRow [data-s='30']"); await p.waitForTimeout(600); s = await st(p); assert(s.cur > 28 && s.cur < 40, "+30 s: " + s.cur); assert(Math.abs(s.cur - s.clock) < 3, "Sendeuhr folgt nicht");
    await p.evaluate(() => { const b = $("seekBar"); b.value = 900; b.oninput(); b.onchange(); }); await p.waitForTimeout(1500); s = await st(p); assert(Math.abs(s.cur - 901) < 4, "Regler: " + s.cur); assert(/^15:0\d von/.test(await p.innerText("#seekTxt")), await p.innerText("#seekTxt"));
    await p.evaluate(() => { closeProg(); jump(1); }); await p.waitForTimeout(1500); await p.evaluate(() => jump(-1)); await p.waitForTimeout(1200); await playing(p); s = await st(p); assert.equal(s.id, id); assert(s.cur > 898 && s.cur < 912, "nach Rückkehr: " + s.cur); assert.deepEqual(p.errs, []);
  },
  "Abgerissene Verbindung": async () => {
    const p = await page("#1962/500"); await p.click("#power"); const id = await longOne(p); await p.waitForTimeout(700); await playing(p); await p.evaluate(() => seekTo(nearest(), 600)); await p.waitForTimeout(500);
    await p.evaluate(() => { const el = nearest().el; el.old = true; Object.defineProperty(el, "currentTime", {get: () => 605, set() {}}); });   // bleibt still stehen
    await until(p, () => $("status").textContent.includes("lädt"), null, 6000); await until(p, () => nearest().el && !nearest().el.old && nearest().started, null, 15000);
    const s = await st(p); assert.equal(s.id, id); assert(s.cur >= 603 && s.cur < 615, "Stelle verloren: " + s.cur);
    await p.context().setOffline(true); p.dead = () => true; await p.evaluate(() => { const x = nearest(); x.againAt = undefined; x.el.dispatchEvent(new Event("error")); }); await p.waitForTimeout(1500);
    assert(/Keine Internetverbindung/.test(await p.innerText("#meta") + await p.evaluate(() => nearest().status)));
    p.dead = () => false; await p.context().setOffline(false); await playing(p, 15000); const e = await st(p); assert.equal(e.id, id, "andere Aufnahme"); assert(e.cur >= 603 && e.cur < 640, "Stelle verloren: " + e.cur); assert.deepEqual(p.errs, []);
  },
  "Fehlerhafte Datei behält den Klangfilter": async () => {
    const p = await page("#1962/500"); let bad = 0; await p.evaluate(() => localStorage.setItem("x", 1)); p.dead = () => bad++ < 3; await p.click("#power"); await playing(p, 20000);
    assert.equal(await p.evaluate(() => localStorage.getItem("rtm-nocors2")), null); await p.evaluate(() => jump(1)); await p.waitForTimeout(900); await playing(p); assert.equal(await p.evaluate(() => nearest().direct), false, "ohne Filter");
  },
  "Teilen und Weiterhören": async () => {
    const p = await page("#1962/500"); await p.click("#power"); const id = await longOne(p); await p.waitForTimeout(700); await playing(p); const url = (await p.evaluate(() => shareData())).url;
    await p.evaluate(() => { seekTo(nearest(), 700); histId = nearest().track.id; histSec = 119; }); await until(p, () => HIST.length === 1, null, 8000);
    const q = await page(url.slice(url.indexOf("#")), {size: {width: 1366, height: 768}}); await playing(q, 15000); assert.equal((await st(q)).id, id, "Link führt zu anderer Aufnahme"); assert((await st(q)).cur < 20);
    await q.evaluate(() => { location.hash = "#1975/500"; }); await until(q, () => year === 1975 && !special && catalog[1975]); await q.evaluate(u => { location.hash = u; }, url.slice(url.indexOf("#") + 1)); await until(q, id => nearest() && nearest().track && nearest().track.id === id && nearest().started, id);
    await p.reload(); await p.waitForTimeout(900); await p.click("#menuBtn"); await p.click("#histList button"); await playing(p, 15000); const s = await st(p); assert.equal(s.id, id); assert(s.cur > 690 && s.cur < 730, "Weiterhören bei " + s.cur); assert.deepEqual(p.errs.concat(q.errs), []);
    const g = await page("#1908/500"), gu = (await g.evaluate(() => shareData())).url, gid = await g.evaluate(() => nearest().tracks[0].id), h = await page(gu.slice(gu.indexOf("#"))); await h.waitForTimeout(1200); assert.equal(await h.evaluate(() => nearest().tracks[0].id), gid, "Schallplatte");
  },
  "Suche, Nur Deutsch, Merkliste": async () => {
    const p = await page("#1966/500"); await p.evaluate(() => document.querySelector("#langSel [data-l=de]").click()); assert.equal(await p.evaluate(() => STATIONS.flatMap(s => s.tracks).filter(t => t.lang !== "de").length), 0);
    await p.click("#menuBtn"); await p.fill("#find", "kennedy inaugural"); await until(p, () => document.querySelectorAll("#findList button").length > 0); await p.click("#findList button"); await until(p, () => !goal && /kennedy/i.test($("title").textContent) && nearest().started, null, 15000);
    await p.click("#tunerInfo"); await p.click("#progNow .star"); assert.equal(await p.evaluate(() => KEEP.length), 1); await p.evaluate(() => setSpecial("merk")); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => STATIONS.length), 1); assert.deepEqual(p.errs, []);
  },
  "Weltempfänger": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000); assert.equal(await p.evaluate(() => nearest().uuid), "u77", "geteilter Live-Sender");
    await p.evaluate(() => GLOBE.go(GLOBE.list().all.find(x => x.uuid === "u85"))); await until(p, () => nearest() && nearest().uuid === "u85" && nearest().started);
    assert.equal(await p.evaluate(() => STATIONS.length), 40); await p.evaluate(() => GLOBE.go(GLOBE.list().all.find(x => x.uuid === "u3"))); await until(p, () => nearest().uuid === "u3" && nearest().started); assert(!/javascript:/.test(await p.innerHTML("#meta")), "gefährlicher Link");
    await p.evaluate(() => GLOBE.toggleFav()); await p.evaluate(() => flipScale(1)); await until(p, () => STATIONS.length === 1); await p.evaluate(() => { flipping = false; flipScale(-1); }); await until(p, () => STATIONS.length === 40);
    await p.evaluate(() => setYear(1950)); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => special), null); assert.deepEqual(p.errs, []);
  },
  "Umschalter Umgebung/Favoriten": async () => {
    for (const size of [{width: 390, height: 780}, {width: 320, height: 568}, {width: 740, height: 360}, {width: 1280, height: 800}]) {
      const p = await page("#live/~u77@52.5,13.4", {size}), lit = () => p.evaluate(() => [...document.querySelectorAll("#bandSel [aria-pressed=true]")].map(b => b.id).join()); await playing(p, 15000);
      const free = async () => assert.deepEqual(await p.evaluate(() => {
        const r = e => document.querySelector(e).getBoundingClientRect(), b = r("#bandSel"), g = r(".gstage"), hit = c => b.left < c.right && c.left < b.right && b.top < c.bottom && c.top < b.bottom, near = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const x = (g.left + g.right) / 2, y = (g.top + g.bottom) / 2, t = document.createRange(); t.selectNodeContents($("gInfo"));
        return [Math.hypot(near(x, b.left, b.right) - x, near(y, b.top, b.bottom) - y) < g.width / 2 && "Kugel", hit(r("#glass")) && "Skala", hit(r("#infoBtn")) && "Info", [...t.getClientRects()].some(hit) && "Text", b.right > innerWidth && "Rand", [...document.querySelectorAll("#bandSel button")].some(e => e.scrollWidth > e.clientWidth) && "Schrift"].filter(Boolean);
      }), [], `Umschalter verdeckt etwas bei ${size.width}`);
      await free();
      assert.equal(await lit(), "bandNear"); await p.click("#bandFav"); await until(p, () => /Noch keine Favoriten/.test($("gInfo").textContent)); if (process.env.SHOT4) { await p.screenshot({path: `${process.env.SHOT4}-leer-${size.width}.png`}); } await free(); await until(p, () => !flipping); assert.equal(await lit(), "bandNear");
      await p.evaluate(() => GLOBE.toggleFav()); await p.click("#bandFav"); await until(p, () => STATIONS.length === 1 && !flipping); assert.equal(await lit(), "bandFav");
      if (process.env.SHOT4) await p.screenshot({path: `${process.env.SHOT4}-${size.width}.png`});
      await p.click("#bandFav"); await p.waitForTimeout(500); assert.equal(await lit(), "bandFav", "zweites Antippen bleibt bei den Favoriten");
      await p.click("#bandNear"); await until(p, () => STATIONS.length === 40); assert.equal(await lit(), "bandNear"); assert.deepEqual(p.errs, []); await p.context().close();
    }
  },
  "Werbung bei Nachbarn überspringen": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000);
    await p.evaluate(() => { ADS.sec = 4; STATIONS.forEach((s, i) => { s.tracks[0].url = "https://stream.zeno.fm/x" + i; if (s !== nearest()) release(s); }); update(); window.K = STATIONS.indexOf(nearest()); });
    await until(p, () => neighbours(nearest()).some(s => s.adRun && !s.el.paused && s.el.muted));
    assert.equal(await p.evaluate(() => neighbours(nearest()).every(s => !s.el || s.el.muted || s.el.paused)), true, "Nachbar hörbar");
    await until(p, () => { const L = neighbours(nearest()); return L.length === 2 && L.every(s => s.el && !s.adRun && s.el.paused && s.el.currentTime >= 4 && s.el.currentTime < 6); }, null, 20000);   // hinter der Werbung angehalten
    await p.evaluate(() => jump(1)); await playing(p); assert(await p.evaluate(() => nearest().el.currentTime >= 4 && !nearest().el.muted), "nicht hinter der Werbung");
    await p.evaluate(() => { ADS.sec = 60; STATIONS.forEach(s => s !== nearest() && release(s)); update(); }); await until(p, () => STATIONS[(K + 2) % 40].adRun && STATIONS[(K + 2) % 40].el && STATIONS[(K + 2) % 40].el.currentTime > 1);
    await p.evaluate(() => jump(1)); await playing(p); assert(await p.evaluate(() => nearest().el.currentTime > 1 && !nearest().el.muted && !nearest().adRun), "mitten im Vorlauf eingeschaltet"); assert.deepEqual(p.errs, []);
  },
  "Livesender mit Aussetzern": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000);
    p.dead = u => /radio\.test/.test(u); await p.evaluate(() => { STATIONS.forEach(s => s !== nearest() && release(s)); update(); });
    await until(p, () => neighbours(nearest()).some(s => s.quiet)); assert.equal(await p.evaluate(() => nearest().started), true);   // Vorladen scheitert unbemerkt
    p.dead = () => false; await p.evaluate(() => jump(neighbours(nearest())[0].quiet ? dir : -dir)); await playing(p, 4000);   // beim Einstellen sofort da, nicht „gestört“
    let n = 0; p.dead = u => /radio\.test/.test(u) && ++n < 3; await p.evaluate(() => { STATIONS.forEach(s => release(s)); jump(1); }); await playing(p, 9000);   // kurzer Aussetzer: neuer Versuch gelingt
    const [x, y, z] = await p.evaluate(() => { const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(nearest()); return [1, 2, 3].map(k => L[(i + k) % L.length].uuid); }), num = u => u.slice(1);
    p.dead = u => [x, y].some(k => u.replace("?probe", "").endsWith("test/" + num(k))); await p.evaluate(() => { STATIONS.forEach(s => s !== nearest() && release(s)); update(); });
    await until(p, ([x, y]) => isDead(x) && isDead(y), [x, y], 20000); assert.equal(await p.evaluate(() => nearest().started), true);   // tote Nachbarn werden im Hintergrund erkannt …
    await p.evaluate(() => jump(1)); await playing(p, 5000); assert.equal(await p.evaluate(() => nearest().uuid), z, "tote Sender nicht übersprungen");
    p.dead = () => false; await p.evaluate(x => { const g = GLOBE.list().all.find(t => t.uuid === x); revive(g); goTo(STATIONS.find(t => t.uuid === x).pos); }, x); await playing(p, 6000); assert.equal(await p.evaluate(() => nearest().uuid), x);   // aus der Liste trotzdem wählbar
    assert.deepEqual(p.errs, []);
  },
  "Gesperrte Sender fragen nicht nach Passwort": async () => {
    const bad = [], srv = http.createServer((q, r) => {   // ohne CORS: /zu verlangt ein Passwort, /auf sendet endlos
      if (q.headers["sec-fetch-dest"] === "audio" && q.headers["sec-fetch-mode"] === "no-cors") bad.push(q.url);
      if (q.url === "/zu") { r.writeHead(401, {"www-authenticate": 'Basic realm="x"'}); return r.end("nein"); }
      r.writeHead(200, {"content-type": "audio/wav"}); r.write(TONE.subarray(0, 2e5)); const iv = setInterval(() => r.write(TONE.subarray(1e5, 1.1e5)), 200); r.on("close", () => clearInterval(iv));
    }); await new Promise(k => srv.listen(0, k)); const u = `http://localhost:${srv.address().port}`;
    try {
      const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000);
      const [a, b] = await p.evaluate(u => { const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(nearest()), a = L[(i + 1) % L.length], b = L[(i + 2) % L.length]; a.tracks[0].url = u + "/zu"; b.tracks[0].url = u + "/auf"; release(a); release(b); jump(1); return [a.uuid, b.uuid]; }, u);
      await until(p, b => nearest() && nearest().uuid === b && nearest().started, b, 15000); assert(await p.evaluate(a => isDead(a), a)); assert.deepEqual([...new Set(bad)], ["/auf"]); assert.deepEqual(p.errs, []);
    } finally { srv.closeAllConnections(); srv.close(); }
  },
  "Tote Sender schon vorher erkannt": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000);
    const ids = await p.evaluate(() => { const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(nearest()); return [1, 2, 3, 4, 5].map(k => L[(i + k) % L.length].uuid); }), off = [1, 2, 4].map(k => ids[k].slice(1));
    await until(p, () => STATIONS.filter(s => s.okAt).length >= 8 && !STATIONS.some(s => s.asking || s.loading));   // laufendes Anklopfen erst ausklingen lassen
    p.dead = u => off.some(k => u.replace("?probe", "").endsWith("test/" + k)); await p.evaluate(() => { dir = 1; STATIONS.forEach(s => { if (s !== nearest()) { release(s); s.okAt = s.doubt = s.bgFail = 0; } }); ALIVE.clear(); update(); });
    await until(p, l => l.every(isDead), [1, 2, 4].map(k => ids[k]), 15000); assert.equal(await p.evaluate(() => nearest().uuid), "u77");   // drei tote Sender erkannt, ohne dass man dort war
    await p.evaluate(() => jump(1)); await playing(p, 3000); await p.evaluate(() => jump(1)); await playing(p, 3000); assert.equal(await p.evaluate(() => nearest().uuid), ids[3]);
    await p.evaluate(() => { const s = STATIONS.filter(s => s.tracks.length), i = s.indexOf(nearest()); window.X = s[(i + 1) % s.length]; X.doubt = 1; release(X); jump(1); }); await playing(p, 3000); assert(await p.evaluate(() => nearest() !== X), "zweifelhafter Sender angefahren"); assert.deepEqual(p.errs, []);
  },
  "Warten glüht und summt leise": async () => {
    const p = await page("#1955/500"); await p.click("#power"); await playing(p); await until(p, () => !document.body.classList.contains("busy")); const n = await p.evaluate(() => BUSY.tones);
    await p.evaluate(() => { const s = nearest(); s.started = false; s.loading = true; s.tok++; update(); }); await until(p, n => document.body.classList.contains("busy") && BUSY.tones > n, n, 4000);
    await p.evaluate(() => { const s = nearest(); s.started = true; s.loading = false; update(); }); const m = await p.evaluate(() => BUSY.tones); await p.waitForTimeout(1900);
    assert.deepEqual(await p.evaluate(() => [document.body.classList.contains("busy"), BUSY.tones]), [false, m], "Warteton läuft weiter");
    await p.evaluate(() => { const s = nearest(); s.started = false; s.loading = true; update(); }); await until(p, () => document.body.classList.contains("busy")); await p.click("#power"); await until(p, () => !document.body.classList.contains("busy")); assert.deepEqual(p.errs, []);
  },
  "Keine eckige Tipp-Markierung": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000); await p.click("#tunerInfo");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("*")].filter(e => !/, 0\)$/.test(getComputedStyle(e).webkitTapHighlightColor)).map(e => e.id || e.className || e.tagName)), []); assert.deepEqual(p.errs, []);
  },
  "Livesender suchen, Lautstärke merken": async () => {
    const p = await page("#live/~u77@52.5,13.4"); await playing(p, 15000); await p.click("#tunerInfo"); await p.fill("#liveFind", "Sender"); await until(p, () => /90 Sender gefunden/.test($("progInfo").textContent));
    assert.equal(await p.evaluate(() => $("title").textContent), "Berlin, Deutschland"); await p.click("#progList li:nth-child(6) button"); await until(p, () => nearest() && nearest().uuid === "u5" && nearest().started, null, 15000);
    await p.evaluate(() => { const v = $("volSlider"); v.value = .42; v.oninput({target: v}); }); await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(600); assert.equal(await p.evaluate(() => vol), .42); assert.deepEqual(p.errs, []);
  },
  "Handy quer": async () => {
    const p = await page("#1905/500", {size: {width: 740, height: 360}});
    for (const y of [1905, 1925, 1935, 1945, 1955, 1965, 1975, 1985, "live"]) {
      const r = await p.evaluate(async y => { if (y === "live") await setSpecial(y); else { setYear(y); await loadYear(y); } await new Promise(r => setTimeout(r, 1300)); const b = q => document.querySelector(q).getBoundingClientRect(), c = b(".cabinet"), t = b(".tuner"), d = b("#dock"); return {c: [c.top, c.bottom, c.right], t: [t.left, t.bottom, t.right], d: [d.left, d.top, d.bottom], g: b("#glass").width, p: [b("#power span").top, b("#power span").bottom, document.elementFromPoint(b("#power span").left + 8, b("#power span").top + 12)?.closest("#power") ? 1 : 0]}; }, y);
      assert(r.c[1] <= 364 && r.c[2] <= r.d[0] + 2 && r.t[1] <= r.d[1] && r.t[2] <= 740 && r.g > 140 && r.p[0] > 0 && r.p[1] < 360 && r.p[2], y + ": " + JSON.stringify(r));
    } assert.deepEqual(p.errs, []);
  },
  "Jahreswechsel: deutscher Sender, letzter Livesender": async () => {
    const p = await page("#1953/500"); const go = async y => { await p.evaluate(async y => { setYear(y); await loadYear(y); await new Promise(r => setTimeout(r, 1200)); }, y); return p.evaluate(() => { const s = nearest(); return {de: s && s.de, any: STATIONS.some(s => s.de)}; }); };
    for (const y of [1938, 1905, 1961]) { const r = await go(y); assert(r.de, y + " aus"); } await p.click("#power"); for (const y of [1947, 1972, 1918]) { const r = await go(y); assert(r.de || !r.any, y + " an"); }
    const h = await p.evaluate(() => location.hash); await p.reload(); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => location.hash), h, "Neuladen verstellt den Sender"); assert.deepEqual(p.errs, []);
    const q = await page("", {init: () => localStorage.setItem("rtm-last", JSON.stringify({uuid: "u61", name: "Sender 61", url: "https://radio.test/61", home: "", lat: 52.5, lon: 13.4, cc: "DE", country: "Deutschland", state: "Berlin", lang: "german", tags: "", clicks: 1}))}); await until(q, () => nearest() && nearest().uuid === "u61" && nearest().started, null, 15000); assert.deepEqual(q.errs, []);
  },
  "Schneller Start, ruhiger Tonarm": async () => {
    const p = await page(""), seen = []; p.on("request", r => seen.push(r.url())); await p.reload(); await until(p, () => special === "live" && STATIONS.length > 3, null, 12000);
    assert(!seen.some(u => /data\/years/.test(u)), "Jahr schon vor dem Live-Radio geladen"); assert.equal(seen.filter(u => /geo_distance=350000/.test(u)).length, 1, "Senderliste nicht genau einmal geholt");
    const q = await page("#1905/500", {init: () => { window.RAFS = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = f => { RAFS++; return r.call(window, f); }; }}); await q.click("#power"); await playing(q, 15000); await until(q, () => ARM.isDown()); await q.waitForTimeout(1500);
    const n = await q.evaluate(async () => { PULSE.off = true; await new Promise(r => setTimeout(r, 1500)); RAFS = 0; await new Promise(r => setTimeout(r, 1000)); return RAFS; }); assert(n < 15, "Tonarm zeichnet unnötig: " + n);
    await q.evaluate(() => { PULSE.off = false; }); const c = await q.context().newCDPSession(q); await c.send("Performance.enable"); const lay = async () => (await c.send("Performance.getMetrics")).metrics.find(m => m.name === "LayoutCount").value;
    const l0 = await lay(); await q.waitForTimeout(1500); const l = await lay() - l0; assert(l < 15, "Seite wird ständig neu berechnet: " + l);
    const a = await q.evaluate(async () => { const e = nearest().el, t = () => +$("armRod").style.transform.match(/-?[\d.]+/)[0], x = t(); e.currentTime = e.duration * .7; await new Promise(r => setTimeout(r, 1200)); return Math.abs(t() - x); }); assert(a > .05, "Arm folgt der Stelle nicht: " + a);
    assert.deepEqual(p.errs.concat(q.errs), []);
  },
  "Deutsche Kurztexte": async () => {
    const p = await page("#1953/500"); await p.click("#power"); await playing(p); const h0 = await p.evaluate(() => $("tunerInfo").offsetHeight);
    const go = de => p.evaluate(de => { const s = STATIONS.find(s => s.tracks.some(t => !!t.de === de)); playTrack(s, s.tracks.findIndex(t => !!t.de === de)); return s.pos; }, de);
    await go(true); await until(p, () => nearest() && nearest().track && nearest().track.de && $("title").querySelector(".kurz"));
    const r = await p.evaluate(() => [$("title").lastElementChild.textContent === nearest().track.de, $("title").firstElementChild.textContent.length > 3, $("tunerInfo").offsetHeight]); assert.deepEqual(r, [true, true, h0], "Anzeige springt oder Text fehlt");
    await p.click("#title"); await until(p, () => !$("progSheet").hidden); assert.equal(await p.evaluate(() => $("progNow").querySelector("p.kurz").textContent === nearest().track.de), true);
    await p.click("#progClose"); await go(false); await until(p, () => nearest() && nearest().track && !nearest().track.de && !$("title").querySelector(".kurz") && $("title").textContent.length > 3);
    assert(await p.evaluate(() => catalog[1953] && Object.values(catalog[1953]).flat().some(t => /17\.06\.1953/.test(t.title) && /Volksaufstand/.test(t.de))), "17. Juni ohne Text"); assert.deepEqual(p.errs, []);
  },
  "Schnell weiterschalten": async () => {
    const p = await page("#1953/500"); await p.click("#power"); await playing(p);
    const r = await p.evaluate(async () => { const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(nearest()), w = ms => new Promise(r => setTimeout(r, ms)); for (let k = 0; k < 3; k++) { jump(1); await w(90); } await w(700); const a = L.indexOf(nearest()); jump(-1); await w(60); jump(-1); await w(700); return [i, a, L.indexOf(nearest()), L.length]; });
    assert.equal(r[1], (r[0] + 3) % r[3], "dreimal weiter: " + r); assert.equal(r[2], (r[0] + 1) % r[3], "zweimal zurück: " + r);
    const q = await page("#live/~u77@52.5,13.4"); await playing(q, 15000);
    const n = await q.evaluate(async () => { const L = STATIONS.filter(s => s.tracks.length), i = L.indexOf(nearest()), a = L[(i + 1) % L.length], b = L[(i + 2) % L.length]; jump(1); await new Promise(r => setTimeout(r, 200)); netOk = performance.now(); a.started = false; await dropStation(a); await new Promise(r => setTimeout(r, 900)); return [nearest().uuid, b.uuid]; });
    assert.equal(n[0], n[1], "gesunder Sender übersprungen"); assert.deepEqual(p.errs.concat(q.errs), []);
  },
  "Start mit Vorführung, Sonderprogramme": async () => {
    const p = await page(""); await until(p, () => on && STATIONS.length === 40, null, 9000);
    for (const k of ["antike", "zukunft", "911", "heute"]) { await p.evaluate(k => setSpecial(k), k); await p.waitForTimeout(500); assert(await p.evaluate(() => STATIONS.length > 0 && !!nearest()), k); } assert.deepEqual(p.errs, []);
  },
  "Gleiche Lautstärke, Pausenzeichen": async () => {
    const p = await page("#1962/500"), lev = () => p.evaluate(() => { const L = nearest().lev; return {ein: Math.sqrt(L.avg), aus: Math.sqrt(L.avg) * L.g.gain.value}; });
    const next = () => p.evaluate(() => { const s = nearest(); playTrack(s, (s.idx + 1) % s.tracks.length); });
    await p.evaluate(() => { const s = STATIONS.find(s => s.tracks.length > 4 && s.tracks.every(t => !t.ser && t.p !== "c")); tune = raw = s.pos; update(); });   // Chronik und Folgen haben absichtlich kein Pausenzeichen
    await p.click("#power"); await playing(p); p.quiet = () => true; await next(); await p.waitForTimeout(1200); await playing(p); await p.waitForTimeout(6000); const a = await lev(); p.quiet = () => false; await next(); await p.waitForTimeout(1200); await playing(p); await p.waitForTimeout(6000); const b = await lev();
    assert(b.ein / a.ein > 4, `Testtöne: ${a.ein} ${b.ein}`); assert(b.aus / a.aus < 1.3 && a.aus / b.aus < 1.3, `ungleich laut: ${a.aus} ${b.aus}`);
    const i = await p.evaluate(() => { const s = nearest(); s.el.dispatchEvent(new Event("ended")); return s.idx; }); assert(/Pausenzeichen/.test(await p.innerText("#title"))); await playing(p); const s = await st(p); assert.equal(s.i, i); assert(s.cur < 3 && Math.abs(s.cur - s.clock) < 2, `nach dem Pausenzeichen: ${s.cur} ${s.clock}`); assert.deepEqual(p.errs, []);
  },
  "Das Jahr": async () => {
    const p = await page("#1963/500"); await p.click("#tunerInfo"); if (await p.isVisible("#progTab")) await p.click("#progTab"); await p.waitForSelector("#progYear li"); assert(/Élysée/.test(await p.innerText("#progYear"))); if (process.env.SHOT3) await p.screenshot({path: process.env.SHOT3});
    const j = require("../jahre.json"); for (let y = 1900; y <= 1990; y++) assert.equal(j[y].length, 3, String(y)); await p.evaluate(() => { closeProg(); setYear(1912); }); await p.waitForTimeout(1200); await p.click("#tunerInfo"); await until(p, () => /Titanic/.test($("progYear").textContent) && !$("progYear").hidden); assert.deepEqual(p.errs, []);
  },
  "Trichter und Membran bewegen sich": async () => {
    const p = await page("#1955/500"), look = () => p.evaluate(async () => { const e = shownEra === "1900" ? $("horn") : document.querySelector(".speaker.l i"), S = new Set(); for (let i = 0; i < 20; i++) { S.add(e.style.transform); await new Promise(r => setTimeout(r, 40)); } return {n: S.size, v: PULSE.v, live: PULSE.live}; });
    assert.equal((await look()).n, 1, "bewegt sich ohne Ton"); await p.click("#power"); await playing(p); await p.waitForTimeout(2500); const a = await look(); assert(a.v > .1, JSON.stringify(a)); await p.evaluate(() => { window.S1 = new Set(); window.obs = new MutationObserver(() => S1.add(document.querySelector(".speaker.l i").style.transform)); obs.observe(document.querySelector(".speaker.l i"), {attributes: true}); }); await until(p, () => S1.size > 5);
    await p.evaluate(() => { vol = .05; update(); }); await p.waitForTimeout(500); const b = await look(); assert(b.v < a.v * .5, `leise: ${a.v} ${b.v}`);
    await p.click("#power"); await until(p, () => !PULSE.live, null, 3000); assert.equal((await look()).n, 1, "steht nicht still"); assert.equal(await p.evaluate(() => document.querySelector(".speaker.l i").style.transform), "");
    const m = await page("#1985/500"); await m.click("#power"); await playing(m); await m.waitForTimeout(1500); assert.equal(await m.evaluate(async () => { const S = new Set(); for (let i = 0; i < 20; i++) { S.add(document.querySelectorAll("#meter .lit").length); await new Promise(r => setTimeout(r, 50)); } return S.size; }), 1, "Balkenanzeige zappelt"); await m.close();
    const g = await page("#1905/500"); await g.click("#power"); await until(g, () => PULSE.v > .1, null, 25000); assert(await g.evaluate(() => /rotate/.test($("horn").style.transform))); assert.deepEqual([...p.errs, ...g.errs], []);
  },
  "Heute wechselt um Mitternacht": async () => {
    const p = await page("#1962/500", {init: () => { const D = Date; window.shiftDay = 0; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + window.shiftDay * 864e5); } }; }}); await p.evaluate(() => loadMoments());
    const get = () => p.evaluate(() => [MOMENTS.heute.shown, specials.heute.tracks.map(t => t.id).join()]), a = await get(); await p.click("#menuBtn"); await p.waitForTimeout(400); assert.deepEqual(await get(), a, "ohne Tageswechsel neu geladen");
    await p.evaluate(() => { closeMenu(); window.shiftDay = 1; }); await p.click("#menuBtn"); await until(p, x => MOMENTS.heute.shown !== x, a[0]); const b = await get(); assert.notEqual(a[1], b[1]); await until(p, x => document.querySelector("#momentMenu").textContent.includes(x), b[0]); assert.deepEqual(p.errs, []);
  },
  "Momente nach 1990": async () => {
    for (const [id, re] of [["golfkrieg", /1991/], ["sowjetunion", /Sowjetunion/], ["irakkrieg", /Irakkrieg/], ["obama", /Obama/]]) {
      const p = await page("#" + id); await until(p, id => special === id && STATIONS.length, id); await p.click("#power"); await playing(p); assert(re.test(await p.innerText("#eraName")), id); assert.deepEqual(p.errs, []);
      if (id === "golfkrieg") { assert(await p.evaluate(() => STATIONS.flatMap(s => s.tracks).filter(t => t.lang === "de").length) >= 26); if (process.env.SHOT4) { await p.screenshot({path: process.env.SHOT4 + "1.png"}); await p.click("#menuBtn"); await p.waitForTimeout(500); await p.evaluate(() => [...document.querySelectorAll("#momentMenu b")].find(b => /Obama/.test(b.textContent)).scrollIntoView({block: "center"})); await p.waitForTimeout(300); await p.screenshot({path: process.env.SHOT4 + "2.png"}); } }
      await p.close();
    }
  },
  "Offline speichern": async () => {
    const p = await page("#1962/500"); await p.click("#power"); const id = await longOne(p); await p.waitForTimeout(700); await playing(p); await p.click("#tunerInfo"); assert(/ca\. \d+ MB/.test(await p.innerText(".save")));
    await p.context().route(u => u.hostname !== "localhost", r => p.cut ? r.abort() : r.fulfill({body: TONE, headers: {"content-type": "audio/wav", "access-control-allow-origin": "*"}}));
    await p.click(".save"); await until(p, () => /offline/.test(document.querySelector(".save").textContent), null, 8000); assert.equal(await p.evaluate(() => KEEP.length), 1);
    await p.reload(); await until(p, () => SAVED.size === 1); await p.evaluate(() => loadMoments()); p.cut = true; await p.context().setOffline(true); await p.click("#power"); await p.evaluate(() => setSpecial("merk")); await playing(p, 9000); assert.equal((await st(p)).id, id);
    await p.click("#tunerInfo"); assert(await p.isVisible("#seekBar"), "Zeitleiste fehlt"); if (process.env.SHOT2) await p.screenshot({path: process.env.SHOT2}); await p.click(".save"); await until(p, () => SAVED.size === 0); assert.deepEqual(p.errs, []);
  },
  "Sparsames Vorladen": async () => {
    const p = await page("#1962/500"); await p.click("#power"); await playing(p); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => { const b = nearest(), n = neighbours(b); return {ready: n.filter(s => s.el && s.el.readyState > 1 && s.el.paused).length, all: n.length, played: n.filter(s => s.el && s.el.played.length).length}; }); assert.equal(r.ready, r.all, "Nachbarn nicht bereit"); assert.equal(r.played, 0, "Nachbar unnötig angespielt");
    const t = Date.now(); await p.evaluate(() => jump(1)); await playing(p); assert(Date.now() - t < 1200, "Wechsel zu langsam: " + (Date.now() - t)); assert.deepEqual(p.errs, []);
  },
  "Fahrt durch die Zeit": async () => {
    const p = await page("#1919/500"); await p.click("#menuBtn"); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector("#tour button").dataset.s = 3; }); await p.click("#tour button");
    await until(p, () => year === 1919 && nearest()?.started, null, 15000); await until(p, () => year === 1920 && nearest()?.started, null, 15000); await until(p, () => year === 1921 && TOUR.on, null, 15000);
    if (process.env.SHOT) await p.screenshot({path: process.env.SHOT}); await p.evaluate(() => setYear(1950)); await until(p, () => !TOUR.on && $("tourBar").hidden, null, 4000); await p.waitForTimeout(3500); assert.equal(await p.evaluate(() => year), 1950, "Fahrt läuft trotz eigener Wahl weiter");
    await p.evaluate(() => { document.querySelector("#tour button").click(); }); await p.waitForTimeout(900); await p.click("#power"); await until(p, () => !TOUR.on, null, 4000); assert.deepEqual(p.errs, []);
  },
  "Netzfehler heilen von selbst": async () => {
    const p = await page("#1962/500"); let cut = true;
    await p.context().route(/moments\.json|data\/years\/1944|radio-browser/, r => cut ? r.abort() : r.fallback());
    await p.evaluate(() => { setYear(1944); loadMoments(); }); await until(p, () => failed.has(1944)); await p.click("#menuBtn"); await p.waitForTimeout(500);
    assert(!(await p.evaluate(() => Object.values(MOMENTS).some(m => m.id === "dday"))), "Momente trotz Netzfehler da"); await p.click("#menuClose");
    await p.evaluate(() => setSpecial("live")); await until(p, () => /neuer Versuch/.test($("gInfo").textContent));
    cut = false; await until(p, () => STATIONS.length > 10, null, 15000);
    await p.click("#menuBtn"); await until(p, () => Object.keys(MOMENTS).length > 10);
    await p.click("#menuClose"); await p.evaluate(() => setYear(1944)); await until(p, () => catalog[1944] && STATIONS.length > 3, null, 15000); assert.deepEqual(p.errs, []);
  },
  "Unbekannter Link, schmales Handy": async () => {
    const p = await page("#gibtsnicht", {size: {width: 320, height: 568}}); await until(p, () => STATIONS.length > 3, null, 5000);
    for (const v of ["live", 1933]) { assert(await p.evaluate(async v => { await goSeq(SEQ.indexOf(v)); await new Promise(r => setTimeout(r, 900)); return [...document.querySelectorAll(".di")].filter(d => d.style.display !== "none").every(d => d.scrollWidth <= d.clientWidth + 1 && d.offsetHeight < 45); }, v), `Zeitwalze bei ${v}: Beschriftung passt nicht`); }
    assert.equal(await p.getAttribute("#kVol", "aria-valuemax"), "1"); assert.deepEqual(p.errs, []);
  },
  "Breiter Bildschirm": async () => {
    for (const size of [{width: 1366, height: 768}, {width: 1920, height: 1080}]) {
      const p = await page("#1910/500", {size});
      for (const y of [1910, 1933, 1975]) { const r = await p.evaluate(async y => { setYear(y); await loadYear(y); await new Promise(r => setTimeout(r, 1200)); const b = s => document.querySelector(s).getBoundingClientRect(), c = b(".cabinet"), t = b(".tuner"), d = b("#dock"); return {left: c.left, right: c.right, top: c.top, bottom: c.bottom, t: t.top, mid: [c, t, d].map(r => Math.round(r.left + r.width / 2)), dw: d.width, w: document.documentElement.clientWidth, frei: matchMedia("(min-width:1200px) and (min-height:600px)").matches ? document.querySelector("#progSheet").getBoundingClientRect().left - 12 : document.documentElement.clientWidth, liste: !document.querySelector("#progSheet").hidden, gap: d.top - t.bottom, h: innerHeight, scroll: document.documentElement.scrollHeight - innerHeight}; }, y);
        assert(r.left >= 0 && r.right <= r.w && r.top >= 0 && r.bottom <= r.t + 1 && r.dw >= r.frei - 24 && r.mid.every(m => Math.abs(m - r.frei / 2) < 8) && r.liste === (r.frei < r.w) && r.right <= r.frei && r.gap >= 0 && r.scroll < 4, `${y} ${size.width}: ${JSON.stringify(r)}`); }
      await p.setViewportSize({width: 390, height: 780}); await p.waitForTimeout(900); assert(await p.evaluate(() => document.querySelector(".tuner").getBoundingClientRect().width > 300 && document.querySelector("#dock").getBoundingClientRect().left === 0), "zurück aufs Handy klappt nicht"); assert.deepEqual(p.errs, []);
    }
  },
  "Lesbare Titel": async () => {
    const p = await page("#1962/500"); const r = await p.evaluate(() => ["yula-in-louvre-abu-dhabi-59907", "Gv 19470511 01 02", "381027 Air Raid", "Paul Stampa Berliner 42193 (Schellack 1901)", "Address to Congress - DPLA - 2dcc89311d49a99488ab448a1a9f7e6a", "KaltenbrunnerNuremberg", "Jinga-Bula-Jing-Jing", "Rundreise-Billett-Lied"].map(title => recTitle({title})));
    assert.deepEqual(r, ["Yula in louvre abu dhabi", "Aufnahme vom 11.05.1947, Teil 2", "Air Raid · 27.10.1938", "Paul Stampa", "Address to Congress", "Kaltenbrunner Nuremberg", "Jinga-Bula-Jing-Jing", "Rundreise-Billett-Lied"]); assert.deepEqual(p.errs, []);
  },
  "Einschlafen am Sendungsende, Tastatur, Sicherheitsregel": async () => {
    const p = await page("#1962/500"), csp = []; p.on("console", m => /Content Security Policy/.test(m.text()) && csp.push(m.text()));
    await p.click("#infoBtn"); await p.click("#sleep [data-m='end']"); assert(/Aufnahme/.test(await p.innerText("#sleepInfo"))); await p.click("#infoClose");
    await p.click("#power"); await playing(p); await longOne(p); await p.waitForTimeout(700); await playing(p); await p.click("#infoBtn"); await p.click("#sleep [data-m='end']");
    const r = await p.evaluate(() => { const s = nearest(); return [(sleepAt - Date.now()) / 1000, recLen(s) - s.el.currentTime]; }); assert(Math.abs(r[0] - r[1]) < 3, "Restzeit: " + r); assert(/aus in \d+ min/.test(await p.innerText("#sleepInfo"))); await p.click("#infoClose");
    await p.evaluate(() => { sleepAt = Date.now() + 1000; }); await until(p, () => !on, null, 5000);
    await p.click("#power"); await playing(p); await until(p, () => $("meta").querySelector("a[href^='http']"));
    await p.focus("#meta a[href^='http']"); await p.context().route(/archive\.org\/details/, r => r.fulfill({body: "ok"})); await p.keyboard.press("Enter"); await p.waitForTimeout(500); assert(await p.evaluate(() => $("progSheet").hidden), "Enter auf dem Link öffnet die Senderliste");
    await p.evaluate(() => setSpecial("live")); await p.waitForTimeout(2000); assert.deepEqual(csp, []); assert.deepEqual(p.errs, []);
  },
  "Fenster per Tastatur": async () => {
    const p = await page("#1962/500");
    for (const [open, box] of [["#infoBtn", "infoSheet"], ["#menuBtn", "momentMenu"], ["#tunerInfo", "progSheet"]]) {
      await p.focus(open); await p.keyboard.press("Enter"); await until(p, id => !$(id).hidden && $(id).contains(document.activeElement), box, 5000);
      await p.keyboard.press("Escape"); await until(p, s => $(s[0]).hidden && document.activeElement === document.querySelector(s[1]), [box, open], 5000);
    }
    assert.deepEqual(p.errs, []);
  },
  "Offline und lahmes Netz": async () => {
    const p = await page("#1962/500", {sw: true}); await until(p, () => navigator.serviceWorker.controller); await p.reload(); await until(p, () => catalog[1962]); await p.waitForTimeout(1500);
    await p.context().setOffline(true); await p.reload(); await until(p, () => STATIONS.length > 3, null, 8000); assert.deepEqual(p.errs, []);
  },
};
(async () => {
  await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}`; browser = await chromium.launch({args: ["--autoplay-policy=no-user-gesture-required"]});
  const list = Object.entries(TESTS).filter(([n]) => !process.argv[2] || n.includes(process.argv[2])); let bad = 0;
  const run = async () => { for (let x; x = list.shift();) { const t = Date.now(); try { await x[1](); console.log(`ok      ${x[0]} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`FEHLER  ${x[0]}: ${String(e.message).slice(0, 400)}\n${(e.stack || "").split("\n").filter(l => l.includes("smoke.js")).slice(0, 2).join("\n")}`); } } };
  await Promise.all([run(), run(), run(), run()]); await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})();
