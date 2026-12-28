/* =====================================================================
 * Myths Fight — lessons-olympe.js
 * The lessons of Delphi (docs/20), with the same shape as those of Heliopolis (js/lessons.js): « L'Égide d'Athéna », against Zeus.
 * Numbers: LESSONS (js/data.js). Screens, words and places: js3d/delphes3d.js, js3d/athena3d.js.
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
  /* THE FALSE ROUND. Not a lesson: how the pieces of the Aegis are found, each of which opens one (docs/20 « La fausse ronde »). The player sends the trainee from one hiding place to the next, on tiptoe, while Zeus looks elsewhere.
     Zeus: god 'away' (why: sieste, hera, aigle, feinte), then 'warn', then 'look', for `left` s. Before each look, the player has him throw what he holds ('hide': with his hands full, he throws towards the place, and may miss it) and go back to his round ('round'): both are up to the player. Seen with a piece in his arms, or while one flies, the round is lost at once ; seen on tiptoe, only the third time.
     body: 'round', 'idle', 'sneak', 'search', 'scare', 'stun' ; at: { a, b, u }: on the road from a to b, u from 0 to 1 ; way: the points still to reach ; goal: where he is sent ; hold: the piece in his arms ; items: place -> what is there ; seen: places he knows ; met: pieces he has already held ; toss: { item, to, t, far, from, aim: the place meant, miss } ; caught: what the last look saw ('piece', 'feet', 'air', or nothing) ; got: pieces brought back ; flew: the last one Zeus saw in the air ; eyes: how many times Zeus saw him out of his round ; lost: why the round is lost ('piece', 'air', 'feet'), said as soon as he is struck, `done` once he is over it ; since, calls: s of the present distraction, how many times Hera came (js3d/ronde3d.js). */
  ronde: {
    start(L, K, rng) { Object.assign(L, { rng: rng, t: 0, god: 'look', why: '', left: 1.6, body: 'round', at: { a: 'w', b: 'c', u: 0.5 }, way: [], goal: '', hold: '', toss: null, eyes: 0, stun: 0, wait: 0, last: '', caught: '', lost: '', since: 0, calls: 0 }); this.spread(L, K, []); },
    end(L, K) { L.got = K.pieces.slice(); L.items = {}; L.hold = L.goal = ''; L.toss = null; L.lost = ''; },
    /* Hides what is not home yet. */
    spread(L, K, got) {
      L.got = K.pieces.filter((p) => got.indexOf(p) >= 0); L.items = {}; L.seen = {}; L.met = {}; const far = lessonMix(L.rng, K.far); for (const p of K.pieces) if (L.got.indexOf(p) < 0) L.items[far.pop()] = p;
      const free = lessonMix(L.rng, K.hides.filter((h) => !L.items[h])); for (const j of K.junk) L.items[free.pop()] = j;
    },
    gap(K, a, b) { const p = K.map[a], q = K.map[b]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); },
    next(K, a) { return K.roads.map((r) => r.split(' ')).filter((r) => r.indexOf(a) >= 0).map((r) => (r[0] === a ? r[1] : r[0])); },
    /* From where he is to a place: { d: how far, way: the points to go through }. */
    route(L, K, to) {
      const walk = (a, from) => { if (a === to) return { d: 0, way: [a] }; for (const b of this.next(K, a)) if (b !== from) { const r = walk(b, a); if (r) return { d: r.d + this.gap(K, a, b), way: [a].concat(r.way) }; } return null; };   // the roads have no loop
      const A = L.at, g = this.gap(K, A.a, A.b), l = [[A.a, A.b, A.u * g], [A.b, A.a, (1 - A.u) * g]].map(([e, o, d]) => { const r = walk(e, null); return { d: r.d + d, way: r.way, on: e, off: o }; }); return l[0].d <= l[1].d ? l[0] : l[1];
    },
    spot(L, K) { const p = K.map[L.at.a], q = K.map[L.at.b]; return p.map((v, i) => v + (q[i] - v) * L.at.u); },
    free(L, K) { return K.hides.filter((h) => !L.items[h] && !(L.toss && L.toss.to === h)); },
    /* He only does what the player asks: run to a place, throw what he holds, go back to his round. */
    act(L, K, what, id) {
      if (L.lost) return ''; if (what === 'round') { if (L.body === 'round' || L.body === 'stun' || L.body === 'scare') return ''; L.goal = ''; L.way = []; L.body = 'round'; return L.hold ? lessonSay(L, 'armed') : 'round'; }
      if (what !== 'hide' || id !== 'athena' && K.hides.indexOf(id) < 0) return ''; if (L.hold && id !== 'athena') return this.cast(L, K, id); L.goal = id; if (L.god === 'look' || L.body === 'stun') return lessonSay(L, 'wait'); this.leave(L, K); return 'go';
    },
    /* How likely he is to miss a place, from where he stands: he is clumsy, and worse from afar. */
    odds(L, K, id) { const p = this.spot(L, K), q = K.map[id]; const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return d < 0.8 ? 0 : Math.min(K.miss.most, K.miss.base + K.miss.far * d); },
    cast(L, K, id) {
      if (L.toss || L.god === 'look' || L.body === 'stun') return ''; if (L.seen[id] && L.items[id]) return lessonSay(L, 'full'); const free = this.free(L, K), l = free.filter((h) => h !== id).sort((a, b) => this.gap(K, id, a) - this.gap(K, id, b)).slice(0, K.miss.near), miss = L.rng() < this.odds(L, K, id) || free.indexOf(id) < 0;
      this.fling(L, K, miss ? l[Math.floor(L.rng() * l.length)] : id, false); L.toss.aim = id; L.toss.miss = miss; L.goal = ''; L.way = []; if (L.body !== 'round') L.body = 'idle'; return 'toss';
    },
    leave(L, K) { L.way = this.route(L, K, L.goal).way; L.body = 'sneak'; L.wait = 0; },
    fling(L, K, to, far) { L.toss = { item: L.hold, to: to, t: 0, far: far, from: this.spot(L, K) }; if (far) L.flew = L.hold; L.hold = ''; },
    /* Zeus looks. What does he see? */
    look(L, K) {
      L.caught = L.hold ? 'piece' : L.toss ? 'air' : L.body !== 'round' ? 'feet' : ''; if (!L.caught) return; L.goal = ''; L.way = [];
      if (L.caught === 'piece') { this.land(L); const free = this.free(L, K), far = free.filter((h) => K.far.indexOf(h) >= 0 && this.route(L, K, h).d > 5), l = far.length ? far : free; this.fling(L, K, l[Math.floor(L.rng() * l.length)], true); this.lose(L, K); lessonSay(L, 'caught'); return; }
      if (L.caught === 'air') { L.flew = L.toss.item; this.lose(L, K); lessonSay(L, 'air'); return; }
      if (++L.eyes >= K.eyes) { this.lose(L, K); lessonSay(L, 'bolt'); return; } lessonSay(L, 'feet', { again: L.eyes }); L.body = 'scare'; L.stun = K.scare;
    },
    land(L) { const T = L.toss; if (T) { L.items[T.to] = T.item; L.seen[T.to] = true; L.toss = null; } return T; },
    /* Struck by a small bolt: this round is over. */
    lose(L, K) { L.lost = L.caught; L.eyes = K.eyes; L.body = 'stun'; L.stun = K.stun; },
    step(L, K, dt) {
      const r = (l) => l[0] + L.rng() * (l[1] - l[0]); L.t += dt;
      if (L.toss && (L.toss.t += dt) >= K.toss) { const T = this.land(L); if (T.aim && L.god !== 'look') lessonSay(L, T.miss ? 'missed' : 'landed', { piece: T.item }); }
      if (L.stun > 0 && (L.stun -= dt) <= 0) { if (L.lost) { L.done = true; L.body = 'idle'; if (L.lost === 'piece') lessonSay(L, 'thrown', { piece: L.flew }); return; } L.body = 'round'; }
      if (L.lost) return;
      L.left -= dt;
      if (L.left <= 0) {
        if (L.god === 'away') { L.god = 'warn'; L.left = L.why === 'feinte' ? K.feint.warn : K.warn; lessonSay(L, 'warn', { hold: !!L.hold, round: L.body === 'round' }); }
        else if (L.god === 'warn') { L.god = 'look'; L.left = r(K.look); this.look(L, K); }
        else {
          L.god = 'away'; const feint = L.got.length > 0 && L.why !== 'feinte' && L.rng() < K.feint.odds, l = Object.keys(K.away).filter((w) => w !== L.last); L.why = feint ? 'feinte' : l[Math.floor(L.rng() * l.length)]; if (!feint) L.last = L.why;
          L.left = feint ? K.feint.away : r(K.away[L.why]); lessonSay(L, 'go', { why: L.why }); if (L.goal && L.body === 'round') this.leave(L, K);
        }
      }
      if (L.body === 'search' && (L.wait -= dt) <= 0) this.find(L, K, L.at.u ? L.at.b : L.at.a);
      else if (L.body === 'sneak') this.move(L, K, (L.hold ? K.load : K.speed) * dt);
    },
    move(L, K, d) {
      while (L.way.length) {
        const to = L.way[0], A = L.at; if (A.a !== to && A.b !== to) { const here = A.u ? A.b : A.a; L.at = { a: here, b: to, u: 0 }; continue; }   // he stands on a point: the next road
        const g = this.gap(K, A.a, A.b), left = (A.b === to ? 1 - A.u : A.u) * g; if (d < left) { A.u += (A.b === to ? d : -d) / g; return; }
        d -= left; A.u = A.b === to ? 1 : 0; L.way.shift();
      }
      const id = L.goal; if (id === 'athena') { L.goal = ''; L.body = 'idle'; if (L.hold) { const p = L.hold; L.hold = ''; L.got.push(p); if (L.got.length >= K.pieces.length) L.done = true; lessonSay(L, 'home', { piece: p }); } else lessonSay(L, 'nothing'); return; }
      L.body = 'search'; L.wait = K.search;
    },
    find(L, K, id) {
      const it = L.items[id] || ''; L.goal = ''; L.body = 'idle'; L.seen[id] = true;
      if (!it) { lessonSay(L, L.toss && L.toss.to === id ? 'above' : 'empty'); return; } delete L.items[id]; if (K.junk.indexOf(it) >= 0) lessonSay(L, it); else { L.hold = it; lessonSay(L, 'found', { piece: it, again: !!L.met[it] }); L.met[it] = true; }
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
  /* THE DANCE OF THE CURETES. The infant Zeus cries, Cronus listens: the player strikes the shield as a cry goes past it, and lets the bleats of the goat go by.
     calls: { at: when it goes past the shield, k: 'cri' or 'bee', done: '', 'covered', 'heard', 'struck' or 'passed' } ; hit: when the last blow was struck ; heard: how many times Cronus pricked up his ear in this round. */
  danse: {
    start(L, K, rng) { L.rng = rng; L.round = 0; this.again(L, K); },
    again(L, K) {
      const R = K.rounds[L.round], r = L.rng; let goats; do goats = lessonMix(r, Array.from({ length: R.n - 1 }, (_, i) => i + 1)).slice(0, R.goats); while (goats.some((i) => goats.indexOf(i + 1) >= 0));   // never the first, never two in a row
      let t = K.lead + K.fly / 2; Object.assign(L, { t: 0, hit: -9, heard: 0, calls: Array.from({ length: R.n }, (_, i) => { const c = { at: t, k: goats.indexOf(i) >= 0 ? 'bee' : 'cri', done: '' }; t += R.gap[0] + r() * (R.gap[1] - R.gap[0]); return c; }) });
    },
    /* How far a sound has gone: 0 at the cradle, half way at the shield, 1 at the ear. */
    way: (L, K, c) => 0.5 + (L.t - c.at) / K.fly,
    fault(L, K, k) { if (++L.heard < K.ears) return lessonSay(L, k); this.again(L, K); return lessonSay(L, 'awake'); },
    step(L, K, dt) {
      L.t += dt; for (const c of L.calls) if (!c.done && this.way(L, K, c) >= 1) { c.done = c.k === 'cri' ? 'heard' : 'passed'; if (c.k === 'cri') { this.fault(L, K, 'heard'); return; } }
      if (L.calls.some((c) => !c.done)) return; if (++L.round >= K.rounds.length) { L.done = true; return; } this.again(L, K); lessonSay(L, 'asleep');
    },
    act(L, K, what) {
      if (what !== 'strike' || L.t - L.hit < K.rest) return ''; L.hit = L.t; const c = L.calls.filter((q) => !q.done && Math.abs(q.at - L.t) <= K.near).sort((a, b) => Math.abs(a.at - L.t) - Math.abs(b.at - L.t))[0];
      if (!c) return 'void'; if (c.k === 'bee') { c.done = 'struck'; return this.fault(L, K, 'goat'); } c.done = 'covered'; return lessonSay(L, 'covered');
    },
  },
  /* MEDUSA. He walks backwards and looks at her in the shield. The player turns it to keep her in its middle: out of the ring for too long, he would have to look back, and that is the end of him.
     hx, hy: where the hand leads the shield ; gx, gy: how far the heavy shield has drifted ; so gx - hx, gy - hy is where she shows, 1 on the edge of the ring ; d: how near she has come, 0 to 1: she walks towards him (js3d/athena3d.js, prowl) ; out: s out of the ring ; near: she is within reach, and letting go strikes. */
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
