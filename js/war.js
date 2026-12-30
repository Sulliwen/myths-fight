/* =====================================================================
 * Myths Fight — war.js
 * Matches with several roads and more than two players (docs/06 §2bis): 2 v 2, 3 v 3, 2 v 1, 1 v 1 v 1.
 * A war is a list of roads. Each road is a world of sim.js, exactly like that of a duel: one player at each end, creatures that only meet those of the same road.
 * This file holds what ties them together:
 *   - a seat = a player: his gold, hand, Favour and powers exist once, whatever the number of roads (seat.base) ;
 *   - a view = that player on one road: his side there, his Sanctuary, his lit toggles. views[r] is what the rules of sim.js call `p` ;
 *   - a team shares one life, that of all its Sanctuaries ;
 *   - a dwelling may send its creatures to another road (order `road`).
 * Deterministic, like sim.js: it runs alike on every computer (js3d/duel.js).
 * ===================================================================== */

/* roads: seats at the left and right ends. teams: seats of each. place: where a road is drawn, in world units and radians, seen from the first one (js3d/roads3d.js).
 * oneQuota: the quotas of dwellings count both roads of a player ; `double`: the seat that stands alone against two. */
const ROAD_GAP = 36;   // between two parallel roads: their building grounds and a river
const WAR_MAPS = {
  duo:  { rows: true, seats: 4, teams: [[0, 1], [2, 3]], roads: [[0, 2], [1, 3]], place: [{ x: 0, z: 0, a: 0 }, { x: 0, z: ROAD_GAP, a: 0 }] },
  etau: { seats: 3, teams: [[0], [1, 2]], roads: [[1, 0], [0, 2]], place: [{ x: -88 * 1.05, z: 0, a: 0 }, { x: 0, z: 0, a: 0 }], double: 0, far: true },
  discorde: { seats: 3, teams: [[0], [1], [2]], roads: [[0, 1], [1, 2], [2, 0]], place: [{ x: 0, z: 26.67, a: 0 }, { x: 23.1, z: -13.34, a: 2.0943951 }, { x: -23.1, z: -13.34, a: 4.1887902 }], siege: true },
  trio: { rows: true, seats: 6, teams: [[0, 1, 2], [3, 4, 5]], roads: [[0, 3], [1, 4], [2, 5]], place: [{ x: 0, z: 0, a: 0 }, { x: 0, z: ROAD_GAP, a: 0 }, { x: 0, z: 2 * ROAD_GAP, a: 0 }] },
};
const WAR = {
  life: 1000,                                   // of a Sanctuary ; a team adds up those of its players. « à équilibrer »
  double: 2, swift: 2,                          // the player alone against two: `double`, all the gold ; `swift`, free draws, Favour and recharge of the powers. « à équilibrer »
  siege: { reach: 120, ward: 2 / 3 },           // 1 v 1 v 1: a Sanctuary with both rivals this close takes this share of the damage. « à équilibrer »
  ai: { every: 8, help: 3, calm: 0, share: 0.5 },   // an AI looks at the roads every so many seconds ; sends this share of her dwellings to an ally overrun by `help` creatures
};
/* What belongs to a player on one road only ; all the rest is shared by the views of a seat. */
const VIEW_OWN = { side: 1, sanctuaire: 1, toggles: 1, raPhase: 1, raPhaseT: 1, raDmgT: 1, raManual: 1, raAim: 1, fury: 1, worn: 1, osirisT: 1, guest: 1, away: 1, ai: 1 };
function makeView(base, own) {
  const blank = makePlayer(own.side, base.isAI, base.faction, base.aiLevel), mine = {};
  for (const k in VIEW_OWN) mine[k] = k in own ? own[k] : blank[k];
  return new Proxy(base, { get: (b, k) => (VIEW_OWN[k] === 1 ? mine[k] : b[k]), set: (b, k, v) => { if (VIEW_OWN[k] === 1) mine[k] = v; else b[k] = v; return true; } });
}

const warTeam = (map, seat) => map.teams.findIndex((t) => t.includes(seat));
const warRoads = (map, seat) => map.roads.map((r, i) => (r.includes(seat) ? i : -1)).filter((i) => i >= 0);   // the roads this seat holds an end of
const warHome = (map, seat) => warRoads(map, seat)[0];
/* All the buildings of a player, on his roads and on those of his allies. */
function warBuildings(war, seat) { return war.roads.reduce((l, w) => l.concat(w.buildings.filter((b) => b.seat === seat)), []); }
const warView = (war, seat, road) => war.seats[seat].views[road] || null;

