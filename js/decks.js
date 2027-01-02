/* =====================================================================
 * Myths Fight — decks.js
 * What the player prepares before a match: the cards they own (docs/17 « Contre l'IA »), and their decks (docs/18 « L'éditeur de
 * deck »). Rules and storage only, no drawing: the screens live in js3d/decks-ui.js.
 * Both are kept in the browser (localStorage), as js/progress.js does, and by the account of the player if there is one (js/accounts.js).
 * A card is known everywhere by its key: 'oly_hoplite.3' (lineage or tower, and rank), 'pouvoir.3', 'artefact.lion', 'influence.toile' (a boon or a bane).
 * ===================================================================== */
const cardKey = (c) => (hasRank(c) ? c.ref + '.' + (c.rank || 1) : c.kind + '.' + c.ref);
/* Until 2026-12-24 towers had no rank and their key ended in .0: what the browser kept is read as rank 1. */
const OLD_TOWER = /_tour\.0$/;
const RANK_KEY = /^(\w+_\w+)\.([1-7])$/;   // card of a lineage or of a tower: everything but the powers, the artefacts, the boons and the banes
function currentKeys(n) { const out = {}; for (const k in n) out[k.replace(OLD_TOWER, '_tour.1')] = n[k]; return out; }
const towersOf = (faction) => Object.keys(BUILDING_DEFS).filter((id) => BUILDING_DEFS[id].faction === faction && BUILDING_DEFS[id].type === 'tower');
/* Cards counted copy by copy: those with a rank, and the boons and banes. */
const isOwned = (c) => hasRank(c) || c.kind === 'influence';
/* Every card a deck of this pantheon may hold: { key, kind, ref, rank, pile, max }. */
const cardsOf = (function () {
  const known = {}, R = DECK_RULES;
  return function (faction) {
    if (known[faction]) return known[faction];
    const F = FACTIONS[faction], out = [];
    const add = (kind, ref, rank, max) => { const c = { kind: kind, ref: ref, rank: rank, max: max }; c.key = cardKey(c); c.pile = cardPile(c); out.push(c); };
    const ranks = (first, ref) => { for (let r = 1; r <= 7; r++) add(r === 1 ? first : 'rang', ref, r === 1 ? undefined : r, r === 7 ? R.divine : R.copies); };
    for (const L of F.lineages) ranks('lignee', L.creatureId);
    for (const id of towersOf(faction)) ranks('tour', id);
    F.powers.forEach((pw, i) => add('pouvoir', i, undefined, 1));   // apart from the 40 cards: see divineRoom
    for (const id of artefactsFor(faction)) add('artefact', id, undefined, R.artefact);   // the same card in every pantheon that can carry it
    for (const id of influencesFor(faction)) add('influence', id, undefined, R.influence);
    return (known[faction] = out);
  };
})();

/* How large a victory is (docs/17 « Butin »), as an index of LOTS.loot: 0 any victory ; 1 Sanctuary untouched ; 2 the enemy never even reached the land where `side` builds. */
function lootTier(world, side) {
  const foe = opposite(side), home = world.players[side].sanctuaire, zone = BUILD_ZONE[side][0], border = side === 'left' ? zone.x1 : zone.x0;
  return world.push[foe] < Math.abs(world.players[foe].sanctuaire.x - border) ? 2 : home.hp >= home.maxHp ? 1 : 0;
}

/* Characteristics of a lineage: the creature's, or those of a tower. */
const statsOfRef = (ref) => (BUILDING_DEFS[ref].type === 'tower' ? CFG.tower.stats : CFG.statUpgrade.stats);
/* Online, the points of a deck travel on its cards ({ kind, ref, rank, n, p }) ; read back, they stay within what a card can take. The level of the other player is only known to their own browser: it is not checked. */
const withPoints = (lines, pts, levels, room) => lines.map((l) => { const p = pts[cardKey(l)], t = l.kind === 'lignee' && levels && levels[l.ref], r = room && room[cardPile(l)]; return p || t || r != null ? Object.assign({}, l, p ? { p: p } : {}, t ? { t: t } : {}, r != null ? { r: r } : {}) : l; });   // t: level of the lineage card (docs/24), on the rank 1 card ; r: cards its player can lose in this pile, see roomIn
/* A deck or a set as it travels online, short enough for one message of the server (LIMITS.message, server/room.mjs): { k: card key, n: copies, or [in each deck of the set], p, t, lv, r } ; r is said once for each pile. sentLines gives the lines back: nothing in it is trusted, see `lines` in js3d/duel.js. */
function packLines(lines) {
  const told = {}; return lines.map((l) => { const o = { k: cardKey(l), n: l.s ? [l.n].concat(l.s) : l.n }, pile = cardPile(l); for (const f of ['p', 't', 'lv']) if (l[f] != null) o[f] = l[f]; if (l.r != null && !told[pile]) { told[pile] = 1; o.r = l.r; } return o; });
}
function sentLines(faction, sent) {
  const out = [], known = {}; if (!Object.prototype.hasOwnProperty.call(CARD_DECKS, faction) || !Array.isArray(sent)) return null; for (const c of cardsOf(faction)) known[c.key] = c;
  for (const o of sent) {
    const c = o && known[o.k], n = c && (Array.isArray(o.n) ? o.n : [o.n]).slice(0, DECK_RULES.set).map((v) => Math.max(0, Math.min(c.max, v | 0))); if (!c || !n.length || out.some((l) => cardKey(l) === c.key)) continue;
    const l = { kind: c.kind, ref: c.ref, rank: c.rank, n: n[0] }; if (n.length > 1) l.s = n.slice(1); for (const f of ['p', 't', 'lv', 'r']) if (o[f] != null) l[f] = o[f]; out.push(l);
  }
  return out;
}
/* Levels of the lineage cards that came with a deck: { creature id → 1 to 6 }. */
function treesIn(lines) { const out = {}; for (const l of lines) if (l.kind === 'lignee' && BUILDING_DEFS[l.ref] && BUILDING_DEFS[l.ref].type === 'recruit') out[l.ref] = Math.max(1, Math.min(LINEAGE_CARD.levels.length, l.t | 0)); return out; }
/* Level of a lineage card, or of a power or artefact card (docs/17), with this mastery: { level, into: mastery since that level, need: from it to the next, 0 at the top }. */
const lineLevel = (xp) => masteryLevel(LINEAGE_CARD.levels, xp), playedLevel = (xp) => masteryLevel(PLAYED_CARD.levels, xp);
function masteryLevel(L, xp) { let i = L.length - 1; while (xp < L[i]) i--; return { level: i + 1, into: xp - L[i], need: i + 1 < L.length ? L[i + 1] - L[i] : 0 }; }
/* A path prepared beforehand: at most as many skills as a card has levels, each linked to the foot of the tree. */
function cleanPath(ids) {
  const out = [], todo = Object.keys(SKILL_TREE).filter((id) => Array.isArray(ids) && ids.indexOf(id) >= 0);   // in order of rank
  for (const id of todo) { const from = SKILL_TREE[id].from; if (out.length < LINEAGE_CARD.levels.length && (!from.length || from.some((k) => out.indexOf(k) >= 0))) out.push(id); }
  return out;
}
function pointsIn(lines) {
  const out = {};
  for (const l of lines) {
    const key = cardKey(l), m = RANK_KEY.exec(key); if (!m || !BUILDING_DEFS[m[1]] || !l.p || out[key]) continue;
    const o = {}; let room = STAT_POINTS.levelMax;
    for (const k of statsOfRef(m[1])) { const v = Math.max(0, Math.min(STAT_POINTS.each, room, l.p[k] | 0)); if (v) { o[k] = v; room -= v; } }
    out[key] = o;
  }
  return out;
}
/* The cards of a deck that can change hands (docs/17 « Butin »), copy by copy: not the powers, which everyone has, nor rank 7, which takes a trial. */
function lootKeys(lines) { const keys = []; for (const l of lines) if (hasRank(l) && l.rank !== 7) for (let i = 0; i < l.n; i++) keys.push(cardKey(l)); return keys; }
/* Online stake (docs/17 « Mise »): the cards the loser gives up. Drawn from the seed of the match, so that both computers name the same ones without a word ; the winner still turns over places of their choice. */
/* `room`: how many the loser can give up in each pile and still have the cards of a whole deck (MFCollection.reserve). With STAKE_MIN cards there are always enough of them for the widest victory. */
const STAKE_MIN = DECK_RULES.pile * 2 + LOTS.loot[LOTS.loot.length - 1];
function stakeDraw(lines, n, seed, room) {
  const left = Object.assign({ terre: Infinity, ciel: Infinity }, room), pile = {}; for (const l of lines) pile[cardKey(l)] = cardPile(l);
  return shuffleCards(lootKeys(lines), makeRNG(seed)).filter((k) => n > 0 && left[pile[k]] > 0 && (n--, left[pile[k]]--, true));
}
/* The reserve that came with a deck (withPoints). A pile that says nothing has no limit: a stake from before 2026-12-26. */
function roomIn(lines) { const out = {}; for (const l of lines) if (l && Number.isFinite(l.r)) out[cardPile(l)] = Math.max(0, Math.floor(l.r)); return out; }
/* The loser's deck as it lies face down, the same on both screens. */
const stakeRnd = (seed) => makeRNG(seed + 1), stakeSpread = (lines, seed) => shuffleCards(lootKeys(lines), stakeRnd(seed));
/* The next card given up comes under the place the winner has chosen. */
function turnDue(l, i) { const k = l.due[l.got.length], j = l.keys[i] === k ? i : l.keys.findIndex((v, p) => v === k && l.got.indexOf(p) < 0); l.keys[j] = l.keys[i]; l.keys[i] = k; }

