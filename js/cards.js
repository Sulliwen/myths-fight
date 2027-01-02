/* =====================================================================
 * Myths Fight — cards.js
 * Cards during a match (docs/18): deck, two draw piles, hand, discard, and what playing a card does ; the divine draw, apart.
 * Deterministic simulation only: no drawing, no input. The 3D interface lives in js3d/cards3d.js.
 *
 * A player only has cards when `p.cards` exists (makeWorld with opts.cards). Without it, every rule of
 * sim.js is unchanged. Every card of the deck is always in exactly one place: a pile, a discard, the
 * hand, under a building (`b.cards`, or `b.artefact`), in the divine pile or in a divine slot (`p.cards.divine`). A boon or a bane goes to the discard as soon as it is played: the building only remembers its effect (`b.sway`).
 *
 * A player may bring a set of up to DECK_RULES.set decks (docs/18 « Les sets de decks »): p.cards.decks, each with its own piles and discard. c.piles and c.discard are those of the deck in play (c.at) ; turnDeck passes to the next one.
 * Lines of a deck: { kind, ref, rank, n } ; with a set, n = copies in the first deck and s = [copies in the second, in the third].
 *
 * card = { uid, kind, ref, rank } ; d, its deck in the set, when it is not the first ; ref = building id (js/data.js BUILDING_DEFS), a dwelling or a tower, power index for a 'pouvoir', or key of ARTEFACTS or of INFLUENCES ; rank for a 'rang' ; lv, level of the card, for a 'pouvoir' or an 'influence'.
 * ===================================================================== */

/* pile: where the card is drawn from; target: what it is played on. One card per lineage AND per rank (docs/18), towers included:
 * 'lignee' and 'tour' are the rank 1 cards, they build the dwelling or the tower; 'rang' raises one of them to `card.rank` (2 to 7). */
const CARD_KINDS = {
  lignee:   { pile: 'terre', target: 'sol' },
  tour:     { pile: 'terre', target: 'sol' },
  rang:     { pile: 'ciel',  target: 'batiment' },
  pouvoir:  { pile: 'divin', target: 'support' },   // never in the hand: see the divine draw
  artefact: { pile: 'ciel',  target: 'batiment' },
  influence: { pile: 'terre', target: 'batiment' },   // « Bienfaits et Fléaux »
};
const CARD_PILES = ['terre', 'ciel'];
/* The Earth holds the Mortal ranks (1 and 2), the boons and the banes, the Sky everything above and the artefacts. The powers have a pile of their own. */
function cardPile(card) { return card.rank === 2 ? 'terre' : CARD_KINDS[card.kind].pile; }

function shuffleCards(list, rng) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
  return list;
}

/* Deals `lines` (a deck made by the player, js/decks.js), or else the ready-made deck of the player's faction. Own random stream, derived from the world seed: draws never shift the AI's rolls. */
function initCards(p, seed, lines) {
  const deck = lines || CARD_DECKS[p.faction];
  if (!deck) return false;
  const pilesOf = () => ({ piles: { terre: [], ciel: [], divin: [] }, discard: { terre: [], ciel: [] } }), decks = Array.from({ length: deckCount(deck) }, pilesOf);
  const c = { deck: deck, decks: decks, at: 0, turnT: 0, rng: makeRNG(((seed || 1) ^ 0x5CA7D) >>> 0), piles: decks[0].piles, discard: decks[0].discard, hand: [], divine: { t: 0, drawn: 0, slots: Array(divineRoom(p.faction)).fill(null) }, placed: [], next: 'terre', drawT: CFG.cards.drawEvery, bought: 0 };
  let uid = 0;
  decks.forEach((d, k) => { for (const line of deck) for (let i = 0; i < copiesIn(line, k); i++) d.piles[cardPile(line)].push(Object.assign({ uid: ++uid, kind: line.kind, ref: line.ref, rank: line.rank }, line.kind === 'pouvoir' || line.kind === 'influence' ? { lv: line.lv || 1 } : {}, k ? { d: k } : {})); if (k) d.piles.divin = c.piles.divin; });   // one divine pile for the whole set: that of its first deck
  p.unlocked = p.unlocked.map(() => false);   // with cards, no power is open before its card is laid
  for (const d of decks) for (const pile of CARD_PILES) shuffleCards(d.piles[pile], c.rng);
  p.cards = c;
  const S = CFG.cards.start;   // opening hand: a guaranteed number of lineages, different ones as long as the deck has some, then the top of each pile
  for (let i = 0; i < S.lignee; i++) {
    const homes = c.piles.terre.filter(card => card.kind === 'lignee'), card = homes.find(k => !c.hand.some(h => h.ref === k.ref)) || homes[0];
    if (card) { c.piles.terre.splice(c.piles.terre.indexOf(card), 1); c.hand.push(card); }
  }
  for (const pile of CARD_PILES) for (let i = 0; i < S[pile]; i++) drawCard(p, pile);
  return true;
}

