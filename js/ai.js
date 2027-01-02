/* =====================================================================
 * Myths Fight — ai.js
 * IA scriptée (docs/06) : construit, évolue, lance son pouvoir divin.
 * Émet les mêmes actions qu'un joueur humain. Trois niveaux (Débutant /
 * Mortelle / Mythique) : le comportement est piloté par AI_LEVELS (data.js),
 * résolu via p.aiLevel. Tous les tirages passent par world.rng (déterministe).
 * Avec des cartes (docs/18), elle joue la main d'un vrai deck, aux mêmes prix et aux mêmes règles que le joueur.
 * ===================================================================== */

/* The dwellings of the faction in an order drawn once per game, the tower last: no faction owes its strength to the order of its lineages. */
function aiBuildOrder(world, p) {
  if (p.ai.order) return p.ai.order;
  const all = FACTIONS[p.faction].buildOrder, order = all.filter(id => BUILDING_DEFS[id].type === 'recruit');
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(world.rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return p.ai.order = order.concat(all.filter(id => BUILDING_DEFS[id].type === 'tower'));
}

function aiPickBuild(world, p) {
  // file de construction cyclique sur les bâtiments de SA faction
  const order = aiBuildOrder(world, p);
  const mine = world.buildings.filter(b => !b.dead && owns(p, b)), towers = mine.filter(b => b.type === 'tower').length;
  // Une tour par cycle de demeures.
  const towerMax = Math.max(1, Math.floor((mine.length - towers) / (order.length - 1)));
  for (let k = 0; k < order.length; k++) {
    const type = order[(p.ai.idx + k) % order.length];
    if (BUILDING_DEFS[type].type === 'tower' && towers >= towerMax) continue;
    if (!buildBlocked(world, p, type) && findFreeSpot(world, p, type)) {
      p.ai.idx = (p.ai.idx + k + 1) % order.length;
      return type;
    }
  }
  return null;
}

function aiTryEvolve(world, p, lvl) {
  // fait monter le bâtiment le plus avancé que le plafond du niveau d'IA et le trésor permettent ;
  // une tour reste toujours un rang derrière la meilleure demeure (l'IA investit d'abord dans son armée)
  const mine = world.buildings.filter(b => !b.dead && owns(p, b));
  const top = Math.max(0, ...mine.filter(b => b.type === 'recruit').map(b => b.rankNum));
  let best = null, bestRank = 0;
  for (const b of mine) {
    const r = b.rankNum;
    if (b.type === 'tower' && r + 1 >= top) continue;
    if (r >= lvl.evolve || r <= bestRank) continue;
    const c = canEvolve(world, p, b);
    if (c && c.ok && p.gold >= c.cost + 120) { best = b; bestRank = r; }
  }
  return best ? evolveBuilding(world, p, best).ok : false;
}

/* --- With cards (docs/18) --- */
/* Fights hand to hand. Shooters without fighters in front of them are swept away in the first minutes. */
function aiFrontline(id) { const role = BUILDING_DEFS[id].role; return role !== 'ranged' && role !== 'flyer'; }
/* The deck of an AI: lineages drawn at random for each game, copies set by her level (AI_LEVELS), powers she knows how to use, artefacts her first lineage can carry, boons and banes of her pantheon. */
function aiDeck(faction, level, rng) {
  const D = aiLevelDef(level).deck, homes = [], order = FACTIONS[faction].buildOrder, pool = order.filter(id => BUILDING_DEFS[id].type === 'recruit');
  const pick = (list) => list.splice(Math.floor(rng() * list.length), 1)[0];
  const main = pick(pool.filter(aiFrontline)); pool.splice(pool.indexOf(main), 1);   // her main lineage holds the line
  D.lines.forEach((copies, i) => homes.push(...rankCards(i ? pick(pool) : main, copies)));
  const P = FACTIONS[faction].powers, powers = P.map((d, i) => i).filter(i => powerRank(P[i]) === 1 && AI_BUYS.includes(P[i].behavior)), room = divineRoom(faction);
  const first = wonderRanks(faction, 0).slice(0, D.ranks || 0), rivals = first.length > 1 ? powers.filter(i => i && wonderRanks(faction, i).length > 1) : [];   // Khemet has two wonders, and a deck holds a single rank III: a draw says which one rises
  const star = rivals.length ? [0].concat(rivals)[Math.floor(rng() * (rivals.length + 1))] : 0, gods = (star ? first.slice(0, 1) : first).map((i) => ({ kind: 'pouvoir', ref: i, n: 1 })); if (star) powers.splice(powers.indexOf(star), 1);
  let next = star;   // her first wonder, as far as her level goes, then others
  for (let left = D.powers + (star ? first.length - 1 : 0); left > 0 && (next || powers.length) && gods.length < room;) for (const i of wonderRanks(faction, next || pick(powers)).slice(0, (next = 0, D.ranks))) if (left > 0 && gods.length < room && rankFits(faction, gods.map((g) => g.ref), i)) { left--; gods.push({ kind: 'pouvoir', ref: i, n: 1 }); }   // a wonder comes with its next ranks, each one a card
  const relics = Object.keys(ARTEFACTS).filter(id => canCarry(id, homes[0].ref)); for (let i = 0; i < (D.artefacts || 0) && relics.length; i++) gods.push({ kind: 'artefact', ref: pick(relics), n: 1 });
  const [copies, lv] = D.influence || [0]; for (const ref of influencesFor(faction)) for (let i = 0; i < copies; i++) {   // each takes the place of the most repeated rank 2 card: as many dwellings as before
    const most = homes.filter(l => l.rank === 2).reduce((a, b) => (b.n > a.n ? b : a)), same = gods.find(l => l.kind === 'influence' && l.ref === ref);
    most.n--; if (same) same.n++; else gods.push({ kind: 'influence', ref: ref, n: 1, lv: lv });
  }
  return homes.concat(rankCards(order.find(id => BUILDING_DEFS[id].type === 'tower'), D.tower, 'tour'), gods);
}
/* Points of an opponent (docs/17): `share` of those the player placed, on cards of the same ranks. Each card of the player is answered by one card of the opponent, towers by towers:
 * same rank or the nearest, not used yet, most copies first. What a card cannot take goes to the next one. */
function aiPoints(p, foe, share) {
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), key = (l) => l.ref + '.' + (l.rank || 1), of = (deck) => deck.filter(hasRank).map((l) => ({ key: key(l), rank: l.rank || 1, tower: isTowerCard(l), n: l.n + (l.s || []).reduce((a, b) => a + b, 0) }));
  const mine = of(p.cards.deck), theirs = of(foe.cards.deck).map((c) => Object.assign(c, { pts: sum(foe.statMax[c.key]) })).filter((c) => c.pts).sort((a, b) => a.rank - b.rank || b.pts - a.pts), full = STAT_POINTS.each * STAT_POINTS.ai.length;
  p.statMax = {}; let due = 0, given = 0;
  for (const c of theirs) {
    due += c.pts * share; let left = Math.round(due) - given; given += left;
    const far = (m) => (m.tower === c.tower ? 0 : 10) + Math.abs(m.rank - c.rank);
    for (const m of mine.slice().sort((a, b) => !!p.statMax[a.key] - !!p.statMax[b.key] || far(a) - far(b) || b.n - a.n || (a.key < b.key ? -1 : 1))) {
      if (!left) break;
      const o = p.statMax[m.key] || {}; let i = sum(o);
      for (; left && i < full; i++, left--) { const k = STAT_POINTS.ai[i % STAT_POINTS.ai.length]; o[k] = (o[k] || 0) + 1; }
      p.statMax[m.key] = o;
    }
  }
}
/* `decks`: how many she brings, as many as her opponent (docs/18 « Les sets de decks »). The first is the one she would have alone. */
function aiCards(p, seed, decks) {
  const rng = makeRNG(seed >>> 0); if (!initCards(p, seed, joinDecks(Array.from({ length: decks || 1 }, () => aiDeck(p.faction, p.aiLevel, rng))))) return false;
  aiFirstHand(p); return true;
}
/* Her opening hand holds at least one fighter, as long as her deck has one. */
function aiFirstHand(p) {
  const c = p.cards, front = (k) => k.kind === 'lignee' && aiFrontline(k.ref);
  if (!c.hand.some(front)) {   // opening hand of shooters only: one of them goes back for a fighter
    const i = c.hand.findIndex(k => k.kind === 'lignee'), j = c.piles.terre.findIndex(front);
    if (i >= 0 && j >= 0) [c.hand[i], c.piles.terre[j]] = [c.piles.terre[j], c.hand[i]];
  }
}

