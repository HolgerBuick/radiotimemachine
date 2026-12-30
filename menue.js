// Das Gemeinsame im Menü ⋯ und in der Leiste oben jeder App (baukasten VERTRAG.md, „Gemeinsame Bedienung“). Diese Datei ist in jeder App gleich.
// Die Leiste: links der Name (Klasse hb-name), rechts Lego-Knopf (bk-knopf) und ⋯ (hb-mehr), Knöpfe mit Klasse hb-rund.
// Maße und Schrift stehen hier; wo die Leiste liegt und welche Farben sie hat, sagt die App: oben 8px (plus Rand des Geräts), seitlich 10px, Abstand 8px.
// <hb-menue name="…"> zeigt immer in derselben Reihenfolge: Als App installieren · Als Datei herunterladen · App teilen ·
// Hell oder dunkel · Impressum. Was nur eine App hat, steht daneben, nicht hier drin.
// Merkmale: name, adresse (zum Teilen), datei und datei-zusatz (Download), recht (eigene Impressum-Seite).
// Fenster: Am Handy kommt jedes von unten (jeder modale <dialog>, sonst Klasse hb-blatt), zu geht es mit ✕ oben rechts (hb-zu)
// oder durch Antippen daneben. Kopfzeile mit Titel: <div class="hb-kopf"><b class="hb-titel">…</b><button class="hb-zu">✕</button></div>
// Zurück-Taste: 1. schließt das zuletzt Geöffnete (Fenster wie oben; alles andere mit data-hb-zurueck="Wähler des Knopfs, der es schließt"),
// 2. geht durch die Ansichten rückwärts (history.pushState, das macht die App selbst), 3. verlässt die installierte App erst beim zweiten Mal.
// Suche: <hb-suche platz="Struktur suchen"> links vom Lego-Knopf ist in jeder App dieselbe Lupe mit demselben Fenster: Sie fragt window.hbSuche und zeigt die Funde.
// Mit dem Merkmal `breit` steht neben der Lupe, was man suchen kann. window.hbSuche.mehr = text => Element hängt unten etwas an (z. B. „im Internet suchen“).
// Im Baukasten gibt es nur ein Suchfeld, das oben. Das der App (hb-suche als Element oder Klasse) ist dort weg. Damit nichts verloren geht, fragt der Baukasten sie mit:
// window.hbSuche = text => [{ name, text, id, tu, guete, auch }] (auch als Promise), das Beste zuerst. `id` wie bei `gewaehlt`, `tu` öffnet den Fund und meldet ihn
// wie nach dem Antippen. `guete` (0 = genau so heißt es, je höher, desto schlechter) rechnet hbGuete aus, `auch` ist der andere Name, unter dem es gefunden wurde.
// Kommt noch mehr, weil gerade geladen wird, trägt die Liste `laedt = true`: Der Baukasten zeigt sie schon und fragt gleich noch einmal.
// `aehnlich` an der Liste sagt: Genau das gibt es nicht, aber Ähnliches.
// window.hbSuche.alles = true sagt: Hier ist alles dabei, was die App zeigen kann, allein findet sie dasselbe. Fehlt es, hilft der Baukasten mit den Büchern aus.
// hbRegister(dinge, namen) sucht in einer Liste nach diesen Regeln, dann braucht hbSuche nur noch die Funde zu beschriften.
// Eine App, die das Dritte selbst macht, setzt vorher window.hbZurueckSelbst = true.
// Eine App, die beim Teilen oder Installieren mehr kann, fängt 'hb-teilen' oder 'hb-installieren' mit preventDefault() ab.
(() => {
  if (window.customElements.get('hb-menue')) return;
  const WORTE = {
    de: { inst: 'Als App installieren', datei: 'Als Datei herunterladen', teilen: 'App teilen', ton: 'Hell oder dunkel', dunkel: 'Dunkel', hell: 'Hell', auto: 'Wie Handy', recht: 'Impressum · Datenschutz',
      kopiert: 'Link kopiert', ios: 'In Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.', weg: 'Im Menü des Browsers (⋮) „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.' },
    en: { inst: 'Install as app', datei: 'Download as a file', teilen: 'Share app', ton: 'Light or dark', dunkel: 'Dark', hell: 'Light', auto: 'Like the phone', recht: 'Legal notice · Privacy',
      kopiert: 'Link copied', ios: 'In Safari tap “Share”, then “Add to Home Screen”.', weg: 'In the browser menu (⋮) choose “Install app” or “Add to Home screen”.' }
  };
  const STIL = `hb-menue{display:flex;flex-direction:column;gap:8px;margin:8px 0;text-align:center}
hb-menue .hb-k{display:flex!important;align-items:center;justify-content:center;gap:6px;box-sizing:border-box!important;width:100%!important;min-height:48px!important;margin:0!important;padding:8px 12px!important;border:1px solid color-mix(in srgb,currentColor 28%,transparent)!important;border-radius:12px!important;background:transparent!important;color:inherit!important;font:inherit!important;font-size:15px!important;line-height:1.25!important;text-align:center!important;text-decoration:none!important;cursor:pointer;box-shadow:none!important}
hb-menue .hb-k[hidden]{display:none!important}
hb-menue .hb-ton{display:flex;gap:6px}hb-menue .hb-ton .hb-k{flex:1;min-width:0;padding:8px 4px!important}
hb-menue .hb-k[aria-pressed=true]{background:color-mix(in srgb,currentColor 18%,transparent)!important;border-color:currentColor!important;font-weight:700!important}
hb-menue .hb-wort{font-size:13px;opacity:.75;margin-top:4px}
hb-menue .hb-melde:empty{display:none}hb-menue .hb-melde{margin:0;font-size:14px}
hb-menue .hb-recht{color:inherit;font-size:13px;opacity:.8;padding:10px 0;text-decoration:underline}`;
  const drin = window.parent !== window;
  const LEISTE = `.hb-name{box-sizing:border-box!important;height:44px!important;margin:0!important;padding:0!important;font:700 16px/44px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;letter-spacing:normal!important;text-transform:none!important;white-space:nowrap!important;flex:none!important}
.hb-name *{color:inherit!important;font:inherit!important}
.hb-rund,.bk-knopf{box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border-radius:50%!important;flex:none!important;font-size:20px!important;line-height:1!important;text-align:center!important}` + (drin ? '.hb-name,.hb-suche,hb-suche{display:none!important}' : '');
  const installiert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apfel = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const FENSTER = `@media (max-width:700px){dialog:modal,.hb-blatt{position:fixed!important;top:auto!important;bottom:0!important;left:0!important;right:0!important;margin:0!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;max-height:88dvh!important;border-radius:18px 18px 0 0!important;overflow:auto!important;transform:none!important;overscroll-behavior:contain}.hb-blatt{z-index:40!important}}
.hb-hinweis{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);z-index:99;max-width:86vw;width:max-content;padding:10px 16px;border-radius:12px;background:#222a3df2;color:#fff;font:14px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 4px 18px #0006}
.hb-kopf{display:flex;align-items:center;justify-content:space-between;gap:8px;grid-column:1/-1}.hb-titel{font:700 18px/1.25 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0}
.hb-zu{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border:1px solid color-mix(in srgb,currentColor 28%,transparent)!important;border-radius:50%!important;background:transparent!important;color:inherit!important;font:18px/1 system-ui,sans-serif!important;flex:none!important;cursor:pointer;box-shadow:none!important}
.hb-zu[hidden]{display:none!important}.hb-zu.hb-schwebt{float:right!important;position:sticky!important;top:0!important;z-index:2;background:inherit!important;margin:-6px -6px 4px 8px!important}`;
  let angebot = null, fertig = false;
  // Schritt 1: Jedes offene Fenster bekommt einen CloseWatcher, dann gilt ihm die Zurück-Taste (ein modaler <dialog> hat das von selbst)
  const waechter = new Map(), da = x => x && x.checkVisibility({ visibilityProperty: true }) && (r => r.width && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth)(x.getBoundingClientRect());
  const knopf = x => { const w = x.getAttribute('data-hb-zurueck'); return !w ? x.querySelector('.hb-zu') : x.matches(w) ? x : x.querySelector(w) || document.querySelector(w); };
  function sieh() {
    if (!window.CloseWatcher) return;
    for (const x of document.querySelectorAll('.hb-blatt, [data-hb-zurueck]')) {
      const offen = da(x) && da(knopf(x));
      if (offen && !waechter.has(x)) { const c = new window.CloseWatcher(); waechter.set(x, c); c.onclose = () => { waechter.delete(x); if (da(x)) knopf(x)?.click(); }; }
      else if (!offen && waechter.has(x)) { waechter.get(x).destroy(); waechter.delete(x); }
    }
  }
  let gleich = 0, spaeter = 0;
  const schau = () => { gleich ||= setTimeout(() => { gleich = 0; sieh(); }, 30); clearTimeout(spaeter); spaeter = setTimeout(sieh, 450); };   // spaeter: nach dem Hereingleiten
  const beobachte = () => { new window.MutationObserver(schau).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'data-reiter'] }); schau(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', beobachte); else beobachte();
  // Schritt 3: Unter die erste Ansicht kommt beim ersten Antippen eine Wache (vorher überspringt der Browser den Eintrag)
  const h = window.history, setze = h.replaceState.bind(h), schieb = h.pushState.bind(h);
  let scharf = false, adresse = location.href, stumm = false;
  h.replaceState = (z, t, u) => { setze(h.state?.hbWache !== undefined ? { ...z, hbWache: h.state.hbWache } : z, t, u); adresse = location.href; };
  h.pushState = (z, t, u) => { schieb(z, t, u); adresse = location.href; };
  addEventListener('hashchange', e => { if (stumm) e.stopImmediatePropagation(); else adresse = location.href; }, true);
  function wache() {
    if (scharf || window.hbZurueckSelbst || window.parent !== window || !installiert()) return;
    if (h.state?.hbWache !== 1) { if (h.state?.hbWache !== 0) setze({ ...h.state, hbWache: 0 }, ''); schieb({ hbWache: 1 }, ''); }
    scharf = true;
  }
  addEventListener('click', wache, true); addEventListener('keydown', wache, true);
  addEventListener('popstate', e => {
    if (!scharf || e.state?.hbWache !== 0) { adresse = location.href; return; }
    scharf = false;
    if (location.href !== adresse) { stumm = true; setze(e.state, '', adresse); setTimeout(() => { stumm = false; }, 50); }   // die Ansicht bleibt stehen
    hinweis(document.documentElement.lang.startsWith('en') ? 'Press back again to leave the app' : 'Noch einmal zurück, um die App zu verlassen');
  });
  function hinweis(text) {
    const p = document.createElement('div'); p.className = 'hb-hinweis'; p.setAttribute('role', 'status'); p.textContent = text;
    document.body.append(p); setTimeout(() => p.remove(), 2500);
  }
  // Antippen neben ein Fenster schließt es, außer man hat dort etwas zum Tippen (nichts soll verloren gehen)
  let unten = null;
  addEventListener('pointerdown', e => { unten = e.target; }, true);
  addEventListener('click', e => {
    const d = e.target; if (d !== unten || !(d instanceof window.HTMLDialogElement) || !d.open || d.querySelector('textarea')) return;
    const r = d.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
  });
  // Was ein guter Treffer ist, gilt in allen Apps gleich: hbWort bereitet Name oder Frage vor, hbGuete vergleicht beide.
  // 0 genau, 1 der Name fängt so an, 2 ein Wort darin, 3 mittendrin, 4 alle Wörter irgendwo, -1 nichts davon.
  // Dreimal geschrieben: ohne Striche (Mohacs, Muller), mit ae/oe/ue (Mueller), britisch und amerikanisch gleich (haemoglobin, hemoglobin).
  const glatt = s => s.replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  window.hbWort = text => {
    const t = String(text ?? '').normalize('NFC').toLowerCase(), p = glatt(t);
    return { p, a: /[äöü]/.test(t) ? glatt(t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')) : p,
      u: p.replace(/ae|oe/g, 'e').replace(/our\b/g, 'or').replace(/([bt])re\b/g, '$1er').replace(/([bt])res\b/g, '$1ers').replace(/grey/g, 'gray').replace(/sulph/g, 'sulf').replace(/([iy])s(e|ed|es|ing|ation)\b/g, '$1z$2').replace(/ll(ing|ed)\b/g, 'l$1') };
  };
  window.hbGuete = (name, frage) => {
    let best = -1; if (!frage.p) return best;
    for (const k of ['p', 'a', 'u']) {
      const x = name[k], y = frage[k]; if (k !== 'p' && x === name.p && y === frage.p) continue;
      const g = x.includes(y) ? x === y ? 0 : x.startsWith(y) ? 1 : x.includes(' ' + y) ? 2 : 3 : y.includes(' ') && y.split(' ').every(w => x.includes(w)) ? 4 : -1;
      if (g >= 0 && (best < 0 || g < best)) best = g;
    }
    return best;
  };
  /** Der beste von mehreren Namen, der erste ist der eigentliche: { guete, nr } oder null. `nr` 0: Der eigentliche Name passt selbst, dann braucht der andere keine Erwähnung */
  window.hbBester = (namen, frage) => {
    let b = null;
    namen.forEach((n, i) => { const g = n ? window.hbGuete(typeof n === 'string' ? window.hbWort(n) : n, frage) : -1; if (g >= 0 && (!b || g + (i ? .2 : 0) < b.guete)) b = { guete: g + (i ? .2 : 0), nr: b?.nr === 0 ? 0 : i }; });
    return b;
  };
  /** dinge: Liste oder Funktion, die sie liefert (ändert sie sich, beginnt das Register neu), namen(ding): unter welchen Namen es zu finden ist, der angezeigte zuerst.
   *  → (text, { anzahl, malus(ding, guete) }) => [{ ding, guete, auch }], das Beste zuerst, bei gleicher Güte der kürzere Name, dann die Reihenfolge der Liste */
  const ANZAHL = 40;
  window.hbRegister = (dinge, namen) => {
    let liste, worte;
    return (text, { anzahl = ANZAHL, malus } = {}) => {
      const l = typeof dinge === 'function' ? dinge() : dinge, q = window.hbWort(text), aus = []; if (l !== liste) { liste = l; worte = []; }
      if (q.p.length < 2) return aus;
      l.forEach((ding, i) => {
        const w = worte[i] ??= (n => ({ n, w: n.map(window.hbWort) }))([...new Set(namen(ding).filter(Boolean))]), b = window.hbBester(w.w, q);
        if (b) aus.push({ ding, guete: b.guete + (malus?.(ding, b.guete) ?? 0), auch: b.nr ? w.n[b.nr] : undefined, lang: w.n[0].length, i });
      });
      return aus.sort((a, b) => a.guete - b.guete || a.lang - b.lang || a.i - b.i).slice(0, anzahl);
    };
  };
  // Der Baukasten sucht hier mit. Nur Seiten derselben Adresse dürfen fragen: Die Funde können Eigenes enthalten.
  const funde = new Map(); let fund = 0;
  if (drin) addEventListener('message', async e => {
    const { jsonrpc, id, method, params } = e.data ?? {}; if (jsonrpc !== '2.0' || e.source !== window.parent || e.origin !== location.origin) return;
    if (method === 'oeffne') funde.get(params?.nr)?.();
    if (method !== 'suche' || id == null) return;
    let l = []; try { l = await window.hbSuche?.(String(params?.text ?? '')) ?? []; } catch (f) { console.error(f); }
    const treffer = l.slice(0, params?.anzahl || ANZAHL).map(({ name, text, id, tu, guete, auch }) => { funde.set(++fund, tu); return { nr: fund, name, text, id, guete, auch }; });
    for (const nr of funde.keys()) { if (funde.size <= 200) break; funde.delete(nr); }
    window.parent.postMessage({ jsonrpc: '2.0', id, result: { treffer, laedt: !!l.laedt, alles: !!window.hbSuche?.alles } }, e.origin);
  });
  const alle = new Set(), neu = () => alle.forEach(m => m.male());
  // Die Lupe allein: dasselbe hbSuche, das auch der Baukasten fragt, also dieselben Funde
  const SUCHE = { de: { suchen: 'Suchen', zu: 'Schließen', nichts: 'Nichts gefunden.', aehnlich: 'Nichts gefunden. Ähnlich:', laedt: 'Suche …', auch: 'auch' }, en: { suchen: 'Search', zu: 'Close', nichts: 'Nothing found.', aehnlich: 'Nothing found. Similar:', laedt: 'Searching …', auch: 'also' } };
  const LUPE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  const SUCHSTIL = `hb-suche{display:block;flex:none;pointer-events:auto}hb-suche[breit]{flex:0 1 420px;min-width:44px;margin-left:auto}
hb-suche[breit] .hb-lupe{display:flex!important;align-items:center;justify-content:flex-start;gap:8px;width:100%!important;border-radius:99px!important;padding:0 14px!important;font-size:15px!important;overflow:hidden;white-space:nowrap}hb-suche:not([breit]) .hb-lupe span,.hb-suchblatt[hidden]{display:none!important}hb-suche .hb-lupe span{opacity:.7;overflow:hidden;text-overflow:ellipsis}
.hb-suchblatt{position:fixed;z-index:60;top:calc(8px + env(safe-area-inset-top,0px));right:10px;width:min(560px,calc(100vw - 20px));max-height:calc(100dvh - 16px - env(safe-area-inset-top,0px));box-sizing:border-box;display:flex;flex-direction:column;border-radius:22px;border:1px solid #ffffff2e;background:#141c31;color:#eef2fb;box-shadow:0 10px 40px #000a;font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left;user-select:text;overflow:hidden}
.hb-suchblatt input::-webkit-search-cancel-button{display:none}
html[data-theme=light] .hb-suchblatt{background:#fff;color:#1b2234;border-color:#c6cfe2;box-shadow:0 10px 40px #0003}
.hb-suchzeile{display:flex;align-items:center;gap:6px;padding:0;flex:none}.hb-suchzeile input{all:unset;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;outline:0!important;box-sizing:border-box;flex:1;min-width:0;height:44px;padding:0 4px 0 16px;font:inherit;color:inherit;-webkit-user-select:text;user-select:text}.hb-suchzeile input::placeholder{color:inherit;opacity:.6}.hb-suchzeile .hb-zu{border-color:transparent!important}
.hb-funde{overflow:auto;overscroll-behavior:contain;touch-action:pan-y}.hb-funde:not(:empty){border-top:1px solid color-mix(in srgb,currentColor 16%,transparent);padding:4px 0 8px}
.hb-funde .hb-fund{display:block!important;box-sizing:border-box!important;width:100%!important;height:auto!important;min-height:44px!important;margin:0!important;padding:7px 16px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:inherit!important;font:inherit!important;letter-spacing:normal!important;text-transform:none!important;text-align:left!important;white-space:normal!important;cursor:pointer}.hb-funde .hb-fund:is(:hover,:focus-visible){background:color-mix(in srgb,currentColor 10%,transparent)!important}
.hb-funde small{display:block;font-size:13px;opacity:.7}.hb-funde p{margin:0;padding:10px 16px;opacity:.75}`;
  window.customElements.define('hb-suche', class extends HTMLElement {
    connectedCallback() {
      if (this.auf || drin) return;
      const e = (art, merkmale, ...kinder) => { const x = Object.assign(document.createElement(art), merkmale); x.append(...kinder); return x; }, wort = () => SUCHE[(document.documentElement.lang || 'de').startsWith('en') ? 'en' : 'de'];
      const feld = e('input', { type: 'search', autocomplete: 'off', enterKeyHint: 'search' }), funde = e('div', { className: 'hb-funde' }), zu = e('button', { type: 'button', className: 'hb-zu' }, '✕');
      const blatt = e('div', { className: 'hb-suchblatt', hidden: true }, e('div', { className: 'hb-suchzeile' }, feld, zu), funde), was = e('span'), auf = this.auf = e('button', { type: 'button', className: 'hb-lupe hb-rund' }, was);
      auf.insertAdjacentHTML('afterbegin', LUPE);
      blatt.setAttribute('role', 'dialog'); blatt.dataset.hbZurueck = '.hb-zu'; auf.setAttribute('aria-haspopup', 'dialog');
      let lauf = 0, tipp;
      const schliesse = () => { lauf++; blatt.hidden = true; feld.blur(); };
      const zeige = (l, text) => {
        const hier = funde.contains(document.activeElement);
        const satz = !l.length ? wort()[l.laedt ? 'laedt' : 'nichts'] : l.aehnlich && !l.laedt ? wort().aehnlich : '';
        funde.replaceChildren(...satz ? [e('p', {}, satz)] : [], ...l.map(f => { const b = e('button', { type: 'button', className: 'hb-fund', onclick: () => { schliesse(); f.tu(); } }, f.name), k = [f.auch && `${wort().auch} „${f.auch}“`, f.text].filter(Boolean).join(' · '); if (k) b.append(e('small', {}, k)); return b; }),
          ...[window.hbSuche.mehr?.(text, schliesse)].filter(Boolean));
        if (hier) feld.focus();
      };
      const suche = async () => {
        const n = ++lauf, text = feld.value.trim(); if (window.hbWort(text).p.length < 2) return funde.replaceChildren();
        for (const ende = Date.now() + 20000; n === lauf;) {
          let l = []; try { l = await window.hbSuche(text) ?? []; } catch (f) { console.error(f); }
          if (n !== lauf) return; feld.dataset.frage = feld.value; zeige(l, text); if (!l.laedt || Date.now() > ende) return; await new Promise(ja => setTimeout(ja, 350));
        }
      };
      auf.onclick = () => {
        const w = wort(); blatt.setAttribute('aria-label', w.suchen); zu.setAttribute('aria-label', w.zu); feld.placeholder = this.getAttribute('platz') || w.suchen + ' …'; feld.setAttribute('aria-label', w.suchen);
        blatt.hidden = false; feld.focus(); feld.select(); if (feld.value) suche();
      };
      this.male = () => { auf.title = wort().suchen; auf.setAttribute('aria-label', wort().suchen); was.textContent = this.getAttribute('platz') || wort().suchen; };
      zu.onclick = schliesse; feld.oninput = () => { clearTimeout(tipp); tipp = setTimeout(suche, 150); };
      blatt.addEventListener('keydown', x => {   // die Tasten der App (drehen, umschalten) gelten beim Tippen nicht
        x.stopPropagation(); if (x.key === 'Escape') { x.preventDefault(); schliesse(); auf.focus(); } if (x.isComposing) return;
        if (x.key === 'Enter' && x.target === feld) { x.preventDefault(); clearTimeout(tipp); const da = funde.querySelector('.hb-fund'); if (da && feld.dataset.frage === feld.value) da.click(); else suche().then(() => { if (!blatt.hidden && document.activeElement === feld) funde.querySelector('.hb-fund')?.click(); }); }
      });
      for (const art of ['keyup', 'wheel', 'touchmove']) blatt.addEventListener(art, x => x.stopPropagation(), { passive: true });
      addEventListener('pointerdown', x => { if (!blatt.hidden && !blatt.contains(x.target) && !auf.contains(x.target)) schliesse(); }, true);
      this.append(auf); (document.body ?? document.documentElement).append(blatt); alle.add(this); this.male();
    }
  });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); angebot = e; });
  addEventListener('appinstalled', () => { angebot = null; fertig = true; neu(); });
  new MutationObserver(neu).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: STIL + SUCHSTIL + LEISTE + FENSTER }));

  window.customElements.define('hb-menue', class extends HTMLElement {
    connectedCallback() { alle.add(this); this.male(); }
    disconnectedCallback() { alle.delete(this); }
    male() {
      const w = WORTE[(document.documentElement.lang || 'de').startsWith('en') ? 'en' : 'de'];
      const neues = (art, merkmale, text) => { const e = Object.assign(document.createElement(art), merkmale); if (text) e.textContent = text; return e; };
      const knopf = (klasse, text, tun) => neues('button', { type: 'button', className: 'hb-k ' + klasse, onclick: tun }, text);
      const melde = neues('p', { className: 'hb-melde' }); melde.setAttribute('role', 'status');
      const nimmtAb = art => !this.dispatchEvent(new CustomEvent(art, { bubbles: true, cancelable: true }));
      const inst = knopf('hb-inst', w.inst, async () => {
        if (nimmtAb('hb-installieren')) return;
        if (!angebot) { melde.textContent = apfel() ? w.ios : w.weg; return; }
        const a = angebot; angebot = null; await a.prompt();
        if ((await a.userChoice).outcome === 'accepted') { fertig = true; neu(); }
      });
      inst.hidden = drin || fertig || installiert() || location.protocol === 'file:';
      const datei = this.getAttribute('datei');
      const laden = datei && neues('a', { className: 'hb-k hb-datei', href: datei, hidden: drin || location.protocol === 'file:' }, [w.datei, this.getAttribute('datei-zusatz')].filter(Boolean).join(' '));
      if (laden) laden.setAttribute('download', datei === 'index.html' ? (this.getAttribute('name') || 'App') + '.html' : datei);
      const teilen = knopf('hb-teilen', w.teilen, async () => {
        if (nimmtAb('hb-teilen')) return;
        const url = this.getAttribute('adresse') || location.origin + location.pathname.replace(/index\.html$/, '');
        try {
          if (navigator.share) await navigator.share({ title: this.getAttribute('name') || document.title, url });
          else { await navigator.clipboard.writeText(url); melde.textContent = w.kopiert; }
        } catch (f) { if (f.name !== 'AbortError') melde.textContent = url; }
      });
      teilen.hidden = drin;
      const ton = neues('div', { className: 'hb-ton' }); ton.setAttribute('role', 'group'); ton.setAttribute('aria-label', w.ton);
      for (const t of ['dunkel', 'hell', 'auto']) { const k = knopf('', w[t]); k.dataset.aussehen = t; ton.append(k); }
      const recht = neues('a', { className: 'hb-recht', href: this.getAttribute('recht') || 'https://tsoo.de/impressum.html' }, w.recht);
      this.replaceChildren(...[inst, laden, teilen, melde, neues('div', { className: 'hb-wort' }, w.ton), ton, recht].filter(Boolean));
      window.Aussehen?.male();
    }
  });
})();
