/* =====================================================================
 * Myths Fight — lessons-svarga.js
 * The lessons of the forest of Naimisha (docs/20), for the quests of Svarga. Same shape as js/lessons.js, which must be loaded first: start(L, K, rng), step(L, K, dt), act(L, K, what, id).
 * « Les trois feux », against Agni: to light, to draw, to feed. Numbers: LESSONS (js/data.js). Screen, words and place: js3d/naimisha3d.js.
 * ===================================================================== */
Object.assign(LESSON_RULES, {
  /* THE FIRE DRILL. phase 'drill': the rope goes to and fro and turns the stick ; heat, 0 to 1: full strokes at a steady pace warm the wood, hurried ones slip, and it cools by itself. 'carry': the ember is brought to the dry straw, x from 0 to 1, without haste: wind and time eat its life. 'blow': breath by breath, each one once the glow has faded ; too much scatters it.
     p, to: where the rope is, and where the hand leads it, -1 to 1 ; side: the end it reached last. */
  allumer: {
    start(L) { Object.assign(L, { phase: 'drill', heat: 0, p: 0, to: 0, side: 0, since: 9, x: 0, life: 1, glow: 0, n: 0 }); },
    step(L, K, dt) {
      if (L.phase === 'drill') {
        const m = K.pull * dt; L.since += dt; L.p += Math.max(-m, Math.min(m, L.to - L.p)); L.heat = Math.max(0, L.heat - K.cool * dt); const s = L.p > K.full ? 1 : L.p < -K.full ? -1 : 0;
        if (s && s !== L.side) { const first = !L.side; L.side = s; if (!first) { if (L.since < K.beat[0]) lessonSay(L, 'slip'); else if (L.since <= K.beat[1]) L.heat += K.warm; } L.since = 0; if (L.heat >= 1) { L.phase = 'carry'; L.x = L.to = 0; L.life = 1; lessonSay(L, 'ember'); } }
      } else if (L.phase === 'carry') {
        const was = L.x; L.x += (L.to - L.x) * Math.min(1, K.follow * dt); L.life -= dt / K.last + Math.max(0, Math.abs(L.x - was) / dt - K.soft) * K.wind * dt;
        if (L.x >= 0.94) { L.phase = 'blow'; L.glow = K.glow; L.n = 0; lessonSay(L, 'straw'); } else if (L.life <= 0) { L.phase = 'drill'; L.heat = K.again; L.p = L.to = L.side = 0; lessonSay(L, 'died'); }
      } else if ((L.glow -= K.fade * dt) <= 0) { L.glow = K.glow; L.n = 0; lessonSay(L, 'cold'); }
    },
    act(L, K, what, id) {
      const x = +id;
      if (what === 'pull' && L.phase === 'drill' && Number.isFinite(x)) { L.to = Math.max(-1, Math.min(1, x)); return what; }
      if (what === 'carry' && L.phase === 'carry' && Number.isFinite(x)) { L.to = Math.max(0, Math.min(1, x)); return what; }
      if (what !== 'blow' || L.phase !== 'blow') return '';
      if (L.glow > K.low) { L.glow = K.glow; L.n = 0; return lessonSay(L, 'scatter'); }
      L.glow += K.breath; if (++L.n >= K.want) { L.done = true; return 'blow'; } return lessonSay(L, 'breath');
    },
  },
  /* THE THREE HEARTHS. A rope tied to a stake draws them on the ground: round for the house, square for the offerings, half-moon for the ancestors, all of the same area. First each one along its marks, then the storyteller only names a fire: where is it, and what is its shape?
     want: the fire to draw ; marked: its marks are shown ; hit: which points of the outline are drawn ; at: the last one, -1 when the rope is slack ; on: the figure under the hand, '' when it is up. */
  tracer: {
    end(L, K) { L.drawn = K.figures.map((f) => f.id); L.on = ''; },
    start(L, K, rng) { L.r = 0; L.list = K.figures.map((f) => f.id).concat(lessonMix(rng, K.figures.map((f) => f.id))); L.drawn = []; this.next(L, K); },
    next(L, K) { L.want = L.list[L.r]; L.marked = L.r < K.figures.length; L.hit = K.shape(L.want).map(() => false); L.at = -1; L.on = ''; if (L.r === K.figures.length) L.drawn = []; }, step() {},
    act(L, K, what, id) {
      if (what === 'lift') { L.at = -1; L.on = ''; return what; } if (what !== 'draw' || !Array.isArray(id) || !id.every(Number.isFinite)) return ''; const [x, y] = id;
      if (!L.on) { const f = K.figures.reduce((b, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b)); if (Math.hypot(f.x - x, f.y - y) > K.reach) return ''; L.on = f.id; if (f.id !== L.want) return lessonSay(L, 'wrong', { of: f.id }); }
      if (L.on !== L.want) return '';
      const l = K.shape(L.want), n = l.length; let i = 0; for (let j = 1; j < n; j++) if (Math.hypot(l[j][0] - x, l[j][1] - y) < Math.hypot(l[i][0] - x, l[i][1] - y)) i = j;
      if (Math.hypot(l[i][0] - x, l[i][1] - y) > K.slack) { L.at = -1; return ''; }   // the rope is no longer taut: nothing is drawn, nothing is lost
      if (L.at >= 0) { const d = ((i - L.at) % n + n) % n, back = d > n / 2, m = back ? n - d : d; if (m <= K.skip) for (let j = 0; j <= m; j++) L.hit[((L.at + (back ? -j : j)) % n + n) % n] = true; } L.hit[i] = true; L.at = i;
      if (L.hit.filter(Boolean).length < n - 1) return 'draw'; const of = L.want; L.drawn.push(of); if (++L.r >= L.list.length) L.done = true; else this.next(L, K); return lessonSay(L, 'drawn', { of: of });
    },
  },
  /* THE BUTTER. The ladle is tipped above the fire, and the thread must neither break nor flood. The emptier the ladle, the more it has to be tipped ; upright, it fills again in the pot. t: seconds of good thread ; flow: what runs out ; how: 'thin', 'good' or 'flood'. */
  nourrir: {
    start(L) { Object.assign(L, { r: 0, t: 0, tilt: 0, to: 0, fill: 1, flow: 0, how: '' }); },
    step(L, K, dt) {
      const m = K.turn * dt, R = K.rounds[L.r]; L.tilt += Math.max(-m, Math.min(m, L.to - L.tilt)); if (L.tilt < K.upright) L.fill = Math.min(1, L.fill + K.scoop * dt);
      L.flow = L.fill > 0 ? Math.max(0, L.tilt - K.lip - (1 - L.fill) * K.deep) * K.gain : 0; L.fill = Math.max(0, L.fill - L.flow * dt / K.size); const how = L.flow <= 0.02 ? '' : L.flow < R.band[0] ? 'thin' : L.flow > R.band[1] ? 'flood' : 'good';
      if (how === 'flood' && L.how !== 'flood') lessonSay(L, 'flood'); if (L.fill <= 0 && L.how) lessonSay(L, 'empty'); L.how = how;
      if (how === 'good') L.t += dt; else if (how === 'flood') L.t = Math.max(0, L.t - K.lose * dt); if (L.t < R.hold) return; L.t = 0; if (++L.r >= K.rounds.length) L.done = true; else lessonSay(L, 'more');
    },
    act(L, K, what, id) { const x = +id; if (what !== 'tip' || !Number.isFinite(x)) return ''; L.to = Math.max(0, Math.min(1, x)); return what; },
  },
});
