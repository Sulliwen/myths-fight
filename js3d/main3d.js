/* =====================================================================
 * Myths Fight 3D — main3d.js
 * Boucle, HUD plein écran, entrées (raycast). Réutilise sim.js / ai.js.
 * ===================================================================== */

const sceneCanvas = document.getElementById('scene');
const hud = document.getElementById('hud');
const hctx = hud.getContext('2d');
let DPR = Math.min(2, window.devicePixelRatio || 1);

let world = makeWorld(1);
// Handle global sur le `world` courant (réassigné à chaque partie) — lu par le panneau debug d'équilibrage
// (js/debug-stats.js) pour ré-appliquer les stats éditées aux unités vivantes.
window.MF_getWorld = function () { return world; };
let last = performance.now(), gt = 0;
/* mode : 'menu' | 'faction' | 'sandbox' | 'multi' | 'options' | 'codex' | 'codextext' | 'decks' | 'collection' | 'lignee' | 'lots' | 'ways' | 'loot' | 'defis' | 'journal' | 'play' | 'pause' | 'over' */
const MFUI = { mode: 'menu', optionsFrom: 'menu', codexFrom: 'menu', codexPage: 'histoire', difficulty: 'debutant', rebinding: null, buttons: [], selected: null, group: null, lastTap: null, divineMode: null, abilityMode: null, placing: null, aim: null, facing: null, buildMenu: false, toastMsg: '', toastT: 0, hover: null, hoverPrev: null, hoverT: 0, touchHold: false, overHud: false, mx: -9999, my: -9999, nx: 0, ny: 0, touch: (typeof MFEnv !== 'undefined' && MFEnv.touch), controlledSide: 'left', sandboxLeft: 'olympe', sandboxRight: 'khemet' };
// Camp contrôlé par le joueur humain. Toujours 'left' hors Bac à sable ; en sandbox, bascule J1/J2 (Tab).
const player = () => (world.war ? War3D.me().views[world.road] || War3D.me().base : world.players[MFUI.controlledSide]);   // several roads: this player, seen from the road in focus
const isMine = (e) => owns(player(), e);
const hasWon = () => (world.war ? world.war.winner === War3D.me().team : world.winner === player().side);
function toast(m) { MFUI.toastMsg = m; MFUI.toastT = 1.7; }
/* The knell of the gods (docs/01): each bell is rung and named once. A game taken up again in the middle keeps quiet about what is past. */
const KNELL = () => [tr('Premier glas : les pierres se fendent. Plus rien ne se répare.'), tr('Deuxième glas : les vivants tombent, les plus solides en dernier.'), tr('Troisième glas : les Sanctuaires se brisent.'), tr('Le Silence : plus rien ne naît. Le dernier Sanctuaire debout l’emporte.')];
function liveKnell() {
  const n = knellPhase(world);
  if (MFUI.knellIn !== world) { MFUI.knellIn = world; MFUI.knell = n && world.t - CFG.knell.start - (n - 1) * CFG.knell.every > 1 ? n : 0; }
  if (n > MFUI.knell) { MFUI.knell = n; Sound.knell(n); addShake(3 + n); toast(KNELL()[n - 1]); MFUI.toastT = 5; }
  const el = document.getElementById('mf-knell'); if (el && el.dataset.n !== String(n)) el.dataset.n = n;
}
function refuse(m) { if (m) toast(m); Sound.error(); }   // the action is not possible: says why
/* Every order of the player goes through here (js/orders.js). `done` gets the answer of the rule: at once, or, online, when both computers carry the order out. */
function order(o, done) {
  if (MFUI.watch) { if (done) done({ ok: false }); refuse(tr('Vous regardez cette partie')); return; }   // a watcher gives no order
  MFReport.note(o.k + (o.ref ? ':' + o.ref : '')); if (world.war) o = Object.assign({ r: world.road }, o);
  if (Duel.on()) Duel.send(o, done); else { const r = world.war ? runWarOrder(world.war, War3D.seat(), Object.assign({ at: world.tick }, o)) : runOrder(world, MFUI.controlledSide, o); if (done) done(r); }
}
const idsOf = (list) => list.map((e) => e.id);

init3D(sceneCanvas); Graphics3D.apply();

// `opts.sandbox` → mode Bac à sable (or illimité, deux camps humains) ; `opts.rightFaction` fige la
// faction adverse (sinon aléatoire ≠ joueur). Nettoie les objets 3D et réinitialise l'état d'édition.
function newGame(faction, level, opts) {
  opts = opts || {}; if (!opts.tryout && !(opts.workshop && opts.world)) { Workshop.close(); tryouts = null; } MFUI.watch = !!opts.watch; if (!opts.world && !opts.watch) MFResume.drop(); MFReport.note('partie'); MFSettings.set('debugSpells', false); MFSettings.set('debugTools', false);   // Debug, then MAX, are chosen again in each game: one where it served does not count
  War3D.stop(); Emotes.reset(); for (const o of U3.values()) scene.remove(o.group); U3.clear();
  while (DEAD3.length) finishDeath(0);   // corps en train de mourir (mort jouée, render3d) de la partie précédente
  for (const o of B3.values()) scene.remove(o.group); B3.clear();
  for (const k in sanc3) scene.remove(sanc3[k].group);
  sanc3 = {}; Knell3D.clear();
  faction = FACTIONS[faction] ? faction : 'olympe';
  level = isAiLevel(level) ? level : MFUI.difficulty;
  let ai;
  if (opts.rightFaction && FACTIONS[opts.rightFaction]) ai = opts.rightFaction;
  else { ai = FACTION_IDS[(Math.random() * FACTION_IDS.length) | 0]; if (ai === faction) ai = FACTION_IDS[(FACTION_IDS.indexOf(faction) + 1) % FACTION_IDS.length]; }
  const mine = !opts.sandbox && !opts.tutorial && MFDecks.lines(faction, !!opts.trial);
  const cards = !opts.sandbox && !!CARD_DECKS[faction] && (mine || (opts.tutorial ? introLines(faction) : MFDecks.starterLines(faction)));   // docs/18 : le deck choisi, sinon celui de départ (toujours lui dans l'Introduction, qui prête la Foudre) ; une faction sans deck joue sans cartes
  const D = opts.duel;   // online: everything comes from the server, the same for both
  if (opts.war) { const W = opts.war; War3D.start(makeWar(W.seed, W.kind, W.players, { fog: W.fog }), W.you); }   // several roads (docs/06 §2bis): `world` is the one in focus
  else if (D) { world = makeWorld(D.seed, D.left, D.right, level, { duel: true, cards: D.cards, rightCards: D.rightCards, points: D.points, rightPoints: D.rightPoints, trees: D.trees, rightTrees: D.rightTrees, fog: D.fog }); world.tick = 0; }
  else if (opts.world) world = opts.world;   // taken up again (js/resume.js)
  else world = makeWorld((Math.random() * 1e9) | 0, faction, ai, level, { sandbox: !!opts.sandbox, cards: cards, points: mine ? MFDecks.limits(faction, !!opts.trial) : null, trees: opts.tutorial ? null : MFCollection.lineLevels(faction), fog: !opts.tutorial && !opts.trial && MFSettings.get('fogOfWar') });
  const plain = !opts.war; if (opts.workshop && !opts.world) Workshop.start(world); if (opts.tryout) world.tryout = world.debugged = true;   // tryout: it opens nothing, gives nothing, and is not kept (docs/06 §1quater)
  world.tutorial = !!opts.tutorial; if (opts.tutorial) for (const s of ['left', 'right']) world.players[s].evolveCut = world.players[s].zeal = 0;
  Tutorial.reset(world.tutorial);
  if (opts.trial) { const def = trialsOf(ai)[opts.trial.index], quest = Object.keys(QUESTS).find((id) => QUESTS[id].trial === def.id), anew = !!quest && MFQuests.reliving(quest);   // anew: as before the first defeat, without the help nor the power of this god
    startTrial(world, def, quest ? (QUESTS[quest].goddesses ? MFQuests.steps(quest) : MFQuests.count(quest)) : 0, (i) => MFCollection.wonPower(faction, i) && !(anew && wonderOf(ai, i) === def.power), !anew && MFCollection.hasPower(ai, def.power), quest ? MFQuests.pick(quest) : ''); world.trial.sky = ai; world.trial.index = opts.trial.index; }   // docs/20
  if (plain && !opts.world && !cards && !opts.sandbox && !opts.trial && !D) barPowers(world.players.left, (i) => MFCollection.hasPower(faction, i));   // powers not won yet ; with cards, they are simply not in the divine pile
  if (plain && !opts.world && !opts.sandbox && !opts.tutorial && !opts.trial && !opts.tryout && !D && (MFQuests.carrying() || (MFQuests.isOpen('rame') && !MFQuests.count('rame') && MFQuests.needed('rame')))) { startOarQuest(world, 'left', MFQuests.tries('rame')); world.oar.again = MFQuests.carrying(); }   // docs/20
  Trials3D.reset(!!opts.trial); Oar3D.reset(); Pails3D.reset(); Feats3D.reset(); Zeus3D.reset();
  loadGameModels(world.war ? [...new Set(world.war.seats.map((s) => s.base.faction))] : [faction, ai], opts.upTo);
  MFUI.selected = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.placing = null; MFUI.buildMenu = false; MFUI.toastT = 0;
  fitGround(world); if (MFUI.watch) { resetCamera('left'); if (!world.war) { setZoom(laneWidth()); panX = 0; fitCamera(); } } else resetCamera(player().side);   // cadre la vue sur le camp du joueur au début de chaque partie ; un spectateur voit d'abord toute la route
}
// `rightFaction` fige l'adversaire (Recommencer / Rejouer) ; omis = tiré au sort.
function startGame(faction, level, rightFaction) { MFUI.controlledSide = 'left'; newGame(faction, level, { rightFaction: rightFaction }); tryLate(); MFUI.mode = 'play'; }
/* On this computer only (docs/06): `?essai=forge` or `?essai=glas` in the address starts a game against the AI with both sides already built and gold to spend, at the 10th minute or ten seconds before the knell tolls. It counts for nothing. */
function tryLate() {
  const m = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]essai=(forge|glas)\b/.exec(location.search); if (!m) return;
  for (const s of ['left', 'right']) {
    const p = world.players[s]; p.gold = 1e6;
    Object.keys(BUILDING_DEFS).filter((k) => BUILDING_DEFS[k].faction === p.faction && BUILDING_DEFS[k].type === 'recruit').slice(0, 5).forEach((k, i) => { const r = buyBuilding(world, p, k, undefined, undefined, undefined, true); if (r.ok) for (let n = 0; n < 5 - i; n++) evolveBuilding(world, p, r.b, true); });
    p.gold = 3000;
  }
  world.debugged = true; world.t = m[1] === 'glas' ? CFG.knell.start - 10 : 600;
}
/* The game left by a crash or a closed tab (js/resume.js, docs/06), where it stood. */
function resumeGame() {
  const w = MFResume.take(); if (!w) return false;
  MFUI.controlledSide = 'left'; newGame(w.players.left.faction, w.players.right.aiLevel, { rightFaction: w.players.right.faction, world: w });
  if (twilight(w) > 0) MFUI.duskIn = w;   // already told
  MFUI.mode = 'play'; MFReport.note('reprise'); return true;
}
// Duel en ligne (js3d/duel.js).
function startDuel(D) { MFUI.controlledSide = D.side; newGame(D.left, 'debutant', { rightFaction: D.right, duel: D, watch: D.watch }); MFUI.mode = 'play'; }
// Several roads (js/war.js). W = { kind, seed, fog, players, you } ; online through js3d/duel.js, or against the AI alone.
function startWarGame(W) { newGame(W.players[W.you].faction, 'debutant', { rightFaction: W.players[W.you].faction, war: W, watch: W.watch }); MFUI.mode = 'play'; }
/* A watcher sees the match as one of its players does: hand, gold and orders under way. Another player at any time, or the owner of what has just been selected. */
function watchPlayer(o) {
  if (!MFUI.watch) return; const keep = o.keep && MFUI.selected;
  if (world.war) War3D.sit(o.seat, !keep); else { if (MFUI.controlledSide === o.side) return; MFUI.controlledSide = o.side; }
  Cards3D.leave(); if (!keep) { MFUI.selected = null; MFUI.group = null; } Sound.select();
}
function watchNext() { if (world.war) watchPlayer({ seat: (War3D.seat() + 1) % world.war.seats.length }); else watchPlayer({ side: opposite(MFUI.controlledSide) }); }
function followSelection() {
  const e = MFUI.watch && MFUI.selected; if (!e || !e.side) return;
  if (!world.war) { if (e.side !== MFUI.controlledSide) watchPlayer({ side: e.side, keep: true }); return; }
  const seat = e.seat != null ? e.seat : world.war.map.roads[world.road][e.side === 'left' ? 0 : 1]; if (seat !== War3D.seat()) watchPlayer({ seat: seat, keep: true });
}
// Relance la partie en cours avec les mêmes panthéons (et le même niveau d'IA).
function restartGame() {
  const l = world.players.left, r = world.players.right;
  if (world.workshop) startWorkshop(); else if (world.tryout) startTryout({ left: l.faction, right: r.faction, level: r.aiLevel, free: world.sandbox }); else if (world.trial) startTrialGame(world.trial.sky, world.trial.index); else if (world.tutorial) startTutorial(); else if (world.sandbox) startSandbox(l.faction, r.faction); else startGame(l.faction, r.aiLevel, AI_LEVELS[r.aiLevel].randomFoe && world.state === 'over' ? '' : r.faction);   // a new game against the Divine AI is a new draw (docs/06)
}
/* « Abandonner », in the pause: against the AI, a defeat, with its end screen. The other games have nobody to win them, or a server to say so: false, they are just left. */
function giveUp() {
  if (world.duel || world.sandbox || world.tutorial || world.trial || world.tryout || !concede(world, player().side)) return false;
  MFUI.mode = 'play'; return true;   // the next image closes the game (draw)
}
// L'introduction : une vraie partie, expliquée pas à pas (js3d/tutorial.js, docs/06).
function startTutorial() {
  const fromCodex = MFUI.mode === 'codex' || (MFUI.mode === 'pause' && !!world.fromCodex);   // played again from the Codex, or started over from there
  MFUI.controlledSide = 'left'; newGame('olympe', 'debutant', { rightFaction: 'khemet', tutorial: true }); world.fromCodex = fromCodex; MFUI.mode = 'play';
}
// Une épreuve du Défi des dieux (js/trials.js, docs/20) : toujours avec un deck du même ciel que le dieu.
function startTrialGame(sky, index) { MFUI.controlledSide = 'left'; newGame(sky, trialsOf(sky)[index].ai, { rightFaction: sky, trial: { index: index } }); MFUI.mode = 'play'; }
// Bac à sable : deux factions choisies, or illimité, aucune IA. Le joueur contrôle J1 (gauche) au départ.
function startSandbox(leftFaction, rightFaction) {
  MFUI.controlledSide = 'left';
  newGame(leftFaction, MFUI.difficulty, { sandbox: true, rightFaction: rightFaction });
  MFUI.mode = 'play';
}
// « Rééquilibrage » (js/workshop.js, js3d/workshop-ui.js, docs/06 §1quater) : un bac à sable où tout se place et se règle. Contributeurs et administrateurs seulement.
function startWorkshop() {
  if (!WorkshopUI.allowed()) return;
  const again = !!world.workshop; MFUI.controlledSide = 'left';
  newGame(again ? world.players.left.faction : 'olympe', MFUI.difficulty, { sandbox: true, rightFaction: again ? world.players.right.faction : 'asgard', workshop: true });
  WorkshopUI.open(); MFUI.mode = 'play';
}
/* A game from « Rééquilibrage » (docs/06 §1quater), with the numbers under trial: a real one against the AI, with cards, gold and fog, or a sandbox.
 * Worlds side by side, one of them on the screen: the arena of the mode, and one game of each kind. Each waits as it was left, with its view. */
let tryouts = null;   // { bench, real, free }: { world, side, at: the camera, laid: the numbers it was played with } or null ; forgotten with the mode
const labView = () => ({ world: world, side: MFUI.controlledSide, at: [zoom, panX, panZ, camYaw, camPitch], laid: JSON.stringify(Workshop.export()) });
function enterLab(v, opts) {
  MFUI.controlledSide = v.side; newGame(v.world.players.left.faction, v.world.players.right.aiLevel, Object.assign({ rightFaction: v.world.players.right.faction, world: v.world }, opts));
  [, , , camYaw, camPitch] = v.at; setZoom(v.at[0]); panX = v.at[1]; panZ = v.at[2]; clampPan(); fitCamera(); MFUI.mode = 'play';
}
const tryoutKind = () => (world.sandbox ? 'free' : 'real');
function startTryout(o) {   // { left, right, level, free: a sandbox }
  if (!WorkshopUI.allowed() || !Workshop.on()) return;
  if (world.workshop) tryouts = Object.assign({}, tryouts, { bench: labView() }); tryouts[o.free ? 'free' : 'real'] = null;
  MFUI.controlledSide = 'left'; newGame(o.left, o.level, { rightFaction: o.right, tryout: true, sandbox: !!o.free }); MFUI.mode = 'play';
}
const tryoutWaiting = (kind) => (world.workshop && tryouts && tryouts[kind] ? tryouts[kind].world : null);
function resumeTryout(kind) {
  if (!tryoutWaiting(kind)) return; const m = tryouts[kind]; tryouts.bench = labView(); enterLab(m, { tryout: true, sandbox: kind === 'free' });
  if (m.laid !== tryouts.bench.laid) Workshop.settle(world);   // numbers changed in between: those already there take them too
  if (twilight(world) > 0) MFUI.duskIn = world;   // already told
}
function backToWorkshop() {   // at any time, and from the end screen
  if (!world.tryout || !tryouts) return;
  tryouts[tryoutKind()] = world.state === 'playing' ? labView() : null; enterLab(tryouts.bench, { sandbox: true, workshop: true }); WorkshopUI.open();
}
// Bascule J1 ↔ J2 (Bac à sable) : change le camp contrôlé, recadre la caméra, nettoie l'état d'édition.
function toggleControlledSide() {
  if (!world.sandbox) return;
  MFUI.controlledSide = opposite(MFUI.controlledSide);
  resetCamera(MFUI.controlledSide);
  MFUI.selected = null; MFUI.placing = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.buildMenu = false; hideGhost();
  toast(tr('Vous contrôlez ') + (MFUI.controlledSide === 'left' ? tr('Joueur 1') : tr('Joueur 2')));
}

function startPlacing(type) {
  if (Tutorial.refuses('build', type)) return;
  const blocked = buildBlocked(world, player(), type);
  if (blocked) { refuse(tr(blocked.why)); return; }
  // on ne ferme PAS le menu de construction : il est masqué pendant le placement (buildMenu && !placing)
  // et réapparaît si on annule le placement (Échap), tout en restant fermé si on n'avait pas ouvert la grille.
  MFUI.placing = type; MFUI.moving = null; MFUI.aim = null; MFUI.facing = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null;
}
function cancelPlacing() { MFUI.placing = null; MFUI.moving = null; MFUI.aim = null; hideGhost(); }
/* Pose en deux temps : l'appui fixe l'emplacement (`MFUI.aim`), glisser oriente la façade vers le curseur, relâcher construit. */
function beginPlacement(x, y) {
  if (Move3D.held()) { Move3D.aim(x, y); return; }   // js3d/move3d.js
  const r = canPlaceBuilding(world, player(), MFUI.placing, x, y), refusal = r.ok ? buildBlocked(world, player(), MFUI.placing) : r;
  if (refusal) { refuse(tr(refusal.why)); return; }
  MFUI.aim = { x: x, y: y };
}
function commitPlacement() {
  const a = MFUI.aim; MFUI.aim = null;
  if (!a || !MFUI.placing || MFUI.mode !== 'play') return;
  if (Move3D.held()) { Move3D.put(a.x, a.y); return; }
  const byCard = Cards3D.busy(), type = MFUI.placing, done = (r) => {
    if (!r.ok) { refuse(tr(r.why)); return; }
    Sound.build(); if (MFUI.placing === type && ((byCard && !Cards3D.busy()) || buildBlocked(world, player(), type))) cancelPlacing();   // carte jouée, ou plus de quoi en construire un autre
  };
  if (byCard) Cards3D.place(a.x, a.y, MFUI.facing, done); else order({ k: 'build', ref: type, x: a.x, y: a.y, facing: MFUI.facing }, done);
}
function trackAim() { if (!MFUI.aim) return; const g = pickGround(MFUI.nx, MFUI.ny); if (g) aimAt(MFUI, g.x, g.y); }

/* Cap activable « armée » (du mode visée) résolue depuis MFUI.abilityMode, ou null si invalide.
 * Renvoie { unit, cap } : garde-fou si l'unité est morte / la capacité a disparu / n'est plus prête. */
function activeAbility() {
  const am = MFUI.abilityMode; if (!am || !am.unit || am.unit.dead || am.unit.hp <= 0) return null;
  const caps = am.unit.capacites; if (!Array.isArray(caps)) return null;
  for (const c of caps) if (c.id === am.abilityId) return { unit: am.unit, cap: c };
  return null;
}
/* Entre en mode visée d'une capacité activable (analogue de tryDivineMode) ; annule les autres modes d'édition. */
function enterAbilityMode(unit, abilityId) {
  if (!unit || unit.dead) return;
  cancelPlacing(); MFUI.divineMode = null; MFUI.buildMenu = false;
  MFUI.abilityMode = (MFUI.abilityMode && MFUI.abilityMode.unit === unit && MFUI.abilityMode.abilityId === abilityId) ? null : { unit: unit, abilityId: abilityId };
}

