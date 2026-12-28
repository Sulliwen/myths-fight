/* =====================================================================
 * Myths Fight — cursors3d.js
 * The pointer over the battlefield (docs/07 « Curseur »): the player picks one in the Options, setting 'cursor'.
 * Each has a dark edge, so that it shows on grass, sand and snow alike. 32 px, not more: a browser drops a larger one near the edges of the window.
 * ===================================================================== */
const MFCursors = (function () {
  const EDGE = '#1E1018', GOLD = '#FFD54A', PALE = '#FFF3DC';
  const line = (d, color, w) => `<path d="${d}" stroke="${color}" stroke-width="${w}"/>`, both = (d, color, w) => line(d, EDGE, w + 3.6) + line(d, color, w);
  const dot = (color) => `<circle cx="16" cy="16" r="2.4" fill="${color}" stroke="${EDGE}" stroke-width="1.6"/>`;
  const ARMS = 'M16 3V12M16 20V29M3 16H12M20 16H29', RING = 'M16 6.5A9.5 9.5 0 1 1 16 25.5A9.5 9.5 0 1 1 16 6.5M16 2.5V9M16 23V29.5M2.5 16H9M23 16H29.5';
  /* id, name, drawing, point of the drawing that clicks. No drawing: the thin cross of the system. */
  const LIST = [
    { id: 'doree', name: () => tr('Croix dorée'), art: both(ARMS, GOLD, 3.4) + dot(PALE), at: [16, 16] },
    { id: 'blanche', name: () => tr('Croix blanche'), art: both(ARMS, '#FFFFFF', 3.4) + dot('#FF8A45'), at: [16, 16] },
    { id: 'viseur', name: () => tr('Viseur'), art: both(RING, GOLD, 2.4) + dot('#FF8A45'), at: [16, 16] },
    { id: 'lance', name: () => tr('Pointe de lance'), art: both('M15 15L28 28', '#C98A4B', 3) + `<path d="M3 3L20 8.6Q18.4 14.2 14.8 14.8Q14.2 18.4 8.6 20Z" fill="${GOLD}" stroke="${EDGE}" stroke-width="2" stroke-linejoin="round"/>` + line('M5 5L13 13', PALE, 1.4), at: [3, 3] },
    { id: 'fine', name: () => tr('Croix fine'), art: '', at: [16, 16] },
  ];
  const svg = (art) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke-linecap="round">${art}</svg>`;
  for (const c of LIST) c.css = c.art ? `url("data:image/svg+xml,${encodeURIComponent(svg(c.art))}") ${c.at.join(' ')}, crosshair` : 'crosshair';
  const pick = (id) => LIST.find((c) => c.id === id) || LIST[0];
  return {
    css: (id) => pick(id || MFSettings.get('cursor')).css,
    list: () => LIST.map((c) => ({ id: c.id, name: c.name(), icon: svg(c.art || '<path d="M16 3V29M3 16H29" stroke="currentColor" stroke-width="1.5"/>') })),
  };
})();