/* --- A set of decks (docs/18) --- */
const copiesIn = (line, k) => (k ? (line.kind === 'pouvoir' ? 0 : (line.s && line.s[k - 1]) || 0) : line.n);
const deckCount = (lines) => 1 + Math.max(0, ...lines.map((l) => (l.s ? l.s.length : 0)));
/* The lines of the decks of a set, as one list. */
function joinDecks(list) {
  const out = list[0].map((l) => Object.assign({}, l)), same = (a, b) => a.kind === b.kind && a.ref === b.ref && (a.rank || 0) === (b.rank || 0); if (list.length < 2) return out;
  list.slice(1).forEach((lines, k) => { for (const l of lines) if (l.kind !== 'pouvoir') { let o = out.find((m) => same(m, l)); if (!o) out.push(o = Object.assign({}, l, { n: 0 })); (o.s = o.s || Array(list.length - 1).fill(0))[k] += l.n; } });
  return out;
}
const deckLeft = (d) => CARD_PILES.reduce((n, pile) => n + d.piles[pile].length + d.discard[pile].length, 0);
/* The deck that would come next: the following one that still has cards to draw, or -1. */
function nextDeck(p) { const c = p.cards, N = c.decks.length; for (let i = 1; i < N; i++) { const k = (c.at + i) % N; if (deckLeft(c.decks[k])) return k; } return -1; }
/* Why the piles cannot turn now, or null. */
function turnBlocked(p) { return p.cards.decks.length < 2 ? 'Un seul deck' : nextDeck(p) < 0 ? 'Les autres decks sont vides' : p.cards.turnT > 0 ? 'Les pioches viennent de tourner' : null; }
/* The piles of the next deck take the place of those in play, which wait as they are until their turn comes back. The hand and the divine pile stay. */
function turnDeck(p) { const why = turnBlocked(p); if (why) return { ok: false, why: why }; toDeck(p, nextDeck(p)); return { ok: true, at: p.cards.at }; }
function toDeck(p, k) { const c = p.cards; c.at = k; c.piles = c.decks[k].piles; c.discard = c.decks[k].discard; c.turnT = CFG.cards.turnEvery; }

/* Moves the top card of a pile to the hand. An empty pile is rebuilt from its discard; if both are empty, nothing is drawn. */
function drawCard(p, pile) {
  const c = p.cards;
  if (c.hand.length >= CFG.cards.handMax) return null;
  if (!c.piles[pile].length) { c.piles[pile] = shuffleCards(c.discard[pile], c.rng); c.discard[pile] = []; }
  const card = c.piles[pile].shift() || null;
  if (card) c.hand.push(card);
  return card;
}
const cardsLeft = (p, pile) => p.cards.piles[pile].length + p.cards.discard[pile].length;

