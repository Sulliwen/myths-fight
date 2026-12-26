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
    const l = nearest(X, Z, L), x = l.x, z = l.z, dx = Math.max(0, Math.abs(x) - L.flatX), dz = Math.max(0, Math.abs(z) - L.flatZ), d = Math.hypot(dx, dz), off = x - river(z);
    let h = d > 0 ? hills[L.ids[l.r * 2 + (off > 0 ? 1 : 0)]](X, Z, d) * _sm(0, 14, l.gap) : 0;   // flat where the lands of two roads meet
    const bank = 1 - _sm(1.7, 4.4 + 0.35 * dz, Math.abs(off)); if (bank > 0) h = h * (1 - bank) - 1.15 * bank;
    if (L.between) { const b = 1 - _sm(1.5, 2.9 + 0.35 * dx, L.between(X, Z)); if (b > 0) h = Math.min(h, h * (1 - b) - 1.15 * b); }
    if (L.lakes.length) { const k = lakeAt(X, Z, L); if (k > -9) { const e = smax(Math.max(3.25 - Math.abs(off), L.between ? 2.35 - L.between(X, Z) : -99), k, 2.5), b = 1 - _sm(-1.6, 1.1, -e); if (b > 0) h = Math.min(h, h * (1 - b) - 1.15 * b); } }
    return h;
  }

  /* --- Props. `sh` = colour by height, so that crowns are lit from above and dark underneath --- */
  const C = (h) => _col(h), sh = (lo, hi, y0, y1) => { const a = C(lo), b = C(hi); return (x, y) => _mix(a, b, _sm(y0, y1, y)); };
  const part = (geo, col, m, jit) => ({ g: _paint(geo, col, jit == null ? 0.07 : jit, 5), m: m });
  const blob = (r, lo, hi, x, y, z, sx, sy, s) => part(_jitter(new THREE.IcosahedronGeometry(r, 1), r * 0.22, s || 3), sh(lo, hi, -r * 0.7, r * 0.75), _tm(x, y, z, 0, (s || 0) * 1.3, 0, sx || 1, sy || 0.8, sx || 1));
  const trunk = (x, y, z, r0, r1, h, col, rx, rz, n) => part(_cyl(r1, r0, h, n || 6), col, _tm(x + Math.sin(-(rz || 0)) * h / 2, y + h / 2, z + Math.sin(rx || 0) * h / 2, rx || 0, 0, rz || 0));
  const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r, i / n * 6.2832, i));
  const frond = (n, len, y, lo, hi, droop, x0, w) => ring(n, 0, (a, b, t, i) => {   // arched leaf: a strip bent downwards
    const g = new THREE.PlaneGeometry(len, w || 0.3, 5, 2), p = g.attributes.position, up = 0.5 + 0.35 * ((i * 7) % 3) / 2;
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) / len + 0.5, v = p.getY(k), wd = Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)); p.setXYZ(k, u * len * 0.92, up * u * len * 0.5 - droop * u * u * len - Math.abs(v) * 0.7, v * (0.25 + wd)); }
    const q = g.clone(); q.index.array.reverse(); const two = _merge([part(g, sh(lo, hi, -len * 0.4, len * 0.15), _tm(0, 0, 0)), part(q, sh(lo, hi, -len * 0.4, len * 0.15), _tm(0, 0, 0))]);
    return { g: two, m: _tm(x0 || 0, y, 0, 0, t + (i % 2) * 0.2, 0) }; });
  const grass = (n, h, lo, hi, spread) => ring(n, 1, (a, b, t, i) => { const r = spread * (0.35 + 0.65 * _th(i, 3, 9)), hh = h * (0.65 + 0.5 * _th(i, 5, 9)); return part(new THREE.ConeGeometry(0.035, hh, 3, 1, true), sh(lo, hi, -hh / 2, hh / 2), _tm(a * r, hh / 2, b * r, b * 0.3, 0, -a * 0.3)); });
  const dots = (n, y, col, r, spread, sd) => ring(n, 1, (a, b, t, i) => part(new THREE.OctahedronGeometry(r, 0), col, _tm(a * spread * (0.3 + 0.7 * _th(i, sd, 1)), y * (0.8 + 0.35 * _th(i, sd, 2)), b * spread * (0.3 + 0.7 * _th(i, sd, 3)))));
  const block = (w, h, d, col, x, y, z, ry, rx, rz) => part(_box(w, h, d), col, _tm(x || 0, (y || 0) + h / 2, z || 0, rx || 0, ry || 0, rz || 0));
  const drum = (r0, r1, h, col, x, y, z, n) => part(_cyl(r1, r0, h, n || 10, true), col, _tm(x || 0, (y || 0) + h / 2, z || 0));

  const PROPS = {
    /* Olympe */
    olive: () => _merge([trunk(0, 0, 0, 0.2, 0.12, 0.8, '#7d6850', 0.1, 0.16), trunk(-0.1, 0.7, 0.05, 0.1, 0.06, 0.6, '#7d6850', 0.2, 0.5), blob(0.6, '#66774a', '#a9b684', 0.1, 1.45, 0, 1.15, 0.75, 1), blob(0.45, '#66774a', '#b3bd90', -0.5, 1.25, 0.2, 1, 0.75, 2), blob(0.4, '#5f7046', '#a3b07c', 0.55, 1.2, -0.25, 1, 0.8, 3)]),
    cypress: () => _merge([trunk(0, 0, 0, 0.09, 0.08, 0.4, '#5a4634'), part(_jitter(new THREE.SphereGeometry(0.4, 7, 9), 0.07, 9), sh('#22402c', '#4f7544', -0.35, 0.42), _tm(0, 1.95, 0, 0, 0, 0, 0.95, 4.4, 0.95))]),
    umbrella: () => _merge([trunk(0, 0, 0, 0.13, 0.09, 1.9, '#8a5f43', 0, 0.06), blob(0.85, '#3a5c33', '#7d9b52', -0.1, 2.15, 0, 1.25, 0.42, 4), blob(0.55, '#3a5c33', '#86a258', 0.55, 2.05, 0.3, 1.1, 0.42, 5)]),
    lavender: () => _merge([...grass(9, 0.34, '#6f7f58', '#8f9a72', 0.3), ...dots(11, 0.36, '#9a7fd0', 0.055, 0.34, 4)]),
    oleander: () => shrub('#3f5f33', '#8aa65c', '#ee8fa8', 6),
    column: () => { const m = '#eee7d8', f = '#dcd2bd'; return _merge([block(1.2, 0.18, 1.2, f), drum(0.36, 0.34, 0.6, m, 0, 0.18), drum(0.34, 0.32, 0.62, f, 0.02, 0.79), drum(0.32, 0.31, 0.5, m, -0.02, 1.42), part(_cyl(0.32, 0.32, 0.7, 10, true), m, _tm(1.15, 0.3, 0.5, 0, 0.7, Math.PI / 2)), part(_cyl(0.32, 0.32, 0.5, 10, true), f, _tm(1.7, 0.3, -0.3, 0, 0.2, Math.PI / 2)), blob(0.22, '#466636', '#7f9c55', -0.45, 0.25, 0.4, 1, 0.9, 7)]); },
    way0: () => _merge([block(0.62, 0.16, 0.62, '#d8cdb6'), drum(0.17, 0.13, 0.62, '#efe9dc', 0, 0.16), drum(0.15, 0.32, 0.14, '#c9973a', 0, 0.78), part(new THREE.OctahedronGeometry(0.15, 0), '#ffb347', _tm(0, 1.0, 0, 0, 0, 0, 1, 1.4, 1))]),   // marble brazier
    /* Khemet */
    datepalm: () => palm(2.7, '#8a6a46', '#3f6e35', '#86a848', 9, 1.35), palmlow: () => palm(1.7, '#7b5d3c', '#3f6e35', '#8fb04c', 8, 1.2),
    acacia: () => _merge([trunk(0, 0, 0, 0.13, 0.08, 0.9, '#6d5138', 0, 0.2), trunk(-0.18, 0.8, 0, 0.07, 0.04, 0.8, '#6d5138', 0, 0.6), trunk(-0.18, 0.8, 0, 0.07, 0.04, 0.8, '#6d5138', 0.2, -0.5), blob(0.7, '#5f7436', '#a5ac58', -0.45, 1.62, 0, 1.2, 0.32, 8), blob(0.6, '#5f7436', '#a5ac58', 0.35, 1.75, 0.1, 1.1, 0.32, 9)]),
    papyrus: () => { const s = []; ring(9, 0.32, (a, b, t, i) => { const h = 0.95 + 0.5 * _th(i, 2, 3), k = 0.4 + _th(i, 4, 3) * 0.6; s.push(part(_cyl(0.018, 0.026, h, 3), '#6f9148', _tm(a * k, h / 2, b * k, b * 0.35, 0, -a * 0.35)), part(_cone(0.17, 0.2, 6), '#b7c06a', _tm(a * k * 1.4, h + 0.03, b * k * 1.4, Math.PI, 0, 0))); }); return _merge(s); },
    obelisk: () => _merge([block(0.95, 0.24, 0.95, '#d1b37c'), part(_cyl(0.2, 0.32, 3.0, 4), sh('#cfa56f', '#e6c796', -1.5, 1.5), _tm(0, 1.74, 0, 0, Math.PI / 4, 0)), part(_cone(0.2, 0.36, 4), '#f0c244', _tm(0, 3.42, 0, 0, Math.PI / 4, 0))]),
    way1: () => { const s = '#e0bf88', d = '#c99f66'; return _merge([block(1.25, 0.2, 0.56, d), block(0.92, 0.26, 0.38, s, -0.08, 0.2), block(0.34, 0.1, 0.12, s, 0.5, 0.2, 0.13), block(0.34, 0.1, 0.12, s, 0.5, 0.2, -0.13), block(0.26, 0.34, 0.3, s, 0.3, 0.36), part(_jitter(_box(0.3, 0.28, 0.28), 0.03, 2), s, _tm(0.36, 0.82, 0)), block(0.18, 0.32, 0.42, '#3a8f98', 0.24, 0.62), block(0.2, 0.05, 0.44, '#e8b93a', 0.24, 0.94)]); },   // couchant sphinx, looks along +x
    /* Asgard */
    pine: () => pine(false), pineSnow: () => pine(true),
    birch: () => _merge([trunk(0, 0, 0, 0.08, 0.05, 1.7, '#dcd9cf', 0, 0.05), trunk(-0.05, 0.9, 0, 0.04, 0.03, 0.7, '#cfcbc0', 0.4, -0.45), blob(0.5, '#a07c2e', '#e2bb55', -0.05, 1.85, 0, 0.95, 1.15, 10), blob(0.36, '#a07c2e', '#e6c462', 0.32, 1.45, 0.2, 0.95, 1, 11), blob(0.32, '#96742c', '#d9b04c', -0.35, 1.4, -0.12, 1, 1, 12)]),
    heather: () => _merge([...grass(14, 0.3, '#5f6a4c', '#8d7a8c', 0.42), ...dots(16, 0.27, '#a987bd', 0.05, 0.46, 6)]),
    runestone: () => _merge([part(_jitter(_cyl(0.3, 0.5, 2.0, 5, true), 0.12, 3), sh('#66707c', '#a0a9b2', -1, 1), _tm(0, 0.95, 0, 0, 0.3, 0.05, 1, 1, 0.55)), block(0.06, 0.9, 0.05, '#74cdf0', 0.04, 0.55, 0.23, 0, -0.06, 0.05), block(0.28, 0.06, 0.05, '#74cdf0', 0.1, 1.2, 0.2, 0, 0, 0.6), block(0.26, 0.06, 0.05, '#74cdf0', 0.1, 0.95, 0.21, 0, 0, 0.6), part(_ico(0.3), '#eaf1f6', _tm(0.3, 0, 0.4, 0, 0, 0, 1.6, 0.5, 1.1))]),
    way2: () => _merge([block(0.2, 1.05, 0.2, '#5f4531'), part(_cyl(0.05, 0.12, 0.5, 4), '#6f523a', _tm(0.16, 1.13, 0, 0, 0, -0.9)), part(_cone(0.1, 0.34, 4), '#7d5d41', _tm(0.42, 1.2, 0, 0, 0, -1.9)), block(0.24, 0.07, 0.24, '#c49a4a', 0, 0.72), part(_ico(0.24), '#eaf1f6', _tm(0, 0.02, 0.05, 0, 0, 0, 1.4, 0.55, 1.3)), part(new THREE.OctahedronGeometry(0.1, 0), '#ffc35c', _tm(0.3, 0.86, 0, 0, 0, 0, 1, 1.4, 1))]),   // dragon post with its lamp
    /* Svarga */
    banyan: () => _merge([trunk(0, 0, 0, 0.36, 0.2, 1.3, '#6b5140', 0, 0, 7), ...ring(6, 0.85, (a, b, t, i) => trunk(a, 0, b, 0.05, 0.035, 1.5, '#7a5e48', -b * 0.12, a * 0.12, 4)), blob(0.95, '#2c5f33', '#6d9f45', 0, 1.85, 0, 1.35, 0.66, 14), blob(0.65, '#2c5f33', '#78a94c', 0.9, 1.6, 0.35, 1.1, 0.62, 15), blob(0.65, '#285a30', '#6a9c42', -0.85, 1.65, -0.3, 1.1, 0.62, 16)]),
    flame: () => _merge([trunk(0, 0, 0, 0.14, 0.09, 1.1, '#6e5443', 0, 0.12), trunk(-0.12, 1, 0, 0.07, 0.04, 0.6, '#6e5443', 0.3, 0.6), blob(0.62, '#b8402c', '#f08a3c', 0, 1.75, 0, 1.25, 0.5, 17), blob(0.44, '#5f8a3c', '#96b650', 0.5, 1.5, 0.25, 1.1, 0.5, 18), blob(0.42, '#b8402c', '#f49a48', -0.6, 1.55, -0.15, 1.1, 0.5, 19)]),
    cocopalm: () => palm(3.0, '#93795a', '#357a3a', '#8cba4c', 9, 1.3),
    bamboo: () => { const s = []; ring(8, 0.3, (a, b, t, i) => { const h = 1.9 + _th(i, 1, 4) * 1.0; s.push(part(_cyl(0.03, 0.045, h, 5), i % 2 ? '#9db653' : '#7fa045', _tm(a * (0.5 + _th(i, 3, 4)), h / 2, b * (0.5 + _th(i, 3, 4)), b * 0.12, 0, -a * 0.12)), blob(0.26, '#4f8038', '#a9c95e', a * 1.6, h * 0.95, b * 1.6, 1.1, 0.8, 20 + i)); }); return _merge(s); },
    hibiscus: () => shrub('#2b6233', '#78ad4c', '#f0567a', 21),
    stupa: () => _merge([drum(1.0, 0.95, 0.24, '#c08a62', 0, 0, 0, 12), drum(0.85, 0.8, 0.16, '#e4bd8f', 0, 0.24, 0, 12), part(new THREE.SphereGeometry(0.66, 12, 6, 0, 6.2832, 0, Math.PI / 2), sh('#d9c3a4', '#f6ecd9', 0, 0.6), _tm(0, 0.4, 0)), block(0.34, 0.2, 0.34, '#c0563a', 0, 1.02), part(_cone(0.16, 0.7, 8), '#eeb23e', _tm(0, 1.55, 0)), ...ring(8, 0.72, (a, b) => part(new THREE.OctahedronGeometry(0.07, 0), '#f0933a', _tm(a, 0.52, b)))]),
    way3: () => _merge([drum(0.32, 0.27, 0.16, '#a9603f', 0, 0, 0, 8), drum(0.13, 0.1, 0.62, '#d8a878', 0, 0.16, 0, 8), drum(0.1, 0.3, 0.12, '#e4bd8f', 0, 0.78, 0, 8), part(new THREE.OctahedronGeometry(0.12, 0), '#ffc04d', _tm(0, 1.0, 0, 0, 0, 0, 1, 1.5, 1)), ...ring(7, 0.33, (a, b) => part(_ico(0.07), '#f0933a', _tm(a, 0.17, b)))]),   // stone lamp and marigolds
    /* shared, coloured by the land */
    boulder: (K) => { const p = LAND_PAL[K]; return _merge([part(_jitter(new THREE.IcosahedronGeometry(0.55, 1), 0.2, 80), sh(p[5], p[4], -0.4, 0.4), _tm(0, 0.16, 0, 0, 0, 0, 1.25, 0.8, 1)), part(_jitter(_ico(0.3), 0.12, 82), sh(p[5], p[4], -0.2, 0.25), _tm(0.62, 0.06, 0.25)), ...(K === 'asgard' ? [part(_jitter(_ico(0.4), 0.1, 83), '#edf3f7', _tm(-0.05, 0.5, 0, 0, 0, 0, 1.1, 0.35, 0.9))] : [])]); },
    pebble: (K) => _merge([part(_jitter(_ico(0.2), 0.08, 84), sh(LAND_PAL[K][5], LAND_PAL[K][4], -0.15, 0.15), _tm(0, 0.05, 0, 0, 0, 0, 1.2, 0.7, 1))]),
    meadow: (K) => { const t = { olympe: ['#8b8f4c', '#d6c67c'], khemet: ['#8a8a4c', '#c3b878'], asgard: ['#62745a', '#a9b38c'], svarga: ['#3f7436', '#9cc05a'] }[K]; return _merge(grass(10, K === 'olympe' ? 0.42 : 0.34, t[0], t[1], 0.32)); },
    reed: () => _merge(ring(10, 0.26, (a, b, t, i) => { const h = 0.7 + 0.5 * _th(i, 6, 6); return part(_cyl(0.012, 0.03, h, 3), sh('#5f7a3c', '#a8b566', -h / 2, h / 2), _tm(a * (0.4 + _th(i, 7, 6)), h / 2, b * (0.4 + _th(i, 7, 6)), b * 0.5, 0, -a * 0.5)); })),
    lotus: (K) => _merge([...ring(5, 0.42, (a, b, t, i) => part(_cyl(0.24, 0.24, 0.02, 9, true), i % 2 ? '#5d9a4a' : '#4c8743', _tm(a * (0.6 + 0.6 * _th(i, 8, 1)), 0, b * (0.6 + 0.6 * _th(i, 9, 1))))), ...ring(7, 0.07, (a, b, t) => part(_cone(0.05, 0.2, 4), K === 'khemet' ? '#8fb4ee' : '#f3a3bd', _tm(a, 0.1, b, b * 5, 0, -a * 5))), part(_ico(0.05), '#f6cf5a', _tm(0, 0.12, 0))]),
  };
  const shrub = (lo, hi, fl, s) => _merge([blob(0.32, lo, hi, 0, 0.3, 0, 1.1, 0.95, s), blob(0.25, lo, hi, 0.34, 0.2, 0.12, 1.1, 0.9, s + 1), blob(0.22, lo, hi, -0.28, 0.18, 0.2, 1.1, 0.9, s + 2), blob(0.2, lo, hi, -0.12, 0.2, -0.3, 1.1, 1, s + 3), ...dots(14, 0.44, fl, 0.06, 0.5, s)]);
  function palm(H, bark, lo, hi, n, len) {
    const s = []; let x = 0, y = 0; const k = 5, h = H / k;
    for (let i = 0; i < k; i++) { const l = 0.05 + i * 0.055; s.push(part(_cyl(0.085 - i * 0.008, 0.12 - i * 0.008, h * 1.06, 6), i % 2 ? bark : '#6f5538', _tm(x + Math.sin(l) * h / 2, y + h / 2, 0, 0, 0, -l))); x += Math.sin(l) * h; y += Math.cos(l) * h; }
    return _merge([...s, ...frond(n, len, y, lo, hi, 0.85, x, 0.3), ...ring(4, 0.12, (a, b) => part(_ico(0.09), '#b5702c', _tm(x + a, y - 0.12, b)))]);
  }
  function pine(snow) {
    const s = [trunk(0, 0, 0, 0.13, 0.09, 0.6, '#5b4535')];
    [[0.95, 1.0, 0.8], [0.78, 0.95, 1.35], [0.58, 0.85, 1.9], [0.36, 0.75, 2.4]].forEach((t, i) => { s.push(part(_jitter(new THREE.ConeGeometry(t[0], t[1], 9, 1, true), 0.09, 11 + i), sh('#23402f', '#4f7a58', -t[1] / 2, t[1] / 2), _tm(0, t[2], 0, 0, i, 0)));
      if (snow) s.push(part(_jitter(new THREE.ConeGeometry(t[0] * 0.74, t[1] * 0.62, 9, 1, true), 0.07, 31 + i), sh('#c4d4e2', '#f6fafc', -0.3, 0.2), _tm(0, t[2] + t[1] * 0.215, 0, 0, i, 0))); });
    return _merge(s);
  }

  /* --- Landmarks: one near the camp, seen in play, and one great place on the horizon --- */
  const casing = (r) => { const a = C('#ecdcb8'), b = C('#fff8e6'); return (x, y, z) => { const u = (x + z) * 0.7071, v = (z - x) * 0.7071; return _mix(a, b, _sm(-r * 0.5, r * 0.5, y)).multiplyScalar(u > Math.abs(v) ? 0.74 : u < -Math.abs(v) ? 0.9 : 1.08); }; };   // white limestone, one face in shadow
  const pyramid = (r, x, z, y) => [part(new THREE.ConeGeometry(r, r * 1.05, 4, 7, true), casing(r), _tm(x, y + r * 0.525, z, 0, Math.PI / 4, 0), 0.03), part(_cone(r * 0.16, r * 0.17, 4), '#f4c53f', _tm(x, y + r * 0.97, z, 0, Math.PI / 4, 0), 0)];
  const NEAR = {
    olympe: () => _merge([drum(3.3, 3.3, 0.22, '#d8cdb6', 0, 0, 0, 24), drum(3.0, 3.0, 0.22, '#e6decb', 0, 0.22, 0, 24), drum(2.7, 2.7, 0.22, '#efe9dc', 0, 0.44, 0, 24), drum(1.5, 1.5, 2.5, '#e2d6bf', 0, 0.66, 0, 16),
      ...ring(12, 2.35, (a, b) => drum(0.19, 0.16, 2.35, '#f4efe4', a, 0.66, b, 8)), ...ring(12, 2.35, (a, b) => block(0.46, 0.13, 0.46, '#efe9dc', a, 3.0, b)), drum(2.62, 2.62, 0.2, '#3f7cb0', 0, 3.13, 0, 24), drum(2.75, 2.75, 0.14, '#efe9dc', 0, 3.33, 0, 24), part(_cone(2.95, 1.25, 24), sh('#a8482c', '#dd7a4a', -0.6, 0.6), _tm(0, 4.09, 0)), part(_ico(0.2), '#e0ac3c', _tm(0, 4.8, 0))]),   // round temple
    khemet: () => _merge([...pyramid(5.0, 0, 0, 0), ...pyramid(3.4, 6.6, -2.4, 0), ...pyramid(1.7, 9.6, 1.6, 0)]),
    asgard: () => { const s = []; for (let i = 0; i < 18; i++) { const t = i / 18 * 6.2832, x = Math.cos(t) * 5.2, z = Math.sin(t) * 1.9 * Math.pow(Math.abs(Math.sin(t)), 0.35), h = 0.8 + 1.7 * Math.pow(Math.abs(Math.cos(t)), 3); s.push(part(_jitter(_cyl(0.16, 0.34, h, 5, true), 0.1, i), sh('#66707c', '#a5adb6', -h / 2, h / 2), _tm(x, h / 2 - 0.05, z, 0, i, Math.cos(t) * -0.1)), part(_ico(0.24), '#edf3f7', _tm(x + 0.1, 0.02, z + 0.2, 0, i, 0, 1.4, 0.45, 1))); } return _merge(s); },   // stone ship
    svarga: () => { const s = [block(5.2, 0.35, 4.2, '#a9603f'), block(4.4, 0.35, 3.4, '#d8a878', 0, 0.35)]; const tower = (x, z, w, h) => { for (let i = 0; i < 8; i++) { const k = Math.pow(1 - i / 8.6, 0.72); s.push(block(w * k, h / 8 * 1.02, w * k, i % 2 ? '#c98a5e' : '#e4bd8f', x, 0.7 + i * h / 8, z, 0), block(w * k * 0.4, h / 8, w * k * 1.12, '#dca674', x, 0.7 + i * h / 8, z)); } s.push(drum(w * 0.2, w * 0.26, 0.22, '#e4bd8f', x, 0.7 + h, z), part(_cone(0.12, 0.6, 6), '#f0b63c', _tm(x, 1.2 + h, z))); };
      tower(-0.7, 0, 2.2, 4.2); tower(1.4, 0, 1.5, 2.0); s.push(block(0.5, 0.9, 0.06, '#5a2d24', 1.4, 0.7, 0.86)); return _merge(s); },   // shikhara temple
  };
  const FAR = {
    olympe: () => { const s = []; [[0, 0, 26, 40], [-20, 6, 20, 27], [20, 4, 19, 29], [38, 10, 15, 18]].forEach((q, i) => s.push(part(_jitter(new THREE.ConeGeometry(q[2], q[3], 11, 6), 2.4, 60 + i), (x, y) => _mix(C(y < 0 ? '#8fa08f' : '#a3abb5'), C('#f7f4ee'), _sm(q[3] * 0.10, q[3] * 0.18, y + 1.5 * Math.sin(x * 1.7))), _tm(q[0], q[3] / 2 - 3, q[1])))); return _merge(s); },
    khemet: () => _merge([...pyramid(17, 0, 0, 0), ...pyramid(13, 25, -7, 0), ...pyramid(7, 43, 4, 0)]),
    asgard: () => { const s = [part(_jitter(new THREE.CylinderGeometry(2.0, 5.5, 26, 9, 5, true), 0.9, 1), sh('#57483f', '#8a7664', -13, 13), _tm(0, 13, 0))]; ring(9, 1, (a, b, t, i) => { const l = 13 + 4 * _th(i, 1, 1); s.push(part(_cyl(0.5, 1.2, l, 5), '#75624f', _tm(a * l * 0.38, 25 + l * 0.2, b * l * 0.38, b * 1.0, 0, -a * 1.0)), blob(6.2, '#6f8a56', '#d3c56a', a * 13, 31 + 3 * _th(i, 2, 1), b * 10, 1.15, 0.55, 70 + i)); }); s.push(blob(8.5, '#7a9458', '#e0d074', 0, 36, 0, 1.25, 0.6, 90)); return _merge(s); },   // Yggdrasil
    svarga: () => { const s = []; [[24, 9], [18, 9], [12.5, 9], [7.5, 9], [3.6, 10]].forEach((q, i) => { s.push(part(_jitter(new THREE.CylinderGeometry(q[0] * 0.8, q[0], q[1], 14, 2, true), 0.9, 40 + i), sh(i < 2 ? '#5f7f5c' : '#c0863c', i < 2 ? '#a9a95c' : '#f6d27c', -5, 5), _tm(0, i * 8.4 + 3, 0)), part(_cyl(0.01, q[0] * 0.82, 1.6, 14), i < 2 ? '#86a85a' : '#f4cf78', _tm(0, i * 8.4 + 8.2, 0))); }); return _merge(s); },   // Mount Meru
  };
  function bifrost() {   // three colours, as told in the Gylfaginning; `u` 0..1 across, fades at both feet
    const P = [], A = [], cols = [C('#ff9a6a'), C('#9fe0a0'), C('#7fb8f2')], N = 40, R = 60; const Col = [];
    for (let b = 0; b < 3; b++) for (let i = 0; i < N; i++) { const q = (k, o) => { const t = Math.PI * (0.06 + 0.86 * k / N), r = R + (b + o) * 1.5; return [Math.cos(t) * r, Math.sin(t) * r * 0.62, 0]; }, a = q(i, 0), c = q(i + 1, 0), d = q(i, 1), e = q(i + 1, 1); P.push(...a, ...c, ...d, ...d, ...c, ...e); for (let v = 0; v < 6; v++) Col.push(cols[b].r * 1.4, cols[b].g * 1.4, cols[b].b * 1.4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  }

  /* what grows where: river edge, open ground, woods (kind, weight) */
  const FLORA = {
    olympe: { edge: ['reed', 'reed', 'oleander'], open: ['meadow', 'meadow', 'meadow', 'lavender', 'oleander', 'boulder'], wood: ['olive', 'olive', 'olive', 'cypress', 'umbrella'], relic: 'column' },
    khemet: { edge: ['papyrus', 'papyrus', 'reed'], open: ['meadow', 'boulder', 'pebble', 'pebble'], wood: ['datepalm', 'palmlow', 'datepalm', 'acacia'], relic: 'obelisk' },
    asgard: { edge: ['reed', 'boulder'], open: ['meadow', 'meadow', 'heather', 'heather', 'boulder'], wood: ['pine', 'pineSnow', 'pineSnow', 'birch', 'birch'], relic: 'runestone' },
    svarga: { edge: ['reed', 'hibiscus', 'bamboo'], open: ['meadow', 'meadow', 'meadow', 'hibiscus', 'boulder'], wood: ['banyan', 'flame', 'cocopalm', 'bamboo', 'banyan'], relic: 'stupa' },
  };
  const LOW = { meadow: 1, lavender: 1, reed: 1, lotus: 1, pebble: 1, heather: 1 };

  /* 'auto': light on a small touch screen, or once the game has run under 28 images a second for 4 s (kept until the page is closed) */
  let slow = false, last = 0, sum = 0, count = 0;
  function pace() {
    const t = performance.now(), d = t - last; last = t; if (slow || d > 400) { sum = count = 0; return; }   // longer: loading, or the page was hidden
    sum += d; count++; if (sum > 4000) { slow = sum / count > 1000 / 28; sum = count = 0; }
  }
  const landLite = () => { const d = MFSettings.get('decor'); return d === 'leger' || (d !== 'complet' && (slow || MFEnv.compact)); };
  function build(world) {
    const war = world.war, roads = terrainRoads(world), ids = war ? war.roads.flatMap((w) => [w.players.left.faction, w.players.right.faction]) : [world.players.left.faction, world.players.right.faction];
    const lite = landLite(), key = 'land|' + (war ? war.kind : '') + '|' + ids.join('|') + (lite ? '|lite' : ''); if (TERRAIN.key === key) return; disposeTerrain(); TERRAIN.key = key; const t0 = performance.now();
    const L = terrainLayout(); L.roads = roads; L.ids = ids; const F = (s) => ids[s], H = (x, z) => height(x, z, L), seed = ids.reduce((a, f) => a * 7 + LAND_KINDS.indexOf(f), 5), grp = new THREE.Group(); grp.name = 'terrain';
    const span = (k) => { const l = roads.map((R) => R[k]); return [(Math.min(...l) + Math.max(...l)) / 2, (Math.max(...l) - Math.min(...l)) / 2]; }, [mx, ex] = span('x'), [mz, ez] = span('z');   // middle and half size of the lot of roads
    const mids = war && war.map.rows ? roads.slice(1).map((R, i) => (R.z + roads[i].z) / 2) : [], siege = !!(war && war.map.siege); bend = siege;
    if (mids.length) L.between = (x, z) => Math.min(...mids.map((m) => Math.abs(z - m - 0.7 * Math.sin(x * 0.09) - 0.4 * Math.sin(x * 0.21 + 2))));   // same curve as in land-shader.js
    const heart = (riverX(18) + riverX(-18)) / 2;   // where the two halves of the road's river come out
    L.lakes = siege ? [[roads.reduce((a, R) => a + R.x / 3, 0), roads.reduce((a, R) => a + R.z / 3, 0), 11.5, 11.5]] : mids.map((m) => [heart, m + 0.7 * Math.sin(heart * 0.09) + 0.4 * Math.sin(heart * 0.21 + 2), 13.5, 9.3]);
    const RM = roads.map((R) => _tm(R.x, 0, R.z, 0, R.a, 0)), toMap = (r, x, z) => { const R = roads[r]; return [R.x + x * R.c + z * R.s, R.z + z * R.c - x * R.s]; };
    /* a Sanctuary shared by two roads has one court, turned like the first road of its player */
    const home = (s) => { if (!war) return s; const seat = war.map.roads[s >> 1][s % 2], r = war.seats[seat].held[0]; return r * 2 + war.map.roads[r].indexOf(seat); }, court = (s) => { const q = home(s), d = q % 2 ? -1 : 1, R = roads[q >> 1], [x, z] = toMap(q >> 1, L.sanc[q % 2], 0); return new THREE.Vector4(x, z, d * R.c, d * R.s); };
    if (siege) L.zones = L.zones.filter((z) => z.z0 > 0);   // nothing is built inside the triangle
    const pad = (l, n, v) => l.concat(Array(Math.max(0, n - l.length)).fill(v)), V3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }, sides = ids.map((_, s) => s);
    const uni = { uP: { value: pad(ids.flatMap((f) => LAND_PAL[f].map(V3)), 114, new THREE.Vector3()) }, uK: { value: pad(ids.map((f) => LAND_KINDS.indexOf(f)), 6, 0) }, uR: { value: pad(roads.map((R) => new THREE.Vector4(R.x, R.z, R.c, R.s)), 3, new THREE.Vector4()) }, uC: { value: pad(sides.map(court), 6, new THREE.Vector4()) },
      uN: { value: roads.length }, uM: { value: mids.length }, uMid: { value: pad(mids, 2, 0) }, uHalfW: { value: MAP_WORLD_W / 2 }, uZ: { value: pad(L.zones.map((z) => new THREE.Vector4(z.x0, z.x1, z.z0, z.z1)), 4, new THREE.Vector4(1, 0, 1, 0)) },
      uSanc: { value: new THREE.Vector2(L.sanc[0], L.sanc[1]) }, uRoad: { value: L.roadHalf }, uEnd: { value: L.roadEnd }, uTime: { value: 0 }, uL: { value: pad(L.lakes.map((q) => new THREE.Vector4(...q)), 2, new THREE.Vector4(0, 0, 1, 1)) }, uNL: { value: L.lakes.length }, uLite: { value: lite ? 1 : 0 }, uBend: { value: siege ? 1 : 0 } };
    const land = landMaterial('land', uni), vc = new THREE.MeshLambertMaterial({ vertexColors: true }); TERRAIN.mats = [land, vc];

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
    roads.forEach((_, r) => { const s = [], bx = river(0), zr = L.roadHalf + 0.42; [0, 1].forEach((e) => { const K = F(r * 2 + e), p = LAND_PAL[K], d = e ? 1 : -1, wood = K === 'asgard', a = wood ? '#6b4e37' : p[9], b = wood ? '#553d2b' : p[10];
      s.push(block(3.9, 0.62, L.roadHalf * 2 + 0.9, b, bx + d * 1.95, -0.62)); [-1, 1].forEach((q) => { s.push(block(0.8, 1.2, 0.8, b, bx + d * 2.1, -1.3, q * (zr - 0.5)));
        if (wood) { for (let i = 0; i < 4; i++) s.push(block(0.14, 0.5, 0.14, a, bx + d * (0.5 + i * 1.05), 0, q * zr)); s.push(block(3.9, 0.12, 0.12, b, bx + d * 1.95, 0.44, q * zr)); }
        else { s.push(block(3.9, 0.12, 0.34, b, bx + d * 1.95, 0, q * zr), block(3.9, 0.1, 0.36, a, bx + d * 1.95, 0.42, q * zr)); for (let i = 0; i < 8; i++) s.push(K === 'khemet' ? block(0.3, 0.3, 0.2, i % 2 ? p[13] : a, bx + d * (0.3 + i * 0.48), 0.12, q * zr) : drum(0.1, 0.07, 0.3, a, bx + d * (0.3 + i * 0.48), 0.12, q * zr, 6)); }
        s.push(block(0.6, 0.62, 0.6, a, bx + d * 4.05, 0, q * zr), part(new THREE.OctahedronGeometry(0.2, 0), p[14], _tm(bx + d * 4.05, 0.8, q * zr))); }); });
      const br = new THREE.Mesh(_merge(s).applyMatrix4(RM[r]), vc); br.castShadow = br.receiveShadow = true; grp.add(br); });

    /* planting: woods in groves with clearings, drifts of flowers, the bank; the road, zones and courts stay free */
    const inst = {}, put = (s, kind, x, z, k, ry, y) => { const near = Math.abs(x - mx) < 62 + ex && Math.abs(z - mz) < 34 + ez, id = [s, kind, near ? 1 : 0].join('|'); (inst[id] = inst[id] || []).push([x, y == null ? H(x, z) - 0.04 : y, z, k, ry]); };
    const courts = sides.map(court), rnd = makeRNG(seed * 101 + 9), zN = -(L.flatZ + 6.5), lm = [-30, 30], free = (r) => !siege && toMap(r, 0, 0)[1] <= mz - ez + 1;   // centre of the landmarks of each half ; only behind the first row
    const cell = 1.75; for (let gx = mx - ex - 112; gx < mx + ex + 112; gx += cell) for (let gz = mz - ez - 74; gz < mz + ez + 74; gz += cell) {
      const X = gx + rnd() * cell, Z = gz + rnd() * cell, l = nearest(X, Z, L), x = l.x, z = l.z, r1 = rnd(), r2 = rnd(), r3 = rnd(), ry = r3 * 6.28, ax = Math.abs(x), az = Math.abs(z), rd = Math.abs(x - river(z)), e = x > river(z) ? 1 : 0, s = l.r * 2 + e, mid = L.between ? L.between(X, Z) : 99, K = F(s), fl = FLORA[K], pick = (a) => a[Math.floor(r2 * a.length)];
      const out = Math.max(ax - L.flatX, az - L.flatZ); if (out > 16 && r3 < 0.45) continue; if (lite && r2 * 7.3 % 1 < (out > 10 ? 0.75 : 0.45)) continue;   // sparser far away, and with the light scenery
      if (az < L.roadHalf + 1.1 && ax < L.roadEnd + 3) continue; if (_inZone(x, z, L, 0.7) || courts.some((q) => Math.hypot(X - q.x, Z - q.y) < 9.2)) continue;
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
      if (r1 < tree + dens) put(s, pick(fl.open), X, Z, 0.7 + r3 * 0.6, ry); else if (r1 < tree + dens + 0.03) put(s, 'pebble', X, Z, 0.7 + r2, ry);
    }
    sides.forEach((s) => { const e = s % 2, r = s >> 1, d = e ? -1 : 1, way = 'way' + LAND_KINDS.indexOf(F(s)); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const [x, z] = toMap(r, L.sanc[e] + d * (11.5 + i * 5.2), q * (L.roadHalf + 0.95)); put(s, way, x, z, 1, roads[r].a + (e ? Math.PI : 0), 0); } });   // the sacred way
    const geo = {}; let n = 0;
    for (const id in inst) { const [s, kind, near] = id.split('|'), K = F(+s), gk = K + kind, list = inst[id]; const im = new THREE.InstancedMesh(geo[gk] = geo[gk] || PROPS[kind](K), vc, list.length), tint = new THREE.Color(), way = kind.startsWith('way');
      list.forEach((q, i) => { im.setMatrixAt(i, _tm(q[0], q[1], q[2], 0, q[4], 0, q[3])); const k = way ? 1 : 0.86 + 0.26 * _th(Math.round(q[0] * 10), Math.round(q[2] * 10), 5), h = way ? 0 : (_th(Math.round(q[2] * 10), i, 8) - 0.5) * 0.09; tint.setRGB(k + h, k, k - h); im.setColorAt(i, tint); });
      im.frustumCulled = false; im.castShadow = near === '1' && !LOW[kind]; im.receiveShadow = true; grp.add(im); n += list.length; }

    /* landmarks and horizon */
    sides.filter((s) => free(s >> 1)).forEach((s) => { const e = s % 2, K = F(s), d = e ? 1 : -1, [px, pz] = toMap(s >> 1, lm[e], zN), a = new THREE.Mesh(NEAR[K](), vc); a.position.set(px - (K === 'khemet' ? 3 : 0), Math.max(0, Math.min(H(px, pz), 0.8)) - 0.05, pz - (K === 'khemet' ? 4 : 1)); a.castShadow = a.receiveShadow = true; grp.add(a); if (war) return;
      const f = new THREE.Mesh(FAR[K](), vc); f.position.set(d * 50, 2, -92); f.scale.x = d; grp.add(f); if (K === 'asgard') { const b = bifrost(); b.position.set(d * 34, 0, -104); grp.add(b); TERRAIN.mats.push(b.material); } });
    { const s = [], r = makeRNG(seed * 7 + 3); for (let i = 0; i < 54; i++) { const a = i / 54 * 6.2832 + (r() - 0.5) * 0.1, back = i % 2, R = (back ? 142 : 122) + r() * 10, x = mx + Math.cos(a) * (R + ex), z = mz + Math.sin(a) * (R * 0.92 + ez), l = terrainLocal(x, z, L), K = F(l.r * 2 + (l.x > 0 ? 1 : 0)), B = TERRAIN_BIOMES[K], hh = (back ? 22 : 11) + r() * (back ? 20 : 9), w = 14 + r() * 10, mesa = K === 'khemet', top = mesa ? hh * 0.5 : hh, haze = C(B.fog).multiplyScalar(1.15), lo = _mix(C(B.mtn[1]), haze, back ? 0.6 : 0.28), hi = _mix(C(B.mtn[2]), haze, back ? 0.55 : 0.2), sn = C('#f4f7f9');
      const gm = mesa ? _jitter(new THREE.CylinderGeometry(w * 0.6, w, top, 9, 3), 1.2, i) : _jitter(new THREE.ConeGeometry(w, top, 9, 5), 2.0, i); s.push(part(gm, (px, y) => { const c = _mix(lo, hi, _sm(-top / 2, top / 2, y)); return K === 'asgard' && y > -top * 0.08 + Math.sin(px) * 1.5 ? _mix(c, sn, 0.85) : c; }, _tm(x, top / 2 - 3, z, 0, r() * 6, 0), 0.05)); }
      grp.add(new THREE.Mesh(_merge(s), vc));
      const c = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832 + r() * 0.2, R = 132 + r() * 26, y = 34 + r() * 22, k = 3 + Math.floor(r() * 3); for (let j = 0; j < k; j++) c.push(part(new THREE.IcosahedronGeometry(6 + r() * 5, 2), sh('#cfd9e6', '#ffffff', -5, 5), _tm(mx + Math.cos(a) * (R + ex) - Math.sin(a) * (j - k / 2) * 8, y + (j % 2) * 2.5, mz + Math.sin(a) * (R + ez) + Math.cos(a) * (j - k / 2) * 8, 0, a, 0, 1.5, 0.42, 1.1), 0.02)); }
      const cm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#5a6470') }); grp.add(new THREE.Mesh(_merge(c), cm)); TERRAIN.mats.push(cm); }

    /* sky, haze, light: warm sun, cool shadows */
    { const lf = ids[0], rf = ids[1], raw = (h) => new THREE.Color(h), BL = TERRAIN_BIOMES[lf], BR = TERRAIN_BIOMES[rf], cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const q = cv.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 256), st = (o, c) => gr.addColorStop(o, '#' + c.getHexString()); const m = (i) => _mix(raw(BL.sky[i]), raw(BR.sky[i]), 0.5);
      st(0, m(0)); st(0.4, m(1)); st(0.72, _mix(m(2), raw('#ffe9cc'), 0.35)); st(1, m(2)); q.fillStyle = gr; q.fillRect(0, 0, 8, 256); if (stage.background && stage.background.dispose) stage.background.dispose(); stage.background = new THREE.CanvasTexture(cv);
      stage.fog.color.copy(_mix(raw(BL.fog), raw(BR.fog), 0.5)); stage.fog.near = 78 + ez; stage.fog.far = 230 + ez + ex; hemiLight.groundColor.copy(_mix(raw(LAND_PAL[lf][0]), raw(LAND_PAL[rf][0]), 0.5).multiplyScalar(0.62)); }
    stage.add(grp); TERRAIN.group = grp; if (war) War3D.lay(); let tris = 0; grp.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
    TERRAIN.stats = { ms: Math.round(performance.now() - t0), instances: n, meshes: grp.children.length, tris: Math.round(tris) };
  }
  return { build: build, pace: pace };
})();
function ensureTerrain(world) { Land3D.pace(); Land3D.build(world); }   // called at every image by syncScene ; rebuilt only when the match-up or the scenery setting changes
document.getElementById('scene').addEventListener('webglcontextrestored', () => { TERRAIN.key = 'lost'; });   // the painted ground of the light scenery is lost with the graphics card
