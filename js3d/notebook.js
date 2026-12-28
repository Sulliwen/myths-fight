/* =====================================================================
 * Myths Fight 3D — notebook.js
 * The notebook of the House of Life (docs/20 « Le carnet »): it opens from the left edge of the page ; one draws on it with the mouse or a finger, and types under the drawings.
 * It gives nothing and checks nothing: it is the memory of the player. Kept in this browser only (mythfight_notes), not with the account.
 * Shown by js3d/temple3d.js. Its look: assets/ui/menus/temple.css (.mnb).
 * ===================================================================== */
const Notebook = (function () {
  const KEY = 'mythfight_notes', PAGES = 4, WIDE = 1000, HIGH = 860, STEP = 5, INK = 9, RUB = 34, MOST = 6000, TEXT = 400;   // the page is WIDE x HIGH ; STEP: least move that is kept ; INK: width of the line ; RUB: reach of the eraser ; MOST: points on a page
  const esc = (s) => MFMenu.esc(s), num = (v) => typeof v === 'number' && isFinite(v);
  const line = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON = { book: line('M6 3h12v18H6zM6 3c-2 0-2 3 0 3M6 9c-2 0-2 3 0 3M6 15c-2 0-2 3 0 3M10 15l5-7 2 1.500-5 7-2.500 1z'), shut: line('M15 5l-7 7 7 7'), pen: line('M4 20l1.500-5L16 4.500l3.500 3.500L9 18.500zM14 6.500l3.500 3.500'), rub: line('M9 19l-5-5L14 4l6 6-9 9zM9 9l6 6M8 19h12'), undo: line('M8 5L4 9l4 4M4 9h9a5.500 5.500 0 0 1 0 11H8'), blank: line('M6 3h8l4 4v14H6zM14 3v4h4') };
  let pages = load(), at = 0, open = false, rub = false, past = [], el = null, ctx = null, hand = null, late = 0, seen = '';   // pages: [{ s: lines, each [x, y, x, y...], t: text }] ; past: the lines before each change of this page ; hand: the finger that draws

  function load() {
    let l = []; try { l = JSON.parse(localStorage.getItem(KEY)).pages; } catch (e) {} if (!Array.isArray(l)) l = [];
    return Array.from({ length: PAGES }, (_, i) => { const p = l[i] || {}; return { s: Array.isArray(p.s) ? p.s.filter((k) => Array.isArray(k) && k.length > 1 && k.every(num)) : [], t: typeof p.t === 'string' ? p.t.slice(0, TEXT) : '' }; });
  }
  function save() { clearTimeout(late); late = 0; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, pages: pages })); } catch (e) {} }
  const soon = () => { clearTimeout(late); late = setTimeout(save, 400); };
  window.addEventListener('pagehide', () => { if (late) save(); });

  const tool = (id, name, on) => `<button type="button" data-act="tem" data-id="book:${id}" title="${esc(name)}" aria-label="${esc(name)}"${on === undefined ? '' : ` aria-pressed="${on}"`}>${ICON[id]}</button>`;
  const html = () => `<aside class="mnb" aria-label="${esc(tr('Carnet'))}"><button type="button" class="mnb-tab" data-act="tem" data-id="book:flip"></button><div class="mnb-page"><nav>${pages.map((_, i) => `<button type="button" data-act="tem" data-id="book:page:${i}" aria-label="${esc(MFMenu.fill(tr('Page {0}'), i + 1))}"></button>`).join('')}</nav><canvas role="img" aria-label="${esc(tr('Dessinez ici'))}"></canvas><div class="mnb-tools">${tool('pen', tr('Crayon'), true)}${tool('rub', tr('Gomme'), false)}${tool('undo', tr('Annuler'))}${tool('blank', tr('Page blanche'))}</div><textarea maxlength="${TEXT}" spellcheck="false" autocomplete="off" placeholder="${esc(tr('Écrivez ici'))}" aria-label="${esc(tr('Vos notes'))}"></textarea></div></aside>`;
  /* The page has just been written: what the player had drawn comes back. */
  function painted(stage) {
    el = stage.querySelector('.mnb'); hand = null; seen = ''; if (!el) return; const c = el.querySelector('canvas'), text = el.querySelector('textarea'); ctx = c.getContext('2d');
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, up);
    text.addEventListener('input', () => { pages[at].t = text.value; soon(); tell(); });
    el.addEventListener('contextmenu', (e) => { e.stopPropagation(); if (e.target !== text) e.preventDefault(); });   // elsewhere on the page, a right click goes back
    show();
  }
  function tell() { [...el.querySelectorAll('nav button')].forEach((b, i) => { b.classList.toggle('is-used', !!(pages[i].s.length || pages[i].t.trim())); b.setAttribute('aria-current', i === at ? 'page' : 'false'); }); el.querySelector('[data-id="book:undo"]').disabled = !past.length; el.querySelector('[data-id="book:blank"]').disabled = !(pages[at].s.length || pages[at].t); }
  function show() {
    if (!el) return; const b = el.querySelector('.mnb-tab'), name = open ? tr('Fermer le carnet') : tr('Ouvrir le carnet'); el.classList.toggle('is-open', open); el.classList.toggle('is-rub', rub); b.innerHTML = open ? ICON.shut : ICON.book; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('aria-expanded', open);
    for (const [id, on] of [['pen', !rub], ['rub', rub]]) el.querySelector(`[data-id="book:${id}"]`).setAttribute('aria-pressed', on); el.querySelector('textarea').value = pages[at].t; tell(); draw();
  }

  /* --- Drawing --- */
  function size() { const c = ctx.canvas, k = Math.min(3, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * k); if (w && c.width !== w) { c.width = w; c.height = Math.round(w * HIGH / WIDE); } return c.width / WIDE; }
  function trace(s) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); if (s.length < 4) ctx.lineTo(s[0] + 0.1, s[1]); for (let i = 2; i < s.length - 2; i += 2) ctx.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2); if (s.length > 3) ctx.lineTo(s[s.length - 2], s[s.length - 1]); ctx.stroke(); }
  function draw() { if (!ctx) return; const k = size(); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, WIDE, HIGH); ctx.strokeStyle = '#33201A'; ctx.lineWidth = INK; ctx.lineCap = ctx.lineJoin = 'round'; for (const s of pages[at].s) trace(s); if (hand && hand.s) trace(hand.s); }
  const spot = (e) => { const b = ctx.canvas.getBoundingClientRect(), on = (v, m) => Math.round(Math.max(0, Math.min(m, v))); return [on((e.clientX - b.left) / b.width * WIDE, WIDE), on((e.clientY - b.top) / b.height * HIGH, HIGH)]; };
  const near = (s, x, y) => { for (let i = 0; i < s.length; i += 2) { const a = s[i], b = s[i + 1], dx = i + 2 < s.length ? s[i + 2] - a : 0, dy = i + 2 < s.length ? s[i + 3] - b : 0, q = dx || dy ? Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy))) : 0; if (Math.hypot(x - a - q * dx, y - b - q * dy) < RUB) return true; } return false; };
  const full = () => pages[at].s.reduce((n, s) => n + s.length / 2, 0) >= MOST, keep = () => { past.push(pages[at].s); if (past.length > 40) past.shift(); };
  function erase(x, y) { const p = pages[at], left = p.s.filter((s) => !near(s, x, y)); if (left.length === p.s.length) return; if (!hand.kept) { keep(); hand.kept = true; } p.s = left; draw(); }
  function down(e) {
    if (hand || !(e.button === 0 || e.button === 5) || !open) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { ctx.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const p = spot(e); hand = { id: e.pointerId, rub: rub || e.button === 5 }; if (hand.rub) erase(p[0], p[1]); else if (full()) hand = null; else { hand.s = p; draw(); }   // button 5: the other end of a pen
  }
  function move(e) {
    if (!hand || hand.id !== e.pointerId) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const v of l.length ? l : [e]) { const p = spot(v); if (hand.rub) erase(p[0], p[1]); else { const s = hand.s, n = s.length; if (n < MOST && Math.hypot(p[0] - s[n - 2], p[1] - s[n - 1]) >= STEP) s.push(p[0], p[1]); } } if (!hand.rub) draw();
  }
  function up(e) { if (!hand || hand.id !== e.pointerId) return; const h = hand; hand = null; if (h.s) { keep(); pages[at].s = pages[at].s.concat([h.s]); } if (h.s || h.kept) save(); draw(); tell(); }

  function undo() { if (!past.length) return; pages[at].s = past.pop(); save(); draw(); tell(); }
  function turn(to) { open = to; hand = null; show(); if (!open && el && el.contains(document.activeElement)) el.querySelector('.mnb-tab').focus({ preventScroll: true }); Sound.quest('open'); }
  function act(cmd, n) {
    if (cmd === 'flip') turn(!open); else if (cmd === 'pen' || cmd === 'rub') { rub = cmd === 'rub'; show(); } else if (cmd === 'undo') undo();
    else if (cmd === 'page') { if (+n !== at && pages[+n]) { at = +n; past = []; hand = null; show(); } }
    else if (cmd === 'blank') { if (pages[at].s.length) { keep(); pages[at].s = []; } pages[at].t = ''; save(); show(); }
  }
  /* Escape: out of the text, then the notebook is closed ; before the game hears it. Ctrl + Z: the last line goes. */
  window.addEventListener('keydown', (e) => {
    if (!el || !el.isConnected || !open || !el.offsetParent) return; const typing = e.target.tagName === 'TEXTAREA';
    if (e.key === 'Escape') { if (typing) e.target.blur(); else turn(false); } else if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') undo(); else return; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  /* The screen left to it: from y, on h pixels. Answers the width it takes. */
  function fit(y, h) { if (!el) return 0; const k = y + ',' + h + ',' + window.innerWidth; if (k !== seen) { seen = k; el.style.setProperty('--top', y + 'px'); el.style.setProperty('--room', h + 'px'); draw(); } return open ? el.offsetWidth : 0; }
  return { html: html, painted: painted, act: act, fit: fit, isOpen: () => open, leave: () => { el = ctx = hand = null; if (late) save(); }, pages: () => pages };
})();
