/* =====================================================================
 * Myths Fight — orders.js
 * Everything a player can ask of the simulation, as plain data (docs/08 « Ordres »): { k: kind, ... }. Creatures and buildings are
 * named by their id. The interface only goes through here, so an order can be carried out at once (solo) or sent to both computers
 * and carried out by each at the same step (online, js3d/duel.js). An order may come from the network: nothing in it is trusted.
 * ===================================================================== */
const ORDERS = (function () {
  const finite = (v) => (typeof v === 'number' && isFinite(v) ? v : undefined);
  const NO = { ok: false };
  const mine = (list, p, id) => list.find((e) => e.id === id && !e.dead && owns(p, e));
  const building = (w, p, id) => mine(w.buildings, p, id);
  const foeHome = (w, p, o) => { const c = handCard(p, o.uid); return c && c.kind === 'influence' ? w.buildings.find((b) => b.id === o.b && !b.dead) : undefined; };   // a boon or a bane may go to a building of someone else: playCard decides
  const homes = (w, p, ids) => (Array.isArray(ids) ? ids : []).map((id) => building(w, p, id)).filter(Boolean);
  const tried = (w, p, i, act) => (w.workshop ? Workshop.cast(w, p, i, act) : act());   // js/workshop.js measures it
  const power = (p, i) => (Number.isInteger(i) && powerDef(p, i) ? i : -1);
  return {
    /* Cards (docs/18) */
    card: (w, p, o) => (p.cards ? playCard(w, p, o.uid, o.b == null ? { x: finite(o.x), y: finite(o.y), facing: finite(o.facing) } : { b: building(w, p, o.b) || foeHome(w, p, o) }) : NO),
    lay: (w, p, o) => (p.cards ? layPower(w, p, o.uid, Number.isInteger(o.slot) ? o.slot : null) : NO),   // the divine draw
    burn: (w, p, o) => (p.cards ? burnCard(p, o.uid) : NO),
    pile: (w, p, o) => { if (!p.cards) return NO; chooseCardPile(p, o.pile); return { ok: true }; },
    turn: (w, p) => (p.cards ? turnDeck(p) : NO),   // a set of decks: the next one
    fragment: (w, p, o) => { const b = o.b ? building(w, p, o.b) : null; return o.b && !b ? NO : layFragment(w, p, o.i | 0, b); },   // harmony of the spheres (docs/01) ; b = 0: the Sanctuary
    skill: (w, p, o) => (p.trees ? chooseSkill(w, p, String(o.ref), String(o.id)) : NO),   // docs/24, js/skills.js
    draw: (w, p, o) => (p.cards && CARD_PILES.indexOf(o.pile) >= 0 ? buyCard(p, o.pile) : NO),
    /* Buildings */
    build: (w, p, o) => { const x = finite(o.x), y = finite(o.y), d = Object.prototype.hasOwnProperty.call(BUILDING_DEFS, o.ref) && BUILDING_DEFS[o.ref]; return x == null || y == null || !d || d.faction !== p.faction ? NO : buyBuilding(w, p, o.ref, x, y, finite(o.facing)); },
    move: (w, p, o) => { const b = building(w, p, o.b), x = finite(o.x), y = finite(o.y); return b && x != null && y != null ? moveBuilding(w, p, b, x, y, finite(o.facing)) : NO; },   // docs/04 « Déplacer »
    evolve: (w, p, o) => evolveBuildings(w, p, homes(w, p, o.ids)),
    stat: (w, p, o) => { const b = building(w, p, o.b); return b ? upgradeStat(w, p, b, o.stat) : NO; },
    work: (w, p, o) => { const l = homes(w, p, o.ids).filter((b) => b.type === 'recruit'); return l.length ? { ok: true, paused: togglePauseAll(l) } : NO; },
    mend: (w, p, o) => setRepair(w, p, homes(w, p, o.ids).concat(o.temple ? [p.sanctuaire] : []), !!o.on),   // docs/04 « Réparer »
    muster: (w, p, o) => { const b = building(w, p, o.b); if (!b || b.type !== 'recruit') return NO; const n = o.n | 0; b.musterSize = n < CFG.muster.minSize ? 0 : Math.min(n, CFG.muster.maxSize); return { ok: true }; },
    sync: (w, p, o) => { const l = homes(w, p, o.ids).filter((b) => b.type === 'recruit'); for (const b of l) b.sync = !!o.on; return { ok: l.length > 0 }; },   // docs/04 « Sortir ensemble »
    release: (w, p, o) => ({ ok: !w.duel && forceRecruit(w, building(w, p, o.b)) }),   // developer tool
    destroy: (w, p, o) => ({ ok: playerDestroy(w, building(w, p, o.id) || mine(w.units, p, o.id)) }),
    /* Powers of the gods and of the creatures */
    cast: (w, p, o) => { const i = power(p, o.i); return i < 0 ? NO : tried(w, p, i, () => castDivine(w, p, i, finite(o.x) || 0, finite(o.y) || 0)); },
    toggle: (w, p, o) => { const i = power(p, o.i); return i < 0 ? NO : tried(w, p, i, () => toggleDivine(w, p, i)); },
    unlock: (w, p, o) => { const i = power(p, o.i); return i < 0 ? { ok: false, why: 'Pouvoir verrouillé' } : unlockPower(w, p, i); },
    deepen: (w, p, o) => { const i = power(p, o.i); return i < 0 ? NO : upgradePower(w, p, i); },
    divine: (w, p, o) => (['cooldown', 'faveur', 'regen'].indexOf(o.track) >= 0 ? upgradeDivine(w, p, o.track) : NO),
    manual: (w, p) => toggleRaManual(w, p),
    perch: (w, p, o) => { const b = o.b ? building(w, p, o.b) : null; return o.b && !b ? { ok: false, why: 'Choisissez une de vos tours' } : movePerch(w, p, b); },   // the capstone of Ra, to a tower ; b = 0: the pyramid
    sunset: (w, p) => lowerSun(w, p),   // his zenith, called back early
    aim: (w, p, o) => { const x = finite(o.x), y = finite(o.y); if (x == null || y == null) return NO; p.raAim = raClampToRange(p, x, y); return { ok: true }; },
    oar: (w, p, o) => { if (!w.oar || w.oar.side !== p.side) return NO; if (o.u != null) return giveOar(w, mine(w.units, p, o.u)); return o.plant ? plantOar(w) : NO; },   // js/oar.js
    pail: (w, p, o) => (!w.pails || w.pails.side !== p.side || (o.i !== 0 && o.i !== 1) ? NO : o.stay ? stayPail(w) : o.offer ? offerPail(w, o.i) : o.pour ? pourPail(w, o.i) : sendPail(w, o.i, !!o.full)),   // js/pails.js
    jar: (w, p, o) => (w.jar && w.jar.side === p.side ? jarOrder(w, o) : NO),   // js/pails.js, before the last lesson of the quest
    feat: (w, p, o) => actFeat(w, p, o),   // js/feats.js
    lab: (w, p, o) => (w.workshop ? Workshop.run(w, o) : NO),   // js/workshop.js
    ability: (w, p, o) => { const u = mine(w.units, p, o.u); if (!u) return { ok: false, why: 'Capacité indisponible' }; const r = castAbility(w, u, o.id, finite(o.x) || 0, finite(o.y) || 0); if (w.workshop && r.ok) w.workshop.go = true; return r; },
  };
})();

