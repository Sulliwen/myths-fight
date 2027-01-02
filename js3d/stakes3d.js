/* =====================================================================
 * Myths Fight 3D — stakes3d.js
 * The stakes of « Au pré » once the mallet has met them (docs/20 « Le coup de maillet »): they lean, tear out of the ground, fly, bounce and roll ; with splinters and clods. Display only: what counts is in LESSON_RULES.pre (js/lessons-asgard.js).
 * A stake is two weights, its point and its head, kept at the same distance from each other ; everything else follows. Used by js3d/rider3d.js.
 * ===================================================================== */
const Stakes3D = (function () {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), cl = (x) => Math.max(0, Math.min(1, x)), UP = V3(0, 1, 0);
  const HEAD = 0.69, G = 8.2, LOW = [0.055, 0.095], MASS = [0.42, 0.58], BITS = 64;   // HEAD: height of its head, where it is struck ; LOW: how near the ground its point and its head can come ; MASS: the head is the heavier end
  let kit = null, posts = [], bits = null, list = [], next = 0; const D = V3(), N = V3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), SIZE = V3(), HUE = new THREE.Color();
  function build(k) {
    kit = k; posts = Array.from({ length: 8 }, () => { const o = k.take(k.lib, 'pieu'); k.S.add(o); return o; });
    bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), BITS); bits.frustumCulled = false; bits.castShadow = true; k.S.add(bits);
    list = Array.from({ length: BITS }, () => ({ t: 9, d: 0, p: V3(), v: V3(), q: new THREE.Quaternion(), ax: V3(1, 0, 0), w: 0, s: V3(), down: false })); for (let i = 0; i < BITS; i++) { bits.setColorAt(i, HUE.set('#d9b57c')); bits.setMatrixAt(i, M.makeScale(0, 0, 0)); }
  }
  /* Splinters of pale wood, or clods of earth: thrown from there, the same way as the blow. */
  const WOOD = ['#f0d5a0', '#dcb67a', '#c79a5e', '#8b623a'], EARTH = ['#4a3524', '#5d4430', '#3a2a1d', '#5f7a35'], rnd = (a, b) => a + Math.random() * (b - a);
  function burst(at, dir, n, what, push) {
    for (; n > 0; n--) { const i = next++ % BITS, b = list[i], wood = what === 'wood'; b.t = 0; b.d = wood ? rnd(1.6, 2.6) : rnd(5, 8); b.down = false; b.p.set(at.x + rnd(-0.05, 0.05), at.y + rnd(-0.04, 0.04), at.z + rnd(-0.05, 0.05)); b.v.copy(dir).multiplyScalar(push * rnd(0.35, 1.1)).add(D.set(rnd(-1, 1) * (wood ? 1.1 : 0.6), rnd(0.5, 2.3) * (wood ? 1 : 0.75), rnd(-1, 1) * (wood ? 1.1 : 0.6)));
      b.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); b.w = rnd(8, 26); if (wood) b.s.set(rnd(0.008, 0.018), rnd(0.035, 0.13), rnd(0.005, 0.010)); else { const s = rnd(0.022, 0.058); b.s.set(s, s * rnd(0.6, 0.9), s * rnd(0.7, 1.2)); } const c = wood ? WOOD : EARTH; bits.setColorAt(i, HUE.set(c[Math.floor(Math.random() * c.length)])); }
    bits.instanceColor.needsUpdate = true;
  }
  function fly(dt) {
    for (let i = 0; i < BITS; i++) { const b = list[i]; if (b.t > b.d) continue; b.t += dt; if (!b.down) { b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); b.q.premultiply(Q.setFromAxisAngle(b.ax, b.w * dt)); if (b.p.y < 0.014) { b.p.y = 0.014; if (b.v.y < -0.9) { b.v.y *= -0.28; b.v.x *= 0.5; b.v.z *= 0.5; b.w *= 0.5; } else { b.down = true; } } } const k = b.t > b.d ? 0 : cl((b.d - b.t) / 0.5); bits.setMatrixAt(i, M.compose(b.p, b.q, SIZE.copy(b.s).multiplyScalar(k))); }
    bits.instanceMatrix.needsUpdate = true;
  }

  /* --- A stake that has been struck. dir: where the mallet was going ; push: speed given to its head --- */
  const where = (p) => [kit.LANE.x + p.y * kit.WIDE, kit.LANE.z - p.x];
  function knock(p, dir, push, force) {
    const o = posts.find((q) => q.userData.of === p); if (!o || o.userData.b) return; const [x, z] = where(p), b = o.userData.b = { a: V3(x, 0, z), h: V3(x, HEAD, z), va: V3(), vh: V3().copy(dir).multiplyScalar(push), free: false, force: force, t: 0, loud: 4, spin: (Math.random() < 0.5 ? -1 : 1) * rnd(1.5, 4) };
    b.vh.y = Math.max(b.vh.y, 0); o.userData.shake = null; if (force > 0) burst(D.set(x, HEAD - 0.02, z).addScaledVector(dir, -0.07).clone(), dir, Math.round(9 + 15 * force), 'wood', 1 + push * 0.35); if (force > 0) kit.dust(x, z, 2 + Math.round(3 * force), 'dust', HEAD);
  }
  /* A blow too weak: it trembles, and stays. */
  function shake(p, side) { const o = posts.find((q) => q.userData.of === p); if (o && !o.userData.b) o.userData.shake = { t: 0, side: side }; }
  /* Its length never changes: what would stretch it is shared between its two ends. */
  function hold(b) { N.copy(b.h).sub(b.a); const far = N.length() || 1; N.divideScalar(far); const e = far - HEAD, a = b.free ? MASS[1] : 0, h = 1 - a, r = D.copy(b.vh).sub(b.va).dot(N); b.a.addScaledVector(N, e * a); b.h.addScaledVector(N, -e * h); b.va.addScaledVector(N, r * a); b.vh.addScaledVector(N, -r * h); }
  function ground(b, q, v, low) {
    if (q.y >= low) return; q.y = low; const hit = -v.y; if (hit > 0) v.y = hit > 0.5 ? hit * 0.34 : 0; const k = hit > 0.5 ? 0.74 : 0.965; v.x *= k; v.z *= k; if (hit < 0.9 || !b.loud || b.t - (b.last || -1) < 0.07) return;
    b.last = b.t; b.loud--; const g = cl(hit / 4.5); kit.sound('tombe', { gain: 0.35 + 0.65 * g, rate: 1.12 - 0.2 * g, pan: b.pan }); kit.dust(q.x, q.z, 2 + Math.round(4 * g), 'dust'); if (g > 0.5) burst(D.set(q.x, 0.03, q.z).clone(), UP, 3, 'earth', 0.5);
  }
  function move(b, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (let i = 0; i < n; i++) {
      b.t += h; b.vh.y -= G * h; if (b.free) b.va.y -= G * h; else b.va.set(0, 0, 0); b.h.addScaledVector(b.vh, h); if (b.free) b.a.addScaledVector(b.va, h); hold(b);
      if (!b.free) { const lean = Math.acos(Math.max(-1, Math.min(1, (b.h.y - b.a.y) / HEAD))); if (lean > (b.force > 0.45 ? 0.30 : 1.05)) tear(b); else b.vh.multiplyScalar(1 - 1.6 * h); }
      if (b.free) { ground(b, b.a, b.va, LOW[0]); hold(b); } ground(b, b.h, b.vh, LOW[1]);
    }
  }
  /* The ground gives way: its point comes out, with earth. */
  function tear(b) { b.free = true; b.a.y = 0.02; const f = b.force; b.va.copy(b.vh).multiplyScalar(0.30 + 0.34 * f).setY(0.5 + 2.3 * f); burst(D.set(b.a.x, 0.05, b.a.z).clone(), N.copy(b.vh).normalize().clone(), Math.round(7 + 9 * f), 'earth', 0.6 + 1.1 * f); kit.dust(b.a.x, b.a.z, 3 + Math.round(4 * f), 'dust'); kit.sound('arrache', { gain: 0.45 + 0.55 * f, rate: 1.06 - 0.12 * f, pan: b.pan }); }

  /* --- Every image. L: the lesson, or null ; late: the blow has been given, and nothing came of it on the screen --- */
  function draw(L, dt, late) {
    fly(dt); posts.forEach((o, i) => {
      const p = L && L.posts[i]; o.visible = !!p; if (!p) { o.userData = {}; return; } const [x, z] = where(p); let u = o.userData; if (u.of !== p) { u = o.userData = { of: p, b: null, shake: null, turn: i * 2.1 }; o.position.set(x, 0, z); o.quaternion.setFromAxisAngle(UP, u.turn); return; }
      if (!u.b && p.trod) { knock(p, D.set(Math.sign(p.y - L.R.y) * 0.5 || 0.5, 0, -0.85).normalize().clone(), 1.5, 0); kit.sound('post', { gain: 0.45, rate: 0.85 }); } if (!u.b && p.down && late) knock(p, V3(0, 0.1, -1).normalize(), 2 + L.v, 0.4);
      if (!u.b) { if (!u.shake) return; u.shake.t += dt; const t = u.shake.t, k = 0.13 * Math.sin(t * 46) * Math.exp(-t * 6.5); o.quaternion.setFromAxisAngle(D.set(-1, 0, -0.35 * u.shake.side).normalize(), k).multiply(Q.setFromAxisAngle(UP, u.turn)); if (t > 1.2) u.shake = null; return; }
      const b = u.b; b.pan = Math.max(-0.5, Math.min(0.5, p.y * 0.5)); N.copy(b.h).sub(b.a).normalize(); const was = N.clone(); move(b, dt); N.copy(b.h).sub(b.a).normalize(); o.quaternion.premultiply(Q.setFromUnitVectors(was, N.clone())); o.position.copy(b.a);
      if (b.free) { const low = b.a.y < 0.09 && b.h.y < 0.13, side = D.set(-N.z, 0, N.x).dot(b.va); o.quaternion.multiply(Q.setFromAxisAngle(UP, (low ? -side / 0.08 : b.spin) * dt)); }   // lying down it rolls as it slides ; in the air it turns on itself
    });
  }
  return { build: build, draw: draw, knock: knock, shake: shake, burst: burst, where: where, HEAD: HEAD, posts: () => posts };
})();
