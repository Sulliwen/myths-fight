/* =====================================================================
 * Myths Fight 3D — terrain3d.js
 * Procedural low-poly terrain, rebuilt for each match from the two factions in play (docs/07 « Terrain »).
 *
 *  - Each HALF of the map wears the biome of its camp (Olympe: ochre dry grass, olive & cypress, marble ruins ·
 *    Asgard: frosty tundra, snowy pines, rune stones · Khemet: sand, palms, sandstone obelisks · Svarga: jungle
 *    on red laterite, banyans, small stupas). The two biomes meet at the centre along a RIVER crossed by a
 *    stone BRIDGE (natural frontier of the no man's land).
 *  - The PLAYABLE area (lane + build zones + sanctuary plazas) is perfectly FLAT at y=0: units/buildings stand
 *    on y=0 and picking uses an invisible flat plane (`groundMesh`, render3d.js) → placement is unaffected by the
 *    relief. Relief (hills, valley, far mountains) only lives OUTSIDE that rectangle.
 *  - Everything is vertex-coloured flat-shaded geometry (no texture): crisp at any zoom, matches the faction
 *    building kits (docs/12). Decor is INSTANCED (one InstancedMesh per prop kind × side × near/far bucket).
 *  - Deterministic: placement uses a seeded hash RNG keyed on the faction pair (same match-up → same map).
 * Depends on render3d.js globals: scene, MAP, MAP_W, MAP_WORLD_W, MAP_WORLD_D_HALF, wx, wz, BUILD_ZONE, CFG.
 * ===================================================================== */

/* --- Biome palettes (faction → colours/props). Values are art-direction settings, « à équilibrer » visually. --- */
const TERRAIN_BIOMES = {
  olympe: {
    grass: ['#a3a35c', '#b1ad68', '#959a55'], earth: '#c09a64', zone: '#c7b88a', bed: '#b39a6e',
    road: ['#ccae80', '#c4a576', '#d1b68a'], rut: '#a3875c', slab: ['#e4ddcc', '#d6cdb9', '#ece6d8'], grout: '#9c8a6a',
    rock: ['#d8d1c1', '#c6bca8'], cliff: ['#cfc0a0', '#bba98a'], snowH: 99, snow: '#f2f0ea',
    mtn: ['#a7a89a', '#9a9a8e', '#b4ae98'], mtnSnow: 30,
    trees: ['olive', 'cypress'], bush: '#7f8c4e', tuft: '#8f9a4c', ruin: 'column', marker: ['#ece6d8', '#d9a93a'],
    sky: ['#3d6fb0', '#79a6d6', '#cfe0ee'], fog: '#c9d7e3',
  },
  asgard: {
    grass: ['#7f8f78', '#8d9b86', '#728470'], earth: '#7a6f60', zone: '#9aa39a', bed: '#6f6a62',
    road: ['#8b8072', '#7f7465', '#958b7d'], rut: '#665d52', slab: ['#a3a9ae', '#9198a0', '#b1b6ba'], grout: '#5d5850',
    rock: ['#7f8896', '#6e7783'], cliff: ['#8a929c', '#737c88'], snowH: 3.2, snow: '#e9eff4',
    mtn: ['#8e9aab', '#7d899b', '#a1abb9'], mtnSnow: 12,
    trees: ['pine', 'pineSnow'], bush: '#5f7058', tuft: '#93a08a', ruin: 'runestone', marker: ['#6d5a44', '#7fd2ff'],
    sky: ['#2f4f82', '#6f8fb8', '#d5e1ec'], fog: '#cdd8e4',
  },
  khemet: {
    grass: ['#d9bd83', '#d0b076', '#e0c690'], earth: '#c69d63', zone: '#e3cc98', bed: '#b8955f',
    road: ['#b98d5c', '#b08453', '#c09766'], rut: '#94703f', slab: ['#e2c896', '#d6b880', '#ead3a5'], grout: '#9e7c4e',
    rock: ['#c58f5b', '#b27d4c'], cliff: ['#c99560', '#b5814f'], snowH: 99, snow: '#f0e6d2',
    mtn: ['#c9a27a', '#bb9169', '#d4b08a'], mtnSnow: 99,
    trees: ['palm', 'palmTall'], bush: '#8c8a48', tuft: '#a69c5a', ruin: 'obelisk', marker: ['#e2c896', '#2fb3a8'],
    sky: ['#3f74b3', '#8fb4d8', '#efe2c8'], fog: '#e6dcc6',
  },
  svarga: {
    grass: ['#5c8f45', '#68994d', '#4f823d'], earth: '#a4553a', zone: '#a87a55', bed: '#7a4a35',
    road: ['#ad5d3f', '#a25538', '#b86a4a'], rut: '#86412c', slab: ['#d1a77c', '#c3966b', '#dcb68d'], grout: '#7c4a33',
    rock: ['#867565', '#75665a'], cliff: ['#8c6a52', '#7a5c46'], snowH: 99, snow: '#eef0ea',
    mtn: ['#6f8a6a', '#5f7a5d', '#7f977a'], mtnSnow: 30,
    trees: ['banyan', 'palm'], bush: '#3f7438', tuft: '#5d9a45', ruin: 'stupa', marker: ['#c0563a', '#f2a33a'],
    sky: ['#2f5fa0', '#6f9cc8', '#dbe6d6'], fog: '#cfdccf',
  },
};
const TERRAIN = { key: null, group: null, stats: null };

