/* =====================================================================
 * Myths Fight 3D — trainee3d.js
 * The trainee of the quests of Olympus (docs/12 « Cas du stagiaire », docs/20): a hoplite of rank 1, whose body is posed here instead of playing clips: tiptoe, false military march, search, panicked throw…
 * A pose is a set of numbers, so that two of them can be mixed ; the limbs then reach for their hands and feet (two bones each).
 * Space of the model: he looks along +z, his left is +x, his hips are at 0, the ground at -0.94. Hands: from the middle of his chest, turned with it. Feet: where the ball stands, and how high the heel is (radians).
 * Rules: LESSON_RULES.ronde (js/lessons-olympe.js). Screens: js3d/ronde3d.js, js3d/delphes3d.js.
 * ===================================================================== */
const Trainee3D = (function () {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), PI = Math.PI, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), BALL = -0.93, GROUND = 0.94, sin = Math.sin, cos = Math.cos;
  const SPEAR = V(-0.05, 0.25, 0.967).normalize(), BACK = V(0.03, -0.02, -0.25);
  const mix = (a, b, k) => { if (typeof a === 'number') return a + (b - a) * k; if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * k); const o = {}; for (const n in a) o[n] = mix(a[n], b[n], k); return o; };
  const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* --- Poses. t: s ; p: cycles of his steps ; k: 0 to 1, how far in a gesture --- */
  /* hip: moved by ; tilt, lean, side, twist: pelvis forward, back forward, back to his left, chest to his left ; head: down, to his left, on his left shoulder ; l, r: feet [x, y, z, heel] ; hl, hr: hands ; el, er: where the elbows point ; fl, fr: fists ; grip: the spear is in his hand (1) or on his back (0) ; spear: where it points */
  const base = (o) => Object.assign({ hip: [0, 0, 0], tilt: 0, lean: 0, side: 0, twist: 0, head: [0, 0, 0], l: [0.19, 0, 0.06, 0], r: [-0.19, 0, 0.02, 0], hl: [0.36, -0.36, 0.06], hr: [-0.36, -0.36, 0.06], el: [0.6, -0.3, -1], er: [-0.6, -0.3, -1], fl: 0.35, fr: 0.9, grip: 1, spear: [0, 1, 0] }, o);
  /* One foot. duty: share of the cycle spent on the ground ; far: half of the way it covers there ; up: how high it goes ; heel: on the ground, in the air. */
  function foot(p, x, duty, far, up, heel, air) { p -= Math.floor(p); if (p < duty) return [x, 0, far - 2 * far * p / duty, heel]; const u = (p - duty) / (1 - duty), s = sin(PI * u); return [x, up * s, -far + 2 * far * (u - sin(2 * PI * u) / (2 * PI) * 0.6), heel + (air - heel) * s]; }
  const POSE = {
    /* On guard, but not made for it: he sways, sinks, and pulls himself up again. */
    stand: (t) => { const b = sin(t * 1.9), s = sin(t * 0.7), sink = ease(0.3, 0.9, (t * 0.13) % 1) * (1 - ease(0.93, 0.97, (t * 0.13) % 1)); return base({ hip: [0.025 * s, -0.02 - 0.05 * sink, 0], lean: 0.02 + 0.10 * sink, side: 0.03 * s, head: [0.22 * sink - 0.02, 0.35 * sin(t * 0.45), 0.10 * sink], hl: [0.33, -0.37 + 0.01 * b, 0.05], hr: [-0.40, -0.02, 0.22], er: [-0.7, -1, -0.3], spear: [-0.03, 1, 0.05 + 0.05 * s] }); },
    /* The round: chest out, chin up, a leg as stiff as a stick, and the arm on the same side as the leg. */
    march: (t, p) => {
      const f = (q, x) => { q -= Math.floor(q); if (q < 0.56) return [x, 0, 0.24 - 0.52 * q / 0.56, q > 0.44 ? (q - 0.44) * 5 : 0]; const u = (q - 0.56) / 0.44, up = ease(0.05, 0.55, u), down = ease(0.62, 1, u); return [x, 0.44 * up * (1 - down), -0.28 + 0.90 * up - 0.38 * down, 0.6 * (1 - up) - 0.75 * up * (1 - down)]; };
      const w = sin(2 * PI * (p - 0.80)), bob = Math.abs(sin(2 * PI * p)); return base({ hip: [0.03 * w, 0.005 + 0.025 * bob, 0], tilt: -0.04, lean: -0.13, twist: 0.10 * w, head: [-0.16, 0.06 * w, 0], l: f(p, 0.13), r: f(p + 0.5, -0.13), hl: [0.33, -0.33 + 0.24 * Math.abs(w), 0.02 - 0.36 * w], el: [0.5, -0.2, -1], fl: 0.95, hr: [-0.20, -0.06, 0.24], er: [-0.6, -1, -0.2], spear: [0.02, 0.86, -0.5] });
    },
    /* He runs: late, as usual. */
    run: (t, p) => { const w = sin(2 * PI * (p - 0.02)), c = Math.cos(2 * PI * p); return base({ hip: [0, -0.07 - 0.035 * Math.cos(4 * PI * (p - 0.18)), 0], tilt: 0.10, lean: 0.16, twist: -0.14 * c, head: [-0.2, 0.05 * w, 0], l: foot(p, 0.09, 0.36, 0.41, 0.36, 0.12, 1.1), r: foot(p + 0.5, -0.09, 0.36, 0.41, 0.36, 0.12, 1.1), hl: [0.27, -0.10 - 0.06 * c, 0.16 - 0.24 * c], el: [0.5, -0.5, -1], fl: 0.8, hr: [-0.27, -0.10 + 0.06 * c, 0.16 + 0.20 * c], er: [-0.6, -0.5, -1], spear: [-0.05, 0.45, 0.9] }); },
    /* In a hurry, on tiptoe: knees high, back bent, one hand held out like a cat's paw. */
    sneak: (t, p) => { const w = sin(2 * PI * p), peek = ease(0.55, 0.7, (t * 0.55) % 1) * (1 - ease(0.9, 1, (t * 0.55) % 1)); return base({ hip: [0, -0.07 + 0.045 * sin(4 * PI * p + 0.6), 0], tilt: 0.22, lean: 0.38, twist: 0.12 * w, head: [-0.52, 0.9 * peek, 0.1 * w], l: foot(p, 0.10, 0.34, 0.25, 0.36, 0.95, 1.05), r: foot(p + 0.5, -0.10, 0.34, 0.25, 0.36, 0.95, 1.05), hl: [0.17, -0.02 + 0.07 * w, 0.33], el: [1, -0.6, -0.5], fl: 0.5, hr: [-0.30, -0.24 - 0.05 * w, 0.14], er: [-0.8, 0, -1], spear: [0.12, 0.06, 1] }); },
    /* As fast as he can, both arms stretched towards the spear he should never have left. */
    dash: (t, p) => { const w = sin(2 * PI * p); return base({ hip: [0, -0.02 + 0.10 * Math.abs(sin(2 * PI * p)), 0], tilt: 0.26, lean: 0.30, side: 0.08 * w, twist: 0.14 * w, head: [-0.50, 0, 0.1 * w], l: foot(p, 0.11, 0.26, 0.34, 0.44, 0.5, 1.25), r: foot(p + 0.5, -0.11, 0.26, 0.34, 0.44, 0.5, 1.25), hl: [0.20, 0.10 + 0.10 * w, 0.42], hr: [-0.20, 0.10 - 0.10 * w, 0.42], el: [1, -0.5, -0.3], er: [-1, -0.5, -0.3], fl: 0, fr: 0, grip: 0 }); },
    /* The same, with a treasure in his arms: he leans back under it, and looks over it. */
    carry: (t, p) => { const w = sin(2 * PI * p); return base({ hip: [0, -0.05 + 0.045 * sin(4 * PI * p + 0.6), 0], tilt: 0.02, lean: 0.02, side: 0.07 * w, twist: 0.05 * w, head: [-0.10, 0.45 * sin(t * 2.1), 0.05 * w], l: foot(p, 0.10, 0.34, 0.24, 0.30, 0.95, 1.05), r: foot(p + 0.5, -0.10, 0.34, 0.24, 0.30, 0.95, 1.05), hl: [0.17, -0.12, 0.31], hr: [-0.17, -0.12, 0.31], el: [1, -0.7, -0.3], er: [-1, -0.7, -0.3], fl: 0.4, fr: 0.4, grip: 0 }); },
    hold: (t) => { const p = POSE.carry(t, 0.17); p.l = [0.14, 0, 0.06, 0.5]; p.r = [-0.14, 0, -0.02, 0.5]; p.hip = [0, -0.02, 0]; p.side = 0; p.head = [0, 0.8 * sin(t * 2.6), 0]; return p; },
    /* Head down behind something, the rest left outside. */
    search: (t) => { const w = sin(t * 13), s = sin(t * 5); return base({ hip: [0.04 * s, -0.10, -0.16], tilt: 0.75, lean: 0.62, side: 0.05 * s, head: [0.15, 0.35 * s, 0], l: [0.20, 0, 0.10, 0.25], r: [-0.18, 0, -0.10, 0.6], hl: [0.16, -0.16 + 0.08 * w, 0.36], hr: [-0.16, -0.16 - 0.08 * w, 0.36], el: [1, 0.2, 0], er: [-1, 0.2, 0], fl: 0.5, fr: 0.5, grip: 0 }); },
    /* Fright: a jump, arms and legs apart. */
    scare: (t, p, k) => { const u = sin(PI * Math.min(1, k * 1.15)); return base({ hip: [0, 0.24 * u, 0], lean: -0.20, head: [-0.25, 0, 0], l: [0.19 + 0.12 * u, 0.30 * u, 0.03, 0.8 * u], r: [-0.19 - 0.12 * u, 0.30 * u, 0.03, 0.8 * u], hl: [0.40, 0.18 * u, 0.12], hr: [-0.40, 0.18 * u, 0.12], el: [0.5, -1, -0.3], er: [-0.5, -1, -0.3], fl: 0, fr: 0.2, grip: 0 }); },
    /* The throw: he winds up, the piece goes, and he nearly goes with it. */
    toss: (t, p, k) => { const a = ease(0, 0.32, k), b = ease(0.32, 0.5, k), c = ease(0.72, 1, k), g = b * (1 - c); return base({ hip: [0, -0.10 * a + 0.12 * b, -0.10 * a * (1 - b) + 0.12 * g], tilt: -0.10 * a + 0.34 * b - 0.2 * c, lean: -0.34 * a + 0.75 * b - 0.35 * c, head: [-0.2 * a - 0.35 * b + 0.4 * c, 0, 0], l: [0.17, 0, 0.18, 0.5 * g], r: [-0.17, 0.42 * g, -0.14 - 0.32 * g, 0.3 + 0.9 * g], hl: [0.15, -0.12 + 0.50 * a - 0.05 * b - 0.3 * c, 0.31 - 0.40 * a + 0.52 * b - 0.2 * c], hr: [-0.15, -0.12 + 0.50 * a - 0.05 * b - 0.3 * c, 0.31 - 0.40 * a + 0.52 * b - 0.2 * c], el: [1, 0, -0.2], er: [-1, 0, -0.2], fl: 0.3 * (1 - b), fr: 0.3 * (1 - b), grip: 0 }); },
    /* He uses his spear as a club, with both hands and all his heart. */
    strike: (t, p, k) => { const a = ease(0, 0.3, k), b = ease(0.3, 0.46, k), c = ease(0.62, 1, k), g = b * (1 - c), u = a * (1 - b); return base({ hip: [0, 0.03 * u - 0.09 * g, -0.06 * u + 0.10 * g], tilt: 0.12 * g, lean: 0.02 - 0.22 * u + 0.48 * g, twist: -0.25 * u + 0.12 * g, head: [-0.1 * u - 0.30 * g, 0, 0], l: [0.18, 0, 0.17, 0], r: [-0.18, 0, -0.14, 0.4 * g], hr: [-0.40 + 0.30 * (u + g), -0.02 + 0.52 * u - 0.10 * g, 0.22 + 0.04 * u + 0.24 * g], hl: [0.33 - 0.30 * (u + g), -0.37 + 0.98 * u + 0.30 * g, 0.05 + 0.08 * u + 0.30 * g], el: [1, -0.3, -0.3], er: [-1, -0.6, -0.3], fl: 0.9, spear: [-0.05, 1 - 0.3 * u - 0.75 * g, 0.05 - 0.95 * u + 1.1 * g] }); },
    /* He pours, tongue out: a jug in both hands, tipped forward. */
    pour: (t, p, k) => { const w = sin(t * 23) * 0.006; return base({ hip: [0.01 * sin(t * 1.3), -0.03 - 0.03 * k, -0.02], tilt: 0.04, lean: 0.10 + 0.20 * k, side: 0.04 * sin(t * 0.9), head: [0.24 + 0.10 * k, 0.05 * sin(t * 1.1), 0.12], l: [0.19, 0, 0.09, 0], r: [-0.19, 0, -0.05, 0.15], hl: [0.11, -0.08 + 0.10 * k + w, 0.36], hr: [-0.11, -0.03 + 0.14 * k - w, 0.35], el: [1, -0.5, -0.2], er: [-1, -0.5, -0.2], fl: 0.6, fr: 0.6, grip: 0 }); },
    /* Struck by a small bolt: as stiff as a plank, and trembling. */
    stun: (t) => { const w = sin(t * 47) * 0.02, v = sin(t * 39) * 0.03; return base({ hip: [w, 0.02, 0], lean: -0.06 + v, head: [-0.12, v, w], l: [0.24, 0, 0.04, 0.2], r: [-0.24, 0, 0.04, 0.2], hl: [0.44, 0.06 + v, 0.04], hr: [-0.44, 0.06 - v, 0.04], el: [0.2, -1, -0.2], er: [-0.2, -1, -0.2], fl: 0, fr: 0.9, spear: [-0.35, 0.95, 0.1] }); },
    /* The piece is home: he hops, spear in the air. */
    cheer: (t) => { const u = Math.abs(sin(t * 6)); return base({ hip: [0, 0.16 * u, 0], lean: -0.10, side: 0.10 * sin(t * 6), head: [-0.25, 0, 0], l: [0.18, 0.18 * u, 0.05, 0.7 * u], r: [-0.18, 0.18 * u, 0.02, 0.7 * u], hl: [0.27, 0.42, 0.08], hr: [-0.30, 0.38, 0.08], el: [1, -0.2, 0], er: [-1, -0.2, 0], fl: 0.9, spear: [-0.1, 1, 0.12 * sin(t * 6)] }); },
  };
  /* How far one cycle of steps takes him, in units of the model: what covers ground must count its steps with it, or his feet slide. */
  const STEP = { march: 0.52 / 0.56, run: 0.82 / 0.36, sneak: 0.50 / 0.34, carry: 0.48 / 0.34 };
  const LONG = { strike: 0.05, pour: 0.25, stand: 0.16, march: 0.14, toss: 0.05, scare: 0.04, stun: 0.04, search: 0.12 };   // s to slip into a pose

  /* --- The body --- */
  function limbs(root) {
    const B = {}, P = {}, UP = {}, list = []; root.traverse((o) => { const n = /^mixamorig:?(.+)$/.exec(o.name); if (o.isBone && n && !B[n[1]]) { B[n[1]] = o; list.push(n[1]); } });
    for (const n of list) { const u = B[n].parent, m = u && /^mixamorig:?(.+)$/.exec(u.name); UP[n] = m && B[m[1]] ? m[1] : ''; P[n] = B[n].position.clone(); B[n].userData.rest = B[n].position.clone(); if (UP[n]) P[n].add(P[UP[n]]); }
    const b = { B: B, P: P, UP: UP, W: {}, at: {}, name: '', now: null, old: null, k: 1, t: 0 }; for (const n of list) { b.W[n] = Q(); b.at[n] = V(); }
    b.across = {}; for (const s of ['Left', 'Right']) b.across[s] = P[s + 'HandIndex1'].clone().sub(P[s + 'HandPinky1']).normalize(); return b;
  }
  const e = new THREE.Euler(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), turn = (x, y, z) => Q().setFromEuler(e.set(x, y, z, 'YXZ'));
  /* The turn that brings one pair (direction, axis beside it) on another. */
  function frame(m, d, n) { a1.copy(d).normalize(); a2.copy(n).addScaledVector(a1, -n.dot(a1)).normalize(); a3.crossVectors(a1, a2); return m.makeBasis(a1, a2, a3); }
  function onto(d0, n0, d1, n1) { frame(m1, d0, n0); frame(m2, d1, n1); return Q().setFromRotationMatrix(m2.multiply(m1.transpose())); }
  function limb(b, A, M, E, end, pole) {
    const { P, W, at } = b, from = at[A], u0 = P[M].clone().sub(P[A]), v0 = P[E].clone().sub(P[M]), l1 = u0.length(), l2 = v0.length(), t = end.clone().sub(from), d = Math.max(0.06, Math.min(t.length(), (l1 + l2) * 0.998)); t.normalize();
    const w = pole.clone().addScaledVector(t, -pole.dot(t)).normalize(), c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), mid = from.clone().addScaledVector(t, l1 * c).addScaledVector(w, l1 * Math.sqrt(1 - c * c)), tip = from.clone().addScaledVector(t, d), n = V().crossVectors(t, w);
    const t0 = P[E].clone().sub(P[A]).normalize(), n0 = /Leg/.test(A) ? V(-1, 0, 0) : V().crossVectors(t0, u0.clone().addScaledVector(t0, -u0.dot(t0)).normalize());
    W[A].copy(onto(u0, n0, mid.clone().sub(from), n)); W[M].copy(onto(v0, n0, tip.clone().sub(mid), n)); at[M].copy(mid); at[E].copy(tip);
  }
  function set(b, p) {
    const { B, P, UP, W, at } = b, place = (n) => at[n].copy(P[n]).sub(P[UP[n]]).applyQuaternion(W[UP[n]]).add(at[UP[n]]);
    at.Hips.copy(P.Hips).add(a3.set(...p.hip)); W.Hips.copy(turn(p.tilt, 0, 0));
    [['Spine', 0.3], ['Spine1', 0.65], ['Spine2', 1]].forEach(([n, k]) => { place(n); W[n].copy(turn(p.tilt + p.lean * k, p.twist * k, -p.side * k)); }); place('Neck'); W.Neck.copy(turn((p.tilt + p.lean) * 0.7 + p.head[0] * 0.4, p.twist + p.head[1] * 0.4, -p.side)); place('Head'); W.Head.copy(turn((p.tilt + p.lean) * 0.4 + p.head[0], p.twist * 0.6 + p.head[1], -p.head[2]));
    for (const [s, k, f, h, el, fist] of [['Left', 1, p.l, p.hl, p.el, p.fl], ['Right', -1, p.r, p.hr, p.er, p.fr]]) {
      place(s + 'UpLeg'); const F = turn(f[3], k * 0.14, 0), ball = P[s + 'ToeBase'].clone().sub(P[s + 'Foot']).applyQuaternion(F), ankle = V(f[0], BALL + f[1], f[2]).sub(ball); limb(b, s + 'UpLeg', s + 'Leg', s + 'Foot', ankle, V(k * 0.18, 0.1, 1)); W[s + 'Foot'].copy(F); W[s + 'ToeBase'].copy(turn(Math.min(f[3], f[1] > 0.02 ? f[3] : 0), k * 0.14, 0));
      place(s + 'Shoulder'); W[s + 'Shoulder'].copy(W.Spine2); place(s + 'Arm'); const hand = V(...h).applyQuaternion(W.Spine2).add(at.Spine2); limb(b, s + 'Arm', s + 'ForeArm', s + 'Hand', hand, V(...el).applyQuaternion(W.Spine2)); W[s + 'Hand'].copy(W[s + 'ForeArm']);
      for (const [n, part, of] of [['Elbow', 'ForeArm', 'Arm'], ['Knee', 'Leg', 'UpLeg'], ['Hem', 'UpLeg', 'Hips']]) if (B[s + n]) W[s + n].copy(W[of === 'Hips' ? of : s + of]).slerp(W[s + part], n === 'Hem' ? 0.55 : 0.5);
      for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i <= 3; i++) { const o = B[s + 'Hand' + f + i]; if (o) o.quaternion.setFromAxisAngle(b.across[s], -k * [0.95, 1.25, 0.95][i - 1] * (f === 'Thumb' ? -0.1 : fist)); }
    }
    // what he bears: the shield always on his back, the spear in his fist or across it
    const back = (v) => v.clone().applyQuaternion(W.Spine2).add(at.Spine2); at.Shield.copy(back(BACK)); W.Shield.copy(W.Spine2).multiply(turn(-PI / 2 - 0.12, 0, 0));
    const grip = P.Spear.clone().sub(P.RightHand).applyQuaternion(W.RightHand).add(at.RightHand), g = p.grip * p.grip * (3 - 2 * p.grip); at.Spear.copy(back(V(-0.02, -0.05, -0.36))).lerp(grip, g); W.Spear.setFromUnitVectors(SPEAR, V(0.62, 0.78, 0).applyQuaternion(W.Spine2)).slerp(Q().setFromUnitVectors(SPEAR, V(...p.spear).normalize()), g);
    for (const n in W) { if (/Hand[A-Z]|End$|_end$/.test(n)) continue; const u = UP[n]; B[n].quaternion.copy(W[n]); if (u) B[n].quaternion.premultiply(Q().copy(W[u]).invert()); if (n === 'Hips') B[n].position.copy(at[n]); else if (n === 'Spear' || n === 'Shield') B[n].position.copy(at[n]).sub(at[u]).applyQuaternion(Q().copy(W[u]).invert()); }
  }
  /* Shows him in this pose. dt: s ; o: { p: cycles of his steps, k: how far in a gesture }. He slips from the last pose into the new one. */
  function pose(b, name, dt, o) {
    o = o || {}; b.t += dt; const now = POSE[name](b.t, o.p || 0, o.k || 0, o); if (name !== b.name) { b.old = b.now; b.name = name; b.k = b.old ? 0 : 1; } if (b.k < 1) b.k = Math.min(1, b.k + dt / (LONG[name] || 0.12)); b.now = b.k < 1 ? mix(b.old, now, ease(0, 1, b.k)) : now; set(b, b.now);
  }
  /* The middle of his two hands, in the world: what he carries is there. */
  function hands(b, out) { return out.copy(b.at.LeftHand).add(b.at.RightHand).multiplyScalar(0.5); }
  /* His spear on its own, to stand in the ground: cut out of him, its butt at 0, its point up. bone: what bears it on him ; size: how long. */
  function spear(body, b) {
    const up = Q().setFromUnitVectors(SPEAR, Y), g = new THREE.Group(), v = V(), m3 = new THREE.Matrix3(); let lo = Infinity, hi = -Infinity; const cut = [];
    body.traverse((m) => {
      if (!m.isSkinnedMesh) return; const G = m.geometry, n = m.skeleton.bones.indexOf(b.B.Spear), I = G.attributes.skinIndex, W = G.attributes.skinWeight, of = (i) => { let k = 0; for (const c of ['X', 'Y', 'Z', 'W']) if (I['get' + c](i) === n) k += W['get' + c](i); return k > 0.5; }; if (n < 0) return;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(up).multiply(m.skeleton.boneInverses[n]).multiply(m.bindMatrix), ix = G.index, N = ix ? ix.count : G.attributes.position.count, keep = []; for (let i = 0; i < N; i += 3) { const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); if (t.every(of)) keep.push(...t); } if (!keep.length) return;
      const P = [], O = [], C = G.attributes.color, K = [], U = G.attributes.uv, T = []; m3.getNormalMatrix(turn); for (const i of keep) { v.fromBufferAttribute(G.attributes.position, i).applyMatrix4(turn); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); P.push(v.x, v.y, v.z); v.fromBufferAttribute(G.attributes.normal, i).applyMatrix3(m3).normalize(); O.push(v.x, v.y, v.z); if (C) K.push(C.getX(i), C.getY(i), C.getZ(i)); if (U) T.push(U.getX(i), U.getY(i)); }
      const o = new THREE.BufferGeometry(), put = (k, l, s) => { if (l.length) o.setAttribute(k, new THREE.Float32BufferAttribute(l, s)); }; put('position', P, 3); put('normal', O, 3); put('color', K, 3); put('uv', T, 2); cut.push([o, m.material]);
    });
    for (const [o, mat] of cut) { o.translate(0, -lo, 0); const M = mat.clone(); M.skinning = false; if (M.emissive) M.emissive = M.emissive.clone(); const m = new THREE.Mesh(o, M); m.castShadow = true; m.frustumCulled = false; g.add(m); }
    return { g: g, bone: b.B.Spear, lo: lo, size: hi - lo, unup: up.clone().invert() };
  }
  return { limbs: limbs, spear: spear, SPEAR: SPEAR, pose: pose, hands: hands, STEP: STEP, GROUND: GROUND, POSE: POSE };
})();
