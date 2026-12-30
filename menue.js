// Das Gemeinsame im Menü ⋯ und in der Leiste oben jeder App (baukasten VERTRAG.md, „Gemeinsame Bedienung“). Diese Datei ist in jeder App gleich.
// Die Leiste: links der Name (Klasse hb-name), rechts Lego-Knopf (bk-knopf) und ⋯ (hb-mehr), Knöpfe mit Klasse hb-rund.
// Maße und Schrift stehen hier; wo die Leiste liegt und welche Farben sie hat, sagt die App: oben 8px (plus Rand des Geräts), seitlich 10px, Abstand 8px.
// Werkzeugleisten tragen die Klasse hb-werk (siehe WERKSTIL).
// Eigene Knöpfe einer App im Menü ⋯ bekommen die Klasse hb-k, dann sehen sie aus wie die gemeinsamen.
// <hb-menue name="…"> zeigt immer in derselben Reihenfolge: Als App installieren · Als Datei herunterladen · App teilen ·
// Hell oder dunkel · Impressum. Was nur eine App hat, steht daneben, nicht hier drin.
// Der erste Platz bleibt nie leer: installieren, im Baukasten „Allein öffnen und installieren“, danach „Ist als App installiert“.
// Merkmale: name, adresse (zum Teilen), datei und datei-zusatz (Download), recht (eigene Impressum-Seite).
// Fenster: Am Handy kommt jedes von unten (jeder modale <dialog>, sonst Klasse hb-blatt), zu geht es mit ✕ oben rechts (hb-zu)
// oder durch Antippen daneben. Kopfzeile mit Titel: <div class="hb-kopf"><b class="hb-titel">…</b><button class="hb-zu">✕</button></div>
// Aufklapp-Listen (<select>) sehen in jeder App gleich aus und kommen am Handy von unten.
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
    de: { inst: 'Als App installieren', allein: 'Allein öffnen und installieren', ist: 'Ist als App installiert', datei: 'Als Datei herunterladen', teilen: 'App teilen', ton: 'Hell oder dunkel', dunkel: 'Dunkel', hell: 'Hell', auto: 'Wie Handy', recht: 'Impressum · Datenschutz',
      kopiert: 'Link kopiert', ios: 'In Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.', weg: 'Im Menü des Browsers (⋮) „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.' },
    en: { inst: 'Install as app', allein: 'Open on its own and install', ist: 'Installed as app', datei: 'Download as a file', teilen: 'Share app', ton: 'Light or dark', dunkel: 'Dark', hell: 'Light', auto: 'Like the phone', recht: 'Legal notice · Privacy',
      kopiert: 'Link copied', ios: 'In Safari tap “Share”, then “Add to Home Screen”.', weg: 'In the browser menu (⋮) choose “Install app” or “Add to Home screen”.' }
  };
  // Die Werkzeugleiste, für alle Apps: eine schwebende Tafel (hb-werk), darin Knöpfe ohne eigenen Rand.
  // Gewählt oder offen (aria-pressed, aria-expanded, .on) ist in der Farbe der App getönt. Lage und Farbe (--akzent) sagt die App.
  // hb-senk: untereinander. Die App blendet Knöpfe wie gewohnt mit hidden aus.
  const WERKSTIL = `.hb-werk{--hb-ton:var(--akzent,#7aa2ff);box-sizing:border-box;display:flex;gap:2px;padding:4px;border-radius:var(--hb-tafel);background:#161d2fe6;border:1px solid #ffffff1c;box-shadow:0 8px 28px #0005,inset 0 1px 0 #ffffff0d;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.hb-werk.hb-werk.hb-werk>:is(button,a,#_){box-sizing:border-box;align-items:center;justify-content:center;gap:6px;min-height:44px;min-width:44px;margin:0;border:0;border-radius:var(--hb-ecke);background:transparent;box-shadow:none;color:inherit;font-weight:500;text-decoration:none;cursor:pointer;transition:background .15s,color .15s,transform .1s}
.hb-werk.hb-werk.hb-werk>:is(button,a,#_):hover{background:#ffffff14}
.hb-werk.hb-werk.hb-werk>:is(button,a,#_):active{transform:scale(.95)}
.hb-werk.hb-werk.hb-werk>:is([aria-pressed=true],[aria-expanded=true],.on,#_){background:color-mix(in srgb,var(--hb-ton) 22%,transparent);color:var(--hb-ton)}
.hb-werk>[hidden]{display:none}
:where(.hb-werk>button,.hb-werk>a){display:inline-flex}
.hb-werk.hb-senk{flex-direction:column}
html[data-theme=light] .hb-werk{background:#ffffffeb;border-color:#c6cfe2;box-shadow:0 8px 24px #1b22341f}
html[data-theme=light] .hb-werk.hb-werk.hb-werk>:is(button,a,#_):hover{background:#1b223410}
html[data-theme=light] .hb-werk.hb-werk.hb-werk>:is([aria-pressed=true],[aria-expanded=true],.on,#_){background:color-mix(in srgb,var(--hb-ton) 18%,transparent)}`;
  const STIL = `hb-menue{display:flex;flex-direction:column;gap:8px;margin:8px 0;text-align:center}
.hb-k{display:flex!important;align-items:center;justify-content:center;gap:6px;box-sizing:border-box!important;width:100%!important;min-height:48px!important;margin:0!important;padding:8px 12px!important;border:1px solid color-mix(in srgb,currentColor 28%,transparent)!important;border-radius:8px!important;background:transparent!important;color:inherit!important;font:inherit!important;font-size:15px!important;line-height:1.25!important;text-align:center!important;text-decoration:none!important;cursor:pointer;box-shadow:none!important}
.hb-k[hidden]{display:none!important}:not(hb-menue,.hb-ton)>.hb-k{margin:8px 0 0!important}
hb-menue .hb-ton{display:flex;gap:6px}hb-menue .hb-ton .hb-k{flex:1;min-width:0;padding:8px 4px!important}
hb-menue .hb-k[aria-pressed=true]{background:color-mix(in srgb,currentColor 18%,transparent)!important;border-color:currentColor!important;font-weight:700!important}
hb-menue .hb-wort{font-size:13px;opacity:.75;margin-top:4px}
hb-menue .hb-melde:empty{display:none}hb-menue .hb-melde{margin:0;font-size:14px}
hb-menue .hb-recht{color:inherit;font-size:13px;opacity:.8;padding:10px 0;text-decoration:underline}`;

  // Die Zeichen aller Apps: Linienzeichnungen auf 24 × 24, nie Emojis (VERTRAG.md, „Ein Design“). In HTML <hb-z n="suchen"></hb-z>,
  // in Skripten hbZ('suchen') als Text oder hbZeige(element, 'suchen', 'Wort'). Farbe und Größe kommen von der Schrift drumherum.
  const PFADE = {
    suchen: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    zu: '<path d="M6 6l12 12M18 6 6 18"/>', haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    links: '<path d="m15 5-7 7 7 7"/>', rechts: '<path d="m9 5 7 7-7 7"/>', auf: '<path d="m6 15 6-6 6 6"/>', ab: '<path d="m6 9 6 6 6-6"/>', weiter: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    start: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    vorher: '<path d="M6 5v14"/><path d="m19 5.5-10 6.5 10 6.5z" fill="currentColor"/>', nachher: '<path d="M18 5v14"/><path d="m5 5.5 10 6.5-10 6.5z" fill="currentColor"/>',
    zurueckspulen: '<path d="M11.5 6 3 12l8.5 6zM21 6l-8.5 6 8.5 6z" fill="currentColor"/>', vorspulen: '<path d="m12.500 6 8.5 6-8.500 6zM3 6l8.5 6L3 18z" fill="currentColor"/>',
    stern: '<path d="m12 4 2.400 5 5.400.700-4 3.800 1 5.400-4.800-2.700-4.800 2.700 1-5.400-4-3.800 5.400-.700z"/>',
    'stern-voll': '<path d="m12 4 2.400 5 5.400.700-4 3.800 1 5.400-4.800-2.700-4.800 2.700 1-5.400-4-3.800 5.400-.700z" fill="currentColor"/>',
    punkt: '<circle cx="12" cy="12" r="5" fill="currentColor"/>', liste: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    ebenen: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    ort: '<path d="M12 21s-6.5-5.700-6.500-11a6.500 6.500 0 0 1 13 0c0 5.300-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
    welt: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
    warnung: '<path d="M12 4 3 19.500h18z"/><path d="M12 10v4M12 17h.01"/>', info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    leise: '<path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z"/>', laut: '<path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z"/><path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>',
    ton: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    vollbild: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    laden: '<path d="M12 4v11m-4.500-4.500L12 15l4.500-4.500M5 20h14"/>', hoch: '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>',
    teilen: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.300 10.900 7-3.700m-7 5.900 7 3.700"/>',
    sichern: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    buch: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.500 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20"/>',
    lernen: '<path d="M2.500 9 12 4.500 21.500 9 12 13.500z"/><path d="M6.500 11.200V16c3 2.500 8 2.500 11 0v-4.800M21.500 9v5"/>',
    heim: '<path d="m4 11 8-7 8 7M6 9.500V20h12V9.500"/>',
    funkeln: '<path d="M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM19 3v4M17 5h4"/>',
    kopieren: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .400l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.400l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500"/>',
    mischen: '<path d="M16 4h4v4M4 19 20 4M20 16v4h-4M14 14l6 6M4 5l5 5"/>',
    erneuern: '<path d="M20 11a8 8 0 0 0-14-4.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.500l2-2.500M20 20v-5h-5"/>',
    kalender: '<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', uhr: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.500 2"/>',
    waage: '<path d="M12 4v16M7 20h10M4 7h16M4 7l-2.500 6a3 3 0 0 0 5.500 0L4.500 7M19.500 7 17 13a3 3 0 0 0 5.500 0L20 7"/>',
    bild: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="m5 18 5-5 3 3 3-3 4.500 4.500"/>',
    ordner: '<path d="M3.500 6.500a1 1 0 0 1 1-1H9l2 2.500h8.500a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/>',
    datei: '<path d="M6 3.500h8l4 4V20.500H6zM14 3.500v4h4M9 12h6M9 16h6"/>',
    loeschen: '<path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>', stift: '<path d="m4 20 1-4.500L15.500 5a2.100 2.100 0 0 1 3 3L8.500 19zM13.500 7l3 3"/>',
    menschen: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-7 13-7 13 0M16 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.500.500 4 2.500 4 5.500"/>',
    wolke: '<path d="M7 18.500a4.500 4.500 0 0 1-.500-9 6 6 0 0 1 11.500 1.500 3.800 3.800 0 0 1-.500 7.500z"/>',
    kompass: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', karte: '<path d="m3.500 6 5.500-2 6 2 5.500-2v14L15 20l-6-2-5.500 2zM9 4v14M15 6v14"/>',
    rad: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
    flamme: '<path d="M12 3c1 4 6 5.500 6 11a6 6 0 0 1-12 0c0-3 2-4.500 3-6 0 2 1 3 2 3 1.500-2 0-5 1-8z"/>',
    karten: '<rect x="7" y="7" width="12" height="14" rx="2"/><path d="M5 17V5a2 2 0 0 1 2-2h8"/>',
    schloss: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/>', drucken: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>',
    etikett: '<path d="M4 4h7.500L20 12.500 12.500 20 4 11.500z"/><path d="M8 8h.01"/>',
    wuerfel: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01"/>',
    stoppuhr: '<circle cx="12" cy="13.500" r="7.500"/><path d="M9.500 3h5M12 9.500v4l2.500 1.500"/>',
    pokal: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3.500 3.500 0 0 0 3.500 4.500M17 6h3a3.500 3.500 0 0 1-3.500 4.500M12 14v5M8 20h8"/>',
    idee: '<path d="M9 17c0-2.500-3-3.500-3-8a6 6 0 0 1 12 0c0 4.500-3 5.500-3 8zM9.500 20.500h5"/>',
    puzzle: '<path d="M9 5h2a2 2 0 1 1 3 0h5v5a2 2 0 1 0 0 3v6h-6a2 2 0 1 0-3 0H4v-5a2 2 0 1 0 0-3V5z"/>',
    weg: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/>',
    pruefen: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12.500 3 3 5-6"/>', feld: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    'feld-teil': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12h8"/>',
    auge: '<path d="M2.500 12c5-8.500 14-8.500 19 0-5 8.500-14 8.500-19 0z"/><circle cx="12" cy="12" r="3"/>',
    'auge-zu': '<path d="M3 9c4 6 14 6 18 0M5.500 12.500 4 15M12 14v3M18.500 12.500 20 15"/>',
    diagramm: '<path d="M4 4v16h16M7 15l4-4 3 3 5-6"/>', schrift: '<path d="m3 19 5.500-14L14 19M5 14h7M15 19l3-7 3 7M16 17h4"/>',
    hand: '<path d="M8 12.500V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8c0 4-2.500 7-6 7-3 0-4.500-1.500-7.500-7-.800-1.800 1.500-2.700 2.700-1z"/>',
    herz: '<path d="M12 20C5.500 15.500 3 12.500 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-2.500 6.500-9 11z"/>',
    gehen: '<circle cx="13" cy="4.500" r="1.800"/><path d="m9 21 3-6-1-5 2-2 3 4 3 1M11 10l-3 2v3M13 15l2.500 6"/>',
    ohr: '<path d="M6.500 9a5.500 5.500 0 0 1 11 0c0 3.500-3 4-3.500 7.500-.300 4-4.500 5-6 2.500M9.500 9.500a2.500 2.500 0 0 1 5-.500"/>',
    hoeren: '<path d="M4 17v-5a8 8 0 0 1 16 0v5M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
    gehirn: '<path d="M12 5.500C10 3 5.500 4 6 8c-3 1-3 6 0 7-.500 4 4 5.500 6 3.500 2 2 6.500.500 6-3.500 3-1 3-6 0-7 .500-4-4-5-6-2.500zM12 5.500v13"/>',
    knochen: '<path d="M8.500 15.500l7-7a2.500 2.500 0 1 1 3-3 2.500 2.500 0 1 1-3 3m-7 7a2.500 2.500 0 1 0-3 3 2.500 2.500 0 1 0 3-3"/>',
    lunge: '<path d="M12 4v8M12 9c-1.500 2-3 2.500-3 2.500M12 9c1.500 2 3 2.500 3 2.500M9 7C5.500 8 3.500 14 4 19c2 1.500 5 0 5-2zM15 7c3.500 1 5.500 7 5 12-2 1.500-5 0-5-2z"/>',
    mund: '<path d="M3 12c3-3 5.500-5 9-3 3.500-2 6 0 9 3-5 7-13 7-18 0zM3 12h18"/>',
    fuss: '<path d="M8 3c4 0 5.500 3 5 7-.500 3 0 4 1.500 6s0 5-3 5-4-2-4-5-2-4-2-7 .500-6 2.500-6zM16.500 6h.01M18 9h.01M19 12.500h.01"/>',
    rakete: '<path d="M14 4c3-1 6-1 6-1s0 3-1 6l-6 7-5-5zM9 9H5l-2 4 5-1M15 15v4l-4 2 1-5M6 16l-2.500 4.500L8 18"/>',
    museum: '<path d="M3 9 12 4l9 5zM5 9v8M9.500 9v8M14.500 9v8M19 9v8M3 20h18"/>', flugzeug: '<path d="M10.500 4.500a1.500 1.500 0 0 1 3 0V9l8 5v2l-8-2.500V18l2.500 2v1.500L12 20.500l-4 1V20l2.500-2v-4.500L2.500 16v-2l8-5z"/>'
  };
  window.hbZ = n => `<svg class="hb-z" viewBox="0 0 24 24" aria-hidden="true">${PFADE[n] || PFADE.punkt}</svg>`;
  window.hbZeige = (el, n, wort) => { el.innerHTML = window.hbZ(n); if (wort) el.append(' ' + wort); return el; };
  const ZSTIL = `:root{--hb-ecke:8px;--hb-tafel:12px}hb-z{display:contents}
.hb-z{width:1.25em;height:1.25em;flex:none;display:inline-block;vertical-align:-.25em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}`;
  window.customElements.define('hb-z', class extends HTMLElement {
    static get observedAttributes() { return ['n']; }
    connectedCallback() { this.male(); }
    attributeChangedCallback() { if (this.isConnected) this.male(); }
    male() { this.innerHTML = window.hbZ(this.getAttribute('n')); }
  });
  const drin = window.parent !== window;
  const LEISTE = `.hb-name{box-sizing:border-box!important;height:44px!important;margin:0!important;padding:0!important;font:700 16px/44px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;letter-spacing:normal!important;text-transform:none!important;white-space:nowrap!important;flex:none!important}
.hb-name *{color:inherit!important;font:inherit!important}
.hb-rund,.bk-knopf{box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border-radius:50%!important;flex:none!important;font-size:20px!important;line-height:1!important;text-align:center!important}` + (drin ? '.hb-name,.hb-suche,hb-suche{display:none!important}' : '');
  const installiert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apfel = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Aufklapp-Listen: in jeder App dieselbe. Am Handy kommt sie von unten, sonst hängt sie am Knopf. Wie der Knopf selbst aussieht (Farbe, Breite), sagt die App.
  // Kann der Browser das nicht (appearance:base-select), bleibt seine eigene Liste.
  const WAHL = 'select:not([multiple]):not([size])';
  const LISTE = `@supports (appearance:base-select){${WAHL},${WAHL}::picker(select){appearance:base-select!important}
${WAHL}{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;border-radius:var(--hb-ecke);white-space:nowrap;overflow:hidden;cursor:pointer}
${WAHL}[hidden]{display:none}
${WAHL}::picker-icon{content:"";flex:none;width:7px;height:7px;margin:0 2px 3px auto;border-right:1.8px solid;border-bottom:1.8px solid;transform:rotate(45deg);opacity:.65}
${WAHL}:open::picker-icon{transform:rotate(225deg);margin-bottom:-3px}
${WAHL}::picker(select){box-sizing:border-box;border:1px solid #ffffff24!important;border-radius:var(--hb-tafel)!important;background:#161d2f!important;color:#eef2fb!important;padding:6px!important;margin-block:4px;box-shadow:0 14px 40px #0008;max-height:min(64vh,480px);overflow-y:auto;overscroll-behavior:contain;font:15px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;letter-spacing:normal;text-transform:none}
${WAHL} option{display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 12px;border-radius:var(--hb-ecke);white-space:normal;background:transparent;color:inherit;font:inherit;cursor:pointer}
${WAHL} option:is(:hover,:focus-visible){background:#ffffff14}
${WAHL} option:checked{background:color-mix(in srgb,var(--akzent,#7aa2ff) 24%,transparent);font-weight:600}
${WAHL} option[hidden]{display:none}
${WAHL} option::checkmark{order:1;margin-left:auto;color:var(--akzent,#7aa2ff)}
html[data-theme=light] ${WAHL}::picker(select){background:#fff!important;color:#1b2234!important;border-color:#c6cfe2!important;box-shadow:0 14px 40px #1b22343a}
html[data-theme=light] ${WAHL} option:is(:hover,:focus-visible){background:#1b223410}
@media (max-width:700px){${WAHL}::picker(select){position:fixed!important;position-area:none!important;position-try-fallbacks:none!important;inset:auto 0 0 0!important;margin:0!important;width:100%!important;min-width:0!important;max-width:100%!important;max-height:70dvh;border-radius:12px 12px 0 0!important;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px))!important;box-shadow:0 0 0 100vmax #0008}
${WAHL} option{min-height:48px;font-size:16px}}}`;
  const FENSTER = `@media (max-width:700px){dialog:modal,.hb-blatt{position:fixed!important;top:auto!important;bottom:0!important;left:0!important;right:0!important;margin:0!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;max-height:88dvh!important;border-radius:12px 12px 0 0!important;overflow:auto!important;transform:none!important;overscroll-behavior:contain}.hb-blatt{z-index:40!important}}
.hb-hinweis{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);z-index:99;max-width:86vw;width:max-content;padding:10px 16px;border-radius:8px;background:#222a3df2;color:#fff;font:14px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 4px 18px #0006}
.hb-kopf{display:flex;align-items:center;justify-content:space-between;gap:8px;grid-column:1/-1}.hb-titel{font:700 18px/1.25 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0}
.hb-zu{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border:1px solid color-mix(in srgb,currentColor 28%,transparent)!important;border-radius:50%!important;background:transparent!important;color:inherit!important;font:18px/1 system-ui,sans-serif!important;flex:none!important;cursor:pointer;box-shadow:none!important}
.hb-zu[hidden]{display:none!important}.hb-zu.hb-schwebt{float:right!important;align-self:flex-end;position:sticky!important;top:0!important;z-index:2;background:inherit!important;margin:-6px -6px 4px 8px!important}`;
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
hb-suche[breit] .hb-lupe{display:flex!important;align-items:center;justify-content:flex-start;gap:8px;width:100%!important;border-radius:8px!important;padding:0 14px!important;font-size:15px!important;overflow:hidden;white-space:nowrap}hb-suche:not([breit]) .hb-lupe span,.hb-suchblatt[hidden]{display:none!important}hb-suche .hb-lupe span{opacity:.7;overflow:hidden;text-overflow:ellipsis}
.hb-suchblatt{position:fixed;z-index:60;top:calc(8px + env(safe-area-inset-top,0px));right:10px;width:min(560px,calc(100vw - 20px));max-height:calc(100dvh - 16px - env(safe-area-inset-top,0px));box-sizing:border-box;display:flex;flex-direction:column;border-radius:12px;border:1px solid #ffffff2e;background:#141c31;color:#eef2fb;box-shadow:0 10px 40px #000a;font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left;user-select:text;overflow:hidden}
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
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: ZSTIL + STIL + WERKSTIL + SUCHSTIL + LEISTE + FENSTER + LISTE }));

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
      // Nie einfach weg, sonst sucht man den Knopf: Im Baukasten führt er zur App allein, ist sie installiert, steht das da.
      const adresse = () => this.getAttribute('adresse') || location.origin + location.pathname.replace(/index\.html$/, '');
      const platz = location.protocol === 'file:' ? null
        : drin ? neues('a', { className: 'hb-k hb-inst', href: adresse(), target: '_blank', rel: 'noopener' }, w.allein)
        : fertig || installiert() ? neues('p', { className: 'hb-wort hb-ist' }, w.ist) : inst;
      const datei = this.getAttribute('datei');
      const laden = datei && neues('a', { className: 'hb-k hb-datei', href: datei, hidden: drin || location.protocol === 'file:' }, [w.datei, this.getAttribute('datei-zusatz')].filter(Boolean).join(' '));
      if (laden) laden.setAttribute('download', datei === 'index.html' ? (this.getAttribute('name') || 'App') + '.html' : datei);
      const teilen = knopf('hb-teilen', w.teilen, async () => {
        if (nimmtAb('hb-teilen')) return;
        const url = adresse();
        try {
          if (navigator.share) await navigator.share({ title: this.getAttribute('name') || document.title, url });
          else { await navigator.clipboard.writeText(url); melde.textContent = w.kopiert; }
        } catch (f) { if (f.name !== 'AbortError') melde.textContent = url; }
      });
      teilen.hidden = drin;
      const ton = neues('div', { className: 'hb-ton' }); ton.setAttribute('role', 'group'); ton.setAttribute('aria-label', w.ton);
      for (const t of ['dunkel', 'hell', 'auto']) { const k = knopf('', w[t]); k.dataset.aussehen = t; ton.append(k); }
      const recht = neues('a', { className: 'hb-recht', href: this.getAttribute('recht') || 'https://tsoo.de/impressum.html' }, w.recht);
      this.replaceChildren(...[platz, laden, teilen, melde, neues('div', { className: 'hb-wort' }, w.ton), ton, recht].filter(Boolean));
      window.Aussehen?.male();
    }
  });
})();
