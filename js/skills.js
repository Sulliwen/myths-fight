/* =====================================================================
 * Myths Fight — skills.js
 * The skill tree of a lineage during a match (docs/24): who has points, what is chosen, and what each skill does. Texts and numbers: SKILL_TREE, LINEAGE_SKILLS, in js/data.js.
 * A side that brings lineage cards has p.trees = { creature id → { level: of the card, chosen: [ids, in the order they were taken] } } ; without it, nothing here ever runs.
 * A creature keeps the skills it was born with: u.skills = [ids], or null. js/sim.js calls this file only when it finds one of the two.
 * Plain data only (js/resume.js, js/orders.js), and no draw of world.rng: a match without skills unfolds as before.
 * ===================================================================== */

/* --- The tree --- */
const treeOf = (ref) => LINEAGE_SKILLS[ref] || null;
/* levels: { creature id → level of its card }. Lineages without a tree yet are left out. */
function startTrees(p, levels) {
  p.trees = {};
  for (const ref in levels) if (treeOf(ref) && BUILDING_DEFS[ref].faction === p.faction) p.trees[ref] = { level: clamp(levels[ref] | 0, 1, LINEAGE_CARD.levels.length), chosen: [] };
}
/* Highest rank a dwelling of this lineage has reached in this match, even if it has fallen since. */
const bestRank = (p, ref) => p.tally.ranks[ref] || 0;
/* Points waiting: one for each rank reached above the first, up to the level of the card, less those spent. */
function treePoints(p, ref) { const T = p.trees && p.trees[ref]; return T ? Math.max(0, Math.min(bestRank(p, ref) - 1, T.level) - T.chosen.length) : 0; }
/* Is this place linked to a chosen one (or at the foot of the tree)? */
const linked = (id, chosen) => { const from = SKILL_TREE[id].from; return !from.length || from.some((k) => chosen.indexOf(k) >= 0); };
/* What a point can buy right now. */
function skillsOpen(p, ref) {
  const T = p.trees && p.trees[ref]; if (!T || !treePoints(p, ref)) return [];
  return Object.keys(SKILL_TREE).filter((id) => T.chosen.indexOf(id) < 0 && SKILL_TREE[id].rank <= bestRank(p, ref) && linked(id, T.chosen));
}
/* The order of a player (js/orders.js). For the whole match. */
function chooseSkill(world, p, ref, id) {
  if (!p.trees || !Object.prototype.hasOwnProperty.call(p.trees, ref) || skillsOpen(p, ref).indexOf(id) < 0) return { ok: false, why: 'Compétence indisponible' };
  p.trees[ref].chosen.push(id); return { ok: true, ref: ref, id: id };
}
/* Skills of a creature born now, at this rank: those of its rank or below. */
function bornSkills(p, ref, rank) {
  const T = p.trees && p.trees[ref]; if (!T) return null;
  const l = T.chosen.filter((id) => SKILL_TREE[id].rank <= rank); return l.length ? l : null;
}
/* Numbers of the skill `fx` of this creature, or null. */
function skill(u, fx) {
  if (!u.skills) return null;
  const S = LINEAGE_SKILLS[u.creatureId].skills;
  for (const id of u.skills) if (S[id].fx === fx) return S[id].n;
  return null;
}
/* Changes the stats of the rank (computeStats), at birth or when they are worked out again. */
function skillStats(st, ref, ids) {
  const S = LINEAGE_SKILLS[ref].skills;
  for (const id of ids) { const n = S[id].n; if (S[id].fx === 'scent') st.vision *= 1 + n.vision; if (S[id].fx === 'maw') st.maw = n.preys; }
  return st;
}

/* --- What the AI does with it --- */
/* Levels of the AI: the best of the player's, times `share` (AI_LEVELS[].points, as for the characteristic points). It follows one of the ready-made paths. */
function aiTrees(p, foe, share, seed) {
  if (!foe.trees) return;
  const best = Math.max(0, ...Object.values(foe.trees).map((T) => T.level)); if (!best) return;
  const levels = {}; for (const L of FACTIONS[p.faction].lineages) levels[L.creatureId] = Math.max(1, Math.round(best * share));
  startTrees(p, levels);
  const rnd = makeRNG((seed ^ 0x5C111) >>> 0); for (const ref in p.trees) p.trees[ref].path = Math.floor(rnd() * treeOf(ref).paths.length);
}
function aiSkills(world, p) {
  for (const ref in p.trees) {
    const T = p.trees[ref], open = skillsOpen(p, ref); if (!open.length || T.path == null) continue;
    chooseSkill(world, p, ref, treeOf(ref).paths[T.path].own.find((id) => open.indexOf(id) >= 0) || open[0]);
  }
}

