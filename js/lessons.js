/* =====================================================================
 * Myths Fight — lessons.js
 * The lessons of the temple of Heliopolis (docs/20): the jar on the head, against Hapy (« Le porteur d'eau »), the hieroglyphs, against Osiris (« La Maison de Vie »), and the service of Ra (« Le temple d'Héliopolis »). Small games, played outside of any match.
 * One entry of LESSON_RULES per lesson: start(L, K, rng), step(L, K, dt), act(L, K, what, id). L is the state ; L.done: it is learnt ; L.word: what just happened, for the priest ({ k, n, … }, n counts).
 * No drawing, no input, no clock, no Math.random: the screen gives them. Numbers: LESSONS (js/data.js). Screen, words and place: js3d/temple3d.js.
 * ===================================================================== */
function lessonSay(L, k, own) { L.word = Object.assign({ k: k, n: L.word ? L.word.n + 1 : 1 }, own); return k; }
function lessonMix(rng, list) { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }

/* A jar on a head. It falls to one side as a stick held up on the palm would: he must step under it. x: where he stands, to: where the hand of the player leads him, j: where the mouth of the jar is, 0 in the middle ; he can go as far as LESSON_EDGE on both sides, and the pushes die out before it, so that the jar is never out of his reach ; a: how far it leans, at 1 (or -1) it falls. Nothing moves before the first gesture (on). */
const LESSON_EDGE = 1.5;
function lessonUpright(L, K) { L.on = false; L.x = L.to = L.v = L.gust = L.blow = 0; L.j = (L.rng() < 0.5 ? -1 : 1) * K.start; L.a = L.j / K.lean; L.wind = K.calm; L.g = ''; }
function lessonLead(L, what, id) { const x = +id; if (what !== 'lead' || !Number.isFinite(x)) return ''; L.on = true; L.to = Math.max(-LESSON_EDGE, Math.min(LESSON_EDGE, x)); return 'lead'; }
/* W: what pushes it, { wind: how hard, gust: for how long, every: seconds in between } ; side: -1 or 1, or 0 for either. A push rises, then dies down: never a jolt. more: any other push ; pace: how fast he can step, 1 as a rule. False once it has fallen. */
function lessonBalance(L, K, W, side, dt, more, pace) {
  const r = (l) => l[0] + L.rng() * (l[1] - l[0]), d = L.to - L.x, m = K.step * (pace || 1) * dt; L.x += Math.max(-m, Math.min(m, d * Math.min(1, K.ease * dt)));
  if (L.gust > 0) { if ((L.gust -= dt) <= 0) { L.gust = 0; L.wind = r(W.every); } } else if ((L.wind -= dt) <= 0) { L.gust = L.last = W.gust; L.blow = (side || (L.rng() < 0.5 - 0.4 * L.j ? 1 : -1)) * r(W.wind); }   // rather towards the middle: he has no more room at the edges
  let push = (L.gust > 0 ? L.blow * Math.sin(Math.PI * L.gust / L.last) ** 2 : 0) + (more || 0); const out = Math.abs(L.j); if (push * L.j > 0) push *= Math.max(0, Math.min(1, (1.2 - out) / 0.7)); if (out > 0.9) push -= Math.sign(L.j) * (out - 0.9) * 4;   // near the edge, less and less outwards, then back
  L.v += ((W.fall || K.fall) * (L.j - L.x) - K.drag * L.v + push) * dt; L.j += L.v * dt; L.a = (L.j - L.x) / K.lean; return Math.abs(L.a) < 1;
}

