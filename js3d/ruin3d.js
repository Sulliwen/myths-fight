/* =====================================================================
 * Myths Fight 3D — ruin3d.js
 * A building that really falls to pieces, whatever its model (docs/20 « La scène finale »). Its mesh is cut along what it is made of: a column stays whole and topples, the rest breaks into blocks that drop, bounce once or twice and pile up.
 * Ruin3D.of(group, seed) prepares the pieces ; they join the building when it falls, and leave the scene with it ; ruin.at(s) plays the fall s seconds after the first tremor ; ruin.dust(P, s) adds the dust. The same fall every time for a given seed.
 * ===================================================================== */
const Ruin3D = (function () {
  const PI2 = Math.PI * 2, CELL = 1.05, FOOT = 0.62, G = 8.5, STEP = 1 / 90, TREMOR = 0.55, SWEEP = 0.95;   // CELL: size of a block ; FOOT: below, the steps of the building, which stay ; TREMOR: it shakes first ; SWEEP: time for the fall to run from one end to the other
  const cl = (v) => Math.max(0, Math.min(1, v)), rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const unit = (a) => (!a.normalized ? 1 : { Int8Array: 1 / 127, Uint8Array: 1 / 255, Int16Array: 1 / 32767, Uint16Array: 1 / 65535 }[(a.array || a.data.array).constructor.name] || 1);
  /* The triangles of a mesh, sorted by piece. Triangles that share a corner are one part ; a small part goes whole to the block it stands in, a tall thin one is a column, a large one is cut. */
  function cut(mesh, M, into) {
    const g = mesh.geometry, p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count, u = unit(p), at = idx ? (i) => idx.getX(i) : (i) => i, up = new Int32Array(p.count).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), V = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * u, p.getY(i) * u, p.getZ(i) * u).applyMatrix4(M).toArray(V, i * 3); const k = Math.round(v.x * 1000) + ',' + Math.round(v.y * 1000) + ',' + Math.round(v.z * 1000), j = seen.get(k); if (j == null) seen.set(k, i); else up[i] = find(j); }
    for (let t = 0; t < n; t += 3) { const a = find(at(t)); up[find(at(t + 1))] = a; up[find(at(t + 2))] = a; }
    const parts = new Map(); for (let t = 0; t < n; t++) { const i = at(t), r = find(i); let b = parts.get(r); if (!b) parts.set(r, b = new THREE.Box3()); b.expandByPoint(v.fromArray(V, i * 3)); }
    const cell = (x, y, z) => Math.floor(x / CELL) + ':' + Math.floor((y - FOOT) / CELL) + ':' + Math.floor(z / CELL), c = new THREE.Vector3(), s = new THREE.Vector3();
    for (const [r, b] of parts) { b.getCenter(c); b.getSize(s); const wide = Math.max(s.x, s.z); b.key = b.max.y <= FOOT ? 'foot' : s.y > 1.4 && wide < 0.9 ? 'column' + r : Math.max(wide, s.y) < 1.7 ? cell(c.x, c.y, c.z) : null; }
    for (let t = 0; t < n; t += 3) {
      const q = [at(t), at(t + 1), at(t + 2)]; let k = parts.get(find(q[0])).key; if (!k) { const m = (d) => (V[q[0] * 3 + d] + V[q[1] * 3 + d] + V[q[2] * 3 + d]) / 3; k = m(1) <= FOOT ? 'foot' : cell(m(0), m(1), m(2)); }
      k = mesh.id + '/' + k; let o = into.get(k); if (!o) into.set(k, o = { mesh: mesh, M: M, column: k.includes('column'), foot: k.endsWith('/foot'), idx: [], box: new THREE.Box3() }); for (const i of q) { o.idx.push(i); o.box.expandByPoint(v.fromArray(V, i * 3)); }
    }
  }
  function piece(o) {
    const from = o.mesh.geometry, g = new THREE.BufferGeometry(), old = new Map(), list = [], idx = o.idx.map((i) => { let j = old.get(i); if (j == null) { old.set(i, j = list.length); list.push(i); } return j; });
    for (const k in from.attributes) { const a = from.attributes[k], src = a.isInterleavedBufferAttribute ? a.data.array : a.array, stride = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, off = a.isInterleavedBufferAttribute ? a.offset : 0, to = new src.constructor(list.length * a.itemSize); list.forEach((i, j) => { for (let d = 0; d < a.itemSize; d++) to[j * a.itemSize + d] = src[i * stride + off + d]; }); g.setAttribute(k, new THREE.BufferAttribute(to, a.itemSize, a.normalized)); }
    g.setIndex(idx); g.boundingBox = from.boundingBox; const m = new THREE.Mesh(g, o.mesh.material); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m;
  }
  let last = null;
  function of(group, seed) {
    if (last) last.free(); group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), found = new Map(), root = new THREE.Group(), whole = group.children.slice(), all = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
    group.traverse((m) => { if (m.isMesh && m.geometry.attributes.position.count > 200 && !/fire/i.test([].concat(m.material)[0].name || '')) cut(m, inv.clone().multiply(m.matrixWorld), found); });   // neither its fires nor the light at its heart
    const P = [...found.values()].map((o, i) => { o.box.getCenter(c); o.box.getSize(s); all.union(o.box); return { o: o, m: piece(o), i: i + (seed || 0) * 97, column: o.column, foot: o.foot, c: c.clone(), h: s.y, r: Math.max(0.1, Math.min(s.x, s.y, s.z) / 2), size: s.length() / 2 }; });
    P.forEach((p) => root.add(p.m)); const long = all.max.x - all.min.x > all.max.z - all.min.z ? 'x' : 'z', H = all.max.y, span = all.max[long] - all.min[long];
    let clock = 0; const T = new THREE.Matrix4(), B = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    function reset() {
      clock = 0; for (const p of P) {
        const R = (n) => rnd(p.i * 13 + n), a = Math.atan2(p.c.z, p.c.x) + (R(1) - 0.5) * 1.5, d = Math.hypot(p.c.x, p.c.z); p.pos = p.c.clone(); p.q = new THREE.Quaternion(); p.still = false; p.hits = 0; p.fall = 0.04; p.turn = 0;
        p.go = TREMOR + SWEEP * (p.c[long] - all.min[long]) / span + 0.22 * p.c.y / H + 0.14 * R(2); p.out = [Math.cos(a), Math.sin(a)]; p.v = new THREE.Vector3(p.out[0] * (0.3 + 1.5 * R(3)), 0.2 * R(4), p.out[1] * (0.3 + 1.5 * R(3)));
        p.axis = new THREE.Vector3(p.out[1] + R(5) - 0.5, (R(6) - 0.5) * 0.8, -p.out[0] + R(7) - 0.5).normalize(); p.w = (0.6 + 2.2 * R(8)) / Math.max(0.6, p.size); p.rest = 0.12 + p.r * 0.8 + 1.15 * Math.exp(-d * d / 5) * R(9) + 0.35 * R(10) * (d < 3.4 ? 1 : 0);
      }
    }
    function step() {
      clock += STEP; for (const p of P) {
        if (p.foot || p.still || clock < p.go) continue;
        if (p.column) { p.turn += (0.35 + 1.5 * G / p.h * Math.sin(p.fall)) * STEP; p.fall += p.turn * STEP; const flat = Math.PI / 2 - 0.05; if (p.fall >= flat) { p.fall = flat; if (++p.hits > 2 || p.turn < 0.4) p.still = true; else p.turn *= -0.16; } continue; }
        p.v.y -= G * STEP; p.pos.addScaledVector(p.v, STEP); p.q.premultiply(new THREE.Quaternion().setFromAxisAngle(p.axis, p.w * STEP));
        if (p.pos.y <= p.rest && p.v.y < 0) { p.pos.y = p.rest; if (++p.hits > 2 || p.v.y > -0.6) p.still = true; p.v.y *= -0.24; p.v.x *= 0.5; p.v.z *= 0.5; p.w *= 0.45; }
      }
    }
    const ruin = {
      pieces: P, root: root, time: TREMOR + SWEEP + 1.9,
      at: function (t) {
        const on = t > 0; if (on && !root.parent) group.add(root); root.visible = on; whole.forEach((o) => { o.visible = !on; }); if (!on) return; if (t < clock - STEP) reset(); while (clock + STEP <= t) step();
        for (const p of P) {
          const q = p.m.matrix; if (p.foot) { q.copy(p.o.M); continue; } const shake = clock < p.go ? 0.035 * cl(t / TREMOR) : 0, sx = shake * Math.sin(t * 61 + p.c.y * 2), sz = shake * Math.sin(t * 53 + p.c.y * 2 + 1);
          if (p.column) { const y = p.c.y - p.h / 2, tip = clock < p.go ? 0 : p.fall - 0.04; T.makeRotationAxis(v.set(p.out[1], 0, -p.out[0]), tip); q.makeTranslation(p.c.x + sx, y + (p.r - y + 0.15) * cl(tip / 1.5), p.c.z + sz).multiply(T).multiply(B.makeTranslation(-p.c.x, -y, -p.c.z)).multiply(p.o.M); }
          else q.compose(v.set(p.pos.x + sx, p.pos.y, p.pos.z + sz), p.q, one).multiply(B.makeTranslation(-p.c.x, -p.c.y, -p.c.z)).multiply(p.o.M);
          p.m.matrixWorldNeedsUpdate = true;
        }
      },
      /* Dust: thrown out at the foot as the stones land, then a cloud that rises over the ruins and thins out. P: the shapes of the powers. */
      dust: function (P, t) {
        const x = group.position.x, z = group.position.z, u = t - TREMOR - 0.25; if (u < -0.6) return;
        for (let i = 0; i < 70; i++) { const from = 1.5 * rnd(i + 3), life = 1.8 + 1.7 * rnd(i + 11), q = (u - from) / life; if (q <= 0 || q >= 1) continue; const low = i % 5 < 3, a = i * 2.4 + rnd(i) * 1.5, k = 1 - Math.pow(1 - q, 2.4), r = low ? 2 + 4.6 * k * (0.6 + 0.6 * rnd(i + 20)) : 2.6 * rnd(i + 21), s = (0.45 + 1.15 * k) * (0.7 + 0.6 * rnd(i + 31)); P.put('ball', ['#d9ceb6', '#c7bba1', '#b3a78f'][i % 3], 0.5 * Math.pow(1 - q, 1.3) * Math.min(1, q * 9), 'fade', x + Math.cos(a) * r, 0.3 + (low ? 0.9 : 1 + 4.2 * rnd(i + 41)) * k, z + Math.sin(a) * r, s, s * 0.8, s); }
        P.sparks(x, 1.6, z, 26, u - 0.3, 1.5, 6.5, '#d8cfbc', 5, 9, 0.24, 'lit'); P.sparks(x, 1, z, 18, u - 1, 1.3, 5.5, '#b9ac94', 9, 9, 0.2, 'lit');
      },
      free: function () { P.forEach((p) => p.m.geometry.dispose()); if (root.parent) root.parent.remove(root); if (last === ruin) last = null; },
    };
    reset(); return (last = ruin);
  }
  return { of: of };
})();