/* How far a card is from being playable: 0 now (gold aside), 1 or more = ranks still missing below it, Infinity = never. */
function aiCardGap(world, p, lvl, card, mine) {
  if (card.kind === 'artefact') return cardTargets(world, p, card).length ? 0 : 1;
  if (card.kind === 'influence') return aiSwayTarget(world, p, card) ? 0 : 1;
  if (card.kind !== 'rang') return 0;
  if (card.rank > lvl.evolve) return Infinity;
  const below = mine.filter(b => b.defId === card.ref && b.rankNum < card.rank).map(b => b.rankNum);
  return card.rank - 1 - (below.length ? Math.max(...below) : 0);
}
/* Overrun: more enemies in her half of the road than she has creatures there. */
function aiPressed(world, p) {
  const near = u => Math.abs(u.x - p.sanctuaire.x) < MAP_W / 2, foes = visibleFoes(world, p).filter(near).length;
  return foes > 1 && foes > alliesOf(world, p).filter(near).length;
}
const AI_DECK_LOW = 6;   // cards left to draw under which she passes to the next deck of her set
const AI_SWAY_REST = 60;   // s between the end of a boon or a bane and her next one
/* A boon or a bane goes to the dwelling, of rank 2 at least, whose creatures it changes the most: their worth, for as long as the effect lasts there. */
function aiSwayTarget(world, p, card) {
  const worth = (b) => CFG.bounty[b.rankNum] * priceOf(b.defId) / b.interval * swayTime(card, b);
  return cardTargets(world, p, card).filter(b => b.rankNum > 1 && !b.paused).reduce((best, b) => (!best || worth(b) > worth(best) ? b : best), null);
}
/* Where to lay a card: an artefact goes to the strongest lineage, the sum of the ranks of its dwellings. */
function aiCardTarget(world, p, card, homes) {
  if (card.kind === 'influence') return aiSwayTarget(world, p, card);
  const strength = (b) => homes.reduce((n, h) => n + (h.defId === b.defId ? h.rankNum : 0), 0), list = cardTargets(world, p, card);
  return card.kind === 'artefact' ? list.reduce((best, b) => (strength(b) > strength(best) ? b : best)) : list[0];
}
/* The divine draw: her first wonder, then one card at random. */
function aiDivine(world, p) {
  if (divineDraws(p) <= 0) return;
  const list = p.cards.piles.divin.filter((k) => !divineBlocked(p, k)); if (!list.length) return;
  layPower(world, p, (list.find((k) => k.ref === 0) || list[Math.floor(p.cards.rng() * list.length)]).uid);
}
/* Harmony of the spheres (docs/01): one fragment stays in her Sanctuary, the other goes to her building nearest the enemy, as long as it is in good health. */
function aiFragment(world, p) {
  const kept = (p.fragments || []).filter(f => !f.spent && !f.b), far = (b) => Math.abs(b.x - p.sanctuaire.x); if (kept.length < 2) return;
  const list = world.buildings.filter(b => carriesFragment(b, p) && b.hp > b.maxHp / 2).sort((a, b) => far(b) - far(a) || a.id - b.id);
  if (list.length > 1) layFragment(world, p, p.fragments.indexOf(kept[0]), list[0]);
}
/* One decision with cards: raise the most advanced building, build, or else pay for one more card. Cards that serve no purpose are burnt. */
function aiPlayCards(world, p, lvl) {
  if (p.cards.decks.length > 1 && deckLeft(p.cards.decks[p.cards.at]) < AI_DECK_LOW && nextDeck(p) >= 0 && deckLeft(p.cards.decks[nextDeck(p)]) >= AI_DECK_LOW) turnDeck(p);
  const c = p.cards, mine = world.buildings.filter(b => !b.dead && owns(p, b)), homes = mine.filter(b => b.type === 'recruit');
  const top = Math.max(0, ...homes.map(b => b.rankNum)), gap = new Map(c.hand.map(card => [card, aiCardGap(world, p, lvl, card, mine)]));
  // Next free draw: the Sky once more dwellings wait for a high rank than for the second one, or for a new neighbour.
  const room = (b) => b.rankNum < lvl.evolve, lacks = (b) => room(b) && !c.hand.some(k => k.kind === 'rang' && k.ref === b.defId && k.rank === b.rankNum + 1);
  const high = homes.filter(b => b.rankNum >= 2 && lacks(b)).length, low = homes.filter(b => b.rankNum === 1 && lacks(b)).length;
  chooseCardPile(p, lvl.evolve > 2 && high > low + (c.hand.some(k => k.kind === 'lignee') ? 0 : 1) ? 'ciel' : 'terre');
  const onlyGold = (card) => [null, "Pas assez d'or"].includes(cardBlocked(world, p, card));   // the ground does not stop it
  // Same order as without cards: ranks first, towers one rank behind the army, one tower for each round of dwellings. Overrun, a tower comes before anything else.
  const pressed = aiPressed(world, p), towers = mine.length - homes.length;
  // The discard brings a boon or a bane back again and again: one at a time, with a rest, or it would eat the gold of the ranks.
  const swayFree = !(p.ai.swayAt > world.t);
  const towerMax = Math.max(1, Math.floor(homes.length / aiLevelDef(p.aiLevel).deck.lines.length)), wanted = (card) => {   // 0: not now, whatever the gold
    if (gap.get(card) > 0 || !onlyGold(card)) return 0;
    if (card.kind === 'rang') return isTowerCard(card) && card.rank >= top ? 0 : 10 + card.rank;
    if (card.kind === 'artefact') return homes.length > 2 ? 11 : 0;   // after the ranks
    if (card.kind === 'influence') return swayFree && homes.length > 3 ? 1 : 0;
    if (isTowerCard(card) && pressed && towers < AI_TOWERS_PRESSED) return 20;
    return isTowerCard(card) ? (homes.length > 2 && towers < towerMax ? 1 : 0) : 2;
  };
  const front = homes.filter(b => aiFrontline(b.defId)).length, exposed = (card) => card.kind === 'lignee' && !aiFrontline(card.ref) && homes.length - front >= front ? 1 : 0;   // no more shooters than fighters, if the hand allows it
  const same = (card) => mine.filter(b => b.defId === card.ref).length;   // a new lineage first, then the cheapest: an army of one kind does not hold
  const spare = c.hand.some(k => k.kind === 'lignee' && wanted(k)) ? 120 : 0;   // a rank never takes the gold of the next dwelling
  if (pressed && towers < AI_TOWERS_PRESSED && c.hand.some(k => wanted(k) === 20 && p.gold < cardCost(p, k))) return false;   // a tower costs more than a dwelling: she saves for it
  for (const card of c.hand.filter(k => wanted(k)).sort((a, b) => wanted(b) - wanted(a) || exposed(a) - exposed(b) || same(a) - same(b) || cardCost(p, a) - cardCost(p, b) || a.uid - b.uid)) {
    if (card.kind === 'artefact' && p.gold < cardCost(p, card)) return false;   // she saves for it, otherwise a cheaper card always comes first
    if (cardBlocked(world, p, card) || (card.kind === 'rang' && p.gold < cardCost(p, card) + spare)) continue;
    if (card.kind === 'influence' && c.hand.some(k => k !== card && k.kind !== 'influence' && wanted(k) > 1)) continue;   // only with gold that nothing else waits for
    const K = CARD_KINDS[card.kind].target, at = K === 'sol' ? findFreeSpot(world, p, card.ref) : { b: aiCardTarget(world, p, card, homes) };
    if (at && playCard(world, p, card.uid, at).ok) { if (card.kind === 'influence') p.ai.swayAt = world.t + swayTime(card, at.b) + AI_SWAY_REST; return true; }
  }
  const saving = c.hand.some(k => wanted(k) && k.kind !== 'influence');   // a card only waits for its gold
  // A full hand stops the free draw: burn the card that is the furthest from being useful. One that will never serve goes at once.
  const worst = c.hand.filter(k => gap.get(k) > 0 || (!saving && !wanted(k))).sort((a, b) => gap.get(b) - gap.get(a) || a.uid - b.uid)[0];
  if (worst && (gap.get(worst) === Infinity || c.hand.length >= CFG.cards.handMax)) burnCard(p, worst.uid);
  if (!saving && p.gold >= cardBuyCost(p) + AI_CARD_RESERVE) return buyCard(p, c.next).ok;
  return false;
}

