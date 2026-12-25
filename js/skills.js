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
  for (const id of ids) {
    const n = S[id].n;
    switch (S[id].fx) {
      case 'scent': st.vision *= 1 + n.vision; break;
      case 'maw': st.maw = n.preys; break;
      case 'reach': st.range *= 1 + n.reach; break;
      case 'cry': st.capacites = st.capacites.map((c) => c.behavior === 'charge' ? Object.assign({}, c, { cost: c.cost * n.cost }) : c); break;
      case 'teeth':   // copies: the tables of js/data.js are shared by every creature
        st.capacites = st.capacites.map((c) => c.behavior === 'rally' && c.squadCount ? Object.assign({}, c, { squadCount: c.squadCount + n.men }) : c);
        if (st.gauges && st.gauges.charisme) st.gauges = Object.assign({}, st.gauges, { charisme: Object.assign({}, st.gauges.charisme, { regen: st.gauges.charisme.regen * n.haste }) });
    }
  }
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
  for (const u of world.units) {
    u.herd = 0; if (u.feud && ((u.feudT -= dt) <= 0 || u.feud.dead)) u.feud = null;
    if (u.dead || !u.skills) continue;
    const n = skill(u, 'herd'), hymn = skill(u, 'hymn'); if (n) herds.push({ u: u, n: n });
    if (hymn) { let men = 1; for (const a of world.units) if (a !== u && !a.dead && a.side === u.side && a.creatureId === u.creatureId && groundDist(a, u.x, u.y) <= hymn.radius && ++men >= hymn.men) break; u.choir = men >= hymn.men; }
  }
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
  if (u.creatureId === 'oly_hoplite') updatePhalanx(world, u, dt, fights);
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
/* The same, for the lineage of the Phalanx. */
function updatePhalanx(world, u, dt, fights) {
  const rest = skill(u, 'rest'), kneel = skill(u, 'kneel'), stone = skill(u, 'stone'), hymn = skill(u, 'hymn');
  if (rest) {
    const L = platoonLeader(u), hp = L && L.pool != null ? L.pool : u.hp;
    if (fights || hp < u.restHp) u.restT = 0; else u.restT = (u.restT || 0) + dt;
    if (u.restT >= rest.calm + 1) { u.restT -= 1; if (skillHeal(u, u.maxHp * rest.heal)) skillFx(world, 'rest', u, 0.7); }   // once per second, a second after the calm began
    u.restHp = L && L.pool != null ? L.pool : u.hp;
  }
  if (kneel) {   // he marches as soon as nothing is within reach of his spear
    const was = u.stillT || 0; u.stillT = fights || !canMove(u) ? was + dt : 0;
    if (was < kneel.after && u.stillT >= kneel.after) skillFx(world, 'kneel', u, 0.6);
  }
  if (stone && u.squadCalled && !u.stoned) {   // kept in hand after the Call, until two enemies are close enough to blame each other
    const near = foesOf(world, u.side).filter((e) => !hasStatus(e, 'immuneRanged') && groundDist(e, u.x, u.y) <= stone.radius);
    if (near.length > 1) { u.stoned = true; for (const e of near) { feudWith(e, nearestTo(near.filter((o) => o !== e), e.x, e.y, Infinity), stone.dur); skillFx(world, 'stone', u, stone.dur, { to: e.id }); } }
  }
  if (hymn && u.choir && fights) { const p = world.players[u.side]; if (!(p.hymnT > world.t)) { p.hymnT = world.t + 1.6; skillFx(world, 'hymn', u, 0.9); } }   // one wave for the whole choir
}
/* This creature has to fight that one for a while, whatever its side (read by acquireTarget, after the apple of discord). */
function feudWith(u, foe, dur) { u.feud = foe; u.feudT = dur; }
/* Life given back, to the common pool of a formed square. False if there was nothing to heal. */
function skillHeal(u, amount) {
  const L = platoonLeader(u), chief = u.squad ? u : u.squadLeaderRef, jar = chief && skill(chief, 'jar'), more = Math.max(1, Math.round(amount)), pooled = Math.round(more * (jar ? 1 + jar.hp : 1));
  if (L && L.pool != null) { if (L.pool >= L.poolMax) return false; L.pool = Math.min(L.poolMax, L.pool + pooled); return true; }
  if (u.hp >= u.maxHp) return false;
  u.hp = Math.min(u.maxHp, u.hp + more); if (chief && chief.poolClosed != null) chief.poolClosed += pooled;   // the square may open again with what he has recovered
  return true;
}
/* A blow has just brought him to nothing. True: he stands up again, once in his life. */
function skillStands(world, u) {
  const n = skill(u, 'five'); if (!n || u.risen) return false;
  u.risen = true; u.hp = Math.max(1, Math.round(u.maxHp * n.left)); skillFx(world, 'five', u, 1.2); return true;
}
/* The chief has just closed his square. */
function skillSquare(world, u) {
  const n = skill(u, 'battle'); if (skill(u, 'jar')) skillFx(world, 'jar', u, 0.9);
  if (!n || u.battleT > world.t) return;
  const men = [u].concat(u.squad.filter((m) => m && !m.dead)); let some = false;
  for (const e of foesOf(world, u.side)) if (!hasStatus(e, 'immuneRanged') && groundDist(e, u.x, u.y) <= n.radius) { some = true; feudWith(e, nearestTo(men, e.x, e.y, Infinity), n.dur); }
  if (some) { u.battleT = world.t + n.every; skillFx(world, 'battle', u, 1, { r: n.radius }); }
}
/* Part of a shot (creature or tower, no magic) that goes through ; of any blow. */
function skillCover(world, u) { const n = skill(u, 'cover'); if (!n) return 1; if (!(u.coverT > world.t)) { u.coverT = world.t + 0.6; skillFx(world, 'cover', u, 0.35); } return 1 - n.less; }
function skillGuard(u) { const n = skill(u, 'kneel'); return n && u.stillT >= n.after ? 1 - n.less : 1; }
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
function skillMight(u, prey) {
  const leap = prey.creatureId && skill(u, 'leap'), butt = prey.creatureId && skill(u, 'butt'), second = u.spearWall && skill(u, 'second'); let f = 1;
  if (leap && !(u.bitten && u.bitten.indexOf(prey.id) >= 0)) f *= 1 + leap.more;
  if (butt) { const P = platoonPool(prey) || prey; if (P.hp < P.maxHp * butt.under) f *= butt.times; }   // the life of a formed square is that of all its men
  if (second) f *= 1 + second.more;   // he strikes over the shoulder of an ally of the wall (hasInterposingPhalange)
  return f;
}
/* The blow has landed, and took `lost` life. melee: given by the body of `attacker`. */
function skillStruck(world, attacker, target, lost, melee) {
  if (attacker.skills && target.creatureId) {
    if (skill(attacker, 'leap') && !(attacker.bitten && attacker.bitten.indexOf(target.id) >= 0)) { (attacker.bitten = attacker.bitten || []).push(target.id); skillFx(world, 'leap', attacker, 0.45, { to: target.id }); }
    const raw = skill(attacker, 'raw'), butt = skill(attacker, 'butt');
    if (butt && target.hp + lost < target.maxHp * butt.under && !(attacker.buttT > world.t)) { attacker.buttT = world.t + 0.5; skillFx(world, 'butt', attacker, 0.4, { to: target.id }); }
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
/* How much faster it marches (move) or strikes. It only marches when nothing is within its reach. */
function skillPace(u, move) {
  const n = skill(u, move ? 'run' : 'hymn'), f = u.frenzyT > 0 ? 1 + skill(u, 'rush').more : 1;
  return n && (move || u.choir) ? f * (1 + n.more) : f;
}