/* One step: cards of fallen buildings go to the discard, then the free draw. The timer waits at 0 while the hand is full. */
function updateCards(p, dt) {
  const c = p.cards;
  for (let i = c.placed.length - 1; i >= 0; i--) {
    const b = c.placed[i];
    if (!b.dead) continue;
    for (const card of b.cards.concat(b.artefact || [])) discardCard(p, card);
    c.placed.splice(i, 1);
  }
  c.divine.t += dt; c.turnT = Math.max(0, c.turnT - dt);
  if (c.decks.length > 1 && !deckLeft(c.decks[c.at])) { const k = nextDeck(p); if (k >= 0) toDeck(p, k); }   // nothing left to draw here: the set turns by itself
  c.drawT = Math.max(0, c.drawT - dt * (p.swift || 1));   // swift: alone against two (js/war.js)
  if (c.drawT > 0) return;
  const other = c.next === 'terre' ? 'ciel' : 'terre';
  if (drawCard(p, c.next) || drawCard(p, cardsLeft(p, c.next) ? c.next : other)) c.drawT = CFG.cards.drawEvery;
}
function discardCard(p, card) { p.cards.decks[card.d || 0].discard[cardPile(card)].push(card); }   // back to its own deck

/* Places on the altar of a people: also its number of draws, and of power cards in a deck. One more for Svarga. */
function divineRoom(faction) { return FACTIONS[faction].altar || CFG.cards.divine.slots; }
/* How many cards of this rank a deck may hold (1: as many as there is room). */
function divineMost(faction, rank) { return rank < 2 ? divineRoom(faction) : (CFG.cards.divine.most[rank - 2] || 0) + divineRoom(faction) - CFG.cards.divine.slots; }
/* Is there room for one more card of this power's rank among those, given as indexes of powers? */
function rankFits(faction, held, i) { const rank = (k) => powerRank(FACTIONS[faction].powers[k]), r = rank(i); return held.filter((k) => rank(k) === r).length < divineMost(faction, r); }
function divineTimes(faction) { return CFG.cards.divine.at.slice(0, divineRoom(faction)); }
/* The powers of a deck as a match takes them: known ones, once each, no rank of a wonder without the one before, with a level that exists. `lend`: ranks of the first wonder everyone has, online and in the introduction. */
function divineLines(faction, lines, lend) {
  const lv = {}; for (const l of lines || []) if (l.kind === 'pouvoir') lv[l.ref] = Math.max(1, Math.min(PLAYED_CARD.levels.length, l.lv | 0));
  for (const i of wonderRanks(faction, 0).slice(0, lend || 0)) lv[i] = lv[i] || 1;
  const out = [];
  FACTIONS[faction].powers.forEach((d, i) => { const l = wonderRanks(faction, wonderOf(faction, i)), at = l.indexOf(i); if (lv[i] && out.length < divineRoom(faction) && rankFits(faction, out.map((o) => o.ref), i) && (!at || out.some((o) => o.ref === l[at - 1]))) out.push({ kind: 'pouvoir', ref: i, rank: undefined, n: 1, lv: lv[i] }); });
  return out;
}
/* The deck of the introduction (js3d/tutorial.js): the starter one, and the Lightning, only lent. */
function introLines(faction) { return CARD_DECKS[faction].concat(divineLines(faction, [], 1)); }

/* --- The divine draw (docs/18) ---
 * At each time of divineTimes, the player may take one power card of their choice, face up, and lay it at once in a slot of the divine board: no gold.
 * A draw not used waits. A slot holds one wonder (wonderOf, js/sim.js): its next rank goes on top of the one before, and takes its place. slot = { base: index of the first rank, cards: [rank 1, rank 2...] }. */
