/* =====================================================================
 * Myths Fight — oar.js
 * « La Rame d'Ulysse » (docs/20): the quest that helps against Poseidon, told by Tiresias in the Odyssey. Two halves, one object:
 *  - in the Arena, a creature carries the oar to the edge of the enemy's camp, where nobody knows the sea (world.oar.state 'home' → 'carried' ⇄ 'ground' → 'done') ;
 *  - against Poseidon, the player plants it on the road, as far as the army has gone, and the waves break on it ('hand' → 'planted' → 'down' → 'hand').
 * Deterministic simulation only: no drawing, no input, no world.rng. Numbers: QUESTS.rame (js/data.js). Screens and texts: js3d/trials-ui.js.
 * Planted, it is an entity of world.walls (type 'oar') that stops nobody: the enemy can cut it down like a wall.
 * ===================================================================== */
const OAR = QUESTS.rame;

/* A game of the Arena in which the oar is waiting by the player's Sanctuary. tries: earlier games in which it was carried and lost. */
function startOarQuest(world, side, tries) {
  const s = world.players[side].sanctuaire, fx = side === 'left' ? 1 : -1;
  world.oar = { quest: true, side: side, state: 'home', x: s.x + fx * OAR.home, y: LANE_Y, holder: null, far: 0, lost: 0, foot: Math.min(OAR.footMax, OAR.foot + OAR.nearer * (tries || 0)) };
}
/* The trial of Poseidon, for a player who has the oar. */
function startOarTrial(world, side) { world.oar = { quest: false, side: side, state: 'hand', x: 0, y: LANE_Y, wall: null, wait: 0, broken: 0 }; }

/* 0 at the player's Sanctuary, 1 where the oar is delivered. */
function oarWay(world) {
  const o = world.oar, a = world.players[o.side].sanctuaire.x, b = world.players[opposite(o.side)].sanctuaire.x;
  return clamp(Math.abs(o.x - a) / (Math.abs(b - a) - o.foot), 0, 1);
}
const inRiver = (x) => Math.abs(x - MAP_W / 2) <= OAR.river;
/* Can this creature take the oar from the Sanctuary? Any of the player's, as long as it has not reached the river. */
function canCarryOar(world, u) {
  const o = world.oar; if (!o || !o.quest || o.state !== 'home' || !u || u.dead || !u.creatureId || u.type || u.spectral || u.side !== o.side) return false;
  return (MAP_W / 2 - u.x) * (o.side === 'left' ? 1 : -1) > OAR.river;
}
function giveOar(world, u) {
  if (!canCarryOar(world, u)) return { ok: false, why: 'Choisissez une créature encore de votre côté de la rivière' };
  const o = world.oar; o.holder = u; u.bears = OAR.guard; o.state = 'carried'; o.x = u.x; o.y = u.y; return { ok: true };
}
/* How far it can be planted: the river, or the player's most advanced creature beyond it ; never at the very gates of the god. */
function oarFront(world) {
  const o = world.oar, fx = o.side === 'left' ? 1 : -1, foe = world.players[opposite(o.side)].sanctuaire; let best = MAP_W / 2;
  for (const u of world.units) if (!u.dead && u.side === o.side && u.creatureId && !u.type && !u.spectral && (u.x - best) * fx > 0) best = u.x;
  return (foe.x - fx * OAR.shore - best) * fx < 0 ? foe.x - fx * OAR.shore : best;
}
/* Where it can be planted: on the road, from the player's Sanctuary to there. */
function canPlantOar(world, x, y) {
  const o = world.oar; if (!o || o.quest || o.state !== 'hand') return false;
  const s = world.players[o.side].sanctuaire, fx = o.side === 'left' ? 1 : -1;
  return (x - s.x) * fx >= OAR.home && (oarFront(world) - x) * fx >= 0 && Math.abs(y - LANE_Y) <= OAR.road;
}
function plantOar(world, x, y) {
  if (!canPlantOar(world, x, y)) return { ok: false, why: 'La rame se plante sur la route, pas plus loin que vos troupes' };
  const o = world.oar; o.x = x; o.y = y; o.state = 'planted';
  o.wall = { id: _uid++, type: 'oar', side: o.side, x: x, y: y, hp: OAR.hp, maxHp: OAR.hp, armor: 'batiment', age: 0, flash: 0, dead: false };
  world.walls.push(o.wall); addShake(2); return { ok: true };
}
/* The player takes it back, to plant it further: a few seconds without shelter. */
function liftOar(world) {
  const o = world.oar; if (!o || o.quest || o.state !== 'planted') return { ok: false, why: '' };
  o.wall.dead = true; o.wall = null; o.state = 'down'; o.cut = false; o.wait = OAR.lift; return { ok: true };
}
/* The oar a wave runs into, if there is one ahead of it (updateWorld). */
function oarAhead(world, wv) {
  const o = world.oar; return o && o.state === 'planted' && o.side !== wv.side && !o.wall.dead && (o.x - wv.x) * wv.dir >= 0 && (wv.end - o.x) * wv.dir >= 0 ? o : null;
}
/* The wave falls back on the god's own creatures around the oar: a share of their life, and a stun. */
function breakOnOar(world, wv, o) {
  const B = OAR.splash; o.broken++; fxRing(o.x, o.y - 6, '#BFE6F2', B.r);
  for (const u of world.units) if (!u.dead && u.side === wv.side && Math.abs(u.x - o.x) <= B.r) {
    damage(world, u, u.maxHp * B.hurt / typeMult('divine', u.armor), 'divine');
    if (!u.dead) applyStatus(u, { tag: 'rame', kind: 'etourdi', rooted: true, disarmed: true, dur: B.stun });
  }
}
/* Before updateWorld, at every step. */
function updateOar(world, dt) {
  const o = world.oar; if (!o || world.state !== 'playing') return;
  if (!o.quest) {
    if (o.state === 'planted' && o.wall.dead) { o.state = 'down'; o.cut = true; o.wall = null; o.wait = OAR.again; }
    else if (o.state === 'down' && (o.wait -= dt) <= 0) o.state = 'hand';
    return;
  }
  if (o.state === 'carried') {
    const u = o.holder; o.x = u.x; o.y = u.y; o.far = Math.max(o.far, oarWay(world));
    const foe = world.players[opposite(o.side)].sanctuaire;
    if (!u.dead && Math.abs(foe.x - o.x) <= o.foot) { o.state = 'done'; o.holder = null; u.bears = 0; world.players[o.side].tally.oar = 1; return; }
    if (u.dead || world.units.indexOf(u) < 0) {   // it falls where its bearer falls ; in the river, Poseidon takes it back to where it came from
      o.holder = null; o.lost++; o.wet = inRiver(o.x); o.state = 'ground';
      if (o.wet) { const s = world.players[o.side].sanctuaire; o.state = 'home'; o.x = s.x + (o.side === 'left' ? 1 : -1) * OAR.home; o.y = LANE_Y; }
    }
  } else if (o.state === 'ground') {   // the first of the player's creatures to walk over it picks it up
    let best = null, bd = OAR.pick;
    for (const u of world.units) { if (u.dead || u.side !== o.side || !u.creatureId || u.type || u.spectral) continue; const d = groundDist(u, o.x, o.y); if (d < bd) { bd = d; best = u; } }
    if (best) { o.holder = best; best.bears = OAR.guard; o.state = 'carried'; }
  }
}
