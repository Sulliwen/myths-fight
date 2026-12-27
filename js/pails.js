/* =====================================================================
 * Myths Fight — pails.js
 * « Les jarres » (docs/20): the challenge of Hapy, god of the flood. Two empty jars stand by the player's Sanctuary, and a volunteer: a Conscript without spear or shield, who does not fight.
 * He takes one to the river, on his head, to fill it to the brim or to empty it, whatever it holds, and comes back ; at the Sanctuary he may pour one into the other.
 * The trial is won when a pail holds exactly the measures the god asks for. There is only one volunteer: his death loses the trial.
 * world.pails.state: 'home' (waiting for a word) → 'out' → 'work' (at the river) → 'back' → 'home' ; 'pour'.
 * Deterministic simulation only: no drawing, no input. Numbers: PAILS (js/data.js). Screens and texts: js3d/pails3d.js, js3d/trials-ui.js.
 * ===================================================================== */
function startPails(world, again) {
  const set = PAILS.sets[again ? 1 + Math.floor(world.rng() * (PAILS.sets.length - 1)) : 0];
  world.pails = { side: 'left', caps: set.slice(0, 2), want: set[2], hold: [0, 0], state: 'home', i: 0, full: false, left: 0, who: null, trips: 0 };
  volunteer(world);
}
/* Where the volunteer takes each pail, and where he fills it: on the road, which creatures never leave. */
function pailSpot(world, i) { const p = world.pails, s = world.players[p.side].sanctuaire, fx = p.side === 'left' ? 1 : -1; return { x: s.x + fx * (PAILS.home + i * PAILS.gap), y: LANE_Y - 12 }; }
function pailBank(world) { return { x: MAP_W / 2 + (world.pails.side === 'left' ? -1 : 1) * PAILS.bank, y: LANE_Y - 12 }; }
/* The one and only: a Conscript of Khemet, the sky of this trial. */
function volunteer(world) {
  const p = world.pails, at = pailSpot(world, 0), ref = PAILS.who;
  spawnUnit(world, { side: p.side, defId: ref, creatureId: BUILDING_DEFS[ref].creatureId, rankNum: 1, x: at.x, y: at.y }, { dx: 0, dy: at.y - LANE_Y });
  const u = p.who = world.units[world.units.length - 1]; u.x = at.x; u.y = at.y; u.maxHp = u.hp = PAILS.hp; u.speed = PAILS.speed; u.bears = PAILS.guard; u.errand = at; p.state = 'home';
}
const pailHome = (world) => !!world.pails && world.state === 'playing' && world.pails.state === 'home';
/* Every move that changes something is allowed. Why this one is not, or '': to the river, to fill the jar (`full`) or to empty it ; or into the other jar. */
function sendRefusal(world, i, full) { const p = world.pails; return !pailHome(world) ? 'Le volontaire est occupé' : full ? (p.hold[i] === p.caps[i] ? 'Cette jarre est déjà pleine' : '') : p.hold[i] ? '' : 'Cette jarre est déjà vide'; }
function pourRefusal(world, i) { const p = world.pails; return !pailHome(world) ? 'Le volontaire est occupé' : !p.hold[i] ? 'Cette jarre est vide : rien à verser' : p.hold[1 - i] === p.caps[1 - i] ? "L'autre jarre est déjà pleine" : ''; }
function sendPail(world, i, full) {
  const why = sendRefusal(world, i, full); if (why) return { ok: false, why: why };
  const p = world.pails; p.i = i; p.full = !!full; p.state = 'out'; p.who.errand = pailBank(world); return { ok: true };
}
function pourPail(world, i) {
  const why = pourRefusal(world, i); if (why) return { ok: false, why: why };
  const p = world.pails; p.i = i; p.state = 'pour'; p.left = PAILS.pour; p.who.errand = pailSpot(world, i); return { ok: true };
}
/* Before updateWorld, at every step of the trial: 'won' once the right measure is there, 'lost' once the volunteer is dead, '' until then. */
function updatePails(world, dt) {
  const p = world.pails, u = p.who, there = () => Math.abs(u.x - u.errand.x) < 3;   // others may push him aside
  if (u.dead || world.units.indexOf(u) < 0) return 'lost';
  if (p.state === 'out' && there()) { p.state = 'work'; p.left = PAILS.work; }
  else if (p.state === 'work' && (p.left -= dt) <= 0) { p.hold[p.i] = p.full ? p.caps[p.i] : 0; p.state = 'back'; p.trips++; u.errand = pailSpot(world, p.i); }
  else if (p.state === 'back' && there()) p.state = 'home';
  else if (p.state === 'pour' && (p.left -= dt) <= 0) {
    const j = 1 - p.i, n = Math.min(p.hold[p.i], p.caps[j] - p.hold[j]); p.hold[p.i] -= n; p.hold[j] += n; p.state = 'home';
    return p.hold.indexOf(p.want) >= 0 ? 'won' : '';
  }
  return '';
}