/* --- Deterministic noise / RNG (pure functions: no Math.random) --- */
function _th(x, y, s) {   // integer hash → [0,1)
  let h = (x * 374761393 + y * 668265263 + (s | 0) * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function _vn(x, y, s) {   // smooth value noise [0,1)
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = _th(xi, yi, s), b = _th(xi + 1, yi, s), c = _th(xi, yi + 1, s), d = _th(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function _fbm(x, y, s) { return 0.55 * _vn(x, y, s) + 0.3 * _vn(x * 2.1, y * 2.1, s + 7) + 0.15 * _vn(x * 4.3, y * 4.3, s + 13); }
function _sm(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
// Albedo scale: the scene is lit by hemisphere (0.85) + sun (0.95) → raw palette colours would blow out to near-white
// and kill the contrast with units/selection rings. Terrain albedo is therefore kept mid-tone (docs/07 « Terrain »).
const TERRAIN_EXPOSURE = 0.7;
function _col(hex) { return new THREE.Color(hex).multiplyScalar(TERRAIN_EXPOSURE); }
function _mix(a, b, t) { return a.clone().lerp(b, t); }

/* --- Geometry helpers: non-indexed, flat normals, per-face vertex colours --- */
// Jitter vertices by a hash of their POSITION (shared corners move together → no cracks).
function _jitter(geo, amt, seed, keepBottom) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (keepBottom && y <= keepBottom) continue;
    const kx = Math.round(x * 97), ky = Math.round(y * 97), kz = Math.round(z * 97);
    p.setXYZ(i, x + (_th(kx, ky + kz * 31, seed) - 0.5) * amt, y + (_th(ky, kz + kx * 17, seed + 1) - 0.5) * amt, z + (_th(kz, kx + ky * 13, seed + 2) - 0.5) * amt);
  }
  return geo;
}
// Colour a geometry: `colorFn(cx, cy, cz, face)` → THREE.Color, or a fixed colour (+ per-face brightness jitter).
function _paint(geo, color, jit, seed) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3);
  const fixed = typeof color === 'function' ? null : _col(color);
  for (let f = 0; f < n; f += 3) {
    const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
    const base = fixed || color(cx, cy, cz, f / 3);
    const k = 1 + (_th(f, 3, seed || 0) - 0.5) * (jit || 0);
    for (let v = 0; v < 3; v++) { c[(f + v) * 3] = base.r * k; c[(f + v) * 3 + 1] = base.g * k; c[(f + v) * 3 + 2] = base.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// Merge painted geometries (each optionally transformed by a Matrix4) into one BufferGeometry.
function _merge(parts) {
  let n = 0; for (const pt of parts) n += pt.g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const pt of parts) {
    const g = pt.m ? pt.g.clone().applyMatrix4(pt.m) : pt.g;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.computeBoundingSphere();
  return g;
}
const _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _V = new THREE.Vector3(), _S = new THREE.Vector3();
function _tm(x, y, z, rx, ry, rz, sx, sy, sz) {
  _E.set(rx || 0, ry || 0, rz || 0); _Q.setFromEuler(_E);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _Q, new THREE.Vector3(sx || 1, sy == null ? (sx || 1) : sy, sz == null ? (sx || 1) : sz));
}
const _cyl = (rt, rb, h, s, closed) => new THREE.CylinderGeometry(rt, rb, h, s || 6, 1, !closed);   // open-ended by default (caps hidden: −40 % tris)
const _cone = (r, h, s, closed) => new THREE.ConeGeometry(r, h, s || 6, 1, !closed);
const _ico = (r) => new THREE.IcosahedronGeometry(r, 0);
const _box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* --- Prop builders (object space, base at y=0, ~1 u reference size; instancing scales them) --- */
const TERRAIN_PROPS = {
  olive(B) {
    const trunk = _paint(_cyl(0.12, 0.18, 1.0, 5), '#7a6248', 0.1, 1);
    const leaf = c => _paint(_jitter(_ico(0.62), 0.22, 5), c, 0.16, 2);
    return _merge([{ g: trunk, m: _tm(0, 0.5, 0) }, { g: leaf('#8a9a62'), m: _tm(0, 1.25, 0, 0, 0, 0, 1.2, 0.8, 1.1) },
      { g: leaf('#7b8b56'), m: _tm(0.42, 1.05, 0.15, 0, 1, 0, 0.8, 0.62, 0.8) }, { g: leaf('#97a56c'), m: _tm(-0.35, 1.12, -0.2, 0, 2, 0, 0.75, 0.6, 0.75) }]);
  },
  cypress(B) {
    return _merge([{ g: _paint(_cyl(0.08, 0.1, 0.4, 5), '#5a4634', 0, 1), m: _tm(0, 0.2, 0) },
      { g: _paint(_jitter(_cone(0.42, 2.9, 7), 0.12, 9), '#3d5a33', 0.14, 3), m: _tm(0, 1.75, 0) }]);
  },
  pine(B, snow) {
    const parts = [{ g: _paint(_cyl(0.09, 0.13, 0.6, 5), '#5b4535', 0, 1), m: _tm(0, 0.3, 0) }];
    const tiers = [[0.95, 1.1, 0.75], [0.75, 0.95, 1.35], [0.5, 0.8, 1.9]];
    tiers.forEach((t, i) => {
      parts.push({ g: _paint(_jitter(_cone(t[0], t[1], 7), 0.1, 11 + i), '#34523f', 0.14, 4 + i), m: _tm(0, t[2], 0) });
      if (snow) parts.push({ g: _paint(_cone(t[0] * 0.62, t[1] * 0.42, 7), '#eef3f6', 0.05, 7 + i), m: _tm(0, t[2] + t[1] * 0.3, 0) });
    });
    return _merge(parts);
  },
  pineSnow(B) { return TERRAIN_PROPS.pine(B, true); },
  palm(B, tall) {
    const parts = [], H = tall ? 2.6 : 1.9, segs = 4;
    let x = 0, y = 0;
    for (let i = 0; i < segs; i++) {   // gently curved trunk
      const h = H / segs, lean = 0.1 + i * 0.07;
      parts.push({ g: _paint(_cyl(0.09 - i * 0.012, 0.11 - i * 0.012, h * 1.05, 5), i % 2 ? '#8a6a46' : '#7b5d3c', 0, 20 + i), m: _tm(x + Math.sin(lean) * h / 2, y + h / 2, 0, 0, 0, -lean) });
      x += Math.sin(lean) * h; y += Math.cos(lean) * h;
    }
    for (let k = 0; k < 6; k++) {   // fronds: flattened cones drooping outwards
      const a = k / 6 * Math.PI * 2;
      parts.push({ g: _paint(_cone(0.2, 1.3, 3), k % 2 ? '#5f8f3c' : '#4f7d33', 0.12, 30 + k), m: _tm(x + Math.cos(a) * 0.5, y - 0.12, Math.sin(a) * 0.5, Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9, 1, 1, 0.35) });
    }
    parts.push({ g: _paint(_ico(0.16), '#6b4f2e', 0, 40), m: _tm(x, y - 0.05, 0) });   // dates
    return _merge(parts);
  },
  palmTall(B) { return TERRAIN_PROPS.palm(B, true); },
  banyan(B) {
    const parts = [{ g: _paint(_cyl(0.16, 0.3, 1.2, 6), '#5d4532', 0.1, 1), m: _tm(0, 0.6, 0) }];
    for (let r = 0; r < 3; r++) parts.push({ g: _paint(_cyl(0.04, 0.05, 1.2, 4), '#6a5038', 0, 2 + r), m: _tm(Math.cos(r * 2.1) * 0.75, 0.55, Math.sin(r * 2.1) * 0.75, 0.15 * Math.sin(r * 2.1), 0, -0.15 * Math.cos(r * 2.1)) });
    const leaf = (c, s) => _paint(_jitter(_ico(0.8), 0.25, 50 + s), c, 0.15, 60 + s);
    parts.push({ g: leaf('#2f6e35', 0), m: _tm(0, 1.55, 0, 0, 0, 0, 1.45, 0.7, 1.35) });
    parts.push({ g: leaf('#3d8040', 1), m: _tm(0.6, 1.35, 0.3, 0, 1, 0, 0.9, 0.55, 0.9) });
    parts.push({ g: leaf('#28602f', 2), m: _tm(-0.55, 1.4, -0.35, 0, 2, 0, 0.95, 0.55, 0.9) });
    return _merge(parts);
  },
  bush(B) { return _merge([{ g: _paint(_jitter(_ico(0.5), 0.2, 70), B.bush, 0.2, 71), m: _tm(0, 0.25, 0, 0, 0, 0, 1.2, 0.7, 1.0) },
    { g: _paint(_jitter(_ico(0.36), 0.18, 72), B.bush, 0.25, 73), m: _tm(0.4, 0.18, 0.15, 0, 0, 0, 1, 0.75, 1) }]); },
  rock(B) { return _merge([{ g: _paint(_jitter(new THREE.DodecahedronGeometry(0.55, 0), 0.32, 80), B.rock[0], 0.22, 81), m: _tm(0, 0.18, 0, 0, 0, 0, 1.2, 0.75, 1.0) },
    { g: _paint(_jitter(new THREE.DodecahedronGeometry(0.3, 0), 0.2, 82), B.rock[1], 0.22, 83), m: _tm(0.55, 0.1, 0.2) }]); },
  tuft(B) {
    const parts = [];
    for (let k = 0; k < 4; k++) parts.push({ g: _paint(_cone(0.06, 0.42, 3), B.tuft, 0.25, 90 + k), m: _tm(Math.cos(k * 1.7) * 0.1, 0.2, Math.sin(k * 1.7) * 0.1, Math.cos(k) * 0.35, 0, Math.sin(k) * 0.35) });
    return _merge(parts);
  },
  column(B) {   // broken marble column + fallen drum
    return _merge([{ g: _paint(_box(1.0, 0.25, 1.0), '#d9d2c2', 0.08, 1), m: _tm(0, 0.12, 0) },
      { g: _paint(_cyl(0.32, 0.34, 1.5, 8, true), '#ebe5d6', 0.06, 2), m: _tm(0, 1.0, 0) },
      { g: _paint(_jitter(_cyl(0.32, 0.32, 0.35, 8, true), 0.08, 3), '#e2dccb', 0.1, 4), m: _tm(0.05, 1.9, 0, 0.12, 0, 0.1) },
      { g: _paint(_cyl(0.3, 0.3, 1.0, 8, true), '#ddd6c6', 0.06, 5), m: _tm(1.1, 0.3, 0.4, 0, 0.6, Math.PI / 2) }]);
  },
  runestone(B) {
    return _merge([{ g: _paint(_jitter(_box(0.7, 1.9, 0.3), 0.08, 1), '#7b8491', 0.1, 2), m: _tm(0, 0.9, 0, 0, 0, 0.06) },
      { g: _paint(_box(0.08, 1.2, 0.32), '#5fb5e0', 0, 3), m: _tm(0.05, 0.95, 0, 0, 0, 0.06) },
      { g: _paint(_jitter(new THREE.DodecahedronGeometry(0.35, 0), 0.15, 4), '#6e7783', 0.15, 5), m: _tm(0.5, 0.15, 0.25) }]);
  },
  obelisk(B) {
    return _merge([{ g: _paint(_box(0.9, 0.3, 0.9), '#cfae78', 0.08, 1), m: _tm(0, 0.15, 0) },
      { g: _paint(_cyl(0.2, 0.32, 2.6, 4), '#dcbd86', 0.06, 2), m: _tm(0, 1.6, 0, 0, Math.PI / 4, 0) },
      { g: _paint(_cone(0.2, 0.4, 4), '#e8b93a', 0, 3), m: _tm(0, 3.1, 0, 0, Math.PI / 4, 0) }]);
  },
  stupa(B) {
    return _merge([{ g: _paint(_cyl(0.8, 0.9, 0.35, 8, true), '#d1a77c', 0.08, 1), m: _tm(0, 0.17, 0) },
      { g: _paint(new THREE.SphereGeometry(0.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#eadcc4', 0.06, 2), m: _tm(0, 0.35, 0) },
      { g: _paint(_cyl(0.05, 0.18, 0.9, 6), '#e0a43a', 0.05, 3), m: _tm(0, 1.35, 0) },
      { g: _paint(_box(0.3, 0.18, 0.3), '#c0563a', 0.05, 4), m: _tm(0, 0.98, 0) }]);
  },
  reed(B) {
    const parts = [];
    for (let k = 0; k < 5; k++) parts.push({ g: _paint(_cyl(0.025, 0.03, 0.9, 3), k % 2 ? '#7d8f4a' : '#6b7d3e', 0, 100 + k), m: _tm(Math.cos(k * 2.4) * 0.18, 0.45, Math.sin(k * 2.4) * 0.18, Math.cos(k) * 0.12, 0, Math.sin(k) * 0.12) });
    return _merge(parts);
  },
};

/* --- Layout derived from the SIM data (stays in sync if BUILD_ZONE / MAP_W / laneHalf change) --- */
function terrainLayout() {
  const roadHalf = CFG.separation.laneHalf * MAP.sz + 1.3;   // unit centres span ±laneHalf ; + body radius
  const zones = [];
  for (const side of ['left', 'right']) for (const z of BUILD_ZONE[side]) {
    const a = wx(z.x0), b = wx(z.x1), c = wz(z.y0), d = wz(z.y1);
    zones.push({ x0: Math.min(a, b), x1: Math.max(a, b), z0: Math.min(c, d), z1: Math.max(c, d) });
  }
  const sanc = [wx(20), wx(MAP_W - 20)];
  return {
    roadHalf: roadHalf, zones: zones, sanc: sanc,
    flatX: MAP_WORLD_W / 2 + 9, flatZ: MAP_WORLD_D_HALF + 5,   // flat playable rectangle (half extents)
    roadEnd: MAP_WORLD_W / 2 + 7,
    plaza: { hx: 7.5, hz: 6.8 },
  };
}
/* Several roads (js/war.js, docs/06 §2bis): each one is laid out like that of a duel, in its own coordinates. Every spot of the map belongs to the nearest road.
 * world.war.map.place: where each road lies (x, z) and how it is turned (a), as rotation.y. Between two parallel roads runs a second river (L.between: distance to it). */
function terrainRoads(world) {
  const biome = (id, or) => TERRAIN_BIOMES[id] || TERRAIN_BIOMES[or], make = (w, p) => ({ x: p.x, z: p.z, a: p.a, c: Math.cos(p.a), s: Math.sin(p.a), BL: biome(w.players.left.faction, 'olympe'), BR: biome(w.players.right.faction, 'asgard') });
  return world.war ? world.war.roads.map((w, r) => make(w, world.war.map.place[r])) : [make(world, { x: 0, z: 0, a: 0 })];
}
function terrainLocal(x, z, L) {
  if (L.roads.length === 1) return { x: x, z: z, r: 0 };
  let best = null, bd = 1e9;
  L.roads.forEach((R, r) => {
    const dx = x - R.x, dz = z - R.z, lx = dx * R.c - dz * R.s, lz = dz * R.c + dx * R.s, e = Math.max(0, Math.abs(lx) - MAP_WORLD_W / 2), d = e * e + lz * lz;
    if (d < bd) { bd = d; best = { x: lx, z: lz, r: r }; }
  });
  return best;
}
function riverX(z) { return 1.6 * Math.sin(z * 0.07) + 0.8 * Math.sin(z * 0.17 + 1.0) - 0.67; }   // riverX(0) ≈ 0
function terrainHeight(gx, gz, L) {
  const at = terrainLocal(gx, gz, L), x = at.x, z = at.z, mid = L.between ? L.between(gx, gz) : 1e9;   // mid: distance to the river between two roads
  const dx = Math.max(0, Math.abs(x) - L.flatX), dz = Math.max(0, Math.abs(z) - L.flatZ);
  const d = Math.hypot(dx, dz);
  let h = 0;
  if (d > 0) {
    const t = _sm(0, 26, d);
    h = t * (2.5 + 11 * _fbm(gx * 0.028 + 3, gz * 0.028 + 9, 1)) + _sm(20, 70, d) * 10 * _fbm(gx * 0.012, gz * 0.012, 4);
  }
  // river valley (centre, along Z) — carved through the flat area too (no unit/building stands there)
  const ad = Math.abs(x - riverX(z)), vw = 4.4 + 0.35 * Math.max(0, Math.abs(z) - L.flatZ);
  const bank = 1 - _sm(1.7, vw, ad);
  if (bank > 0) h = h * (1 - bank) - 1.15 * bank;
  const b2 = 1 - _sm(1.5, 2.9 + 0.35 * dx, mid);
  if (b2 > 0) h = Math.min(h, h * (1 - b2) - 1.15 * b2);
  return h;
}
function _inZone(x, z, L, m) { for (const r of L.zones) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return true; return false; }
function _inPlaza(x, z, L, m) { for (const s of L.sanc) if (Math.abs(x - s) < L.plaza.hx + m && Math.abs(z) < L.plaza.hz + m) return true; return false; }

/* --- Build / rebuild for a faction pair --- */
function ensureTerrain(world) {
  const lf = world.players.left.faction, rf = world.players.right.faction;
  const roads = terrainRoads(world), war = world.war, key = war ? war.kind + '|' + war.seats.map((s) => s.base.faction).join('|') : lf + '|' + rf;
  if (TERRAIN.key === key) return;
  disposeTerrain();
  TERRAIN.key = key;
  const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
  const BL = roads[0].BL, BR = roads[0].BR, L = terrainLayout(); L.roads = roads;
  const span = (k) => { const l = roads.map((R) => R[k]); return [(Math.min(...l) + Math.max(...l)) / 2, (Math.max(...l) - Math.min(...l)) / 2]; }, [mx, ex] = span('x'), [mz, ez] = span('z');   // middle and half size of the lot of roads
  const mids = war && war.map.rows ? roads.slice(1).map((R, i) => (R.z + roads[i].z) / 2) : [];
  const wave = (x) => 0.7 * Math.sin(x * 0.09) + 0.4 * Math.sin(x * 0.21 + 2);
  if (mids.length) L.between = (x, z) => Math.min(...mids.map((m) => Math.abs(z - m - wave(x))));
  const RM = roads.map((R) => _tm(R.x, 0, R.z, 0, R.a, 0));   // from a road to the map
  const seed = (Object.keys(TERRAIN_BIOMES).indexOf(lf) + 1) * 31 + (Object.keys(TERRAIN_BIOMES).indexOf(rf) + 1) * 7;
  const grp = new THREE.Group(); grp.name = 'terrain';
  // side weight: 0 = left biome, 1 = right biome (noisy frontier following the river)
  const sideR = (x, z) => _sm(-2.5, 2.5, x - riverX(z) + (_fbm(z * 0.06, 1.3, 21) - 0.5) * 3);
  const palR = (r, key, x, z, i) => {   // blended palette colour, on road r
    const w = sideR(x, z), a = roads[r].BL[key], b = roads[r].BR[key];
    const ca = _col(Array.isArray(a) ? a[i % a.length] : a), cb = _col(Array.isArray(b) ? b[i % b.length] : b);
    return w <= 0 ? ca : w >= 1 ? cb : ca.lerp(cb, w);
  };
  const biomeAt = (l) => (sideR(l.x, l.z) < 0.5 ? roads[l.r].BL : roads[l.r].BR);
  const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  TERRAIN.mats = [vcMat];

  /* 1) Ground heightfield (non-uniform grid: fine near the playable area, coarse far away) */
  const axis = (lim, fine, cut, mid) => { const a = []; for (let v = -lim; v <= lim + 1e-6;) { a.push(mid ? v + mid : v); v += Math.abs(v) < cut ? fine : fine * 2.2; } return a; };
  const xs = axis(150 + ex, 1.6, L.flatX + 10 + ex, mx), zs = axis(110 + ez, 1.6, L.flatZ + 10 + ez, mz);
  const pos = [], nx = xs.length, nz = zs.length;
  const V = (i, j) => {   // jittered vertex (deterministic), height from terrainHeight
    let x = xs[i], z = zs[j];
    if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) { const s = (xs[i + 1] - xs[i - 1]) * 0.18; x += (_th(i, j, 11) - 0.5) * s; z += (_th(j, i, 12) - 0.5) * s; }
    return [x, terrainHeight(x, z, L), z];
  };
  const grid = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) grid.push(V(i, j));
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = grid[j * nx + i], b = grid[j * nx + i + 1], c = grid[(j + 1) * nx + i], d = grid[(j + 1) * nx + i + 1];
    if ((i + j) % 2) pos.push(...a, ...c, ...b, ...b, ...c, ...d); else pos.push(...a, ...c, ...d, ...a, ...d, ...b);
  }
  const gGeo = new THREE.BufferGeometry(); gGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  gGeo.computeVertexNormals();
  {
    const p = gGeo.attributes.position, nrm = gGeo.attributes.normal, n = p.count, c = new Float32Array(n * 3);
    const tmp = new THREE.Color();
    for (let f = 0; f < n; f += 3) {
      const gx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, gz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
      const l = terrainLocal(gx, gz, L), x = l.x, z = l.z, pal = (key, x, z, i) => palR(l.r, key, x, z, i);
      const ny = nrm.getY(f);
      const patch = _fbm(gx * 0.07, gz * 0.07, 31);
      const gi = patch < 0.42 ? 2 : patch > 0.6 ? 1 : 0;
      tmp.copy(pal('grass', x, z, gi));
      if (patch > 0.68) tmp.lerp(pal('earth', x, z, 0), 0.25);                   // dry/bare patches
      const roadD = Math.abs(z) - L.roadHalf;                                          // worn verge along the lane
      if (roadD < 1.6 && Math.abs(x) < L.roadEnd) tmp.lerp(pal('earth', x, z, 0), 0.45 * (1 - clamp(roadD / 1.6, 0, 1)));
      if (_inZone(x, z, L, 0)) tmp.lerp(pal('zone', x, z, 0), 0.32);                 // build terraces: calmer, lighter
      if (_inPlaza(x, z, L, 1.2)) tmp.lerp(pal('earth', x, z, 0), 0.4);
      if (y < -0.25) tmp.lerp(pal('bed', x, z, 0), clamp(-y / 0.9, 0, 1));            // river banks / bed
      if (ny < 0.82 && y > 0.3) tmp.lerp(pal('cliff', x, z, f % 2), clamp((0.82 - ny) * 4, 0, 1));   // steep → rock
      const snowH = biomeAt(l).snowH;
      if (y > snowH + (_vn(x * 0.2, z * 0.2, 41) - 0.5) * 2.5 && ny > 0.6) tmp.lerp(pal('snow', x, z, 0), 0.9);
      const inPlay = Math.abs(x) < L.flatX && Math.abs(z) < L.flatZ;
      const k = 1 + (_th(f, 7, 3) - 0.5) * (inPlay ? 0.05 : 0.1);
      for (let v = 0; v < 3; v++) { c[(f + v) * 3] = tmp.r * k; c[(f + v) * 3 + 1] = tmp.g * k; c[(f + v) * 3 + 2] = tmp.b * k; }
    }
    gGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const ground = new THREE.Mesh(gGeo, vcMat); ground.receiveShadow = true; ground.name = 'terrainGround';
  grp.add(ground);

  /* 2) Lane: dirt road with ragged verges and two darker ruts (y = 0.015, above the ground) */
  for (let R = 0; R < roads.length; R++) {
    const pal = (key, x, z, i) => palR(R, key, x, z, i);
    const rp = [], rh = L.roadHalf, x0 = -L.roadEnd, x1 = L.roadEnd, step = 1.0;
    const rows = [-1, -0.72, -0.45, -0.2, 0, 0.2, 0.45, 0.72, 1];
    const edge = (x, s) => rh + (_fbm(x * 0.35, s * 5, 51) - 0.5) * 0.9;   // ragged verge
    const pt = (x, r) => { const s = rows[r]; const zz = Math.abs(s) === 1 ? Math.sign(s) * edge(x, s) : s * rh; return [x, 0.015, zz]; };
    for (let x = x0; x < x1 - 1e-6; x += step) {
      const xa = x, xb = Math.min(x1, x + step);
      for (let r = 0; r < rows.length - 1; r++) { const a = pt(xa, r), b = pt(xb, r), c = pt(xa, r + 1), d = pt(xb, r + 1); rp.push(...a, ...c, ...b, ...b, ...c, ...d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    const painted = _paint(g, function (cx, cy, cz, fi) {
      const base = pal('road', cx, cz, ((_th(Math.floor(cx * 1.7), Math.floor(cz * 2.1), 61) * 3) | 0));
      const az = Math.abs(cz) / L.roadHalf;
      if (az > 0.28 && az < 0.52) base.lerp(pal('rut', cx, cz, 0), 0.55);              // wheel ruts
      if (az > 0.86) base.lerp(pal('grass', cx, cz, 0), 0.25);                           // verge
      return base;
    }, 0.035, 62);
    const road = new THREE.Mesh(painted, vcMat); road.receiveShadow = true; road.name = 'terrainRoad'; if (R || war) road.applyMatrix4(RM[R]);
    grp.add(road);
  }

  /* 3) Static decals: paved plazas + paved road ends (slabs), bridge, build-zone corner posts */
  {
    const all = [], rnd = makeRNG(seed * 13 + 5);
    roads.forEach((road, R) => {
    const parts = [], BL = road.BL, BR = road.BR, twin = (si) => war && war.seats[war.map.roads[R][si]].held[0] !== R;   // the square of a Sanctuary shared by two roads is paved once
    // slabs around each sanctuary and along the road from the base (fading out toward the front)
    L.sanc.forEach(function (sx, si) {
      if (twin(si)) return;
      const B = si ? BR : BL, dir = si ? -1 : 1, slabCol = B.slab, sz = 1.3, gap = 0.09;
      for (let gx = -L.plaza.hx - 6; gx <= L.plaza.hx + 14; gx += sz) for (let gz = -L.plaza.hz; gz <= L.plaza.hz; gz += sz) {
        const x = sx + dir * gx, z = gz + ((Math.round(gx / sz) % 2) ? sz / 2 : 0) * 0;
        const inPl = Math.abs(gx) <= L.plaza.hx && Math.abs(gz) <= L.plaza.hz;
        const onRoad = gx > 0 && Math.abs(z) < L.roadHalf - 0.5;
        if (!inPl && !onRoad) continue;
        if (Math.abs(x) > L.roadEnd + 2) continue;
        // paving thins out away from the base: COHERENT threshold (noise), so the edge is ragged but no stray slab
        const fade = onRoad && !inPl ? 1 - (gx - L.plaza.hx) / 14 : 1;
        if (_vn(x * 0.45, z * 0.45, 57 + si) > fade + 0.25) continue;
        if (rnd() < 0.04) continue;                                          // a few missing slabs (wear)
        const h = 0.025 + rnd() * 0.015;
        const g = _paint(_box(sz - gap, h, sz - gap), slabCol[(rnd() * slabCol.length) | 0], 0.08, (rnd() * 1e5) | 0);
        parts.push({ g: g, m: _tm(x, h / 2 + 0.012, z, 0, (rnd() - 0.5) * 0.06, 0) });
      }
      // grout under the plaza (one flat darker quad)
      parts.push({ g: _paint(_box(L.plaza.hx * 2 + 0.4, 0.02, L.plaza.hz * 2 + 0.4), B.grout, 0, 3), m: _tm(sx, 0.012, 0) });
    });
    // bridge over the river (deck under the road + low parapets outside the unit span)
    {
      const bx = riverX(0), stone = '#b9b2a4', stone2 = '#a39b8c', rh = L.roadHalf;
      parts.push({ g: _paint(_box(7.2, 0.7, rh * 2 + 1.0), stone2, 0.08, 1), m: _tm(bx, -0.34, 0) });
      for (const s of [-1, 1]) {
        parts.push({ g: _paint(_jitter(_box(7.6, 0.42, 0.42), 0.04, 2 + s), stone, 0.1, 3), m: _tm(bx, 0.2, s * (rh + 0.3)) });
        for (const e of [-1, 1]) parts.push({ g: _paint(_box(0.62, 0.7, 0.62), stone2, 0.08, 4), m: _tm(bx + e * 3.9, 0.35, s * (rh + 0.3)) });
        parts.push({ g: _paint(_box(1.0, 1.6, 1.0), stone2, 0.1, 5), m: _tm(bx, -0.9, s * (rh * 0.5)) });   // piers
      }
    }
    for (const q of parts) all.push(war ? { g: q.g, m: RM[R].clone().multiply(q.m) } : q);
    });
    const deco = new THREE.Mesh(_merge(all), vcMat); deco.receiveShadow = true; deco.castShadow = true; deco.name = 'terrainDecals';
    grp.add(deco);
  }

  /* 4) River water (opaque, low, follows riverX) */
  {
    const wp = [], w = 1.9, y = -0.5, step = 2;
    const band = (A, B, C, D) => wp.push(...A, ...C, ...B, ...B, ...C, ...D);
    if (!war) for (let z = -110; z < 110; z += step) {
      const za = z, zb = z + step, xa = riverX(za), xb = riverX(zb);
      const wa = w + 0.04 * Math.max(0, Math.abs(za) - L.flatZ), wb = w + 0.04 * Math.max(0, Math.abs(zb) - L.flatZ);
      const ha = Math.max(y, terrainHeight(xa, za, L) + 0.62), hb = Math.max(y, terrainHeight(xb, zb, L) + 0.62);
      const A = [xa - wa, ha, za], Bq = [xa + wa, ha, za], C = [xb - wb, hb, zb], D = [xb + wb, hb, zb];
      wp.push(...A, ...C, ...Bq, ...Bq, ...C, ...D);
    }
    else {
      roads.forEach((R, r) => { for (let z = -110; z < 110; z += step) {   // across each road, as far as the land that belongs to it
        const pt = (q, side) => { const x = riverX(q), k = side * (w + 0.04 * Math.max(0, Math.abs(q) - L.flatZ)), g = (u) => [R.x + u * R.c + q * R.s, R.z + q * R.c - u * R.s], c = g(x), e = g(x + k); return [e[0], Math.max(y, terrainHeight(c[0], c[1], L) + 0.62), e[1], terrainLocal(c[0], c[1], L).r === r]; };
        const a = pt(z, -1), b = pt(z, 1), c = pt(z + step, -1), d = pt(z + step, 1); if (a[3] || c[3]) band(a.slice(0, 3), b.slice(0, 3), c.slice(0, 3), d.slice(0, 3));
      } });
      for (const m of mids) for (let x = mx - 140 - ex; x < mx + 140 + ex; x += step) {   // between two roads
        const pt = (q, side) => { const z = m + wave(q), k = 1.65 + 0.04 * Math.max(0, Math.abs(q - mx) - L.flatX); return [q, Math.max(y, terrainHeight(q, z, L) + 0.62), z + side * k]; };
        band(pt(x, -1), pt(x + step, -1), pt(x, 1), pt(x + step, 1));
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    const wcol = _mix(_col('#3f88b0'), _col('#4b98b8'), 0.5);
    const painted = _paint(g, function (cx, cy, cz, fi) { return wcol.clone().multiplyScalar(0.9 + 0.2 * _vn(cz * 0.3, cx, 71)); }, 0.04, 72);
    const water = new THREE.Mesh(painted, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#0d2a36') }));
    water.name = 'terrainWater'; water.receiveShadow = true; grp.add(water);
    TERRAIN.mats.push(water.material);
  }

  /* 5) Instanced decor (scatter on a jittered grid, exclusions: lane, zones, plazas, river, bridge) */
  const inst = { };   // key 'side|kind|near' → [{x,z,y,s,ry,k}]
  const push = (side, kind, near, it) => { const k = side + '|' + kind + '|' + (near ? 1 : 0); (inst[k] = inst[k] || []).push(it); };
  {
    const rnd = makeRNG(seed * 101 + 9), cell = 2.5;
    for (let gx = mx - ex - 130; gx < mx + ex + 130; gx += cell) for (let gz = mz - ez - 95; gz < mz + ez + 95; gz += cell) {
      const X = gx + rnd() * cell, Z = gz + rnd() * cell, l = terrainLocal(X, Z, L), x = l.x, z = l.z, at = (y) => ({ x: X, z: Z, y: y });
      const r1 = rnd(), r2 = rnd(), r3 = rnd();
      const ax = Math.abs(x), az = Math.abs(z);
      if (az < L.roadHalf + 1.0 && ax < L.roadEnd + 3) continue;               // lane + verge
      if (_inZone(x, z, L, 1.2) || _inPlaza(x, z, L, 1.0)) continue;           // build zones + sanctuary plazas
      const rd = Math.abs(x - riverX(z));
      const side = l.r * 2 + (sideR(x, z) < 0.5 ? 0 : 1), B = biomeAt(l);
      const h = terrainHeight(X, Z, L), mid = L.between ? L.between(X, Z) : 1e9;
      const inPlay = ax < L.flatX && az < L.flatZ;
      const out = Math.max(0, Math.max(ax - L.flatX, az - L.flatZ));         // distance outside the playable area
      const far = Math.hypot(Math.max(0, Math.abs(X - mx) - ex), Math.max(0, Math.abs(Z - mz) - ez) * 1.4) > 112;   // beyond: fog + mountains do the job
      if (far) continue;
      const near = ax < 64 && az < 32;
      if (mid < 2) { if (r1 < 0.22 && mid > 1.4) push(side, 'reed', near, Object.assign(at(h), { s: 0.8 + r2 * 0.5, ry: r3 * 6.28 })); continue; }
      if (rd < 2.6) { if (r1 < 0.35 && h > -0.9) push(side, 'reed', near, { x: X, z: Z, y: h, s: 0.8 + r2 * 0.5, ry: r3 * 6.28 }); continue; }
      if (rd < 3.6 && az < L.roadHalf + 2) continue;                          // bridge heads
      // trees: forest belt around the playable area, sparse groves in the side fields, none in front of the lane
      let pTree = inPlay ? (az > L.flatZ - 2.5 ? 0.18 : (ax < 15 && az > 9.5 ? 0.06 : 0.0)) : (0.22 + 0.4 * _sm(0, 10, out) - 0.25 * _sm(24, 40, out)) * (0.45 + 0.9 * _fbm(X * 0.05, Z * 0.05, 91));
      if (ax > L.roadEnd - 2 && ax < L.flatX + 6 && az < L.plaza.hz + 4) pTree *= 0.3;   // keep the sanctuary backdrop airy
      if (r1 < pTree) {
        const kind = B.trees[r2 < 0.6 ? 0 : 1];
        push(side, kind, near, { x: X, z: Z, y: h - 0.05, s: 1.0 + r3 * 0.6 + (inPlay ? 0 : 0.25), ry: r2 * 40 });
        continue;
      }
      const tRock = pTree + (inPlay ? 0.04 : 0.07), tBush = tRock + (inPlay ? 0.07 : 0.12), tRuin = tBush + (inPlay ? 0.012 : 0.006);
      if (r1 < tRock) { push(side, 'rock', near, { x: X, z: Z, y: h - 0.08, s: 0.6 + r2 * 1.2, ry: r3 * 6.28 }); continue; }
      if (r1 < tBush) { push(side, 'bush', near, { x: X, z: Z, y: h - 0.05, s: 0.7 + r2 * 0.6, ry: r3 * 6.28 }); continue; }
      if (r1 < tRuin) { push(side, B.ruin, near, { x: X, z: Z, y: h - 0.05, s: 0.85 + r2 * 0.4, ry: r3 * 6.28 }); continue; }
      if (out < 14 && r1 < tRuin + (inPlay ? 0.2 : 0.4)) push(side, 'tuft', near, { x: X, z: Z, y: h, s: 0.8 + r2 * 0.8, ry: r3 * 6.28 });
    }
    // extra tufts / pebbles along the lane verges (life at the lane edge, all low → never hide a unit)
    for (let R = 0; R < roads.length; R++) for (let x = -L.roadEnd; x < L.roadEnd; x += 1.1) for (const s of [-1, 1]) {
      const r1 = rnd(), r2 = rnd(); const z = s * (L.roadHalf + 0.3 + r2 * 1.4);
      if (_inZone(x, z, L, 0.6) || _inPlaza(x, z, L, 0.3) || Math.abs(x - riverX(z)) < 4.2) continue;
      const Q = roads[R], X = Q.x + x * Q.c + z * Q.s, Z = Q.z + z * Q.c - x * Q.s; if (war && terrainLocal(X, Z, L).r !== R) continue;
      const side = R * 2 + (sideR(x, z) < 0.5 ? 0 : 1);
      if (r1 < 0.22) push(side, 'tuft', true, { x: X, z: Z, y: 0, s: 0.7 + r2 * 0.6, ry: r1 * 20 });
      else if (r1 < 0.4) push(side, 'rock', true, { x: X, z: Z, y: -0.05, s: 0.3 + r2 * 0.35, ry: r1 * 20 });
    }
  }
  const geoCache = {};
  let nInst = 0;
  for (const key in inst) {
    const [sideS, kind, nearS] = key.split('|'), side = +sideS, B = side % 2 ? roads[side >> 1].BR : roads[side >> 1].BL, list = inst[key];
    const gk = side + kind;
    if (!geoCache[gk]) { const fn = TERRAIN_PROPS[kind]; geoCache[gk] = fn ? fn(B) : null; }
    if (!geoCache[gk]) continue;
    const im = new THREE.InstancedMesh(geoCache[gk], vcMat, list.length);
    const tint = new THREE.Color();
    list.forEach(function (it, i) {
      im.setMatrixAt(i, _tm(it.x, it.y, it.z, 0, it.ry, 0, it.s, it.s, it.s));
      const k = 0.88 + _th(Math.round(it.x * 10), Math.round(it.z * 10), 5) * 0.24; tint.setRGB(k, k, k); im.setColorAt(i, tint);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;   // r128: culling would use the base geometry's bounds, not the instances
    const tall = kind !== 'tuft' && kind !== 'reed';
    im.castShadow = nearS === '1' && tall; im.receiveShadow = true; im.name = 'terrain_' + key;
    grp.add(im); nInst += list.length;
  }

  /* 6) Mountain ring + clouds (merged: 2 draw calls) — replaces the old buildHorizon() */
  {
    const parts = [], rnd = makeRNG(seed * 7 + 3), N = 46;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.08;
      const rr = 118 + rnd() * 26, x = mx + Math.cos(a) * (rr + ex), z = mz + Math.sin(a) * (rr * 0.92 + ez);
      const B = war ? biomeAt(terrainLocal(x, z, L)) : x < 0 ? BL : BR;
      const H = 16 + rnd() * 26, R = 13 + rnd() * 10;
      const mesa = B === TERRAIN_BIOMES.khemet && rnd() < 0.55;
      const geo = mesa ? _jitter(new THREE.CylinderGeometry(R * 0.55, R, H * 0.45, 7, 2), 1.4, i) : _jitter(new THREE.ConeGeometry(R, H, 7, 3), 1.8, i);
      const hh = mesa ? H * 0.45 : H;
      const mc = [_col(B.mtn[0]), _col(B.mtn[1]), _col(B.mtn[2])], snow = _col(B.snow);
      const g = _paint(geo, function (cx, cy, cz, fi) {
        const c = mc[fi % 3].clone();
        if (!mesa && cy + hh / 2 > B.mtnSnow + (fi % 5) && cy > hh * 0.05) c.lerp(snow, 0.85);
        return c;
      }, 0.08, i * 3);
      parts.push({ g: g, m: _tm(x, hh / 2 - 4, z, 0, rnd() * 6, 0) });
    }
    const mtn = new THREE.Mesh(_merge(parts), vcMat); mtn.name = 'terrainMountains'; grp.add(mtn);
    const cparts = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + (i % 5) * 0.12, rr = 135 + (i * 17 % 34), puffs = 3 + (i % 3);
      for (let j = 0; j < puffs; j++) cparts.push({ g: _paint(new THREE.IcosahedronGeometry(6 + (i + j) % 5, 1), '#eef3f8', 0.05, i * 10 + j),
        m: _tm(mx + Math.cos(a) * (rr + ex) + (j - puffs / 2) * 7, 30 + (i * 11 % 20) + ((i + j) % 3) * 2, mz + Math.sin(a) * (rr + ez) + ((i * j) % 3) * 5, 0, a, 0, 1.5, 0.5, 1.1) });
    }
    const cloud = new THREE.Mesh(_merge(cparts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#5a6470') }));
    cloud.name = 'terrainClouds'; grp.add(cloud); TERRAIN.mats.push(cloud.material);
  }

  /* 7) Sky / fog / hemisphere matched to the two biomes */
  {
    const raw = h => new THREE.Color(h);
    const sk = [0, 1, 2].map(i => _mix(raw(BL.sky[i]), raw(BR.sky[i]), 0.5));
    const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256;
    const g2 = cv.getContext('2d'), grd = g2.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#' + sk[0].getHexString()); grd.addColorStop(0.55, '#' + sk[1].getHexString()); grd.addColorStop(1, '#' + sk[2].getHexString());
    g2.fillStyle = grd; g2.fillRect(0, 0, 8, 256);
    if (stage.background && stage.background.dispose) stage.background.dispose();
    stage.background = new THREE.CanvasTexture(cv);
    const fog = _mix(raw(BL.fog), raw(BR.fog), 0.5);
    stage.fog.color.copy(fog); stage.fog.near = 70 + ez; stage.fog.far = 210 + ez + ex;
    if (typeof hemiLight !== 'undefined' && hemiLight) hemiLight.groundColor.copy(_mix(raw(BL.grass[0]), raw(BR.grass[0]), 0.5).multiplyScalar(0.6));
  }

  stage.add(grp);
  TERRAIN.group = grp; if (war) War3D.lay();
  let tris = 0; grp.traverse(function (o) { if (o.isMesh) tris += (o.geometry.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : 1); });
  TERRAIN.stats = { ms: Math.round(((typeof performance !== 'undefined') ? performance.now() : 0) - t0), instances: nInst, meshes: grp.children.length, tris: Math.round(tris) };
}
function disposeTerrain() {
  if (!TERRAIN.group) return;
  stage.remove(TERRAIN.group);
  const seen = new Set();
  TERRAIN.group.traverse(function (o) { if (o.isMesh && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } });
  for (const m of (TERRAIN.mats || [])) m.dispose();
  TERRAIN.group = null; TERRAIN.key = null; TERRAIN.mats = null;
}