/* Enemy creatures the AI may know about: the fog of war applies to it too. */
function visibleFoes(world, p) { return foesOf(world, p.side).filter(u => seenBy(world, p.side, u)); }

/* Thor's three spells: the strongest one open and recharged, and she waits for its Favour. Thrown just behind the bulk of the attackers and
 * called back when enough of them stand on its way home ; or dropped on the thickest crowd. */
function aiHammer(world, p, lvl) {
  const home = p.sanctuaire.x, h = hammerOut(world, p.side), foes = visibleFoes(world, p);
  if (h) {
    if (h.kind === 'mjolnir' && h.phase === 'stuck' && !h.recall && foes.filter(u => Math.abs(u.x - home) < Math.abs(h.x - home)).length >= lvl.castMin) recallHammer(world, p);
    return;
  }
  if (p.ai.castT > 0) return;
  const idx = ['mjolnir', 'thorchain', 'thorfall'].map(k => powerIdx(p, k)).find(i => powerUnlocked(p, i) && p.powerCd[i] <= 0);
  if (idx == null) return;
  const near = foes.filter(u => Math.abs(u.x - home) < MAP_W - 240);
  if (near.length < lvl.castMin) { p.ai.castT = lvl.castWait; return; }
  if (powerDef(p, idx).behavior === 'mjolnir') {
    const far = near.map(u => Math.abs(u.x - home)).sort((a, b) => a - b), dist = far[Math.floor(far.length * 0.75)] + 30, x = home + (p.side === 'left' ? dist : -dist), aim = hammerAim(p, x);
    if (!aim.ok || (aim.short && p.faveur < faveurMax(p) - 1)) return;   // waits for enough Favour to reach them
    castDivine(world, p, idx, x, LANE_Y);
  } else {
    if (p.faveur < divineCost(p, idx)) return;
    const crowd = u => near.filter(o => groundDist(o, u.x, u.y) <= powerDef(p, idx).radius).length;
    let best = null, n = 0; for (const u of near) { const c = crowd(u); if (c > n) { n = c; best = u; } }
    if (n < Math.min(3, lvl.castMin)) { p.ai.castT = lvl.castWait; return; }
    castDivine(world, p, idx, best.x, best.y);
  }
  p.ai.castT = lvl.castPad;
}

