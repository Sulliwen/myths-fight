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
  /* THE MEADOW. Towed by a horse at the end of a rope, he knocks three stakes down, three times, faster and faster. L.x: how far along ; L.R: where he is across (rideNew) ; L.posts: [x, across, down]. */
  pre: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, on: false, all: K.long }); this.run(L, K); },
    run(L, K) { let side = L.rng() < 0.5 ? 1 : -1; L.on = false; L.x = 0; L.R = rideNew(L.rng); L.posts = K.at.map((x) => { side = -side; return { x: x, y: side * (K.off[0] + L.rng() * (K.off[1] - K.off[0])), down: false }; }); },
    step(L, K, dt) {
      if (!L.on) return; const was = L.x; rideLean(L.R, K, 1, 1, dt, L.rng); L.x += K.pace[L.r] * dt; const p = L.posts.find((q) => was < q.x && L.x >= q.x);
      if (p) { if (Math.abs(L.R.y - p.y) <= K.wide) { p.down = true; lessonSay(L, 'down'); } else { lessonSay(L, 'missed', { side: p.y > L.R.y ? 1 : -1 }); this.run(L, K); return; } }
      if (L.x < K.long) return; if (++L.r >= K.pace.length) { L.done = true; return; } lessonSay(L, 'more'); this.run(L, K);
    },
    act(L, K, what, id) { const y = +id; if (what !== 'lead' || !Number.isFinite(y)) return ''; L.on = true; L.R.to = clamp(y, -1, 1); return 'lead'; },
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
