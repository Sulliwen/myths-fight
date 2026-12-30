/* =====================================================================
 * Myths Fight — quests.js
 * Help earned by playing (docs/20 « L'Égide d'Athéna », « La Rame d'Ulysse »): a quest has pieces, each one a goal that adds up from game to game, won or lost.
 * It opens on the first lost trial of its god: someone tells about it once (`waiting`), and only then does it count and show.
 * What each piece asks and brings: QUESTS, in js/data.js. Kept in the browser, and by the account of the player if there is one (js/accounts.js). Screens: js3d/trials-ui.js.
 * ===================================================================== */
const MFQuests = (function () {
  const KEY = 'mythfight_quests';
  let beaten = [];   // trials lost at least once
  let s = {};   /* { quest → { goal → how far, open, told, held: seconds the player lasted in the fight that opened it, tries: games in which the oar was carried and lost ;
    pick: the goddess who has the apple, again: Eris won all the same, it can be given to another } } */
  function load() {
    s = {}; let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    beaten = raw && Array.isArray(raw.beaten) ? raw.beaten.filter((id) => typeof id === 'string') : [];
    for (const id in QUESTS) { const r = (raw && raw[id]) || {}; s[id] = { open: !!r.open, told: !!r.told, held: Math.max(0, r.held | 0), tries: Math.max(0, r.tries | 0) }; if (QUESTS[id].goddesses) { s[id].pick = QUESTS[id].goddesses[r.pick] ? r.pick : ''; s[id].again = !!r.again && !!s[id].pick; } if (QUESTS[id].finds) s[id].found = r.open && Array.isArray(r.found) ? QUESTS[id].finds.filter((f) => r.found.indexOf(f) >= 0) : []; for (const m of QUESTS[id].marks || []) s[id][m] = !!r.open && !!r[m]; for (const m of QUESTS[id].tops || []) s[id][m] = r.open ? Math.max(0, r[m] | 0) : 0; for (const g of QUESTS[id].pieces) s[id][g.stat] = r.open ? Math.min(g.n, Math.max(0, r[g.stat] | 0)) : 0; }
    { const r = raw && raw.egide, e = s.egide; if (r && r.open && (r.guetter || e.found.length === QUESTS.egide.finds.length)) e.ronde = 1; }   // « Guetter », a lesson of Delphi until 2026-12-29, gave what the false round gives now
    { const r = raw && raw.jugement, j = s.jugement; if (r && r.open && r.apple) j.pomme = 1; j.jugement = j.pick ? 1 : 0; }   // until 2026-12-30, the apple was won in the Arena, then judged: it is worth the first lesson, and the choice already made stands
    for (const id in OLD) { const r = raw && raw[id], l = QUESTS[id].pieces; if (r && !l.some((g) => r[g.stat] !== undefined)) l.slice(0, OLD[id].filter(([k, n]) => r[k] >= n).length).forEach((g) => { s[id][g.stat] = g.n; }); }
  }
  /* Before Delphi, the Aegis was found in three pieces, won in games ; each one found is worth a lesson, from the first one on. « à équilibrer » */
  const OLD = { egide: [['kills', 100], ['towers', 3], ['rank', 3]] };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ beaten: beaten }, s))); } catch (e) {} }
  const got = (id, g) => s[id][g.stat] >= g.n, has = (id, piece) => (QUESTS[id].finds || []).indexOf(piece) < 0 || s[id].found.indexOf(piece) >= 0 || got(id, QUESTS[id].pieces.find((g) => g.id === piece));   // a lesson already learnt: its piece was found, before there was any to find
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
    /* The Judgement (js/judgement.js), last lesson of Delphi against Eris. wants: the apple is in the hand of the player, to be given for the first time, or once more after a defeat. */
    pick: (id) => s[id].pick || '', wants: (id) => s[id].open && (!s[id].pick || s[id].again),
    /* Lessons learnt one after the other, from the first one on. */
    steps: (id) => { const l = QUESTS[id].pieces, i = l.findIndex((g) => !got(id, g)); return i < 0 ? l.length : i; },
    choose: function (id, pick) { if (!this.wants(id) || !QUESTS[id].goddesses[pick]) return false; s[id].pick = pick; s[id].again = false; for (const g of QUESTS[id].pieces) if (g.id === 'jugement') s[id][g.stat] = g.n; save(); return true; },
    beaten: function (id) { if (s[id].pick && !s[id].again) { s[id].again = true; save(); } },
    /* The power this quest helps to win is still out of reach. */
    needed: (id) => Object.keys(TRIALS).some((sky) => trialsOf(sky).some((D) => D.id === QUESTS[id].trial && !MFCollection.hasPower(sky, D.power))),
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
