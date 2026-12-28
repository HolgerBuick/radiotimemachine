// Das Gemeinsame im Menü ⋯ und in der Leiste oben jeder App (baukasten VERTRAG.md, „Gemeinsame Bedienung“). Diese Datei ist in jeder App gleich.
// Die Leiste: links der Name (Klasse hb-name), rechts Lego-Knopf (bk-knopf) und ⋯ (hb-mehr), Knöpfe mit Klasse hb-rund.
// Maße und Schrift stehen hier; wo die Leiste liegt und welche Farben sie hat, sagt die App: oben 8px (plus Rand des Geräts), seitlich 10px, Abstand 8px.
// <hb-menue name="…"> zeigt immer in derselben Reihenfolge: Als App installieren · Als Datei herunterladen · App teilen ·
// Hell oder dunkel · Impressum. Was nur eine App hat, steht daneben, nicht hier drin.
// Merkmale: name, adresse (zum Teilen), datei und datei-zusatz (Download), recht (eigene Impressum-Seite).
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
.hb-rund,.bk-knopf{box-sizing:border-box!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;margin:0!important;padding:0!important;border-radius:50%!important;flex:none!important;font-size:20px!important;line-height:1!important;text-align:center!important}` + (drin ? '.hb-name{display:none!important}' : '');
  const installiert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apfel = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let angebot = null, fertig = false;
  const alle = new Set(), neu = () => alle.forEach(m => m.male());
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); angebot = e; });
  addEventListener('appinstalled', () => { angebot = null; fertig = true; neu(); });
  new MutationObserver(neu).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: STIL + LEISTE }));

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