const rankOpens = (p, card) => CFG.cards.divine.ranks[powerRank(powerDef(p, card.ref)) - 1] || 0;
/* The cards the divine pile shows at this moment: a rank II or III only comes late in the match. */
function divineCards(p, t) { const now = t == null ? p.cards.divine.t : t; return p.cards.piles.divin.filter((k) => now >= rankOpens(p, k)); }
function divineDraws(p, t) { const c = p.cards, now = t == null ? c.divine.t : t; return Math.min(divineCards(p, now).length, divineTimes(p.faction).filter((s) => now >= s).length - c.divine.drawn); }
/* Seconds before the next draw opens, or null when there is none left to come. */
function divineWait(p) {
  const now = p.cards.divine.t, n = divineDraws(p), next = divineTimes(p.faction).concat(CFG.cards.divine.ranks).filter((t) => t > now).sort((a, b) => a - b).find((t) => divineDraws(p, t) > n);
  return next == null ? null : next - now;
}
const slotOf = (p, idx) => p.cards.divine.slots.findIndex((s) => s && s.base === wonderOf(p.faction, idx));
/* The rank of this wonder that is laid on top, as an index of powers ; idx itself when none is. */
function laidRank(p, idx) { const s = p.cards.divine.slots[slotOf(p, idx)]; return s ? s.cards[s.cards.length - 1].ref : idx; }
/* Slots that can receive this card: an empty one for a first rank, that of its wonder for the next ones. */
function divineSlots(p, card) {
  const rank = powerRank(powerDef(p, card.ref)), at = slotOf(p, card.ref), slots = p.cards.divine.slots;
  if (at >= 0) return slots[at].cards.length === rank - 1 ? [at] : [];
  return rank === 1 ? slots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0) : [];
}
/* Why this power card cannot be laid now, or null. */
function divineBlocked(p, card) {
  if (p.cards.divine.t < rankOpens(p, card)) return 'Ce rang arrive plus tard dans la partie';
  if (!divineSlots(p, card).length) return powerRank(powerDef(p, card.ref)) > 1 ? 'Posez d’abord le rang précédent' : 'Aucun emplacement libre';
  if (wonderHeld(p, card.ref)) return 'Il faut le rang précédent au niveau 3';
  return divineDraws(p) > 0 ? null : 'La pioche divine est fermée';
}
/* Draws a power card and lays it in this slot, or in the first that fits. */
function layPower(world, p, uid, slot) {
  const c = p.cards, card = c.piles.divin.find((k) => k.uid === uid); if (!card) return { ok: false };
  const why = divineBlocked(p, card), fits = why ? [] : divineSlots(p, card); if (why) return { ok: false, why: why };
  const at = slot == null ? fits[0] : slot; if (fits.indexOf(at) < 0) return { ok: false, why: 'Cet emplacement ne convient pas' };
  const under = c.divine.slots[at], was = under ? under.cards[under.cards.length - 1].ref : -1;
  c.piles.divin.splice(c.piles.divin.indexOf(card), 1); c.divine.drawn++;
  if (under) { under.cards.push(card); p.unlocked[was] = false; p.powerCd[card.ref] = Math.min(p.powerCd[was], divineCooldownVal(p, card.ref)); }
  else c.divine.slots[at] = { base: card.ref, cards: [card] };
  p.unlocked[card.ref] = true; p.powerCards[card.ref] = card.lv || 1; laid(p, card); if (was >= 0 && p.toggles[was]) relight(world, p, was, card.ref);
  return { ok: true, slot: at, ref: card.ref, rank: powerRank(powerDef(p, card.ref)) };
}

function chooseCardPile(p, pile) { if (CARD_PILES.indexOf(pile) >= 0) p.cards.next = pile; }