/* The first deck of a player (docs/17 « Le premier deck »): FIRST_DECK.pile cards drawn at random in a pantheon, as { key → copies }. Three lineages, one of which climbs to the top, and the tower.
 * Chance chooses the lineages and how the copies are spread ; each rank first gets what a deck needs to be played: no hole under a card, and enough dwellings to open a game. */
function randomDeck(sky, rnd) {
  const D = FIRST_DECK, refs = shuffleCards(FACTIONS[sky].lineages.map((l) => l.creatureId), rnd).slice(0, D.tops.length), tower = towersOf(sky)[0], n = {};
  const all = refs.map((ref, i) => ({ ref: ref, top: D.tops[i], base: D.base })).concat({ ref: tower, top: D.tower.length, base: D.tower });
  D.ranks.forEach((total, i) => {
    const here = all.filter((l) => l.top > i), key = (l) => l.ref + '.' + (i + 1); let left = total;
    for (const l of here) { n[key(l)] = l.base[i] || 1; left -= n[key(l)]; }
    while (left > 0) { const free = here.filter((l) => n[key(l)] < (l.ref === tower ? l.base[i] + 1 : DECK_RULES.copies)), l = free[Math.floor(rnd() * free.length)]; n[key(l)]++; left--; }
  });
  return n;
}

/* The cards the player owns, copy by copy, and what buys more of them. A new player has none: their first pantheon and its deck are a gift of the fortune teller (firstDeck), the others are bought (docs/17).
 * `sky`, wherever it may be left out, is the pantheon of the current deck.
 * Real accounts will draw on the server (docs/17), so plain chance is enough here ; `rnd` is only for the tests. */
