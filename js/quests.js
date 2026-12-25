/* =====================================================================
 * Myths Fight — quests.js
 * Help earned by playing (docs/20 « L'Égide d'Athéna », « La Rame d'Ulysse »): a quest has pieces, each one a goal that adds up from game to game, won or lost.
 * It opens on the first lost trial of its god: someone tells about it once (`waiting`), and only then does it count and show.
 * What each piece asks and brings: QUESTS, in js/data.js. Kept in the browser, and by the account of the player if there is one (js/accounts.js). Screens: js3d/trials-ui.js.
 * ===================================================================== */
const MFQuests = (function () {
  const KEY = 'mythfight_quests';
  let s = {};   // { quest → { goal → how far, open, told, held: seconds the player lasted in the fight that opened it, tries: games in which the oar was carried and lost } }
  function load() {
    s = {}; let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    for (const id in QUESTS) { const r = (raw && raw[id]) || {}; s[id] = { open: !!r.open, told: !!r.told, held: Math.max(0, r.held | 0), tries: Math.max(0, r.tries | 0) }; for (const g of QUESTS[id].pieces) s[id][g.stat] = r.open ? Math.min(g.n, Math.max(0, r[g.stat] | 0)) : 0; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  const got = (id, g) => s[id][g.stat] >= g.n;
  load();
  return {
    load: load,
    /* True when this lost fight opens the quest. */
    open: function (id, held) { if (s[id].open) return false; s[id].open = true; s[id].held = held | 0; save(); return true; },
    isOpen: (id) => s[id].open && s[id].told,
    waiting: () => Object.keys(s).find((id) => s[id].open && !s[id].told) || '',
    held: (id) => s[id].held, told: function (id) { s[id].told = true; save(); },
    tries: (id) => s[id].tries, tried: function (id) { s[id].tries++; save(); },
    /* The power this quest helps to win is still out of reach. */
    needed: (id) => Object.keys(TRIALS).some((sky) => trialsOf(sky).some((D) => D.id === QUESTS[id].trial && !MFCollection.hasPower(sky, D.power))),
    at: (id, g) => s[id][g.stat], got: got,
    count: (id) => QUESTS[id].pieces.filter((g) => got(id, g)).length,
    /* The end of a game: `tally` is what the player did in it (makePlayer, js/sim.js). Returns the pieces it completed. */
    record: function (id, tally) {
      const won = []; if (!s[id].open) return won;
      for (const g of QUESTS[id].pieces) {
        if (got(id, g)) continue;
        s[id][g.stat] = Math.min(g.n, g.best ? Math.max(s[id][g.stat], tally[g.stat]) : s[id][g.stat] + tally[g.stat]);
        if (got(id, g)) won.push(g);
      }
      save(); return won;
    },
  };
})();