/* Fait monter d'un rang les bâtiments sélectionnés (un ou plusieurs), dans la limite de l'or. */
function evolveSelection() {
  if (Tutorial.refuses('evolve')) return;
  order({ k: 'evolve', ids: idsOf(selectedBuildings(MFUI)) }, (r) => { if (r.ok) Sound.evolve(r.rankNum); else refuse(tr(r.why)); });
}

function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  if (typeof MFEnv !== 'undefined') { MFEnv.refresh(); MFUI.touch = MFEnv.touch; }   // (orientation/redim peut changer tactile/compact)
  resize3D(W, H); Graphics3D.apply();
  hud.width = W * DPR; hud.height = H * DPR; hud.style.width = W + 'px'; hud.style.height = H + 'px';
  hctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Action « Retour / Annuler » unifiée (clavier Échap, clic droit, bouton tactile). Renvoie true si
// elle a consommé un état de jeu (placement/visée/sélection/build), sinon bascule play↔pause.
function backOrCancel() {
  if (typeof Marquee3D !== 'undefined' && Marquee3D.pending) { cancelMarquee3D(); return true; }   // marquee en cours → annule le rectangle
  if (MFUI.mode === 'play' && HUD3D.closePace()) return true;   // the list of speeds
  if (WorkshopUI.cancel()) return true;   // ce qu'on allait placer ou déplacer (js3d/workshop-ui.js)
  if (Harmony3D.cancel()) return true;   // fragment en main (docs/01)
  if (!MFUI.aim && Cards3D.cancel()) return true;   // carte saisie → retour en main
  if (MFUI.mode === 'play' && DivineUI.back()) return true;   // pouvoir en main, puis pioche divine ouverte
  if (MFUI.aim) { MFUI.aim = null; return true; }   // orientation en cours → on relâche l'emplacement, la pose continue
  if (Oar3D.stop() || Feats3D.stop() || Pails3D.stop()) return true;
  if (Move3D.cancel()) return true;   // the building goes back where it was
  if (MFUI.placing) { cancelPlacing(); return true; }
  if (MFUI.abilityMode !== null) { MFUI.abilityMode = null; return true; }
  if (MFUI.pull) { MFUI.pull = null; return true; }   // stretch let go, still aiming
  if (MFUI.mode === 'play' && MFUI.divineMode === null && LineageUI.close()) return true;   // skill trees open over the match
  if (MFUI.perching) { MFUI.perching = false; return true; }
  if (MFUI.divineMode !== null) { MFUI.divineMode = null; return true; }
  if (MFUI.buildMenu) { MFUI.buildMenu = false; return true; }
  if (MFUI.mode === 'play' && MFUI.selected) { MFUI.selected = null; return true; }
  if (MFUI.mode === 'play') { MFUI.mode = 'pause'; return true; }
  if (MFUI.mode === 'pause') { MFUI.mode = 'play'; return true; }
  if (MFUI.mode === 'faction') { MFUI.mode = 'menu'; return true; }
  if (MFUI.mode === 'compte' || MFUI.mode === 'profil' || MFUI.mode === 'empyree' || MFUI.mode === 'amis' || MFUI.mode === 'admin' || MFUI.mode === 'testeur' || MFUI.mode === 'forge' || MFUI.mode === 'conseil') { MFMenu.back(); return true; }
  if (MFUI.mode === 'multi') { Duel.leave(); MFUI.mode = 'menu'; return true; }
  if (['sandbox', 'decks', 'defis', 'journal', 'lots', 'collection', 'lignee', 'jugement'].indexOf(MFUI.mode) >= 0) { MFMenu.back(); return true; }   // same way back as the button
  if (LessonPlaces.of(MFUI.mode)) { LessonPlaces.back(MFUI.mode); return true; }
  if (MFUI.mode === 'options') { MFUI.mode = MFUI.optionsFrom || 'menu'; return true; }
  if (MFUI.mode === 'codextext') { MFMenu.back(); return true; }   // from a chapter, to its table first
  if (MFUI.mode === 'codex') { MFUI.mode = 'menu'; return true; }
  if (MFUI.mode === 'over' && world.tryout) { backToWorkshop(); return true; }
  if (MFUI.mode === 'over') { if (Duel.on()) Duel.leave(); MFUI.mode = world.trial ? 'defis' : world.fromCodex ? 'codex' : 'menu'; return true; }
  return false;
}
window.addEventListener('resize', resize); resize();

