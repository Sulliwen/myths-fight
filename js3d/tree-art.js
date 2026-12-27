/* =====================================================================
 * Myths Fight 3D — tree-art.js
 * Drawings of the skill tree (docs/24): the medal of a skill, as SVG around its painted icon (assets/ui/icons/skills/), and the tree of each sky, painted on a canvas. No rule here: js/skills.js, js3d/lineage-ui.js.
 * ===================================================================== */
const TreeArt = (function () {
  const TIER = [0, 1, 1, 2, 2, 3, 3, 4];
  /* One species per sky. bark: dark, mid, light ; leaf: colours ; size: length and width of a leaf ; fruit ; ground. */
  const SKIES = {
    olympe: { nom: () => tr("L'olivier d'Athéna"), bark: ['#2B211C', '#6E5A48', '#B59C7C'], leaf: ['#4C6B45', '#6F8F5A', '#9DB785', '#CBD9B2'], size: [15, 4.2], fruit: '#3A2348', ground: ['#5A5348', '#1C1A24'] },
    asgard: { nom: () => tr('Yggdrasil'), bark: ['#171B24', '#46505E', '#93A5B5'], leaf: ['#1F5A5C', '#2F8472', '#52BC96', '#B4F3D6'], size: [14, 5.5], fruit: '', ground: ['#B9C9DA', '#1B2638'] },
    khemet: { nom: () => tr("L'arbre ished"), bark: ['#2E1A10', '#85552F', '#D09A5C'], leaf: ['#2C5A2E', '#4C8238', '#8BAC3C', '#DCC552'], size: [16, 8], fruit: '#F2B32E', ground: ['#A9793F', '#1B1712'] },
    svarga: { nom: () => tr('Kalpavriksha'), bark: ['#3A1C14', '#9A5A2E', '#F0BC68'], leaf: ['#A83E62', '#DE7396', '#F6B6C8', '#FFE1A0'], size: [12, 8.5], fruit: '#FFD45E', ground: ['#5E6A30', '#241518'] },
  };
  // same metals as the card frames of the game (js3d/card-face.js)
  const METALS = { 1: ['#8D7A5C', '#DCCDB0', '#FFFAF0', '#40302F'], 2: ['#6B3714', '#C98A4B', '#FFD9A8', '#5A1A16'], 3: ['#46658C', '#A9C6E6', '#FFFFFF', '#17284F'], 4: ['#8A5208', '#F2C14E', '#FFF6C8', '#4D1230'], 0: ['#3B343E', '#6B626D', '#958B96', '#241C28'] };
  const around = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i)).join('');
  /* A medal: crowned with rays when owned, plain disc otherwise. */
  function medal(icon, rank, state) {
    const t = state === 'shut' ? 0 : TIER[rank], m = METALS[t], k = state === 'own', big = rank === 7;
    return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle class="halo" r="47"/>${k ? around(big ? 16 : 12, a => `<path transform="rotate(${a})" d="M-6-40L0-${big ? 56 : 52}L6-40Z" fill="url(#mfl-m${t})" stroke="#1C1018"/>`) : ''}
    <circle r="44" fill="#1C1018"/><circle r="42" fill="url(#mfl-m${t})"/><circle r="33" fill="#1C1018"/><circle r="31.500" fill="${k ? '#2B1626' : m[3]}"/>${k ? '<circle r="31.500" fill="url(#mfl-lit)" opacity=".5"/>' : ''}
    <image class="art" href="assets/ui/icons/skills/${icon}.webp" x="-31" y="-35" width="62" height="62"${state === 'shut' ? ' opacity=".55" style="filter:grayscale(1)"' : ''}/>
    <path d="M-15 32H15L20 40L15 48H-15L-20 40Z" fill="#1C1018" stroke="${m[1]}" stroke-width="2"/><text y="45" text-anchor="middle" font-family="Alegreya Sans,sans-serif" font-weight="800" font-size="14" fill="#fff">${CardFace.NUMERALS[rank]}</text><circle class="pick" r="49"/></svg>`;
  }
  const grad = (id, a, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${a.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const DEFS = Object.entries(METALS).map(([k, m]) => grad('mfl-m' + k, [[0, m[2]], [.2, m[1]], [.42, m[0]], [.62, m[2]], [.78, m[1]], [1, m[0]]], 1, 1)).join('') +
    '<radialGradient id="mfl-lit" cy=".4"><stop offset="0" stop-color="#FF9A4A"/><stop offset="1" stop-color="#FF9A4A" stop-opacity="0"/></radialGradient>';
  const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const curve = (a, b, bend = .5) => { const m = a[1] + (b[1] - a[1]) * bend; return [a, [a[0], m], [b[0], m], b]; };
  const point = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
  const svgPath = ([a, b, c, d]) => `M${a}C${b} ${c} ${d}`;
  /* Paint the tree. limbs: { c: curve, w: [from, to], live } ; tufts: { at, state } ; k: scale of the leaves. */
  function paintTree(g, W, H, sky, limbs, tufts, ground, k) {
    const [dark, mid, light] = sky.bark;
    g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    const twigs = [];
    limbs.forEach((l, i) => { const r = seeded(97 + i * 31); if (l.trunk) return; for (let j = 0; j < 4; j++) { const t = .2 + j * .2 + r() * .1, p = point(l.c, t), side = r() < .5 ? -1 : 1, len = (34 + r() * 46) * k, up = -.35 - r() * .8; const q = [p[0] + side * len, p[1] + up * len]; twigs.push({ c: [p, [p[0] + side * len * .4, p[1] - 2], [q[0] - side * 6, q[1] + 10], q], w: [6 * k, 1.5 * k], live: l.live }); } });
    const strand = (c, w, off, col, wide) => { let o; for (let i = 0; i <= 26; i++) { const t = i / 26, p = point(c, t), s = w[0] + (w[1] - w[0]) * t, q = [p[0] + off * s, p[1]]; if (o) { g.strokeStyle = col; g.lineWidth = Math.max(.7, wide * s); g.beginPath(); g.moveTo(...o); g.lineTo(...q); g.stroke(); } o = q; } };
    // roots first, so that the trunk stands on them
    const [cx, gy] = ground, b = limbs.find(l => l.trunk).w[0];
    for (const [dx, dy, s] of [[-2.500, .1, .36], [2.600, .05, .34], [-1.600, .42, .4], [1.750, .4, .42]]) { const c = [[cx + Math.sign(dx) * b * .16, gy - b * .75], [cx + dx * b * .3, gy - b * .2], [cx + dx * b * .55, gy + dy * b - b * .1], [cx + dx * b, gy + dy * b + b * .12]], w = [b * s * 1.300, 5]; strand(c, w.map(v => v + 5 * k), 0, '#0E090D', 1); strand(c, w, 0, dark, 1); strand(c, w, -.1, mid, .7); strand(c, w, -.28, light, .1); }
    const all = [...twigs, ...limbs];
    for (const l of all) strand(l.c, l.w.map(v => v + 5 * k), 0, '#0E090D', 1);
    for (const l of all) strand(l.c, l.w, 0, dark, 1);
    for (const l of all) strand(l.c, l.w, -.08, mid, .72);
    // bark: long grooves and a lit side
    limbs.forEach((l, i) => { const r = seeded(7 + i * 13); for (let j = 0; j < 7; j++) { g.globalAlpha = j % 2 ? 1 : .5; strand(l.c, l.w, -.36 + j * .12 + r() * .05, j % 2 ? dark : light, .035 + r() * .03); } g.globalAlpha = .8; strand(l.c, l.w, -.35, light, .09); g.globalAlpha = 1; });
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(cx, gy + b * .66, b * .66, b * .34, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';   // the foot of the trunk goes into the ground
    // leaves: a full tuft where a skill is taken, buds where one can be
    const leaf = (x, y, a, s, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, sky.size[0] * .5 * s, sky.size[1] * .5 * s, 0, 0, 7); g.fill(); g.restore(); };
    const tuft = ([x, y], n, rx, ry, r) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()), px = x + Math.cos(a) * q * rx, py = y + Math.sin(a) * q * ry, up = (y - py) / ry * .5 + .5, sh = Math.min(3, Math.max(0, Math.floor(i / n * 2.200 + up * 1.900 - .4 + r() * .8 - .4))); leaf(px, py, a + r() * 1.600 - .8, (1.050 + r() * .7) * k, sky.leaf[sh]); if (sky.fruit && i % 23 === 11) { g.fillStyle = '#0E090D'; g.beginPath(); g.arc(px, py, 5.200 * k, 0, 7); g.fill(); g.fillStyle = sky.fruit; g.beginPath(); g.arc(px, py, 4.200 * k, 0, 7); g.fill(); g.fillStyle = '#fff9'; g.beginPath(); g.arc(px - 1.300 * k, py - 1.400 * k, 1.200 * k, 0, 7); g.fill(); } } };
    twigs.forEach((t, i) => { const r = seeded(301 + i * 17); if (t.live) tuft(t.c[3], 46, 34 * k, 23 * k, r); else for (let j = 0; j < 13; j++) leaf(t.c[3][0] + (r() - .5) * 38 * k, t.c[3][1] + (r() - .5) * 26 * k, r() * 6, .85 * k, sky.leaf[j % 5 ? 0 : 1]); });
    tufts.forEach((t, i) => { const r = seeded(701 + i * 29); if (t.state === 'own') tuft(t.at, 210, 92 * k, 60 * k, r); else if (t.state === 'open') tuft(t.at, 34, 58 * k, 44 * k, r); });
  }
  /* The metals of the medals, once for the whole page. */
  function init() { if (document.getElementById('mfl-defs')) return; const d = document.createElement('div'); d.innerHTML = `<svg id="mfl-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>`; document.body.appendChild(d.firstChild); }
  return { SKIES, medal, curve, svgPath, paintTree, init };
})();
