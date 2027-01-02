/* =====================================================================
 * Myths Fight — lessons-odin.js
 * Rules of the three other lessons against Odin (docs/20 « L'hôte aveugle »): the stone that speaks, the table of the king, the riddles. The first one, the raven, is in js/lessons-asgard.js. Numbers: LESSONS (js/data.js) ; pages: js3d/runestone3d.js, js3d/hall3d.js.
 * Nothing here draws: a seeded generator gives the same lesson twice.
 * ===================================================================== */

/* The runes of Sweden in the Viking Age, long branches. Each stroke is a line of points in a cell 1 high ; w: how wide the rune is ; twin: the one it is mistaken for, a single branch apart. */
const RUNES = {
  u: { w: 0.44, twin: 'r', d: [[[0, 0], [0, 1]], [[0, 1], [0.3, 0.9], [0.44, 0.66], [0.44, 0]]] },
  r: { w: 0.44, twin: 'u', d: [[[0, 0], [0, 1]], [[0, 1], [0.38, 0.86], [0.34, 0.62], [0.06, 0.5], [0.44, 0]]] },
  'þ': { w: 0.36, twin: 'k', d: [[[0, 0], [0, 1]], [[0, 0.78], [0.36, 0.5], [0, 0.22]]] },
  k: { w: 0.36, twin: 'þ', d: [[[0, 0], [0, 1]], [[0, 0.48], [0.22, 0.66], [0.36, 1]]] },
  n: { w: 0.44, twin: 'a', d: [[[0.22, 0], [0.22, 1]], [[0, 0.66], [0.44, 0.36]]] },
  a: { w: 0.44, twin: 'n', d: [[[0.22, 0], [0.22, 1]], [[0, 0.36], [0.44, 0.66]]] },
  i: { w: 0.10, twin: 'l', d: [[[0.05, 0], [0.05, 1]]] },
  s: { w: 0.34, twin: 'i', d: [[[0, 1], [0, 0.42], [0.34, 0.62], [0.34, 0]]] },
  t: { w: 0.52, twin: 'l', d: [[[0.26, 0], [0.26, 1]], [[0.26, 1], [0, 0.7]], [[0.26, 1], [0.52, 0.7]]] },
  l: { w: 0.30, twin: 't', d: [[[0, 0], [0, 1]], [[0, 1], [0.3, 0.7]]] },
  m: { w: 0.52, twin: 'R', d: [[[0.26, 0], [0.26, 1]], [[0.26, 0.52], [0, 0.96]], [[0.26, 0.52], [0.52, 0.96]]] },
  R: { w: 0.52, twin: 'm', d: [[[0.26, 0], [0.26, 1]], [[0.26, 0.48], [0, 0.04]], [[0.26, 0.48], [0.52, 0.04]]] },
};
/* Words as they were cut on real stones, rune by rune (R: the last r of « runaR »). */
const RUNE_WORDS = { odin: 'uþin', runes: 'runaR', pierre: 'stain', dressa: 'raisti', dieu: 'kuþ', thor: 'þur' };
const runeStrokes = (word, high, gap) => {   // where each stroke falls on the stone, the word in the middle, its foot at 0
  const l = word.split(''), W = l.reduce((n, c) => n + RUNES[c].w, 0) * high + gap * (l.length - 1); let x = -W / 2; const out = [];
  l.forEach((c, i) => { for (const d of RUNES[c].d) { const pts = d.map(([a, b]) => [x + a * high, b * high]); let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); out.push({ of: i, pts: pts, len: len, k: 0, red: [] }); } out.cells = out.cells || []; out.cells.push([x, x + RUNES[c].w * high]); x += RUNES[c].w * high + gap; });
  return out;
};
const runeAt = (c, s) => { let d = Math.max(0, Math.min(c.len, s)); for (let k = 1; k < c.pts.length; k++) { const [a, b] = [c.pts[k - 1], c.pts[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || k === c.pts.length - 1) { const t = l ? Math.min(1, d / l) : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } d -= l; } return c.pts[0]; };
/* How far along a stroke the hand is, looked for a little ahead of the chisel only, and how far beside it. */
const runeNear = (c, from, to, x, y) => { let best = from, gap = Infinity; for (let s = from; s <= Math.min(c.len, to) + 1e-6; s += 0.01) { const p = runeAt(c, s), d = Math.hypot(p[0] - x, p[1] - y); if (d < gap - 1e-9) { gap = d; best = s; } } return [best, gap]; };

/* Tablut, as Linnaeus wrote it down in 1732: 9 x 9. K the king, G his guards, A the attackers ; every piece goes straight ahead, as far as it likes, and jumps nobody. One is taken between two enemies. The king leaves by any edge. The middle is his: nobody crosses it, or stops there, once he has left. */
const TAFL = {
  N: 9, MID: 40, WAYS: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  read: (rows) => rows.join('').split('').map((c) => (c === '.' ? '' : c)), side: (c) => (c === 'A' ? 'A' : c ? 'K' : ''),
  edge: (i) => { const x = i % 9, y = (i - x) / 9; return x === 0 || y === 0 || x === 8 || y === 8; },
  to(B, i) { const out = [], x = i % 9, y = (i - x) / 9; for (const [a, b] of this.WAYS) for (let u = x + a, v = y + b; u >= 0 && v >= 0 && u < 9 && v < 9; u += a, v += b) { const j = v * 9 + u; if (B[j] || j === this.MID) break; out.push(j); } return out; },
  near(i, [a, b], n) { const x = i % 9 + a * n, y = Math.floor(i / 9) + b * n; return x < 0 || y < 0 || x > 8 || y > 8 ? -1 : y * 9 + x; },
  /* The board after a move ; `out`: who was taken. */
  play(B, i, j, out) {
    const C = B.slice(), me = this.side(B[i]); C[j] = C[i]; C[i] = '';
    for (const w of this.WAYS) { const a = this.near(j, w, 1); if (a < 0 || !C[a] || this.side(C[a]) === me) continue; if (C[a] === 'K') { if (this.trapped(C, a)) { C[a] = ''; if (out) out.push(a); } continue; } const b = this.near(j, w, 2); if (b >= 0 && this.side(C[b]) === me) { C[a] = ''; if (out) out.push(a); } } return C;
  },
  /* On his throne the king is taken by four, beside it by three, elsewhere by two, like the others. */
  trapped(C, k) {
    const foe = this.WAYS.map((w) => this.near(k, w, 1)), is = foe.map((i) => i >= 0 && C[i] === 'A'); if (k === this.MID) return is.every(Boolean); if (foe.includes(this.MID)) return foe.every((i, n) => i === this.MID || is[n]); return is[0] && is[1] || is[2] && is[3];
  },
  exit(B) { const k = B.indexOf('K'); if (k < 0) return -1; const l = this.to(B, k).find((j) => this.edge(j)); return l === undefined ? -1 : l; },
  moves(B, me) { const out = []; for (let i = 0; i < 81; i++) if (B[i] && this.side(B[i]) === me) for (const j of this.to(B, i)) out.push([i, j]); return out; },
  /* Can the king be out in n moves of his side, whatever the others do? First: also gives every first move that does it. */
  wins(B, n, first) {
    if (B.indexOf('K') < 0) return false; if (this.exit(B) >= 0 && !first) return true; if (n <= 1 && !first) return false; const good = [];
    for (const [i, j] of this.moves(B, 'K')) {
      if (B[i] === 'K' && this.edge(j)) { if (!first) return true; good.push([i, j]); continue; } if (n <= 1) continue; const C = this.play(B, i, j); if (n === 2 && this.exit(C) < 0) continue;   // without a threat, two moves are not enough
      if (!this.moves(C, 'A').some(([a, b]) => !this.wins(this.play(C, a, b), n - 1))) { if (!first) return true; good.push([i, j]); }
    } return first ? good : false;
  },
  /* What the attackers answer, when the king still has n moves: they take him if they can, stop him for good if they can, or hold as long as possible. */
  reply(B, n, rng) {
    let best = null, top = -Infinity; for (const [i, j] of this.moves(B, 'A')) { const got = [], C = this.play(B, i, j, got); let v = C.indexOf('K') < 0 ? 100 : 0; if (!v) { v = this.exit(C) >= 0 ? -50 : n > 1 && this.wins(C, n) ? -10 : 20; v += got.length * 2; } v += rng() * 0.5; if (v > top) { top = v; best = [i, j]; } } return best;
  },
};

Object.assign(LESSON_RULES, {
  /* THE STONE THAT SPEAKS. L.part: 'cut' (the chisel follows the lines), 'paint' (red goes into them), 'read' (one rune of the word is wrong: find it), 'mend' (cut the right one in its place). L.pen: where the hand presses on the stone, or null. */
  pierre: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, part: 'cut', pen: null, tool: [0, 0], beat: 0, blows: 0, slips: 0, wrong: 0, seen: [] }); this.write(L, K, RUNE_WORDS.odin); L.key = 'odin'; },
    write(L, K, word) { L.word2 = word; L.cuts = runeStrokes(word, K.high, K.gap); L.cells = L.cuts.cells; L.i = 0; L.tool = runeAt(L.cuts[0], 0); },
    ask(L, K) {   // a word with one false rune
      const w = RUNE_WORDS[L.key = K.read[L.r]], l = w.split(''), i = Math.floor(L.rng() * l.length); L.good = w; L.bad = i; l[i] = RUNES[l[i]].twin; this.write(L, K, l.join('')); for (const c of L.cuts) { c.k = c.len; c.red = true; } L.part = 'read'; L.wrong = 0; L.pen = null;
    },
    todo: (L) => L.cuts.findIndex((c) => c.k < c.len - 1e-6),
    step(L, K, dt) {
      L.beat = Math.max(0, L.beat - dt); if (L.part === 'paint') { if (L.pen) this.dab(L, K, L.pen); return; } if (L.part !== 'cut' && L.part !== 'mend') return;
      const c = L.cuts[L.i]; if (!c) return; L.tool = runeAt(c, c.k); if (!L.pen) return; const [x, y] = L.pen, [s, off] = runeNear(c, c.k, c.k + K.ahead, x, y);
      if (!L.held) { if (Math.hypot(x - L.tool[0], y - L.tool[1]) > K.grab) return; L.held = true; } if (off > K.stray) { L.held = false; L.pen = null; L.slips++; c.k = Math.max(0, c.k - K.back); L.tool = runeAt(c, c.k); lessonSay(L, 'slip'); return; }
      if (s > c.k + 0.004) this.chip(L, K, Math.min(s, c.k + K.rate * dt));
    },
    chip(L, K, to) { const c = L.cuts[L.i]; c.k = Math.min(c.len, to); if (L.beat <= 0) { L.beat = K.beat; L.blows++; } L.tool = runeAt(c, c.k); if (c.k < c.len - 0.014) return; c.k = c.len; L.held = false; L.i = this.todo(L); if (L.i >= 0) { L.tool = runeAt(L.cuts[L.i], 0); lessonSay(L, 'line'); return; }
      L.i = 0; L.pen = null; if (L.part === 'cut') { L.part = 'paint'; lessonSay(L, 'cut'); } else { for (const q of L.cuts) q.red = true; L.done = ++L.r >= K.read.length; if (!L.done) { this.ask(L, K); lessonSay(L, 'mended'); } } },
    /* Red: every stroke is a row of drops, each one takes the colour when the brush passes over it. */
    dab(L, K, [x, y]) { for (const c of L.cuts) { const n = Math.round(c.len / K.drop); for (let k = 0; k <= n; k++) { const p = runeAt(c, k / n * c.len); if (!c.red[k] && Math.hypot(p[0] - x, p[1] - y) < K.brush) { c.red[k] = 1; L.wet = (L.wet || 0) + 1; } } } L.tool = [x, y]; if (this.dry(L, K) <= 0) { for (const c of L.cuts) c.red = true; this.ask(L, K); lessonSay(L, 'red'); } },
    dry: (L, K) => L.cuts.reduce((m, c) => { if (c.red === true) return m; const n = Math.round(c.len / K.drop); let q = 0; for (let k = 0; k <= n; k++) if (!c.red[k]) q++; return m + q; }, 0),
    act(L, K, what, id) {
      if (what === 'pen') { const [x, y] = String(id).split(':').map(Number); if (!Number.isFinite(x) || !Number.isFinite(y) || L.part === 'read') return ''; L.pen = [x, y]; return 'pen'; }
      if (what === 'lift') { L.pen = null; L.held = false; return 'lift'; }
      if (what === 'strike') {   // one blow, without sliding: the button, or the keyboard
        if (L.part === 'paint') { const c = L.cuts.find((q) => q.red !== true && q.red.filter(Boolean).length <= Math.round(q.len / K.drop)); if (!c) return ''; for (let s = 0; s <= c.len + 0.001; s += K.drop / 2) { if (L.part !== 'paint') break; this.dab(L, K, runeAt(c, s)); } return 'dab'; }
        if (L.part === 'read') return ''; L.beat = 0; this.chip(L, K, L.cuts[L.i].k + K.blow); return 'strike';
      }
      if (what !== 'rune' || L.part !== 'read' || !(+id >= 0 && +id < L.cells.length)) return '';
      if (+id !== L.bad) { if (++L.wrong >= K.tries) { this.ask(L, K); lessonSay(L, 'again'); } else lessonSay(L, 'sound', { of: L.word2[+id] }); return 'wrong'; }
      this.write(L, K, L.good); for (const c of L.cuts) { c.red = c.of !== L.bad; c.k = c.of === L.bad ? 0 : c.len; if (c.of === L.bad) c.red = []; } L.part = 'mend'; L.i = this.todo(L); L.tool = runeAt(L.cuts[L.i], 0); lessonSay(L, 'false'); return 'good';
    },
  },
  /* THE TABLE OF THE KING. Three boards, each one won in a given number of moves (js/data.js, found and checked by tools/tafl-problems.js). */
  table: {
    start(L, K, rng) { Object.assign(L, { rng: rng, r: 0, tries: 0 }); this.lay(L, K); },
    lay(L, K) { const P = K.boards[L.r]; Object.assign(L, { B: TAFL.read(P.rows), left: P.n, pick: -1, turn: 'K', wait: 0, last: null, gone: [], lost: '' }); },
    step(L, K, dt) {
      if (L.turn === 'K' || (L.wait -= dt) > 0) return;
      if (L.turn === 'out') { if (++L.r >= K.boards.length) { L.r = K.boards.length - 1; L.done = true; return; } L.tries = 0; this.lay(L, K); lessonSay(L, 'next'); return; }
      if (L.turn === 'over') return; const m = TAFL.reply(L.B, L.left, L.rng), got = []; if (m) { L.B = TAFL.play(L.B, m[0], m[1], got); L.last = m; L.gone = got; } L.turn = 'K'; lessonSay(L, got.length ? 'taken' : 'moved');
      if (L.B.indexOf('K') < 0 || L.left <= 0) { L.turn = 'over'; L.lost = L.B.indexOf('K') < 0 ? 'king' : 'moves'; L.tries++; lessonSay(L, L.lost); }
    },
    act(L, K, what, id) {
      const i = +id; if (what === 'retry') { if (L.turn !== 'over' && L.left === K.boards[L.r].n) return ''; this.lay(L, K); lessonSay(L, 'again'); return 'retry'; } if (what !== 'cell' || L.turn !== 'K' || !(i >= 0 && i < 81)) return '';
      if (TAFL.side(L.B[i]) === 'K') { L.pick = L.pick === i ? -1 : i; return 'pick'; } if (L.pick < 0) return ''; if (!TAFL.to(L.B, L.pick).includes(i)) return '';
      const got = []; L.last = [L.pick, i]; L.B = TAFL.play(L.B, L.pick, i, got); L.gone = got; L.pick = -1; L.left--; L.wait = K.wait; if (L.B[i] === 'K' && TAFL.edge(i)) { L.turn = 'out'; L.wait = K.rest; lessonSay(L, 'out'); return 'out'; } L.turn = 'A'; lessonSay(L, got.length ? 'took' : 'gone'); return got.length ? 'took' : 'gone';
    },
  },
  /* THE RIDDLES. Each answer is a thing of the hall ; the last question has none, and only « you alone know » is right. */
  enigmes: {
    start(L, K, rng) { Object.assign(L, { rng: rng, list: lessonMix(rng, K.things), i: 0, good: 0, miss: 0, told: false, rest: 0, last: '' }); L.q = L.list[0]; },
    step(L, K, dt) { if (L.rest > 0 && (L.rest -= dt) <= 0) this.next(L, K); },
    next(L, K) { L.miss = 0; L.told = false; L.last = ''; L.q = L.good >= K.want ? 'balder' : L.list[++L.i % L.list.length]; lessonSay(L, L.q === 'balder' ? 'balder' : 'ask'); },
    act(L, K, what, id) {
      if (what === 'next') { if (!L.told) return ''; L.list.push(L.list.splice(L.i, 1)[0]); L.i--; this.next(L, K); return 'next'; } if (L.rest > 0 || L.told || what !== 'say' || (id !== 'you' && !K.things.includes(id))) return '';
      if (id === (L.q === 'balder' ? 'you' : L.q)) { L.last = id; if (L.q === 'balder') { L.done = true; return 'good'; } L.good++; L.rest = K.rest; lessonSay(L, 'right', { of: id }); return 'good'; }
      L.miss++; if (L.q !== 'balder' && L.miss >= K.tries) { L.told = true; L.last = L.q; lessonSay(L, 'told'); } else lessonSay(L, 'no', { of: id }); return 'wrong';
    },
  },
});
