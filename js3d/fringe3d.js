/* =====================================================================
 * Myths Fight 3D — fringe3d.js
 * What one sees of « Cent bœufs la frange » (docs/20 « Le temple d'Athéna »): the strands that hang from the rod and are plaited, the rings that wait for them, the herd the fringe is worth. Placed in the temple by js3d/athena3d.js.
 * Rules: LESSON_RULES.tisser and frange (js/lessons-olympe.js). Sculptures: assets/models/sources/decor/frange.py: straight strands, which are bent here along their way at every image.
 * ===================================================================== */
const Fringe3D = (function () {
  const ROD = 1.62, TOP = 1.40, LOW = 0.30, NECK = -0.16, IN = -0.30, RING = -0.92, BAR = -1.19, HERD = -1.78, LONG = 2.2, STEP = 0.24, THICK = 0.085, N = 180;   // heights: the rod, the first crossing, the last one at the lowest, the end of a strand, the same once at home, the rings, the bar that holds them, the herd ; LONG: length of a sculpted strand ; STEP: between two crossings, at most ; THICK: how far one passes in front of the other ; N: points along a strand
  const clamp01 = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v), gap = (n) => (n <= 3 ? 0.78 : n === 4 ? 0.70 : n === 5 ? 0.60 : 0.52), low = (c) => c.toLowerCase();
  function make(lib, polish, glow) {
    const G = new THREE.Group(), take = (n) => polish(Temple3D.take(lib, n)), add = (o, x, y) => { o.position.set(x || 0, y || 0, 0); G.add(o); return o; }; add(take('tringle_or'), 0, ROD); add(take('tringle_or'), 0, BAR);
    const NAMES = { o: ['brin_or', 'gland_or', 'anneau_brin_or'], c: ['laniere', 'bout', 'anneau_cuir'] }, names = (c) => NAMES[c] || ['corps_' + low(c), 'tete_' + low(c), 'anneau_' + low(c)], raw = {};
    /* The straight strand, as sculpted: its points, read once. */
    function straight(name) { if (raw[name]) return raw[name]; const m = lib.scene.getObjectByName(name), p = m.geometry.attributes.position, q = m.geometry.attributes.normal, n = p.count, P = new Float32Array(n * 3), Q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); Q.set([q.getX(i), q.getY(i), q.getZ(i)], i * 3); } return (raw[name] = { P: P, Q: Q, n: n }); }
    const light = (color, size) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.setScalar(size); G.add(m); return m; };
    const zed = (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.font = '700 54px "Alegreya Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#2A1018'; g.strokeText('z', 32, 28); g.fillStyle = '#fff6dc'; g.fillText('z', 32, 28); return new THREE.CanvasTexture(c); })();
    const arrow = (() => { const s = new THREE.Shape(); [[-0.13, 0.035], [0.02, 0.035], [0.02, 0.10], [0.16, 0], [0.02, -0.10], [0.02, -0.035], [-0.13, -0.035]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffe08a', side: THREE.DoubleSide, depthTest: false, transparent: true })); m.renderOrder = 8; m.visible = false; G.add(m); return m; })();
    let strands = [], rings = [], hung = '', seen = 0, slide = 1, pitch = STEP, bitten = 0, bite = 0, joy = 0; const zs = Array.from({ length: 3 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: zed, transparent: true, depthTest: false })); m.renderOrder = 7; m.visible = false; G.add(m); return m; });
    const herd = Array.from({ length: 10 }, (_, i) => { const g = new THREE.Group(); g.add(take('boeuf')); g.position.set(3.4, HERD, 0.1 * (i % 2)); g.scale.setScalar(0.30); G.add(g); g.home = -1.44 + i * 0.32; return g; });
    function hang(L) {
      for (const s of strands) { G.remove(s.g); s.geo.dispose(); G.remove(s.glow); } for (const r of rings) { G.remove(r.g, r.glow); }
      strands = L.kind.map((c) => {
        const [body, end] = names(c), g = new THREE.Group(), m = take(body), R = straight(body), geo = m.geometry.clone(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R.n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(R.n * 3), 3)); m.geometry = geo; m.frustumCulled = false; m.position.set(0, 0, 0); g.add(m);
        const tip = new THREE.Group(), faces = LESSON_RULES.tisser.viper(c) ? ['tete_', 'dort_', 'gueule_'].map((n) => take(n + low(c))) : [take(end)]; tip.add(...faces); g.add(tip); G.add(g); return { c: c, g: g, geo: geo, R: R, tip: tip, faces: faces, glow: light('#ffd98a', 0.9), neck: NECK, pull: 0, lift: 0, home: 0, X: new Float32Array(N + 1), Z: new Float32Array(N + 1) };
      });
      rings = L.goal.split('').map((c) => { const g = add(take(names(c)[2]), 0, RING); return { g: g, glow: light('#ffcf6a', 1.15), on: 0, was: false }; }); seen = 0; slide = 1; pitch = STEP; bitten = 0; bite = 0; joy = 0;
    }
    /* Where a strand passes: across and in front, at each height. */
    function way(s, id, L, bottom, t) {
      const n = L.s.length, w = gap(n), x0 = (i) => (i - (n - 1) / 2) * w, k = L.knots.length; let at = L.from.length ? id : 0; const turns = []; for (let i = 0; i < k; i++) { const q = L.knots[i]; if (q.over === id || q.under === id) { const to = at === q.at ? q.at + 1 : q.at; turns.push([i, at, to, q.over === id ? 1 : -1]); at = to; } }
      const tail = TOP - Math.max(0, k - 1 + slide) * pitch, end = turns.length && turns[turns.length - 1][0] === k - 1 ? x0(turns[turns.length - 1][1]) + (x0(at) - x0(turns[turns.length - 1][1])) * slide : x0(at); let j = 0, x = x0(id);
      for (let i = 0; i <= N; i++) {
        const y = ROD + (bottom - ROD) * i / N, row = (TOP - y) / pitch; let z = 0; while (j < turns.length && row >= turns[j][0] + (turns[j][0] === k - 1 ? slide : 1)) { x = turns[j][0] === k - 1 ? end : x0(turns[j][2]); j++; }
        let X = x; if (j < turns.length && row > turns[j][0]) { const last = turns[j][0] === k - 1, u = (row - turns[j][0]) / (last ? Math.max(1e-3, slide) : 1), a = x0(turns[j][1]), b = last ? end : x0(turns[j][2]); X = a + (b - a) * ease(clamp01(u)); z = turns[j][3] * THICK * Math.sin(Math.PI * clamp01(u)); }
        const f = clamp01((tail - y) / Math.max(0.3, tail - bottom)); X += ease(f) * s.pull + Math.sin(t * 1.25 + id * 1.9 + f * 1.6) * 0.012 * f; z += s.lift * ease(clamp01(f * 1.6)); s.X[i] = X; s.Z[i] = z;
      }
      round(s.X); round(s.Z);
    }
    /* No sharp corners: each point is brought towards those around it, twice. */
    const spare = new Float32Array(N + 1);
    function round(A) { const r = 6; for (let pass = 0; pass < 2; pass++) { spare.set(A); for (let i = 1; i <= N; i++) { const q = Math.min(r, i, N - i); let v = 0; for (let j = i - q; j <= i + q; j++) v += spare[j]; A[i] = v / (2 * q + 1); } } }
    function bend(s, bottom) {
      const { P, Q, n } = s.R, p = s.geo.attributes.position.array, q = s.geo.attributes.normal.array, len = ROD - bottom, dy = len / N;
      for (let i = 0; i < n * 3; i += 3) {
        const f = clamp01(1 - P[i + 1] / LONG) * N, a = Math.min(N - 1, Math.floor(f)), k = f - a, X = s.X[a] + (s.X[a + 1] - s.X[a]) * k, Z = s.Z[a] + (s.Z[a + 1] - s.Z[a]) * k, b = Math.max(0, a - 2), c = Math.min(N, a + 3), dx = (s.X[c] - s.X[b]) / ((c - b) * dy), dz = (s.Z[c] - s.Z[b]) / ((c - b) * dy), h = 1 / Math.hypot(1, dx, dz), tx = -dx * h, ty = h, tz = -dz * h, r = 1 / Math.hypot(tx, ty), sx = ty * r, sy = -tx * r;   // t: along the strand, upwards ; (sx, sy, 0): across it ; m: in front
        const mx = sy * tz, my = -sx * tz, mz = sx * ty - sy * tx, x = P[i], z = P[i + 2], u = Q[i], v = Q[i + 1], w = Q[i + 2]; p[i] = X + sx * x + mx * z; p[i + 1] = ROD - f * dy + sy * x + my * z; p[i + 2] = Z + mz * z; q[i] = sx * u + tx * v + mx * w; q[i + 1] = sy * u + ty * v + my * w; q[i + 2] = tz * v + mz * w;
      } s.geo.attributes.position.needsUpdate = s.geo.attributes.normal.needsUpdate = true;
    }
    /* Every image. hand: { slot, pull } the strand that is held, how far ; at: the one the keyboard is on, or -1. Says what has just happened: { ring: how many strands are newly at home, all: how many in all }. */
    function draw(L, dt, t, hand, at) {
      const key = L.id + L.row + L.from + L.goal; if (key !== hung || L.knots.length < seen) { hung = key; hang(L); } if (L.knots.length > seen) { seen = L.knots.length; slide = 0; }
      const n = L.s.length, w = gap(n), k = L.knots.length, news = { ring: 0, all: 0 }; slide = Math.min(1, slide + dt / 0.24); const S = 1 - (1 - slide) ** 3, old = slide; slide = S; const want = Math.min(STEP, (TOP - LOW) / Math.max(1, k)); pitch += (want - pitch) * (1 - Math.exp(-dt * 14)); joy = L.tied ? joy + dt : 0;
      if (L.bit && L.bit.n !== bitten) { bitten = L.bit.n; bite = 1; } bite = Math.max(0, bite - dt / 0.75);
      strands.forEach((s, id) => {
        const slot = L.s.indexOf(id), held = hand && hand.slot === slot, home = !held && LESSON_RULES.tisser.home(L, slot), biting = bite > 0 && L.bit && (L.bit.a === id || L.bit.b === id), other = biting ? L.s.indexOf(L.bit.a === id ? L.bit.b : L.bit.a) : 0, f = 1 - Math.exp(-dt * 16), lunge = biting ? Math.sin(Math.PI * Math.min(1, (1 - bite) * 1.6)) : 0, asleep = L.nap === id;
        s.pull += ((held ? hand.pull : biting ? Math.sign(other - slot) * w * 0.30 * lunge : 0) - s.pull) * (held || biting ? Math.max(f, 0.6) : f); s.lift += ((held ? 0.20 : at === slot ? 0.10 : 0) - s.lift) * f; s.home += ((home ? 1 : 0) - s.home) * (1 - Math.exp(-dt * 9)); const hop = L.tied ? 0.05 * Math.max(0, Math.sin(joy * 9 - slot * 0.8)) * Math.exp(-joy * 1.1) : 0; s.neck = NECK + (IN - NECK) * s.home - (asleep ? 0.05 + 0.012 * Math.sin(t * 2.2) : 0) + hop;
        way(s, id, L, s.neck, t); bend(s, s.neck); s.tip.position.set(s.X[N], s.neck, s.Z[N]); const lean = Math.atan2(s.X[N] - s.X[N - 14], (ROD - s.neck) / N * 14); s.tip.rotation.z = Math.max(-0.6, Math.min(0.6, lean)) + (biting ? Math.sign(other - slot) * 0.75 * lunge : 0); s.tip.scale.setScalar(1 + 0.12 * lunge + (asleep ? 0.02 * Math.sin(t * 2.2) : 0));
        if (s.faces.length > 1) s.faces.forEach((m, i) => { m.visible = i === (biting ? 2 : asleep ? 1 : 0); });
        const tip = L.tip && L.tip.i === slot; s.glow.position.set(s.X[N], s.neck - 0.12, -0.2); s.glow.material.opacity += ((held ? 0.75 : at === slot ? 0.6 : tip ? 0.55 + 0.3 * Math.sin(t * 5) : 0) - s.glow.material.opacity) * f;
        if (asleep) zs.forEach((z, i) => { const u = (t * 0.45 + i / 3) % 1; z.visible = true; z.position.set(s.X[N] + 0.15 + 0.10 * u + 0.03 * Math.sin(u * 9), s.neck - 0.02 + 0.42 * u, 0.4); z.scale.setScalar(0.10 + 0.10 * u); z.material.opacity = Math.sin(Math.PI * u); });
      }); if (L.nap < 0) for (const z of zs) z.visible = false; slide = old;
      rings.forEach((r, i) => { const x = (i - (n - 1) / 2) * w, on = LESSON_RULES.tisser.home(L, i) && !(hand && hand.slot === i); if (on && !r.was) { news.ring++; r.pop = 1; } r.was = on; news.all += on; r.pop = Math.max(0, (r.pop || 0) - dt * 2.6); r.on += ((on ? 1 : 0) - r.on) * Math.min(1, dt * 8); r.g.position.x = r.glow.position.x = x; r.g.scale.setScalar(1 + 0.22 * Math.sin(Math.PI * r.pop)); r.glow.position.set(x, RING, -0.15); r.glow.material.opacity = 0.42 * r.on + (L.tied ? 0.35 * Math.abs(Math.sin(joy * 3 + i)) : 0); });
      arrow.visible = !!L.tip && !hand; if (L.tip) { const x = (L.tip.i - (n - 1) / 2) * w; arrow.scale.x = L.tip.dir; arrow.position.set(x + L.tip.dir * (w * 0.5 + 0.04 * Math.sin(t * 5)), NECK - 0.18, 0.5); }
      herd.forEach((g, i) => { const stay = i < L.oxen, to = stay ? g.home : 3.6, d = to - g.position.x, v = Math.sign(d) * Math.min(Math.abs(d) / Math.max(dt, 1e-3), stay ? 2.6 : 1.9); g.position.x += v * dt; const run = Math.min(1, Math.abs(v)); g.phase = (g.phase || i) + dt * 13 * run; g.position.y = HERD + 0.05 * run * Math.abs(Math.sin(g.phase)) + (L.tied ? 0.05 * Math.max(0, Math.sin(joy * 8 - i * 0.6)) * Math.exp(-joy) : 0); g.rotation.z = 0.10 * run * Math.sin(g.phase); g.rotation.y += ((v < -0.05 ? Math.PI + 0.35 : -0.35) - g.rotation.y) * Math.min(1, dt * 9); g.visible = g.position.x < 3.5; });
      return news;
    }
    /* Which strand is under this point, in the measure of the scene, or -1. */
    const pick = (L, x, y) => { const n = L.s.length, w = gap(n), i = Math.round(x / w + (n - 1) / 2); return y > ROD + 0.1 || y < BAR - 0.1 || i < 0 || i >= n || Math.abs(x - (i - (n - 1) / 2) * w) > w * 0.5 ? -1 : i; };
    return { group: G, draw: draw, pick: pick, gap: gap };
  }
  return { make: make };
})();