/* --- Entrées --- */
// Échelle logique du HUD (≥1 sur petit écran tactile) : le HUD est dessiné dans un espace réduit
// (W/scale × H/scale) puis agrandi → boutons/textes plus gros (cibles ~44 px). Les coords curseur
// vivent dans CE même espace logique (clientX/scale) pour que le test de boutons reste cohérent.
function hudScale() { return (typeof MFEnv !== 'undefined' && MFEnv.uiScale) ? MFEnv.uiScale : 1; }
function setMouse(e) {
  MFUI.overHud = false;
  const W = window.innerWidth, H = window.innerHeight, s = hudScale();
  MFUI.mx = e.clientX / s; MFUI.my = e.clientY / s;
  MFUI.nx = (e.clientX / W) * 2 - 1; MFUI.ny = -((e.clientY / H) * 2 - 1);   // picking 3D : NDC plein écran (non scalé)
}
function hitButtons(x, y) {
  for (let i = MFUI.buttons.length - 1; i >= 0; i--) { const b = MFUI.buttons[i]; if (!b.disabled && b.action && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.action(); return true; } }
  return false;
}
// Test PUR (sans exécuter l'action) : un bouton HUD actionnable est-il sous (x,y) ? Sert à décider d'armer
// le marquee sans déclencher le bouton — l'exécution reste à hitButtons (UNE seule fois).
function buttonAt(x, y) {
  for (let i = MFUI.buttons.length - 1; i >= 0; i--) { const b = MFUI.buttons[i]; if (!b.disabled && b.action && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true; }
  return false;
}
// Logique de « clic primaire » (tap au doigt OU clic gauche) : routée à l'identique pour souris et tactile.
// MFUI.mx/my/nx/ny doivent déjà être posés au point de contact AVANT l'appel (corrige le piège « dernière position souris »).
const DOUBLE_TAP_TOL_3D = 16;   // px HUD : écart toléré entre les deux contacts d'un double clic / double tap
function doubleTapNow3D() { return isDoubleTap(MFUI, MFUI.mx, MFUI.my, DOUBLE_TAP_TOL_3D, performance.now()); }
// `dbl` : ce contact est le second d'un double clic sur une entité → il ne doit PAS cliquer la fiche que le premier vient d'ouvrir.
function handlePrimaryTap(dbl) {
  if (MFUI.mode !== 'play') return;   // menus : HTML au-dessus du canvas (js/menu-ui.js)
  if (WorkshopUI.tap()) return;   // ce qu'on place (js3d/workshop-ui.js)
  if (Pails3D.aiming()) { Pails3D.tap(); return; }   // the jar of Hapy, to entrust (js3d/pails3d.js)
  if (Feats3D.catches()) { Feats3D.tap(); return; }   // the challenge of a god (js3d/feats3d.js)
  if (Oar3D.aiming()) { if (!hitButtons(MFUI.mx, MFUI.my)) Oar3D.tap(); return; }   // the oar of Odysseus, to entrust (js3d/oar3d.js)
  if (!MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null && !Cards3D.busy() && Oar3D.tapOar()) return;   // planted, to take further
  if (Cards3D.tap()) return;   // carte de rang ou de pouvoir en main → jouée sur la cible
  if (MFUI.placing) {
    if (hitButtons(MFUI.mx, MFUI.my)) return;          // tap palette = change de bâtiment
    War3D.point(); const g = Cards3D.spot() || pickGround(MFUI.nx, MFUI.ny);   // carte tenue : l'aimant choisit l'emplacement
    if (g) beginPlacement(g.x, g.y);                   // construit au relâchement (commitPlacement)
    return;
  }
  if (MFUI.abilityMode !== null) {
    if (hitButtons(MFUI.mx, MFUI.my)) return;
    const a = activeAbility();
    if (!a) { MFUI.abilityMode = null; return; }   // unité morte / capacité disparue → on sort proprement
    const g = pickGround(MFUI.nx, MFUI.ny);
    if (g) order({ k: 'ability', u: a.unit.id, id: a.cap.id, x: g.x, y: g.y }, (r) => { if (r.ok) { Sound.cast(a.cap.behavior); MFUI.abilityMode = null; } else refuse(tr(r.why)); });
    return;
  }
  if (MFUI.perching) { if (!hitButtons(MFUI.mx, MFUI.my)) { War3D.point(); sendPerch(pickEntity(MFUI.nx, MFUI.ny)); } return; }
  if (MFUI.divineMode !== null) {
    if (hitButtons(MFUI.mx, MFUI.my) || pullMode()) return;
    War3D.point(); const g = pickGround(MFUI.nx, MFUI.ny);
    if (g && !Tutorial.refuses('cast', g)) { const i = MFUI.divineMode; order({ k: 'cast', i: i, x: g.x, y: g.y }, (r) => { if (r.ok) { if (r.behavior !== 'foudre' && r.behavior !== 'orage') Sound.cast(powerDef(player(), i).behavior); const more = secondStep(world, player(), i); if (!(more && more.placing) && !WorkshopUI.keepsAim()) { if (MFUI.divineMode === i) MFUI.divineMode = null; } if (r.behavior === 'tandava') toast(tr('Cliquez quand le cercle clair touche les flammes')); } else refuse(tr(r.why)); }); }
    return;
  }
  if (dbl) { doubleTapSelect(MFUI, world); Sound.select(); return; }
  if (hitButtons(MFUI.mx, MFUI.my)) return;
  MFUI.buildMenu = false;   // éventail de cartes : rabattu
  let e = pickEntity(MFUI.nx, MFUI.ny); if (!e && War3D.on()) { War3D.point(true); e = pickEntity(MFUI.nx, MFUI.ny); }   // something on another road
  tapSelect(MFUI, e, MFUI.mx, MFUI.my, performance.now());
}

/* ---------- Souris (desktop) ---------- */
/* --- Thor's hammer: thrown by stretching away from the target (docs/05, Asgard) ---
 * MFUI.pull = where the stretch started, in screen pixels ; the same code serves the mouse and the finger.
 * The camera shows the whole road meanwhile (syncAbilityZoom), so both ends are read again on the ground at each frame. */
const PULL_MIN = 24, PULL_FULL = 0.38;   // px before the stretch counts ; share of the screen width for the longest throw
function pullMode() { return MFUI.divineMode !== null && powerDef(player(), MFUI.divineMode).behavior === 'mjolnir'; }
function startPull() {
  if (MFUI.mode !== 'play' || !pullMode() || buttonAt(MFUI.mx, MFUI.my)) return false;
  MFUI.pull = { mx: MFUI.mx, my: MFUI.my }; return true;
}
/* { x, cost, far, ok, short } of the throw being aimed, or null while the stretch is too short or towards the enemy. */
function pullAim() {
  const s = MFUI.pull; if (!s || !pullMode()) return null;
  const us = hudScale(), W = window.innerWidth, H = window.innerHeight, len = Math.hypot(MFUI.mx - s.mx, MFUI.my - s.my) * us;
  if (len < PULL_MIN) return null;
  const a = pickGround(s.mx * us / W * 2 - 1, 1 - s.my * us / H * 2), b = pickGround(MFUI.nx, MFUI.ny), p = player(), dir = p.side === 'left' ? 1 : -1;
  if (!a || !b || (a.x - b.x) * dir <= 0) return null;
  const M = CFG.mjolnir, k = Math.min(1, (len - PULL_MIN) / (W * PULL_FULL - PULL_MIN));
  return hammerAim(p, p.sanctuaire.x + dir * (M.minDist + k * (M.maxDist - M.minDist)));
}
function endPull() {
  if (!MFUI.pull) return false;
  const aim = pullAim(); MFUI.pull = null;
  if (!aim) { if (pullMode()) toast(tr('Étirez la souris à l’opposé de la cible, puis relâchez')); return true; }
  order({ k: 'cast', i: MFUI.divineMode, x: aim.x, y: LANE_Y }, (r) => { if (r.ok) MFUI.divineMode = null; else refuse(tr(r.why)); });
  return true;
}
/* Handed to the effects (docs/19): the stretched hammer, the trail on the ground and the landing circle. */
function syncPull() {
  if (MFUI.perching && (MFUI.mode !== 'play' || MFUI.divineMode !== null || MFUI.placing || MFUI.abilityMode !== null || Cards3D.busy() || !canPerch(player()))) MFUI.perching = false;
  if (MFUI.pull && !pullMode()) MFUI.pull = null;
  if (MFUI.divineMode !== null) { const run = secondStep(world, player(), MFUI.divineMode); if (player().powerCd[MFUI.divineMode] > 0 || (run && run.aim && (run.busy || (MFUI.placingSteps && !run.placing)))) MFUI.divineMode = null; MFUI.placingSteps = MFUI.divineMode !== null && !!run && run.placing; } else MFUI.placingSteps = false;   // too late for Vishnu's next step
  const aim = pullAim(); Powers3D.aim = aim ? { kind: 'mjolnir', side: player().side, x: aim.x, pull: aim.far } : null;
}
/* The capstone of Ra (docs/05, Khemet), rank II: its small button, then a click on one of the player's towers, or on the pyramid. A tower already selected is taken at once. */
function canPerch(p) { const i = powerIdx(p, 'ra_perch'); return i >= 0 && powerUnlocked(p, i); }
function perchable(e) { const p = player(); return !!e && !e.dead && (e === p.sanctuaire || (e.type === 'tower' && owns(p, e))); }
function choosePerch() {
  if (MFUI.watch) { refuse(tr('Vous regardez cette partie')); return; }
  const s = MFUI.selected; if (!MFUI.perching && s && s.type === 'tower' && perchable(s) && ((player().perch || {}).b || 0) !== s.id) { sendPerch(s); return; }
  const on = !MFUI.perching; Cards3D.cancel(); cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.perching = on; Sound.select();
}
function sendPerch(e) {
  if (!perchable(e)) { refuse(tr('Choisissez une de vos tours')); return; }
  order({ k: 'perch', b: e.kind === 'sanctuaire' ? 0 : e.id }, (r) => { if (r.ok) { MFUI.perching = false; Sound.cast('ra_perch'); Sound.divineToggle('ra_perch', true); } else refuse(tr(r.why)); });
}
/* Shiva's tandava: while the player dances, a press anywhere on the field strikes the drum, at once (not on release). */
function danceIdx() { const p = player(), i = powerIdx(p, 'tandava'); return i >= 0 && secondStep(world, p, i) ? i : -1; }
function drumTap() {
  if (MFUI.mode !== 'play' || MFUI.watch || MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null || buttonAt(MFUI.mx, MFUI.my)) return false;
  const i = danceIdx(); if (i < 0) return false;
  if (!secondStep(world, player(), i).busy) strikeDrum(i);
  return true;
}
function strikeDrum(i) { order({ k: 'cast', i: i }, (r) => { if (r.missed) Sound.error(); }); }   // a good beat is heard through Sound.powers
let orbiting = false, orbTurned = false, orbLastX = 0, orbLastY = 0;   // wheel button dragged = turn the view ; pressed and released on the spot (orbTurned false) = back to the first angle
function levelView() { if (MFUI.mode !== 'play' || Tutorial.holdsCamera()) return; if (War3D.tilted()) Sound.select(); War3D.level(); }
/* --- Sélection RTS au cliqué-glissé (marquee), souris/desktop seulement (docs/01) ---
 * Le glissé gauche (l'orbite caméra est sur le clic molette, le pan sur les bords) arme un
 * marquee : pending au mousedown, glissé au-delà du seuil, résolution au mouseup (pickInMarquee :
 * demeures alliées, sinon une seule créature). Coords en PIXELS PLEIN ÉCRAN (comme project()/e.clientX). */
const MARQUEE_DRAG_3D = 6;   // px écran au-delà desquels un clic devient un glissé (marquee)
const Marquee3D = { pending: false, drag: false, dbl: false, x0: 0, y0: 0, x1: 0, y1: 0 };
function marquee3DActive() { return Marquee3D.drag; }
function cancelMarquee3D() { Marquee3D.pending = false; Marquee3D.drag = false; }
function marqueeArmable3D() {
  return MFUI.mode === 'play' && !Cards3D.busy() && !Harmony3D.busy() && !Oar3D.aiming() && !Feats3D.catches() && !Pails3D.aiming() && !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null;
}
function resolveMarquee3D() {
  const r = { x0: Math.min(Marquee3D.x0, Marquee3D.x1), y0: Math.min(Marquee3D.y0, Marquee3D.y1), x1: Math.max(Marquee3D.x0, Marquee3D.x1), y1: Math.max(Marquee3D.y0, Marquee3D.y1) };
  if (WorkshopUI.on()) { setSelection(MFUI, WorkshopUI.within(r)); if (MFUI.selected) Sound.select(); return; }
  const hit = pickInMarquee(world, r, MFUI.controlledSide, u => project(u.x, u.y, 0)), own = hit.filter(isMine); setSelection(MFUI, own.length ? own : hit.slice(0, 1));   // project rend des px plein écran (vis gérée)
  if (MFUI.selected) Sound.select();
}
hud.addEventListener('mousemove', e => {
  if (orbiting && !(e.buttons & 4)) orbiting = false;   // molette relâchée hors de la fenêtre : le mouseup n'est jamais arrivé
  if (orbiting) {
    if (!orbTurned) { if (Math.hypot(e.clientX - orbLastX, e.clientY - orbLastY) <= MARQUEE_DRAG_3D) return; orbTurned = true; orbLastX = e.clientX; orbLastY = e.clientY; return; }   // a hand that shakes still clicks
    orbitCamera((e.clientX - orbLastX) * 0.005, -(e.clientY - orbLastY) * 0.005);   // droite → pivote à droite ; haut → plus en plongée
    orbLastX = e.clientX; orbLastY = e.clientY; return;
  }
  setMouse(e); trackAim(); Cards3D.move(); Harmony3D.move(); WorkshopUI.move();
  if (Marquee3D.pending) {
    Marquee3D.x1 = e.clientX; Marquee3D.y1 = e.clientY;
    if (!Marquee3D.drag && (Math.abs(Marquee3D.x1 - Marquee3D.x0) > MARQUEE_DRAG_3D || Math.abs(Marquee3D.y1 - Marquee3D.y0) > MARQUEE_DRAG_3D)) { if (Marquee3D.lift) { const b = Marquee3D.lift; cancelMarquee3D(); Move3D.start(b, true); } else Marquee3D.drag = true; }   // slid from the selected building: it comes along
  }
});
window.addEventListener('mouseup', e => {
  if (e.button === 1) { if (orbiting) { orbiting = false; setMouse(e); if (!orbTurned) levelView(); } return; }
  if (e.button === 0 && WorkshopUI.busy()) { setMouse(e); WorkshopUI.up(); return; }
  if (e.button === 0 && Move3D.dragging()) { setMouse(e); Move3D.drop(); return; }
  if (e.button === 0 && Cards3D.busy() && !MFUI.aim) { setMouse(e); if (Cards3D.up()) return; }
  if (e.button === 0 && Harmony3D.busy()) { setMouse(e); if (Harmony3D.up()) return; }
  if (e.button === 0 && MFUI.pull) { setMouse(e); endPull(); return; }
  if (e.button === 0 && MFUI.aim) { setMouse(e); trackAim(); commitPlacement(); return; }
  if (e.button === 0 && Marquee3D.pending) {
    if (Marquee3D.drag) resolveMarquee3D();   // glissé → rectangle de sélection
    else handlePrimaryTap(Marquee3D.dbl);     // sous le seuil = clic simple ou double
    cancelMarquee3D();
  }
});
hud.addEventListener('mousedown', e => {
  if (e.button === 1) {   // orbite caméra ; preventDefault : sinon le navigateur lance son défilement automatique
    e.preventDefault(); Sound.resume();
    if (MFUI.mode === 'play') { orbiting = true; orbTurned = false; orbLastX = e.clientX; orbLastY = e.clientY; }
    return;
  }
  if (e.button !== 0) return;
  Sound.resume(); setMouse(e);
  if (Cards3D.down() || Harmony3D.down()) return;   // saisie d'une carte de la main, ou d'un fragment
  if (startPull() || drumTap() || WorkshopUI.grab()) return;
  if (Feats3D.pledging() && !buttonAt(MFUI.mx, MFUI.my)) return;   // the mouse leads the hand into the jaws of Fenrir: no selection frame
  // Marquee : armé seulement hors bouton HUD et hors visée/placement. Les chemins HUD/visée/placement
  // restent gérés au mousedown par handlePrimaryTap, inchangés.
  const dbl = marqueeArmable3D() && doubleTapNow3D();
  if (marqueeArmable3D() && (dbl || !buttonAt(MFUI.mx, MFUI.my))) {
    Marquee3D.pending = true; Marquee3D.lift = dbl ? null : Move3D.under(); Marquee3D.dbl = dbl; Marquee3D.drag = false; Marquee3D.x0 = Marquee3D.x1 = e.clientX; Marquee3D.y0 = Marquee3D.y1 = e.clientY;
    return;   // sélection (ou désélection) résolue au mouseup
  }
  handlePrimaryTap();
});
hud.addEventListener('dragstart', e => e.preventDefault());
hud.addEventListener('contextmenu', e => { e.preventDefault(); if (Marquee3D.pending) { cancelMarquee3D(); return; } if (MFUI.pull) MFUI.pull = null; else if (MFUI.aim) MFUI.aim = null; else if (Move3D.cancel() || Harmony3D.cancel() || Oar3D.stop() || Feats3D.stop() || Pails3D.stop() || Cards3D.cancel()) return; else if (MFUI.placing) cancelPlacing(); else if (MFUI.abilityMode !== null) MFUI.abilityMode = null; else if (MFUI.perching) MFUI.perching = false; else if (MFUI.divineMode !== null) MFUI.divineMode = null; else if (e.button === 2 && e.pointerType !== 'touch') { setMouse(e); Cards3D.toss(); } });   // nothing to cancel: a card of the hand goes back to fate. A long press (touch) only reads it
hud.addEventListener('wheel', e => {
  e.preventDefault();
  if (Cards3D.wheel(e.deltaY > 0 ? 1 : -1) || Move3D.wheel(e.deltaY > 0 ? 1 : -1)) return;   // carte tenue : la molette oriente la façade
  setZoom(zoom * (e.deltaY > 0 ? 1.08 : 0.92));
}, { passive: false });

/* ---------- Tactile (mobile) : tap = clic ; 1 doigt glissé = pan ; 2 doigts = pinch zoom + orbite ----------
 * On gère les gestes nous-mêmes (index.html garde user-scalable=no → pas de zoom navigateur parasite).
 * Un tap est distingué d'un glissé par un seuil de déplacement (TAP_MOVE) ; les boutons HUD restent
 * tappables partout, le glissé/pinch ne pilote la caméra qu'en mode play. */
const TAP_MOVE = 12;            // px de déplacement au-delà duquel le contact devient un glissé (≠ tap)
const LONG_PRESS_MS = 450;     // appui maintenu (sans bouger) → affiche le tooltip sous le doigt (pas d'action)
let tStart = null;              // { x, y, t } du 1er doigt (détection tap vs glissé)
let tMoved = false;             // le contact a-t-il dépassé le seuil de glissé ?
let tPanLast = 0;               // dernière position X (px) pour le pan à un doigt
let tPanLastY = 0;              // dernière position Y (px) pour le pan vertical à un doigt
let tHoldTimer = 0;            // id du minuteur d'appui maintenu (0 = aucun)
let tHeld = false;             // l'appui maintenu a-t-il déclenché un tooltip ? (alors le relâcher ≠ tap)
// Sur tactile : le doigt n'a pas de « survol ». Un appui maintenu ~450 ms (sans bouger) pose le curseur
// logique sous le doigt et force l'apparition du tooltip de l'élément touché, sans déclencher l'action.
function cancelTouchHold() { if (tHoldTimer) { clearTimeout(tHoldTimer); tHoldTimer = 0; } }
function startTouchHold(t) {
  cancelTouchHold(); tHeld = false;
  tHoldTimer = setTimeout(function () {
    tHoldTimer = 0;
    if (tMoved || !tStart) return;          // a glissé entre-temps → ce n'était pas un appui maintenu
    touchPt(t);                              // pose le curseur logique sous le doigt → registerButton détecte le survol
    if (MFUI.placing && !buttonAt(MFUI.mx, MFUI.my)) { War3D.point(); const g = Cards3D.spot() || pickGround(MFUI.nx, MFUI.ny); if (g) beginPlacement(g.x, g.y); tHeld = true; return; }   // pose : maintenir puis glisser oriente
    MFUI.touchHold = true;                   // affiche le tooltip immédiatement (court-circuite le délai de survol)
    tHeld = true;                            // le relâchement suivant ne déclenchera pas l'action (cf. touchend)
  }, LONG_PRESS_MS);
}
// Fin d'un appui maintenu : efface le survol (le tooltip disparaît, n'y ayant plus de doigt).
function endTouchHold() { cancelTouchHold(); if (tHeld) { MFUI.hover = null; MFUI.touchHold = false; MFUI.mx = -9999; MFUI.my = -9999; } tHeld = false; }
let tCard = false;             // le doigt tient une carte (docs/18)
function touchPt(t) {   // place le curseur logique au point d'un Touch (coords écran) AVANT hitButtons
  const W = window.innerWidth, H = window.innerHeight, s = hudScale();
  MFUI.mx = t.clientX / s; MFUI.my = t.clientY / s;
  MFUI.nx = (t.clientX / W) * 2 - 1; MFUI.ny = -((t.clientY / H) * 2 - 1);
}
function dist2(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
hud.addEventListener('touchstart', e => {
  Sound.resume();
  if (bestiaireOpen()) return;
  if (e.touches.length === 1) {
    const t = e.touches[0]; touchPt(t);
    tStart = { x: t.clientX, y: t.clientY, time: performance.now() }; tMoved = false;
    tPanLast = t.clientX; tPanLastY = t.clientY;
    if (Feats3D.pledging()) { tStart = null; e.preventDefault(); return; }   // the finger leads the hand into the jaws of Fenrir
    if (Feats3D.riding()) { Feats3D.point(); tStart = null; e.preventDefault(); return; }   // the finger leans the flight (docs/20)
    if (Cards3D.down() || Harmony3D.down() || WorkshopUI.grab()) { tCard = true; tStart = null; e.preventDefault(); return; }   // le doigt tient une carte
    if (startPull() || drumTap()) { tStart = null; e.preventDefault(); return; }
    startTouchHold({ clientX: t.clientX, clientY: t.clientY });   // amorce l'appui maintenu (tooltip)
  }
  e.preventDefault();
}, { passive: false });
hud.addEventListener('touchmove', e => {
  if (bestiaireOpen()) return;
  if (Feats3D.pledging() && e.touches.length === 1) { e.preventDefault(); return; }
  if (Feats3D.riding() && e.touches.length === 1) { touchPt(e.touches[0]); Feats3D.point(); e.preventDefault(); return; }
  if (tCard) { touchPt(e.touches[0]); Cards3D.move(); Harmony3D.move(); WorkshopUI.move(); e.preventDefault(); return; }
  if (e.touches.length === 1) {
    const t = e.touches[0];
    if (tStart && (Math.abs(t.clientX - tStart.x) > TAP_MOVE || Math.abs(t.clientY - tStart.y) > TAP_MOVE)) { tMoved = true; cancelTouchHold(); }   // glissé franc → plus un appui maintenu
    if (tMoved && MFUI.mode === 'play' && !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null) {
      // glisser = déplacer la caméra façon « grab » : X le long du couloir, Y en profondeur (vers les zones de
      // construction) ; vitesses ∝ étendue visible réelle de chaque axe (largeur / profondeur sol).
      panCamera((tPanLast - t.clientX) * (visibleWorldW() / window.innerWidth),
                (tPanLastY - t.clientY) * (visibleWorldD() / window.innerHeight));
    } else if (MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null) {
      touchPt(t); trackAim();   // pendant le placement/visée, suivre le doigt met à jour le fantôme/réticule (ou l'orientation)
    }
    tPanLast = t.clientX; tPanLastY = t.clientY;
    e.preventDefault();
  }
}, { passive: false });
hud.addEventListener('touchend', e => {
  if (bestiaireOpen()) return;
  if (tCard) { tCard = false; if (WorkshopUI.busy()) WorkshopUI.up(); else { Cards3D.up(true); Harmony3D.up(); } MFUI.mx = MFUI.my = -9999; e.preventDefault(); return; }   // plus de doigt = plus de survol
  if (MFUI.pull) { endPull(); MFUI.mx = MFUI.my = -9999; e.preventDefault(); return; }
  if (e.touches.length === 0) {
    // fin du dernier doigt : un contact court et quasi-immobile = TAP (= clic primaire).
    // Un appui maintenu (tHeld) a déjà montré le tooltip → on NE déclenche PAS l'action.
    if (tStart && !tMoved && !tHeld) { touchPt({ clientX: tStart.x, clientY: tStart.y }); handlePrimaryTap(doubleTapNow3D()); }
    commitPlacement();   // tap ou appui maintenu : le relâchement construit
    endTouchHold(); MFUI.mx = MFUI.my = -9999;   // doigt levé près d'un bord : la vue ne défile pas toute seule
    tStart = null; tMoved = false;
  }
  e.preventDefault();
}, { passive: false });
/* Two fingers: spreading or closing them zooms, sliding them together turns the view. Read on the whole window, before anyone else: on a phone the panels
 * cover much of the screen, and a finger resting on one of them must not stop the gesture (docs/07 « Contrôles tactiles »). */
let tPinch = null;             // { dist, zoom, x, y }: gap and zoom at the start, last middle of the two fingers
const pinchable = (t) => { const el = t.target; return el === hud || !!(el.closest && el.closest('.mfh, .mft') && !el.closest('.mfh-book, .mfh-lore')); };   // the book and the story scroll
const middle = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
function fingers(e) {   // their number has changed
  const T = e.touches, was = !!tPinch; tPinch = null;
  if (T.length > 1) {
    if (tCard) { Cards3D.cancel(); Harmony3D.cancel(); if (WorkshopUI.busy()) WorkshopUI.cancel(); tCard = false; }
    endTouchHold(); MFUI.aim = null; MFUI.pull = null;   // un 2e doigt annule l'appui maintenu (tooltip ou orientation)
    tStart = null; tMoved = true;                        // 2 doigts = jamais un tap
    if (T.length === 2 && MFUI.mode === 'play' && !bestiaireOpen() && !Tutorial.holdsCamera() && pinchable(T[0]) && pinchable(T[1])) tPinch = Object.assign({ dist: Math.max(1, dist2(T[0], T[1])), zoom: zoom }, middle(T[0], T[1]));
  } else if (was && T.length) { tPanLast = T[0].clientX; tPanLastY = T[0].clientY; }   // the finger left goes on sliding from where it is
  if ((was || tPinch) && e.cancelable) e.preventDefault();   // no click on the panel under a finger
}
for (const k of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(k, fingers, { capture: true, passive: false });
window.addEventListener('touchmove', e => {
  if (!tPinch || e.touches.length !== 2) return;
  const a = e.touches[0], b = e.touches[1], c = middle(a, b);
  setZoom(tPinch.zoom * tPinch.dist / Math.max(1, dist2(a, b)));   // écarter = zoomer (zoom = largeur visible → ratio inversé)
  orbitCamera((c.x - tPinch.x) * 0.005, -(c.y - tPinch.y) * 0.005);
  tPinch.x = c.x; tPinch.y = c.y;
  if (e.cancelable) e.preventDefault();
}, { capture: true, passive: false });
window.addEventListener('keydown', e => {
  Sound.resume();   // 1er geste clavier → autorise l'audio (politique autoplay navigateur)
  // Saisie dans un champ éditable (ex. inputs du panneau d'équilibrage Tweakpane) : laisser Backspace/
  // Entrée/lettres au champ qui a le focus — ne PAS déclencher les raccourcis de jeu par-dessus.
  const _ae = e.target;
  if (_ae && (_ae.isContentEditable || (_ae.tagName === 'INPUT' && _ae.type !== 'range') || _ae.tagName === 'TEXTAREA' || _ae.tagName === 'SELECT')) {
    // Entrée = valider : on retire le focus (Tweakpane committe sur blur) plutôt que de laisser le curseur
    // clignoter dans le champ. Hors <textarea> où Entrée insère un saut de ligne.
    if (e.key === 'Enter' && _ae.tagName !== 'TEXTAREA') { try { _ae.blur(); } catch (_) {} e.preventDefault(); }
    return;
  }
  if (bestiaireOpen()) return;   // l'overlay Bestiaire (iframe) capture les entrées ; ne pas piloter le jeu derrière
  // capture d'un raccourci dans les Options (Échap = annuler la capture)
  if (MFUI.mode === 'options' && MFUI.rebinding) {
    if (e.code !== 'Escape') Keybinds.set(MFUI.rebinding, e.code);
    MFUI.rebinding = null; e.preventDefault(); return;
  }
  if (e.code === Keybinds.get('mute')) { toast(Sound.toggleMute() ? '🔇 ' + tr('Son coupé') : '🔊 ' + tr('Son activé')); return; }
  if (DeckLesson.key(e)) { e.preventDefault(); return; }   // leçon des decks : Entrée ou Espace continue, Échap quitte
  if (MFMenu.turnPage(e.key)) { e.preventDefault(); return; }   // pages de l'Histoire du Codex (flèches)
  if (MFUI.mode !== 'play' && MFMenu.sortKey(e.code)) { e.preventDefault(); return; }   // tri des cartes, Decks et Collection
  if (e.key === 'Escape') { backOrCancel(); return; }
  if (WorkshopUI.key(e)) { e.preventDefault(); return; }
  // Bac à sable : [Tab] bascule le camp contrôlé (J1 ↔ J2) et recadre la caméra.
  if (MFUI.mode === 'play' && MFUI.watch && e.code === Keybinds.get('sandboxSide')) { e.preventDefault(); watchNext(); return; }   // spectateur : l'autre joueur
  if (MFUI.mode === 'play' && world.sandbox && e.code === Keybinds.get('sandboxSide')) { e.preventDefault(); toggleControlledSide(); return; }
  if (MFUI.mode !== 'play') { if ((e.key === 'Enter' || e.key === ' ') && MFUI.mode === 'menu' && !MFMenu.focused()) { if (MFProgress.unlocked('ia')) MFUI.mode = 'faction'; else if (MFProgress.unlocked('decks')) MFUI.mode = 'decks'; else startTutorial(); } return; }
  if (Trials3D.key(e)) { e.preventDefault(); return; }   // épreuve : Entrée ou Espace commence
  if (Tutorial.key(e)) { e.preventDefault(); return; }   // introduction : Entrée ou Espace continue
  if (e.code === Keybinds.get('levelView')) { e.preventDefault(); if (!e.repeat) levelView(); return; }
  // Flèches : défilement de la caméra tant que la touche est tenue (cameraScroll), sauf si le joueur a donné cette touche à une action.
  if (PAN_KEYS[e.code] && !Keybinds.actionForCode(e.code)) { panKeys.add(e.code); e.preventDefault(); return; }
  // [Suppr] : sacrifie l'unité/bâtiment allié sélectionné (le Sanctuaire est protégé).
  if (e.code === Keybinds.get('sacrifice')) {
    const s = MFUI.selected;
    if (selectionOf(MFUI).length > 1) refuse(tr('Sélectionnez un seul élément pour le détruire.'));   // un groupe ne se détruit pas d'une touche
    else if (s && !s.dead && isMine(s)) {
      if (s.kind === 'sanctuaire') refuse(tr('Le Sanctuaire ne peut pas être détruit.'));
      else order({ k: 'destroy', id: s.id }, (r) => { if (r.ok && MFUI.selected === s) MFUI.selected = null; });
    }
    e.preventDefault(); return;
  }
  // [Espace] : pause/reprise de la production des demeures alliées sélectionnées.
  if (e.code === Keybinds.get('pauseProd') && !HUD3D.focused()) {
    const ds = selectedDemeures(MFUI);
    if (ds.length) toggleWork(ds);
    e.preventDefault(); return;
  }
  // Gestion clavier des bâtiments alliés sélectionnés (demeures et tours) : [U] évoluer (rebindable, groupe compris) ·
  // [H/D/C/T/S/V] améliorer une stat (positionnel, fixe ; un seul bâtiment à la fois).
  {
    const ds = selectedBuildings(MFUI), s = ds[0];
    if (ds.length && e.code === Keybinds.get('evolve')) { evolveSelection(); e.preventDefault(); return; }
    if (e.code === Keybinds.get('move')) { if (Move3D.held()) Move3D.cancel(); else if (Move3D.mover()) Move3D.start(Move3D.mover()); e.preventDefault(); return; }
    if (ds.length === 1 && selectionOf(MFUI).length === 1) {
      const k = e.key.toLowerCase();
      if (BUILDING_STAT_KEYS[k]) { order({ k: 'stat', b: s.id, stat: BUILDING_STAT_KEYS[k] }, (r) => { if (r.ok) Sound.upgrade(); else refuse(tr(r.why)); }); e.preventDefault(); return; }
    }
  }
  // Visée manuelle de la Protection de Rê (rebindable) : bascule sans cliquer le bouton → le curseur reste sur la cible.
  if (e.code === Keybinds.get('raAim')) {
    const p = player();
    if (isRa(powerDef(p, raIdx(p)))) {
      order({ k: 'manual' }, (r) => {
        if (r.ok) { Sound.divineToggle('ra_aim', r.manual); toast(r.manual ? tr('Visée manuelle de Rê') : tr('Visée automatique de Rê')); }
        else refuse(tr(r.why));
      });
      e.preventDefault(); return;
    }
  }
  if (HUD3D.focused() && (e.key === 'Enter' || e.key === ' ')) return;   // bouton du HUD atteint au clavier
  if (e.key === 'Enter' && TalksUI.chat()) { e.preventDefault(); return; }   // partie en ligne : écrire aux autres joueurs (docs/26)
  const homes = FACTIONS[player().faction].buildOrder;
  if (Cards3D.active()) {   // docs/18 : la touche de construction change de pioche, [1-7] prend une carte de la main
    if (e.code === Keybinds.get('build')) { Cards3D.choosePile(Cards3D.otherPile()); return; }
    if (e.code === Keybinds.get('turnDeck')) { if (!e.repeat) Cards3D.turn(); return; }
    const nth = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
    if (nth) { Cards3D.holdIndex(+nth[1] - 1); return; }
  }
  // revient à la construction ; avec le HUD Cartes, relève ou rabat l'éventail (raccourci personnalisable)
  if (e.code === Keybinds.get('build')) { if (MFUI.placing) cancelPlacing(); MFUI.buildMenu = HUD3D.style() === 'cartes' && !MFUI.buildMenu; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; return; }
  // [1..8] = cases de la grille 2×4, par POSITION physique (e.code → indépendant de l'AZERTY/QWERTY).
  const dg = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if (dg) { const i = +dg[1] - 1; if (homes[i]) startPlacing(homes[i]); return; }
  // pouvoirs divins : raccourcis personnalisables (défaut A/Z/E/R = Q/W/E/R par position), ordre des sorts
  const act = Keybinds.actionForCode(e.code);
  if (act && act.indexOf('power') === 0) { if (e.repeat) return; const i = HUD3D.powerAt(+act.slice(5) - 1); if (i >= 0) tryDivineMode(i); return; }
});
window.addEventListener('keyup', e => { panKeys.delete(e.code); });
window.addEventListener('blur', () => { panKeys.clear(); orbiting = false; });   // fenêtre quittée touche enfoncée : le keyup n'arrive jamais
// Le joueur a-t-il la Protection de Rê active en mode manuel (visée libre) ?
function raManualActive(p) { return p.raManual && raManualUnlocked(p) && raLit(p) >= 0; }
// Mode manuel de Rê : projette le curseur au sol ; la cible RATTRAPE ce point avec de la « lourdeur »
// (inertie du pyramidion) qui s'allège avec le niveau, jusqu'au contrôle instantané au niveau ultime (raAimRate).
const AIM_EVERY = 0.15, AIM_MOVE = 1.5;   // online: s between two orders of aim, and the least move worth one
let raHand = null, raSent = null, raWait = 0;   // online: where the hand is, ahead of the point both computers have
function updateRaAim(dt) {
  const p = player();
  if (MFUI.watch || !raManualActive(p)) { raHand = raSent = null; return; }
  const gd = pickGround(MFUI.nx, MFUI.ny);
  if (!gd) return;
  const target = raClampToRange(p, gd.x, gd.y);
  const rate = raAimRate(p), net = Duel.on(), from = net ? raHand : p.raAim;
  const k = !from || rate === Infinity ? 1 : 1 - Math.exp(-rate * (dt || 0));   // lerp framerate-indépendant
  const at = k === 1 ? target : raClampToRange(p, from.x + (target.x - from.x) * k, from.y + (target.y - from.y) * k);
  if (!net) { p.raAim = at; return; }
  raHand = at; raWait -= dt || 0;
  if (raWait <= 0 && (!raSent || Math.hypot(at.x - raSent.x, at.y - raSent.y) > AIM_MOVE)) { raWait = AIM_EVERY; raSent = at; order({ k: 'aim', x: at.x, y: at.y }); }
}
function toggleWork(ds) { order({ k: 'work', ids: idsOf(ds) }, (r) => { if (r.ok) toast(r.paused ? tr('Production en pause') : tr('Production reprise')); }); }
/* Repairs (docs/04): starts those that wait, or stops them all if every damaged one is already under repair. */
function toggleRepair(list) {
  const hurt = list.filter((e) => e.hp < e.maxHp), on = !repairsOn(world, hurt), of = on && hurt.length ? hurt : list;
  order({ k: 'mend', ids: idsOf(of.filter((e) => e.kind !== 'sanctuaire')), temple: of.some((e) => e.kind === 'sanctuaire'), on }, (r) => { if (r.ok) { Sound.select(); toast(r.on ? tr('Réparation en cours') : tr('Réparation arrêtée')); } else refuse(tr(r.why)); });
}
function tryDivineMode(idx) {
  idx = idx || 0;
  if (Tutorial.refuses('power', idx)) return;
  if (MFUI.watch) { refuse(tr('Vous regardez cette partie')); return; }
  const p = player();
  // Pouvoir à BASCULE (auras de Khemet) : allumage/extinction immédiat via toggleDivine ; un pouvoir ciblé éteint passe par la visée, plus bas.
  if (powerDef(p, idx).mode === 'toggle' && (!powerDef(p, idx).targeted || p.toggles[idx])) {
    cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null;
    order({ k: 'toggle', i: idx }, (r) => { if (r.ok) Sound.divineToggle(powerDef(p, idx).behavior, r.active); else refuse(tr(r.why)); });
    return;
  }
  if (!powerUnlocked(p, idx)) { refuse(tr('Pouvoir verrouillé')); return; }
  const run = secondStep(world, p, idx);
  if (run && run.aim && !run.busy) { const on = MFUI.divineMode === idx; cancelPlacing(); MFUI.abilityMode = null; MFUI.divineMode = on ? null : idx; return; }   // Vishnu: the next step is aimed too
  if (run) {   // running already: the same button plays its second step
    MFUI.divineMode = null;
    if (idx === danceIdx()) { if (!secondStep(world, p, idx).busy) strikeDrum(idx); return; }
    order({ k: 'cast', i: idx }, (r) => { if (r.ok) Sound.cast(powerDef(p, idx).behavior); else refuse(tr(r.why)); });
    return;
  }
  if (p.powerCd[idx] > 0) { refuse(tr('Pouvoir en recharge')); return; }
  if (p.faveur < Math.max(divineCost(p, idx), powerDef(p, idx).mode === 'toggle' ? toggleFloor(p, idx) : 0) && !costless(p)) { refuse(tr('Pas assez de Faveur')); return; }
  cancelPlacing(); MFUI.abilityMode = null;
  if (powerDef(p, idx).targeted === false) {   // sort non ciblé (ex. tsunami) : lancement immédiat, sans viser
    order({ k: 'cast', i: idx }, (r) => { if (r.ok) Sound.cast(powerDef(p, idx).behavior); else refuse(tr(r.why)); });
    MFUI.divineMode = null; return;
  }
  MFUI.divineMode = (MFUI.divineMode === idx) ? null : idx;
}

/* Raccourcis clavier d'amélioration de stat d'une demeure sélectionnée (lettre → clé sim) : H=PV, D=Dégâts, C=Cadence, T=Portée, S=Vitesse, V=Vision. ([U] = Évoluer, géré à part ; T plutôt que R pour ne pas masquer le 4ᵉ pouvoir.) */
const BUILDING_STAT_KEYS = { h: 'hp', d: 'dmg', c: 'atkSpeed', t: 'range', s: 'speed', v: 'vision' };
/* Indice « [X] » de la touche d'amélioration pour une stat (chaîne vide si non mappée), pour les tooltips. */
function statHotkeyHint(stat) { const l = Object.keys(BUILDING_STAT_KEYS).find(k => BUILDING_STAT_KEYS[k] === stat); return l ? '   [' + l.toUpperCase() + ']' : ''; }
/* --- HUD (plein écran) --- */
const HUD_FONT = { toString: () => "'Alegreya Sans', 'Segoe UI', " + MFI18N.faces('text') + ', sans-serif' };   // read at each use: the language can change
/* Writes a text where ◆ stands for gold: the painted coin takes its place. Follows the font and the alignment of the canvas. */
function coinText(g, s, x, y) {
  const parts = String(s).split('◆'), im = parts.length > 1 && paintImage('gold'); if (!im) { g.fillText(s, x, y); return; }
  const size = parseFloat(/([\d.]+)px/.exec(g.font)[1]) * 1.05, k = size * 1.15, align = g.textAlign, w = parts.map((p) => g.measureText(p).width), all = w.reduce((a, b) => a + b, 0) + k * (parts.length - 1);
  let at = x - (align === 'center' ? all / 2 : align === 'right' ? all : 0); g.textAlign = 'left';
  const mid = g.textBaseline === 'middle' ? 0 : size * 0.33;
  parts.forEach((p, i) => { if (i) { g.drawImage(im, at, y - mid - size / 2, size, size); at += k; } g.fillText(p, at, y); at += w[i]; });
  g.textAlign = align;
}
function T(g, s, x, y, c, align, size, weight) {
  g.font = (weight || 'bold') + ' ' + Math.round((size || 14) * 1.15) + 'px ' + HUD_FONT; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(0,0,0,0.6)'; coinText(g, s, x + 1, y + 1); g.fillStyle = c; coinText(g, s, x, y);
}
// Survol & tooltip (coords écran). MFUI.hover = bouton sous le curseur cette frame, avec délai d'apparition.
const TOOLTIP_DELAY = 0.25;   // s avant affichage du tooltip
function registerButton(b) {
  MFUI.buttons.push(b);
  // un bouton désactivé montre quand même son tooltip (nom/coût d'un pouvoir pas encore payable) ; seule l'ACTION est bloquée (cf. hitButtons).
  if (b.tooltip && MFUI.mx >= b.x && MFUI.mx <= b.x + b.w && MFUI.my >= b.y && MFUI.my <= b.y + b.h) MFUI.hover = b;
}
function winBtn(g, x, y, w, h, label, opts) {
  opts = opts || {};
  const hot = !opts.disabled && MFUI.mx >= x && MFUI.mx <= x + w && MFUI.my >= y && MFUI.my <= y + h;
  g.fillStyle = opts.disabled ? 'rgba(34,36,48,0.9)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = opts.disabled ? '#3a3f52' : hot ? '#a9caff' : (opts.border || '#56688f'); g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  T(g, label, x + (opts.center ? w / 2 : 8), y + h / 2 + 4, opts.disabled ? '#777e94' : (opts.color || '#e6edff'), opts.center ? 'center' : 'left', opts.size || 13);
  if (opts.action || opts.tooltip) registerButton({ x: x, y: y, w: w, h: h, action: opts.action, disabled: opts.disabled, tooltip: opts.tooltip });
  return hot;
}
/* Tooltip canvas (coords écran) : boîte multi-lignes près du curseur, clampée aux bords de l'écran. */
function drawTooltip3D(g, lines, mx, my, W, H) {
  if (typeof lines === 'string') lines = lines.split('\n');
  lines = lines.filter(function (l) { return l != null; });
  if (!lines.length) return;
  const pad = 8, lh = 18, fs = 13;
  g.font = 'bold ' + Math.round(fs * 1.15) + 'px ' + HUD_FONT;
  let tw = 0; for (const l of lines) tw = Math.max(tw, g.measureText(l).width);
  const bw = Math.min(W - 8, tw + pad * 2), bh = lines.length * lh + pad * 2 - 4;
  let bx = mx + 16, by = my + 16;
  if (bx + bw > W - 6) bx = mx - 16 - bw;
  if (bx < 6) bx = 6;
  if (by + bh > H - 6) by = my - 16 - bh;
  if (by < 6) by = 6;
  g.fillStyle = 'rgba(8,12,24,0.97)'; g.fillRect(bx, by, bw, bh);
  g.strokeStyle = '#7a5cff'; g.lineWidth = 1.5; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  for (let i = 0; i < lines.length; i++) T(g, lines[i], bx + pad, by + pad + fs + i * lh, i === 0 ? '#ffd54a' : '#cdd6ee', 'left', fs, i === 0 ? 'bold' : 'normal');
}
/* Icônes vectorielles (monochrome, nettes à toute échelle) pour stats & pouvoirs.
 * `id` = identifiant STAT_ICONS/POWER_ICONS ; dessinée dans une boîte `s`×`s` à (x,y). */
/* Silhouette de bouclier partagée par les glyphes d'armure 3D (héraldique : haut droit, pointe basse). */
function shield3D(g, cx, cy, r) {
  g.beginPath();
  g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy - r);
  g.lineTo(cx + r, cy - r * 0.1); g.quadraticCurveTo(cx + r, cy + r * 0.7, cx, cy + r);
  g.quadraticCurveTo(cx - r, cy + r * 0.7, cx - r, cy - r * 0.1); g.closePath();
}
/* Glyphs that have a painted icon (docs/07 « Icônes peintes ») ; the strokes below stay for the others, and while the picture loads. */
const CANVAS_ART = { gold: 'gold', faveur: 'favor', charisme: 'rally', charge: 'charge', 'defense-ultime': 'defense-ultime', bite: 'fury', trait: 'trait', constrict: 'constrict', armWall: 'wall', catapult: 'catapult', beam: 'beam', cri: 'cri', petrify: 'petrify', armDivine: 'aegis',
  ability: 'skills/star', stone: 'stone', choke: 'choke', chains: 'chains', roots: 'roots', slowed: 'slowed', regrow: 'hydra', synaspismos: 'band', venom: 'poison', amulet: 'oudjat' };
function drawIcon3D(g, id, x, y, s, col) {
  s = s || 18; col = col || '#cdd6ee';
  const art = CANVAS_ART[id] && paintImage(CANVAS_ART[id]); if (art) { g.drawImage(art, x, y, s, s); return; }
  const cx = x + s / 2, cy = y + s / 2, r = s * 0.34;
  g.save(); g.lineWidth = Math.max(1.5, s * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = col; g.strokeStyle = col;
  function rect(a, b, w, h) { g.fillRect(cx + a, cy + b, w, h); }
  switch (id) {
    case 'hp': { g.fillStyle = '#ff6a6a'; g.beginPath(); g.moveTo(cx, cy + r); g.bezierCurveTo(cx - r * 1.4, cy - r * 0.3, cx - r * 0.5, cy - r, cx, cy - r * 0.4); g.bezierCurveTo(cx + r * 0.5, cy - r, cx + r * 1.4, cy - r * 0.3, cx, cy + r); g.fill(); break; }
    case 'dmg': { g.strokeStyle = '#ffb86a'; g.lineWidth = Math.max(1.6, s * 0.11);
      // lame verticale pointe en haut + pommeau
      g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r * 0.85); g.stroke();
      // garde / quillons horizontaux
      g.beginPath(); g.moveTo(cx - r * 0.7, cy + r * 0.35); g.lineTo(cx + r * 0.7, cy + r * 0.35); g.stroke();
      // pommeau
      g.beginPath(); g.arc(cx, cy + r * 0.85, Math.max(1, s * 0.07), 0, 6.2832); g.fillStyle = '#ffb86a'; g.fill(); break; }   // épée : lame + garde + pommeau
    case 'rate': { g.strokeStyle = '#9fd6ff'; g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.stroke(); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - r * 0.6); g.moveTo(cx, cy); g.lineTo(cx + r * 0.5, cy); g.stroke(); break; }
    case 'range': { g.strokeStyle = '#9fd6a0'; g.lineWidth = Math.max(1, s * 0.09); g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.5, 0, 6.2832); g.stroke(); g.fillStyle = '#9fd6a0'; g.beginPath(); g.arc(cx, cy, Math.max(1, r * 0.18), 0, 6.2832); g.fill(); break; }   // cible (bullseye)
    case 'vision': { g.strokeStyle = '#7fd2ff'; g.beginPath(); g.moveTo(cx - r, cy); g.quadraticCurveTo(cx, cy - r, cx + r, cy); g.quadraticCurveTo(cx, cy + r, cx - r, cy); g.stroke(); g.fillStyle = '#7fd2ff'; g.beginPath(); g.arc(cx, cy, r * 0.32, 0, 6.2832); g.fill(); break; }
    case 'speed': { g.strokeStyle = '#e0d06a'; g.lineWidth = Math.max(1.8, s * 0.12); g.lineCap = 'round'; g.lineJoin = 'round';
      // deux jambes en foulée : bassin horizontal en haut d'où partent les hanches
      const hipL = cx - r * 0.45, hipR = cx + r * 0.45, hipY = cy - r * 0.75;
      g.beginPath(); g.moveTo(hipL, hipY); g.lineTo(hipR, hipY); g.stroke();             // bassin / hanche
      // jambe avant : hanche droite -> genou avancé -> cheville, + pied vers la droite
      g.beginPath(); g.moveTo(hipR, hipY); g.lineTo(cx + r * 0.65, cy + r * 0.1); g.lineTo(cx + r * 0.45, cy + r * 0.85);
      g.lineTo(cx + r * 0.95, cy + r * 0.85); g.stroke();
      // jambe arrière : hanche gauche -> genou plié en arrière -> cheville, + pied vers la gauche
      g.beginPath(); g.moveTo(hipL, hipY); g.lineTo(cx - r * 0.7, cy - r * 0.05); g.lineTo(cx - r * 0.45, cy + r * 0.75);
      g.lineTo(cx - r * 0.95, cy + r * 0.75); g.stroke();
      break; }   // jambes de course (bassin + genoux pliés + pieds)
    case 'armor': { g.strokeStyle = '#c9cdd6'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy - r * 0.5); g.lineTo(cx + r * 0.7, cy + r * 0.5); g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.7, cy + r * 0.5); g.lineTo(cx - r, cy - r * 0.5); g.closePath(); g.stroke(); break; }
    case 'atktype': { g.strokeStyle = '#d6b58a'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r * 0.3); g.stroke(); g.fillStyle = '#d6b58a'; g.beginPath(); g.moveTo(cx - r * 0.5, cy + r * 0.3); g.lineTo(cx + r * 0.5, cy + r * 0.3); g.lineTo(cx, cy + r); g.closePath(); g.fill(); break; }
    // ---- types d'ARMURE (le glyphe encode la valeur ; libellé complet en tooltip) ----
    case 'armBare': { g.strokeStyle = '#caa98c'; g.lineWidth = Math.max(1.4, s * 0.09);   // buste nu : tête + épaules, pas de bouclier
      g.beginPath(); g.arc(cx, cy - r * 0.45, r * 0.4, 0, 6.2832); g.stroke();
      g.beginPath(); g.moveTo(cx - r * 0.85, cy + r); g.quadraticCurveTo(cx, cy - r * 0.1, cx + r * 0.85, cy + r); g.stroke(); break; }
    case 'armPadded': { g.strokeStyle = '#d8c27a'; shield3D(g, cx, cy, r); g.stroke();   // capitonnage : quadrillage matelassé
      g.lineWidth = Math.max(1, s * 0.06); g.beginPath();
      g.moveTo(cx - r * 0.6, cy - r * 0.4); g.lineTo(cx + r * 0.6, cy + r * 0.3);
      g.moveTo(cx + r * 0.6, cy - r * 0.4); g.lineTo(cx - r * 0.6, cy + r * 0.3); g.stroke(); break; }
    case 'armMail': { g.strokeStyle = '#aab6c4'; shield3D(g, cx, cy, r); g.stroke();   // maille : semis de petits anneaux
      g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = '#7c8a9c';
      const rg = r * 0.16; for (const p of [[-0.4, -0.35], [0.4, -0.35], [0, -0.05], [-0.4, 0.25], [0.4, 0.25]]) { g.beginPath(); g.arc(cx + p[0] * r, cy + p[1] * r, rg, 0, 6.2832); g.stroke(); } break; }
    case 'armPlate': { g.fillStyle = '#dfe4ee'; shield3D(g, cx, cy, r); g.fill();   // plaque lisse + reflet
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(1.4, s * 0.09); g.beginPath(); g.moveTo(cx - r * 0.15, cy - r * 0.6); g.lineTo(cx - r * 0.15, cy + r * 0.4); g.stroke(); break; }
    case 'armScale': { g.strokeStyle = '#a9c4a0'; shield3D(g, cx, cy, r); g.stroke();   // écailles : arcs en chevrons décalés
      g.lineWidth = Math.max(1, s * 0.06); g.strokeStyle = '#5e7d57';
      for (const row of [[-0.4, [-0.45, 0.15]], [0.0, [-0.65, -0.1, 0.45]], [0.4, [-0.45, 0.15]]]) { for (const ox of row[1]) { g.beginPath(); g.arc(cx + ox * r, cy + row[0] * r, r * 0.28, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); } } break; }
    case 'armWall': { g.fillStyle = '#b9a98f';   // mur crénelé
      g.fillRect(cx - r, cy - r * 0.2, r * 2, r * 1.1);
      for (const ox of [-1, -0.2, 0.6]) g.fillRect(cx + ox * r, cy - r, r * 0.6, r * 0.85);
      g.strokeStyle = '#7a6f5a'; g.lineWidth = Math.max(1, s * 0.05);
      g.beginPath(); g.moveTo(cx, cy - r * 0.2); g.lineTo(cx, cy + r * 0.9); g.moveTo(cx - r, cy + r * 0.35); g.lineTo(cx + r, cy + r * 0.35); g.stroke(); break; }
    case 'armDivine': { g.fillStyle = '#ffe08a'; shield3D(g, cx, cy, r * 0.82); g.fill();   // bouclier auréolé
      g.strokeStyle = '#fff4c0'; g.lineWidth = Math.max(1.2, s * 0.07);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); g.lineTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2); g.stroke(); } break; }
    // ---- types d'ATTAQUE ----
    case 'atkSlash': { g.strokeStyle = '#e6e9f0'; g.lineWidth = Math.max(1.6, s * 0.11);   // épée
      g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r * 0.55); g.stroke();
      g.beginPath(); g.moveTo(cx - r * 0.6, cy + r * 0.2); g.lineTo(cx + r * 0.6, cy + r * 0.2); g.stroke();
      g.fillStyle = '#e6e9f0'; g.beginPath(); g.arc(cx, cy + r * 0.75, Math.max(1, s * 0.08), 0, 6.2832); g.fill(); break; }
    case 'atkPierce': { g.strokeStyle = '#cfe0a0'; g.lineWidth = Math.max(1.6, s * 0.1);   // pointe de flèche / lance
      g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
      g.fillStyle = '#cfe0a0'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx - r * 0.45, cy - r * 0.3); g.lineTo(cx + r * 0.45, cy - r * 0.3); g.closePath(); g.fill(); break; }
    case 'atkBlunt': { g.fillStyle = '#cdbf9f'; g.fillRect(cx - r * 0.85, cy - r, r * 1.5, r * 0.95);   // masse / marteau
      g.strokeStyle = '#8c7d5e'; g.lineWidth = Math.max(1, s * 0.06); g.strokeRect(cx - r * 0.85, cy - r, r * 1.5, r * 0.95);
      g.fillStyle = '#cdbf9f'; g.fillRect(cx - r * 0.12, cy, r * 0.28, r * 1.1); break; }
    case 'atkMagic': { g.fillStyle = '#d9b8ff'; g.beginPath(); g.arc(cx, cy, r * 0.4, 0, 6.2832); g.fill();   // orbe + étincelles
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - r * 0.12, cy - r * 0.12, r * 0.13, 0, 6.2832); g.fill();
      g.strokeStyle = '#d9b8ff'; g.lineWidth = Math.max(1, s * 0.07);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); g.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.stroke(); } break; }
    case 'atkSiege': { g.fillStyle = '#b79b73'; g.fillRect(cx - r, cy - r * 0.35, r * 1.8, r * 0.7);   // bélier (poutre + tête ferrée)
      g.fillStyle = '#8a6e4a'; g.beginPath(); g.arc(cx - r * 0.8, cy, r * 0.45, 0, 6.2832); g.fill();
      g.strokeStyle = '#6f5536'; g.lineWidth = Math.max(1, s * 0.05); g.beginPath(); g.moveTo(cx + r * 0.7, cy - r * 0.35); g.lineTo(cx + r * 0.7, cy + r * 0.35); g.stroke(); break; }
    case 'atkDivine': { g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(cx, cy, r * 0.32, 0, 6.2832); g.fill();   // glyphe rayonnant
      g.strokeStyle = '#fff4c0'; g.lineWidth = Math.max(1.2, s * 0.08);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const l = (k % 2 ? 0.7 : 1.05); g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5); g.lineTo(cx + Math.cos(a) * r * l, cy + Math.sin(a) * r * l); g.stroke(); } break; }
    case 'spawn': { g.strokeStyle = '#bfe7b0'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke(); break; }
    case 'plus': { g.strokeStyle = col === '#777e94' ? col : '#7fe0a0'; g.lineWidth = Math.max(1.8, s * 0.14); g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy - r * 0.85); g.lineTo(cx, cy + r * 0.85); g.moveTo(cx - r * 0.85, cy); g.lineTo(cx + r * 0.85, cy); g.stroke(); break; }   // bouton « améliorer »
    case 'minus': { g.strokeStyle = col === '#777e94' ? col : '#e0a06a'; g.lineWidth = Math.max(1.8, s * 0.14); g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - r * 0.85, cy); g.lineTo(cx + r * 0.85, cy); g.stroke(); break; }   // bouton « réduire »
    case 'rank': { g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.lineTo(cx - r, cy + r); g.closePath(); g.fill(); break; }
    case 'gold': { g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fill(); g.fillStyle = '#0c1020'; g.font = 'bold ' + (s * 0.6) + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', cx, cy + 1); break; }
    case 'prod': { g.fillStyle = '#bfe7b0'; g.fillRect(cx - r * 0.7, cy - r, r * 0.5, r * 2); g.fillRect(cx + r * 0.2, cy - r, r * 0.5, r * 2); break; }
    case 'bolt': { g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(cx + r * 0.3, cy - r); g.lineTo(cx - r * 0.6, cy + r * 0.1); g.lineTo(cx, cy + r * 0.1); g.lineTo(cx - r * 0.3, cy + r); g.lineTo(cx + r * 0.6, cy - r * 0.1); g.lineTo(cx, cy - r * 0.1); g.closePath(); g.fill(); break; }
    case 'storm': { g.strokeStyle = '#bfe7ff'; g.beginPath(); g.arc(cx - r * 0.3, cy - r * 0.3, r * 0.7, 0.3, 3.4); g.stroke(); g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(cx + r * 0.1, cy - r * 0.2); g.lineTo(cx - r * 0.3, cy + r * 0.5); g.lineTo(cx + r * 0.1, cy + r * 0.5); g.lineTo(cx - r * 0.1, cy + r); g.lineTo(cx + r * 0.4, cy + r * 0.2); g.lineTo(cx + r * 0.1, cy + r * 0.2); g.closePath(); g.fill(); break; }
    case 'tempest': { g.strokeStyle = '#dcd0ff'; g.beginPath(); g.moveTo(cx - r, cy - r * 0.4); g.lineTo(cx + r, cy - r * 0.4); g.moveTo(cx - r * 0.5, cy + r * 0.2); g.lineTo(cx + r, cy + r * 0.2); g.moveTo(cx - r, cy + r * 0.8); g.lineTo(cx + r * 0.4, cy + r * 0.8); g.stroke(); break; }
    case 'wave': { g.strokeStyle = '#7fc8ff'; g.beginPath(); g.moveTo(cx - r, cy + r * 0.3); g.quadraticCurveTo(cx - r * 0.5, cy - r * 0.5, cx, cy + r * 0.3); g.quadraticCurveTo(cx + r * 0.5, cy + r, cx + r, cy + r * 0.3); g.stroke(); break; }
    case 'hammer': { g.fillStyle = '#cdbf9f'; g.fillRect(cx - r, cy - r, r * 2, r * 0.8); g.fillRect(cx - r * 0.25, cy - r * 0.2, r * 0.5, r * 1.2); break; }
    case 'sun': { const sc = col === '#777e94' ? col : '#ffd24a';   // Protection de Rê : disque + 8 rayons
      g.fillStyle = sc; g.beginPath(); g.arc(cx, cy, r * 0.5, 0, 6.2832); g.fill();
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.08);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); g.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.stroke(); }
      break; }
    case 'aim': { const sc = col === '#777e94' ? col : '#ffd24a';   // visée solaire : réticule + anneau + rayons
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.08);
      g.beginPath(); g.arc(cx, cy, r * 0.55, 0, 6.2832); g.stroke();                                   // anneau
      g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx - r * 0.35, cy); g.moveTo(cx + r * 0.35, cy); g.lineTo(cx + r, cy);
      g.moveTo(cx, cy - r); g.lineTo(cx, cy - r * 0.35); g.moveTo(cx, cy + r * 0.35); g.lineTo(cx, cy + r); g.stroke();   // branches du réticule
      g.fillStyle = '#fff8d2'; g.beginPath(); g.arc(cx, cy, r * 0.15, 0, 6.2832); g.fill();             // mille central
      break; }
    case 'shield': { const sc = col === '#777e94' ? col : '#ffd54a';   // Bouclier d'Osiris : égide dorée + œil oudjat
      g.fillStyle = sc; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.8, cy - r * 0.55); g.lineTo(cx + r * 0.55, cy + r * 0.6); g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.55, cy + r * 0.6); g.lineTo(cx - r * 0.8, cy - r * 0.55); g.closePath(); g.fill();
      g.strokeStyle = col === '#777e94' ? '#22242f' : '#7a4b12'; g.lineWidth = Math.max(1.2, s * 0.07);
      g.beginPath(); g.moveTo(cx - r * 0.35, cy - r * 0.1); g.quadraticCurveTo(cx, cy - r * 0.35, cx + r * 0.35, cy - r * 0.1); g.stroke();   // arc de l'œil
      g.fillStyle = col === '#777e94' ? '#22242f' : '#7a4b12'; g.beginPath(); g.arc(cx, cy - r * 0.05, r * 0.14, 0, 6.2832); g.fill();
      break; }
    case 'mana': { g.fillStyle = col;   // goutte d'énergie arcanique
      g.beginPath(); g.moveTo(cx, cy - r); g.bezierCurveTo(cx + r * 0.9, cy - r * 0.1, cx + r * 0.7, cy + r, cx, cy + r); g.bezierCurveTo(cx - r * 0.7, cy + r, cx - r * 0.9, cy - r * 0.1, cx, cy - r); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(cx - r * 0.25, cy + r * 0.1, r * 0.2, 0, 6.2832); g.fill(); break; }
    case 'faveur': { g.fillStyle = col;   // étoile à 5 branches (faveur de créature)
      g.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5, ai = a + Math.PI / 5; if (k === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(ai) * r * 0.45, cy + Math.sin(ai) * r * 0.45); } g.closePath(); g.fill(); break; }
    case 'charisme': { const sc = col === '#777e94' ? col : (col || '#c77dff');   // Charisme : étendard de ralliement (hampe + oriflamme triangulaire)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.09); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - r * 0.55, cy - r); g.lineTo(cx - r * 0.55, cy + r); g.stroke();   // hampe (pole)
      g.fillStyle = sc; g.beginPath();   // oriflamme triangulaire flottant à droite
      g.moveTo(cx - r * 0.55, cy - r * 0.95); g.lineTo(cx + r * 0.95, cy - r * 0.5); g.lineTo(cx - r * 0.55, cy + r * 0.05); g.closePath(); g.fill();
      g.fillStyle = sc; g.beginPath(); g.arc(cx - r * 0.55, cy - r, r * 0.17, 0, 6.2832); g.fill(); break; }   // pommeau de hampe
    case 'ability': { const sc = col === '#777e94' ? col : (col || '#dcd0ff');   // capacité : étincelle + cercle d'impact
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.09); g.beginPath(); g.arc(cx, cy, r * 0.85, 0, 6.2832); g.stroke();
      g.fillStyle = sc; g.beginPath(); g.moveTo(cx + r * 0.2, cy - r * 0.7); g.lineTo(cx - r * 0.35, cy + r * 0.05); g.lineTo(cx, cy + r * 0.05); g.lineTo(cx - r * 0.2, cy + r * 0.7); g.lineTo(cx + r * 0.4, cy - r * 0.05); g.lineTo(cx, cy - r * 0.05); g.closePath(); g.fill(); break; }
    case 'catapult': { const sc = col === '#777e94' ? col : (col || '#cdbf9f');   // Catapulter : bras de catapulte + rocher en cloche
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.09); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - r, cy + r * 0.8); g.lineTo(cx + r * 0.7, cy + r * 0.8); g.stroke();   // châssis
      g.fillStyle = sc; g.beginPath(); g.arc(cx - r * 0.65, cy + r * 1.0, r * 0.2, 0, 6.2832); g.fill(); g.beginPath(); g.arc(cx + r * 0.35, cy + r * 1.0, r * 0.2, 0, 6.2832); g.fill();   // roues
      g.strokeStyle = sc; g.beginPath(); g.moveTo(cx - r * 0.5, cy + r * 0.8); g.lineTo(cx + r * 0.55, cy - r * 0.55); g.stroke();   // bras incliné
      g.fillStyle = col === '#777e94' ? col : '#9aa6c4'; g.beginPath(); g.arc(cx + r * 0.7, cy - r * 0.85, r * 0.32, 0, 6.2832); g.fill();   // rocher lancé en cloche
      g.strokeStyle = col === '#777e94' ? col : '#9aa6c4'; g.lineWidth = Math.max(1, s * 0.05); g.setLineDash([s * 0.06, s * 0.08]);
      g.beginPath(); g.moveTo(cx + r * 0.55, cy - r * 0.55); g.quadraticCurveTo(cx + r * 0.75, cy - r * 1.05, cx + r * 0.7, cy - r * 0.85); g.stroke(); g.setLineDash([]); break;   // trajectoire pointillée
    }
    case 'charge': { const sc = col === '#777e94' ? col : (col || '#ffcaa0');   // Charge d'Arès : couloir + chevrons vers l'avant
      g.strokeStyle = sc; g.lineWidth = Math.max(1.6, s * 0.11); g.lineCap = 'round'; g.lineJoin = 'round';
      for (const ox of [-0.75, -0.15, 0.45]) { g.beginPath(); g.moveTo(cx + ox * r, cy - r * 0.7); g.lineTo(cx + (ox + 0.5) * r, cy); g.lineTo(cx + ox * r, cy + r * 0.7); g.stroke(); } break; }
    case 'defense-ultime': { const sc = col === '#777e94' ? col : (col || '#8fc0f0');   // Défense ultime : bouclier + muster de lances qui se lèvent (renfort invoqué)
      // 3 pointes de lance dressées derrière le bouclier (le bloc de Myrmidons qui se rallie)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.2, s * 0.07); g.lineCap = 'round';
      for (const ox of [-0.62, 0, 0.62]) { g.beginPath(); g.moveTo(cx + ox * r, cy + r * 0.1); g.lineTo(cx + ox * r, cy - r * 1.15); g.stroke();
        g.fillStyle = sc; g.beginPath(); g.moveTo(cx + ox * r, cy - r * 1.35); g.lineTo(cx + ox * r - r * 0.2, cy - r * 1.0); g.lineTo(cx + ox * r + r * 0.2, cy - r * 1.0); g.closePath(); g.fill(); }   // fers de lance
      g.fillStyle = sc; shield3D(g, cx, cy + r * 0.25, r * 0.92); g.fill();   // bouclier au premier plan
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = Math.max(1.2, s * 0.08); g.beginPath(); g.moveTo(cx, cy - r * 0.35); g.lineTo(cx, cy + r * 0.9); g.stroke(); break; }   // nervure centrale
    case 'trait': { const sc = col === '#777e94' ? col : (col || '#c9ffd6');   // Trait d'Atalante : flèche (hampe + pointe + empennage)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.6, s * 0.11); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(cx - r, cy + r); g.lineTo(cx + r * 0.7, cy - r * 0.7); g.stroke();
      g.beginPath(); g.moveTo(cx + r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.15, cy - r * 0.65); g.moveTo(cx + r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.65, cy - r * 0.1); g.stroke();   // pointe
      g.beginPath(); g.moveTo(cx - r, cy + r); g.lineTo(cx - r * 0.55, cy + r * 0.75); g.moveTo(cx - r, cy + r); g.lineTo(cx - r * 0.75, cy + r * 0.55); g.stroke(); break; }   // empennage
    case 'petrify': { const sc = col === '#777e94' ? col : (col || '#c8b8d8');   // Regard pétrifiant : œil + cône de regard vers l'avant
      g.strokeStyle = sc; g.lineWidth = Math.max(1.3, s * 0.08); g.lineJoin = 'round';
      g.beginPath(); g.moveTo(cx - r * 0.6, cy); g.lineTo(cx + r, cy - r * 0.7); g.moveTo(cx - r * 0.6, cy); g.lineTo(cx + r, cy + r * 0.7); g.stroke();   // cône
      g.strokeStyle = sc; g.beginPath(); g.moveTo(cx - r, cy); g.quadraticCurveTo(cx - r * 0.6, cy - r * 0.5, cx - r * 0.2, cy); g.quadraticCurveTo(cx - r * 0.6, cy + r * 0.5, cx - r, cy); g.stroke();   // paupières
      g.fillStyle = sc; g.beginPath(); g.arc(cx - r * 0.6, cy, r * 0.22, 0, 6.2832); g.fill(); break; }   // pupille
    case 'cri': { const sc = col === '#777e94' ? col : (col || '#c8a0e0');   // Le Cri d'Euryale : onde sonore (arcs concentriques)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.3, s * 0.08);
      g.fillStyle = sc; g.beginPath(); g.arc(cx - r * 0.75, cy, r * 0.2, 0, 6.2832); g.fill();   // source
      for (const rr of [0.5, 0.85, 1.2]) { g.beginPath(); g.arc(cx - r * 0.75, cy, r * rr, -Math.PI / 3, Math.PI / 3); g.stroke(); } break; }   // fronts d'onde
    case 'constrict': { const sc = col === '#777e94' ? col : (col || '#a9c4a0');   // Constriction : serpent enroulé (spirale)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.6, s * 0.1); g.lineCap = 'round';
      g.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 3.2, rr = r * (0.25 + 0.24 * i / 30); const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); } g.stroke();
      g.fillStyle = sc; const ha = Math.PI * 3.2, hr = r * 0.49; g.beginPath(); g.arc(cx + Math.cos(ha) * hr, cy + Math.sin(ha) * hr, r * 0.16, 0, 6.2832); g.fill(); break; }   // tête
    case 'synaspismos': { const sc = col === '#777e94' ? col : (col || '#c9cdd6');   // Synaspismos : mur de boucliers imbriqués
      g.fillStyle = sc; for (const ox of [-0.55, 0.05]) { g.beginPath(); g.moveTo(cx + ox * r, cy - r * 0.8); g.lineTo(cx + (ox + 0.6) * r, cy - r * 0.55); g.lineTo(cx + (ox + 0.45) * r, cy + r * 0.7); g.lineTo(cx + (ox + 0.15) * r, cy + r * 0.9); g.lineTo(cx + (ox - 0.15) * r, cy + r * 0.7); g.lineTo(cx + ox * r, cy - r * 0.55); g.closePath(); g.fill(); }
      g.strokeStyle = '#5a3a1a'; g.lineWidth = Math.max(1, s * 0.05); g.beginPath(); g.moveTo(cx + 0.9 * r, cy - r); g.lineTo(cx + 0.9 * r, cy + r * 0.6); g.stroke(); break; }   // lance qui dépasse
    case 'dodge': { const sc = col === '#777e94' ? col : (col || '#bfe7c0');   // Esquive : flèche esquivée (swoosh contournant un point)
      g.strokeStyle = sc; g.lineWidth = Math.max(1.5, s * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
      g.fillStyle = '#8f8f9a'; g.beginPath(); g.arc(cx + r * 0.55, cy - r * 0.35, r * 0.2, 0, 6.2832); g.fill();   // tir esquivé
      g.beginPath(); g.moveTo(cx - r, cy + r * 0.6); g.quadraticCurveTo(cx, cy - r * 1.1, cx + r, cy + r * 0.6); g.stroke();   // trajectoire d'esquive
      g.beginPath(); g.moveTo(cx + r, cy + r * 0.6); g.lineTo(cx + r * 0.55, cy + r * 0.5); g.moveTo(cx + r, cy + r * 0.6); g.lineTo(cx + r * 0.9, cy + r * 0.1); g.stroke(); break; }
    case 'bite': { const sc = col === '#777e94' ? col : (col || '#e6d9c4');   // Double/Triple morsure : crocs (mâchoires)
      g.fillStyle = sc;
      for (const ox of [-0.6, 0, 0.6]) { g.beginPath(); g.moveTo(cx + ox * r - r * 0.2, cy - r * 0.9); g.lineTo(cx + ox * r + r * 0.2, cy - r * 0.9); g.lineTo(cx + ox * r, cy - r * 0.05); g.closePath(); g.fill(); }   // crocs supérieurs
      for (const ox of [-0.3, 0.3]) { g.beginPath(); g.moveTo(cx + ox * r - r * 0.2, cy + r * 0.9); g.lineTo(cx + ox * r + r * 0.2, cy + r * 0.9); g.lineTo(cx + ox * r, cy + r * 0.05); g.closePath(); g.fill(); } break; }   // crocs inférieurs
    case 'tetany': { const sc = col === '#777e94' ? col : (col || '#ffe08a');   // Tétanie : étoiles d'étourdissement autour d'une cible figée
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.09); g.fillStyle = sc;
      g.beginPath(); g.arc(cx, cy + r * 0.15, r * 0.3, 0, 6.2832); g.stroke();   // cible
      for (const p of [[-0.85, -0.6], [0.85, -0.6], [0, -1]]) { const px = cx + p[0] * r, py = cy + p[1] * r; g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.moveTo(px, py); g.lineTo(px + Math.cos(a) * r * 0.28, py + Math.sin(a) * r * 0.28); } g.stroke(); } break; }   // étincelles
    case 'venom': { const sc = col === '#777e94' ? col : (col || '#9fe08a');   // Venin : goutte de poison + bulles
      g.fillStyle = sc; g.beginPath(); g.moveTo(cx, cy - r); g.bezierCurveTo(cx + r * 0.85, cy - r * 0.1, cx + r * 0.6, cy + r, cx, cy + r); g.bezierCurveTo(cx - r * 0.6, cy + r, cx - r * 0.85, cy - r * 0.1, cx, cy - r); g.fill();
      g.fillStyle = col === '#777e94' ? '#22242f' : '#3a5a2a'; g.beginPath(); g.arc(cx - r * 0.15, cy + r * 0.2, r * 0.18, 0, 6.2832); g.fill(); g.beginPath(); g.arc(cx + r * 0.25, cy - r * 0.15, r * 0.12, 0, 6.2832); g.fill(); break; }
    case 'regrow': { const sc = col === '#777e94' ? col : (col || '#a9c4a0');   // Repousse : un cou qui se dédouble en deux têtes
      g.strokeStyle = sc; g.lineWidth = Math.max(1.6, s * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(cx, cy + r); g.lineTo(cx, cy); g.moveTo(cx, cy); g.lineTo(cx - r * 0.7, cy - r * 0.9); g.moveTo(cx, cy); g.lineTo(cx + r * 0.7, cy - r * 0.9); g.stroke();
      g.fillStyle = sc; g.beginPath(); g.arc(cx - r * 0.7, cy - r * 0.9, r * 0.24, 0, 6.2832); g.fill(); g.beginPath(); g.arc(cx + r * 0.7, cy - r * 0.9, r * 0.24, 0, 6.2832); g.fill(); break; }
    // ---- MARQUEURS DE STATUT (FX en jeu, docs/14 §7) — au-dessus de l'unité affligée ----
    case 'stone': { g.fillStyle = col || '#9a9aa2';   // PÉTRIFIÉ : bloc de pierre fissuré
      g.beginPath(); g.moveTo(cx - r, cy - r * 0.55); g.lineTo(cx - r * 0.5, cy - r); g.lineTo(cx + r * 0.85, cy - r * 0.75); g.lineTo(cx + r, cy + r * 0.5); g.lineTo(cx + r * 0.35, cy + r); g.lineTo(cx - r, cy + r * 0.7); g.closePath(); g.fill();
      g.strokeStyle = '#4a4a52'; g.lineWidth = Math.max(1, s * 0.06);
      g.beginPath(); g.moveTo(cx - r * 0.2, cy - r * 0.9); g.lineTo(cx + r * 0.1, cy - r * 0.1); g.lineTo(cx - r * 0.35, cy + r * 0.5); g.moveTo(cx + r * 0.1, cy - r * 0.1); g.lineTo(cx + r * 0.8, cy - r * 0.05); g.stroke(); break; }   // fissures
    case 'choke': { const sc = col || '#c8b0d8';   // ÉTOUFFEMENT : bulles d'air qui s'échappent
      g.strokeStyle = sc; g.lineWidth = Math.max(1.2, s * 0.07); g.fillStyle = sc;
      for (const b of [[-0.35, 0.7, 0.28], [0.2, 0.1, 0.36], [-0.1, -0.7, 0.24]]) { g.beginPath(); g.arc(cx + b[0] * r, cy + b[1] * r, r * b[2], 0, 6.2832); g.stroke(); }
      g.beginPath(); g.arc(cx + 0.2 * r, cy + 0.1 * r, r * 0.12, 0, 6.2832); g.fill(); break; }
    case 'chains': { const sc = col || '#c9cdd6';   // IMMOBILISÉ (tétanie/étourdi) : maillons de chaîne
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.11); g.lineCap = 'round';
      for (const p of [[-0.55, -0.4], [0.05, 0.1], [0.6, 0.6]]) { g.beginPath(); g.ellipse(cx + p[0] * r, cy + p[1] * r, r * 0.42, r * 0.26, Math.PI / 4, 0, 6.2832); g.stroke(); } break; }
    case 'roots': { const sc = col || '#a98f6a';   // ENRACINÉ (Cri, peut attaquer) : racines vers le bas
      g.strokeStyle = sc; g.lineWidth = Math.max(1.4, s * 0.1); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r * 0.2); g.stroke();
      g.beginPath(); g.moveTo(cx, cy + r * 0.2); g.lineTo(cx - r * 0.8, cy + r); g.moveTo(cx, cy + r * 0.2); g.lineTo(cx + r * 0.8, cy + r); g.moveTo(cx, cy + r * 0.2); g.lineTo(cx - r * 0.2, cy + r); g.moveTo(cx, cy + r * 0.2); g.lineTo(cx + r * 0.3, cy + r); g.stroke(); break; }
    default: { g.fillStyle = col; g.fillRect(cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2); }
  }
  g.restore();
}
/* barre de vie flottante (projetée depuis la position 3D vers le HUD) */
function entityBar(g, sx, sy, ratio, side, wOverride) {
  const w = wOverride || 26, h = 4, x = sx - w / 2, y = sy;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = '#3a1414'; g.fillRect(x, y, w, h);
  g.fillStyle = War3D.on() ? campColor(side) : side === 'left' ? '#5bd1ff' : '#ff7a6a';
  g.fillRect(x, y, Math.max(0, Math.round(w * ratio)), h);
}
/* mini-jauge de ressource flottante (Mana/Faveur de créature) sous la barre de vie — docs/14 §7 */
function gaugeBar(g, sx, sy, ratio, color) {
  const w = 26, h = 3, x = sx - w / 2, y = sy;
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = '#1b2236'; g.fillRect(x, y, w, h);
  g.fillStyle = color; g.fillRect(x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, ratio)))), h);
}
function drawEntityBars(g, rdt) {
  if (!MFSettings.get('showHealthBars')) return;
  rdt = rdt || 0;   // dt de RENDU : alimente le lissage de la barre (hpShownRatio), voir docs/07
  // jauges de ressource (Mana/Faveur) sous l'unité — indépendantes de la vie (visibles à PV pleins)
  for (const u of world.units) {
    const gs = creatureGauges(u); if (!gs.length || Fog3D.hides(u)) continue;
    const v = unitVis(u); const p = project(v.x, v.y, 2.6); if (!p.vis) continue;   // unitVis : suit le corps pendant une capacité anim-driven
    let gy = p.y + 6;   // sous l'emplacement de la barre de vie
    for (const ga of gs) { gaugeBar(g, p.x, gy, ga.max > 0 ? ga.cur / ga.max : 0, ga.color); gy += 5; }
  }
  // 1) collecte des barres projetées à l'écran
  const bars = [];
  for (const u of world.units) {
    if (Fog3D.hides(u)) continue;
    // DÉFENSE ULTIME (docs/14 §9.1) : le peloton FORMÉ = UNE créature à UN pool → barre UNIQUE au-dessus du carré,
    //   barres individuelles MASQUÉES (leurs hp sont gelés : les afficher mentirait). platoonPool(u) non-null = membre
    //   d'un peloton formé ; seul le CHEF (u.squad && u.squareOn) porte la barre commune, plus haut (au-dessus du carré).
    const pool = (typeof platoonPool === 'function') ? platoonPool(u) : null;
    if (pool) {
      if (u.squad && u.squareOn && pool.hp < pool.maxHp) {
        const v = unitVis(u); const p = project(v.x, v.y, 3.6); if (!p.vis) continue;
        bars.push({ x: p.x, y: p.y, ratio: platoonBarRatio(u, rdt), side: u.side, platoon: true });
      }
      continue;
    }
    if (u.hp >= u.maxHp) continue;
    const v = unitVis(u); const p = project(v.x, v.y, 2.6); if (!p.vis) continue;
    bars.push({ x: p.x, y: p.y, ratio: hpShownRatio(u, rdt), side: u.side });
  }
  for (const b of world.buildings) {
    if (b.hp >= b.maxHp || Fog3D.hides(b)) continue;
    const p = project(b.x, b.y, b.type === 'tower' ? 4.0 * towerScale(b.rankNum) : 3.0); if (!p.vis) continue;
    bars.push({ x: p.x, y: p.y, ratio: hpShownRatio(b, rdt), side: b.side });
  }
  for (const w of world.walls) {   // murs cyclopéens (docs/14 §9.5)
    if (w.hp >= w.maxHp || Fog3D.hides(w)) continue;
    const p = project(w.x, w.y, 2.9); if (!p.vis) continue;
    bars.push({ x: p.x, y: p.y, ratio: hpShownRatio(w, rdt), side: w.side });
  }
  // 2) anti-chevauchement (filet de sécurité) : la séparation des unités règle l'essentiel,
  // mais la perspective peut encore empiler deux barres ; on décale vers le haut celles qui se recouvrent.
  for (const bar of spreadBars(bars, 28, 6)) {   // largeur/hauteur de collision (≥ barre 26×4 + marge)
    entityBar(g, bar.x, bar.y, bar.ratio, bar.side, bar.platoon ? 42 : 26);   // barre du peloton = plus large (le carré entier)
  }
}
/* Boon or bane on a building (docs/18), seen by both players: its picture, in a ring that empties with the time left. Beside the other marks, to the left of the building. */
function drawSways(g) {
  for (const b of world.buildings) {
    const S = b.sway; if (b.dead || !S || Fog3D.hides(b)) continue;
    const p = project(b.x, b.y, 3.6); if (!p.vis) continue;
    const M = CardFace.KINDS[INFLUENCES[S.ref].bane ? 'fleau' : 'bienfait'], im = paintImage(influenceIcon(S.ref)), x = p.x - 32, y = p.y, r = 15;
    g.fillStyle = M.enamel; g.beginPath(); g.arc(x, y, r + 3, 0, 6.2832); g.fill();
    if (im) g.drawImage(im, x - 12, y - 12, 24, 24);
    g.lineWidth = 3; g.strokeStyle = M.lo; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke();
    g.strokeStyle = M.hi; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * Math.max(0, S.left / S.dur)); g.stroke();
  }
}
/* A building under repair (docs/04): a hammer that strikes, to its right. Only on the player's own side, allies included: the enemy does not learn where the other's gold goes. */
function drawRepairs(g) {
  const side = player().side, im = paintImage('skills/hammer'); if (!im) return;
  for (const e of world.buildings.concat([world.players.left.sanctuaire, world.players.right.sanctuaire])) {
    if (!e.mending || e.dead || (e.side !== side && !MFUI.watch) || Fog3D.hides(e)) continue;
    const p = project(e.x, e.y, 3.6); if (!p.vis) continue;
    const waits = repairWaits(world, e), beat = MFUI.mode === 'play' && !waits ? Math.pow(Math.abs(Math.sin(gt * 3.4)), 3) : 0, x = p.x + 32, y = p.y;
    g.save(); g.fillStyle = '#2a1822'; g.beginPath(); g.arc(x, y, 18, 0, 6.2832); g.fill(); g.fillStyle = '#f0e4cb'; g.beginPath(); g.arc(x, y, 15, 0, 6.2832); g.fill();
    g.lineWidth = 3; g.strokeStyle = waits ? '#a09890' : '#e0a526'; g.beginPath(); g.arc(x, y, 15, 0, 6.2832); g.stroke();
    if (waits) g.globalAlpha = 0.5;
    g.translate(x - 5, y + 7); g.rotate(0.15 - beat * 0.65); g.drawImage(im, -8, -20, 26, 26); g.restore();
  }
}
/* MARQUEURS DE STATUT en jeu (docs/14 §7) — glyphes/particules projetés au-dessus des unités affligées.
 * Lit le descripteur partagé statusFX(u) (LECTURE SEULE, sim). Déterminisme visuel non requis : la pulsation
 * suit l'horloge de RENDU (gt), jamais world.rng. Chemin rapide : statusFX renvoie null pour la quasi-totalité
 * des unités → la boucle les saute aussitôt (perf préservée avec beaucoup d'unités à l'écran). */
