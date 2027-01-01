/* =====================================================================
 * Myths Fight — lessons-naimisha.js
 * The lessons of the storyteller, in the forest of Naimisha (docs/20 « Les cinq autres quêtes de Naimisha »): fifteen small games against Indra, Shiva, Durga, Vishnu and Brahma. For each god: one to think, one to aim, one to move.
 * Same shape as js/lessons.js, which must be loaded first: start(L, K, rng), step(L, K, dt), act(L, K, what, id). Numbers: LESSONS (js/data.js). Drawing and hands: js3d/naimisha-stage.js ; words: js3d/naimisha-tales.js.
 * L.r: the round ; L.right: it is solved, and stays on the screen until the player goes on ('next') ; L.on: false until the first gesture, nothing moves before.
 * ===================================================================== */
const clothClamp = (v, a, b) => Math.max(a, Math.min(b, v)), clothPair = (id) => (Array.isArray(id) && id.length === 2 && id.every(Number.isFinite) ? id : null), clothIn = (rng, l) => l[0] + rng() * (l[1] - l[0]);
/* The round is solved: everything stays until 'next'. again: lays out the next round. */
function clothNext(L, K, R) { if (!L.right) return ''; if (L.r + 1 >= K.rounds.length) { L.done = true; return 'next'; } L.right = false; L.r++; R.lay(L, K); return 'next'; }   // the last round stays the one on show

/* What each animal knows of the cloud, a and c being squares of a field n wide. */
const SKY_FAR = (a, c, n) => Math.max(Math.abs(a % n - c % n), Math.abs(Math.floor(a / n) - Math.floor(c / n)));
const SKY_SIGNS = { paon: (a, c, n) => a % n === c % n || Math.floor(a / n) === Math.floor(c / n), grenouille: (a, c, n) => SKY_FAR(a, c, n) <= 1, fourmis: (a, c, n) => SKY_FAR(a, c, n) <= 2 };
/* The squares that agree with every animal ; none of them stands under the cloud itself. */
function skyWhere(n, beasts) { const l = []; for (let c = 0; c < n * n; c++) if (beasts.every((b) => b.at !== c && SKY_SIGNS[b.k](b.at, c, n) === b.on)) l.push(c); return l; }

/* Every way to fill a bar of n beats with short (1) and long (2) strokes. */
function metreWays(n) { return n === 0 ? [[]] : n < 0 ? [] : metreWays(n - 1).map((w) => [1].concat(w)).concat(metreWays(n - 2).map((w) => [2].concat(w))); }

/* Every way to answer the weapons: a shape that resists each one, never twice in a row, each used as often as `uses` says (or as often as one likes). */
function giftWays(weapons, uses, max) {
  const F = FEATS.formes.forms, ids = Object.keys(F), out = [], now = [], left = uses && Object.assign({}, uses);
  (function go(i) { if (out.length >= max) return; if (i === weapons.length) { out.push(now.slice()); return; } for (const f of ids) { if (f === now[i - 1] || (left && !left[f]) || typeMult(weapons[i][1], F[f]) >= 1) continue; now.push(f); if (left) left[f]--; go(i + 1); now.pop(); if (left) left[f]++; } })(0);
  return out;
}

/* Every way to lay the squares on the field, trees left alone ; two squares of the same size are the same. Stops at `max`. */
function plotFits(n, used, at, s) { const x = at % n, y = Math.floor(at / n); if (x + s > n || y + s > n) return false; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (used[at + j * n + i]) return false; return true; }
function plotFill(n, used, at, s, v) { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) used[at + j * n + i] = v; }
function plotWays(n, trees, sizes, max) {
  const used = Array(n * n).fill(0), l = sizes.slice().sort((a, b) => b - a), at = []; for (const t of trees) used[t] = 1; let count = 0;
  (function go(i) { if (count >= max) return; if (i === l.length) { count++; return; } for (let c = l[i] === l[i - 1] ? at[i - 1] + 1 : 0; c < n * n; c++) if (plotFits(n, used, c, l[i])) { plotFill(n, used, c, l[i], 1); at[i] = c; go(i + 1); plotFill(n, used, c, l[i], 0); } })(0);
  return count;
}

/* The three ways to recite, two words by two: one after the other (krama), there and back (jata), and the bell, which adds a third word (ghana). Gives the groups, each a list of words by their number. */
function reciteGroups(mode, n) {
  const g = []; for (let i = 0; i + 1 < n; i++) { const a = i, b = i + 1, c = i + 2; if (mode === 'krama') g.push([a, b]); else if (mode === 'jata') g.push([a, b, b, a, a, b]); else if (c < n) g.push([a, b, b, a, a, b, c, c, b, a, a, b, c]); } return g;
}

/* A burning figure of the ring of Shiva, on a disc of radius 1. True when it touches the point. */
function ringBurns(f, x, y) {
  if (f.k === 'disc') return Math.hypot(x - f.x, y - f.y) < f.r; const d = Math.hypot(x, y); if (f.k === 'ring') return d >= f.r[0] && d <= f.r[1];
  if (f.k === 'lane') return Math.abs(x * Math.cos(f.a) + y * Math.sin(f.a) - f.off) < f.w;
  let a = (Math.atan2(y, x) - f.a) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a < f.w;   // wedge: from a, w wide
}

