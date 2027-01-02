/* =====================================================================
 * Myths Fight 3D — gait3d.js
 * How the persons of the quests walk (docs/20 « Les déplacements »): no faster than their steps, and by the shortest way around things. Used by every place: js3d/temple3d.js, naimisha3d.js, uppsala3d.js.
 * A person: { g: group that moves, body: model inside, mix, idle, walk, path: [[x, z]], on: clip played }. Display only: nothing here is a rule.
 * ===================================================================== */
const Gait3D = (function () {
  const TAU = Math.PI * 2, angle = (d) => { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; }, FOOT = /(toe|foot|hoof|paw)/i;
  const v = new THREE.Vector3(), measured = new WeakMap();
  /* How fast a clip really moves forward, in units of the model per second: a foot on the ground goes back as fast as the body goes forward. Measured once for each clip, on a copy. */
  function stride(gltf, name) {
    let all = measured.get(gltf); if (!all) measured.set(gltf, all = {}); if (name in all) return all[name];
    const clip = gltf.animations.find((a) => a.name === name); if (!clip) return (all[name] = 0);
    const body = THREE.SkeletonUtils.clone(gltf.scene), mix = new THREE.AnimationMixer(body), feet = [], N = 60, step = clip.duration / N, speeds = []; body.position.set(0, 0, 0); body.traverse((o) => { if (o.isBone && FOOT.test(o.name)) feet.push({ o: o, p: [] }); }); mix.clipAction(clip).play();
    for (let i = 0; i <= N; i++) { mix.setTime(Math.min(clip.duration - 1e-4, i * step)); body.updateMatrixWorld(true); for (const f of feet) { v.setFromMatrixPosition(f.o.matrixWorld); f.p.push([v.y, v.z]); } }
    for (const f of feet) { const ys = f.p.map((p) => p[0]), lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < 1e-3) continue; for (let i = 0; i < N; i++) if (f.p[i][0] < lo + 0.2 * (hi - lo)) speeds.push((f.p[i][1] - f.p[i + 1][1]) / step); }
    mix.stopAllAction(); speeds.sort((a, b) => a - b); return (all[name] = Math.max(0, speeds[speeds.length >> 1] || 0));
  }

  /* --- The way. blocks: [x, z, r] a round thing, [x0, z0, x1, z1] a square one --- */
  const SIDE = 0.18, solid = (blocks, x, z) => blocks.some((b) => (b.length === 3 ? Math.hypot(x - b[0], z - b[1]) < b[2] : x > b[0] && x < b[2] && z > b[1] && z < b[3]));
  function clear(blocks, a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08); for (let i = 1; i < n; i++) if (solid(blocks, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  /* Straight there when nothing stands between ; else the shortest way on a grid, its corners cut. One may start or stop inside a thing (at the edge of a pool): what one stands in does not count. */
  function route(blocks, a, b) {
    const walls = blocks.filter((k) => !solid([k], a[0], a[1]) && !solid([k], b[0], b[1])); if (clear(walls, a, b)) return [b.slice()];
    const x0 = Math.min(a[0], b[0]) - 4, z0 = Math.min(a[1], b[1]) - 4, W = Math.ceil((Math.abs(a[0] - b[0]) + 8) / SIDE), H = Math.ceil((Math.abs(a[1] - b[1]) + 8) / SIDE), cell = (p) => Math.round((p[0] - x0) / SIDE) + Math.round((p[1] - z0) / SIDE) * W, at = (i) => [x0 + (i % W) * SIDE, z0 + Math.floor(i / W) * SIDE];
    const from = cell(a), goal = cell(b), cost = new Map([[from, 0]]), prev = new Map(), heap = [[0, from]], far = (i) => { const p = at(i); return Math.hypot(p[0] - b[0], p[1] - b[1]); };
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const u = (i - 1) >> 1; if (heap[u][0] <= e[0]) break; heap[i] = heap[u]; i = u; } heap[i] = e; }, pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= e[0]) break; heap[i] = heap[k]; i = k; } heap[i] = e; } return top; };
    const done = new Set(); while (heap.length) {
      const i = pop()[1]; if (i === goal) break; if (done.has(i)) continue; done.add(i); const cx = i % W, cz = Math.floor(i / W);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, nz = cz + dz, n = nx + nz * W; if (!dx && !dz || nx < 0 || nz < 0 || nx >= W || nz >= H || done.has(n)) continue; const p = at(n); if (n !== goal && solid(walls, p[0], p[1])) continue; const c = cost.get(i) + Math.hypot(dx, dz) * SIDE; if (c < (cost.has(n) ? cost.get(n) : Infinity)) { cost.set(n, c); prev.set(n, i); push([c + far(n), n]); } }
    }
    if (!prev.has(goal)) return [b.slice()]; const all = [b.slice()]; for (let i = prev.get(goal); i !== undefined && i !== from; i = prev.get(i)) all.unshift(at(i));
    const out = []; let p = a; while (all.length) { let k = all.length - 1; while (k > 0 && !clear(walls, p, all[k])) k--; p = all[k]; out.push(p); all.splice(0, k + 1); } return out;
  }

  /* --- Limbs --- */
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), pos = (b, o) => o.setFromMatrixPosition(b.matrixWorld);
  function turn(b, from, to) { Q.setFromUnitVectors(from.normalize(), to.normalize()); b.getWorldQuaternion(QP); Q.multiply(QP); b.parent.getWorldQuaternion(QP).invert(); b.quaternion.copy(QP.multiply(Q)); b.updateMatrixWorld(true); }
  /* A limb, bent so that its end is there: shoulder, elbow, hand, or hip, knee, ankle ; pole: where the joint points. */
  function grip(limb, goal, pole) {
    if (!limb.every(Boolean)) return; const [u, f, h] = limb; pos(u, A); pos(f, B); pos(h, C); const a = A.distanceTo(B), b = B.distanceTo(C), way = D.copy(goal).sub(A), d = Math.min(way.length(), (a + b) * 0.995); way.normalize();
    const k = (a * a - b * b + d * d) / (2 * d), up = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), mid = A.clone().addScaledVector(way, k).addScaledVector(up, Math.sqrt(Math.max(0, a * a - k * k))), end = A.clone().addScaledVector(way, d);
    turn(u, B.clone().sub(A), mid.sub(A)); pos(f, B); pos(h, C); turn(f, C.clone().sub(B), end.sub(B));
  }
  /* What Gait3D needs to know of a person: his limbs, the speed of his walk, and how his feet lie on the ground when he stands. model: the sculpture, at its size in the scene, in p.g. Called once, standing in Idle. */
  function ready(p, gltf, model, size) {
    const bones = {}; model.traverse((o) => { if (o.isBone) bones[o.name.replace('.', '')] = o; }); const limb = (s, l) => l.map((n) => bones[n + s]);
    p.gait = { size: size, walk: stride(gltf, 'Walk') * size, phase: 0, run: 0, pelvis: bones.Pelvis, spine: bones.Spine, legs: { L: limb('L', ['Thigh', 'Shin', 'Foot']), R: limb('R', ['Thigh', 'Shin', 'Foot']) }, arms: { L: limb('L', ['UpperArm', 'Forearm', 'Hand']), R: limb('R', ['UpperArm', 'Forearm', 'Hand']) }, foot: {} };
    p.gait.kept = [p.gait.pelvis, p.gait.spine, ...p.gait.legs.L, ...p.gait.legs.R, ...p.gait.arms.L, ...p.gait.arms.R].filter(Boolean).map((b) => [b, b.quaternion.clone(), b.position.clone()]);   // the clips only write a bone when it moves: what is posed by hand is taken back first, or one image would pile up on the other
    p.g.updateMatrixWorld(true); const back = p.g.getWorldQuaternion(new THREE.Quaternion()).invert(), m = new THREE.Matrix4().copy(p.g.matrixWorld).invert();
    for (const s of ['L', 'R']) { const f = p.gait.legs[s][2]; if (!f) { p.gait.pelvis = null; continue; } p.gait.foot[s] = { turn: back.clone().multiply(f.getWorldQuaternion(new THREE.Quaternion())), at: pos(f, new THREE.Vector3()).applyMatrix4(m) }; }
    // where the left foot strikes the ground in the walk: the run takes over from there
    const clip = gltf.animations.find((a) => a.name === 'Walk'), body = THREE.SkeletonUtils.clone(gltf.scene), mix = new THREE.AnimationMixer(body); let foot = null, far = -1e9; body.traverse((o) => { if (o.isBone && /^Foot[.]?L$/.test(o.name)) foot = o; }); p.gait.start = 0;
    if (clip && foot) { mix.clipAction(clip).play(); for (let i = 0; i < 40; i++) { mix.setTime(clip.duration * i / 40); body.updateMatrixWorld(true); v.setFromMatrixPosition(foot.matrixWorld); if (v.z > far) { far = v.z; p.gait.start = i / 40; } } } return p;
  }

  /* --- One step. o: { face: [x, z] to look at once there, run: he may run (true), slow: his own pace } ---
   * Near: he walks ; far: he runs, then slows down. He turns before he leaves, and the clip follows the ground really covered. */
  const WALK = 1.9, RUN = 2.5;   // the walk clip, at most so many times its speed ; the run, in units per second
  function step(p, dt, o) {
    const q = p.g.position, G = p.gait, to = p.path && p.path[0], stroll = G.walk * WALK; p.v = p.v || 0; let yaw = o.face ? Math.atan2(o.face[0] - q.x, o.face[1] - q.z) : p.g.rotation.y;
    if (to) {
      const dx = to[0] - q.x, dz = to[1] - q.z, d = Math.hypot(dx, dz); if (d > 1e-4) yaw = Math.atan2(dx, dz); let left = d; for (let i = 1; i < p.path.length; i++) left += Math.hypot(p.path[i][0] - p.path[i - 1][0], p.path[i][1] - p.path[i - 1][1]);
      const top = o.run === false || !G.pelvis ? o.slow || stroll : left > (p.v > stroll * 1.1 ? 0.9 : 2.2) ? RUN : stroll, off = Math.abs(angle(yaw - p.g.rotation.y)), want = top * (off > 1.3 ? 0.08 : Math.cos(off * 0.9)) * Math.min(1, 0.3 + left / (top * 0.35)); p.v += (want - p.v) * Math.min(1, dt * (want > p.v ? 6 : 9));
      const go = p.v * dt; if (d <= Math.max(go, 0.012)) { q.x = to[0]; q.z = to[1]; p.path.shift(); } else { q.x += dx / d * go; q.z += dz / d * go; }
    } else p.v = 0; p.gait.stay = null; p.gait.px = undefined;
    const was = p.g.rotation.y, off = angle(yaw - was); p.g.rotation.y += Math.sign(off) * Math.min(Math.abs(off) * Math.min(1, dt * 9), 7 * dt); legs(p, dt, p.v || Math.min(stroll, Math.abs(off) > 0.35 ? 0.45 * Math.abs(off) : 0));
  }
  /* One foot there (the ankle, in the scene), its heel up by so much ; k: 0 to 1, how much of it. */
  function foot(p, side, goal, heel, k, pole) { const e = p.gait.legs[side]; e[2].getWorldQuaternion(QP); const keep = QP.clone(); grip(e, pos(e[2], new THREE.Vector3()).lerp(goal, k), pole); p.g.getWorldQuaternion(Q).multiply(HEEL.setFromAxisAngle(XX, heel)).multiply(p.gait.foot[side].turn); keep.slerp(Q, k); e[2].parent.getWorldQuaternion(QP).invert(); e[2].quaternion.copy(QP.multiply(keep)); e[2].updateMatrixWorld(true); }
  /* The back: forward, to his left, and turned (his right shoulder brought forward). */
  function bend(p, x, z, y) { const b = p.gait.spine; if (!b) return; b.getWorldQuaternion(QP); p.g.getWorldQuaternion(YAW); Q.setFromEuler(new THREE.Euler(x, y || 0, z)); Q.premultiply(YAW).multiply(YAW.clone().invert()).multiply(QP); b.parent.getWorldQuaternion(QP).invert(); b.quaternion.copy(QP.multiply(Q)); b.updateMatrixWorld(true); }
  const EYE = new THREE.Vector3(), POLE = new THREE.Vector3(), HEEL = new THREE.Quaternion(), YAW = new THREE.Quaternion(), XX = new THREE.Vector3(1, 0, 0), ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* The clips, then the run on top of them. speed: of the ground, units per second ; 0: he stands. */
  function legs(p, dt, speed) {
    const G = p.gait, want = speed > 0.02 ? p.walk : p.idle; if (want !== p.on) { if (want === p.walk) { G.phase = 0.25; } want.reset().play(); want.crossFadeFrom(p.on, 0.18); p.on = want; }
    const stroll = G.walk * WALK, run = G.pelvis ? ease(stroll * 1.05, stroll * 1.6, speed) : 0, clip = p.walk.getClip().duration, T = 0.60 - 0.05 * ease(1.5, 3, speed), rate = (1 - run) * (G.walk > 0.01 ? Math.min(speed, stroll) / (G.walk * clip) : 1) + run / T; G.run = run; G.phase = (G.phase + rate * dt) % 1;
    for (const [b, r, x] of G.kept) { b.quaternion.copy(r); b.position.copy(x); } p.walk.timeScale = 0; p.walk.time = ((G.phase + G.start) % 1) * clip; p.mix.update(dt); for (const [b, r, x] of G.kept) { r.copy(b.quaternion); x.copy(b.position); } p.g.updateMatrixWorld(true); if (run < 0.01) return;
    /* The run. A foot is on the ground for a third of a stride, and goes back there exactly as fast as he goes forward ; then it folds under him and swings through. */
    const s = G.size, k = run, on = 0.36, half = speed * T * on / 2, f = G.phase; G.pelvis.position.y += k * (-0.075 - 0.032 * Math.cos(4 * Math.PI * (f - on / 2))) * (p.lift || 1); G.pelvis.updateMatrixWorld(true);
    if (G.spine) { G.spine.getWorldQuaternion(QP); EYE.set(1, 0, 0).applyQuaternion(p.g.quaternion); Q.setFromAxisAngle(EYE, 0.17 * k).multiply(QP); G.spine.parent.getWorldQuaternion(QP).invert(); G.spine.quaternion.copy(QP.multiply(Q)); G.spine.updateMatrixWorld(true); }
    p.g.getWorldQuaternion(YAW);
    for (const side of ['L', 'R']) {
      const u = (f + (side === 'L' ? 0 : 0.5)) % 1, rest = G.foot[side], e = G.legs[side]; let z, y = 0, heel; if (u < on) { const w = u / on; z = half * (1 - 2 * w); heel = 0.75 * ease(0.55, 1, w) - 0.16 * (1 - ease(0, 0.25, w)); } else { const w = (u - on) / (1 - on); z = -half + 2 * half * (w - Math.sin(2 * Math.PI * w) / (2 * Math.PI) * 0.75) - 0.10 * s * Math.sin(Math.PI * w) * (1 - w); y = s * (0.34 * Math.sin(Math.PI * Math.pow(w, 0.72)) + 0.02); heel = 0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, w * 1.6)) - 0.91 * ease(0.3, 0.95, w); }
      const up = heel > 0 ? Math.sin(heel) * 0.15 * s : 0, goal = EYE.set(rest.at.x * 0.7, rest.at.y + y + up, z + Math.max(0, heel) * 0.03 * s); p.g.localToWorld(goal); foot(p, side, goal.clone(), heel, k, POLE.set(rest.at.x > 0 ? 0.12 : -0.12, 0.15, 1).applyQuaternion(YAW).clone()); p.g.getWorldQuaternion(YAW);
      const arm = G.arms[side]; if (!arm.every(Boolean) || p.busy) continue; const sw = -Math.cos(2 * Math.PI * (u - 0.04)), m = side === 'L' ? 1 : -1; pos(arm[0], A); goal.copy(p.g.worldToLocal(A.clone())); goal.x += m * (0.07 - 0.05 * Math.max(0, sw)) * s; goal.y += (-0.36 + 0.15 * Math.max(0, sw)) * s; goal.z += (0.13 + 0.25 * sw) * s; p.g.localToWorld(goal); const now = pos(arm[2], new THREE.Vector3()).lerp(goal, k); POLE.set(m * 0.5, -0.5, -1).applyQuaternion(YAW); grip(arm, now, POLE);
    }
  }
  /* To the side, without turning: a foot stays where it is until the body has left it behind, then catches up, one at a time. */
  const LATE = 0.10, HOP = 0.15;
  function side(p, dt) {
    const G = p.gait; legs(p, dt, 0); if (!G.pelvis) return; if (!G.stay) G.stay = {}; const speed = (p.g.position.x - (G.px === undefined ? p.g.position.x : G.px)) / Math.max(dt, 1e-3); G.px = p.g.position.x; G.vx = (G.vx || 0) + (speed - (G.vx || 0)) * Math.min(1, dt * 14); p.g.getWorldQuaternion(YAW);
    const home = (s) => p.g.localToWorld(new THREE.Vector3().copy(G.foot[s].at)), free = (s) => !(G.stay[s] && G.stay[s].t < 1);
    for (const s of ['L', 'R']) { const h = home(s), f = G.stay[s]; if (!f || f.at.distanceTo(h) > 0.9) { G.stay[s] = { at: h.clone(), from: h.clone(), t: 1 }; continue; } f.at.y = h.y; f.from.y = h.y; }
    const off = (s) => Math.hypot(home(s).x - G.stay[s].at.x, home(s).z - G.stay[s].at.z), late = ['L', 'R'].filter((s) => free(s) && off(s) > (Math.abs(G.vx) < 0.05 ? 0.015 : LATE * G.size / 0.56)).sort((a, b) => off(b) - off(a))[0];
    if (late && free('L') && free('R')) { const f = G.stay[late]; f.from.copy(f.at); f.t = 0; }
    for (const s of ['L', 'R']) { const f = G.stay[s]; let lift = 0; if (f.t < 1) { f.t = Math.min(1, f.t + dt / HOP); const h = home(s); h.x += Math.max(-0.16, Math.min(0.16, G.vx * 0.10)); const k = ease(0, 1, f.t); f.at.lerpVectors(f.from, h, k); lift = Math.sin(Math.PI * f.t) * 0.09 * G.size; } const goal = f.at.clone(); goal.y += lift; foot(p, s, goal, lift * 2, 1, POLE.set(G.foot[s].at.x > 0 ? 0.25 : -0.25, 0.15, 1).applyQuaternion(YAW).clone()); p.g.getWorldQuaternion(YAW); }
  }
  return { side: side, stride: stride, route: route, clear: clear, step: step, legs: legs, foot: foot, bend: bend, ready: ready, grip: grip, angle: angle };
})();
