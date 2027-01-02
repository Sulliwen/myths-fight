/* =====================================================================
 * Myths Fight 3D — rider3d.js
 * The ride of « Au pré », at Uppsala (docs/20 « Le marteau de Thor »): the horse and its paces, the Raider in the saddle, his mallet and his blows, what stands in the way, and his falls. The stakes once struck: js3d/stakes3d.js.
 * Rules: LESSON_RULES.pre (js/lessons-asgard.js) ; numbers: LESSONS.pre (js/data.js) ; page: js3d/uppsala3d.js. Models: cheval_fjord.glb (bones Seat, StirrupL, StirrupR, BitL, BitR), uppsala.glb (pieu, maillet, mouton, flaque).
 * ===================================================================== */
const Rider3D = (function () {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), cl = (x) => Math.max(0, Math.min(1, x)), ease = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, UP = V3(0, 1, 0), WIDE = LESSONS.pre.wide;
  let given = 0, kit = null, horse = null, things = [], mallet = null, reins = [], start = null, up = 0, from = V3(), blow = null, ready = 0, looked = 0, held = 1, slope = 0, lastX = 0, spun = 0, hoof = 0, wasDown = false, last = 0, over = 0, glance = 0, pull = 0, pace = 0;   // glance: where he turns his head ; pull: > 0 he is reined in, < 0 he is spurred ; pace: his speed, one image ago ; last: speed after the last stake ; over: how far he went on
  /* kit: { S, take, lib, decor, LANE, between, dust, sound } ; nag: the horse's file. */
  function build(k, nag) {
    kit = k; start = [k.LANE.x, k.LANE.z]; const body = THREE.SkeletonUtils.clone(nag.scene), g = new THREE.Group(), bones = {}; g.add(body); k.S.add(g);
    body.traverse((o) => { if (o.isBone) bones[o.name.replace('.', '')] = o; if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); if (o.material.userData.mfDisplayTexture && o.material.map) o.material.map.encoding = THREE.LinearEncoding; });
    const mix = new THREE.AnimationMixer(body), clip = {}; for (const a of nag.animations) { const c = clip[a.name] = mix.clipAction(a); if (a.name === 'Balk') { c.setLoop(THREE.LoopOnce); c.clampWhenFinished = true; } else { c.play(); c.setEffectiveWeight(a.name === 'Idle' ? 1 : 0); } }
    horse = { g: g, body: body, mix: mix, clip: clip, bones: bones, w: { Idle: 1 }, own: { Walk: 1.1, Trot: 2.2, Gallop: 4.2 } };   // own: the speed each pace was made for (cheval_gaits.py) ; not measured here, the bone of the hoof moves while the heel lifts
    Stakes3D.build(Object.assign(k, { WIDE: WIDE })); mallet = k.take(k.lib, 'maillet'); k.S.add(mallet);
    things = ['rocher', 'mouton', 'flaque'].map((kind) => [kind, [0, 1].map(() => { const o = kind === 'rocher' ? k.take(k.decor, 'boulder2') : k.take(k.lib, kind); if (kind === 'rocher') o.scale.multiplyScalar(0.42); const w = new THREE.Group(); w.add(o); k.S.add(w); return w; })]);
    const leather = new THREE.MeshLambertMaterial({ color: '#3b2415' }); reins = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 1, 5), leather); m.castShadow = true; k.S.add(m); return m; }); rest();
  }
  /* The meadow when nobody rides: the horse waits, some stakes are up. */
  function rest() { up = 0; W = blow = null; pose = REST.slice(); ready = looked = punch = 0; held = 1; slope = glance = pull = pace = 0; wasDown = false; lastX = start[0]; horse.g.position.set(start[0], 0, start[1]); horse.g.rotation.set(0, Math.PI, 0); }
  const at = (bone) => V3().setFromMatrixPosition(bone.matrixWorld);

  /* --- The horse: each pace follows the ground really covered --- */
  function paces(dt, v, balk) {
    const h = horse, want = balk ? 'Balk' : v < 0.12 ? 'Idle' : v < 1.65 ? 'Walk' : v < 3.1 ? 'Trot' : 'Gallop'; let all = 0;
    for (const n in h.clip) { const was = h.w[n] || 0, to = n === want ? 1 : 0; h.w[n] = was + (to - was) * Math.min(1, dt * (balk ? 16 : 7)); if (h.w[n] < 0.004) h.w[n] = 0; all += h.w[n]; }
    for (const n in h.clip) { const c = h.clip[n]; c.setEffectiveWeight(h.w[n] / (all || 1)); if (h.own[n]) c.setEffectiveTimeScale(Math.max(0.35, Math.min(1.9, v / h.own[n]))); }
    h.mix.update(dt); h.g.updateMatrixWorld(true);
  }
  /* His neck goes first, his body follows ; reined in, he lifts his head. */
  const QW = new THREE.Quaternion(), QB = new THREE.Quaternion(), QR = new THREE.Quaternion();
  function steer(dt, look, v) {
    const k = 1 - Math.exp(-dt * 16), slow = Math.max(-1, Math.min(1, (pace - v) / Math.max(dt, 1e-3) / 5)); pace = v; glance += (look - glance) * k; pull += (slow - pull) * (1 - Math.exp(-dt * 7)); if (Math.abs(glance) < 0.004 && Math.abs(pull) < 0.01) return;
    const yaw = horse.g.rotation.y, side = V3(Math.cos(yaw), 0, -Math.sin(yaw)); for (const [n, a, b] of [['Neck1', 0.22, 0.10], ['Neck2', 0.26, 0.10], ['Head', 0.3, -0.06]]) { const o = horse.bones[n]; o.getWorldQuaternion(QB); o.parent.getWorldQuaternion(QW).invert(); QB.premultiply(QR.setFromAxisAngle(UP, -glance * a)).premultiply(QR.setFromAxisAngle(side, -pull * b)); o.quaternion.copy(QW.multiply(QB)); o.updateMatrixWorld(true); }
  }

  /* --- The Raider and his mallet. A pose, from the saddle, each triple being [out to the side of the blow, up, forward]: his hand ; where the handle points ; the way the face of the mallet goes ; then his body: shoulder brought forward (turn), bent forward, leaning out, rising in the stirrups ---
   * The blow is one circle, always the same way, as at polo: from above his shoulder the mallet falls behind him, sweeps along the horse, meets the stake, and comes up again in front. */
  const REST = [0.24, 0.17, 0.13, 0.25, 0.85, 0.30, 0, 0.33, -0.94, 0, 0, 0, 0], LOAD = [0.27, 0.42, -0.11, 0.14, 0.50, -0.86, 0.05, -0.86, -0.50, -0.50, -0.08, -0.06, 0.055], FALL = [0.33, 0.20, -0.15, 0.25, -0.25, -0.93, 0.05, -0.93, 0.28, -0.22, 0.10, 0.12, 0.05];
  const GRIP = 0.05, FACE = 0.15 + 0.085, HEAD = 0.50 - GRIP, ARM = 0.235, BACK = 0.75;   // along the handle: where he holds it, and from there to the middle of the head ; FACE: from there to the middle of the stake, when they touch ; ARM: from his shoulder to his hand as he strikes ; BACK: s from the stake to the mallet at rest
  const mixed = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), three = (p, i) => V3(p[i], p[i + 1], p[i + 2]);
  /* From one pose to the next, with the speed wanted at both ends: nothing ever stops between two poses. */
  const glide = (a, b, va, vb, h, u) => { const u2 = u * u, u3 = u2 * u; return a.map((x, i) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * va[i] + (3 * u2 - 2 * u3) * b[i] + (u3 - u2) * h * vb[i]); }, rate = (a, b, h, k) => a.map((x, i) => (b[i] - x) / h * k);
  /* The pose in which the face of the mallet touches a stake that is there ; sh: his shoulder ; chop: 1 when the stake is already behind him: no room to sweep, the mallet comes straight down on it. */
  function contact(stake, sh, chop) {
    const c0 = V3(0.22, -0.12, 0.96).lerp(V3(0.30, -0.93, 0.15), chop).normalize(); let c = c0.clone(), m = V3(), hand = V3(); const way = V3(), pole = V3();
    for (let i = 0; i < 4; i++) { const head = stake.clone().addScaledVector(c, -FACE); way.copy(head).sub(sh); const d = Math.max(0.24, Math.min(ARM + HEAD - 0.005, way.length())); way.normalize(); const k = (ARM * ARM - HEAD * HEAD + d * d) / (2 * d); pole.set(0.5, 0.6, -0.5).addScaledVector(way, -pole.dot(way)).normalize(); hand.copy(sh).addScaledVector(way, k).addScaledVector(pole, Math.sqrt(Math.max(0, ARM * ARM - k * k))); m.copy(head).sub(hand).normalize(); c = c0.clone().addScaledVector(m, -c0.dot(m)).normalize(); }
    const lean = cl((stake.x - 0.34) / 0.5); return [hand.x, hand.y, hand.z, m.x, m.y, m.z, c.x, c.y, c.z, 0.42 - 0.75 * chop, 0.26 - 0.22 * chop, 0.10 + 0.38 * lean + 0.10 * chop, -0.03];
  }
  /* The handle turned further around its circle, by so much. */
  const beyond = (p, a, hand, body) => { const m = three(p, 3), c = three(p, 6), s = Math.sin(a), k = Math.cos(a), m2 = m.clone().multiplyScalar(k).addScaledVector(c, s), c2 = c.clone().multiplyScalar(k).addScaledVector(m, -s); return [...hand, m2.x, m2.y, m2.z, c2.x, c2.y, c2.z, ...body]; };
  /* The blow. W: { t, T: s until the mallet meets the stake, kind: 'hit' | 'soft' | 'air', p: the stake, from: the pose he had, met: the pose at that moment } */
  const lack = V3(); let W = null, pose = REST.slice(), hits = 0, punch = 0;
  function stroke(dt, to, idle) {
    if (!W) return idle; W.t += dt; if (!W.met && W.t > W.T) W.t = W.T; const t = W.t, T = W.T, t1 = T * 0.52; if (t >= T && !W.met) W.met = to; const C = W.met || to, soft = W.kind === 'soft', air = W.kind === 'air';
    const P = soft ? beyond(C, -0.75, [0.30, 0.16, -0.05], [0.10, 0.18, 0.16, 0.01]) : beyond(C, air ? 1.35 : 0.95, [0.27, 0.12, 0.18], [0.55, air ? 0.40 : 0.30, air ? 0.36 : 0.22, -0.035]), t3 = T + (air ? 0.10 : soft ? 0.13 : 0.12), t4 = T + BACK;
    const DOWN = W.chop ? mixed(FALL, mixed(LOAD, C, 0.5), W.chop) : FALL, into = rate(DOWN, C, T - t1, 1.35), drop = rate(W.from, C, T, 0.8); let out;
    if (t < t1) out = glide(W.from, DOWN, rate(W.from, DOWN, t1, 0.5), drop, t1, t / t1); else if (t < T) out = glide(DOWN, C, drop, into, T - t1, (t - t1) / (T - t1));
    else if (t < t3) out = glide(C, P, rate(C, P, t3 - T, air ? 1.2 : 1.7), rate(P, idle, t4 - t3, 1.4), t3 - T, (t - T) / (t3 - T)); else if (t < t4) out = glide(P, idle, rate(P, idle, t4 - t3, 1.4), idle.map(() => 0), t4 - t3, (t - t3) / (t4 - t3)); else { W = null; return idle; }
    if (t >= T && !air) { const e = t - T, k = (soft ? 0.16 : 0.11) * Math.sin(e * 92) * Math.exp(-e * 15); for (let i = 0; i < 3; i++) out[3 + i] += out[6 + i] * k; }   // the handle shivers in his hand
    return out;
  }
  /* A blow begins: the time it takes is the time the stake needs to come beside him, never less than a real swing. */
  function strike(L, v) {
    const b = L.blow, p = b.on >= 0 ? L.posts[b.on] : null, kind = !p ? 'air' : b.k === 'down' ? 'hit' : 'soft', far = p ? p.x - L.x : 0, near = p ? Math.abs(p.y - L.R.y) * WIDE : 1, quick = 0.20 - 0.085 * cl((v - 1) / 3.2), T = p ? Math.max(Math.max(0.06, quick * (0.5 + 0.5 * cl(far / 0.35))), Math.min(0.32, (far - 0.34 - Math.max(0, 0.42 - near)) / Math.max(0.6, v))) : 0.17;
    lack.set(0, 0, 0); W = { t: 0, T: T, kind: kind, p: p, from: pose.slice(), met: null, side: b.side, v: v, chop: p ? cl((0.05 - far + v * T) / 0.45) : 0 }; const late = T - 0.14; kit.sound('elan', { gain: 0.55 + 0.45 * cl(v / 4), rate: 0.94 + 0.10 * cl(v / 4), delay: Math.max(0, late), from: Math.max(0, -late), pan: b.side * 0.25 });
  }
  /* The mallet meets the stake. way: where its face was going, in the scene. */
  function meet(L, way, at) {
    const v = W.v, f = cl((v - 0.8) / 3.4), hit = W.kind === 'hit'; hits++; punch = hit ? 0.45 + 0.55 * f : 0.25; kit.sound('post', { gain: hit ? 0.72 + 0.28 * f : 0.42, rate: hit ? 1.05 - 0.13 * f : 1.18, pan: W.side * 0.25 });
    if (hit) Stakes3D.knock(W.p, way.clone().add(V3(0, 0, -0.7 * W.chop)).setY(way.y * 0.3 + 0.12 + 0.20 * f).normalize(), 2.4 + v * 1.9, 0.25 + 0.75 * f); else { Stakes3D.shake(W.p, W.side); Stakes3D.burst(at, way, 2, 'wood', 0.6); }
  }
  /* His head, turned towards what he strikes ; given back first, when the clip has not written it. */
  const HQ = { was: new THREE.Quaternion(), wrote: null };
  function face(her, yaw, side, k) {
    const h = her.gait.head || (her.gait.head = (() => { let o = null; her.body.traverse((b) => { if (b.isBone && b.name === 'Head') o = b; }); return o; })()); if (!h) return; if (HQ.wrote && h.quaternion.equals(HQ.wrote)) h.quaternion.copy(HQ.was); HQ.was.copy(h.quaternion); HQ.wrote = HQ.wrote || new THREE.Quaternion();
    h.getWorldQuaternion(QB); h.parent.getWorldQuaternion(QW).invert(); QB.premultiply(QR.setFromAxisAngle(V3(Math.cos(yaw), 0, -Math.sin(yaw)), 0.38 * k)).premultiply(QR.setFromAxisAngle(UP, -side * 0.55 * k)); h.quaternion.copy(QW.multiply(QB)); h.updateMatrixWorld(true); HQ.wrote.copy(h.quaternion);
  }
  const MB = new THREE.Matrix4();
  function saddle(her, dt, L, v) {
    const b = horse.bones, seat = at(b.Seat), yaw = horse.g.rotation.y, F = V3(Math.sin(yaw), 0, Math.cos(yaw)), O = V3(-F.z, 0, F.x), fast = ease(1.2, 4.2, v), want = blow ? blow.side : Math.sign(held) || 1;   // F: before them ; O: on their right
    held += Math.max(-1, Math.min(1, (want - held) * 1e3)) * Math.min(Math.abs(want - held), dt * (W ? 24 : 7)); const s = held < 0 ? -1 : 1, here = Math.abs(held), swap = 1 - here;   // held: from his left hand, -1, to his right hand, 1: the mallet goes across before him
    /* His body first: where his shoulder is decides the rest. */
    const body = pose.slice(9); her.g.rotation.set(0, yaw, 0); Gait3D.legs(her, dt, 0); her.g.position.set(0, 0, 0); her.g.updateMatrixWorld(true); const hip = at(her.gait.pelvis); her.g.position.copy(seat).sub(hip); her.g.position.y += 0.055 + body[3]; const out = W ? ease(0, 0.9, (W.t + dt) / W.T) * (1 - ease(0.02, 0.32, W.t - W.T)) : 0, over3 = lack.clone().multiplyScalar(out); if (out) her.g.position.addScaledVector(O, over3.x * (held < 0 ? -1 : 1)).addScaledVector(UP, over3.y).addScaledVector(F, over3.z); her.g.updateMatrixWorld(true);   // what his arm lacks, he leans out of the saddle for, his feet in the stirrups
    Gait3D.bend(her, 0.10 + 0.34 * fast * (1 - 0.5 * cl(body[1] / 0.3)) - 0.20 * pull + body[1], -s * body[2] - slope * 0.30 * fast - glance * 0.16, s * body[0]); looked += ((W && W.t < W.T + 0.12 || ready > 0.05 ? 1 : 0) - looked) * Math.min(1, dt * 9); if (looked > 0.01) face(her, yaw, s, looked);
    for (const side of ['L', 'R']) Gait3D.foot(her, side, at(b['Stirrup' + side]).addScaledVector(UP, her.gait.foot[side].at.y * 0.9), -0.12, 1, V3(side === 'L' ? 0.75 : -0.75, 0.35, 1).applyAxisAngle(UP, yaw));
    const strong = s > 0 ? 'R' : 'L', other = s > 0 ? 'L' : 'R', from = (q) => { const d = q.clone().sub(seat); return V3(d.dot(O) * s, d.y, d.dot(F)); }, back = (a) => V3().addScaledVector(O, a.x * s).addScaledVector(UP, a.y).addScaledVector(F, a.z), sh = from(at(her.gait.arms[strong][0]));
    let to = REST; if (W && !W.met) { const left = Math.max(0, W.T - W.t - dt); let there; if (W.p) { const [x, z] = Stakes3D.where(W.p); there = from(V3(x, Stakes3D.HEAD, z)); there.z -= left * v; } else there = V3(0.50, Stakes3D.HEAD - seat.y, 0.24); to = contact(there, sh, W.chop); const c = three(to, 6); lack.copy(there).addScaledVector(c, -FACE).sub(three(to, 0)).addScaledVector(three(to, 3), -HEAD).add(over3); lack.y = Math.max(-0.10, lack.y); if (lack.length() > 0.26) lack.setLength(0.26); }
    const idle = mixed(REST, LOAD, ready), met = W && W.met; pose = stroke(dt, to, idle); const struck = W && W.met && !met && W.kind !== 'air';
    const mid = V3().addScaledVector(F, 0.20).addScaledVector(UP, 0.20), lead = V3().addScaledVector(F, 0.25 + 0.05 * fast - 0.10 * Math.max(0, pull)).addScaledVector(UP, 0.20).addScaledVector(O, -0.04 * s + glance * 0.22), pole = (side) => O.clone().multiplyScalar(side === 'R' ? 0.8 : -0.8).addScaledVector(UP, -0.5).addScaledVector(F, -0.5);
    const hand = back(three(pose, 0)).lerp(mid, swap).add(seat), m = three(pose, 3), c = three(pose, 6); m.x *= here; c.x *= here; const up = back(m).normalize(), go = back(c); go.addScaledVector(up, -go.dot(up)).normalize();
    Gait3D.grip(her.gait.arms[strong], hand, pole(strong)); Gait3D.grip(her.gait.arms[other], lead.lerp(mid, swap).add(seat), pole(other)); const fist = at(her.gait.arms[strong][2]), rein = at(her.gait.arms[other][2]);
    mallet.visible = true; mallet.position.copy(fist).addScaledVector(up, -GRIP); mallet.quaternion.setFromRotationMatrix(MB.makeBasis(go, up, V3().crossVectors(go, up))); tether(rein, v); if (struck) meet(L, go, fist.clone().addScaledVector(up, HEAD).addScaledVector(go, 0.15)); return { fist: fist };
  }
  /* The reins: from the bit to his hand, hanging a little. */
  function tether(hand, v) { ['BitL', 'BitR'].forEach((n, i) => { const a = at(horse.bones[n]), sag = 0.10 - 0.05 * ease(1, 4, v), p = [0, 1 / 3, 2 / 3, 1].map((k) => a.clone().lerp(hand, k).addScaledVector(UP, -sag * 4 * k * (1 - k))); for (let j = 0; j < 3; j++) { const m = reins[i * 3 + j]; m.visible = true; kit.between(m, p[j], p[j + 1]); } }); }

  /* --- A fall: over the neck of the horse, on his back in the mud, then up again and back in the saddle. t: s since it began --- */
  let fallTo = 0.6; const lost = { p: V3(), q: new THREE.Quaternion() }, flat = new THREE.Quaternion(), spin = new THREE.Quaternion(), FLY = 0.6, LIE = 1.55, STAND = 2.25, HOP = 2.55;
  function tumble(her, dt, t) {
    const seat = at(horse.bones.Seat), yaw = horse.g.rotation.y, F = V3(Math.sin(yaw), 0, Math.cos(yaw)), O = V3(-F.z, 0, F.x), low = 0.13; if (t <= dt * 1.5) from.copy(seat);
    const land = from.clone().addScaledVector(F, 1.35).addScaledVector(O, fallTo).setY(0), body = her.body; her.g.rotation.set(0, yaw, 0); mallet.visible = true; if (t <= dt * 1.5) { lost.p.copy(mallet.position); lost.q.copy(mallet.quaternion); } for (const m of reins) m.visible = false;
    Gait3D.legs(her, dt, 0); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); let lay = 0; const MID = 0.52;   // MID: his middle, around which he turns
    if (t < FLY) { const k = t / FLY; her.g.position.lerpVectors(from, land, k); her.g.position.y = from.y * (1 - k) + 1.9 * k * (1 - k) + low * k; lay = k * 1.75; }
    else if (t < LIE) { her.g.position.copy(land); her.g.position.y = low + 0.10 * Math.abs(Math.sin((t - FLY) * 9)) * Math.exp(-(t - FLY) * 7); lay = 1.75; }
    else { const k = ease(LIE, STAND, t); her.g.position.copy(land); her.g.position.y = low * (1 - k) + MID * k; lay = 1.75 + 0.25 * k; }
    /* lay: 0 upright, 1 head first, 1.75 on his back (he has gone all the way around), 2 standing */
    const turn = lay * Math.PI; body.rotation.x = turn; body.position.set(0, -MID * Math.cos(turn), -MID * Math.sin(turn)); if (t < LIE) her.g.position.y += t < FLY ? 0 : 0; her.g.updateMatrixWorld(true);
    if (t < LIE + 0.3) { const k = ease(0, 0.15, t) * (1 - ease(LIE, LIE + 0.3, t)), w = t < FLY ? Math.sin(t * 26) * 0.12 : Math.sin(t * 5) * 0.02; for (const side of ['L', 'R']) { const m = side === 'L' ? 1 : -1, a = her.gait.arms[side], sh = at(a[0]), q = her.body.getWorldQuaternion(new THREE.Quaternion()), goal = sh.clone().add(V3(m * 0.30, 0.10 + m * w, 0.10).applyQuaternion(q)); Gait3D.grip(a, at(a[2]).lerp(goal, k), V3(m, -0.3, -0.4).applyQuaternion(q)); } }
    if (t > HOP) { const k = ease(HOP, LESSONS.pre.fall, t), a = land.clone().setY(0), hip = 0.56; her.g.position.lerpVectors(a, seat.clone().setY(seat.y - hip), k); her.g.position.y += 0.45 * Math.sin(Math.PI * k); body.rotation.x = 0; body.position.set(0, 0, 0); her.g.updateMatrixWorld(true); }
    /* The mallet flies off, turning, lies beside him, and comes back into his hand as he gets up. */
    her.g.updateMatrixWorld(true); const bed = land.clone().addScaledVector(O, -0.42 * Math.sign(fallTo)).setY(0.11), air = cl(t / (FLY + 0.1)), back = ease(LIE + 0.15, STAND, t), fist = at(her.gait.arms.R[2]), up1 = V3().addScaledVector(F, 0.35).addScaledVector(UP, 0.9).normalize();
    flat.setFromUnitVectors(UP, V3().addScaledVector(F, 0.8).addScaledVector(O, 0.6)); mallet.position.lerpVectors(lost.p, bed, air); mallet.position.y += 1.6 * air * (1 - air); mallet.quaternion.copy(lost.q).slerp(flat, air).premultiply(spin.setFromAxisAngle(O, -2 * Math.PI * air)); if (back > 0) { mallet.position.lerp(fist.addScaledVector(up1, -0.05), back); mallet.quaternion.slerp(spin.setFromUnitVectors(UP, up1), back); }
    if (!spun && t >= FLY) { spun = 1; kit.dust(land.x, land.z, 14, 'mud'); kit.sound('thud'); }
  }

  /* --- Obstacles ; the stakes are in js3d/stakes3d.js --- */
  function ways(L, t) {
    for (const [kind, list] of things) { const mine = L ? L.things.filter((q) => q.kind === kind) : []; list.forEach((o, i) => { const q = mine[i]; o.visible = !!q; if (!q) return; const scared = kind === 'mouton' ? q.hit ? 1 : ease(1.6, 0.4, 0) * 0 + cl(1 - (q.x - L.x) / 2.2) : 0; o.position.set(start[0] + q.y * WIDE, kind === 'mouton' ? 0.10 * Math.abs(Math.sin(t * 9)) * scared : 0, start[1] - q.x); o.rotation.y = kind === 'mouton' ? 0.5 + 0.25 * Math.sin(t * 0.8) : q.x * 3; }); }
  }

  /* --- Every image. L: the lesson, or null ; on: the ride is being played ; her: the Raider. Gives true when he is in the saddle: the page does not pose him --- */
  function draw(dt, t, L, on, her) {
    if (!horse) return false; ways(L, t); punch = Math.max(0, punch - dt * 4); mallet.visible = false; for (const m of reins) m.visible = false;
    if (!L) { Stakes3D.draw(L, dt, false); if (up) { rest(); her.body.rotation.set(0, 0, 0); her.body.position.set(0, 0, 0); her.g.position.set(start[0] - 0.85, 0, start[1] + 0.1); if (her.path.length) kit.walk(her, her.path[her.path.length - 1]); } paces(dt, 0, false); return false; }
    if (L.done) { last = Math.max(0, last - dt * 3.6); over += last * dt; } else { last = L.v; over = 0; }   // the last run is over: he slows down and stops
    const K = LESSONS.pre, down = L.down > 0, x = start[0] + L.R.y * WIDE, v = L.done ? last : L.on && !down ? L.v : 0, side = (x - lastX) / Math.max(dt, 1e-3); lastX = x; if (down && !wasDown) { horse.clip.Balk && horse.clip.Balk.reset().play(); spun = 0; fallTo = L.away > L.R.y ? 0.35 : -0.35; } wasDown = down; if (L.blow.n === 0) { given = 0; } else if (L.blow.n !== given) { given = L.blow.n; blow = { side: L.blow.side }; if (up >= 1 && !down) strike(L, v); } Stakes3D.draw(L, dt, !W || W.t > W.T + 0.05);
    horse.g.position.set(x, 0, start[1] - L.x - over); slope += ((down || L.done ? 0 : L.h) - slope) * Math.min(1, dt * (down || L.done ? 9 : 40)); horse.g.rotation.set(pull * 0.05, Math.PI - slope, slope * 0.24 * cl(v / 2) + (blow ? blow.side : 0) * 0.035 * punch, 'YXZ'); const since = K.fall - L.down; paces(dt, down || v < 0.3 ? Math.max(v, Math.abs(side)) : v, down && since < 1.2); if (!down) steer(dt, L.done ? 0 : L.look * 0.75, v); else pace = 0; if (pull > 0.55 && v > 1 && !down) kit.dust(x, start[1] - L.x - 0.5, 1, 'dust');
    if (v > 0.5) { hoof += dt * v; if (hoof > 0.9) { hoof = 0; kit.dust(x, start[1] - L.x - 0.1, v > 3 ? 3 : 1, 'dust'); kit.sound('hoof', v); } }
    const next = L.posts.find((p) => !p.down && !p.gone), near = next && v > 0.3 ? cl(1 - ((next.x - L.x) / Math.max(0.5, v) - 0.25) / 0.7) : 0; ready += ((!W || W.t > W.T + 0.35 ? near : 0) - ready) * Math.min(1, dt * (W ? 12 : 8)); if (next && near > 0.05 && !W) blow = { side: next.y > L.R.y ? 1 : -1 };
    if (down) { up = 1; W = null; pose = REST.slice(); tumble(her, dt, since); return true; } her.body.rotation.set(0, 0, 0); her.body.position.set(0, 0, 0);
    if (up < 1) {   // he gets on: he runs to the horse, then jumps
      if (her.path.length) return false; if (up === 0) from.copy(her.g.position); up = Math.min(1, up + dt / 0.55); Gait3D.legs(her, dt, 0); const seat = at(horse.bones.Seat), k = ease(0, 1, up); her.g.position.lerpVectors(from, seat.clone().setY(seat.y - 0.56), k); her.g.position.y += 0.4 * Math.sin(Math.PI * k); her.g.rotation.y += Gait3D.angle(Math.PI - her.g.rotation.y) * Math.min(1, dt * 10); her.g.updateMatrixWorld(true); return true;
    }
    saddle(her, dt, L, v); return true;
  }
  const mark = (L) => { const p = L && L.posts.find((q) => !q.down && !q.gone); return p ? { at: [start[0] + p.y * WIDE, 0.95, start[1] - p.x], now: L.on && !L.down && (p.x - L.x) / Math.max(0.5, L.v) < LESSONS.pre.early && Math.abs(p.y - L.R.y) <= LESSONS.pre.reach && L.v >= LESSONS.pre.runs[L.r].min } : null; };
  return { build: build, rest: rest, draw: draw, mark: mark, mounted: () => up >= 1, over: () => over, hits: () => ({ n: hits, force: punch }), WIDE: WIDE, horse: () => horse };
})();
