/* =====================================================================
 * Myths Fight — pails.js
 * « Les jarres » (docs/20): the challenge of Hapy, god of the flood. Two empty jars stand by the player's Sanctuary, and a volunteer: a Conscript without spear or shield, who does not fight.
 * He takes one to the river, on his head, to fill it to the brim or to empty it, whatever it holds, and comes back ; at the Sanctuary he may pour one into the other.
 * Once a jar holds exactly the litres the god asks for, he carries it over the bridge, to the altar before the pyramid: that wins the trial. There is only one volunteer: his death loses it.
 * world.pails.state: 'home' (waiting for a word) → 'out' → 'work' (at the river) → 'back' → 'home' ; 'pour' ; 'offer' → 'set' (the god measures).
 * Before the last lesson of « Le porteur d'eau » (QUESTS.porteur), nobody can count like this: « La jarre », at the end of this file. One jar, and the eye of any soldier, or of the volunteer from the first lesson on.
 * Deterministic simulation only: no drawing, no input. Numbers: PAILS, JAR (js/data.js). Screens and texts: js3d/pails3d.js, js3d/trials-ui.js.
 * ===================================================================== */
function startPails(world, again) {
  const set = PAILS.sets[again ? 1 + Math.floor(world.rng() * (PAILS.sets.length - 1)) : 0];
  world.pails = { side: 'left', caps: set.slice(0, 2), want: set[2], hold: [0, 0], state: 'home', i: 0, full: false, left: 0, who: null, trips: 0, stay: false, given: null };
  world.pails.who = volunteer(world, pailSpot(world, 0), PAILS.swift);
}
/* Where the volunteer takes each pail, and where he fills it: on the road, which creatures never leave. */
function pailSpot(world, i) { const p = world.pails, s = world.players[p.side].sanctuaire, fx = p.side === 'left' ? 1 : -1; return { x: s.x + fx * (PAILS.home + i * PAILS.gap), y: LANE_Y - 12 }; }
function pailBank(world) { return { x: MAP_W / 2 + (world.pails.side === 'left' ? -1 : 1) * PAILS.bank, y: LANE_Y - 12 }; }
/* The one and only: a Conscript of Khemet, the sky of this trial. */
function volunteer(world, at, speed) {
  const ref = PAILS.who;
  spawnUnit(world, { side: 'left', defId: ref, creatureId: BUILDING_DEFS[ref].creatureId, rankNum: 1, x: at.x, y: at.y }, { dx: 0, dy: at.y - LANE_Y });
  const u = world.units[world.units.length - 1]; u.x = at.x; u.y = at.y; u.maxHp = u.hp = PAILS.hp; u.speed = speed; u.bears = PAILS.guard; u.errand = at; return u;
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
/* To the altar of the god, with the jar that holds what he wants: the volunteer can count, he does not leave with another one. */
function offerRefusal(world, i) { const p = world.pails; return !pailHome(world) ? 'Le volontaire est occupé' : p.hold[i] !== p.want ? 'Ce n\'est pas la quantité demandée' : ''; }
function offerPail(world, i) {
  const why = offerRefusal(world, i); if (why) return { ok: false, why: why };
  const p = world.pails; p.i = i; p.state = 'offer'; p.stay = false; return { ok: true };
}
function stayPail(world) { const p = world.pails; if (p.state !== 'offer') return { ok: false }; p.stay = !p.stay; return { ok: true }; }
/* Before updateWorld, at every step of the trial: 'won' once the right measure is on the altar, 'lost' once the volunteer is dead, '' until then. */
function updatePails(world, dt) {
  const p = world.pails, u = p.who, there = () => Math.abs(u.x - u.errand.x) < 3;   // others may push him aside
  if (u.dead || world.units.indexOf(u) < 0) return 'lost';
  if (p.state === 'out' && there()) { p.state = 'work'; p.left = PAILS.work; }
  else if (p.state === 'work' && (p.left -= dt) <= 0) { p.hold[p.i] = p.full ? p.caps[p.i] : 0; p.state = 'back'; p.trips++; u.errand = pailSpot(world, p.i); }
  else if (p.state === 'back' && there()) p.state = 'home';
  else if (p.state === 'pour' && (p.left -= dt) <= 0) {
    const j = 1 - p.i, n = Math.min(p.hold[p.i], p.caps[j] - p.hold[j]); p.hold[p.i] -= n; p.hold[j] += n; p.state = 'home';
  } else if (p.state === 'offer') {
    u.errand = p.stay ? { x: u.x, y: u.y } : { x: jarAltar(world), y: LANE_Y - 12 }; if (!p.stay && there()) { p.state = 'set'; p.left = JAR.pour; }
  } else if (p.state === 'set' && (p.left -= dt) <= 0) { p.given = p.hold[p.i]; return p.given === p.want ? 'won' : 'lost'; }
  return '';
}

/* --- « La jarre »: before the quest. The player hands a jar to one of his soldiers, who fills it at the river by eye, then carries it on his head over the bridge, to the altar before the pyramid of Hapy.
 * From the first lesson of the quest on (`help`), a volunteer carries it instead: his death loses the challenge ; from the second he walks faster, from the third the blows spill nothing any more.
 * Every blow he takes spills some. On the altar the god measures it: exactly what he asked for, or the challenge is lost. If the bearer dies, the jar comes home empty, for another soldier.
 * world.jar.state: 'home' → 'out' → 'fill' (at the river, waiting for the hand of the player) → 'carry' → 'set' (the god measures) ; 'fallen'. hold: tenths of a litre ; given: what he measured. --- */
function startJar(world, help) {
  const S = JAR.shape, of = (k) => S[k][0] + world.rng() * (S[k][1] - S[k][0]);
  world.jar = { side: 'left', want: JAR.want, cap: JAR.cap, hold: 0, state: 'home', who: null, stay: false, left: 0, hp: 0, dry: 0, spilt: 0, tries: 0, given: null, at: null, vol: null, steady: help >= 3, shape: { foot: of('foot'), belly: of('belly'), neck: of('neck'), at: of('at') } };
  if (help) world.jar.vol = world.jar.who = volunteer(world, jarHome(world), help >= 2 ? PAILS.swift : PAILS.speed);
}
const jarHome = (world) => ({ x: world.players.left.sanctuaire.x + PAILS.home, y: LANE_Y - 12 }), jarBank = () => MAP_W / 2 - JAR.bank, jarAltar = (world) => world.players.right.sanctuaire.x - JAR.altar;
/* Half width of the jar at the height h (0 to 1), and what it holds up to there, in tenths of a litre. */
function jarWidth(s, h) { const k = h < s.at ? h / s.at : (h - s.at) / (1 - s.at), e = k * k * (3 - 2 * k); return h < s.at ? s.foot + (s.belly - s.foot) * e : s.belly + (s.neck - s.belly) * e; }
function jarHolds(J, level) {
  const N = 200, at = Math.max(0, Math.min(1, level)) * N; let all = 0, sum = 0;
  for (let i = 0; i < N; i++) { const w = jarWidth(J.shape, (i + 0.5) / N); all += w * w; sum += w * w * Math.max(0, Math.min(1, at - i)); } return Math.round(J.cap * sum / all);
}
/* The other way round, for the eye: how high this much water stands. */
function jarLevel(J, hold) { const N = 200; let all = 0, sum = 0; for (let i = 0; i < N; i++) { const w = jarWidth(J.shape, (i + 0.5) / N); all += w * w; } for (let i = 0; i < N; i++) { const w = jarWidth(J.shape, (i + 0.5) / N), q = J.cap * w * w / all; if (sum + q >= hold) return (i + (hold - sum) / q) / N; sum += q; } return 1; }
const jarTakes = (u) => !!u && !u.dead && u.side === 'left' && !!u.creatureId && !u.type && !u.spectral && !u.bears;
function jarOrder(world, o) {
  const J = world.jar, no = (why) => ({ ok: false, why: why });
  if (o.a === 'give') {
    if (J.state !== 'home') return { ok: false, why: 'La jarre est déjà partie' }; const u = J.vol || world.units.find((q) => q.id === o.u);
    if (!J.vol && !jarTakes(u)) return { ok: false, why: 'Choisissez une de vos créatures' }; if (u.x > jarBank()) return { ok: false, why: 'Choisissez une créature encore de votre côté de la rivière' };
    J.who = u; J.state = 'out'; J.stay = false; J.hold = J.spilt = 0; J.tries++; if (!J.vol) { u.bears = JAR.guard; u.speed = JAR.speed; } return { ok: true };
  }
  if (o.a === 'fill') { if (J.state !== 'fill' || !Number.isInteger(o.n) || o.n < 0 || o.n > 1000) return no(); const n = jarHolds(J, o.n / 1000); if (!n) return { ok: false, why: 'Cette jarre est vide' }; J.hold = n; J.state = 'carry'; J.hp = J.who.hp; J.dry = 0; return { ok: true }; }
  if (o.a === 'stay') { if (J.state !== 'out' && J.state !== 'carry') return no(); J.stay = !J.stay; return { ok: true }; }
  return no();
}
/* Before updateWorld, at every step: 'won' if the god finds what he asked for, 'lost' if not, '' until then. */
function updateJar(world, dt) {
  const J = world.jar, u = J.who; if (J.vol && (J.vol.dead || !world.units.includes(J.vol))) return 'lost'; if (J.state === 'home') return '';
  if (J.state === 'fallen') { if ((J.left -= dt) <= 0) J.state = 'home'; return ''; }
  if (u.dead || !world.units.includes(u)) { J.at = { x: u.x, y: u.y }; J.who = null; J.hold = 0; J.state = 'fallen'; J.left = JAR.back; return ''; }
  J.dry -= dt; if (!J.steady && u.hp < J.hp && J.dry <= 0 && J.hold && (J.state === 'carry' || J.state === 'set')) { const n = Math.min(J.hold, JAR.drop); J.hold -= n; J.spilt += n; J.dry = JAR.gap; } J.hp = u.hp;
  const to = J.state === 'out' || J.state === 'fill' ? jarBank() : jarAltar(world); u.errand = J.stay ? { x: u.x, y: u.y } : { x: to, y: LANE_Y - 12 };
  if (J.state === 'set') { if ((J.left -= dt) > 0) return ''; J.given = J.hold; return J.hold === J.want ? 'won' : 'lost'; }
  if (!J.stay && Math.abs(u.x - to) < 3) { if (J.state === 'out') J.state = 'fill'; else if (J.state === 'carry') { J.state = 'set'; J.left = JAR.pour; } } return '';
}
