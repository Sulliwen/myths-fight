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
});