/* Stunned: a pale spiral turning above the head, outlined in dark so it reads on any ground. */
let _spiral = null;
function drawStunSpiral(g, x, y, r, angle) {
  if (!_spiral) { _spiral = new Path2D(); for (let i = 0; i <= 48; i++) { const k = i / 48, a = k * Math.PI * 4, d = 0.06 + 0.94 * k; _spiral.lineTo(Math.cos(a) * d, Math.sin(a) * d); } }
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(r, r); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(30,22,40,0.75)'; g.lineWidth = 0.36; g.stroke(_spiral);
  g.strokeStyle = '#fff0b8'; g.lineWidth = 0.19; g.stroke(_spiral); g.restore();
}
/* The amulets of Khemet (docs/05): the eye lights up above a creature when a divine power hurts it less, then fades. A power that burns on keeps it lit. */
const AMULET = { life: 1.1, size: 26 }, _amulets = new WeakMap();   // creature → { at: the last blow seen, t: when, on the clock of the screen }
function drawAmulets(g) {
  const eye = paintImage('oudjat'); if (!eye) return;
  for (const u of world.units) {
    if (u.amuletAt == null) continue;
    let m = _amulets.get(u); if (!m) _amulets.set(u, m = { at: null, t: 0, from: 0 });
    if (m.at !== u.amuletAt) { if (gt - m.t > AMULET.life) m.from = gt; m.at = u.amuletAt; m.t = gt; }
    const left = 1 - (gt - m.t) / AMULET.life; if (left <= 0 || u.dead || Fog3D.hides(u)) continue;
    const v = unitVis(u), p = project(v.x, v.y, 2.6); if (!p.vis) continue;
    const grow = Math.min(1, (gt - m.from) / 0.16), s = AMULET.size * (0.6 + 0.4 * grow), x = p.x - 29;   // left of its health bar: the figure of the damage rises above it
    g.save(); g.globalAlpha = Math.min(1, left * 2.2) * grow; g.shadowColor = 'rgba(255,205,90,0.9)'; g.shadowBlur = 9; g.drawImage(eye, x - s / 2, p.y - s / 2, s, s); g.restore();
  }
}
const _statusMem = new Map();   // u.id → { heads, headFlash, venAcc } (flash de repousse + détection du tick de venin)
function drawStatusMarkers(g) {
  const showExtras = MFSettings.get('showHealthBars');
  const now = gt;
  for (const u of world.units) {
    const fx = statusFX(u); if (!fx || Fog3D.hides(u)) continue;
    const v = unitVis(u); const p = project(v.x, v.y, 2.9); if (!p.vis) continue;
    let mem = _statusMem.get(u.id); if (!mem) { mem = { heads: fx.heads, headFlash: 0, venAcc: 0 }; _statusMem.set(u.id, mem); }
    const pulse = 0.6 + 0.4 * Math.sin(now * 4 + u.id);
    // --- affliction PRIMAIRE (une seule, centrée au-dessus de l'unité) ---
    let icon = null, icol = null;
    if (fx.statue) { icon = 'stone'; icol = '#b8b8c0'; }
    else if (fx.choke) { icon = 'choke'; icol = '#d0b6e4'; }
    else if (fx.stun) icon = 'stun';
    else if (fx.immob) { icon = 'chains'; icol = '#d6dae4'; }
    else if (fx.root) { icon = 'roots'; icol = '#c2a678'; }
    else if (fx.constricting) { icon = 'constrict'; icol = '#a9c4a0'; }   // constricteur en plein canal (placeholder — anim d'enlacement = combat-sync)
    const stars = icon === 'stun' && paintImage('stun');
    if (stars) { g.save(); g.translate(p.x, p.y - 20); g.rotate(now * 3 + u.id); g.drawImage(stars, -14, -14, 28, 28); g.restore(); }
    else if (icon === 'stun') drawStunSpiral(g, p.x, p.y - 18, 8, now * 7 + u.id);
    else if (icon) {
      const my = p.y - 22;
      g.fillStyle = 'rgba(10,12,22,0.72)'; g.beginPath(); g.arc(p.x, my, 15, 0, 6.2832); g.fill();   // pastille sombre = lisibilité sur fond clair
      g.globalAlpha = 0.9 + 0.1 * pulse; drawIcon3D(g, icon, p.x - 12, my - 12, 24, icol); g.globalAlpha = 1;
    }
    // --- états FAVORABLES : Égide (or) et Fureur de l'ourse (orange), à gauche de l'affliction ---
    if (fx.aegis || fx.fury) {
      const bx = p.x - (icon ? 30 : 0), by = p.y - 22;
      g.fillStyle = 'rgba(10,12,22,0.72)'; g.beginPath(); g.arc(bx, by, 14, 0, 6.2832); g.fill();
      drawIcon3D(g, fx.aegis ? 'armDivine' : 'bite', bx - 11, by - 11, 22, fx.aegis ? '#ffe08a' : '#ff9a5a');
    }
    // --- venin (secondaire) + TICK sim-synchronisé : dotAcc qui retombe = un point de venin vient de frapper ---
    if (fx.poison) {
      let acc = 0; if (u.statuses) for (const s of u.statuses) if (s.dot > 0) { acc = s.dotAcc || 0; break; }
      if (acc < mem.venAcc - 1e-4) fxBurst(v.x, v.y + 2, '#8ef07a', 6, 26);   // pop de particules vertes au tick
      mem.venAcc = acc;
      const vx = p.x + (icon ? 26 : 0), vy = p.y - 22;
      g.fillStyle = 'rgba(10,12,22,0.6)'; g.beginPath(); g.arc(vx, vy, 10, 0, 6.2832); g.fill();
      g.globalAlpha = 0.85 + 0.15 * pulse; drawIcon3D(g, 'venom', vx - 8, vy - 8, 16, '#9fe08a'); g.globalAlpha = 1;
    }
    // --- ralenti (Cri d'Euryale) : petit bandeau segmenté d'entrave, nombre de segments ∝ stacks (discret) ---
    if (fx.slowed && !fx.immob) {
      const n = Math.min(5, Math.max(1, fx.slowStacks || 1)), bw = n * 4 + 2, by2 = p.y - (icon ? 40 : 14);
      drawIcon3D(g, 'slowed', p.x - bw / 2 - 18, by2 - 6, 17, '#7fb2ff');
      g.fillStyle = 'rgba(10,12,22,0.6)'; g.fillRect(p.x - bw / 2, by2, bw, 5);
      g.fillStyle = '#7fb2ff'; for (let k = 0; k < n; k++) g.fillRect(p.x - bw / 2 + 2 + k * 4, by2 + 1, 2, 3);
    }
    // --- lectures « extra » (gouvernées par l'option Barres de vie, comme les jauges) ---
    if (showExtras) {
      if (fx.heads != null) {   // Hydre : compteur de têtes 5→9, flash à la perte/repousse
        if (fx.heads !== mem.heads) { mem.heads = fx.heads; mem.headFlash = now + 0.5; }
        const fl = now < mem.headFlash, bx = p.x - 22, by = p.y - 6;
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(bx, by, 11, 0, 6.2832); g.fill();
        drawIcon3D(g, 'regrow', bx - 10, by - 10, 20, fl ? '#eaffea' : '#8fd07a');
        g.fillStyle = fl ? '#eaffea' : '#cfeecc'; g.font = 'bold 11px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('×' + fx.heads, bx + 11, by);
      }
    }
    // --- SYNASPISMOS (docs/14 §9.1) : indicateurs TOUJOURS visibles depuis la caméra de jeu (≠ « extras ») ---
    // Mur de BOUCLIERS : halo doré au sol sous le porteur, intensité (opacité + rayon + glow) ∝ shieldWallDR
    //   (réduction réelle ce frame, proxy de la force du mur). Discret et lisible ; nul coût si aucun porteur en ligne.
    if (fx.shieldWallDR > 0) {
      const pg = project(v.x, v.y, 0);
      if (pg.vis) {
        const cap = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.drCap : 0.3;
        const k = Math.min(1, fx.shieldWallDR / (cap || 0.3));           // 0..1 = force du mur
        const e2 = project(v.x + 12, v.y, 0), rr = Math.max(10, Math.abs(e2.x - pg.x)) * (0.85 + 0.35 * k);
        const puls = 0.5 + 0.5 * Math.sin(now * 3 + u.id);
        g.save();
        g.globalCompositeOperation = 'lighter';                          // glow additif (le halo s'éclaircit)
        g.fillStyle = 'rgba(226,200,138,' + (0.05 + 0.14 * k) + ')';
        g.beginPath(); g.ellipse(pg.x, pg.y, rr, rr * 0.42, 0, 0, 6.2832); g.fill();
        g.restore();
        g.strokeStyle = 'rgba(255,213,74,' + (0.32 + 0.5 * k) + ')'; g.lineWidth = 1.5 + 1.5 * k;
        g.beginPath(); g.ellipse(pg.x, pg.y, rr, rr * 0.42, 0, 0, 6.2832); g.stroke();
        if (k > 0.55) { g.strokeStyle = 'rgba(255,236,170,' + (0.25 * puls) + ')'; g.lineWidth = 1; g.beginPath(); g.ellipse(pg.x, pg.y, rr * 1.14, rr * 0.48, 0, 0, 6.2832); g.stroke(); }
      }
    }
    // Mur de LANCES : le porteur frappe PAR-DESSUS le rang avant → éclat de pointe distinct du halo (bleu acier),
    //   court trait pointant vers l'ennemi (l'estoc passe la première ligne). Volontairement ≠ or au sol.
    if (fx.spearWall) {
      const dir = (u.side === 'left') ? 1 : -1;
      const pa = project(v.x, v.y, 2.5), pb = project(v.x + dir * 9, v.y, 2.7);
      if (pa.vis && pb.vis) {
        const gl = 0.6 + 0.4 * Math.sin(now * 7 + u.id);                 // scintillement du fer
        g.save(); g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(188,208,232,' + (0.5 + 0.4 * gl) + ')'; g.lineWidth = 2; g.lineCap = 'round';
        g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
        // pointe (petit chevron) au bout du trait
        const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x), hl = 5;
        g.beginPath(); g.moveTo(pb.x, pb.y); g.lineTo(pb.x - Math.cos(ang - 0.5) * hl, pb.y - Math.sin(ang - 0.5) * hl);
        g.moveTo(pb.x, pb.y); g.lineTo(pb.x - Math.cos(ang + 0.5) * hl, pb.y - Math.sin(ang + 0.5) * hl); g.stroke();
        g.fillStyle = 'rgba(226,240,255,' + (0.7 * gl) + ')'; g.beginPath(); g.arc(pb.x, pb.y, 1.6, 0, 6.2832); g.fill();
        g.restore();
      }
    }
  }
  if (_statusMem.size > 400) _statusMem.clear();   // borne mémoire (matchs longs) — reconstruite au frame suivant
}
/* DÉFENSE ULTIME (docs/14 §9.1) — posture défensive du CARRÉ (LECTURE SEULE de u.squareOn). Sur un chef dont le carré
 * est ACTIF : liseré bleu acier au sol sous chaque membre vivant du peloton (marqueur de garde) + badge **bouclier seul**
 * au-dessus du chef. ∝ état booléen (aucune valeur continue). Les **chances de parade ne sont plus affichées** au-dessus
 * du peloton (icône > texte, cf. docs/07) : le détail chiffré reste au dashboard/tooltip. Coût ~nul (la quasi-totalité
 * des unités ont u.squad === null). */
