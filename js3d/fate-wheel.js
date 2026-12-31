/* =====================================================================
 * Myths Fight 3D — fate-wheel.js
 * « La roue des étoiles » (docs/07): where a card of the hand is returned to fate. A pit of stars turning in a
 * golden ring, above the ribbon that says what it does. Drawn on the HUD canvas by js3d/cards3d.js.
 * ===================================================================== */
const FateWheel = (function () {
  const W = 148, H = 172, R = 60, CY = 69;   // its own units: the box, the radius and the middle of the pit
  const TITLE = { toString: () => 'Macondo, ' + MFI18N.faces('title') + ', Georgia, serif' }, BODY = { toString: () => "'Alegreya Sans', 'Segoe UI', " + MFI18N.faces('text') + ', sans-serif' };
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const rnd = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };   // same sky every time
  let sky = null, turn = 0;

  function stars() {   // three arms of a galaxy, drawn once
    if (sky) return sky;
    const N = 360, c = N / 2; sky = document.createElement('canvas'); sky.width = sky.height = N; const g = sky.getContext('2d');
    for (let a = 0; a < 3; a++) for (let i = 0; i < 110; i++) {
      const f = i / 110, q = a * 2.094 + f * 3.9, r = c * (0.1 + f * 0.86), j = (rnd(i + a * 60) - 0.5) * 60 * f;
      g.fillStyle = `rgba(${200 + rnd(i) * 55 | 0},${160 + rnd(i + 7) * 60 | 0},${a === 1 ? 140 : 255},${0.35 + 0.6 * rnd(i + 2)})`;
      g.beginPath(); g.arc(c + Math.cos(q) * r + j, c + Math.sin(q) * r + j * 0.6, 1 + Math.pow(rnd(i + a), 4) * 4.5, 0, 7); g.fill();
    }
    return sky;
  }
  function glow(g, x, y, r, rgb, a) {
    const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${rgb},${a})`); l.addColorStop(1, `rgba(${rgb},0)`);
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  }
  function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, k = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.fill(); }
  function text(g, s, y, font, size, color) {   // shrinks until it fits the ribbon
    g.font = font(size); const w = g.measureText(s).width; if (w > W - 22) g.font = font(size * (W - 22) / w);
    g.fillStyle = color; coinText(g, s, W / 2, y);
  }

  /* box: { x, y, w } on the canvas ; heat: 0..1, a card is over it ; gulp: 0..1, it is taking one ; show: 0..1, opacity. */
  function draw(g, box, dt, heat, gulp, show, label, price) {
    if (!calm.matches) turn += dt * (0.35 + heat * 1.6 + gulp * 3);
    g.save(); g.globalAlpha = show; g.translate(box.x, box.y); g.scale(box.w / W, box.w / W);
    const cx = W / 2;
    glow(g, cx, CY, R * (1.4 + heat * 0.25), '120,80,220', 0.35 + heat * 0.35);
    const pit = g.createRadialGradient(cx, CY, 0, cx, CY, R); for (const [at, c] of [[0, '#05020B'], [0.35, '#1D0D35'], [0.8, '#3A1F63'], [1, '#1A0D2B']]) pit.addColorStop(at, c);
    g.fillStyle = pit; g.beginPath(); g.arc(cx, CY, R, 0, 7); g.fill();
    g.save(); g.clip(); g.globalCompositeOperation = 'lighter';
    for (const [size, speed, alpha] of [[1, 0.8, 0.75], [0.62, 1.5, 0.6]]) { g.save(); g.translate(cx, CY); g.rotate(turn * speed); g.globalAlpha = show * Math.min(1, alpha + heat * 0.4); g.drawImage(stars(), -R * size, -R * size, 2 * R * size, 2 * R * size); g.restore(); }   // the middle turns faster
    glow(g, cx, CY, R * (0.35 + heat * 0.25 + gulp * 0.6), '255,200,120', Math.min(1, 0.25 + heat * 0.5 + gulp * 0.6)); g.restore();
    const gold = g.createLinearGradient(0, CY - R, 0, CY + R); for (const [at, c] of [[0, '#F3D58A'], [0.45, '#B98434'], [0.55, '#E9C370'], [1, '#8A5A20']]) gold.addColorStop(at, c);
    g.beginPath(); g.arc(cx, CY, R, 0, 7); g.strokeStyle = gold; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#2A1420'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#FFE2A0'; for (let i = 0; i < 12; i++) { const q = -turn * 0.5 + i * Math.PI / 6; star(g, cx + Math.cos(q) * R, CY + Math.sin(q) * R, i % 3 ? 3.4 : 7); }
    const m = H - 21; g.beginPath(); for (const [x, y] of [[0, 0], [9, -21], [W - 9, -21], [W, 0], [W - 9, 21], [9, 21]]) g.lineTo(x, m + y); g.closePath();
    g.fillStyle = 'rgba(24,12,32,0.93)'; g.fill(); g.strokeStyle = heat > 0.5 ? '#FFD98A' : '#C99A4B'; g.lineWidth = 1.2; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    text(g, label, m - 1, (n) => `${n}px ${TITLE}`, 17, heat > 0.5 ? '#FFE9B8' : '#FFF3DC'); text(g, price, m + 16, (n) => `800 ${n}px ${BODY}`, 14, '#FFD54A');
    g.restore();
  }
  return { draw: draw, ratio: H / W, middle: (box) => ({ x: box.x + box.w / 2, y: box.y + CY * box.w / W }), calm: () => calm.matches };
})();
