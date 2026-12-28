/* =====================================================================
 * Myths Fight — lessons-verites.js
 * The lessons of the Hall of the Two Truths (docs/20 « La salle des Deux Vérités »), against Anubis. Same shape as js/lessons.js, which must be loaded first: start(L, K, rng), step(L, K, dt), act(L, K, what, id).
 * Numbers: LESSONS.balance (js/data.js). Screen and words: js3d/verites-ui.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE BALANCE. Three puzzles of weighing, from the easiest to the hardest. K.rounds: { kind: 'cire', wax, ducks } or { kind: 'caillou', n, tries, both }.
   * cire: a lump of wax of unknown weight, and three weights ; the scale moves freely. It is won when it is level with the wax on it.
   * caillou: n pebbles, one is false: heavier, or (both) heavier or lighter. The beam is held, but for `tries` weighings. Then the player puts the false one in a chest.
   * Any puzzle may be started again at any time ('again'), solved or not: L.was is then the last answer, which does not come twice in a row.
   * No pebble is chosen beforehand: the scale gives, each time, the answer that leaves the most pebbles in doubt. So luck never wins, and a good method always does.
   * Once the baboon has spoken for the last time, the victory is granted: 'end' finishes, 'alone' goes on, 'show' is the answer in action. L.demo: { fake: [pebble, 1 or -1], n: weighings done, t: seconds since the player said to go on, or -1 when it waits for them, l, r: the pebbles of this weighing, moved: those which change sides, good: the witness, end }.
   * L.time: seconds spent on this puzzle, whatever is started again ; L.nag: times the baboon has spoken of it ; L.letters: answers received from the dead, which can be asked once he has spoken for the last time.
   * L.at: where each piece is, 0 on the floor, -1 or 1 on a pan ; L.left: weighings left ; L.log: { l, r, s } those made, s: the side that went down, or 0 ; L.shown: seconds the last one is still in sight, nothing can be moved meanwhile: the beam comes back level by itself, never because a pebble was moved ; L.may: [pebble, 1 heavier or -1 lighter] all that is still possible ;
   * L.pick: [pebble, 1 or -1] in a chest, not yet said ; L.lost: what it was ; L.fails: times this puzzle was lost ; L.tilt: degrees, above 0 when the left side is the lower one, L.v: its speed ; L.right: solved, in sight until the player goes on. */
  balance: {
    start(L, K, rng) { L.rng = rng; L.tilt = L.v = 0; this.open(L, K, 0); },
    open(L, K, round) { L.round = round; L.fails = L.time = L.nag = L.letters = 0; L.was = -1; this.lay(L, K); },
    lay(L, K) {
      const R = L.R = K.rounds[L.round]; Object.assign(L, { right: false, lost: null, pick: null, log: [], shown: 0, demo: null, left: R.tries || 0 });
      const wax = (R.wax || []).filter((w) => w !== L.was); L.weights = R.kind === 'cire' ? [wax[Math.floor(L.rng() * wax.length)]].concat(R.ducks) : Array(R.n).fill(1); L.at = L.weights.map(() => 0);
      L.may = R.kind === 'cire' ? [] : L.at.flatMap((_, i) => (R.both ? [[i, 1], [i, -1]] : [[i, 1]]));
    },
    side: (L, s) => L.at.reduce((l, a, i) => (a === s ? l.concat(i) : l), []),
    /* Where it comes to rest. */
    lean(L, K) {
      if (L.R.kind !== 'cire') return L.shown ? L.log[L.log.length - 1].s * -K.fall : 0;
      const d = L.at.reduce((n, a, i) => n - a * L.weights[i], 0); return Math.max(-K.max, Math.min(K.max, d * K.swing));
    },
    granted: (L) => !!L.R.nag && L.nag >= L.R.nag.length, canWrite(L) { return this.granted(L) && !L.demo && L.letters < L.R.letters; },
    /* The method, for twelve pebbles in three weighings: which ones to weigh, knowing what is still possible. */
    plan(L) {
      const n = L.log.length, H = L.may.filter((m) => m[1] > 0).map((m) => m[0]), B = L.may.filter((m) => m[1] < 0).map((m) => m[0]), good = L.at.map((_, i) => i).filter((i) => !H.includes(i) && !B.includes(i));
      if (!n) return { l: [0, 1, 2, 3], r: [4, 5, 6, 7], moved: [], good: [] };
      if (n === 1 && !L.log[0].s) return { l: H.slice(0, 3), r: good.slice(0, 3), moved: [], good: good.slice(0, 3) };
      if (n === 1) { const a = [H[0], H[1], B[0]], b = [H[2], B[1], good[0]], left = L.log[0].s < 0; return { l: left ? a : b, r: left ? b : a, moved: [H[2], B[0]], good: [good[0]] }; }   // those perhaps too heavy stay where they were, but one ; one of the others crosses too
      const who = [...new Set(H.concat(B)), good[0]]; for (const i of who) for (const j of who) if (i !== j && [-1, 0, 1].every((s) => L.may.filter((m) => this.answer([i], [j], m) === s).length < 2)) return { l: [i], r: [j], moved: [], good: [i, j].filter((k) => k === good[0]) };
    },
    play(L, K, dt) {
      const D = L.demo; if (D.t < 0) return; const was = D.t; D.t += dt; const past = (s) => was < s && D.t >= s;
      if (past(K.demo[0])) { if (L.may.length < 2) { L.at = L.at.map(() => 0); L.pick = L.may[0]; D.end = true; D.t = -1; return; } Object.assign(D, this.plan(L)); L.at = L.at.map((_, i) => (D.l.includes(i) ? -1 : D.r.includes(i) ? 1 : 0)); }
      if (past(K.demo[1])) { const s = this.answer(D.l, D.r, D.fake); L.may = L.may.filter((m) => this.answer(D.l, D.r, m) === s); L.log.push({ l: D.l, r: D.r, s: s }); L.left--; L.shown = K.show; D.n++; D.t = -1; }
    },
    step(L, K, dt) {
      if (L.demo) this.play(L, K, dt); else if (!L.right && !L.lost) { L.time += dt; if (L.R.nag && L.time >= L.R.nag[L.nag]) lessonSay(L, 'nag', { i: L.nag++ }); }
      if (!L.demo) L.shown = Math.max(0, L.shown - dt);
      const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) { L.v += ((this.lean(L, K) - L.tilt) * K.pull - L.v * K.drag) * h; L.tilt += L.v * h; }
    },
    /* What the scale would answer if pebble i were k: the side that goes down. */
    answer: (l, r, [i, k]) => (l.includes(i) ? -k : r.includes(i) ? k : 0),
    /* The same pebbles face to face as in a weighing already made. */
    known(L) { const key = (l, r) => [l.join(), r.join()].sort().join('|'), now = key(this.side(L, -1), this.side(L, 1)); return L.log.some((w) => key(w.l, w.r) === now); },
    weigh(L, K) {
      const l = this.side(L, -1), r = this.side(L, 1); if (!L.left) return ''; if (!l.length && !r.length) return lessonSay(L, 'empty'); if (this.known(L)) return lessonSay(L, 'same'); if (l.length !== r.length) return lessonSay(L, 'uneven');
      const by = [-1, 0, 1].map((s) => [s, L.may.filter((m) => this.answer(l, r, m) === s)]), most = Math.max(...by.map((b) => b[1].length)), all = by.filter((b) => b[1].length === most), fresh = all.filter((b) => b[1].some((m) => m[0] !== L.was)), best = fresh.length ? fresh : all, [s, may] = best[Math.floor(L.rng() * best.length)];
      L.may = may; L.left--; L.log.push({ l: l, r: r, s: s }); L.shown = K.show; return lessonSay(L, s ? 'falls' : 'level', { s: s });
    },
    name(L) {
      const [i, k] = L.pick, other = L.may.filter((m) => m[0] !== i || m[1] !== k); if (!other.length) { L.right = true; return lessonSay(L, 'right'); }
      const near = other.filter((m) => m[0] !== i), fresh = near.filter((m) => m[0] !== L.was), l = fresh.length ? fresh : near.length ? near : other; L.lost = l[Math.floor(L.rng() * l.length)]; L.fails++; return lessonSay(L, 'lost', { i: L.lost[0], heavy: L.lost[1] > 0, luck: L.may.length > other.length });
    },
    act(L, K, what, id) {
      if (what === 'again') { L.was = L.R.kind === 'cire' ? L.weights[0] : L.demo ? L.demo.fake[0] : L.lost ? L.lost[0] : L.may[Math.floor(L.rng() * L.may.length)][0]; this.lay(L, K); return 'again'; }
      if (this.granted(L) && !L.right) {
        if (what === 'end') { L.done = true; return 'next'; } if (what === 'alone') return L.demo ? '' : lessonSay(L, 'alone');
        if (what === 'show') { const last = L.demo && L.demo.fake[0]; let i; do i = Math.floor(L.rng() * L.R.n); while (i === last); this.lay(L, K); L.demo = { fake: [i, L.rng() < 0.5 ? 1 : -1], n: 0, t: -1, l: [], r: [], moved: [], good: [], end: false }; return 'show'; }
      }
      if (L.demo) { if (what !== 'on' || L.demo.t >= 0 || L.demo.end) return ''; L.shown = 0; L.demo.t = 0; return 'on'; }
      if (L.right) {
        if (what !== 'next') return ''; if (L.round >= K.rounds.length - 1) L.done = true; else this.open(L, K, L.round + 1); return 'next';
      }
      if (what === 'letter') { if (!this.canWrite(L)) return ''; L.letters++; return 'letter'; }
      if (L.lost || L.shown) return '';
      const [i, to] = String(id).split(',').map(Number), stones = L.R.kind === 'caillou';
      if (what === 'put') {
        if (!(i in L.at) || [-1, 0, 1].indexOf(to) < 0) return ''; const picked = L.pick && L.pick[0] === i; if (L.at[i] === to && !picked) return ''; if (picked) L.pick = null; L.at[i] = to;
        if (!stones && L.at[0] && !this.lean(L, K)) { L.right = true; return lessonSay(L, 'level', { n: L.weights[0] }); } return 'put';
      }
      if (what === 'clear') { if (L.at.every((a) => !a)) return ''; L.at = L.at.map(() => 0); return 'put'; }
      if (!stones) return '';
      if (what === 'weigh') return this.weigh(L, K);
      if (what === 'pick') { if (!(i in L.at) || (to !== 1 && !(to === -1 && L.R.both))) return ''; L.at[i] = 0; L.pick = [i, to]; return 'put'; }
      return what === 'sure' && L.pick ? this.name(L) : '';
    },
  },
});
