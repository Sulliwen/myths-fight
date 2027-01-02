/* =====================================================================
 * Myths Fight — lessons-sekhmet.js
 * The lessons of the brewery (docs/20 « La bière rouge »), against Sekhmet. Same shape as js/lessons.js, which must be loaded first: start(L, K, rng), step(L, K, dt), act(L, K, what, id).
 * Numbers: LESSONS.teinte (js/data.js). Screen and words: js3d/brasserie-ui.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE DYE. A jar of pale beer. Each gesture empties half of it, then fills it up with red beer or with pale beer: the jar must end with exactly L.want measures of red out of L.R.n.
   * K.rounds: { n: measures of the jar, want: what may be asked, pours: gestures, jars: how many in a row }. Every number asked is odd, so that it takes all the gestures, and one single way.
   * L.red: measures of red in the jar, L.from: before the last gesture ; L.left: gestures left ; L.log: true for a red one ; L.busy: seconds the last gesture still takes, nothing can be poured meanwhile ;
   * L.jar: jars already right in this round ; L.right: this one is, in sight until the player goes on ; L.lost ; L.fails: times this round was lost ; L.was: the last numbers asked, which do not come twice in a row. */
  teinte: {
    start(L, K, rng) { L.rng = rng; this.open(L, K, 0); },
    open(L, K, round) { L.round = round; L.fails = 0; L.was = []; this.lay(L, K); },
    lay(L, K) { L.R = K.rounds[L.round]; L.jar = 0; this.fill(L); },
    fill(L) { const l = L.R.want.filter((w) => !L.was.includes(w)); L.want = l[Math.floor(L.rng() * l.length)]; L.was = L.was.concat(L.want).slice(-L.R.jars); Object.assign(L, { red: 0, from: 0, left: L.R.pours, log: [], busy: 0, right: false, lost: false }); },
    /* The last gesture that gives `want`, and what the jar held before it: the whole method. red: it was a red one ; rest: what it did not bring ; before: in the jar, before half of it was emptied. */
    back: (want, n) => { const red = want >= n / 2, rest = want - (red ? n / 2 : 0); return { red: red, rest: rest, before: rest * 2 }; },
    step(L, K, dt) {
      if (!L.busy) return; L.busy = Math.max(0, L.busy - dt); if (L.busy) return;
      if (L.red === L.want) { L.right = true; lessonSay(L, 'right'); } else if (!L.left) { L.lost = true; L.fails++; lessonSay(L, 'lost', { got: L.red, want: L.want }); } else lessonSay(L, 'poured');
    },
    act(L, K, what, id) {
      if (what === 'again') { if (L.busy) return ''; this.lay(L, K); return 'again'; }
      if (what === 'next') { if (!L.right) return ''; if (L.jar + 1 < L.R.jars) { L.jar++; this.fill(L); } else if (L.round >= K.rounds.length - 1) L.done = true; else this.open(L, K, L.round + 1); return 'next'; }
      if (what !== 'pour' || (id !== 'red' && id !== 'pale') || L.busy || L.right || L.lost) return '';
      const red = id === 'red'; L.from = L.red; L.red = L.red / 2 + (red ? L.R.n / 2 : 0); L.left--; L.log.push(red); L.busy = K.pour; return 'pour';
    },
  },

  /* THE MESSENGERS. They cross a ford at night, one or two at a time, with the only lamp, which somebody must bring back. Two walk at the pace of the slower. All must be over before the oil runs out, and there is just enough of it.
   * K.rounds: { sets: what each messenger burns to cross } ; L.men: this set ; L.side: 0 on this bank, 1 over ; L.lamp: the bank it is on ; L.pick: those about to cross ; L.best: the oil given, L.oil: what is left ;
   * L.move: { men, from, cost } while L.busy ; L.out: the lamp died on the way. */
  messagers: {
    /* The least oil that takes them all over. Two ways to bring the two slowest: together, or each one led by the fastest. */
    best: (men) => { const t = men.slice().sort((a, b) => a - b); let n = t.length, s = 0; while (n > 3) { s += Math.min(t[0] + 2 * t[1] + t[n - 1], 2 * t[0] + t[n - 2] + t[n - 1]); n -= 2; } return s + (n === 3 ? t[0] + t[1] + t[2] : t[n - 1]); },
    /* true when the two slowest must cross together. */
    paired: (men) => { const t = men.slice().sort((a, b) => a - b), n = t.length; return n > 3 && 2 * t[1] < t[0] + t[n - 2]; },
    start(L, K, rng) { L.rng = rng; L.was = ''; this.open(L, K, 0); },
    open(L, K, round) { L.round = round; L.fails = 0; this.lay(L, K); },
    lay(L, K) { L.R = K.rounds[L.round]; const l = L.R.sets.filter((m) => m.join() !== L.was); L.men = l[Math.floor(L.rng() * l.length)]; L.was = L.men.join(); L.best = this.best(L.men); Object.assign(L, { side: L.men.map(() => 0), lamp: 0, oil: L.best, pick: [], trips: 0, busy: 0, move: null, out: false, right: false, lost: false }); },
    step(L, K, dt) {
      if (!L.busy) return; L.busy = Math.max(0, L.busy - dt); if (L.busy) return;
      if (!L.out) { for (const i of L.move.men) L.side[i] = 1 - L.move.from; L.lamp = 1 - L.move.from; } L.move = null;
      if (L.side.every((s) => s)) { L.right = true; lessonSay(L, 'right'); } else if (L.out || !L.oil) { L.lost = true; L.fails++; lessonSay(L, 'lost', { out: L.out }); } else lessonSay(L, 'landed');
    },
    act(L, K, what, id) {
      if (what === 'again') { if (L.busy) return ''; this.lay(L, K); return 'again'; }
      if (what === 'next') { if (!L.right) return ''; if (L.round >= K.rounds.length - 1) L.done = true; else this.open(L, K, L.round + 1); return 'next'; }
      if (L.busy || L.right || L.lost) return '';
      if (what === 'pick') { const i = +id; if (!(i in L.men) || L.side[i] !== L.lamp) return ''; if (L.pick.includes(i)) L.pick = L.pick.filter((k) => k !== i); else L.pick = L.pick.concat(i).slice(-2); return 'pick'; }
      if (what !== 'cross' || !L.pick.length) return '';
      const cost = Math.max(...L.pick.map((i) => L.men[i])); L.move = { men: L.pick, from: L.lamp, cost: cost }; L.pick = []; L.out = cost > L.oil; L.oil = Math.max(0, L.oil - cost); L.trips++; L.busy = K.walk; return 'cross';
    },
  },
  /* THE PLAIN. All the beer goes into one field ; a dike that is opened brings its two fields to the same level, then is closed again. Every field must end at K.deep palms.
   * K.rounds: { w, h: fields across and down, walls: pairs of fields that no dike joins }, turned over at random ; L.dikes, L.walls: pairs of fields ; L.h: palms in each ; L.from: before the last opening ; L.at: where the beer was poured, -1 before ;
   * L.left: openings left, one less than there are fields: just enough, if each one goes from a field that has some to a field that has none. */
  plaine: {
    start(L, K, rng) { L.rng = rng; this.open(L, K, 0); },
    open(L, K, round) { L.round = round; L.fails = 0; this.lay(L, K); },
    lay(L, K) {
      const R = L.R = K.rounds[L.round], n = R.w * R.h, fx = L.rng() < 0.5, fy = R.h > 1 && L.rng() < 0.5, turn = (i) => { const x = i % R.w, y = Math.floor(i / R.w); return (fy ? R.h - 1 - y : y) * R.w + (fx ? R.w - 1 - x : x); }, pair = (a, b) => [Math.min(a, b), Math.max(a, b)];
      L.walls = R.walls.map(([a, b]) => pair(turn(a), turn(b))); L.dikes = []; for (let i = 0; i < n; i++) for (const j of [i % R.w < R.w - 1 ? i + 1 : n, i + R.w]) if (j < n && !L.walls.some(([a, b]) => a === i && b === j)) L.dikes.push([i, j]);
      Object.assign(L, { h: Array(n).fill(0), from: null, all: n * K.deep, at: -1, left: n - 1, open: null, busy: 0, right: false, lost: false });
    },
    /* The next dike that still leads to the right end, or null. */
    way(h, dikes, left, deep) {
      if (h.every((v) => v === deep)) return []; if (!left) return null;
      for (const d of dikes) { const [a, b] = d; if (!h[a] === !h[b]) continue; const g = h.slice(), v = (h[a] + h[b]) / 2; if (v < deep) continue; g[a] = g[b] = v; const l = this.way(g, dikes, left - 1, deep); if (l) return [d].concat(l); } return null;
    },
    /* Where to pour: the fields from which it can be done. */
    wells(L, K) { return L.h.map((_, i) => i).filter((i) => this.way(L.h.map((_, j) => (j === i ? L.all : 0)), L.dikes, L.h.length - 1, K.deep)); },
    step(L, K, dt) {
      if (!L.busy) return; L.busy = Math.max(0, L.busy - dt); if (L.busy) return; L.open = null;
      if (L.h.every((v) => v === K.deep)) { L.right = true; lessonSay(L, 'right'); } else if (!L.left) { L.lost = true; L.fails++; lessonSay(L, 'lost', { good: L.h.filter((v) => v === K.deep).length }); } else lessonSay(L, 'flat');
    },
    act(L, K, what, id) {
      if (what === 'again') { if (L.busy) return ''; this.lay(L, K); return 'again'; }
      if (what === 'next') { if (!L.right) return ''; if (L.round >= K.rounds.length - 1) L.done = true; else this.open(L, K, L.round + 1); return 'next'; }
      if (L.busy || L.right || L.lost) return ''; const i = +id;
      if (what === 'field') { if (L.at >= 0 || !(i in L.h)) return ''; L.from = L.h.slice(); L.h[i] = L.all; L.at = i; L.busy = K.flow; return 'field'; }
      if (what !== 'dike' || L.at < 0 || !(i in L.dikes)) return ''; const [a, b] = L.dikes[i]; if (L.h[a] === L.h[b]) { lessonSay(L, 'same'); return 'same'; }
      L.from = L.h.slice(); L.h[a] = L.h[b] = (L.h[a] + L.h[b]) / 2; L.open = i; L.left--; L.busy = K.flow; return 'dike';
    },
  },
  /* THE LAST JAR. Each in turn, the player and the eldest carry away from one to L.R.max jars ; whoever takes the last one serves the lioness. The player says who begins.
   * K.rounds: { jars: how many there may be, max } ; L.all, L.n: jars laid, jars left ; L.turn: 'me', 'her', or '' before the choice ; L.hand: { who, k } while L.busy, and after ; L.wait: seconds she thinks. She never makes a mistake. */
  derniere: {
    start(L, K, rng) { L.rng = rng; L.was = 0; this.open(L, K, 0); },
    open(L, K, round) { L.round = round; L.fails = 0; this.lay(L, K); },
    lay(L, K) { L.R = K.rounds[L.round]; const l = L.R.jars.filter((n) => n !== L.was); L.all = L.n = L.was = l[Math.floor(L.rng() * l.length)]; Object.assign(L, { turn: '', hand: null, wait: 0, busy: 0, right: false, lost: false }); },
    /* What to take so that the other one is left with one jar more than a whole number of turns ; 0: nothing does it. */
    good: (n, max) => (n - 1) % (max + 1),
    take(L, K, who, k) { L.hand = { who: who, k: k }; L.n -= k; L.busy = K.carry; },
    step(L, K, dt) {
      if (L.busy) { L.busy = Math.max(0, L.busy - dt); if (L.busy) return; const who = L.hand.who; if (!L.n) { if (who === 'her') { L.right = true; lessonSay(L, 'right'); } else { L.lost = true; L.fails++; lessonSay(L, 'lost'); } return; } L.turn = who === 'her' ? 'me' : 'her'; if (who === 'her') lessonSay(L, 'took', { took: L.hand.k }); else L.wait = K.think; return; }
      if (L.turn !== 'her' || L.right || L.lost || (L.wait -= dt) > 0) return; L.wait = 0; this.take(L, K, 'her', Math.min(L.n, this.good(L.n, L.R.max) || 1 + Math.floor(L.rng() * L.R.max)));
    },
    act(L, K, what, id) {
      if (what === 'again') { if (L.busy || L.turn === 'her') return ''; this.lay(L, K); return 'again'; }
      if (what === 'next') { if (!L.right) return ''; if (L.round >= K.rounds.length - 1) L.done = true; else this.open(L, K, L.round + 1); return 'next'; }
      if (L.busy || L.right || L.lost) return '';
      if (what === 'first') { if (L.turn || (id !== 'me' && id !== 'her')) return ''; L.turn = id; if (id === 'her') L.wait = K.think; return 'first'; }
      const k = +id; if (what !== 'take' || L.turn !== 'me' || !Number.isInteger(k) || k < 1 || k > Math.min(L.R.max, L.n)) return ''; this.take(L, K, 'me', k); return 'take';
    },
  },
});