const LESSON_RULES = {
  /* THE JAR ON THE HEAD (lessonBalance): the wind pushes it, and he must stay under it for a while. */
  tenir: {
    start(L, K, rng) { L.rng = rng; this.again(L, K); }, again(L, K) { L.t = 0; lessonUpright(L, K); },
    step(L, K, dt) { if (!L.on) return; if (!lessonBalance(L, K, K, 0, dt)) { this.again(L, K); lessonSay(L, 'fell'); } else if ((L.t += dt) >= K.hold) L.done = true; },
    act: (L, K, what, id) => lessonLead(L, what, id),
  },
  /* THE WALK. The same balance, but he walks by himself, and the ground does the pushing: hardly anything on the paving, a slow and wide sway on the sand ; the steps tip the jar back on the way up, then forward on the way down. d: how far he has come. When it falls, one starts again from the last paving. */
  marcher: {
    start(L, K, rng) { L.rng = rng; L.all = K.road.reduce((s, r) => s + r[1], 0); L.d = 0; L.on = false; lessonUpright(L, K); },
    /* What is under his feet: { g, x: how far into it, n: its length, from: where it starts }. */
    ground(K, d) { let from = 0; for (const [g, n] of K.road) { if (d < from + n) return { g: g, x: d - from, n: n, from: from }; from += n; } const [g, n] = K.road[K.road.length - 1]; return { g: g, x: n, n: n, from: from - n }; },
    step(L, K, dt) {
      if (!L.on) return; const u = this.ground(K, L.d), G = K.grounds[u.g]; if (L.g !== u.g) { L.g = u.g; L.wind = Math.min(L.wind, G.every[0]); }
      if (!lessonBalance(L, K, G, u.g === 'marche' ? (u.x < u.n / 2 ? -1 : 1) : 0, dt)) { let d = 0, at = 0; for (const [g, n] of K.road) { if (at <= L.d && g === 'dalle') d = at; at += n; } L.d = d; lessonUpright(L, K); lessonSay(L, 'trip'); } else if ((L.d += G.pace * dt) >= L.all) L.done = true;
    },
    act: (L, K, what, id) => lessonLead(L, what, id),
  },
  /* THE BLOWS. The same balance, on two axes: aside, he stays under the jar ; down, he bends his knees. Every ball that strikes knocks the jar over, the less so the more his knees are bent. But bent legs tire and step slowly, and spent legs stand up by themselves.
     r: the series, of three ; t: s since its start ; plan: its throws, { from: g or d, at: when it leaves the hand, all: s in the air, feint } ; come: balls that have struck ; y: how far the knees are bent, 0 to 1, dip: where the hand of the player leads them ; legs: what is left in them, 1 to 0 ; knocks: the shocks that are still pushing. */
  encaisser: {
    start(L, K, rng) { L.rng = rng; L.r = 0; this.again(L, K); },
    again(L, K) { lessonUpright(L, K); Object.assign(L, { y: 0, dip: 0, legs: 1, spent: false }); this.series(L, K); },
    series(L, K) {
      const S = K.series[L.r], r = (l) => l[0] + L.rng() * (l[1] - l[0]), last = { g: -9, d: -9 }, plan = []; let hit = K.first + S.fly[1], from = '', twin = true;
      for (let i = 0; i < S.n; i++) {
        const two = !twin && L.rng() < S.pair; hit += i ? (two ? K.both : r(S.gap)) : 0; from = two ? (from === 'g' ? 'd' : 'g') : L.rng() < 0.5 ? 'g' : 'd'; twin = two;
        const all = Math.max(S.fly[0], Math.min(r(S.fly), hit - last[from] - K.arm)); plan.push({ from: from, at: hit - all, all: all }); last[from] = hit - all;
      }
      for (const p of plan.slice()) if (L.rng() < S.feint) { const f = { from: L.rng() < 0.5 ? 'g' : 'd', at: p.at + p.all - r([0.5, 0.9]), all: 0, feint: true }; if (f.at > 0.4 && !plan.some((q) => q.from === f.from && Math.abs(q.at - f.at) < K.arm)) plan.push(f); }
      Object.assign(L, { t: 0, plan: plan, come: 0, knocks: [] });
    },
    step(L, K, dt) {
      if (!L.on) return; L.t += dt; const to = L.spent ? 0 : L.dip, m = K.squat * dt; L.y += Math.max(-m, Math.min(m, to - L.y));
      L.legs = Math.max(0, Math.min(1, L.legs + (L.y > 0.15 ? -K.tire * L.y : K.breath) * dt)); if (L.legs <= 0) L.spent = true; else if (L.legs >= K.back) L.spent = false;
      for (const p of L.plan) if (!p.feint && !p.done && L.t >= p.at + p.all) { p.done = true; L.come++; L.knocks.push({ t: 0, f: (p.from === 'g' ? 1 : -1) * K.hit * (1 - K.soak * L.y) }); lessonSay(L, L.y >= 0.6 ? 'held' : 'hard', { t: L.t }); }
      let push = 0; for (const k of L.knocks) { k.t += dt; if (k.t < K.shock) push += k.f * Math.sin(Math.PI * k.t / K.shock) ** 2; } L.knocks = L.knocks.filter((k) => k.t < K.shock);
      if (!lessonBalance(L, K, K, 0, dt, push, 1 - K.slow * L.y)) { this.again(L, K); lessonSay(L, 'dropped'); return; }
      if (L.come >= K.series[L.r].n && !L.knocks.length) { if (++L.r >= K.series.length) L.done = true; else { this.series(L, K); lessonSay(L, 'more'); } }
    },
    act(L, K, what, id) { const y = +id; if (what !== 'dip') return lessonLead(L, what, id); if (!Number.isFinite(y)) return ''; L.on = true; L.dip = Math.max(0, Math.min(1, y)); return 'dip'; },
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
/* Alpha (QuickQuests, js/quests.js): learnt at once, without playing. end: what a lesson leaves behind, if it shows. */
function endLesson(L) { const R = LESSON_RULES[L.id]; if (R.end) R.end(L, LESSONS[L.id]); L.done = true; }
/* What it did ('' = nothing). */
function actLesson(L, what, id) { return L.done ? '' : LESSON_RULES[L.id].act(L, LESSONS[L.id], what, id); }
