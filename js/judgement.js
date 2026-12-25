/* =====================================================================
 * Myths Fight — judgement.js
 * « Le Jugement » (docs/20): the quest that helps against Eris, after the judgement of Paris. Two halves:
 *  - in the Arena, Eris throws her golden apple in the middle of the road (world.apple 'wait' → 'here' → 'done'). It goes to the camp that stays
 *    master of the place long enough ; if the enemy does, she takes it back and throws it again later ;
 *  - the player then gives it to one goddess. Against Eris, the chosen one helps, and the two others take their revenge (world.trial.judged).
 * Deterministic simulation only: no drawing, no input, no world.rng. Numbers: QUESTS.jugement (js/data.js). Screens and texts: js3d/trials-ui.js.
 * ===================================================================== */
const JUDGE = QUESTS.jugement;

/* A game of the Arena in which Eris throws her apple. tries: earlier games in which the player's camp was near it and did not get it. */
function startAppleQuest(world, side, tries) {
  world.apple = { side: side, state: 'wait', left: JUDGE.first, x: MAP_W / 2, y: LANE_Y, held: 0, far: 0, lost: 0, need: Math.max(JUDGE.needMin, JUDGE.need - JUDGE.easier * (tries || 0)), mine: 0, foes: 0 };
}
/* Before updateWorld, at every step. held: seconds of mastery, up for the player's camp and down for the enemy's ; it stands still while both are there, or nobody. */
function updateApple(world, dt) {
  const a = world.apple; if (!a || world.state !== 'playing' || a.state === 'done') return;
  if (a.state === 'wait') { if ((a.left -= dt) <= 0) { a.state = 'here'; a.held = 0; addShake(3); fxBurst(a.x, a.y, '#FFD97A', 26, 80); } return; }
  a.mine = a.foes = 0;
  for (const u of world.units) if (!u.dead && u.creatureId && !u.type && !u.spectral && groundDist(u, a.x, a.y) <= JUDGE.r) { if (u.side === a.side) a.mine++; else a.foes++; }
  if (a.mine && !a.foes) a.held += dt; else if (a.foes && !a.mine) a.held -= dt;
  a.far = Math.max(a.far, a.held / a.need);
  if (a.held >= a.need) { a.state = 'done'; world.players[a.side].tally.apple = 1; }
  else if (a.held <= -JUDGE.lose) { a.state = 'wait'; a.left = JUDGE.again; a.lost++; }
}
/* The trial of Eris, for a player who gave the apple to `pick`. What each goddess brings, or costs when she was not chosen. */
function startJudgedTrial(world, pick) {
  const G = JUDGE.goddesses, me = world.players.left, god = world.players.right; if (!G[pick]) return;
  const J = world.trial.judged = { pick: pick, gold: 0, tribute: 0, charm: 0, longer: 0 };
  if (pick === 'hera') { J.gold = G.hera.gold; J.tribute = -G.hera.gold; } else J.tribute = G.hera.tribute;   // taken from Eris
  if (pick === 'athena') { me.might = G.athena.might; me.guard = G.athena.guard; } else god.might = G.athena.wrath;
  if (pick === 'aphrodite') J.charm = G.aphrodite.charm; else J.longer = G.aphrodite.longer;
}
/* Aphrodite turns the apple of Eris into a token of love: nobody quarrels, and the creatures of Eris all around lay down their arms for a while. */
function charmAround(world, at) {
  const J = world.trial.judged, R = JUDGE.goddesses.aphrodite.r; J.charmed = (J.charmed || 0) + 1; fxRing(at.x, at.y - 6, '#FFB3C7', R);
  for (const u of world.units) if (!u.dead && u.side === 'right' && !u.type && groundDist(u, at.x, at.y) <= R) applyStatus(u, { tag: 'aphrodite', kind: 'etourdi', rooted: true, disarmed: true, dur: J.charm });
}
