/* =====================================================================
 * Myths Fight — gifts.js
 * Adds what an administrator unlocks (docs/21 « Débloquer ») to the progress of a player. The only copy of this rule: the server applies it to the save it holds (server/accounts.mjs),
 * and the browser of the player applies it again to what was played there in the meantime (js/accounts.js). It knows nothing of the game: what can be unlocked is in js/unlocks.js.
 * gift = { raise: { progress, collection, quests, profile: the least each value must be }, base: { progress, collection: those of a new player, for whoever has none }, reveal: { mode → [value of `progress`, from how much its card turns over] },
 *          skies: { pantheon → the cards that come with it, only if it was closed } }.
 * Loaded before js/accounts.js.
 * ===================================================================== */
const MFGifts = (function () {
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v), at = (o, k) => (plain(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  /* The higher of two values, all the way down: largest number, either flag, both lists. */
  function top(a, b) {
    if (Array.isArray(b)) { const l = Array.isArray(a) ? a.slice() : [], known = l.map((v) => JSON.stringify(v)); for (const v of b) if (known.indexOf(JSON.stringify(v)) < 0) l.push(v); return l; }
    if (plain(b)) { const o = plain(a) ? Object.assign({}, a) : {}; for (const k of Object.keys(b)) if (k !== '__proto__') o[k] = top(at(o, k), b[k]); return o; }
    return typeof b === 'number' ? Math.max(+a || 0, b) : typeof b === 'boolean' ? !!a || b : a === undefined ? b : a;
  }
  /* The save (an object, as js/accounts.js collects it) with the gift. Nothing is ever taken away. */
  function raise(save, gift) {
    const was = plain(save) ? save : {}, o = Object.assign({}, was), num = (s, k) => +at(at(s, 'progress'), k) || 0;
    for (const k of ['progress', 'collection', 'quests', 'profile']) {
      const more = at(gift.raise, k), mine = at(was, k), first = at(gift.base, k); if (!more || !Object.keys(more).length) continue;
      o[k] = top(k === 'collection' && !at(mine, 'own') ? Object.assign({}, first, mine) : plain(mine) ? mine : first, more);
    }
    for (const sky of Object.keys(gift.skies || {})) { const l = at(at(was, 'collection'), 'skies'); if (!Array.isArray(l) || l.indexOf(sky) < 0) o.collection = top(o.collection, { own: gift.skies[sky] }); }
    for (const mode of Object.keys(gift.reveal || {})) { const r = gift.reveal[mode]; if (num(was, r[0]) < r[1] && num(o, r[0]) >= r[1]) o.progress = top(o.progress, { opened: [mode] }); }
    for (const id of Object.keys(at(gift.raise, 'quests') || {})) { const q = at(at(was, 'quests'), id); if (at(q, 'pick')) o.quests[id] = Object.assign({}, o.quests[id], { due: !!q.due }); }   // the apple is already given: she does not come back for it
    return o;
  }
  return { plain: plain, top: top, raise: raise, adds: (save, gift) => JSON.stringify(raise(save, gift)) !== JSON.stringify(save) };
})();
if (typeof module !== 'undefined') module.exports = MFGifts;