/* players[seat] = { faction, ai: level or '', cards, points, trees } ; an AI without `cards` makes her own deck. */
function makeWar(seed, kind, players, opts) {
  const map = WAR_MAPS[kind]; opts = opts || {}; _uid = 1; seed = seed || 1;
  const war = { kind: kind, map: map, t: 0, tick: 0, state: 'playing', winner: -1, seats: [], roads: [], teams: [], fog: !!opts.fog, people: players.filter((p) => !p.ai).length, human: players.findIndex((p) => !p.ai) };
  war.teams = map.teams.map((seats) => ({ seats: seats, hp: WAR.life * Math.max(seats.length, ...seats.map((s) => warRoads(map, s).length * (map.double === s ? 1 : 0))), out: false, rung: [] }));
  for (const t of war.teams) t.max = t.hp;
  /* One Sanctuary at each end of a road, all with the life of the team. */
  const sanctuary = (r, side) => {
    const seat = map.roads[r][side === 'left' ? 0 : 1], team = war.teams[warTeam(map, seat)], s = makePlayer(side, false, players[seat].faction).sanctuaire;
    delete s.hp; delete s.maxHp;
    Object.defineProperty(s, 'hp', { get: () => team.hp, set: (v) => { team.hp = v; }, enumerable: true }); Object.defineProperty(s, 'maxHp', { get: () => team.max, enumerable: true });
    s.seat = seat; return s;
  };
  const sancs = map.roads.map((_, r) => ({ left: sanctuary(r, 'left'), right: sanctuary(r, 'right') }));
  for (let i = 0; i < map.seats; i++) {
    const d = players[i], held = warRoads(map, i), sideOn = (r) => (map.roads[r][0] === i ? 'left' : 'right'), first = held[0];
    const base = makePlayer(sideOn(first), !!d.ai, d.faction, d.ai || 'mythique'), team = warTeam(map, i);
    base.seat = i; base.duel = true; base.sanctuaire = sancs[first][base.side]; base.guest = base.away = false; base.rung = war.teams[team].rung;   // the thresholds of a shared life are crossed once (harmony of the spheres, docs/01)
   
    if (map.double === i) { base.double = WAR.double; base.swift = WAR.swift; base.gold = Math.round(base.gold * WAR.double); }
    const seat = { i: i, team: team, base: base, held: held, views: map.roads.map(() => null), out: false, think: 2 + i };
    for (const r of held) seat.views[r] = r === first ? base : makeView(base, { side: sideOn(r), sanctuaire: sancs[r][sideOn(r)], guest: false, away: true });
    /* On the road of an ally: he may cast and build there too. */
    map.roads.forEach((ends, r) => { const k = ends.findIndex((s) => s !== i && warTeam(map, s) === team); if (!seat.views[r] && k >= 0) { const side = k ? 'right' : 'left'; seat.views[r] = makeView(base, { side: side, sanctuaire: sancs[r][side], guest: true, away: true }); } });
    war.seats.push(seat);
  }
  map.roads.forEach((ends, r) => {
    const w = makeWorld(seed + r * 7919, players[ends[0]].faction, players[ends[1]].faction, 'mythique', { duel: true, bare: true, fog: opts.fog });
    w.war = war; w.road = r; w.duel = true; w.tick = 0; w.strip = !!map.siege;   // strip: only the outer side of the road is built on, the two others are too close inside
    if (map.rows) w.lakes = { up: r > 0, down: r < map.roads.length - 1 };   // the lakes between parallel roads: no tower stands in them (towerZones, js/data.js)
    w.players = { left: war.seats[ends[0]].views[r], right: war.seats[ends[1]].views[r] };
    const guests = (side) => war.seats.filter((s) => s.views[r] && s.views[r].guest && s.views[r].side === side).map((s) => s.views[r]);
    w.crew = { left: [w.players.left].concat(guests('left')), right: [w.players.right].concat(guests('right')) };
    war.roads.push(w);
  });
  /* Cards: everyone has some. The points and the skills of an AI follow those of the first human. */
  const human = players.findIndex((d) => !d.ai), ref = (human >= 0 ? war.seats[human] : null), deal = (i) => (seed ^ Math.imul(i, 0x3E91B)) >>> 0;
  war.seats.forEach((s, i) => { const d = players[i], p = s.base; p.statMax = d.points || {}; if (d.cards) { initCards(p, deal(i), d.cards); if (d.ai) aiFirstHand(p); if (d.trees) startTrees(p, d.trees); } });
  war.seats.forEach((s, i) => {
    const p = s.base; if (players[i].cards) return;
    aiCards(p, deal(i)); if (!ref) return;
    const share = aiLevelDef(p.aiLevel).points; aiPoints(p, ref.base, share); if (ref.base.trees) aiTrees(p, ref.base, share, deal(i));
  });
  for (const s of war.seats) recomputeIncome(war.roads[s.held[0]], s.base);
  return war;
}

