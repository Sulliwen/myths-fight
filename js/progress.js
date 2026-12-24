/* =====================================================================
 * Myths Fight — progress.js
 * What the player has opened in the main menu (docs/06 « Déblocage des modes »). There is no account yet: it is kept in the
 * browser (localStorage), so another browser, another device or cleared site data starts from scratch.
 *
 * New player: only the introduction is open. Finishing it opens the duel against the AI ; HARD_WINS wins against
 * the hardest AI open the sandbox. Someone who already played before this file existed keeps everything open.
 * The decks appear in the menu once the introduction is over ; the first visit starts their lesson (js3d/deck-lesson.js).
 * `?joueur=nouveau` and `?joueur=ancien` in the address set either state, to test the menu.
 * ===================================================================== */
const MFProgress = (function () {
  const KEY = 'mythfight_progress', HARD_LEVEL = 'mythique', HARD_WINS = 3;
  const fresh = () => ({ intro: false, wins: 0, opened: [], decks: 0 });   // opened: modes just unlocked, whose card has not turned over yet ; decks: 0 not in the menu yet, 1 appeared, 2 lesson seen
  const veteran = () => ({ intro: true, wins: HARD_WINS, opened: [], decks: 0 });
  let s = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  // Another key of the game in this browser: a setting was changed, so the player came before.
  function playedBefore() {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== KEY && k.indexOf('mythfight_') === 0) return true; }
    return false;
  }
  function load() {
    const asked = typeof location !== 'undefined' && (/[?&]joueur=(nouveau|ancien)\b/.exec(location.search) || [])[1];
    if (asked) { s = asked === 'nouveau' ? fresh() : veteran(); save(); return; }
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) { s = { intro: !!raw.intro, wins: Math.max(0, raw.wins | 0), opened: Array.isArray(raw.opened) ? raw.opened : [], decks: raw.decks | 0 }; return; }
    } catch (e) {}
    let old = false; try { old = playedBefore(); } catch (e) {}
    s = old ? veteran() : fresh(); save();
  }
  load();

  function unlocked(mode) { return mode === 'ia' ? s.intro : mode === 'sandbox' ? s.wins >= HARD_WINS : true; }
  function open(mode, change) {   // applies a change ; true when it unlocked this mode
    const was = unlocked(mode); change();
    const now = !was && unlocked(mode);
    if (now) s.opened.push(mode);
    save(); return now;
  }
  return {
    HARD_LEVEL: HARD_LEVEL, HARD_WINS: HARD_WINS,
    unlocked: unlocked,
    wins: function () { return Math.min(HARD_WINS, s.wins); },
    finishIntro: function () { return open('ia', function () { s.intro = true; }); },
    /* A duel won against the AI. Returns null when it does not count, else { wins, opened }. */
    winDuel: function (level) {
      if (level !== HARD_LEVEL || unlocked('sandbox')) return null;
      const opened = open('sandbox', function () { s.wins++; });
      return { wins: s.wins, opened: opened };
    },
    /* The menu turns the card of a new mode over, once. */
    isNew: function (mode) { return s.opened.indexOf(mode) >= 0; },
    shown: function (mode) { const i = s.opened.indexOf(mode); if (i >= 0) { s.opened.splice(i, 1); save(); } },
    /* Decks: still to appear in the menu ; lesson still to be seen. Each lasts until told otherwise. */
    decksHidden: function () { return s.decks < 1; },
    decksShown: function () { s.decks = Math.max(1, s.decks); save(); },
    lessonDue: function () { return s.decks < 2; },
    lessonSeen: function () { s.decks = 2; save(); },
    stamp: function () { return +s.intro + '.' + Math.min(HARD_WINS, s.wins); },
    load: load,   // reads the browser again (tests)
  };
})();