/* --- What the skills do --- */
/* Something to see: { k: kind, x, y, side, id: of the creature, to: of another one, t: seconds left, life }. The renderer reads them, the rules never do. */
function skillFx(world, k, u, life, more) { (world.skillFx = world.skillFx || []).push(Object.assign({ k: k, x: u.x, y: u.y, side: u.side, id: u.id, t: life, life: life }, more)); }
const venomOf = (world, u, tgt, n) => applyStatus(tgt, { tag: 'crocs:' + u.side, kind: 'venin', dot: Math.max(1, u.dmg * n.share), mode: 'fixed', dur: n.dur, source: u });   // one venom for all of them: it does not add up
/* A loss of life that is not a blow: no armour, no draw, no answer. */
function skillHurt(world, u, amount) { if (u.dead || u.hp <= 0 || boonHolds(world, u, 'magie') || hasStatus(u, 'immuneRanged')) return; applyHpLoss(world, u, Math.max(1, Math.round(amount))); u.flash = 0.12; }

/* Once per step, before any blow. */
function updateSkills(world, dt) {
  if (world.skillFx) { for (const f of world.skillFx) f.t -= dt; world.skillFx = world.skillFx.filter((f) => f.t > 0); }
  if (!world.skilled) return;   // no creature with a skill was ever born
  const herds = [];
  for (const u of world.units) { u.herd = 0; if (u.dead || !u.skills) continue; const n = skill(u, 'herd'); if (n) herds.push({ u: u, n: n }); }
  for (const h of herds) for (const a of world.units) if (a !== h.u && !a.dead && a.side === h.u.side && groundDist(a, h.u.x, h.u.y) <= h.n.radius) a.herd = Math.max(a.herd, h.n.dr);   // two guardians do not add up
  if (world.pools) {
    for (const P of world.pools) {
      P.t -= dt;
      for (const e of foesOf(world, P.side)) if (groundDist(e, P.x, P.y) <= P.r) applyStatus(e, { tag: 'ecume:' + P.side, kind: 'venin', dot: P.dps, mode: 'maintained', dur: 0.3, source: null });
    }
    world.pools = world.pools.filter((P) => P.t > 0);
  }
}
/* Each step of a living creature that has skills. foes: living creatures of the other side ; fights: its prey is within reach. */
function updateSkilled(world, u, dt, fights) {
  if (u.frenzyT > 0) u.frenzyT -= dt;
  const howl = skill(u, 'howl'), gate = skill(u, 'threshold'), foam = skill(u, 'foam'), tail = skill(u, 'tail'), dir = u.side === 'left' ? 1 : -1;
  if (howl) {
    if (fights && !(u.calm < howl.calm)) {
      for (const e of foesOf(world, u.side)) if (groundDist(e, u.x, u.y) <= howl.radius) applyStatus(e, { tag: 'airain', kind: 'effroi', might: 1 - howl.weaken, mode: 'fixed', dur: howl.dur, source: u });
      skillFx(world, 'howl', u, 0.9, { r: howl.radius });
    }
    u.calm = fights ? 0 : (u.calm == null ? howl.calm : u.calm) + dt;   // the first fight of its life counts
  }
  if (gate) {   // who was in front of him, and is now behind
    const front = [];
    for (const e of foesOf(world, u.side)) {
      if (Math.abs(e.x - u.x) > gate.reach) continue;
      const ahead = (e.x - u.x) * dir, was = u.front && u.front.indexOf(e.id) >= 0;
      if (ahead > 0 || (was && ahead > -gate.past)) { front.push(e.id); continue; }
      if (was) { applyStatus(e, { tag: 'seuil', kind: 'seuil', slowMove: 1 - gate.slow, mode: 'fixed', dur: gate.dur, source: u }); skillFx(world, 'gate', u, 1.2, { to: e.id }); }
    }
    u.front = front.length ? front : null;
  }
  if (foam) {
    u.foamT = Math.max(0, (u.foamT || 0) - dt);
    if (fights && !u.foamT) { u.foamT = foam.every; (world.pools = world.pools || []).push({ id: _uid++, side: u.side, x: u.x + (u.faceX || dir) * foam.ahead, y: u.y, r: foam.radius, dps: Math.max(1, u.dmg * foam.share), t: foam.dur, life: foam.dur }); }
  }
  if (tail) {
    u.tailT = Math.max(0, (u.tailT == null ? 0 : u.tailT) - dt);
    if (!u.tailT) {
      const fx = u.faceX || dir, fy = u.faceY || 0, hit = foesOf(world, u.side).filter((e) => groundDist(e, u.x, u.y) <= tail.radius && (e.x - u.x) * fx + (e.y - u.y) * fy < 0);
      if (hit.length) {
        u.tailT = tail.every; skillFx(world, 'tail', u, 0.6, { r: tail.radius, fx: fx, fy: fy });
        for (const e of hit) { venomOf(world, u, e, tail); if (!hasStatus(e, 'immuneRanged')) e.x = clamp(e.x - Math.sign(fx || dir) * tail.push, CATAPULT_X_MIN, CATAPULT_X_MAX); }
      }
    }
  }
}
/* The most wounded prey within reach of its jaws ; null: the nearest enemy, as usual. */
function scentedPrey(u, list) {
  if (!skill(u, 'scent')) return null;
  let best = null, bk = 2, bd = 0;
  for (const e of list) {
    if (e.dead || e.hp <= 0 || !e.creatureId) continue;
    const d = SimMath.hypot(e.x - u.x, (e.y - u.y) * 0.7); if (d > u.range + 2) continue;
    const k = e.hp / e.maxHp; if (k < bk || (k === bk && (d < bd || (d === bd && e.id < best.id)))) { best = e; bk = k; bd = d; }
  }
  return best && { t: best, d: bd };
}
/* A blow is about to be dealt: by how much the skills of the one who strikes multiply it. */
function skillMight(u, prey) { const leap = prey.creatureId && skill(u, 'leap'); return leap && !(u.bitten && u.bitten.indexOf(prey.id) >= 0) ? 1 + leap.more : 1; }
/* The blow has landed, and took `lost` life. melee: given by the body of `attacker`. */
function skillStruck(world, attacker, target, lost, melee) {
  if (attacker.skills && target.creatureId) {
    if (skill(attacker, 'leap') && !(attacker.bitten && attacker.bitten.indexOf(target.id) >= 0)) { (attacker.bitten = attacker.bitten || []).push(target.id); skillFx(world, 'leap', attacker, 0.45, { to: target.id }); }
    const raw = skill(attacker, 'raw');
    if (raw && lost > 0 && !attacker.dead && attacker.hp < attacker.maxHp) { attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.round(lost * raw.heal))); if (!(attacker.fedT > world.t)) { attacker.fedT = world.t + 0.5; skillFx(world, 'raw', attacker, 0.5, { to: target.id }); } }
    if (target.dead) skillKill(world, attacker, target);
  }
  if (melee && target.skills && attacker.creatureId && attacker.side !== target.side && !attacker.dead) {
    const spikes = skill(target, 'spikes'), snakes = skill(target, 'snakes');
    if (snakes) { venomOf(world, target, attacker, snakes); if (!(target.hissT > world.t)) { target.hissT = world.t + 0.8; skillFx(world, 'snakes', target, 0.5, { to: attacker.id }); } }
    if (spikes) { skillHurt(world, attacker, lost * spikes.back); if (!(target.spikeT > world.t)) { target.spikeT = world.t + 0.4; skillFx(world, 'spikes', target, 0.3, { to: attacker.id }); } }
  }
}
function skillKill(world, u, prey) {
  const rush = skill(u, 'rush'); if (rush && !u.dead) { u.frenzyT = rush.dur; skillFx(world, 'rush', u, 0.6); }
  if (skill(u, 'chain')) u.bitten = null;
}
/* How much faster it moves and strikes. */
function skillPace(u) { return u.frenzyT > 0 ? 1 + skill(u, 'rush').more : 1; }
