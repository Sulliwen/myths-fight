/* =====================================================================
 * Myths Fight — lessons-asgard.js
 * What is learnt in Uppsala (docs/20 « Le marteau de Thor », « Le loup de Týr »): one entry of LESSON_RULES per lesson, as in js/lessons.js, whose helpers it uses ; the towing and the jaws are those of the challenges (rideLean, jawStep, js/feats.js).
 * No drawing, no input, no clock, no Math.random: the screen gives them. Numbers: LESSONS (js/data.js). Screen, words and place: js3d/uppsala3d.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE BOG. All the pools shine. Touched with the staff, a film of iron breaks into plates, a film of grease closes again. Under the iron, the turf is rolled up, and the lumps the colour of rust are ore.
   * L.pools: { iron, seen, done } ; L.at: the pool he is digging, or -1 ; L.roll: 0 to 1 ; L.lumps: { ore, gone }. */
  marais: {
    start(L, K, rng) {
      const iron = []; for (let i = 0; i < K.pools; i++) iron.push(i < K.want); for (let i = iron.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [iron[i], iron[j]] = [iron[j], iron[i]]; }
      Object.assign(L, { rng: rng, pools: iron.map((ok) => ({ iron: ok, seen: false, done: false })), at: -1, roll: 0, lumps: [], good: 0 });
    },
    step() {},
    act(L, K, what, id) {
      if (what === 'poke') {
        const p = L.pools[+id]; if (!p || L.at >= 0 || p.done || p.seen) return ''; p.seen = true; if (!p.iron) { lessonSay(L, 'grease', { of: +id }); return 'wrong'; }
        L.at = +id; L.roll = 0; const l = []; for (let i = 0; i < K.lumps; i++) l.push({ ore: i < K.ore, gone: false }); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(L.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } L.lumps = l; lessonSay(L, 'plates', { of: +id }); return 'good';
      }
      if (what === 'roll') { const x = +id; if (L.at < 0 || L.roll >= 1 || !Number.isFinite(x)) return ''; const was = L.roll; L.roll = Math.max(L.roll, Math.min(1, x)); if (L.roll >= 1) { lessonSay(L, 'open'); return 'open'; } return L.roll > was ? 'roll' : ''; }
      if (what === 'lump') {
        const q = L.lumps[+id]; if (!q || q.gone || L.at < 0 || L.roll < 1) return ''; if (!q.ore) { lessonSay(L, 'stone', { of: +id }); return 'wrong'; } q.gone = true;
        if (L.lumps.some((v) => v.ore && !v.gone)) { lessonSay(L, 'ore'); return 'good'; } L.pools[L.at].done = true; L.at = -1; L.good++; L.done = L.good >= K.want; lessonSay(L, 'pool'); return 'more';
      }
      return '';
    },
  },
  /* THE BELLOWS. Two of them, one for each hand, one after the other, without a stop: the fire must stay hot for K.want seconds. The fly bites three times, on the hand, the neck, the eyelid. L.h: heat, 0 to 1 ; L.t: s it has been hot ; L.bite: { i, left }. */
  soufflet: {
    start(L, K, rng) { Object.assign(L, { rng: rng, on: false, h: 0, t: 0, all: 0, last: '', since: 9, bite: null, bitten: 0, puff: 0 }); },
    step(L, K, dt) {
      if (!L.on) return; L.all += dt; L.since += dt; L.h = Math.max(0, L.h - K.cool * dt); if (L.h >= K.hot) L.t += dt;
      if (L.bite) { if ((L.bite.left -= dt) <= 0) L.bite = null; } else if (L.bitten < K.bites.length && L.t >= K.bites[L.bitten]) { L.bite = { i: L.bitten++, left: K.sting }; lessonSay(L, 'bite', { of: L.bitten - 1 }); }
      if (L.t >= K.want) { L.done = true; return; } if (L.all > K.grace && L.h <= K.dead) { this.start(L, K, L.rng); lessonSay(L, 'cold'); }
    },
    act(L, K, what, id) {
      if (what === 'swat') { if (!L.bite) return ''; L.bite.left = 0; L.h = Math.max(0, L.h - K.swat); lessonSay(L, 'swat'); return 'wrong'; }
      if (what !== 'pump' || (id !== 'g' && id !== 'd')) return ''; L.on = true; const same = id === L.last, full = Math.min(1, L.since / K.gap), soon = full < 0.7; L.h = Math.min(1, L.h + K.blow * (same ? 0.2 : full * full) * (L.bite ? K.sore : 1)); L.last = id; L.since = 0; L.puff++; if (same || soon) lessonSay(L, same ? 'same' : 'soon'); return 'pump';   // a bellows opened too early has little air to give
    },
  },
  /* THE ANVIL. The iron goes from the fire to the anvil, and is struck while it is orange. L.fire: it is in the fire ; L.h: its heat, 0 to 1 ; L.good: blows that counted. */
  enclume: {
    start(L, K, rng) { Object.assign(L, { rng: rng, fire: true, h: K.from, good: 0, since: 9, blows: 0 }); },
    step(L, K, dt) {
      L.since += dt; if (!L.fire) { L.h = Math.max(0, L.h - K.cool * (1 + K.thin * L.good) * dt); return; }   // the thinner it is, the sooner it cools
      L.h += K.heat * dt; if (L.h >= 1) { L.h = K.from; L.good = Math.max(0, L.good - K.burnt); lessonSay(L, 'burnt'); }
    },
    act(L, K, what) {
      if (what === 'fire') { if (L.fire) return ''; L.fire = true; return 'fire'; } if (what === 'take') { if (!L.fire) return ''; L.fire = false; L.since = 9; return 'take'; }
      if (what !== 'hit' || L.fire || L.since < K.gap) return ''; L.since = 0; L.blows++; const k = L.h > K.right[1] ? 'hot' : L.h < K.right[0] ? 'cold' : 'good'; if (k !== 'good') { L.good = Math.max(0, L.good - 1); lessonSay(L, k); return 'wrong'; }
      L.good++; L.h = Math.max(0, L.h - K.chill); L.done = L.good >= K.want; lessonSay(L, 'good'); return 'good';
    },
  },
  /* THE MEADOW. On horseback, a wooden mallet in hand, he knocks stakes down on both sides: walking, trotting, then galloping. The player leads the horse and strikes when the stake comes.
   * L.r: the run ; L.x: how far along ; L.v: speed ; L.R: { y: where he is across, to: where he is led } ; L.posts: { x, y, down, gone, trod } ; L.things: { x, y, kind, hit } ; L.got: stakes down ; L.down: s left on the ground, while the horse walks around what stopped it, to L.away ; L.mud: s slowed ; L.blow: { side, post, n, k, on }, the last one ; k: 'down', 'soft' (it touched, too weakly) or 'air' ; on: the stake it touched, or -1. */
  pre: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, falls: 0, blow: { side: 1, post: -1, n: 0 } }); this.run(L, K); },
    run(L, K) {
      const r = K.runs[L.r], r0 = K.first * r.pace, far = (r.long - r0 - r.pace) / (r.posts - 1), rn = L.rng; let side = rn() < 0.5 ? 1 : -1; Object.assign(L, { on: false, x: 0, v: 0, want: 0, h: 0, look: 0, C: { turn: 0, gas: 0, to: null, pace: null }, hold: false, R: { y: 0, to: 0 }, got: 0, down: 0, mud: 0, since: 9, things: [] });
      L.posts = Array.from({ length: r.posts }, (_, i) => { if (rn() < 0.75) side = -side; return { x: r0 + i * far, y: side * (K.side[0] + rn() * (K.side[1] - K.side[0])), down: false, gone: false, trod: false }; });
      r.things.forEach((kind, i) => { const g = Math.min(r.posts - 2, Math.floor((i + 0.5) * (r.posts - 1) / r.things.length)), a = L.posts[g], b = L.posts[g + 1]; L.things.push({ x: (a.x + b.x) / 2, y: clamp((a.y + b.y) / 2 + (rn() - 0.5) * 0.3, -0.8, 0.8), kind: kind, hit: false }); });   // on the way from one stake to the next: he must go around
    },
    step(L, K, dt) {
      if (!L.on) return; const r = K.runs[L.r], was = L.x; L.since += dt; if (L.down > 0) { L.v = L.want = L.h = L.look = 0; L.hold = false; L.down = Math.max(0, L.down - dt); L.R.y += clamp(L.away - L.R.y, -0.5 * dt, 0.5 * dt); if (!L.down) L.want = r.pace; return; } L.mud = Math.max(0, L.mud - dt);
      this.reins(L, K, r, dt); let y = L.R.y + Math.sin(L.h) * Math.max(L.v, L.look ? K.creep : 0) / K.wide * dt, x = L.x + Math.cos(L.h) * L.v * dt; y = clamp(y, -1, 1);
      for (const o of L.things) {
        const flat = o.kind === 'flaque', w = K.body + (flat ? 0.1 : 0.05); if (o.hit || Math.abs(o.y - y) >= w || x < o.x - (flat ? 0 : K.stop) || was > o.x + K.past) continue; if (flat) { o.hit = true; L.mud = K.mud[1]; lessonSay(L, 'splash'); continue; }
        if (was >= o.x - K.stop) { y = o.y + (L.R.y >= o.y ? w : -w); if (Math.abs(y) > 1) { y = L.R.y; x = was; } continue; }   // beside it already: he brushes past
        if (L.v < K.brave) { x = was; L.v = Math.min(L.v, 0.2); if (!L.shy) lessonSay(L, 'shy', { of: o.kind }); L.shy = 0.5; continue; }   // at a walk he just stops: the player goes around
        o.hit = true; L.down = K.fall; L.v = 0; L.R.y = y; L.away = o.y + (y >= o.y ? 1 : -1) * (K.body + 0.15) * (Math.abs(o.y) > 0.5 ? (y >= o.y ? 1 : -1) * -Math.sign(o.y) : 1); L.falls++; lessonSay(L, 'fall', { of: o.kind, n0: L.falls }); return;
      }
      L.shy = Math.max(0, (L.shy || 0) - dt); L.R.y = y; L.x = x; if (L.hold) { const q = this.next(L)[0]; if (!q) L.hold = false; else if (q.t <= K.early) { L.hold = false; this.blow(L, K, q); } }
      for (const p of L.posts) if (!p.gone && !p.down && L.x - p.x > L.v * K.late) { p.gone = true; p.trod = Math.abs(p.y - L.R.y) < K.near; lessonSay(L, p.trod ? 'trod' : 'missed'); }
      if (L.x < r.long) return; if (L.got < r.need) { lessonSay(L, 'short', { got: L.got, need: r.need }); this.run(L, K); return; } if (L.r + 1 >= K.runs.length) { L.done = true; return; } L.r++; lessonSay(L, 'more'); this.run(L, K);
    },
    /* What the player asks, what the horse does. By the reins (keys, finger): turn and gas, -1 to 1 ; let go, he goes straight on, and keeps his gait. By the mouse: a place across the lane, and how fast. */
    reins(L, K, r, dt) {
      const C = L.C, led = C.to !== null; if (led) L.want = C.pace === null ? r.pace : C.pace <= 0 ? 0 : Math.max(K.gaits[0], C.pace * r.top);
      else if (C.gas > 0) L.want = clamp(Math.min(Math.max(L.want, K.gaits[0]) + K.spur * C.gas * dt, Math.max(K.gaits[0], L.v + 0.5)), 0, r.top); else if (C.gas < 0) L.want = clamp(Math.max(L.want + K.brake * C.gas * dt, L.v - 0.9), 0, r.top);   // never far from what he does: let go, he stays there
      else { const i = K.turns.filter((v) => L.want >= v).length, g = i ? Math.min(K.gaits[i - 1], r.top) : C.turn ? K.gaits[0] : 0; L.want += clamp(g - L.want, -K.settle * dt, (i ? K.settle : K.spur) * dt); }
      const want = L.want * (L.mud > 0 ? K.mud[0] : 1); L.v += clamp((want - L.v) * Math.min(1, K.start * dt), -K.push[1] * dt, K.push[0] * dt); if (L.v < 0.02 && !want) L.v = 0;
      const k = clamp((L.v - K.gaits[0]) / (K.gaits[2] - K.gaits[0]), 0, 1), most = K.lean[0] + (K.lean[1] - K.lean[0]) * k, v = Math.max(L.v, K.creep) / K.wide; let h = led ? Math.asin(clamp((C.to - L.R.y) * K.follow / v, -1, 1)) : C.turn * most;
      const edge = (1 - Math.sign(h) * L.R.y) * 5 / v; h = clamp(h, -most, most); if (edge < 1) h = Math.sign(h) * Math.min(Math.abs(h), Math.asin(Math.max(0, edge))); if (led && !L.want && L.v < 0.1) h = 0;   // along the fence he straightens up by himself
      L.look = Math.abs(h) < 0.01 ? 0 : h; L.h += (h - L.h) * (1 - Math.exp(-K.turn * dt));
    },
    go(L, K) { if (!L.on) { L.on = true; L.want = K.runs[L.r].pace; } },   // the first gesture: he sets off at the gait of this run
    next(L) { const v = Math.max(0.5, L.v); return L.posts.map((p, i) => ({ p: p, i: i, t: (p.x - L.x) / v })).filter((o) => !o.p.down && !o.p.gone); },
    blow(L, K, q) {
      const side = q ? (q.p.y > L.R.y ? 1 : -1) : -L.blow.side, air = (k, x) => { lessonSay(L, k, x); return 'miss'; }; L.since = 0; L.blow = { side: side, post: -1, n: L.blow.n + 1, k: 'air', on: -1 }; if (!q || q.t > 1.2) return air('air'); if (q.t > K.early) return air('early');
      if (Math.abs(q.p.y - L.R.y) > K.reach) return air('wide', { side: side }); if (L.v < K.runs[L.r].min * (L.mud > 0 ? K.mud[0] : 1)) { L.blow.k = 'soft'; L.blow.on = q.i; return air('soft'); } q.p.down = true; L.blow.post = L.blow.on = q.i; L.blow.k = 'down'; L.got++; lessonSay(L, 'down'); return 'good';
    },
    act(L, K, what, id) {
      if (what === 'rein') { const [t, g] = String(id).split(':').map(Number); if (!Number.isFinite(t) || !Number.isFinite(g)) return ''; this.go(L, K); L.C = { turn: clamp(t, -1, 1), gas: clamp(g, -1, 1), to: null, pace: null }; return 'rein'; }
      if (what === 'lead') { const [y, p] = String(id).split(':').map(Number); if (!Number.isFinite(y) || Number.isNaN(p)) return ''; this.go(L, K); L.C = { turn: 0, gas: 0, to: clamp(y, -1, 1), pace: p === undefined ? null : clamp(p, 0, 1) }; return 'lead'; } if (what !== 'hit' || !L.on || L.down > 0 || L.hold || L.since < K.gap) return '';
      const q = this.next(L)[0]; if (q && q.t > K.early && q.t <= K.early + K.buffer && Math.abs(q.p.y - L.R.y) <= K.reach) { L.hold = true; return 'hold'; } return this.blow(L, K, q);
    },
  },

  /* THE RAVEN. Muninn flies over the mist, and dives under it where they fight, to see who falls ; a hawk waits for him up there. Back on his stone he is asked what he saw.
   * L.r: the flight ; L.x: how far along ; L.v: speed ; L.R: { y } across ; L.h: speed across ; L.dive: s since he dived, or -1 ; L.low: 0 over the mist, 1 under it ; L.daze: s he is lost after the hawk.
   * L.fights: { x, y, of: who falls, by: who stands, down, seen, gone } ; L.hawks: { x, y, k: '' | 'warn' | 'done', hit } ; L.ask: { k, nth, of, opts, good } once he is back, L.asked: how many were asked ; L.told: the truth is being told after a mistake. */
  corbeau: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, tries: 0 }); this.fly(L, K); },
    fly(L, K) {
      const r = K.flights[L.r], rn = L.rng, any = (l) => l[Math.floor(rn() * l.length)]; let side = rn() < 0.5 ? 1 : -1;
      Object.assign(L, { on: false, x: 0, v: 0, h: 0, R: { y: 0 }, C: { turn: 0, gas: 0, to: null, pace: null }, dive: -1, low: 0, daze: 0, ask: null, asked: 0, past: [], told: false, seen: 0 });
      L.fights = Array.from({ length: r.falls }, (_, i) => { if (rn() < 0.7) side = -side; const of = any(K.kinds); return { x: K.first + i * r.gap, y: side * (0.15 + rn() * (K.side0 - 0.15)), of: of, by: any(K.kinds.filter((k) => k !== of)), down: false, seen: false, gone: false }; });
      for (let i = 2; i < L.fights.length; i++) if (L.fights[i].of === L.fights[i - 1].of && L.fights[i].of === L.fights[i - 2].of) { L.fights[i].of = L.fights[i].by; L.fights[i].by = L.fights[i - 1].of; }   // never three in a row
      const gaps = L.fights.slice(1).map((_, i) => i); L.hawks = []; while (L.hawks.length < r.hawks) { const g = gaps.splice(Math.floor(rn() * gaps.length), 1)[0]; L.hawks.push({ x: (L.fights[g].x + L.fights[g + 1].x) / 2 + 1, y: 0, k: '', hit: false }); } L.hawks.sort((a, b) => a.x - b.x);
      L.long = L.fights[L.fights.length - 1].x + 9;
    },
    /* How deep he is, s after he dived. */
    depth(K, t) { const [a, b, c] = K.dive, e = (k) => k * k * (3 - 2 * k); return t < 0 || t > a + b + c ? 0 : t < a ? e(t / a) : t < a + b ? 1 : 1 - e((t - a - b) / c); },
    step(L, K, dt) {
      if (!L.on || L.ask || L.told) return; const r = K.flights[L.r], C = L.C; L.daze = Math.max(0, L.daze - dt); const gas = C.to !== null && C.pace !== null ? C.pace * 2 - 1 : C.gas;
      L.v += (r.pace * (1 + K.gas * gas) * (L.daze ? 0.75 : 1) - L.v) * (1 - Math.exp(-3 * dt)); const want = L.daze ? 0 : C.to !== null ? clamp((C.to - L.R.y) * K.follow, -K.side, K.side) : C.turn * K.side; L.h += (want - L.h) * (1 - Math.exp(-K.turn * dt));
      const y = L.R.y + L.h * dt; L.R.y = clamp(y, -1, 1); if (y !== L.R.y) L.h = 0; L.x += L.v * dt; if (L.dive >= 0 && (L.dive += dt) > K.dive[0] + K.dive[1] + K.dive[2]) L.dive = -1; L.low = this.depth(K, L.dive);
      for (const f of L.fights) {
        if (f.gone) continue; const d = f.x - L.x; if (!f.down && d < L.v * K.fall) f.down = true;
        if (!f.seen && f.down && L.low >= K.low && d < K.sight[0] && d > -K.sight[1] && Math.abs(f.y - L.R.y) < K.reach) { f.seen = true; L.seen++; lessonSay(L, 'seen', { of: f.of }); }
        if (d < -K.sight[1]) { f.gone = true; if (!f.seen) lessonSay(L, 'missed'); }
      }
      const H = K.hawk; for (const h of L.hawks) {
        if (h.k === 'done') continue; const left = (h.x - L.x) / Math.max(1, L.v); if (!h.k) { if (left > H.warn) continue; h.k = 'warn'; lessonSay(L, 'hawk'); } if (left > H.aim) h.y = L.R.y; if (left > 0) continue;
        h.k = 'done'; if (L.low < 0.5 && Math.abs(h.y - L.R.y) < H.body) { h.hit = true; L.daze = H.daze; L.dive = -1; lessonSay(L, 'hit'); } else lessonSay(L, 'dodged');
      }
      if (L.x >= L.long) { this.question(L, K); lessonSay(L, 'back'); }
    },
    /* Who fell first, last, in which place, or how many of one kind: never twice the same question. */
    question(L, K) {
      const F = L.fights, mix = (l) => { const q = l.slice(); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(L.rng() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return q; }, all = [{ k: 'first', nth: 0 }, { k: 'last', nth: F.length - 1 }]; for (let i = 1; i < F.length - 1; i++) all.push({ k: 'nth', nth: i }); for (const k of K.kinds) if (F.some((f) => f.of === k)) all.push({ k: 'count', of: k });
      const left = all.filter((q) => !L.past.includes(q.k + (q.nth || '') + (q.of || ''))), q = left[Math.floor(L.rng() * left.length)]; L.past.push(q.k + (q.nth || '') + (q.of || ''));
      if (q.k === 'count') { const n = F.filter((f) => f.of === q.of).length, lo = Math.max(0, n - Math.floor(L.rng() * 3)); q.opts = [lo, lo + 1, lo + 2]; q.good = q.opts.indexOf(n); } else { const who = F[q.nth].of; q.opts = mix([who].concat(mix(K.kinds.filter((k) => k !== who)).slice(0, 2))); q.good = q.opts.indexOf(who); } L.ask = q;
    },
    act(L, K, what, id) {
      if (what === 'say') {
        if (!L.ask || !(+id >= 0 && +id < L.ask.opts.length)) return ''; if (+id !== L.ask.good) { L.ask = null; L.told = true; L.tries++; lessonSay(L, 'wrong'); return 'wrong'; }
        if (++L.asked < K.flights[L.r].asks) { this.question(L, K); lessonSay(L, 'right'); return 'good'; } L.ask = null; if (++L.r >= K.flights.length) { L.r = K.flights.length - 1; L.done = true; return 'good'; } this.fly(L, K); lessonSay(L, 'more'); return 'more';
      }
      if (what === 'next') { if (!L.told) return ''; this.fly(L, K); return 'next'; } if (L.ask || L.told) return '';
      if (what === 'rein') { const [t, g] = String(id).split(':').map(Number); if (!Number.isFinite(t) || !Number.isFinite(g)) return ''; L.on = true; L.C = { turn: clamp(t, -1, 1), gas: clamp(g, -1, 1), to: null, pace: null }; return 'rein'; }
      if (what === 'lead') { const [y, p] = String(id).split(':').map(Number); if (!Number.isFinite(y) || Number.isNaN(p)) return ''; L.on = true; L.C = { turn: 0, gas: 0, to: clamp(y, -1, 1), pace: p === undefined ? null : clamp(p, 0, 1) }; return 'lead'; }
      if (what !== 'hit' || !L.on || L.daze || L.dive >= 0) return ''; L.dive = 0; return 'dive';
    },
  },
  /* THE CAT. She crosses the hall from plank to plank, without a sound ; he has to step where she stepped, or a plank creaks and the sleepers stir. Three crossings, longer and quicker.
   * L.path: her steps, [row, col] ; L.show: she is crossing, L.s: s since she left ; L.n: steps he has made. */
  chat: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, creaks: 0 }); this.cross(L, K); },
    /* Always onwards or sideways, never back, never twice on the same plank. */
    cross(L, K) {
      const side = K.paths[L.r] - K.rows, at = []; while (at.length < side) { const i = Math.floor(L.rng() * K.rows); if (at.filter((q) => q === i).length < 2) at.push(i); } let c = Math.floor(L.rng() * K.cols); const p = [];
      for (let row = 0; row < K.rows; row++) { const n = at.filter((q) => q === row).length; p.push([row, c]); const dir = c + n >= K.cols ? -1 : c - n < 0 ? 1 : L.rng() < 0.5 ? -1 : 1; for (let i = 0; i < n; i++) { c += dir; p.push([row, c]); } c = clamp(c + Math.floor(L.rng() * 3) - 1, 0, K.cols - 1); }
      L.path = p; this.again(L);
    },
    again(L) { L.n = 0; L.s = 0; L.show = true; },
    step(L, K, dt) { if (!L.show) return; L.s += dt; if (L.s >= K.pace[L.r] * (L.path.length + 1)) { L.show = false; lessonSay(L, 'yours'); } },
    act(L, K, what, id) {
      if (what === 'look') { if (L.show) return ''; this.again(L); return 'look'; } if (what !== 'plank' || L.show) return ''; const [r, c] = String(id).split('.').map(Number); if (!(r >= 0 && r < K.rows && c >= 0 && c < K.cols)) return '';
      const was = L.n ? L.path[L.n - 1] : null, next = L.path[L.n]; if (was && was[0] === r && was[1] === c) return '';
      if (next[0] !== r || next[1] !== c) { L.creaks++; lessonSay(L, 'creak', { r: r, c: c }); this.again(L); return 'wrong'; }
      if (++L.n < L.path.length) return 'step'; if (++L.r >= K.paths.length) { L.done = true; return 'good'; } lessonSay(L, 'crossed'); this.cross(L, K); return 'more';
    },
  },
  /* WHAT DOES NOT EXIST. Three jars at a time ; one is empty, since what it should hold does not exist. L.left: what is still to be found ; L.jars: { id, open } ; L.shown: the jars are open, until he goes on. */
  riens: {
    start(L, K, rng) { Object.assign(L, { rng: rng, left: this.mix(K.want, rng), pool: [], got: [], shown: false }); this.deal(L, K); },
    mix(l, rng) { const q = l.slice(); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return q; },
    deal(L, K) { if (L.pool.length < K.n - 1) L.pool = L.pool.concat(this.mix(K.real.filter((id) => !L.pool.includes(id)), L.rng)); L.jars = this.mix([L.left[0]].concat(L.pool.splice(0, K.n - 1)), L.rng).map((id) => ({ id: id, open: false })); L.shown = false; },
    step() {},
    act(L, K, what, id) {
      if (what === 'next') { if (!L.shown) return ''; if (!L.left.length) { L.done = true; return 'good'; } this.deal(L, K); return 'next'; }
      const j = L.jars[+id]; if (what !== 'jar' || !j || L.shown) return ''; j.open = L.shown = true; const none = L.left.shift();
      if (j.id === none) { L.got.push(none); lessonSay(L, 'empty', { of: none }); return 'good'; } L.left.push(none); lessonSay(L, 'there', { of: j.id }); return 'wrong';   // it comes back later, among others
    },
  },
  /* THE RIBBON. Square tablets, a thread of each colour in their four holes: the one on top is the one that shows. Turning a tablet turns the next one too. L.tabs: the colour on top of each ; L.want: the row to weave ; L.woven: the rows done. */
  ruban: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, woven: [] }); this.row(L, K); },
    /* The turns each tablet still needs, from the left: that is the whole riddle. */
    turns(L, K) { let from = 0; return L.tabs.map((t, i) => { from = ((L.want[i] - t - from) % K.hues + K.hues) % K.hues; return from; }); },
    row(L, K) { const n = K.rows[L.r], any = () => Array.from({ length: n }, () => Math.floor(L.rng() * K.hues)); L.moves = 0; do { L.tabs = any(); L.want = any(); } while (this.turns(L, K).filter(Boolean).length < Math.min(n, K.least) || new Set(L.want).size < 2); },
    step() {}, fits: (L) => L.tabs.every((t, i) => t === L.want[i]),
    act(L, K, what, id) {
      if (what === 'turn') { const i = +id; if (!(i in L.tabs)) return ''; for (const k of [i, i + 1]) if (k < L.tabs.length) L.tabs[k] = (L.tabs[k] + 1) % K.hues; if (++L.moves === K.hint) lessonSay(L, 'hint'); return 'turn'; }
      if (what !== 'beat') return ''; if (!this.fits(L)) { lessonSay(L, 'loose'); return 'wrong'; } L.woven.push(L.want.slice()); if (++L.r >= K.rows.length) { L.done = true; return 'good'; } lessonSay(L, 'woven'); this.row(L, K); return 'more';
    },
  },
  /* THE PLEDGE. An old dog keeps a bone at the bottom of his jaws ; the hand goes and gets it, and does not move while he growls. L.H: the hand (jawStep). */
  gage: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, H: jawNew(K.rounds[0]) }); },
    step(L, K, dt) { const s = jawStep(L.H, K.rounds[L.r], dt, L.rng); if (s === 'warn' || s === 'growl') { L.heard = (L.heard || 0) + 1; return; } if (s === 'bite') { L.H = jawNew(K.rounds[L.r]); lessonSay(L, 'bite'); return; } if (s !== 'in') return; if (++L.r >= K.rounds.length) { L.done = true; return; } L.H = jawNew(K.rounds[L.r]); lessonSay(L, 'bone'); },
    act(L, K, what, id) { const d = +id; if (what !== 'hand' || !Number.isFinite(d)) return ''; jawMove(L.H, K.rounds[L.r], d); return 'hand'; },
  },
});
