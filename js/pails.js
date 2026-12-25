/* =====================================================================
 * Myths Fight — pails.js
 * « Les seaux » (docs/20): the challenge of Hapy, god of the flood. Two empty pails stand by the player's Sanctuary, and a volunteer who does not fight.
 * He takes one to the river, to fill it if it is empty or to empty it if it is full, and comes back ; at the Sanctuary he may pour one into the other.
 * The trial is won when a pail holds exactly the measures the god asks for. Killed on the way, he spills his pail ; another volunteer comes later.
 * world.pails.state: 'home' (waiting for a word) → 'out' → 'work' (at the river) → 'back' → 'home' ; 'pour' ; 'down' (no volunteer).
 * Deterministic simulation only: no drawing, no input. Numbers: PAILS (js/data.js). Screens and texts: js3d/pails3d.js, js3d/trials-ui.js.
 * ===================================================================== */
function startPails(world, again) {
  const set = PAILS.sets[again ? 1 + Math.floor(world.rng() * (PAILS.sets.length - 1)) : 0];
  world.pails = { side: 'left', caps: set.slice(0, 2), want: set[2], hold: [0, 0], state: 'home', i: 0, left: 0, who: null, trips: 0, spilt: 0 };
  volunteer(world);
}
/* Where the volunteer takes each pail, and where he fills it: on the road, which creatures never leave. */
function pailSpot(world, i) { const p = world.pails, s = world.players[p.side].sanctuaire, fx = p.side === 'left' ? 1 : -1; return { x: s.x + fx * (PAILS.home + i * PAILS.gap), y: LANE_Y - 12 }; }
function pailBank(world) { return { x: MAP_W / 2 + (world.pails.side === 'left' ? -1 : 1) * PAILS.bank, y: LANE_Y - 12 }; }
/* A soldier of the player's pantheon, the first of its starter deck. */
function volunteer(world) {
  const p = world.pails, me = world.players[p.side], at = pailSpot(world, 0), ref = CARD_DECKS[me.faction][0].ref, n = world.units.length;
  spawnUnit(world, { side: p.side, defId: ref, creatureId: BUILDING_DEFS[ref].creatureId, rankNum: 1, x: at.x, y: at.y }, { dx: 0, dy: at.y - LANE_Y });
  if (world.units.length === n) { p.state = 'down'; p.left = 1; return; }   // no room for him yet
  const u = p.who = world.units[world.units.length - 1]; u.x = at.x; u.y = at.y; u.maxHp = u.hp = PAILS.hp; u.speed = PAILS.speed; u.bears = PAILS.guard; u.errand = at; p.state = 'home';
}
const pailHome = (world) => !!world.pails && world.state === 'playing' && world.pails.state === 'home';
/* To the river: only an empty pail, to fill it, or a full one, to empty it. */
function canSendPail(world, i) { const p = world.pails; return pailHome(world) && (i === 0 || i === 1) && (p.hold[i] === 0 || p.hold[i] === p.caps[i]); }
function canPourPail(world, i) { const p = world.pails; return pailHome(world) && (i === 0 || i === 1) && p.hold[i] > 0 && p.hold[1 - i] < p.caps[1 - i]; }
function sendPail(world, i) {
  if (!pailHome(world)) return { ok: false, why: 'Le volontaire est occupé' };
  if (!canSendPail(world, i)) return { ok: false, why: 'Seul un seau vide ou plein va à la rivière' };
  const p = world.pails; p.i = i; p.state = 'out'; p.who.errand = pailBank(world); return { ok: true };
}
function pourPail(world, i) {
  if (!pailHome(world)) return { ok: false, why: 'Le volontaire est occupé' };
  if (!canPourPail(world, i)) return { ok: false, why: 'Rien à verser' };
  const p = world.pails; p.i = i; p.state = 'pour'; p.left = PAILS.pour; p.who.errand = pailSpot(world, i); return { ok: true };
}
/* Before updateWorld, at every step of the trial. True once the right measure is there. */
function updatePails(world, dt) {
  const p = world.pails, u = p.who, there = () => Math.abs(u.x - u.errand.x) < 3;   // others may push him aside
  if (p.state === 'down') { if ((p.left -= dt) <= 0) volunteer(world); return false; }
  if (u.dead || world.units.indexOf(u) < 0) {
    if (p.state === 'out' || p.state === 'work' || p.state === 'back') { p.hold[p.i] = 0; p.spilt++; }
    p.state = 'down'; p.left = PAILS.again; p.who = null; return false;
  }
  if (p.state === 'out' && there()) { p.state = 'work'; p.left = PAILS.work; }
  else if (p.state === 'work' && (p.left -= dt) <= 0) { p.hold[p.i] = p.hold[p.i] ? 0 : p.caps[p.i]; p.state = 'back'; p.trips++; u.errand = pailSpot(world, p.i); }
  else if (p.state === 'back' && there()) p.state = 'home';
  else if (p.state === 'pour' && (p.left -= dt) <= 0) {
    const j = 1 - p.i, n = Math.min(p.hold[p.i], p.caps[j] - p.hold[j]); p.hold[p.i] -= n; p.hold[j] += n; p.state = 'home';
    return p.hold.indexOf(p.want) >= 0;
  }
  return false;
}
