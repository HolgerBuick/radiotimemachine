// Hell oder dunkel: eine Wahl für alle Apps (baukasten VERTRAG.md, „Gemeinsame Bedienung“). Diese Datei ist in jeder App gleich.
// Alle Apps liegen unter derselben Adresse und teilen sich darum die Wahl; offene Fenster ziehen sofort mit.
// Knöpfe mit data-aussehen="dunkel|hell|auto" schalten um. Die Farben macht jede App selbst: html[data-theme=light].
(() => {
  // Im Baukasten braucht keine App den Knopf dorthin. Hier, weil diese Datei vor dem ersten Bild läuft: So blitzt er nie auf.
  if (window.parent !== window) document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.bk-knopf{display:none!important}' }));
  const NAME = 'hb:aussehen', geraet = matchMedia('(prefers-color-scheme: light)'), wurzel = document.documentElement;
  let bisZu;   // gilt, wenn der Browser nichts speichern darf
  const wahl = () => { try { return localStorage.getItem(NAME) || bisZu || 'dunkel'; } catch { return bisZu || 'dunkel'; } };
  const male = () => {
    const w = wahl(), hell = w === 'hell' || (w === 'auto' && geraet.matches), ton = hell ? 'light' : 'dark', neu = wurzel.dataset.theme !== ton;
    wurzel.dataset.theme = ton;
    for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = hell ? '#eef1f8' : '#0d1320';
    for (const k of document.querySelectorAll('[data-aussehen]')) k.setAttribute('aria-pressed', k.dataset.aussehen === w);
    if (neu) dispatchEvent(new Event('aussehen'));
  };
  window.Aussehen = { wahl, male, setze: w => { bisZu = w; try { localStorage.setItem(NAME, w); } catch { /* bis zum Schließen */ } male(); } };
  addEventListener('storage', e => { if (e.key === NAME || e.key === null) male(); });
  addEventListener('pageshow', male); addEventListener('DOMContentLoaded', male); geraet.addEventListener('change', male);
  document.addEventListener('click', e => { const k = e.target.closest?.('[data-aussehen]'); if (k) window.Aussehen.setze(k.dataset.aussehen); });
  male();
})();
