/* =====================================================================
 * Myths Fight — ai.js
 * IA scriptée (docs/06) : construit, évolue, lance son pouvoir divin.
 * Émet les mêmes actions qu'un joueur humain. Trois niveaux (Débutant /
 * Mortelle / Mythique) : le comportement est piloté par AI_LEVELS (data.js),
 * résolu via p.aiLevel. Tous les tirages passent par world.rng (déterministe).
 * ===================================================================== */

function aiPickBuild(world, p) {
  // file de construction cyclique sur les bâtiments de SA faction
  const order = FACTIONS[p.faction].buildOrder;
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
  if (p.ai.castT <= 0 && p.faveur >= divineCost(p, 0) && p.powerCd[0] <= 0) {
    const enemies = world.units.filter(u => !u.dead && u.side !== p.side && u.x > 240);
    if (enemies.length >= lvl.castMin) {
      let cx = 0, cy = 0; for (const e of enemies) { cx += e.x; cy += e.y; }
      cx /= enemies.length; cy /= enemies.length;
      castDivine(world, p, 0, cx, cy);
      p.ai.castT = lvl.castPad;
    } else {
      p.ai.castT = lvl.castWait;
    }
  }
}
