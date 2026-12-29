/* =====================================================================
 * Myths Fight — resume.js
 * The game under way, kept in this browser (docs/06 « Reprendre une partie »): after a crash, a closed tab or a power cut, the player goes on where they were.
 * A world is made of plain objects that point at each other, plus the draws (makeRNG): each object is written once, the others give its number.
 * Only games against the AI: a duel lives on the server, a trial and the introduction are short. Nothing here draws ; the screen is in js/menu-ui.js.
 * Not part of the account (js/accounts.js): it stays on this device, but says whose it is.
 * ===================================================================== */
const MFResume = (function () {
  const KEY = 'mythfight_partie', NOW = 'mythfight_reprise', EVERY = 10, TRIES = 2, KEEP = 7 * 86400000;   // seconds between two saves ; resumed that many times without holding until the next save: given up ; ms before it is forgotten
  const SKIP = ['sight'];   // worked out again at each step
  const is = (o, name) => Object.prototype.toString.call(o) === '[object ' + name + ']';
  let wait = EVERY, tries = 0;   // tries: times this game was taken up without holding since

  /* World → text. A value: itself, or [number of an object], or { special }. */
  function pack(world) {
    const list = [], number = new Map();
    const value = (v) => {
      if (typeof v === 'number' && !isFinite(v)) return { n: String(v) };
      if (typeof v === 'function') { if (!v.at) throw new Error('resume: function'); return { r: v.at() }; }
      if (v === undefined) return { u: 1 };
      if (!v || typeof v !== 'object') return v;
      if (!number.has(v)) { number.set(v, list.length); list.push(v); }
      return [number.get(v)];
    };
    const out = [];
    for (let i = 0; i < list.length || !i; i++) {   // `list` grows as it is read
      if (!i && !list.length) value(world);
      const o = list[i];
      if (Array.isArray(o)) out.push({ a: o.map(value) });
      else if (is(o, 'Set')) out.push({ s: [...o].map(value) });
      else if (is(o, 'Map')) out.push({ m: [...o].map(([k, v]) => [value(k), value(v)]) });
      else { const e = {}; for (const k in o) if (!(o === world && SKIP.includes(k)) && o[k] !== undefined) e[k] = value(o[k]); out.push({ o: e }); }
    }
    return JSON.stringify(out);
  }
  function unpack(text) {
    const src = JSON.parse(text), made = src.map((e) => (e.a ? [] : e.s ? new Set() : e.m ? new Map() : {}));
    const value = (v) => (Array.isArray(v) ? made[v[0]] : v && typeof v === 'object' ? ('r' in v ? makeRNG(v.r) : 'n' in v ? Number(v.n) : undefined) : v);
    src.forEach((e, i) => { const t = made[i];
      if (e.a) for (const v of e.a) t.push(value(v)); else if (e.s) for (const v of e.s) t.add(value(v)); else if (e.m) for (const [k, v] of e.m) t.set(value(k), value(v));
      else for (const k in e.o) t[k] = value(e.o[k]); });
    return made[0];
  }

  const build = () => (typeof window !== 'undefined' && window.MF_BUILD) || 'dev';
  const who = () => (typeof MFAccount !== 'undefined' ? MFAccount.last() : '');
  function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function drop() { wait = EVERY; tries = 0; try { localStorage.removeItem(KEY); } catch (e) {} }
  const kept = (w) => w.state === 'playing' && !w.duel && !w.trial && !w.tutorial && !w.sandbox && !w.tryout;
  function save(w) {
    wait = EVERY; if (!kept(w)) return false;
    try { localStorage.setItem(KEY, JSON.stringify({ build: build(), who: who(), at: Date.now(), t: w.t, left: w.players.left.faction, right: w.players.right.faction, level: w.players.right.aiLevel, uid: _uid, tries: tries, world: pack(w) })); return true; }
    catch (e) { return false; }   // storage full or refused: the game goes on without it
  }
  return {
    pack: pack, unpack: unpack, save: save, drop: drop,
    /* Called at each image that went well, dt in real seconds. */
    tick: function (w, dt) { if ((wait -= dt) > 0) return; tries = 0; save(w); },
    /* The game that waits, or null. Another version of the game may have other rules: it does not take it up. */
    waiting: function () {
      const s = read(); if (!s) return null;
      if (s.build !== build() || s.tries >= TRIES || !(Date.now() - s.at < KEEP) || !FACTIONS[s.left] || !FACTIONS[s.right]) { drop(); return null; }
      return s.who === who() ? { left: s.left, right: s.right, level: s.level, t: s.t, at: s.at } : null;
    },
    /* Takes the game up again: its world, or null. The try is counted first: a save that crashes the game is not offered for ever. */
    take: function () {
      const s = read(); if (!s) return null;
      try { tries = ++s.tries; localStorage.setItem(KEY, JSON.stringify(s)); const w = unpack(s.world); _uid = Math.max(_uid, s.uid); wait = EVERY; return w; } catch (e) { drop(); return null; }
    },
    /* Reload the page and go straight back to the game (after an error, js/report.js). */
    askNow: function () { try { sessionStorage.setItem(NOW, '1'); } catch (e) {} },
    asked: function () { try { const v = sessionStorage.getItem(NOW); sessionStorage.removeItem(NOW); return !!v; } catch (e) { return false; } },
  };
})();
