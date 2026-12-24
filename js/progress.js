/* =====================================================================
 * Myths Fight — progress.js
 * What the player has opened in the main menu (docs/06 « Déblocage des modes »). There is no account yet: it is kept in the
 * browser (localStorage), so another browser, another device or cleared site data starts from scratch.
 *
 * New player: only the introduction is open. Finishing it opens the duel against the AI and the trials of the gods ; HARD_WINS wins against
 * the hardest AI open the sandbox, EDITOR_WINS win the map editor (still to come: the wins already count). Someone who already played before this file existed keeps everything open.
 * The card of the decks comes with the duel ; the first visit starts their lesson (js3d/deck-lesson.js), and the end of the lesson opens the Codex.
 * `?joueur=nouveau` and `?joueur=ancien` in the address set either state, to test the menu.
 * ===================================================================== */
const MFProgress = (function () {
  const KEY = 'mythfight_progress', HARD_LEVEL = 'mythique', HARD_WINS = 3, EDITOR_WINS = 6;
  const fresh = () => ({ intro: false, wins: 0, opened: [], decks: 0, codex: 0, trials: 0 });   // trials: 1 once their card has been put in the menu ; opened: modes just unlocked, whose card has not turned over yet ; decks: 0 not in the menu yet, 1 card turned over, 2 lesson seen ; codex: 0 closed, 1 earned, 2 appeared in the menu, 3 visited
  const veteran = () => ({ intro: true, wins: HARD_WINS, opened: [], decks: 0, codex: 3, trials: 0 });
  let s = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  // Another key of the game in this browser: a setting was changed, so the player came before.
  function playedBefore() {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== KEY && k.indexOf('mythfight_') === 0) return true; }
    return false;
  }
  // The trials of the gods open with the introduction ; whoever finished it before they existed sees their card turn over too.
  function announce() { if (s.intro && !s.trials) { s.trials = 1; s.opened.push('defi'); save(); } }
  function load() {
    const asked = typeof location !== 'undefined' && (/[?&]joueur=(nouveau|ancien)\b/.exec(location.search) || [])[1];
    if (asked) { s = asked === 'nouveau' ? fresh() : veteran(); announce(); save(); return; }
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) { s = { intro: !!raw.intro, wins: Math.max(0, raw.wins | 0), opened: Array.isArray(raw.opened) ? raw.opened : [], decks: raw.decks | 0, codex: raw.codex | 0, trials: raw.trials | 0 };
        if (s.decks > 1) s.codex = Math.max(1, s.codex);   // lesson seen before the Codex had to be earned, or cut short by closing the page
        announce(); return;
      }
    } catch (e) {}
    let old = false; try { old = playedBefore(); } catch (e) {}
    s = old ? veteran() : fresh(); announce(); save();
  }
  load();

  function unlocked(mode) { return mode === 'ia' || mode === 'defi' || mode === 'decks' || mode === 'multi' ? s.intro : s.wins >= goal(mode); }
  function goal(mode) { return mode === 'sandbox' ? HARD_WINS : mode === 'editeur' ? EDITOR_WINS : 0; }   // wins against the hardest AI
  function open(mode, change) {   // applies a change ; true when it unlocked this mode
    const was = unlocked(mode); change();
    const now = !was && unlocked(mode);
    if (now) s.opened.push(mode);
    save(); return now;
  }
  return {
    HARD_LEVEL: HARD_LEVEL, HARD_WINS: HARD_WINS,
    unlocked: unlocked,
    /* The introduction leaves the main menu once it is over, and the decks take its place ; the Codex keeps it (js/menu-ui.js). */
    inMenu: function (mode) { return mode === 'intro' ? !s.intro : mode !== 'decks' || s.intro; },
    goal: goal,
    wins: function (mode) { return Math.min(goal(mode || 'sandbox'), s.wins); },
    finishIntro: function () { const first = open('ia', function () { s.intro = true; }); announce(); return first; },
    /* A duel won against the AI. Returns null when it does not count, else { mode, wins, goal, opened }: `mode` is what the win brings closer. */
    winDuel: function (level) {
      const mode = unlocked('sandbox') ? 'editeur' : 'sandbox';
      if (level !== HARD_LEVEL || unlocked(mode)) return null;
      s.wins++;
      const opened = unlocked(mode);
      if (opened && mode === 'sandbox') s.opened.push(mode);   // the editor has no card to turn over yet
      save(); return { mode: mode, wins: s.wins, goal: goal(mode), opened: opened };
    },
    /* The menu turns the card of a new mode over, once. */
    isNew: function (mode) { return mode === 'decks' ? s.intro && s.decks < 1 : s.opened.indexOf(mode) >= 0; },
    shown: function (mode) { if (mode === 'decks') { if (s.decks < 1) { s.decks = 1; save(); } return; } const i = s.opened.indexOf(mode); if (i >= 0) { s.opened.splice(i, 1); save(); } },
    /* Decks: card still to turn over ; lesson still to be seen. */
    decksHidden: function () { return s.decks < 1; },
    lessonDue: function () { return s.decks < 2; },
    lessonSeen: function () { s.decks = 2; save(); },
    /* Codex: earned by the lesson on decks, finished or skipped ; about to appear in the menu ; not visited yet. */
    lessonOver: function () { s.codex = Math.max(1, s.codex); save(); },
    codexOpen: function () { return s.codex > 0; },
    codexHidden: function () { return s.codex < 2; },
    codexShown: function () { s.codex = Math.max(2, s.codex); save(); },
    codexNew: function () { return s.codex < 3; },
    codexVisited: function () { s.codex = 3; save(); },
    stamp: function () { return +s.intro + '.' + Math.min(EDITOR_WINS, s.wins); },
    load: load,   // reads the browser again (tests)
  };
})();