function drawSquareBadges3D(g) {
  for (const u of world.units) {
    if (!u.squad || !u.squareOn || Fog3D.hides(u)) continue;   // seul le chef, carré ACTIF
    const puls = 0.5 + 0.5 * Math.sin(gt * 3 + u.id);
    drawGuardRing3D(g, u, puls);
    for (const m of u.squad) if (m && !m.dead) drawGuardRing3D(g, m, puls);
    // badge BOUCLIER SEUL au-dessus du chef (posture de garde) — pas de pourcentages
    const v = unitVis(u); const p = project(v.x, v.y, 3.4); if (!p.vis) continue;
    const w = 26, h = 24, x0 = p.x - w / 2, y0 = p.y - 30 - h / 2;   // 3 + icône 14 + 3
    g.fillStyle = 'rgba(10,14,26,0.85)'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = 'rgba(143,192,240,0.75)'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    drawIcon3D(g, 'defense-ultime', x0 + 2, y0 + 1, 22, '#cfe4ff');
  }
}
/* Liseré de garde au sol (posture défensive du carré) sous une unité : ellipse bleu acier projetée au sol (h=0). */
function drawGuardRing3D(g, ent, puls) {
  const v = unitVis(ent); const pg = project(v.x, v.y, 0); if (!pg.vis) return;
  const e2 = project(v.x + 10, v.y, 0), rr = Math.max(9, Math.abs(e2.x - pg.x));
  g.strokeStyle = 'rgba(143,192,240,' + (0.4 + 0.3 * puls).toFixed(2) + ')'; g.lineWidth = 1.5;
  g.beginPath(); g.ellipse(pg.x, pg.y, rr, rr * 0.42, 0, 0, 6.2832); g.stroke();
}
const roleName = (role) => ({ tank: tr('Tank'), melee: tr('Mêlée'), ranged: tr('Distance'), fast: tr('Rapide'), aoe: tr('Zone'), flyer: tr('Volant'), heavy: tr('Siège') }[role] || role);   // read again each time: the language can change without reloading the page
// Vignettes des bâtiments (rendus du vrai modèle 3D, fond transparent) — chargées paresseusement, en cache.
const buildIcons = {};
function buildIcon(id) {
  let im = buildIcons[id];
  if (!im) { im = new Image(); im.src = artFile('assets/ui/build-icons/' + id + '.png'); buildIcons[id] = im; }
  return im;
}

