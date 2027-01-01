/* =====================================================================
 * Myths Fight — progress.js
 * What the player has opened in the main menu (docs/06 « Déblocage des modes »). It is kept in the browser (localStorage) ;
 * an account (js/accounts.js, docs/21) carries it to another browser or device.
 *
 * New player: only the introduction is open. Finishing it opens the decks ; their lesson leads to the fortune teller, and the deck she gives opens the Arena (duel against the AI) ; the first game finished in the Arena, won or lost, opens the trials of the gods and the online duel ; HARD_WINS wins against
 * the hardest AI open the sandbox, EDITOR_WINS win the map editor (still to come: the wins already count). Someone who already played before this file existed keeps everything open.
 * In the Arena, the first level of the AI is open ; a win against one level opens the next (NEXT).
 * Whoever has beaten every god has finished the game: the complete sheets open (ended ; js3d/sheets-page.js), and stay open even if new gods come.
 * The first visit to the decks starts their lesson (js3d/deck-lesson.js). The Codex is the present of whoever creates an account (js/menu-ui.js, codexDue) ; those who had it before keep it.
 * `?joueur=nouveau` and `?joueur=ancien` in the address set either state, to test the menu.
 * ===================================================================== */
const MFProgress = (function () {
  const KEY = 'mythfight_progress', HARD_LEVEL = 'mythique', HARD_WINS = 3, EDITOR_WINS = 6, NEXT = { debutant: 'mortelle', mortelle: 'mythique' };
  /* What the deck screens leave out until it is presented, when it first serves (docs/06 « Une nouveauté à la fois », js3d/deck-lesson.js): loot, lots, deck points, skill trees, uniting cards, powers, artefacts, boons and banes. */
  const TOPICS = ['butin', 'lots', 'points', 'arbre', 'reunion', 'pouvoirs', 'artefacts', 'influences', 'sets'];
  const fresh = () => ({ intro: false, arena: false, multi: false, wins: 0, opened: [], decks: 0, codex: 0, gift: 0, trials: 0, mortelle: false, mythique: false, told: [], notes: [], dare: '' });   // dare: the people whose first god defies the player, until they have answered (docs/20 « Le premier défi ») ; notes: modes whose card has turned over, and that Athena has yet to explain (js3d/accounts-ui.js) ; told: TOPICS already presented, and 'harmonie' once Athena has explained it in a match (js3d/harmony3d.js), 'compte' once the player has seen the invitation to create an account (js3d/accounts-ui.js) ; mortelle, mythique: that level of the AI is open (ids of AI_LEVELS, js/data.js: shown as « Mythique » and « Divine ») ; arena: the Arena is open ; multi: the online duel is ; trials: 1 once the trials of the gods are open ; opened: modes just unlocked, whose card has not turned over yet ; decks: 0 not in the menu yet, 1 card turned over, 2 lesson seen ; codex: 0 closed, 1 open, 2 appeared in the menu, 3 visited ; gift: 1 while the note that comes with it is on screen
  const veteran = () => ({ intro: true, arena: true, multi: true, wins: HARD_WINS, opened: [], decks: 0, codex: 3, gift: 0, trials: 0, mortelle: true, mythique: true, told: TOPICS.slice(), notes: [], dare: '' });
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
    if (asked) { s = asked === 'nouveau' ? fresh() : veteran(); if (asked === 'ancien') s.end = 1; if (s.arena) openTrials(); save(); return; }
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) { s = { intro: !!raw.intro, wins: Math.max(0, raw.wins | 0), opened: Array.isArray(raw.opened) ? raw.opened : [], decks: raw.decks | 0, codex: raw.codex | 0, trials: raw.trials | 0, end: raw.end ? 1 : 0,
          arena: raw.arena === undefined ? !!raw.intro : !!raw.arena, multi: raw.multi === undefined ? raw.arena === undefined ? !!raw.intro : !!raw.arena : !!raw.multi, gift: raw.gift ? 1 : 0, notes: Array.isArray(raw.notes) ? raw.notes : [], dare: typeof raw.dare === 'string' ? raw.dare : '',
          told: Array.isArray(raw.told) ? raw.told : (raw.decks | 0) > 1 ? TOPICS.slice() : [] };   // saved before these were earned one by one: what was open stays open
        for (const level of Object.values(NEXT)) s[level] = raw[level] === undefined ? s.arena : !!raw[level];   // had the Arena when every level was open
        if (raw.arena === undefined && s.decks > 1) s.codex = Math.max(1, s.codex);   // and so does the Codex, which the lesson used to open
        if (s.arena && raw.trials === undefined) openTrials();   // had the Arena before the trials existed
        return;
      }
    } catch (e) {}
    let old = false; try { old = playedBefore(); } catch (e) {}
    s = old ? veteran() : fresh(); if (s.arena) openTrials(); save();
  }
  load();

  function unlocked(mode) { return mode === 'decks' ? s.intro : mode === 'ia' ? s.arena : mode === 'defi' ? s.trials > 0 : mode === 'multi' ? s.multi : s.wins >= goal(mode); }
  function explain(mode) { if (s.notes.indexOf(mode) < 0) s.notes.push(mode); save(); }
  function goal(mode) { return mode === 'sandbox' ? HARD_WINS : mode === 'editeur' ? EDITOR_WINS : 0; }   // wins against the hardest AI
  return {
    HARD_LEVEL: HARD_LEVEL, HARD_WINS: HARD_WINS, EDITOR_WINS: EDITOR_WINS,
    unlocked: unlocked,
    aiOpen: function (level) { return s[level] !== false; },
    /* The level to beat for this one to open. */
    aiBefore: function (level) { return Object.keys(NEXT).find((id) => NEXT[id] === level); },
    /* The introduction leaves the main menu once it is over, and the decks take its place ; the Codex keeps it (js/menu-ui.js). */
    inMenu: function (mode) { return mode === 'intro' ? !s.intro : mode !== 'decks' || s.intro; },
    goal: goal,
    wins: function (mode) { return Math.min(goal(mode || 'sandbox'), s.wins); },
    finishIntro: function () { const first = !s.intro; s.intro = true; save(); return first; },   // true the first time
    /* A duel won against the AI. Returns null when it does not count, else { mode, wins, goal, opened }: `mode` is what the win brings closer. A level of the AI just opened: { mode: 'niveau', level, opened }. */
    winDuel: function (level) {
      const next = NEXT[level]; if (next && !s[next]) { s[next] = true; save(); return { mode: 'niveau', level: next, opened: true }; }
      const mode = unlocked('sandbox') ? 'editeur' : 'sandbox';
      if (level !== HARD_LEVEL || unlocked(mode)) return null;
      s.wins++;
      const opened = unlocked(mode);
      if (opened && mode === 'sandbox') s.opened.push(mode);   // the editor has no card to turn over yet
      save(); return { mode: mode, wins: s.wins, goal: goal(mode), opened: opened };
    },
    /* The menu turns the card of a new mode over, once. */
    isNew: function (mode) { return mode === 'decks' ? s.intro && s.decks < 1 : s.opened.indexOf(mode) >= 0; },
    shown: function (mode) { if (mode === 'decks') { if (s.decks < 1) { s.decks = 1; explain(mode); } return; } const i = s.opened.indexOf(mode); if (i >= 0) { s.opened.splice(i, 1); explain(mode); } },
    /* The mode Athena explains now, one at a time ('' without any) ; explained, or visited. */
    note: () => s.notes[0] || '',
    noteSeen: function (mode) { const i = s.notes.indexOf(mode); if (i >= 0) { s.notes.splice(i, 1); save(); } return i >= 0; },
    /* Decks: card still to turn over ; lesson still to be seen. */
    decksHidden: function () { return s.decks < 1; },
    lessonDue: function () { return s.decks < 2; },
    lessonSeen: function () { s.decks = 2; save(); },
    lessonOver: openArena,   // finished, skipped or cut short, and the player has a deck of their own (js3d/deck-lesson.js)
    /* Parts of the deck screens (TOPICS): already presented ? ; presented now, all of them without a name. */
    TOPICS: TOPICS, told: (id) => (typeof MFEssai !== 'undefined' && MFEssai.on()) || s.told.indexOf(id) >= 0 || (TOPICS.indexOf(id) >= 0 && typeof MFSettings !== 'undefined' && !!MFSettings.get('allCards')),
    tell: function (id) { const l = (id ? [id] : TOPICS).filter((k) => s.told.indexOf(k) < 0); if (l.length) { s.told = s.told.concat(l); save(); } },
    /* A game of the Arena is over, won or lost. */
    arenaPlayed: function () { if (!s.arena) return; openTrials(); if (!s.multi) { s.multi = true; s.opened.push('multi'); save(); } },
    /* A god comes to defy the player after their first victory (js3d/trials-ui.js): the people he belongs to, '' without any. */
    dare: () => s.dare || '', dared: function (sky) { s.dare = sky; save(); }, dareOver: function () { if (s.dare) { s.dare = ''; save(); } },
    /* Codex: open ; about to appear in the menu ; not visited yet. It comes with a note when it is the present of a new account. */
    codexOpen: function () { return s.codex > 0; },
    codexHidden: function () { return s.codex < 2; },
    codexShown: function () { if (!s.codex) s.gift = 1; s.codex = Math.max(2, s.codex); save(); },
    gift: function () { return s.gift > 0; },
    giftSeen: function () { if (s.gift) { s.gift = 0; save(); } },
    codexNew: function () { return s.codex < 3; },
    codexVisited: function () { s.codex = 3; s.gift = 0; save(); },
    /* Every god beaten: the game is finished. */
    ended: function () {
      if (!s.end) { const G = MFCollection.gods(); if (G.all && G.won >= G.all) { s.end = 1; save(); } }
      return !!s.end || !!MFSettings.get('allCards');
    },
    stamp: function () { return +s.intro + '.' + +s.arena + +(s.trials > 0) + +s.multi + +s.mortelle + +s.mythique + '.' + Math.min(EDITOR_WINS, s.wins); },
    load: load,   // reads the browser again (another account, tests)
    fresh: fresh,
    reset: function () { s = fresh(); save(); },   // a new player, whatever else the browser remembers (js/accounts.js)
  };
})();
