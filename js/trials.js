/* =====================================================================
 * Myths Fight — trials.js
 * « Défi des dieux » (docs/20): to win a divine power, one faces the god who holds it. A real game with the player's own deck, against a god
 * who plays his pantheon and strikes with his power, for free and at his own rhythm. Lasting until the end of the count wins the power (`hold`) ; against Poseidon, one blow on his Sanctuary (`touch`) ; against Hapy, the right measure of his river (`pails`): laid on his altar. One jar filled by eye, or, after his quest, two jars and a volunteer who must live ; against the gods of the three other skies, a challenge of their own (`feat`, js/feats.js).
 * Deterministic simulation only: no drawing, no input. Screens and texts: js3d/trials-ui.js. Powers won: js/decks.js (MFCollection).
 *
 * The trials themselves are numbers: TRIALS, in js/data.js.
 * ===================================================================== */
const TRIAL_RETRY = 1;   // s: a god who finds nobody worth his power looks again

/* Turns a new world (makeWorld, with cards) into a trial: the god is the right side. `pieces`: of the quest that helps against him (QUESTS), if there is one.
 * won(i): powers the player won; the others stay out, and so do their cards, even those lent to everyone until their pantheon has trials.
 * again: a trial already won, played anew ; pick: the goddess chosen in the Judgement, against Eris (js/judgement.js). */