/* Indra's vajra: on the sturdiest enemy already fighting ours, as long as enough others stand around him. */
function aiVajra(world, p, lvl) {
  if (p.ai.castT > 0 || p.powerCd[0] > 0 || p.faveur < divineCost(p, 0) || activePower(world, p.side, 'vajra', p.seat)) return;
  const R = powerDef(p, 0).radius, foes = visibleFoes(world, p), ours = world.units.filter(u => !u.dead && u.side === p.side);
  const near = (list, u, r) => list.filter(o => SimMath.hypot(o.x - u.x, o.y - u.y) <= r).length;
  const best = foes.filter(u => near(foes, u, R) >= lvl.castMin && near(ours, u, 40) > 0).sort((a, b) => b.hp - a.hp || a.id - b.id)[0];
  if (!best) { p.ai.castT = lvl.castWait; return; }
  castDivine(world, p, 0, best.x, best.y);
  p.ai.castT = lvl.castPad;
}

/* Zeus: the strongest of his spells open and recharged (she waits for its Favour), on the thickest crowd. */
function aiZeus(world, p, lvl) {
  if (p.ai.castT > 0) return;
  const idx = ['tempete', 'orage', 'foudre'].map(k => powerIdx(p, k)).find(i => powerUnlocked(p, i) && p.powerCd[i] <= 0 && divineCost(p, i) <= faveurMax(p));
  if (idx == null || p.faveur < divineCost(p, idx)) return;
  const foes = visibleFoes(world, p), R = powerDef(p, idx).radius, crowd = u => foes.filter(o => SimMath.hypot(o.x - u.x, o.y - u.y) <= R).length;
  let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (n < Math.min(3, lvl.castMin)) { p.ai.castT = lvl.castWait; return; }
  castDivine(world, p, idx, best.x, best.y);
  p.ai.castT = lvl.castPad;
}

/* Shiva's tandava: danced in the thickest crowd ; the level of the AI sets its chances of keeping each beat. */
function aiDance(world, p, lvl) {
  const idx = powerIdx(p, 'tandava'); if (idx < 0) return;
  const o = activePower(world, p.side, 'tandava', p.seat);
  if (o) {
    if (o.held || o.next == null || o.next > 0 || o.rolled) return;   // held: the challenge of Shiva
    o.rolled = true; if (world.rng() < lvl.rhythm) beatDrum(world, p);   // a missed roll: she lets the beat go by
    return;
  }
  if (!aiReady(world, p, idx)) return;
  const foes = visibleFoes(world, p), crowd = u => foes.filter(o => Math.abs(o.x - u.x) <= CFG.tandava.radii[2]).length;
  let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (n < lvl.castMin) return;
  castDivine(world, p, idx, best.x, LANE_Y);
  p.ai.castT = lvl.castPad;
}

/* The powers sold for gold that she knows how to use. Once a dwelling reaches AI_POWER_FROM she puts a share of her income aside (p.ai.purse, which
 * building and evolving never touch) for one of them, drawn at random so that games differ. */