const MFCollection = (function () {
  const KEY = 'mythfight_collection', L = LOTS, FIRST = 'olympe', SKIES = Object.keys(CARD_DECKS);
  let s = null, kept = null;   // lines: { creature id → what its lineage card remembers, see line() } ; arrivals: [{ ref, gift }], lineage cards not shown yet ; losses: [{ sky, keys, duel, here }], cards taken by an opponent and not shown yet ; here: the player was there at the end of the match ; kept: the player's cards, put aside during a lesson ; own: { key → copies } ; skies: open pantheons, none before the first deck ; rewards: [{ sky, why }], opened but not shown yet ; wins: duels won, read by js/profile.js ; unseen: keys of cards bought at the fortune teller's, already owned, not shown yet ; loots: [{ id, sky, keys, n, got }], decks of beaten opponents, face down: n cards to draw, got = places already drawn 
  const isOpen = (sky) => s.skies.indexOf(sky) >= 0 || (MFSettings.get('allCards') && !!CARD_DECKS[sky]);
  const here = () => MFDecks.cur().faction;
  const lineages = (sky) => FACTIONS[sky || here()].lineages.map((l) => l.creatureId).concat(towersOf(sky || here()));   // the tower is collected as a lineage is
  /* Powers are won in the trials of the gods (docs/20), one by one. Those of a pantheon without trials belong to everyone. `won`: { pantheon → [index of a power] }. */
  /* A trial gives every rank of the wonder at once (docs/20). */
  const wonIn = (sky, i) => (s.won[sky] || []).indexOf(wonderOf(sky, i)) >= 0;
  const hasPower = (sky, i) => MFSettings.get('allCards') || !trialOf(sky, wonderOf(sky, i)) || wonIn(sky, i);
  const level = (key) => Math.min(STAT_POINTS.levelMax, 1 + (s.levels[key] || 0));   // `levels`: { key → levels won }, kept even when no copy is left
  const wonPower = (sky, i) => MFSettings.get('allCards') || wonIn(sky, i);   // in a trial, only these count
  /* Artefacts are not won yet (docs/17): every player has one of each.
   * `played`: mastery of the power and artefact cards, { key, with its pantheon for a power → xp }. The same artefact card serves in every pantheon. */
  const playedKey = (key, sky) => (/^pouvoir/.test(key) ? (sky || here()) + '.' : '') + key;
  const grown = (key, sky) => (MFSettings.get('allCards') ? { level: PLAYED_CARD.levels.length, into: 0, need: 0 } : playedLevel(s.played[playedKey(key, sky)] || 0));
  // The cards of a starter deck, and spare towers.
  function giveStarter(own, sky) { for (const line of CARD_DECKS[sky]) if (hasRank(line)) { const k = cardKey(line); own[k] = (own[k] || 0) + (line.kind === 'tour' ? L.towers : line.n); } }
  const starterOf = (sky) => { const own = {}; giveStarter(own, sky); return own; };
  function fresh() {
    return { own: {}, met: {}, levels: {}, lines: {}, played: {}, arrivals: [], won: {}, skies: [], rewards: [], unseen: [], loots: [], losses: [], beaten: {}, free: {}, feted: [], first: '', embers: L.embers, wins: 0, seq: 0, era: 3 };   // era, for older collections: 2, the gods have taken their powers back ; 3, the first pantheon is chosen, and no longer Olympe for everyone
  }
  /* --- Lineage cards (docs/17 « La carte de lignée »): one per lineage met, for good. Not among the cards: no deck, no draw, no stake, no burning. --- */
  const isLineage = (ref) => !!CREATURES[ref], metLine = (ref) => [1, 2, 3, 4, 5, 6, 7].some((r) => s.met[ref + '.' + r] || s.own[ref + '.' + r] > 0);
  const blankLine = () => ({ xp: 0, games: 0, wins: 0, best: 0, born: 0, path: [] });   // xp: mastery ; best: highest rank of a dwelling ; born: of a creature ; path: skills marked beforehand
  const lineOf = (ref) => s.lines[ref] || blankLine();
  /* The first card of a lineage is about to join the collection: its lineage card comes with it, and a rank 1 card when the player would have none. */
  function arrive(keys) {
    if (kept) return;   // a card of the lesson on decks: its reveal would cover the next steps
    for (const k of keys) {
      const m = RANK_KEY.exec(k), ref = m && m[1]; if (!m || !isLineage(ref) || metLine(ref) || s.arrivals.some((a) => a.ref === ref)) continue;
      const gift = !(s.own[ref + '.1'] > 0) && keys.indexOf(ref + '.1') < 0; if (gift) s.own[ref + '.1'] = 1;
      s.arrivals.push({ ref: ref, gift: gift });
    }
  }
  function meet() { for (const k in s.own) if (s.own[k] > 0) s.met[k] = 1; }
  function save() { if (kept) return; meet(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function load() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    s = fresh(); const isNew = !raw || !raw.own;
    for (const sky of SKIES) if (raw && raw.won && Array.isArray(raw.won[sky])) s.won[sky] = trialsOf(sky).map((t) => t.power).filter((i) => raw.won[sky].indexOf(i) >= 0);   // even without cards yet: an administrator may have placed a new player further (js/stages.js)
    for (const sky of SKIES) { const n = Math.floor(+(raw && raw.beaten && raw.beaten[sky])); if (n > 0) s.beaten[sky] = Math.min(n, L.conquest.wins); }
    for (const sky of SKIES) { const n = Math.floor(+(raw && raw.free && raw.free[sky])); if (n > 0) s.free[sky] = n; } s.feted = SKIES.filter((sky) => s.free[sky] || (raw && Array.isArray(raw.feted) && raw.feted.indexOf(sky) >= 0));   // free: gifts of firstWin whose lineage is not chosen yet ; feted: peoples that have had theirs. Until 2027-01-01 it was given once for all peoples (true): which one it was for is unknown, unless it still waits
    if (isNew) { save(); return; }
    const known = SKIES.reduce((a, sky) => a.concat(cardsOf(sky).filter(isOwned).map((c) => c.key)), []), old = Object.keys(raw.own).some((k) => OLD_TOWER.test(k)), own0 = starterOf(FIRST);
    raw.own = currentKeys(raw.own); s.own = {}; for (const k of known) if (raw.own[k] > 0) s.own[k] = raw.own[k] | 0;
    for (const k of known) if ((raw.met && raw.met[k]) || (raw.levels && raw.levels[k] > 0)) s.met[k] = 1; meet();
    for (const k of known) { const n = Math.min(raw.levels && raw.levels[k] | 0, STAT_POINTS.levelMax - 1); if (n > 0) s.levels[k] = n; }
    // Until 2026-12-25 points were won by a lineage: each becomes a level of the card that paid for it (rank 1 for the first one, then three of each rank).
    if (!raw.levels && raw.points) for (const sky of SKIES) for (const ref of lineages(sky)) for (let i = 0; i < Math.min(raw.points[ref] | 0, 10); i++) { const k = ref + '.' + (Math.floor((i + 2) / 3) + 1); s.levels[k] = (s.levels[k] || 0) + 1; }
    for (const sky of SKIES) for (const L of FACTIONS[sky].lineages) {
      const r = raw.lines && raw.lines[L.creatureId]; if (!r || typeof r !== 'object') continue;
      const l = blankLine(), num = (v, most) => Math.max(0, Math.min(most, Math.floor(+v) || 0));
      l.xp = num(r.xp, 1e6); l.games = num(r.games, 1e6); l.wins = num(r.wins, 1e6); l.best = num(r.best, 7); l.born = num(r.born, 7); l.path = cleanPath(r.path); s.lines[L.creatureId] = l;
    }
    for (const sky of SKIES) for (const c of cardsOf(sky)) if (!hasRank(c)) { const k = playedKey(c.key, sky), v = Math.max(0, Math.min(1e6, Math.floor(+(raw.played && raw.played[k])) || 0)); if (v) s.played[k] = v; }
    if (Array.isArray(raw.arrivals)) s.arrivals = raw.arrivals.filter((a) => a && isLineage(a.ref)).map((a) => ({ ref: a.ref, gift: !!a.gift }));
    s.skies = Array.isArray(raw.skies) ? SKIES.filter((sky) => raw.skies.indexOf(sky) >= 0 || (sky === FIRST && !(raw.era >= 3))) : [FIRST];   // until 2026-12-26 everyone began with Olympe
    if (Array.isArray(raw.rewards)) s.rewards = raw.rewards.filter((r) => r && s.skies.indexOf(r.sky) >= 0).map((r) => Object.assign({ sky: r.sky, why: String(r.why) }, trialOf(r.sky, r.power) ? { power: r.power, joined: !!r.joined, out: RANK_KEY.test(r.out) && BUILDING_DEFS[r.out.slice(0, -2)] ? r.out : '' } : {}));
    for (const k of ['embers', 'wins', 'seq']) s[k] = Math.max(0, raw[k] | 0);
    if (Array.isArray(raw.unseen)) s.unseen = raw.unseen.filter((k) => known.indexOf(k) >= 0);
    if (Array.isArray(raw.losses)) s.losses = raw.losses.filter((l) => l && SKIES.indexOf(l.sky) >= 0 && Array.isArray(l.keys) && l.keys.length && l.keys.every((k) => known.indexOf(k) >= 0)).map((l) => ({ sky: l.sky, keys: l.keys, duel: l.duel | 0, here: !!l.here }));
    // From before 2026-12-25, when a lot stayed closed until the next match: its cards join the collection.
    const closed = Array.isArray(raw.lots) ? raw.lots.reduce((a, l) => a.concat(l && Array.isArray(l.keys) ? l.keys.filter((k) => known.indexOf(k) >= 0) : []), []) : [];
    if (closed.length) { for (const k of closed) s.own[k] = (s.own[k] || 0) + 1; s.unseen = s.unseen.concat(closed); }
    if (Array.isArray(raw.loots)) s.loots = raw.loots.filter((l) => l && Array.isArray(l.keys) && Array.isArray(l.got) && SKIES.indexOf(l.sky) >= 0 && l.keys.every((k) => known.indexOf(k) >= 0))
      .map((l) => ({ id: l.id | 0, sky: l.sky, keys: l.keys, n: Math.min(l.n | 0, l.keys.length), got: l.got.filter((i) => l.keys[i]), duel: l.duel | 0, due: Array.isArray(l.due) && l.due.every((k) => l.keys.indexOf(k) >= 0) ? l.due : undefined }));
    for (const l of s.loots) if (!l.got.length && !l.due) { l.keys = l.keys.filter((k) => /\.[12]$/.test(k)); l.n = Math.min(l.n, l.keys.length); }   // laid out when the AI still gave every rank ; a stake keeps them all
    s.loots = s.loots.filter((l) => l.n > 0);
    // A collection from before the tower ranks gets those of the starter deck, once.
    if (closed.length) save();
    if (old) { for (const line of CARD_DECKS[FIRST]) if (line.kind === 'rang' && BUILDING_DEFS[line.ref].type === 'tower') s.own[cardKey(line)] = own0[cardKey(line)]; save(); }
    // From before the trials: the powers go back to the gods, and the card that takes their place in the starter deck is given.
    // The gods of Khemet, Asgard and Svarga took theirs back later (`era`): same gift, for the skies this player has.
    const due = Object.keys(TRIAL_GIFT).filter((sky) => s.skies.indexOf(sky) >= 0 && (sky === FIRST ? !raw.won : !(raw.era >= 2)));
    if (due.length || !(raw.era >= 2)) { for (const sky of due) { const k = TRIAL_GIFT[sky]; s.own[k] = (s.own[k] || 0) + 1; } save(); }
    if (!(raw.era >= 3) && untried()) { const e = s.embers; s = fresh(); s.embers = e; save(); }
    s.first = s.skies.indexOf(raw.first) >= 0 ? raw.first : s.skies.length === 1 ? s.skies[0] : '';   // the people chosen at the start ; not known for who already had several before it was written down
  }
  /* Came before 2026-12-26, got the deck everyone had then, and never even finished the introduction: a new player all the same, who will choose. */
  function untried() {
    const first = starterOf(FIRST), same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
    return typeof MFProgress !== 'undefined' && !MFProgress.unlocked('decks') && !MFProgress.unlocked('ia') && s.skies.join() === FIRST && !s.wins && !s.loots.length && !Object.keys(s.won).length && same(s.own, first);
  }
  load();
  /* Another window of the same browser may have changed the cards (two windows, one duel): read them again before cards change hands. */
  function reread() { try { if (!kept && localStorage.getItem(KEY)) load(); } catch (e) {} }
  const all = () => MFSettings.get('allCards');
  const real = (key, sky) => { const m = /^pouvoir\.(\d+)$/.exec(key); return m ? (hasPower(sky || here(), +m[1]) ? 1 : 0) : /^artefact\./.test(key) ? grown(key).level : s.own[key] || 0; };   // one copy for each level of an artefact, a single one of a power ; a power key only means something within a pantheon
  const discovered = (ref) => [1, 2, 3, 4, 5, 6, 7].some((r) => real(ref + '.' + r));
  /* What a deck of this pantheon could hold, pile by pile, with these changes to what is owned ({ key → copies more or fewer }): copies beyond the limit of a card are of no use, nor is a second rank 7. Artefacts, boons and banes, which nobody can take away, help to fill their pile.
   * cards: those among them that can be lost ; over: copies beyond the limit. */
  function usable(sky, change) {
    const t = { terre: 0, ciel: 0, cards: 0, over: 0 }; let divine = DECK_RULES.divine, relics = DECK_RULES.artefacts, sways = DECK_RULES.influences;
    for (const c of cardsOf(sky)) if (c.kind !== 'pouvoir') {   // the divine pile is apart from the 40 cards
      const ranked = hasRank(c), have = ranked ? (s.own[c.key] || 0) + ((change && change[c.key]) || 0) : real(c.key, sky), n = Math.min(have, c.max, c.rank === 7 ? divine : c.kind === 'artefact' ? relics : c.kind === 'influence' ? sways : Infinity);
      if (c.rank === 7) divine -= n; if (c.kind === 'artefact') relics -= n; if (c.kind === 'influence') sways -= n; t[c.pile] += n; if (ranked) { t.cards += n; t.over += have - n; }
    }
    return t;
  }
  /* Would the player still have the cards of a whole deck? Whoever has not got them already may not lose ground, either. A closed pantheon has no deck to protect. */
  function safe(key, change) {
    const sky = BUILDING_DEFS[RANK_KEY.exec(key)[1]].faction; if (s.skies.indexOf(sky) < 0) return true;
    const was = usable(sky), t = usable(sky, change); return ['terre', 'ciel'].every((p) => t[p] >= Math.min(DECK_RULES.pile, was[p]));
  }
  function grant(sky, why) { s.skies.push(sky); giveStarter(s.own, sky); s.rewards.push({ sky: sky, why: why }); save(); MFDecks.welcome(sky, why === 'lot'); }
  /* Mastery a finished game is worth. A game that does not count is worth nothing, nor is a duel given up at once. */
  const idle = (w) => !!(w.sandbox || w.tutorial || w.debugged);
  function worth(w, side) { const C = LINEAGE_CARD, long = w.t >= C.after; return idle(w) ? 0 : w.winner === side ? (w.forfeit && !long ? 0 : C.win) : long ? C.loss : 0; }
  /* Boons and banes of the open pantheons, by key. */
  const swaysOut = () => SKIES.filter(isOpen).reduce((a, sky) => a.concat(influencesFor(sky)), []).map((id) => 'influence.' + id);
  /* How many cards of ranks 1 to 6 a gift holds: one of each, the others at random, and never more of a rank than of the one below it. */
  function giftRanks(rnd) { const w = L.first.ranks, n = w.map(() => 1); for (let k = w.length; k < L.first.cards; k++) n[pick(w, rnd)]++; return n.sort((a, b) => b - a); }
  function pick(weights, rnd) { let x = rnd() * weights.reduce((a, b) => a + b, 0), i = 0; while (i < weights.length - 1 && (x -= weights[i]) >= 0) i++; return i; }

  return {
    load: load, lineages: lineages,
    /* What a card just needs to be played: gives it when the player lacks it (js/decks.js, decks from before the divine draw). */
    provide: function (key, n) { if (RANK_KEY.test(key) && real(key) < n) { s.own[key] = n; save(); } },
    /* Copies a deck may use. Everything is owned with the test option. */
    owned: (key, sky) => (all() ? DECK_RULES.copies : real(key, sky)),
    /* Powers: won in a trial, or free as long as their pantheon has none. A trial opens once the one before is won. */
    hasPower: hasPower, wonPower: wonPower, trialOpen: (sky, i) => i === 0 || hasPower(sky, trialsOf(sky)[i - 1].power),
    /* True the first time. The reward is then shown by the menu. */
    winPower: function (sky, i) {
      const l = s.won[sky] = s.won[sky] || []; if (l.indexOf(i) >= 0) return false;
      l.push(i); const put = MFDecks.receive(sky, 'pouvoir.' + i);   // its card goes straight into the deck played there
      s.rewards.push({ sky: sky, why: 'defi', power: i, joined: !!put, out: put ? put.out : '' }); save(); return true;
    },
    /* Face up in the Codex and in the gallery: a card the player has had at least once (`met`: { key → 1 }, kept when the last copy is spent or lost) ; a power that is won. Nothing of a closed pantheon, even a card won in a duel, until it opens. */
    known: (key, sky) => all() || (isOpen(sky) && (/^(pouvoir|artefact)\./.test(key) ? real(key, sky) > 0 : !!s.met[key])),
    copies: real, discovered: (ref) => all() || discovered(ref),
    /* Pantheons: open ones can be played against the AI, and their cards drawn. */
    open: isOpen, skies: () => SKIES.filter(isOpen), closed: () => SKIES.filter((sky) => !isOpen(sky)),
    /* Buys a pantheon: the cards of its starter deck, and that deck, ready to play. */
    openSky: function (sky) {
      if (!CARD_DECKS[sky] || s.skies.indexOf(sky) >= 0 || s.embers < L.faction) return false;
      s.embers -= L.faction; grant(sky, 'lot'); return true;
    },
    /* A victory in the Arena against a people whose pantheon is closed, at this level of the AI. Three against the strongest open it, with its starter deck (docs/17 « Conquérir un ciel »). Returns { n, of, opened }, or null when it is open already. */
    conquer: function (sky, level) {
      if (!CARD_DECKS[sky] || isOpen(sky)) return null; const C = L.conquest, n = Math.min(C.wins, (s.beaten[sky] || 0) + (level === C.level ? 1 : 0)), opened = n >= C.wins;
      if (level === C.level) { s.beaten[sky] = n; if (opened) grant(sky, 'conquete'); else save(); }
      return { n: n, of: C.wins, opened: opened };
    },
    beaten: (sky) => s.beaten[sky] || 0,
    /* The first victory in the Arena against the strongest AI, with this people: embers, and the cards of one of its lineages, to be chosen (openGift). Once for each people. Returns { embers, sky }, or null. */
    firstWin: function (sky, level) {
      if (s.feted.indexOf(sky) >= 0 || level !== L.first.level || !CARD_DECKS[sky]) return null;
      s.feted.push(sky); s.embers += L.first.embers; s.free[sky] = (s.free[sky] || 0) + 1; save(); return { embers: L.first.embers, sky: sky };
    },
    /* The people whose gift is waiting (js3d/gift-ui.js), or '' ; how many cards it holds. */
    giftSky: () => (kept ? '' : SKIES.find((sky) => s.free[sky] && isOpen(sky)) || ''), giftSize: () => L.first.cards,
    /* The player has chosen this lineage of that people, discovered or not. Returns the keys of its cards, or null. */
    openGift: function (ref, rnd) {
      reread(); const sky = this.giftSky(), keys = []; if (!sky || lineages(sky).indexOf(ref) < 0) return null;
      giftRanks(rnd || Math.random).forEach((n, i) => { for (let k = 0; k < n; k++) keys.push(ref + '.' + (i + 1)); });
      if (!--s.free[sky]) delete s.free[sky]; arrive(keys); for (const k of keys) s.own[k] = real(k) + 1; save(); return keys;
    },
    /* The player has no pantheon yet: the fortune teller lets them choose one, once, and gives its deck (docs/17 « Le premier deck »). Returns { key → copies }, or null. */
    firstDue: () => !kept && !s.skies.length,
    firstDeck: function (sky, rnd) {
      if (kept || !CARD_DECKS[sky]) return null;
      reread(); if (s.skies.length) { MFDecks.load(); return null; }   // already chosen in another window
      const n = randomDeck(sky, rnd || Math.random); s.skies.push(sky); s.first = sky; for (const k in n) s.own[k] = (s.own[k] || 0) + n[k];
      save(); MFDecks.first(sky, n); return n;
    },
    firstSky: () => s.first,   // the people chosen with the first deck, '' when it is not known
    mine: () => s.skies.slice(),   // really open, whatever the test option says
    /* The reward waiting to be shown (js/menu-ui.js), or null. */
    reward: () => s.rewards[0] || null,
    rewardSeen: function () { s.rewards.shift(); save(); },
    named: (sky) => lineages(sky).filter(discovered),   // lineages a chosen lot may name
    /* For the profile (js/profile.js): powers really won ; wins against the AI ; different cards owned, out of all those with a rank. */
    gods: () => { const l = [].concat(...SKIES.map((sky) => trialsOf(sky).map((t) => ((kept || s).won[sky] || []).indexOf(t.power) >= 0))); return { won: l.filter(Boolean).length, all: l.length }; },   // beaten, out of all those who defy the player
    powersWon: () => Object.values((kept || s).won).reduce((a, l) => a + l.length, 0), wins: () => (kept || s).wins,
    album: function () { const c = kept || s, all = SKIES.reduce((a, sky) => a.concat(cardsOf(sky).filter(hasRank)), []); return { has: all.filter((k) => c.own[k.key]).length, of: all.length }; },
    gift: function (n) { reread(); s.embers += n; save(); },   // embers of a new level
    skiesOpen: () => (kept || s).skies.length,
    /* Can a random lot still bring one? */
    swaysLeft: () => swaysOut().some((k) => real(k) < DECK_RULES.influence),
    embers: () => s.embers, unseen: () => s.unseen,
    /* These cards have been shown. */
    seen: function (keys) { for (const k of keys) { const i = s.unseen.indexOf(k); if (i >= 0) s.unseen.splice(i, 1); } save(); },
    /* Buys a lot: of one lineage already discovered (`ref`), or of any lineage of any open pantheon. Its cards join the collection at once. Returns their keys, or null. */
    draw: function (ref, rnd) {
      const cost = ref ? L.chosen : L.any; rnd = rnd || Math.random;
      if (s.embers < cost || (ref && !discovered(ref))) return null;
      const refs = ref ? [ref] : SKIES.filter(isOpen).reduce((a, sky) => a.concat(lineages(sky)), []), odds = ref ? L.odds.chosen : L.odds.any, keys = []; if (!refs.length) return null;
      for (let i = 0; i < L.cards; i++) keys.push(refs[Math.floor(rnd() * refs.length)] + '.' + (pick(odds, rnd) + 1));
      // Without its rank 1, no other card of a lineage can be played: a chosen lot brings the missing one.
      if (ref && !real(ref + '.1')) keys[0] = ref + '.1';
      // A random lot may bring a boon or a bane of an open pantheon, as long as a deck can use one more copy of it.
      if (!ref) { const n = {}; for (let i = 0; i < keys.length; i++) { const l = swaysOut().filter((k) => real(k) + (n[k] || 0) < DECK_RULES.influence); if (l.length && rnd() * 100 >= 100 - L.influence) { const k = keys[i] = l[Math.floor(rnd() * l.length)]; n[k] = (n[k] || 0) + 1; } } }
      s.embers -= cost; arrive(keys);
      for (const k of keys) s.own[k] = real(k) + 1;
      s.unseen = s.unseen.concat(keys); save(); return keys;
    },
    /* Embers for one copy, 0 when this card cannot be burnt (powers, artefacts and rank 7 cannot be won back). */
    burnValue: function (key) { const m = RANK_KEY.exec(key); return m ? L.burn[m[2] - 1] || 0 : 0; },
    /* Copies that no deck needs: the only ones that can be burnt or united. */
    spare: (key) => Math.max(0, real(key) - MFDecks.needed(key)),
    /* The card obtained by uniting copies of this one, or '' (powers, artefacts, and rank 7, which takes a trial). */
    fusion: (key) => { const m = RANK_KEY.exec(key); return m && m[2] < 6 ? m[1] + '.' + (+m[2] + 1) : ''; },
    /* False when burning a copy ('burn'), uniting some ('fuse') or raising the card ('level') would leave the player without the cards of a whole deck. */
    keeps: function (key, what) { const to = what === 'fuse' && this.fusion(key); return safe(key, Object.assign({ [key]: what === 'burn' ? -1 : what === 'fuse' ? -L.fuse : 1 - L.fuse }, to ? { [to]: 1 } : {})); },
    fuse: function (key) {
      const to = this.fusion(key); if (!to || this.spare(key) < L.fuse || !this.keeps(key, 'fuse')) return '';
      s.own[key] -= L.fuse; if (!s.own[key]) delete s.own[key];
      s.own[to] = real(to) + 1; save(); return to;
    },
    /* Level of a card (docs/17): the points it can take in a deck. The other use of identical cards: they become one, a level higher. */
    level: (key) => (all() ? STAT_POINTS.levelMax : level(key)),
    canRise: (key) => RANK_KEY.test(key) && level(key) < STAT_POINTS.levelMax,
    levelUp: function (key) {
      if (!this.canRise(key) || this.spare(key) < L.fuse || !this.keeps(key, 'level')) return false;
      s.own[key] -= L.fuse - 1; s.levels[key] = (s.levels[key] || 0) + 1; save(); return true;
    },
    burn: function (key) {
      const v = this.burnValue(key); if (!v || !this.spare(key) || !this.keeps(key, 'burn')) return false;
      s.embers += v; if (!--s.own[key]) delete s.own[key]; save(); return true;
    },
    /* A finished duel against the AI: embers. */
    duelOver: function (won, level, seconds) {
      const gain = Math.round((won ? L.win : seconds >= L.lossAfter ? L.loss : 0) * (L.ai[level] || 0));
      if (won) s.wins++;
      s.embers += gain; save(); return { embers: gain };
    },
    /* A victory: the deck the opponent played (`lines`, as in CARD_DECKS) is laid out face down, and `n` of its cards can be drawn. Against the AI, only its Earth: ranks 1 and 2, towers included.
     * It waits, even from one visit to the next, until the player has drawn.
     * `due` (online stake): the cards that will be drawn, already lost by the opponent (stakeDraw) ; then the whole deck is laid out, before any other one waiting. `duel`: number of the match, for the loser who watches (js3d/duel.js). */
    addLoot: function (sky, lines, n, rnd, due, duel) {
      const keys = lootKeys(due ? lines : lines.filter((l) => cardPile(l) === 'terre')); reread();
      if (keys.length) { s.loots[due ? 'unshift' : 'push']({ id: ++s.seq, sky: sky, keys: shuffleCards(keys, rnd || Math.random), n: Math.min(n, keys.length), got: [], due: due, duel: duel }); save(); }
    },
    loot: () => s.loots[0] || null,
    /* Turns over the card at place `i`: it joins the collection. Returns its key, or ''. */
    lootDraw: function (i) {
      reread(); const l = s.loots[0]; if (!l || !l.keys[i] || l.got.length >= l.n || l.got.indexOf(i) >= 0) return '';
      if (l.due) turnDue(l, i);   // all face down: nobody can tell
      l.got.push(i); arrive([l.keys[i]]); s.own[l.keys[i]] = real(l.keys[i]) + 1; save(); return l.keys[i];
    },
    /* Everything is drawn: puts the deck away. Returns the cards won, or null. */
    lootDone: function () { const l = s.loots[0]; if (!l || l.got.length < l.n) return null; s.loots.shift(); save(); return l.got.map((i) => l.keys[i]); },
    /* Online stake: does the player really own every card of this deck? And the cards a lost duel takes away. */
    holds: (lines) => lines.every((l) => !isOwned(l) || real(cardKey(l)) >= (l.s || []).reduce((a, b) => a + b, l.n)),
    /* A stake needs STAKE_MIN cards of the pantheon played, so that the loser can still make a deck: { short: how many are missing, over: copies beyond the limit, which do not count }. And what can be lost in each pile, for stakeDraw. */
    stakeable: function (sky) { const t = usable(sky); return { short: Math.max(0, STAKE_MIN - t.cards), over: t.over }; },
    reserve: function (sky) { const t = usable(sky), P = DECK_RULES.pile; return { terre: Math.max(0, t.terre - P), ciel: Math.max(0, t.ciel - P) }; },
    lose: function (keys) { reread(); const gone = keys.filter((k) => { if (!real(k)) return false; if (!--s.own[k]) delete s.own[k]; return true; }); save(); return gone; },
    /* What `lose` took, kept until the player has seen it (docs/17 « Mise »). lossSeen: the one of this match, or the one on screen. */
    mourn: function (sky, keys, duel, here) { reread(); s.losses.push({ sky: sky, keys: keys, duel: duel | 0, here: !!here }); save(); },
    loss: () => s.losses[0] || null, lossSeen: function (duel) { reread(); if (duel) s.losses = s.losses.filter((l) => l.duel !== duel); else s.losses.shift(); save(); },
    /* The lineage card: null as long as no card of the lineage was ever owned. { level, into, need (see lineLevel), games, wins, best, born, path }. */
    line: (ref) => (isLineage(ref) && (all() || metLine(ref)) ? Object.assign({}, lineOf(ref), lineLevel(lineOf(ref).xp), all() ? { level: LINEAGE_CARD.levels.length, need: 0 } : {}) : null),
    /* What a match needs to know (makeWorld, opts.trees). */
    lineLevels: function (sky) { const out = {}; for (const L of FACTIONS[sky].lineages) { const l = this.line(L.creatureId); if (l) out[L.creatureId] = l.level; } return out; },
    /* Marks a skill of the prepared path, or takes it out with everything it held up. `ids`: a whole path instead. */
    setPath: function (ref, ids) {
      const l = s.lines[ref] = lineOf(ref), was = l.path.join(); if (typeof ids === 'string' && l.path.length >= LINEAGE_CARD.levels.length && l.path.indexOf(ids) < 0) return false; l.path = cleanPath(Array.isArray(ids) ? ids : l.path.indexOf(ids) >= 0 ? l.path.filter((k) => k !== ids) : l.path.concat(ids));
      if (l.path.join() === was) return false; save(); return true;
    },
    arrival: () => s.arrivals[0] || null, arrivalSeen: function () { s.arrivals.shift(); save(); },
    /* A game is over: mastery for each lineage played in it, up to rank LINEAGE_CARD.rank at least. Returns [{ ref, gain, from: level, to: level }], for the end screen. A game that does not count changes nothing. */
    linesOver: function (w, side) {
      const C = LINEAGE_CARD, out = []; if (idle(w)) return out;
      reread(); const p = w.players[side], won = w.winner === side, pay = worth(w, side);
      for (const ref in p.tally.ranks) {
        const l = s.lines[ref] = lineOf(ref), from = lineLevel(l.xp).level, gain = p.tally.ranks[ref] >= C.rank ? pay : 0;
        l.games++; if (won) l.wins++; l.best = Math.max(l.best, p.tally.ranks[ref]); l.born = Math.max(l.born, p.tally.born[ref] || 0); l.xp += gain;
        if (gain) out.push({ ref: ref, gain: gain, from: from, to: lineLevel(l.xp).level });
      }
      save(); return out;
    },
    /* The same for the power and artefact cards laid in it. Returns [{ key, sky, gain, from, to }]. */
    cardsOver: function (w, side) {
      const p = w.players[side], gain = worth(w, side), out = []; if (!gain) return out;
      reread();
      for (const key in p.tally.laid) {
        const k = playedKey(key, p.faction), from = playedLevel(s.played[k] || 0).level; s.played[k] = (s.played[k] || 0) + gain;
        out.push({ key: key, sky: p.faction, gain: gain, from: from, to: playedLevel(s.played[k]).level });
      }
      if (out.length) save(); return out;
    },
    /* Level of a power or artefact card: { level, into, need }, as for a lineage. For an artefact, also the copies a deck may hold ; for a power, what it saves once laid (thrift, js/sim.js). */
    grown: grown, playedKey: playedKey,
    /* What a new player has, and the cards of a starter deck: for js/unlocks.js. */
    fresh: fresh, starter: starterOf,
    reset: function () { s = fresh(); save(); },
    /* Lesson on decks (js3d/deck-lesson.js): a copy of the player's cards, with at least those of the deck n. Nothing is saved until practice(null), which gives their own back untouched. */
    practice: function (n) {
      if (!n) { if (kept) { s = kept; kept = null; } return; }
      kept = kept || s; s = JSON.parse(JSON.stringify(kept)); for (const k in n) s.own[k] = Math.max(real(k), n[k]);
    },
  };
})();

/* deck = { name, faction, n: { card key → copies }, p: { card key → { characteristic → points } } }. What counts of `p`: see `share`.
 * set = { faction, decks: [1 to DECK_RULES.set decks, in the order they are played] } (docs/18 « Les sets de decks »). A copy the player owns serves in one deck of the set only ; the powers, which have no copies, are those of its first deck. */
const MFDecks = (function () {
  const KEY = 'mythfight_decks', R = DECK_RULES;
  const FIRST = 'olympe';
  let s = null, kept = null;   // kept: the player's decks, put aside during a lesson ; { decks, cur: pantheon on screen, at: { pantheon → its chosen deck }, sets: every set, on: { pantheon → the set played there, if one is } }
  function starter(faction) {
    const n = {};
    for (const line of CARD_DECKS[faction]) n[cardKey(line)] = line.n;
    for (const c of divineCards(faction)) if (MFCollection.hasPower(faction, c.ref)) n[c.key] = 1;
    return { name: R.starterName[faction], faction: faction, n: n };
  }
  /* --- The divine pile (docs/18): the powers of the deck, apart from its 40 cards. One copy each, divineRoom at most, and no rank of a wonder without the one before. --- */
  const divineCards = (faction) => cardsOf(faction).filter((c) => c.kind === 'pouvoir');
  const rankBefore = (faction, c) => { const l = wonderRanks(faction, wonderOf(faction, c.ref)), i = l.indexOf(c.ref); return i > 0 ? 'pouvoir.' + l[i - 1] : ''; };
  const rankRoom = (d, c) => rankFits(d.faction, divineCards(d.faction).filter((k) => copies(d, k.key)).map((k) => k.ref), c.ref);   // two rank II cards and a single rank III (js/cards.js, divineMost)
  const divineSize = (d) => divineCards(d.faction).filter((c) => d.n[c.key]).length;
  function tidyDivine(d) { let left = divineRoom(d.faction); const kept = []; for (const c of divineCards(d.faction)) if (d.n[c.key]) { const b = rankBefore(d.faction, c); if (!left || (b && !d.n[b]) || !rankFits(d.faction, kept, c.ref)) delete d.n[c.key]; else { left--; kept.push(c.ref); } } }
  // Whatever the browser gives back, a deck only holds cards of its pantheon, within the limits. Cards not owned stay: see `lacking`.
  function clean(d) {
    if (!d || !CARD_DECKS[d.faction]) return null;
    const n = {}, from = currentKeys(d.n), cards = cardsOf(d.faction);
    for (const c of cards) { const v = Math.max(0, Math.min(c.max, from[c.key] | 0)); if (v) n[c.key] = v; }
    tidyDivine({ faction: d.faction, n: n });
    let divine = 0;   // a single rank 7 card in the whole deck
    for (const c of cards) if (c.rank === 7 && n[c.key]) { if (divine >= R.divine) delete n[c.key]; else divine += n[c.key]; }
    let relics = R.artefacts;   // artefacts, all together
    for (const c of cards) if (c.kind === 'artefact' && n[c.key]) { n[c.key] = Math.min(n[c.key], relics); relics -= n[c.key]; if (!n[c.key]) delete n[c.key]; }
    let sways = R.influences;   // boons and banes, all together
    for (const c of cards) if (c.kind === 'influence' && n[c.key]) { n[c.key] = Math.min(n[c.key], sways); sways -= n[c.key]; if (!n[c.key]) delete n[c.key]; }
    const p = {};
    for (const c of cards) if (RANK_KEY.test(c.key) && d.p && d.p[c.key]) for (const k of statsOfRef(c.ref)) { const v = Math.min(STAT_POINTS.each, d.p[c.key][k] | 0); if (v > 0) (p[c.key] = p[c.key] || {})[k] = v; }
    return { name: String(d.name || '').slice(0, R.nameMax), faction: d.faction, n: n, p: p };
  }
  const of = (sky) => s.decks.filter((d) => d.faction === sky);
  function save() {
    if (kept) return;
    const at = {}; for (const sky in s.at) at[sky] = of(sky).indexOf(s.at[sky]);
    try { localStorage.setItem(KEY, JSON.stringify({ era: 2, decks: s.decks, cur: s.decks.indexOf(s.at[s.cur]), at: at, sets: s.sets.map((t) => ({ faction: t.faction, decks: t.decks.map((d) => s.decks.indexOf(d)), on: s.on[t.faction] === t })) })); } catch (e) {}
  }
  function load() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    // era 2 (2026-12-26): the powers have left the Sky for a pile of their own.
    if (raw && Array.isArray(raw.decks) && !(raw.era >= 2)) raw.decks = raw.decks.map(partPowers);
    const made = (raw && Array.isArray(raw.decks) ? raw.decks : []).map(clean), all = made.filter(Boolean), decks = all.filter((d) => all.filter((e) => e.faction === d.faction).indexOf(d) < R.maxDecks);
    const last = decks[raw ? raw.cur | 0 : 0], open = MFCollection.mine();
    if (!open.length) for (let i = decks.length - 1; i >= 0; i--) if (sameCards(decks[i].n, starter(decks[i].faction).n)) decks.splice(i, 1);   // the deck everyone used to begin with, before the player chooses one
    const bare = open.filter((sky) => !decks.some((d) => d.faction === sky)); for (const sky of bare) decks.push(starter(sky));   // an open pantheon always has a deck
    s = { decks: decks, cur: open[0] || FIRST, at: {}, sets: [], on: {} };
    for (const d of decks) if (!s.at[d.faction]) s.at[d.faction] = (raw && raw.at && of(d.faction)[raw.at[d.faction]]) || d;
    if (last && decks.indexOf(last) >= 0) { s.cur = last.faction; s.at[s.cur] = last; }
    for (const t of (raw && Array.isArray(raw.sets) ? raw.sets : [])) {
      if (!t || !CARD_DECKS[t.faction] || !Array.isArray(t.decks) || setsOf(t.faction).length >= R.maxSets) continue;
      const l = []; for (const i of t.decks) { const d = made[i]; if (decks.indexOf(d) >= 0 && d.faction === t.faction && l.indexOf(d) < 0 && l.length < R.set) l.push(d); }
      if (l.length) { const set = { faction: t.faction, decks: l }; s.sets.push(set); if (t.on) s.on[t.faction] = set; }
    }
    const patched = decks.filter((d) => patch(d) | renew(d)).length;
    if (bare.length || patched || (raw && !(raw.era >= 2))) save();
  }
  /* A deck from before the divine draw: Sky cards take the places its powers had, cards the player owns first, else one is given ; and every power won joins its divine pile. */
  function partPowers(raw) {
    const d = raw && CARD_DECKS[raw.faction] ? { faction: raw.faction, n: currentKeys(raw.n) } : null; if (!d) return raw;
    let gone = 0; for (const c of divineCards(d.faction)) { gone += Math.max(0, d.n[c.key] | 0); delete d.n[c.key]; if (MFCollection.hasPower(d.faction, c.ref)) d.n[c.key] = 1; }
    const room = (k) => k.pile === 'ciel' && hasRank(k) && k.rank < 7 && copies(d, k.key) < k.max && chain(d, k.ref).top >= k.rank - 1, most = (a, b) => copies(d, b.key) - copies(d, a.key) || a.rank - b.rank;
    for (; gone > 0; gone--) {
      const all = cardsOf(d.faction).filter(room).sort(most), c = all.find((k) => copies(d, k.key) < MFCollection.owned(k.key, d.faction)) || all[0]; if (!c) break;
      d.n[c.key] = copies(d, c.key) + 1; MFCollection.provide(c.key, d.n[c.key]);
    }
    return Object.assign({}, raw, { n: d.n });
  }
  /* A power the player has not won leaves the deck. */
  function patch(d) {
    const lost = divineCards(d.faction).filter((c) => d.n[c.key] && !MFCollection.owned(c.key, d.faction)); if (!lost.length) return false;
    for (const c of lost) delete d.n[c.key];
    return true;
  }

  function sameCards(a, b) { return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => b[k] === a[k]); }
  /* Until 2026-12-25 a starter deck had no artefact, but a third copy of two rank 3 cards. One the player never changed becomes the new one ; its points stay. */
  function renew(d) {
    const now = starter(d.faction).n, old = Object.assign({}, now), refs = [...new Set(CARD_DECKS[d.faction].filter((l) => l.kind === 'lignee').map((l) => l.ref))];
    for (const k in now) if (/^pouvoir/.test(k)) { delete old[k]; delete now[k]; } else if (/^artefact/.test(k)) delete old[k];
    for (const ref of refs.slice(1)) old[ref + '.3']++;
    const cards = {}, gods = {}; for (const k in d.n) (/^pouvoir/.test(k) ? gods : cards)[k] = d.n[k];   // the divine pile is the player's own choice: it stays
    const same = sameCards(old, cards); if (same) d.n = Object.assign(now, gods);
    return same;
  }
  const sizeOf = (d, kind) => cardsOf(d.faction).reduce((t, c) => t + (c.kind === kind ? copies(d, c.key) : 0), 0), relicSize = (d) => sizeOf(d, 'artefact'), swaySize = (d) => sizeOf(d, 'influence');
  /* The card of this pile with the most copies, if it has more than one, or ''. */
  const spare = (d, pile) => (cardsOf(d.faction).filter((k) => k.pile === pile && hasRank(k) && copies(d, k.key) > 1).sort((a, b) => copies(d, b.key) - copies(d, a.key) || a.rank - b.rank)[0] || { key: '' }).key;
  /* Puts a power in the divine pile, an artefact in the Sky, a boon or a bane in the Earth. A full pile gives a place: one copy of its most repeated card, never the last one, so that no rank goes missing.
   * Returns { out: key of the card taken out, or '' }, or null when nothing was done. */
  function slip(d, key) {
    const c = cardsOf(d.faction).find((k) => k.key === key); if (!c || copies(d, key) >= Math.min(c.max, free(d, key))) return null;
    let out = '';
    if (c.kind === 'pouvoir') { const b = rankBefore(d.faction, c); if (divineSize(d) >= divineRoom(d.faction) || (b && !copies(d, b)) || !rankRoom(d, c)) return null; }
    else if (c.kind === 'influence' ? swaySize(d) >= R.influences : relicSize(d) >= R.artefacts) return null;
    else if (count(d)[c.pile] >= R.pile) { out = spare(d, c.pile); if (!out) return null; d.n[out]--; }
    d.n[key] = copies(d, key) + 1; return { out: out };
  }
  /* Powers, artefacts, boons and banes the player has, which would serve in this deck, and which are not in it. An artefact needs a lineage of the deck to carry it. */
  const waiting = (d) => cardsOf(d.faction).filter((c) => !hasRank(c) && !copies(d, c.key) && free(d, c.key) > 0
    && (c.kind === 'pouvoir' ? divineSize(d) < divineRoom(d.faction) && rankRoom(d, c) : c.kind === 'influence' ? swaySize(d) < R.influences && (count(d).terre < R.pile || !!spare(d, 'terre')) : relicSize(d) < R.artefacts && (count(d).ciel < R.pile || spare(d, 'ciel')) && FACTIONS[d.faction].lineages.some((L) => copies(d, L.creatureId + '.1') && canCarry(c.ref, L.creatureId)))).map((c) => c.key);

  /* The deck chosen for a pantheon: its starter when it has none yet, only lent if this pantheon is closed. */
  function chosen(sky) { if (!s.at[sky]) { if (!MFCollection.open(sky)) return starter(sky); s.at[sky] = starter(sky); s.decks.push(s.at[sky]); } return s.at[sky]; }
  /* --- Sets of decks --- */
  const setsOf = (sky) => s.sets.filter((t) => t.faction === sky), setOn = (sky) => s.on[sky] || null;
  const mates = (d) => { const t = setOn(d.faction); return t && t.decks.indexOf(d) >= 0 ? t.decks : [d]; };
  /* Copies of a card left to a deck once `others` have taken theirs. */
  const beside = (key, faction, others) => Math.max(0, MFCollection.owned(key, faction) - (/^pouvoir/.test(key) ? 0 : others.reduce((t, o) => t + (o.n[key] || 0), 0)));
  const free = (d, key) => beside(key, d.faction, mates(d).filter((o) => o !== d));   // for one more copy: every other deck of the set counts
  const keeps = (d, key) => { const l = mates(d); return beside(key, d.faction, l.slice(0, l.indexOf(d))); };   // what the deck may keep: the decks before it are served first
  /* The decks a match is played with: those of the set that can be played, or else the chosen one. */
  function played(sky, alone) { const t = setOn(sky), l = (t ? t.decks : [chosen(sky)]).filter(ready); return alone ? l.slice(0, 1) : l; }
  const main = (sky) => { const t = setOn(sky); return t ? t.decks[0] : chosen(sky); };
  /* Fills both piles of a deck with cards that `others` leave free: few lineages, the ones that climb the highest, each rank under the next one. Returns the cards still missing. */
  function complete(d, others) {
    const all = cardsOf(d.faction), n = (ref, r) => copies(d, ref + '.' + r), could = (ref, r) => n(ref, r) + beside(ref + '.' + r, d.faction, others) > 0;
    const depth = (ref) => { let r = 0; while (r < 7 && could(ref, r + 1)) r++; return r; };
    const fits = (c) => copies(d, c.key) < Math.min(c.max, beside(c.key, d.faction, others)) && (c.rank !== 7 || divineIn(d) < R.divine) && (c.kind !== 'artefact' || relicSize(d) < R.artefacts) && (c.kind !== 'influence' || swaySize(d) < R.influences);
    const lines = () => FACTIONS[d.faction].lineages.filter((L) => n(L.creatureId, 1)).length;
    const worth = (c) => {
      const k = copies(d, c.key); if (c.kind === 'artefact') return FACTIONS[d.faction].lineages.some((L) => n(L.creatureId, 1) && canCarry(c.ref, L.creatureId)) ? 13 - 4 * k : -10;
      if (c.kind === 'influence') return 4 - 3 * k; if (c.kind === 'tour') return 15 - 4 * k;
      if (c.kind === 'lignee') return 10 + depth(c.ref) - 3 * k - (!k && lines() >= 3 ? 8 : 0);
      const under = n(c.ref, c.rank - 1); return !under ? -20 - c.rank : k >= under ? 5 - 3 * k : c.rank === 2 ? 11 + depth(c.ref) - 3 * k : 20 - c.rank - 3 * k;
    };
    for (const pile of CARD_PILES) for (let left = R.pile - count(d)[pile]; left > 0; left--) {
      const c = all.filter((k) => k.pile === pile && fits(k)).reduce((best, k) => (!best || worth(k) > worth(best) ? k : best), null); if (!c) break; d.n[c.key] = copies(d, c.key) + 1;
    }
    const t = count(d); return { terre: Math.max(0, R.pile - t.terre), ciel: Math.max(0, R.pile - t.ciel) };
  }
  const whole = (miss) => !miss.terre && !miss.ciel;
  /* A new deck made of what the set leaves free, with the powers of its first deck. `miss`: what the collection lacks for it. */
  function spareDeck(t) { const d = { name: '', faction: t.faction, n: {}, p: {} }, miss = complete(d, t.decks); for (const c of divineCards(t.faction)) if (t.decks[0].n[c.key]) d.n[c.key] = 1; return { d: d, miss: miss }; }
  /* This deck of the set, its cards already taken by the decks before it replaced by free ones. */
  function mended(t, d) { const o = { faction: d.faction, n: {} }; for (const k in d.n) { const v = Math.min(d.n[k], keeps(d, k)); if (v) o.n[k] = v; }
    for (const ref of [...new Set(cardsOf(d.faction).filter(hasRank).map((c) => c.ref))]) for (let r = 1, gap = false; r <= 7; r++) { if (gap) delete o.n[ref + '.' + r]; else gap = !o.n[ref + '.' + r]; }   // a rank that lost the one under it would never serve
    return { n: o.n, miss: complete(o, t.decks.filter((e) => e !== d)) }; }
  function forget(d) { for (const t of s.sets) t.decks = t.decks.filter((e) => e !== d); s.sets = s.sets.filter((t) => t.decks.length); for (const sky in s.on) if (s.sets.indexOf(s.on[sky]) < 0) delete s.on[sky]; }

  const cur = () => chosen(MFCollection.open(s.cur) ? s.cur : MFCollection.skies()[0] || FIRST);   // a pantheon opened by the test option may close again
  const list = () => { const d = cur(); return of(d.faction); };
  const copies = (d, key) => d.n[key] || 0;
  const divineIn = (d) => cardsOf(d.faction).reduce((t, c) => t + (c.rank === 7 ? copies(d, c.key) : 0), 0);
  function count(d) {
    const t = { terre: 0, ciel: 0, divin: 0 };
    for (const c of cardsOf(d.faction)) t[c.pile] += copies(d, c.key);
    return t;
  }
  /* Copies the deck counts on but the player does not own. */
  const lacking = (d) => cardsOf(d.faction).reduce((t, c) => t + Math.max(0, copies(d, c.key) - keeps(d, c.key)), 0);
  const taken = (d) => cardsOf(d.faction).reduce((t, c) => t + Math.max(0, Math.min(copies(d, c.key), MFCollection.owned(c.key, d.faction)) - keeps(d, c.key)), 0);   // those the player owns, but in a deck before this one in the set
  const ready = (d) => { const t = count(d); return t.terre === R.pile && t.ciel === R.pile && !lacking(d); };
  /* Copies of each rank (1 to 7) of a lineage, or of the tower. */
  const ranks = (d, ref) => [1, 2, 3, 4, 5, 6, 7].map((r) => copies(d, ref + '.' + r));
  /* Characteristic points (docs/17). A deck has as many as the level of the profile ; a card takes as many as its own level. */
  const budget = () => (typeof MFProfile === 'undefined' ? 1 : MFProfile.level().level);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  /* The points that count, card by card: only on cards of the deck, and within the limits. Those of a card taken out come back with it, unless they were placed elsewhere. */
  function share(d) {
    const out = {}; let left = budget();
    for (const c of cardsOf(d.faction)) {
      const from = d.p && d.p[c.key]; if (!from || !copies(d, c.key)) continue;
      const o = {}; let room = Math.min(left, MFCollection.level(c.key));
      for (const k of statsOfRef(c.ref)) { const v = Math.min(from[k] || 0, room); if (v) { o[k] = v; room -= v; left -= v; } }
      if (sum(o)) out[c.key] = o;
    }
    return out;
  }
  const points = (d, key) => share(d)[key] || {}, unplaced = (d) => budget() - Object.values(share(d)).reduce((a, o) => a + sum(o), 0);
  /* A building climbs one card at a time. top: highest rank it can reach ; gap: missing rank that makes higher cards useless, or 0. */
  function chain(d, ref) {
    const n = ranks(d, ref); let top = 0;
    while (top < 7 && n[top]) top++;
    return { top: top, gap: n.slice(top).some((v) => v) ? top + 1 : 0 };
  }
  function push(d) { if (of(d.faction).length >= R.maxDecks) return false; s.decks.push(d); s.at[d.faction] = d; save(); return true; }
  function freshName(base) { let i = list().length + 1; while (list().some((d) => d.name === base + ' ' + i)) i++; return base + ' ' + i; }
  load();

  return {
    count: count, waiting: waiting, ready: ready, ranks: ranks, chain: chain, copies: copies, divineIn: divineIn, relics: relicSize, sways: swaySize, lacking: lacking, load: load,
    /* Everything below is about the pantheon on screen ; `sky` changes it. `of`: the deck chosen for any pantheon. */
    list: list, cur: cur, index: () => list().indexOf(cur()), full: () => list().length >= R.maxDecks, of: main,
    /* Sets of the pantheon on screen, and the one played (`set`). useSet(-1): a single deck again. */
    sets: () => setsOf(cur().faction), set: (sky) => setOn(sky || cur().faction), setFull: () => setsOf(cur().faction).length >= R.maxSets, free: free, keeps: keeps, taken: taken, playedDecks: played,
    useSet: function (i) { const sky = cur().faction, t = setsOf(sky)[i]; if (t) { s.on[sky] = t; if (t.decks.indexOf(s.at[sky]) < 0) s.at[sky] = t.decks[0]; } else delete s.on[sky]; save(); },
    addSet: function () { const d = cur(); if (this.setFull()) return false; const t = { faction: d.faction, decks: [d] }; s.sets.push(t); s.on[d.faction] = t; save(); return true; },
    dropSet: function () { const sky = cur().faction, t = setOn(sky); if (!t) return false; s.sets.splice(s.sets.indexOf(t), 1); delete s.on[sky]; save(); return true; },
    /* Decks of the set played: one more, one less, one place earlier. */
    joinSet: function (i) { const t = setOn(cur().faction), d = list()[i]; if (!t || !d || t.decks.length >= R.set || t.decks.indexOf(d) >= 0) return false; t.decks.push(d); save(); return true; },
    leaveSet: function (k) { const t = setOn(cur().faction); if (!t || !t.decks[k] || t.decks.length < 2) return false; t.decks.splice(k, 1); save(); return true; },
    raiseInSet: function (k) { const t = setOn(cur().faction); if (!t || !(k > 0) || !t.decks[k]) return false; t.decks.splice(k - 1, 0, t.decks.splice(k, 1)[0]); save(); return true; },
    /* What the collection lacks for one more deck beside those of the set (or beside the one on screen), pile by pile. */
    setMiss: function () { const t = setOn(cur().faction) || { faction: cur().faction, decks: [cur()] }; return spareDeck(t).miss; },
    composeSet: function (base) {
      const t = setOn(cur().faction); if (!t || t.decks.length >= R.set || this.full()) return false;
      const o = spareDeck(t); if (!whole(o.miss)) return false; o.d.name = freshName(base); s.decks.push(o.d); t.decks.push(o.d); save(); return true;
    },
    mendMiss: function (k) { const t = setOn(cur().faction); return mended(t, t.decks[k]).miss; },
    mendSet: function (k) { const t = setOn(cur().faction), d = t && t.decks[k]; if (!d) return false; const o = mended(t, d); if (!whole(o.miss)) return false; d.n = o.n; tidyDivine(d); save(); return true; },
    sky: function (sky) { if (!CARD_DECKS[sky] || !MFCollection.open(sky)) return false; s.cur = sky; chosen(sky); save(); return true; },
    /* A pantheon has just opened: it needs a deck that can be played. `show`: the screens move to it. */
    welcome: function (sky, show) { if (show) s.cur = sky; if (!of(sky).some(ready)) { const d = starter(sky); s.decks.push(d); s.at[sky] = d; } save(); },
    /* The deck given by the fortune teller: the first of the player. */
    first: function (sky, n) { const d = { name: FIRST_DECK.name, faction: sky, n: Object.assign({}, n), p: {} }; s.decks.push(d); s.at[sky] = d; s.cur = sky; save(); },
    needed: (key) => Math.max(0, ...(/^pouvoir/.test(key) ? list() : s.decks).map((d) => copies(d, key)), ...Object.values(s.on).map((t) => t.decks.reduce((a, d) => a + copies(d, key), 0))),   // the same copies serve in every deck, but not within the set played ; a power key only means something within a pantheon
    pick: function (i) { const d = list()[i]; if (d) { s.at[d.faction] = d; save(); } },
    add: (base) => push({ name: freshName(base), faction: cur().faction, n: {} }),
    copy: (base) => push({ name: freshName(base), faction: cur().faction, n: Object.assign({}, cur().n), p: JSON.parse(JSON.stringify(cur().p || {})) }),
    drop: function () {   // each pantheon keeps one deck
      const l = list(), d = cur(), i = l.indexOf(d); if (l.length < 2) return false;
      forget(d); s.decks.splice(s.decks.indexOf(d), 1); s.at[d.faction] = l[i ? i - 1 : 1]; save(); return true;
    },
    /* Name as shown: a deck they were given and the player has not renamed follows the language of the game. */
    label: function (sky) { const l = played(sky); return (l.length ? l : [main(sky)]).map((d) => this.title(d)).join(' → '); },   // what a match is played with
    title: (d) => (d.name === FIRST_DECK.name || Object.values(R.starterName).indexOf(d.name) >= 0 ? tr(d.name) : d.name.trim() || tr('Sans nom')),
    rename: function (name) { cur().name = String(name).slice(0, R.nameMax); save(); },
    /* Why one more copy is refused, or ''. A pile may go over 20 while the player swaps cards: `ready` decides. */
    refusal: function (key) {
      const d = cur(), c = cardsOf(d.faction).find((k) => k.key === key);
      if (c && c.kind === 'pouvoir') { const b = rankBefore(d.faction, c); if (!copies(d, key) && b && !copies(d, b)) return 'before'; if (!copies(d, key) && divineSize(d) >= divineRoom(d.faction)) return 'powers'; if (!copies(d, key) && !rankRoom(d, c)) return 'ranks'; }
      if (c && c.kind === 'artefact' && copies(d, key) < Math.min(c.max, free(d, key)) && relicSize(d) >= R.artefacts) return 'relics';
      if (c && c.kind === 'influence' && copies(d, key) < Math.min(c.max, free(d, key)) && swaySize(d) >= R.influences) return 'sways';
      return !c || copies(d, key) >= c.max ? 'max' : c.rank === 7 && divineIn(d) >= R.divine ? 'divine' : copies(d, key) >= MFCollection.owned(key, d.faction) ? 'owned' : copies(d, key) >= free(d, key) ? 'set' : '';
    },
    change: function (key, by) {
      const d = cur(), v = copies(d, key) + by;
      if (v < 0 || (by > 0 && this.refusal(key))) return false;
      if (v) d.n[key] = v; else delete d.n[key];
      tidyDivine(d);   // the ranks laid on this one leave with it
      save(); return true;
    },
    budget: budget, points: points, unplaced: unplaced,
    /* Points this card can still take, its own level and those left in the deck being the limits. */
    room: (d, key) => Math.min(unplaced(d), MFCollection.level(key) - sum(points(d, key))),
    /* Moves one point in or out of a characteristic of a card of the deck: free, and as often as wanted. */
    setPoint: function (key, stat, by) {
      const d = cur(), m = RANK_KEY.exec(key); if (!m || !copies(d, key) || statsOfRef(m[1]).indexOf(stat) < 0) return false;
      const all = share(d), p = all[key] || {}, v = (p[stat] || 0) + by;
      if (v < 0 || v > STAT_POINTS.each || (by > 0 && this.room(d, key) < by)) return false;
      if (v) p[stat] = v; else delete p[stat];
      all[key] = p; d.p = all; save(); return true;
    },
    /* What a match needs to know of them (makeWorld, opts.points). */
    limits: (faction, alone) => { const out = {}; for (const d of played(faction, alone).reverse()) Object.assign(out, share(d)); return out; },   // a card present in two decks of a set has the points of the first
    /* A card just won goes into the deck played in this pantheon. See `slip`. */
    receive: function (sky, key) {
      const m = /^pouvoir\.(\d+)$/.exec(key); if (!m) { const put = slip(main(sky), key); if (put) save(); return put; }
      const d = main(sky), put = wonderRanks(sky, wonderOf(sky, +m[1])).filter((i) => slip(d, 'pouvoir.' + i) || copies(d, 'pouvoir.' + i)); if (put.length) save(); return put.length ? { out: '' } : null;   // the whole wonder
    },
    /* Puts in the current deck the powers and artefacts left out of it. Returns how many found a place. */
    fill: function () { const d = cur(), n = waiting(d).filter((key) => slip(d, key)).length; if (n) save(); return n; },
    /* Takes out of the current deck what the player does not own. */
    trim: function () {
      const d = cur();
      for (const k in d.n) { d.n[k] = Math.min(d.n[k], keeps(d, k)); if (!d.n[k]) delete d.n[k]; }
      tidyDivine(d);
      save();
    },
    /* Lesson on decks: a copy of the player's decks, to try things on. When the one on screen cannot be played, it shows the starter deck instead. Same rule as MFCollection.practice. */
    practice: function (on) {
      if (!on) { if (kept) { s = kept; kept = null; } return; }
      const own = kept || s, l = JSON.parse(JSON.stringify(own.decks)), at = {}; for (const sky in own.at) at[sky] = l[own.decks.indexOf(own.at[sky])];
      kept = own; s = { decks: l, cur: own.cur, at: at, sets: [], on: {} }; const d = cur(); if (!ready(d)) { d.n = starter(d.faction).n; d.p = {}; }
    },
    /* The starter deck, with the powers won: for whoever has no deck that can be played. */
    starterLines: (faction) => CARD_DECKS[faction].concat(divineLines(faction, divineCards(faction).filter((c) => MFCollection.hasPower(faction, c.ref)).map((c) => ({ kind: 'pouvoir', ref: c.ref, lv: MFCollection.grown(c.key, faction).level })))),
    /* The deck chosen for this pantheon, or its set, as makeWorld wants it (opts.cards) ; null when none can be played. `alone`: a single deck, the first (challenges of the gods). */
    lines: function (faction, alone) {
      if (!CARD_DECKS[faction] || !MFCollection.open(faction)) return null;
      const l = played(faction, alone); if (!l.length) return null;
      return joinDecks(l.map((d) => cardsOf(faction).filter((c) => copies(d, c.key)).map((c) => Object.assign({ kind: c.kind, ref: c.ref, rank: c.rank, n: copies(d, c.key) }, c.kind === 'pouvoir' || c.kind === 'influence' ? { lv: MFCollection.grown(c.key, faction).level } : {}))));
    },
  };
})();
