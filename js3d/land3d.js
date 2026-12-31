/* =====================================================================
 * Myths Fight 3D — land3d.js
 * The land of a match (docs/07 « Terrain »): one real place per people, on each side of a border river. The ground and the water are painted by land-shader.js.
 *   Olympe  the terraces below Mount Olympus     · Khemet  the black land of the Nile and the red land beyond
 *   Asgard  the plain of Idavoll in the thaw     · Svarga  the garden of Nandana at the foot of Mount Meru
 * The playable area is flat at y = 0, nothing tall stands between the camera and the road, building zones and courts stay empty, planting is seeded.
 * Several roads (js/war.js): each spot belongs to the nearest road, `nearest` gives its place along it.
 * Tools (noise, painted geometries, layout): terrain3d.js.
 * ===================================================================== */
const Land3D = (function () {
  const LEVEL = -0.42;   // water level
  const LAKE_DEEP = ROAD_GAP / 2 - 8.7;   // half depth of the lake between two parallel roads: it starts just past the edge of each road, hence the limit of the towers (towerZones, js/data.js)
  let bend = false;      // three roads in a triangle: their rivers straighten up to meet in the middle (uBend in land-shader.js)
  const river = (z) => riverX(z) * (bend ? 1 - _sm(8, 25, -z) : 1);
  const hills = {   // relief outside the playable area; d = distance to it
    olympe(x, z, d) { const h = _sm(0, 30, d) * (3 + 12 * _fbm(x * 0.03 + 3, z * 0.03 + 9, 1)) + _sm(24, 70, d) * 9; const s = 1.5, k = Math.floor(h / s); return s * (k + _sm(0.72, 1, h / s - k)); },   // dry-stone terraces
    khemet(x, z, d) { const w = z * 0.16 + 1.7 * Math.sin(x * 0.045) + 2 * _fbm(x * 0.02, z * 0.02, 5), f = w - Math.floor(w), crest = f < 0.72 ? _sm(0, 0.72, f) : 1 - _sm(0.72, 1, f); return _sm(2, 24, d) * (0.6 + 3.4 * crest * (0.4 + _fbm(x * 0.03, z * 0.03, 8)) + 2.5 * _sm(20, 60, d)); },
    asgard(x, z, d) { return _sm(0, 22, d) * (1.5 + 10 * Math.pow(_fbm(x * 0.035 + 1, z * 0.035 + 4, 2), 1.5)) + _sm(20, 60, d) * 18 * _fbm(x * 0.02, z * 0.02, 6); },
    svarga(x, z, d) { const h = _sm(0, 28, d) * (2 + 9 * _fbm(x * 0.032 + 5, z * 0.032 + 2, 3)) + _sm(24, 70, d) * 7; const s = 1.0, k = Math.floor(h / s); return s * (k + _sm(0.62, 1, h / s - k)); },   // paddy terraces
  };
  /* Small lakes where rivers meet: L.lakes = [x, z, half width, half depth] ; how far inside the water, negative on land (same outline as `lake` in land-shader.js) */
  function lakeAt(X, Z, L) {
    let m = -1e3; for (const [x, z, rx, rz] of L.lakes) { const dx = (X - x) * rz / rx, dz = Z - z, a = Math.atan2(dz, dx); m = Math.max(m, rz * (1 + 0.07 * Math.sin(a * 3 + z) + 0.05 * Math.sin(a * 5 + 1)) - Math.hypot(dx, dz)); } return m;
  }
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  /* Spot of the map -> along the nearest road (x, z), its number r, and `gap`: how much farther the next road is */
  function nearest(X, Z, L) {
    const l = terrainLocal(X, Z, L); l.gap = 99; if (L.roads.length === 1) return l;
    const far = (R) => { const dx = X - R.x, dz = Z - R.z, lx = dx * R.c - dz * R.s; return Math.hypot(Math.max(0, Math.abs(lx) - MAP_WORLD_W / 2), dz * R.c + dx * R.s); };
    const own = far(L.roads[l.r]); L.roads.forEach((R, r) => { if (r !== l.r) l.gap = Math.min(l.gap, far(R) - own); }); return l;
  }
  function height(X, Z, L) {
    const l = nearest(X, Z, L), x = l.x, z = l.z, dx = Math.max(0, Math.abs(x) - L.flatX), dz = Math.max(0, Math.abs(z) - L.flatZ), off = x - river(z);
    const d = L.siege ? Math.min(...L.roads.map((R) => { const q = terrainOn(R, X, Z); return Math.hypot(Math.max(0, Math.abs(q.x) - L.flatX), Math.max(0, Math.abs(q.z) - L.flatZ)); })) : Math.hypot(dx, dz);   // triangle: the building grounds reach past the corner, flat all the way
    let h = d > 0 ? hills[L.ids[l.r * 2 + (off > 0 ? 1 : 0)]](X, Z, d) * _sm(0, 14, l.gap) : 0;   // flat where the lands of two roads meet
    const bank = 1 - _sm(1.7, 4.4 + 0.35 * dz, Math.abs(off)); if (bank > 0) h = h * (1 - bank) - 1.15 * bank;
    if (L.between) { const b = 1 - _sm(1.5, 2.9 + 0.35 * dx, L.between(X, Z)); if (b > 0) h = Math.min(h, h * (1 - b) - 1.15 * b); }
    if (L.lakes.length) { const k = lakeAt(X, Z, L); if (k > -9) { const e = smax(Math.max(3.25 - Math.abs(off), L.between ? 2.35 - L.between(X, Z) : -99), k, 2.5), b = 1 - _sm(-1.6, 1.1, -e); if (b > 0) h = Math.min(h, h * (1 - b) - 1.15 * b); } }
    return h;
  }

  /* --- Models: one file per people (LAND_MODELS in models.js, sculpted by assets/models/sources/decor), one node per model. `name` seen near, `name_far` far away and with
   * the light scenery ; `name2` = a second shape of the same plant or stone. Until its file has come, a land has its ground and its water only ; it is built again when it comes. */
  const kits = {}, WHITE = new THREE.Color(1, 1, 1);
  function props(fac, root) { const k = kits[fac] = {}; root.traverse((o) => { if (o.isMesh) k[o.name] = o.geometry; }); }
  const model = (K, name, far) => { const k = kits[K] || {}; return (far && k[name + '_far']) || k[name]; };

  /* what grows where: river edge, open ground, woods (kind, weight) */
  const FLORA = {
    olympe: { edge: ['reed', 'reed', 'oleander'], open: ['meadow', 'meadow', 'meadow', 'lavender', 'oleander', 'boulder'], wood: ['olive', 'olive', 'olive', 'cypress', 'umbrella'], relic: 'column' },
    khemet: { edge: ['papyrus', 'papyrus', 'reed'], open: ['meadow', 'boulder', 'pebble', 'pebble'], wood: ['datepalm', 'doum', 'datepalm', 'acacia'], relic: 'obelisk', wayTurn: 1 },
    asgard: { edge: ['reed', 'boulder'], open: ['meadow', 'meadow', 'heather', 'heather', 'boulder'], wood: ['pine', 'pineSnow', 'pineSnow', 'birch', 'birch'], relic: 'runestone' },
    svarga: { edge: ['reed', 'hibiscus', 'bamboo'], open: ['meadow', 'meadow', 'meadow', 'hibiscus', 'boulder'], wood: ['banyan', 'flame', 'cocopalm', 'bamboo', 'banyan'], relic: 'stupa' },
  };
  const LOW = { meadow: 1, lavender: 1, reed: 1, lotus: 1, pebble: 1, heather: 1 };

  const landLite = () => Graphics3D.value('decor') === 'leger';   // js3d/graphics3d.js
  function build(world) {
    const war = world.war, roads = terrainRoads(world), ids = war ? war.roads.flatMap((w) => [w.players.left.faction, w.players.right.faction]) : [landOf(world, 'left'), landOf(world, 'right')];
    const lite = landLite(), key = 'land|' + (war ? war.kind : wideGround(world) ? 'wide' : '') + '|' + ids.map((f) => f + (kits[f] ? '' : '?')).join('|') + (lite ? '|lite' : ''); if (TERRAIN.key === key) return; disposeTerrain(); TERRAIN.key = key; const t0 = performance.now();
    const L = terrainLayout(world); L.roads = roads; L.ids = ids; const F = (s) => ids[s], H = (x, z) => height(x, z, L), seed = ids.reduce((a, f) => a * 7 + LAND_KINDS.indexOf(f), 5), grp = new THREE.Group(); grp.name = 'terrain';
    const span = (k) => { const l = roads.map((R) => R[k]); return [(Math.min(...l) + Math.max(...l)) / 2, (Math.max(...l) - Math.min(...l)) / 2]; }, [mx, ex] = span('x'), [mz, ez] = span('z');   // middle and half size of the lot of roads
    const mids = war && war.map.rows ? roads.slice(1).map((R, i) => (R.z + roads[i].z) / 2) : [], siege = !!(war && war.map.siege); bend = siege;
    if (mids.length) L.between = (x, z) => Math.min(...mids.map((m) => Math.abs(z - m - 0.7 * Math.sin(x * 0.09) - 0.4 * Math.sin(x * 0.21 + 2))));   // same curve as in land-shader.js
    const heart = (riverX(18) + riverX(-18)) / 2;   // where the two halves of the road's river come out
    L.lakes = siege ? [[roads.reduce((a, R) => a + R.x / 3, 0), roads.reduce((a, R) => a + R.z / 3, 0), 11.5, 11.5]] : mids.map((m) => [heart, m + 0.7 * Math.sin(heart * 0.09) + 0.4 * Math.sin(heart * 0.21 + 2), 13.5, LAKE_DEEP]);
    const RM = roads.map((R) => _tm(R.x, 0, R.z, 0, R.a, 0)), toMap = (r, x, z) => { const R = roads[r]; return [R.x + x * R.c + z * R.s, R.z + z * R.c - x * R.s]; };
    /* a Sanctuary shared by two roads has one court, turned like the first road of its player */
    const home = (s) => { if (!war) return s; const seat = war.map.roads[s >> 1][s % 2], r = war.seats[seat].held[0]; return r * 2 + war.map.roads[r].indexOf(seat); }, court = (s) => { const q = home(s), d = q % 2 ? -1 : 1, R = roads[q >> 1], [x, z] = toMap(q >> 1, L.sanc[q % 2], 0); return new THREE.Vector4(x, z, d * R.c, d * R.s); };
    if (siege) { L.zones = L.zones.filter((z) => z.z0 > 0).map((z) => Object.assign({}, z, { z1: wz(STRIP_DEEP) })); L.flatZ = wz(STRIP_DEEP) + 5; L.siege = true; }   // nothing is built inside the triangle, and twice as deep outside
    const pad = (l, n, v) => l.concat(Array(Math.max(0, n - l.length)).fill(v)), V3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }, sides = ids.map((_, s) => s);
    const uni = { uP: { value: pad(ids.flatMap((f) => LAND_PAL[f].map(V3)), 114, new THREE.Vector3()) }, uK: { value: pad(ids.map((f) => LAND_KINDS.indexOf(f)), 6, 0) }, uR: { value: pad(roads.map((R) => new THREE.Vector4(R.x, R.z, R.c, R.s)), 3, new THREE.Vector4()) }, uC: { value: pad(sides.map(court), 6, new THREE.Vector4()) },
      uN: { value: roads.length }, uM: { value: mids.length }, uMid: { value: pad(mids, 2, 0) }, uHalfW: { value: MAP_WORLD_W / 2 }, uZ: { value: pad(L.zones.map((z) => new THREE.Vector4(z.x0, z.x1, z.z0, z.z1)), 4, new THREE.Vector4(1, 0, 1, 0)) },
      uSanc: { value: new THREE.Vector2(L.sanc[0], L.sanc[1]) }, uRoad: { value: L.roadHalf }, uEnd: { value: L.roadEnd }, uTime: { value: 0 }, uL: { value: pad(L.lakes.map((q) => new THREE.Vector4(...q)), 2, new THREE.Vector4(0, 0, 1, 1)) }, uNL: { value: L.lakes.length }, uLite: { value: lite ? 1 : 0 }, uBend: { value: siege ? 1 : 0 } };
    const land = landMaterial('land', uni), vc = sculptPaint(); TERRAIN.mats = [land, vc];

    /* ground (smooth, shared vertices) + flat strip carrying the road over the bridge */
    const axis = (lim, cut, mid) => { const a = [], st = lite ? 1.6 : 1.15; for (let v = 0; v < lim;) { a.push(v); v += v < cut ? st : 3.2; } a.push(lim); return a.slice(1).reverse().map((v) => mid - v).concat(a.map((v) => mid + v)); };
    const xs = axis(150 + ex, L.flatX + 34 + ex, mx), zs = axis(110 + ez, L.flatZ + 34 + ez, mz), nx = xs.length, pos = [], idx = [];
    for (const z of zs) for (const x of xs) pos.push(x, H(x, z), z);
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, land); ground.receiveShadow = true; ground.onBeforeRender = () => { uni.uTime.value = performance.now() / 1000; }; grp.add(ground);
    RM.forEach((m) => { const sg = new THREE.PlaneGeometry(8.2, L.roadHalf * 2 + 0.7); sg.rotateX(-Math.PI / 2); sg.translate(river(0), 0.015, 0); sg.applyMatrix4(m); const strip = new THREE.Mesh(sg, land); strip.receiveShadow = true; grp.add(strip); });

    if (lite) { const B = bakeLand(uni, grp.children.slice(), [[mx - ex - 62, mz - ez - 34, 124 + 2 * ex, 68 + 2 * ez], [mx - ex - 150, mz - ez - 110, 300 + 2 * ex, 220 + 2 * ez]]); for (const o of grp.children) o.material = B.material; TERRAIN.mats.push(B.material, ...B.maps); }

    /* water: one sheet, seen wherever the ground goes below it */
    { const wg = new THREE.PlaneGeometry(2 * (150 + ex), 2 * (110 + ez)); wg.rotateX(-Math.PI / 2); wg.translate(mx, LEVEL, mz); const m = landMaterial('water', uni), w = new THREE.Mesh(wg, m); w.receiveShadow = true; w.renderOrder = 1; grp.add(w); TERRAIN.mats.push(m); }

    /* bridge: each half built by its people */
    const set = (geo, m, x, y, z, ry, sc) => { if (!geo) return null; const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry || 0; o.scale.setScalar(sc || 1); grp.add(o); return o; }, solid = (o) => { if (o) o.castShadow = o.receiveShadow = true; };
    roads.forEach((R, r) => [0, 1].forEach((e) => { const [x, z] = toMap(r, river(0), 0); solid(set(model(F(r * 2 + e), 'bridge'), vc, x, 0, z, R.a + (e ? 0 : Math.PI))); }));

    /* planting: woods in groves with clearings, drifts of flowers, the bank; the road, zones and courts stay free */
    const inst = {}, put = (s, kind, x, z, k, ry, y) => { const near = Math.abs(x - mx) < 62 + ex && Math.abs(z - mz) < 34 + ez, two = model(F(s), kind + '2') && _th(Math.round(x * 9), Math.round(z * 9), 4) < (kind === 'meadow' ? 0.3 : 0.5), id = [s, kind + (two ? '2' : ''), near ? 1 : 0].join('|'); (inst[id] = inst[id] || []).push([x, y == null ? H(x, z) - 0.04 : y, z, k, ry]); };
    const courts = sides.map(court), rnd = makeRNG(seed * 101 + 9), zN = -(L.flatZ + 6.5), lm = [-30, 30], free = (r) => !siege && toMap(r, 0, 0)[1] <= mz - ez + 1;   // centre of the landmarks of each half ; only behind the first row
    const cell = 1.75; for (let gx = mx - ex - 112; gx < mx + ex + 112; gx += cell) for (let gz = mz - ez - 74; gz < mz + ez + 74; gz += cell) {
      const X = gx + rnd() * cell, Z = gz + rnd() * cell, l = nearest(X, Z, L), x = l.x, z = l.z, r1 = rnd(), r2 = rnd(), r3 = rnd(), ry = r3 * 6.28, ax = Math.abs(x), az = Math.abs(z), rd = Math.abs(x - river(z)), e = x > river(z) ? 1 : 0, s = l.r * 2 + e, mid = L.between ? L.between(X, Z) : 99, K = F(s), fl = FLORA[K], pick = (a) => a[Math.floor(r2 * a.length)];
      const out = Math.max(ax - L.flatX, az - L.flatZ); if (out > 16 && r3 < 0.45) continue; if (lite && r2 * 7.3 % 1 < (out > 10 ? 0.75 : 0.45)) continue;   // sparser far away, and with the light scenery
      if (az < L.roadHalf + 1.1 && ax < L.roadEnd + 3) continue; if (roads.some((R) => { const q = terrainOn(R, X, Z); return _inZone(q.x, q.z, L, 0.7); }) || courts.some((q) => Math.hypot(X - q.x, Z - q.y) < 9.2)) continue;
      const lk = L.lakes.length ? lakeAt(X, Z, L) : -99;
      if (lk > 0) { if (lk > 0.7 && lk < 2.6 && r1 < (K === 'khemet' || K === 'svarga' ? 0.3 : 0.07)) put(s, 'lotus', X, Z, 0.8 + r2 * 0.6, ry, LEVEL + 0.03); continue; }
      if (lk > -2 && rd > 3.4 && mid > 2.6) { if (lk < -0.4 && r1 < 0.6) { const k = pick(fl.edge); put(s, k === 'bamboo' ? 'reed' : k, X, Z, 0.8 + r3 * 0.5, ry); } continue; }
      if (mid < 3) { if (mid > 2.2 && r1 < 0.4) put(s, 'reed', X, Z, 0.8 + r3 * 0.5, ry); continue; }
      if (free(l.r) && Math.hypot((x - lm[e]) / 1.5, z - zN) < 5.6) { if (r1 < 0.35) put(s, 'meadow', X, Z, 0.8 + r2 * 0.6, ry); continue; }
      const w = 0.12 * Math.max(0, az - 22);
      if (rd < 3.1 + w) { if (rd > 1.7 && r1 < (K === 'khemet' || K === 'svarga' ? 0.22 : 0.05)) put(s, 'lotus', X, Z, 0.8 + r2 * 0.6, ry, LEVEL + 0.03); continue; }
      if (rd < 4.9 + w) { if (az > L.roadHalf + 1.6 && r1 < 0.62) { let k = pick(fl.edge); if (k === 'bamboo' && z > 0) k = 'reed'; put(s, k, X, Z, 0.8 + r3 * 0.5, ry); } continue; }
      const grove = _fbm(X * 0.075 + 40, Z * 0.075 + e * 30, 91), front = (z > 0 || siege || !free(l.r)) && az < L.flatZ + 3;   // nothing tall in front of the road
      let tree = out > -2 ? _sm(0.44, 0.56, grove) * (out > 12 ? 0.5 : 0.62) : z < -9 && grove > 0.55 ? 0.3 : 0; if (front) tree = 0; if (K === 'khemet') tree *= rd < 16 ? 1.15 : 0.32;
      if (r1 < tree) { put(s, pick(fl.wood), X, Z, 0.95 + r3 * 0.6, ry); continue; }
      if (r1 > 0.994 && out > -3 && !front) { put(s, fl.relic, X, Z, 0.9 + r2 * 0.3, r2 * 0.8 - 0.4); continue; }
      const drift = _fbm(X * 0.12 + 9, Z * 0.12 + e * 12, 33), dens = (out > 14 ? 0.18 : 0.5) * _sm(0.36, 0.6, drift) * (K === 'khemet' && rd > 12 ? 0.25 : 1);
      if (r1 < tree + dens) { const k = pick(fl.open); put(s, k === 'boulder' && az < L.roadHalf + 2.6 ? 'meadow' : k, X, Z, 0.7 + r3 * 0.6, ry); } else if (r1 < tree + dens + 0.03) put(s, 'pebble', X, Z, 0.7 + r2, ry);
    }
    sides.forEach((s) => { const e = s % 2, r = s >> 1, d = e ? -1 : 1, way = 'way'; for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const turn = FLORA[F(s)].wayTurn, [x, z] = toMap(r, L.sanc[e] + d * (11.5 + i * 5.2), q * (L.roadHalf + (turn ? 1.05 : 0.95))); put(s, way, x, z, 1, roads[r].a + (turn ? q * Math.PI / 2 : e ? Math.PI : 0), 0); } });   // the sacred way ; wayTurn : its statues face those who walk on it (sphinxes, as at Karnak and Luxor)
    let n = 0; plants = []; site = null;
    for (const id in inst) { const [s, kind, near] = id.split('|'), shape = model(F(+s), kind, lite || near === '0'), list = inst[id]; if (!shape) continue; const im = new THREE.InstancedMesh(shape, vc, list.length), tint = new THREE.Color(), way = kind === 'way';
      list.forEach((q, i) => { im.setMatrixAt(i, _tm(q[0], q[1], q[2], 0, q[4], 0, q[3])); const k = way ? 1 : 0.86 + 0.26 * _th(Math.round(q[0] * 10), Math.round(q[2] * 10), 5), h = way ? 0 : (_th(Math.round(q[2] * 10), i, 8) - 0.5) * 0.09; tint.setRGB(k + h, k, k - h); im.setColorAt(i, tint); });
      list.forEach((q, i) => { if (near === '1') plants.push({ im, i, x: q[0], z: q[2], r: way ? 0.6 : LOW[kind.replace('2', '')] ? 0.15 : 0.9, gone: false }); });
      im.frustumCulled = false; im.castShadow = near === '1' && !LOW[kind.replace('2', '')]; im.receiveShadow = true; grp.add(im); n += list.length; }

    /* landmarks and horizon */
    sides.filter((s) => free(s >> 1)).forEach((s) => { const e = s % 2, K = F(s), d = e ? 1 : -1, [px, pz] = toMap(s >> 1, lm[e], zN);
      solid(set(model(K, 'temple'), vc, px - (K === 'khemet' ? 3 : 0), Math.max(0, Math.min(H(px, pz), 0.8)) - 0.05, pz - (K === 'khemet' ? 4 : 1), K === 'svarga' ? (e ? Math.PI + 0.35 : -0.35) : 0)); if (war) return;   // the stairs of Svarga look at the river
      const f = set(model(K, 'far'), vc, d * 50, 2, -92); if (f) f.scale.x = d;
      if (model(K, 'bifrost')) { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false }); set(model(K, 'bifrost'), m, d * 34, 0, -104); TERRAIN.mats.push(m); } });
    { const r = makeRNG(seed * 7 + 3), cm = sculptPaint({ emissive: new THREE.Color('#5a6470') }), many = {}, one = (K, name, m, ...q) => { const id = K + name; (many[id] = many[id] || { geo: model(K, name), m: m, l: [] }).l.push(_tm(...q)); }; TERRAIN.mats.push(cm);
      for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832 + (r() - 0.5) * 0.1, back = i % 2, R = (back ? 146 : 124) + r() * 10, x = mx + Math.cos(a) * (R + ex), z = mz + Math.sin(a) * (R * 0.92 + ez), l = terrainLocal(x, z, L), k = (back ? 1.05 : 0.62) + r() * 0.35; one(F(l.r * 2 + (l.x > 0 ? 1 : 0)), i % 3 ? 'mountain' : 'mountain2', vc, x, -2, z, 0, r() * 6, 0, k, k * (0.85 + r() * 0.35), k); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832 + r() * 0.2, R = 132 + r() * 26, k = 0.7 + r() * 0.8; one(F(i % 2), i % 3 ? 'cloud' : 'cloud2', cm, mx + Math.cos(a) * (R + ex), 34 + r() * 24, mz + Math.sin(a) * (R + ez), 0, -a + Math.PI / 2 + (r() - 0.5) * 0.5, 0, k * 1.2, k * 0.85, k); }
      for (const id in many) { const q = many[id]; if (!q.geo) continue; const im = new THREE.InstancedMesh(q.geo, q.m, q.l.length); q.l.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, WHITE); });   // a tint for all: three.js keeps one program for a material, with or without tints
        im.frustumCulled = false; grp.add(im); } }

    /* sky, haze, light: warm sun, cool shadows */
    { const lf = ids[0], rf = ids[1], raw = (h) => new THREE.Color(h), BL = TERRAIN_BIOMES[lf], BR = TERRAIN_BIOMES[rf], cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const q = cv.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 256), st = (o, c) => gr.addColorStop(o, '#' + c.getHexString()); const m = (i) => _mix(raw(BL.sky[i]), raw(BR.sky[i]), 0.5);
      st(0, m(0)); st(0.4, m(1)); st(0.72, _mix(m(2), raw('#ffe9cc'), 0.35)); st(1, m(2)); q.fillStyle = gr; q.fillRect(0, 0, 8, 256); if (stage.background && stage.background.dispose) stage.background.dispose(); stage.background = new THREE.CanvasTexture(cv);
      stage.fog.color.copy(_mix(raw(BL.fog), raw(BR.fog), 0.5)); setHaze(null, 78 + ez, 230 + ez + ex); hemiLight.groundColor.copy(_mix(raw(LAND_PAL[lf][0]), raw(LAND_PAL[rf][0]), 0.5).multiplyScalar(0.62)); }
    stage.add(grp); TERRAIN.group = grp; if (war) War3D.lay(); let tris = 0; grp.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
    TERRAIN.stats = { ms: Math.round(performance.now() - t0), instances: n, meshes: grp.children.length, tris: Math.round(tris) };
  }
  /* Plants, stones and statues of the road make way for the buildings, for as long as the match lasts. */
  let plants = [], site = null, known = 0; const _pm = new THREE.Matrix4(), _pp = new THREE.Vector3(), _pq = new THREE.Quaternion(), _ps = new THREE.Vector3();
  function clear(world) {
    const roads = world.war ? world.war.roads : [world], n = roads.reduce((a, w) => a + w.buildings.reduce((k, b) => Math.max(k, b.id), 0) * 1e3 + w.buildings.length, 0), first = world.war || world;
    if (site === first && known === n) return; const fresh = site !== first; site = first; known = n;
    const show = (p, on) => { p.im.getMatrixAt(p.i, _pm); if (on) p.im.setMatrixAt(p.i, p.m); else { p.m = _pm.clone(); _pm.decompose(_pp, _pq, _ps); p.im.setMatrixAt(p.i, _pm.compose(_pp, _pq, _ps.setScalar(1e-4))); } p.gone = !on; p.im.instanceMatrix.needsUpdate = true; };
    if (fresh) for (const p of plants) if (p.gone) show(p, true);
    terrainRoads(world).forEach((R, r) => { for (const b of roads[r].buildings) { const x = wx(b.x), z = wz(b.y), k = buildingSpan(b.facing), X = R.x + x * R.c + z * R.s, Z = R.z + z * R.c - x * R.s;
      for (const p of plants) { if (p.gone) continue; const dx = p.x - X, dz = p.z - Z; if (Math.abs(dx * R.c - dz * R.s) < 2.1 * k + p.r && Math.abs(dz * R.c + dx * R.s) < 2.1 * k + p.r) show(p, false); } } });
  }
  return { build: build, props: props, clear: clear };
})();
function ensureTerrain(world) { Land3D.build(world); Land3D.clear(world); }   // called at every image by syncScene ; rebuilt only when the match-up or the scenery level changes
document.getElementById('scene').addEventListener('webglcontextrestored', () => { TERRAIN.key = 'lost'; });   // the painted ground of the light scenery is lost with the graphics card
