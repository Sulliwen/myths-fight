/* =====================================================================
 * Myths Fight 3D — panels.js
 * The sheets shown during a match, and the messages (js3d/talks-ui.js), can be moved (docs/07 « Boîtes déplaçables »): drag one by any place that is not a button.
 * Its place is kept on this device; a double click sends it back to its own. A sheet never leaves the screen.
 *
 * Only the CSS property `translate` is written: the style sheets go on deciding where a sheet opens by itself.
 * ===================================================================== */
const MFPanels = (function () {
  const KEY = 'mythfight_panels', FAR = 6, EDGE = 4;   // px before a press becomes a drag ; px kept from the edges of the screen
  const PANELS = ['.mfh-sheet', '.mfh-lore', '.mfh-book', '.mft-say', '.mfh-roads', '.mfy'], ALL = PANELS.join(), IDLE = 'button, a, input, select, textarea, [data-do], [data-act]:not(.mfh-in), .mfh-land';
  let places = {}, hold = null; const seen = new Set();
  try { places = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(places)); } catch (e) {} };
  const keyOf = (el) => (el.matches('.mfh-roads') ? 'mfh-map' : PANELS.find((s) => el.matches(s)).slice(1)) + (el.closest('.is-wide') ? '-wide' : '');   // Athena's large sheets have their own place
  const scrolls = (el) => el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY);

  /* The panel that a press there would move. The messages keep their own: a text is selected, a list scrolls, with its bar too ; the bare paper around them moves the panel. */
  function grip(t) {
    const el = t.closest && t.closest(ALL); if (!el || t.closest(IDLE)) return null; const list = el.matches('.mfy') && t.closest('.mfy-scroll');
    return list && (t !== list || scrolls(list)) ? null : el;
  }
  /* Its rectangle once its entrance is over. */
  function resting(el) {
    const l = el.getAnimations().filter((a) => a.playState === 'running'), t = l.map((a) => a.currentTime); l.forEach((a) => { a.currentTime = a.effect.getComputedTiming().endTime; });
    const r = el.getBoundingClientRect(); l.forEach((a, i) => { a.currentTime = t[i]; }); return r;
  }
  /* Puts a sheet where the player left it: places are parts of the free width and height, so they suit any window. */
  function settle(el) {
    if (!el.isConnected || !el.offsetWidth) return;
    let at = places[keyOf(el)]; el.style.translate = ''; el.style.touchAction = scrolls(el) ? '' : 'none';
    const W = window.innerWidth, H = window.innerHeight, r = resting(el), side = el.querySelector(':scope > .mfh-corner');
    if (!at && el.matches('.mfh-lore')) at = beside(el, r);
    if (!at) { delete el.dataset.west; return; }
    const west = !!at.west; if (side) { if (west) el.dataset.west = ''; else delete el.dataset.west; }
    const c = side && side.getBoundingClientRect(), left = c ? Math.max(0, r.left - c.left) : 0, right = c ? Math.max(0, c.right - r.right) : 0;   // its buttons are outside
    const fit = (v, size, room, a, b, own) => (size + 2 * EDGE > room ? own : Math.max(EDGE + a, Math.min(room - size - EDGE - b, v)));   // as large as the screen, on a phone: it stays where it is
    el.style.translate = `${Math.round(fit(at.x * W, r.width, W, left, right, r.left) - r.left)}px ${Math.round(fit(at.y * H, r.height, H, 0, 0, r.top) - r.top)}px`;
  }
  /* The story follows its sheet as long as it has not been moved itself. */
  function beside(el, r) {
    const sheet = document.querySelector('.mfh-sheet'), c = sheet && places['mfh-sheet'] && sheet.offsetWidth && sheet.querySelector('.mfh-corner'); if (!c) return null;
    const s = sheet.getBoundingClientRect(), b = c.getBoundingClientRect(), l = Math.min(s.left, b.left), e = Math.max(s.right, b.right);
    const under = l < r.width && window.innerWidth - e < r.width;   // no room on either side: a phone
    return under ? { x: s.left / window.innerWidth, y: (s.bottom + 8) / window.innerHeight } : { x: (l > window.innerWidth - e ? l - r.width - 8 : e + 8) / window.innerWidth, y: s.top / window.innerHeight };
  }
  const all = () => seen.forEach(settle);

  function down(e) {
    if (!e.isPrimary && hold && !hold.on) hold = null;   // two fingers move the view, not a panel
    if (e.button || !e.isPrimary || hold) return; const el = grip(e.target); if (!el) return;
    if ((el.matches('.mfh-book') || (e.pointerType === 'touch' && scrolls(el))) && !e.target.closest('header')) return;   // the rest of it scrolls
    const r = el.getBoundingClientRect(); hold = { el: el, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, on: false };
  }
  function move(e) {
    if (!hold || e.pointerId !== hold.id) return; const h = hold;
    if (!h.on) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < FAR) return;
      h.on = true; try { h.el.setPointerCapture(h.id); } catch (x) {}
      h.el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: e.pointerType }));   // a long press would open a tooltip
      h.el.classList.add('is-moved');
    }
    const x = e.clientX - h.dx, y = e.clientY - h.dy, W = window.innerWidth;
    places[keyOf(h.el)] = { x: x / W, y: y / window.innerHeight, west: x + h.el.offsetWidth / 2 < W / 2 }; settle(h.el);
    if (h.el.matches('.mfh-sheet')) document.querySelectorAll('.mfh-lore').forEach(settle);
  }
  function up(e) {
    if (!hold || e.pointerId !== hold.id || !e.isTrusted) return; const h = hold; hold = null; if (!h.on) return;
    h.el.classList.remove('is-moved'); keep();
    const stop = (c) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', stop, true); setTimeout(() => window.removeEventListener('click', stop, true), 0);   // a drag is not a click
  }
  /* Its size changes, its right edge stays: the button just pressed is still under the pointer. */
  function pin(el, change) { const r = el.getBoundingClientRect().right, at = places[keyOf(el)]; change(); if (at) { at.x = (r - el.offsetWidth) / window.innerWidth; keep(); settle(el); } }
  function home(el) { delete places[keyOf(el)]; keep(); settle(el); }

  function init() {
    const size = new ResizeObserver((l) => l.forEach((x) => settle(x.target)));   // opened, or its content has changed: before it is seen
    document.querySelectorAll(ALL).forEach((el) => { seen.add(el); size.observe(el); });
    window.addEventListener('resize', all);
    window.addEventListener('pointerdown', down, true);   // before the messages keep it for themselves
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('dblclick', (e) => { const el = grip(e.target); if (el) { home(el); if (el.matches('.mfh-sheet')) all(); } });
  }
  return { init: init, all: all, home: home, pin: pin, moved: (el) => !!places[keyOf(el)] };
})();
