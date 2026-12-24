/* =====================================================================
 * Myths Fight — oar.js
 * « La Rame d'Ulysse » (docs/20): the quest that helps against Poseidon, told by Tiresias in the Odyssey. Two halves, one object and the same gestures:
 *  - in the Arena, it must be carried to the edge of the enemy's camp, where nobody knows the sea ;
 *  - against Poseidon, planted, it breaks the waves: a shelter that goes forward with the army.
 * world.oar.state: 'home' (by the player's Sanctuary) → 'carried' by a creature that does not fight ⇄ 'planted' where the player says so ; any creature near it
 * can then take it further. Its bearer dead, or cut down by the enemy, it goes back 'home'. 'done': delivered in the Arena.
 * Deterministic simulation only: no drawing, no input, no world.rng. Numbers: QUESTS.rame (js/data.js). Screens and texts: js3d/oar3d.js, js3d/trials-ui.js.
 * Planted, it is an entity of world.walls (type 'oar') that stops nobody: the enemy can cut it down like a wall.
 * ===================================================================== */
const OAR = QUESTS.rame;

function makeOar(world, side, quest) { const o = world.oar = { quest: quest, side: side, wall: null, holder: null, far: 0, lost: 0, cut: 0, broken: 0 }; oarHome(world); return o; }
function oarHome(world) { const o = world.oar, s = world.players[o.side].sanctuaire; o.holder = null; o.wall = null; o.state = 'home'; o.x = s.x + (o.side === 'left' ? 1 : -1) * OAR.home; o.y = LANE_Y; }
/* A game of the Arena in which the oar is waiting by the player's Sanctuary. tries: earlier games in which it was carried and not delivered. */
function startOarQuest(world, side, tries) { makeOar(world, side, true).foot = Math.min(OAR.footMax, OAR.foot + OAR.nearer * (tries || 0)); }
/* The trial of Poseidon, for a player who has the oar. */
function startOarTrial(world, side) { makeOar(world, side, false); }

/* 0 at the player's Sanctuary, 1 where the oar is delivered. */
function oarWay(world) {
  const o = world.oar, a = world.players[o.side].sanctuaire.x, b = world.players[opposite(o.side)].sanctuaire.x;
  return clamp(Math.abs(o.x - a) / (Math.abs(b - a) - (o.foot || 0)), 0, 1);
}
/* Can this creature take the oar? From the Sanctuary, any of the player's that has not reached the river ; once planted, those that pass near it. */
function canTakeOar(world, u) {
  const o = world.oar; if (!o || !u || u.dead || !u.creatureId || u.type || u.spectral || u.side !== o.side) return false;
  if (o.state === 'planted') return groundDist(u, o.x, o.y) <= OAR.reach;
  return o.state === 'home' && (MAP_W / 2 - u.x) * (o.side === 'left' ? 1 : -1) > OAR.river;
}
/* Of the creatures near the planted oar, the one with the most life left. Null: nobody within reach. */
function oarTaker(world) {
  let best = null; if (world.oar && world.oar.state === 'planted') for (const u of world.units) if (canTakeOar(world, u) && (!best || u.hp > best.hp)) best = u;
  return best;
}
function giveOar(world, u) {
  const o = world.oar;
  if (!canTakeOar(world, u)) { if (o && o.state === 'planted') return { ok: false, why: 'Trop loin de la rame' }; return { ok: false, why: 'Choisissez une créature encore de votre côté de la rivière' }; }
  if (o.wall) { o.wall.dead = true; o.wall = null; }
  o.holder = u; u.bears = OAR.guard; o.state = 'carried'; o.x = u.x; o.y = u.y; return { ok: true };
}
/* The bearer plants it where it stands, and fights again. */
function plantOar(world) {
  const o = world.oar; if (!o || o.state !== 'carried' || o.holder.dead) return { ok: false, why: '' };
  const u = o.holder; u.bears = 0; o.holder = null; o.x = u.x; o.y = u.y; o.state = 'planted';
  o.wall = { id: _uid++, type: 'oar', side: o.side, x: o.x, y: o.y, hp: OAR.hp, maxHp: OAR.hp, armor: 'batiment', age: 0, flash: 0, dead: false };
  world.walls.push(o.wall); addShake(2); return { ok: true };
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
function updateOar(world) {
  const o = world.oar; if (!o || world.state !== 'playing') return;
  if (o.state === 'planted' && o.wall.dead) { o.cut++; oarHome(world); }
  if (o.state !== 'carried') return;
  const u = o.holder; if (u.dead || world.units.indexOf(u) < 0) { o.lost++; oarHome(world); return; }
  o.x = u.x; o.y = u.y; o.far = Math.max(o.far, oarWay(world));
  if (o.quest && Math.abs(world.players[opposite(o.side)].sanctuaire.x - o.x) <= o.foot) { o.state = 'done'; o.holder = null; u.bears = 0; world.players[o.side].tally.oar = 1; }
}
