/* =====================================================================
 * Myths Fight — ai.js
 * IA scriptée (docs/06) : construit, évolue, lance son pouvoir divin.
 * Émet les mêmes actions qu'un joueur humain. Trois niveaux (Débutant /
 * Mortelle / Mythique) : le comportement est piloté par AI_LEVELS (data.js),
 * résolu via p.aiLevel. Tous les tirages passent par world.rng (déterministe).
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
  const mine = world.buildings.filter(b => !b.dead && b.side === p.side), towers = mine.filter(b => b.type === 'tower').length;
  // Quota du rang 1 plein : seules les tours restent constructibles. On garde une tour par cycle de demeures.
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
  // fait monter le bâtiment le plus avancé que le plafond du niveau d'IA, les quotas et le trésor permettent ;
  // une tour reste toujours un rang derrière la meilleure demeure (l'IA investit d'abord dans son armée)
  const mine = world.buildings.filter(b => !b.dead && b.side === p.side);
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
  if (p.ai.castT > 0 || p.powerCd[0] > 0 || p.faveur < divineCost(p, 0) || activePower(world, p.side, 'vajra')) return;
  const R = powerDef(p, 0).radius, foes = visibleFoes(world, p), ours = world.units.filter(u => !u.dead && u.side === p.side);
  const near = (list, u, r) => list.filter(o => Math.hypot(o.x - u.x, o.y - u.y) <= r).length;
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
  const foes = visibleFoes(world, p), R = powerDef(p, idx).radius, crowd = u => foes.filter(o => Math.hypot(o.x - u.x, o.y - u.y) <= R).length;
  let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (n < Math.min(3, lvl.castMin)) { p.ai.castT = lvl.castWait; return; }
  castDivine(world, p, idx, best.x, best.y);
  p.ai.castT = lvl.castPad;
}

/* Shiva's tandava: bought once rich, danced in the thickest crowd ; the level of the AI sets its chances of keeping each beat. */
function aiDance(world, p, lvl) {
  const idx = powerIdx(p, 'tandava'); if (idx < 0) return;
  const o = activePower(world, p.side, 'tandava');
  if (o) {
    if (o.next == null || o.next > 0 || o.rolled) return;
    o.rolled = true; if (world.rng() < lvl.rhythm) beatDrum(world, p);   // a missed roll: she lets the beat go by
    return;
  }
  const d = powerDef(p, idx);
  if (!powerUnlocked(p, idx)) { if (!d.reqLvl && !p.cards && p.gold >= d.unlock + 300) unlockPower(world, p, idx); return; }
  if (p.ai.castT > 0 || p.powerCd[idx] > 0 || p.faveur < divineCost(p, idx)) return;
  const foes = visibleFoes(world, p), crowd = u => foes.filter(o => Math.abs(o.x - u.x) <= CFG.tandava.radii[2]).length;
  let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
  if (n < lvl.castMin) return;
  castDivine(world, p, idx, best.x, LANE_Y);
  p.ai.castT = lvl.castPad;
}

/* Khemet lights and holds. Ra burns whatever comes near the Pyramid (his Favour is only spent while he fires). Further away, once rich: the scales on
 * the thickest crowd, or the flood under wounded creatures ; one of the two at a time, and never while Ra has a target. */
function aiKhemet(world, p, lvl) {
  const home = raCenter(p.side), foes = visibleFoes(world, p), max = faveurMax(p), near = foes.some(u => Math.hypot(u.x - home.x, u.y - home.y) <= raRange(p));
  if (near && !p.toggles[0] && p.faveur >= max * 0.4) toggleDivine(world, p, 0);
  const pes = powerIdx(p, 'pesee'), crue = powerIdx(p, 'crue');
  for (const i of [pes, crue]) if (!powerUnlocked(p, i)) { if (!p.cards && p.gold >= powerDef(p, i).unlock + 300) unlockPower(world, p, i); break; }
  const S = activePower(world, p.side, 'pesee'), inScales = o => foes.some(u => onScales(o, u));
  if (p.toggles[pes] && (near || (S && S.phase === 'weigh' && !inScales(S)))) toggleDivine(world, p, pes);
  const hurt = world.units.filter(u => !u.dead && u.side === p.side && u.hp < u.maxHp * 0.7).length;
  if (p.toggles[crue] && (near || !hurt)) toggleDivine(world, p, crue);
  if (near || p.toggles[pes] || p.toggles[crue] || p.ai.castT > 0 || p.faveur < max * 0.9) return;
  p.ai.castT = lvl.castWait;
  if (powerUnlocked(p, pes)) {
    const R = powerDef(p, pes).radius, crowd = u => foes.filter(o => groundDist(o, u.x, LANE_Y) <= R).length;
    let best = null, n = 0; for (const u of foes) { const c = crowd(u); if (c > n) { n = c; best = u; } }
    if (n >= lvl.castMin) { toggleDivine(world, p, pes, best.x, LANE_Y); return; }
  }
  if (powerUnlocked(p, crue) && hurt >= lvl.castMin) toggleDivine(world, p, crue);
}

/* What the AI does with the first powers of each faction, by behavior of the very first one. */
const AI_MAIN_POWERS = { thorfall: aiHammer, vajra: aiVajra, ra_burn: aiKhemet, foudre: aiZeus };

function updateAI(p, world, dt) {
  if (world.state !== 'playing') return;
  const lvl = aiLevelDef(p.aiLevel);

  // Décisions de construction / évolution.
  // Cadence inversement proportionnelle à la difficulté (Mythique = 100 % ; 50 % → ×2 ; 25 % → ×4).
  p.ai.buildT -= dt;
  if (p.ai.buildT <= 0) {
    p.ai.buildT = rr(world.rng, AI_BUILD_BASE[0] / lvl.difficulty, AI_BUILD_BASE[1] / lvl.difficulty);
    if (!aiTryEvolve(world, p, lvl)) {
      const type = aiPickBuild(world, p);
      if (type) buyBuilding(world, p, type);
    }
    // améliore parfois son Sanctuaire quand l'or est confortable (puissance / cooldown / faveur)
    if (lvl.sanctuary && p.gold >= 400) {
      const tracks = ['power', 'faveur', 'cooldown'], track = tracks[p.divineDmgLvl % tracks.length];
      if (!divineUpMaxed(p, track) && p.gold >= divineUpCost(p, track) + 150) upgradeDivine(world, p, track);
    }
  }

  // Pouvoir divin (principal, index 0) sur un amas d'unités ennemies près de notre camp.
  // Les niveaux faibles peuvent ne jamais lancer de pouvoir (lvl.cast = false → Débutant).
  if (!lvl.cast) return;
  p.ai.castT -= dt;
  aiDance(world, p, lvl);
  AI_MAIN_POWERS[powerDef(p, 0).behavior](world, p, lvl);
}