Object.assign(LESSON_RULES, {
  /* --- INDRA --- */
  /* READ THE SKY. A field in squares, a cloud nobody sees, and animals that tell where it is, by what they do or do not. marks: 0 nothing, 1 a stone (not here) ; pick: where the shelter is. Each field has one answer only, and needs every animal. */
  ciel: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) {
      const R = K.rounds[L.r], n = R.n, kinds = Object.keys(SKY_SIGNS); L.n = n; L.marks = Array(n * n).fill(0); L.pick = -1; L.liar = -1;
      for (;;) {
        const cells = lessonMix(L.rng, Array.from({ length: n * n }, (_, i) => i)), cloud = cells[0], b = cells.slice(1, 1 + R.beasts).map((at, i) => { const k = kinds[i % kinds.length]; return { k: k, at: at, on: SKY_SIGNS[k](at, cloud, n) }; });
        if (skyWhere(n, b).length !== 1 || b.some((q) => skyWhere(n, b.filter((o) => o !== q)).length === 1) || b.filter((q) => q.on).length > R.loud) continue; L.cloud = cloud; L.beasts = b; return;
      }
    },
    step() {},
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); if (L.right) return ''; const i = +id;
      if (what === 'mark') { if (!(i >= 0 && i < L.n * L.n) || L.beasts.some((b) => b.at === i)) return ''; L.liar = -1; if (L.pick === i) { L.pick = -1; return 'clear'; } if (L.marks[i]) { L.marks[i] = 0; L.pick = i; return 'pick'; } L.marks[i] = 1; return 'stone'; }
      if (what !== 'here' || L.pick < 0) return ''; if (L.pick === L.cloud) { L.right = true; return lessonSay(L, 'right'); }
      L.liar = L.beasts.findIndex((b) => SKY_SIGNS[b.k](b.at, L.pick, L.n) !== b.on); return lessonSay(L, 'wrong', { of: L.beasts[L.liar].k, on: L.beasts[L.liar].on });
    },
  },
  /* GATHER. The cowherd runs where the hand leads ; the calves he touches follow in a line, and are safe under the hill. Lightning warns, then falls: the line breaks where it strikes. The longer the line, the slower he goes.
     way: where he has been, the line follows it ; s: of a calf: 'loose', 'line' or 'home'. */
  troupeau: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) {
      const R = K.rounds[L.r]; Object.assign(L, { on: false, me: { x: K.hill[0], y: K.hill[1] + 1.2 }, to: null, stun: 0, line: [], way: [], bolts: [], next: 1.2, calves: [] });
      for (let i = 0; i < R.n; i++) { let x, y; do { x = clothIn(L.rng, [0.8, K.field[0] - 0.8]); y = clothIn(L.rng, [0.8, K.field[1] - 0.8]); } while (Math.hypot(x - K.hill[0], y - K.hill[1]) < K.hill[2] + 1.6 || L.calves.some((c) => Math.hypot(c.x - x, c.y - y) < 1.1)); L.calves.push({ x: x, y: y, tx: x, ty: y, wait: clothIn(L.rng, [0.5, 2]), s: 'loose', face: 1 }); }
    },
    home: (L) => L.calves.filter((c) => c.s === 'home').length,
    scatter(L, K, from) { const gone = L.line.splice(from); for (const i of gone) { const c = L.calves[i], a = L.rng() * Math.PI * 2; c.s = 'loose'; c.tx = clothClamp(c.x + Math.cos(a) * K.flee, 0.6, K.field[0] - 0.6); c.ty = clothClamp(c.y + Math.sin(a) * K.flee, 0.6, K.field[1] - 0.6); c.scared = K.scared; } return gone.length; },
    step(L, K, dt) {
      if (!L.on || L.right) return; const R = K.rounds[L.r], m = L.me; L.stun = Math.max(0, L.stun - dt);
      if (L.to && !L.stun) { const dx = L.to[0] - m.x, dy = L.to[1] - m.y, d = Math.hypot(dx, dy), v = Math.min(d, (K.speed - K.heavy * L.line.length) * dt); if (d > 0.02) { m.x += dx / d * v; m.y += dy / d * v; if (Math.abs(dx) > 0.1) m.face = dx < 0 ? -1 : 1; m.run = v / dt; } else m.run = 0; } else m.run = 0;
      const w = L.way; if (!w.length || Math.hypot(w[0][0] - m.x, w[0][1] - m.y) > 0.1) { w.unshift([m.x, m.y]); if (w.length > 200) w.pop(); }
      L.line.forEach((i, k) => { const c = L.calves[i], p = w[Math.min(w.length - 1, Math.round((k + 1) * K.gap / 0.1))], q = Math.min(1, dt * 9); if (Math.abs(p[0] - c.x) > 0.02) c.face = p[0] < c.x ? -1 : 1; c.x += (p[0] - c.x) * q; c.y += (p[1] - c.y) * q; });
      L.calves.forEach((c, i) => {
        if (c.s !== 'loose') return; c.scared = Math.max(0, (c.scared || 0) - dt); const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), v = Math.min(d, (c.scared ? K.bolt : K.graze) * dt); if (d > 0.05) { c.x += dx / d * v; c.y += dy / d * v; c.face = dx < 0 ? -1 : 1; } else if ((c.wait -= dt) <= 0) { c.wait = clothIn(L.rng, [1, 3]); c.tx = clothClamp(c.x + clothIn(L.rng, [-1.5, 1.5]), 0.6, K.field[0] - 0.6); c.ty = clothClamp(c.y + clothIn(L.rng, [-1.2, 1.2]), 0.6, K.field[1] - 0.6); }
        if (!c.scared && !L.stun && Math.hypot(c.x - m.x, c.y - m.y) < K.reach) { c.s = 'line'; L.line.push(i); lessonSay(L, 'join'); }
      });
      if (Math.hypot(m.x - K.hill[0], m.y - K.hill[1]) < K.hill[2] && L.line.length) { for (const i of L.line) L.calves[i].s = 'home'; const n = L.line.length; L.line = []; lessonSay(L, 'safe', { of: n }); if (this.home(L) >= R.n) { L.right = true; L.bolts = []; lessonSay(L, 'right'); return; } }
      if ((L.next -= dt) <= 0) { L.next = clothIn(L.rng, R.every); const a = L.rng() < R.aim, x = a ? m.x + clothIn(L.rng, [-0.9, 0.9]) : clothIn(L.rng, [0.6, K.field[0] - 0.6]), y = a ? m.y + clothIn(L.rng, [-0.9, 0.9]) : clothIn(L.rng, [0.6, K.field[1] - 0.6]); if (Math.hypot(x - K.hill[0], y - K.hill[1]) > K.hill[2] + 0.4) L.bolts.push({ x: x, y: y, t: 0 }); }
      for (const b of L.bolts) {
        const was = b.t; b.t += dt; if (was >= K.warn || b.t < K.warn) continue; const near = (q) => Math.hypot(q.x - b.x, q.y - b.y) < K.r;
        if (near(m)) { L.stun = K.stun; this.scatter(L, K, 0); lessonSay(L, 'struck'); continue; } const k = L.line.findIndex((i) => near(L.calves[i])); if (k >= 0) { this.scatter(L, K, k); lessonSay(L, 'broken'); } else lessonSay(L, 'bolt');
      }
      L.bolts = L.bolts.filter((b) => b.t < K.warn + 0.35);
    },
    act(L, K, what, id) { if (what === 'next') return clothNext(L, K, this); const p = clothPair(id); if (what !== 'lead' || !p || L.right) return ''; L.on = true; L.to = [clothClamp(p[0], 0.3, K.field[0] - 0.3), clothClamp(p[1], 0.3, K.field[1] - 0.3)]; return what; },
  },
  /* THE STAFF. Krishna holds the hill ; the staff of the pupil goes along with it, and the rain moves its weight about. c: where the weight is, never shown ; p: the foot of the staff ; the hill leans towards the weight, by their distance. strain: at 1 the hill slips, and the day begins again. */
  baton: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, on: false, p: [0, 0], to: [0, 0] }); this.day(L, K); },
    day(L, K) { L.t = 0; L.strain = 0; L.c = [L.p[0], L.p[1]]; this.aim(L, K); },
    aim(L) { const a = L.rng() * Math.PI * 2, d = 0.35 + 0.55 * L.rng(); L.goal = [Math.cos(a) * d, Math.sin(a) * d]; },
    lean: (L) => [L.c[0] - L.p[0], L.c[1] - L.p[1]],
    step(L, K, dt) {
      if (!L.on) return; const go = (a, b, v) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), m = Math.min(d, v * dt); if (d > 0) { a[0] += dx / d * m; a[1] += dy / d * m; } return d; };
      go(L.p, L.to, K.hand); if (go(L.c, L.goal, K.drift[0] + (K.drift[1] - K.drift[0]) * L.r / (K.days - 1)) < 0.06) this.aim(L);
      const [x, y] = this.lean(L), d = Math.hypot(x, y); L.strain = clothClamp(L.strain + (d > K.slack ? (d - K.slack) * K.slip : -K.rest) * dt, 0, 1);
      if (L.strain >= 1) { this.day(L, K); lessonSay(L, 'slipped'); } else if ((L.t += dt) >= K.day) { L.t = 0; if (++L.r >= K.days) L.done = true; else lessonSay(L, 'day', { of: L.r }); }
    },
    act(L, K, what, id) { const p = clothPair(id); if (what !== 'lead' || !p) return ''; const d = Math.max(1, Math.hypot(p[0], p[1])); L.on = true; L.to = [p[0] / d, p[1] / d]; return what; },
  },

  /* --- SHIVA --- */
  /* COUNT. Every way to fill a bar with short and long strokes ; then how many there would be for one more beat, without writing them. found: bars already played ; bar: the one in hand ; last: the one just played. */
  metres: {
    start(L, K) { L.r = 0; this.lay(L, K); },
    lay(L, K) { const R = K.rounds[L.r]; L.bar = []; L.found = []; L.last = null; L.ask = !!R.ask; L.n = R.beats; L.all = metreWays(L.n).length; },
    step() {},
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); if (L.right) return ''; const v = +id;
      if (L.ask) { if (what !== 'say') return ''; if (v !== L.all) return lessonSay(L, 'count', { of: v }); L.right = true; return lessonSay(L, 'right'); }
      const sum = L.bar.reduce((a, b) => a + b, 0); if (what === 'undo') return L.bar.length ? (L.bar.pop(), what) : ''; if (what !== 'beat' || (v !== 1 && v !== 2)) return ''; if (sum + v > L.n) return lessonSay(L, 'long');
      L.bar.push(v); if (sum + v < L.n) return what; const s = L.bar.join(''); L.last = L.bar; L.bar = []; if (L.found.some((f) => f.join('') === s)) return lessonSay(L, 'twice'); L.found.push(L.last); if (L.found.length < L.all) return lessonSay(L, 'found'); L.right = true; return lessonSay(L, 'right');
    },
  },
  /* SILENCE. The drum gives the pace, then is silent ; one strikes when it should come back. Nothing starts before the player asks for it. t: s since the first beat ; off: how far the last blow was, in s ; show: s the answer stays. */
  silence: {
    start(L) { Object.assign(L, { r: 0, on: false, t: 0, off: null, show: 0 }); },
    at: (K, r) => (K.heard + K.rounds[r].rest) * K.rounds[r].beat,
    step(L, K, dt) {
      if (L.show > 0) { if ((L.show -= dt) <= 0) { L.show = 0; L.off = null; if (L.won) { L.won = false; if (++L.r >= K.rounds.length) L.done = true; } } return; }
      if (!L.on) return; const B = K.rounds[L.r].beat, was = L.t; L.t += dt; const k = Math.ceil(was / B); if (k * B <= L.t && k * B > was && k < K.heard) lessonSay(L, 'tick', { of: k });
      if (L.t > this.at(K, L.r) + K.rounds[L.r].near * 2.5) this.judge(L, K);
    },
    judge(L, K) { const off = L.t - K.lag - this.at(K, L.r); L.on = false; L.off = off; L.show = K.show; L.won = Math.abs(off) <= K.rounds[L.r].near; lessonSay(L, L.won ? 'just' : off < 0 ? 'early' : 'late', { of: Math.round(Math.abs(off) * 100) / 100 }); },
    act(L, K, what) { if (what !== 'hit' || L.show > 0) return ''; if (!L.on) { L.on = true; L.t = -K.lead; return 'go'; } if (L.t < (K.heard - 0.5) * K.rounds[L.r].beat) return ''; this.judge(L, K); return what; },
  },
  /* THE RING OF LAMPS. The pupil dances on a floor of his own, never in the ring of the god. On a disc of radius 1, a figure is lit at one beat and burns at the next. Five figures, one for each act. lit: what is about to burn ; fire: what burns now ; hurt: burns in this act, `lives` of them and it begins again. */
  cercle: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, on: false, p: [0, 0], to: [0, 0] }); this.again(L, K); },
    again(L) { Object.assign(L, { t: 0, beat: 0, lit: [], fire: [], flame: 0, hurt: 0 }); },
    figure(L, K) {
      const k = K.acts[L.r].k, a = L.rng() * Math.PI * 2, b = L.beat, P = Math.PI;
      if (k === 'eclosion') return [{ k: 'disc', x: L.p[0], y: L.p[1], r: 0.34 }, { k: 'disc', x: 0.62 * Math.cos(a), y: 0.62 * Math.sin(a), r: 0.36 }, { k: 'disc', x: -0.5 * Math.cos(a), y: -0.5 * Math.sin(a), r: 0.3 }];
      if (k === 'anneaux') return [{ k: 'ring', r: [[0, 0.42], [0.38, 0.74], [0.68, 1.01]][(b + Math.floor(L.rng() * 2)) % 3] }, { k: 'wedge', a: a, w: P / 3 }];
      if (k === 'eventail') return [0, 1, 2].map((i) => ({ k: 'wedge', a: (b % 2 ? P / 3 : 0) + i * P * 2 / 3 + 0.25 * b, w: P / 3 }));
      if (k === 'couloirs') return [{ k: 'lane', a: a, off: 0, w: 0.2 }, { k: 'lane', a: a, off: 0.72, w: 0.17 }, { k: 'lane', a: a, off: -0.72, w: 0.17 }];
      return b % 2 ? [{ k: 'wedge', a: Math.atan2(L.p[1], L.p[0]) - P / 2, w: P }] : [{ k: 'ring', r: [0.55, 1.01] }, { k: 'disc', x: L.p[0], y: L.p[1], r: 0.28 }];
    },
    step(L, K, dt) {
      if (!L.on) return; const A = K.acts[L.r], dx = L.to[0] - L.p[0], dy = L.to[1] - L.p[1], d = Math.hypot(dx, dy), m = Math.min(d, K.speed * dt); if (d > 0) { L.p[0] += dx / d * m; L.p[1] += dy / d * m; }
      L.flame = Math.max(0, L.flame - dt); L.t += dt; if (L.t < A.beat) return; L.t -= A.beat; L.fire = L.lit; L.flame = K.flame;
      const burnt = L.fire.some((f) => ringBurns(f, L.p[0], L.p[1])); L.beat++; if (burnt && ++L.hurt >= K.lives) { this.again(L); lessonSay(L, 'fell'); return; } if (burnt) lessonSay(L, 'burnt');
      if (L.beat > A.n) { L.hurt = 0; L.beat = 0; L.lit = []; if (++L.r >= K.acts.length) { L.done = true; return; } lessonSay(L, 'act', { of: L.r }); } else { L.lit = L.beat === A.n ? [] : this.figure(L, K); if (!burnt) lessonSay(L, 'beat'); }
    },
    /* A veiled figure is only seen at the start of its beat. */
    seen: (L, K) => !K.acts[L.r].veil || L.t < K.acts[L.r].veil,
    act(L, K, what, id) { const p = clothPair(id); if (what !== 'lead' || !p) return ''; const d = Math.max(1, Math.hypot(p[0], p[1]) / 0.94); L.on = true; L.to = [p[0] / d, p[1] / d]; return what; },
  },

  /* --- DURGA --- */
  /* THE GIFTS. A row of weapons to come, and four shapes, each to be used a given number of times, never twice in a row. put: the shape chosen for each weapon ; hand: the one picked ; bad: the first weapon that gets through. */
  dons: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) {
      const W = FEATS.formes.weapons, ids = Object.keys(FEATS.formes.forms), m = K.rounds[L.r].n; L.hand = ''; L.bad = -1; L.put = Array(m).fill('');
      for (;;) {
        const row = lessonMix(L.rng, W).slice(0, m), ways = giftWays(row, null, 400); if (!ways.length) continue; const way = ways[Math.floor(L.rng() * ways.length)], uses = {}; for (const f of ids) uses[f] = way.filter((q) => q === f).length;
        if (Object.values(uses).filter(Boolean).length < 3 || ways.length < K.rounds[L.r].wide || giftWays(row, uses, 2).length !== 1) continue; L.row = row; L.uses = uses; return;
      }
    },
    left: (L, f) => L.uses[f] - L.put.filter((q) => q === f).length,
    step() {},
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); if (L.right) return ''; if (what === 'pick') { if (!(id in L.uses)) return ''; L.hand = L.hand === id ? '' : id; return what; }
      if (what === 'put') { const i = +id; if (!(i >= 0 && i < L.put.length)) return ''; L.bad = -1; if (L.put[i] && (L.put[i] === L.hand || !L.hand)) { L.put[i] = ''; return 'clear'; } if (!L.hand) return lessonSay(L, 'empty'); if (this.left(L, L.hand) <= 0) return lessonSay(L, 'spent', { of: L.hand }); L.put[i] = L.hand; return what; }
      if (what !== 'here' || L.put.some((f) => !f)) return ''; for (let i = 0; i < L.put.length; i++) { const hurt = typeMult(L.row[i][1], FEATS.formes.forms[L.put[i]]) >= 1; if (hurt || L.put[i] === L.put[i - 1]) { L.bad = i; return lessonSay(L, hurt ? 'hurt' : 'twice', { of: L.put[i], by: L.row[i][0] }); } }
      L.right = true; return lessonSay(L, 'right');
    },
  },
  /* THE SHAPES. The pupil hands over a weapon, and the Goddess strikes. The demon charges, d from 1 down to 0, and may change on the way. The right weapon throws him back, in another shape. hits: of this round ; lives: what is left. */
  formes: {
    answer: { buffle: 'lacet', lion: 'epee', homme: 'fleches', elephant: 'epee' },
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, k: 'buffle', on: false }); this.again(L, K); },
    again(L, K) { L.hits = 0; L.lives = K.lives; L.rest = 0; L.blow = null; this.charge(L, K); },
    other(L) { const l = Object.keys(this.answer).filter((k) => k !== L.k); return l[Math.floor(L.rng() * l.length)]; },
    charge(L, K) { const R = K.rounds[L.r]; L.d = 1; L.k = this.other(L); L.turn = L.rng() < R.turn ? clothIn(L.rng, K.at) : -1; },
    step(L, K, dt) {
      if (!L.on) return; if (L.blow && (L.blow.t += dt) > 0.6) L.blow = null; if (L.rest > 0) { L.rest -= dt; return; } const R = K.rounds[L.r]; L.d -= dt / R.pace;
      if (L.turn > 0 && L.d <= L.turn) { L.turn = -1; L.k = this.other(L); lessonSay(L, 'turn', { of: L.k }); } if (L.d > 0) return; this.miss(L, K, 'hit', '');
    },
    miss(L, K, why, used) { const k = L.k; L.blow = { k: k, used: used, ok: false, t: 0, d: Math.max(0, L.d) }; if (--L.lives <= 0) { this.again(L, K); L.rest = K.fall; lessonSay(L, 'fell', { of: k }); return 'fell'; } L.rest = K.rest; this.charge(L, K); return lessonSay(L, why, { of: k }); },
    act(L, K, what, id) {
      if (what !== 'use' || !Object.values(this.answer).includes(id)) return ''; if (!L.on) { L.on = true; L.rest = K.rest; return 'go'; } if (L.rest > 0) return ''; if (this.answer[L.k] !== id) return this.miss(L, K, 'wrong', id);
      L.blow = { k: L.k, used: id, ok: true, t: 0, d: L.d }; L.rest = K.rest * 0.6; if (++L.hits < K.rounds[L.r].n) { this.charge(L, K); return lessonSay(L, 'good'); } if (++L.r >= K.rounds.length) { L.done = true; return 'good'; } this.again(L, K); L.rest = K.fall; return lessonSay(L, 'more');
    },
  },
  /* THE MOMENT. The demon comes out of the mouth of the buffalo: e, 0 hidden, 1 all out. He pauses and draws back. The sword of the Goddess takes `fall` s to come down, and must find him half out. fly: s since the sign, -1 when the sword is raised. path: where he goes next, [to, speed, pause]. */
  instant: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, hits: 0, on: false, e: 0, fly: -1, show: 0 }); this.plan(L, K); },
    plan(L, K) { const R = K.rounds[L.r], v = () => R.speed * clothIn(L.rng, [0.85, 1.25]), p = []; let e = 0; L.e = 0; for (let i = 0; i < R.feints; i++) if (L.rng() < 0.75) { const to = clothIn(L.rng, [0.16, 0.36]); p.push([to, v(), clothIn(L.rng, [0.15, 0.5])], [to - clothIn(L.rng, [0.08, 0.15]), v(), clothIn(L.rng, [0.1, 0.35])]); } p.push([1, v(), 0.1], [0, 2.4, 0.5]); L.path = p; L.wait = clothIn(L.rng, [0.4, 1]); return e; },
    step(L, K, dt) {
      if (!L.on) return; if (L.show > 0) { if ((L.show -= dt) > 0) return; L.show = 0; L.hit = null; if (L.next) { L.next = false; L.hits = 0; if (++L.r >= K.rounds.length) { L.done = true; return; } } this.plan(L, K); return; }
      if (L.wait > 0) L.wait -= dt; else { const q = L.path[0]; if (!q) { this.plan(L, K); return; } const d = q[0] - L.e, m = q[1] * dt; if (Math.abs(d) <= m) { L.e = q[0]; L.wait = q[2]; L.path.shift(); } else L.e += Math.sign(d) * m; }
      if (L.fly < 0) return; if ((L.fly += dt) < K.rounds[L.r].fall) return; L.fly = -1; L.show = K.show; L.hit = L.e; const B = K.rounds[L.r].band; if (L.e < B[0]) { lessonSay(L, 'early'); return; } if (L.e > B[1]) { lessonSay(L, 'late'); return; }
      if (++L.hits >= K.rounds[L.r].n) { L.next = true; lessonSay(L, 'more'); } else lessonSay(L, 'good');
    },
    act(L, K, what) { if (what !== 'cut') return ''; if (!L.on) { L.on = true; return 'go'; } if (L.fly >= 0 || L.show > 0) return ''; L.fly = 0; return what; },
  },

  /* --- VISHNU --- */
  /* THE ROPE. A rope is stretched between two stakes, then rolled up ; one stretches it again by eye from another stake, once, twice, three times as long. Positions on a field 1.6 wide and 0.9 high. a, b: the two stakes ; s: the stake to start from ; e: where the hand is ; off: the error, as a share of what was asked. */
  corde: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) {
      const k = K.rounds[L.r].times, W = K.field[0], H = K.field[1], len = clothIn(L.rng, K.long[k - 1]), a = clothIn(L.rng, [-0.6, 0.6]), m = len / 2, cx = clothIn(L.rng, [0.3, W - 0.3]), cy = H * 0.3; L.len = len; L.a = [cx - Math.cos(a) * m, cy - Math.sin(a) * m]; L.b = [cx + Math.cos(a) * m, cy + Math.sin(a) * m];
      L.want = len * k; const left = L.rng() < 0.5; L.s = [left ? 0.1 : W - 0.1, H * 0.8]; L.e = null; L.off = null; L.t = K.look; L.seen = true;
    },
    step(L, K, dt) { if (L.seen && (L.t -= dt) <= 0) { L.seen = false; lessonSay(L, 'rolled'); } },
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); if (L.right || L.seen) return ''; if (what === 'again') { if (L.off === null) return ''; this.lay(L, K); return what; } if (L.off !== null) return '';
      if (what === 'pull') { const p = clothPair(id); if (!p) return ''; L.e = [clothClamp(p[0], 0.03, K.field[0] - 0.03), clothClamp(p[1], 0.03, K.field[1] - 0.03)]; return what; }
      if (what !== 'here' || !L.e) return ''; const d = Math.hypot(L.e[0] - L.s[0], L.e[1] - L.s[1]); L.off = d / L.want - 1; if (Math.abs(L.off) <= K.rounds[L.r].near) { L.right = true; return lessonSay(L, 'right'); } return lessonSay(L, L.off < 0 ? 'short' : 'long', { of: Math.round(Math.abs(L.off) * 100) });
    },
  },
  /* THE GROUND. Three squares to lay in a field full of trees, in the only way there is. at: where each one is, by its upper left corner, -1 when it is not laid. */
  place: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) {
      const R = K.rounds[L.r], n = R.n; L.n = n; L.sizes = R.sizes; L.at = R.sizes.map(() => -1);
      for (;;) {
        const used = Array(n * n).fill(0), big = R.sizes.slice().sort((a, b) => b - a); if (!big.every((s) => { const l = []; for (let c = 0; c < n * n; c++) if (plotFits(n, used, c, s)) l.push(c); if (!l.length) return false; plotFill(n, used, l[Math.floor(L.rng() * l.length)], s, 1); return true; })) continue;
        const free = lessonMix(L.rng, used.map((u, i) => (u ? -1 : i)).filter((i) => i >= 0)), trees = []; while (free.length && plotWays(n, trees, R.sizes, 2) > 1) trees.push(free.pop()); if (plotWays(n, trees, R.sizes, 2) !== 1) continue; L.trees = trees; return;
      }
    },
    used(L, but) { const u = Array(L.n * L.n).fill(0); for (const t of L.trees) u[t] = 1; L.at.forEach((a, i) => { if (a >= 0 && i !== but) plotFill(L.n, u, a, L.sizes[i], 1); }); return u; },
    fits(L, i, at) { return at >= 0 && at < L.n * L.n && plotFits(L.n, this.used(L, i), at, L.sizes[i]); },
    step() {},
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); if (L.right) return ''; if (what === 'take') { const i = +id; if (!(L.at[i] >= 0)) return ''; L.at[i] = -1; return what; }
      const p = clothPair(id); if (what !== 'put' || !p || !L.sizes[p[0]]) return ''; if (!this.fits(L, p[0], p[1])) return lessonSay(L, 'tight'); L.at[p[0]] = p[1]; if (L.at.some((a) => a < 0)) return what; L.right = true; return lessonSay(L, 'right');
    },
  },
  /* THE SHIP. The horned fish swims where the hand leads, -1 to 1 across the flood, and the ship follows on its rope, a little later. things: { k: 'roc', 'tronc' or 'graine', d: how far down the way, x, w: half width, v: drift } ; hull: knocks it can still take ; seeds: taken in this leg. */
  navire: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, on: false, fish: 0, to: 0, x: 0, vx: 0 }); this.leg(L, K); },
    leg(L, K) {
      const R = K.rounds[L.r]; Object.assign(L, { d: 0, hull: K.hull, seeds: 0, safe: 0, things: [] }); let gap = 0;
      for (let d = K.first, i = 0; d < R.long - 2; d += R.every, i++) {
        gap = clothClamp(gap + clothIn(L.rng, [-R.swing, R.swing]), -0.8, 0.8); const drift = L.rng() < R.logs; for (const s of [-1, 1]) { const near = gap + s * (K.gap + 0.24); if (Math.abs(near) < 1.05) L.things.push({ k: drift ? 'tronc' : 'roc', d: d, x: near, w: 0.2, v: 0 }); if (Math.abs(near + s * 0.55) < 1) L.things.push({ k: 'roc', d: d + clothIn(L.rng, [-0.5, 0.5]), x: near + s * 0.55, w: 0.2, v: 0 }); }
        L.things.push({ k: 'graine', d: d + R.every * 0.5, x: clothClamp(gap + clothIn(L.rng, [-0.35, 0.35]), -0.85, 0.85), w: 0.16, v: 0 });
      }
      L.sown = L.things.filter((t) => t.k === 'graine').length;
    },
    step(L, K, dt) {
      if (!L.on) return; const R = K.rounds[L.r], m = K.swim * dt; L.fish += clothClamp(L.to - L.fish, -m, m); L.vx += ((L.fish - L.x) * K.rope - L.vx * K.drag) * dt; L.x = clothClamp(L.x + L.vx * dt, -1, 1); L.safe = Math.max(0, L.safe - dt); L.d += R.pace * dt;
      for (const t of L.things) {
        if (t.gone || Math.abs(t.d - L.d) > K.deep || Math.abs(t.x - L.x) > t.w + K.beam) continue; if (t.k === 'graine') { t.gone = true; L.seeds++; lessonSay(L, 'seed'); continue; } if (L.safe) continue;
        L.safe = K.safe; L.vx += (L.x < t.x ? -1 : 1) * K.bump; if (--L.hull <= 0) { this.leg(L, K); L.on = false; lessonSay(L, 'sunk'); return; } lessonSay(L, 'knock');
      }
      if (L.d < R.long) return; if (L.seeds < R.want) { const n = L.seeds; this.leg(L, K); L.on = false; lessonSay(L, 'few', { of: n }); return; } if (++L.r >= K.rounds.length) { L.done = true; return; } this.leg(L, K); lessonSay(L, 'more');
    },
    act(L, K, what, id) { const x = +id; if (what !== 'steer' || !Number.isFinite(x)) return ''; L.on = true; L.to = clothClamp(x, -1, 1); return what; },
  },

  /* --- BRAHMA --- */
  /* RECITE. Pictures instead of words. The storyteller says the first group, the player finds the rule and goes on to the end ; a mistake takes back the group in hand. words: pictures of this round ; all: what must be said, flat ; said: how much of it is ; ends: where each group stops. */
  krama: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.lay(L, K); },
    lay(L, K) { const R = K.rounds[L.r], g = reciteGroups(R.mode, R.n); L.words = lessonMix(L.rng, K.words).slice(0, R.n); L.groups = g; L.all = g.flat(); L.ends = g.map((q, i) => g.slice(0, i + 1).flat().length); L.said = L.ends[R.given - 1]; L.miss = 0; },
    step() {},
    act(L, K, what, id) {
      if (what === 'next') return clothNext(L, K, this); const i = +id; if (L.right || what !== 'say' || !(i >= 0 && i < L.words.length)) return '';
      if (L.all[L.said] !== i) { const from = L.ends.filter((e) => e <= L.said).pop(); L.said = from; L.miss++; return lessonSay(L, 'wrong'); } L.said++; if (L.said >= L.all.length) { L.right = true; return lessonSay(L, 'right'); } return L.ends.includes(L.said) ? lessonSay(L, 'group') : what;
    },
  },
  /* THE FOAM. He walks along the shore by himself ; the hand keeps him on the line of foam, which comes and goes. y: where he is, line: where the foam is, 0 the sea, 1 the dry sand ; held: s on the line. */
  ecume: {
    start(L, K) { Object.assign(L, { r: 0, on: false, t: 0, held: 0, out: 0, y: 0.5, to: 0.5, walk: 0 }); this.move(L, K); },
    shore(K, r, t) { const R = K.rounds[r], [a, b] = R.beats; return 0.5 + R.reach * (0.62 * Math.sin(t * a) + 0.38 * Math.sin(t * b + 1.3)); },
    move(L, K) { L.line = this.shore(K, L.r, L.t); },
    step(L, K, dt) {
      if (!L.on) return; const R = K.rounds[L.r]; L.t += dt; L.walk += dt; this.move(L, K); const m = K.hand * dt; L.y += clothClamp(L.to - L.y, -m, m); const d = L.y - L.line;
      if (Math.abs(d) <= R.wide) { L.held += dt; L.out = 0; L.where = ''; } else { const was = L.out; L.out += dt; L.held = Math.max(0, L.held - K.lose * dt); L.where = d < 0 ? 'wet' : 'dry'; if (was < K.grace && L.out >= K.grace) lessonSay(L, L.where); }
      if (L.held < R.hold) return; L.held = 0; if (++L.r >= K.rounds.length) L.done = true; else { L.t = 0; L.on = false; L.y = L.to = 0.5; this.move(L, K); lessonSay(L, 'more'); }
    },
    act(L, K, what, id) { const y = +id; if (what !== 'lead' || !Number.isFinite(y)) return ''; L.on = true; L.to = clothClamp(y, 0, 1); return what; },
  },
  /* THE THRESHOLD. The sun turns, the demon walks from the yard to the house and back ; his vow says when and where nothing can kill him. One strikes where it says nothing. h: 0 to 4, day, dusk, night, dawn ; x: 0 the yard, 1 the house ; hits: on this demon. */
  seuil: {
    HOURS: ['jour', 'crepuscule', 'nuit', 'aube'],
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, on: false, show: 0 }); this.lay(L, K); },
    lay(L, K) { Object.assign(L, { t: 0, hits: 0, x: 0, goal: 1, stay: 0.6, struck: null }); this.hour(L, K); },
    hour(L, K) { const H = K.hours, all = H.reduce((a, b) => a + b, 0); let t = L.t % all, i = 0; while (t >= H[i]) t -= H[i++]; L.h = i + t / H[i]; },
    place: (L, K) => (Math.abs(L.x - 0.5) <= K.sill ? 'seuil' : L.x < 0.5 ? 'cour' : 'maison'),
    open(L, K) { const V = K.rounds[L.r].vow; return { h: !V.h.includes(this.HOURS[Math.floor(L.h)]), p: !V.p.includes(this.place(L, K)) }; },
    step(L, K, dt) {
      if (L.show > 0) { if ((L.show -= dt) > 0) return; L.show = 0; L.struck = null; if (L.next) { L.next = false; if (++L.r >= K.rounds.length) { L.done = true; return; } this.lay(L, K); L.on = false; } return; }
      if (!L.on) return; L.t += dt; this.hour(L, K); if (L.stay > 0) { L.stay -= dt; return; } const d = L.goal - L.x, m = K.rounds[L.r].walk * dt; if (Math.abs(d) > m) { L.x += Math.sign(d) * m; return; }
      L.x = L.goal; L.stay = clothIn(L.rng, K.stay); const l = [0, 0.5, 1].filter((v) => v !== L.goal); L.goal = l[Math.floor(L.rng() * l.length)];
    },
    act(L, K, what) {
      if (what !== 'strike') return ''; if (!L.on) { L.on = true; return 'go'; } if (L.show > 0) return ''; const o = this.open(L, K), ok = o.h && o.p; L.struck = { ok: ok }; L.show = ok ? K.show : K.show * 1.3;
      if (!ok) { L.hits = Math.max(0, L.hits - 1); return lessonSay(L, !o.h && !o.p ? 'both' : !o.h ? 'hour' : 'place', { h: this.HOURS[Math.floor(L.h)], p: this.place(L, K) }); } if (++L.hits >= K.hits) { L.next = true; return lessonSay(L, 'down'); } return lessonSay(L, 'good');
    },
  },
});
