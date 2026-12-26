/* =====================================================================
 * Myths Fight 3D — graphics3d.js
 * Graphics quality (docs/07 « Graphismes »): three levels, chosen by measuring this machine before its first game, and lowered if a game runs slowly.
 * The player may set the level, or one detail of it, in the Options. What was measured belongs to this machine: it is kept apart from the settings, and never sent with the account.
 * ===================================================================== */
const Graphics3D = (function () {
  const KEY = 'mythfight_graphics', ORDER = ['legere', 'moyenne', 'haute'], DETAILS = ['resolution', 'shadows', 'decor'];
  const LEVELS = { legere: { resolution: 'reduite', shadows: 'sans', decor: 'leger' }, moyenne: { resolution: 'pleine', shadows: 'simples', decor: 'leger' }, haute: { resolution: 'pleine', shadows: 'nettes', decor: 'complet' } };
  const SHADOW = { nettes: 2048, simples: 1024 };   // width of the shadow map, twice its height
  // most ms for an image of an empty battlefield (a battle costs 2 to 3 times more) ; beyond `FAR` times that, straight to the lightest ; images drawn before measuring (programs, textures) ; last images looked at « à équilibrer »
  const BUDGET = 10, FAR = 4, WARM = 2, SAMPLES = 8, FEW = 3;
  // A graphics card at rest runs up to ten times slower and takes some 0.2 s of work to wake up: a good time is believed at once, a bad one only after `SETTLE` ms of work. `BUSY`: ms of work between two refreshes of the page
  const SETTLE = 1000, BUSY = 30;
  const SLOW = { fps: 28, over: 4 };   // a game under so many images a second, for so many seconds: one level down « à équilibrer »
  let kept = null, now = '', test = null, slow = { n: 0, t: 0 };

  /* This machine: another graphics card or another screen is measured again. */
  const machine = () => [gpuName(), Math.round(screen.width * screen.height * Math.pow(window.devicePixelRatio || 1, 2) / 1e5)].join('|');
  try { const k = JSON.parse(localStorage.getItem(KEY)); if (k && ORDER.indexOf(k.level) >= 0) kept = k; } catch (e) {}
  const keep = (level) => { kept = { level: level, machine: machine() }; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) {} };
  const measured = () => (kept && kept.machine === machine() ? kept.level : '');
  const SOFT = /swiftshader|llvmpipe|softpipe|basic render|software/i;   // no graphics card at all: nothing to measure
  const auto = () => !LEVELS[MFSettings.get('graphics')];
  const best = () => (MFEnv.compact ? 'moyenne' : 'haute');   // the finest details cannot be seen on a small touch screen
  const level = () => (auto() ? now || measured() || best() : MFSettings.get('graphics'));
  const value = (k) => { const own = MFSettings.get(k); return own && own !== 'auto' ? own : LEVELS[level()][k]; };
  const ratio = () => { const full = Math.min(2, window.devicePixelRatio || 1); return value('resolution') === 'pleine' ? full : Math.max(0.75, full / 2); };

  /* The scenery is read by Land3D at each image. */
  function apply() {
    if (renderer.getPixelRatio() !== ratio()) renderer.setPixelRatio(ratio());
    const w = SHADOW[value('shadows')] || 0, s = sunLight.shadow; sunLight.castShadow = !!w;
    if (w && s.mapSize.x !== w) { s.mapSize.set(w, w / 2); if (s.map) { s.map.dispose(); s.map = null; } }
  }
  const go = (l) => { now = l; apply(); };

  /* A new game: the first one on this machine waits for the measure, behind the loading screen (modelsReady). */
  function begin() { slow = { n: 0, t: 0 }; if (!auto() || measured() || test) return; if (SOFT.test(gpuName())) choose(ORDER[0]); else { test = { warm: WARM, times: [] }; go(best()); } }
  function choose(l) { test = null; now = ''; keep(l); apply(); }
  /* After each image drawn behind the loading screen, once the models are there and nothing else loads: draws it again and times it. readPixels waits for the graphics card. True: the level is chosen. */
  function measure() {
    if (!test || test.warm-- > 0) return false;
    const gl = renderer.getContext(), px = new Uint8Array(4), l = test.times, draw = () => { renderScene(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    if (!test.from) { draw(); test.from = performance.now(); }   // the image under way may still be waiting
    for (let i = 0, t = performance.now(), t0 = t; i < SAMPLES && t - t0 < BUSY; i++) { draw(); const end = performance.now(); l.push(end - t); t = end; }
    const last = l.slice(-SAMPLES).sort((a, b) => a - b), ms = last[last.length >> 2], i = ORDER.indexOf(now), settled = performance.now() - test.from >= SETTLE && l.length >= FEW;
    if (l.length >= SAMPLES && ms <= BUDGET) choose(now); else if (!settled) return false;
    else if (i <= 1 || ms > BUDGET * FAR) choose(ORDER[0]); else { test = { warm: WARM, times: [] }; go(ORDER[i - 1]); }   // the lightest needs no measure: there is nothing below
    return !test;
  }

  /* Once per image of a game, dt in real seconds. busy: a game is being played, and nothing is loading. True: the level has just gone down. */
  function pace(dt, busy) {
    if (!busy || dt > 0.4 || !auto()) { slow = { n: 0, t: 0 }; return false; }   // longer: the page was hidden
    slow.n++; slow.t += dt; if (slow.t < SLOW.over) return false;
    const fps = slow.n / slow.t, i = ORDER.indexOf(level()); slow = { n: 0, t: 0 };
    if (fps >= SLOW.fps || i < 1) return false;
    choose(ORDER[i - 1]); return true;
  }

  return {
    LEVELS: LEVELS, ORDER: ORDER,
    begin: begin, measure: measure, measuring: () => !!test, pace: pace, apply: apply,
    level: level, value: value, measured: measured, auto: auto,
    /* From the Options. A level sets every detail ; a detail changes alone. */
    set: function (k, v) { MFSettings.set(k, v); if (k === 'graphics') { DETAILS.forEach((d) => MFSettings.set(d, 'auto')); now = ''; } apply(); },
    forget: function () { kept = null; now = ''; try { localStorage.removeItem(KEY); } catch (e) {} apply(); },   // measured again before the next game
  };
})();
