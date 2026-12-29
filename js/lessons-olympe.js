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
  /* THE FRINGE. Vipers, golden cords and leather thongs hang side by side: the player passes one over its neighbour, crossing after crossing, until each hangs before its own ring. Two vipers awake never cross: they bite.
     A golden cord passed over a viper puts it to sleep until the next crossing ; a thong does not. The fringe is worth a herd of oxen: what is done beyond the shortest way costs some, a bite and a word of advice too. With none left, this fringe is hung again.
     kind: what each strand is ('o' cord, 'c' thong, 'A'.. a viper) ; s: which strand hangs in each place ; knots: { over, under, at: the place on the left of the two }, from the top ; nap: the strand asleep, or -1 ; goal: what each place waits for, par: crossings of the shortest way ;
     oxen: what is left of the herd ; tip: { i, dir }: the advice, until the next crossing ; tied: this fringe is done, and waits for the player (next, or redo to be worth more) ; ruin: s before it is hung again ; bit: the last bite, { a, b, n } ; got: oxen of each fringe done. */
  tisser: {
    start(L, K, rng) { Object.assign(L, { rng: rng, row: 0, got: [], t: 0 }); this.hang(L, K); },
    hang(L, K) { const r = K.rows[L.row]; this.put(L, K, r.from, r.to); L.oxen = K.herd; },
    put(L, K, from, to) { Object.assign(L, { from: from, goal: to, kind: from.split(''), s: from.split('').map((c, i) => i), knots: [], nap: -1, tip: null, tied: false, ruin: 0, bit: null, par: this.way(from, -1, to).length }); },
    viper: (c) => c >= 'A' && c <= 'Z',
    /* The shortest way from an order, one of them maybe asleep (its place, or -1), to another: [{ i, dir }]. */
    way(from, nap, to) { const l = this.reach(from, nap, to); let k = l.end; const out = []; while (k && l.seen.get(k)) { const p = l.seen.get(k); out.push({ i: p.i, dir: p.dir }); k = p.k; } return out.reverse(); },
    /* Every order that can be reached, nearest first ; stops at `to` if there is one. far: order -> crossings. */
    reach(from, nap, to) {
      const start = from + '|' + (nap < 0 ? '' : nap), seen = new Map([[start, null]]), far = new Map([[from, 0]]), deep = new Map([[start, 0]]), q = [start]; if (from === to) return { seen, far, end: start };
      for (let h = 0; h < q.length; h++) {
        const k = q[h], [s, z] = k.split('|'), d = deep.get(k) + 1, asleep = z === '' ? -1 : +z;
        for (let i = 0; i < s.length; i++) for (const dir of [-1, 1]) {
          const j = i + dir, a = s[i], b = s[j]; if (!b || a === b || this.viper(a) && this.viper(b) && asleep !== i && asleep !== j) continue; const l = s.split(''); l[i] = b; l[j] = a; const n = l.join(''), key = n + '|' + (a === 'o' && this.viper(b) ? i : ''); if (seen.has(key)) continue;
          seen.set(key, { k: k, i: i, dir: dir }); deep.set(key, d); q.push(key); if (!far.has(n)) far.set(n, d); if (n === to) return { seen, far, end: key };
        }
      }
      return { seen, far, end: '' };
    },
    now: (L) => L.s.map((id) => L.kind[id]).join(''), home: (L, i) => L.kind[L.s[i]] === L.goal[i],
    pay(L, K, n) { L.oxen = Math.max(0, L.oxen - n); if (!L.oxen) { L.ruin = K.ruin; lessonSay(L, 'ruin'); } return !L.oxen; },
    step(L, K, dt) { L.t += dt; if (L.ruin > 0 && (L.ruin -= dt) <= 0) { L.ruin = 0; this.ruined(L, K); } },
    ruined(L, K) { this.hang(L, K); lessonSay(L, 'rehung'); },
    act(L, K, what, id) {
      if (L.ruin > 0) return ''; if (L.tied) { if (what === 'next') { this.next(L, K); return 'next'; } if (what === 'redo') { L.got.pop(); this.hang(L, K); return lessonSay(L, 'rehung'); } return ''; }
      if (what === 'redo') { if (!L.knots.length && L.oxen === K.herd) return ''; this.hang(L, K); return lessonSay(L, 'rehung'); }
      if (what === 'tip') { if (L.tip) return ''; L.tip = this.way(this.now(L), L.nap < 0 ? -1 : L.s.indexOf(L.nap), L.goal)[0]; return this.pay(L, K, K.tip) ? 'ruin' : lessonSay(L, 'tip', { dir: L.tip.dir }); }
      if (what !== 'cross') return ''; const [i, dir] = String(id).split(',').map(Number), j = i + dir; if (Math.abs(dir) !== 1 || !(i >= 0 && i < L.s.length && j >= 0 && j < L.s.length)) return '';
      const a = L.s[i], b = L.s[j], va = this.viper(L.kind[a]), vb = this.viper(L.kind[b]); if (va && vb && L.nap !== a && L.nap !== b) { L.bit = { a: a, b: b, n: L.bit ? L.bit.n + 1 : 1 }; if (!this.pay(L, K, K.bite)) lessonSay(L, 'bite'); return 'bite'; }
      L.s[i] = b; L.s[j] = a; L.knots.push({ over: a, under: b, at: Math.min(i, j) }); L.nap = L.kind[a] === 'o' && vb ? b : -1; L.tip = null;
      if (this.now(L) === L.goal) { if (L.knots.length > L.par) L.oxen = Math.max(1, L.oxen - 1); L.tied = true; L.nap = -1; L.got.push(L.oxen); this.done(L, K); lessonSay(L, 'tied', { oxen: L.oxen, row: L.row }); return 'tied'; }   // the last crossing never ruins a fringe
      if (L.knots.length > L.par) { if (this.pay(L, K, 1)) return 'ruin'; lessonSay(L, 'price', { oxen: L.oxen }); } else if (L.nap >= 0) lessonSay(L, 'nap'); else if (L.word && L.word.k === 'nap') lessonSay(L, 'woke'); else if (L.word && L.word.k === 'tip') lessonSay(L, 'row'); return 'knot';   // she never speaks of what is over
    },
    done() {}, next(L, K) { if (++L.row >= K.rows.length) { L.row--; L.done = true; return; } this.hang(L, K); lessonSay(L, 'row'); },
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
  /* THE SONG OF AMALTHEA. The hide of the goat is a drum. She bleats a rhythm, the player gives it back: the middle for a long syllable, the edge for a short one, which lasts half as long. They are the feet of Greek verse, and the last line is a line of the Iliad.
     verse, line: where the song is ; idle: she waits for a blow to begin a verse ; t: s since the line began ; e: s of a short syllable, n: how many the line lasts ; call: when she begins, none if they play together ; play: when the player does ; end: when it is judged.
     notes: { k: '-' or 'u', slot: when, in short syllables, at: in s, done: '', 'gold' right on time, 'good', 'off' the other way of striking, 'miss' } ; strays: blows for nothing ; faults: lines missed in this verse ; slow: times a verse was begun again: she slows down, and forgives more.
     lag: how late the player strikes, through the ear, the hand and the network: learnt from the blows (errs), and taken off. */
  chant: {
    start(L, K, rng) { Object.assign(L, { rng: rng, verse: 0, slow: 0, lag: K.lag[0], errs: [], hit: -9, turn: 0 }); this.open(L, K); },
    open(L, K) { L.line = 0; L.faults = 0; this.line(L, K, 0); L.idle = true; },
    line(L, K, t) {
      const V = K.verses[L.verse], P = V.lines[L.line], e = 30 / (V.bpm * (1 - K.ease * this.kind(L))), first = (L.line ? K.lead : K.count) * e; let s = 0; const notes = P.beat.split('').map((k) => { const o = { k: k, slot: s, at: 0, done: '' }; s += k === '-' ? 2 : 1; return o; });
      Object.assign(L, { t: t, e: e, n: s, call: P.together ? null : first, play: P.together ? first : first + (s + K.gap) * e, notes: notes, strays: 0, hit: -9, turn: L.turn + 1 }); for (const o of notes) o.at = L.play + o.slot * e; L.end = L.play + (s + K.tail) * e;
    },
    kind: (L) => Math.min(3, L.slow),
    /* The first line of all is wide open: it is where the lag is learnt. */
    wide: (L) => L.verse === 0 && L.line === 0, window(L, K) { const w = K.near + K.more * this.kind(L); return this.wide(L) ? K.wide : [L.lag - w, L.lag + w]; },
    step(L, K, dt) { if (L.idle) return; L.t += dt; const w = this.window(L, K); for (const o of L.notes) if (!o.done && L.t > o.at + w[1]) o.done = 'miss'; if (L.t >= L.end) this.judge(L, K); },
    judge(L, K) {
      const n = (k) => L.notes.filter((o) => o.done === k).length, right = n('gold') + n('good'), all = L.notes.length, over = L.t - L.end, V = K.verses[L.verse]; L.full = right === all && !L.strays;
      if ((right + K.off * n('off') - 0.5 * L.strays) / all < K.pass - K.mercy * this.kind(L)) { if (++L.faults >= K.faults) { L.slow++; this.open(L, K); return lessonSay(L, 'again'); } this.line(L, K, over); return lessonSay(L, 'slack'); }
      if (++L.line < V.lines.length) { this.line(L, K, over); return lessonSay(L, L.full ? 'full' : 'good'); }
      if (++L.verse >= K.verses.length) { L.verse--; L.line--; L.done = true; return lessonSay(L, 'song'); } this.open(L, K); return lessonSay(L, 'verse');
    },
    act(L, K, what, id) {
      if (what !== 'strike' || id !== 'doum' && id !== 'tac') return ''; if (L.idle) { L.idle = false; L.t = 0; return 'begin'; } if (L.t - L.hit < K.rest) return ''; L.hit = L.t;
      const w = this.window(L, K), mid = (w[0] + w[1]) / 2, c = L.notes.filter((o) => !o.done && L.t >= o.at + w[0] && L.t <= o.at + w[1]).sort((a, b) => Math.abs(L.t - a.at - mid) - Math.abs(L.t - b.at - mid))[0]; if (!c) { if (L.t < L.play + w[0] || L.t > L.end - L.e) return 'free'; L.strays++; return 'stray'; }
      const d = L.t - c.at, lim = (v) => Math.max(K.lag[1], Math.min(K.lag[2], v)); c.done = id !== (c.k === '-' ? 'doum' : 'tac') ? 'off' : Math.abs(d - L.lag) <= K.fine ? 'gold' : 'good';
      if (this.wide(L)) { L.errs.push(d); const l = L.errs.slice().sort((a, b) => a - b); L.lag = lim(l[l.length >> 1]); } else L.lag = lim(L.lag + K.learn * (d - L.lag)); return c.done;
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
/* FRINGES WITHOUT END, once the piece is won: one fringe after another, harder and harder, and one herd for all of them. A fringe tied the shortest way brings oxen back. The score: how many fringes, before the herd is gone. */
LESSON_RULES.frange = Object.assign({}, LESSON_RULES.tisser, {
  start(L, K, rng) { Object.assign(L, { rng: rng, row: 0, got: [], t: 0, oxen: K.herd, auto: 0 }); this.hang(L, K); },
  hang(L, K) {
    const Q = K.rows[Math.min(K.rows.length - 1, Math.floor(L.row / K.each))]; if (L.ready !== L.row) {
      L.ready = L.row; for (;;) { const from = lessonMix(L.rng, Q.set.split('')).join(''), order = (s) => s.replace(/[^A-Z]/g, ''), l = [...this.reach(from, -1).far].filter(([to, d]) => d >= Q.par[0] && d <= Q.par[1] && order(to) !== order(from)); if (l.length) { L.ask = [from, l[Math.floor(L.rng() * l.length)][0]]; break; } }
    } this.put(L, K, L.ask[0], L.ask[1]);
  },
  ruined(L) { L.done = true; },
  done(L, K) { if (L.knots.length <= L.par && !L.slip) L.oxen = Math.min(K.herd, L.oxen + K.bonus); L.auto = K.rest; },
  step(L, K, dt) { L.t += dt; if (L.ruin > 0) { if ((L.ruin -= dt) <= 0) { L.ruin = 0; this.ruined(L, K); } return; } if (L.tied && (L.auto -= dt) <= 0) this.next(L, K); },
  act(L, K, what, id) { if (what === 'redo') return ''; const r = LESSON_RULES.tisser.act.call(this, L, K, what, id); if (what === 'tip' && r || r === 'bite') L.slip = true; return r; },   // slip: a bite, or advice: this fringe brings nothing back
  next(L, K) { L.row++; L.slip = false; this.hang(L, K); lessonSay(L, 'row'); },
});
