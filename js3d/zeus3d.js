/* =====================================================================
 * Myths Fight 3D — zeus3d.js
 * The challenge of Zeus as a comedy (docs/20 « Cinq minutes, pas une de plus »): what he and Hera say while the player fights, the bolts that he « sneezes », and the two scenes that end it: he cheats, or his bolt brings someone out of his own Sanctuary: Archimedes in his bathtub, whom Hera asks to dinner, or, in the free version, the visitor of js3d/doc3d.js.
 * Rules: FEAT_RULES.renvoi (js/feats.js) ; numbers: FEATS.renvoi (js/data.js) ; faces: js3d/gods3d.js. Models: assets/models/sources/decor/archimede.py.
 * ===================================================================== */
const Zeus3D = (function () {
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, cl = (v) => Math.max(0, Math.min(1, v)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, part = (t, a, b) => cl((t - a) / (b - a));
  const Z = 'zeus', H = 'hera', A = 'archimede', DIR = 'assets/models/olympe/decor/', get = (f) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + f, ok, undefined, no));
  const mine = () => (world && world.trial && world.feat && world.feat.kind === 'renvoi' && !Trials3D.waits() ? world.feat : null);

  /* --- Words. [who, mood of the face, text]. A challenged god never helps: pride, excuses, and a soup that gets cold. --- */
  const NAME = { zeus: () => tr('Zeus'), hera: () => tr('Héra'), archimede: () => tr('Archimède'), doc: () => Doc3D.name() };
  const film = () => (ALPHA.film && typeof Doc3D !== 'undefined' ? Doc3D : null);   // who plays the last scene: null for Archimedes
  /* Without the Aegis: at which second of the trial, then the lines. */
  const TABLE = [
    [3, [Z, 'rire', () => tr('Cinq minutes ! Vous ne tiendrez jamais cinq minutes !')]],
    [24, [H, 'base', () => tr('Zeus ! C\'est prêt !')], [Z, 'gene', () => tr('J\'arrive, j\'arrive…')]],
    [62, [H, 'gronde', () => tr('Zeus ! La soupe refroidit !')], [Z, 'gene', () => tr('Deux petites minutes !')]],
    [104, [H, 'blasee', () => tr('À qui est-ce que tu parles ?')], [Z, 'ahuri', () => tr('À personne ! À des mortels. C\'est pareil.')]],
    [146, [H, 'gronde', () => tr('Des mortels… ou des mortelles ?')], [Z, 'gene', () => tr('C\'est pour le travail, ma chère !')]],
    [186, [H, 'blasee', () => tr('Tes deux minutes durent depuis deux minutes.')], [Z, 'distrait', () => tr('Deux minutes divines ! C\'est plus long.')]],
    [222, [H, 'ciel', () => tr('Hermès a mangé ton fromage.')], [Z, 'colere', () => tr('MON FROMAGE ? Non ! Je finis d\'abord.')]],
    [252, [H, 'gronde', () => tr('Laisse ces gens et viens manger !')], [Z, 'distrait', () => tr('Je ne peux pas m\'arrêter en plein combat, voyons !')]],
    [274, [H, 'gronde', () => tr('Je compte jusqu\'à trois. UN !')], [Z, 'ahuri', () => tr('J\'ai presque gagné !')]],
    [286, [H, 'gronde', () => tr('DEUX !')], [Z, 'soupcon', () => tr('Bon. Il va falloir que ça finisse.')]],
  ];
  const CHEAT = [
    [0.2, H, 'gronde', () => tr('TROIS ! À TABLE, TOUT DE SUITE !')], [2.4, Z, 'gene', () => tr('Oui, ma chère ! Je… ah… aah…')], [4.6, Z, 'colere', () => tr('ATCHOUM !')],
    [7.4, Z, 'gene', () => tr('Oh, pardon. J\'ai dû attraper froid.')], [10.2, Z, 'ahuri', () => tr('Tiens ? Votre Sanctuaire est par terre ? Déjà ?')],
    [13.2, Z, 'rire', () => tr('Même pas cinq minutes. Je l\'avais bien dit !')], [16.2, H, 'gronde', () => tr('ZEUS !')], [17.4, Z, 'gene', () => tr('J\'ARRIVE !')],
  ], SNEEZE = 4.6, CHEATED = 19.2;
  /* With the Aegis. He never understands that the player holds it (docs/20): no line of his may name it, nor the shield of his daughter. */
  const OPEN = [[Z, 'rire', () => tr('Encore vous ? La dernière fois, vous n\'avez même pas tenu cinq minutes !')], [H, 'blasee', () => tr('Couvre-toi, tu vas prendre froid.')], [Z, 'distrait', () => tr('Je suis un dieu, Héra. Un dieu ne prend pas froid.')]];
  const AWAY = [
    [[H, 'gronde', () => tr('MA SOUPE ! Tu as foudroyé ma soupe !')], [Z, 'gene', () => tr('J\'ai éternué, ma chère ! Je dois être enrhumé.')]],
    [[Z, 'soupcon', () => tr('Enrhumé, moi ? Impossible. Je suis un dieu.')], [Z, 'distrait', () => tr('C\'est le pollen. Perséphone vient de rentrer.')], [H, 'ciel', () => tr('Nous sommes en hiver, Zeus.')]],
    [[Z, 'soupcon', () => tr('Attendez. Trois éclairs, et pas un seul au but…')], [Z, 'soupcon', () => tr('Il y a anguille sous roche. Poséidon ? C\'est toi, l\'anguille ?')], [H, 'blasee', () => tr('Ou alors, tu vises mal.')]],
  ];
  const PASSED = [() => tr('Non. C\'est passé.'), () => tr('Fausse alerte.'), () => tr('Je l\'avais sur le bout du nez…'), () => tr('Rien. Un dieu sait se retenir.')], HIT = [() => tr('Ah ! En plein dedans. Je me sens beaucoup mieux.'), () => tr('À mes souhaits !'), () => tr('Vous voyez ? Je ne suis pas malade, je suis précis.')];
  const EARLY = [() => tr('Pourquoi levez-vous ça ? Je n\'ai encore rien fait.'), () => tr('Vous saluez ? C\'est gentil.')];
  /* The last scene: when, who, how, what. */
  const BATH = [
    [6.9, Z, 'ahuri', () => tr('Mais… qu\'est-ce que c\'est que ça ?')], [9.6, A, '', () => tr('EURÊKA !')], [11.6, A, '', () => tr('Ah. Non. Ce n\'est pas du tout ma salle de bains.')],
    [14.8, Z, 'colere', () => tr('Mortel ! Tu es en plein milieu de MON défi !')], [17.6, A, '', () => tr('On a foudroyé ma tuyauterie ! Je calculais une couronne.')],
    [21.2, H, 'fond', () => tr('Oh, un savant ! Avez-vous mangé, cher monsieur ?')], [24.6, A, '', () => tr('Pas depuis hier, madame. Ça sent bon la soupe.')], [28.0, Z, 'colere', () => tr('Héra ! C\'est MA place, à table !')],
    [30.6, Z, 'distrait', () => tr('Je… ah… aah…')], [32.6, Z, 'colere', () => tr('ATCHOUM !')], [35.0, A, '', () => tr('Tout corps plongé dans son bain reçoit une poussée… vers le haut !')],
    [39.4, H, 'blasee', () => tr('Voilà quelqu\'un qui vient quand on l\'appelle.')], [42.6, Z, 'gene', () => tr('Il reste du fromage, au moins ?')],
  ], BURST = 4.2, STOP = 6.6, OUT = 9.2, WARN = 32.6, JUMP = 33.2, FLY = 35.6, DONE = 45.2;

  /* --- The little window where they speak: a living face, a name, a line --- */
  let el = null, pic = null, who = null, text = null, bars = null, skip = null, queue = [], now = null, news = 0, told = -1, opened = false, clock = 0, seen = { passed: 0, early: 0 };
  function init() {
    el = document.createElement('div'); el.className = 'mft-gods'; el.hidden = true; el.setAttribute('aria-live', 'polite'); el.innerHTML = '<canvas width="128" height="128" aria-hidden="true"></canvas><p><b></b><span></span></p>'; pic = el.firstChild; who = el.querySelector('b'); text = el.querySelector('span');
    bars = document.createElement('div'); bars.className = 'mft-film'; bars.hidden = true; bars.innerHTML = '<i></i><i></i>'; skip = document.createElement('button'); skip.type = 'button'; skip.className = 'mft-skip'; skip.addEventListener('click', () => { if (show) show.t = 1e9; }); bars.appendChild(skip); document.body.appendChild(bars); document.body.appendChild(el);
  }
  const pace = () => ({ zh: 6, ja: 7.5, ko: 8.5 }[MFI18N.getLang()]), long = (s) => Math.max(1.9, 1.1 + s.length / (pace() || 17));   // letters read in a second
  const say = (lines, cut) => { if (cut) { queue = []; now = null; } for (const l of lines) queue.push({ w: l[0], m: l[1], s: l[2]() }); };
  /* On the side of the enemy, below the small map ; beside the sheet of what is selected, when it is open there. */
  function place() {
    const m = document.querySelector('.mfh-map'), s = document.querySelector('.mfh-sheet'), W = window.innerWidth, a = m && m.getBoundingClientRect(), b = s && s.getBoundingClientRect(), under = a && a.width && a.right > W / 2 ? a.bottom + 10 : 112, beside = b && b.width && b.right > W * 0.8 && b.left > W * 0.45 && b.bottom > under ? W - b.left - 8 : 0;
    el.style.setProperty('--under', Math.round(under) + 'px'); el.style.setProperty('--aside', Math.round(beside) + 'px');
  }
  function speak(dt) {
    if (now && (now.left -= dt) <= 0) now = null; if (!now && queue.length) { now = queue.shift(); now.left = long(now.s); now.t = 0; }
    if (el.hidden === !!now) el.hidden = !now; if (!now) return; if (!show) place(); now.t += dt; const s = now.s.replace(/ (?=[!?:;])/g, '\u00a0'); if (text.textContent !== s || el.dataset.who !== now.w) { who.textContent = NAME[now.w](); text.textContent = s; if (el.dataset.who !== now.w) wait = 1; el.dataset.who = now.w; }
  }

  /* --- Their faces, drawn by the renderer of the game in a corner of its canvas, before the battlefield (as js3d/portrait3d.js) --- */
  let faces = null, asked = false, stage = null, eye = null, wait = 0, tub = null;
  function load() {
    if (asked) return; asked = true; Promise.all([get('zeus.glb'), get('hera.glb')]).then(([z, h]) => { faces = { zeus: Gods3D.zeus(z), hera: Gods3D.hera(h) }; for (const k in faces) { const g = faces[k].g; faces[k].show(k === Z ? 'ahuri' : 'base', 0); g.updateMatrixWorld(true); } }).catch(() => { asked = false; });
    if (film()) film().load(); get('archimede.glb').then((f) => { tub = f.scene; tub.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); }).catch((e) => { MFReport.send('modele', 'archimede', String(e && e.message || e)); });
  }
  const VIEW = { zeus: { y: 0.05, d: 5.2, look: -0.15 }, hera: { y: 0, d: 5.4, look: -0.2 } };
  function portrait(dt) {
    if (!now || el.hidden || !pic.clientWidth) return; wait += dt; if (wait < 1 / 30) return; const d = Math.min(wait, 0.1), t = now.t; wait = 0; if (now.w === 'doc') return Doc3D.portrait(pic);
    if (!stage) { stage = new THREE.Scene(); stage.background = new THREE.Color('#5d7fa8'); eye = new THREE.PerspectiveCamera(30, 1, 0.1, 60); stage.add(new THREE.HemisphereLight(0xe4e8ff, 0x8a7464, 0.8)); const l = new THREE.DirectionalLight(0xfff0d8, 0.8); l.position.set(3, 5, 7); stage.add(l); }
    const k = Math.min(2, window.devicePixelRatio || 1), gl = renderer.domElement, n = Math.min(gl.width, gl.height, Math.round(pic.clientWidth * k)), r = renderer.getPixelRatio(); if (pic.width !== n) pic.width = pic.height = n;
    const loud = (pace() ? /[！!]{2}/.test(now.s) : now.s === now.s.toUpperCase()) ? 1.6 : 1, talk = t < now.left + t - 0.5 && now.left > 0.5 ? 0.5 * loud * Math.abs(sin(t * 11)) : 0; let on = null;
    if (now.w === A) { if (!tub) return; on = tub.userData.bust || (tub.userData.bust = bust()); eye.position.set(1.15, 1.12, 0.3); eye.lookAt(0, 1.05, 0); on.rotation.z = 0.05 * sin(t * 9) * (talk ? 1 : 0.2); }
    else { const f = faces && faces[now.w], v = VIEW[now.w]; if (!f) return; on = f.g; eye.position.set(0, v.y, v.d); eye.lookAt(0, v.look, 0);
      f.show(now.m, d, { talk: talk, blink: t % 3.7 < 0.12 }); if (now.w === Z) f.pose(0.06 + 0.05 * sin(t * 5) * (talk ? 1 : 0.2), 0.12 * sin(t * 1.6), 0.05 * sin(t * 2.3), 0); else { f.head(0.05 + 0.05 * sin(t * 7), -0.12, 0.05 * sin(t * 3)); f.wag(0.4 * sin(t * 9) * (talk ? 1 : 0), 0.1); } }
    for (const o of [faces && faces.zeus.g, faces && faces.hera.g, tub && tub.userData.bust]) if (o && o !== on && o.parent) stage.remove(o); if (on.parent !== stage) stage.add(on); eye.updateProjectionMatrix();
    renderer.setScissorTest(true); renderer.setViewport(0, 0, n / r, n / r); renderer.setScissor(0, 0, n / r, n / r);
    try { renderer.render(stage, eye); pic.getContext('2d').drawImage(gl, 0, gl.height - n, n, n, 0, 0, n, n); } finally { renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); }
  }
  function bust() { const g = new THREE.Group(), o = tub.getObjectByName('archimede').clone(true); o.position.set(0, 0, 0); g.add(o); return g; }

  /* --- During the fight --- */
  let flash = null;   // the last bolt: { t, n: which of the four } ; the one that hits the player's Sanctuary has its own scene, STRIKE
  function follow(F, dt) {
    load(); clock += dt; if (F.news && F.news.n !== news) { news = F.news.n; heard(F, F.news); }
    if (F.aegis) { if (!opened) { opened = true; say(OPEN); } } else TABLE.forEach((l, i) => { if (i > told && world.trial.t >= l[0]) { told = i; say(l.slice(1)); } });
    if (F.sneeze) { const k = FEAT_RULES.renvoi.near(F), s = 'A' + 'a'.repeat(Math.floor(k * 9)) + 'h' + '…'.repeat(1 + Math.floor(k * 2)); queue = []; if (!now || !now.ah) now = { w: Z, m: 'distrait', t: 0, ah: true }; now.s = s; now.left = 1; now.m = k > 0.5 ? 'colere' : 'distrait'; }
    else if (now && now.ah) now = null;
    if (flash && (flash.t += dt) > 1.4) flash = null; speak(dt);
  }
  const turn = (l, k) => l[seen[k]++ % l.length];
  function heard(F, e) {
    if (e.k === 'passed') say([[Z, e.early ? 'soupcon' : 'gene', e.early ? turn(EARLY, 'early') : turn(PASSED, 'passed')]], true);
    if (e.k === 'back') { flash = { t: 0, n: e.n }; boom(0.8); Sound.quest('egide'); if (AWAY[e.n - 1]) say(AWAY[e.n - 1], true); }
    if (e.k === 'raised') Sound.quest('souffle');
  }
  const boom = (g) => { Sound.thunder({ crit: true }); FX.shake = Math.max(FX.shake || 0, 8 * g); };

  /* --- In the scene. P: the shapes of js3d/powers3d.js --- */
  const bolt = (P, a, b, k) => { for (const [w, c, o, how] of [[0.34, '#ffc93a', 0.6, 'add'], [0.13, '#fffbe0', 1, 'glow']]) { let p = a; for (let i = 1; i <= 8; i++) { const q = i / 8, j = i < 8 ? 1.1 : 0, s = Math.floor(P.T * 24) * 13 + i, n = a.map((v, d) => v + (b[d] - v) * q + (P.rnd(s + d * 40) - 0.5) * j); P.seg(...p, ...n, w * k, c, o * k, how); p = n; } } };
  const home = () => ({ x: wx(world.players.left.sanctuaire.x), z: wz(LANE_Y) }), his = () => ({ x: wx(world.players.right.sanctuaire.x), z: wz(LANE_Y) }), NIKE = 6.1;
  const TO = [null, (h, e) => [h.x + 13, 24, h.z - 16], (h) => [h.x - 9, 24, h.z - 14], (h) => [h.x + 24, 22, h.z - 20], (h, e) => [e.x, NIKE, e.z]];
  /* The shield under the pointer m, in pixels of the screen: touching it raises it (js3d/feats3d.js). */
  let at3 = null;
  function touched(m, finger) {
    if (!at3 || show) return false; const v = new THREE.Vector3(...at3).project(camera), e = new THREE.Vector3(at3[0], at3[1] + 1.35, at3[2]).project(camera); if (v.z > 1) return false;
    return Math.hypot((v.x + 1) / 2 * VW - m.x, (1 - v.y) / 2 * VH - m.y) < Math.max(finger ? 54 : 40, Math.abs(e.y - v.y) / 2 * VH * 1.15);
  }
  function draw(F, P, dt, shield) {
    if (show) return scene3(F, P, dt); const h = home(), K = FEATS.renvoi;
    if (F.aegis) {
      const up = F.up > 0, S = F.sneeze, now3 = S && !up && F.rest <= 0 && FEAT_RULES.renvoi.near(F) >= K.ready; at3 = [h.x + 2.2, up ? 6.4 : 1.5 + 0.08 * sin(P.T * 2), h.z + (up ? 1.2 : 3.6)]; shield(...at3, up ? 2.6 : 1.1 * (1 + (now3 ? 0.16 * Math.abs(sin(P.T * 9)) : 0)), up);   // it beats when it must be raised
      if (up) { P.ring(h.x, h.z, 5.2, 0.25, '#ffe08a', 0.9); P.lamp(h.x + 2, 8, h.z + 3, '#ffe08a', 1.1, 14); }
      if (S) { const k = FEAT_RULES.renvoi.near(F), hot = k >= K.ready, R = 5 + 11 * (1 - k); P.ring(h.x, h.z, 5, 0.12, '#fff3c0', 0.6); P.ring(h.x, h.z, R, 0.22 + 0.3 * k, hot ? '#ffd23a' : '#b9a8ff', 0.95); P.disc(h.x, h.z, R, hot ? '#ffd23a' : '#8a7ad0', 0.10 + 0.16 * k, 'add'); P.lamp(h.x, 9, h.z + 4, '#d9ccff', k, 18); }
    }
    if (flash) { const f = flash, k = cl(1 - f.t / 0.55), at = [h.x + 2.2, 7, h.z + 1.2]; if (k > 0) { bolt(P, [h.x + 7, 26, h.z - 9], at, k); bolt(P, at, TO[f.n](h, his()), k); } P.sparks(at[0], at[1], at[2], 18, f.t, 0.9, 7, '#ffe08a', 7, 9, 0.2); }
  }

  /* --- The statue on the roof of his Sanctuary, seen from below while the storm gathers, until the bolt strikes it: how the last scene opens, whoever plays it. t < 0 before the bolt. --- */
  const INTRO = 8.4, STRUCK = 1.7, WIND = { ze_vent: 0.5, ze_gronde: 0.8, ze_frappe: 0.95, ze_mystere: 1.2 };
  /* The tune of mystery has three phrases, 3.7 s apart: it starts four seconds after the beginning of the scene (the designer's choice), and the wind and the rumble leave it room. */
  const OPENING = [[-2.9, Z, 'ahuri', () => tr('Non… Pas ma statue !'), 2.4]], RUMBLE = [[-INTRO + 0.1, 'ze_vent', 1], [-8, 'ze_gronde', 0.8], [-6.7, 'ze_gronde', 0.9], [-INTRO + 4, 'ze_mystere', 1, 1, {}], [0, 'foudre'], [0.02, 'ze_frappe', 1]];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), tall = () => camera.aspect < 1;
  /* Three shots: from the foot of the steps, rising ; close, turning around her ; right under her, looking up at the sky the bolt comes from. [x, y, z] from the statue, on the gable that faces the road. */
  function look(t) {
    const g = sanc3.right && sanc3.right.group; if (!g) return null; if (!roof) { const b = new THREE.Box3().setFromObject(g); roof = [b.min.x + 0.62, b.max.y, g.position.z]; } const [x, y, z] = roof, far = tall() ? 1.55 : 1, at = (e, a, roll) => ({ eye: [x + e[0] * far, Math.max(0.35, y + e[1]), z + e[2] * far], aim: [x + a[0], y + a[1], z + a[2]], roll: roll || 0 });
    if (t < -4.6) { const k = ease(part(t, -INTRO, -4.4)); return at(mix([-7.4, -5.1, tall() ? 1.2 : 4.6], [-5.6, -4.3, tall() ? 1.6 : 2.9], k), mix([0.6, -2.2, 0], [0.1, -0.55, 0], k), 0.05 * (1 - k)); }
    if (t < -1.3) { const k = part(t, -4.6, -1.3), a = 2.5 + 0.55 * k; return at([cos(a) * 2.5, -1.25 + 0.15 * k, sin(a) * 2.5], [0, -0.28, 0], -0.05); }
    const k = ease(part(t, -1.3, 0)), q = ease(part(t, 0, STRUCK)); return at(mix([-1.9, -2.3, 0.9], [-3.4, -3.2, 1.9], q), mix(mix([0, 0.5, 0], [0, 0.1, 0], k), [0.3, -0.7, 0], q), 0.08);
  }
  let roof = null, vault = null;
  /* The storm behind her: a painted vault of our own, only while the camera looks up. */
  function heavens(P, t, on) {
    if (!on) { if (vault) vault.visible = false; return; }
    if (!vault) {
      /* Clouds computed on the sphere itself: no seam, no pole, and a fine grain that keeps the dark tones from showing steps. */
      const c = document.createElement('canvas'), W = c.width = 1024, H2 = c.height = 512, g = c.getContext('2d'), img = g.createImageData(W, H2), D = img.data, h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
      const soft = (v) => v * v * (3 - 2 * v), noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z3 = Math.floor(z), u = soft(x - X), v = soft(y - Y), w = soft(z - Z3), l = (p, q, k) => p + (q - p) * k, e = (d, f) => l(h3(X, Y + d, Z3 + f), h3(X + 1, Y + d, Z3 + f), u); return l(l(e(0, 0), e(1, 0), v), l(e(0, 1), e(1, 1), v), w); };
      for (let j = 0; j < H2; j++) { const up = PI * (0.5 - (j + 0.5) / H2), cy = cos(up), sy = sin(up), flat = 1 / (0.22 + Math.max(0, sy)); for (let i = 0; i < W; i++) {
        const w = 2 * PI * i / W, x = cos(w) * cy * flat * 1.5, z = sin(w) * cy * flat * 1.5; let n = 0, k = 0.5, q = 1; if (sy > -0.05) for (let o = 0; o < 5; o++) { n += k * noise(x * q + 40, 7 + o * 9, z * q + 40); k *= 0.5; q *= 2.07; }
        const v = cl((n - 0.30) / 0.36), ridge = v * v, haze = Math.exp(-Math.max(0, sy) * 6), grain = (h3(i, j, 5) - 0.5) * 3, at = (j * W + i) * 4; D[at] = 13 + 54 * ridge + 62 * haze + grain; D[at + 1] = 14 + 56 * ridge + 58 * haze + grain; D[at + 2] = 25 + 72 * ridge + 64 * haze + grain; D[at + 3] = 255; } }
      g.putImageData(img, 0, 0);
      const T = new THREE.CanvasTexture(c); T.wrapS = THREE.RepeatWrapping; vault = new THREE.Mesh(new THREE.SphereGeometry(58, 40, 24), new THREE.MeshBasicMaterial({ map: T, side: THREE.BackSide, fog: false })); vault.frustumCulled = false; scene.add(vault);
    }
    vault.visible = true; const e = his(); vault.position.set(e.x, -2, e.z); vault.rotation.y = 0.028 * t; const beat = Math.floor((t + 20) * 9), lit = P.rnd(beat) > (t < 0 ? 0.86 - 0.12 * part(t, -INTRO, 0) : 0.6) ? 0.55 + 0.5 * P.rnd(beat + 3) : 0, v = t >= 0 ? 1 + 1.4 * Math.exp(-t * 5) + 0.4 * lit : 0.82 + 0.6 * lit; vault.material.color.setScalar(v);
  }
  /* Sparks on her wreath and her wings before the bolt, then the current that runs down from her over the whole gable. */
  function struck(P, t, e) {
    if (!roof) return; const [x, y, z] = roof; if (t < STRUCK) P.lamp(x - 2.4, y + 0.6, z + 2.2, '#cdd6ff', 1.1, 9); const r = (i) => P.rnd(Math.floor(t * 15) * 19 + i * 7), k = t < 0 ? part(t, -4.4, -0.2) : 1;
    if (t < 0) { for (let i = 0; i < Math.round(1 + 6 * k); i++) if (r(i) < 0.25 + 0.7 * k) spark(P, [x + 0.5 * (r(i + 1) - 0.5) * 0.4, y - 0.05 - 0.35 * r(i + 2), z + (r(i + 3) - 0.5) * 0.9], [x + 0.5 * (r(i + 4) - 0.5), y + 0.25 * r(i + 5), z + (r(i + 6) - 0.5) * 1.3], 0.10 + 0.14 * k); P.lamp(x - 0.8, y + 0.4, z + 0.8, '#ffe9a0', 0.9 * k * r(9), 6); return; }
    if (t < 0.75) { const p = t < 0.5 ? 0.75 + 0.25 * r(70) : 1 - (t - 0.5) / 0.25; fall(P, [x - 5, y + 24, z - 9], [x, y - 0.06, z], p); if (t < 0.4) fall(P, [x + 7, y + 20, z - 12], [x - 1.1, y + 5.6, z - 2], 0.4 * p); if (t < 0.55) fall(P, [x - 1.6, y + 8.6, z - 3.2], [x + 5, y + 3, z - 7], 0.3 * p); }
    const go = part(t, 0.05, 0.9), fade = 1 - part(t, 1.2, STRUCK + 0.5); if (fade <= 0) return; P.lamp(x - 1.4, y + 0.5, z + 1.4, '#ffe08a', 4.5 * Math.exp(-t * 2.2) + 1.2 * fade * r(3), 16);
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, d = 2.6 * go * r(i), d2 = d + 0.7 * r(i + 20); spark(P, [x - 0.15, y - 0.92 - 0.36 * d, z + s * d], [x - 0.2, y - 0.92 - 0.36 * d2, z + s * d2], 0.2 * fade); if (i < 6 && go > 0.5) { const q = z + s * (0.4 + 2 * r(i + 40)); spark(P, [x + 0.05, y - 2.1, q], [x - 0.05, Math.max(0.3, y - 2.1 - 3 * (go - 0.5) * 2 * (0.5 + 0.5 * r(i + 50))), q + 0.2 * (r(i + 60) - 0.5)], 0.24 * fade); } }
    for (let i = 0; i < 5; i++) spark(P, [x, y - 0.6, z], [x + (r(i) - 0.5) * 1.2, y + 0.3 * r(i + 9), z + (r(i + 5) - 0.5) * 1.6], 0.22 * fade);
  }
  /* The one that strikes her, seen from right under: it narrows to a point. */
  const fall = (P, a, b, k) => { let p = a; for (let i = 1; i <= 16; i++) { const q = i / 16, j = i < 16 ? 1.9 * (1 - q) + 0.12 : 0, w = (0.02 + 0.2 * Math.pow(1 - q, 0.8)) * k, s = Math.floor(P.T * 20) * 17 + i + Math.round(b[0] * 7), n = a.map((v, d) => v + (b[d] - v) * Math.pow(q, 0.75) + (P.rnd(s + d * 31) - 0.5) * j); P.seg(...p, ...n, w * 2.6, '#ffc93a', 0.45 * k, 'add'); P.seg(...p, ...n, w, '#fffbe6', 1, 'glow'); p = n; } };
  /* A bolt a hand long: the same thread, much finer. */
  const spark = (P, a, b, k) => { let p = a; for (let i = 1; i <= 9; i++) { const q = i / 9, j = i < 9 ? 0.15 : 0, s = Math.floor(P.T * 22) * 11 + i + Math.round(a[2] * 50), n = a.map((v, d) => v + (b[d] - v) * q + (P.rnd(s + d * 5) - 0.5) * j); P.seg(...p, ...n, 0.030 * k + 0.004, '#ffd860', 0.55, 'add'); P.seg(...p, ...n, 0.008 * k + 0.0015, '#fffbe6', 1, 'glow'); p = n; } };
  /* With the Aegis, a bolt that was not turned away: the same fall as when he cheats, without the sneeze, which has just been played. */
  const STRIKE = [[SNEEZE, Z, 'colere', () => tr('ATCHOUM !')], [SNEEZE + 1.7, Z, 'rire', () => HIT[Math.floor(Math.random() * HIT.length)]()]];
  /* --- The scenes that end the trial: black bands, the camera, and no interface --- */
  let show = null, hush = [];   // hush: what stops the musics of the scene, if it is skipped
  function begin(won) { Sound.bring(WIND); show = { won: won, t: won ? -INTRO : world.feat.struck ? SNEEZE : 0, line: 0, cue: 0, was: [panX, panZ, zoom, camYaw, camPitch] }; queue = []; now = null; flash = null; bars.hidden = false; bars.classList.toggle('is-bare', !won); document.body.classList.toggle('is-bare', !won); skip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5l8 7-8 7zM12 5l8 7-8 7z" fill="currentColor"/></svg>'; skip.title = tr('Passer la scène'); skip.setAttribute('aria-label', skip.title); document.body.classList.add('is-cine'); Sound.still(true); }
  function end() { hush.forEach((h) => h()); hush = []; dusk(0); flood(0); filmCam = null; roof = null; if (vault) vault.visible = false; [panX, panZ, zoom, camYaw, camPitch] = show.was; fitCamera(); const s = sanc3.left; if (s) s.group.visible = true; if (set && set.parent) set.parent.remove(set); if (film()) film().drop(); show = null; now = null; queue = []; el.hidden = bars.hidden = true; document.body.classList.remove('is-cine', 'is-bare'); Sound.still(false); }
  /* Sounds of each scene: [when, step of QUEST_SFX, gain, rate, and for a music { rise }: see Sound.quest], or 'foudre': the thunder of his own power, or 'ecroule': his Sanctuary comes down. */
  const CUES = { cheat: [[SNEEZE, 'foudre']], bath: [[BURST, 'foudre', 0.7], [BURST + 0.1, 'water', 1], [STOP - 0.9, 'creak', 1], [STOP, 'plant', 0.9], [OUT, 'water', 0.9], [WARN, 'foudre', 1], [JUMP + 0.5, 'water', 1], [FLY, 'souffle', 5], [FLY + 0.6, 'etoile', 1]] };
  /* At each image once the game is over ; true while it plays: the last screen waits. */
  function finale(dt) {
    const F = world && world.trial && world.feat; if (!F || F.kind !== 'renvoi' || F.shown) return false; const won = world.winner === 'left'; if (!won && !F.cheat && !F.struck) return false;
    if (!show) begin(won); dt = Math.min(dt, 0.1); show.t += dt; const G = film(), L = won ? OPENING.concat(G ? G.LINES : BATH) : F.struck ? STRIKE : CHEAT, last = won ? (G ? G.DONE : DONE) : F.struck ? SNEEZE + 5.4 : CHEATED, cues = won ? RUMBLE.concat(G ? G.CUES : CUES.bath) : CUES.cheat, t = show.t; if (t >= last) { F.shown = true; end(); return false; }
    while (show.cue < cues.length && t >= cues[show.cue][0]) { const c = cues[show.cue++]; if (c[1] === 'foudre') boom(1.1); else if (c[1] === 'ecroule') Sound.sanctuaryDestroy(world.players.right.sanctuaire); else Sound.quest(c[1], c[4] ? (h) => hush.push(h) : false, c[2], 0, c[3], c[4]); }
    while (show.line < L.length && t >= L[show.line][0]) { const l = L[show.line++], next = L[show.line] ? L[show.line][0] : last; now = { w: l[1], m: l[2], s: l[3](), t: 0, left: l[4] || Math.max(1, next - l[0]) }; queue = []; }
    speak(dt); camera3(t, won); return true;
  }
  function camera3(t, won) {
    const h = home(), e = his(), to = (x, z, wide, yaw, pitch) => { const k = show.cut ? 0.06 : 1; show.cut = true; panX += (x - panX) * k; panZ += (z - panZ) * k; zoom += (wide * (camera.aspect < 1 ? 0.62 : 1) - zoom) * k; camYaw += (yaw - camYaw) * k; camPitch += (pitch - camPitch) * k; fitCamera(); };
    if (!won) return to(h.x + 1, -3.5, camera.aspect < 1 ? 34 : 46, 0.25, 0.34); filmCam = t < STRUCK ? look(t) : film() ? film().shot(t, e) : null; if (filmCam) { show.cut = t < STRUCK && show.cut; return; } if (film()) return to(...film().camera(t, e)); if (t < BURST + 0.3) return to(e.x - 2, -3, 36, -0.35, 0.36); const x = tubAt(t)[0]; return t > FLY + 0.8 ? to(e.x - 17, -6, 34, -0.3, 0.3) : to(x + 0.4, 0, t < STOP ? 24 : 17, -0.35, 0.36);
  }
  /* Where the tub is: out of the Sanctuary, a spin on the road, then up. [x, y, z, yaw] ; its nose looks to +x in the file. */
  function tubAt(t) {
    const e = his(), a = e.x - 2, b = e.x - 15, k = part(t, BURST, STOP), q = 1 - Math.pow(1 - k, 2.4), f = Math.max(0, t - FLY), up = f * f * 0.14 + 0.5 * f, slip = part(t, STOP - 1.3, STOP);
    return [a + (b - a) * q - f * f * 0.24, up + 0.10 * sin(t * 3) * cl(f), e.z + 1.2 * sin(k * PI) - f * f * 0.42, PI + ease(slip) * PI * 2.25 + 0.28 * ease(f / 1.5)];
  }
  let set = null, bits = null;
  function stageSet() {
    if (set || !tub) return !!set; set = new THREE.Group(); const o = tub.clone(true), n = (k) => o.getObjectByName(k); bits = { all: o }; for (const k of ['baignoire', 'vis', 'eau', 'rame_g', 'rame_d', 'patte_avg', 'patte_avd', 'patte_arg', 'patte_ard', 'archimede', 'arch_tete', 'arch_bras_g', 'arch_bras_d', 'arch_avant_g', 'arch_avant_d', 'arch_jambe_g', 'arch_jambe_d', 'eclair']) bits[k] = n(k);
    for (const k of ['baignoire', 'archimede', 'eclair']) if (bits[k]) set.add(bits[k]); return true;
  }
  /* Before he sneezes: daylight goes and sparks run over the roof and the columns, more at each « ah ». No cloud (the designer's taste). k: how dark ; breath: how far the sneeze has come. */
  let day = null;
  function dusk(k) { if (!day) { if (k <= 0) return; day = [sunLight.intensity, hemiLight.intensity]; } sunLight.intensity = day[0] * (1 - 0.62 * k); hemiLight.intensity = day[1] * (1 - 0.42 * k); if (k <= 0) day = null; }
  let hull = null;
  function storm(P, h, k, breath, t) {
    dusk(k); if (k <= 0 || breath <= 0) { if (k <= 0) hull = null; return; }
    const g = sanc3.left && sanc3.left.group; if (!hull && g) hull = new THREE.Box3().setFromObject(g); if (!hull) return;
    const a = hull.min, b = hull.max, w = Math.min(b.x - a.x, 9) / 2, d = Math.min(b.z - a.z, 7) / 2, top = Math.min(b.y, 6.5), gulp = 0.55 + 0.45 * Math.abs(sin(t * 3.4)), n = Math.round(2 + 9 * breath * gulp), beat = Math.floor(t * 11);
    for (let i = 0; i < n; i++) {
      const r = (j) => P.rnd(beat * 13 + i * 7 + j), x = h.x + (r(1) * 2 - 1) * w * 0.85;
      if (i % 3) bolt(P, [x, top * (0.72 + 0.2 * r(2)), h.z + d * (0.2 + 0.7 * r(3))], [x + (r(4) - 0.5) * 3.4, top * (0.66 + 0.2 * r(5)), h.z + d * (0.3 + 0.7 * r(6))], 0.16 + 0.16 * breath);   // along the roof
      else bolt(P, [x, top * 0.66, h.z + d * 0.95], [x + (r(4) - 0.5) * 0.8, 0.5, h.z + d * 1.02], 0.14 + 0.16 * breath);   // down a column
    }
    P.lamp(h.x, top + 1, h.z + d + 1.5, '#ffe9a0', 1.6 * breath * gulp, 16);
  }
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, flood = (k) => { bars.style.background = k > 0 && !still() ? 'rgba(232, 244, 255, ' + k.toFixed(2) + ')' : ''; };   // the whole screen, under the words
  const spin = (o, a, v) => { if (o) o.rotation[a] = v; };
  function scene3(F, P, dt) {
    const t = show.t, h = home(), e = his(), real = stageSet(); if (real && set.parent !== scene) scene.add(set); if (real) for (const k of ['baignoire', 'archimede', 'eclair']) if (bits[k]) bits[k].visible = false;
    const plant = (x, y, z, k) => { if (real && bits.eclair) { bits.eclair.visible = true; bits.eclair.position.set(x, y, z); bits.eclair.scale.setScalar(k); } };
    if (!show.won) {
      const g = t - SNEEZE; storm(P, h, g < 0 ? ease(part(t, 0.9, SNEEZE)) : 1 - ease(part(g, 0.4, 3)), g < 0 ? part(t, 2.4, SNEEZE) : 0, t); if (g < 0) return;
      if (sanc3.left) sanc3.left.group.visible = g < 0.12; plant(h.x, 10 * (1 - part(g, 0, 0.12)), h.z, 3.2); if (g < 0.6) bolt(P, [h.x + 5, 26, h.z - 8], [h.x, 4, h.z], 1 - g / 0.6);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.2 + (i % 5) * 0.75, s = 0.35 + (i % 4) * 0.22; P.put(i % 3 ? 'box' : 'cyl', ['#a89c86', '#8f8470', '#b0522e', '#9c927e'][i % 4], 1, 'lit', h.x + cos(a) * r, s * 0.5, h.z + sin(a) * r, s * 1.3, s, s, a, a * 2, 0.4 * i); }
      if (g < 3.4) for (let i = 0; i < 20; i++) { const q = g / 3.4, a = i * 2.4 + P.rnd(i) * 2, r = 0.6 + 4.6 * P.rnd(i + 9), s = (0.6 + 0.9 * P.rnd(i + 20)) * (0.5 + q); P.put('ball', i % 2 ? '#8d8371' : '#6f675a', 0.6 * (1 - q), 'fade', h.x + cos(a) * r, 0.5 + q * (1.5 + 4.5 * P.rnd(i + 31)), h.z + sin(a) * r * 0.8, s, s * 0.85, s); }   // smoke over the ruins, not a ring
      P.sparks(h.x, 2, h.z, 30, g, 1.6, 9, '#ffe08a', 3, 9, 0.25); P.lamp(h.x, 5, h.z + 5, '#ffd23a', 0.7 + cl(1 - g), 16); return;
    }
    const roofed = !!filmCam && t < STRUCK; heavens(P, t, roofed); struck(P, t, e); dusk(t < 0 ? 0.55 + 0.35 * part(t, -INTRO, 0) : t < STRUCK ? 0.75 : 0.75 * (1 - ease(part(t, film() ? film().BURST : BURST, (film() ? film().BURST : BURST) + 2.5)))); if (roofed) { flood(t > 0 && t < 0.25 ? 0.7 * (1 - t / 0.25) : t > STRUCK - 0.2 ? 0.8 * part(t, STRUCK - 0.2, STRUCK) : 0); return; }
    if (t < STRUCK + 0.35) flood(0.8 * (1 - part(t, STRUCK, STRUCK + 0.35))); else if (!film()) flood(0);
    if (film()) return film().draw(t, { P: P, e: e, bolt: bolt, plant: plant, flash: flood, now: now });
    if (t < BURST + 0.6) { const pulse = Math.pow(Math.abs(sin(t * (2 + t))), 6) * cl(t); P.lamp(e.x - 2, 2.6, e.z + 2, '#8fe8ff', 2.4 * pulse, 20); P.facing('disc', e.x - 2.2, 2.2, e.z, 1.5 + 2.2 * pulse, '#bff4ff', 0.55 * pulse, 'add'); }
    if (t < BURST) return; const [x, y, z, yaw] = tubAt(t), f = Math.max(0, t - FLY), run = t < STOP ? 1 : 0; P.dust(e.x - 3, e.z, 3.4, t - BURST, 1.4, '#e6eef2', 14, 2);
    for (let i = 0; i < 14; i++) { const q = (P.T * 0.45 + i / 14) % 1, a = i * 2.4; P.put('ball', '#f4fbff', 0.55 * (1 - q), 'fade', x + cos(a) * 0.6 + 0.5 * sin(q * 5 + i), y + 1.2 + q * (t > STOP ? 3 : 1.4), z + sin(a) * 0.4, 0.2 + 0.5 * q, 0.2 + 0.5 * q, 0.2 + 0.5 * q); }   // steam
    if (t < STOP + 5) for (let i = 0; i < 12; i++) { const u = STOP - 1.5 + i * 0.13; if (t < u) continue; const w = tubAt(u); P.disc(w[0], w[2] + sin(i * 2.4) * 0.7, 0.5, '#bfe9f2', 0.5 * cl((STOP + 5 - t) / 3)); }   // the water it spills
    if (f > 0) for (let i = 0; i < 10; i++) { const q = (P.T * 0.8 + i / 10) % 1; P.put('ball', '#e8fbff', 0.8 * (1 - q), 'glow', x + 1.6 * cos(yaw + PI) + sin(i * 3) * 0.5, y - q * 2.2, z + cos(i * 5) * 0.5, 0.12 + 0.1 * (i % 3), 0.12 + 0.1 * (i % 3), 0.12 + 0.1 * (i % 3)); }
    if (t > WARN && t < WARN + 1.6) { const g = t - WARN; plant(x - 1.2, 9 * (1 - part(g, 0, 0.1)), z + 2.6, 0.9); if (g < 0.5) bolt(P, [x + 3, 24, z - 6], [x - 1.2, 0.2, z + 2.6], 1 - g / 0.5); P.sparks(x - 1.2, 0.4, z + 2.6, 16, g, 1, 6, '#ffe08a', 4, 9, 0.18); }
    if (!real) return; const B = bits.baignoire; if (B) { B.visible = true; B.scale.setScalar(BIG); B.position.set(x, y + 0.06 * run * Math.abs(sin(t * 22)), z); B.rotation.set(0.10 * sin(t * 18) * run, -yaw, 0.12 * part(t, STOP - 0.6, STOP) * (1 - part(t, STOP, STOP + 0.4)) + 0.18 * cl(f), 'YXZ'); B.updateMatrixWorld(true); }
    spin(bits.vis, 'x', t * (run ? 26 : 3 + 20 * cl(f))); spin(bits.eau, 'z', 0.05 * sin(t * 6)); const wing = ease(part(t, FLY - 0.7, FLY + 0.2)), flap = 0.35 * sin(t * 13) * cl(f); spin(bits.rame_g, 'x', SIGN.rame_g * (WING * wing + flap * wing)); spin(bits.rame_d, 'x', SIGN.rame_d * (WING * wing + flap * wing));
    ['patte_avg', 'patte_ard', 'patte_avd', 'patte_arg'].forEach((k, i) => spin(bits[k], 'z', run ? 0.6 * sin(t * 24 + (i > 1 ? PI : 0)) : 0.9 * cl(f)));
    const D = bits.archimede; if (!D || !B) return; const out = ease(part(t, OUT, OUT + 0.7)) * (1 - ease(part(t, JUMP, JUMP + 0.7))), hop = sin(PI * part(t, OUT, OUT + 0.7)) + sin(PI * part(t, JUMP, JUMP + 0.7)), sit = new THREE.Vector3(...SEAT).applyMatrix4(B.matrixWorld), say3 = now && now.w === A && now.left > 0.4;
    D.visible = t > STOP + 0.6; D.scale.setScalar(BIG); D.position.set(sit.x + (x - 0.4 - sit.x) * out, sit.y * (1 - out) + 0.9 * hop, sit.z + (z + 2.6 - sit.z) * out); D.rotation.set(0, -(yaw - 2 * PI + (PI / 2 + 0.35 - yaw + 2 * PI) * out), 0);   // out of the bath, he faces the camera
    spin(bits.arch_jambe_g, 'z', SIGN.leg * 1.3 * (1 - out)); spin(bits.arch_jambe_d, 'z', SIGN.leg * 1.3 * (1 - out)); const arms = say3 ? 0.9 + 0.35 * sin(t * 7) : 0.15 + 0.05 * sin(t * 2), high = t < OUT + 2 || f > 0 ? 2.4 : arms; spin(bits.arch_bras_d, 'z', SIGN.arm * high); spin(bits.arch_bras_g, 'z', SIGN.arm * (f > 0 || t < OUT + 2 ? 2.2 : arms * 0.4)); spin(bits.arch_bras_g, 'x', 0.6); spin(bits.arch_bras_d, 'x', -0.5); spin(bits.arch_tete, 'y', 0.35 * sin(t * 1.7)); spin(bits.arch_tete, 'z', say3 ? 0.08 * sin(t * 10) : 0);
  }
  /* Of the model (assets/models/sources/decor/archimede.py): which way each part turns, and where he sits in the tub. */
  const SIGN = { rame_g: -1, rame_d: 1, leg: 1, arm: 1 }, WING = 1.9, SEAT = [-0.25, 0.25, 0], BIG = 1.6;   // BIG: how much larger they are here than in the file

  return {
    init: init, draw: draw, finale: finale, portrait: portrait, playing: () => !!show, alone: () => !!show && show.won, touched: touched, time: () => (show ? show.t : null), SIGN: SIGN,
    sync: function (dt) { const F = mine(); if (show) return; if (!F || MFUI.mode !== 'play') { if (!el.hidden) el.hidden = true; return; } if (world.state !== 'over') follow(F, dt || 0); },
    reset: function () { if (show) end(); queue = []; now = null; news = 0; told = -1; opened = false; flash = null; clock = 0; seen = { passed: 0, early: 0 }; if (el) el.hidden = true; },
  };
})();
