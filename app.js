const CATS = {politik:"🏛 Politik", nachrichten:"📰 Nachrichten", geschichte:"📜 Geschichte", kultur:"🎭 Kultur"};
const ERAS = [[1920,"Röhrenradio, Holzgehäuse"],[1950,"Nierentisch-Zeit"],[1970,"Transistor & UKW"],[1990,"Digitales Display"]];
const $ = id => document.getElementById(id), audio = $("player");
let catalog = {}, cat = "politik", ctx, filter, noise;
fetch("catalog.json").then(r => r.json()).then(c => { catalog = c; render(); }).catch(() => render());

function era(y){ let e = ERAS[0]; for (const x of ERAS) if (y >= x[0]) e = x; return e; }
function render(){
  const y = +$("year").value, e = era(y);
  document.body.dataset.era = e[0]; $("yearOut").textContent = y; $("eraName").textContent = e[1];
  $("stations").innerHTML = "";
  for (const [k, label] of Object.entries(CATS)) {
    const n = (catalog[y]?.[k] || []).length, b = document.createElement("button");
    b.innerHTML = `<span>${label} (${n})</span>`; b.className = k === cat ? "on" : "";
    b.onclick = () => { cat = k; render(); play(); }; $("stations").append(b);
  }
}
function setup(){ // Rauschen + Bandbegrenzung für den alten Radioklang
  if (ctx) return; ctx = new AudioContext();
  const src = ctx.createMediaElementSource(audio); filter = ctx.createBiquadFilter(); filter.type = "bandpass";
  src.connect(filter).connect(ctx.destination);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = ctx.createGain(); noise.gain.value = 0; const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
  s.connect(noise).connect(ctx.destination); s.start();
}
function play(){
  setup(); ctx.resume();
  const y = +$("year").value, list = catalog[y]?.[cat] || [];
  const old = y < 1950; filter.frequency.value = old ? 1500 : y < 1980 ? 3500 : 9000; filter.Q.value = old ? 0.8 : 0.3;
  noise.gain.value = old ? 0.04 : 0.015; setTimeout(() => noise.gain.value = 0.006, 700);
  if (!list.length) { audio.pause(); $("title").textContent = "Nur Rauschen … für dieses Jahr/diesen Sender gibt es noch keine Aufnahmen."; $("src").textContent = ""; return; }
  const t = list[Math.floor(Math.random() * list.length)];
  audio.volume = $("vol").value; $("title").textContent = t.title;
  startTrack(t); $("src").textContent = "Quelle: " + t.source; $("src").href = t.source;
}
// Streamen und gleichzeitig lokal im Browser speichern (Cache API).
// Beim nächsten Mal kommt die Aufnahme direkt aus dem lokalen Speicher.
async function startTrack(t){
  const cache = await caches.open("rtm-audio"), hit = await cache.match(t.url);
  if (hit) { audio.src = URL.createObjectURL(await hit.blob()); audio.play(); $("saved").textContent = "💾 lokal gespeichert"; return; }
  audio.src = t.url; audio.play().catch(() => {}); $("saved").textContent = "📡 streamt …";
  try {
    const r = await fetch(t.url); if (!r.ok) throw 0;
    await cache.put(t.url, r); $("saved").textContent = "💾 jetzt lokal gespeichert";
  } catch { $("saved").textContent = "📡 nur Stream (Speichern nicht möglich)"; }
}
$("year").oninput = render; $("year").onchange = play; $("next").onclick = play;
$("vol").oninput = () => audio.volume = $("vol").value; audio.onended = play; render();

// PWA: Service Worker, Installieren, Teilen
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
let deferred;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").hidden = false; });
$("install").onclick = async () => { deferred.prompt(); await deferred.userChoice; $("install").hidden = true; };
$("share").onclick = async () => {
  const d = {title: "Radio-Zeitmaschine", text: "Dreh das Radio in ein anderes Jahr und hör Originalaufnahmen.", url: location.href.split("#")[0]};
  if (navigator.share) navigator.share(d).catch(() => {}); else { await navigator.clipboard.writeText(d.url); $("share").textContent = "✔ Link kopiert"; }
};
