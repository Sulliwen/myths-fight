/* =====================================================================
 * Myths Fight 3D — roads3d.js
 * Shows a match with several roads (js/war.js, docs/06 §2bis). The rest of the display only knows one road, `world`: here is what lets it go on.
 *   - Every road keeps its own objects (creatures, buildings, shots, effects) in a group of its own. enter(r) hands them to render3d.js, with the world they belong to.
 *   - The road in focus always lies at the origin, straight: aiming, cards, selection and HUD work on it as in a duel. The others, and the ground, are laid out around it.
 *   - Changing the focus moves everything at once, camera included: nothing jumps on the screen. The camera then glides, if it was asked to.
 * Loaded after powers3d.js and skills3d.js ; `world`, `MFUI` come from main3d.js.
 * ===================================================================== */
const War3D = (function () {
  let war = null, seat = 0, focus = 0, list = [], first = null, glide = null, tilt = null, me = null;   // glide: where the camera is going ; tilt: the angle it leans back to (« level »)
  let now = 0;   // the road whose objects are in hand
  /* The colour of whoever holds this side of the road in hand (js3d/war-ui.js). */
  const tint = (side) => WarUI.colorOf(war.map.roads[now][side === 'left' ? 0 : 1]);
  const on = () => !!war, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  const turn = (x, z, a) => ({ x: x * Math.cos(a) + z * Math.sin(a), z: z * Math.cos(a) - x * Math.sin(a) });   // as rotation.y
  const toMap = (p, x, z) => { const q = turn(x, z, p.a); return { x: q.x + p.x, z: q.z + p.z }; }, toRoad = (p, x, z) => turn(x - p.x, z - p.z, -p.a);

  /* The objects of one road, under the names render3d.js gives them. */
  function hold() { return { U3: U3, B3: B3, P3: P3, BEAM3: BEAM3, CRI3: CRI3, WALL3: WALL3, GAZE3: GAZE3, COIL3: COIL3, DEAD3: DEAD3, PFX: PFX, sanc3: sanc3, selectables: selectables, powers: Powers3D, root: stage }; }
  function fresh(powers) { return { U3: new Map(), B3: new Map(), P3: new Map(), BEAM3: new Map(), CRI3: new Map(), WALL3: new Map(), GAZE3: new Map(), COIL3: new Map(), DEAD3: [], PFX: { ring: [], debris: [], strike: [] }, sanc3: {}, selectables: [], powers: powers, root: new THREE.Group() }; }
  function use(c) { U3 = c.U3; B3 = c.B3; P3 = c.P3; BEAM3 = c.BEAM3; CRI3 = c.CRI3; WALL3 = c.WALL3; GAZE3 = c.GAZE3; COIL3 = c.COIL3; DEAD3 = c.DEAD3; PFX = c.PFX; sanc3 = c.sanc3; selectables = c.selectables; Powers3D = c.powers; scene = c.root; }
  function enter(r) { const c = list[r]; now = r; use(c); world = war.roads[r]; MFUI.controlledSide = c.side; roadMatrix = r === focus ? null : c.matrix; roadAside = r !== focus; }
  function back() { enter(focus); scene = stage; }

  function start(w, mySeat) {
    stop(); war = w; seat = mySeat; me = w.seats[seat]; MFUI.seat = seat; first = hold(); focus = me.held[0]; glide = null;
    list = w.roads.map((_, r) => {
      const c = fresh(r ? makePowers3D(first.powers.shared) : first.powers), v = me.views[r]; c.side = v ? v.side : 'left'; c.place = w.map.place[r]; c.matrix = new THREE.Matrix4();
      c.root.name = 'road' + r; stage.add(c.root); return c;
    });
    w.hook = (r) => { enter(r); simQuiet = quiet || r !== focus; };
    lay(); back();
  }
  function stop() {
    glide = tilt = null; if (!war) return; war.hook = null;
    for (const c of list) { stage.remove(c.root); c.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
    war = me = null; list = []; roadMatrix = null; roadAside = false; MFUI.seat = null; use(first); scene = stage;
  }
  /* Where everything lies, seen from the road in focus. */
  function lay() {
    const f = list[focus].place;
    list.forEach((c) => { const q = toRoad(f, c.place.x, c.place.z); c.root.position.set(q.x, 0, q.z); c.root.rotation.y = c.place.a - f.a; c.root.updateMatrix(); c.matrix.copy(c.root.matrix); });
    if (TERRAIN.group) { const q = toRoad(f, 0, 0); TERRAIN.group.position.set(q.x, 0, q.z); TERRAIN.group.rotation.y = -f.a; }
  }

  /* Another road in focus. The camera keeps looking at the same spot ; `go`: then it glides to the road, and to `x` along it when given. */
  function look(r, go, x) {
    if (!war && go) { camYaw = wrap(camYaw); glide = { x: framedPanX(x || 0, zoom), z: 0, yaw: 0 }; }   // one road: only the camera moves
    if (!war || !list[r]) return; camYaw = wrap(camYaw);
    if (r !== focus) {
      const a = list[focus].place, b = list[r].place, t = toMap(a, panX, panZ), q = toRoad(b, t.x, t.z);
      camYaw = wrap(camYaw + a.a - b.a); panX = q.x; panZ = q.z; focus = r; lay(); back(); fitCamera(); placeCamera();
      const s = MFUI.selected; if (s && !war.roads[r].buildings.includes(s) && !war.roads[r].units.includes(s)) { MFUI.selected = null; MFUI.group = null; }
      MFUI.abilityMode = null; Harmony3D.cancel(); MFUI.aim = null; hideGhost(); if (raHand) raHand = null;
    }
    const v = me.views[r], turned = Math.abs(camYaw) > 0.4;
    glide = go ? { x: x != null ? framedPanX(x, zoom) : war.map.siege || war.map.double != null || turned ? framedPanX(v ? wx(v.sanctuaire.x) : 0, zoom) : panX, z: 0, yaw: 0 } : null;
  }
  /* The roads this player builds on, still open, those of his allies included: [{ r, world, view, x, z, a }], the last three being where the road lies, seen from the one in focus. */
  const mine = () => (!war ? [] : list.map((_, r) => r).filter((r) => me.views[r] && !war.roads[r].shut).map((r) => { const g = list[r].root; return { r: r, world: war.roads[r], view: me.views[r], x: g.position.x, z: g.position.z, a: g.rotation.y }; }));
  /* The road under the pointer takes the focus, and the view does not move: a card, a power or a click goes to any road in sight, not only to the one the camera hangs over.
   * `all`: the roads of the others too (to look at what stands there) ; else those where this player may act. */
  function point(all) {   // a road that is shut can still be looked at, and its buildings pulled down
    if (!war || MFUI.aim || MFUI.pull || MFUI.overHud || Move3D.held()) return; const g = pickGround(MFUI.nx, MFUI.ny); if (!g) return;
    const t = toMap(list[focus].place, wx(g.x), wz(g.y)), open = (r) => all || (me.views[r] && !war.roads[r].shut), far = (r) => { const q = toRoad(list[r].place, t.x, t.z); return Math.hypot(Math.max(0, Math.abs(q.x) - SANCTUARY_PAN), q.z); };
    let best = focus, bd = open(focus) ? far(focus) - 0.5 : Infinity; list.forEach((_, r) => { if (r === focus || !open(r)) return; const d = far(r); if (d < bd) { bd = d; best = r; } });
    if (best === focus) return;
    const way = glide, a = list[focus].place, b = list[best].place; look(best, false); list[best].root.updateMatrixWorld(true);   // read by pickEntity before the next image
    if (way) { const m = toMap(a, way.x || 0, way.z), q = toRoad(b, m.x, m.z); glide = { x: way.x == null ? null : q.x, z: q.z, yaw: camYaw + wrap(way.yaw + a.a - b.a - camYaw) }; }   // a move under way goes on
  }
  /* What is selected keeps its road in focus as long as it is on the screen. */
  function watched() { const s = MFUI.selected; if (!s || s.x == null) return false; const p = project(s.x, s.y, 1); return p.vis && p.x > 0 && p.x < VW && p.y > 0 && p.y < VH; }
  /* The road the camera hangs over takes the focus by itself. */
  function follow() {
    if (glide || Harmony3D.busy() || MFUI.aim || MFUI.pull || MFUI.placing || MFUI.divineMode !== null || Cards3D.busy() || watched()) return;
    const t = toMap(list[focus].place, panX, panZ), far = (c) => { const q = toRoad(c.place, t.x, t.z); return Math.hypot(Math.max(0, Math.abs(q.x) - SANCTUARY_PAN), q.z); };
    let best = focus, bd = far(list[focus]) - 2; list.forEach((c, r) => { const d = far(c); if (d < bd) { bd = d; best = r; } });
    if (best !== focus) look(best, false);
  }
  /* The player moves the view while it glides: it stops going there, but a turn begun is always finished. */
  function free() { if (glide) glide.x = null; }
  /* Back to the first angle: the road level, the usual tilt (docs/01). The view keeps its zoom and what it looks at, or slides just enough to stay within the map as that angle shows it. */
  const LOOSE = 0.05;   // rad: below that, the view is not worth straightening
  const tilted = () => Math.abs(wrap(camYaw)) > LOOSE || Math.abs(camPitch - CAM_PITCH_DEF) > LOOSE;
  function level() {
    const x = panX, z = panZ, p = camPitch, way = glide && glide.x != null ? glide : null;
    camYaw = wrap(camYaw); camPitch = CAM_PITCH_DEF; fitCamera(); clampPan(); const to = { x: panX, z: panZ }; panX = x; panZ = z; camPitch = p; fitCamera();
    glide = way || { x: Math.hypot(to.x - x, to.z - z) > 0.01 ? to.x : null, z: to.z, yaw: 0 }; glide.yaw = 0; tilt = CAM_PITCH_DEF;
  }
  /* The player turns the view by hand: whatever was turning it stops. */
  function release() { glide = tilt = null; }
  /* The camera hangs over a spot of the map at once, turned as it is. */
  function seek(X, Z) { free(); const q = war ? toRoad(list[focus].place, X, Z) : { x: X, z: Z }; panX = q.x; panZ = q.z; clampPan(); fitCamera(); }
  /* How far the camera may go: the whole map. */
  function clampView(maxX, maxZ) {
    const f = list[focus].place, t = toMap(f, panX, panZ);
    if (war.map.siege) { const d = Math.hypot(t.x, t.z), max = 62; if (d > max) { t.x *= max / d; t.z *= max / d; } }
    else {
      const xs = list.map((c) => c.place.x), zs = list.map((c) => c.place.z);
      t.x = clamp(t.x, Math.min(...xs) - maxX, Math.max(...xs) + maxX); t.z = clamp(t.z, Math.min(...zs) - maxZ, Math.max(...zs) + maxZ);
    }
    const q = toRoad(f, t.x, t.z); panX = q.x; panZ = q.z;
  }

  /* Seen as another player (a watcher only). `go`: the camera goes to their road. */
  function sit(s, go) {
    if (!war || !war.seats[s]) return; seat = s; me = war.seats[s]; MFUI.seat = s; list.forEach((c, r) => { const v = me.views[r]; c.side = v ? v.side : 'left'; }); back();
    if (go && !me.views[focus]) look(me.held[0], true);
  }
  function drift(rdt) {
    const k = 1 - Math.exp(-6 * rdt); if (tilt != null) { camPitch += (tilt - camPitch) * k; if (Math.abs(tilt - camPitch) < 0.0025) { camPitch = tilt; tilt = null; } fitCamera(); }
    if (!glide) return; const far = glide.x == null ? 0 : Math.abs(glide.x - panX) + Math.abs(glide.z - panZ); if (glide.x != null) { panX += (glide.x - panX) * k; panZ += (glide.z - panZ) * k; } camYaw += (glide.yaw - camYaw) * k;
    if (far + Math.abs(glide.yaw - camYaw) * 20 < 0.05) { camYaw = glide.yaw; glide = null; } fitCamera();
  }
  /* Every road drawn, the one in focus last: it leaves its own objects in place for the rest of the image. */
  function sync(t, dt, rdt) {
    if (glide || tilt != null) drift(rdt); else follow(); handOver();
    for (let r = 0; r < list.length; r++) if (r !== focus) one(r, t, dt);
    one(focus, t, dt); back();
  }
  /* A creature that left a road for the other one, to defend its Sanctuary (js/war.js): its body goes with it, turned as it was. */
  function handOver() {
    war.roads.forEach((w, r) => { for (const u of w.units) if (u.crossed) {
      if (list[r].U3.has(u.id)) continue; const from = list.find((c) => c.U3.has(u.id)); if (!from) continue;
      const o = from.U3.get(u.id); from.U3.delete(u.id); list[r].U3.set(u.id, o); list[r].root.add(o.group); if (o.model) o.model.rotation.y += from.root.rotation.y - list[r].root.rotation.y;
    } });
  }
  function one(r, t, dt) {
    enter(r); const g = list[r].root, x = g.position.x, z = g.position.z, a = g.rotation.y;
    g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld();   // bones and hands are read where they would be on the road in focus
    syncScene(world, t, dt); updateProjFX(dt);
    for (const side of ['left', 'right']) sanc3[side].group.visible = !twin(r, side) && !world.players[side].out;
    g.position.set(x, 0, z); g.rotation.y = a;
  }
  /* The Sanctuary of a player with two roads is drawn once. */
  const twin = (r, side) => war.seats[war.map.roads[r][side === 'left' ? 0 : 1]].held[0] !== r;
  /* Does something on every other road: life bars. */
  function others(fn) { for (let r = 0; r < list.length; r++) if (r !== focus) { enter(r); fn(); } back(); }
  function each(fn) { if (!war) { fn(); return; } for (let r = 0; r < list.length; r++) { enter(r); fn(); } back(); }

  let quiet = false;
  function step(dt, hush) { quiet = !!hush; stepWar(war, dt); back(); simQuiet = !!hush; }
  /* The road under a point of the ground given on the road in focus (simulation units), or -1 when it is that one. */
  function roadAt(x, y) {
    if (!war || (Math.abs(wz(y)) < MAP_WORLD_D_HALF + 1 && Math.abs(wx(x)) < MAP_WORLD_W / 2)) return -1;
    const t = toMap(list[focus].place, wx(x), wz(y)); return list.findIndex((c, r) => { const q = toRoad(c.place, t.x, t.z); return r !== focus && Math.abs(q.z) < MAP_WORLD_D_HALF && Math.abs(q.x) < MAP_WORLD_W / 2; });
  }
  return { on, tint, sit, mine, point, level, tilted, release, yaw: () => (war ? camYaw + list[focus].place.a : 0), start, stop, look, seek, sync, step, others, each, clampView, roadAt, lay, war: () => war, seat: () => seat, me: () => me, focus: () => focus, halt: free, drift, heading: () => (glide ? glide.yaw : camYaw) + (war ? list[focus].place.a : 0), home: () => { if (war) look(me.held.find((r) => !war.roads[r].shut) != null ? me.held.find((r) => !war.roads[r].shut) : me.held[0], false); } };
})();
