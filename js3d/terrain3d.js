/* =====================================================================
 * Myths Fight 3D — terrain3d.js
 * Tools shared by the terrain (docs/07 « Terrain »): seeded noise, small painted geometries, layout of the roads.
 * The land itself is built by land3d.js and painted by land-shader.js.
 * Depends on render3d.js globals: stage, MAP, MAP_W, MAP_WORLD_W, MAP_WORLD_D_HALF, wx, wz, BUILD_ZONE, CFG.
 * ===================================================================== */

/* Sky, haze and mountains of each people (the colours of the ground are in land-shader.js) */
const TERRAIN_BIOMES = {
  olympe: { mtn: ['#a7a89a', '#9a9a8e', '#b4ae98'], sky: ['#3d6fb0', '#79a6d6', '#cfe0ee'], fog: '#c9d7e3' },
  asgard: { mtn: ['#8e9aab', '#7d899b', '#a1abb9'], sky: ['#2f4f82', '#6f8fb8', '#d5e1ec'], fog: '#cdd8e4' },
  khemet: { mtn: ['#c9a27a', '#bb9169', '#d4b08a'], sky: ['#3f74b3', '#8fb4d8', '#efe2c8'], fog: '#e6dcc6' },
  svarga: { mtn: ['#6f8a6a', '#5f7a5d', '#7f977a'], sky: ['#2f5fa0', '#6f9cc8', '#dbe6d6'], fog: '#cfdccf' },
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

const _Q = new THREE.Quaternion(), _E = new THREE.Euler();
function _tm(x, y, z, rx, ry, rz, sx, sy, sz) {
  _E.set(rx || 0, ry || 0, rz || 0); _Q.setFromEuler(_E);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _Q, new THREE.Vector3(sx || 1, sy == null ? (sx || 1) : sy, sz == null ? (sx || 1) : sz));
}

/* --- Layout derived from the SIM data (stays in sync if BUILD_ZONE / MAP_W / laneHalf change) --- */
function terrainLayout(world) {
  const roadHalf = CFG.separation.laneHalf * MAP.sz + 1.3;   // unit centres span ±laneHalf ; + body radius
  const zones = [];
  for (const side of ['left', 'right']) for (const z of groundOf(world)[side]) {
    const a = wx(z.x0), b = wx(z.x1), c = wz(z.y0), d = wz(z.y1);
    zones.push({ x0: Math.min(a, b), x1: Math.max(a, b), z0: Math.min(c, d), z1: Math.max(c, d) });
  }
  const sanc = [wx(20), wx(MAP_W - 20)];
  return {
    roadHalf: roadHalf, zones: zones, sanc: sanc,
    flatX: MAP_WORLD_W / 2 + 9, flatZ: groundHalf(world) + 5,   // flat playable rectangle (half extents)
    roadEnd: MAP_WORLD_W / 2 + 7,
    plaza: { hx: 7.5, hz: 6.8 },
  };
}
/* Several roads (js/war.js, docs/06 §2bis): each one is laid out like that of a duel, in its own coordinates. Every spot of the map belongs to the nearest road.
 * world.war.map.place: where each road lies (x, z) and how it is turned (a), as rotation.y. Between two parallel roads runs a second river (L.between: distance to it). */
function terrainRoads(world) {
  const biome = (id, or) => TERRAIN_BIOMES[id] || TERRAIN_BIOMES[or], make = (w, p) => ({ x: p.x, z: p.z, a: p.a, c: Math.cos(p.a), s: Math.sin(p.a), BL: biome(landOf(w, 'left'), 'olympe'), BR: biome(landOf(w, 'right'), 'asgard') });
  return world.war ? world.war.roads.map((w, r) => make(w, world.war.map.place[r])) : [make(world, { x: 0, z: 0, a: 0 })];
}
const terrainOn = (R, x, z) => { const dx = x - R.x, dz = z - R.z; return { x: dx * R.c - dz * R.s, z: dz * R.c + dx * R.s }; };   // spot of the map -> along that road
function terrainLocal(x, z, L) {
  if (L.roads.length === 1) return { x: x, z: z, r: 0 };
  let best = null, bd = 1e9;
  L.roads.forEach((R, r) => {
    const dx = x - R.x, dz = z - R.z, lx = dx * R.c - dz * R.s, lz = dz * R.c + dx * R.s, e = Math.max(0, Math.abs(lx) - MAP_WORLD_W / 2), d = e * e + lz * lz;
    if (d < bd) { bd = d; best = { x: lx, z: lz, r: r }; }
  });
  return best;
}
function riverX(z) { return (1.6 * Math.sin(z * 0.07) + 0.8 * Math.sin(z * 0.17 + 1.0) - 0.67) * (0.45 + 0.55 * _sm(16, 32, Math.abs(z))); }   // riverX(0) ≈ 0 ; calmer between the building grounds, where towers come up to the bridge ; same in land-shader.js

function _inZone(x, z, L, m) { for (const r of L.zones) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return true; return false; }

function disposeTerrain() {
  if (!TERRAIN.group) return;
  stage.remove(TERRAIN.group);
  const seen = new Set();
  TERRAIN.group.traverse(function (o) { if (o.isMesh && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } });
  for (const m of (TERRAIN.mats || [])) m.dispose();
  TERRAIN.group = null; TERRAIN.key = null; TERRAIN.mats = null;
}