/* --- Modes de visée des CAPACITÉS ACTIVABLES (docs/14 §7/§9) : cône (Regard), couloir (Charge),
 * pleine carte + dézoom (Trait). Les réticules sont dessinés en coords SIM puis projetés au sol
 * (project), pour matcher exactement la région touchée par la sim (inCone / applyChargeAres / fireTraitShot). --- */
/* Créature ennemie vivante la plus proche d'un point (miroir de fireTraitShot — surlignage UNIQUEMENT). */
function nearestEnemyCreatureToPoint(u, x, y) {
  let best = null, bd = Infinity;
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || !e.creatureId || e.side === u.side || Fog3D.hides(e)) continue;
    const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
    if (d < bd || (d === bd && best && e.id < best.id)) { bd = d; best = e; }
  }
  return best;
}
/* Réticule en CÔNE (Regard pétrifiant) : sommet = l'unité, axe `base`, demi-angle `half`, portée `range` (coords SIM). */
function drawConeReticle3D(g, P, ax, ay, base, half, range) {
  const apex = P(ax, ay); g.beginPath(); g.moveTo(apex.x, apex.y);
  const N = 24; for (let i = 0; i <= N; i++) { const th = base - half + 2 * half * i / N, q = P(ax + Math.cos(th) * range, ay + Math.sin(th) * range); g.lineTo(q.x, q.y); }
  g.closePath(); g.fillStyle = 'rgba(180,140,220,0.16)'; g.fill(); g.strokeStyle = 'rgba(200,160,224,0.95)'; g.lineWidth = 2; g.stroke();
}
/* Réticule en COULOIR (Charge d'Arès) : de l'unité (ax,ay) le long de (ux,uy) sur `dist`, demi-largeur `width` (coords SIM). */
function drawLineReticle3D(g, P, ax, ay, ux, uy, dist, width) {
  const ex = ax + ux * dist, ey = ay + uy * dist, nx = -uy * width, ny = ux * width;
  const p1 = P(ax + nx, ay + ny), p2 = P(ex + nx, ey + ny), p3 = P(ex - nx, ey - ny), p4 = P(ax - nx, ay - ny);
  g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.lineTo(p4.x, p4.y); g.closePath();
  g.fillStyle = 'rgba(255,150,90,0.15)'; g.fill(); g.strokeStyle = 'rgba(255,180,120,0.95)'; g.lineWidth = 2; g.stroke();
  const tip = P(ex, ey); g.beginPath(); g.arc(tip.x, tip.y, 4, 0, 6.2832); g.stroke();   // pointe de la charge
}
/* Dézoom PLEINE CARTE pendant le mode visée du Trait d'Atalante (habillage de la visée du tireur, docs/14 §9.2)
 * — cosmétique (aucun impact sim). TRANSITION DOUCE : le zoom glisse vers ZOOM_MAX à l'entrée et revient au zoom
 * d'origine à la sortie (lissage exponentiel ease-out, frame-rate-independent). Idempotent : sauvegarde/restaure
 * quel que soit le chemin de sortie. */
