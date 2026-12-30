/* =====================================================================
 * Myths Fight — judgement.js
 * « Le Jugement » (docs/20), after the judgement of Paris: the last lesson of Delphi against Eris. The player gives the golden apple to one goddess. Against Eris, the chosen one helps, and the two others take their revenge (world.trial.judged).
 * Deterministic simulation only: no drawing, no input, no world.rng. Numbers: QUESTS.jugement (js/data.js). Page: js3d/judgement3d.js.
 * ===================================================================== */
const JUDGE = QUESTS.jugement;

/* The trial of Eris, for a player who gave the apple to `pick`. What each goddess brings, or costs when she was not chosen. */
function startJudgedTrial(world, pick) {
  const G = JUDGE.goddesses, me = world.players.left, god = world.players.right; if (!G[pick]) return;
  const J = world.trial.judged = { pick: pick, gold: 0, tribute: 0, charm: 0, longer: 0, swell: 1 };
  if (pick === 'hera') { J.gold = G.hera.gold; J.tribute = -G.hera.gold; } else J.tribute = G.hera.tribute;   // taken from Eris
  if (pick === 'athena') { me.might = G.athena.might; me.guard = G.athena.guard; J.swell = G.athena.swell; } else god.might = G.athena.wrath;
  if (pick === 'aphrodite') J.charm = G.aphrodite.charm; else J.longer = G.aphrodite.longer;
}
/* Aphrodite turns the apple of Eris into a token of love: nobody quarrels, and the creatures of Eris all around lay down their arms for a while, and the golden apple on the road shrinks. */
function charmAround(world, at) {
  const J = world.trial.judged, R = JUDGE.goddesses.aphrodite.r; J.charmed = (J.charmed || 0) + 1; fxRing(at.x, at.y - 6, '#FFB3C7', R);
  for (const u of world.units) if (!u.dead && u.side === 'right' && !u.type && groundDist(u, at.x, at.y) <= R) applyStatus(u, { tag: 'aphrodite', kind: 'etourdi', rooted: true, disarmed: true, dur: J.charm });
  const F = world.feat; if (F && F.kind === 'pomme') FEAT_RULES.pomme.grow(F, -JUDGE.goddesses.aphrodite.shrink);
}