const AI_BUYS = ['tsunami', 'elus', 'gleipnir', 'discorde', 'osiris_ward', 'pesee', 'crue', 'sekhmet', 'tandava', 'agni', 'vishnou', 'durga', 'brahma'];
function aiSave(world, p, dt) {
  if (p.cards || p.ai.bought >= AI_POWER_MAX) return;
  if (p.ai.wish == null) {
    const list = FACTIONS[p.faction].powers.map((d, i) => i).filter(i => !p.unlocked[i] && AI_BUYS.includes(powerDef(p, i).behavior));
    if (!list.length || !world.buildings.some(b => !b.dead && owns(p, b) && b.type === 'recruit' && b.rankNum >= AI_POWER_FROM)) return;
    p.ai.wish = list[Math.floor(world.rng() * list.length)]; p.ai.purse = 0;
  }
  p.ai.purse = Math.min(p.gold, p.ai.purse + p.income * AI_POWER_SHARE * dt / CFG.incomeTick);
  if (p.ai.purse >= powerDef(p, p.ai.wish).unlock && unlockPower(world, p, p.ai.wish).ok) { p.ai.wish = null; p.ai.purse = 0; p.ai.bought = (p.ai.bought || 0) + 1; }
}
/* The Sanctuary (docs/04): the cheapest improvement first, a level of a power she has or one of the two tracks, as soon as she can spare the price. */
function aiDeepen(world, p, strict) {   // strict: only what the next rank of a wonder is waiting for
  const awaited = i => (p.cards ? p.cards.piles.divin.some(k => wonderOf(p.faction, k.ref) === wonderOf(p.faction, i) && wonderHeld(p, k.ref)) : 0) ? 1 : 0;   // the next rank of this wonder waits for it
  const list = FACTIONS[p.faction].powers.map((d, i) => i).filter(i => p.unlocked[i] && !powerUpMaxed(p, i)).map(i => ({ cost: powerUpCost(p, i), first: awaited(i), buy: () => upgradePower(world, p, i) }));
  if (p.unlocked.some(Boolean)) for (const track of ['faveur', 'cooldown', 'regen']) if (!divineUpMaxed(p, track)) list.push({ cost: divineUpCost(p, track), buy: () => upgradeDivine(world, p, track) });
  const best = list.filter(c => !strict || c.first).sort((a, b) => (b.first || 0) - (a.first || 0) || a.cost - b.cost)[0];
  if (best && p.gold >= best.cost + AI_CARD_RESERVE) best.buy();
}
/* The forge of the gods (docs/02): her highest dwellings first, life and attack in turn, then the rest ; only with gold nothing else asks for. */
function aiForge(world, p) {
  if (!forgeOpen(world) || knellPhase(world) > 2) return;
  const homes = world.buildings.filter(b => !b.dead && b.type === 'recruit' && owns(p, b)).sort((a, b) => b.rankNum - a.rankNum || a.id - b.id).slice(0, 4);
  for (let n = 0; n < AI_FORGE.each; n++) {
    let best = null; for (const b of homes) for (const s of CFG.forge.stats) { const c = forgeOffer(world, p, b, s); if (c && c.ok && (!best || c.cost / b.rankNum < best.cost / best.b.rankNum)) best = { b: b, s: s, cost: c.cost }; }
    if (!best || p.gold < best.cost + AI_FORGE.keep) return;
    forgeStat(world, p, best.b, best.s);
  }
}
/* Repairs (docs/04): one building at a time, the dearest first, her Sanctuary when nothing else is badly hurt. Never her last gold, and nothing that was just hit. */
function aiRepair(world, p) {
  const R = AI_REPAIR, mine = world.buildings.concat([p.sanctuaire]).filter(e => canRepair(world, p, e) && !repairHeld(world, e)), busy = mine.filter(e => e.mending);
  if (busy.length) { if (p.gold < R.stop) setRepair(world, p, busy, false); return; }
  if (p.gold < R.start) return;
  const hurt = mine.filter(e => e.hp < e.maxHp * (e.kind ? R.temple : R.from)).sort((a, b) => (a.kind ? 1 : 0) - (b.kind ? 1 : 0) || b.invested - a.invested || a.id - b.id);
  if (hurt.length) setRepair(world, p, hurt.slice(0, 1), true);
}
/* Is this power open and affordable now? */
function aiReady(world, p, idx) {
  return idx >= 0 && powerUnlocked(p, idx) && p.ai.castT <= 0 && p.powerCd[idx] <= 0 && p.faveur >= divineCost(p, idx);
}
function aiCast(world, p, idx, lvl, x, y) { const r = castDivine(world, p, idx, x, y); if (r.ok) p.ai.castT = lvl.castPad; return r.ok; }
const byWorth = (a, b) => (b.rankNum || 1) - (a.rankNum || 1) || b.hp - a.hp || a.id - b.id;   // strongest first, the same at each run

