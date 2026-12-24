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

/* Enemy creatures the AI may know about: the fog of war applies to it too. */
function visibleFoes(world, p) { return foesOf(world, p.side).filter(u => seenBy(world, p.side, u)); }

/* Thor's hammer: thrown just behind the bulk of the attackers, called back when enough of them stand on its way home. */
function aiHammer(world, p, lvl) {
  const home = p.sanctuaire.x, h = activePower(world, p.side, 'mjolnir'), foes = visibleFoes(world, p);
  if (h) {
    if (h.phase === 'stuck' && !h.recall && foes.filter(u => Math.abs(u.x - home) < Math.abs(h.x - home)).length >= lvl.castMin) recallHammer(world, p);
    return;
  }
  if (p.ai.castT > 0 || p.powerCd[0] > 0) return;
  const near = foes.map(u => Math.abs(u.x - home)).filter(d => d < MAP_W - 240).sort((a, b) => a - b);
  if (near.length < lvl.castMin) { p.ai.castT = lvl.castWait; return; }
  const dist = near[Math.floor(near.length * 0.75)] + 30, x = home + (p.side === 'left' ? dist : -dist), aim = hammerAim(p, x);
  if (!aim.ok || (aim.short && p.faveur < faveurMax(p) - 1)) return;   // waits for enough Favour to reach them
  castDivine(world, p, 0, x, LANE_Y);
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

/* First powers that need their own timing ; the others are thrown on the crowd (end of updateAI). */
const AI_MAIN_POWERS = { mjolnir: aiHammer, vajra: aiVajra };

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
  const main = AI_MAIN_POWERS[powerDef(p, 0).behavior];
  if (main) { main(world, p, lvl); return; }
  if (p.ai.castT <= 0 && p.faveur >= divineCost(p, 0) && p.powerCd[0] <= 0) {
    const enemies = visibleFoes(world, p).filter(u => u.x > 240);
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