/* The roads where a dwelling of this seat, standing on road `from`, may send its creatures: from one of his ends to another, or between his road and that of an ally, or of two allies, right next to each other. */
function warReach(war, seat, from) {
  const views = war.seats[seat].views, own = (r) => !!views[r] && !views[r].guest;
  return war.map.roads.map((_, r) => r).filter((r) => r !== from && views[r] && !war.roads[r].shut && ((own(r) && own(from)) || war.map.far || Math.abs(r - from) === 1));
}
/* Sends the next creatures of these dwellings to road `to` ; their own road brings them back. */
function sendHomes(war, seat, from, list, to) {
  const ok = to === from ? !war.roads[from].shut : warReach(war, seat, from).includes(to); if (!ok || !list.length) return { ok: false, why: 'Cette route est hors d’atteinte' };
  for (const b of list) b.road = to === from ? undefined : to;
  return { ok: true, road: to };
}
/* A power that lives on (js/sim.js TWO_STEP) runs on one road at a time for a given player. */
function castElsewhere(world, p, kind) { return world.war.roads.some((w, r) => { const v = w !== world && warView(world.war, p.seat, r); return v && activePower(w, v.side, kind, p.seat); }); }

/* Creatures born for another road leave from the Sanctuary at its end, in rows of four. */
function moveCreatures(war) {
  const rows = {};
  war.roads.forEach((w, r) => {
    if (!w.units.some((u) => u.road != null)) return;
    const gone = w.units.filter((u) => u.road != null); w.units = w.units.filter((u) => u.road == null);
    for (const u of gone) {
      const to = war.roads[u.road], v = warView(war, u.seat, u.road), dir = v.side === 'left' ? 1 : -1, k = u.road + v.side, i = rows[k] = (rows[k] || 0) + 1;
      u.side = v.side; u.x = v.sanctuaire.x + dir * (14 + Math.floor((i - 1) / 4) * 9); u.y = LANE_Y + ((i - 1) % 4 - 1.5) * 8; u.faceX = dir; u.faceY = 0; u.formSlot = -1;
      u.road = undefined; if (u.skills) to.skilled = true; to.units.push(u);
    }
  });
}

/* How badly a side is overrun: enemies in its half of the road, minus its own creatures there. */
function warPressure(w, side) {
  const x = w.players[side].sanctuaire.x; let n = 0;
  for (const u of w.units) if (!u.dead && Math.abs(u.x - x) < MAP_W / 2) n += u.side === side ? -1 : 1;
  return n;
}
/* An AI with allies: helps the neighbour who is overrun, when her own road holds. */
function aiRoads(war, s) {
  if (s.held.length > 1) return;
  const from = s.held[0], v = s.views[from], own = war.roads[from], A = WAR.ai, press = warPressure(own, v.side), homes = own.buildings.filter((b) => !b.dead && b.type === 'recruit' && b.seat === s.i), sent = homes.filter((b) => b.road != null);
  const worst = warReach(war, s.i, from).map((r) => ({ r: r, n: warPressure(war.roads[r], s.views[r].side) })).sort((a, b) => b.n - a.n || a.r - b.r)[0]; if (!worst) return;
  if (sent.length) { const at = warPressure(war.roads[sent[0].road], s.views[sent[0].road].side); if (press >= A.help - 1 || at <= A.calm - 1) sendHomes(war, s.i, from, sent, from); return; }
  if (worst.n >= A.help && press <= A.calm && homes.length > 1) sendHomes(war, s.i, from, homes.sort((a, b) => a.rankNum - b.rankNum || a.id - b.id).slice(0, Math.floor(homes.length * A.share)), worst.r);
}

