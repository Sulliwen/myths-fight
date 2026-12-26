/* =====================================================================
 * Myths Fight — cards.js
 * Cards during a match (docs/18): deck, two draw piles, hand, discard, and what playing a card does.
 * Deterministic simulation only: no drawing, no input. The 3D interface lives in js3d/cards3d.js.
 *
 * A player only has cards when `p.cards` exists (makeWorld with opts.cards). Without it, every rule of
 * sim.js is unchanged. Every card of the deck is always in exactly one place: a pile, a discard, the
 * hand, under a building (`b.cards`, or `b.artefact`) or at the Sanctuary (`p.cards.installed`).
 *
 * card = { uid, kind, ref, rank } ; ref = building id (js/data.js BUILDING_DEFS), a dwelling or a tower, power index for a 'pouvoir', or key of ARTEFACTS ; rank for a 'rang'.
 * ===================================================================== */

/* pile: where the card is drawn from; target: what it is played on. One card per lineage AND per rank (docs/18), towers included:
 * 'lignee' and 'tour' are the rank 1 cards, they build the dwelling or the tower; 'rang' raises one of them to `card.rank` (2 to 7). */
const CARD_KINDS = {
  lignee:   { pile: 'terre', target: 'sol' },
  tour:     { pile: 'terre', target: 'sol' },
  rang:     { pile: 'ciel',  target: 'batiment' },
  pouvoir:  { pile: 'ciel',  target: 'sanctuaire' },
  artefact: { pile: 'ciel',  target: 'batiment' },
};
const CARD_PILES = ['terre', 'ciel'];
/* The Earth holds the Mortal ranks (1 and 2), the Sky everything above, the powers and the artefacts. */
function cardPile(card) { return card.rank === 2 ? 'terre' : CARD_KINDS[card.kind].pile; }

function shuffleCards(list, rng) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
  return list;
}

/* Deals `lines` (a deck made by the player, js/decks.js), or else the ready-made deck of the player's faction. Own random stream, derived from the world seed: draws never shift the AI's rolls. */
function initCards(p, seed, lines) {
  const deck = lines || CARD_DECKS[p.faction];
  if (!deck) return false;
  const c = { deck: deck, rng: makeRNG(((seed || 1) ^ 0x5CA7D) >>> 0), piles: { terre: [], ciel: [] }, discard: { terre: [], ciel: [] }, hand: [], installed: [], placed: [], next: 'terre', drawT: CFG.cards.drawEvery, bought: 0 };
  let uid = 0;
  for (const line of deck) for (let i = 0; i < line.n; i++) c.piles[cardPile(line)].push({ uid: ++uid, kind: line.kind, ref: line.ref, rank: line.rank });
  for (const pile of CARD_PILES) shuffleCards(c.piles[pile], c.rng);
  p.cards = c;
  const S = CFG.cards.start;   // opening hand: a guaranteed number of lineages, different ones as long as the deck has some, then the top of each pile
  for (let i = 0; i < S.lignee; i++) {
    const homes = c.piles.terre.filter(card => card.kind === 'lignee'), card = homes.find(k => !c.hand.some(h => h.ref === k.ref)) || homes[0];
    if (card) { c.piles.terre.splice(c.piles.terre.indexOf(card), 1); c.hand.push(card); }
  }
  for (const pile of CARD_PILES) for (let i = 0; i < S[pile]; i++) drawCard(p, pile);
  return true;
}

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
  c.drawT = Math.max(0, c.drawT - dt);
  if (c.drawT > 0) return;
  const other = c.next === 'terre' ? 'ciel' : 'terre';
  if (drawCard(p, c.next) || drawCard(p, cardsLeft(p, c.next) ? c.next : other)) c.drawT = CFG.cards.drawEvery;
}
function discardCard(p, card) { p.cards.discard[cardPile(card)].push(card); }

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
function burnGain(card) { return Math.round(cardCost(null, card) * CFG.cards.burnRefund); }
function burnCard(p, uid) {
  const card = handCard(p, uid);
  if (!card) return { ok: false };
  const gold = burnGain(card);
  takeFromHand(p, card); discardCard(p, card); p.gold += gold;
  return { ok: true, gold: gold };
}

function cardCost(p, card) {
  const K = CARD_KINDS[card.kind];
  if (card.kind === 'artefact') return CFG.cards.artefactCost;
  if (K.target === 'sol') return BUILDING_DEFS[card.ref].cost;
  return K.target === 'batiment' ? demeureParams(card.ref, card.rank).cost : CFG.cards.powerCost;
}