/* Apple of discord: in the hands of the strongest enemy surrounded by enough others. */
function aiApple(world, p, lvl) {
  const idx = powerIdx(p, 'discorde'); if (!aiReady(world, p, idx)) return;
  const R = powerDef(p, idx).radius, foes = visibleFoes(world, p), best = foes.filter(u => foes.filter(o => o !== u && groundDist(o, u.x, u.y) <= R).length >= lvl.castMin).sort(byWorth)[0];
  if (best) aiCast(world, p, idx, lvl, best.x, best.y);
}
/* Gleipnir: around the thickest crowd ; the ribbon tightens by itself. Odin's chosen: opened in a large fight, sent back when the hall is full or at the end. */
function aiRibbon(world, p, lvl) {
  const idx = powerIdx(p, 'gleipnir'); if (!aiReady(world, p, idx)) return;
  const R = powerDef(p, idx).radius, foes = visibleFoes(world, p), crowd = u => foes.filter(o => groundDist(o, u.x, u.y) <= R).length;
  let best = null, n = lvl.castMin - 1; for (const u of foes) if (u.faceTgt) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (best) aiCast(world, p, idx, lvl, best.x, best.y);
}
function aiValhalla(world, p, lvl) {
  const idx = powerIdx(p, 'elus'), o = idx >= 0 && activePower(world, p.side, 'elus', p.seat);
  if (o) { if (o.phase === 'open' && o.souls >= o.cap) castDivine(world, p, idx, 0, 0); return; }
  if (aiReady(world, p, idx) && alliesOf(world, p).filter(u => u.faceTgt).length >= lvl.castMin + 2) aiCast(world, p, idx, lvl, 0, 0);
}
/* Poseidon's wave: when enough enemies have crossed the middle of the road, or the shorter way it covers at her level, it carries them all back. */
function aiWave(world, p, lvl) {
  const idx = powerIdx(p, 'tsunami'); if (!aiReady(world, p, idx)) return;
  const far = Math.min(MAP_W / 2, waveReach(divinePowerLvl(p, idx)) * Math.abs(world.players[opposite(p.side)].sanctuaire.x - p.sanctuaire.x));
  if (visibleFoes(world, p).filter(u => Math.abs(u.x - p.sanctuaire.x) < far).length >= lvl.castMin + 2) aiCast(world, p, idx, lvl, 0, 0);
}
/* Vishnu's strides: on the front, each step against the last ; then her waves are called beside most of her army. */
function aiStrides(world, p, lvl) {
  const idx = powerIdx(p, 'vishnou'), o = idx >= 0 && activePower(world, p.side, 'vishnou', p.seat), home = p.sanctuaire.x, dir = p.side === 'left' ? 1 : -1;
  if (o) {
    if (o.phase === 'hold') {   // her waves arrive beside most of her army
      const own = alliesOf(world, p).map(u => u.x).sort((a, b) => a - b), at = stepAt(o, own.length ? own[own.length >> 1] : home); if (at && (o.gate == null || at !== gateStep(o))) castDivine(world, p, idx, at.x, LANE_Y);
      return;
    }
    if (o.steps[o.steps.length - 1].fall <= 0) { const n = o.steps.length, s = o.steps[n - 1]; castDivine(world, p, idx, s.x + dir * (s.r + CFG.vishnou.radii[n]), LANE_Y); }
    return;
  }
  if (!aiReady(world, p, idx)) return;
  const front = visibleFoes(world, p).filter(u => u.faceTgt).sort((a, b) => Math.abs(a.x - home) - Math.abs(b.x - home) || a.id - b.id);
  if (front.length >= lvl.castMin) aiCast(world, p, idx, lvl, front[0].x + dir * CFG.vishnou.radii[0] / 2, LANE_Y);
}
/* Agni's pyre: under the thickest crowd held in the fight, where creatures will die and feed it. In his own challenge the god lights it himself (js/trials.js). */
function aiPyre(world, p, lvl) {
  const idx = powerIdx(p, 'agni'); if (world.trial || !aiReady(world, p, idx) || activePower(world, p.side, 'agni', p.seat)) return;
  const R = powerDef(p, idx).radius, held = visibleFoes(world, p).filter(u => u.faceTgt), crowd = u => held.filter(o => groundDist(o, u.x, LANE_Y) <= R).length;
  let best = null, n = Math.min(3, lvl.castMin) - 1; for (const u of held) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (best) aiCast(world, p, idx, lvl, best.x, LANE_Y);
}
/* Durga and Brahma: on her strongest creature in the fight ; for Durga, only with enough allies to melt into it, and several enemies within reach of all these weapons. */
function aiChampion(world, p, lvl) {
  const arms = powerIdx(p, 'durga'), boon = powerIdx(p, 'brahma'), canArm = aiReady(world, p, arms), canBless = aiReady(world, p, boon);
  const grace = ['brahma_rod', 'brahma_field'].map(k => powerIdx(p, k)).find(i => aiReady(world, p, i));
  if (grace != null) {   // on the thickest crowd of creatures in the fight
    const R = powerDef(p, grace).radius, all = alliesOf(world, p), held = all.filter(u => u.faceTgt), crowd = u => held.filter(o => groundDist(o, u.x, u.y) <= R).length;
    let best = null, n = Math.max(3, lvl.castMin) - 1; for (const u of held) { const c = crowd(u); if (c > n) { n = c; best = u; } }
    if (best) { aiCast(world, p, grace, lvl, best.x, best.y); return; }
  }
  if (!canArm && !canBless) return;
  const best = alliesOf(world, p).filter(u => u.faceTgt).sort(byWorth)[0]; if (!best || (best.rankNum || 1) < 3) return;
  if (canBless && best.hp < best.maxHp * 0.6) { aiCast(world, p, boon, lvl, best.x, best.y); return; }
  if (canArm && mergersFor(world, p, best, arms).length >= Math.min(lvl.castMin, atLevel(CFG.durga.allies, divinePowerLvl(p, arms))) && visibleFoes(world, p).filter(u => groundDist(u, best.x, best.y) <= 70).length >= 3) aiCast(world, p, arms, lvl, best.x, best.y);
}