let _abilitySavedZoom = null;   // zoom où revenir (non-null tant que le zoom-capacité est engagé OU en cours de restauration)
let _abilityZoomOn = false;     // vrai tant qu'on est en mode visée pleine carte
const ABILITY_ZOOM_K = 9;       // raideur du tween (plus grand = plus rapide) — ~0,3 s pour l'essentiel du trajet
/* Thor's hammer: whole road while aiming, and until the hammer lands. */
function hammerInFlight() { const h = MFUI.mode === 'play' && activePower(world, player().side, 'mjolnir'); return !!h && h.phase === 'out'; }
function abilityIsFullMap() { if (pullMode() || hammerInFlight()) return true; if (MFUI.abilityMode === null) return false; const a = activeAbility(); return !!(a && a.cap && a.cap.behavior === 'trait'); }
function syncAbilityZoom(dt) {
  const full = abilityIsFullMap();
  if (full && !_abilityZoomOn) { if (_abilitySavedZoom === null) _abilitySavedZoom = zoom; _abilityZoomOn = true; }   // entrée : mémorise le zoom de retour
  else if (!full && _abilityZoomOn) { _abilityZoomOn = false; }                                                       // sortie : bascule en restauration
  const target = _abilityZoomOn ? ZOOM_MAX : _abilitySavedZoom;
  if (target === null) return;                                                                                        // rien à animer
  if (Math.abs(target - zoom) < 0.4) { setZoom(target); if (!_abilityZoomOn) _abilitySavedZoom = null; }              // arrivé : snap (+ fin de restauration)
  else { const f = 1 - Math.exp(-ABILITY_ZOOM_K * (dt || 0.016)); setZoom(zoom + (target - zoom) * f); }
}
/* TRAIT D'ATALANTE — flag client de VISÉE (combat-sync, docs/14 §9.2). Tant qu'on vise avec le Trait, on marque l'unité
 * SOURCE (`u.aimingAbility`) → le renderer fige l'arc BANDÉ ('aim') au lieu de la pose idle. PUREMENT VISUEL (aucun impact
 * sim/déterminisme). Idempotent : on efface le flag de l'unité précédente dès qu'on change de source ou qu'on sort du mode. */
let _aimingUnit = null;
function syncAbilityAim() {
  let unit = null;
  if (MFUI.abilityMode !== null) { const a = activeAbility(); if (a && a.cap && a.cap.behavior === 'trait') unit = a.unit; }
  if (_aimingUnit && _aimingUnit !== unit) _aimingUnit.aimingAbility = false;
  if (unit) unit.aimingAbility = true;
  _aimingUnit = unit;
}
/* What stays on the canvas during a match: the cards of docs/18, selection rings, reticles and the selection box.
 * Every panel is HTML (js3d/hud-ui.js). */
function drawHUD(g, W, H) {
  MFUI.buttons.length = 0; MFUI.hover = null;
  const p = player();
  for (const e of selectionOf(MFUI)) drawSelMarker(g, e); if (Move3D.held()) drawSelMarker(g, Move3D.held());
  if (p.cards) Cards3D.draw(g, W, H); else Cards3D.drawFan(g);   // docs/18 : la main remplace le menu de construction

  // the capstone of Ra: where it may go
  if (MFUI.perching) {
    for (const e of world.buildings.concat(p.sanctuaire)) if (perchable(e)) {
      const q = project(e.x, e.y, e === p.sanctuaire ? 7 : 5.5), us = hudScale(), s = 9 + 2 * Math.sin(performance.now() / 160); if (!q.vis) continue;
      g.fillStyle = '#ffd24a'; g.strokeStyle = '#2a1822'; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x / us - s, q.y / us - s); g.lineTo(q.x / us + s, q.y / us - s); g.lineTo(q.x / us, q.y / us + s * 0.7); g.closePath(); g.fill(); g.stroke();
    }
    if (!MFUI.overHud) T(g, tr('Choisissez une de vos tours'), MFUI.mx, MFUI.my - 16, '#ffd24a', 'center', 13);
  }
  // ciblage du sort
  if (pullMode()) drawPull3D(g);
  else if (MFUI.divineMode !== null && !MFUI.overHud) {
    const gd = pickGround(MFUI.nx, MFUI.ny);
    if (gd) {
      // réticule = VRAIE projection du cercle de rayon R au sol (polygone projeté) — épouse exactement
      // la zone où tombent les éclairs (l'ancienne ellipse rad×0,5 sous-estimait l'étendue en profondeur).
      const spot = powerSpot(world, p, MFUI.divineMode, gd.x, gd.y), us = hudScale();   // project() rend des px ; ce bloc est dessiné dans l'espace HUD scalé → diviser par us
      g.strokeStyle = 'rgba(255,210,74,0.9)'; g.lineWidth = 2;
      for (const R of [spot.r, spot.r0]) {   // r0: first circle of a power that grows
        if (!R) continue; g.beginPath();
        for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = project(spot.x + Math.cos(a) * R, spot.y + Math.sin(a) * R * AOE_YSCALE, 0); if (i === 0) g.moveTo(q.x / us, q.y / us); else g.lineTo(q.x / us, q.y / us); }
        g.closePath(); g.stroke();
      }
    }
    g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(MFUI.mx - 9, MFUI.my); g.lineTo(MFUI.mx + 9, MFUI.my); g.moveTo(MFUI.mx, MFUI.my - 9); g.lineTo(MFUI.mx, MFUI.my + 9); g.stroke();
    const run = secondStep(world, p, MFUI.divineMode);
    T(g, run && run.aim ? tr(run.label) + '  ' + run.note : tr('Choisissez une cible'), MFUI.mx, MFUI.my - 16, '#ffd24a', 'center', 13);
  }

  // ciblage d'une capacité de créature (docs/14 §7/§9) — réticule selon la forme de visée (behavior)
  if (MFUI.abilityMode !== null) {
    const a = activeAbility();
    if (!a) MFUI.abilityMode = null;                 // unité morte / capacité disparue → ferme le mode
    else if (!MFUI.overHud) {
      const u = a.unit, cap = a.cap, us = hudScale(), beh = cap.behavior;
      const P = function (x, y) { const q = project(x, y, 0); return { x: q.x / us, y: q.y / us, vis: q.vis }; };   // sim → HUD (espace scalé)
      const srcP = P(u.x, u.y);
      const gd = pickGround(MFUI.nx, MFUI.ny);
      // halo de l'unité source (commun à toutes les formes)
      if (srcP.vis) { g.strokeStyle = 'rgba(122,92,255,0.85)'; g.lineWidth = 2; g.beginPath(); g.ellipse(srcP.x, srcP.y, 14 / us, 14 * 0.45 / us, 0, 0, 7); g.stroke(); }

      if (beh === 'trait') {
        // TRAIT D'ATALANTE (docs/14 §9.2) — visée PLEINE CARTE (dézoom géré par syncAbilityZoom) : surligne la
        //   créature ennemie la plus proche du curseur (celle que la sim ciblera : fireTraitShot).
        const tgt = gd ? nearestEnemyCreatureToPoint(u, gd.x, gd.y) : null;
        if (tgt) {
          const tp = P(tgt.x, tgt.y), rr = Math.max(9 / us, Math.abs(P(tgt.x + 12, tgt.y).x - tp.x));
          if (srcP.vis && tp.vis) { g.strokeStyle = 'rgba(201,255,214,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(srcP.x, srcP.y); g.lineTo(tp.x, tp.y); g.stroke(); }
          g.strokeStyle = 'rgba(201,255,214,0.98)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(tp.x, tp.y, rr, rr * 0.5, 0, 0, 7); g.stroke();
          g.beginPath(); g.moveTo(tp.x - 8, tp.y); g.lineTo(tp.x + 8, tp.y); g.moveTo(tp.x, tp.y - 8); g.lineTo(tp.x, tp.y + 8); g.stroke();
        }
        T(g, tr(cap.nom) + ' — ' + tr('Choisissez une cible'), MFUI.mx, MFUI.my - 16, '#c9ffd6', 'center', 13);
      } else if (beh === 'petrify') {
        // REGARD PÉTRIFIANT (docs/14 §9.6) — CÔNE vers le curseur (angle/portée depuis CFG.gorgone.petrify).
        const gg = (CFG.gorgone && CFG.gorgone.petrify) ? CFG.gorgone.petrify : { coneAngle: 45, portee: cap.portee || 150 };
        const range = (cap.portee != null) ? cap.portee : gg.portee;
        const dx = gd ? gd.x - u.x : (u.side === 'left' ? 1 : -1), dy = gd ? gd.y - u.y : 0;
        drawConeReticle3D(g, P, u.x, u.y, Math.atan2(dy, dx), gg.coneAngle * Math.PI / 180, range);
        T(g, tr(cap.nom) + ' — ' + tr('Choisissez une direction'), MFUI.mx, MFUI.my - 16, '#dcd0ff', 'center', 13);
      } else if (beh === 'charge') {
        // CHARGE D'ARÈS (docs/14 §9.1) — COULOIR de l'unité vers le point visé (largeur/portée depuis CFG.phalange.charge).
        const cc = (CFG.phalange && CFG.phalange.charge) ? CFG.phalange.charge : { width: 18 };
        const portee = abilityRange(u, cap);
        let dx = gd ? gd.x - u.x : (u.side === 'left' ? 1 : -1), dy = gd ? gd.y - u.y : 0, d = Math.hypot(dx, dy) || 1;
        drawLineReticle3D(g, P, u.x, u.y, dx / d, dy / d, Math.min(d, portee), cc.width);
        T(g, tr(cap.nom) + ' — ' + tr('Choisissez une direction'), MFUI.mx, MFUI.my - 16, '#ffcaa0', 'center', 13);
      } else if (gd) {
        // ZONE dispersée (Catapulter) — point clampé au disque de portée + cercle de DISPERSION au sol.
        const portee = abilityRange(u, cap);
        let dx = gd.x - u.x, dy = gd.y - u.y, d = Math.hypot(dx, dy);
        if (d > portee && d > 0) { const k = portee / d; dx *= k; dy *= k; }
        const ax = u.x + dx, ay = u.y + dy, scatterR = abilityScatterRadius(u, cap, ax, ay);
        g.strokeStyle = 'rgba(122,92,255,0.95)'; g.lineWidth = 2; g.beginPath();
        const cr = Math.max(scatterR, cap.aoeRadius || 0);
        for (let i = 0; i <= 40; i++) { const an = i / 40 * Math.PI * 2, q = P(ax + Math.cos(an) * cr, ay + Math.sin(an) * cr * AOE_YSCALE); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); }
        g.closePath(); g.stroke();
        const ctr = P(ax, ay);
        if (ctr.vis) {
          g.strokeStyle = 'rgba(122,92,255,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(srcP.x, srcP.y); g.lineTo(ctr.x, ctr.y); g.stroke();
          g.strokeStyle = 'rgba(220,208,255,0.95)'; g.lineWidth = 2; g.beginPath();
          g.moveTo(ctr.x - 7, ctr.y); g.lineTo(ctr.x + 7, ctr.y); g.moveTo(ctr.x, ctr.y - 7); g.lineTo(ctr.x, ctr.y + 7); g.stroke();
        }
        T(g, tr(cap.nom) + ' — ' + tr('Choisissez une zone'), MFUI.mx, MFUI.my - 16, '#dcd0ff', 'center', 13);
      }
    }
  }

  // rectangle de sélection RTS (marquee) — coords plein écran (px) divisées par us car drawHUD est scalé
  if (marquee3DActive()) {
    const us = hudScale();
    const rx = Math.min(Marquee3D.x0, Marquee3D.x1) / us, ry = Math.min(Marquee3D.y0, Marquee3D.y1) / us;
    const rw = Math.abs(Marquee3D.x1 - Marquee3D.x0) / us, rh = Math.abs(Marquee3D.y1 - Marquee3D.y0) / us;
    g.fillStyle = 'rgba(122,92,255,0.16)'; g.fillRect(rx, ry, rw, rh);          // voile violet/accent du HUD
    g.strokeStyle = '#9fc4ff'; g.lineWidth = 1.5; g.strokeRect(rx, ry, rw, rh); // bordure nette bleu doux
  }
}
/* The stretch itself: an elastic line under the pointer, and the price of the throw. The rest is in the scene (docs/19). */
function drawPull3D(g) {
  if (!MFUI.pull) { if (!MFUI.overHud) T(g, MFUI.touch ? tr('Glissez à l’opposé de la cible') : tr('Étirez la souris à l’opposé de la cible, puis relâchez'), MFUI.mx, MFUI.my - 18, '#ffe9b8', 'center', 14); return; }
  const s = MFUI.pull, aim = pullAim(), col = !aim ? 'rgba(255,255,255,0.6)' : aim.short || !aim.ok ? '#ff9d6e' : '#bfeaff';
  g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.setLineDash([3, 6]); g.lineCap = 'round';
  g.beginPath(); g.moveTo(s.mx, s.my); g.lineTo(MFUI.mx, MFUI.my); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(s.mx, s.my, 5, 0, 7); g.fill(); g.beginPath(); g.arc(MFUI.mx, MFUI.my, 12, 0, 7); g.stroke(); g.restore();
  if (aim) T(g, aim.cost + ' ' + tr('Faveur') + (aim.short ? '  ·  ' + tr('pas plus loin') : ''), MFUI.mx, MFUI.my - 22, col, 'center', 16);
}
function drawSelMarker(g, e) {   // a creature ; a building is outlined by its card (js3d/select-rim.js)
  if (SelectRim.takes(e)) return;
  const v = unitVis(e); const base = project(v.x, v.y, 0); if (!base.vis) return;   // unitVis : suit le corps pendant une capacité anim-driven
  const e2 = project(v.x + 14, v.y, 0), r = Math.max(8, Math.abs(e2.x - base.x)), us = hudScale();   // marqueur ancré au monde (px) ; compensé par us car drawHUD est dans l'espace scalé
  const col = War3D.on() && e.side ? campColor(e.side) : e.side === 'left' ? '#7fd2ff' : e.side === 'right' ? '#ff9d6e' : '#ffd24a';
  g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.ellipse(base.x / us, base.y / us, r / us, r * 0.45 / us, 0, 0, 7); g.stroke();
}
/* --- Placement : positionne le bâtiment fantôme sous le curseur --- */
function updatePlacement3D() {
  if (WorkshopUI.ghost()) return;
  if (Move3D.ghost()) { placementCursor(); return; }
  if (MFUI.mode === 'play' && (MFUI.placing || MFUI.divineMode !== null)) War3D.point();
  if (Cards3D.updateAim()) return;   // une carte tenue ou glissée pilote le fantôme et le curseur
  if (MFUI.mode === 'play' && MFUI.placing && (!MFUI.overHud || MFUI.aim)) {
    setGhost(MFUI.placing);
    trackAim();   // la caméra peut défiler pendant l'orientation
    const g = MFUI.aim || pickGround(MFUI.nx, MFUI.ny);
    if (g) {
      const valid = canPlaceBuilding(world, player(), MFUI.placing, g.x, g.y, MFUI.facing).ok && !buildBlocked(world, player(), MFUI.placing);
      showGhost(g.x, g.y, valid, player().side, MFUI.facing);
    } else hideGhost();
  } else hideGhost();
  placementCursor();
}
function placementCursor() {
  // curseur : flèche de défilement (prioritaire ; horizontale puis verticale) > main fermée sur une carte > celui choisi par le joueur (js3d/cursors3d.js)
  if (MFUI.mode === 'play' && panDir !== 0) hud.style.cursor = CURSOR_PAN[panDir];
  else if (MFUI.mode === 'play' && panDirV !== 0) hud.style.cursor = CURSOR_PAN_V[panDirV];
  else if (MFUI.mode === 'play' && MFUI.placing) hud.style.cursor = Cards3D.busy() || Move3D.held() ? 'grabbing' : MFCursors.css();   // jamais 'none' : un PC distant (Shadow, Parsec…) capture alors la souris et avale le clic suivant
  else hud.style.cursor = MFUI.mode === 'play' && !MFUI.overHud && Feats3D.hot() ? 'pointer' : MFCursors.css();   // the hand: this can be touched
}

/* --- Déplacement de la caméra : la souris bute contre un bord de l'écran (façon RTS), ou flèches du clavier --- */
/* Bords (ou flèches) gauche/droit → pan HORIZONTAL (le long du couloir) ; haut/bas → pan VERTICAL (profondeur, vers
 * les zones de construction qui flanquent le couloir). Chaque axe est indépendant : il ne défile que si son
 * étendue n'est pas déjà entièrement visible (canPan / canPanV) — typiquement le vertical n'agit que zoomé. */
const EDGE_SCROLL_PX = 46;     // largeur de la bande de bord déclenchant le défilement
const EDGE_HUD_PX = 12;        // same, on a panel of the HUD: only when the mouse really pushes against the edge (MFUI.hudAt, hud-ui.js)
let panDir = 0;                // défilement horizontal par la SOURIS (pilote aussi le curseur) : -1 gauche, 0 aucun, 1 droite
let panDirV = 0;               // défilement vertical par la SOURIS : -1 haut (vers le fond), 0 aucun, 1 bas
const PAN_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const panKeys = new Set();     // flèches du clavier actuellement enfoncées (e.code)
function cameraScroll(dt) {
  panDir = 0; panDirV = 0;
  if (orbiting) return;        // pas pendant l'orbite (clic molette glissé)
  const panH = canPan(), panV = canPanV();
  let kx = 0, ky = 0;
  for (const code of panKeys) { kx += PAN_KEYS[code][0]; ky += PAN_KEYS[code][1]; }   // deux flèches opposées s'annulent
  if (Feats3D.riding()) { Feats3D.steer(ky * dt * 2.2); return; }   // the hammer of Thor carries the view along, and the keys lean its flight
  if (Feats3D.pledging()) { Feats3D.lend((kx || ky) && Math.abs(kx || ky) * dt * 0.3); return; }
  if (!panH) kx = 0;
  if (!panV) ky = 0;
  const foot = MFUI.overHud ? 0 : Cards3D.atFoot(MFUI.mx, MFUI.my), at = foot === 2 ? null : MFUI.overHud ? MFUI.hudAt : MFUI, E = MFUI.overHud || foot ? EDGE_HUD_PX : EDGE_SCROLL_PX;   // the piles and the button that sells a card lie within the band: never there
  if (at && !Harmony3D.pressing() && at.mx > -9999) {   // appuyer sur un fragment près du bord ne défile pas, ni la souris posée sur un panneau du HUD (sauf tout au bord), ni un doigt levé (-9999) ; le clavier, si
    const W = window.innerWidth, H = window.innerHeight;
    // sur un même axe, le clavier l'emporte sur la souris : les vitesses ne s'additionnent pas
    if (panH && !kx) { if (at.mx <= E) panDir = -1; else if (at.mx >= W - E) panDir = 1; }
    if (panV && !ky) { if (at.my <= E) panDirV = -1; else if (at.my >= H - E) panDirV = 1; }
  }
  const dx = kx || panDir, dz = ky || panDirV;
  // vitesses ∝ étendue visible de chaque axe → ressenti cohérent quel que soit le zoom
  if (dx || dz) panCamera(dx * zoom * 0.9 * dt, dz * visibleWorldD() * 0.9 * dt);
}
/* Curseurs « flèche directionnelle » (SVG inline) affichés pendant le défilement par les bords. */
function arrowCursor(dir, vertical) {
  const tip = vertical
    ? (dir > 0 ? 'M16 7V25M16 25L9 18M16 25L23 18' : 'M16 25V7M16 7L9 14M16 7L23 14')
    : (dir > 0 ? 'M7 16H25M25 16L18 9M25 16L18 23' : 'M25 16H7M7 16L14 9M7 16L14 23');
  const fallback = vertical ? (dir > 0 ? 's-resize' : 'n-resize') : (dir > 0 ? 'e-resize' : 'w-resize');
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'>"
    + "<path d='" + tip + "' fill='none' stroke='black' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/>"
    + "<path d='" + tip + "' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/></svg>";
  return "url(\"data:image/svg+xml;utf8," + encodeURIComponent(svg) + "\") 16 16, " + fallback;
}
const CURSOR_PAN = { '-1': arrowCursor(-1, false), '1': arrowCursor(1, false) };
const CURSOR_PAN_V = { '-1': arrowCursor(-1, true), '1': arrowCursor(1, true) };