/* Buildings that can receive this card. A rank: same lineage, or same tower, exactly one rank below. An artefact: a dwelling whose creature can carry it, without one yet, and whose lineage does not have this one. */
function cardTargets(world, p, card) {
  const K = CARD_KINDS[card.kind];
  if (K.target !== 'batiment') return [];
  if (card.kind === 'artefact') return world.buildings.filter(b => !b.dead && b.side === p.side && b.type === 'recruit' && !b.artefact && canCarry(card.ref, b.creatureId) && artefactsOf(world, p.side, b.creatureId).indexOf(card.ref) < 0);
  return world.buildings.filter(b => !b.dead && b.side === p.side && b.defId === card.ref && b.rankNum === card.rank - 1);
}

const hasRank = (card) => card.kind !== 'pouvoir' && card.kind !== 'artefact';
const isTowerCard = (card) => hasRank(card) && BUILDING_DEFS[card.ref].type === 'tower';
const NO_TOWER = { why: 'Aucune tour au bon rang' }, NO_DWELLING = { why: 'Aucune demeure de cette lignée au bon rang' }, NO_CARRIER = { why: 'Aucune demeure ne peut le porter' };
const noTarget = (card) => (card.kind === 'artefact' ? NO_CARRIER : isTowerCard(card) ? NO_TOWER : NO_DWELLING).why;

/* Why this card cannot be played anywhere right now, or null. */
function cardBlocked(world, p, card) {
  const K = CARD_KINDS[card.kind];
  if (K.target === 'sol') { const r = buildBlocked(world, p, card.ref); return r && r.why; }
  if (K.target === 'batiment') {
    if (!cardTargets(world, p, card).length) return noTarget(card);
    if (card.kind === 'rang' && !isTowerCard(card) && demeuresAtRank(world, p, card.rank) >= rankQuota(card.rank)) return 'Quota du rang visé atteint';
  }
  return p.gold < cardCost(p, card) ? "Pas assez d'or" : null;
}

/* A power or an artefact has served in this game: its card gains mastery at the end (js/decks.js). */
function laid(p, card) { p.tally.laid[card.kind + '.' + card.ref] = 1; }

/* Plays a card of the hand. target = { x, y, facing } (ground), { b } (building) or nothing (Sanctuary).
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
  if (K.target === 'batiment') {
    if (cardTargets(world, p, card).indexOf(target.b) < 0) return { ok: false, why: noTarget(card) };
    if (card.kind === 'artefact') { p.gold -= cardCost(p, card); target.b.artefact = card; laid(p, card); takeFromHand(p, card); return { ok: true, b: target.b }; }
    const r = evolveBuilding(world, p, target.b, true);
    if (!r.ok) return r;
    target.b.cards.push(card); takeFromHand(p, card);
    return { ok: true, b: target.b };
  }
  p.gold -= cardCost(p, card); p.unlocked[card.ref] = true; laid(p, card);
  p.powerCards[card.ref] = (p.powerCards[card.ref] || 0) + 1;   // the first one opens the power, the next ones make it cheaper and quicker (thrift, js/sim.js)
  p.cards.installed.push(card); takeFromHand(p, card);
  return { ok: true };
}

/* What the next rank of a building asks for: { rank, cost, card } (card: the one of the hand that would raise it now, or null) ; null at rank 7. */
function nextRankCard(world, p, b) {
  const rank = b.rankNum + 1;
  if (rank > RANK_MAX) return null;
  return { rank: rank, cost: demeureParams(b.defId, rank).cost, card: p.cards.hand.find(c => c.kind === 'rang' && c.rank === rank && c.ref === b.defId) || null };
}

/* Magnet: the valid spot closest to (x, y), within `reach` (world units), or null. Tries the point itself, then flush
 * against the edges of the zones and of the neighbouring buildings. `sx`/`sy` convert sim units to world units. */
function snapSpot(world, p, type, x, y, facing, reach, sx, sy) {
  const zones = buildZonesFor(p.side, type), xs = [x], ys = [y], span = buildingSpan(facing), e = 0.01;
  for (const z of zones) { xs.push(clamp(x, z.x0, z.x1)); ys.push(clamp(y, z.y0, z.y1)); }
  for (const b of world.buildings) {
    if (b.dead || b.side !== p.side) continue;
    const k = (span + buildingSpan(b.facing)) / 2, dx = BUILD_MIN_DX * k + e, dy = BUILD_MIN_DY * k + e;
    if (Math.abs(b.x - x) > dx * 2 || Math.abs(b.y - y) > dy * 2) continue;
    xs.push(b.x - dx, b.x + dx); ys.push(b.y - dy, b.y + dy);
  }
  let best = null, bestD = reach;
  for (const cx of xs) for (const cy of ys) {
    const d = SimMath.hypot((cx - x) * sx, (cy - y) * sy);
    if (d <= bestD && (!best || d < bestD) && canPlaceBuilding(world, p, type, cx, cy, facing).ok) { best = { x: cx, y: cy }; bestD = d; }
  }
  return best;
}