/* Khemet lights and holds. Ra burns whatever comes near the Pyramid (his Favour is only spent while he fires). Further away, with the powers she has bought: the scales on
 * the thickest crowd, the flood under wounded creatures, or the fury of Sekhmet in a large fight ; a second one only with Favour to spare (AI_KHEMET_SPARE), and Ra comes first. */
const AI_KHEMET_EMPTY = 15;   // seconds without an enemy after which she takes her scales back, to lay them elsewhere
const AI_KHEMET_SPARE = 0.7;   // share of her reserve from which she holds one power more
/* The flood and the shield cost more every second (wear, js/sim.js). She puts them out below `low` of her reserve, or after `worn` seconds, and lights them again once the cost is back to `rest` seconds. */
const AI_KHEMET_TIRED = { low: 0.15, worn: 20, rest: 5 };
function aiKhemet(world, p, lvl) {
  if (world.trial) return;   // a god lights his own power (js/trials.js)
  if (aiZenith(world, p, lvl)) return;
  const sun = raIdx(p), home = raCenter(p.side, p), foes = visibleFoes(world, p), max = faveurMax(p); aiPerch(world, p, foes); const near = foes.some(u => SimMath.hypot(u.x - home.x, u.y - home.y) <= raRange(p));
  const osi = powerIdx(p, 'osiris_ward'), fighting = world.units.filter(u => !u.dead && u.side === p.side && u.faceTgt).length;
  if (near && powerUnlocked(p, sun) && !p.toggles[sun] && p.faveur >= max * 0.4) toggleDivine(world, p, sun);
  const spare = p.faveur >= max * AI_KHEMET_SPARE, ra = near && !spare;   // Ra needs all of it
  const pes = scalesIdx(p), wide = pes >= 0 && !powerDef(p, pes).targeted, crue = powerIdx(p, 'crue'), sek = powerIdx(p, 'sekhmet');
  const S = scalesOf(world, p), idle = !!S && scalesIdle(world, p);   // idle: laid and waiting, at no cost
  if (p.toggles[pes] && (idle ? !wide && S.empty > AI_KHEMET_EMPTY && foes.length >= lvl.castMin : ra)) toggleDivine(world, p, pes);
  const hurt = world.units.filter(u => !u.dead && u.side === p.side && u.hp < u.maxHp * 0.7).length;
  const T = AI_KHEMET_TIRED, tired = i => p.faveur < max * T.low || wornOf(p, i) > T.worn, rested = i => powerUnlocked(p, i) && !p.toggles[i] && wornOf(p, i) <= T.rest;
  if (p.toggles[crue] && (ra || !hurt || tired(crue))) toggleDivine(world, p, crue);
  if (p.toggles[osi] && (ra || !fighting || tired(osi))) toggleDivine(world, p, osi);
  if (p.toggles[sek] && (ra || !fighting || p.faveur < max * 0.25)) toggleDivine(world, p, sek);   // put out in time
  const lit = [pes, crue, sek, osi].filter(i => p.toggles[i] && !(i === pes && idle)).length;
  if (p.ai.castT > 0 || p.faveur < max * 0.6 || ((near || lit) && !spare) || lit > 1) return;
  p.ai.castT = lvl.castWait;
  if (wide && powerUnlocked(p, pes) && !p.toggles[pes] && p.powerCd[pes] <= 0) { if (foes.filter(u => u.faceTgt).length >= lvl.castMin) { toggleDivine(world, p, pes); return; } }   // ranks II and III: the whole road, lit for good
  else if (powerUnlocked(p, pes) && !p.toggles[pes] && p.powerCd[pes] <= 0) {
    const R = powerDef(p, pes).radius, crowd = u => foes.filter(o => groundDist(o, u.x, LANE_Y) <= R).length;
    let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
    if (n >= lvl.castMin) { toggleDivine(world, p, pes, best.x, LANE_Y); return; }
  }
  if (rested(crue) && hurt >= lvl.castMin) { toggleDivine(world, p, crue); return; }
  if (rested(osi) && osirisAlliesAt(divinePowerLvl(p, osi)) && fighting >= lvl.castMin) { toggleDivine(world, p, osi); return; }   // from its second level the shield also covers her creatures
  if (powerUnlocked(p, sek) && !p.toggles[sek] && !p.fury && fighting >= lvl.castMin) { toggleDivine(world, p, sek); return; }
  if (rested(crue) && hurt >= 2) toggleDivine(world, p, crue);   // nothing better to do with this Favour
}

/* Rank II of Ra: the capstone goes where its beam finds the most enemies, one of her towers or the pyramid. It stays while it has someone to burn. */
function aiPerch(world, p, foes) {
  if (!powerUnlocked(p, powerIdx(p, 'ra_perch')) || (p.perch && p.perch.fly)) return;
  const R = raRange(p), seen = c => foes.filter(u => SimMath.hypot(u.x - c.x, u.y - c.y) <= R).length; if (seen(raCenter(p.side, p))) return;
  let best = null, n = 0; for (const b of [null].concat(world.buildings.filter(e => !e.dead && e.type === 'tower' && owns(p, e)))) { const c = seen(b || raHome(p)); if (c > n) { n = c; best = b; } }
  if (n) movePerch(world, p, best);
}
/* Rank III: with a full reserve only, on a crowd it can reach before the Favour is gone ; then it follows the nearest enemies, and comes back when nobody is left. True while it holds all of her Favour. */
const AI_ZENITH = { from: 0.9, first: 420, far: 260, think: 1 };
function aiZenith(world, p, lvl) {
  const i = powerIdx(p, 'ra_zenith'), o = activePower(world, p.side, 'ra_zenith', p.seat); if (i < 0 || (!o && !powerUnlocked(p, i))) return false;
  const foes = visibleFoes(world, p), R = powerDef(p, i).radius, crowd = u => foes.filter(e => groundDist(e, u.x, u.y) <= R).length;
  if (o) {
    if (o.phase !== 'burn' || world.t < (p.ai.sunT || 0)) return true; p.ai.sunT = world.t + AI_ZENITH.think;
    const near = nearestTo(foes, o.x, o.y, AI_ZENITH.far); if (near) moveSun(world, p, near.x, near.y); else lowerSun(world, p);
    return true;
  }
  if (!aiReady(world, p, i) || p.faveur < faveurMax(p) * AI_ZENITH.from) return false;
  const from = p.perch || raHome(p); let best = null, n = lvl.castMin - 1;
  for (const u of foes) if (groundDist(u, from.x, from.y) <= AI_ZENITH.first) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  return !!best && aiCast(world, p, i, lvl, best.x, best.y);
}

