/* =====================================================================
 * Myths Fight 3D — harmony3d.js
 * Harmony of the spheres (docs/01): the sounding object of each side, in two fragments, floating over the Sanctuary or over the building that carries one ;
 * laying a fragment (drag it, or touch it then a building ; also a button of the sheet) ; the range on the ground ; the word heard when one breaks ;
 * the first time, in the Arena, Athena explains it (lesson).
 * Rules: js/sim.js (layFragment, fragmentFalls…) ; numbers: CFG.harmony ; the sphere itself: FX3.harmonie (js3d/powers3d.js) ; models: assets/models/sources/pouvoirs/harmonie.py.
 * ===================================================================== */
const Harmony3D = (function () {
  const fill = (s, ...v) => MFMenu.fill(s, ...v);
  const SKY = {   // word: what is heard when a fragment breaks ; name: the whole object ; parts: its fragments ; half: where each one stands in the whole ; light: its two colours
    olympe: { word: () => tr('Omphé'), name: () => tr('Crotales de bronze'), parts: [() => tr('Un des crotales de bronze'), () => tr('Un des crotales de bronze')], half: [[-0.34, 0], [0.34, 0]], light: ['#f2b63c', '#fff3c8'] },
    khemet: { word: () => tr('Sesheshet'), name: () => tr("Sistre d'Hathor"), parts: [() => tr("Arceau du sistre d'Hathor"), () => tr("Manche du sistre d'Hathor")], half: [[0, 0.62], [0, -0.5]], light: ['#1fc7b6', '#d6fff4'] },
    asgard: { word: () => tr('Galdr'), name: () => tr('Collier des Brísingar'), parts: [() => tr('Moitié du collier des Brísingar'), () => tr('Moitié du collier des Brísingar')], half: [[-0.36, 0], [0.36, 0]], light: ['#e08a1e', '#e4f4ff'] },
    svarga: { word: () => tr('Nada'), name: () => tr("Clochette d'Airavata"), parts: [() => tr("Clochette d'Airavata, sans son battant"), () => tr("Battant de la clochette d'Airavata")], half: [[0, 0.1], [0, -0.42]], light: ['#ff7a2a', '#ffe6b0'] },
  };
  const SIZE = 1.8, OVER = { sanctuary: 2.2, building: 2.3 }, SNAP_PX = 90, DRAG_PX = 7, CLICK_MS = 260, HAND_H = 2.6, SLEEP = ['#ffffff', '#dcdee2', '#b9bdc4', '#989da6', '#7b808a', '#666b75'];
  let grab = null, seen = new Map(), words = [], broken = new Set(), back = [0, 0], of = null, T = 0;
  const on = () => !world.shut && (MFUI.mode === 'play' || MFUI.mode === 'pause' || MFUI.mode === 'over') && !!world && fullGame(world) && !!player().fragments && modelsReady();
  const skyOf = (p) => SKY[p.faction] || SKY.olympe;
  /* Several roads (js/war.js): the road drawn is not always one of the player's ; whoever holds two roads has one pair of fragments for both. */
  const home = () => !world.war || War3D.me().held.includes(world.road);
  const elsewhere = (p, f) => { const W = world.war; if (!W) return false; if (f.b) return !world.buildings.some((b) => b.id === f.b) && warBuildings(W, p.seat).some((b) => b.id === f.b); const l = W.seats[p.seat].held; return l.length > 1 && world.road !== (l.includes(War3D.focus()) ? War3D.focus() : l[0]); };
  const id = (side, i) => (world.road || 0) + side + i;
  const place = (p, f) => (f.b ? world.buildings.find((b) => b.id === f.b) : null) || p.sanctuaire;
  const free = () => player().fragments.filter((f) => !f.spent);

  /* --- Where a fragment floats --- */
  function top(e) {
    if (e.kind === 'sanctuaire') return ((SANCTUARY_MODELS[e.faction] || {}).height || 5) + OVER.sanctuary;
    const d = BUILDING_MODELS[e.defId], h = d && (((d.tiers && d.tiers[e.rank]) || d).height || d.height); return (h || 3.4) + OVER.building;
  }
  const _r = new THREE.Raycaster(), _n = new THREE.Vector2();
  function hand() {   // under the pointer, above the ground
    if (MFUI.mx < 0 || MFUI.overHud) return null;
    _r.setFromCamera(_n.set(MFUI.nx, MFUI.ny), camera); const o = _r.ray.origin, d = _r.ray.direction; if (d.y > -0.05) return null;
    const t = (HAND_H - o.y) / d.y; return [o.x + d.x * t, HAND_H, o.z + d.z * t];
  }
  const spotOf = (side, i) => seen.get(id(side, i));
  /* Height of the fragment that breaks: the sphere is born there (FX3.harmonie). */
  function height(o) { const s = spotOf(o.side, o.i); return s ? s.y : 3.2; }
  /* Its building stands until the sphere leaves (render3d.js, syncScene). */
  const holds = (id) => !!world && world.powers.some((o) => o.kind === 'harmonie' && o.phase === 'charge' && o.b === id);

  /* Every frame, from Powers3D.sync: S = its shapes. */
  function scene3(S, dt) {
    if (!on()) return; if (!roadAside) T += dt;
    for (const side of ['left', 'right']) {
      const p = world.players[side], K = skyOf(p), mine = home() && side === player().side; if (p.out) continue;
      p.fragments.forEach((f, i) => {
        const key = id(side, i); if (elsewhere(p, f)) { seen.delete(key); return; }
        const ends = f.spent && world.powers.find((o) => o.kind === 'harmonie' && o.side === side && o.i === i && o.phase === 'charge');
        if (f.spent && !ends) return;
        const e = place(p, f), held = mine && grab && grab.i === i && grab.mode !== 'press', to = held && grab.target, at = ends ? null : to || e, h = held && !to ? hand() : null;
        let s = seen.get(key), x, y, z, r = 0;
        if (h) [x, y, z] = h; else if (at) { x = wx(at.x); z = wz(at.y); y = top(at); if (at === p.sanctuaire) r = 1; } else { x = s ? s.x : wx(ends.x); z = s ? s.z : wz(ends.y); y = s ? s.y : 3.2; }
        if (!s) seen.set(key, s = { x: x, y: y, z: z, r: r });
        const k = 1 - Math.exp(-Math.max(dt, h ? 0.016 : 0) * (h ? 22 : 7)), far = Math.hypot(x - s.x, z - s.z);
        s.x += (x - s.x) * k; s.z += (z - s.z) * k; s.y += (y + (h ? 0 : Math.min(3, far * 0.18)) - s.y) * k; s.r += (r - s.r) * k;
        if (!ends && Fog3D.hides(e)) return;
        const wake = Math.min(1, f.wake / CFG.harmony.wake), calm = wake > 0 ? 0.35 : 1, ry = Math.atan2(camera.position.x - s.x, camera.position.z - s.z) + Math.sin(T * 0.9 + (side === 'left' ? 0 : 2)) * 0.38 * calm;
        const [hx, hy] = K.half[i], bob = Math.sin(T * 1.7 + (side === 'left' ? 0 : 1.3)) * 0.12 * calm, q = ends ? Math.min(1, ends.t / CFG.harmony.charge) : 0, j = 0.07 * q;
        const X = s.x + hx * s.r * SIZE * Math.cos(ry) + Math.sin(T * 91) * j, Y = s.y + hy * s.r * SIZE + bob + 0.5 * q, Z = s.z - hx * s.r * SIZE * Math.sin(ry) + Math.cos(T * 83) * j;
        const ring = wake > 0 || ends ? 0 : (T * 0.28 + (side === 'left' ? 0 : 0.5)) % 1;
        S.prop('har_' + p.faction + '_' + i, X, Y, Z, SIZE, SIZE, SIZE, 0, ry, Math.sin(T * (q ? 55 : 2.3) + i) * (q ? 0.2 * q : 0.05 * calm), SLEEP[Math.round(wake * 5)], 1);
        if (!wake) for (let n = 1; n < 6; n++) S.facing('disc', X, Y, Z, 0.32 * n, K.light[0], 0.035, 'add');
        if (ring > 0 && ring < 0.4 && (i === 0 || !s.r || s.r < 0.5)) { const w = ring / 0.4; S.facing('ring', s.x, Y, s.z, 0.9 + 1.4 * w, K.light[1], 0.45 * (1 - w), 'fade', 0.95); }   // now and then, it tinkles
      });
    }
    if (!roadAside) ground(S);
  }
  /* How far the sphere goes, and which buildings may carry the fragment in hand. */
  function reach(S, e, c, o) { const X = wx(e.x), Z = wz(e.y), R = CFG.harmony.radius * MAP.sx; S.disc(X, Z, R, c, 0.10 * o, 'fade', 0.06); S.ring(X, Z, R, 0.28, c, 0.85 * o, 'fade', 0.1); }
  function ground(S) {
    if (MFUI.mode !== 'play') return; const p = player(), c = skyOf(p).light;
    if (grab && grab.mode !== 'press') {
      for (const e of targets()) S.ring(wx(e.x), wz(e.y), e.kind === 'sanctuaire' ? 4.6 : 2.5, e === grab.target ? 0.34 : 0.16, e === grab.target ? c[1] : c[0], e === grab.target ? 1 : 0.55 + 0.25 * Math.sin(T * 5), 'fade', 0.12);
      if (grab.target) reach(S, grab.target, c[0], 1);
    } else { const e = MFUI.selected; if (e && !e.dead && e.side === p.side && e.type && fragmentAt(p, e.id)) reach(S, e, c[0], 0.7); }
  }

  /* --- Input. Each function returns true when the fragment used the event. --- */
  const targets = () => { const p = player(); return world.buildings.concat([p.sanctuaire]).filter((e) => e.side === p.side && canLayFragment(world, p, grab.i, e === p.sanctuaire ? null : e).ok); };
  const idle = () => on() && !MFUI.watch && home() && MFUI.mode === 'play' && !Cards3D.busy() && !Oar3D.aiming() && !Feats3D.catches() && !Pails3D.aiming() && !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null && !DivineUI.fits();
  const reachPx = () => (MFUI.touch ? 34 : 26);
  function under() {   // the fragment of the player under the pointer, or -1
    let best = reachPx(), i = -1; const p = player(), us = hudScale(), K = skyOf(p);
    p.fragments.forEach((f, n) => {
      const s = spotOf(p.side, n); if (f.spent || !s) return; const v = _v.set(s.x + K.half[n][0] * s.r * SIZE, s.y + K.half[n][1] * s.r * SIZE, s.z).project(camera); if (v.z >= 1) return;
      const d = Math.hypot((v.x + 1) / 2 * VW / us - MFUI.mx, (1 - v.y) / 2 * VH / us - MFUI.my); if (d < best) { best = d; i = n; }
    });
    return i;
  }
  const _v = new THREE.Vector3();
  function start(i, mode) { MFUI.selected = null; MFUI.group = null; MFUI.buildMenu = false; grab = { i: i, mode: mode, x: MFUI.mx, y: MFUI.my, t0: performance.now(), target: null }; }
  function aim() {
    grab.target = null; if (MFUI.mx < 0 || MFUI.overHud) return; let best = SNAP_PX; const us = hudScale();
    for (const e of targets()) { const s = project(e.x, e.y, 1.4), d = Math.hypot(s.x / us - MFUI.mx, s.y / us - MFUI.my); if (s.vis && d < best) { best = d; grab.target = e; } }
  }
  function lay(i, e) { order({ k: 'fragment', i: i, b: e.type ? e.id : 0 }, (r) => { if (r.ok) { MFSettings.set('harmonyTold', true); Sound.build(); } else if (r.why) refuse(tr(r.why)); }); }
  function down() {
    if (!idle() || buttonAt(MFUI.mx, MFUI.my)) return false;
    if (grab) { aim(); const g = grab; grab = null; if (g.target) lay(g.i, g.target); else refuse(tr('Choisissez une cible')); return true; }   // it was in hand
    const i = under(); if (i < 0) return false; start(i, 'press'); return true;
  }
  function move() { if (grab && grab.mode === 'press' && Math.hypot(MFUI.mx - grab.x, MFUI.my - grab.y) > DRAG_PX) { grab.mode = 'drag'; Sound.select(); } }
  function up() {
    if (!grab || grab.mode === 'held') return false;
    if (grab.mode === 'drag') aim();
    if (grab.mode === 'press' || (!grab.target && performance.now() - grab.t0 < CLICK_MS)) { grab.mode = 'held'; Sound.select(); return true; }   // a click: it stays in hand until the next one
    const g = grab; grab = null; if (g.target) lay(g.i, g.target); return true;
  }
  function cancel() { const was = !!grab; grab = null; return was; }

  /* --- The sheet of the selection (hud-ui.js): one icon --- */
  const own = (e) => !!e && !MFUI.watch && on() && home() && e.side === player().side && (e.kind === 'sanctuaire' || e.type === 'recruit' || e.type === 'tower') && MFUI.controlledSide === player().side;
  const keptHere = (e) => (e.kind === 'sanctuaire' ? free().find((f) => !f.b) : fragmentAt(player(), e.id));
  function button(e) { return own(e) && free().length ? 1 : 0; }
  const nap = (f) => (f.wake > 0 ? fill(tr('Il s’éveille : {0} s'), Math.ceil(f.wake)) : tr('Éveillé'));
  function tip(e) {
    const p = player(), K = skyOf(p), f = keptHere(e); if (!f) return tr('Poser un fragment ici') + '\n' + K.name();
    return K.parts[p.fragments.indexOf(f)]() + '\n' + nap(f) + '\n' + tr('Le déplacer');
  }
  function press(e) {
    if (!own(e)) return; const p = player(), f = keptHere(e);
    if (f) { start(p.fragments.indexOf(f), 'held'); Sound.select(); return; }
    const g = free().find((k) => !k.b) || free()[0]; if (g) lay(p.fragments.indexOf(g), e);
  }
  const sign = (e) => (e && button(e) ? (keptHere(e) ? 'f' : 'e') : '');

  /* --- Over the scene: what the object under the pointer is, and the word heard when a fragment breaks --- */
  function tips() {   // after the HUD, whose list of buttons starts empty at each frame
    if (!on() || MFUI.mode !== 'play' || grab || !idle()) return; const us = hudScale(), H = CFG.harmony;
    for (const side of ['left', 'right']) {
      const p = world.players[side], K = skyOf(p), mine = home() && side === player().side;
      p.fragments.forEach((f, i) => {
        const s = spotOf(side, i); if (f.spent || !s || Fog3D.hides(place(p, f)) || (!f.b && i && p.fragments[0].b === 0 && !p.fragments[0].spent)) return;   // whole: a single note
        const v = _v.set(s.x, s.y, s.z).project(camera); if (v.z >= 1) return; const R = reachPx() + 4, whole = !f.b && !i && !p.fragments[1].spent && !p.fragments[1].b;
        const lines = [whole ? K.name() : K.parts[i]()]; if (f.wake > 0) lines.push(nap(f));
        lines.push(f.b ? tr('Si ce bâtiment est détruit, une vibration divine balaie les envahisseurs.') : fill(tr('Un fragment gardé ici résonne à {0} % des PV du Sanctuaire.'), Math.round(H.at[0] * 100)));
        if (mine) lines.push(tr('À poser sur une demeure ou une tour')); 
        registerButton({ x: ((v.x + 1) / 2 * VW) / us - R, y: ((1 - v.y) / 2 * VH) / us - R, w: 2 * R, h: 2 * R, tooltip: lines.join('\n') });
      });
    }
  }
  function marks(g) {
    if (!on()) return;
    words = words.filter((w) => T - w.t < 2.1);
    for (const w of words) {
      const a = T - w.t, q = project(w.x, w.y, w.h + 1.2 * Math.min(1, a) + 1.4); if (!q.vis) continue; const o = Math.min(1, a / 0.18) * (1 - Math.max(0, (a - 1.3) / 0.8)), px = Math.round(Math.min(64, Math.max(30, VW / 26)));
      g.save(); g.globalAlpha = Math.max(0, o); g.textAlign = 'center'; g.font = px + "px Marcellus, 'Noto Serif SC', Georgia, serif"; g.lineJoin = 'round';
      g.lineWidth = px / 7; g.strokeStyle = 'rgba(30,20,12,.72)'; g.strokeText(w.text, q.x, q.y); g.fillStyle = w.c; g.fillText(w.text, q.x, q.y); g.restore();
    }
  }
  /* Athena explains it once per player (docs/01, docs/06), as soon as a building can carry a fragment: time stops, she shows the object, then has a fragment laid. Arena only, never online. */
  const LESSON = 'harmonie', LOOK_T = 2;   // LOOK_T: s to see the building stand before she speaks
  /* The view: the object on the left, clear of the HUD, her sheet on the right (below on a phone held upright), and room for a building `far` from the Sanctuary. */
  function look(far) {
    const W = window.innerWidth, H = window.innerHeight, x = player().sanctuaire.x, w = H > W ? defaultZoom(W) : Math.min(ZOOM_MAX, Math.max(defaultZoom(W) * (H < 540 ? 1.35 : far ? 0.8 : 0.6), far * MAP.sx / 0.36));
    return { x: x + (W / H < 0.8 ? Math.min(far, 150) / 2 - (far ? 8 : 0) : 0.28 * w / MAP.sx), y: LANE_Y - 40, width: w };
  }
  let stands = 0;
  const first = () => world.buildings.find((b) => carriesFragment(b, player().side));
  const taught = () => !!world.war || !!world.duel || !!world.sandbox || !!world.tryout || !!window.PowerDemo || MFProgress.told(LESSON);
  function lesson() {   // true while it is still to come
    if (taught() || Tutorial.active() || world.state === 'over' || !first() || !free().length) { stands = 0; return false; }
    if (!idle()) return true;
    if (!stands) stands = T; if (T - stands < LOOK_T) return true;
    const temple = () => player().sanctuaire, laid = () => player().fragments.some((f) => f.b || f.spent);
    const over = (e) => ({ x: e.x, y: e.y, h: top(e) + (e === temple() ? 1.6 : 0) }), item = () => { const f = free()[0]; return over(f ? place(player(), f) : temple()); };
    asked = true; stands = 0;
    Tutorial.brief({ sub: () => tr('Nouveauté'), skip: () => tr('Passer cette leçon'), done: () => MFProgress.tell(LESSON), steps: [
      { title: () => tr("L'Harmonie des sphères"), right: true, aloft: true, cam: () => look(0), pin: item,
        text: () => [fill(tr("{0} : cet objet appartient à un dieu, qui l'a laissé tomber sur votre Sanctuaire, en deux fragments."), skyOf(player()).name()), tr("Percuté assez fort, il émet une vibration divine. Posez un fragment sur un de vos bâtiments : si l'ennemi détruit ce bâtiment, la vibration balaie ses créatures alentour, même les plus fortes.")] },
      { title: () => tr('Poser un fragment'), right: true, aloft: true, allow: {}, cam: () => look(first().x - temple().x), pin: () => (grab && first() ? over(grab.target || first()) : item()),
        text: () => [Tutorial.touch() ? tr("Touchez l'objet, puis le bâtiment à protéger. Vous pouvez aussi l'y glisser.") : tr("Cliquez sur l'objet, puis sur le bâtiment à protéger. Vous pouvez aussi l'y glisser."), fill(tr("L'autre fragment peut rester au Sanctuaire : il résonnera quand celui-ci tombera à {0} % de ses PV."), Math.round(CFG.harmony.at[0] * 100))],
        goals: () => [[tr('Poser un fragment sur un bâtiment'), laid]] }] });
    return false;
  }
  function news() {   // what just happened, said once
    const p = player();
    for (const o of world.powers) if (o.kind === 'harmonie' && o.phase === 'run' && !broken.has(o.id)) {
      broken.add(o.id); const K = skyOf(world.players[o.side]); words.push({ x: o.x, y: o.y, h: height(o), text: K.word(), c: K.light[1], t: T });
      toast(fill(MFUI.watch || o.side === p.side ? tr("{0} ! L'harmonie des sphères balaie les envahisseurs.") : tr("{0} ! L'harmonie des sphères balaie vos créatures."), K.word())); MFUI.toastT = 5;
    }
    p.fragments.forEach((f, i) => { if (!MFUI.watch && back[i] && !f.b && !f.spent && !(world.war ? warBuildings(world.war, p.seat) : world.buildings).some((b) => b.id === back[i] && !b.dead)) { toast(tr('Le fragment revient au Sanctuaire.')); MFUI.toastT = 3; } back[i] = f.b; });
    if (!MFUI.watch && !lesson() && home() && !MFSettings.get('harmonyTold') && !asked && world.t > 20 && MFUI.toastT <= 0 && world.buildings.some((b) => b.side === p.side && !b.dead)) { asked = true; toast(tr("Touchez l'objet qui flotte sur votre Sanctuaire, puis un bâtiment à protéger.")); MFUI.toastT = 8; }
  }
  let asked = false;
  function sync() {   // every frame, after the placement cursor
    if ((world.war || world) !== of) { of = world.war || world; grab = null; seen.clear(); words = []; broken.clear(); back = [0, 0]; asked = false; stands = 0; }
    if (!on()) { grab = null; return; }
    if (MFUI.mode === 'play') news();
    if (grab && (!idle() || player().fragments[grab.i].spent)) grab = null;
    if (grab && grab.mode !== 'press') { aim(); hud.style.cursor = 'grabbing'; } else if (grab || (idle() && MFUI.mx >= 0 && !MFUI.overHud && under() >= 0)) hud.style.cursor = 'grab';
  }
  return { scene: scene3, height, holds, down, move, up, cancel, busy: () => !!grab, pressing: () => !!grab && grab.mode === 'press', held: () => !!grab && grab.mode === 'held', button, tip, press, sign, marks, tips, sync, spot: spotOf };
})();
