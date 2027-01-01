/* =====================================================================
 * Myths Fight — lessons-olympe.js
 * The lessons of Delphi (docs/20), with the same shape as those of Heliopolis (js/lessons.js): « L'Égide d'Athéna », against Zeus, then « La pomme d'or », against Eris.
 * Numbers: LESSONS (js/data.js). Screens, words and places: js3d/delphes3d.js, js3d/athena3d.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE FALSE ROUND. How the three pieces of the Aegis are found (docs/20 « La fausse ronde »). The player sends the trainee from one hiding place to the next, on tiptoe, while Zeus looks elsewhere.
     Zeus: god 'away' (why: sieste, hera, aigle, feinte), then 'warn', then 'look', for `left` s. Before each look, the player has him throw what he holds ('hide': with his hands full, he throws towards the place, and may miss it) and go back to his round ('round'): both are up to the player. Once he has searched, or brought a piece home, he goes back to his round by himself ; stopped halfway, or after a throw, he waits for the player. Seen with a piece in his arms, or while one flies, the round is lost at once ; seen on tiptoe, only the third time. Nothing stops the player from sending him off under the very eyes of Zeus: he is seen at once.
     body: 'round', 'idle', 'sneak', 'search', 'fetch' (he runs back to his spear), 'scare', 'stun' ; at: [x, z] ; way: the points still to reach, corners rounded ; goal: where he is sent ; near: the place he has reached ; beat: [end, end, which one he walks to], his round ; halt: s before he turns about ; hold: the piece in his arms ; items: place -> what is there ; seen: places he knows ; met: pieces he has already held ; toss: { item, to, t, far, from, aim: the place meant, miss } ; caught: what the last look saw ('piece', 'feet', 'air', or nothing) ; got: pieces brought back ; flew: the last one Zeus saw in the air ; eyes: how many times Zeus saw him out of his round ; lost: why the round is lost ('piece', 'air', 'feet'), said as soon as he is struck, `done` once he is over it ; slip: s he has been out of his round while Zeus looks ; since, calls: s of the present distraction, how many times Hera came (js3d/ronde3d.js). */
  ronde: {
    start(L, K, rng) { Object.assign(L, { rng: rng, t: 0, god: 'look', why: '', left: 1.6, body: 'round', at: K.start.slice(), way: [], goal: '', near: '', beat: null, halt: 0, hold: '', toss: null, eyes: 0, stun: 0, wait: 0, last: '', caught: '', lost: '', slip: 0, since: 0, calls: 0 }); this.spread(L, K, []); },
    end(L, K) { L.got = K.pieces.slice(); L.items = {}; L.hold = L.goal = ''; L.toss = null; L.lost = ''; },
    /* Hides what is not home yet. */
    spread(L, K, got) {
      L.got = K.pieces.filter((p) => got.indexOf(p) >= 0); L.items = {}; L.seen = {}; L.met = {}; const far = lessonMix(L.rng, K.far); for (const p of K.pieces) if (L.got.indexOf(p) < 0) L.items[far.pop()] = p;
      const free = lessonMix(L.rng, K.hides.filter((h) => !L.items[h])); for (const j of K.junk) L.items[free.pop()] = j;
    },
    gap(K, a, b) { const p = K.map[a], q = K.map[b]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); },
    /* The ground (LESSONS.ronde: zones, blocks, stairs). Its height ; whether his body fits there ; whether he can walk straight from one point to another. */
    floor(K, x, z) { for (const [x0, x1, z0, z1, from, to, y0, y1] of K.stairs) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) { const k = ((from === x0 || from === x1 ? x : z) - from) / (to - from); return Math.min(y1, y0 + 0.1 + (y1 - y0) * k); } return z < -3 ? 1.6 : x > 4 ? 0.8 : 0; },
    fits(K, x, z) {
      let on = false; for (const a of K.zones) if (x >= a[0] && x <= a[1] && z >= a[2] && z <= a[3]) { on = true; break; } if (!on) return false;
      for (const b of K.blocks) { const round = b.length === 3, r = K.body + (round ? b[2] : 0), p = round ? x - b[0] : x < b[0] ? b[0] - x : x > b[1] ? x - b[1] : 0, q = round ? z - b[1] : z < b[2] ? b[2] - z : z > b[3] ? z - b[3] : 0; if (p * p + q * q < r * r) return false; } return true;
    },
    /* The part of the way from a to b that lies inside a rectangle: [from, to], in shares of it, or null. */
    inside(a, b, x0, x1, z0, z1) {
      let u = 0, v = 1; for (let k = 0; k < 2; k++) { const p = a[k], d = b[k] - p, lo = k ? z0 : x0, hi = k ? z1 : x1; if (d < 1e-9 && d > -1e-9) { if (p < lo || p > hi) return null; continue; } let s = (lo - p) / d, t = (hi - p) / d; if (s > t) { const w = s; s = t; t = w; } if (s > u) u = s; if (t < v) v = t; if (u >= v) return null; } return [u, v];
    },
    /* give: how much closer than usual he may brush past. */
    sees(K, a, b, give) {
      const dx = b[0] - a[0], dz = b[1] - a[1], g = dx * dx + dz * dz, g0 = give || 0, r = K.body - 1e-6 - g0, near = (x, z, d) => { let u = ((x - a[0]) * dx + (z - a[1]) * dz) / g; u = u < 0 ? 0 : u > 1 ? 1 : u; const p = a[0] + dx * u - x, q = a[1] + dz * u - z; return p * p + q * q < d * d; };   // near: the way passes within d of a point
      for (const o of K.blocks) if (o.length === 3 ? near(o[0], o[1], o[2] + r) : this.inside(a, b, o[0] - r, o[1] + r, o[2] - r, o[3] + r) && (this.inside(a, b, o[0] - r, o[1] + r, o[2], o[3]) || this.inside(a, b, o[0], o[1], o[2] - r, o[3] + r) || near(o[0], o[2], r) || near(o[0], o[3], r) || near(o[1], o[2], r) || near(o[1], o[3], r))) return false;
      let to = 0; for (const [u, v] of K.zones.map((o) => this.inside(a, b, o[0] - g0, o[1] + g0, o[2] - g0, o[3] + g0)).filter(Boolean).sort((p, q) => p[0] - q[0])) { if (u > to + 1e-6) return false; if (v > to) to = v; } return to > 1 - 1e-6;
    },
    /* Where a way may turn: round each thing, a little off its corners, where two zones meet, and the places themselves. Worked out once. K.slack: [how far off, what it costs], in length: he only shaves a corner when there is no room to go wide. links: from each one, those in sight ; ways: place -> how far each one is from it, and the next one on the way. */
    net(K) {
      if (this.drawn && this.drawn.K === K) return this.drawn; const l = [], cost = [];
      for (const [slack, price] of K.slack) {
        const r = K.body + slack, add = (x, z) => { if (this.fits(K, x, z)) { l.push([x, z]); cost.push(price); } };
        for (const b of K.blocks) if (b.length === 3) for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, d = (b[2] + r) / Math.cos(Math.PI / 8); add(b[0] + d * Math.cos(a), b[1] + d * Math.sin(a)); } else for (const x of [b[0] - r, b[1] + r]) for (const z of [b[2] - r, b[3] + r]) add(x, z);
        for (const a of K.zones) for (const b of K.zones) if (a !== b) { const q = [Math.max(a[0], b[0]) + slack, Math.min(a[1], b[1]) - slack, Math.max(a[2], b[2]) + slack, Math.min(a[3], b[3]) - slack]; if (q[0] < q[1] && q[2] < q[3]) for (const x of [q[0], q[1]]) for (const z of [q[2], q[3]]) add(x, z); }
      }
      const place = {}; for (const k in K.map) { place[k] = l.length; l.push([K.map[k][0], K.map[k][2]]); cost.push(0); } const N = this.drawn = { K: K, l: l, cost: cost, place: place, links: l.map(() => []), ways: {}, from: null };
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const d = Math.sqrt((l[i][0] - l[j][0]) ** 2 + (l[i][1] - l[j][1]) ** 2); if (d > 1e-6 && this.sees(K, l[i], l[j])) { N.links[i].push([j, d]); N.links[j].push([i, d]); } } return N;
    },
    ways(N, to) {
      if (N.ways[to]) return N.ways[to]; const end = N.place[to], far = N.l.map(() => Infinity), next = N.l.map(() => -1), done = []; far[end] = 0;
      for (;;) { let at = -1; for (let j = 0; j < far.length; j++) if (!done[j] && far[j] < Infinity && (at < 0 || far[j] < far[at])) at = j; if (at < 0) return (N.ways[to] = { far: far, next: next }); done[at] = true; for (const [j, d] of N.links[at]) { const g = far[at] + d + N.cost[j]; if (g < far[j]) { far[j] = g; next[j] = at; } } }
    },
    /* The shortest way from where he is to a place: { d: how far, way: the points to go through }. */
    route(L, K, to) {
      const N = this.net(K), W = this.ways(N, to), p = [L.at[0], L.at[1]]; if (!N.from || N.from.p[0] !== p[0] || N.from.p[1] !== p[1]) { const l = N.l.map((q, j) => [j, Math.sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)]); N.from = { p: p, l: [] }; for (const give of [0, 0.05, 0.2]) if (!N.from.l.length) N.from.l = l.filter(([j, d]) => d < 1e-3 || this.sees(K, p, N.l[j], give)); }   // stopped in a bend, or at the end of his beat, he may stand a hair too close to a wall
      let at = -1, d = Infinity; for (const [j, g] of N.from.l) if (g + W.far[j] < d) { d = g + W.far[j]; at = j; } if (at < 0) return null; const l = [p]; for (; at >= 0; at = W.next[at]) l.push(N.l[at]); return { d: l.reduce((g, q, i) => (i ? g + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0), way: this.round(K, l.filter((q, i) => !i || i === l.length - 1 || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3)).slice(1) };
    },
    /* Nobody turns on the spot: each corner becomes a bend. */
    round(K, l) {
      const out = [l[0]]; for (let i = 1; i < l.length - 1; i++) {
        const [a, p, b] = [l[i - 1], l[i], l[i + 1]], ga = Math.hypot(a[0] - p[0], a[1] - p[1]), gb = Math.hypot(b[0] - p[0], b[1] - p[1]); let c = Math.min(K.bend, ga / 2, gb / 2), arc;
        for (;; c /= 2) { const q = [p[0] + (a[0] - p[0]) * c / ga, p[1] + (a[1] - p[1]) * c / ga], s = [p[0] + (b[0] - p[0]) * c / gb, p[1] + (b[1] - p[1]) * c / gb]; arc = [0, 1, 2, 3, 4, 5, 6].map((n) => { const u = n / 6, v = 1 - u; return [0, 1].map((k) => v * v * q[k] + 2 * u * v * p[k] + u * u * s[k]); }); if (c < 0.05 || arc.every((o) => this.fits(K, o[0], o[1]))) break; } out.push(...arc);
      } out.push(l[l.length - 1]); return out;
    },
    /* The round: to and fro along the longest straight line where he stands, on the level if he can. */
    patrol(L, K) {
      const [x, z] = L.at, y = this.floor(K, x, z), end = (a) => { let d = 0; while (d < K.beat.far && this.fits(K, x + Math.cos(a) * (d + 0.1), z + Math.sin(a) * (d + 0.1)) && Math.abs(this.floor(K, x + Math.cos(a) * (d + 0.1), z + Math.sin(a) * (d + 0.1)) - y) < 0.05) d += 0.1; return [d, [x + Math.cos(a) * d, z + Math.sin(a) * d]]; };
      let best = null, top = -1; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, p = end(a), q = end(a + Math.PI), n = p[0] + q[0] - 0.02 * Math.min(i, 12 - i); if (n > top + 1e-9) { top = n; best = p[0] >= q[0] ? [p[1], q[1], 0] : [q[1], p[1], 0]; } } L.beat = best;   // from left to right first: that is how he is seen best
    },
    march(L, K, dt) { if (!L.beat) { this.patrol(L, K); L.halt = 0; } if ((L.halt = Math.max(0, L.halt - dt)) > 0) return; const d = K.beat.pace * dt, to = L.beat[L.beat[2]], g = Math.hypot(to[0] - L.at[0], to[1] - L.at[1]); if (g <= d) { L.at = to.slice(); L.beat[2] = 1 - L.beat[2]; L.halt = K.beat.halt; } else L.at = L.at.map((v, i) => v + (to[i] - v) * d / g); },
    spot(L, K) { return [L.at[0], this.floor(K, L.at[0], L.at[1]), L.at[1]]; },
    free(L, K) { return K.hides.filter((h) => !L.items[h] && !(L.toss && L.toss.to === h)); },
    /* No round without his spear, and it stands at his post: he runs back for it, by himself once his search is over, or when the player touches it. However far he is, he is never long. */
    fetch(L, K) { const r = this.route(L, K, 'poste'); L.body = 'fetch'; L.goal = L.near = ''; L.way = r.way; L.fast = Math.max(K.dash[0], r.d / K.dash[1]); },
    /* What the player asks: run to a place, throw what he holds, take his spear and go back to his round. */
    act(L, K, what, id) {
      if (L.lost) return ''; if (what === 'round') { if (['round', 'fetch', 'stun', 'scare'].indexOf(L.body) >= 0) return ''; if (L.hold) return lessonSay(L, 'armed'); this.fetch(L, K); return 'round'; }
      if (what !== 'hide' || id !== 'athena' && K.hides.indexOf(id) < 0) return ''; if (L.body === 'stun' || L.body === 'scare') return ''; if (L.hold && id !== 'athena') return this.cast(L, K, id); L.goal = id; this.leave(L, K); return 'go';
    },
    /* How likely he is to miss a place, from where he stands: he is clumsy, and worse from afar. */
    odds(L, K, id) { const p = this.spot(L, K), q = K.map[id]; const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return d < 0.8 ? 0 : Math.min(K.miss.most, K.miss.base + K.miss.far * d); },
    cast(L, K, id) {
      if (L.toss || L.god === 'look' || L.body === 'stun') return ''; if (L.seen[id] && L.items[id]) return lessonSay(L, 'full'); const free = this.free(L, K), l = free.filter((h) => h !== id).sort((a, b) => this.gap(K, id, a) - this.gap(K, id, b)).slice(0, K.miss.near), miss = L.rng() < this.odds(L, K, id) || free.indexOf(id) < 0;
      this.fling(L, K, miss ? l[Math.floor(L.rng() * l.length)] : id, false); L.toss.aim = id; L.toss.miss = miss; L.goal = ''; L.way = []; if (L.body !== 'round') L.body = 'idle'; return 'toss';
    },
    leave(L, K) { L.way = this.route(L, K, L.goal).way; L.near = ''; L.body = 'sneak'; L.wait = 0; },
    fling(L, K, to, far) { L.toss = { item: L.hold, to: to, t: 0, far: far, from: this.spot(L, K) }; if (far) L.flew = L.hold; L.hold = ''; },
    /* Zeus looks. What does he see? late: K.slip s after he has turned his head, the time left to someone on his last steps to the spear. */
    look(L, K, late) {
      L.caught = ''; if (L.body === 'fetch' && !L.toss && !late) return; L.caught = L.hold ? 'piece' : L.toss ? 'air' : L.body !== 'round' ? 'feet' : ''; if (!L.caught) return; L.goal = ''; L.way = [];
      if (L.caught === 'piece') { this.land(L); const free = this.free(L, K), far = free.filter((h) => K.far.indexOf(h) >= 0 && this.route(L, K, h).d > 5), l = far.length ? far : free; this.fling(L, K, l[Math.floor(L.rng() * l.length)], true); this.lose(L, K); lessonSay(L, 'caught'); return; }
      if (L.caught === 'air') { L.flew = L.toss.item; this.lose(L, K); lessonSay(L, 'air'); return; }
      if (++L.eyes >= K.eyes) { this.lose(L, K); lessonSay(L, 'bolt'); return; } lessonSay(L, 'feet', { again: L.eyes }); L.body = 'scare'; L.stun = K.scare; L.left = Math.max(L.left, K.scare + 0.4);
    },
    land(L) { const T = L.toss; if (T) { L.items[T.to] = T.item; L.seen[T.to] = true; L.toss = null; } return T; },
    /* Struck by a small bolt: this round is over. */
    lose(L, K) { L.lost = L.caught; L.eyes = K.eyes; L.body = 'stun'; L.stun = K.stun; },
    step(L, K, dt) {
      const r = (l) => l[0] + L.rng() * (l[1] - l[0]); L.t += dt;
      if (L.toss && (L.toss.t += dt) >= K.toss) { const T = this.land(L); if (T.aim && L.god !== 'look') lessonSay(L, T.miss ? 'missed' : 'landed', { piece: T.item }); }
      if (L.stun > 0 && (L.stun -= dt) <= 0) { if (L.lost) { L.done = true; L.body = 'idle'; if (L.lost === 'piece') lessonSay(L, 'thrown', { piece: L.flew }); return; } L.stun = 0; }
      if (L.lost) return; if (L.body === 'scare' && !L.stun && L.god !== 'look') this.fetch(L, K);   // he does not move a finger before Zeus turns away
      L.left -= dt;
      if (L.left <= 0) {
        if (L.god === 'away') { L.god = 'warn'; L.left = L.why === 'feinte' ? K.feint.warn : K.warn; lessonSay(L, 'warn', { hold: !!L.hold, round: L.body === 'round' || L.body === 'fetch' }); return; }   // what he finds or brings back waits for the next step: nothing speaks over the warning
        else if (L.god === 'warn') { L.god = 'look'; L.left = r(K.look); L.slip = 0; this.look(L, K); }
        else {
          L.god = 'away'; const feint = L.got.length > 0 && L.why !== 'feinte' && L.rng() < K.feint.odds, l = Object.keys(K.away).filter((w) => w !== L.last); L.why = feint ? 'feinte' : l[Math.floor(L.rng() * l.length)]; if (!feint) L.last = L.why;
          L.left = feint ? K.feint.away : r(K.away[L.why]); lessonSay(L, 'go', { why: L.why });
        }
      }
      if (L.god !== 'look' || L.body === 'round' || L.body === 'scare') L.slip = 0; else if ((L.slip += dt) > K.slip) { L.slip = 0; this.look(L, K, true); if (L.lost || L.body === 'scare') return; }   // sent off while Zeus looks
      if (L.body === 'search' && (L.wait -= dt) <= 0) this.find(L, K, L.near);
      else if (L.body === 'fetch') { if (this.advance(L, L.fast * dt)) { L.body = 'round'; L.halt = K.beat.halt; } } else if (L.body === 'sneak') this.move(L, K, (L.hold ? K.load : K.speed) * dt); else if (L.body === 'round' && !L.toss) this.march(L, K, dt);
    },
    /* d further on his way. Is he there? */
    advance(L, d) { while (L.way.length) { const to = L.way[0], g = Math.hypot(to[0] - L.at[0], to[1] - L.at[1]); if (d < g) { L.at = L.at.map((v, i) => v + (to[i] - v) * d / g); return false; } d -= g; L.at = to.slice(); L.way.shift(); } return true; },
    move(L, K, d) {
      if (!this.advance(L, d)) return; const id = L.near = L.goal; if (id === 'athena') { L.goal = ''; this.fetch(L, K); if (L.hold) { const p = L.hold; L.hold = ''; L.got.push(p); if (L.got.length >= K.pieces.length) L.done = true; lessonSay(L, 'home', { piece: p }); } else lessonSay(L, 'nothing'); return; }
      L.body = 'search'; L.wait = K.search;
    },
    find(L, K, id) {
      const it = L.items[id] || ''; L.goal = ''; L.seen[id] = true; if (it && K.junk.indexOf(it) < 0) L.body = 'idle'; else this.fetch(L, K);   // his arms full, he waits there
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
  /* THE SONG OF AMALTHEA. The hide of the goat is a drum. She bleats a rhythm, the player gives it back: the middle for a long syllable, the edge for a short one, which lasts half as long. They are the feet of Greek verse, and the last line is a line of the Iliad.
     teach: first, the two blows, one at a time and with all the time in the world ; none once they are known. verse, line: where the song is ; idle: she waits to be listened to before each verse, and the skin can be struck for nothing ; t: s since the line began ; e: s of a short syllable, n: how many the line lasts ; call: when she begins, none if they play together ; play: when the player does ; end: when it is judged.
     notes: { k: '-' or 'u', slot: when, in short syllables, at: in s, done: '', 'gold' right on time, 'good', 'off' the other way of striking, 'miss' } ; strays: blows for nothing, slip: why the last one was: early, late, extra ; the word after a line that failed says why: off, time, miss, or none if nothing was struck ; faults: lines missed in this verse ; slow: times a verse was begun again: she slows down, and forgives more.
     Once she is silent the song waits: the first blow, in the right place, sets it going again (waits). Only the last line, sung together, does not wait: it is counted in.
     lag: how late the player strikes, through the ear, the hand and the network: learnt from the blows (errs), and taken off. */
  chant: {
    start(L, K, rng) { Object.assign(L, { rng: rng, teach: 0, verse: 0, slow: 0, lag: K.lag[0], errs: [], hit: -9, turn: 0 }); this.open(L, K); },
    open(L, K) { L.line = 0; L.faults = 0; this.line(L, K, 0); L.idle = true; },
    line(L, K, t) {
      const V = K.verses[L.verse], P = V.lines[L.line], e = 30 / (V.bpm * (1 - K.ease * this.kind(L))), first = (P.count || (L.line ? K.lead : K.count)) * e; let s = 0; const notes = P.beat.split('').map((k) => { const o = { k: k, slot: s, at: 0, done: '' }; s += k === '-' ? 2 : 1; return o; });
      Object.assign(L, { t: t, e: e, n: s, call: P.together ? null : first, play: P.together ? first : first + (s + K.gap) * e, notes: notes, strays: 0, hit: -9, turn: L.turn + 1 }); for (const o of notes) o.at = L.play + o.slot * e; L.end = L.play + (s + K.tail) * e;
    },
    waits: (L) => !L.idle && !L.done && L.call != null && !L.notes[0].done && L.t >= L.call + L.n * L.e - 1e-6,
    kind: (L) => Math.min(3, L.slow),
    /* The first line of all is wide open: it is where the lag is learnt. It is a trial too: missed, it costs nothing. */
    wide: (L) => L.verse === 0 && L.line === 0, window(L, K) { const w = K.near + K.more * this.kind(L); return this.wide(L) ? K.wide : [L.lag - w, L.lag + w]; },
    step(L, K, dt) { if (L.idle) return; L.t += dt; if (this.waits(L)) { L.t = Math.min(L.t, L.play - K.hold); return; } const w = this.window(L, K); for (const o of L.notes) if (!o.done && L.t > o.at + w[1]) o.done = 'miss'; if (L.t >= L.end) this.judge(L, K); },
    judge(L, K) {
      const n = (k) => L.notes.filter((o) => o.done === k).length, right = n('gold') + n('good'), all = L.notes.length, over = L.t - L.end, V = K.verses[L.verse]; L.full = right === all && !L.strays;
      if ((right + K.off * n('off') - 0.5 * L.strays) / all < K.pass - K.mercy * this.kind(L)) {
        const off = n('off'), miss = n('miss'), own = { why: miss === all && !L.strays ? 'none' : off && off >= miss ? 'off' : L.strays ? 'time' : 'miss' }; if (this.wide(L)) { this.line(L, K, over); return lessonSay(L, 'slack', own); }
        if (++L.faults >= K.faults) { L.slow++; this.open(L, K); return lessonSay(L, 'again', own); } this.line(L, K, over); return lessonSay(L, 'slack', own);
      }
      if (++L.line < V.lines.length) { this.line(L, K, over); return lessonSay(L, L.full ? 'full' : 'good'); }
      if (++L.verse >= K.verses.length) { L.verse--; L.line--; L.done = true; return lessonSay(L, 'song'); } this.open(L, K); return lessonSay(L, 'verse');
    },
    act(L, K, what, id) {
      if (what === 'listen' && L.idle && L.teach == null) { L.idle = false; L.t = 0; return 'begin'; } if (what !== 'strike' || id !== 'doum' && id !== 'tac') return '';
      if (L.teach != null) { if (id !== K.teach[L.teach]) return lessonSay(L, 'other'); if (++L.teach >= K.teach.length) L.teach = null; return lessonSay(L, 'taught'); } if (L.idle) return 'free'; if (this.waits(L)) { if (id !== (L.notes[0].k === '-' ? 'doum' : 'tac')) return 'wrong'; L.hit = L.t = L.play; L.notes[0].done = 'gold'; return 'gold'; } if (L.t - L.hit < K.rest) return ''; L.hit = L.t;
      const w = this.window(L, K), mid = (w[0] + w[1]) / 2, c = L.notes.filter((o) => !o.done && L.t >= o.at + w[0] && L.t <= o.at + w[1]).sort((a, b) => Math.abs(L.t - a.at - mid) - Math.abs(L.t - b.at - mid))[0]; if (!c) { if (L.t < L.play + w[0] || L.t > L.end - L.e) return 'free'; const q = L.notes.slice().sort((a, b) => Math.abs(L.t - a.at - mid) - Math.abs(L.t - b.at - mid))[0]; L.slip = q.done && q.done !== 'miss' ? 'extra' : L.t < q.at + mid ? 'early' : 'late'; L.strays++; return 'stray'; }
      const d = L.t - c.at, lim = (v) => Math.max(K.lag[1], Math.min(K.lag[2], v)); c.done = id !== (c.k === '-' ? 'doum' : 'tac') ? 'off' : Math.abs(d - L.lag) <= K.fine ? 'gold' : 'good';
      if (this.wide(L)) { L.errs.push(d); const l = L.errs.slice().sort((a, b) => a - b); L.lag = lim(l[l.length >> 1]); } else L.lag = lim(L.lag + K.learn * (d - L.lag)); return c.done;
    },
  },
  /* MEDUSA. He walks backwards and looks at her in the shield. The player turns it to keep her in its middle: out of the ring for too long, he would have to look back, and that is the end of him.
     hx, hy: where the hand leads the shield ; gx, gy: how far the heavy shield has drifted ; so gx - hx, gy - hy is where she shows, 1 on the edge of the ring ; d: how near she has come, 0 to 1: she walks towards him (js3d/athena3d.js, prowl) ; out: s out of the ring ; near: she is within reach, and the player strikes. */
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
      if (what === 'strike') { if (!L.near) return L.on ? lessonSay(L, 'soon') : ''; if (Math.hypot(L.gx - L.hx, L.gy - L.hy) <= K.blow) { L.done = true; return 'strike'; } return lessonSay(L, 'missed'); }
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

/* Against Eris (docs/20 « Les leçons d'Éris »). Words, screens and things: js3d/discorde3d.js. */
Object.assign(LESSON_RULES, {
  /* THE APPLE, after the fable of Heracles and Athena (Perry 316): each blow makes it grow, and it shrinks when nobody touches it. Meanwhile Eris tempts the player with buttons (K.baits): each one is a blow. Nothing else counts as one.
     size ; quiet: s since the last blow ; hits ; bait: the one that shows, left: s ; shown: how many have been shown since the last blow. */
  pomme: {
    start(L, K) { Object.assign(L, { size: K.size[0], quiet: -K.first, hits: 0, bait: '', left: 0, shown: 0 }); },
    end(L, K) { L.size = K.size[1]; L.bait = ''; },
    act(L, K, what, id) {
      if (what !== 'hit' && (what !== 'bait' || id !== L.bait || !id)) return ''; L.size = Math.min(K.size[2], L.size + K.grow); L.quiet = 0; L.hits++; L.bait = ''; L.shown = 0; lessonSay(L, what, { of: id || '' }); return what;
    },
    step(L, K, dt) {
      L.quiet += dt; if (L.bait && (L.left -= dt) <= 0) { const of = L.bait; L.bait = ''; lessonSay(L, 'held', { of: of }); } const b = K.baits[L.shown]; if (b && !L.bait && L.quiet >= b[1]) { L.bait = b[0]; L.left = b[2]; L.shown++; }
      if (L.quiet >= K.calm && (L.size = Math.max(K.size[1], L.size - K.melt * dt)) <= K.size[1]) { L.bait = ''; L.done = true; }
    },
  },
  /* THE WEDDING FEAST. The table is laid in any order ; two cups change places until no two rivals sit side by side, then the guests are called. seats: who sits where, around the table ; held: the seat of the cup that was touched, or -1 ; r: the table ; fights: failures at this one ; rest: s before the next one. */
  banquet: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0 }); this.lay(L, K); },
    end(L, K) { L.r = K.tables.length; L.rest = 0; },
    lay(L, K) { const T = K.tables[L.r]; for (let i = 0; i < 60; i++) { L.seats = lessonMix(L.rng, T.guests); if (this.trouble(L, K).length >= 3) break; } L.held = -1; L.fights = 0; L.rest = 0; },
    foes: (K, a, b) => K.grudges.some((g) => (g[0] === a && g[1] === b) || (g[0] === b && g[1] === a)),
    /* The seats whose guest cannot bear the next one, and -1 when the wish is not granted. */
    trouble(L, K) { const s = L.seats, n = s.length, w = K.tables[L.r].wish, out = s.map((a, i) => (this.foes(K, a, s[(i + 1) % n]) ? i : -2)).filter((i) => i >= 0); if (w) { const d = Math.abs(s.indexOf(w[0]) - s.indexOf(w[1])); if (d !== 1 && d !== n - 1) out.push(-1); } return out; },
    act(L, K, what, id) {
      if (L.rest > 0) return ''; const s = L.seats, n = s.length, swap = (a, b) => { [s[a], s[b]] = [s[b], s[a]]; L.held = -1; return 'swap'; };
      if (what === 'seat') { const i = +id; if (!(i >= 0 && i < n)) return ''; if (L.held < 0) { L.held = i; return 'pick'; } if (L.held === i) { L.held = -1; return 'drop'; } return swap(L.held, i); }
      if (what === 'swap') { const [a, b] = String(id).split('.').map(Number); return a !== b && s[a] && s[b] ? swap(a, b) : ''; }
      if (what !== 'call') return ''; L.held = -1; const t = this.trouble(L, K); if (t.length) { const i = t[0], j = i < 0 ? s.indexOf('hera') : i; L.fights++; return lessonSay(L, i < 0 ? 'sulk' : 'fight', { i: j, j: i < 0 ? s.indexOf('zeus') : (i + 1) % n, a: s[j], b: i < 0 ? 'zeus' : s[(i + 1) % n], all: t.length }); }
      L.rest = K.rest; return lessonSay(L, 'peace');
    },
    step(L, K, dt) { if (!(L.rest > 0) || (L.rest -= dt) > 0) return; if (++L.r >= K.tables.length) { L.done = true; return; } this.lay(L, K); lessonSay(L, 'next'); },
  },
  /* THE TRUCE. Wine is poured to the ground in a steady stream: as long as it runs, the two soldiers lower their arms ; the emptier the jug, the further it must lean. to: where the hand wants the jug, 0 to 1 ; lean: where it is ; wine: left in the jug ; flow: 0 to 1 ; t: s of good stream ; gap: s since it was last good ; calm: they have lowered their arms ; r: the libation ; rest: s before the next one. */
  treve: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0 }); this.fill(L, K); },
    end(L, K) { L.r = K.cups.length; L.calm = true; L.rest = 0; },
    fill(L, K) { Object.assign(L, { to: 0, lean: 0, wine: 1, flow: 0, t: 0, gap: 9, calm: false, rest: 0, next: K.cups[L.r].every }); },
    act(L, K, what, x) { if (what !== 'lean' || L.rest > 0 || !(x === x)) return ''; L.to = Math.max(0, Math.min(1, +x)); return 'lean'; },
    step(L, K, dt) {
      const C = K.cups[L.r]; if (L.rest > 0) { L.lean += (0 - L.lean) * Math.min(1, dt * 5); L.flow = 0; if ((L.rest -= dt) > 0) return; if (L.empty) { this.fill(L, K); L.empty = false; return; } if (++L.r >= K.cups.length) { L.done = true; return; } this.fill(L, K); lessonSay(L, 'next'); return; }
      L.lean += (L.to - L.lean) * Math.min(1, dt * K.turn);
      if (C.bump && !L.calm && L.t > 0 || C.bump && L.flow > 0) { if ((L.next -= dt) <= 0) { L.next = C.every * (0.8 + 0.4 * L.rng()); const d = (L.rng() < 0.5 ? -1 : 1) * C.bump; L.lean = Math.max(0, Math.min(1, L.lean + d)); lessonSay(L, 'bump', { d: d }); } }
      const lip = K.lip[0] + (K.lip[1] - K.lip[0]) * (1 - L.wine); L.flow = L.wine > 0 ? Math.max(0, Math.min(1, (L.lean - lip) / K.full)) : 0; L.wine = Math.max(0, L.wine - L.flow * C.drain * dt);
      const was = L.calm; L.good = L.flow >= C.band[0] && L.flow <= C.band[1]; if (L.good) { L.gap = 0; L.t += dt; L.calm = true; } else { L.gap += dt; if (L.gap > K.grace) { L.calm = false; L.t = Math.max(0, L.t - K.lost * dt); } }
      if (was && !L.calm) lessonSay(L, L.flow > C.band[1] ? 'flood' : 'broke'); if (L.t >= C.need) { L.rest = K.rest; L.calm = true; lessonSay(L, 'peace'); } else if (L.wine <= 0) { L.rest = K.rest; L.calm = false; L.empty = true; lessonSay(L, 'empty'); }
    },
  },
});