/* What the AI does with the first powers of each faction, by behavior of the very first one. */
const AI_MAIN_POWERS = { thorfall: aiHammer, vajra: aiVajra, ra_burn: aiKhemet, foudre: aiZeus };

/* Groups (docs/06 « Vagues »): her dwellings hold their creatures back, then let them all go together, as a player would with the group setting of each dwelling (order `muster`: 0 empties the reserve).
 * The slowest or the furthest leave first, so that the wave meets the enemy whole. An enemy close to her buildings: everybody out, at once. Under the knell of the gods, nobody waits any more. */
function aiWaves(world, p, lvl, dt) {
  const G = lvl.waves; if (!G || (p.ai.waveT = (p.ai.waveT || 0) - dt) > 0) return;
  p.ai.waveT = G.think;
  const far = (o) => Math.abs(o.x - p.sanctuaire.x), mine = world.buildings.filter(b => !b.dead && owns(p, b)), all = mine.filter(b => b.type === 'recruit');
  const homes = all.filter(b => b.road == null || b.road === world.road), hold = CFG.muster.maxSize, foes = visibleFoes(world, p);
  for (const b of all) if (!homes.includes(b)) b.musterSize = 0;   // sent to help an ally (js/war.js): no time to lose
  const edge = Math.max(0, ...mine.map(far)) + G.guard;
  if (knellPhase(world) || foes.some(u => far(u) < edge)) { p.ai.wave = null; for (const b of homes) b.musterSize = 0; return; }
  const ready = homes.filter(b => b.reserve > 0), waiting = ready.reduce((n, b) => n + b.reserve, 0);
  if (!p.ai.wave && waiting && (waiting >= homes.filter(b => !b.paused).length * G.per || ready.some(b => b.reserve >= hold - 1))) {   // hold - 1: a full dwelling would leave alone
    const meet = Math.max(edge, Math.min(MAP_W * 0.6, ...foes.map(far))), walk = (b) => Math.max(0, meet - far(b)) / recruitStats(world, b).speed, last = Math.max(...ready.map(walk));
    p.ai.wave = {}; for (const b of ready) p.ai.wave[b.id] = world.t + Math.min(G.stagger, last - walk(b));   // when each dwelling opens its doors
  }
  const W = p.ai.wave || {}; let left = 0;
  for (const b of homes) {
    const out = W[b.id] != null && b.reserve > 0; if (out) left++;
    b.musterSize = out && world.t >= W[b.id] ? 0 : hold;
  }
  if (!left) p.ai.wave = null;
}

function updateAI(p, world, dt) {
  if (world.state !== 'playing') return;
  const lvl = aiLevelDef(p.aiLevel);
  if (p.trees) aiSkills(world, p);   // docs/24

  aiWaves(world, p, lvl, dt);
  // Décisions de construction / évolution.
  // Cadence inversement proportionnelle à la difficulté (Mythique = 100 % ; 50 % → ×2 ; 25 % → ×4).
  if (lvl.cast) aiSave(world, p, dt);
  if (p.cards && lvl.cast) aiDivine(world, p);
  p.ai.buildT -= dt;
  if (p.ai.buildT <= 0) {
    const aside = p.ai.wish == null ? 0 : p.ai.purse; p.gold -= aside;
    const pace = (p.cards && lvl.cardPace) || lvl.difficulty;
    p.ai.buildT = rr(world.rng, AI_BUILD_BASE[0] / pace, AI_BUILD_BASE[1] / pace);
    if (p.cards) aiPlayCards(world, p, lvl);
    else if (!aiTryEvolve(world, p, lvl)) {
      const type = aiPickBuild(world, p);
      if (type) buyBuilding(world, p, type);
    }
    if (lvl.repairs) aiRepair(world, p);
    if (lvl.cast || lvl.sanctuary) aiDeepen(world, p, !lvl.sanctuary); if (lvl.sanctuary) aiForge(world, p);
    if (lvl.cast) aiFragment(world, p);   // a beginner leaves both in the Sanctuary
    p.gold += aside;
  }

  // Pouvoir divin (principal, index 0) sur un amas d'unités ennemies près de notre camp.
  // Les niveaux faibles peuvent ne jamais lancer de pouvoir (lvl.cast = false → Débutant).
  if (!lvl.cast) return;
  p.ai.castT -= dt;
  aiDance(world, p, lvl); aiWave(world, p, lvl); aiApple(world, p, lvl); aiRibbon(world, p, lvl); aiValhalla(world, p, lvl); aiStrides(world, p, lvl); aiPyre(world, p, lvl); aiChampion(world, p, lvl);
  AI_MAIN_POWERS[powerDef(p, 0).behavior](world, p, lvl);
}