/* Paid draw: the price rises with every purchase, with no ceiling. */
function cardBuyCost(p) { return Math.round(CFG.cards.buy.baseCost * SimMath.pow(CFG.cards.buy.growth, p.cards.bought)); }
function buyCard(p, pile) {
  const cost = cardBuyCost(p);
  if (p.cards.hand.length >= CFG.cards.handMax) return { ok: false, why: 'Main pleine' };
  if (!cardsLeft(p, pile)) return { ok: false, why: 'Pioche vide' };
  if (p.gold < cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= cost; p.cards.bought++;
  return { ok: true, card: drawCard(p, pile) };
}

function handCard(p, uid) { return p.cards.hand.find(card => card.uid === uid) || null; }
function takeFromHand(p, card) { p.cards.hand.splice(p.cards.hand.indexOf(card), 1); }

/* Gold given back for a card returned to fate: a share of what it costs to play. */
function burnGain(card, p) { return Math.round(cardCost(p, card) * CFG.cards.burnRefund); }
function burnCard(p, uid) {
  const card = handCard(p, uid);
  if (!card) return { ok: false };
  const gold = burnGain(card, p);
  takeFromHand(p, card); discardCard(p, card); p.gold += gold;
  return { ok: true, gold: gold };
}

function cardCost(p, card) {
  const K = CARD_KINDS[card.kind];
  if (card.kind === 'artefact') return CFG.cards.artefactCost;
  if (card.kind === 'influence') return CFG.cards.influence.cost;
  if (K.target === 'sol') return priceOf(card.ref);
  return K.target === 'batiment' ? evolveCost(p, card.ref, card.rank) : 0;
}

/* --- Boons and banes (docs/18, INFLUENCES in js/data.js) ---
 * One effect at a time on a building: b.sway = { ref, lv, side (who played it), dur, left } ; a boon wipes out a bane, and the other way round. b.ward: seconds during which no bane can be laid, after one. */
function swayTargets(world, p, card) {
  const I = INFLUENCES[card.ref], free = (b) => !(b.sway && INFLUENCES[b.sway.ref].bane === I.bane) && !(I.bane && b.ward > 0);
  return world.buildings.filter((b) => !b.dead && b.type === I.on && (b.side !== p.side) === I.bane && free(b) && seenBy(world, p.side, b));
}
/* Seconds this card would last on this building. */
function swayTime(card, b) { const C = CFG.cards.influence; return influenceLevel(card.ref, card.lv).dur * (INFLUENCES[card.ref].bane && b.rankNum >= C.highRank ? C.highShare : 1); }
function endSway(b) { if (INFLUENCES[b.sway.ref].bane) b.ward = CFG.cards.influence.ward; b.sway = null; }
function layInfluence(p, card, b) { if (b.sway) endSway(b); const t = swayTime(card, b); b.sway = { ref: card.ref, lv: card.lv || 1, side: p.side, dur: t, left: t }; }
/* One step, for every building (js/sim.js). */
function updateSway(b, dt) { if (b.sway) { if ((b.sway.left -= dt) <= 0) endSway(b); } else if (b.ward > 0) b.ward = Math.max(0, b.ward - dt); }
/* Speed at which a dwelling makes its creatures: 1 as usual, 0 when it is stopped. */
function swayPace(b) { return b.sway ? influenceLevel(b.sway.ref, b.sway.lv).pace : 1; }
/* Seconds before the next birth, counting the effect and its end. */
function birthIn(b) { const k = swayPace(b), t = b.spawnTimer, S = b.sway; return !S ? t : k > 0 && t <= S.left * k ? t / k : S.left + t - S.left * k; }

/* Buildings that can receive this card. A rank: same lineage, or same tower, exactly one rank below. An artefact: a dwelling whose creature can carry it, without one yet, and whose lineage does not have this one. */
function cardTargets(world, p, card) {
  const K = CARD_KINDS[card.kind];
  if (K.target !== 'batiment') return [];
  if (card.kind === 'influence') return swayTargets(world, p, card);
  if (card.kind === 'artefact') return world.buildings.filter(b => !b.dead && owns(p, b) && b.type === 'recruit' && !b.artefact && canCarry(card.ref, b.creatureId) && artefactsOf(world, p.side, b.creatureId, p.seat).indexOf(card.ref) < 0);
  return world.buildings.filter(b => !b.dead && owns(p, b) && b.defId === card.ref && b.rankNum === card.rank - 1);
}

const hasRank = (card) => card.kind !== 'pouvoir' && card.kind !== 'artefact' && card.kind !== 'influence';
const isTowerCard = (card) => hasRank(card) && BUILDING_DEFS[card.ref].type === 'tower';
const NO_TOWER = { why: 'Aucune tour au bon rang' }, NO_DWELLING = { why: 'Aucune demeure de cette lignée au bon rang' }, NO_CARRIER = { why: 'Aucune demeure ne peut le porter' }, NO_FOE_HOME = { why: 'Aucune demeure ennemie à frapper' }, NO_HOME = { why: 'Aucune demeure à aider' };
/* Not enough gold for this card, whatever else blocks it: its cost turns red. */
const cardTooDear = (p, card) => p.gold < cardCost(p, card);
/* Icon of what blocks a card, beside its cost (docs/07 « Carte injouable »). 'gold' has none: the red cost says it. */
const BLOCKED_ICONS = { [NO_DWELLING.why]: 'noDwelling', [NO_TOWER.why]: 'noTower', [NO_CARRIER.why]: 'noCarrier', [NO_FOE_HOME.why]: 'noDwelling', [NO_HOME.why]: 'noDwelling', "Pas assez d'or": 'gold' };
const blockedIcon = (why) => (why ? BLOCKED_ICONS[why] || 'padlock' : '');
const noTarget = (card) => (card.kind === 'artefact' ? NO_CARRIER : card.kind === 'influence' ? (INFLUENCES[card.ref].bane ? NO_FOE_HOME : NO_HOME) : isTowerCard(card) ? NO_TOWER : NO_DWELLING).why;

/* Why this card cannot be played anywhere right now, or null. */
function cardBlocked(world, p, card) {
  const K = CARD_KINDS[card.kind];
  if (K.target === 'sol') { const r = buildBlocked(world, p, card.ref); return r && r.why; }
  if (K.target === 'batiment') {
    if (!cardTargets(world, p, card).length) return noTarget(card);
  }
  return cardTooDear(p, card) ? "Pas assez d'or" : null;
}

/* What this card would give if it were played now, for the player who reads it in the hand (js3d/hud-ui.js): the building at the rank of the card, not in the world, and the stats of its creature, or its own for a tower. Points, skills and artefacts included. Null for a card without a rank. */
function cardPreview(world, p, card) {
  if (!hasRank(card)) return null;
  const def = BUILDING_DEFS[card.ref], rank = card.rank || 1, b = { type: def.type, defId: card.ref, side: p.side, rankNum: rank, rank: tierOfRank(rank), statUp: {} };
  if (p.seat != null) b.seat = p.seat;
  for (const s of def.type === 'tower' ? CFG.tower.stats : CFG.statUpgrade.stats) b.statUp[s] = 0;
  placePoints(p, b); b.solid = 1 + (fullGame(world) && FACTIONS[p.faction].specialty.solid || 0);
  if (def.type === 'tower') { b.hp = b.maxHp = 0; applyTowerStats(b); return { b: b, stats: { hp: b.maxHp, dmg: b.dmg, atkSpeed: b.atkSpeed, range: b.range } }; }
  const ep = demeureParams(card.ref, rank); b.creatureId = def.creatureId; b.interval = ep.interval; b.income = ep.income;
  b.hp = b.maxHp = homeLife(world, card.ref, rank, b.solid);
  return { b: b, stats: recruitStats(world, b) };
}

/* A power, an artefact, a boon or a bane has served in this game: its card gains mastery at the end (js/decks.js). */
function laid(p, card) { p.tally.laid[card.kind + '.' + card.ref] = 1; }

/* Plays a card of the hand. target = { x, y, facing } (ground) or { b } (building).
 * On refusal the card stays in hand and nothing is paid. */
function playCard(world, p, uid, target) {
  const card = handCard(p, uid); target = target || {};
  if (!card) return { ok: false };
  const K = CARD_KINDS[card.kind], why = cardBlocked(world, p, card);
  if (why) return { ok: false, why: why };
  if (K.target === 'sol') {
    if (!isFinite(target.x) || !isFinite(target.y)) return { ok: false, why: 'Emplacement invalide' };
    const r = buyBuilding(world, p, card.ref, target.x, target.y, target.facing, true);
    if (!r.ok) return r;
    r.b.cards = [card]; p.cards.placed.push(r.b); takeFromHand(p, card);
    return r;
  }
  if (cardTargets(world, p, card).indexOf(target.b) < 0) return { ok: false, why: noTarget(card) };
  if (card.kind === 'artefact') { p.gold -= cardCost(p, card); target.b.artefact = card; laid(p, card); takeFromHand(p, card); return { ok: true, b: target.b }; }
  if (card.kind === 'influence') { p.gold -= cardCost(p, card); layInfluence(p, card, target.b); laid(p, card); takeFromHand(p, card); discardCard(p, card); return { ok: true, b: target.b, sway: card.ref }; }
  const r = evolveBuilding(world, p, target.b, true);
  if (!r.ok) return r;
  (target.b.cards = target.b.cards || []).push(card); takeFromHand(p, card);
  return { ok: true, b: target.b };
}

/* What the next rank of a building asks for: { rank, cost, card } (card: the one of the hand that would raise it now, or null) ; null at rank 7. */
function nextRankCard(world, p, b) {
  const rank = b.rankNum + 1;
  if (rank > RANK_MAX) return null;
  return { rank: rank, cost: evolveCost(p, b.defId, rank), card: p.cards.hand.find(c => c.kind === 'rang' && c.rank === rank && c.ref === b.defId) || null };
}

/* Magnet: the valid spot closest to (x, y), within `reach` (world units), or null. Tries the point itself, then flush
 * against the edges of the zones and of the neighbouring cards. An edge that touches a neighbour draws from `pull.edge` further, and lining up with it from `pull.row` more:
 * without it, a card let go close to another one would keep the gap. `sx`/`sy` convert sim units to world units. */
const SNAP_PULL = { edge: 0.9, row: 0.7 };
function snapSpot(world, p, type, x, y, facing, reach, sx, sy, self) {   // self: a building being moved
  const zones = buildZonesFor(p.side, type, world), xs = [x], ys = [y], near = [], span = buildingSpan(facing), e = 0.01;
  for (const z of zones) { xs.push(clamp(x, z.x0, z.x1)); ys.push(clamp(y, z.y0, z.y1)); }
  for (const b of world.buildings) {
    if (b.dead || b === self || b.side !== p.side) continue;
    const k = (span + buildingSpan(b.facing)) / 2, dx = BUILD_MIN_DX * k + e, dy = BUILD_MIN_DY * k + e;
    if (Math.abs(b.x - x) > dx * 2 || Math.abs(b.y - y) > dy * 2) continue;
    xs.push(b.x - dx, b.x, b.x + dx); ys.push(b.y - dy, b.y, b.y + dy); near.push({ x: b.x, y: b.y, dx: dx, dy: dy });
  }
  const pull = (cx, cy) => near.reduce((best, n) => {
    const ax = Math.abs(cx - n.x), ay = Math.abs(cy - n.y), side = Math.abs(ax - n.dx) < 1e-6 && ay < n.dy, foot = Math.abs(ay - n.dy) < 1e-6 && ax < n.dx;
    return Math.max(best, side || foot ? SNAP_PULL.edge + ((side ? ay : ax) < 1e-6 ? SNAP_PULL.row : 0) : 0);
  }, 0);
  let best = null, bestD = Infinity;
  for (const cx of xs) for (const cy of ys) {
    const d = SimMath.hypot((cx - x) * sx, (cy - y) * sy), score = d - pull(cx, cy);
    if (d <= reach && score < bestD && canPlaceBuilding(world, p, type, cx, cy, facing, self).ok) { best = { x: cx, y: cy }; bestD = score; }
  }
  return best;
}