function stepWar(war, dt) {
  if (war.state !== 'playing') return;
  war.t += dt; war.tick++;
  if (war.map.siege) for (const s of war.seats) {
    const near = (r) => { const v = s.views[r]; return war.roads[r].units.some((u) => !u.dead && u.side !== v.side && Math.abs(u.x - v.sanctuaire.x) < WAR.siege.reach); };
    const both = s.held.every(near); for (const r of s.held) s.views[r].sanctuaire.ward = both ? WAR.siege.ward : 0;
  }
  for (const w of war.roads) { if (war.hook) war.hook(w.road); updateWorld(w, dt); w.tick = war.tick; }   // hook: the display wants to know which road the sounds and sparks come from
  const phase = knellPhase(war.roads[0]);   // the knell of the gods (js/sim.js): one life for each team, whatever its number of roads
  if (phase) { war.knellT = (war.knellT || 0) + dt; if (war.knellT >= CFG.knell.tick) { war.knellT -= CFG.knell.tick; knellTemples(war, phase, CFG.knell.tick, war.teams.map((t) => { const seat = war.seats[t.seats[0]]; return { sanc: seat.views[seat.held[0]].sanctuaire, stones: [].concat(...t.seats.map((s) => warBuildings(war, s))) }; })); } }
  for (const s of war.seats) {
    if (!s.base.isAI || s.out) continue;
    for (const r of s.held) if (!war.roads[r].shut) { if (war.hook) war.hook(r); updateAI(s.views[r], war.roads[r], dt); }
    if ((s.think -= dt) <= 0) { s.think += WAR.ai.every; aiRoads(war, s); }
  }
  moveCreatures(war);
  war.teams.forEach((t, i) => { if (!t.out && t.hp <= 0) fallTeam(war, i); });
  const left = war.teams.map((t, i) => (t.out ? -1 : i)).filter((i) => i >= 0);
  if (left.length < 2) endWar(war, left.length ? left[0] : -1);
}
/* A team is out: its roads close, nobody walks there any more. Dwellings left along them send their creatures to the road that remains. */
function fallTeam(war, i) {
  const t = war.teams[i]; t.out = true; for (const s of t.seats) war.seats[s].out = war.seats[s].base.out = true;
  war.map.roads.forEach((ends, r) => {
    if (!ends.some((s) => t.seats.includes(s))) return;
    const w = war.roads[r]; w.shut = true;
    for (const u of w.units) { u.faded = true; u.hp = 0; u.dead = true; } w.units = [];
    for (const k of ['projectiles', 'pendingProjectiles', 'pendingStrikes', 'pendingHits', 'pendingCatapults', 'pendingBeams', 'pendingTraits', 'pendingGazes', 'pendingRallies', 'beams', 'cries', 'gazes', 'walls', 'waves', 'powers', 'regrows']) w[k] = [];
    for (const b of w.buildings) if (t.seats.includes(b.seat)) b.dead = true; else { const f = fragmentAt(ownerOf(w, b), b.id); if (f) fragmentHome(f); }   // nobody will come here any more
  });
  for (const s of war.seats) if (!s.out) { const open = s.held.find((r) => !war.roads[r].shut); if (open != null) for (const r of s.held) if (war.roads[r].shut) for (const b of war.roads[r].buildings) if (b.type === 'recruit') b.road = open; }
}
function endWar(war, team) {
  war.state = 'over'; war.winner = team;
  war.roads.forEach((w, r) => { const ends = war.map.roads[r], k = ends.findIndex((s) => warTeam(war.map, s) === team); w.state = 'over'; w.winner = k < 0 ? null : k ? 'right' : 'left'; });
}

const HAND_ORDERS = ['lay', 'burn', 'pile', 'skill', 'draw'];   // that touch no road
/* Orders (js/orders.js) carry the road they are given on, o.r. `road` sends dwellings elsewhere ; `bot` comes from the server only: the AI takes the seat of a player who left, or gives it back. */
function runWarOrder(war, seat, o) {
  const s = war.seats[seat]; if (!s || s.out || war.state !== 'playing' || !o) return { ok: false };
  if (o.k === 'bot') { s.base.isAI = !!o.on; if (o.on) { s.base.aiLevel = 'relais'; for (const v of s.views) if (v) v.ai = v.ai || { buildT: 2.5, castT: 6, idx: 0 }; } return { ok: true }; }
  let r = Number.isInteger(o.r) && war.roads[o.r] ? o.r : s.held[0]; if (!s.views[r]) { if (!HAND_ORDERS.includes(o.k)) return { ok: false }; r = s.held[0]; }   // watching the road of others
  const w = war.roads[r], p = s.views[r];
  if (w.shut && o.k !== 'road' && p.guest) return { ok: false };
  w.sight = null; w.orderLate = clamp(war.tick - (o.at | 0), 0, ORDER_LATE) / 60;
  if (o.k === 'road') { const ids = Array.isArray(o.ids) ? o.ids : []; return sendHomes(war, seat, r, w.buildings.filter((b) => !b.dead && b.type === 'recruit' && b.seat === seat && ids.includes(b.id)), o.to); }
  if (!Object.prototype.hasOwnProperty.call(ORDERS, o.k)) return { ok: false };
  return ORDERS[o.k](w, p, o) || { ok: false };
}
/* A short sum of the whole war: copies that agree have the same one. */
function warSum(war) {
  let h = 2166136261; for (const w of war.roads) h = Math.imul(h ^ worldSum(w), 16777619);
  for (const t of war.teams) h = Math.imul(h ^ Math.round(t.hp * 64), 16777619);
  for (const w of war.roads) for (const b of w.buildings) if (b.road != null) h = Math.imul(h ^ (b.id * 8 + b.road), 16777619);
  return h >>> 0;
}
