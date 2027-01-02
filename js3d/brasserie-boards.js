/* =====================================================================
 * Myths Fight 3D — brasserie-boards.js
 * The three boards of the brewery (docs/20 « La bière rouge »): the ford of the messengers, the plain and its dikes, the last jar. The eldest draws them with a finger in the dust of the courtyard, and plays them with clay figures and real jars.
 * One entry per lesson: build(L) gives the pieces, once for each layout (key) ; draw(root, L, m, t, calm) moves them, m being how far the last gesture is, from 0 to 1. Positions are in units of BOX ; js3d/brasserie-ui.js scales it.
 * Every piece that can be touched is a button (data-act="tem"). Rules: js/lessons-sekhmet.js. Look: assets/ui/menus/brasserie.css.
 * ===================================================================== */
const BrasserieBoards = (function () {
  const BOX = [900, 560], ART = 'assets/ui/brasserie/', esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const tap = (id, cls, style, inner, label) => `<button type="button" class="${cls}" data-act="tem" data-id="${id}" style="${style}" aria-label="${esc(label)}">${inner}</button>`, at = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const set = (e, k, v) => { if (e && e.dataset[k] !== String(v)) e.dataset[k] = v; }, move = (e, x, y, more) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${more || ''}`; };
  /* The patch of ground that was swept smooth, and what a finger drew in it. */
  const DUST = `<defs><radialGradient id="mbrDust" cx=".5" cy=".5" r=".54"><stop offset="0" stop-color="#B98A58" stop-opacity=".92"/><stop offset=".66" stop-color="#94683F" stop-opacity=".84"/><stop offset="1" stop-color="#6E4A2C" stop-opacity="0"/></radialGradient><linearGradient id="mbrWater" x1="0" x2="1"><stop offset="0" stop-color="#14303F"/><stop offset=".5" stop-color="#235468"/><stop offset="1" stop-color="#14303F"/></linearGradient><linearGradient id="mbrClay" x1="0" x2="1"><stop offset="0" stop-color="#E0A878"/><stop offset=".45" stop-color="#B9744A"/><stop offset="1" stop-color="#6B3A22"/></linearGradient><filter id="mbrHand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter><linearGradient id="mbrFade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".2" stop-color="#fff"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="mbrEdge"><rect x="-60" y="-40" width="1020" height="640" fill="url(#mbrFade)"/></mask></defs><rect x="-60" y="-40" width="1020" height="640" rx="130" fill="url(#mbrDust)"/>`;
  const ground = (inner, fade) => `<svg class="mbr-ground" viewBox="0 0 900 560" width="900" height="560" aria-hidden="true">${DUST}<g${fade ? ' mask="url(#mbrEdge)"' : ''}><g filter="url(#mbrHand)">${inner}</g></g></svg>`, groove = (d, w) => `<path d="${d}" fill="none" stroke="#3E2616" stroke-opacity=".75" stroke-width="${w || 5}" stroke-linecap="round"/><path d="${d}" transform="translate(0 ${(w || 5) * 0.7})" fill="none" stroke="#E2B988" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>`;

  /* --- The ford: four small clay men, a lamp, and a river --- */
  const MAN = (n) => `<svg viewBox="0 0 92 150" width="92" height="150" aria-hidden="true"><ellipse cx="46" cy="143" rx="36" ry="7" fill="#000" fill-opacity=".34"/><path d="M24 62 Q46 50 68 62 L70 96 Q64 120 63 140 L29 140 Q28 120 22 96 Z" fill="url(#mbrClay)"/><path d="M26 14 Q46 0 66 14 Q72 30 69 60 L59 62 Q60 44 58 36 L34 36 Q32 44 33 62 L23 60 Q20 30 26 14 Z" fill="#3A2318"/><path d="M33 26 Q46 20 59 26 Q61 46 46 54 Q31 46 33 26 Z" fill="url(#mbrClay)"/><path d="M37 34h7M48 34h7" stroke="#2A160E" stroke-width="3" stroke-linecap="round"/><path d="M41 45h10" stroke="#5A2E1A" stroke-width="2" stroke-linecap="round"/><path d="M25 74 Q46 86 67 74" fill="none" stroke="#5A2E1A" stroke-width="3"/><circle cx="46" cy="100" r="19" fill="#F1E4C8" stroke="#3A2318" stroke-width="3"/><text x="46" y="110" text-anchor="middle" font-family="'Alegreya Sans', sans-serif" font-weight="800" font-size="29" fill="#3A1A10">${n}</text></svg>`;
  const LAMP = '<svg viewBox="0 0 80 70" width="80" height="70" aria-hidden="true"><ellipse cx="40" cy="62" rx="30" ry="6" fill="#000" fill-opacity=".34"/><path d="M8 42 Q40 54 72 42 Q66 62 40 62 Q14 62 8 42 Z" fill="url(#mbrClay)"/><ellipse cx="40" cy="42" rx="32" ry="8" fill="#4A2A18"/><g class="mbr-flame"><path d="M62 40 Q52 26 62 8 Q72 26 62 40 Z" fill="#FFB43C"/><path d="M62 38 Q57 29 62 19 Q67 29 62 38 Z" fill="#FFF3C4"/></g></svg>';
  const SPOT = [[28, 86], [150, 86], [28, 318], [150, 318]], FAR = 628, place = (i, n, over) => { const p = n === 3 ? [[28, 86], [150, 200], [28, 318]][i] : SPOT[i]; return [over ? FAR + p[0] : p[0], p[1]]; };
  const messagers = {
    key: (L) => L.men.join(),
    build: (L) => ground(`<path d="M322 -30 C296 120 344 250 312 380 C300 460 326 520 318 600 L580 600 C594 500 566 430 588 330 C606 210 562 130 584 -30 Z" fill="url(#mbrWater)"/>${[70, 150, 410, 490].map((y, i) => `<path d="M${352 + i % 2 * 30} ${y} q24 -14 48 0 t48 0 t48 0" fill="none" stroke="#7FB4C2" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`).join('')}`
      + groove('M322 -30 C296 120 344 250 312 380 C300 460 326 520 318 600') + groove('M584 -30 C562 130 606 210 588 330 C566 430 594 500 580 600') + [[346, 262], [396, 286], [450, 264], [504, 288], [556, 266]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${25 - i % 2 * 3}" ry="13" fill="#A68A6A" stroke="#3E2616" stroke-width="3"/>`).join(''), true)
      + `<i class="mbr-halo"></i><i class="mbr-lamp">${LAMP}</i>` + L.men.map((n, i) => tap('pick:' + i, 'mbr-man', at(0, 0, 112, 160), MAN(n), fill(tr('Messager : {0} mesures d\'huile'), n))).join(''),
    draw(root, L, m, t, calm) {
      const go = L.move, k = go ? ease(0.02, 0.98, m) : 0, stop = L.out ? 0.5 : 1, lx = (s) => (s ? 592 : 232), lamp = go ? lx(go.from) + (lx(1 - go.from) - lx(go.from)) * Math.min(k, stop) : L.lost && L.out ? 412 : lx(L.lamp), dark = go ? L.out && k >= 0.5 : L.out || !L.oil && !L.right, last = L.trail || [];
      root.querySelectorAll('.mbr-man').forEach((e, i) => {
        const walks = go && go.men.includes(i), n = L.men.length, a = place(i, n, L.side[i]); let [x, y] = a;
        if (walks) { const b = place(i, n, !go.from), j = go.men.indexOf(i), mid = [394 + (j ? 62 : 0) * (go.from ? -1 : 1), 136], p = Math.min(k, stop); x = p < 0.5 ? a[0] + (mid[0] - a[0]) * p * 2 : mid[0] + (b[0] - mid[0]) * (p * 2 - 1); y = p < 0.5 ? a[1] + (mid[1] - a[1]) * ease(0, 1, p * 2) : mid[1] + (b[1] - mid[1]) * ease(0, 1, p * 2 - 1); if (!calm && k < stop) y -= Math.abs(Math.sin(k * 20 + j)) * 7; }
        else if (L.lost && L.out && last.includes(i)) { x = 394 + last.indexOf(i) * 62; y = 136; }
        const on = L.pick.includes(i); move(e, x - 10, y - (on ? 14 : 0)); set(e, 'on', on ? 1 : 0); e.style.zIndex = Math.round(y / 10) + (walks ? 30 : 2); e.setAttribute('aria-pressed', String(on)); e.setAttribute('aria-disabled', String(!!go || L.side[i] !== L.lamp || L.right || L.lost));
      });
      if (go) L.trail = go.men; const e = root.querySelector('.mbr-lamp'), h = root.querySelector('.mbr-halo'); move(e, lamp, 226); move(h, lamp - 300, -40); set(e, 'out', dark ? 1 : 0); set(h, 'out', dark ? 1 : 0);
    },
  };

  /* --- The plain: fields of dust, red beer in them, and a dike between two neighbours --- */
  const CELL = [194, 212], GAP = 26, cell = (L, i) => { const w = L.R.w, h = L.R.h; return [(900 - w * CELL[0] - (w - 1) * GAP) / 2 + i % w * (CELL[0] + GAP), (560 - h * CELL[1] - (h - 1) * GAP) / 2 + Math.floor(i / w) * (CELL[1] + GAP)]; };
  const palms = (v) => { const n = Math.floor(v), r = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[v - n]; return r === undefined ? '≈' + Math.round(v) : r ? (n || '') + r : String(n); };
  const seam = (L, a, b) => { const p = cell(L, a), q = cell(L, b), flat = q[1] === p[1]; return flat ? { x: p[0] + CELL[0], y: p[1], w: GAP, h: CELL[1], up: true } : { x: p[0], y: p[1] + CELL[1], w: CELL[0], h: GAP, up: false }; };
  const SLUICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 12h17M7 8l-3.500 4L7 16M17 8l3.500 4L17 16" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const plaine = {
    key: (L) => L.R.w + 'x' + L.R.h + ':' + L.walls.join(';'),
    build: (L) => ground(L.h.map((_, i) => { const [x, y] = cell(L, i); return `<rect x="${x}" y="${y}" width="${CELL[0]}" height="${CELL[1]}" rx="12" fill="#5A3A20" fill-opacity=".55"/>` + [0.25, 0.5, 0.75].map((k) => `<path d="M${x + 16} ${y + CELL[1] * k}h${CELL[0] - 32}" stroke="#33200F" stroke-opacity=".4" stroke-width="4"/>`).join(''); }).join(''))
      + L.h.map((_, i) => { const [x, y] = cell(L, i); return tap('field:' + i, 'mbr-field', at(x, y, CELL[0], CELL[1]), '<i class="mbr-beer"></i><b></b><small></small>', fill(tr('Champ {0}'), i + 1)); }).join('')
      + L.walls.map(([a, b]) => { const s = seam(L, a, b); return `<i class="mbr-wall" style="${at(s.x, s.y, s.w, s.h)}"></i>`; }).join('')
      + L.dikes.map(([a, b], i) => { const s = seam(L, a, b), W = s.up ? 96 : 130, H = s.up ? 130 : 96; return tap('dike:' + i, 'mbr-dike' + (s.up ? '' : ' is-flat'), at(s.x + s.w / 2 - W / 2, s.y + s.h / 2 - H / 2, W, H), `<u style="width:${s.w}px;height:${s.h}px"></u><em>${SLUICE}</em>`, fill(tr('Digue entre les champs {0} et {1}'), a + 1, b + 1)); }).join(''),
    draw(root, L, m, t, calm, deep, mark) {
      const k = L.busy ? ease(0.12, 0.9, m) : 1, free = !L.busy && !L.right && !L.lost;
      root.querySelectorAll('.mbr-field').forEach((e, i) => { const v = L.busy && L.from ? L.from[i] + (L.h[i] - L.from[i]) * k : L.h[i], b = e.querySelector('b'), s = L.at < 0 ? '' : palms(L.busy ? Math.round(v) : v), beer = e.querySelector('.mbr-beer'); beer.style.opacity = v ? Math.min(1, 0.42 + v * 0.06).toFixed(2) : 0; beer.style.inset = Math.max(0, 15 - v * 1.5).toFixed(1) + 'px';
        if (b.textContent !== s) b.textContent = s; const u = s && !L.busy ? (v >= 2 ? tr('palmes') : tr('palme')) : '', q = e.querySelector('small'); if (q.textContent !== u) q.textContent = u; set(e, 'good', !L.busy && v === deep ? 1 : 0); set(e, 'mark', mark && mark.field === i ? 1 : 0); e.setAttribute('aria-disabled', String(!free || L.at >= 0)); set(e, 'free', free && L.at < 0 ? 1 : 0); });
      root.querySelectorAll('.mbr-dike').forEach((e, i) => { const on = free && L.at >= 0; e.setAttribute('aria-disabled', String(!on)); e.tabIndex = on ? 0 : -1; set(e, 'free', on ? 1 : 0); set(e, 'open', L.busy && L.open === i ? 1 : 0); set(e, 'mark', mark && mark.dike === i ? 1 : 0); });
    },
  };

  /* --- The last jar: a row of jars, and the lioness at the end of it --- */
  const pitch = (L) => Math.min(136, 700 / Math.min(7, L.all)), spot = (L, i) => { const two = L.all > 7, p = pitch(L), w = p - 10, h = w * 378 / 450; return [192 + i % 7 * p, (two ? 212 + Math.floor(i / 7) * 130 : 312) - h, w, h]; };   // x, y, width, height ; two rows above seven
  const derniere = {
    key: (L) => L.round + ':' + L.all + ':' + L.R.max,
    build: (L) => ground(groove(L.all > 7 ? 'M186 352 H884' : 'M186 322 H884') + (L.all > 7 ? groove('M186 222 H884') : ''))
      + `<i class="mbr-lioness"><img src="assets/ui/cards/pouvoir-sekhmet.jpg" alt="${esc(tr('Sekhmet'))}" draggable="false"></i>` + Array.from({ length: L.all }, (_, i) => { return tap('jar:' + i, 'mbr-jar' + (i ? '' : ' is-last'), at(...spot(L, i)), `<img src="${ART}jarre.webp" alt="" draggable="false"><s></s>`, i ? fill(tr('Jarre {0}'), i + 1) : tr('La dernière jarre')); }).join(''),
    draw(root, L, m, t, calm) {
      const gone = L.hand && L.busy ? L.hand.k : 0, k = ease(0, 1, m), mine = L.turn === 'me' && !L.busy && !L.right && !L.lost;
      root.querySelectorAll('.mbr-jar').forEach((e, i) => { const leaves = i >= L.n && i < L.n + gone, here = i < L.n, can = mine && here && L.n - i <= L.R.max, side = L.hand && L.hand.who === 'her' ? -1 : 1; move(e, leaves ? 30 * k : 0, leaves ? side * 120 * k : 0); e.style.opacity = here ? 1 : leaves ? (1 - k).toFixed(2) : 0; e.style.visibility = here || leaves ? '' : 'hidden'; set(e, 'free', can ? 1 : 0); e.setAttribute('aria-disabled', String(!can)); e.tabIndex = can ? 0 : -1; });
      set(root.querySelector('.mbr-lioness'), 'near', L.n <= 1 ? 1 : 0);
    },
  };
  return { BOX: BOX, messagers: messagers, plaine: plaine, derniere: derniere };
})();
