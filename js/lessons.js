/* =====================================================================
 * Myths Fight — lessons.js
 * The lessons of the temple of Heliopolis (docs/20): the jar on the head, against Hapy (« Le porteur d'eau »), the hieroglyphs, against Osiris (« La Maison de Vie »), and the service of Ra (« Le temple d'Héliopolis »). Small games, played outside of any match.
 * One entry of LESSON_RULES per lesson: start(L, K, rng), step(L, K, dt), act(L, K, what, id). L is the state ; L.done: it is learnt ; L.word: what just happened, for the priest ({ k, n, … }, n counts).
 * No drawing, no input, no clock, no Math.random: the screen gives them. Numbers: LESSONS (js/data.js). Screen, words and place: js3d/temple3d.js.
 * ===================================================================== */
function lessonSay(L, k, own) { L.word = Object.assign({ k: k, n: L.word ? L.word.n + 1 : 1 }, own); return k; }
function lessonMix(rng, list) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }

const LESSON_RULES = {
  /* THE JAR ON THE HEAD. It falls to one side as a stick held up on the palm would, and the wind pushes it: he must step under it. x: where he stands, to: where the hand of the player leads him, j: where the mouth of the jar is, all from -1 to 1 ; a: how far it leans, at 1 (or -1) it falls. Nothing moves before the first gesture (on). */
  tenir: {
    start(L, K, rng) { L.rng = rng; this.again(L, K); },
    again(L, K) { L.on = false; L.t = L.x = L.to = L.v = 0; L.j = (L.rng() < 0.5 ? -1 : 1) * K.start; L.a = L.j / K.lean; L.wind = K.calm + this.next(L, K); L.gust = 0; L.blow = 0; },
    next: (L, K) => K.every[0] + L.rng() * (K.every[1] - K.every[0]),
    step(L, K, dt) {
      if (!L.on) return; const d = L.to - L.x, m = K.step * dt; L.x += Math.max(-m, Math.min(m, d * Math.min(1, K.ease * dt)));
      if (L.gust > 0) { if ((L.gust -= dt) <= 0) { L.gust = 0; L.wind = this.next(L, K); } } else if ((L.wind -= dt) <= 0) { L.gust = K.gust; L.blow = (L.rng() < 0.5 - 0.4 * L.j ? 1 : -1) * (K.wind[0] + L.rng() * (K.wind[1] - K.wind[0])); }   // the wind rather blows towards the middle: he has no more room at the edges
      const push = L.gust > 0 ? L.blow * Math.sin(Math.PI * L.gust / K.gust) ** 2 : 0;   // a gust rises, then dies down: never a jolt
      L.v += (K.fall * (L.j - L.x) - K.drag * L.v + push) * dt; L.j += L.v * dt; L.a = (L.j - L.x) / K.lean;
      if (Math.abs(L.a) >= 1) { this.again(L, K); lessonSay(L, 'fell'); } else if ((L.t += dt) >= K.hold) L.done = true;
    },
    act(L, K, what, id) { const x = +id; if (what !== 'lead' || !Number.isFinite(x)) return ''; L.on = true; L.to = Math.max(-1, Math.min(1, x)); return 'lead'; },
  },
  /* THE WALK. Three grounds, each with the pace it bears: faster, the water rocks (slosh, 1: it spills) ; too slow, the time runs out. He walks faster and faster as long as the player presses, and slows down when he lets go. */
  marcher: {
    start(L, K) { L.all = K.road.reduce((s, r) => s + r[1], 0); this.again(L); }, again(L) { L.on = L.push = false; L.x = L.pace = L.slosh = L.t = 0; },
    ground(K, x) { for (const [g, n] of K.road) { if (x < n) return g; x -= n; } return K.road[K.road.length - 1][0]; },
    step(L, K, dt) {
      if (!L.on) return; L.pace = Math.max(0, Math.min(K.top, L.pace + (L.push ? K.quick : -K.slow) * dt));
      const over = L.pace - K.ok[this.ground(K, L.x)]; L.t += dt; L.x += L.pace * K.speed * dt; L.slosh = Math.max(0, L.slosh + (over > 0 ? over * K.slop : -K.calm) * dt);
      if (L.slosh >= 1) { this.again(L); lessonSay(L, 'slip'); } else if (L.x >= L.all) L.done = true; else if (L.t >= K.time) { this.again(L); lessonSay(L, 'slow'); }
    },
    act(L, K, what, id) { const p = id === '1'; if (what !== 'hold' || p === L.push) return ''; L.push = p; if (p) L.on = true; return 'hold'; },
  },
  /* THE BLOWS. Balls come from the left or from the right, some faster than others: the knees must be bent when they strike, and they do not stay bent. */
  encaisser: {
    start(L, K, rng) { Object.assign(L, { rng: rng, good: 0, ball: null, wait: 1, bend: 0, rest: 0 }); },
    step(L, K, dt) {
      if (L.bend > 0) { if ((L.bend -= dt) <= 0) { L.bend = 0; L.rest = K.rest; } } else if (L.rest > 0) L.rest = Math.max(0, L.rest - dt); const b = L.ball, r = (l) => l[0] + L.rng() * (l[1] - l[0]);
      if (!b) { if ((L.wait -= dt) <= 0) L.ball = { from: L.rng() < 0.5 ? 'g' : 'd', t: 0, all: r(K.fly) }; return; }
      if ((b.t += dt) < b.all) return; L.ball = null; L.wait = r(K.gap); if (L.bend > 0) { if (++L.good >= K.want) L.done = true; lessonSay(L, 'held'); } else { L.good = Math.max(0, L.good - 1); lessonSay(L, 'spilt'); }
    },
    act(L, K, what) { if (what !== 'bend' || L.bend > 0 || L.rest > 0) return ''; L.bend = K.bend; return 'bend'; },
  },
  /* THE MEASURE. Two jars and the pool: fill to the brim, empty, or pour one into the other, until one holds what the priest asks for. The same moves as against Hapy (js/pails.js). right: the jar that holds it, -1 for none ; everything then stays as it is until the player goes on ('next'). */
  mesurer: {
    start(L) { L.round = 0; L.hold = [0, 0]; L.right = -1; }, step() {},
    act(L, K, what, id) {
      const i = +id, j = 1 - i, h = L.hold, C = K.caps; if (L.right >= 0) { if (what !== 'next') return ''; L.right = -1; if (++L.round >= K.rounds.length) L.done = true; else L.hold = [0, 0]; return 'next'; } if (i !== 0 && i !== 1) return '';
      if (what === 'fill' && h[i] < C[i]) h[i] = C[i]; else if (what === 'empty' && h[i]) h[i] = 0; else if (what === 'pour' && h[i] && h[j] < C[j]) { const n = Math.min(h[i], C[j] - h[j]); h[i] -= n; h[j] += n; } else return '';
      L.right = h.indexOf(K.rounds[L.round]); return L.right < 0 ? what : lessonSay(L, 'right');
    },
  },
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