/* --- Pouvoirs à bascule de Khemet (soleil, rayon et protection dessinés dans la scène : js3d/powers3d.js ; ici, seul le réticule) --- */
function drawRaReticle(g) {
  // Réticule de visée manuelle de Rê (côté joueur ; borné au cercle de portée, suit p.raAim déjà clampé).
  const me = player();
  const hand = raHand || me.raAim;
  if (raManualActive(me) && hand) {
    const q = project(hand.x, hand.y, 0);
    if (q.vis) {
      g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 2;
      g.beginPath(); g.arc(q.x, q.y, 9, 0, 6.2832); g.stroke();
      g.beginPath(); g.moveTo(q.x - 16, q.y); g.lineTo(q.x - 5, q.y); g.moveTo(q.x + 5, q.y); g.lineTo(q.x + 16, q.y);
      g.moveTo(q.x, q.y - 16); g.lineTo(q.x, q.y - 5); g.moveTo(q.x, q.y + 5); g.lineTo(q.x, q.y + 16); g.stroke();
      g.fillStyle = '#fff8d2'; g.beginPath(); g.arc(q.x, q.y, 2, 0, 6.2832); g.fill();
    }
  }
}

/* --- Boucle --- */
// Tous les écrans de menu sont en HTML au-dessus du canvas (js/menu-ui.js, docs/07).
MFMenu.init({ ui: MFUI, start: startGame, game: { world: () => world, player: player, restart: restartGame, giveUp: giveUp, sandbox: startSandbox, workshop: startWorkshop, bench: backToWorkshop, tutorial: startTutorial, trial: startTrialGame, refuses: DeckLesson.refuses, deckLesson: DeckLesson.start, news: DeckLesson.waiting, guard: DeckLesson.guard,
  resume: resumeGame, leave: MFResume.drop, preload: (faction) => requestModels([faction], 1), loading: () => (modelsReady() ? (Duel.waiting() ? 1 : Duel.behind()) : Duel.behind() === null ? modelsProgress() : Math.min(modelsProgress(), Duel.behind())), graphics: Graphics3D } });
AccountUI.init(); FriendsUI.init(); TalksUI.init(); HUD3D.init(); Tutorial.init(); Trials3D.init(); Oar3D.init(); Pails3D.init(); Feats3D.init(); DeckLesson.init(); MFPanels.init();
const TRY = (/[?&]essai=(\w+)/.exec(location.search) || [])[1];   // ?essai=asgard : straight into a duel with a pantheon still locked in the menu (docs/06)
const DEMO = window.PowerDemo;   // ?pouvoir=asgard.thorfall : one divine power, over and over, for the 3D gallery
const BACK = /[?&](forge|conseil)=([0-9a-f]{32})\b/.exec(location.search);   // back from the trial of a contribution (js/essai.js)
if (MFEssai.on()) {} else if (BACK && (BACK[1] === 'forge' ? MFAccount.tests() : MFAccount.council())) { history.replaceState(null, '', location.pathname); MFUI.mode = BACK[1]; (BACK[1] === 'forge' ? ForgeUI : CouncilUI).open('testeur', BACK[2]); }
else if (DEMO) DEMO.launch(); else if (Duel.resume() || Duel.invited() || (MFResume.asked() && MFResume.waiting() && resumeGame())) {} else if (FACTIONS[TRY]) startGame(TRY, 'debutant', TRY === 'olympe' ? 'khemet' : 'olympe'); else MFIntro.launch();   // opening film, over the menu
// Une victoire peut ouvrir un mode de jeu (js/progress.js) ; l'écran de fin lit world.progress.
function recordWin() {
  if (!world.sandbox && !world.tutorial && !world.debugged) {   // won or lost (docs/06 « Déblocage des modes »)
    if (!world.trial && !world.duel) MFProgress.arenaPlayed();   // opens the trials of the gods and the online duel
  }
  if (world.duel) return;   // online: only the stake, settled by js3d/duel.js. No embers, or two friends could make them at will (docs/06 §2)
  if (world.trial && world.winner !== player().side) MFQuests.lost(world.trial.def.id);   // someone will have a word about it (js3d/trials-ui.js)
  if (world.oar && world.oar.again && !world.debugged) { world.quest = world.oar.state === 'done' ? QUESTS.rame.pieces : []; world.questId = 'rame'; }   // carried once more, for the pleasure of it
  if (!world.sandbox && !world.tutorial && !world.debugged) for (const id in QUESTS) {   // the quests against the gods (docs/20): each opened by the first defeat against its god, then every game counts, won or lost
    const o = world.oar, carried = id === 'rame' && o && o.quest; if (!MFQuests.needed(id)) continue;
    if (QUESTS[id].lessons && MFQuests.isOpen(id)) { if (world.trial && world.trial.def.id === QUESTS[id].trial) { world.quest = []; world.questId = id; if (world.trial.judged && world.winner !== player().side) MFQuests.beaten(id); } continue; }   // learnt in the temple (js3d/temple3d.js)
    if (world.trial && world.trial.def.id === QUESTS[id].trial && world.winner !== player().side && MFQuests.open(id, world.trial.t))  world.watched = true;
    if (carried && !o.again && o.state !== 'done' && o.far > 0) MFQuests.tried(id);
    const got = MFQuests.record(id, player().tally); if (MFQuests.isOpen(id)) { world.quest = carried && o.state === 'done' ? QUESTS[id].pieces : got; world.questId = id; }
  }
  if (world.trial) {   // docs/20
    if (world.winner === player().side) { world.trial.first = MFCollection.winPower(world.trial.sky, world.trial.def.power); const id = Object.keys(QUESTS).find((q) => QUESTS[q].trial === world.trial.def.id); world.trial.relived = !!id && MFQuests.restore(id); }
    return;
  }
  const foe = world.players[opposite(player().side)], won = world.winner === player().side;
  if (!world.sandbox && !world.tutorial && !world.debugged) {   // docs/17 « Contre l'IA »
    world.spoils = MFCollection.duelOver(won, foe.aiLevel, world.t);
    if (won) { world.spoils.first = MFCollection.firstWin(player().faction, foe.aiLevel); if (world.spoils.first) world.spoils.embers += world.spoils.first.embers; }   // once
    if (won) world.spoils.conquest = MFCollection.conquer(foe.faction, foe.aiLevel);   // may open its pantheon: this victory then has its loot
    if (won && !MFCollection.open(foe.faction)) world.spoils.shut = foe.faction;   // nothing can be taken from a people whose pantheon is closed
    else if (won && MFCollection.mine().length > (AI_LEVELS[foe.aiLevel].lootSkies || Infinity)) world.spoils.weaned = true;   // the easiest AI only helps a beginner (docs/17 « Butin »)
    else if (won && foe.cards) { world.spoils.tier = lootTier(world, player().side); MFCollection.addLoot(foe.faction, foe.cards.deck, LOTS.loot[world.spoils.tier]); }
  }
  if (world.sandbox || world.winner !== player().side) return;
  if (world.tutorial) world.progress = { opened: MFProgress.finishIntro() };
  else if (!world.debugged) {
    const g = world.progress = MFProgress.winDuel(world.players.right.aiLevel), sky = g && g.level === 'mortelle' ? MFCollection.firstSky() || player().faction : '';   // the first level of the AI is beaten for the first time
    if (sky && Trials3D.dares(sky)) MFProgress.dared(sky);   // the first god of the people chosen at the start has something to say (docs/20 « Le premier défi »)
  }
}
/* An error must not stop the game: it is reported, and the next image has its chance. Too many in a row: the player is told, and offered to take the game up again. */
function frame(now) {
  if (MFReport.fallen()) return;
  const real = (now - drawnAt) / 1000; drawnAt = now;
  try {
    draw(now); const busy = MFUI.mode === 'play' && modelsReady(); MFReport.good(real, busy && !document.hidden); MFVisits.tick(real, inGame(), busy && world.state !== 'over', place());
    if (busy && !Duel.on()) MFResume.tick(world, Math.min(real, 1));
  } catch (e) { for (let i = 0; i < 8; i++) hctx.restore(); if (MFReport.miss(e)) return; }
  requestAnimationFrame(frame);
}
const inGame = () => MFUI.mode === 'play' || MFUI.mode === 'pause' || (MFUI.mode === 'options' && MFUI.optionsFrom === 'pause');
const gameKind = () => (MFUI.watch ? 'spectateur' : world.duel ? 'duel' : world.trial ? 'epreuve' : world.tutorial ? 'introduction' : world.workshop ? 'atelier' : world.tryout ? 'essai' : world.sandbox ? 'sable' : 'arene');
/* The screen the player has in front of them, for the administrators (docs/21 « Connexions »). A new screen needs its words in PLACES (js3d/admin-ui.js). */
const DURING = { '': 'jeu', attente: 'attente', pause: 'pause', fin: 'fin', epilogue: 'fin' };   // screens that belong to a game: followed by its kind
function place() {
  if (MFIntro.playing()) return 'film'; if (bestiaireOpen()) return artGalleryOpen() ? 'art' : sheetsOpen() ? 'fiches' : 'galerie'; if (DeckLesson.learning()) return 'lecon';
  const s = MFMenu.screen(), d = s === 'options' && inGame() ? 'pause' : MFUI.mode === 'menu' ? '' : DURING[s]; return d ? d + '-' + gameKind() : s;
}
function keepGame() { if (inGame() && modelsReady() && !MFReport.missing()) MFResume.save(world); }   // the page may be closing
document.addEventListener('visibilitychange', () => { if (document.hidden) keepGame(); }); window.addEventListener('pagehide', keepGame);
MFVisits.init({ server: DEMO ? '' : Duel.http() });
MFReport.init({ server: DEMO ? '' : Duel.http(), state: () => ({ ecranDuJeu: MFUI.mode, ciels: world.players.left.faction + '/' + world.players.right.faction, niveau: world.players.right.aiLevel, genre: gameKind(),
  temps: Math.round(world.t), vitesse: MFSettings.get('gameSpeed') || 1, creatures: world.units.length, batiments: world.buildings.length, tirs: world.projectiles.length, vue: [zoom, panX, panZ, camYaw, camPitch].map((v) => +v.toFixed(2)).join(' '), carte: gpuName(), graphismes: Graphics3D.level() }) });
sceneCanvas.addEventListener('webglcontextlost', () => MFReport.send('carte', 'La carte graphique a lâché la page', ''));   // three.js asks for it back by itself
let drawnAt = 0, modeSeen = '';
function draw(now) {
  if (MFUI.mode !== modeSeen) { modeSeen = MFUI.mode; MFReport.note(modeSeen); }
  if (Workshop.on() && !inGame() && !(world.tryout && MFUI.mode === 'over')) { Workshop.close(); tryouts = null; }   // left: the numbers of the game are back
  MFReport.stage(0);
  const lap = (now - last) / 1000, dt = Math.min(lap, 0.05); last = now; gt += dt;
  const film = MFIntro.sync(MFUI.mode);
  if (!DEMO) Sound.musicFor(film ? 'film' : knellPhase(world) && world.state !== 'over' && (MFUI.mode === 'play' || MFUI.mode === 'pause') ? 'glas' : MFMenu.screen() === 'dieu' ? 'over' : MFUI.mode, (world.workshop ? world.players.left : MFUI.watch ? (world.war ? world.war.seats[0].base : world.players.left) : player()).faction);   // musique pilotée par l'état du jeu (le film a la sienne) ; un dieu qui défie le joueur parle dans le silence de l'écran de victoire, quelle que soit la page demandée
  if (film) { MFMenu.sync(); return; }   // rien à dessiner derrière le film, sauf le menu qui l'attend
  // Bruits de combat : panoramique/atténuation selon le centre de la vue (x sim) et la demi-largeur visible.
  if (Sound.listen && typeof MAP !== 'undefined' && typeof panX !== 'undefined' && typeof _visW !== 'undefined') Sound.listen(MAP.cx + panX / MAP.sx, _visW / MAP.sx / 2);
  // Éditeur d'équilibrage (Tweakpane) : visible UNIQUEMENT en partie de Bac à sable (idempotent).
  if (window.MFDebugStats && !DEMO) MFDebugStats.setEnabled(MFSettings.get('debugMode') && world.sandbox && !world.workshop && !world.tryout && !MFEssai.on() && (MFUI.mode === 'play' || MFUI.mode === 'pause'));
  const sp = (MFUI.mode === 'play' && !DEMO) ? (MFSettings.get('gameSpeed') || 1) : 1;
  const still = MFUI.mode === 'play' && modelsReady() && (Trials3D.waits() || !Tutorial.tick(world, dt) || WorkshopUI.frozen());   // introduction : le temps s'arrête quand Athéna parle
  const net = Duel.on(), sdt = net ? Duel.advance(lap) : still ? 0 : dt * sp;   // tempo de la simulation (et des animations) à la vitesse choisie ; en ligne, celui du serveur, même derrière le menu Pause
  Duel.sync(); FriendsUI.sync();
  if (net && world.state === 'over' && (MFUI.mode === 'pause' || MFUI.mode === 'options')) MFUI.mode = 'play';
  if (MFUI.mode === 'play' && modelsReady()) {   // the game waits for its first models, behind the loading screen (js/menu-ui.js)
    MFReport.stage(1); const step = simSteps(sdt);   // online, Duel.advance has already played the turns of the server
    for (let i = 0; i < step.n && !still && !net && world.state !== 'over'; i++) {
      if (world.war) { War3D.step(step.dt); continue; }
      if (world.trial) updateTrial(world, step.dt);
      if (world.oar) { updateOar(world); if (world.oar.quest && world.oar.state === 'done' && !world.debugged) { MFQuests.record('rame', player().tally); if (world.oar.again) MFQuests.carry(false); } }   // kept at once, even if the game is left
      updateWorld(world, step.dt);
      for (const s of ['left', 'right']) { const ap = world.players[s]; if (ap.isAI && !Tutorial.aiSleeps()) updateAI(ap, world, step.dt); }
    }
    if (spellsDebug(player())) world.debugged = true;   // partie aidée (bouton MAX) : elle ne compte pas pour ouvrir le Bac à sable
    liveKnell();
    if (MFUI.duskIn !== world && !world.trial && twilight(world) > 0) { MFUI.duskIn = world; toast(fill(tr('Crépuscule des dieux : pouvoirs et tours faiblissent. À {0} minutes sonnera le Glas.'), CFG.knell.start / 60)); MFUI.toastT = 6; }   // told once per game
    const spared = world.players[player().side].spared || 0; if (!MFUI.watch && MFUI.sparedIn === world && spared > MFUI.spared) { toast(tr('Les dieux ne gagnent pas seuls : à vos créatures de finir.')); MFUI.toastT = 4; } MFUI.sparedIn = world; MFUI.spared = spared;   // a divine power stopped at its floor (godsSpare, js/sim.js)
    if (DEMO) DEMO.tick(sdt); else if (!Tutorial.holdsCamera() && !Zeus3D.playing()) cameraScroll(dt);
    updateRaAim(sdt);   // mode manuel de Rê : la cible rattrape le curseur avec inertie (raAimRate)
    if (world.state === 'over' && MFUI.watch) { MFUI.mode = 'over'; Sound.win(); }   // a watcher wins and loses nothing
    else if (world.state === 'over') {
      War3D.home();
      if (!world.closed && world.voided) { world.closed = true; MFResume.drop(); }   // given up too soon: nothing is recorded
      if (!world.closed) { world.closed = true; MFResume.drop(); recordWin(); world.xp = MFProfile.over(world, player().side); world.mastery = MFCollection.linesOver(world, player().side); world.learnt = MFCollection.cardsOver(world, player().side); }   // once, and at once: closing the page during the scene below loses nothing
      if (!Pails3D.finale(dt) && !Zeus3D.finale(dt) && !Knell3D.finale(dt)) { MFUI.mode = 'over'; (hasWon() ? Sound.win : Sound.lose)(); }
    }
  }
  // Boucle SOUTENUE du rayon de Rê pilotée par l'état (joueur humain) : suit raFiring tant qu'on est en jeu,
  // coupée (fondu) hors 'play' (pause/menu/fin) — l'API est idempotente.
  const zenith = activePower(world, player().side, 'ra_zenith', player().seat);
  Sound.raBeam(MFUI.mode === 'play' && (raFiring(player()) || (!!zenith && zenith.phase === 'burn')), MFUI.mode !== 'play');   // 2e arg : hors jeu (pause/menu/fin) → coupe sans le son d'extinction
  Sound.powers(world, MFUI.mode === 'play');   // divine powers under way: each step has its sound (POWER_SFX), loops follow their power
  if (MFUI.mode !== 'pause' || net) updateFX(dt);
  if (MFUI.toastT > 0) MFUI.toastT -= dt;
  WorkshopUI.hold();     // ce qu'on déplace reste sous le curseur
  pruneSelection(MFUI); followSelection();
  syncAbilityZoom(dt);   // Trait d'Atalante : dézoom pleine carte (transition douce) pendant sa visée, restauré à la sortie (docs/14 §9.2)
  syncPull();
  syncAbilityAim();      // Trait d'Atalante : arc BANDÉ figé sur le tireur source pendant la visée (flag client, purement visuel)

  if (MFUI.mode !== 'play' && MFUI.mode !== 'pause' && MFUI.mode !== 'over') { HUD3D.sync(); Tutorial.sync(); Trials3D.sync(); Oar3D.sync(); MFMenu.sync(); DeckLesson.sync(dt); TesterUI.sync(); ForgeUI.sync(now); if (!MFMenu.asking()) LessonPlaces.draw(MFUI.mode, lap); return; }   // these menus are opaque: no scene to draw behind them

  LessonPlaces.draw('');
  MFReport.stage(2); if (War3D.on()) War3D.sync(gt, sdt, dt); else { War3D.drift(dt); syncScene(world, gt, sdt); } Oar3D.scene(gt); Pails3D.scene();
  Cards3D.sync(MFUI.mode === 'pause' && !net ? 0 : sdt); RecruitRim.sync(MFUI.mode === 'pause' && !net ? 0 : sdt); SelectRim.sync(dt);
  updatePlacement3D();
  MFReport.stage(3); Zeus3D.portrait(dt); Portrait3D.draw(dt); renderScene(dt); MFReport.stage(4);

  const Wpx = window.innerWidth, Hpx = window.innerHeight;
  hctx.clearRect(0, 0, Wpx, Hpx);
  // Les FX/overlays « monde » utilisent project() (px plein écran) → JAMAIS scalés.
  if (MFUI.mode === 'play') WorkshopUI.marks(hctx);
  if (MFUI.mode === 'play' || MFUI.mode === 'over') { drawRaReticle(hctx); drawFXOverlay(hctx); drawEntityBars(hctx, dt); if (War3D.on()) War3D.others(() => drawEntityBars(hctx, dt)); drawStatusMarkers(hctx); drawAmulets(hctx); drawSquareBadges3D(hctx); drawSways(hctx); drawRepairs(hctx); WarUI.badges(hctx); Oar3D.marks(hctx, gt); Pails3D.marks(hctx); Feats3D.marks(hctx); Harmony3D.marks(hctx); Move3D.marks(hctx); }
  // HUD/menus agrandis sur petit écran tactile : dessinés dans un espace logique réduit, mis à l'échelle.
  const us = hudScale();
  hctx.save(); if (us !== 1) hctx.scale(us, us);
  const W = Wpx / us, H = Hpx / us;   // dimensions logiques (= px sur desktop, us=1)
  if (MFUI.mode === 'play' || MFUI.mode === 'over') {
    drawHUD(hctx, W, H); Harmony3D.tips();
    // Tooltip (au-dessus de tout) avec délai d'apparition anti-scintillement.
    const id = MFUI.hover ? (MFUI.hover.x + ',' + MFUI.hover.y) : null;
    if (id !== MFUI.hoverPrev) { MFUI.hoverPrev = id; MFUI.hoverT = 0; } else if (id != null) MFUI.hoverT += dt;
    // tactile : un appui maintenu (MFUI.touchHold) court-circuite le délai de survol ; sinon délai anti-scintillement.
    if (MFUI.hover && MFUI.hover.tooltip && (MFUI.touchHold || MFUI.hoverT >= TOOLTIP_DELAY)) drawTooltip3D(hctx, MFUI.hover.tooltip, MFUI.mx, MFUI.my, W, H);
  }
  hctx.restore();

  MFReport.stage(5); if (!DEMO) HUD3D.sync();
  Harmony3D.sync(); Tutorial.sync(); Trials3D.sync(); Oar3D.sync(); Pails3D.sync(); Feats3D.sync(); Zeus3D.sync(sdt); MFMenu.sync(); DeckLesson.sync(dt);
}
requestAnimationFrame(frame);

// Best-effort : tente de démarrer l'audio ~0,5 s après le chargement. Si le navigateur exige un
// geste (autoplay bloqué), reste suspendu sans bruit et la musique démarrera au 1er clic/touche.
setTimeout(function () { Sound.resume(); }, 500);
