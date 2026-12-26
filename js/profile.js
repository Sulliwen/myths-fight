/* =====================================================================
 * Myths Fight — profile.js
 * The player's profile (docs/22): experience, level, and what they did in their finished games. Numbers: XP, in js/data.js. No drawing: js3d/profile-ui.js.
 * Kept in the browser, and by the account of the player if there is one (js/accounts.js).
 * What is earned once (introduction, powers, quests) is read from the other files and compared with what was already paid: it is never paid twice, and never lost when a game is left early.
 * Only the end of a game writes: if reading did too, two devices of one account would each write something and seem to have both been played.
 * Loaded after js/glory.js, js/progress.js, js/decks.js and js/quests.js.
 * ===================================================================== */
const MFProfile = (function () {
  const KEY = 'mythfight_profile', MOST = 1e9;
  const blank = () => ({ xp: 0, since: Date.now(), old: false, paid: { intro: 0, powers: 0, quests: {}, level: 1 }, ai: { won: 0, lost: 0 }, duel: { won: 0, lost: 0 }, trials: { won: 0, lost: 0 }, time: 0, kills: 0, towers: 0, skies: {} });   // old: played before profiles existed ; time: seconds ; skies: { pantheon → games }
  let s = blank();
  const whole = (v) => Math.min(MOST, Math.max(0, Math.floor(+v) || 0)), pieces = (id) => (MFQuests.isOpen(id) ? MFQuests.count(id) : 0);
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  /* Pays what was earned once and not paid yet. */
  function settle() {
    let n = 0; const p = s.paid, due = (now, was) => Math.max(0, now - was);
    const intro = +MFProgress.unlocked('decks'), powers = MFCollection.powersWon();
    n += due(intro, p.intro) * XP.intro + due(powers, p.powers) * XP.power; p.intro = Math.max(intro, p.intro); p.powers = Math.max(powers, p.powers);
    for (const id in QUESTS) {
      const now = pieces(id), was = p.quests[id] || 0; if (now <= was) continue;
      n += (now - was) * XP.piece + (now === QUESTS[id].pieces.length ? XP.quest : 0); p.quests[id] = now;
    }
    s.xp += n; return n;
  }
  /* False when this browser has no profile yet. */
  function read() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!raw || !raw.paid) return false;
    s = blank();
    for (const k of ['xp', 'time', 'kills', 'towers']) s[k] = whole(raw[k]);
    for (const k of ['ai', 'duel', 'trials']) for (const w of ['won', 'lost']) s[k][w] = whole(raw[k] && raw[k][w]);
    for (const sky in FACTIONS) { const n = whole(raw.skies && raw.skies[sky]); if (n) s.skies[sky] = n; }
    for (const id in QUESTS) { const n = whole(raw.paid.quests && raw.paid.quests[id]); if (n) s.paid.quests[id] = n; }
    s.glory = MFGlory.of(raw); s.since = +raw.since || s.since; s.old = !!raw.old; s.paid.intro = whole(raw.paid.intro); s.paid.powers = whole(raw.paid.powers); s.paid.level = Math.max(1, whole(raw.paid.level));
    return true;
  }
  function load() {
    if (read()) { settle(); return; }
    s = blank(); s.ai.won = MFCollection.wins(); s.xp = s.ai.won * XP.old; s.glory = MFGlory.of(s); settle(); s.old = s.ai.won > 0;   // the only thing known about the games played before
  }
  /* Level reached with this experience: { level, into: earned since, need: from this level to the next }. */
  function at(xp) { let level = 1, need = XP.level[0]; while (xp >= need) { xp -= need; level++; need += XP.level[1]; } return { level: level, into: xp, need: need }; }
  /* What a finished game brings, besides what is earned once. */
  /* A match with several roads (js/war.js) played by one human: worth what the easiest of the rivals is worth. */
  const alone = (w) => !!w.war && w.war.people === 1;
  const easiest = (w) => { const me = w.war.human, team = w.war.seats[me].team; return Math.min(...w.war.seats.filter((s) => s.team !== team).map((s) => LOTS.ai[s.base.aiLevel] || 0)); };
  function worth(w, won, foe) {
    if (w.trial) return won ? (w.trial.first ? 0 : XP.trial.again) : w.trial.t >= XP.trial.after ? XP.trial.loss : 0;
    if (alone(w)) return Math.round((won ? XP.ai.win : w.t >= XP.after ? XP.ai.loss : 0) * easiest(w));
    if (w.duel) return w.t < XP.after && (w.forfeit || !won) ? 0 : won ? XP.duel.win : XP.duel.loss;   // a duel given up at once brings nothing to either player
    return Math.round((won ? XP.ai.win : w.t >= XP.after ? XP.ai.loss : 0) * (LOTS.ai[foe.aiLevel] || 0));
  }
  load();

  return {
    load: load, at: at, cost: (level) => (level - 1) * XP.level[0] + (level - 1) * (level - 2) / 2 * XP.level[1],   // cost: experience it takes to be at this level
    level: () => { settle(); return at(s.xp); }, stats: () => s,
    /* A game is over, and the other files have recorded it. Returns { gain, from, to (see at()), embers }, or null when it does not count. */
    over: function (w, side) {
      if (w.sandbox || w.debugged) return null;
      const had = s.xp; read(); const from = Math.max(had, s.xp), won = w.winner === side, me = w.players[side], foe = w.players[side === 'left' ? 'right' : 'left'];   // read again: another window may have played
      if (!w.tutorial) {
        s[w.trial ? 'trials' : w.duel && !alone(w) ? 'duel' : 'ai'][won ? 'won' : 'lost']++;
        s.time += Math.round(w.t); s.kills += me.tally.kills; s.towers += me.tally.towers; s.skies[me.faction] = (s.skies[me.faction] || 0) + 1;
        const n = worth(w, won, foe); s.xp += n; s.glory += n + (w.trial && won && w.trial.first ? XP.power : 0);   // the first win of a trial is paid by settle(), with the power
      }
      settle(); const to = at(s.xp), embers = Math.max(0, to.level - s.paid.level) * XP.embers;   // every level not rewarded yet, even reached before levels existed
      s.paid.level = Math.max(to.level, s.paid.level); save(); if (embers) MFCollection.gift(embers);
      return { gain: s.xp - from, from: at(from), to: to, embers: embers };
    },
  };
})();
