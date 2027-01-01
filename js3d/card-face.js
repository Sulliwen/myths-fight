/* =====================================================================
 * Myths Fight 3D — card-face.js
 * The look of a card (docs/07 « Cadre des cartes »): metal, dark enamel, thin line and scrolls, richer at each tier.
 * One drawing for every screen:
 *   - canvas: draw() paints a whole card (hand and ground, js3d/cards3d.js);
 *   - HTML: a style sheet made here gives each class of KINDS its colours (--enamel, --metal, --frame) and the picture of its frame (--card-frame), and each
 *     faction (of-olympe…) its background (--sky, --foot, and --card-foot over the picture) ; used by decks.css, hud.css and codex.css.
 * Units: a card is 256 × 384, whatever its size on screen.
 * ===================================================================== */
const CardFace = (function () {
  const W = 256, H = 384, INK = '#1C1018';
  const TITLE = { toString: () => 'Macondo, ' + MFI18N.faces('title') + ', Georgia, serif' }, BODY = { toString: () => "'Alegreya Sans', 'Segoe UI', " + MFI18N.faces('text') + ', sans-serif' };
  const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  // The frame tells the tier. lo, mid, hi: the metal ; wall: its own background, when no faction gives it (WALLS) ; deco: how rich the corners are (1 to 4) ; css: class in the HTML screens
  const KINDS = {
    mortel:       { css: 'is-t1', lo: '#8D7A5C', mid: '#DCCDB0', hi: '#FFFAF0', enamel: '#40302F', deco: 1 },
    mythique:     { css: 'is-t2', lo: '#6B3714', mid: '#C98A4B', hi: '#FFD9A8', enamel: '#43200F', deco: 2 },
    mythologique: { css: 'is-t3', lo: '#46658C', mid: '#A9C6E6', hi: '#FFFFFF', enamel: '#17284F', deco: 3 },
    legendaire:   { css: 'is-t4', lo: '#8A5208', mid: '#F2C14E', hi: '#FFF6C8', enamel: '#4D1230', deco: 4 },
    tour:         { css: 'is-tour', lo: '#5D5B66', mid: '#B9B7BE', hi: '#F6F5F9', enamel: '#33323D', deco: 1 },
    pouvoir:      { css: 'is-pouvoir', lo: '#36217A', mid: '#8A6AD6', hi: '#DCCFFF', enamel: '#1F1244', wall: 'pouvoir', deco: 3 },
    artefact:     { css: 'is-artefact', lo: '#1D5548', mid: '#5FA892', hi: '#D6FFF0', enamel: '#0C2F2A', wall: 'artefact', deco: 3 },   // green patina of old bronze
    bienfait:     { css: 'is-boon', lo: '#4B6B14', mid: '#A8C44E', hi: '#F2FFC4', enamel: '#233408', wall: 'bienfait', deco: 2 },   // young leaves
    fleau:        { css: 'is-bane', lo: '#3A0F12', mid: '#8E3B34', hi: '#E9A08E', enamel: '#1E0A0C', wall: 'fleau', deco: 2 },   // iron red with rust
  };
  // The background tells the faction, the same at every tier: the wall, and its foot, in the dark under the name. The picture of a power or an artefact hides its wall.
  const WALLS = { olympe: ['#B5A68A', '#3A352C'], khemet: ['#74A89F', '#1D3531'], asgard: ['#8FA5BB', '#2A343F'], svarga: ['#CF975C', '#452C16'], pouvoir: ['#4A3590', '#1F1244'], artefact: ['#3F7F6F', '#0C2F2A'], bienfait: ['#7C9440', '#233408'], fleau: ['#6E2F2A', '#1E0A0C'] };
  const METAL = (M) => [[0, M.hi], [0.16, M.mid], [0.34, M.lo], [0.5, M.mid], [0.6, M.hi], [0.74, M.mid], [1, M.lo]];
  /* Frame of a card: its tier (ranks 5 and 6 have their own). A tower is of stone at its first tier ; a power, an artefact, a boon and a bane have no rank. */
  function kindOf(card) {
    const r = card.rank || 1;
    if (card.kind === 'influence') return INFLUENCES[card.ref].bane ? 'fleau' : 'bienfait';
    if (!hasRank(card)) return card.kind;
    return r < 3 && isTowerCard(card) ? 'tour' : r === 5 || r === 6 ? 'mythologique' : tierOfRank(r);
  }
  const wallOf = (card) => (hasRank(card) ? BUILDING_DEFS[card.ref].faction : KINDS[kindOf(card)].wall), cssOfSky = (sky) => 'of-' + sky;
  const portrait = (ref, rank) => artFile(`assets/ui/cards/${ref}-${cardPortraits(ref)[rank - 1]}.webp`);

  /* --- Drawing --- */
  function box(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const inset = (g, i, r) => box(g, i, i, W - 2 * i, H - 2 * i, r);
  const metal = (g, M) => { const l = g.createLinearGradient(0, 0, W, H); for (const s of METAL(M)) l.addColorStop(s[0], s[1]); return l; };
  const band = (g, fill, a, ra, b, rb) => { g.beginPath(); inset(g, a, ra); inset(g, b, rb); g.fillStyle = fill; g.fill('evenodd'); };   // between two insets
  function bevel(g, i, r, from, to) {   // light on one side, shade on the other
    const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, from); l.addColorStop(0.5, from + '00'); l.addColorStop(0.5, to + '00'); l.addColorStop(1, to);
    g.strokeStyle = l; g.lineWidth = 1.6; g.beginPath(); inset(g, i, r); g.stroke();
  }
  const CURL = 'M14 3C34 2 50 7 50 17C50 25 39 26 39 18', CURL_FAR = 'M48 4C66 1 80 6 79 15C78 21 70 20 71 15', BRACKET = 'M3 26Q3 3 26 3', LEAF = 'M10 10C24 9 34 18 40 40C18 34 9 24 10 10Z';
  const twice = (d) => { const p = new Path2D(d), q = new Path2D(p); q.addPath(p, new DOMMatrix([0, 1, 1, 0, 0, 0])); return q; };   // with its mirror across the diagonal
  function engrave(g, M, p, w) { g.lineCap = g.lineJoin = 'round'; for (const [c, k] of [[INK, w + 3], [M.mid, w], [M.hi, w * 0.35]]) { g.strokeStyle = c; g.lineWidth = k; g.stroke(p); } }
  function stud(g, M, x, y, r) {
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
    const l = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r); l.addColorStop(0, '#FFFFFF'); l.addColorStop(0.35, M.hi); l.addColorStop(1, M.lo); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function lozenge(g, M, y, w, h) {
    const p = new Path2D(`M${W / 2 - w} ${y}L${W / 2} ${y - h}L${W / 2 + w} ${y}L${W / 2} ${y + h}Z`);
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = INK; g.stroke(p); g.fillStyle = metal(g, M); g.fill(p); g.lineWidth = 1.4; g.strokeStyle = M.hi; g.stroke(p);
  }
  function corner(g, M, low) {
    if (low) g.scale(0.62, 0.62);   // smaller at the bottom, clear of the name
    if (M.deco > 3 && !low) { const p = new Path2D(LEAF); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = INK; g.stroke(p); g.fillStyle = M.mid; g.fill(p); g.lineWidth = 1.2; g.strokeStyle = M.hi; g.stroke(p); g.stroke(new Path2D('M12 12L34 34')); }
    if (M.deco > 2) engrave(g, M, twice(CURL_FAR), 3);
    engrave(g, M, M.deco > 1 ? twice(CURL) : new Path2D(BRACKET), 4);
    if (M.deco > 1) stud(g, M, 9, 9, M.deco > 2 ? 6.5 : 5);
  }
  function canvas(k) { const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.imageSmoothingQuality = 'high'; return [c, g]; }
  /* Behind the picture: one plain colour, matt and uneven like a painted wall, without gradient or glow. Always the same drawing: the grain comes from a fixed sequence. */
  const backs = {};
  let grains = null;
  function grain() {   // light and dark patches around a middle grey, from broad to fine
    if (grains) return grains;
    const [c, g] = canvas(2); g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    let n = 7; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
    for (const [w, h, turn, a] of [[6, 8, 0.5, 0.34], [13, 17, -0.4, 0.3], [31, 37, 0.9, 0.22], [71, 83, -0.8, 0.16], [170, 190, 0.3, 0.12], [400, 400, 0, 0.1]]) {
      const t = document.createElement('canvas'); t.width = w; t.height = h; const q = t.getContext('2d'), d = q.createImageData(w, h);
      for (let i = 0; i < d.data.length; i += 4) { const v = 255 * rnd(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      q.putImageData(d, 0, 0); g.save(); g.globalAlpha = a; g.translate(W / 2, H / 2); g.rotate(turn); g.drawImage(t, -H * 0.7, -H * 0.7, H * 1.4, H * 1.4); g.restore();
    }
    return (grains = c);
  }
  function backdrop(wall) {
    if (backs[wall]) return backs[wall];
    const [c, g] = canvas(2); g.fillStyle = WALLS[wall][0]; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'soft-light'; g.drawImage(grain(), 0, 0, W, H);
    return (backs[wall] = c);
  }
  /* The frame alone, see-through in the middle. */
  const frames = {};
  function frame(kind) {
    if (frames[kind]) return frames[kind];
    const M = KINDS[kind], [c, g] = canvas(2);
    band(g, INK, 0, 18, 10, 10); band(g, metal(g, M), 3, 16, 10, 10); bevel(g, 3.8, 16, '#FFFFFF', INK); bevel(g, 9.2, 10, INK, '#FFFFFF');
    band(g, M.enamel, 10, 10, 20, 4); g.lineWidth = 2; g.strokeStyle = metal(g, M); g.beginPath(); inset(g, 19, 4); g.stroke();
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(sx > 0 ? 10 : W - 10, sy > 0 ? 10 : H - 10); g.scale(sx, sy); corner(g, M, sy < 0); g.restore(); }
    if (M.deco > 2) lozenge(g, M, 14, M.deco > 3 ? 20 : 12, M.deco > 3 ? 9 : 7);
    if (M.deco > 3) lozenge(g, M, H - 14, 20, 9);
    return (frames[kind] = c);
  }
  function fit(g, text, max, size, family, weight) { do { g.font = weight + ' ' + size + 'px ' + family; size -= 1; } while (size > 11 && g.measureText(text).width > max); }
  /* Beside the cost: still in sight when the hand is lowered, or when the next card covers the right side. rank: that of the building the card waits for. */
  function hurdle(g, id, rank) {
    const x = 120, y = 48, im = paintImage(id);
    g.fillStyle = '#2A1822'; g.strokeStyle = '#FFF3DC'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.stroke();
    if (im) g.drawImage(im, x - 27, y - 27, 54, 54);
    if (rank > 0 && /^no(Dwelling|Tower)$/.test(id)) { g.font = '400 34px ' + TITLE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#2A1822'; g.strokeText(NUMERALS[rank], x + 25, y + 25); g.fillStyle = '#FFD54A'; g.fillText(NUMERALS[rank], x + 25, y + 25); }
  }
  /* A whole card. o: { kind (its frame), wall (its background, of WALLS), image (or null), cover (the image fills the card), rank, cost, name, label, off (cannot be played: 'gold' = only gold is missing, or the icon of blockedIcon), dear (not enough gold, alone or with another reason: red cost), lit (off, but under the pointer: lighter) } ; k: pixels per unit. */
  function draw(o, k) {
    const M = KINDS[o.kind], im = o.image, [c, g] = canvas(k);
    g.save(); g.beginPath(); inset(g, 5, 14); g.clip();
    g.drawImage(backdrop(o.wall), 0, 0, W, H);
    if (im) {
      const w = o.cover ? W - 40 : W - 64, h = o.cover ? H - 40 : 230, s = Math[o.cover ? 'max' : 'min'](w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
      g.drawImage(im, (W - iw) / 2, o.cover ? 20 + (h - ih) * 0.4 : 292 - ih, iw, ih);
    }
    if (o.off) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(20,14,28,${o.lit ? 0.1 : 0.45})`; g.fillRect(0, 0, W, H); }   // the frame keeps its colour: the tier stays readable
    g.restore();
    const foot = WALLS[o.wall][1], veil = g.createLinearGradient(0, 244, 0, 308); veil.addColorStop(0, foot + '00'); veil.addColorStop(1, foot); g.fillStyle = veil; g.fillRect(20, 244, W - 40, H - 264);   // behind the name
    g.drawImage(frame(o.kind), 0, 0, W, H);
    g.fillStyle = '#FFF3DC'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.shadowColor = '#000000'; g.shadowBlur = 5 * k;
    fit(g, o.name, W - 58, 36, TITLE, 400); g.fillText(o.name, W / 2, 318); fit(g, o.label, W - 58, 23, BODY, 700); g.fillText(o.label, W / 2, 345); g.shadowBlur = 0;
    if (o.rank) {   // left side: the next card of the hand covers the right one
      g.font = '400 60px ' + TITLE; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#2A1822'; g.strokeText(NUMERALS[o.rank], 27, 138); g.fillText(NUMERALS[o.rank], 27, 138);
    }
    for (const [r, fill] of [[37, INK], [34.5, metal(g, M)], [28.5, '#2A1822']]) { g.fillStyle = fill; g.beginPath(); g.arc(45, 45, r, 0, 7); g.fill(); }   // gold cost, top left
    if (o.off && o.off !== 'gold') hurdle(g, o.off, o.rank - 1);
    g.fillStyle = o.dear ? '#FF6A55' : '#FFD54A'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, '' + o.cost, 48, 31, BODY, 800); g.fillText('' + o.cost, 45, 47);
    return c;
  }

  /* --- Colours and frames for the HTML screens --- */
  (function sheet() {
    const wall = (id) => `--sky: url(${backdrop(id).toDataURL('image/jpeg', 0.9)}) center / cover; --foot: ${WALLS[id][1]}; --card-foot: linear-gradient(${WALLS[id][1]}00 ${24400 / 364}%, ${WALLS[id][1]} ${30800 / 364}%) center top / ${100 - 4000 / W}% ${36400 / H}% no-repeat;`;
    const css = Object.keys(KINDS).map((kind) => {
      const M = KINDS[kind];
      return `.${M.css} { --frame: ${M.mid}; --enamel: ${M.enamel}; --metal: linear-gradient(135deg, ${METAL(M).map((s) => s[1] + ' ' + s[0] * 100 + '%')}); --card-frame: url(${frame(kind).toDataURL()}); ${M.wall ? wall(M.wall) : ''} }`;
    });
    for (const id in WALLS) if (FACTIONS[id]) css.push(`.${cssOfSky(id)} { ${wall(id)} }`);
    const el = document.createElement('style'); el.textContent = css.join('\n'); document.head.appendChild(el);
  })();

  /* A card as a button of an HTML screen (Codex, gallery) ; sizes are given by the screen. o: { act, id, css, art, name, rank, on (chosen), style }, or { act, id, back: what it says to a screen reader } for a card face down: it tells nothing of what it hides. */
  const BACK = 'assets/ui/menus/card-dos.jpg', plain = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  function html(o) {
    const head = `<button type="button" data-act="${o.act}" data-id="${o.id}"${o.on === undefined ? '' : ` aria-pressed="${!!o.on}"`}${o.style ? ` style="${o.style}"` : ''}`, img = (src) => `<img src="${src}" alt="" draggable="false" decoding="sync">`;
    if (o.back) return `${head} class="mfd-card is-back" aria-label="${plain(o.back)}">${img(BACK)}</button>`;
    return `${head} class="mfd-card ${o.css}"><span class="mfd-pic">${img(o.art)}${o.rank ? `<i>${NUMERALS[o.rank]}</i>` : ''}</span><b class="is-long">${plain(o.name)}</b>${o.more || ''}</button>`;
  }

  return { RATIO: H / W, KINDS, WALLS, NUMERALS, html, kindOf, wallOf, cssOfSky, cssOf: (card) => KINDS[kindOf(card)].css + (hasRank(card) ? ' ' + cssOfSky(wallOf(card)) : ''), portrait, draw };
})();
