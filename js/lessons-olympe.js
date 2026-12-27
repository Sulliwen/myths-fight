/* =====================================================================
 * Myths Fight — lessons-olympe.js
 * The lessons of Delphi (docs/20), with the same shape as those of Heliopolis (js/lessons.js): « L'Égide d'Athéna », against Zeus.
 * Numbers: LESSONS (js/data.js). Screen, words and place: js3d/delphes3d.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE WATCH. Storm clouds over the crest. In one of them a light grows and never goes back: the bolt will fall from there. In the others it flickers and dies. The player points at the right one before it falls.
     to: that cloud ; t, all: s since the round began, s before the bolt ; plan: the flickers, { i, at, long, top } ; rest: s of darkness left between two rounds ; hit: where the last bolt fell. */
  guetter: {
    start(L, K, rng) { Object.assign(L, { rng: rng, good: 0, hit: -1, to: -1 }); this.ask(L, K); },
    ask(L, K) {
      const r = (l) => l[0] + L.rng() * (l[1] - l[0]), R = K.rounds[Math.min(L.good, K.rounds.length - 1)], last = L.to; do L.to = Math.floor(L.rng() * K.clouds); while (L.to === last);
      const plan = []; for (let n = 0; n < R.decoys; n++) { let i = Math.floor(L.rng() * (K.clouds - 1)); if (i >= L.to) i++; const long = r(K.flick); plan.push({ i: i, at: L.rng() * Math.max(0.1, R.all - long * 0.6), long: long, top: r(K.top) }); }
      Object.assign(L, { t: 0, all: R.all, plan: plan, rest: K.rest, round: (L.round || 0) + 1 });
    },
    /* How bright a cloud is, 0 to 1. */
    glow(L, K, i) { if (L.rest > 0) return 0; let g = i === L.to ? 0.06 + 0.94 * Math.pow(Math.min(1, L.t / L.all), 1.4) : 0; for (const p of L.plan) if (p.i === i && L.t > p.at && L.t < p.at + p.long) g = Math.max(g, p.top * Math.sin(Math.PI * (L.t - p.at) / p.long) ** 2); return g; },
    step(L, K, dt) { if (L.rest > 0) { if ((L.rest -= dt) <= 0) { L.rest = 0; L.hit = -1; } return; } if ((L.t += dt) >= L.all) this.miss(L, K, 'late'); },
    miss(L, K, k) { const to = L.to; L.good = Math.max(0, L.good - 1); this.ask(L, K); L.hit = to; return lessonSay(L, k); },
    act(L, K, what, id) {
      const i = +id; if (what !== 'point' || L.rest > 0 || !(i >= 0 && i < K.clouds)) return ''; if (i !== L.to) return this.miss(L, K, 'wrong');
      const to = L.to; if (++L.good >= K.rounds.length) { L.done = true; L.hit = to; return lessonSay(L, 'good'); } this.ask(L, K); L.hit = to; return lessonSay(L, 'good');
    },
  },
  /* THE LOOM. The player leads the wool across the threads, each of which carries a bead shaped like a drop: on the side its tip points at. A bead passed on the wrong side, and the row is undone.
     x: how far across, 0 to 1, never backwards ; y: -1 to 1 ; tx, ty: where the hand is ; beads: { x, up: 1 to pass above it, -1 below, y0 } ; next: the first one still to pass ; trail: the points of the wool. */
  tisser: {
    start(L, K, rng) { L.rng = rng; L.row = 0; this.again(L, K); },
    again(L, K) { const R = K.rows[L.row], n = R.beads.length; Object.assign(L, { x: 0, y: 0, tx: 0, ty: 0, on: false, next: 0, trail: [[0, 0]], t: L.t || 0, beads: R.beads.split('').map((c, i) => ({ x: (i + 1) / (n + 1), up: c === 'h' ? 1 : -1 })) }); },
    /* Where a bead is now: they swing, slowly, in the last rows. */
    at(L, K, i) { return (K.rows[L.row].swing || 0) * Math.sin(L.t * K.beat + i * 1.7); },
    step(L, K, dt) {
      L.t += dt; if (!L.on) return; const dx = Math.max(0, L.tx - L.x), dy = L.ty - L.y, m = K.speed * dt, d = Math.hypot(dx, dy * K.flat), k = d > m ? m / d : 1; const x = L.x + dx * k, y = L.y + dy * k;
      while (L.next < L.beads.length && x >= L.beads[L.next].x) {
        const b = L.beads[L.next], q = x > L.x ? (b.x - L.x) / (x - L.x) : 1, h = L.y + (y - L.y) * q, o = this.at(L, K, L.next); if ((h - o) * b.up < K.r) { const i = L.next; this.again(L, K); lessonSay(L, 'snag', { up: b.up, i: i }); return; } L.next++;
      }
      L.x = x; L.y = y; const e = L.trail[L.trail.length - 1]; if (Math.hypot(x - e[0], (y - e[1]) * K.flat) > 0.012) L.trail.push([x, y]);
      if (L.x >= 1) { L.trail.push([1, y]); if (++L.row >= K.rows.length) L.done = true; else { this.again(L, K); lessonSay(L, 'row'); } }
    },
    /* The hand: « x,y ». Taken up again where the wool is. */
    act(L, K, what, id) { if (what !== 'lead') return ''; const [x, y] = String(id).split(',').map(Number); if (!Number.isFinite(x) || !Number.isFinite(y)) return ''; L.on = true; L.tx = Math.min(1, x); L.ty = Math.max(-1, Math.min(1, y)); return 'lead'; },
  },
  /* THE REFLECTION, by the law of the challenge (FEAT_RULES.renvoi): light leaves the shield on the other side of where it looks. Angles: degrees from straight up, positive towards the target.
     The player turns it until the sun falls on the tripod, and stays there. from: the sun, now ; way: the target ; lit: 0 behind a cloud, 1 in full light ; held: s already held. */
  reflet: {
    start(L, K, rng) { Object.assign(L, { rng: rng, round: 0, aim: 0, turn: 0, t: 0, held: 0, lit: 1, on: false }); this.sun(L, K); },
    sun(L, K) { const R = K.rounds[L.round]; L.way = R.way; L.from = R.sun + (R.drift || 0) * Math.sin(L.t * K.beat); L.lit = R.cloud ? Math.max(0, Math.min(1, 0.5 + 2.2 * Math.cos(L.t * 2 * Math.PI / R.cloud))) : 1; },
    out: (L) => 2 * L.turn - L.from, good(L, K) { return Math.abs(this.out(L) - L.way) <= K.ok; },
    step(L, K, dt) {
      if (L.on) L.t += dt; this.sun(L, K); L.turn += (L.aim - L.turn) * Math.min(1, K.ease * dt); if (!L.on) return;
      if (this.good(L, K)) { if (L.lit > 0.5) L.held += dt; } else L.held = Math.max(0, L.held - K.lose * dt);
      if (L.held >= K.hold) { L.held = 0; L.t = 0; if (++L.round >= K.rounds.length) { L.round--; L.held = K.hold; L.done = true; } else { this.sun(L, K); lessonSay(L, 'lit'); } }
    },
    act(L, K, what, id) { const a = +id; if (what !== 'lead' || !Number.isFinite(a)) return ''; L.on = true; L.aim = Math.max(-60, Math.min(90, a)); return 'lead'; },
  },
  /* MEDUSA. He walks backwards and looks at her in the shield. The player turns it to keep her in its middle: out of the ring for too long, he would have to look back, and that is the end of him.
     hx, hy: where the hand leads the shield ; gx, gy: where she is ; so gx - hx, gy - hy is where she shows, 1 on the edge of the ring ; d: how far he has come, 0 to 1 ; out: s out of the ring ; near: she is within reach, and letting go strikes. */
  meduse: {
    start(L, K, rng) { Object.assign(L, { rng: rng, d: 0, mark: 0, on: false }); L.wave = [0, 1, 2, 3].map(() => rng() * Math.PI * 2); this.again(L, K); },
    again(L, K) { Object.assign(L, { d: L.mark, on: false, near: false, hx: 0, hy: 0, tx: 0, ty: 0, out: 0, t: 0, gx: 0, gy: 0 }); },
    step(L, K, dt) {
      if (!L.on) return; L.t += dt; const s = K.sway[0] + (K.sway[1] - K.sway[0]) * Math.min(1, L.d), up = Math.min(1, L.t / K.soft), w = L.wave, a = L.t * K.beat;
      L.gx = up * s * (Math.sin(a + w[0]) - Math.sin(w[0]) * (1 - up) + 0.55 * Math.sin(a * 1.9 + w[1])); L.gy = up * s * 0.62 * (Math.sin(a * 0.8 + w[2]) + 0.5 * Math.sin(a * 1.6 + w[3]));
      const k = Math.min(1, K.ease * dt); L.hx += (L.tx - L.hx) * k; L.hy += (L.ty - L.hy) * k; const far = Math.hypot(L.gx - L.hx, L.gy - L.hy);
      if (far > 1) { if ((L.out += dt) >= K.grace) { this.again(L, K); lessonSay(L, 'stone'); return; } } else L.out = Math.max(0, L.out - dt * 2);
      if (!L.near && far <= 1 && (L.d += K.pace * dt) >= 1) { L.d = 1; L.near = true; lessonSay(L, 'near'); } for (const m of K.marks) if (L.d >= m && L.mark < m) { L.mark = m; if (m < 1) lessonSay(L, 'mark'); }
    },
    act(L, K, what, id) {
      if (what === 'strike') { if (!L.near) return ''; if (Math.hypot(L.gx - L.hx, L.gy - L.hy) <= K.blow) { L.done = true; return 'strike'; } return lessonSay(L, 'missed'); }
      const [x, y] = String(id).split(',').map(Number); if (what !== 'lead' || !Number.isFinite(x) || !Number.isFinite(y)) return ''; L.on = true; L.tx = Math.max(-K.reach, Math.min(K.reach, x)); L.ty = Math.max(-K.reach, Math.min(K.reach, y)); return 'lead';
    },
  },
});
