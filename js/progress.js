/* =====================================================================
 * Myths Fight — progress.js
 * What the player has opened in the main menu (docs/06 « Déblocage des modes »). It is kept in the browser (localStorage) ;
 * an account (js/accounts.js, docs/21) carries it to another browser or device.
 *
 * New player: only the introduction is open. Finishing it opens the decks ; their lesson opens the Arena (duel against the AI) ; the first game finished in the Arena, won or lost, opens the trials of the gods and the online duel ; HARD_WINS wins against
 * the hardest AI open the sandbox, EDITOR_WINS win the map editor (still to come: the wins already count). Someone who already played before this file existed keeps everything open.
 * The first visit to the decks starts their lesson (js3d/deck-lesson.js). The Codex opens after one game played with each pantheon of CODEX_SKIES, won or lost.
 * `?joueur=nouveau` and `?joueur=ancien` in the address set either state, to test the menu.
 * ===================================================================== */
const MFProgress = (function () {
  const KEY = 'mythfight_progress', HARD_LEVEL = 'mythique', HARD_WINS = 3, EDITOR_WINS = 6, CODEX_SKIES = ['olympe', 'khemet'];
  const fresh = () => ({ intro: false, arena: false, multi: false, wins: 0, opened: [], decks: 0, codex: 0, played: [], trials: 0 });   // arena: the Arena is open ; multi: the online duel is ; played: pantheons of CODEX_SKIES already played ; trials: 1 once the trials of the gods are open ; opened: modes just unlocked, whose card has not turned over yet ; decks: 0 not in the menu yet, 1 card turned over, 2 lesson seen ; codex: 0 closed, 1 earned, 2 appeared in the menu, 3 visited
  const veteran = () => ({ intro: true, arena: true, multi: true, wins: HARD_WINS, opened: [], decks: 0, codex: 3, played: [], trials: 0 });
  let s = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  // Another key of the game in this browser: a setting was changed, so the player came before.
  function playedBefore() {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== KEY && k.indexOf('mythfight_') === 0) return true; }
    return false;
  }
  function openTrials() { if (s.trials) return; s.trials = 1; s.opened.push('defi'); save(); }
  function openArena() { if (s.arena) return; s.arena = true; s.opened.push('ia'); save(); }
  function load() {
    const asked = typeof location !== 'undefined' && (/[?&]joueur=(nouveau|ancien)\b/.exec(location.search) || [])[1];
    if (asked) { s = asked === 'nouveau' ? fresh() : veteran(); if (s.arena) openTrials(); save(); return; }
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) { s = { intro: !!raw.intro, wins: Math.max(0, raw.wins | 0), opened: Array.isArray(raw.opened) ? raw.opened : [], decks: raw.decks | 0, codex: raw.codex | 0, trials: raw.trials | 0,
          arena: raw.arena === undefined ? !!raw.intro : !!raw.arena, multi: raw.multi === undefined ? raw.arena === undefined ? !!raw.intro : !!raw.arena : !!raw.multi, played: Array.isArray(raw.played) ? raw.played : [] };   // saved before these were earned one by one: what was open stays open
        if (raw.arena === undefined && s.decks > 1) s.codex = Math.max(1, s.codex);   // and so does the Codex, which the lesson used to open
        if (s.arena && raw.trials === undefined) openTrials();   // had the Arena before the trials existed
        if (s.decks > 1) openArena();   // lesson cut short by closing the page
        return;
      }
    } catch (e) {}
    let old = false; try { old = playedBefore(); } catch (e) {}
    s = old ? veteran() : fresh(); if (s.arena) openTrials(); save();
  }
  load();

  function unlocked(mode) { return mode === 'decks' ? s.intro : mode === 'ia' ? s.arena : mode === 'defi' ? s.trials > 0 : mode === 'multi' ? s.multi : s.wins >= goal(mode); }
  function goal(mode) { return mode === 'sandbox' ? HARD_WINS : mode === 'editeur' ? EDITOR_WINS : 0; }   // wins against the hardest AI
  return {
    HARD_LEVEL: HARD_LEVEL, HARD_WINS: HARD_WINS, EDITOR_WINS: EDITOR_WINS,
    unlocked: unlocked,
    /* The introduction leaves the main menu once it is over, and the decks take its place ; the Codex keeps it (js/menu-ui.js). */
    inMenu: function (mode) { return mode === 'intro' ? !s.intro : mode !== 'decks' || s.intro; },
    goal: goal,
    wins: function (mode) { return Math.min(goal(mode || 'sandbox'), s.wins); },
    finishIntro: function () { const first = !s.intro; s.intro = true; save(); return first; },   // true the first time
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
    lessonOver: openArena,   // finished or skipped
    /* A game of the Arena is over, won or lost. */
    arenaPlayed: function () { if (!s.arena) return; openTrials(); if (!s.multi) { s.multi = true; s.opened.push('multi'); save(); } },
    /* Codex: earned by the games played ; about to appear in the menu ; not visited yet. */
    played: function (sky) {
      if (s.codex || CODEX_SKIES.indexOf(sky) < 0 || s.played.indexOf(sky) >= 0) return;
      s.played.push(sky); if (s.played.length === CODEX_SKIES.length) s.codex = 1;
      save();
    },
    codexOpen: function () { return s.codex > 0; },
    codexHidden: function () { return s.codex < 2; },
    codexShown: function () { s.codex = Math.max(2, s.codex); save(); },
    codexNew: function () { return s.codex < 3; },
    codexVisited: function () { s.codex = 3; save(); },
    stamp: function () { return +s.intro + '.' + +s.arena + +(s.trials > 0) + +s.multi + '.' + Math.min(EDITOR_WINS, s.wins); },
    load: load,   // reads the browser again (another account, tests)
    fresh: fresh,
    reset: function () { s = fresh(); save(); },   // a new player, whatever else the browser remembers (js/accounts.js)
  };
})();
