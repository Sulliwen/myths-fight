/* =====================================================================
 * Myths Fight 3D — knell3d.js
 * The knell of the gods seen in the scene (docs/01, docs/19): one colour and one ordeal per bell.
 *   1 stones: the ground splits under the buildings, which lean, shed their stones, then collapse
 *   2 the living: the souls leave the creatures for the bell
 *   3 Sanctuaries: a rift runs along the road, red lightning strikes them, rocks are torn from the ground
 *   4 the Silence: the world turns grey, ash falls, only the red of the lightning and of the rift is left
 * Over the bridge, the great bell (bell3d.js) ; its sound is a wave that bends the image itself (lens).
 * Read-only on the simulation. Everything is drawn with the pooled shapes of powers3d.js ; the light of the scene is changed for the time of one image only (light), so nothing has to be put back.
 * ===================================================================== */
const Knell3D = (function () {
  const MOOD = [null,   // sun, sky light, haze, top and foot of the sky ; the numbers multiply the strength of the two lights
    { sun: '#ffb070', s: 0.95, hemi: '#c08a78', h: 0.72, fog: '#6a3a2a', top: '#2a1418', foot: '#a5502c' },
    { sun: '#a8e6d2', s: 0.62, hemi: '#5f9a9c', h: 0.72, fog: '#24474a', top: '#071c22', foot: '#3f7f78' },
    { sun: '#ff7058', s: 0.8, hemi: '#8f6066', h: 0.52, fog: '#4a1216', top: '#150306', foot: '#8c1a1c' },
    { sun: '#b9c4d6', s: 0.4, hemi: '#6f7684', h: 0.5, fog: '#1b1d23', top: '#050608', foot: '#34373f' }];
  const HOT = { '#ff7424': '#ffd9a0', '#ff3b2e': '#ffb08a' }, LIGHT = ['', '#ff7424', '#9dffe0', '#ff3b2e', '#e8edf5'], STONE = ['#8d8478', '#a59a8a', '#6f675e'], PI2 = Math.PI * 2, WAVE = 46, FALL = 1.7, SOUL = 1.9, FINALE = 3.4;
  const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), io = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
  const states = new WeakMap(), fallen = new Set(), _tint = new THREE.Color();   // one state per road ; models on their way down, no longer known to render3d.js
  const stateOf = (w) => { let s = states.get(w); if (!s) states.set(w, s = { falls: [], souls: [], at: new Map(), temple: {} }); return s; };
  const fine = () => Graphics3D.value('decor') === 'complet', ageOf = (n) => world.t - CFG.knell.start - (n - 1) * CFG.knell.every;

  /* --- shapes --- */
  /* One splinter: dark lips, burning heart (o), light on the ground around it. */
  function split(S, x, z, l, w, ry, seed, c, o, y) {
    const W = w * (0.75 + 0.6 * S.rnd(seed * 3)), way = S.rnd(seed) < 0.5 ? -1 : 1;
    S.put('shard', '#0e0706', o > 0.02 ? 0.9 : 0.72, 'fade', x, y, z, l * 1.35, 1, W * 2.3 * way, 0, ry, 0);
    if (o > 0.02) { S.put('shard', c, 1, 'glow', x, y + 0.03, z, l * 1.22, 1, W * 0.95 * way, 0, ry, 0); S.put('shard', HOT[c] || '#ffffff', 1, 'glow', x, y + 0.045, z, l * 0.95, 1, W * 0.3 * way, 0, ry, 0); S.haze(x, z, l * 0.9 + w, c, 0.5 * o, y + 0.07, w * 4.2, ry); }
  }
  /* A split in the ground, from (x, z) towards the angle `a` ; k: how far it has run. */
  function crack(S, x, z, a, len, seed, w, k, c, o, y) {
    const n = 3 + Math.round(len / 2.4), step = len / n; y = y || 0.07;
    for (let i = 0; i < n; i++) {
      const q = cl(k * n - i); if (q <= 0) return; const b = a + (S.rnd(seed * 13 + i) - 0.5) * 1.3, l = step * q, X = x + Math.cos(b) * l / 2, Z = z + Math.sin(b) * l / 2, W = w * (1 - 0.7 * i / n);
      split(S, X, Z, l, W, -b, seed + i, c, o, y);
      x += Math.cos(b) * l; z += Math.sin(b) * l;
    }
  }
  /* A mass that has just come down: ring of dust, blocks thrown out, embers. */
  function crash(S, x, z, r, t, seed, c) {   // dust and splinters, no ring drawn on the ground (refused)
    const k = t / 1.5; if (k < 0 || k >= 1) return;
    S.haze(x, z, r * 2, c, 0.28 * (1 - k));
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI2 + S.rnd(seed + i) * 0.4, R = r * (0.5 + 1.5 * S.out(k) * (0.6 + 0.6 * S.rnd(seed + i + 40))), s = (0.5 + 0.7 * S.rnd(i + seed + 20)) * (0.5 + k); S.facing('haze', x + Math.cos(a) * R, 0.4 + 1.8 * k * S.rnd(seed + i + 9), z + Math.sin(a) * R, s * 1.9, '#7d6a5c', 0.8 * (1 - k), 'fade'); }
    S.sparks(x, 0.8, z, 14, t, 1.5, 6, STONE[seed % 3], seed, 14, 0.3, 'lit'); S.sparks(x, 0.8, z, 18, t, 1.2, 7.5, c, seed + 7, 11, 0.12);
  }

  /* --- 1: stones --- */
  function tall(o) { if (!o.tallness) { const b = new THREE.Box3().setFromObject(o.group); o.tallness = Math.max(1.5, Math.min(9, b.max.y)); o.girth = Math.max(1.4, Math.min(4, (b.max.x - b.min.x + b.max.z - b.min.z) / 4)); } return o.tallness; }
  function stones(S, n) {
    const many = fine() ? 6 : 3, hot = n === 1 ? 1 : 0.45, c = n >= 3 ? LIGHT[3] : LIGHT[1], since = ageOf(1);
    for (const b of world.buildings) {
      const o = B3.get(b.id); if (!o || !o.group.visible || b.hp <= 0) continue;
      const h = tall(o), r = o.girth, x = wx(b.x), z = wz(b.y), hit = since - Math.hypot(x, z) / WAVE, lost = 1 - b.hp / b.maxHp; if (hit < 0) continue;
      const jolt = Math.exp(-hit * 2.5) + Math.exp(-Math.max(0, ageOf(n) - Math.hypot(x, z) / WAVE) * 3) * 0.7, way = b.id % 2 ? 1 : -1;
      o.group.rotation.z = way * 0.13 * lost * lost + Math.sin(S.T * 31 + b.id) * 0.02 * jolt; o.group.position.x += Math.sin(S.T * 47 + b.id * 3) * 0.05 * jolt; o.group.position.y -= 0.25 * lost;
      for (let i = 0; i < many; i++) crack(S, x, z, i / many * PI2 + b.id, r * 1.15 + 0.6 + 2.1 * io(hit / 9) * (0.6 + 0.6 * S.rnd(b.id + i)), b.id * 7 + i, 0.17, S.out(hit / 2.2), c, hot * (0.75 + 0.25 * Math.sin(S.T * 3 + i + b.id)));
      if (n === 4) { for (let i = 0; i < many; i++) { const a = S.rnd(b.id * 3 + i) * PI2, y = 0.6 + h * S.rnd(b.id + i * 5) + 0.12 * ageOf(4); S.put('ico', STONE[i % 3], 1, 'lit', x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.2, 0.16, 0.2, i + S.T * 0.2, i, 0); } continue; }   // nothing falls any more: the stones hang in the air
      for (let i = 0; i < many; i++) {   // stones coming off the walls
        const every = 1.1 + S.rnd(b.id + i) * 1.2, p = (S.T + S.rnd(b.id * 5 + i) * every) % every, turn = Math.floor((S.T + S.rnd(b.id * 5 + i) * every) / every), a = S.rnd(b.id * 11 + i + turn * 3) * PI2, y = h * (0.45 + 0.4 * S.rnd(i + turn)) - 6 * p * p, R = r * 0.75 + p * 1.2, s = 0.14 + 0.16 * S.rnd(turn + i);
        if (y > 0.1) S.put('ico', STONE[(i + turn) % 3], 1, 'lit', x + Math.cos(a) * R, y, z + Math.sin(a) * R, s, s * 0.8, s, p * 8, i, p * 5);
        else { const q = cl((p - Math.sqrt(h * 0.65 / 6)) / 0.6); if (q < 1) S.put('ball', '#a08c78', 0.4 * (1 - q), 'fade', x + Math.cos(a) * R, 0.2, z + Math.sin(a) * R, 0.25 + q * 0.7, 0.2 + q * 0.4, 0.25 + q * 0.7, 0, 0, 0); }
      }
    }
  }
  /* From syncScene: a building of this road is gone. True when its fall is played here ; its model then leaves the scene at the end. */
  function fall(o) {
    if (!knellPhase(world) || !o.group.visible) return false; tall(o);
    fallen.add(o.group); stateOf(world).falls.push({ o: o, t: 0, x: o.group.position.x, z: o.group.position.z, tilt: o.group.rotation.z, way: o.group.rotation.z < 0 ? -1 : 1, seed: (o.group.userData.simRef || {}).id || 1 }); return true;
  }
  function falls(S, st, dt, n) {
    st.falls = st.falls.filter((f) => {
      f.t += dt; const g = f.o.group, k = cl(f.t / FALL), sink = Math.pow(k, 2.2), h = f.o.tallness;
      if (k >= 1 && g.parent) { g.parent.remove(g); fallen.delete(g); }
      g.position.set(f.x + Math.sin(S.T * 55) * 0.07 * (1 - k), -h * 1.05 * sink, f.z); g.rotation.z = f.tilt + f.way * 0.3 * sink;
      if (k < 1) for (let i = 0; i < 8; i++) { const a = i / 8 * PI2 + f.seed, s = 0.5 + 0.7 * k; S.facing('haze', f.x + Math.cos(a) * f.o.girth * (0.9 + 0.3 * k), 0.5 + 0.7 * S.rnd(i + f.seed), f.z + Math.sin(a) * f.o.girth * (0.9 + 0.3 * k), s * 1.9, '#7d6a5c', 0.8 * (1 - k * 0.5), 'fade'); }
      crash(S, f.x, f.z, f.o.girth, f.t - FALL * 0.45, f.seed, n >= 3 ? LIGHT[3] : LIGHT[1]); return f.t < FALL * 0.45 + 1.5 || k < 1;
    });
  }

  /* --- 2: the living --- */
  const SKY = [0, Bell3D.HANG + 1.4, 0];   // where the souls go: into the bell
  function wisp(S, x, y, z, s, o) { S.put('oct', '#f2fff9', 1, 'glow', x, y, z, s * 0.55, s * 1.5, s * 0.55, 0, S.T * 2, 0); S.facing('haze', x, y, z, s * 4.2, LIGHT[2], 0.75 * o, 'add'); }
  function living(S, st, dt, n) {
    const now = new Map(), rising = n === 2 ? 1 : n === 3 ? 0.35 : 0, thin = !fine();
    for (const u of world.units) {
      const o = U3.get(u.id); if (!o || !o.group.visible) continue; const p = o.group.position; now.set(u.id, [p.x, p.z]);
      if (!rising || (thin && u.id % 2)) continue;
      for (let i = 0; i < (rising === 1 ? 2 : 1); i++) {   // life seeping out of a creature that still stands
        const q = (S.T * 0.55 + S.rnd(u.id + i * 31)) % 1, a = S.T * 1.5 + u.id + i * 3, y = 0.7 + q * 3.6, s = 0.13 * Math.sin(Math.PI * q);
        S.put('oct', LIGHT[2], 1, 'glow', p.x + Math.cos(a) * 0.35, y, p.z + Math.sin(a) * 0.35, s * 0.6, s * 1.9, s * 0.6, 0, a, 0); S.seg(p.x, 0.8, p.z, p.x + Math.cos(a) * 0.35, y, p.z + Math.sin(a) * 0.35, 0.035, LIGHT[2], 0.3 * (1 - q) * rising, 'add');
      }
    }
    if (n < 4 && world.state !== 'over') for (const [id, p] of st.at) if (!now.has(id) && st.souls.length < 60) st.souls.push({ x: p[0], z: p[1], t: 0, seed: id });
    st.at = now;
    st.souls = st.souls.filter((s) => {   // the whole soul: a column where it stood, then its flight to the pillar
      s.t += dt; const k = s.t / SOUL; if (k >= 1) return false;
      if (s.t < 0.7) { S.beam(s.x, s.z, 1.1 * (1 - s.t / 0.7) + 0.1, LIGHT[2], 0.9 * (1 - s.t / 0.7), 13); S.haze(s.x, s.z, 2.2, LIGHT[2], 0.7 * (1 - s.t / 0.7)); }
      const at = (q) => { q = cl(q); const m = q * q, a = s.seed + q * 5, r = 1.6 * Math.sin(Math.PI * q); return [s.x * (1 - m) + Math.cos(a) * r, 1 + (SKY[1] - 1) * (0.35 * q + 0.65 * m), s.z * (1 - m) + Math.sin(a) * r]; };
      const a = at(k); wisp(S, a[0], a[1], a[2], 0.42 * (1 - 0.6 * k), 1); let b = a;
      for (let i = 1; i < 7; i++) { const c = at(k - i * 0.035); if (k - i * 0.035 <= 0) break; S.seg(b[0], b[1], b[2], c[0], c[1], c[2], 0.12 * (1 - i / 7), LIGHT[2], 0.6 * (1 - i / 7), 'add'); b = c; }
      return true;
    });
    const on = n === 2 ? io(ageOf(2) / 2.5) : n === 3 ? 1 - io(ageOf(3) / 2) : 0; if (on <= 0.01) return;
    const end = Math.abs(wx(20)) - 5, crowd = thin ? 26 : 64;   // all those who fell on this road rise from it, in step with the living
    for (let i = 0; i < crowd; i++) {
      const every = 2.6 + 1.6 * S.rnd(i), c = S.T / every + S.rnd(i + 70), turn = Math.floor(c), q = c - turn, x = (S.rnd(i * 5 + turn) * 2 - 1) * end, z = (S.rnd(i * 9 + turn) * 2 - 1) * 5.5, y = 0.1 + 7.5 * q * q, s = 0.3 * Math.sin(Math.PI * q) * on, w = 0.35 * Math.sin(q * 7 + i);
      wisp(S, x + w, y, z, s, 1); S.seg(x + w, y, z, x + 0.35 * Math.sin(q * 7 - 1 + i), Math.max(0.05, y - 1.9 * q - 0.3), z, 0.05, LIGHT[2], 0.55 * Math.sin(Math.PI * q) * on, 'add'); if (q < 0.35) S.haze(x, z, 1.5, LIGHT[2], 0.5 * (1 - q / 0.35) * on);
    }
    for (let i = 0; i < (thin ? 10 : 22); i++) { const q = (S.T * (0.16 + 0.1 * S.rnd(i)) + S.rnd(i + 9)) % 1, a = i * 2.4 + S.T * 1.4, r = 2.6 * (1 - q) + 0.3; wisp(S, Math.cos(a) * r, 0.5 + q * SKY[1], Math.sin(a) * r, 0.2 * Math.sin(Math.PI * q) * on, 0.8); }
    S.lamp(0, 5, 0, LIGHT[2], 1.6 * on, 26);
  }

  /* --- 3: the Sanctuaries --- */
  const EVERY = 1.9;   // s between two strikes on the same Sanctuary
  function temples(S, st, dt, n) {
    const age = ageOf(3), over = world.state === 'over', many = fine() ? 11 : 6;
    for (const side of ['left', 'right']) {
      const o = sanc3[side], e = world.players[side].sanctuaire; if (!o || world.players[side].out) continue; const x = o.group.position.x, z = o.group.position.z, d = side === 'left' ? -1 : 1, H = (SANCTUARY_MODELS[world.players[side].faction] || {}).height || 5, seed = side === 'left' ? 3 : 8;
      o.group.rotation.z = 0;
      if (e.hp <= 0) {   // it comes down
        const g = st.temple[side] = (st.temple[side] || 0) + dt, k = io(g / 2.6), sink = Math.pow(cl(g / 2.6), 2);
        o.group.position.y = -H * 1.1 * sink; o.group.position.x = x + Math.sin(S.T * 60) * 0.1 * (1 - k); o.group.rotation.z = -d * 0.16 * sink; o.group.visible = g < 2.7;
        for (let i = 0; i < 4; i++) crash(S, x + Math.cos(i * 1.7 + seed) * 2.2, z + Math.sin(i * 1.7 + seed) * 2.2, 2.6, g - 0.25 - i * 0.42, seed + i, LIGHT[3]);
        if (g < 1.6) { S.beam(x, z, 7 * S.out(g / 0.5), LIGHT[3], 0.8 * (1 - g / 1.6)); S.haze(x, z, 14, LIGHT[3], 0.8 * (1 - g / 1.6)); S.lamp(x, 5, z, LIGHT[3], 3 * (1 - g / 1.6), 34); }
        for (let i = 0; i < 3; i++) { const q = cl((g - i * 0.35) / 1.8); if (q > 0 && q < 1) S.wave(x, z, 3 + 30 * S.out(q), 3.4 * (1 - q) + 0.4, i ? LIGHT[3] : '#ffffff', 0.95 * (1 - q), 0.25); }
        for (let i = 0; i < 9; i++) crack(S, x, z, i / 9 * PI2, 8.5, seed * 5 + i, 0.34, S.out(g / 0.8), LIGHT[3], 1); continue;
      }
      if (over) {   // the last one standing: the light comes back on it
        const g = st.lit = (st.lit || 0) + dt, k = io((g - 1) / 1.6); S.beam(x, z, 6.5 * k, '#ffd98a', 0.6 * k); S.haze(x, z, 11 * k, '#ffd98a', 0.7 * k); S.wave(x, z, 7.5 * k, 0.7, '#fff0c4', 0.9 * k, 0.24); if (k > 0) S.lamp(x, 7, z, '#ffd98a', 2.4 * k, 30);
        for (let i = 0; i < 26; i++) { const q = (S.T * 0.35 + S.rnd(i)) % 1, a = i * 2.4; S.put('oct', '#ffe9ad', 1, 'glow', x + Math.cos(a) * 4 * S.rnd(i + 5), q * 9, z + Math.sin(a) * 4 * S.rnd(i + 5), 0.09 * k, 0.2 * k, 0.09 * k, 0, i, 0); } continue;
      }
      if (n < 3) continue; const hurt = 1 - e.hp / e.maxHp;
      for (let i = 0; i < 7; i++) crack(S, x, z, i / 7 * PI2 + 0.3, 4.6 + 3 * hurt, seed * 9 + i, 0.24, S.out(age / 2.5), LIGHT[3], 0.8 + 0.2 * Math.sin(S.T * 4 + i));
      for (let i = 0; i < many; i++) {   // rocks torn from the ground, turning slowly around it
        const a = i / many * PI2 + S.T * (n === 4 ? 0.03 : 0.16), r = 4.4 + 1.8 * S.rnd(seed + i), y = (0.4 + 4.2 * S.rnd(seed * 3 + i)) * S.out((age - 0.12 * i) / 3) + 0.15 * Math.sin(S.T * 1.3 + i), s = 0.25 + 0.4 * S.rnd(seed * 7 + i); if (age < 0.12 * i) continue;
        S.put('ico', STONE[i % 3], 1, 'lit', x + Math.cos(a) * r, y, z + Math.sin(a) * r, s, s * 0.8, s, S.T * 0.3 + i, i, S.T * 0.2);
      }
      if (n === 4) {   // the only light left, as wide as the life it still has
        const k = io(ageOf(4) / 2), q = e.hp / e.maxHp; S.beam(x, z, (1.8 + 4.8 * q) * k, '#ffe6b0', 0.34 * k); S.haze(x, z, (3.4 + 8 * q) * k, '#ffe6b0', 0.3 * k); S.wave(x, z, (2 + 5 * q) * k, 0.5, '#fff6dc', 0.6 * k, 0.24);
      }
      const lag = side === 'left' ? 0 : EVERY / 2, c = (age - lag) / EVERY, turn = Math.floor(c), t = (c - turn) * EVERY; if (c < 0) continue;
      const a = S.rnd(seed + turn) * PI2, tx = x + Math.cos(a) * 1.4, tz = z + Math.sin(a) * 1.4, ty = H * (0.45 + 0.45 * S.rnd(turn + seed * 2)), k = 1 - t / 0.42;
      if (k > 0) { S.bolt(tx - d * 7, 30, tz - 6, tx, ty, tz, seed + turn, 0.17 * (0.4 + k), LIGHT[3], 1.5, 9); S.bolt(tx - d * 3.5, 16, tz - 3, tx + d * 3.5, 0.2, tz + 3.4, seed + turn + 50, 0.08 * k, LIGHT[3], 1, 6); S.facing('haze', tx, ty, tz, 6.5 * k + 1, LIGHT[3], 0.95 * k, 'add'); S.facing('haze', tx, ty, tz, 2.6 * k, '#ffffff', 0.95 * k, 'add'); S.haze(x, z, 9, LIGHT[3], 0.55 * k); S.lamp(tx, ty + 1, tz, LIGHT[3], 3.2 * k, 30); }
      S.sparks(tx, ty, tz, 16, t, 1.3, 6.5, turn % 2 ? '#ff9a6a' : LIGHT[3], seed + turn, 12, 0.13); S.sparks(tx, ty, tz, 7, t, 1.4, 5, STONE[turn % 3 < 0 ? 0 : turn % 3], seed + turn + 9, 13, 0.3, 'lit');
    }
    if (n >= 3) {   // the rift, from the river to both Sanctuaries
      const end = Math.abs(wx(20)) - 4, m = Math.round(end / 1.5), run = age / 3.2 * m;
      for (const d of [-1, 1]) { let x = 0, z = 0; for (let i = 0; i < m; i++) {
        const q = cl(run - i); if (q <= 0) break; const X = d * end * (i + 1) / m, Z = 1.1 * Math.sin(i * 0.55 + d) * (1 - i / m * 0.7) + (S.rnd(i * 3 + (d > 0 ? 50 : 0)) - 0.5) * 1.5, l = Math.hypot(X - x, Z - z) * q, b = Math.atan2(Z - z, X - x), mx = x + Math.cos(b) * l / 2, mz = z + Math.sin(b) * l / 2, w = 0.62 - 0.3 * i / m;
        split(S, mx, mz, l * 1.1, w, -b, i + (d > 0 ? 70 : 0), LIGHT[3], 1 * (0.8 + 0.2 * Math.sin(S.T * 3 + i)), 0.09);
        if (i % 3 === 0) crack(S, X, Z, b + (i % 2 ? 1 : -1) * 1.1, 2.4 + 1.6 * S.rnd(i), i + (d > 0 ? 20 : 0), 0.17, cl(run - i - 0.6), LIGHT[3], 0.7, 0.075);
        for (let j = 0; j < (fine() ? 3 : 1); j++) { const p = (S.T * 0.8 + S.rnd(i * 7 + j)) % 1; S.put('oct', p < 0.5 ? '#ffb27a' : LIGHT[3], 1, 'glow', x + (X - x) * S.rnd(i + j * 5) * q, 0.2 + p * 2.8, z + (Z - z) * S.rnd(i + j * 5) * q, 0.09 * (1 - p), 0.16 * (1 - p), 0.09 * (1 - p), 0, S.T * 3 + j, 0); }
        x = X; z = Z;
      } }
    }
  }

  /* --- 4: ash, around what the camera looks at --- */
  function ash(S) {
    const k = io(ageOf(4) / 3), n = fine() ? 170 : 70, W = 30, D = 20;
    for (let i = 0; i < n; i++) { const wrap = (v, w) => ((v % w) + w) % w - w / 2, y = 13 - ((S.T * (0.5 + 0.5 * S.rnd(i)) + S.rnd(i + 300) * 13) % 13), x = panX + wrap(S.rnd(i + 100) * W * 2 + Math.sin(S.T * 0.4 + i) * 0.8 - panX, W * 2), z = panZ + wrap(S.rnd(i + 200) * D * 2 - panZ, D * 2), s = (0.05 + 0.07 * S.rnd(i + 400)) * k; S.put('box', i % 3 ? '#9a9da4' : '#5d6068', 1, 'glow', x, y, z, s, s * 0.2, s * 0.8, S.T * 0.7 + i, i, S.T * 0.5); }
  }

  /* --- the bell and its sound --- */
  const bells = new Set();
  /* Seconds before the first toll, once the bell is on its way down ; 0 otherwise. */
  function coming() { const t = CFG.knell.start - world.t; return t > 0 && t < Bell3D.DROP && world.state !== 'over' && knellPhase(Object.assign(Object.create(world), { t: CFG.knell.start })) ? t : 0; }
  function toll(S, st, n, wait) {
    if (!st.bell) bells.add(st.bell = Bell3D.make()); if (st.bell.root.parent !== scene) scene.add(st.bell.root);
    const age = wait ? -wait : ageOf(n), over = world.state === 'over'; st.bell.set(S.T, n, over ? Math.max(age, 6) : age, _tint.set(LIGHT[Math.min(3, n || 1)])); if (wait || over) return;
    const mouth = Bell3D.HANG, front = age * WAVE, land = '#a08b72';
    for (const way of [-1, 1]) for (let i = 0; i < (fine() ? 15 : 8); i++) for (let j = 0; j < 2; j++) {   // what the wave lifts from the ground, on its way
      const z = (i / (fine() ? 14 : 7) * 2 - 1) * 13 + S.rnd(i + j * 20) * 1.2, r = front - 1.2 - j * 2.6; if (r < 5 || r > 62 || Math.abs(z) > r) continue; const x = way * Math.sqrt(r * r - z * z), k = 1 - r / 62;
      S.facing('haze', x, 0.5 + 0.9 * S.rnd(i * 3 + j + n), z, 1.5 + 1.5 * S.rnd(i + j), land, 0.75 * k, 'fade'); if (!j) for (let b = 0; b < 2; b++) S.put('ico', STONE[(i + b) % 3], 1, 'lit', x - way * S.rnd(i + b * 9) * 2, 0.3 + 1.6 * S.rnd(i * 7 + b) * k, z + S.rnd(b + i) - 0.5, 0.13, 0.1, 0.13, front + i, i, b);
    }
    for (let i = 0; i < 10; i++) { const z = (i < 5 ? -1 : 1) * (4.5 + (i % 5) * 2.6); S.sparks(riverX(z), 0.1, z, 9, age - Math.abs(z) / WAVE, 1.3, 6.5 - (i % 5) * 0.7, i % 2 ? '#d9f3f4' : '#8fcdd6', i + n * 10, 11, 0.13); }   // the river leaps
    S.lamp(0, mouth - 1, 0, LIGHT[n], (n === 2 ? 1.2 * io(age / 2.5) : 0.7) + 2.4 * Math.exp(-age * 2.2), 30);
    if (n === 3) {   // the lightning is let loose from the bell: it opens the rift
      const c = age < 1 ? 0 : (age - 1) % 1.7, k = age < 1 ? 1 - age * 0.7 : Math.max(0, 1 - c / 0.3) * 0.6, seed = 60 + Math.floor((age - 1) / 1.7);
      if (k > 0) { S.bolt(0, mouth, 0, 0, 0.2, 0, seed, 0.2 * k + 0.03, LIGHT[3], 1.1, 7); if (age < 1) for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; S.bolt(Math.cos(a) * 2.3, mouth, Math.sin(a) * 2.3, Math.cos(a) * 4.2, 0.2, Math.sin(a) * 4.2, seed + 5 + i, 0.09 * k, LIGHT[3], 0.9, 6); } S.haze(0, 0, 8, LIGHT[3], 0.8 * k); }
    }
    if (n === 4) {   // it bursts, and comes down on the bridge
      const k = Math.exp(-age * 3.2); S.facing('haze', 0, mouth + 3, 0, 5 + 14 * S.out(age / 0.5), LIGHT[3], 0.95 * k, 'add'); S.facing('haze', 0, mouth + 3, 0, 8 * S.out(age / 0.3), '#ffffff', 0.9 * k, 'add'); S.sparks(0, mouth + 3, 0, 40, age, 1.7, 9, '#ffb08a', 77, 12, 0.13); S.sparks(0, mouth + 2, 0, 26, age, 1.9, 7.5, LIGHT[3], 78, 12, 0.15);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 1.5 + 4 * S.rnd(i + 5); crash(S, Math.cos(a) * r, Math.sin(a) * r, 1.3, age - 1 - 0.4 * S.rnd(i), i + 30, LIGHT[3]); }
    }
  }

  /* Every image, from Powers3D.sync: S = its shapes, `world` = the road drawn. */
  function scene3(S, dt) {
    const n = knellPhase(world), wait = n ? 0 : coming(), st = stateOf(world); if (n || wait) toll(S, st, n, wait); else if (st.bell) { bells.delete(st.bell); st.bell.dispose(); st.bell = null; } if (!n) return;
    if (world.state !== 'over') stones(S, n);
    falls(S, st, dt, n); living(S, st, dt, n); temples(S, st, dt, n); if (n === 4 && !roadAside && world.state !== 'over') ash(S);
  }

  /* --- light of the scene, for one image --- */
  const now = { on: 0, sun: new THREE.Color(1, 1, 1), hemi: new THREE.Color(1, 1, 1), fog: new THREE.Color(), top: new THREE.Color(), foot: new THREE.Color(), s: 1, h: 1 }, keep = { sun: new THREE.Color(), hemi: new THREE.Color(), ground: new THREE.Color(), fog: new THREE.Color() }, _c = new THREE.Color();
  let of = null, sky = null, skyOf = null, skyKey = '', veil = null, grey = 0;
  /* The sky of the land, covered little by little. */
  function heaven() {
    const src = stage.background; if (!src || !src.image) return src; if (!sky) { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; sky = new THREE.CanvasTexture(cv); }
    const key = now.on.toFixed(2) + now.top.getHexString() + now.foot.getHexString(); if (skyOf === src && key === skyKey) return sky; skyOf = src; skyKey = key;
    const q = sky.image.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#' + now.top.getHexString()); g.addColorStop(1, '#' + now.foot.getHexString()); q.globalAlpha = 1; q.drawImage(src.image, 0, 0, 8, 256); q.globalAlpha = Math.min(1, now.on); q.fillStyle = g; q.fillRect(0, 0, 8, 256); sky.needsUpdate = true; return sky;
  }
  /* Around the drawing of an image (renderScene): darkens the scene, and gives back what restores it. */
  function light(dt) {
    const inPlay = MFUI.mode === 'play' || MFUI.mode === 'pause' || MFUI.mode === 'over', n = inPlay && world ? knellPhase(world) : 0, over = n && world.state === 'over';
    if (of !== world) { of = world; now.on = 0; if (n !== 4) grey = 0; } lens(n, over, dt); if (!n) { now.on = 0; return null; }
    const M = MOOD[n], k = 1 - Math.exp(-dt * 1.6); if (!now.on) { now.sun.set(M.sun); now.hemi.set(M.hemi); now.fog.set(M.fog); now.top.set(M.top); now.foot.set(M.foot); now.s = M.s; now.h = M.h; }
    now.on += ((over ? 0.35 : 1) - now.on) * k; for (const c of ['sun', 'hemi', 'fog', 'top', 'foot']) now[c].lerp(_c.set(M[c]), k); now.s += (M.s - now.s) * k; now.h += (M.h - now.h) * k;
    const o = now.on, S = sunLight, H = hemiLight, F = stage.fog, si = S.intensity, hi = H.intensity, bg = stage.background, flash = over ? 0 : Math.exp(-Math.max(0, ageOf(n)) * 3.2);   // one flash per bell
    keep.sun.copy(S.color); keep.hemi.copy(H.color); keep.ground.copy(H.groundColor); keep.fog.copy(F.color);
    S.color.lerp(now.sun, o); S.intensity = si * (1 + (now.s - 1) * o) + 1.1 * flash; H.color.lerp(now.hemi, o); H.groundColor.lerp(now.fog, o * 0.6); H.intensity = hi * (1 + (now.h - 1) * o); F.color.lerp(now.fog, o * 0.92); stage.background = heaven();
    return () => { S.color.copy(keep.sun); S.intensity = si; H.color.copy(keep.hemi); H.groundColor.copy(keep.ground); H.intensity = hi; F.color.copy(keep.fog); stage.background = bg; };
  }
  /* What is laid over the solid scene, under its lights (renderOrder): the picture just drawn, bent by the wave of the bell, and turned to grey in the Silence. What burns red stays red. */
  function lens(n, over, dt) {
    const age = n ? ageOf(n) : 0, full = Graphics3D.level() !== 'legere', wave = n && full && !over && age * WAVE < 125; grey += ((n === 4 && !over && full ? 1 : 0) - grey) * (1 - Math.exp(-dt * 2.2)); if (grey < 0.01) grey = 0;
    if (!wave && !grey) { if (veil) veil.visible = false; return; }
    if (!veil) {
      const frame = { value: null }, at = new THREE.Vector2(0, 0);
      veil = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uFrame: frame, uRes: { value: new THREE.Vector2() }, uInv: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector3() }, uHot: { value: new THREE.Color() }, uGrey: { value: 0 } },
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D uFrame; uniform vec2 uRes; uniform mat4 uInv, uVP; uniform vec3 uR, uA, uHot; uniform float uGrey;
          void main() {
            vec2 uv = gl_FragCoord.xy / uRes, off = vec2(0.0); float crest = 0.0, hollow = 0.0; vec4 p = uInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(p.xyz / p.w - cameraPosition);
            if (uA.x + uA.y + uA.z > 0.0 && dir.y < -0.02) {   // the point of the ground seen here, and how far the wave pushes it
              vec2 g = cameraPosition.xz - dir.xz * cameraPosition.y / dir.y, way = g / max(length(g), 0.01); float push = 0.0;
              for (int i = 0; i < 3; i++) { float x = (length(g) - uR[i]) / 3.6, k = exp(-x * x) * uA[i]; push += x * k; crest += exp(-9.0 * (x - 0.25) * (x - 0.25)) * uA[i]; hollow += exp(-3.0 * (x + 0.75) * (x + 0.75)) * uA[i]; }
              g += way * push * 3.2; vec4 q = uVP * vec4(g.x, 0.0, g.y, 1.0); off = q.xy / q.w * 0.5 + 0.5 - uv;
            }
            vec3 c = vec3(texture2D(uFrame, uv + off * 1.07).r, texture2D(uFrame, uv + off).g, texture2D(uFrame, uv + off * 0.93).b); c *= 1.0 - 0.38 * min(1.0, hollow); c += mix(uHot, vec3(1.0), 0.45) * 0.34 * crest;
            float l = dot(c, vec3(0.3, 0.59, 0.11)), red = smoothstep(0.42, 0.6, c.r - max(c.g, c.b)); c = mix(c, vec3(l) * vec3(0.96, 0.98, 1.04), uGrey * 0.86 * (1.0 - red)); gl_FragColor = vec4(c, 1.0);
          }` }));
      veil.frustumCulled = false; veil.renderOrder = 3.5;
      veil.onBeforeRender = (r) => { const w = r.domElement.width, h = r.domElement.height, f = frame.value; if (!f || f.image.width !== w || f.image.height !== h) { if (f) f.dispose(); const t = frame.value = new THREE.DataTexture(null, w, h, THREE.RGBFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; } r.copyFramebufferToTexture(at, frame.value); veil.material.uniforms.uRes.value.set(w, h); };
    }
    if (veil.parent !== stage) stage.add(veil); const U = veil.material.uniforms; veil.visible = true; U.uGrey.value = grey; U.uHot.value.set(LIGHT[n] || '#ffffff');
    camera.updateMatrixWorld(); U.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.uInv.value.copy(U.uVP.value).invert();
    const R = [0, 1, 2].map((i) => (age - i * 0.2) * WAVE); U.uR.value.set(R[0], R[1], R[2]); const A = R.map((r, i) => (wave && r > 0 ? Math.max(0, 1 - r / 105) * [1, 0.6, 0.35][i] : 0)); U.uA.value.set(A[0], A[1], A[2]);
  }
  /* The end screen waits for the last Sanctuary to come down (main3d.js). True while it falls. */
  function finale(dt) {
    if (!knellPhase(world) || world.gaveUp || world.forfeit || !['left', 'right'].some((s) => world.players[s].sanctuaire.hp <= 0)) return false;
    const st = stateOf(world); if (!st.end) addShake(7); st.end = (st.end || 0) + dt; return st.end < FINALE;
  }
  /* A new game: what was still falling goes with the old one. */
  function clear() { for (const g of fallen) if (g.parent) g.parent.remove(g); fallen.clear(); for (const b of bells) b.dispose(); bells.clear(); }
  return { clear: clear, scene: scene3, fall: fall, light: light, finale: finale, FINALE: FINALE };
})();
