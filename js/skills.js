/* =====================================================================
 * Myths Fight — skills.js
 * The skill tree of a lineage during a match (docs/24): who has points, what is chosen, and what each skill does. Texts and numbers: SKILL_TREE, LINEAGE_SKILLS, in js/data.js and js/skill-trees.js.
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
const skill = (u, fx) => (u.skills ? rulesOf(u)[fx] || null : null);
/* All its skills at once: { fx → numbers }. Kept aside, by list of skills: never on the creature, whose data stays plain. */
const RULES = new WeakMap(), NO_RULES = Object.freeze({});
function rulesOf(u) {
  if (!u.skills) return NO_RULES;
  let R = RULES.get(u.skills);
  if (!R) { const S = LINEAGE_SKILLS[u.creatureId].skills; RULES.set(u.skills, R = {}); for (const id of u.skills) R[S[id].fx] = S[id].n; }
  return R;
}
/* Skills that change one number of an ability of the lineage: behaviour of the ability, then { number of the ability: number of the skill that multiplies it }. */
const ABILITY_SKILLS = {
  cry: ['charge', { cost: 'cost' }], fierce: ['fury', { cooldown: 'part' }], skystar: ['trait', { cost: 'part' }], coil: ['constrict', { cost: 'part' }], hurl: ['catapult', { cost: 'part' }], crater: ['catapult', { aoeRadius: 'wide' }],
  wideeye: ['beam', { beamWidth: 'wide', cost: 'part' }], mason: ['wall', { cooldown: 'part' }], shriek: ['cri', { cost: 'part' }], shelter: ['aegis', { cooldown: 'part' }],
};
/* Changes the stats of the rank (computeStats), at birth or when they are worked out again. */
function skillStats(st, ref, ids) {
  const S = LINEAGE_SKILLS[ref].skills;
  for (const id of ids) {
    const n = S[id].n, A = ABILITY_SKILLS[S[id].fx];
    if (A) st.capacites = st.capacites.map((c) => { if (c.behavior !== A[0]) return c; const d = Object.assign({}, c); for (const k in A[1]) d[k] = c[k] * n[A[1][k]]; return d; });   // copies: the tables of js/data.js are shared by every creature
    switch (S[id].fx) {
      case 'scent': st.vision *= 1 + n.vision; break;
      case 'maw': st.maw = n.preys; break;
      case 'reach': st.range *= 1 + n.reach; break;
      case 'swift': st.speed *= 1 + n.more; break;
      case 'quick': st.atkSpeed *= 1 + n.more; break;
      case 'dodge': st.dodge = 1 - (1 - (st.dodge || 0)) * (1 - n.dodge); break;   // on top of its own, and of an artefact
      case 'choke': if (st.constrict) st.constrict = Object.assign({}, st.constrict, { chokeDiv: st.constrict.chokeDiv / n.part }); break;
      case 'teeth':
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
function skillFx(world, k, u, life, more) { (world.skillFx = world.skillFx || []).push(Object.assign({ k: k, x: u.x, y: u.y, side: u.side, id: u.lent != null ? u.lent : u.id, t: life, life: life }, more)); }
const venomOf = (world, u, tgt, n) => lay(tgt, 'dot', { tag: 'crocs:' + u.side, kind: 'venin', dot: Math.max(1, u.dmg * n.share), mode: 'fixed', dur: n.dur, source: u });   // one venom for all of them: it does not add up
/* A loss of life that is not a blow: no armour, no draw, no answer. by: the creature it comes from, whose kill it is. */
function skillHurt(world, u, amount, by) { if (u.dead || u.hp <= 0 || boonHolds(world, u, 'magie') || hasStatus(u, 'immuneRanged')) return; const lost = whole(u, 'pricks', amount, 0); if (!lost) return; applyHpLoss(world, u, lost); u.flash = 0.12; if (u.dead && by && by.skills) skillKill(world, by, u); }
/* A state shared by several creatures (one tag for all): a weaker one never takes the place of a stronger one that still lasts. key: the number that says how strong it is ('dot' and 'frail': the higher ; the others: the lower). */
function lay(e, key, spec) {
  const up = key === 'dot' || key === 'frail';
  return e.statuses && e.statuses.some((s) => s.tag === spec.tag && s[key] != null && (up ? s[key] > spec[key] : s[key] < spec[key])) ? null : applyStatus(e, spec);
}
/* Stunned, asleep or disarmed: the blow or the shot it was winding up is lost, and its gesture stops. */
function stagger(world, e) { if (canAttack(e)) return; for (const l of [world.pendingHits, world.pendingProjectiles]) for (const q of l) if (q.src === e) q.off = true; e.animLock = 0; }
function wakeUp(e) { if (e.statuses && hasStatus(e, 'sommeil')) e.statuses = e.statuses.filter((s) => s.kind !== 'sommeil'); }

/* Once per step, before any blow. */
/* Offerings: what the living creatures of each player bring on this road (almsOf, js/sim.js), up to `men` of them on all his roads. */
function alms(world) {
  const at = world.road || 0, sums = new Map();
  for (const u of world.units) {
    const n = !u.dead && skill(u, 'offering'); if (!n) continue;
    const p = ownerOf(world, u); let s = sums.get(p); if (!s) { sums.set(p, s = { men: 0, pool: 0, flow: 0 }); s.room = n.men - (p.alms || []).reduce((k, a, i) => k + (a && i !== at ? a.men : 0), 0); }
    if (s.men >= s.room) continue;
    s.men++; s.pool += n.pool; s.flow += n.flow; if (ready(world, u, 'offering', 6)) skillFx(world, 'offering', u, 0.7);
  }
  for (const p of crewOf(world, 'left').concat(crewOf(world, 'right'))) { const s = sums.get(p); if (s) { if (!p.alms) p.alms = []; while (p.alms.length < at) p.alms.push(null); p.alms[at] = { men: s.men, pool: s.pool, flow: s.flow }; } else if (p.alms && p.alms[at]) p.alms[at] = null; }
}
function updateSkills(world, dt) {
  if (world.skillFx) { for (const f of world.skillFx) f.t -= dt; world.skillFx = world.skillFx.filter((f) => f.t > 0); }
  if (!world.skilled) return;   // no creature with a skill was ever born
  alms(world);
  const herds = [], auras = [];
  for (const u of world.units) {
    u.herd = u.banner = u.tempo = u.balm = 0; if (u.tow) towed(u, dt); if (u.feud && ((u.feudT -= dt) <= 0 || u.feud.dead)) u.feud = null;
    if (u.dead || !u.skills) continue;
    const n = skill(u, 'herd'), hymn = skill(u, 'hymn'); if (n) herds.push({ u: u, n: n }); if (AURAS.some((k) => skill(u, k))) auras.push(u);
    if (hymn) { let men = 1; for (const a of world.units) if (a !== u && !a.dead && a.side === u.side && a.creatureId === u.creatureId && groundDist(a, u.x, u.y) <= hymn.radius && ++men >= hymn.men) break; u.choir = men >= hymn.men; }
  }
  for (const h of herds) for (const a of world.units) if (a !== h.u && !a.dead && a.side === h.u.side && groundDist(a, h.u.x, h.u.y) <= h.n.radius) a.herd = Math.max(a.herd, h.n.dr);   // two guardians do not add up
  for (const u of auras) updateAuras(world, u);
  if (auras.length) for (const a of world.units) if (a.balm > 0 && !a.dead && !(a.mendT > world.t)) { a.mendT = (a.mendT > world.t - 0.05 ? a.mendT : world.t) + 1; skillHeal(a, a.maxHp * a.balm); }   // the best of the healers around, once per second
  if (world.dooms) { for (const d of world.dooms) if ((d.t -= dt) <= 0 && !d.prey.dead) { skillHurt(world, d.prey, d.prey.maxHp * d.share * (d.prey.rank === 'legendaire' ? 0.5 : 1), d.by); skillFx(world, 'rune', d.prey, 0.8); } world.dooms = world.dooms.filter((d) => d.t > 0 && !d.prey.dead); }
  if (world.pools) {
    for (const P of world.pools) {
      P.t -= dt;
      for (const e of foesOf(world, P.side)) if (groundDist(e, P.x, P.y) <= P.r) lay(e, 'dot', { tag: 'ecume:' + P.side, kind: 'venin', dot: P.dps, mode: 'maintained', dur: 0.3, source: P.src });
    }
    world.pools = world.pools.filter((P) => P.t > 0);
  }
}
/* Each step of a living creature that has skills. foes: living creatures of the other side ; fights: its prey is within reach. */
function updateSkilled(world, u, dt, fights) {
  if (u.frenzyT > 0) u.frenzyT -= dt;
  updateStance(world, u, dt, fights); updateTimed(world, u, dt, fights);
  const howl = skill(u, 'howl'), gate = skill(u, 'threshold'), foam = skill(u, 'foam'), tail = skill(u, 'tail'), dir = u.side === 'left' ? 1 : -1;
  if (howl) {
    if (fights && !(u.calm < howl.calm)) {
      for (const e of foesOf(world, u.side)) if (groundDist(e, u.x, u.y) <= howl.radius) lay(e, 'might', { tag: 'airain', kind: 'effroi', might: 1 - howl.weaken, mode: 'fixed', dur: howl.dur, source: u });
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
    if (fights && !u.foamT) { u.foamT = foam.every; (world.pools = world.pools || []).push({ id: _uid++, src: u, side: u.side, x: u.x + (u.faceX || dir) * foam.ahead, y: u.y, r: foam.radius, dps: Math.max(1, u.dmg * foam.share), t: foam.dur, life: foam.dur }); }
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
/* How it stands: at rest, on one knee, side by side. */
function updateStance(world, u, dt, fights) {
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
  if (hymn && u.choir && fights) { const p = ownerOf(world, u); if (!(p.hymnT > world.t)) { p.hymnT = world.t + 1.6; skillFx(world, 'hymn', u, 0.9); } }   // one wave for the whole choir
}
/* This creature has to fight that one for a while, whatever its side (read by acquireTarget, after the apple of discord). */
function feudWith(u, foe, dur) { u.feud = foe; u.feudT = dur; }
/* Life given back, to the common pool of a formed square. False if there was nothing to heal. */
function skillHeal(u, amount) {
  const L = platoonLeader(u), chief = u.squad ? u : u.squadLeaderRef, jar = chief && skill(chief, 'jar'), more = whole(u, 'mended', amount, 0), pooled = Math.round(more * (jar ? 1 + jar.hp : 1));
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
function skillGuard(u, attack) {
  const R = rulesOf(u); let f = 1;
  if (R.kneel && u.stillT >= R.kneel.after) f *= 1 - R.kneel.less;
  if (R.hide) f *= 1 - R.hide.less;
  if (R.ward && attack === 'magie') f *= 1 - R.ward.less;
  if (R.stand && u.hp <= u.maxHp * R.stand.under) f *= 1 - R.stand.less;
  return f;
}
/* This blow does nothing: once in a while. */
function skillParry(world, u) { const n = skill(u, 'shed'); if (!n || !ready(world, u, 'shed', n.every)) return false; skillFx(world, 'shed', u, 0.5); return true; }
const skillFree = (u) => { const R = rulesOf(u); return !!(R.chain || R.free); };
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
function skillMight(world, u, prey) {
  if (echo) return 1;
  const leap = prey.creatureId && skill(u, 'leap'), butt = prey.creatureId && skill(u, 'butt'), second = u.spearWall && skill(u, 'second'); let f = 1;
  if (leap && !(u.bitten && u.bitten.indexOf(prey.id) >= 0)) f *= 1 + leap.more;
  if (butt) { const P = platoonPool(prey) || prey; if (P.hp < P.maxHp * butt.under) f *= butt.times; }   // the life of a formed square is that of all its men
  const R = rulesOf(u), body = !!prey.creatureId;
  if (R.rage) f *= 1 + R.rage.more * (1 - u.hp / u.maxHp);
  if (R.siege && !body) f *= 1 + R.siege.more;
  if (R.ambush && u.hidden !== false) f *= 1 + R.ambush.more;   // the first blow, whatever it lands on
  if (R.nth && (u.blows || 0) % R.nth.nth === R.nth.nth - 1) f *= 1 + R.nth.more;
  if (R.far) f *= 1 + R.far.more * Math.min(1, SimMath.hypot(prey.x - u.x, prey.y - u.y) / u.range);
  if (u.trophies && R.trophy) f *= 1 + Math.min(R.trophy.max, u.trophies * R.trophy.each);
  if (u.furyT > 0 && R.claws) f *= 1 + R.claws.more;
  if (u.grown) f *= 1 + u.grown;
  if (R.crowd) { let k = 0; for (const e of world.units) if (!e.dead && e.side !== u.side && groundDist(e, u.x, u.y) <= R.crowd.radius) k++; f *= 1 + Math.min(R.crowd.max, k * R.crowd.each); }
  if (body) {
    if (R.pounce && u.pounced) f *= 1 + R.pounce.more;
    if (R.giant && prey.maxHp > u.maxHp) f *= 1 + R.giant.more;
    if (R.bane && prey.armor === R.bane.armor) f *= 1 + R.bane.more;
    if (R.cruel && hindered(prey)) f *= 1 + R.cruel.more;
    if (R.ramp && u.rampOn === prey.id) f *= 1 + Math.min(R.ramp.max, u.rampN * R.ramp.each);
    if (R.pack && world.t - (prey.hitBy !== u.id ? prey.hitT : prey.hitT2) < 2) f *= 1 + R.pack.more;
  }
  if (second) f *= 1 + second.more;   // he strikes over the shoulder of an ally of the wall (hasInterposingPhalange)
  return f;
}
/* The blow has landed, and took `lost` life. melee: given by the body of `attacker` (atHand). */
function skillStruck(world, attacker, target, lost, melee) {
  if (target.creatureId && attacker.creatureId) {   // who struck it last, and who before that one
    if (target.hitBy !== attacker.id) { target.hitT2 = target.hitT; target.hitBy = attacker.id; } target.hitT = world.t;
  }
  if (target.dead && target.skills && attacker.creatureId && !attacker.dead) { const c = skill(target, 'curse'); if (c) { lay(attacker, 'might', { tag: 'maudit', kind: 'effroi', might: 1 - c.weaken, mode: 'fixed', dur: c.dur, source: target }); skillFx(world, 'curse', attacker, 1.2); } }
  if (echo) { if (target.dead && attacker.skills && target.creatureId) skillKill(world, attacker, target); return; }
  if (attacker.skills) { attacker.blows = (attacker.blows || 0) + 1; if (target.creatureId) skillHit(world, attacker, target); skillSpread(world, attacker, target); if (attacker.hidden !== false) attacker.hidden = false; }
  if (attacker.skills && target.creatureId) {
    if (skill(attacker, 'leap') && !(attacker.bitten && attacker.bitten.indexOf(target.id) >= 0)) { (attacker.bitten = attacker.bitten || []).push(target.id); skillFx(world, 'leap', attacker, 0.45, { to: target.id }); }
    const raw = skill(attacker, 'raw'), butt = skill(attacker, 'butt');
    if (butt && target.hp + lost < target.maxHp * butt.under && !(attacker.buttT > world.t)) { attacker.buttT = world.t + 0.5; skillFx(world, 'butt', attacker, 0.4, { to: target.id }); }
    if (raw && lost > 0 && !attacker.dead && attacker.hp < attacker.maxHp) { attacker.hp = Math.min(attacker.maxHp, attacker.hp + whole(attacker, 'mended', lost * raw.heal, 0)); if (!(attacker.fedT > world.t)) { attacker.fedT = world.t + 0.5; skillFx(world, 'raw', attacker, 0.5, { to: target.id }); } }
    if (target.dead) skillKill(world, attacker, target);
  }
  if (melee && target.skills && attacker.creatureId && attacker.side !== target.side && !attacker.dead) {
    const spikes = skill(target, 'spikes'), snakes = skill(target, 'snakes');
    if (snakes) { venomOf(world, target, attacker, snakes); if (!(target.hissT > world.t)) { target.hissT = world.t + 0.8; skillFx(world, 'snakes', target, 0.5, { to: attacker.id }); } }
    const frost = skill(target, 'frost'); if (frost) { lay(attacker, 'slowMove', { tag: 'givre', kind: 'froid', slowMove: 1 - frost.slow, slowAttack: 1 - frost.slow, mode: 'fixed', dur: frost.dur, source: target }); mark(world, target, 'frost', 0.4, { to: attacker.id }); }
    if (spikes) { skillHurt(world, attacker, lost * spikes.back, target); if (!(target.spikeT > world.t)) { target.spikeT = world.t + 0.4; skillFx(world, 'spikes', target, 0.3, { to: attacker.id }); } }
  }
}
/* u has killed prey: with a blow, but also with its venom, its foam, its rune, its spikes, its grip or an arrow that never misses. */
function skillKill(world, u, prey) {
  if (u.side === prey.side) return;   // two of the same side set against each other (feudWith)
  const rush = skill(u, 'rush'); if (rush && !u.dead) { u.frenzyT = rush.dur; skillFx(world, 'rush', u, 0.6); }
  if (skill(u, 'chain')) u.bitten = null;
  if (u.dead) return; const R = rulesOf(u), p = ownerOf(world, u);
  if (R.feast && skillHeal(u, u.maxHp * R.feast.heal)) mark(world, u, 'feast', 0.6);
  if (R.plunder && !prey.spectral) { p.gold += R.plunder.gold; mark(world, u, 'plunder', 0.6, { to: prey.id }); }
  if (R.devotion && !prey.spectral) { p.faveur = Math.min(faveurMax(p), p.faveur + R.devotion.faveur); mark(world, u, 'devotion', 0.6, { to: prey.id }); }
  if (R.trophy) { u.trophies = (u.trophies || 0) + 1; mark(world, u, 'trophy', 0.6); }
  if (R.terror) { for (const e of foesOf(world, u.side)) if (groundDist(e, u.x, u.y) <= R.terror.radius) lay(e, 'might', { tag: 'terreur', kind: 'effroi', might: 1 - R.terror.weaken, mode: 'fixed', dur: R.terror.dur, source: u }); mark(world, u, 'terror', 0.8, { r: R.terror.radius }); }
}
/* How much faster it marches (move) or strikes. It only marches when nothing is within its reach. */
function skillPace(u, move) {
  const n = skill(u, move ? 'run' : 'hymn'), f = u.frenzyT > 0 ? 1 + skill(u, 'rush').more : 1;
  const g = n && (move || u.choir) ? f * (1 + n.more) : f;
  return move && u.pounceT > 0 ? g * skill(u, 'pounce').times : g;
}

/* --- The common effects, shared by several lineages (js/skill-trees.js) --- */
let echo = 0;   // above 0 while a skill strikes by itself: that blow sets off no other skill
function skillBlow(world, u, e, amount, attack) { if (e.dead || e.hp <= 0 || amount <= 0) return; echo++; try { damage(world, e, amount, attack || u.attack, u); } finally { echo--; } }
/* Has the skill fx of this creature rested for `every` seconds? If so, it is used now. */
function ready(world, u, fx, every) { const T = u.skillT || (u.skillT = {}); const due = T[fx]; if (due > world.t + 1e-9) return false; T[fx] = (due > world.t - 0.05 ? due : world.t) + every; return true; }   // due a hair ago: the next one is counted from then, whatever the frame rate
/* A mark that would come back at each blow: drawn from time to time only. */
function mark(world, u, k, life, more) { const T = u.markT || (u.markT = {}); if (T[k] > world.t) return; T[k] = world.t + 1.5; skillFx(world, k, u, life, more); }
const hindered = (e) => !!e.statuses && e.statuses.some((s) => s.rooted || s.disarmed || s.dot > 0 || s.frail > 1 || s.slowMove < 1 || s.slowAttack < 1);
const isStatue = (e) => hasStatus(e, 'immuneRanged');
/* Away from u, along the road. */
function pushOff(u, e, by) { if (!isStatue(e)) e.x = clamp(e.x + (e.x > u.x || (e.x === u.x && u.side === 'left') ? by : -by), CATAPULT_X_MIN, CATAPULT_X_MAX); }
/* A blow of u has landed on the creature e. */
function skillHit(world, u, e) {
  const R = rulesOf(u), S = u.side, on = !e.dead && !isStatue(e), held = (fx, spec) => { if (on && R[fx] && ready(world, u, fx, R[fx].every)) { applyStatus(e, Object.assign({ tag: fx + ':' + u.id, mode: 'fixed', dur: R[fx].dur, source: u }, spec)); stagger(world, e); skillFx(world, fx, u, Math.min(1.2, R[fx].dur), { to: e.id }); } };
  u.pounced = false; if (R.ramp) { u.rampN = u.rampOn === e.id ? u.rampN + 1 : 1; u.rampOn = e.id; }
  if (on && R.venom) { applyStatus(e, { tag: 'dard:' + u.id, kind: 'venin', dot: u.dmg * R.venom.share, mode: 'fixed', dur: R.venom.dur, source: u }); mark(world, u, 'venom', 0.4, { to: e.id }); }
  if (on && R.brood) {
    const tag = 'dose:' + u.id, old = e.statuses && e.statuses.find((s) => s.tag === tag), n = Math.min(R.brood.max, (old ? old.doses : 0) + 1);
    const s = applyStatus(e, { tag: tag, kind: 'venin', dot: u.dmg * R.brood.share * n, mode: 'fixed', dur: R.brood.dur, source: u }); if (s) s.doses = n; mark(world, u, 'venom', 0.4, { to: e.id });
  }
  if (on && R.chill) { lay(e, 'slowMove', { tag: 'gel:' + S, kind: 'froid', slowMove: 1 - R.chill.slow, slowAttack: 1 - R.chill.slow, mode: 'fixed', dur: R.chill.dur, source: u }); mark(world, u, 'chill', 0.4, { to: e.id }); }
  if (on && R.sunder) { lay(e, 'frail', { tag: 'fendu:' + S, kind: 'fendu', frail: 1 + R.sunder.more, mode: 'fixed', dur: R.sunder.dur, source: u }); mark(world, u, 'sunder', 0.4, { to: e.id }); }
  if (on && R.daunt) { lay(e, 'might', { tag: 'abattu:' + S, kind: 'effroi', might: 1 - R.daunt.weaken, mode: 'fixed', dur: R.daunt.dur, source: u }); mark(world, u, 'daunt', 0.4, { to: e.id }); }
  held('thud', { kind: 'etourdi', rooted: true, disarmed: true }); held('hold', { kind: 'lien', rooted: true }); held('disarm', { kind: 'desarme', disarmed: true });
  if (on && R.rune && !e.doomed) { e.doomed = true; (world.dooms = world.dooms || []).push({ by: u, prey: e, t: R.rune.after, share: R.rune.share }); skillFx(world, 'rune', u, 0.8, { to: e.id }); }
}
/* A blow of u has landed on e, a creature or not: what it does to the others. */
function skillSpread(world, u, e) {
  const R = rulesOf(u), others = (x, y, reach) => foesOf(world, u.side).filter((o) => o !== e && o.hp > 0 && groundDist(o, x, y) <= reach);
  if (R.splash) { for (const o of others(e.x, e.y, R.splash.radius)) skillBlow(world, u, o, u.dmg * R.splash.share); mark(world, u, 'splash', 0.35, { to: e.id, r: R.splash.radius }); }
  if (R.pierce) { const D = SimMath.hypot(e.x - u.x, e.y - u.y), dir = D > 1e-6 ? { x: (e.x - u.x) / D, y: (e.y - u.y) / D } : { x: u.side === 'left' ? 1 : -1, y: 0 }, back = nearestTo(others(e.x, e.y, R.pierce.reach).filter((o) => (o.x !== e.x || o.y !== e.y) && inCone(e.x, e.y, dir, Math.SQRT1_2, Infinity, o.x, o.y)), e.x, e.y, Infinity); if (back) { skillBlow(world, u, back, u.dmg * R.pierce.share); mark(world, u, 'pierce', 0.35, { to: back.id }); } }
  if (R.fan && u.blows % R.fan.nth === 0) { const l = others(u.x, u.y, u.range + 20).sort((a, b) => groundDist(a, u.x, u.y) - groundDist(b, u.x, u.y) || a.id - b.id).slice(0, R.fan.more); for (const o of l) { skillBlow(world, u, o, u.dmg * R.fan.share); skillFx(world, 'pierce', u, 0.35, { to: o.id }); } }
  if (R.slumber) { const o = nearestTo(others(u.x, u.y, R.slumber.radius).filter((q) => !isStatue(q) && canAttack(q)), u.x, u.y, Infinity); if (o && ready(world, u, 'slumber', R.slumber.every)) { applyStatus(o, { tag: 'sommeil', kind: 'sommeil', rooted: true, disarmed: true, mode: 'fixed', dur: R.slumber.dur, source: u }); stagger(world, o); skillFx(world, 'slumber', u, 1.2, { to: o.id }); } }
}
/* What surrounds it, once per step: the best of several, they never add up. */
const AURAS = ['banner', 'tempo', 'mend', 'cold', 'dread', 'blaze'];
function updateAuras(world, u) {
  const R = rulesOf(u), near = (list, n) => list.filter((a) => a !== u && groundDist(a, u.x, u.y) <= n.radius), ours = () => world.units.filter((a) => !a.dead && a.side === u.side), foes = foesOf(world, u.side);
  if (R.banner) for (const a of near(ours(), R.banner)) a.banner = Math.max(a.banner, R.banner.more);
  if (R.tempo) for (const a of near(ours(), R.tempo)) a.tempo = Math.max(a.tempo, R.tempo.more);
  if (R.mend) for (const a of near(ours(), R.mend)) a.balm = Math.max(a.balm, R.mend.heal);
  if (R.cold) for (const e of near(foes, R.cold)) lay(e, 'slowMove', { tag: 'froidure', kind: 'froid', slowMove: 1 - R.cold.slow, slowAttack: 1 - R.cold.slow, mode: 'maintained', dur: 0.3, source: null });
  if (R.dread) for (const e of near(foes, R.dread)) lay(e, 'might', { tag: 'crainte', kind: 'effroi', might: 1 - R.dread.weaken, mode: 'maintained', dur: 0.3, source: null });
  if (R.blaze) { const l = near(foes, R.blaze); if (l.length && ready(world, u, 'blaze', 1)) { for (const e of l) skillBlow(world, u, e, u.dmg * R.blaze.share, 'magie'); skillFx(world, 'blaze', u, 0.7, { r: R.blaze.radius }); } }
}
/* Pulled towards the one who holds the rope, for a second at most. */
function towed(e, dt) {
  const by = e.tow.by, gap = by.x - e.x, stop = Math.min(by.range, 10); e.tow.t -= dt;
  if (e.dead || by.dead || e.tow.t <= 0 || Math.abs(gap) <= stop || isStatue(e)) { e.tow = null; return; }
  e.x += Math.sign(gap) * Math.min(Math.abs(gap) - stop, 110 * dt);
}
/* A venom, a slow or a bond it can shake off for good. Not what is laid again at each step by someone or something still there (an aura, a pool, the jaws of Cerberus) ; a grip can be slipped. */
const GRIPS = ['constriction', 'etouffement'], burden = (s) => s.kind !== 'egide' && (s.mode !== 'maintained' || GRIPS.includes(s.kind)) && (s.dot > 0 || s.rooted || s.disarmed || s.slowMove < 1 || s.slowAttack < 1 || !!s.stackStep);
function shakeOff(world, u) {
  for (const o of world.units) if (o.constrictTargets && o.constrictTargets.some((c) => c.prey === u)) { o.constrictTargets = o.constrictTargets.filter((c) => c.prey !== u); releaseConstrictionStatuses(u, o.id); }
  u.statuses = u.statuses.filter((s) => !burden(s));
}
/* What comes back every few seconds. */
function updateTimed(world, u, dt, fights) {
  const R = rulesOf(u); if (u.pounceT > 0) u.pounceT = fights ? 0 : u.pounceT - dt;
  if (R.ambush) { u.peaceT = fights ? 0 : (u.peaceT || 0) + dt; if (u.peaceT >= R.ambush.calm) u.hidden = true; }
  if (R.regen && u.hp < u.maxHp && ready(world, u, 'regen', 1)) skillHeal(u, u.maxHp * R.regen.heal);
  if (R.grow && (u.grown || 0) < R.grow.max - 1e-9) { u.ageT = (u.ageT || 0) + dt; if (u.ageT >= R.grow.every) { u.ageT -= R.grow.every; const more = u.maxHp / (1 + (u.grown || 0)) * R.grow.each; u.grown = (u.grown || 0) + R.grow.each; u.maxHp = Math.round(u.maxHp + more); u.hp = Math.min(u.maxHp, Math.round(u.hp + more)); skillFx(world, 'grow', u, 0.8); } }
  if (R.molt && u.statuses && u.statuses.some(burden) && ready(world, u, 'molt', R.molt.every)) { shakeOff(world, u); skillHeal(u, u.maxHp * R.molt.heal); skillFx(world, 'molt', u, 0.7); }
  const near = (r) => foesOf(world, u.side).filter((e) => !isStatue(e) && groundDist(e, u.x, u.y) <= r);
  if (fights && R.stomp) { const l = near(R.stomp.radius); if (l.length && ready(world, u, 'stomp', R.stomp.every)) { for (const e of l) { applyStatus(e, { tag: 'secousse:' + u.id, kind: 'etourdi', rooted: true, disarmed: true, mode: 'fixed', dur: R.stomp.dur, source: u }); stagger(world, e); } skillFx(world, 'stomp', u, 0.7, { r: R.stomp.radius }); } }
  if (fights && R.gust) { const l = near(R.gust.radius); if (l.length && ready(world, u, 'gust', R.gust.every)) { for (const e of l) { skillBlow(world, u, e, u.dmg * R.gust.share, 'magie'); pushOff(u, e, R.gust.push); } skillFx(world, 'gust', u, 0.7, { r: R.gust.radius }); } }
  if (fights && R.taunt) { const l = near(R.taunt.radius); if (l.length && ready(world, u, 'taunt', R.taunt.every)) { for (const e of l) feudWith(e, u, R.taunt.dur); skillFx(world, 'taunt', u, 0.9, { r: R.taunt.radius }); } }
  if (!fights && R.pounce && canMove(u)) { const e = nearestTo(foesOf(world, u.side), u.x, u.y, u.vision); if (e && ready(world, u, 'pounce', R.pounce.every)) { u.pounceT = R.pounce.dur; u.pounced = true; skillFx(world, 'pounce', u, 0.5); } }
  if (R.bolt) { const e = nearestTo(near(R.bolt.reach), u.x, u.y, Infinity); if (e && ready(world, u, 'bolt', R.bolt.every)) { skillFx(world, 'bolt', u, 0.5, { to: e.id }); sfxCombat('strike', u, e); skillBlow(world, u, e, u.dmg * R.bolt.share, 'magie'); } }
  if (R.drag) {   // the furthest archer it can reach: to pull a heavy fighter would only help it
    let far = null, fd = u.range + 8; for (const e of near(R.drag.reach)) { const d = groundDist(e, u.x, u.y); if (e.projectile && !e.tow && d > fd) { far = e; fd = d; } }
    if (far && ready(world, u, 'drag', R.drag.every)) { far.tow = { by: u, t: 1 }; skillFx(world, 'drag', u, 0.8, { to: far.id }); }
  }
}
/* A creature has just died, of anything but the end of a spell. */
function skillDeath(world, u) {
  const R = rulesOf(u);
  if (R.pyre) { for (const e of foesOf(world, u.side)) if (groundDist(e, u.x, u.y) <= R.pyre.radius) skillBlow(world, u, e, u.maxHp * R.pyre.share, 'magie'); skillFx(world, 'pyre', u, 0.9, { r: R.pyre.radius }); }
  if (R.bequest) { for (const a of world.units) if (a !== u && !a.dead && a.side === u.side && groundDist(a, u.x, u.y) <= R.bequest.radius) skillHeal(a, a.maxHp * R.bequest.heal); skillFx(world, 'bequest', u, 1, { r: R.bequest.radius }); }
  if (u.statuses) for (const s of u.statuses.slice()) {   // its venom goes on to the nearest ones
    const n = s.dot > 0 && s.source && s.source.skills && skill(s.source, 'plague'); if (!n) continue;
    for (const e of foesOf(world, s.source.side)) if (e !== u && groundDist(e, u.x, u.y) <= n.radius) lay(e, 'dot', { tag: 'peste:' + s.source.id, kind: 'venin', dot: s.dot, mode: 'fixed', dur: n.dur, source: s.source });
    skillFx(world, 'plague', u, 0.8, { r: n.radius });
  }
}
