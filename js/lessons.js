/* =====================================================================
 * Myths Fight — lessons.js
 * The lessons of the temple of Heliopolis (docs/20): the service of Ra (« Le temple d'Héliopolis »), and the hieroglyphs, against Osiris (« La Maison de Vie »). Small games, played outside of any match.
 * One entry of LESSON_RULES per lesson: start(L, K, rng), step(L, K, dt), act(L, K, what, id). L is the state ; L.done: it is learnt ; L.word: what just happened, for the priest ({ k, n, … }, n counts).
 * No drawing, no input, no clock, no Math.random: the screen gives them. Numbers: LESSONS (js/data.js). Screen, words and place: js3d/temple3d.js.
 * ===================================================================== */
function lessonSay(L, k, own) { L.word = Object.assign({ k: k, n: L.word ? L.word.n + 1 : 1 }, own); return k; }
function lessonMix(rng, list) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }

const LESSON_RULES = {
  /* THE GARDEN. The scroll of Ramesses III is open for a few seconds, then one gathers by heart. A thing that is not on it opens the scroll again. */
  jardin: {
    start(L, K, rng) { Object.assign(L, { list: lessonMix(rng, K.good), got: [], open: K.read, wrong: 0 }); },
    step(L, K, dt) { if (L.open > 0 && (L.open -= dt) <= 0) { L.open = 0; lessonSay(L, 'shut'); } },
    act(L, K, what, id) {
      if (what === 'close') { if (L.open > 0) { L.open = 0; lessonSay(L, 'shut'); } return ''; }
      if (what !== 'pick' || L.open > 0 || L.got.includes(id)) return '';
      if (!K.good.includes(id)) { if (!K.wrong.includes(id)) return ''; L.wrong++; L.open = K.again; return lessonSay(L, 'wrong', { of: id }); }
      L.got.push(id); if (L.got.length === K.good.length) L.done = true; return lessonSay(L, 'good', { of: id });
    },
  },
  /* THE POOL. Ten days of purity, that nobody counts for the player: water every day, the razor every other day, and out on the morning after the tenth. L.day: days over ; L.k: how far this one is, 0 to 1. */
  bassin: {
    start(L, K, rng) { Object.assign(L, { rng: rng, day: 0, k: 0, last: this.length(K, rng), wet: false, shaved: false, bare: 0, tries: (L.tries || 0) + 1 }); },
    length: (K, rng) => K.day[0] + rng() * (K.day[1] - K.day[0]),
    fail(L, K, why, own) { this.start(L, K, L.rng); return lessonSay(L, why, own); },
    step(L, K, dt) {
      if ((L.k += dt / L.last) < 1) return;
      if (!L.wet) { this.fail(L, K, 'dry'); return; }
      L.bare = L.shaved ? 0 : L.bare + 1; if (L.bare >= K.razor) { this.fail(L, K, 'hairy'); return; }
      L.day++; L.k = 0; L.last = this.length(K, L.rng); L.wet = L.shaved = false; if (L.day >= K.days + K.late) this.fail(L, K, 'late');
    },
    act(L, K, what) {
      if (what === 'wash') { if (L.wet) return ''; L.wet = true; return 'wash'; }
      if (what === 'shave') { if (L.shaved) return ''; L.shaved = true; return 'shave'; }
      if (what !== 'out') return ''; if (L.day < K.days) return this.fail(L, K, 'early', { left: K.days - L.day }); L.done = true; return lessonSay(L, 'pure');
    },
  },
  /* THE HOURS. The sun jumps to another moment of the day: read the shadow, then burn the incense of that hour before the ember dies. L.sun: 0 at sunrise, 1 at sunset. */
  heures: {
    start(L, K, rng) { Object.assign(L, { rng: rng, good: 0, hour: -1, run: 0 }); this.turn(L, K); },
    turn(L, K) { let h = Math.floor(L.rng() * 3); if (h === L.hour) h = (h + 1 + Math.floor(L.rng() * 2)) % 3; L.hour = h; const [a, b] = K.sun[h]; L.sun = a + L.rng() * (b - a); L.left = K.ember; },
    step(L, K, dt) { if ((L.left -= dt) <= 0) { const h = L.hour; L.good = Math.max(0, L.good - 1); this.turn(L, K); lessonSay(L, 'cold', { hour: h }); } },
    act(L, K, what, id) {
      const i = K.scents.indexOf(id), h = L.hour; if (what !== 'burn' || i < 0) return '';
      if (i !== h) { L.good = Math.max(0, L.good - 1); this.turn(L, K); return lessonSay(L, 'wrong', { hour: h }); }
      if (++L.good >= K.want) L.done = true; else this.turn(L, K); return lessonSay(L, 'good', { hour: h });
    },
  },
  /* THE SERVICE. The priest shows the first gestures of the rite, the player does them again ; then more of them, then all. L.show: the one he is showing, or -1 ; L.at: how many the player has done. */
  service: {
    start(L, K, rng) { Object.assign(L, { rng: rng, round: 0, at: 0 }); this.look(L, K); },
    look(L, K) { L.at = 0; L.show = 0; L.left = K.show; L.keys = lessonMix(L.rng, K.order.slice(0, K.rounds[L.round])); },
    step(L, K, dt) { if (L.show < 0 || (L.left -= dt) > 0) return; L.left = K.show; if (++L.show >= K.rounds[L.round]) { L.show = -1; lessonSay(L, 'yours'); } },
    act(L, K, what, id) {
      if (what !== 'do' || L.show >= 0 || !L.keys.includes(id)) return ''; const want = K.order[L.at];
      if (id !== want) { const at = L.at; this.look(L, K); return lessonSay(L, 'wrong', { of: want, after: K.order[at - 1] || '' }); }
      if (++L.at < K.rounds[L.round]) return lessonSay(L, 'good', { of: id });
      if (L.round === K.rounds.length - 1) L.done = true; else { L.round++; this.look(L, K); } return lessonSay(L, L.done ? 'good' : 'more', { of: id });
    },
  },
  /* THE GAZE. The signs look at the beginning of the line: one goes to meet them. L.way: the side they look at, 'g' (left) or 'd' (right) ; from K.cols on, the word stands in two columns. */
  regard: {
    start(L, K, rng) { Object.assign(L, { rng: rng, good: 0, turn: 0, words: lessonMix(rng, K.words), way: rng() < 0.5 ? 'g' : 'd' }); this.ask(L, K); },
    ask(L, K) { L.w = L.words[L.turn % L.words.length]; L.cols = L.good >= K.cols; L.turn++; if (L.turn > 1) L.way = L.rng() < 0.6 ? (L.way === 'g' ? 'd' : 'g') : L.way; },
    step() {},
    act(L, K, what, id) {
      if (what !== 'side' || (id !== 'g' && id !== 'd')) return ''; const ok = id === L.way;
      if (!ok) { const was = L.way; L.good = Math.max(0, L.good - 1); this.ask(L, K); return lessonSay(L, 'wrong', { way: was }); }
      if (++L.good >= K.want) L.done = true; else this.ask(L, K); return lessonSay(L, 'good');
    },
  },
  /* THE SOUNDS. A few signs that are worth one sound each, shown for a moment, then asked one by one ; a mistake shows them again, and the sign comes back later. */
  sons: {
    start(L, K, rng) { Object.assign(L, { rng: rng, group: 0, wrong: 0 }); this.show(L, K); },
    show(L, K) { L.list = K.groups[L.group]; L.queue = lessonMix(L.rng, L.list); L.open = K.read; },
    ask(L) { L.keys = lessonMix(L.rng, L.list); },
    step(L, K, dt) { if (L.open > 0 && (L.open -= dt) <= 0) { L.open = 0; this.ask(L); lessonSay(L, 'shut'); } },
    act(L, K, what, id) {
      if (what === 'close') { if (L.open > 0) { L.open = 0; this.ask(L); lessonSay(L, 'shut'); } return ''; }
      if (what !== 'sound' || L.open > 0 || !L.keys.includes(id)) return ''; const s = L.queue[0];
      if (id !== s) { L.wrong++; L.queue.push(L.queue.shift()); L.open = K.again; return lessonSay(L, 'wrong', { of: s }); }
      L.queue.shift(); if (L.queue.length) { this.ask(L); return lessonSay(L, 'good', { of: s }); }
      if (L.group === K.groups.length - 1) L.done = true; else { L.group++; this.show(L, K); } return lessonSay(L, L.done ? 'good' : 'more', { of: s });
    },
  },
  /* THE SILENT SIGNS. The last sign of a word is not said: it tells what the word is about. Three meanings, one is right. */
  muets: {
    start(L, K, rng) { Object.assign(L, { rng: rng, good: 0, deck: lessonMix(rng, Object.keys(K.words)) }); this.ask(L, K); },
    ask(L, K) { L.w = L.deck[0]; L.deck.push(L.deck.shift()); L.keys = lessonMix(L.rng, [L.w].concat(K.words[L.w])); },
    step() {},
    act(L, K, what, id) {
      if (what !== 'mean' || !L.keys.includes(id)) return ''; const w = L.w;
      if (id !== w) { L.good = Math.max(0, L.good - 1); this.ask(L, K); return lessonSay(L, 'wrong', { of: w }); }
      if (++L.good >= K.want) L.done = true; else this.ask(L, K); return lessonSay(L, 'good', { of: w });
    },
  },
  /* THE CARTOUCHE. The names of kings, sound by sound, in the order one reads them ; the last one looks the other way. */
  cartouche: {
    start(L, K, rng) { Object.assign(L, { rng: rng, round: 0, at: 0 }); this.name(L, K); },
    name(L, K) { L.at = 0; L.keys = lessonMix(L.rng, K.kings[L.round].keys); },
    step() {},
    act(L, K, what, id) {
      if (what !== 'spell' || !L.keys.includes(id)) return ''; const N = K.kings[L.round];
      if (id !== N.say[L.at]) { const at = L.at; this.name(L, K); return lessonSay(L, 'wrong', { of: N.id, at: at }); }
      if (++L.at < N.say.length) return lessonSay(L, 'good', { of: N.id });
      if (L.round === K.kings.length - 1) L.done = true; else { L.round++; this.name(L, K); } return lessonSay(L, L.done ? 'good' : 'more', { of: N.id });
    },
  },
};
/* rng: a function that gives numbers from 0 to 1. */
function startLesson(id, rng) { const L = { id: id, done: false, word: null }; LESSON_RULES[id].start(L, LESSONS[id], rng); return L; }
function stepLesson(L, dt) { if (!L.done) LESSON_RULES[L.id].step(L, LESSONS[L.id], dt); }
/* What it did ('' = nothing). */
function actLesson(L, what, id) { return L.done ? '' : LESSON_RULES[L.id].act(L, LESSONS[L.id], what, id); }
