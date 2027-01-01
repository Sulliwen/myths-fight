/* =====================================================================
 * Myths Fight — quests.js
 * Help earned by playing (docs/20 « L'Égide d'Athéna », « La Rame d'Ulysse »): a quest has pieces, each one a goal that adds up from game to game, won or lost.
 * It opens on the first lost trial of its god: someone tells about it once (`waiting`), and only then does it count and show.
 * What each piece asks and brings: QUESTS, in js/data.js. Kept in the browser, and by the account of the player if there is one (js/accounts.js). Screens: js3d/trials-ui.js.
 * ===================================================================== */
const MFQuests = (function () {
  const KEY = 'mythfight_quests';
  let carry = false;   // the oar is to be carried once more, though it was delivered: until it is, or the page is closed
  let beaten = [];   // trials lost at least once
  let s = {};   /* { quest → { goal → how far, open, told, held: seconds the player lasted in the fight that opened it, tries: games in which the oar was carried and lost ;
    pick: the goddess who has the apple, again: Eris won all the same, it can be given to another ;
    past: what was done before, put aside while the player lives the whole story again (relive), or null } } */
  /* One quest, as it was saved: nothing but what QUESTS knows. */
  function read(id, r) { const o = { open: !!r.open, told: !!r.told, held: Math.max(0, r.held | 0), tries: Math.max(0, r.tries | 0) }; if (QUESTS[id].goddesses) { o.pick = QUESTS[id].goddesses[r.pick] ? r.pick : ''; o.again = !!r.again && !!o.pick; } if (QUESTS[id].finds) o.found = r.open && Array.isArray(r.found) ? QUESTS[id].finds.filter((f) => r.found.indexOf(f) >= 0) : []; for (const m of QUESTS[id].marks || []) o[m] = !!r.open && !!r[m]; for (const m of QUESTS[id].tops || []) o[m] = r.open || r.past ? Math.max(0, r[m] | 0) : 0; for (const g of QUESTS[id].pieces) o[g.stat] = r.open ? Math.min(g.n, Math.max(0, r[g.stat] | 0)) : 0; return o; }
  function load() {
    s = {}; let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    beaten = raw && Array.isArray(raw.beaten) ? raw.beaten.filter((id) => typeof id === 'string') : [];
    for (const id in QUESTS) { s[id] = read(id, (raw && raw[id]) || {}); const p = raw && raw[id] && raw[id].past; s[id].past = p && typeof p === 'object' ? read(id, p) : null; }
    { const r = raw && raw.egide, e = s.egide; if (r && r.open && (r.guetter || e.found.length === QUESTS.egide.finds.length)) e.ronde = 1; }   // « Guetter », a lesson of Delphi until 2026-12-29, gave what the false round gives now
    { const r = raw && raw.jugement, j = s.jugement; if (r && r.open && r.apple) j.pomme = 1; j.jugement = j.pick ? 1 : 0; }   // until 2026-12-30, the apple was won in the Arena, then judged: it is worth the first lesson, and the choice already made stands
    for (const id in OLD) { const r = raw && raw[id], l = QUESTS[id].pieces; if (r && !l.some((g) => r[g.stat] !== undefined)) l.slice(0, OLD[id].filter(([k, n]) => r[k] >= n).length).forEach((g) => { s[id][g.stat] = g.n; }); }
  }
  /* Before Delphi, the Aegis was found in three pieces, won in games ; each one found is worth a lesson, from the first one on. « à équilibrer » */
  const OLD = { egide: [['kills', 100], ['towers', 3], ['rank', 3]] };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ beaten: beaten }, s))); } catch (e) {} }
  const got = (id, g) => s[id][g.stat] >= g.n, has = (id, piece) => (QUESTS[id].finds || []).indexOf(piece) < 0 || s[id].found.indexOf(piece) >= 0 || got(id, QUESTS[id].pieces.find((g) => g.id === piece));   // a lesson already learnt: its piece was found, before there was any to find
  const beatenGod = (id) => !Object.keys(TRIALS).some((sky) => trialsOf(sky).some((D) => D.id === QUESTS[id].trial && !MFCollection.hasPower(sky, D.power)));
  load();
  return {
    load: load,
    /* True when this lost fight opens the quest. */
    open: function (id, held) { if (s[id].open) return false; s[id].open = true; s[id].held = held | 0; save(); return true; },
    lost: function (trial) { if (beaten.indexOf(trial) < 0) { beaten.push(trial); save(); } }, isLost: (trial) => beaten.indexOf(trial) >= 0,
    isOpen: (id) => s[id].open && s[id].told,
    waiting: () => Object.keys(s).find((id) => s[id].open && !s[id].told) || '',
    held: (id) => s[id].held, told: function (id) { s[id].told = true; save(); },
    tries: (id) => s[id].tries, tried: function (id) { s[id].tries++; save(); },
    /* The Judgement (js/judgement.js), last lesson of Delphi against Eris. wants: the apple is in the hand of the player, to be given for the first time, or once more after a defeat. It can be judged again whenever the player likes. */
    pick: (id) => s[id].pick || '', wants: (id) => s[id].open && (!s[id].pick || s[id].again),
    carry: (on) => { carry = on; }, carrying: () => carry && s.rame.open && s.rame.told && QUESTS.rame.pieces.every((g) => got('rame', g)),
    /* Lessons learnt one after the other, from the first one on. */
    steps: (id) => { const l = QUESTS[id].pieces, i = l.findIndex((g) => !got(id, g)); return i < 0 ? l.length : i; },
    choose: function (id, pick) { if (!s[id].open || !QUESTS[id].goddesses[pick]) return false; s[id].pick = pick; s[id].again = false; for (const g of QUESTS[id].pieces) if (g.id === 'jugement') s[id][g.stat] = g.n; save(); return true; },
    beaten: function (id) { if (s[id].pick && !s[id].again) { s[id].again = true; save(); } },
    /* The power this quest helps to win is still out of reach. */
    needed: (id) => !!s[id].past || !beatenGod(id),
    /* The whole story again, from before the first defeat (docs/20 « Revivre un défi »): for whoever has beaten the god, or learnt everything. What was done is put aside, and comes back at the end. */
    canRelive: (id) => !s[id].past && (beatenGod(id) || (s[id].open && s[id].told && QUESTS[id].pieces.every((g) => got(id, g)))),
    reliving: (id) => !!s[id].past,
    relive: function (id) {
      if (!this.canRelive(id)) return false; const was = s[id]; delete was.past;
      s[id] = read(id, {}); s[id].past = was; for (const m of QUESTS[id].tops || []) s[id][m] = was[m]; beaten = beaten.filter((t) => t !== QUESTS[id].trial); save(); return true;   // a record stays a record
    },
    /* The god is beaten again, or the player has had enough: the best of both. The goddess is the last one chosen. */
    restore: function (id) {
      const now = s[id], was = now.past; if (!was) return false; const o = s[id] = Object.assign({}, was, { past: null });
      if (now.open) { if (!was.open) { o.open = true; o.told = now.told; o.held = now.held; } o.tries = Math.max(was.tries, now.tries); }
      for (const g of QUESTS[id].pieces) o[g.stat] = Math.max(was[g.stat], now[g.stat]); for (const m of QUESTS[id].tops || []) o[m] = Math.max(was[m], now[m]); for (const m of QUESTS[id].marks || []) o[m] = was[m] || now[m];
      if (QUESTS[id].finds) o.found = QUESTS[id].finds.filter((f) => was.found.indexOf(f) >= 0 || now.found.indexOf(f) >= 0); if (now.pick) { o.pick = now.pick; o.again = now.again; }
      save(); return true;
    },
    /* Done at least once, even while the story is lived again: for the profile and the archives. */
    known: (id) => (s[id].open && s[id].told) || !!(s[id].past && s[id].past.open && s[id].past.told), ever: (id, g) => got(id, g) || !!s[id].past && s[id].past[g.stat] >= g.n, everMarked: (id, m) => !!s[id][m] || !!s[id].past && !!s[id].past[m],
    done: function (id) { return QUESTS[id].pieces.filter((g) => this.ever(id, g)).length; },
    at: (id, g) => s[id][g.stat], got: got,
    count: (id) => QUESTS[id].pieces.filter((g) => got(id, g)).length,
    /* What must be brought back before a trial of the temple opens (« La fausse ronde »). */
    has: has, find: function (id, piece) { if (!s[id].open || has(id, piece)) return false; s[id].found.push(piece); save(); return true; },
    /* A scene of the quest, seen once and for all. */
    marked: (id, m) => !!s[id][m], mark: function (id, m) { if (!s[id].open || (QUESTS[id].marks || []).indexOf(m) < 0 || s[id][m]) return false; s[id][m] = true; save(); return true; },
    /* The best score of a game that has no end. beat: true when this one is better. */
    top: (id, m) => s[id][m] | 0, beat: function (id, m, n) { if (!s[id].open || (QUESTS[id].tops || []).indexOf(m) < 0 || !(n > s[id][m])) return false; s[id][m] = n | 0; save(); return true; },
    /* A lesson of the temple, learnt. */
    learn: function (id, piece) { const g = QUESTS[id].pieces.find((p) => p.id === piece); if (!s[id].open || !g || got(id, g)) return false; s[id][g.stat] = g.n; save(); return true; },
    /* Alpha: the whole quest at once, for those that are played in the Arena (QuickQuests). */
    finish: function (id) { if (!s[id].open) return false; if (QUESTS[id].pieces.every((g) => got(id, g))) return false; for (const g of QUESTS[id].pieces) s[id][g.stat] = g.n; save(); return true; },
    /* The end of a game: `tally` is what the player did in it (makePlayer, js/sim.js). Returns the pieces it completed. */
    record: function (id, tally) {
      const won = []; if (!s[id].open || QUESTS[id].lessons) return won;   // lessons are learnt, not won
      for (const g of QUESTS[id].pieces) {
        if (got(id, g)) continue;
        s[id][g.stat] = Math.min(g.n, g.best ? Math.max(s[id][g.stat], tally[g.stat]) : s[id][g.stat] + tally[g.stat]);
        if (got(id, g)) won.push(g);
      }
      save(); return won;
    },
  };
})();
/* Alpha (ALPHA.quickQuests, docs/20 « Terminer sans jouer »): the small grey link that ends a lesson, or a quest played in the Arena. The question asked first: act, js/menu-ui.js. Look: .mfq (assets/ui/menus/menus.css). */
const QuickQuests = {
  link: (act, id, text) => (ALPHA.quickQuests ? `<button type="button" class="mfq" data-act="${act}" data-id="${id}">${text}</button>` : ''),
  /* At the foot of the sheet of a teacher, before and during a lesson, and once a round is lost. won: nothing is left to skip. */
  lesson: (phase, L, won) => (phase === 'intro' || phase === 'lost' || phase === 'play' && !won && !(L && L.done) ? QuickQuests.link('tem', 'quick', tr('Terminer l\'épreuve')) : ''),
  quest: (id) => QuickQuests.link('quest-end', id, tr('Terminer la quête')),
};
