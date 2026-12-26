/* =====================================================================
 * Myths Fight — glory.js
 * The glory of a player (docs/25): the experience of their finished games only. What an administrator gives (js/gifts.js) and quests bring none, so the ranking of the players stays fair.
 * The only copy of this rule: the browser counts it (js/profile.js), and the server reads it in the save it holds (server/accounts.mjs).
 * Loaded before js/profile.js.
 * ===================================================================== */
const MFGlory = (function () {
  const MOST = 1e9, whole = (v) => Math.min(MOST, Math.max(0, Math.floor(+v) || 0));
  /* Profiles from before glory was counted (2026-12-26) only know how many games were won and lost: what each was worth, about. Not for balancing, these games are over. */
  const OLD = { ai: [75, 30], duel: [150, 75], trials: [60, 25], power: 300 };
  function of(profile) {
    const p = profile && typeof profile === 'object' ? profile : {}; if (typeof p.glory === 'number') return whole(p.glory);
    const n = (k, w) => whole(p[k] && p[k][w]), first = Math.min(n('trials', 'won'), whole(p.paid && p.paid.powers));   // first: trials won for the first time, which bring a power
    return whole(['ai', 'duel', 'trials'].reduce((t, k) => t + n(k, 'won') * OLD[k][0] + n(k, 'lost') * OLD[k][1], 0) + first * (OLD.power - OLD.trials[0]));
  }
  return { of: of, wins: (p) => ['ai', 'duel', 'trials'].reduce((t, k) => t + whole(p && p[k] && p[k].won), 0), whole: whole };
})();
if (typeof module !== 'undefined') module.exports = MFGlory;
