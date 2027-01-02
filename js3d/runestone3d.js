/* =====================================================================
 * Myths Fight 3D — runestone3d.js
 * « La pierre qui parle », the second lesson of Uppsala against Odin (docs/20 « L'hôte aveugle »): a bare stone on the plain of Fyri, the chisel and the brush under the hand of the player, then a word with one false rune. Words and buttons too.
 * Rules: LESSON_RULES.pierre (js/lessons-odin.js) ; numbers: LESSONS.pierre (js/data.js) ; page and gestures: js3d/uppsala3d.js, which calls StoneLesson(kit, plain) once. plain: the scene of the raven (js3d/raven3d.js), lent: the same dawn, the same bird.
 * What is cut is painted on one picture, laid on the flat face of the stone (hote.glb, pierre_nue: z = 0.16).
 * ===================================================================== */
const StoneLesson = function (kit, plain) {
  const { esc, fill, line, V3, cl, pips } = kit, K = LESSONS.pierre, IDS = ['pierre'], has = (id) => IDS.includes(id), PI = Math.PI;

  const NAME = { pierre: () => tr('La pierre qui parle') };
  const INTRO = { pierre: () => tr('Un pendu sait beaucoup de choses. Odin le fait parler avec des runes, et il ne me l\'a pas caché : j\'étais dans ses bottes. Gravez son nom, peignez-le, puis lisez. Une seule rune de travers, et le mort raconte n\'importe quoi.') };
  const BRINGS = { pierre: () => tr('À chaque question d\'Odin, un mort vous aidera : une mauvaise réponse sera barrée.') };
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = { pierre: () => tr('Dans la saga d\'Egill, un garçon grave des runes sur un os de baleine, pour se faire aimer d\'une jeune fille. Il se trompe, et elle tombe malade. Egill lit les runes, les gratte, les brûle, puis en grave de bonnes, et elle guérit. Celui qui ne sait pas lire les runes, dit-il, ne doit pas en graver.') };
  Archives.keep('asgard', SHEET);
  const ICON = { pierre: line('M5 22V9c0-5 4-7 7-7s7 2 7 7v13M10 8v10M10 8l4 2.500v7.500'), ciseau: line('M4 20l3-1 8-8-2-2-8 8zM13 9l3-3 2 2-3 3M15 3l6 6', 2), pinceau: line('M4 20c0-4 2-5 4-5s2 3 0 4-4 1-4 1zM9 15L20 4', 2.2) };
  const MEANS = { odin: () => tr('Odin'), runes: () => tr('les runes'), pierre: () => tr('la pierre'), dressa: () => tr('il dressa'), dieu: () => tr('le dieu'), thor: () => tr('Thor') }, LETTER = { R: 'ʀ' }, latin = (w) => w.split('').map((c) => LETTER[c] || c).join('');
  const WAYS = () => [['mouse', tr('Posez la souris sur le point clair, bouton enfoncé, et suivez le trait.')], ['keys', tr('Ou Espace : un coup de ciseau à la fois.')], ['finger', tr('Posez le doigt sur le point clair, et suivez le trait.')]];

  function answer(L) {
    const k = L.word ? L.word.k : '';
    if (L.part === 'cut') return k === 'slip' ? tr('Le ciseau a glissé ! Reprenez au point clair, sans quitter le trait.') : k === 'line' ? tr('Joli. Au trait suivant.') : tr('« Uþin » : c\'est son nom, comme on l\'écrivait ici. Suivez les traits de craie avec le ciseau.');
    if (L.part === 'paint') return tr('Maintenant, le rouge. Passez le pinceau dans chaque trait, sans en oublier. Un mort a la vue basse.');
    if (L.part === 'mend') return k === 'slip' ? tr('Doucement. C\'est le mort qui paie vos fautes.') : tr('C\'était elle ! Je gratte. Gravez la bonne à sa place.');
    return k === 'sound' ? fill(tr('Non, celle-ci dit bien « {0} ». Comparez les branches une par une.'), LETTER[L.word.of] || L.word.of) : k === 'again' ? tr('Le mort s\'est mis à chanter. On efface, et on recommence, avec une autre faute.') : fill(tr('La pierre devrait dire « {0} », {1}. Une rune est fausse. Touchez-la.'), latin(L.good), MEANS[L.key]());
  }
  /* A rune as a small drawing, for the table of the panel. */
  const glyph = (c) => `<svg viewBox="-0.12 -0.1 ${RUNES[c].w + 0.24} 1.2" aria-hidden="true">${RUNES[c].d.map((d) => `<polyline points="${d.map(([x, y]) => x + ',' + (1 - y)).join(' ')}"/>`).join('')}</svg>`;
  const TABLE = ['u', 'þ', 'r', 'k', 'n', 'i', 'a', 's', 't', 'l', 'm', 'R'];
  function board(L) {
    const head = pips(L.r, K.read.length); if (L.part === 'read') return head + `<ul class="mtr-runes">${TABLE.map((c) => `<li>${glyph(c)}<b>${esc(LETTER[c] || c)}</b></li>`).join('')}</ul>`;
    return head + (L.part === 'cut' && !L.blows ? kit.ways(WAYS()) : '') + `<div class="mtp-tools">${L.part === 'paint' ? kit.tap('strike', 'pinceau', tr('Peindre un trait')) : kit.tap('strike', 'ciseau', tr('Un coup de ciseau'))}</div>`;
  }
  const spots = (L) => (L.part === 'read' ? L.cells.map((_, i) => `<button type="button" data-tap="rune:${i}" data-spot="rune:${i}" class="mtu-touch is-rune" aria-label="${esc(fill(tr('Rune {0}'), i + 1))}"></button>`).join('') : ''), sig = (L) => [L.r, L.part, L.part === 'read' ? L.word2 : '', !L.blows].join();
  function heard(L, what, done) { if (what === 'rune') { if (done === 'wrong') Sound.error(); else Sound.quest('casse'); } else if (what === 'strike' && L.part === 'paint' && done === 'dab') Sound.quest('pinceau'); }
  function said(k) { if (k === 'slip') { Sound.error(); } else if (k === 'line') Sound.quest('patte'); else if (k === 'cut' || k === 'red' || k === 'mended') Sound.quest('give'); else if (k === 'again') Sound.error(); }

  /* --- The stone --- */
  const AT = [2.6, 7.4], FOOT = 0.70, FACE = 0.163, PX = 900, WIDE = 1.84, TALL = 0.78, LOW = 0.15, LEAN = -2.25; let S = null, ready = false, stone = null, art = null, ctx = null, tex = null, chisel = null, mallet = null, brush = null, drawn = '', blow = 9, blows = 0, wet = 0, t = 0;
  function build(files) {
    S = plain.scene(); stone = new THREE.Group(); stone.position.set(AT[0], 0, AT[1]); stone.add(Temple3D.take(files.hote, 'pierre_nue')); S.add(stone); stone.visible = false;
    const c = document.createElement('canvas'); c.width = Math.round(WIDE * PX); c.height = Math.round(TALL * PX); ctx = c.getContext('2d'); tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; art = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false })); art.position.set(0, FOOT - LOW + TALL / 2, FACE); art.receiveShadow = true; art.renderOrder = 2; stone.add(art);
    stone.add(granite()); const tool = (lib, name, s) => { const g = new THREE.Group(), o = Temple3D.take(lib, name); o.scale.setScalar(s); g.add(o); g.visible = false; stone.add(g); return g; }; chisel = tool(files.hote, 'ciseau', 1.0); brush = tool(files.hote, 'pinceau', 0.8); mallet = tool(files.up, 'maillet', 0.42); ready = true;
  }
  /* The grain of the stone: specks on its whole face, laid once under the runes. */
  function granite() {
    const c = document.createElement('canvas'), W = c.width = 860, H = c.height = 780, g = c.getContext('2d'), P = [[-0.98, 0], [0.98, 0], [1.02, 0.35], [1, 1], [0.88, 1.42], [0.58, 1.72], [0.14, 1.83], [-0.36, 1.75], [-0.77, 1.48], [-0.98, 1], [-1.02, 0.4]]; let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647); g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x / 2.15 + 0.5) * W, H - y / 1.95 * H)); g.clip(); g.fillStyle = 'rgba(206,209,202,.38)'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 110, d = g.createRadialGradient(x, y, 0, x, y, r), a = (0.04 + 0.08 * rnd()).toFixed(3), q = i % 3 ? '214,216,208' : '60,66,64'; d.addColorStop(0, `rgba(${q},${a})`); d.addColorStop(1, `rgba(${q},0)`); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 9000; i++) { const k = rnd(); g.fillStyle = k < 0.45 ? 'rgba(40,44,44,.30)' : k < 0.85 ? 'rgba(236,236,226,.30)' : 'rgba(168,120,100,.28)'; const r = 0.6 + 2.1 * rnd() * rnd(); g.beginPath(); g.ellipse(rnd() * W, rnd() * H, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 7; i++) { let x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += (rnd() - 0.35) * 34, y += (rnd() - 0.5) * 30); g.lineWidth = 1; g.strokeStyle = 'rgba(44,48,46,.35)'; g.stroke(); }
    const q = new THREE.CanvasTexture(c); q.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.95), new THREE.MeshLambertMaterial({ map: q, transparent: true, depthWrite: false })); m.position.set(0, 0.975, FACE - 0.001); m.receiveShadow = true; m.renderOrder = 1; return m;
  }
  /* The picture: chalk where the chisel has still to go, a groove lit from the upper left, and red in it. */
  function paint(L) {
    const g = ctx, W = g.canvas.width, H = g.canvas.height, X = (x) => W / 2 + x * PX, Y = (y) => H - (y + LOW) * PX, w = 26; g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    const trace = (c, a, b, dx, dy) => { g.beginPath(); let n = 0; for (let s = a; ; s = Math.min(b, s + 0.02)) { const p = runeAt(c, s), j = Math.sin(s * 210 + c.of * 7 + c.len * 90) * 1.3; g[n++ ? 'lineTo' : 'moveTo'](X(p[0]) + (dx || 0) + j, Y(p[1]) + (dy || 0) + j * 0.6); if (s >= b) break; } };
    for (const [i, c] of L.cuts.entries()) {
      if (c.k < c.len) { const on = (L.part === 'cut' || L.part === 'mend') && i === L.i; g.setLineDash([4, 19]); trace(c, c.k, c.len); g.lineWidth = on ? 11 : 7; g.strokeStyle = on ? 'rgba(255,250,232,.95)' : 'rgba(255,250,232,.5)'; g.stroke(); g.setLineDash([]); }
      if (c.k <= 0) continue; trace(c, 0, c.k, 4, 5); g.lineWidth = w; g.strokeStyle = 'rgba(240,240,228,.75)'; g.stroke(); trace(c, 0, c.k); g.lineWidth = w; g.strokeStyle = '#4a4c49'; g.stroke(); trace(c, 0, c.k, -3, -4); g.lineWidth = w * 0.55; g.strokeStyle = '#232523'; g.stroke();
      if (c.red === true) { trace(c, 0, c.k); g.lineWidth = w * 0.86; g.strokeStyle = '#9c2b1a'; g.stroke(); trace(c, 0, c.k, 2, 3); g.lineWidth = w * 0.34; g.strokeStyle = '#c8472c'; g.stroke(); }
      else if (c.red.length) { const n = Math.round(c.len / K.drop); for (let k = 0; k < n; k++) if (c.red[k] && c.red[k + 1]) { trace(c, k / n * c.len, (k + 1) / n * c.len); g.lineWidth = w * 0.86; g.strokeStyle = '#9c2b1a'; g.stroke(); } for (let k = 0; k <= n; k++) if (c.red[k]) { const p = runeAt(c, k / n * c.len); g.fillStyle = k % 3 ? '#9c2b1a' : '#b13a22'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), w * (0.46 + 0.08 * Math.sin(k * 5)), 0, 7); g.fill(); } }
    }
    if ((L.part === 'cut' || L.part === 'mend') && !L.done && L.cuts[L.i]) { const c = L.cuts[L.i], p = runeAt(c, c.k), q = runeAt(c, Math.min(c.len, c.k + 0.09)), a = Math.atan2(Y(q[1]) - Y(p[1]), X(q[0]) - X(p[0])); g.fillStyle = '#fff6da'; g.strokeStyle = '#a8341f'; g.lineWidth = 6; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 20, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(X(p[0]), Y(p[1])); g.rotate(a); g.fillStyle = '#a8341f'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-6, -9); g.lineTo(-6, 9); g.fill(); g.restore(); }
    tex.needsUpdate = true;
  }
  const spot = (x, y) => [AT[0] + x, FOOT + y, AT[1] + FACE];
  function act3d(dt, L) {
    if (!ready) return; t += dt; stone.visible = true; plain.act3d(dt, null, { at: [AT[0] - 0.42, 1.86, AT[1]], yaw: 0.25, low: 0.8, sun: [-7, 9, 8], eye: AT }); const live = !!L && !L.done, cutting = live && (L.part === 'cut' || L.part === 'mend'), painting = live && L.part === 'paint'; if (!L) { if (drawn !== 'none') { ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); tex.needsUpdate = true; drawn = 'none'; } }
    else { const now = [L.word2, L.part, L.i, !!L.done, L.cuts.map((c) => c.k.toFixed(3) + (c.red === true ? 'r' : c.red.filter(Boolean).length)).join()].join('|'); if (now !== drawn) { drawn = now; paint(L); } }
    if (!live) blows = 0; else if (L.blows !== blows) { blows = L.blows; blow = 0; Sound.beat('taille2', 0, { rate: 0.94 + 0.12 * Math.random(), pan: Math.max(-0.4, Math.min(0.4, L.tool[0] * 0.5)) }); plain.burst(spot(L.tool[0], L.tool[1]), 7, '#dcdcd0', 0.5, false, 0.020); } if (live && (L.wet || 0) !== wet) { if (Math.floor(L.wet / 7) !== Math.floor(wet / 7)) Sound.quest('pinceau'); wet = L.wet || 0; } blow += dt;
    chisel.visible = mallet.visible = cutting; brush.visible = painting; const p = live ? L.tool : [0, 0], hit = blow < 0.05 ? 1 - blow / 0.05 : cl((blow - 0.05) / 0.16);   // hit: 0, the mallet is on the chisel
    if (cutting) { chisel.position.set(p[0], FOOT - 0 + p[1], FACE - 0.006 + 0.004 * hit); chisel.rotation.set(0.85, 0, LEAN, 'ZXY'); chisel.updateMatrixWorld(true); const head = V3(0, 0.22, 0).applyMatrix4(chisel.matrix); mallet.position.copy(head); mallet.rotation.set(0.85, 0, LEAN, 'ZXY'); mallet.rotateZ(PI / 2 + 0.1); mallet.rotateY(PI / 2); mallet.rotateX(0.85 * hit); mallet.translateY(-0.21); mallet.translateZ(0.07 + 0.07 * hit); }
    if (painting) { const on = !!L.pen; brush.position.set(p[0], FOOT + p[1], FACE + (on ? 0 : 0.05)); brush.rotation.set(0.9, 0, -2.1 + 0.12 * Math.sin(t * 9) * (on ? 1 : 0), 'ZXY'); }
  }
  /* The eye: in front of the stone, as near as the word allows. */
  function shoot(dt, L, cam, Q) {
    const up = Q.w < Q.h * 0.95, word = L && L.cells ? L.cells[L.cells.length - 1][1] - L.cells[0][0] : 1, w = L ? word + (up ? 0.3 : 0.6) : 2.7, h = L ? 0.95 : 2.35, k = Math.tan(21 * PI / 180), d = Math.max(h / 2 / (k * Q.h / Q.H), w / 2 / (k * Q.w / Q.H)), y = L ? FOOT + 0.24 : 1.02; cam.fov = 42; cam.aspect = Q.W / Q.H; cam.setViewOffset(Q.W, Q.H, -(Q.x + Q.w / 2 - Q.W / 2), -(Q.y + Q.h / 2 - Q.H / 2), Q.W, Q.H);
    const want = [AT[0], y, AT[1] + FACE, AT[0] + 0.12 * d, y + 0.10 * d, AT[1] + FACE + d]; shoot.v = shoot.v && dt < 9 ? shoot.v.map((v, i) => v + (want[i] - v) * (1 - Math.exp(-dt * 4))) : want; const v = shoot.v; cam.position.set(v[3], v[4], v[5]); cam.lookAt(v[0], v[1], v[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  /* Where the hand is on the face of the stone, from a point of the window. */
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(AT[1] + FACE)), hit3 = new THREE.Vector3(); function pen(cam, mx, my) { ray.setFromCamera({ x: mx / window.innerWidth * 2 - 1, y: 1 - my / window.innerHeight * 2 }, cam); return ray.ray.intersectPlane(plane, hit3) ? (hit3.x - AT[0]).toFixed(3) + ':' + (hit3.y - FOOT).toFixed(3) : ''; }
  const where = { rune: (i) => { const L = kit.L(), c = L && L.cells && L.cells[+i]; return c ? spot((c[0] + c[1]) / 2, K.high / 2) : [0, -50, 0]; } }, box = new THREE.Vector3();
  function fit(b, w, i, cam, W, H) { if (w !== 'rune') return; const L = kit.L(), c = L && L.cells && L.cells[+i]; if (!c) return; const at = (x, y) => { box.set(...spot(x, y)).project(cam); return [box.x * W / 2, box.y * H / 2]; }, a = at(c[0] - K.gap / 2, -0.07), z = at(c[1] + K.gap / 2, K.high + 0.07); b.style.width = (z[0] - a[0]).toFixed(1) + 'px'; b.style.height = (z[1] - a[1]).toFixed(1) + 'px'; }
  const SPOT = { pierre: { c: [3.7, 0.9, 1.3], w: 3, h: 2, from: [0, 0.4, 1], stand: [1.7, -1.7], seer: [0.5, 2.1], label: [3.7, 1.0, 1.4], own: true } };
  const leave = () => { if (stone) stone.visible = false; shoot.v = null; };
  return { IDS, has, NAME, INTRO, BRINGS, SHEET, FAULT: {}, ICON, SPOT, WAYS, answer, spots, board, sig, heard, said, build, where, fit, act3d, gauges: () => {}, shoot, pen, leave, ready: () => ready, scene: () => S };
};