function startTrial(world, def, pieces, won, again, pick) {
  const me = world.players.left, god = world.players.right;
  world.trial = { def: def, t: 0, strike: def.first, casts: 0, aegis: 0 };
  me.evolveCut = god.evolveCut = me.zeal = god.zeal = 0;   // the challenges are tuned apart
  me.lesson = true;   // the MAX button of the debug mode has no effect here (spellsDebug, sim.js)
  if (god.cards) { initCards(god, 1 + Math.floor(world.rng() * 1e9), god.cards.deck.filter((l) => l.kind !== 'pouvoir')); aiFirstHand(god); }   // no other power in his deck
  barPowers(god, (i) => i === def.power); god.unlocked[def.power] = true;   // the ranks above his first one: godLevel
  if (me.statMax) aiPoints(god, me, 1);   // a god has as many points as his challenger placed
  if (me.trees) aiTrees(god, me, 1, 1 + god.cards.deck.length);   // and his lineage cards are as high
  const help = Object.values(QUESTS).find((q) => q.trial === def.id);
  if (help && pieces && !help.lessons) { if (help.strikes) world.trial.aegis = help.strikes * pieces; else if (help === QUESTS.rame) startOarTrial(world, 'left'); else startJudgedTrial(world, pick); me.gold += help.gold * pieces; }
  if (won) {
    barPowers(me, won);
    const lines = me.cards ? me.cards.deck.filter((l) => l.kind !== 'pouvoir' || !me.barred[l.ref]) : [];
    if (me.cards && lines.length < me.cards.deck.length) initCards(me, 1 + Math.floor(world.rng() * 1e9), lines);
  }
  if (def.unbroken) god.sanctuaire.unbroken = true;   // his pyramid cannot fall (damage, js/sim.js)
  if (def.pails) { me.gold += PAILS.gold * (pieces || 0); if (again || pieces >= help.pieces.length) startPails(world, again); else startJar(world, pieces || 0); }   // what each lesson of the quest brings: js/pails.js
  if (def.feat) startFeat(world, def, again, pieces);
  godLevel(world);
}
/* His power grows with time. */
function godLevel(world) {
  const T = world.trial, D = T.def, god = world.players.right, lvl = D.level + (D.grow ? Math.floor(T.t / D.grow) : 0) + ((world.feat && world.feat.more) || 0);
  if (D.power !== 0) { god.powerLvls[D.power] = Math.min(CFG.powerUp.maxLvl, lvl) - 1; return; }
  god.godLvl = lvl; const at = CFG.god.ranks[god.faction]; if (at) for (const i of wonderRanks(god.faction, 0)) god.unlocked[i] = lvl >= at[powerRank(powerDef(god, i)) - 1];
}
/* The power he strikes with next: the Storm replaces the Lightning as soon as his level opens it. */
function godPower(world) {
  const D = world.trial.def, god = world.players.right, list = FACTIONS[god.faction].powers;
  let best = D.power; list.forEach((pw, i) => { if (D.power === 0 && wonderOf(god.faction, i) === 0 && powerUnlocked(god, i)) best = i; });
  return best;
}
/* Where he strikes: the thickest crowd, the strongest creature with neighbours for the apple, anywhere for the wave if it reaches enough of them. Null: nobody worth it. */
function godAim(world, idx) {
  const god = world.players.right, foes = foesOf(world, 'right'), d = powerDef(god, idx), R = d.radius, min = world.trial.def.min;
  if (d.behavior === 'tsunami') {
    const far = waveReach(divinePowerLvl(god, idx)) * Math.abs(world.players.left.sanctuaire.x - god.sanctuaire.x), hit = foes.filter((u) => Math.abs(u.x - god.sanctuaire.x) <= far);
    return hit.length >= min ? hit[0] : null;
  }
  const crowd = new Map(foes.map((u) => [u, foes.filter((o) => groundDist(o, u.x, u.y) <= R).length])), ok = foes.filter((u) => crowd.get(u) >= min);
  return ok.sort((a, b) => (d.behavior === 'discorde' ? (b.rankNum || 1) - (a.rankNum || 1) : 0) || crowd.get(b) - crowd.get(a) || a.id - b.id)[0] || null;
}
/* A power that stays lit (the flood of Hapy): paid by nobody, for `last` seconds, then again after `every`. */
function floodOn(world) {
  const T = world.trial, D = T.def, god = world.players.right, lit = !!god.toggles[D.power];
  if (T.strike > 0) { god.faveur = lit ? faveurMax(god) : 0; return; }
  const at = !lit && powerDef(god, D.power).targeted ? godAim(world, D.power) : null; if (!lit && powerDef(god, D.power).targeted && !at) { T.strike = TRIAL_RETRY; T.seeks = true; return; }
  T.seeks = false; god.faveur = lit ? 0 : faveurMax(god); toggleDivine(world, god, D.power, at ? at.x : null, LANE_Y); T.strike = lit ? D.every - D.last : D.last; if (!lit) T.casts++;
}
/* A power that never goes out: the shield of Osiris, the anger of Sekhmet. */
function keepLit(world) { const god = world.players.right, i = world.trial.def.power; god.faveur = faveurMax(god); if (!god.toggles[i]) toggleDivine(world, god, i); }
/* The Aegis of Athena (docs/20): a strike she turns back falls on the thickest crowd of the god's own army, as one bolt of the same strength. */
function mirrorStrike(world, idx, from) {
  const god = world.players.right, d = powerDef(god, 0), crit = divinePowerLvl(god, 0) >= 3, dmg = divineDmgVal(god, idx) * (crit ? 2 : 1), R = d.radius * (crit ? 1.5 : 1), foes = foesOf(world, 'left');
  const crowd = (u) => foes.filter((o) => groundDist(o, u.x, u.y) <= R).length, at = foes.map((u) => [crowd(u), u]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id)[0];
  fxRing(from.x, from.y - 6, '#FFD97A', 34);
  if (at) queueStrike(world, 'left', at[1].x, at[1].y, dmg, R, crit, 0, null);
}
/* Before updateWorld, at every step: the god's strikes, then the count. His Sanctuary can fall like any other, and that wins too, but not against Hapy, Osiris and Ra. */
function updateTrial(world, dt) {
  const T = world.trial, D = T.def, god = world.players.right;
  if (world.state !== 'playing') return;
  T.t += dt; T.strike -= dt; god.gold += (D.gold || 0) * dt; godLevel(world);
  if (T.judged) { world.players.left.gold += T.judged.gold * dt; god.gold += T.judged.tribute * dt; }
  if (D.lit) keepLit(world); else if (D.last) floodOn(world); else if (!D.own && T.strike <= 0) {
    const idx = godPower(world), at = godAim(world, idx); T.strike = TRIAL_RETRY; T.seeks = true;
    if (at && T.aegis > 0) { mirrorStrike(world, idx, at); T.aegis--; T.strike = D.every; T.casts++; T.seeks = false; }
    else if (at && T.judged && T.judged.charm) { charmAround(world, at); T.strike = D.every; T.casts++; T.seeks = false; }   // Aphrodite
    else if (at) { god.powerCd[idx] = 0; god.faveur = divineCost(god, idx); if (castDivine(world, god, idx, at.x, at.y).ok) { T.strike = D.every; T.casts++; T.seeks = false; } }
  }
  if (!D.last && !D.lit) god.faveur = 0;   // the AI never casts by itself
  if (D.pails) { const end = world.jar ? updateJar(world, dt) : updatePails(world, dt); if (end) { world.state = 'over'; world.winner = end === 'won' ? 'left' : 'right'; T.fallen = end === 'lost'; } }
  else if (D.feat) { const end = updateFeat(world, dt); if (end) { world.state = 'over'; world.winner = end === 'won' ? 'left' : 'right'; T.fallen = end === 'lost'; } }
  else if (D.touch) {   // the challenge of Poseidon: one blow of a creature on his Sanctuary
    const a = world.players.left.sanctuaire.x, b = god.sanctuaire.x; T.near = 0;
    for (const u of world.units) if (!u.dead && u.side === 'left' && u.creatureId) T.near = Math.max(T.near, Math.min(1, (u.x - a) / (b - a)));
    T.best = Math.max(T.best || 0, T.near);
    if (god.sanctuaire.touched) { world.state = 'over'; world.winner = 'left'; }
  } else if (T.t >= D.hold) { world.state = 'over'; world.winner = 'left'; }
}