/* Carries out the order of one side. Returns what the rule answers: { ok, why?, ... }. */
function runOrder(world, side, o) {
  const p = world.players[side];
  if (!p || world.state !== 'playing' || !o || !Object.prototype.hasOwnProperty.call(ORDERS, o.k)) return { ok: false };
  world.sight = null;   // what each side sees is remembered for a step, and drawing reads it too: orders look again
  world.orderLate = world.duel ? clamp((world.tick || 0) - (o.at | 0), 0, ORDER_LATE) / 60 : 0;
  return ORDERS[o.k](world, p, o) || { ok: false };
}
/* The speed of an online match, by vote (docs/06 « Voter la vitesse »). state: { now: speed, votes: [{ who, v, n: turn of the vote }] } ; voters: the humans still playing ; who = null: only counts again.
 * More than half must ask for the same speed: both players of a duel. Asking for the present one takes one's vote back ; a vote is forgotten after PACE_VOTE turns. */
const PACE_VOTE = 300;
const paceNeed = (humans) => Math.floor(humans / 2) + 1;
function paceVote(state, who, v, voters, n) {
  let votes = state.votes.filter((o) => o.who !== who && voters.includes(o.who) && n - o.n < PACE_VOTE);
  if (who != null && voters.includes(who) && SPEED_STEPS.includes(v) && v !== state.now) votes = votes.concat({ who: who, v: v, n: n });
  const won = votes.find((o) => votes.filter((k) => k.v === o.v).length >= paceNeed(voters.length));
  return won ? { now: won.v, votes: [] } : { now: state.now, votes: votes };
}
const ORDER_LATE = 18;   // steps of travel an order is forgiven where the rhythm counts (Shiva's drum)

/* A short sum of everything that matters: two copies of a match that agree have the same one. */
function worldSum(world) {
  const f = new Float64Array(1), bits = new Uint32Array(f.buffer); let h = 2166136261;
  const add = (v) => { f[0] = +v || 0; for (let i = 0; i < 2; i++) h = Math.imul(h ^ bits[i], 16777619); h ^= h >>> 15; };
  for (const u of world.units) { add(u.id); add(u.x); add(u.y); add(u.hp); add(u.atkTimer); }
  for (const b of world.buildings) { add(b.id); add(b.x); add(b.y); add(b.hp); add(b.rankNum); add(b.spawnTimer); add(b.artefact ? b.artefact.uid : 0); add((b.reserve || 0) * 2 + (b.sync ? 1 : 0)); if (b.sway || b.ward) { add(b.sway ? b.sway.left : 0); add(b.ward || 0); } }
  for (const s of ['left', 'right']) { const p = world.players[s]; add(p.gold); add(p.faveur); add(p.sanctuaire.hp); if (p.perch) add(p.perch.x); for (const k of p.fragments || []) { add(k.b); add(k.wake); add(k.spent ? 1 : 0); } if (p.cards) { add(p.cards.drawT); add(p.cards.at); for (const c of p.cards.hand) add(c.uid); for (const s of p.cards.divine.slots) add(s ? s.cards[s.cards.length - 1].uid : 0); } for (let i = 0; i < p.powerCd.length; i++) add(p.powerLvls[i]); if (p.trees) for (const ref in p.trees) for (const id of p.trees[ref].chosen) add(Object.keys(SKILL_TREE).indexOf(id)); }
  add(world.t); return h >>> 0;
}
