/* =====================================================================
 * Myths Fight — sim.js
 * Simulation : économie, spawns, déplacement & combat, évolutions, sorts.
 * (Voir docs/01 gameplay, docs/02 économie, docs/03 rangs, docs/04 bâtiments.)
 * ===================================================================== */

const LANE_Y = 180;   // chemin central (les deux zones de construction le flanquent)
let _uid = 1;

const BEAM_FX_LIFE = 0.35;   // durée de vie (s) du marqueur visuel d'un RAYON de l'œil (le renderer le fait fondre)
const CRI_FX_LIFE = 0.55;    // durée de vie (s) du marqueur visuel de l'ONDE du Cri d'Euryale (anneaux concentriques dans le cône)
const GAZE_FX_LIFE = 0.7;    // durée de vie (s) du marqueur visuel du FAISCEAU du Regard pétrifiant de Méduse (cône depuis les yeux)

// CATAPULTER (combat-sync, docs/10 & 14) — avance ANIM-DRIVEN + recalage final 2D selon la visée.
//   PRINCIPE : le clip 'Throw' porte de nouveau son ROOT-MOTION (l'ANIM déplace le corps, pieds plantés).
//   Pendant le geste, la SIM GÈLE u.x/u.y (l'unité ne se déplace plus logiquement) ; à la fin du verrou,
//   la sim RECALE u.x/u.y sur la position FINALE 2D de l'anim, tournée par le yaw de visée (le MÊME que le
//   renderer). On ne pilote plus l'avance par une courbe bakée — c'est l'anim qui porte le déplacement.
//   DÉTERMINISME : le recalage dérive uniquement de throwTx/throwTy/u.x/u.y + constantes (pas de hasard).
//   Déplacement NET du root sur tout le clip 'Throw' (2,800 s), repère LOCAL du modèle (mètres Blender,
//   mesuré headless FK — scratchpad combat-sync throw_traj.js) : avant = +Z_local = +3,057 m,
//   latéral = +X_local = −0,385 m (vertical négligeable). À l'échelle de RENDU du rang (def.scale ×
//   RANK_SCALE) : gigas (mythique) ×2,495, titan (légendaire) ×2,754. Ces formes/échelles vivent dans
//   data.js (rankCapacites du Cyclope, champ `lunge: {forward, lateral, scale}`).
//   sx/sz reflètent render3d.js MAP (couplage ASSUMÉ pour cette feature : le lunge est une forme MONDE fixe).
const CATAPULT_MAP_SX = 0.105, CATAPULT_MAP_SZ = 0.18;   // = render3d.js MAP.sx / MAP.sz
// Clamp de l'avance : ne pas traverser le sanctuaire ennemi (MAP_W 920, sanctuaires à x≈20 / x≈900).
//   Marge de 30 de part et d'autre → le colosse s'arrête au seuil des zones adverses.
const CATAPULT_X_MIN = 30, CATAPULT_X_MAX = 890;
// Recalage final 2D du Cyclope à la fin du verrou de lancer (combat-sync). On reproduit EXACTEMENT le
//   déplacement que l'anim a appliqué au corps : on tourne le vecteur LOCAL (lateral=+X_local, forward=+Z_local,
//   à l'échelle du rang) par le yaw de visée — le MÊME yaw que le renderer (render3d updateUnit). faceOffset du
//   Cyclope = 0. Rotation autour de Y (convention three.js) : worldDX = lat·cos(yaw) + fwd·sin(yaw),
//   worldDZ = −lat·sin(yaw) + fwd·cos(yaw). ANCRE (lancer DROIT vers l'ennemi, modèle face +X → yaw=+π/2) :
//   gigas (fwd 7,627, lat −0,961) → monde (dX +7,63, dZ +0,96) → sim (u.x += 72,6, u.y += 5,3) ;
//   titan (fwd 8,419, lat −1,060) → monde (dX +8,42, dZ +1,06) → sim (u.x += 80,2, u.y += 5,9).
//   Conversion sim : u.x += worldDX / sx ; u.y += worldDZ / sz. 100 % déterministe.
function applyCatapultLunge(u) {
  const L = u.throwLunge; if (!L) return;
  const sx = CATAPULT_MAP_SX, sz = CATAPULT_MAP_SZ;
  const yaw = SimMath.atan2((u.throwTx - u.x) * sx, (u.throwTy - u.y) * sz);   // visée (+ faceOffset 0 pour le Cyclope)
  const lat = L.lateral * L.scale, fwd = L.forward * L.scale;              // vecteur local à l'échelle du rang (mètres-monde)
  const c = SimMath.cos(yaw), s = SimMath.sin(yaw);
  const worldDX = lat * c + fwd * s;
  const worldDZ = -lat * s + fwd * c;
  u.x = clamp(u.x + worldDX / sx, CATAPULT_X_MIN, CATAPULT_X_MAX);          // ne pas traverser le sanctuaire adverse
  u.y = clamp(u.y + worldDZ / sz, LANE_Y - CFG.separation.laneHalf, LANE_Y + CFG.separation.laneHalf);   // reste sur la route
}

/* Mode debug des sorts (réglage Options `debugSpells`, voir data.js) : pour le JOUEUR uniquement,
 * tous les pouvoirs divins deviennent débloqués + niveau max, sans cooldown ni coût en Faveur.
 * Réversible : désactiver rend aux sorts leur état réel de la partie. N'affecte jamais l'IA, ni l'introduction (`p.lesson`). */
function spellsDebug(p) { return p && !p.isAI && !p.lesson && !p.duel && !p.gods && typeof MFSettings !== 'undefined' && !!MFSettings.get('debugSpells'); }

function opposite(side) { return side === 'left' ? 'right' : 'left'; }

/* --- Several roads (js/war.js, docs/06 §2bis) --- Each road is a world like that of a duel, with one player at each end (world.players). In a duel, the three functions below find that player.
 * With teams, an ally may also act on the road (world.crew: the player of the road first, then the allies) and `seat` tells whose a building, a creature or a power is. */
function ownerOf(world, o) { return world.war && o.seat != null ? world.war.seats[o.seat].views[world.road] : world.players[o.side]; }
function crewOf(world, side) { return world.crew ? world.crew[side] : world.players && world.players[side] ? [world.players[side]] : []; }
function owns(p, e) { return e.side === p.side && (p.seat == null || e.seat === p.seat); }

/* --- Zone de construction : placement libre façon RTS (voir BUILD_ZONE dans data.js) --- */
function inBuildZone(side, x, y, type, world) {
  for (const z of buildZonesFor(side, type, world)) if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) return true;
  return false;
}
function canPlaceBuilding(world, p, type, x, y, facing, self) {   // self: the building being moved, which is not in its own way
  if (!inBuildZone(p.side, x, y, type, world)) return { ok: false, why: 'Hors de ta zone' };
  // une tour posée entre les deux zones (sur la route) ne doit pas entrer dans le Sanctuaire
  if (!inBuildZone(p.side, x, y, '', world) && Math.abs(x - p.sanctuaire.x) < CFG.tower.sancClearX) return { ok: false, why: 'Trop proche du Sanctuaire' };
  const span = buildingSpan(facing);
  for (const b of world.buildings) {
    if (b.dead || b === self || b.side !== p.side) continue;
    // emprise rectangulaire (axes X/Y indépendants, cf. BUILD_MIN_DX/DY dans data.js), élargie si l'un des deux est tourné → pas de chevauchement
    const k = (span + buildingSpan(b.facing)) / 2;
    if (Math.abs(b.x - x) < BUILD_MIN_DX * k && Math.abs(b.y - y) < BUILD_MIN_DY * k) return { ok: false, why: "Trop proche d'un bâtiment" };
  }
  return { ok: true };
}
// Placement automatique (IA) : grille au pas d'emprise, colonne par colonne DEPUIS SA BASE vers l'avant ;
// dans une colonne, rangées du couloir vers l'extérieur, en alternant zone haute / zone basse (camp équilibré).
// Déterministe (ordre fixe, aucun aléa).
function findFreeSpot(world, p, type) {
  const zs = buildZonesFor(p.side, '', world), z0 = BUILD_ZONE[p.side][0], xs = [], rows = 1 + Math.floor((z0.y1 - z0.y0) / BUILD_MIN_DY);   // a deeper ground (wideGround, world.strip): its far rows once the near ones are full
  if (p.side === 'left') { for (let x = z0.x0 + 4; x <= z0.x1 - 4; x += BUILD_MIN_DX) xs.push(x); }
  else { for (let x = z0.x1 - 4; x >= z0.x0 + 4; x -= BUILD_MIN_DX) xs.push(x); }
  for (let from = 0, any = true; any; from += rows) {
    any = false;
    for (const x of xs) for (let k = from; k < from + rows; k++) for (const z of zs) {
      const y = z.y1 <= LANE_Y ? z.y1 - k * BUILD_MIN_DY : z.y0 + k * BUILD_MIN_DY;   // bord côté couloir → extérieur
      if (y < z.y0 || y > z.y1) continue;
      any = true;
      if (canPlaceBuilding(world, p, type, x, y).ok) return { x: x, y: y };
    }
  }
  return null;
}

function makePlayer(side, isAI, faction, aiLevel) {
  const sx = side === 'left' ? 20 : MAP_W - 20;
  faction = FACTIONS[faction] ? faction : 'olympe';
  const p = {
    side: side, isAI: !!isAI, faction: faction, evolveCut: FACTIONS[faction].specialty.evolve || 0, zeal: FACTIONS[faction].specialty.zeal || 0,   // see evolveCost, faveurRegenVal, divineCooldownVal
    aiLevel: isAiLevel(aiLevel) ? aiLevel : 'mythique',   // niveau d'IA (docs/06) — ignoré si humain
    gold: CFG.startGold, income: CFG.incomeBase, faveur: 20,
    incomeTimer: CFG.incomeTick,
    powerLvls: [], fury: 0, worn: [], osirisT: 0,   // levels bought for each power, by index ; anger of Sekhmet ; seconds each toggle has been lit (see wear) ; clock of the fire of Ra (Osiris)
    divineCdLvl: 0, faveurLvl: 0, regenLvl: 0,   // améliorations du Sanctuaire (recharge / Faveur / régénération)
    unlocked: FACTIONS[faction].powers.map(function (pw) { return pw.unlock === 0; }),
    powerCd: FACTIONS[faction].powers.map(function () { return 0; }),
    powerCards: [],    // level of the card laid for each power, by index (js/cards.js) : see thrift
    // État actif des pouvoirs à BASCULE (mode:'toggle'), indexé comme powers[] (cf. contrat UI section pouvoirs).
    toggles: FACTIONS[faction].powers.map(function () { return false; }),
    raPhase: 'idle',   // machine à états du rayon de Protection de Rê (slot 0) : 'idle' | 'charge' | 'fire'
    raPhaseT: 0,       // minuteur de la phase de Rê (compte à rebours de chargeDur en charge ; en fire le flux est continu → reste à 0)
    raDmgT: 0,         // accumulateur du tick de dégâts du flux de Rê (applique le DoT par petits pas de dmgTick, indépendant du framerate)
    raManual: false,   // mode manuel du rayon de Rê (débloqué au niv manualReqLvl) — sinon auto-visée
    perch: null,       // the capstone of Ra, once it has left the pyramid (rank II): { b: id of the tower, 0 = the pyramid ; x, y: where it is ; fly ; way: length of this flight }
    raAim: null,       // {x,y} point visé par le joueur en mode manuel (fourni par l'UI, clampé à la portée au tir)
    sanctuaire: { kind: 'sanctuaire', side: side, faction: faction, x: sx, y: LANE_Y, hp: CFG.sanctuaire.hp, maxHp: CFG.sanctuaire.hp, armor: CFG.sanctuaire.armor, flash: 0 },
    ai: { buildT: 2.5, castT: 6, idx: 0 },
    fragments: newFragments(), rung: [],   // harmony of the spheres (docs/01) ; rung: thresholds of the Sanctuary already crossed
    tally: { kills: 0, towers: 0, rank: 0, oar: 0, ranks: {}, born: {}, laid: {} },   // enemy creatures brought down, towers built, best rank of a dwelling (js/quests.js) ; the same by lineage, and best rank of a creature born ; powers and artefacts laid, by key (js/decks.js)
  };
  return p;
}

/* opts.sandbox : mode Bac à sable — aucune IA (les deux camps sont pilotés à la main, voir UI
 * MFUI.controlledSide) et or illimité (maintenu à CFG.sandboxGold chaque frame dans updateWorld).
 * opts.duel : en ligne (docs/06 §2), deux humains, chacun son deck (opts.cards et opts.points à gauche, opts.rightCards et opts.rightPoints à droite), aucun mode debug.
 * opts.trees (and opts.rightTrees online): levels of the lineage cards, by lineage (docs/24, js/skills.js). */
function makeWorld(seed, leftFaction, rightFaction, aiLevel, opts) {
  const sandbox = !!(opts && opts.sandbox), duel = !!(opts && opts.duel);
  if (duel && !opts.bare) _uid = 1;   // orders name creatures and buildings by id: both computers must count alike
  const world = {
    t: 0, rng: makeRNG(seed || 1), sandbox: sandbox, fog: !!(opts && opts.fog),
    players: {
      left: makePlayer('left', false, leftFaction || 'olympe'),
      right: makePlayer('right', !sandbox && !duel, rightFaction || 'asgard', aiLevel),
    },
    units: [], buildings: [], projectiles: [], pendingProjectiles: [], pendingStrikes: [], pendingHits: [], pendingCatapults: [], pendingBeams: [], pendingTraits: [], pendingGazes: [], pendingRallies: [], beams: [], cries: [], gazes: [], walls: [], waves: [], powers: [], regrows: [], guilt: { left: {}, right: {} },
    push: { left: 0, right: 0 },   // how far each side ever got from its own Sanctuary (docs/17 « Butin »)
    state: 'playing', winner: null,
  };
  if (opts && opts.bare) return world;   // one road of several: its players come from js/war.js
  // Cartes en partie (docs/18, js/cards.js) : les deux camps, ou aucun. Chacun a son propre flux de tirage.
  if (duel) { world.duel = world.players.left.duel = world.players.right.duel = true; world.players.left.statMax = opts.points || {}; world.players.right.statMax = opts.rightPoints || {};   // each with the points of their own deck, not evened out
    initCards(world.players.left, seed, opts.cards); initCards(world.players.right, (seed || 1) ^ 0x3E91B, opts.rightCards);
    if (opts.trees) startTrees(world.players.left, opts.trees); if (opts.rightTrees) startTrees(world.players.right, opts.rightTrees); }
  else if (opts && opts.cards && initCards(world.players.left, seed, Array.isArray(opts.cards) ? opts.cards : null)) {
    world.players.left.statMax = opts.points || {};
    aiCards(world.players.right, (seed || 1) ^ 0x3E91B, world.players.left.cards.decks.length); aiPoints(world.players.right, world.players.left, aiLevelDef(world.players.right.aiLevel).points);
    if (opts.trees) { startTrees(world.players.left, opts.trees); aiTrees(world.players.right, world.players.left, aiLevelDef(world.players.right.aiLevel).points, seed || 1); }
  }
  return world;
}

/* --- Brouillard de guerre (docs/01) : ce que voit un camp. Lu par le rendu, l'IA et le Trait d'Atalante ; ne change ni le ciblage ni le combat des créatures --- */
function sightSources(world, side) {   // recalculé une fois par pas de simulation et par camp
  const memo = world.sight || (world.sight = {}), m = memo[side];
  if (m && m.t === world.t) return m.list;
  const s = world.players[side].sanctuaire, list = [{ x: s.x, y: s.y, r: CFG.fog.sanctuary }];
  for (const b of world.buildings) if (!b.dead && b.side === side) list.push({ x: b.x, y: b.y, r: Math.max(CFG.fog.building, b.range || 0) });
  for (const u of world.units) if (!u.dead && u.side === side) list.push({ x: u.x, y: u.y, r: Math.max(u.vision || CFG.vision, u.range || 0) });
  memo[side] = { t: world.t, list: list };
  return list;
}
function sideSees(world, side, x, y, slack) {
  return sightSources(world, side).some(s => { const dx = x - s.x, dy = y - s.y, r = s.r + (slack || 0); return dx * dx + dy * dy <= r * r; });
}
function seenBy(world, side, e) { return !world.fog || e.side === side || sideSees(world, side, e.x, e.y); }

/* The rules of a full game, for its long pace: neither the challenges of the gods nor the introduction, which are short and tuned on their own. */
function fullGame(world) { return !world.trial && !world.tutorial; }
/* Base income: it grows with each minute gone (docs/02). */
function baseIncome(world) { return CFG.incomeBase + (fullGame(world) ? CFG.incomeGrow * Math.floor((world.t || 0) / 60) : 0); }
function recomputeIncome(world, p) {
  let inc = baseIncome(world);
  for (const b of world.war ? warBuildings(world.war, p.seat) : world.buildings) if (!b.dead && (world.war || b.side === p.side) && b.type === 'recruit') inc += b.income;
  p.income = Math.round(inc * (p.double || 1));   // double: alone against two (js/war.js)
}

/* --- Rangs (docs/03) : le rang appartient à CHAQUE demeure, sans nombre maximal par rang (limites levées le 2026-12-31) --- */
/* Demeures d'un joueur à ce rang, sur toutes ses routes : pour l'affichage. */
function demeuresAtRank(world, p, rank) {
  return (world.war && !p.double ? warBuildings(world.war, p.seat) : world.buildings).filter(b => !b.dead && (world.war ? b.seat === p.seat : b.side === p.side) && b.type === 'recruit' && b.rankNum === rank).length;
}
/* Refus d'une nouvelle construction (hors placement), ou null si elle est permise. Un bâtiment neuf est toujours au rang 1. */
function buildBlocked(world, p, type) {
  return p.gold < priceOf(type) ? { ok: false, why: "Pas assez d'or" } : null;
}

/* --- Achat / construction (placement libre dans la zone ; x,y omis = auto pour l'IA) --- */
function reachRank(p, ref, rank) { const t = p.tally; t.rank = Math.max(t.rank, rank); t.ranks[ref] = Math.max(t.ranks[ref] || 0, rank); }   // a dwelling gets there
function buyBuilding(world, p, type, x, y, facing, byCard) {
  const def = BUILDING_DEFS[type];
  if (!def) return { ok: false };
  if (p.cards && !byCard) return { ok: false, why: 'Il faut une carte' };   // docs/18
  if (x == null) { const s = findFreeSpot(world, p, type); if (!s) return { ok: false, why: 'Aucun emplacement libre' }; x = s.x; y = s.y; }
  const place = canPlaceBuilding(world, p, type, x, y, facing);
  if (!place.ok) return place;
  const blocked = buildBlocked(world, p, type);
  if (blocked) return blocked;
  p.gold -= priceOf(type);
  const solid = 1 + (fullGame(world) && FACTIONS[p.faction].specialty.solid || 0), b = newBuilding(p.side, type, x, y, solid, homeLife(world, type, 1, solid));   // Khemet, people of builders (docs/05)
  placePoints(p, b); if (b.type === 'tower') applyTowerStats(b);
  if (facing != null) b.facing = facing;   // orientation choisie par le joueur (sinon celle du camp, au rendu)
  if (p.seat != null) b.seat = p.seat;
  world.buildings.push(b);
  if (b.type === 'tower') p.tally.towers++; else reachRank(p, b.creatureId, 1);
  recomputeIncome(world, p);
  return { ok: true, b: b };
}
/* Full life of a dwelling at this rank (docs/04). With values under trial (js/workshop.js), theirs. */
function homeLife(world, id, n, solid) {
  const D = CFG.dwelling, full = fullGame(world);
  if (full && TUNING) return Math.max(1, Math.round(tuned('home', id, n, { hp: D.hp + D.perRank * (n - 1) }).hp * solid));
  return (full ? Math.round(D.hp * solid) : D.short) + (n - 1) * Math.round(D.perRank * solid);
}
/* A building at rank 1, with nothing chosen yet. `hp`: life of a dwelling, a tower has its own. */
function newBuilding(side, type, x, y, solid, hp) {
  const def = BUILDING_DEFS[type], b = {
    id: _uid++, side: side, type: def.type, defId: type,
    x: x, y: y, hp: hp, maxHp: hp, solid: solid,   // a tower takes its own below
    armor: CFG.buildingArmor, flash: 0, invested: priceOf(type), rankNum: 1, rank: tierOfRank(1),
  };
  if (def.type === 'recruit') {
    const ep = demeureParams(type, 1);
    b.creatureId = def.creatureId;
    b.interval = ep.interval; b.spawnTimer = ep.interval; b.income = ep.income; b.paused = false;   // 1er recrutement = intervalle PLEIN (démarre à 0 %, pas à mi-course)
    // Recrutement groupé (« muster », docs/04) : 0 = off (une unité par cycle) ; CFG.muster.minSize..maxSize
    // = retient la production dans b.reserve puis libère le lot d'un coup. Réglé par l'UI (ui-ux).
    b.musterSize = 0; b.reserve = 0;
    // Améliorations de caractéristiques (or, par stat) — persistent à l'évolution (docs/04).
    b.statUp = {}; for (const s of CFG.statUpgrade.stats) b.statUp[s] = 0;
  } else {
    b.atkTimer = 0; b.attack = def.attack;
    b.statUp = {}; for (const s of CFG.tower.stats) b.statUp[s] = 0;
    applyTowerStats(b); b.hp = b.maxHp;
  }
  return b;
}

/* Recalcule les stats d'une tour depuis son rang et ses améliorations ; les PV gagnés s'ajoutent aux PV actuels. */
function applyTowerStats(b) {
  const st = towerStats(b.defId, b.rankNum, b.statUp); st.hp = Math.round(st.hp * (b.solid || 1));
  b.hp = Math.max(1, b.hp + st.hp - b.maxHp); b.maxHp = st.hp;
  b.dmg = st.dmg; b.range = st.range; b.atkSpeed = st.atkSpeed; b.attack = tuned('tower', b.defId, b.rankNum, { attack: BUILDING_DEFS[b.defId].attack }).attack;
}

/* --- Évolution (docs/03, docs/04 §2) : seul le bâtiment visé (demeure ou tour) monte d'un rang --- */
/* Gold to raise a building to this rank. The dwellings of Olympus, people of heroes, pay less (docs/05) ; in a challenge of the gods and in the introduction, evolveCut is 0. */
function evolveCost(p, defId, rank) { return Math.round(demeureParams(defId, rank).cost * (BUILDING_DEFS[defId].type === 'recruit' && rank > 1 ? 1 - ((p && p.evolveCut) || 0) : 1)); }
function canEvolve(world, p, b, byCard) {
  if (!b || b.guards || (b.type !== 'recruit' && b.type !== 'tower')) return null;   // guards: the sphinxes of Osiris (js/feats.js)
  const nr = b.rankNum + 1;
  if (nr > RANK_MAX) return null;
  if (p.cards && !byCard) return { ok: false, why: 'Il faut la carte de ce rang' };   // docs/18 : une carte par montée, demeures et tours
  return { ok: true, rank: tierOfRank(nr), rankNum: nr, cost: evolveCost(p, b.defId, nr) };
}

function evolveBuilding(world, p, b, byCard) {
  const c = canEvolve(world, p, b, byCard);
  if (!c) return { ok: false, why: 'Déjà au rang max' };
  if (!c.ok) return c;
  if (p.gold < c.cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= c.cost;
  b.rankNum = c.rankNum; b.rank = c.rank; b.invested += c.cost;
  placePoints(p, b);
  if (b.type === 'tower') applyTowerStats(b);
  else {
    reachRank(p, b.creatureId, c.rankNum);
    // Économie de demeure PAR RANG : la production et le revenu suivent le nouveau rang (rétro-compatible si défauts).
    const ep = demeureParams(b.defId, c.rankNum);
    b.interval = ep.interval; if (b.spawnTimer > b.interval) b.spawnTimer = b.interval; b.income = ep.income;
    const solid = b.solid || 1, more = homeLife(world, b.defId, c.rankNum, solid) - homeLife(world, b.defId, c.rankNum - 1, solid); b.maxHp = Math.max(1, b.maxHp + more); b.hp = Math.max(1, Math.min(b.maxHp, b.hp + more));
  }
  fxRing(b.x, b.y - 10, RANK_AURA[c.rank], 26);
  fxBurst(b.x, b.y - 10, RANK_AURA[c.rank], 14, 50);
  recomputeIncome(world, p);
  return { ok: true };
}

/* Évolution groupée (docs/03) : quels bâtiments de `list` peuvent monter d'UN rang avec `gold` or, et à quel prix.
 * Les rangs élevés passent d'abord.
 * Renvoie { list, cost, why } ; `why` = premier refus rencontré (null si toutes montent). */
function evolvePlan(world, p, list, gold) {
  const order = list.filter(b => b && !b.dead && (b.type === 'recruit' || b.type === 'tower') && b.side === p.side)
    .sort((a, b) => b.rankNum - a.rankNum || a.id - b.id);
  const plan = { list: [], cost: 0, why: null };
  for (const b of order) {
    const nr = b.rankNum + 1;
    let why = null, cost = 0;
    if (nr > RANK_MAX) why = 'Déjà au rang max';
    else if (p.cards) why = 'Il faut la carte de ce rang';
    else { cost = evolveCost(p, b.defId, nr); if (plan.cost + cost > gold) why = "Pas assez d'or"; }
    if (why) { if (!plan.why) plan.why = why; continue; }
    plan.list.push(b); plan.cost += cost;
  }
  return plan;
}

/* Fait monter d'un rang tous les bâtiments de `list` que le trésor permet. `rankNum` = le plus haut rang atteint. */
function evolveBuildings(world, p, list) {
  const plan = evolvePlan(world, p, list, p.gold);
  if (!plan.list.length) return { ok: false, why: plan.why || 'Déjà au rang max' };
  for (const b of plan.list) evolveBuilding(world, p, b);
  return { ok: true, count: plan.list.length, why: plan.why, rankNum: Math.max(...plan.list.map(b => b.rankNum)) };
}

/* --- Améliorations de caractéristiques par bâtiment (or, par stat) (docs/04) ---
 * Chaque stat a son propre compteur b.statUp[stat] ; coût escaladant : baseCost × growth^(niveau).
 * Demeure : multiplicatif et appliqué au spawn (après computeStats) ; futures vagues seulement.
 * Tour : effet IMMÉDIAT sur la tour (applyTowerStats), sans vitesse ni vision. Persiste à l'évolution. */
function statUpgradeCost(level) { return Math.round(CFG.statUpgrade.baseCost * SimMath.pow(CFG.statUpgrade.growth, level)); }

/* With cards (docs/17): the points the deck places on the card of the rank this building stands at, on top of the levels everyone has.
 * A new object each time: creatures already born keep the one they were born with. */
function deckPoints(p, b, stat) { return ((p.statMax && p.statMax[b.defId + '.' + b.rankNum]) || {})[stat] || 0; }
function placePoints(p, b) {
  if (!p.statMax) return;
  const up = {}; for (const s in b.statUp) up[s] = (STAT_POINTS.base[s] || 0) + deckPoints(p, b, s) + forgeLevel(b, s);
  b.statUp = up;
}

/* The forge of the gods (docs/02): with cards, gold buys levels for the creatures one dwelling sends out from now on, at any time of the game. */
function forgeLevel(b, stat) { return (b.forge && b.forge[stat]) || 0; }
function forgeCost(level) { return CFG.forge.cost + CFG.forge.more * level; }
function forgeOpen(world) { return fullGame(world) && !world.workshop; }   // neither in the challenges of the gods, the introduction nor the mode « Rééquilibrage »
function forgeOffer(world, p, b, stat) {   // null: never sold here
  const F = CFG.forge; if (!b || b.dead || b.type !== 'recruit' || b.side !== p.side || !forgeOpen(world) || F.stats.indexOf(stat) < 0) return null;
  const level = forgeLevel(b, stat), r = { ok: true, stat: stat, cost: forgeCost(level), level: level };
  if (level >= (F.max[stat] || Infinity)) { r.ok = false; r.full = true; r.why = 'Niveau maximum atteint'; }
  return r;
}
function forgeStat(world, p, b, stat) {
  const c = forgeOffer(world, p, b, stat);
  if (!c) return { ok: false, why: 'Les points se placent dans le deck, avant la partie' };
  if (!c.ok) return c;
  if (p.gold < c.cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= c.cost; b.invested += c.cost;
  b.forge = Object.assign({}, b.forge); b.forge[stat] = c.level + 1; placePoints(p, b);
  fxRing(b.x, b.y - 10, '#ffb14a', 18); fxBurst(b.x, b.y - 10, '#ffb14a', 8, 36);
  return { ok: true };
}

function canUpgradeStat(world, p, b, stat) {   // with cards, the forge
  if (p.statMax) return forgeOffer(world, p, b, stat);
  if (!b || (b.type !== 'recruit' && b.type !== 'tower') || b.side !== p.side) return null;
  if ((b.type === 'tower' ? CFG.tower.stats : CFG.statUpgrade.stats).indexOf(stat) < 0) return null;
  const level = (b.statUp && b.statUp[stat]) || 0;
  return { ok: true, stat: stat, cost: statUpgradeCost(level), level: level };
}

function upgradeStat(world, p, b, stat) {
  if (p.statMax) return forgeStat(world, p, b, stat);
  const c = canUpgradeStat(world, p, b, stat);
  if (!c) return { ok: false, why: 'Amélioration impossible' };
  if (!b.statUp) { b.statUp = {}; for (const s of CFG.statUpgrade.stats) b.statUp[s] = 0; }
  if (p.gold < c.cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= c.cost; b.statUp[stat]++;
  if (b.type === 'tower') applyTowerStats(b);
  fxRing(b.x, b.y - 10, '#9fe8ff', 18);
  fxBurst(b.x, b.y - 10, '#9fe8ff', 8, 36);
  return { ok: true };
}

/* --- Pouvoir divin (Faveur) --- */
/* =====================================================================
 * Pouvoirs divins (docs/04) — par faction. Pouvoir 0 = principal (seul nivelable).
 * La Foudre de Zeus crit (éclair ROUGE) dès le niv 3 ; à niv 6 elle débloque l'Orage de Zeus,
 * à niv 13 la Tempête de Zeus. Les dégâts par éclair d'Orage/Tempête dérivent de la Foudre.
 *
 * CONTRAT UI (pouvoirs à BASCULE, mode:'toggle' — Khemet : Protection de Rê, Bouclier d'Osiris) :
 *   - Ces pouvoirs sont NON CIBLÉS au lancement : l'entrée UI (bouton principal) appelle
 *     toggleDivine(world, p, idx) au lieu de castDivine(world, p, idx, x, y).
 *   - L'UI lit p.toggles[idx] (booléen) pour l'état visuel du bouton (allumé/éteint).
 *   - PROTECTION DE RÊ (slot 0, behavior:'ra_burn') = rayon solaire AUTO-CIBLANT depuis le Sanctuaire.
 *       · Géométrie qui fait foi : centre = raCenter(side) (= centre du Sanctuaire, y=LANE_Y) ;
 *         portée = raRange(p) (number, croît avec le niveau). L'indicateur de portée = un CERCLE
 *         de centre raCenter, rayon raRange (aplatir en Y par AOE_YSCALE pour un disque au sol).
 *       · MACHINE À ÉTATS (par joueur, lue par l'UI pour le FX) : p.raPhase ∈ {'idle','charge','fire'},
 *         minuteur p.raPhaseT (sert désormais surtout au compte à rebours de la charge ; en 'fire' il
 *         n'a plus de durée fixe et reste à 0), accumulateur de DoT p.raDmgT. Helpers : raCharging(p)/
 *         raFiring(p) (bool), raChargeFrac(p) (0→1, montée d'énergie pendant la CHARGE INITIALE uniquement ;
 *         vaut 1 en fire), raTargetPoint(world, p) (le point visé {x,y} ou null).
 *           - 'idle'   : aucune cible → rien à dessiner (sauf l'indicateur de portée).
 *           - 'charge' : pur TÉLÉGRAPHE INITIAL (ni dégâts ni drain), joué SEULEMENT à l'entrée en combat
 *                        (idle → fire) → l'UI montre la MONTÉE D'ÉNERGIE au sommet de la pyramide (intensité
 *                        ∝ raChargeFrac), pointée vers raTargetPoint. PAS de re-charge entre deux cibles.
 *           - 'fire'   : FLUX CONTINU SANS DURÉE FIXE (faisceau soutenu) → DoT dans CFG.raProtection.aoeRadius
 *                        autour de raTargetPoint, ET drain de Faveur. Re-ciblage TRANSPARENT à la mort d'une
 *                        cible (le faisceau reste actif). Quitte 'fire' seulement quand il n'y a plus de cible
 *                        en portée (→ idle) ou que la Faveur est épuisée (→ toggle coupé). L'UI dessine un
 *                        faisceau soutenu du sommet vers la cible tant que raFiring(p).
 *       · En mode auto, le point suit l'ennemi le plus proche du Sanctuaire (pas de réticule à dessiner).
 *       · MODE MANUEL (débloqué quand raManualUnlocked(p)) : bouton-icône dédié → toggleRaManual(world,p).
 *         Quand p.raManual, l'UI écrit p.raAim = {x,y} (curseur monde, idéalement déjà clampé à la portée
 *         via raClampToRange) et affiche un réticule borné au cercle de portée ; la sim re-clampe au tir.
 *   - BOUCLIER D'OSIRIS (osiris_ward) : aura sur bâtiments + Sanctuaire du joueur (lire p.toggles).
 *   - Drain de Faveur + auto-coupure à 0 sont gérés dans updateWorld (boucle joueur).
 *     Osiris draine en CONTINU tant qu'actif ; Rê ne draine (raDrain(p), monte avec le niveau) QUE pendant
 *     la phase 'fire' (pas en idle/charge). Aucun n'utilise le champ statique d.drain pour le drain réel.
 * ===================================================================== */
/* The powers of a player: those of their people, or `gods`, every power of every people, in the mode « Rééquilibrage » (js/workshop.js). */
function powersOf(p) { return p.gods || FACTIONS[p.faction].powers; }
function powerDef(p, idx) { return powersOf(p)[idx]; }
const costless = (p) => spellsDebug(p) || !!p.free;   // neither Favour nor recharge
function faveurMax(p) { return CFG.faveurMax + p.faveurLvl * CFG.faveurUp.step + almsOf(p, 'pool'); }
/* Offerings (docs/24, « Pain et bière »): what the living creatures that bring some add to the reserve (pool) and to each second (flow). p.alms: one sum per road (js/skills.js). */
function almsOf(p, k) { let n = 0; if (p.alms) for (const a of p.alms) if (a) n += a[k]; return n; }
/* Vitesse de régénération de Faveur courante (x/s) = pourcentage de la Faveur MAX du joueur.
 * Croît avec faveurLvl (la Faveur max monte) → un joueur évolué régénère plus vite et peut compenser
 * le coût continu des pouvoirs à bascule (Rê/Osiris). Voir docs/02. */
function faveurRegenVal(p, more, lvls) { return CFG.faveurRegenPct * (faveurMax(p) - almsOf(p, 'pool') + (more || 0)) * (1 + (p.zeal || 0)) * (1 + CFG.regenUp.step * ((p.regenLvl || 0) + (lvls || 0))) + almsOf(p, 'flow'); }   // more: Favour added to the reserve, lvls: levels of regeneration, to show the next improvement
/* Index of the player's power with this behavior, -1 if the faction has none ; litPower: only while that toggle is on. */
function powerIdx(p, behavior) { return powersOf(p).findIndex(d => d.behavior === behavior); }
function litPower(p, behavior) { const i = powerIdx(p, behavior); return i >= 0 && p.toggles[i] ? i : -1; }
/* Wonders (« prodiges », docs/04): powers that follow one another, each rank laid on the one before. wonderOf: index of its first rank ; powerRank: 1 to 3. */
function wonderOf(faction, idx) { const w = FACTIONS[faction].powers[idx].wonder; return w == null ? idx : w; }
function powerRank(d) { return d.rank || 1; }
/* The ranks of a wonder, in order: indexes of powers. */
function wonderRanks(faction, base) { return FACTIONS[faction].powers.map((d, i) => i).filter(i => wonderOf(faction, i) === base).sort((a, b) => powerRank(FACTIONS[faction].powers[a]) - powerRank(FACTIONS[faction].powers[b])); }
const atLevel = (list, lvl) => list[Math.max(0, Math.min(list.length, lvl) - 1)];
/* Level of a god in his own challenge, where he strikes with the wonder his power belongs to (js/trials.js), or 0. */
function godLvl(p, idx) { return p.godLvl && wonderOf(p.faction, idx) === 0 ? p.godLvl : 0; }
function divinePowerLvl(p, idx) {
  if (godLvl(p, idx)) return p.godLvl;
  if (spellsDebug(p)) return CFG.powerUp.maxLvl;   // debug : niveau max
  return 1 + (p.powerLvls[idx] || 0);
}
/* Share of the road that Poseidon's wave covers at a given level (docs/04). */
function waveReach(lvl) { return atLevel(CFG.tsunami.reach, lvl); }
/* Levels of a power, bought at the Sanctuary once it is unlocked. */
function powerUpMaxed(p, idx) { return (p.powerLvls[idx] || 0) >= CFG.powerUp.maxLvl - 1; }
function powerUpCost(p, idx) { const U = CFG.powerUp, d = powerDef(p, idx); return Math.round(((d.up && d.up.cost) || U.baseCost[powerRank(d)]) * SimMath.pow(U.growth, p.powerLvls[idx] || 0)); }
function upgradePower(world, p, idx) {
  if (!powerDef(p, idx) || !p.unlocked[idx]) return { ok: false, why: 'Pouvoir verrouillé' };
  if (powerUpMaxed(p, idx)) return { ok: false, why: 'Niveau maximal' };
  const cost = powerUpCost(p, idx);
  if (p.gold < cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= cost; p.powerLvls[idx] = (p.powerLvls[idx] || 0) + 1;
  return { ok: true };
}
/* Favour per second of a toggle, at its current level. */
function toggleDrain(p, idx) { const d = powerDef(p, idx); return isRa(d) ? raDrain(p, idx) : thrift(p, idx) * (d.behavior === 'sekhmet' ? d.drain + (p.fury || 0) * CFG.sekhmet.rise : d.drain + (divinePowerLvl(p, idx) - 1) * ((d.up && d.up.drainStep) || 0) + wornOf(p, idx) * (d.rise || 0)); }
/* A toggle with a `rise` (Ra, Osiris, the flood) costs more and more: one second more while it is lit, one less once it is out. */
function wornOf(p, idx) { return (p.worn && p.worn[idx]) || 0; }
function wear(p, idx, dt) { if (!p.worn) p.worn = []; p.worn[idx] = Math.max(0, wornOf(p, idx) + (p.toggles[idx] && !costless(p) && (!isRa(powerDef(p, idx)) || p.raPhase === 'fire') ? dt : -dt)); }   // Ra only wears out while he fires
/* Share of the Favour and of the recharge that is left, by the level of the card laid (docs/18). */
function thrift(p, idx) { return 1 - CFG.cards.powerLevel * Math.max(0, (p.powerCards[idx] || 0) - 1); }
/* Favour it takes to light a toggle: about one second of it. */
function toggleFloor(p, idx) { return powerDef(p, idx).drain * thrift(p, idx); }
/* Powers this player cannot have in this game: not won yet (docs/20). `has(i)`: may they have the power i? Every rank of a wonder follows the first. */
function barPowers(p, has) {
  p.barred = FACTIONS[p.faction].powers.map((pw, i) => !has(wonderOf(p.faction, i)));
  p.unlocked = p.unlocked.map((u, i) => u && !p.barred[i]);
}
function powerBarred(p, idx) { return !!p.barred && p.barred[idx] && !spellsDebug(p); }
/* Can it be cast? Open from the start, bought with gold, or, with cards, laid on the Sanctuary and not covered by the next rank. */
function powerUnlocked(p, idx) {
  if (spellsDebug(p)) return true;                           // debug : tout débloqué
  if (powerBarred(p, idx)) return false;
  return !!p.unlocked[idx];
}
/* Nom affiché du pouvoir : gère d'éventuels paliers nommés (champ `tiers`), sinon le nom de base */
function divineName(p, idx) {
  const d = powerDef(p, idx);
  if (!d.tiers) return d.nom;
  const lvl = divinePowerLvl(p, idx);
  let nom = d.nom;
  for (const t of d.tiers) if (lvl >= t.lvl) nom = t.nom;   // tiers en ordre croissant
  return nom;
}
/* Never more than a full reserve, so that no rank is out of reach. */
function divineCost(p, idx) { return costless(p) ? 0 : Math.min(faveurMax(p), Math.round(powerDef(p, idx).cost * thrift(p, idx))); }
function divineDmgVal(p, idx) {
  const d = powerDef(p, idx);
  if (godLvl(p, idx)) { const f = powerDef(p, 0); return Math.round((CFG.god.dmg[f.behavior] || f.dmg) * (1 + CFG.god.dmgStep[f.behavior] * (p.godLvl - 1))); }   // a god strikes as hard whatever the rank
  return Math.round((d.dmg || 0) * (1 + ((d.up && d.up.dmgStep) || 0) * (divinePowerLvl(p, idx) - 1)));
}
function divineCooldownVal(p, idx) { const d = powerDef(p, idx); return Math.max(CFG.divineUp.minCd, d.cooldown * thrift(p, idx) * (1 - CFG.divineUp.cdStep * p.divineCdLvl) * (1 - (p.zeal || 0))); }

/* Améliorations du Sanctuaire (or) : 'cooldown' (tous les pouvoirs) | 'faveur' (réserve) | 'regen' (régénération). Each: its numbers in CFG, its level on the player. */
const DIVINE_TRACKS = { cooldown: ['divineUp', 'divineCdLvl'], faveur: ['faveurUp', 'faveurLvl'], regen: ['regenUp', 'regenLvl'] };
function divineUpLvl(p, track) { return p[DIVINE_TRACKS[track][1]] || 0; }
function divineUpMost(track) { const U = CFG[DIVINE_TRACKS[track][0]]; return U.maxLvl || U.maxCdLvl; }
function divineUpMaxed(p, track) { return divineUpLvl(p, track) >= divineUpMost(track); }
function divineUpCost(p, track) { const U = CFG[DIVINE_TRACKS[track][0]]; return Math.round(U.baseCost * SimMath.pow(U.growth, divineUpLvl(p, track))); }
function upgradeDivine(world, p, track) {
  if (divineUpMaxed(p, track)) return { ok: false, why: 'Niveau maximal' };
  const cost = divineUpCost(p, track);
  if (p.gold < cost) return { ok: false, why: "Pas assez d'or" };
  p.gold -= cost;
  p[DIVINE_TRACKS[track][1]] = divineUpLvl(p, track) + 1;
  return { ok: true };
}
/* Is the rank below this one not strong enough yet (`needs`: its level)? */
function wonderHeld(p, idx) {
  const d = powerDef(p, idx); if (!d.needs) return false;
  const under = wonderRanks(p.faction, wonderOf(p.faction, idx)).find(i => powerRank(powerDef(p, i)) === powerRank(d) - 1);
  return under != null && divinePowerLvl(p, under) < d.needs;
}
function unlockPower(world, p, idx) {
  const d = powerDef(p, idx); if (!d) return { ok: false };
  if (p.unlocked[idx]) return { ok: false, why: 'Déjà débloqué' };
  if (p.cards) return { ok: false, why: 'Il faut une carte' };   // docs/18
  if (powerRank(d) > 1 && !wonderRanks(p.faction, wonderOf(p.faction, idx)).filter(i => powerRank(powerDef(p, i)) < powerRank(d)).every(i => p.unlocked[i])) return { ok: false, why: 'Il faut d’abord le rang précédent' };
  if (wonderHeld(p, idx)) return { ok: false, why: 'Il faut le rang précédent au niveau 3' };
  if (p.gold < d.unlock) return { ok: false, why: "Pas assez d'or" };
  p.gold -= d.unlock; p.unlocked[idx] = true; return { ok: true };
}

/* Distance from `u` to the point (x, y) for a zone drawn as a disc ON THE GROUND (Y flattened by AOE_YSCALE). */
function groundDist(u, x, y) { return SimMath.hypot(u.x - x, (u.y - y) / AOE_YSCALE); }
/* Living creatures fighting against `side`, in the order of world.units. */
function foesOf(world, side) { return world.units.filter(u => !u.dead && u.side !== side); }
/* The creature of `list` nearest to a point of the ground, within `reach`, or null. */
function nearestTo(list, x, y, reach) {
  let best = null, bd = reach;
  for (const u of list) { const d = groundDist(u, x, y); if (d < bd || (d === bd && (!best || u.id < best.id))) { best = u; bd = d; } }
  return best;
}

/* File de frappes : permet d'enchaîner des éclairs séquentiels (Foudre, Orage, Tempête de Zeus). */
function queueStrike(world, side, x, y, dmg, radius, crit, delay, cast) {
  world.pendingStrikes.push({ side: side, x: x, y: y, dmg: dmg, radius: radius, crit: !!crit, t: delay || 0, cast: cast || null });
}
/* The gods do not win alone (docs/04): what is left of the damage of a divine power on a building or a Sanctuary, which it never brings below CFG.godsSpare. Told once per cast. */
function godsSpare(world, target, dmg, cast) {
  if (!fullGame(world)) return dmg;
  const room = Math.floor(target.hp - target.maxHp * (target.kind === 'sanctuaire' ? CFG.godsSpare.sanctuary : CFG.godsSpare.building));
  if (room > 0) return Math.min(dmg, room);
  if (!cast.told) { cast.told = true; const by = world.players[opposite(target.side)]; by.spared = (by.spared || 0) + 1; }   // counted for the screen of its caster (js3d/main3d.js)
  return 0;
}
/* Lightning on a building or a Sanctuary: all the bolts of one cast share the cap `baseCap` of the spell (docs/04). cast = { cap, taken }. */
function strikeStone(world, target, dmg, cast) {
  if (cast && cast.cap) {
    const sanc = target.kind === 'sanctuaire', key = sanc ? 'sanctuary' : target.id, taken = cast.taken[key] || 0;
    dmg = Math.min(dmg, Math.round(target.maxHp * (sanc ? cast.cap.sanctuary : cast.cap.building)) - taken);
    if (dmg > 0) dmg = godsSpare(world, target, dmg, cast);
    if (dmg <= 0) return;
    cast.taken[key] = taken + dmg;
  }
  damage(world, target, dmg, 'magie');
}
/* The Foudre strikes everyone in its zone alike, at full strength (`whole`). A bolt of the Orage or of the Tempête does so for a few creatures ; under a larger crowd its damage is shared (CFG.strikeCrowd). The introduction and the trials of the gods keep their own difficulty. */
function crowdShare(world, n) { return fullGame(world) ? Math.min(1, CFG.strikeCrowd / n) : 1; }
function applyStrike(world, side, x, y, dmg, radius, crit, cast) {
  fxBolt(x, y, crit); addShake(crit ? 7 : 5);
  sfxCombat('thunder', { crit: crit });   // vrai tonnerre, calé sur le flash
  const under = world.units.filter(u => u.side !== side && !u.dead && SimMath.hypot(u.x - x, u.y - y) <= radius), each = dmg * (cast && cast.whole ? 1 : crowdShare(world, under.length));
  for (const u of under) if (!u.dead) damage(world, u, each, 'magie');
  for (const b of world.buildings) { if (b.side !== side && !b.dead && SimMath.hypot(b.x - x, (b.y - 8) - y) <= radius) strikeStone(world, b, dmg, cast); }
  for (const w of world.walls) if (w.side !== side && !w.dead && Math.abs(w.x - x) <= radius) damage(world, w, dmg, 'magie');
  const sanc = world.players[opposite(side)].sanctuaire;
  if (SimMath.hypot(sanc.x - x, (sanc.y - 10) - y) <= radius) strikeStone(world, sanc, dmg, cast);
}

/* =====================================================================
 * CAPACITÉS DE CRÉATURE (docs/14) — jauges Mana/Faveur, portée vs vision, castAbility.
 * La logique vit ICI (shared/sim) ; l'UI ne fait que lire les jauges/défs et appeler castAbility.
 * Toutes les fonctions sont déclarées en top-level → exposées en global comme le reste de sim.js
 * (consommées par main.js/main3d.js : abilityScatterRadius pour le réticule, castAbility au tir).
 * ===================================================================== */

/* Valeur courante d'une jauge d'unité par type (docs/14 §3.1). Piloté par la TABLE GAUGE_DEFS (data.js) : lit le
 * champ runtime u[cur] de la jauge. 0 si la jauge est inconnue ou absente sur l'unité — une 4ᵉ jauge ne coûte rien ici. */
function gaugeOf(u, kind) {
  const d = GAUGE_DEFS[kind];
  return d ? (u[d.cur] || 0) : 0;
}

/* Condition de disponibilité NON liée à une jauge (docs/14 §9.1). Seam de gating lu par abilityReady → creatureCaps
 * (l'UI grise le bouton) ET castAbility (refus). true par défaut. DÉFENSE ULTIME : activable seulement quand l'ESCOUADE
 * a été appelée (u.squad présent) — le Champion arrive seul et doit d'abord lancer l'Appel aux armes. */
function capExtraReady(u, cap) {
  if (cap.behavior === 'defense-ultime') return !!(u.squad && u.squad.length);   // escouade présente requise (docs/14 §9.1)
  return true;
}

/* Une capacité est PRÊTE quand sa jauge atteint son coût (= seuil de déclenchement pour les 'auto'), que son
 * cooldown éventuel (cap.cooldown, générique) est retombé, ET que sa condition extra (capExtraReady) est remplie.
 * Les capacités sans cooldown ignorent u.abilityCds. */
function abilityReady(u, cap) {
  if (!cap || gaugeOf(u, cap.gauge) < cap.cost) return false;
  if (cap.cooldown && u.abilityCds && u.abilityCds[cap.id] > 0) return false;   // temps mort en cours
  if (!capExtraReady(u, cap)) return false;                                     // condition non-jauge (ex. escouade présente)
  return true;
}

/* Portée effective d'une capacité de zone : `cap.portee` si défini, sinon repli sur la portée d'attaque (u.range). */
function abilityRange(u, cap) {
  return (cap && cap.portee != null) ? cap.portee : u.range;
}

/* Rayon de la zone d'incertitude au point visé (docs/14 §4 / docs/01 portée vs vision). Le tir est précis dans la
 * vision (scatter 0) et se disperse linéairement jusqu'à `spreadMax` à portée max. PARTAGÉ avec l'UI (réticule). */
function abilityScatterRadius(u, cap, x, y) {
  const portee = abilityRange(u, cap), vision = u.vision || CFG.vision, spreadMax = cap.spreadMax || 0;
  let d = SimMath.hypot(x - u.x, y - u.y);
  if (d > portee) d = portee;                            // point visé clampé à la portée
  if (portee <= vision) return 0;                        // dégénéré (portée ≤ vision) → toujours précis
  const t = clamp((d - vision) / (portee - vision), 0, 1);
  return spreadMax * t;
}

/* Frappe AoE d'une capacité de zone à un point d'impact (déjà dispersé). Réutilise le chemin de dégâts AoE
 * (façon applyStrike) MAIS avec le type d'attaque de la capacité et un crédit de Faveur normal via `src` (docs/14 §6).
 * Y aplati par AOE_YSCALE → la zone de dégâts est un DISQUE AU SOL (parité avec le réticule, comme les éclairs divins). */
function applyAbilityStrike(world, src, side, x, y, dmg, attack, radius) {
  addShake(5);
  fxBurst(x, y, '#c8b890');
  sfxCombat('divine');
  for (const u of world.units) {
    if (u.side === side || u.dead) continue;
    if (groundDist(u, x, y) <= radius) damage(world, u, dmg, attack, src);
  }
  for (const b of world.buildings) {
    if (b.side === side || b.dead) continue;
    if (SimMath.hypot(b.x - x, ((b.y - 8) - y) / AOE_YSCALE) <= radius) damage(world, b, dmg, attack, src);
  }
  for (const w of world.walls) if (w.side !== side && !w.dead && Math.abs(w.x - x) <= radius) damage(world, w, dmg, attack, src);
  const sanc = world.players[opposite(side)].sanctuaire;
  if (SimMath.hypot(sanc.x - x, ((sanc.y - 10) - y) / AOE_YSCALE) <= radius) damage(world, sanc, dmg, attack, src);
}

/* Timing of a gesture: `duration` = how long the unit is locked, `delay` = when the effect leaves (never after the lock). */
function castTiming(cap) { const duration = cap.duration || 0; return { duration: duration, delay: Math.min((cap.releaseFrac || 0) * duration, duration) }; }
/* Unit direction from `u` to the aimed point, and its distance `d`. Aimed at itself: straight ahead. */
function aimDir(u, x, y) {
  const dx = x - u.x, dy = y - u.y, d = SimMath.hypot(dx, dy);
  return d < 1e-6 ? { x: u.side === 'left' ? 1 : -1, y: 0, d: 1 } : { x: dx / d, y: dy / d, d: d };
}
/* Already in the middle of a gesture: no other ability can start. */
function inGesture(u) { return u.throwLock > 0 || u.castLock > 0 || u.chargeLock > 0 || u.traitLock > 0 || u.rallyLock > 0 || u.gazeLock > 0; }

/* TRAIT D'ATALANTE (Chasseresses d'Artémis, docs/14 §9.2) — capacité activable LÉGENDAIRE, jauge Faveur.
 * Tir INFAILLIBLE à PORTÉE = toute la carte (le point visé n'est PAS clampé — appelé AVANT le clamp de fireZoneAbility) :
 * on résout la CRÉATURE ennemie VIVANTE la plus proche du point désigné (x,y) — jamais un bâtiment/Sanctuaire — puis :
 *   - cible mortelle / mythique → MORT instantanée (handleDeath, prime de kill normale au camp d'Atalante) ;
 *   - cible légendaire         → DÉGÂT MASSIF mais NON LÉTAL, pas de kill (décision A, docs/14 §9.2) : chunk
 *     u.dmg × CFG.chasseresse.traitDmgMult (× table de types), CLAMPÉ pour laisser la cible à ≥1 PV → un seul
 *     Légendaire ne peut JAMAIS être supprimé d'un tir (protège la règle « 1 seul Légendaire »). « à équilibrer ».
 * DÉTERMINISTE : sélection par distance² puis id (AUCUN world.rng) ; le chunk légendaire est appliqué EN DIRECT
 * (pas via damage() → ni esquive, ni handleDeath, ni floater aléatoire) — « qui jamais ne manque son
 * trait ». Ne crédite pas la Faveur du tireur (dépensée). Aucune notion de « vision » : le dézoom/visée reste à ui-ux.
 *
 * SÉQUENCE DE TIR (combat-sync, docs/10 & 14 §9.2) — le Trait n'est PLUS un kill INSTANTANÉ au cast :
 *   1) fireTraitShot (au cast) : RÉSOUT la cible (best) — déterministe, FIGÉE ici — met Atalante en VERROU d'anim
 *      (u.traitLock = cap.duration, geste de tir à l'arc), et DIFFÈRE la flèche dans world.pendingTraits.
 *   2) pendingTraits atteint releaseFrac × duration → spawnTraitArrow : une flèche SUBLIMÉE (projKind 'trait-arrow')
 *      part de l'arc (launchBone main gauche, échantillonné au monde côté renderer) et VOLE (homing) vers la cible figée.
 *   3) la flèche ARRIVE → applyTraitHit applique le kill / dégât massif SUR LA CIBLE FIGÉE (marqueur pr.trait). Cible
 *      morte avant l'arrivée → fizzle propre. L'effet garde le MÊME flux d'aléa qu'avant (aucun world.rng) : juste DIFFÉRÉ. */
function fireTraitShot(world, u, cap, x, y) {
  let best = null, bestD = Infinity;
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || !e.creatureId || e.side === u.side || !seenBy(world, u.side, e)) continue;   // créatures ENNEMIES vivantes, hors du brouillard
    const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
    if (d < bestD || (d === bestD && best && e.id < best.id)) { bestD = d; best = e; }   // plus proche, tie-break id (déterministe)
  }
  if (!best) return { ok: false, why: 'Aucun ennemi visible' };   // tir refusé : castAbility garde la jauge
  // VERROU D'ANIM : Atalante joue le clip 'Attack' (tir à l'arc) figé le temps du geste (≠ Catapulter : PAS de root-motion
  //   → la sim ne déplace ni ne recale u.x/u.y). La flèche est décochée à releaseFrac × duration (pendingTraits).
  const { duration, delay } = castTiming(cap);
  const mult = (typeof CFG !== 'undefined' && CFG.chasseresse) ? CFG.chasseresse.traitDmgMult : 1;
  const rec = { src: u, srcId: u.id, side: u.side, target: best, attack: cap.attack || u.attack, mult: mult,
    projKind: cap.projKind || 'trait-arrow', t: delay, done: false };
  if (duration > 0) { u.traitLock = duration; u.anim = 'trait'; }
  fxRing(u.x, u.y - 6, '#ffe49a', 14);   // éclat de tension à l'arc (au tireur)
  if (delay > 0) world.pendingTraits.push(rec);
  else spawnTraitArrow(world, rec);   // pas de verrou (duration nulle) → décoche immédiate
}
/* Décoche la flèche SUBLIMÉE du Trait (projKind 'trait-arrow') vers la cible figée. Tireur mort → rien à lancer ; cible
 * déjà morte à la décoche → fizzle propre (pas de projectile). Le projectile porte le marqueur pr.trait → l'effet
 * (applyTraitHit) tombe à l'ARRIVÉE (pas ici). Homing : la sim suit la cible vivante (pr.target). Vitesse pleine carte
 * (CFG.chasseresse.traitProjSpeed) via projFlight → temps de vol borné, déterministe. Origine sim approx. (le renderer
 * affine à l'arc = launchBone main gauche). */
function spawnTraitArrow(world, t) {
  const u = t.src, target = t.target;
  if (u.dead) return;   // tireur mort → pas de décoche
  if (!target || target.dead || target.hp <= 0) { fxRing(u.x, u.y - 6, '#ffe49a', 10); return; }   // cible morte à la décoche → fizzle
  const fx = (typeof CFG !== 'undefined' && CFG.chasseresse) ? CFG.chasseresse.traitFx : null;
  const speed = (typeof CFG !== 'undefined' && CFG.chasseresse && CFG.chasseresse.traitProjSpeed) || 400;
  const x0 = u.x + (u.side === 'left' ? 4 : -4), y0 = u.y - 8;   // origine sim approx. (renderer affine à l'arc)
  const tx = target.x, ty = target.y - 6;
  const f = projFlight(x0, y0, tx, ty, speed);
  world.projectiles.push({
    id: _uid++, srcId: u.id, src: u, side: t.side,
    x: x0, y: y0, x0: x0, y0: y0, tx: tx, ty: ty, target: target,
    dmg: 0, attack: t.attack, speed: f.speed, life: f.life, c: (fx && fx.trail) || '#ffe49a',
    kind: t.projKind || 'trait-arrow', dx: 0, dy: 0, done: false,
    trait: { attack: t.attack, mult: t.mult },   // MARQUEUR : effet INFAILLIBLE appliqué à l'arrivée (applyTraitHit), pas un dégât normal
  });
  sfxCombat('unitShot', u, 'trait-arrow');   // décoche = instant du lâcher (releaseFrac)
}
/* Applique l'effet INFAILLIBLE du Trait à l'IMPACT de la flèche (mono-cible, sur la cible FIGÉE au cast). Cible
 * disparue/morte en vol → fizzle propre (aucun effet). L'effet, DIFFÉRÉ :
 *   - cible mortelle/mythique → MORT (handleDeath, prime de kill au camp d'Atalante) ;
 *   - cible légendaire → DÉGÂT MASSIF NON LÉTAL (chunk clampé à hp−1) appliqué EN DIRECT (déterministe, hors damage()).
 * AUCUN world.rng (comme avant) : le différé ne change que l'INSTANT, pas le flux d'aléa. `u` = source (crédit de kill). */
function applyTraitHit(world, u, best, info) {
  if (!best || best.dead || best.hp <= 0) return;   // cible morte avant l'arrivée → fizzle propre
  if (boonHolds(world, best, (info && info.attack) || 'perce')) return;   // Brahma's boon
  fxRing(best.x, best.y - 6, '#fff6d8', 22);
  if (best.rank === 'legendaire') {
    const mult = (info && info.mult != null) ? info.mult : 1;
    const atk = (info && info.attack) || (u && u.attack) || 'perce';
    const dmgBase = (u && ((u.furyBase && u.furyBase.dmg) || u.dmg)) || 1;
    let dealt = Math.max(1, Math.round(dmgBase * mult * typeMult(atk, best.armor)));
    dealt = Math.min(dealt, best.hp - 1);   // PAS DE KILL : la cible légendaire survit toujours (au moins 1 PV)
    if (dealt > 0) {
      if (best.faveurOnTaken != null) best.faveur = Math.min(best.faveurMax, best.faveur + dealt * best.faveurOnTaken);
      // Contre un Champion FORMÉ, le dégât massif du Trait DRAINE le pool (docs/14 §9.1) au lieu d'être perdu sur un hp
      //   gelé : applyHpLoss route (pool si formé, sinon hp). Clampé à hp−1 → jamais létal (pool non effondré non plus).
      applyHpLoss(world, best, dealt); best.flash = 0.12;
      fxFloat(best.x, best.y - 20, '-' + dealt, '#fff6d8');   // pas de world.rng ici (offset fixe) → déterministe
    }
    fxHit(best.x, best.y - 6, '#fff6d8');
  } else {
    // PV MIS EN COMMUN (docs/14 §9.1) : contre un membre d'un peloton FORMÉ, le Trait ne tue PAS net le membre seul →
    //   dégât de pool (maxHp de la cible). Choix design commenté dans platoonInstantKill.
    if (platoonInstantKill(world, best)) { fxRing(best.x, best.y - 6, '#fff6d8', 18); if (best.dead && u && u.skills) skillKill(world, u, best); return; }
    fxFloat(best.x, best.y - 20, tr('Abattu'), '#fff6d8');   // i18n : à wrapper/traduire (agent i18n)
    fxBurst(best.x, best.y - 6, '#fff6d8', 14, 60);
    best.hp = 0; handleDeath(world, best);   // MORT (le trait qui ne manque jamais), `u` = source → prime de kill
    if (u && u.skills) skillKill(world, u, best);   // docs/24
  }
}
/* CHARGE D'ARÈS (Phalange Champion, docs/14 §9.1) — capacité ACTIVABLE légendaire, jauge Faveur. Le Champion FONCE en
 * LIGNE vers le point visé (direction figée, distance clampée à cap.portee). Ce N'EST PLUS un effet INSTANTANÉ :
 * au cast on ARME un état de charge (verrou u.chargeLock, à la manière de throwLock/castLock) ; puis à CHAQUE PAS,
 * updateCharge() glisse le Champion le long du couloir à VITESSE CONSTANTE (dist/dur) et PIÉTINE chaque créature
 * ennemie AU MOMENT où il la dépasse (une seule fois, mémorisée dans u.chargeHit). Le long du couloir de charge
 * (segment [départ,arrivée] × demi-largeur CFG.phalange.charge.width), un ennemi franchi est :
 *   - PIÉTINÉ : dégâts Percée (u.dmg × dmgMult, via damage() → table de types, crédit Faveur) ;
 *   - REPOUSSÉ le long de l'axe de charge (knockback = déplacement, clampé au couloir/hors sanctuaire) ;
 *   - ÉTOURDI brièvement (statut 'fixed' rooted+disarmed, socle §9.7, durée stunDur).
 * DÉTERMINISTE : la géométrie du dash (position, couloir, knockback, stun) ne consomme AUCUN world.rng ; seul le
 * piétinement partage damage() (1 world.rng par ennemi traversé, comme toute attaque) → CHAQUE ennemi exactement UNE
 * fois, reproductible à graine égale. Ne crédite pas la Faveur du lanceur (dépensée par consumeGauge dans castAbility). */
function applyChargeAres(world, u, cap, x, y) {
  const P = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.charge : null; if (!P) return;
  const portee = abilityRange(u, cap);
  const dir = aimDir(u, x, y);                                           // direction unitaire de charge (figée)
  const dist = Math.min(dir.d, portee);                                      // longueur de charge (clampée à la portée)
  // ARME l'état de charge : le dash effectif se déroule dans updateCharge (glissement + piétinement au passage).
  u.chargeLock = (P.dur > 0) ? P.dur : 1e-6; u.chargeDur = u.chargeLock;
  u.chargeUx = dir.x; u.chargeUy = dir.y;                                      // direction unitaire FIGÉE
  u.chargeSx = u.x; u.chargeSy = u.y;                                    // origine du couloir de piétinement
  u.chargeDist = dist; u.chargeProg = 0;                                 // longueur clampée + avance courante (0 → dist)
  u.chargeDmg = Math.max(1, Math.round(u.dmg * P.dmgMult));              // dégâts de piétinement figés au cast
  u.chargeAttack = cap.attack || 'perce';
  u.chargeHit = new Set();                                               // ids des ennemis DÉJÀ piétinés (chacun une fois)
  if (u.skills) { u.stillT = 0; if (skill(u, 'cry')) skillFx(world, 'cry', u, 0.7); }   // docs/24
  u.anim = 'walk';                                                       // le renderer joue le clip de course (pas idle) → pas de glissement
  fxBurst(u.x, u.y - 6, '#ffcaa0', 14, 60); addShake(5);                 // burst/shake de départ
}

/* MISE À JOUR DU DASH DE CHARGE (docs/14 §9.1, combat-sync) — appelée PAR PAS depuis la boucle d'unités tant que
 * u.chargeLock > 0. Fait GLISSER le Champion le long de l'axe figé à vitesse constante (dist/dur), clampé au couloir
 * (lane) et hors sanctuaire adverse (CATAPULT_X_MIN/MAX), et PIÉTINE chaque ennemi que le Champion vient de dépasser
 * (projection le long de l'axe ≤ avance courante), dans le couloir, PAS ENCORE touché → dégâts + knockback + stun, une
 * seule fois. À l'échéance (dur écoulée OU arrivée atteinte) : clamp final + libère l'état de charge → l'unité engage
 * normalement au pas suivant. Pure géométrie (aucun world.rng) ; le piétinement partage damage() comme au cast. */
function updateCharge(world, u, dt) {
  const P = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.charge : null;
  if (!P) { u.chargeLock = 0; u.chargeHit = null; return; }
  const ux = u.chargeUx, uy = u.chargeUy, sx = u.chargeSx, sy = u.chargeSy, dist = u.chargeDist;
  const nx = -uy, ny = ux;                                              // normale au couloir
  const lh = CFG.separation.laneHalf;
  const speed = (u.chargeDur > 0) ? dist / u.chargeDur : dist;         // vitesse de glissement constante (u-sim/s)
  const prog = Math.min(dist, u.chargeProg + speed * dt);             // avance courante (clampée à l'arrivée)
  u.chargeProg = prog;
  // Position du Champion le long de l'axe (clampée au couloir / hors sanctuaire adverse).
  u.x = clamp(sx + ux * prog, CATAPULT_X_MIN, CATAPULT_X_MAX);
  u.y = clamp(sy + uy * prog, LANE_Y - lh, LANE_Y + lh);
  // Piétinement PROGRESSIF : chaque ennemi que le Champion vient de dépasser (along ≤ prog), dans le couloir, une fois.
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || e.side === u.side || !e.creatureId) continue;   // créatures ennemies vivantes uniquement
    if (u.chargeHit.has(e.id)) continue;                               // déjà piétiné → jamais deux fois
    const ex = e.x - sx, ey = e.y - sy;
    const along = ex * ux + ey * uy;                                    // projection le long de l'axe de charge
    if (along < 0 || along > dist || along > prog) continue;            // derrière le départ, au-delà de l'arrivée, ou pas encore dépassé
    if (Math.abs(ex * nx + ey * ny) > P.width) continue;               // hors du couloir de charge
    u.chargeHit.add(e.id);                                              // marque AVANT damage (chacun exactement une fois)
    damage(world, e, u.chargeDmg, u.chargeAttack, u);                  // PIÉTINE (Percée) — `u` = source (crédit Faveur, table de types)
    if (e.dead || e.hp <= 0) continue;                                  // tué par le piétinement → ni repousse ni étourdissement
    e.x = clamp(e.x + ux * P.knockback, CATAPULT_X_MIN, CATAPULT_X_MAX);   // REPOUSSE le long de l'axe (hors sanctuaire adverse)
    e.y = clamp(e.y + uy * P.knockback, LANE_Y - lh, LANE_Y + lh);        // reste dans le couloir
    applyStatus(e, { tag: 'charge:' + u.id, kind: 'etourdi', rooted: true, disarmed: true, mode: 'fixed', dur: P.stunDur, source: u });   // ÉTOURDIT (socle §9.7)
  }
  u.chargeLock = Math.max(0, u.chargeLock - dt);
  if (u.chargeLock <= 0 || prog >= dist) {   // dur écoulée OU arrivée atteinte → fin du dash, on libère l'état
    u.x = clamp(sx + ux * dist, CATAPULT_X_MIN, CATAPULT_X_MAX);        // clamp final exact
    u.y = clamp(sy + uy * dist, LANE_Y - lh, LANE_Y + lh);
    u.chargeLock = 0; u.chargeDur = 0; u.chargeHit = null; u.chargeProg = 0;
    u.anim = 'walk';                                                    // sortie du dash → la logique normale reprend au pas suivant
  }
}

/* ============ DÉFENSE ULTIME — ESCOUADE + BASCULE (docs/14 §9.1) ============
 * Quand un bâtiment produit un Champion d'Arès (oly_hoplite légendaire), il sort AUSSI `squadCount` Myrmidons
 * (mythiques) liés en ESCOUADE (escorte gratuite, one-shot), disposés en CARRÉ TROUÉ (grille 3×3 sans le centre :
 * le trou = la place du Champion). Liens : l'escorte porte `u.squadLeader` (id du chef) + `u.squadLeaderRef` (ref) ;
 * le chef porte `u.squad` (refs des escortes) + `u.squareOn` (bascule). Hors bascule le Champion se tient EN AVANT
 * du carré ; la bascule (u.squareOn) le ramène au trou central, resserre le carré et confère au peloton une réduction
 * de dégât par rang de l'attaquant + un ralenti. DÉTERMINISTE : offsets fixes (SQUAD_SLOTS), aucun world.rng. */

/* Offsets du CARRÉ TROUÉ (grille 3×3 sans le centre), en (forward, lateral) : forward = vers l'ennemi (× rowGap × fx),
 * lateral = largeur de route (× colGap). 8 créneaux ; le trou (0,0) est la place du Champion quand la bascule est ON. */
const SQUAD_SLOTS = [
  { f: 1, l: -1 }, { f: 1, l: 0 }, { f: 1, l: 1 },      // rang avant (vers l'ennemi)
  { f: 0, l: -1 },                 { f: 0, l: 1 },      // rang médian (trou central = Champion)
  { f: -1, l: -1 }, { f: -1, l: 0 }, { f: -1, l: 1 },   // rang arrière (vers le Sanctuaire allié)
];

/* Sort l'ESCOUADE d'un Champion fraîchement produit : `squadCount` Myrmidons (rang mythique de sa lignée) pré-rangés
 * en carré troué autour du chef, liés par u.squadLeader / u.squadLeaderRef. Réutilise spawnUnit + un offset DÉTERMINISTE
 * (aucun world.rng propre — comme le muster). Respecte unitCap : s'arrête dès qu'il est plein (spawn ce qui rentre,
 * troncature loguée). Appelé UNE fois par Champion depuis spawnUnit (seul chemin de spawn). */
function spawnSquad(world, chief, cap) {
  const C = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.defenseUltime : null;
  if (!C) return;
  chief.squad = []; chief.squareOn = false;
  const fx = chief.side === 'left' ? 1 : -1, lh = CFG.separation.laneHalf;
  // L'escouade APPARAÎT DERRIÈRE le chef (côté sanctuaire allié) : ancrage = centre du carré EN RETRAIT de `leadGap`,
  //   EXACTEMENT la position OFF que updateSquad recalculera au frame suivant (même cx/cy, même clamp Y) → aucune
  //   téléportation entre l'apparition et le 1er updateSquad. Le chef reste EN AVANT (il occupera le trou central en ON).
  const cx = chief.x - (C.leadGap || 0) * fx, cy = chief.y;
  // Pseudo-demeure éphémère consommée par spawnUnit (side + creatureId + rang mythique + origine + statUp du chef).
  const spawner = { side: chief.side, seat: chief.seat, creatureId: chief.creatureId, rankNum: (cap && cap.escortRank) || C.escortRank, x: chief.x, statUp: chief.statUp || null };
  const n = Math.min((cap && cap.squadCount) || C.squadCount || 0, SQUAD_SLOTS.length);   // la capacité prime (Sparte : 3 Myrmidons)
  for (let i = 0; i < n; i++) {
    const s = SQUAD_SLOTS[i];
    const tx = cx + s.f * (C.rowGap || 0) * fx;                                  // cible = position OFF de updateSquad
    const ty = clamp(cy + s.l * (C.colGap || 0), LANE_Y - lh, LANE_Y + lh);
    const off = { dx: tx - chief.x, dy: ty - LANE_Y };                           // spawnUnit : px = chief.x + dx, py = LANE_Y + dy
    if (!spawnUnit(world, spawner, off)) break;   // unitCap plein → tronque l'escouade (spawn ce qui rentre)
    const m = world.units[world.units.length - 1];
    m.squadLeader = chief.id; m.squadLeaderRef = chief;
    if (m.charismeMax) { m.squadCalled = true; m.charisme = m.charismeMax = m.charismeRegen = 0; m.capacites = m.capacites.filter(c => c.behavior !== 'rally'); }   // une escorte n'appelle pas sa propre escorte
    m.squadSlot = s;   // POSTE de l'escorte (offset {f,l} du carré) : figé à l'appel → azimut de secteur stable (ciblage Défense ultime)
    chief.squad.push(m);
  }
  if (chief.skills && skill(chief, 'teeth')) for (const m of chief.squad) skillFx(world, 'teeth', m, 0.8);
  if (chief.squad.length < n && typeof console !== 'undefined')
    console.log('Escouade du Champion tronquée par unitCap (' + chief.squad.length + '/' + n + ')');
}

/* L'APPEL AUX ARMES (capacité 'auto' one-shot, behavior 'rally' — docs/14 §9.1). Le Champion d'Arès, arrivé SEUL,
 * LÈVE SA LANCE dès que son Charisme est plein : VERROU d'anim 'rally' (= duration) puis, à releaseFrac × duration,
 * son escouade APPARAÎT DERRIÈRE lui (spawnSquad DIFFÉRÉ via world.pendingRallies — comme Catapulter/Rayon, PAS de
 * setTimeout → déterministe). ONE-SHOT (décision joueur) : la jauge Charisme est retirée (charismeMax=0 → disparaît
 * du HUD) et la capacité 'appel' effacée → l'appel ne se relance JAMAIS (les Myrmidons tombés ne sont pas remplacés).
 * Ne dépend d'AUCUN ennemi (cible 'self'). Aucun world.rng. NE consomme pas via consumeGauge (la jauge est retirée ici). */
function fireRally(world, u, cap) {
  const { duration, delay } = castTiming(cap);
  if (duration > 0) { u.rallyLock = duration; u.anim = 'rally'; }   // verrou d'anim (lance levée) — figé pendant l'appel
  if (delay > 0) world.pendingRallies.push({ chief: u, chiefId: u.id, cap: cap, t: delay });
  else spawnSquad(world, u, cap);   // pas de verrou → escouade immédiate
  // ONE-SHOT : retire définitivement la jauge Charisme + la capacité 'appel'. abilityReady tombe à false (jauge 0/0) et
  //   la jauge disparaît du HUD (creatureGauges saute charismeMax=0) ; u.squadCalled bloque toute ré-init (recomputeLiveUnits).
  //   La réaffectation de u.capacites (nouvelle liste) N'AFFECTE PAS le for-of en cours dans updateAutoAbilities (itérateur figé).
  u.squadCalled = true;
  u.charisme = 0; u.charismeMax = 0; u.charismeRegen = 0;
  u.capacites = u.capacites.filter(c => c.id !== cap.id);
}

/* Réplace chaque pas les escortes vivantes en CARRÉ TROUÉ relatif au Champion (placement DÉTERMINISTE, aucun world.rng).
 * OFF : centre du carré en retrait de `leadGap`, le Champion EN AVANT. ON : centre = Champion (il occupe le trou),
 * espacement resserré (tightMul). Y borné ±laneHalf. Appelé APRÈS la séparation (dernier mot sur la position). */
function updateSquad(world, u) {
  const C = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.defenseUltime : null;
  if (!C || !u.squad || !u.squad.length) return;
  const fx = u.side === 'left' ? 1 : -1, lh = CFG.separation.laneHalf;
  const formed = !!u.squareOn, k = formed ? (C.tightMul || 1) : 1;
  const rGap = (C.rowGap || 0) * k, cGap = (C.colGap || 0) * k;
  const cx = formed ? u.x : u.x - (C.leadGap || 0) * fx;   // ON : chef au trou central ; OFF : chef en avant du centre
  const cy = u.y;
  for (let i = 0; i < u.squad.length; i++) {
    const m = u.squad[i]; if (!m || m.dead) continue;
    const s = SQUAD_SLOTS[i];
    m.x = cx + s.f * rGap * fx;
    m.y = clamp(cy + s.l * cGap, LANE_Y - lh, LANE_Y + lh);
  }
}

/* BASCULE de la Défense ultime (docs/14 §9.1) : posture GRATUITE on/off. ON → le Champion rejoint le trou central,
 * le carré se resserre, le peloton gagne DR + ralenti ; OFF → le carré se défait (le Champion repart en avant). */
function toggleSquare(world, u) {
  u.squareOn = !u.squareOn;
  // PV MIS EN COMMUN (docs/14 §9.1) : ON ouvre le pool (Σ hp / Σ maxHp des membres vivants) ; OFF le redistribue
  //   proportionnellement (uniforme) puis l'efface — chaque membre repart avec une blessure identique.
  if (u.squareOn) openPool(u);
  else { redistributePool(u); u.poolClosed = u.pool; u.pool = null; u.poolMax = null; }   // mémorise le pool à la FERMETURE (anti yo-yo, docs/14 §9.1)
  if (u.squareOn && u.skills) skillSquare(world, u);
  fxBurst(u.x, u.y - 6, u.squareOn ? '#bcd8ff' : '#8899aa', 12, 55); addShake(2);
}

/* Chef du peloton FORMÉ auquel `u` appartient (le Champion qui porte le pool), sinon null. Renvoie le Champion
 * lui-même s'il a squareOn ; pour une escorte, son leader VIVANT si celui-ci a squareOn. Source unique de vérité pour
 * « ce membre est-il verrouillé dans un carré formé ? » — consommée par la DR, les PV mis en commun et le regard. */
function platoonLeader(u) {
  if (u.squad) return u.squareOn ? u : null;           // le Champion lui-même
  const L = u.squadLeaderRef;
  return (L && !L.dead && L.squareOn) ? L : null;      // une escorte
}

/* Le peloton d'une unité est-il FORMÉ (carré resserré actif) ? Sert à la réduction de dégât (damage()). */
function platoonFormed(u) { return platoonLeader(u) != null; }

/* ============ PV MIS EN COMMUN (docs/14 §9.1) : le peloton FORMÉ = UNE SEULE créature ============
 * Quand le carré est formé (u.squareOn du Champion), le Champion + ses escortes VIVANTES partagent UN pool de PV unique
 * (chief.pool / chief.poolMax ; null hors bascule). Aucun membre ne meurt seul : tous les dégâts encaissés (après TOUTES
 * les réductions) sont retranchés du pool, les hp individuels sont GELÉS ; à 0 le peloton s'effondre entièrement. À la
 * bascule OFF (ou à une rupture qui contournerait le pool), on redistribue proportionnellement puis on efface le pool.
 * DÉTERMINISTE : sommes/round, itération sur chief.squad (ordre de spawn stable), aucun world.rng. */

/* Ouvre le pool à la bascule ON : poolMax = Σ maxHp des membres vivants (Champion inclus), pool = Σ hp des mêmes.
 * ANTI YO-YO (docs/14 §9.1) : le plancher max(1,…) de redistributePool + la ré-ouverture libre regonfleraient le pool
 * à bas régime (soin gratuit par spam de bascule). On BORNE donc le pool ré-ouvert au pool MÉMORISÉ à la dernière
 * fermeture (chief.poolClosed) : pool = min(Σ hp vivants, poolClosed). Le min reste correct quand des membres meurent
 * entre deux bascules (Σ hp baisse → c'est lui qui l'emporte) et rend le cycle OFF/ON strictement non lucratif. */
function openPool(chief) {
  let pool = 0, poolMax = 0;
  if (!chief.dead) { pool += chief.hp; poolMax += chief.maxHp; }
  if (chief.squad) for (const m of chief.squad) if (m && !m.dead) { pool += m.hp; poolMax += m.maxHp; }
  const jar = chief.skills && skill(chief, 'jar'); if (jar) { pool = Math.round(pool * (1 + jar.hp)); poolMax = Math.round(poolMax * (1 + jar.hp)); }   // docs/24
  if (chief.poolClosed != null) pool = Math.min(pool, chief.poolClosed);
  chief.pool = pool; chief.poolMax = poolMax;
}

/* Redistribution proportionnelle et UNIFORME (le peloton est « une créature » : on ne garde pas l'historique de blessure
 * par membre) : chaque membre vivant reprend hp = max(1, round(maxHp × pool/poolMax)). N'efface PAS le pool (l'appelant
 * le fait). Le Champion est inclus s'il est encore vivant (bascule OFF) ; exclu s'il vient de mourir (rupture). */
function redistributePool(chief) {
  const pm = chief.poolMax, p = chief.pool;
  if (pm == null || p == null || pm <= 0) return;
  const ratio = Math.max(0, p) / pm;
  if (!chief.dead) chief.hp = Math.max(1, Math.round(chief.maxHp * ratio));
  if (chief.squad) for (const m of chief.squad) if (m && !m.dead) m.hp = Math.max(1, Math.round(m.maxHp * ratio));
}

/* EFFONDREMENT : le pool est tombé à 0 → tous les membres vivants (Champion inclus) meurent par le CHEMIN DE MORT normal
 * (handleDeath : world.units, Faveur, prime de kill, libération des escortes à la mort du chef). On ferme le pool AVANT
 * les morts (évite toute ré-entrée pool dans damage()/handleDeath). Escortes d'abord (lien squad encore présent), chef
 * ensuite (sa mort efface squad + squareOn et libère toute escorte restante — ici aucune, elles sont déjà mortes). */
function collapsePlatoon(world, chief) {
  const members = [];
  if (chief.squad) for (const m of chief.squad) if (m && !m.dead) members.push(m);
  chief.pool = null; chief.poolMax = null;
  for (const m of members) { m.hp = 0; handleDeath(world, m); }
  if (chief.dead) return;
  chief.hp = 0;
  if (chief.skills && skillStands(world, chief)) { chief.squad = null; chief.squareOn = false; chief.poolClosed = null; }   // alone, all his men are dead
  else handleDeath(world, chief);
}

/* Mort INSTANTANÉE convertie en dégât de POOL (docs/14 §9.1). Contre un membre d'un peloton FORMÉ, une source de mort
 * NETTE (Trait d'Atalante « qui ne manque jamais », bris de statue pétrifiée…) ne tue PAS le membre seul : le peloton
 * n'a de PV qu'en COMMUN → on retranche son maxHp du pool (choix design : la mort instantanée reste redoutable — elle
 * ampute une part entière du pool — mais ne contourne pas la mutualisation). Effondrement si le pool tombe à 0. Renvoie
 * true si absorbée (l'appelant s'arrête), false sinon (mort normale hors carré). */
function platoonInstantKill(world, member) {
  const L = platoonLeader(member);
  if (!L || L.pool == null) return false;
  member.flash = 0.12;
  L.pool -= member.maxHp;
  if (L.pool <= 0) collapsePlatoon(world, L);
  return true;
}

/* PV du peloton FORMÉ auquel `u` appartient, pour LES DEUX renderers (la barre unique). { hp, maxHp } si formé + pool
 * ouvert, sinon null. hp planché à 0 (jamais négatif à l'affichage). */
function platoonPool(u) {
  const L = platoonLeader(u);
  if (!L || L.pool == null || L.poolMax == null) return null;
  return { hp: Math.max(0, L.pool), maxHp: L.poolMax };
}

/* POINT DE PASSAGE UNIQUE de toute perte de PV par DÉGÂT (docs/14 §9.1). Route le dégât DÉJÀ CALCULÉ (`dealt`, après
 * TOUTES les réductions) vers le POOL COMMUN du peloton FORMÉ (hp individuels GELÉS → effondrement quand le pool tombe
 * à 0) OU vers le hp individuel de la cible (mort normale à 0). Les TROIS chemins qui retirent des PV par dégât
 * convergent ICI — damage() (coup/AoE), applyTraitHit (dégât massif du Trait contre un légendaire), applyDotDamage
 * (venin/DoT) — pour qu'AUCUN ne puisse contourner la mutualisation. Distinct de platoonInstantKill (qui convertit une
 * MORT NETTE en amputation du pool du maxHp). PUR routage + mort : AUCUN world.rng. */
function applyHpLoss(world, target, dealt) {
  if (target.eternal) return;                    // js/workshop.js : encaisse sans perdre de vie
  if (dealt > 0 && (target.kind === 'sanctuaire' || target.type === 'recruit' || target.type === 'tower')) target.struck = clockOf(world);   // a building under attack: no repair for a while (docs/04)
  const L = platoonLeader(target);
  if (L && L.pool != null) {                     // membre d'un peloton FORMÉ → tout le dégât draine le POOL (hp gelé)
    L.pool -= dealt;
    if (L.pool <= 0) collapsePlatoon(world, L);
  } else {                                        // hors carré → hp individuel + mort normale à 0
    if (target.kind === 'sanctuaire' && fragmentAtSanctuary(world, target, dealt)) return;
    target.hp -= dealt;
    if (target.hp <= 0 && !(target.skills && skillStands(world, target))) handleDeath(world, target);
  }
}

/* PROBABILITÉ DE PARADE du peloton FORMÉ selon le RANG DE L'ATTAQUANT (docs/14 §9.1) : mortel → blockMortal, mythique →
 * blockMythic, légendaire → 0. Un attaquant SANS creatureId (pouvoir divin, tour, tsunami, AoE sans source-créature)
 * → 0 : jamais paré, l'AoE punit le regroupement (contre-jeu). PURE (aucun world.rng ici — le TIRAGE est fait par
 * damage(), qui seul décide si l'attaque est annulée). Renvoie 0..1. */
function squadBlockChance(attacker) {
  const C = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.defenseUltime : null;
  if (!C || !attacker || !attacker.creatureId) return 0;   // pas de source-créature → jamais paré
  if (attacker.rank === 'mortel') return C.blockMortal || 0;
  if (attacker.rank === 'mythique') return C.blockMythic || 0;
  return 0;   // légendaire (ou autre) → jamais paré
}

/* VENIN de MORSURE (Hydre de Lerne, docs/14 §9.4) : le DoT léger que porte la morsure de BASE de l'Hydre (u.constrict.venom).
 * Appliqué au CONTACT (pas au windup) et SEULEMENT si le coup a porté — une morsure PARÉE par la Défense ultime (docs/14 §9.1)
 * n'empoisonne pas (« l'attaque n'a pas eu lieu »). No-op sûr sur cible morte/absente. Distinct du venin de CONSTRICTION. */
function biteVenom(world, src, tgt) {
  if (!src || !src.constrict || !src.constrict.venom || !tgt || tgt.dead) return;
  applyStatus(tgt, { tag: 'venom:' + src.id, kind: 'venin', dot: CFG.lerne.venom.dps, mode: 'fixed', dur: CFG.lerne.venom.dur, source: src });
}

/* Abilities that aim by themselves, without the range and the scatter of a zone: (world, unit, cap, x, y) → nothing, or the refusal { ok: false, why }. */
const AIMED_CASTS = {
  petrify: fireGazeAbility,          // REGARD PÉTRIFIANT (Méduse, docs/14 §9.6) : geste + pétrification différée (world.pendingGazes)
  trait: fireTraitShot,              // TRAIT D'ATALANTE (docs/14 §9.2) : tir INFAILLIBLE pleine carte, geste + flèche différée
  charge: applyChargeAres,           // CHARGE D'ARÈS (Phalange, docs/14 §9.1) : lunge en ligne (piétine/repousse/étourdit)
  'defense-ultime': toggleSquare,    // DÉFENSE ULTIME (Phalange, docs/14 §9.1) : BASCULE du carré (u.squareOn), (x,y) ignoré
};
/* 'auto' abilities on the unit itself: (world, unit) → true if it really started. */
const SELF_CASTS = { fury: startFury, wall: raiseWall, aegis: raiseAegis };

/* Tir d'une capacité de ZONE depuis une unité vers un point visé (x,y) — cœur partagé activable + auto-cast.
 * Clampe (x,y) au disque de portée, calcule l'impact dispersé (tirage uniforme disque via world.rng, docs/14 §4)
 * et planifie la frappe selon `cap.behavior`. NE consomme PAS la jauge (les appelants le font). Renvoie le refus { ok: false, why }, sinon rien. */
function fireZoneAbility(world, u, cap, x, y) {
  const aimed = AIMED_CASTS[cap.behavior];
  if (aimed) return aimed(world, u, cap, x, y);
  const portee = abilityRange(u, cap);
  // 1) point visé clampé au disque de portée autour de l'unité
  let dx = x - u.x, dy = y - u.y, d = SimMath.hypot(dx, dy);
  if (d > portee && d > 0) { const k = portee / d; dx *= k; dy *= k; }
  const ax = u.x + dx, ay = u.y + dy;
  // 2) dispersion : décalage aléatoire uniforme dans le disque de rayon scatterR (déterministe, world.rng)
  const scatterR = abilityScatterRadius(u, cap, ax, ay);
  let ix = ax, iy = ay;
  if (scatterR > 0) {
    const r = scatterR * Math.sqrt(world.rng()), th = world.rng() * Math.PI * 2;
    ix = ax + SimMath.cos(th) * r; iy = ay + SimMath.sin(th) * r * AOE_YSCALE;   // Y aplati → cercle au sol
  }
  // 3) dispatch par behavior
  const dmg = Math.max(1, Math.round(u.dmg * (cap.dmgMult || 1)));
  const attack = cap.attack || u.attack;
  if (cap.behavior === 'catapult') {
    // CATAPULTER (combat-sync, docs/10 & 14) : le tir n'est plus INSTANTANÉ. Le Cyclope joue le clip 'Throw'
    // (geste de jet à grande amplitude) et :
    //   1) LÂCHE le rocher à releaseFrac × duration (pas au cast) — le rocher est DIFFÉRÉ (world.pendingCatapults),
    //      mais sa cible/dispersion (ix,iy) est FIGÉE ICI, au cast (déterminisme : pas de re-tirage au release).
    //   2) AVANCE physiquement vers l'avant pendant l'armé (profil front-loadé) — piloté ci-dessous par la SIM
    //      (l'anim est in-place côté GLB → pas de double déplacement).
    // À l'échéance du délai, un rocher VISUEL (projKind 'rock', aoe) naît de la MAIN (launchBone, échantillonné par
    // le renderer comme le rocher d'attaque) et s'abat sur (ix,iy) ; l'impact AoE tombe à l'arrivée (applyAbilityStrike).
    const { duration, delay } = castTiming(cap);
    // ÉTAT D'ANIMATION : verrou le temps du clip → la sim joue 'throw' (one-shot côté render3d) et GÈLE l'unité.
    //   L'avance est désormais ANIM-DRIVEN (le clip 'Throw' porte son root-motion) : la sim ne déplace plus
    //   u.x/u.y pendant le geste, et RECALE la position à la fin du verrou (applyCatapultLunge) selon la visée.
    if (duration > 0) {
      u.throwLock = duration; u.throwDur = duration;
      u.throwLunge = cap.lunge || null;   // forme du déplacement net du root (PAR RANG, data.js) : {forward, lateral, scale}
      u.anim = 'throw';
      u.throwTx = ax; u.throwTy = ay;   // POINT VISÉ (clampé, avant dispersion) → renderer oriente + sim recale via ce yaw
    }
    // Rocher DIFFÉRÉ : impact (ix,iy) figé au cast ; spawn à `delay`. Si délai nul (anim absente), spawn immédiat.
    const rock = { src: u, srcId: u.id, side: u.side, ix: ix, iy: iy, dmg: dmg, attack: attack,
      color: u.projColor || '#c8b890', aoeRadius: cap.aoeRadius || 0, t: delay, done: false };
    if (delay > 0) world.pendingCatapults.push(rock);
    else spawnCatapultRock(world, rock);
  } else {
    // behavior inconnu → frappe AoE immédiate au point d'impact (filet de sécurité, jamais atteint en l'état).
    applyAbilityStrike(world, u, u.side, ix, iy, dmg, attack, cap.aoeRadius || 0);
  }
}

/* Crée le rocher de CATAPULTER (projKind 'rock', aoe) vers le point d'impact figé (rock.ix, rock.iy). Même modèle
 * temps-de-vol borné que spawnProjectile (cf. CONTRAT DU PROJECTILE) : cible = POINT SOL figé → distance exacte au
 * spawn, l'AoE Siège dispersée tombe à l'arrivée (applyAbilityStrike via le marqueur pr.aoe). Appelé à l'instant de
 * RELEASE (releaseFrac × duration après le cast) — pas au cast. L'origine VISUELLE est la main (launchBone) côté renderer. */
function spawnCatapultRock(world, rock) {
  const src = rock.src;
  const _px0 = src.x + (src.side === 'left' ? 4 : -4), _py0 = src.y - 8;   // origine sim approx. (le renderer affine à launchBone)
  const _pf = projFlight(_px0, _py0, rock.ix, rock.iy);
  world.projectiles.push({
    id: _uid++, srcId: rock.srcId, src: src, side: rock.side,
    x: _px0, y: _py0, x0: _px0, y0: _py0,
    tx: rock.ix, ty: rock.iy, target: null,            // cible = POINT SOL (pas d'entité) → arc balistique vers la zone
    dmg: rock.dmg, attack: rock.attack, speed: _pf.speed, life: _pf.life, c: rock.color, kind: 'rock', dx: 0, dy: 0, done: false,
    aoe: true, aoeRadius: rock.aoeRadius || 0,          // marqueurs SIM : impact = frappe AoE dispersée à l'arrivée
  });
  sfxCombat('unitShot', src, 'rock');                   // lancer = instant du lâcher (releaseFrac)
}

/* CAPACITÉ ACTIVABLE (docs/14 §6) — déclenchée par le JOUEUR : valide l'unité + la disponibilité de la jauge,
 * tire la capacité visée (x,y) et CONSOMME la jauge. Renvoie {ok, why?}. Refus propres pour l'UI.
 *   - 'Capacité indisponible' : unité morte/absente, capacité introuvable ou non activable.
 *   - 'Capacité en charge'   : jauge insuffisante ;
 *   - 'Aucun ennemi visible' : Trait d'Atalante sans cible (jauge conservée). */
function castAbility(world, unit, abilityId, x, y) {
  if (!unit || unit.dead || unit.hp <= 0 || !Array.isArray(unit.capacites)) return { ok: false, why: 'Capacité indisponible' };
  if (inGesture(unit)) return { ok: false, why: 'Capacité indisponible' };
  let cap = null;
  for (const c of unit.capacites) if (c.id === abilityId) { cap = c; break; }
  if (!cap || cap.type !== 'activable') return { ok: false, why: 'Capacité indisponible' };
  if (!abilityReady(unit, cap)) return { ok: false, why: 'Capacité en charge' };
  const refusal = fireZoneAbility(world, unit, cap, x, y);
  if (refusal) return refusal;
  consumeGauge(unit, cap);
  return { ok: true };
}

/* Consomme le coût d'une capacité sur la jauge de l'unité (clampé à 0) et ARME son cooldown éventuel (cap.cooldown).
 * Chaque jauge est un pool séparé (mana / faveur / defense) → drainer l'une n'entame pas les autres. */
function consumeGauge(u, cap) {
  const d = GAUGE_DEFS[cap.gauge];                                              // TABLE (data.js) : draine le champ runtime de la jauge
  if (d && u[d.cur] != null) u[d.cur] = Math.max(0, u[d.cur] - cap.cost);
  if (cap.cooldown) { if (!u.abilityCds) u.abilityCds = {}; u.abilityCds[cap.id] = cap.cooldown; }   // cooldown de capacité générique (aucune capacité livrée n'en porte actuellement)
}

/* CAPACITÉS AUTO (docs/14 §6) — par pas, dans updateWorld : pour chaque capacité 'auto' PRÊTE dont la condition
 * de tir est remplie (ici : une cible ennemie en VISION pour une capacité offensive de zone), la créature tire
 * elle-même et CONSOMME la jauge. Boucle GÉNÉRIQUE, dormante : aucune capacité 'auto' n'est livrée dans ce lot,
 * mais le « non activable » est réellement câblé (docs/14 §1). Déterministe (même dispatch que castAbility). */
function updateAutoAbilities(world, u, atk) {
  if (!Array.isArray(u.capacites) || !u.capacites.length) return;
  if (inGesture(u)) return;
  for (const cap of u.capacites) {
    if (cap.type !== 'auto' || !abilityReady(u, cap)) continue;
    if (cap.behavior === 'constrict') continue;   // CONSTRICTION (Engeance de Lerne, docs/14 §9.4) : logique de canal dédiée (updateConstriction), pas un tir one-shot
    if (cap.behavior === 'rally') { fireRally(world, u, cap); continue; }   // L'APPEL AUX ARMES (docs/14 §9.1) : cible 'self', AUCUN ennemi requis → traité AVANT le gate de vision. fireRally consomme/retire la jauge (one-shot)
    const self = SELF_CASTS[cap.behavior];   // pouvoirs de palier d'Olympe : chacun a sa condition
    if (self) { if (self(world, u)) consumeGauge(u, cap); continue; }
    const res = nearestTarget(u, atk[opposite(u.side)]);
    if (!res.t || res.d > (u.vision || CFG.vision)) continue;   // une cible ennemie EN VISION conditionne le tir
    if (cap.cible === 'cone') {
      // LE CRI D'EURYALE (Gorgone, docs/14 §9.6) : onde d'entrave en cône devant Euryale. Ne consomme la jauge
      //   que si au moins une créature ennemie est réellement DANS le cône (fireCriAbility > 0) → pas de mana à vide.
      if (fireCriAbility(world, u, cap) > 0) consumeGauge(u, cap);
    } else if (cap.cible === 'zone') {
      // capacité offensive de zone → tire sur l'ennemi le plus proche EN VISION.
      fireZoneAbility(world, u, cap, res.t.x, res.t.y);
      consumeGauge(u, cap);
    } else if (cap.cible === 'ligne') {
      // RAYON PERÇANT (docs/14 §6) : direction = vers l'ennemi le plus proche (figée au cast). Le geste est DIFFÉRÉ
      //   (verrou d'anim castLock : la tête s'incline) ; les dégâts tombent à releaseFrac × duration (combat-sync).
      fireBeamAbility(world, u, cap, res.t.x, res.t.y);
      consumeGauge(u, cap);
    }
  }
}

/* Nearest living enemy CREATURE (walls and buildings ignored), or null. */
function nearestFoe(world, u) { return nearestTarget(u, foesOf(world, u.side)); }

/* FUREUR DE L'OURSE (docs/14 §9.2) : an enemy too close → she drops the bow and claws for a few seconds. The combat profile is
 * swapped on the unit itself, so every rule that reads it (contact hit, dodge, statue breaking, HUD) follows. */
function startFury(world, u) {
  const F = CFG.chasseresse.fury, n = nearestFoe(world, u);
  if (u.furyT > 0 || !n.t || n.d > F.trigger) return false;
  u.furyBase = { projectile: u.projectile, range: u.range, dmg: u.dmg, atkSpeed: u.atkSpeed, attack: u.attack, meleeImpactFrac: u.meleeImpactFrac };
  const claws = u.skills && skill(u, 'claws');   // docs/24
  u.furyT = F.dur + (claws ? claws.dur : 0); u.projectile = false; u.range = F.range; u.attack = F.attack; u.meleeImpactFrac = F.impactFrac;
  u.dmg = Math.round(u.dmg * F.dmgMult); u.atkSpeed *= F.rateMult; u.atkTimer = Math.min(u.atkTimer, 0.2);
  fxRing(u.x, u.y - 6, '#ff9a5a', 16);
  return true;
}
function endFury(u) { if (u.furyBase) Object.assign(u, u.furyBase); u.furyBase = null; u.furyT = 0; }

/* MUR CYCLOPÉEN (docs/14 §9.5) : blocks across the lane between the Cyclops and the nearest enemy. Only ENEMIES are stopped
 * (blockByWalls); they can break it (it is in their target list) or wait. No world.rng. */
function raiseWall(world, u) {
  const W = CFG.cyclope.wall, fx = u.side === 'left' ? 1 : -1, n = nearestFoe(world, u);
  if (!n.t || n.d < W.minDist || n.d > u.vision || (n.t.x - u.x) * fx <= 0) return false;   // only an enemy in front
  const x = u.x + fx * clamp(Math.abs(n.t.x - u.x) * W.ahead, W.aheadMin, W.aheadMax);
  if (world.walls.some(w => w.type !== 'oar' && w.side === u.side && Math.abs(w.x - x) < W.gap)) return false;
  const thick = u.skills && skill(u, 'rampart'), hp = Math.round(u.maxHp * W.hpMult * (thick ? 1 + thick.hp : 1));   // docs/24
  world.walls.push({ id: _uid++, type: 'wall', side: u.side, x: x, y: LANE_Y, hp: hp, maxHp: hp, armor: 'batiment', age: 0, flash: 0, dead: false });
  u.animLock = Math.max(u.animLock, 0.9);
  addShake(3); fxBurst(x, LANE_Y, '#c8b890', 16, 50);
  sfxCombat('power', 'wall', x);
  return true;
}
/* Stops the enemies of each wall on the side they came from. `x0` = positions at the start of the step, so a dash cannot jump it. */
function blockByWalls(world, x0) {
  const half = CFG.cyclope.wall.half;
  for (const w of world.walls) {
    if (w.type === 'oar' || w.dead || w.age < CFG.cyclope.wall.rise) continue;
    for (const u of world.units) {
      if (u.dead || u.side === w.side) continue;
      const fx = u.side === 'left' ? 1 : -1, was = x0.has(u.id) ? x0.get(u.id) : u.x;
      if ((was - w.x) * fx <= -half + 0.01 && (u.x - w.x) * fx > -half) u.x = w.x - fx * half;
    }
  }
}
function updateWalls(world, dt) {
  for (const w of world.walls) { w.age += dt; w.flash = Math.max(0, w.flash - dt); if (w.type !== 'oar' && w.age >= CFG.cyclope.wall.dur) w.dead = true; }
  world.walls = world.walls.filter(w => !w.dead);
}

/* ÉGIDE (docs/14 §9.6) : a divine shield on the allied creatures around her. Read by damage(). */
function raiseAegis(world, u) {
  const A = CFG.gorgone.aegis, n = nearestFoe(world, u);
  if (!n.t || n.d > A.trigger) return false;
  for (const a of world.units) if (!a.dead && a.side === u.side && SimMath.hypot(a.x - u.x, a.y - u.y) <= A.radius)
    applyStatus(a, { tag: 'egide', kind: 'egide', mode: 'fixed', dur: A.dur, source: u });
  fxRing(u.x, u.y - 6, '#ffe49a', 34); addShake(2);
  sfxCombat('power', 'aegis', u.x);
  return true;
}

/* RAYON PERÇANT (capacité 'auto', behavior 'beam' — docs/14 §6). NON instantané : au cast on FIGE la direction (vers la
 * cible) et on met l'unité en VERROU d'anim (`castLock` = duration) → la tête s'incline (renderer, `headPitchDeg`). Le
 * rayon PART à `releaseFrac × duration` (file `world.pendingBeams`), pas au cast. Déterministe : direction figée ici,
 * dégâts recalculés à l'échéance sur les ennemis alors présents dans le couloir. NE consomme PAS la jauge (l'appelant le fait). */
function fireBeamAbility(world, u, cap, tx, ty) {
  const dir = aimDir(u, tx, ty);
  const { duration, delay } = castTiming(cap);
  // VERROU D'ANIM : pendant le geste, le Cyclope est FIGÉ (n'engage/attaque/marche pas). Pas de root-motion (≠ Catapulter)
  //   → la sim ne recale pas la position ; seule la TÊTE s'incline (procédural, renderer). dir figée → yaw du renderer.
  if (duration > 0) {
    u.castLock = duration; u.castDur = duration; u.castReleaseFrac = cap.releaseFrac || 0;
    u.beamDir = dir; u.anim = 'cast';
  }
  const dmg = Math.max(1, Math.round(u.dmg * (cap.dmgMult || 1)));
  const beam = { src: u, srcId: u.id, side: u.side, dir: dir, portee: abilityRange(u, cap),
    beamWidth: cap.beamWidth || 0, dmg: dmg, attack: cap.attack || u.attack, color: cap.color || '#b388ff',
    t: delay, done: false };
  if (delay > 0) world.pendingBeams.push(beam);
  else spawnBeam(world, beam);
}

/* Émet le RAYON : applique les dégâts perçants sur le couloir figé puis pose le marqueur VISUEL (world.beams) pour le
 * renderer. Appelé à l'instant de RELEASE (releaseFrac × duration après le cast), ou immédiatement si pas de verrou. */
function spawnBeam(world, beam) {
  const u = beam.src;
  applyBeamStrike(world, u, beam.dir, beam.portee, beam.beamWidth, beam.dmg, beam.attack);
  sfxCombat('strike', u);
  // Marqueur VISUEL transitoire (le renderer affine l'origine à l'ŒIL/tête ; ici = ligne au sol pour le hit-test/repli 2D).
  world.beams.push({ id: _uid++, srcId: u.id, side: u.side,
    x0: u.x, y0: u.y, x1: u.x + beam.dir.x * beam.portee, y1: u.y + beam.dir.y * beam.portee,
    width: beam.beamWidth, color: beam.color, t: BEAM_FX_LIFE, life: BEAM_FX_LIFE });
}

/* Dégâts du RAYON PERÇANT : toute unité ennemie dont la PROJECTION sur l'axe ∈ [0, portee] ET la distance
 * PERPENDICULAIRE ≤ beamWidth est touchée (le rayon traverse, ne s'arrête pas au premier). `src` crédite la Faveur. */
function applyBeamStrike(world, src, dir, portee, beamWidth, dmg, attack) {
  const nx = -dir.y, ny = dir.x;   // normale à l'axe du rayon
  for (const e of world.units) {
    if (e.dead || e.side === src.side) continue;
    const ex = e.x - src.x, ey = e.y - src.y;
    const along = ex * dir.x + ey * dir.y;                 // projection le long du rayon
    if (along < 0 || along > portee) continue;             // derrière l'œil ou au-delà de la portée
    if (Math.abs(ex * nx + ey * ny) > beamWidth) continue; // hors du couloir
    damage(world, e, dmg, attack, src);
  }
  for (const w of world.walls) if (w.side !== src.side && !w.dead && (w.x - src.x) * dir.x > 0 && Math.abs(w.x - src.x) <= portee) damage(world, w, dmg, attack, src);
}

/* Tempête de Zeus — 13 cibles en QUADRILLAGE radial du disque (centre + anneau de 4 à 0,5 R + anneau de 8
 * à 0,9 R), offsets relatifs (× rayon de la zone). Toutes dans le rayon R (= réticule, projeté fidèlement).
 * L'ordre de frappe est précalculé « max-spread » (≥ 0,9 R entre deux frappes consécutives) → deux éclairs
 * successifs ne tombent jamais côte à côte, la zone se remplit de façon équilibrée. (Déterministe.) */
const TEMPEST_GRID = (function () {
  const p = [{ x: 0, y: 0 }];                                                                                    // centre
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; p.push({ x: SimMath.cos(a) * 0.5, y: SimMath.sin(a) * 0.5 }); }            // anneau interne (4)
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; p.push({ x: SimMath.cos(a) * 0.9, y: SimMath.sin(a) * 0.9 }); }  // anneau externe (8)
  return [0, 5, 9, 1, 3, 12, 8, 11, 7, 10, 6, 4, 2].map(function (i) { return p[i]; });                          // permutation max-spread
})();

/* =====================================================================
 * Two-step powers (docs/05): one object per running power in world.powers, read by the renderer (docs/19).
 * Common fields: id, kind, side, x, y, phase, log (events, append only). Removed from the list when it is over.
 * ===================================================================== */
function activePower(world, side, kind, seat) { return world.powers.find(o => o.side === side && o.kind === kind && (seat == null || o.seat === seat)) || null; }   // seat: that of this player only, not of an ally

/* Puts a power in world.powers, with the common fields and its `own` ones. Returns the answer of the cast. */
function addPower(world, p, idx, x, y, phase, own) {
  const kind = powerDef(p, idx).behavior;
  world.powers.push(Object.assign({ id: _uid++, kind: kind, side: p.side, x: x, y: y, phase: phase, log: [], idx: idx }, own, p.seat != null ? { seat: p.seat } : null));
  return { ok: true, behavior: kind };
}

/* THOR'S THREE SPELLS (docs/05, Asgard): thorfall and thorchain fall from the sky, mjolnir is thrown. There is only one hammer. */
const HAMMERS = ['thorfall', 'thorchain', 'mjolnir'], HAMMER_AWAY = { ok: false, why: "Thor n'a qu'un marteau : attendez son retour" };
function hammerOut(world, side, seat) { return world.powers.find(o => o.side === side && HAMMERS.includes(o.kind) && (seat == null || o.seat === seat)) || null; }
function dropHammer(world, p, idx, x, y) {
  if (hammerOut(world, p.side, p.seat)) return HAMMER_AWAY;
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const F = CFG.thorfall;
  return addPower(world, p, idx, x, y, 'fall', { t: F.fall, left: F.stay, dmg: divineDmgVal(p, idx), r: powerDef(p, idx).radius });
}
/* The blow on the ground: blunt damage and a stun for every enemy creature under it. */
function hammerImpact(world, h) {
  const hit = foesOf(world, h.side).filter(u => groundDist(u, h.x, h.y) <= h.r);
  for (const u of hit) {
    damage(world, u, h.dmg, 'contondant');
    if (!u.dead && !hasStatus(u, 'immuneRanged')) applyStatus(u, { tag: 'thorfall', kind: 'etourdi', rooted: true, disarmed: true, dur: CFG.thorfall.stun });
  }
  h.log.push({ k: 'hit', to: hit.map(u => u.id) });
}
function updateDrop(world, h, dt) {
  if (h.phase === 'stuck') {
    h.left -= dt;
    if (h.left > 0) { hammerCrackle(world, h, dt); return false; }
    h.phase = 'rise'; h.t = CFG.thorfall.rise; return false;
  }
  h.t -= dt;
  if (h.t > 0) return false;
  if (h.phase === 'rise') return true;
  hammerImpact(world, h); plantHammer(world, h); return false;
}

/* THE THROW. Where a throw towards `x` really lands: never further than the map, nor than
 * the player can pay. Shared with the UI (reticle, price). ok = false: not even the shortest throw is affordable. */
function hammerAim(p, x) {
  const M = CFG.mjolnir, home = p.sanctuaire.x, dir = p.side === 'left' ? 1 : -1, base = divineCost(p, powerIdx(p, 'mjolnir')), free = costless(p);
  const payable = free ? 1 : clamp((p.faveur - base) / M.farCost, 0, 1);
  const wanted = clamp(((x - home) * dir - M.minDist) / (M.maxDist - M.minDist), 0, 1), k = Math.min(wanted, payable);
  return { x: home + dir * (M.minDist + k * (M.maxDist - M.minDist)), far: k, cost: free ? 0 : Math.floor(base + k * M.farCost), short: wanted > payable, ok: free || p.faveur >= base };
}
function throwHammer(world, p, idx, x) {
  const M = CFG.mjolnir, aim = hammerAim(p, x), home = p.sanctuaire.x;
  if (hammerOut(world, p.side, p.seat)) return HAMMER_AWAY;
  if (!aim.ok) return { ok: false, why: 'Pas assez de Faveur' };
  p.faveur -= aim.cost;
  const dmg = divineDmgVal(p, idx);
  return addPower(world, p, idx, home, LANE_Y, 'out', {
    x0: home, tx: aim.x, left: M.stay, speed: Math.abs(aim.x - home) / (M.flyMin + aim.far * (M.flyMax - M.flyMin)),
    dmg: dmg, arc: dmg * M.arcFrac, arcR: powerDef(p, idx).radius, recall: false, struck: {}, shocked: {},
  });
}
/* Free. During the flight out, the call is kept: the hammer leaves again as soon as it lands. */
function recallHammer(world, p) {
  const h = activePower(world, p.side, 'mjolnir', p.seat);
  if (!h || h.phase === 'back' || h.recall) return { ok: false, why: 'Le marteau revient déjà' };
  h.recall = true;
  return { ok: true, behavior: 'mjolnir', recall: true };
}
/* Enemy creatures crossed between two positions: one blow and one arc at most per creature and per trip. */
function hammerSweep(world, h, from, to) {
  const M = CFG.mjolnir, lo = Math.min(from, to) - M.halfW, hi = Math.max(from, to) + M.halfW;
  const foes = foesOf(world, h.side);
  for (const u of foes) {
    if (h.struck[u.id] || u.x < lo || u.x > hi || Math.abs(u.y - h.y) > M.laneReach) continue;
    h.struck[u.id] = true;
    damage(world, u, h.dmg, 'contondant');
    const near = foes.filter(o => !h.shocked[o.id] && groundDist(o, u.x, u.y) <= h.arcR);
    for (const o of near) { h.shocked[o.id] = true; damage(world, o, h.arc, 'magie'); }
    h.log.push({ k: 'hit', id: u.id, to: near.filter(o => o !== u).map(o => o.id) });
  }
}
/* Planted, for the three spells: lightning on every enemy creature around, at random intervals. */
function plantHammer(world, h) { h.phase = 'stuck'; h.sparkT = rr(world.rng, CFG.mjolnir.sparkMin, CFG.mjolnir.sparkMax); addShake(6); }
function hammerCrackle(world, h, dt) {
  h.sparkT -= dt;
  if (h.sparkT <= 0) { hammerSpark(world, h); h.sparkT += rr(world.rng, CFG.mjolnir.sparkMin, CFG.mjolnir.sparkMax); }
}
function hammerSpark(world, h) {
  const foes = foesOf(world, h.side), near = foes.filter(u => groundDist(u, h.x, h.y) <= CFG.mjolnir.sparkR), e = { k: 'spark', to: near.map(u => u.id) };
  const chained = h.kind !== 'thorfall', links = chained ? chainFrom(h, near, foes) : [], frac = CFG[chained ? 'thorchain' : 'thorfall'].sparkFrac;   // the second spell and the throw: same lightning
  if (chained) e.chain = links.map(l => [l.from && l.from.id, l.to.id]);
  for (const u of near.concat(links.map(l => l.to))) damage(world, u, h.dmg * frac, 'magie');
  h.log.push(e);
}
/* The discharge goes on out of its zone: each jump links the two closest creatures, one struck already and one not. from = null: the hammer. */
function chainFrom(h, near, foes) {
  const C = CFG.thorchain, struck = [null].concat(near), rest = foes.filter(u => !near.includes(u)), links = [];
  while (links.length < C.jumps) {
    let best = null, d = C.reach;
    for (const a of struck) for (const b of rest) { const q = groundDist(b, a ? a.x : h.x, a ? a.y : h.y); if (q < d || (q === d && !best)) { d = q; best = { from: a, to: b }; } }
    if (!best) break;
    links.push(best); struck.push(best.to); rest.splice(rest.indexOf(best.to), 1);
  }
  return links;
}
function updateHammer(world, h, dt) {
  if (h.phase === 'stuck') {
    h.left -= dt;
    if (h.left > 0 && !h.recall) {
      hammerCrackle(world, h, dt); return false;
    }
    h.phase = 'back'; h.struck = {}; h.shocked = {};
  }
  const goal = h.phase === 'out' ? h.tx : h.x0, from = h.x, step = h.speed * dt;
  h.x = Math.abs(goal - from) <= step ? goal : from + Math.sign(goal - from) * step;
  hammerSweep(world, h, from, h.x);
  if (h.x !== goal) return false;
  if (h.phase === 'out') { plantHammer(world, h); return false; }
  return true;
}

/* ODIN'S CHOSEN (docs/05, Asgard). The Valhalla is open: every ally who falls is taken in (gatherSoul, called by
 * handleDeath). The second step, or the end of the delay, sends them all back as spectral creatures. */
function openValhalla(world, p, idx) {
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const E = CFG.elus, dir = p.side === 'left' ? 1 : -1;
  return addPower(world, p, idx, p.sanctuaire.x + dir * E.gate, LANE_Y, 'open', { cap: atLevel(E.cap, divinePowerLvl(p, idx)), souls: 0, left: E.open, roster: [] });
}
function gatherSoul(world, u) {
  const o = activePower(world, u.side, 'elus');
  if (!o || o.phase !== 'open' || o.souls >= o.cap || u.spectral || (u.rankNum || 1) >= CFG.elus.rankOut) return;
  o.souls++; o.roster.push({ creatureId: u.creatureId, rankNum: u.rankNum, statUp: u.statUp });
  o.log.push({ k: 'soul', id: u.id, x: u.x, y: u.y });
}
function sendChosen(world, p) {
  const o = activePower(world, p.side, 'elus', p.seat);
  if (o.phase !== 'open') return { ok: false, why: 'Les Élus sont déjà partis' };
  if (!o.souls) return { ok: false, why: 'Aucun mort à renvoyer' };
  o.phase = 'charge'; o.left = 0.4;   // long enough to be seen by the renderer
  o.roster.forEach((r, i) => {
    const b = { side: p.side, x: o.x, creatureId: r.creatureId, rankNum: r.rankNum, statUp: r.statUp, seat: p.seat };
    if (!spawnUnit(world, b, musterSpread(b, i))) return;   // unit cap reached
    const u = world.units[world.units.length - 1];
    u.spectral = true; u.spectralT = CFG.elus.fight; u.spectralLife = CFG.elus.life; u.speed *= CFG.elus.dash; u.dashing = true;
  });
  return { ok: true, behavior: 'elus', next: true };
}
function updateChosen(world, o, dt) {
  o.left -= dt;
  if (o.left > 0) return false;
  return o.phase === 'charge' || !sendChosen(world, ownerOf(world, o)).ok;   // nobody fell: the doors just close
}
/* The fight is counted from the first enemy in sight. Returns true when the creature has gone. */
function updateSpectral(world, u, dt) {
  if (u.dashing && u.faceTgt) { u.dashing = false; u.speed /= CFG.elus.dash; }
  u.spectralLife -= dt; if (!u.dashing) u.spectralT -= dt;
  if (u.spectralT > 0 && u.spectralLife > 0) return false;
  u.faded = true; u.hp = 0; handleDeath(world, u);
  return true;
}

/* GLEIPNIR (docs/05, Asgard). First step: binds the enemies nearest to the point ; a wound of one is felt by the others
 * (shareWound, called by every loss of hp). Second step, or the end of the delay: they are dragged together and held. */
function bindFoes(world, p, idx, x, y) {
  const G = CFG.gleipnir, lvl = divinePowerLvl(p, idx), R = powerDef(p, idx).radius, far = u => groundDist(u, x, y);
  const near = foesOf(world, p.side).filter(u => far(u) <= R).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, atLevel(G.max, lvl));
  if (!near.length) return { ok: false, why: 'Aucun ennemi dans la zone' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  near.sort((a, b) => (a.x - b.x) * (p.side === 'left' ? 1 : -1) || a.id - b.id);   // the ribbon goes away from the caster
  const mean = k => near.reduce((s, u) => s + u[k], 0) / near.length;
  return addPower(world, p, idx, mean('x'), mean('y'), 'bound', { ids: near.map(u => u.id), left: G.bound, from: null, share: atLevel(G.share, lvl) });
}
function boundFoes(world, o) { return world.units.filter(u => !u.dead && o.ids.includes(u.id)); }
function shareWound(world, target, lost) {
  for (const o of world.powers) {
    if (o.kind !== 'gleipnir' || o.phase !== 'bound' || !o.ids.includes(target.id)) continue;
    const felt = Math.round(lost * o.share);
    if (felt < 1) continue;
    o.log.push({ k: 'echo', id: target.id });
    for (const u of boundFoes(world, o)) {
      if (u === target || hasStatus(u, 'immuneRanged') || boonOf(world, u)) continue;   // a statue feels nothing
      applyHpLoss(world, u, felt); u.flash = 0.12; fxFloat(u.x, u.y - 16, '-' + felt, '#ff9a7a');
    }
  }
}
function tightenRibbon(world, p) {
  const G = CFG.gleipnir, o = activePower(world, p.side, 'gleipnir', p.seat), list = boundFoes(world, o);
  if (o.phase !== 'bound' || !list.length) return { ok: false, why: 'Le lien est déjà serré' };
  o.phase = 'pulled'; o.left = G.pull + G.hold; o.t = 0;
  o.x = list.reduce((s, u) => s + u.x, 0) / list.length; o.y = LANE_Y;
  o.from = list.map((u, i) => {
    const a = i / list.length * Math.PI * 2, k = CREATURES[u.creatureId] && CREATURES[u.creatureId].role === 'heavy' ? G.giant : 1, r = list.length > 1 ? G.spread : 0;
    applyStatus(u, { tag: 'gleipnir', rooted: true, dur: o.left });
    return { u: u, x: u.x, y: u.y, dx: (o.x + SimMath.cos(a) * r - u.x) * k, dy: (o.y + SimMath.sin(a) * r - u.y) * k };
  });
  return { ok: true, behavior: 'gleipnir', next: true };
}
function updateRibbon(world, o, dt) {
  o.left -= dt;
  if (o.phase === 'bound') {
    if (!boundFoes(world, o).length) return true;
    if (o.left <= 0) tightenRibbon(world, ownerOf(world, o));
    return false;
  }
  const P = CFG.gleipnir.pull, before = o.t; o.t += dt;
  if (before < P) slideUnits(o.from, o.t, P);
  return o.left <= 0;
}

/* INDRA'S VAJRA (docs/05, Svarga). Vritra coils around one enemy: every wound he takes swells the waters (swellWaters).
 * After a while, or as soon as he dies, the vajra falls: the waters hurt and push the enemies around, and heal the allies. */
function vajraTarget(world, p, x, y) { return nearestTo(foesOf(world, p.side), x, y, CFG.vajra.pick); }
function castVajra(world, p, idx, x, y) {
  const u = vajraTarget(world, p, x, y);
  if (!u) return { ok: false, why: 'Aucun ennemi à cet endroit' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  return addPower(world, p, idx, u.x, u.y, 'coil', { target: u.id, prey: u, fill: 0, r: powerDef(p, idx).radius, left: CFG.vajra.coil, wounds: 0, dmg: divineDmgVal(p, idx), pushed: null, t: 0 });
}
function swellWaters(world, target, lost, attacker) {
  for (const o of world.powers) if (o.kind === 'vajra' && o.phase === 'coil' && o.target === target.id) {
    const from = attacker || target;
    o.wounds += lost; o.fill = o.wounds / (o.wounds + CFG.vajra.half); o.log.push({ k: 'hit', x: from.x, y: from.y });
  }
}
function updateVajra(world, o, dt) {
  const V = CFG.vajra;
  if (o.phase !== 'burst' && !o.prey.dead) { o.x = o.prey.x; o.y = o.prey.y; }
  o.left -= dt;
  if (o.phase === 'coil') { if (o.left <= 0 || o.prey.dead) { o.phase = 'fall'; o.left = V.fall; } return false; }
  if (o.phase === 'fall') {
    if (o.left > 0) return false;
    o.phase = 'burst'; o.left = V.slide;
    const inside = u => !u.dead && groundDist(u, o.x, o.y) <= o.r, near = world.units.filter(inside), healed = [], hurt = o.dmg + o.wounds * V.share;
    for (const u of near) {
      if (u.side !== o.side) { damage(world, u, hurt, 'magie'); continue; }
      if (u.hp < u.maxHp && platoonLeader(u) == null) { u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * V.heal)); healed.push(u.id); }
    }
    if (healed.length) o.log.push({ k: 'heal', ids: healed });
    const back = o.side === 'left' ? V.push : -V.push;   // always towards their own side: the waters never carry an enemy forward
    o.pushed = near.filter(u => u.side !== o.side && !u.dead && u !== o.prey).map(u => ({ u: u, x: u.x, y: u.y, dx: clamp(u.x + back, CATAPULT_X_MIN, CATAPULT_X_MAX) - u.x, dy: 0 }));
    return false;
  }
  o.t += dt; slideUnits(o.pushed, o.t, V.slide);
  return o.left <= 0;
}

/* AGNI'S PYRE (docs/05, Svarga). Burns the enemies inside ; every creature that dies there, of either side, feeds it (feedPyres, called by handleDeath). */
function lightPyre(world, p, idx, x) {
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  return addPower(world, p, idx, clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), LANE_Y, 'burn', { r: powerDef(p, idx).radius, left: CFG.agni.left, life: CFG.agni.life, dps: divineDmgVal(p, idx), t: 0 });
}
function feedPyres(world, u) {
  for (const o of world.powers) if (o.kind === 'agni' && !o.fasts && groundDist(u, o.x, o.y) <= o.r) {
    o.r = Math.min(CFG.agni.max, o.r + CFG.agni.grow); o.left = CFG.agni.left; o.log.push({ k: 'feed', x: u.x, y: u.y });
  }
}
function updatePyre(world, o, dt) {
  const A = CFG.agni;
  o.left -= dt; o.life -= dt; o.t += dt;
  while (o.t >= A.tick) {
    o.t -= A.tick;
    for (const u of world.units) if (!u.dead && u.side !== o.side && groundDist(u, o.x, o.y) <= o.r) damage(world, u, o.dps * A.tick, 'magie');
  }
  return o.left <= 0 || o.life <= 0;
}

/* WEIGHING OF THE HEART (docs/05, Khemet), a toggle, and a wonder in three ranks. The scales add up what each enemy inflicts (weighHeart, called by damage) ; once a heart is ripe, Ammit comes out and devours its owner.
 * Rank I, on a zone: a trap, for the one who did the most harm from inside it, each time the clock runs out. Rank II, on the whole road: one pair of scales per enemy, ripe once it has inflicted so many times its own life.
 * Rank III, on the whole road: the most murderous creature of the guilty lineage, the one that has done the most harm since the match began. All three cost nothing while there is nobody to weigh (awake). */
const SCALES = ['pesee', 'pesee_each', 'pesee_line'];
function isScales(d) { return SCALES.includes(d.behavior); }
/* The rank of this wonder a player may light: the one that is lit, else the one laid. */
function scalesIdx(p) { const l = SCALES.map(k => powerIdx(p, k)).filter(i => i >= 0), lit = l.find(i => p.toggles[i]), open = l.find(i => powerUnlocked(p, i)); return lit != null ? lit : open != null ? open : l[0]; }
function scalesOf(world, p) { return world.powers.find(o => SCALES.includes(o.kind) && o.side === p.side && (p.seat == null || o.seat === p.seat) && !powerOff(world, o)) || null; }
function raiseScales(world, p, idx, x, y) {
  if (x == null) x = p.sanctuaire.x + (p.side === 'left' ? 1 : -1) * CFG.pesee.stand;   // ranks II and III have no zone: the great scales stand before the pyramid
  addPower(world, p, idx, clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), LANE_Y, 'weigh', { r: powerDef(p, idx).radius, awake: false, empty: 0, target: null, weight: 0, harm: {}, clock: 0, left: 0, prey: null, beat: 0, rest: 0, line: null });
}
function lineageOf(id) { for (const f in FACTIONS) { const L = FACTIONS[f].lineages.find(l => l.creatureId === id); if (L) return L; } return null; }
const heartOf = (u) => platoonLeader(u) || u;   // a formed platoon has one heart
const lifeOf = (u) => { const L = platoonLeader(u); return L && L.pool != null ? L.poolMax : u.maxHp; };
function weighHeart(world, attacker, target, lost) {
  if (!attacker || !attacker.creatureId || lost <= 0) return;
  const sum = world.guilt[attacker.side], heart = heartOf(attacker); sum[attacker.creatureId] = (sum[attacker.creatureId] || 0) + lost; heart.guilt = (heart.guilt || 0) + lost;   // kept from the first blow of the match, for rank III
  for (const o of world.powers) if (attacker.side !== o.side && target.side === o.side) {
    if (o.kind === 'pesee_each') o.harm[heart.id] = (o.harm[heart.id] || 0) + lost;
    if (o.kind !== 'pesee' || o.phase !== 'weigh' || !onScales(o, attacker)) continue;
    o.harm[attacker.id] = (o.harm[attacker.id] || 0) + lost;
    if (o.beat <= 0) { o.beat = CFG.pesee.beat; o.log.push({ k: 'hit', x: attacker.x, y: attacker.y }); }
  }
}
/* Rank II: how far the scales of this enemy lean, 0 to 1 (ripe). */
function heartWeight(world, o, u) { const h = o.harm[heartOf(u).id]; return h ? Math.min(1, h / (lifeOf(u) * atLevel(CFG.pesee_each.lives, divinePowerLvl(ownerOf(world, o), o.idx)))) : 0; }
/* Rank III: the lineage that did the most harm to this side since the match began, or null. A tie goes by name. */
function guiltyLine(world, side) { const g = world.guilt[opposite(side)]; let best = null; for (const k of Object.keys(g).sort()) if (!best || g[k] > g[best]) best = k; return best; }
function sortieCost(p, idx) { return CFG.pesee.sortie * thrift(p, idx); }   // Favour taken by each prey
function scalesIdle(world, p) { const o = scalesOf(world, p); return !!o && o.phase === 'weigh' && !o.awake; }   // laid, and nobody on them: nothing to pay
function onScales(o, u) { return !u.dead && groundDist(u, o.x, o.y) <= o.r; }
/* Who is on the scales: sets awake, and returns the heart that weighs the most, or null. */
function heaviest(world, o) {
  const foes = world.units.filter(u => !u.dead && u.side !== o.side); let worst = null, top = 0;
  const weigh = (list, w) => { for (const u of list) { const q = w(u); if (q > top) { top = q; worst = u; } } };   // a tie goes to the first in the list
  if (o.kind === 'pesee') { const on = foes.filter(u => onScales(o, u)); o.awake = on.length > 0; weigh(on, u => o.harm[u.id] || 0); return worst; }
  o.awake = foes.some(u => u.faceTgt);
  if (o.kind === 'pesee_each') { weigh(foes, u => heartWeight(world, o, u)); return worst; }
  const line = guiltyLine(world, o.side), kin = foes.filter(u => u.creatureId === line);
  if (line && line !== o.line) { o.line = line; const u = kin[0], L = lineageOf(line); if (u && L) fxFloat(u.x, u.y - 30, tr('Lignée coupable') + ' : ' + tr(L.lignee), '#ff9a7a'); }
  weigh(kin, u => u.guilt || 0); if (!worst) o.awake = false;   // none of them on the road: she waits, for free
  return worst;
}
function updateScales(world, o, dt) {
  const K = CFG.pesee, off = powerOff(world, o), lvl = divinePowerLvl(ownerOf(world, o), o.idx), each = o.kind === 'pesee_each', every = atLevel(each ? [1] : CFG[o.kind].every, lvl);
  o.beat -= dt; o.rest -= dt;
  if (o.phase === 'weigh') {
    if (off) return true;
    const worst = heaviest(world, o); o.empty = o.awake ? 0 : o.empty + dt;
    o.target = worst ? worst.id : null;
    if (worst && (o.awake || o.kind === 'pesee')) o.clock += dt;
    o.weight = !worst ? 0 : each ? heartWeight(world, o, worst) : Math.min(1, o.clock / every);
    if (worst && (each ? o.weight >= 1 && o.rest <= 0 : o.clock >= every)) {
      const p = ownerOf(world, o); toll(p, o.idx, sortieCost(p, o.idx));   // with too little left she still comes, one last time: the scales then go out
      o.phase = 'rise'; o.left = K.rise; o.prey = worst; applyStatus(worst, { tag: 'pesee', rooted: true, dur: K.rise });
    }
    return false;
  }
  o.left -= dt;
  if (o.left > 0) return false;
  const u = o.prey;   // already dead of something else: she eats the body
  o.log.push({ k: 'devour', id: u.id, x: u.x, y: u.y });
  if (!u.dead && !boonOf(world, u)) {
    const L = platoonLeader(u);
    if (L || (u.rankNum || 1) >= K.rankBite) { const part = Math.round(lifeOf(u) * K.bite); fxFloat(u.x, u.y - 16, '-' + part, '#ff9a7a'); applyHpLoss(world, u, part); }
    else { u.hp = 0; handleDeath(world, u); }
  }
  applyStatus(u, { tag: 'pesee:gueule', kind: 'emporte', rooted: true, disarmed: true, dur: K.shake });   // a survivor is shaken in her jaws, then put down (nothing happens to a dead one)
  if (each) { delete o.harm[heartOf(u).id]; delete o.harm[u.id]; } else o.harm = {};
  o.phase = 'weigh'; o.clock = 0; o.target = null; o.weight = 0; o.prey = null; o.rest = CFG.pesee_each.rest;   // one Ammit: she goes back to her pit before the next heart
  return false;
}

/* FLOOD OF THE NILE (docs/05, Khemet), a toggle. The water moves forward while the Favour is paid, then goes back and leaves black earth. */
function openFlood(world, p, idx) {
  const x = p.sanctuaire.x + (p.side === 'left' ? 1 : -1) * CFG.crue.gate;
  addPower(world, p, idx, x, LANE_Y, 'rise', { x0: x, front: x, far: x, left: CFG.crue.silt, t: 0 });
}
function updateFlood(world, o, dt) {
  const N = CFG.crue, dir = o.side === 'left' ? 1 : -1, len = () => (o.front - o.x0) * dir;
  if (o.phase === 'rise') {
    if (powerOff(world, o)) o.phase = 'ebb';
    else { o.front = o.x0 + dir * Math.min(N.reach, len() + N.speed * dt); o.far = o.front; }
  } else if (o.phase === 'ebb') { o.front = o.x0 + dir * Math.max(0, len() - N.back * dt); if (len() <= 0) o.phase = 'silt'; }
  else o.left -= dt;
  const floods = world.powers.filter(q => q.kind === 'crue' && q.side === o.side);
  if (floods[0] === o) soak(world, floods, dir, dt);   // one pass per side: waters and black earths never add up
  return o.left <= 0;
}
function soak(world, floods, dir, dt) {
  const N = CFG.crue, lead = floods[0], cure = atLevel(N.heal, divinePowerLvl(ownerOf(world, lead), lead.idx)), from = lead.x0, under = (u, k) => floods.some(q => (u.x - from) * dir <= (q[k] - from) * dir);
  lead.t += dt; const heal = lead.t >= N.tick; if (heal) lead.t -= N.tick;
  for (const u of world.units) {
    if (u.dead || (u.x - from) * dir < 0) continue;
    const wet = under(u, 'front');
    if (u.side !== lead.side) { if (wet && (CREATURES[u.creatureId] || {}).role !== 'flyer') applyStatus(u, { tag: 'crue', slowMove: N.slow, dur: 0.2 }); continue; }
    if (heal && u.hp < u.maxHp && platoonLeader(u) == null && (wet || under(u, 'far'))) u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(u.maxHp * (wet ? cure : N.siltHeal) * N.tick)));
  }
}
/* A toggle that lives in world.powers has been switched off (by the player, or for lack of Favour), or lit again since. */
function powerOff(world, o) { return !!o.closed || !ownerOf(world, o).toggles[o.idx]; }

/* SHIVA'S TANDAVA (docs/05, Svarga). A ring of fire and at most four drum beats. `next` counts down to the beat, and a little below zero:
 * striking around zero widens the fire (beatDrum) ; striking elsewhere, or not at all, ends the dance. The tempo never follows the player's error. */
function startDance(world, p, idx, x) {
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const T = CFG.tandava;
  return addPower(world, p, idx, clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), LANE_Y, 'dance', { r: T.radii[0], beat: 0, next: T.lead, period: T.lead, rest: T.rest, left: 0, dmg: divineDmgVal(p, idx), t: 0, over: false, rolled: false, blow: T.blow * divineDmgVal(p, idx) / powerDef(p, idx).dmg, n: 0, struck: {}, px: clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), py: LANE_Y, slides: [] });
}
function dancing(o) { return !o.over && o.next != null; }
function beatDrum(world, p) {
  const T = CFG.tandava, o = activePower(world, p.side, 'tandava', p.seat);
  if (o.held || !dancing(o)) return { ok: false, why: 'La danse est finie' };
  if (o.rest > 0) return { ok: true, behavior: 'tandava', next: true, idle: true };   // second hit of a double click: neither good nor bad
  const error = o.next + (world.orderLate || 0);   // where the drum was when the player struck
  if (Math.abs(error) > T.tol) { fxFloat(o.x, o.y - 30, error > 0 ? tr('Trop tôt') : tr('Trop tard'), '#ff9a7a'); o.over = true; return { ok: true, behavior: 'tandava', next: true, missed: true }; }
  o.beat++; o.r = T.radii[o.beat]; o.rest = T.rest; o.rolled = false; o.move = T.moves[o.beat - 1]; o.n++;   // the beat is a step too: the next bar starts one blow further
  o.log.push({ k: 'beat', r: o.r, m: o.move, v: T.swell[o.beat] });
  danceStrike(world, danceFoes(world, o), DANCE[o.move], o.dmg * T.swell[o.beat]);
  if (DANCE[o.move].includes('magie')) driveBack(o, danceFoes(world, o), T.push);
  if (o.beat >= T.radii.length - 1) { o.next = null; o.left = T.tail; pinStrongest(world, o); } else { o.next += T.period; o.period = T.period; }
  return { ok: true, behavior: 'tandava', next: true, beat: o.beat };
}
/* What each movement of the dance strikes with. On a beat: the crescent of his hair cuts, his loosened hair blows, his heel pounds, and the last one does all three.
 * Between the beats: his heel, his crescent, the flame of his hand, his trident, and two that drive back, the palm and the breath. */
const DANCE = { lame: ['tranchant'], souffle: ['magie'], talon: ['contondant'], final: ['tranchant', 'magie', 'contondant'], pousse: ['contondant'], flamme: ['magie'], trident: ['perce'] };
function danceStrike(world, list, how, amount) { for (const a of how) for (const u of list) if (!u.dead) damage(world, u, amount / how.length, a); }
function danceFoes(world, o) { return world.units.filter(u => inFire(o, u)); }
function driveBack(o, list, far) {   // always towards their own side, as the waters of the vajra ; one slide at a time for each creature
  const by = o.side === 'left' ? far : -far, go = list.filter(u => !u.dead && !hasStatus(u, 'immuneRanged'));
  const rest = new Map();   // what was left of the slide it interrupts
  for (const s of o.slides) s.list = s.list.filter(m => { if (!go.includes(m.u)) return true; rest.set(m.u, m.dx * (1 - slideEase(s.t, CFG.tandava.slide))); return false; });
  o.slides.push({ t: 0, list: go.map(u => ({ u: u, x: u.x, y: u.y, dx: clamp(u.x + by + (rest.get(u) || 0), CATAPULT_X_MIN, CATAPULT_X_MAX) - u.x, dy: 0 })) });
}
/* Footfalls between two drum beats, `steps` to the beat: n(t) of them are still to come when t seconds are left. */
function footfalls(t, steps) { return Math.max(0, Math.ceil(t * steps / CFG.tandava.period - 1e-6) - 1); }
function danceOn(world, o, from, to) {   // from, to: seconds left before the beat (or before the end, once the last is struck)
  const T = CFG.tandava, n = T.steps[o.beat], end = o.next == null, all = end ? Math.round(T.tail * n / T.period) : n * 9;   // slow at first, twice, three then four times as fast
  for (let k = footfalls(from, n); k > footfalls(to, n); k--) if (!o.beat || end || k !== n) danceBlow(world, o, (all - k) % n);   // k === n is the beat itself ; after the last one no beat is left, every step is danced
}
/* One step of the flurry: he leaps on the enemy of the fire he has struck least, the nearest to him if several, and strikes those around too. */
function danceBlow(world, o, i) {
  const T = CFG.tandava, move = T.phrase[o.n++ % T.phrase.length], e = { k: 'step', m: move, i: i, v: T.swell[o.beat] }; o.log.push(e);
  let prey = null, least = 0, far = 0;
  for (const u of danceFoes(world, o)) {
    if (hasStatus(u, 'immuneRanged')) continue;   // a statue
    const n = o.struck[u.id] || 0, d = groundDist(u, o.px, o.py);
    if (!prey || n < least || (n === least && (d < far || (d === far && u.id < prey.id)))) { prey = u; least = n; far = d; }
  }
  if (!prey) return;
  const hit = danceFoes(world, o).filter(u => groundDist(u, prey.x, prey.y) <= T.reach);
  e.id = prey.id; e.ids = hit.map(u => u.id); o.px = prey.x; o.py = prey.y;
  for (const u of hit) o.struck[u.id] = (o.struck[u.id] || 0) + 1;
  danceStrike(world, hit, DANCE[move], o.blow * T.swell[o.beat]);
  if (move === 'pousse' || move === 'souffle') driveBack(o, hit, T.shove);
  if (move === 'flamme') for (const u of hit) if (!hasStatus(u, 'immuneRanged')) applyStatus(u, { tag: 'danse_feu', kind: 'brule', mode: 'fixed', dot: T.burn.dps, dur: T.burn.dur });
}
/* The last step of the dance: the foot of the god on the strongest enemy of the fire, as on the demon Apasmara. Strongest = most health when unhurt ; the nearest to the middle, then the eldest, if equal. */
function pinStrongest(world, o) {
  let best = null, far = 0;
  for (const u of world.units) {
    if (!inFire(o, u) || hasStatus(u, 'immuneRanged')) continue;   // a statue is already held
    const d = groundDist(u, o.x, o.y);
    if (!best || u.maxHp > best.maxHp || (u.maxHp === best.maxHp && (d < far || (d === far && u.id < best.id)))) { best = u; far = d; }
  }
  if (!best) return;
  applyStatus(best, { tag: 'tandava', kind: 'etourdi', rooted: true, disarmed: true, dur: CFG.tandava.pin });
  o.log.push({ k: 'pin', id: best.id, x: best.x, y: best.y });
}
function inFire(o, u) { return !u.dead && u.side !== o.side && groundDist(u, o.x, o.y) <= o.r; }
function updateDance(world, o, dt) {
  const T = CFG.tandava;
  if (o.over) return true;
  o.rest -= dt;
  for (const s of o.slides) { s.t += dt; slideUnits(s.list, s.t, T.slide); }
  o.slides = o.slides.filter(s => s.t < T.slide);
  if (o.next == null) { o.left -= dt; danceOn(world, o, o.left + dt, o.left); return o.left <= 0; }
  o.next -= dt; danceOn(world, o, o.next + dt, o.next);
  if (o.next >= -T.tol - (world.duel ? ORDER_LATE / 60 : 0)) return false;   // online, the blow may still be on its way
  fxFloat(o.x, o.y - 30, tr('Trop tard'), '#ff9a7a');
  return true;
}

/* APPLE OF DISCORD (docs/05, Olympe). One enemy holds it: those around turn on him, and he fights back (u.grudge, read by acquireTarget).
 * When he falls, the nearest one picks it up. Set again at every step, so nothing outlives the power. */
function rivalsOf(world, side, u, r) { return foesOf(world, side).filter(o => o !== u && !hasStatus(o, 'immuneRanged') && groundDist(o, u.x, u.y) <= r); }
function quarrelMore(world, last) { return (world.trial && world.trial.judged ? world.trial.judged.longer : 0) - (world.feat && world.feat.kind === 'pomme' && world.feat.help >= 2 ? last * FEATS.pomme.short : 0); }   // seconds more: Aphrodite, spurned in the Judgement (js/judgement.js) ; less: the lesson of the banquet (js/feats.js)
function throwApple(world, p, idx, x, y) {
  const R = powerDef(p, idx).radius, u = nearestTo(foesOf(world, p.side), x, y, CFG.discorde.pick);
  if (!u) return { ok: false, why: 'Aucun ennemi à cet endroit' };
  if (!rivalsOf(world, p.side, u, R).length) return { ok: false, why: 'Cet ennemi est seul' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  return addPower(world, p, idx, u.x, u.y, 'fly', { holder: u.id, prey: u, r: R, left: CFG.discorde.fly, last: atLevel(CFG.discorde.last, divinePowerLvl(p, idx)) });
}
function updateQuarrel(world, o, dt) {
  for (const u of world.units) if (u.side !== o.side) u.grudge = null;
  o.left -= dt;
  if (!o.prey.dead) { o.x = o.prey.x; o.y = o.prey.y; }
  let taken = false;
  if (o.phase === 'fly') { if (o.left > 0) return false; o.phase = 'quarrel'; o.left = o.last + (o.side === 'right' ? quarrelMore(world, o.last) : 0); taken = true; }
  if (o.left <= 0) return true;
  if (o.prey.dead) {
    const next = nearestTo(foesOf(world, o.side), o.x, o.y, o.r); if (!next) return true;
    o.prey = next; o.holder = next.id; o.x = next.x; o.y = next.y; taken = true;
  }
  if (taken) o.log.push({ k: 'grab', id: o.holder });
  const rivals = rivalsOf(world, o.side, o.prey, o.r); if (!rivals.length) return true;   // nobody left to fight for it
  for (const u of rivals) u.grudge = o.prey;
  o.prey.grudge = nearestTo(rivals, o.x, o.y, Infinity);
  return false;
}

/* FURY OF SEKHMET (docs/05, Khemet), a toggle. p.fury = seconds of anger, up while it is lit and down at the same pace afterwards: it sets the
 * damage added (furyMight) and the drain (toggleDrain). Cut for lack of Favour (o.starved, set by updateToggles), she bites the caster's own creatures. */
function lightFury(world, p, idx) { addPower(world, p, idx, p.sanctuaire.x, LANE_Y, 'rage', { fury: p.fury, left: 0, bites: 0, starved: false }); }
function furyMight(world, side) {
  const K = CFG.sekhmet; let might = 1;
  for (const p of crewOf(world, side)) if (p.toggles && litPower(p, 'sekhmet') >= 0) might = Math.max(might, 1 + Math.min(K.mightMax, K.might + K.mightStep * p.fury));
  return might;
}
function drinkBlood(world, u, prey) {   // u has just killed prey
  if (u.dead || u.side === prey.side || furyMight(world, u.side) === 1) return;
  const p = crewOf(world, u.side).find(q => litPower(q, 'sekhmet') >= 0);
  if (platoonLeader(u) == null) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * atLevel(CFG.sekhmet.drink, divinePowerLvl(p, powerIdx(p, 'sekhmet')))));
  const o = world.powers.find(q => q.kind === 'sekhmet' && q.side === u.side && q.phase === 'rage' && !q.closed);
  if (o) o.log.push({ k: 'drink', id: u.id, x: prey.x, y: prey.y });
}
function updateFury(world, o, dt) {
  const K = CFG.sekhmet, p = ownerOf(world, o);
  if (o.phase === 'rage') {
    if (o.starved) { o.phase = 'wrath'; o.left = K.wrath; return false; }
    if (powerOff(world, o)) return true;
    p.fury += dt; o.fury = p.fury; return false;
  }
  o.left -= dt;
  while (o.left <= K.wrath - K.tick * (o.bites + 1) + 1e-6 && o.bites < Math.round(K.wrath / K.tick)) {
    o.bites++; o.log.push({ k: 'bite' });
    for (const u of world.units.slice()) if (!u.dead && u.side === o.side) { const part = Math.max(1, Math.round(u.maxHp * K.bite)); fxFloat(u.x, u.y - 16, '-' + part, '#ff5a4a'); applyHpLoss(world, u, part); }
  }
  return o.left <= 1e-6;
}

/* VISHNU'S THREE STRIDES (docs/05, Svarga). One click per step, further and wider each time. The ground of a step is holy for a while: enemies
 * inside are carried towards their own side, then nobody enters. steps: { x, r, fall, left, carried, t }. */
function strideSpot(p, o, x) {   // where the next step falls, for a click at x ; null when there is no room left
  const V = CFG.vishnou, dir = p.side === 'left' ? 1 : -1, n = o ? o.steps.length : 0, r = V.radii[n], last = n && o.steps[n - 1];
  const end = (p.side === 'left' ? MAP_W - 20 : 20) - dir * (V.gate + r), from = last ? last.x + dir * last.r : p.sanctuaire.x + dir * r;
  if (n >= V.radii.length || (end - from) * dir < 0) return null;
  const far = last && (end - last.x) * dir > V.stride ? last.x + dir * V.stride : end;
  return { x: clamp(x, Math.min(from, far), Math.max(from, far)), y: LANE_Y, r: r };
}
function firstStride(world, p, idx, x) {
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const s = strideSpot(p, null, x);
  return addPower(world, p, idx, s.x, LANE_Y, 'stride', { steps: [newStep(s, atLevel(CFG.vishnou.last, divinePowerLvl(p, idx)))], wait: CFG.vishnou.wait, gate: null });
}
function newStep(s, last) { return { x: s.x, r: s.r, fall: CFG.vishnou.fall, left: last, last: last, carried: [], t: 0 }; }
function nextStride(world, p, x) {
  const o = activePower(world, p.side, 'vishnou', p.seat), on = stepAt(o, x); if (on) { o.gate = o.steps.indexOf(on); return { ok: true, behavior: 'vishnou', next: true, gate: true }; }
  const s = o.phase === 'stride' && strideSpot(p, o, x);
  if (!s) return { ok: false, why: 'Les trois pas sont faits' };
  o.steps.push(newStep(s, o.steps[0].last)); o.x = s.x; o.wait = CFG.vishnou.wait;
  return { ok: true, behavior: 'vishnou', next: true };
}
/* The waves of the dwellings arrive on one of the steps, for as long as its ground is holy: the one the player points at (o.gate), else the furthest. */
function holySteps(o) { return o.steps.filter(s => s.fall <= 0 && s.left > 0); }
function stepAt(o, x) {   // the step a click means: the one under it, or the nearest once all are placed
  const near = holySteps(o).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  return near && (o.phase === 'hold' || Math.abs(near.x - x) <= near.r) ? near : null;
}
function gateStep(o) { const live = holySteps(o), s = o.steps[o.gate]; return live.includes(s) ? s : live[live.length - 1] || null; }
function callWaves(world, o) {   // every dwelling at work sends its next wave at once, to the step pointed at
  o.called = true; for (const b of world.buildings) if (!b.dead && b.side === o.side && b.type === 'recruit' && !b.paused) b.spawnTimer = 0;
}
function gateOf(world, b) {
  const o = b.type === 'recruit' && world.powers ? activePower(world, b.side, 'vishnou') : null; return o ? gateStep(o) : null;
}
function holyEdge(steps, u) {   // [a, b] = holy ground around u at its height on the road, overlapping steps joined ; null outside
  let a = u.x, b = u.x, grown = true, on = false; const dy = (u.y - LANE_Y) / AOE_YSCALE;
  while (grown) {
    grown = false;
    for (const s of steps) { const w = Math.sqrt(Math.max(0, s.r * s.r - dy * dy)), lo = s.x - w, hi = s.x + w; if (w && lo < b + 1e-6 && hi > a - 1e-6 && (lo < a || hi > b)) { a = Math.min(a, lo); b = Math.max(b, hi); grown = on = true; } }
  }
  return on && u.x > a && u.x < b ? [a, b] : null;
}
function updateStrides(world, o, dt) {
  const V = CFG.vishnou, dir = o.side === 'left' ? 1 : -1, foes = foesOf(world, o.side).filter(u => !hasStatus(u, 'immuneRanged')), moving = new Set();
  o.wait -= dt;
  for (const s of o.steps) {
    if (s.fall > 0) {
      s.fall -= dt; if (s.fall > 0) continue;
      const inside = foes.map(u => [u, holyEdge([s], u)]).filter(q => q[1]);
      s.carried = inside.map(([u, e]) => ({ u: u, x: u.x, y: u.y, dx: clamp(dir > 0 ? e[1] : e[0], CATAPULT_X_MIN, CATAPULT_X_MAX) - u.x, dy: 0 }));
      for (const m of s.carried) applyStatus(m.u, { tag: 'vishnou', kind: 'emporte', rooted: true, disarmed: true, dur: V.slide });
      o.log.push({ k: 'step', i: o.steps.indexOf(s), ids: s.carried.map(m => m.u.id) });
    } else s.left -= dt;
    if (s.t < V.slide) { s.t += dt; slideUnits(s.carried, s.t, V.slide); for (const m of s.carried) moving.add(m.u); }
  }
  const holy = holySteps(o);
  for (const u of foes) {
    const e = !moving.has(u) && holyEdge(holy, u); if (!e) continue;
    const out = u.x - e[0] < e[1] - u.x ? e[0] : e[1]; u.x += clamp(out - u.x, -V.push * dt, V.push * dt);
  }
  if (o.phase === 'stride' && (o.wait <= 0 || !strideSpot(ownerOf(world, o), o, o.x))) { o.phase = 'hold'; o.wait = V.call; }
  if (o.phase === 'hold' && !o.called && o.steps.every(s => s.fall <= 0) && (o.gate != null || o.wait <= 0 || o.steps.length < 2)) callWaves(world, o);
  return o.phase === 'hold' && o.steps.every(s => s.left <= 0);
}

/* WEAPONS OF DURGA (docs/05, Svarga). Allies near one champion, of her rank or below, run to her (phase 'join') and melt into her ('arms'): she takes their life and the
 * damage of their blows, strikes faster for each, and several enemies at once, with the type of attack each fears most. Meanwhile they are out of play: `dead` for every rule, `away` for
 * the display (js3d/render3d.js), nobody is paid for them. Then they come back around her with the same share of life as she has left, or `spare` if she died. */
function alliesOf(world, p) { return world.units.filter(u => !u.dead && u.side === p.side); }
/* One creature with a body of its own: no platoon, no chosen dead, nobody in the middle of a great gesture or already tied to a power. */
function aloneInBody(world, u) { return u.squadLeader == null && !u.squad && !u.squareOn && !u.spectral && !u.bears && !u.held && !inGesture(u) && !u.constrictLock && !world.powers.some(o => o.ward === u.id || (o.wards && o.wards.includes(u.id)) || o.champion === u.id || (o.kind === 'durga' && o.ids.includes(u.id))); }
function mergersFor(world, p, u, idx) {
  const far = o => groundDist(o, u.x, u.y), rank = u.rankNum || 1, reach = powerDef(p, idx).radius;
  return alliesOf(world, p).filter(o => o !== u && (o.rankNum || 1) <= rank && far(o) <= reach && canMove(o) && aloneInBody(world, o)).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, atLevel(CFG.durga.allies, divinePowerLvl(p, idx)));
}
function armChampion(world, p, idx, x, y) {
  const u = nearestTo(alliesOf(world, p).filter(o => o.squadLeader == null && !o.squad && !o.spectral), x, y, CFG.durga.pick);
  if (!u) return { ok: false, why: 'Aucune de vos créatures à cet endroit' };
  const list = mergersFor(world, p, u, idx);
  if (!list.length) return { ok: false, why: 'Aucun allié proche de son rang ou en dessous' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  return addPower(world, p, idx, u.x, u.y, 'join', { champion: u.id, body: u, runs: list.map(o => ({ u: o, x: o.x, y: o.y })), ids: list.map(o => o.id), wait: CFG.durga.join, left: atLevel(CFG.durga.last, divinePowerLvl(p, idx)), life: 0, force: 0, might: 1 });
}
function updateArms(world, o, dt) {
  const D = CFG.durga, u = o.body;
  o.x = u.x; o.y = u.y;
  if (o.phase === 'join') {
    o.runs = o.runs.filter(r => !r.u.dead); o.ids = o.runs.map(r => r.u.id);
    if (u.dead || !o.runs.length) return true;
    o.wait -= dt; const k = clamp(1 - o.wait / D.join, 0, 1), e = k * k;
    for (const r of o.runs) { applyStatus(r.u, { tag: 'durga', kind: 'priere', rooted: true, disarmed: true, dur: 0.1 }); r.u.x = r.x + (u.x - r.x) * e; r.u.y = r.y + (u.y - r.y) * e; }
    if (o.wait > 0) return false;
    for (const r of o.runs) { const g = r.u; o.life += g.maxHp; o.force += fullBlow(g); u.maxHp += g.maxHp; u.hp += g.hp; g.dead = g.away = true; g.lent = u.id; if (g.projectile && g.range > (o.bow ? o.bow.range : u.range)) o.bow = g; }   // bow: the one that shoots the furthest, further than she does
    u.haste = D.haste * o.runs.length; o.phase = 'arms';
  }
  o.might = 1 + o.force / Math.max(1e-6, u.dmg); o.left -= dt;
  if (!u.dead && o.left > 0) return false;
  disarm(world, o); return true;
}
/* The end: each takes its body back. What is left of the common life is shared in proportion. */
function disarm(world, o) {
  const u = o.body, k = u.dead ? CFG.durga.spare : clamp(u.hp / u.maxHp, 0, 1), n = o.runs.length, h = CFG.separation.laneHalf, share = v => Math.max(1, Math.round(v * k));
  u.maxHp = Math.max(1, u.maxHp - o.life); u.haste = 0; if (!u.dead) u.hp = share(u.maxHp);
  o.runs.forEach((r, i) => {
    const g = r.u, a = (i + 0.5) / n * Math.PI * 2; g.dead = g.away = false; g.lent = null; g.hp = share(g.maxHp); g.atkTimer = Math.max(g.atkTimer, 0.3);
    g.x = u.x + SimMath.cos(a) * 16; g.y = clamp(u.y + SimMath.sin(a) * 16, LANE_Y - h, LANE_Y + h); world.units.push(g);
  });
}
/* The power that arms this creature now, if any. */
function armedBy(world, u) { return u.haste > 0 ? world.powers.find(o => o.kind === 'durga' && o.phase === 'arms' && o.champion === u.id) || null : null; }
const fullBlow = u => u.dmg * Math.max(1, u.heads || 0);   // all the heads on one prey
/* Her blow, skills included: each part of it is worth what it would be in the hands of the one it comes from. */
function armsCraft(world, o, u, prey) {
  const might = a => (a.skills ? skillMight(world, a, prey) : 1); let sum = u.dmg * might(u), all = u.dmg;
  for (const r of o.runs) { const g = r.u, n = fullBlow(g); g.x = u.x; g.y = u.y; sum += n * might(g); all += n; }
  return all > 0 ? sum / all : 1;
}
/* A blow of hers has landed: it does what the blows of each ally in her do, near or far (skills, venoms, grip of Cerberus, artefacts). What they do by killing stays theirs. */
function lendEffects(world, o, u, tgt) {
  for (const r of o.runs) {
    const g = r.u, body = !!tgt.creatureId; g.x = u.x; g.y = u.y;
    if (g.skills) {
      const raw = skill(g, 'raw'); g.blows = (g.blows || 0) + 1; if (body) skillHit(world, g, tgt); skillSpread(world, g, tgt); g.hidden = false;
      if (raw && body && o.lost > 0 && !u.dead) u.hp = Math.min(u.maxHp, u.hp + whole(u, 'mended', o.lost * raw.heal, 0));
    }
    if (g.tetany && body && !tgt.dead && tgt.rank !== 'legendaire') applyStatus(tgt, { tag: 'tetany:' + g.id, kind: 'tetany', rooted: true, disarmed: true, mode: 'fixed', dur: CFG.echidna.tetanyLeash, source: g });
    biteVenom(world, g, tgt); artefactMarks(world, g, tgt, g.dmg, g.attack, g.projectile);
  }
}
/* Every weapon strikes: after a blow that landed, one more enemy for each ally in her, the nearest first ; the weapon of one that shoots reaches as far as it does. */
function strikeAround(world, u, tgt, dmg) {
  const o = armedBy(world, u); if (!o) return; const D = CFG.durga, far = e => groundDist(e, u.x, u.y), near = u.range + D.reach;
  lendEffects(world, o, u, tgt);
  const foes = foesOf(world, u.side).filter(e => e !== tgt && e.hp > 0).sort((a, b) => far(a) - far(b) || a.id - b.id), list = [];
  for (const reach of o.runs.map(r => (r.u.projectile ? Math.max(near, r.u.range) : near)).sort((a, b) => a - b)) { const e = foes.find(q => !list.includes(q) && far(q) <= reach); if (e) list.push(e); }
  o.log.push({ k: 'sweep', to: list.concat(tgt).map(e => ({ id: e.id, x: e.x, y: e.y })) });
  for (const e of list) skillBlow(world, u, e, dmg * D.share);
}
const MORTAL_ATTACKS = ['contondant', 'perce', 'tranchant', 'magie', 'siege'];
/* Type of attack against armour ; with the weapons of all the gods (armed), the one it fears most. */
function blowMult(attack, armor, armed) { return armed ? Math.max(...MORTAL_ATTACKS.map(k => typeMult(k, armor))) : typeMult(attack, armor); }
/* Blows per second, the weapons of Durga included. */
function paceOf(u) { return u.atkSpeed * (1 + (u.haste || 0)); }

/* BOON OF BRAHMA (docs/05, Svarga). One creature nothing can hurt, except one type of attack: its flaw. A divine power never goes through, whatever the flaw. */
function grantBoon(world, p, idx, x, y) {
  const B = CFG.brahma, u = nearestTo(alliesOf(world, p), x, y, B.pick);
  if (!u) return { ok: false, why: 'Aucune de vos créatures à cet endroit' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const flaw = B.flaws[Math.floor(world.rng() * B.flaws.length)];
  fxFloat(u.x, u.y - 30, tr('Faille') + ' : ' + ATK_LABELS[flaw], '#ff9a7a');
  return addPower(world, p, idx, u.x, u.y, 'boon', { ward: u.id, body: u, flaw: flaw, left: atLevel(B.last, divinePowerLvl(p, idx)), beat: 0 });
}
function updateBoon(world, o, dt) { o.left -= dt; o.beat -= dt; o.x = o.body.x; o.y = o.body.y; return o.left <= 0 || o.body.dead; }
function boonOf(world, u) {
  if (!world.powers || !u.creatureId) return null;
  const head = platoonLeader(u);   // a formed platoon is one creature
  for (const o of world.powers) if (o.side === u.side && (o.kind === 'brahma' ? o.ward === u.id || head === o.body : o.wards && (o.wards.includes(u.id) || (head && o.wards.includes(head.id))))) return o;
  return null;
}
function boonHolds(world, u, attack) {   // true: this blow does nothing
  const o = boonOf(world, u); if (!o || o.flaw === attack || attack === 'toutes') return false;   // toutes: the weapons of Durga always find the flaw
  if (o.beat <= 0) { o.beat = CFG.brahma.beat; o.log.push({ k: 'refuse', id: u.id, x: u.x, y: u.y }); }
  return true;
}
/* Ranks II and III of this wonder: every creature of a zone, one flaw for all. Rank III (`back`) gives each blow back to the one who strikes, the blows that find the flaw too. */
function grantGrace(world, p, idx, x, y) {
  const d = powerDef(p, idx), B = CFG.brahma, lvl = divinePowerLvl(p, idx), rod = d.behavior === 'brahma_rod';
  const list = alliesOf(world, p).filter(u => groundDist(u, x, y) <= d.radius && !boonOf(world, u));
  if (!list.length) return { ok: false, why: 'Aucune de vos créatures à cet endroit' };
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const heads = list.map(platoonLeader).filter(Boolean), bodies = list.concat(heads.filter((u, i) => !list.includes(u) && heads.indexOf(u) === i));
  const flaw = B.flaws[Math.floor(world.rng() * B.flaws.length)], last = rod ? CFG.brahma_rod.last : atLevel(CFG.brahma_field.last, lvl);
  fxFloat(x, y - 30, tr('Faille') + ' : ' + ATK_LABELS[flaw], '#ff9a7a');
  return addPower(world, p, idx, x, y, 'boon', { wards: bodies.map(u => u.id), bodies: bodies, flaw: flaw, left: last, back: rod ? atLevel(CFG.brahma_rod.back, lvl) : 0, r: d.radius, beat: 0, ring: 0 });
}
function updateGrace(world, o, dt) { o.left -= dt; o.beat -= dt; o.ring -= dt; return o.left <= 0 || o.bodies.every(u => u.dead); }
/* The blow returns, with its own type and against the armour of the one who struck. A returned blow never returns again ; stone keeps the share the gods always spare. */
let returning = false;
function giveBack(world, o, u, from, amount, attack) {
  if (returning || from.dead || from.side === u.side || !(amount > 0)) return;
  returning = true;
  try {
    if (o.ring <= 0) { o.ring = CFG.brahma.beat; o.log.push({ k: 'back', id: u.id, x: u.x, y: u.y, X: from.x, Y: from.y }); }
    if (from.creatureId) skillBlow(world, u, from, amount * o.back, attack);
    else { const n = godsSpare(world, from, Math.round(amount * o.back), o); if (n > 0) damage(world, from, n, attack); }
  } finally { returning = false; }
}

/* Moves a list of { u, x, y, dx, dy } along its way, eased, t seconds after the start. */
function slideEase(t, dur) { const k = clamp(t / dur, 0, 1); return k * k * (3 - 2 * k); }
function slideUnits(list, t, dur) {
  const e = slideEase(t, dur);
  for (const m of list) if (!m.u.dead) { m.u.x = m.x + m.dx * e; m.u.y = m.y + m.dy * e; }
}
/* Everything that reacts to a wound really taken by a creature. */
function onWound(world, target, lost, attacker) { shareWound(world, target, lost); swellWaters(world, target, lost, attacker); }
/* Where a targeted power would fall, for the reticle: { x, y, r }. */
function powerSpot(world, p, idx, x, y) {
  const d = powerDef(p, idx), u = d.behavior === 'vajra' ? vajraTarget(world, p, x, y) : null;
  if (d.behavior === 'tandava') return { x: clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), y: LANE_Y, r: d.radius, r0: CFG.tandava.radii[0] };   // widest and first fire
  if (d.behavior === 'vishnou') {
    const o = activePower(world, p.side, 'vishnou', p.seat), on = o && stepAt(o, x);
    return on ? { x: on.x, y: LANE_Y, r: on.r } : strideSpot(p, o, x) || { x: x, y: y, r: 8 };
  }
  if (['discorde', 'durga', 'brahma'].includes(d.behavior)) {   // laid on one creature: an enemy for the apple, else an ally
    const one = nearestTo(d.behavior === 'discorde' ? foesOf(world, p.side) : alliesOf(world, p), x, y, CFG[d.behavior].pick);
    return one ? { x: one.x, y: one.y, r: d.radius } : { x: x, y: y, r: 8 };
  }
  if (d.behavior === 'ra_zenith') return Object.assign(sunSpot(x, y), { r: d.radius });
  if (d.behavior === 'agni' || d.behavior === 'pesee') return { x: clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), y: LANE_Y, r: d.radius };
  return u ? { x: u.x, y: u.y, r: d.radius } : { x: x, y: y, r: d.behavior === 'vajra' ? 8 : d.radius };
}

/* Harmony of the spheres (docs/01): each side starts with a sounding object in its Sanctuary, in two fragments (p.fragments). The player lays them on buildings.
 * fragment: { b: id of the building that carries it, 0 = the Sanctuary ; wake: seconds before it can break ; spent }. A sphere under way lives in world.powers, but nobody casts it. Swept creatures bring their bounty. */
const newFragments = () => [0, 1].map(() => ({ b: 0, wake: 0, spent: false }));
function fragmentAt(p, id) { return (p.fragments && p.fragments.find(f => !f.spent && f.b === id)) || null; }
const carriesFragment = (b, p) => !!b && !b.dead && !p.guest && owns(p, b) && (b.type === 'recruit' || b.type === 'tower');
/* b = null: back to the Sanctuary. */
function canLayFragment(world, p, i, b) {
  const f = p.fragments && p.fragments[i];
  if (!f || !fullGame(world) || (b && !carriesFragment(b, p))) return { ok: false };
  if (f.spent) return { ok: false, why: 'Ce fragment est déjà brisé' };
  if (f.b === (b ? b.id : 0)) return { ok: false, why: 'Ce fragment est déjà ici' };
  if (b && fragmentAt(p, b.id)) return { ok: false, why: 'Ce bâtiment porte déjà un fragment' };
  return { ok: true };
}
function layFragment(world, p, i, b) {
  const r = canLayFragment(world, p, i, b); if (!r.ok) return r;
  const f = p.fragments[i]; f.b = b ? b.id : 0; f.wake = CFG.harmony.wake; return { ok: true };
}
function sphereReach(world, side, x, y, r) { return world.units.filter(u => !u.dead && u.side !== side && groundDist(u, x, y) <= r); }
function breakFragment(world, p, f, x, y) {
  world.powers.push({ id: _uid++, kind: 'harmonie', side: p.side, i: p.fragments.indexOf(f), x: x, y: y, b: f.b, phase: 'charge', t: 0, front: 0, log: [] });
  f.spent = true; addShake(4);
}
const fragmentHome = (f) => { f.b = 0; f.wake = CFG.harmony.wake; };
/* A building brought down: its fragment breaks if it is awake and an enemy is within reach, else it goes back to the Sanctuary. */
function fragmentFalls(world, b) {
  const p = world.players[b.side], f = fragmentAt(p, b.id); if (!f) return;
  if (fullGame(world) && !knellPhase(world) && f.wake <= 0 && sphereReach(world, p.side, b.x, b.y, CFG.harmony.radius).length) breakFragment(world, p, f, b.x, b.y); else fragmentHome(f);
}
/* The blow that would bring a Sanctuary under one of the thresholds stops there if a fragment awake is kept inside. Each threshold counts once. */
function fragmentAtSanctuary(world, sanc, dealt) {
  const p = world.players[sanc.side]; if (!p || !p.fragments || !fullGame(world) || knellPhase(world)) return false;
  for (const at of CFG.harmony.at) {
    const floor = sanc.maxHp * at; if (p.rung.includes(at) || sanc.hp < floor || sanc.hp - dealt >= floor) continue;
    p.rung.push(at); const f = p.fragments.find(k => !k.spent && !k.b && k.wake <= 0); if (!f) continue;
    breakFragment(world, p, f, sanc.x, sanc.y); sanc.hp = floor; return true;
  }
  return false;
}
function updateHarmony(world, o, dt) {
  const H = CFG.harmony; o.t += dt;
  if (o.phase === 'charge') { if (o.t < H.charge) return false; o.t -= H.charge; o.phase = 'run'; }
  const q = Math.min(1, o.t / H.spread); o.front = H.radius * (1 - (1 - q) * (1 - q));   // fast, then slower
  for (const u of sphereReach(world, o.side, o.x, o.y, o.front)) { o.log.push({ k: 'hit', id: u.id, x: u.x, y: u.y }); const gold = bountyOf(u); u.faded = true; u.hp = 0; handleDeath(world, u); if (gold) payBounty(world, u, gold); }
  return q >= 1;
}
function updateFragments(world, dt) {
  for (const side of ['left', 'right']) if (!world.players[side].away) for (const f of world.players[side].fragments || []) if (f.wake > 0) f.wake = Math.max(0, f.wake - dt);
}

/* Table of the powers that live in world.powers, by behavior. cast = first step (pays, may refuse) ; next = second step, free, if any ;
 * aim = the second step is a click on the ground too ; light = for a toggle, called by toggleDivine ; step(world, power, dt) returns true when the power is over ; busy = the second step is not available now. */
const TWO_STEP = {
  thorfall:  { cast: dropHammer, step: updateDrop, busy: () => true, note: o => o.phase === 'stuck' ? Math.ceil(o.left) + ' s' : '' },
  thorchain: { cast: dropHammer, step: updateDrop, busy: () => true, note: o => o.phase === 'stuck' ? Math.ceil(o.left) + ' s' : '' },
  mjolnir:  { cast: throwHammer,  next: recallHammer,  step: updateHammer, label: 'Rappel',   busy: o => o.recall || o.phase === 'back' },
  elus:     { cast: openValhalla, next: sendChosen,    step: updateChosen, label: 'Renvoyer', busy: o => o.phase !== 'open' || !o.souls, note: o => o.souls + ' / ' + o.cap },
  vajra:    { cast: castVajra,    step: updateVajra, busy: () => true, note: o => o.phase === 'coil' ? Math.ceil(o.left) + ' s' : '' },
  agni:     { cast: lightPyre,    step: updatePyre,  busy: () => true, note: o => Math.ceil(o.left) + ' s' },
  pesee:    { light: raiseScales, step: updateScales },
  pesee_each: { light: raiseScales, step: updateScales },
  pesee_line: { light: raiseScales, step: updateScales },
  crue:     { light: openFlood,   step: updateFlood },
  tandava:  { cast: startDance,   next: beatDrum,    step: updateDance,  label: 'Frapper',  busy: o => !dancing(o), note: o => o.beat + ' / ' + (CFG.tandava.radii.length - 1) },
  gleipnir: { cast: bindFoes,     next: tightenRibbon, step: updateRibbon, label: 'Serrer',   busy: o => o.phase !== 'bound' },
  discorde: { cast: throwApple,   step: updateQuarrel, busy: () => true, note: o => o.phase === 'quarrel' ? Math.ceil(o.left) + ' s' : '' },
  sekhmet:  { light: lightFury,   step: updateFury },
  vishnou:  { cast: firstStride,  next: nextStride,  step: updateStrides, label: o => o.phase === 'stride' ? 'Pas suivant' : 'Choisir le pas', aim: true, placing: o => o.phase === 'stride' || !o.called, busy: o => o.phase !== 'stride' && holySteps(o).length < 2, note: o => o.phase === 'stride' ? o.steps.length + ' / ' + CFG.vishnou.radii.length : Math.ceil(Math.max(0, ...o.steps.map(s => s.left))) + ' s' },
  durga:    { cast: armChampion,  step: updateArms,  busy: () => true, note: o => Math.ceil(o.left) + ' s' },
  brahma:   { cast: grantBoon,    step: updateBoon,  busy: () => true, note: o => Math.ceil(o.left) + ' s' },
  brahma_field: { cast: grantGrace, step: updateGrace, busy: () => true, note: o => Math.ceil(o.left) + ' s' },
  brahma_rod: { cast: grantGrace, step: updateGrace, busy: () => true, note: o => Math.ceil(o.left) + ' s' },
  ra_zenith: { cast: raiseSun,    next: moveSun,     step: updateSun,   label: 'Diriger', aim: true, placing: o => o.phase !== 'back', busy: o => o.phase === 'back', note: o => o.phase === 'burn' ? Math.ceil(o.left) + ' s' : '…' },
  harmonie: { light: () => {},    step: updateHarmony },   // a broken fragment (breakFragment): it has no recharge
};
function payPower(p, idx) {
  if (costless(p)) return true;
  const cost = divineCost(p, idx); if (p.faveur < cost) return false;
  p.faveur -= cost; return true;
}
/* For the UI: { label, busy, note, aim } while the power is running, else null. No label = no second step, only the note. */
function secondStep(world, p, idx) {
  const S = TWO_STEP[powerDef(p, idx).behavior], o = S && !S.light && activePower(world, p.side, powerDef(p, idx).behavior, p.seat);
  if (!o && HAMMERS.includes(powerDef(p, idx).behavior) && powerUnlocked(p, idx) && p.powerCd[idx] <= 0 && hammerOut(world, p.side, p.seat)) return { busy: true, note: '' };   // Thor has only one hammer
  return o ? { label: S.aim && S.busy(o) ? undefined : typeof S.label === 'function' ? S.label(o) : S.label, busy: S.busy(o), note: S.note ? S.note(o) : '', aim: !!S.aim, placing: !!S.placing && S.placing(o) } : null;
}
function updatePowers(world, dt) {
  for (const o of world.powers.slice()) {
    if (o.held || !TWO_STEP[o.kind].step(world, o, dt)) continue;   // held: a dance led by the challenge of Shiva (js/feats.js)
    world.powers.splice(world.powers.indexOf(o), 1);
    const p = ownerOf(world, o); if (!TWO_STEP[o.kind].light && !costless(p)) { const i = p.cards ? laidRank(p, o.idx) : o.idx; p.powerCd[i] = divineCooldownVal(p, i); }   // recharge starts once it is over ; the next rank may have been laid meanwhile
  }
}

function castDivine(world, p, idx, x, y) {
  idx = idx | 0;
  const d = powerDef(p, idx);
  if (d && d.mode === 'toggle' && d.targeted) return toggleDivine(world, p, idx, x, y);   // lit where the player points
  const two = d && TWO_STEP[d.behavior];
  if (two && world.war && castElsewhere(world, p, d.behavior)) return { ok: false, why: 'Pouvoir déjà en cours' };
  if (two && activePower(world, p.side, d.behavior, p.seat)) return two.next ? two.next(world, p, x, y) : { ok: false, why: 'Pouvoir déjà en cours' };
  if (!d || !powerUnlocked(p, idx)) return { ok: false, why: 'Pouvoir verrouillé' };
  if (d.mode === 'toggle') return { ok: false, why: 'Pouvoir à bascule (utiliser toggleDivine)' };   // non ciblé, géré par toggleDivine/updateToggles
  const dbg = costless(p);                             // debug : ni cooldown ni coût en Faveur
  if (!dbg && p.powerCd[idx] > 0) return { ok: false, why: 'Pouvoir en recharge' };
  if (two) return two.cast(world, p, idx, x, y);   // pays by itself ; the recharge comes at the end
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  if (!dbg) p.powerCd[idx] = divineCooldownVal(p, idx);
  const dmg = divineDmgVal(p, idx), R = d.radius, side = p.side, cast = { cap: d.baseCap, taken: {}, whole: !!d.whole };
  if (d.behavior === 'foudre') {                      // Foudre de Zeus : éclair unique, critique (rouge) dès le niv 3
    const crit = divinePowerLvl(p, idx) >= 3;
    queueStrike(world, side, x, y, crit ? dmg * 2 : dmg, crit ? R * 1.5 : R, crit, 0, cast);
  } else if (d.behavior === 'orage') {                // Orage de Zeus : 3 éclairs sur le pourtour, puis le dernier critique pile au centre
    let t = 0;                                        // délai cumulé : intervalle aléatoire 0,3–0,7 s entre éclairs successifs
    for (let i = 0; i < 4; i++) {
      if (i > 0) t += rr(world.rng, 0.3, 0.7);
      const last = (i === 3);
      let bx = x, by = y;                             // dernier éclair (critique) : pile au centre de la zone visée
      if (!last) {                                    // les 3 premiers : sur le pourtour de la zone (rayon R)
        const a = world.rng() * Math.PI * 2, rad = R * (0.85 + world.rng() * 0.15);
        bx = x + SimMath.cos(a) * rad; by = y + SimMath.sin(a) * rad * AOE_YSCALE;   // Y aplati → zone en disque au sol
      }
      queueStrike(world, side, bx, by, last ? dmg * 2 : dmg, last ? R * 1.5 : R, last, t, cast);
    }
  } else if (d.behavior === 'tempete') {              // Tempête de Zeus : 12 éclairs étalés sur le quadrillage, puis 13e COUP = salve finale de 13 éclairs critiques sur tout le quadrillage
    const boltR = powerDef(p, powerIdx(p, 'foudre')).radius, pc = d.critChance || 0.2, G = TEMPEST_GRID;   // chaque éclair = une mini-Foudre ; dmg = celui de la Tempête
    let t = 0;                                        // intervalle aléatoire 0,12–0,32 s entre éclairs (barrage)
    for (let i = 0; i < G.length - 1; i++) {          // coups 1 à 12 : éclairs individuels, jamais voisins, crit aléatoire (critChance)
      if (i > 0) t += rr(world.rng, 0.12, 0.32);
      const gp = G[i], bx = x + gp.x * R, by = y + gp.y * R * AOE_YSCALE;   // Y aplati → quadrillage en disque au sol
      const crit = world.rng() < pc;
      queueStrike(world, side, bx, by, crit ? dmg * 2 : dmg, crit ? boltR * 1.5 : boltR, crit, t, cast);
    }
    t += rr(world.rng, 0.4, 0.55);                    // 13e COUP (finale) : tout le quadrillage frappé quasi d'un coup, TOUS critiques
    for (let i = 0; i < G.length; i++) {
      const gp = G[i], bx = x + gp.x * R, by = y + gp.y * R * AOE_YSCALE;   // Y aplati → quadrillage en disque au sol
      queueStrike(world, side, bx, by, dmg * 2, boltR * 1.5, true, t + i * 0.02, cast);
    }
  } else if (d.behavior === 'tsunami') {              // Colère de Poséidon : vague qui balaie le couloir, du sanctuaire allié vers l'ennemi (cible ignorée)
    const sanc = p.sanctuaire, dir = side === 'left' ? 1 : -1, reach = waveReach(divinePowerLvl(p, idx));   // how far it goes depends on its level
    world.waves.push({ side: side, x: sanc.x, dir: dir, end: sanc.x + (world.players[opposite(side)].sanctuaire.x - sanc.x) * reach, full: reach >= 1, hit: {}, carried: [] });
    sfxCombat('power', 'tsunami', sanc.x);
  }
  return { ok: true, behavior: d.behavior };
}

/* Protection de Rê — rayon solaire auto-ciblant. Géométrie qui fait foi (sim + rendu) :
 * centre = centre du Sanctuaire (y = LANE_Y ; l'apex de la pyramide est un détail de rendu 3D),
 * portée = disque (sol+air) de rayon raRange autour de ce centre, croissant avec le niveau. */
function raCenter(side, p) { if (p && p.raAt) return p.raAt; if (p && p.perch && raPerched(p)) return p.perch; const sx = side === 'left' ? 20 : MAP_W - 20; return { x: sx, y: LANE_Y }; }   // raAt: his boat, in his challenge (js/feats.js)
/* Ranks I and II of the wonder of Ra share one beam (docs/05, Khemet): that of the rank lit, else of the highest one laid. */
const RA_BEAMS = ['ra_perch', 'ra_burn'];
function isRa(d) { return RA_BEAMS.includes(d.behavior); }
function raIdx(p) {
  const held = RA_BEAMS.map(k => powerIdx(p, k)).filter(i => i >= 0), i = held.find(k => p.toggles[k]);
  if (i != null) return i; const open = held.find(k => powerUnlocked(p, k)); return open != null ? open : Math.max(0, powerIdx(p, 'ra_burn'));
}
const raLit = (p) => { const i = raIdx(p); return p.toggles[i] && isRa(powerDef(p, i)) ? i : -1; };
const raPerched = (p) => powerDef(p, raIdx(p)).behavior === 'ra_perch';
function raRange(p) { const R = CFG.raProtection; return R.baseRange + (divinePowerLvl(p, raIdx(p)) - 1) * (p.godLvl ? CFG.god.raRange : R.rangePerLvl); }
function raDrain(p, idx) { const R = CFG.raProtection, i = idx == null ? raIdx(p) : idx; return thrift(p, i) * (R.drainBase + (divinePowerLvl(p, i) - 1) * R.drainPerLvl + wornOf(p, i) * (powerDef(p, i).rise || 0)); }
function raManualUnlocked(p) { return raPerched(p) || divinePowerLvl(p, raIdx(p)) >= CFG.raProtection.manualReqLvl; }
/* « Lourdeur » de la visée manuelle : taux de rattrapage (1/s) du point visé vers le curseur.
 * Faible au déblocage (manualReqLvl) → le pyramidion pivote lentement ; croît avec le niveau et devient
 * INSTANTANÉ au niveau ultime (maxLvl). Utilisé par l'UI en lerp framerate-indépendant k = 1 − e^(−rate·dt).
 * Renvoie Infinity = contrôle instantané. */
function raAimRate(p) {
  const R = CFG.raProtection, lvl = divinePowerLvl(p, raIdx(p)), maxLvl = CFG.powerUp.maxLvl;
  if (lvl >= maxLvl || raPerched(p)) return Infinity;                        // niveau ultime : le curseur est suivi à l'instant
  const span = Math.max(1, (maxLvl - 1) - R.manualReqLvl);   // manualReqLvl (lourd) → maxLvl-1 (quasi instant)
  const t = clamp((lvl - R.manualReqLvl) / span, 0, 1);
  return R.aimRateBase + t * (R.aimRateTop - R.aimRateBase);
}
/* Clampe un point monde {x,y} au disque de portée autour du Sanctuaire (réutilisable par l'UI). */
function raClampToRange(p, x, y) {
  const c = raCenter(p.side, p), rng = raRange(p);
  const dx = x - c.x, dy = y - c.y, d = SimMath.hypot(dx, dy);
  if (d <= rng || d === 0) return { x: x, y: y };
  const k = rng / d; return { x: c.x + dx * k, y: c.y + dy * k };
}
/* Bascule le mode manuel du rayon de Rê (gated au niveau manualReqLvl). { ok, manual, why? }. */
function toggleRaManual(world, p) {
  if (!raManualUnlocked(p)) return { ok: false, manual: p.raManual, why: 'Contrôle manuel verrouillé (niveau insuffisant)' };
  p.raManual = !p.raManual;
  return { ok: true, manual: p.raManual };
}

/* État du rayon de Rê pour l'UI (FX charge vs flux). */
function raCharging(p) { return p.raPhase === 'charge'; }
function raFiring(p) { return p.raPhase === 'fire'; }
/* Fraction de charge (0 au début → 1 juste avant le flux), pour l'intensité de la montée d'énergie. */
function raChargeFrac(p) {
  if (p.raPhase !== 'charge') return p.raPhase === 'fire' ? 1 : 0;
  const dur = CFG.raProtection.chargeDur;
  if (dur <= 0) return 1;
  return clamp(1 - p.raPhaseT / dur, 0, 1);
}
/* Point actuellement visé par le rayon ({x,y} clampé à la portée) ou null si aucune cible/visée.
 * Auto = ennemi le plus proche du CENTRE du Sanctuaire dans la portée (départage déterministe par id).
 * Manuel (déverrouillé) = p.raAim clampé au disque de portée. Réutilisable par l'UI (sim = source de vérité). */
function raTargetPoint(world, p) {
  if (raPerched(p) && p.perch && p.perch.fly) return null;   // no beam while the capstone is on its way
  const c = raCenter(p.side, p), rng = raRange(p);
  if (p.raManual && raManualUnlocked(p)) {
    if (!p.raAim) return null;
    return raClampToRange(p, p.raAim.x, p.raAim.y);
  }
  let best = null, bd = 1e9;
  for (const u of world.units) {
    if (u.dead || u.side === p.side) continue;
    const dd = SimMath.hypot(u.x - c.x, u.y - c.y);
    if (dd > rng) continue;
    if (dd < bd - 1e-6 || (Math.abs(dd - bd) <= 1e-6 && best && u.id < best.id)) { bd = dd; best = u; }
  }
  return best ? { x: best.x, y: best.y } : null;
}

/* A toggle goes out, whatever the reason: the player, no Favour left, the power lost. One with a `cooldown` (the Weighing) recharges before it can be lit again. */
function putOut(p, idx) {
  p.toggles[idx] = false;
  if (powerDef(p, idx).cooldown && !costless(p)) p.powerCd[idx] = divineCooldownVal(p, idx);
}

/* Bascule d'un pouvoir mode:'toggle'. (x, y) = point visé, pour un pouvoir `targeted` seulement. Renvoie { ok, active, why? }.
 * Refuse l'ALLUMAGE si le pouvoir est verrouillé, en recharge (putOut) ou si la Faveur ne couvre pas ~1 s de drain
 * (sauf debug). L'extinction est toujours permise. L'UI lit ensuite p.toggles[idx]. */
function toggleDivine(world, p, idx, x, y) {
  idx = idx | 0;
  const d = powerDef(p, idx);
  if (!d || d.mode !== 'toggle') return { ok: false, why: "Pouvoir non bascule" };
  if (p.toggles[idx]) {   // extinction libre
    putOut(p, idx);
    if (isRa(d)) { p.raPhase = 'idle'; p.raPhaseT = 0; }
    return { ok: true, active: false };
  }
  if (!powerUnlocked(p, idx)) return { ok: false, active: false, why: 'Pouvoir verrouillé' };
  const dbg = costless(p);
  if (!dbg && p.powerCd[idx] > 0) return { ok: false, active: false, why: 'Pouvoir en recharge' };
  if (!dbg && p.faveur < toggleFloor(p, idx)) return { ok: false, active: false, why: 'Pas assez de Faveur' };   // au moins ~1 s de drain
  const own = TWO_STEP[d.behavior];
  if (own && d.targeted && x == null) return { ok: false, active: false, why: 'Choisissez une cible' };
  p.toggles[idx] = true;
  if (own) { for (const o of world.powers) if (o.kind === d.behavior && o.side === p.side) o.closed = true; own.light(world, p, idx, x, y); }
  if (isRa(d)) { for (const k of RA_BEAMS) { const i = powerIdx(p, k); if (i >= 0 && i !== idx) p.toggles[i] = false; } p.raPhase = 'idle'; p.raPhaseT = 0; }   // (re)part au repos : cherche une cible dès le prochain pas
  return { ok: true, active: true };
}
/* The next rank of a lit toggle has just been laid on it (layPower, js/cards.js): it goes on, in its own shape. */
function relight(world, p, was, idx) {
  const d = powerDef(p, idx), own = TWO_STEP[d.behavior]; p.toggles[was] = false; p.toggles[idx] = d.mode === 'toggle';
  if (p.toggles[idx] && own && own.light && !d.targeted) own.light(world, p, idx);
}

/* Tick par pas des pouvoirs à bascule actifs d'un joueur (appelé dans updateWorld) :
 * désactivation si redevenu indisponible, drain de Faveur + auto-coupure à 0, et logique propre à chaque aura.
 * Drain : Osiris (et toute aura générique) draine en CONTINU tant qu'actif ; Rê ne draine que pendant son flux
 * (géré dans raTick), donc il est exclu du drain générique en tête de boucle. */
function updateToggles(world, p, dt) {
  const powers = powersOf(p), dbg = costless(p);
  if (p.perch) updatePerch(world, p, dt);
  if (p.fury > 0 && litPower(p, 'sekhmet') < 0) p.fury = Math.max(0, p.fury - dt);
  for (let i = 0; i < powers.length; i++) {
    const d = powers[i];
    if (d.rise) wear(p, i, dt);
    if (d.mode !== 'toggle' || !p.toggles[i]) continue;
    if (!powerUnlocked(p, i)) { putOut(p, i); continue; }   // pouvoir redevenu indisponible (ex. perte) → coupe proprement
    if (isRa(d)) { raTick(world, p, i, dt, dbg); continue; }   // Rê : drain conditionnel géré dans raTick
    if (isScales(d) && scalesIdle(world, p)) continue;
    // Autres bascules (ex. Osiris) : drain de Faveur continu tant qu'actif, auto-coupure à 0.
    if (!dbg) {
      p.faveur -= toggleDrain(p, i) * dt;
      if (p.faveur <= 0) {   // auto-désactivation
        p.faveur = 0; putOut(p, i);
        for (const o of world.powers) if (o.side === p.side && o.seat === p.seat && o.kind === d.behavior && !o.closed) o.starved = true;
        continue;
      }
    }
    if (d.behavior === 'osiris_ward') burnAround(world, p, dt);
  }
}

/* Protection de Rê (slot 0) : machine à états par pas (idle → charge → fire).
 * - charge (chargeDur) : pur télégraphe INITIAL, ni dégâts ni drain ; joué seulement à l'entrée en combat
 *                        (idle → fire) ; abandon vers idle si la cible disparaît avant la fin de la charge.
 * - fire   (SANS durée fixe) : FLUX CONTINU. DoT (dps = divineDmgVal, en dégâts/seconde) aux ennemis dans
 *                        aoeRadius du point visé, ET drain de Faveur (raDrain). RE-CIBLAGE TRANSPARENT : si
 *                        la cible courante meurt mais qu'une autre est en portée, on RESTE en fire (pas de
 *                        re-charge). Quitte fire seulement si : plus aucune cible en portée → idle ; ou
 *                        Faveur ≤ 0 → coupure du toggle (→ idle). raPhaseT n'est plus borné en fire.
 * Le drain ne court QUE pendant 'fire' (la Faveur se régénère en idle/charge/repos). */
function raTick(world, p, i, dt, dbg) {
  const R = CFG.raProtection;
  if (p.raPhase === 'idle') {
    if (raTargetPoint(world, p)) {
      p.raPhase = 'charge'; p.raPhaseT = R.chargeDur;
      // SFX montée d'énergie : entrée en combat seulement (pas de re-charge entre deux cibles), camp humain.
      if (!p.isAI) sfxCombat('raCharge');
    }
    return;
  }
  if (p.raPhase === 'charge') {
    if (!raTargetPoint(world, p)) { p.raPhase = 'idle'; p.raPhaseT = 0; return; }   // cible perdue avant la fin → re-télégraphe au prochain engagement
    p.raPhaseT -= dt;
    if (p.raPhaseT <= 0) {
      p.raPhase = 'fire'; p.raPhaseT = 0; p.raDmgT = 0;   // entrée dans le flux continu : repart l'accumulateur de dégâts à zéro
      // SFX faisceau solaire : boucle SOUTENUE pilotée par état chaque frame depuis les boucles de rendu
      // (Sound.raBeam(raFiring(player()))), pas ici — ainsi elle s'arrête fidèlement à la fin du flux.
    }
    return;
  }
  // p.raPhase === 'fire' — flux CONTINU, sans durée fixe.
  const pt = raTargetPoint(world, p);
  if (!pt) { p.raPhase = 'idle'; p.raPhaseT = 0; return; }   // plus aucune cible en portée → idle (re-télégraphe au prochain engagement)
  // Drain de Faveur (raDrain monte avec le niveau) — uniquement pendant le flux.
  if (!dbg) {
    p.faveur -= raDrain(p) * dt;
    if (p.faveur <= 0) { p.faveur = 0; p.toggles[i] = false; p.raPhase = 'idle'; p.raPhaseT = 0; return; }
  }
  // Flux : DoT appliqué par petits pas FIXES de dmgTick (montant = dps × dmgTick), PAS par frame.
  // Indépendant du framerate (accumulateur) et évite l'inflation du plancher Math.max(1,…) de damage() quand dps×dt → ~0.
  // dps = divineDmgVal(p, i) interprété en DÉGÂTS PAR SECONDE ; monte avec le niveau. Re-ciblage transparent :
  // raTargetPoint suit l'ennemi le plus proche (auto) ou raAim clampé (manuel), donc la mort d'une cible
  // bascule sans couture sur la suivante tant qu'elle est en portée — on reste en fire.
  const dps = divineDmgVal(p, i);
  const chunk = dps * R.dmgTick, r2 = R.aoeRadius * R.aoeRadius;
  p.raDmgT += dt;
  while (p.raDmgT >= R.dmgTick) {
    p.raDmgT -= R.dmgTick;
    for (const u of world.units) {
      if (u.dead || u.side === p.side) continue;
      const dx = u.x - pt.x, dy = u.y - pt.y;
      if (dx * dx + dy * dy <= r2) damage(world, u, chunk, 'magie');
    }
  }
  // FX du flux (faisceau soutenu) = ressort de l'UI : elle lit raFiring(p)/raTargetPoint(world,p) — pas de FX ici.
}

/* THE CAPSTONE OF RA (docs/05, Khemet), rank II: it flies to one of the player's towers, and the beam starts from there. Free ; no beam on the way. b = null: back to the pyramid, where it also goes if its tower falls. */
const raHome = (p) => ({ x: p.side === 'left' ? 20 : MAP_W - 20, y: LANE_Y });
function movePerch(world, p, b) {
  const i = powerIdx(p, 'ra_perch'); if (i < 0 || !powerUnlocked(p, i)) return { ok: false, why: 'Pouvoir verrouillé' };
  if (b && (b.type !== 'tower' || b.dead || !owns(p, b) || !world.buildings.includes(b))) return { ok: false, why: 'Choisissez une de vos tours' };
  const q = p.perch || (p.perch = Object.assign(raHome(p), { b: 0, fly: false, way: 0 }));
  if (q.b === (b ? b.id : 0)) return { ok: false, why: 'Le pyramidion est déjà ici' };
  q.b = b ? b.id : 0; takeOff(q, b || raHome(p)); return { ok: true, perch: true };
}
function takeOff(q, to) { q.fly = true; q.way = Math.max(1, SimMath.hypot(to.x - q.x, to.y - q.y)); q.to = { x: to.x, y: to.y }; }
function updatePerch(world, p, dt) {
  const q = p.perch, b = q.b ? world.buildings.find(e => e.id === q.b && !e.dead) : null;
  if (q.b && !b) { q.b = 0; takeOff(q, raHome(p)); }
  const to = b || raHome(p), dx = to.x - q.x, dy = to.y - q.y, d = SimMath.hypot(dx, dy), step = CFG.ra_perch.speed * dt;
  if (!q.fly || d <= step) { q.x = to.x; q.y = to.y; q.fly = false; return; }   // landed: it follows a tower that is moved
  q.x += dx / d * step; q.y += dy / d * step;
}

/* THE ZENITH OF RA (docs/05, Khemet), rank III. The capstone climbs above the road ('rise'), then burns what is right under it ('burn'), for a while or until the Favour runs out, and leaves ('back').
 * Each click gives it a new place to go to, slowly. Stone suffers less, within the cap of the spell and what the gods always spare. */
const sunSpot = (x, y) => ({ x: clamp(x, CATAPULT_X_MIN, CATAPULT_X_MAX), y: clamp(y, LANE_Y - CFG.ra_zenith.wide, LANE_Y + CFG.ra_zenith.wide) });
function sunDrain(p, idx) { return CFG.ra_zenith.drain * thrift(p, idx); }
function raiseSun(world, p, idx, x, y) {
  const Z = CFG.ra_zenith, d = powerDef(p, idx), from = p.perch || raHome(p);
  if (!payPower(p, idx)) return { ok: false, why: 'Pas assez de Faveur' };
  const to = sunSpot(x, y), up = Z.rise + SimMath.hypot(to.x - from.x, to.y - from.y) / CFG.ra_perch.speed;   // it climbs towards the first place it is given, and lights up once it is over it
  return addPower(world, p, idx, from.x, from.y, 'rise', { to: to, up: up, pace: SimMath.hypot(to.x - from.x, to.y - from.y) / up, home: !p.perch || !p.perch.b, left: atLevel(Z.last, divinePowerLvl(p, idx)), t: 0, tick: 0, stone: 0, r: d.radius, dps: divineDmgVal(p, idx), cap: d.baseCap, taken: {} });
}
function moveSun(world, p, x, y) {
  const o = activePower(world, p.side, 'ra_zenith', p.seat); if (!o || o.phase === 'back') return { ok: false, why: 'Le pyramidion est déjà reparti' };
  o.to = sunSpot(x, y); return { ok: true, behavior: 'ra_zenith', next: true };
}
/* The player calls it back, to keep the Favour that is left. */
function lowerSun(world, p) {
  const o = activePower(world, p.side, 'ra_zenith', p.seat); if (!o || o.phase === 'back') return { ok: false };
  o.phase = 'back'; o.t = 0; return { ok: true };
}
function updateSun(world, o, dt) {
  const Z = CFG.ra_zenith, p = ownerOf(world, o); o.t += dt;
  if (o.phase === 'back') return o.t >= Z.back;
  const glide = (pace) => { const dx = o.to.x - o.x, dy = o.to.y - o.y, d = SimMath.hypot(dx, dy), step = pace * dt; if (d <= step) { o.x = o.to.x; o.y = o.to.y; } else { o.x += dx / d * step; o.y += dy / d * step; } };
  if (o.phase === 'rise') { glide(Math.max(o.pace, Z.speed)); if (o.t >= o.up) { o.phase = 'burn'; o.t = 0; } return false; }
  if (!costless(p)) { p.faveur = Math.max(0, p.faveur - sunDrain(p, o.idx) * dt); if (p.faveur <= 0) o.left = 0; }
  o.left -= dt; if (o.left <= 0) { o.phase = 'back'; o.t = 0; return false; }
  glide(Z.speed);
  for (o.tick += dt; o.tick >= Z.tick; o.tick -= Z.tick) for (const u of world.units.slice()) if (!u.dead && u.side !== o.side && groundDist(u, o.x, o.y) <= o.r) damage(world, u, o.dps * Z.tick, 'magie');
  for (o.stone += dt; o.stone >= Z.beat; o.stone -= Z.beat) {
    const foe = world.players[opposite(o.side)].sanctuaire, hurt = Math.round(o.dps * Z.stone * Z.beat);
    for (const b of world.buildings.concat(foe)) if (!b.dead && b.hp > 0 && b.side !== o.side && groundDist(b, o.x, o.y) <= o.r) strikeStone(world, b, hurt, o);
  }
  return false;
}

/* --- Artefacts (docs/18, ARTEFACTS in js/data.js) ---
 * A dwelling carries one (b.artefact, a card of js/cards.js) ; every creature of its lineage born while it stands gets it (u.artefacts, ids). */
function artefactsOf(world, side, creatureId, seat) {   // seat: with allies, only the dwellings of this player
  const out = [];   // the same one twice counts once
  for (const b of world.buildings) if (b.artefact && !b.dead && b.side === side && (seat == null || b.seat === seat) && b.creatureId === creatureId && out.indexOf(b.artefact.ref) < 0) out.push(b.artefact.ref);
  return out;
}
/* The rule `key` of the artefacts of a creature (shotGuard, venom, splash), or undefined. */
function artefactRule(u, key) { const id = u && u.artefacts && u.artefacts.find(k => ARTEFACTS[k][key]); return id && ARTEFACTS[id][key]; }
/* A hit has landed (`shot`: a projectile): the poison of the arrows, the hit spread around the target. */
function artefactHit(world, src, tgt, dmg, attack, shot) {
  if (src.haste > 0) strikeAround(world, src, tgt, dmg);
  artefactMarks(world, src, tgt, dmg, attack, shot);
}
function artefactMarks(world, src, tgt, dmg, attack, shot) {
  const venom = shot && artefactRule(src, 'venom'), splash = artefactRule(src, 'splash');
  if (venom && tgt.creatureId && !tgt.dead) {   // does not add up: the strongest arrow counts
    const tag = 'fleches', old = tgt.statuses && tgt.statuses.find(s => s.tag === tag);
    applyStatus(tgt, { tag: tag, kind: 'venin', dot: Math.max(dmg * venom.share / venom.dur, old ? old.dot : 0), mode: 'fixed', dur: venom.dur, source: src });
  }
  if (splash) {
    fxRing(tgt.x, tgt.y - 6, '#cfeade', splash.radius);
    for (const u of foesOf(world, src.side)) if (u !== tgt && groundDist(u, tgt.x, tgt.y) <= splash.radius) skillBlow(world, src, u, dmg * splash.share, attack);   // an echo of the blow: it sets off no skill and is not counted as one (docs/24)
  }
}
/* Upgrades bought, then artefacts: both multiply the stats of the rank. Changes `st`. */
function boostStats(st, statUp, artefacts) {
  const step = CFG.statUpgrade.step;
  if (statUp) for (const k of CFG.statUpgrade.stats) {
    const lvl = statUp[k] || 0;
    if (lvl > 0 && typeof st[k] === 'number') st[k] = st[k] * (1 + step * lvl);
  }
  if (artefacts) for (const id of artefacts) {
    const A = ARTEFACTS[id]; st[A.stat] *= 1 + A.gain;
    if (A.dodge) st.dodge = 1 - (1 - (st.dodge || 0)) * (1 - A.dodge);   // on top of the creature's own
  }
  st.hp = Math.round(st.hp);   // whole number for hp/maxHp
  return st;
}
/* Skills of a creature born now: those its side has chosen, or those given to this very dwelling (js/workshop.js). */
const skillsFor = (p, b, rank) => { if (!b.skills) return p.trees ? bornSkills(p, b.creatureId, rank) : null; const l = b.skills.filter((id) => SKILL_TREE[id].rank <= rank); return l.length ? l : null; };
/* Stats of the creature a dwelling sends out: its rank, the upgrades bought, the artefacts of its lineage (BEFORE hp/maxHp are fixed). Also read by the HUD. */
function recruitStats(world, b, artefacts) {
  const rank = rankNum(b.rankNum || b.rank), p = ownerOf(world, b), ids = skillsFor(p, b, rank), st = boostStats(computeStats(b.creatureId, rank, !fullGame(world)), b.statUp, artefacts || artefactsOf(world, b.side, b.creatureId, b.seat));
  return ids ? skillStats(st, b.creatureId, ids) : st;
}
/* --- Vagues --- */
// offset (optionnel) : { dx, dy } déplacement DÉTERMINISTE depuis (b.x, LANE_Y) pour une libération en lot
// (muster). Absent → spawn normal : décalage X fixe + gigue Y via world.rng (comportement inchangé).
// Retourne true si l'unité est réellement sortie, false si bloquée par unitCap (→ l'appelant conserve la réserve).
function spawnUnit(world, b, offset) {
  if (world.units.length >= CFG.unitCap) return false;
  const rn = rankNum(b.rankNum || b.rank);
  const relics = artefactsOf(world, b.side, b.creatureId, b.seat), st = recruitStats(world, b, relics);
  // Placement : lot muster → offset déterministe (aucun world.rng) ; sinon décalage fixe + gigue Y seedée.
  const gate = gateOf(world, b), x0 = gate ? gate.x : b.x;   // Vishnu's strides
  if (gate) activePower(world, b.side, 'vishnou').log.push({ k: 'arrive', x: gate.x });
  const px = offset ? x0 + offset.dx : x0 + (b.side === 'left' ? 8 : -8);
  const py = offset ? LANE_Y + offset.dy : LANE_Y + (world.rng() - 0.5) * 22;
  world.units.push({
    id: _uid++, side: b.side, creatureId: b.creatureId, rank: tierOfRank(rn), rankNum: rn, kind: st.kind,
    x: px, y: py,
    hp: st.hp, maxHp: st.hp, dmg: st.dmg, range: st.range, speed: st.speed, atkSpeed: st.atkSpeed,
    vision: st.vision, projectile: st.projectile, attack: st.attack, armor: st.armor,
    formation: !!st.formation,   // Synaspismos (docs/14 §9.1) : porteur du mur de boucliers/lances (Myrmidon/Champion) ; false = pas de formation
    formCount: 0,                // nb d'alliés Phalange en formation autour (maintenu par updateFormations, plafonné à CFG.phalange.formCap)
    shieldWallDR: 0,             // Synaspismos : fraction de réduction RÉELLEMENT appliquée ce frame (0..drCap) — posée par updateFormations, lue par damage() + renderer/HUD
    spearWall: false,            // Synaspismos : ce porteur frappe par-dessus le rang avant ce frame (mur de lances actif) — posé dans la boucle de frappe, lu par le renderer
    formFront: false,            // Synaspismos : appartient au rang avant (remplit la largeur de la route) — posé par alignFormations
    formRow: 0,                  // Synaspismos : index de rang de profondeur (0 = front du groupe 0, 1 = interstices…) pour le réalignement — posé par alignFormations
    formGroup: 0,                // Synaspismos : index de groupe de formation (0 = ligne de combat ; un groupe = 4 avant + 3 interstices = 7, le débordement amorce le groupe suivant DERRIÈRE) — posé par alignFormations
    formHold: false,             // Synaspismos : ce porteur de 1re ligne doit RALENTIR son avance (créneau libre + traînard proche) — posé par alignFormations, lu par la boucle d'avance
    formSlot: -1,                // Synaspismos : créneau (Y) POSSÉDÉ ce frame — index 0..frontMax-1 en 1re ligne, 0..nInter-1 en interstice ; MÉMOIRE d'assignation stable (hystérésis slotEps) — posé par alignFormations, -1 = aucun (isolé/mort)
    holdT: 0,                     // Synaspismos : temps d'attente cumulé (s), plafonné à CFG.phalange.align.holdMax → anti-blocage/anti-stall ; décroît quand l'attente cesse
    heads: st.heads || 0,      // Nichée d'Échidna (docs/14 §9.3) : nb de gueules mordantes (Orthros 2, Cerbère 3) → morsure multiple ; 0 = attaque simple
    tetany: !!st.tetany,       // Nichée d'Échidna (docs/14 §9.3) : Cerbère tétanise ses cibles mordues (rooted+disarmed maintenu)
    amulet: st.amulet || 0, amuletAt: null,   // Khemet (docs/05): share of the damage of divine powers taken away ; when it last did (world.t), for the eye shown above it
    dodge: st.dodge || 0,      // Chasseresses d'Artémis (docs/14 §9.2) : proba d'ESQUIVE des TIRS (Nymphe 20 %, Atalante 40 %) ; 0 = ne pare aucun tir
    // ENGEANCE DE LERNE (docs/14 §9.4) : config de constriction (null = ne constricte pas) + état de CANAL runtime.
    constrict: st.constrict || null,
    constrictTargets: null,    // canaux actifs [{ prey, t, lethal, params }] (paresseux, null tant qu'aucun)
    constrictLock: false,      // canal auto-imposé (figé, n'attaque pas) — lisible par le renderer (anim d'enlacement = combat-sync)
    hydraHeads: (st.constrict && st.constrict.regrow) ? ((typeof CFG !== 'undefined' && CFG.lerne) ? CFG.lerne.headStart : 5) : 0,   // Hydre : têtes courantes (5→9) ; 0 sinon
    statuses: null,            // SOCLE DE STATUTS (docs/14 §9.7) : tableau paresseux (null = aucun statut → coût nul)

    projKind: st.projKind, projColor: st.projColor, projWindup: st.projWindup,   // métadonnées projectile (rendu/anim)
    projReleaseFrac: st.projReleaseFrac,   // instant de lancer en FRACTION du cycle (0–1) ; prime sur projWindup (s) s'il est défini
    projSpeed: st.projSpeed,               // vitesse de LANCER imposée (unités-sim/s, calée sur la main) ; null → modèle borné
    meleeImpactFrac: st.meleeImpactFrac,   // mêlée : instant de CONTACT en FRACTION du cycle (0–1) → dégât retardé à la frame d'estoc (null = dégât au tick)
    atkTimer: world.rng() * 0.5, flash: 0, lunge: 0, phase: world.rng() * 6.28, dead: false,
    furyT: 0, furyBase: null,    // FUREUR DE L'OURSE (docs/14 §9.2) : temps restant + profil de combat à rendre
    anim: 'walk', animLock: 0,   // état d'animation (docs/10) : 'walk' | 'attack' | 'idle' | 'throw'
    throwLock: 0, throwDur: 0, throwLunge: null, throwTx: 0, throwTy: 0,   // verrou + forme de recalage (anim-driven) + cible visée du clip 'Throw' (Catapulter, combat-sync)
    chargeLock: 0, chargeDur: 0, chargeUx: 0, chargeUy: 0, chargeSx: 0, chargeSy: 0, chargeDist: 0, chargeProg: 0, chargeDmg: 0, chargeAttack: 'perce', chargeHit: null,   // état du DASH de la Charge d'Arès (docs/14 §9.1) : direction/origine figées, avance courante, ennemis déjà piétinés
    traitLock: 0,   // verrou d'anim du geste de tir à l'arc (Trait d'Atalante, docs/14 §9.2, combat-sync) — flèche différée via world.pendingTraits
    gazeLock: 0, gazeDir: null,   // verrou d'anim du REGARD PÉTRIFIANT (Méduse, docs/14 §9.6, combat-sync) — direction figée au cast, pétrification différée via world.pendingGazes
    rallyLock: 0,   // verrou d'anim de l'APPEL AUX ARMES (Champion d'Arès, docs/14 §9.1, combat-sync) — escouade différée via world.pendingRallies
    squadCalled: false,          // ESCOUADE : l'Appel a-t-il été lancé ? (one-shot) → bloque la ré-init de la jauge Charisme (recomputeLiveUnits) ; l'escouade ne se rappelle jamais
    squad: null,                 // ESCOUADE (Champion d'Arès, docs/14 §9.1) : refs des escortes (Champion only) ; null = pas un chef ; posé par spawnSquad (à l'APPEL, plus au spawn)
    squadLeader: null,           // ESCOUADE : id du Champion chef (escorte only) ; null = pas une escorte ; effacé à la mort du chef → redevient Myrmidon normal
    squadLeaderRef: null,        // ESCOUADE : ref au chef (lookup DR/carré, escorte only) ; effacée à la mort du chef
    squadSlot: null,             // ESCOUADE : offset {f,l} du POSTE dans le carré (escorte only) ; posé par spawnSquad → azimut de secteur (ciblage Défense ultime)
    squareOn: false,             // BASCULE Défense ultime (Champion only) : true = carré formé (trou central + DR + ralenti) ; lu par l'UI
    pool: null, poolMax: null,   // PV MIS EN COMMUN (Champion only, docs/14 §9.1) : pool de PV du peloton FORMÉ (null hors bascule) — les hp des membres sont GELÉS tant qu'il est ouvert
    poolClosed: null,            // pool MÉMORISÉ à la dernière fermeture (Champion only) : borne le pool ré-ouvert (anti yo-yo, docs/14 §9.1)
    faceX: (b.side === 'left' ? 1 : -1), faceY: 0, faceTgt: false,   // CONTRAT DE REGARD (docs/01) : vecteur de regard unitaire (défaut = vers la base ennemie) + faceTgt (regard issu d'une cible acquise ?) — posé chaque pas, lu par les deux renderers
    abilityCds: null,           // cooldowns de capacité par id (paresseux, null = aucun) — armés par consumeGauge pour les caps à cap.cooldown (générique ; aucune capacité livrée n'en porte actuellement)

    statUp: b.statUp || null,    // réf vers les niveaux d'amélioration de la demeure → permet de re-dériver les stats (panneau debug)
    artefacts: relics.length ? relics : null,   // artefacts de sa lignée à sa naissance (docs/18) : elle les garde
    skills: null,   // compétences de sa lignée à sa naissance (docs/24) : elle les garde
  });
  // CAPACITÉS DE CRÉATURE (docs/14 §3.3) : pose le tableau résolu + l'état de JAUGE runtime sur l'unité, mais
  // SEULEMENT les jauges réellement utilisées par ses capacités (pas de pollution sur les unités sans capacité).
  const _spawned = world.units[world.units.length - 1];
  const owner = ownerOf(world, b); if (owner.seat != null) { _spawned.seat = owner.seat; if (b.road != null && b.road !== world.road) _spawned.road = b.road; }   // road: the one it is sent to (js/war.js)
  owner.tally.born[b.creatureId] = Math.max(owner.tally.born[b.creatureId] || 0, rn);
  if ((_spawned.skills = skillsFor(owner, b, rn))) { world.skilled = true; _spawned.maw = st.maw || 0; }
  initGauges(_spawned, st);
  sfxCombat('spawn', b.side, _spawned);   // unité passée pour la banque propre à sa faction (cosmétique)
  // ESCOUADE (docs/14 §9.1) : le Champion d'Arès (oly_hoplite légendaire) arrive désormais SEUL. Sa jauge CHARISME se
  //   remplit dès le recrutement (régén passive, initGauges) ; à jauge pleine l'APPEL AUX ARMES (fireRally, capacité
  //   'auto') fait apparaître l'escouade DERRIÈRE lui. spawnSquad n'est donc PLUS appelé ici.
  return true;
}

/* The size of the group after one press on + (d = 1) or - (d = -1): off, then minSize to maxSize. A group of one does not exist. */
function musterStep(n, d) { const M = CFG.muster, to = n + d; return to >= M.minSize ? Math.min(M.maxSize, to) : d > 0 ? M.minSize : 0; }
/* Recrutement groupé (« muster », docs/04) : décalage DÉTERMINISTE de la i-ème unité d'un lot, en bloc de
 * formation (cols de large, rangs vers l'avant de la demeure). Aucun world.rng → rejouable. Le décalage X
 * d'une colonne sur deux (stagger) brise l'alignement pour éviter tout chevauchement au spawn. */
function musterSpread(b, i) {
  const M = CFG.muster, lh = CFG.separation.laneHalf, dir = b.side === 'left' ? 1 : -1;
  const col = i % M.cols, row = (i / M.cols) | 0;
  const step = M.cols > 1 ? (2 * lh) / (M.cols - 1) : 0;   // répartit les colonnes sur ±laneHalf
  const stagger = (col % 2) * M.stagger;
  return { dx: dir * (8 + row * M.rowStep + stagger), dy: -lh + col * step };
}

/* Libère la réserve d'une demeure en lot, étalée par index. Respecte unitCap : s'arrête dès que le cap est
 * plein et CONSERVE le reste en réserve (pas de silent drop → retenté au frame suivant, sortira au rang courant). */
function releaseMuster(world, b) {
  if (b.sync && b.reserve === 1 && !b.musterSize) { if (spawnUnit(world, b)) b.reserve = 0; return; }   // one creature: born where it would have been without waiting
  for (let i = 0; b.reserve > 0; i++) {
    if (!spawnUnit(world, b, musterSpread(b, i))) break;   // unitCap plein → garde le reste en réserve
    b.reserve--;
  }
}

/* Leaving together (docs/04 « Sortir ensemble »): the dwellings of a player set so (`sync`), on the same road, hold their creatures back until each of them has its own ready (its group,
 * or one), then all open at the same step. The quicker ones go on producing meanwhile: nothing is lost. A dwelling that is stopped neither sends nor keeps the others waiting.
 * `leaving`: the unit cap was full, what is left goes out as soon as there is room. */
function releaseTogether(world) {
  const sets = new Map();
  for (const b of world.buildings) if (!b.dead && b.type === 'recruit' && b.sync) { const k = b.side + (b.seat == null ? '' : b.seat); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(b); }
  for (const all of sets.values()) {
    const at = all.filter((b) => !b.paused && !(b.sway && swayPace(b) <= 0));
    if (at.length && at.every((b) => b.reserve >= Math.max(1, b.musterSize | 0))) for (const b of at) b.leaving = true;
    for (const b of all) if (b.leaving) { releaseMuster(world, b); if (!b.reserve) b.leaving = false; }
  }
}

/* DEBUG (bouton « sortir maintenant », mode debug) : sort IMMÉDIATEMENT la prochaine créature d'une demeure
 * de recrutement et remet son timer à plein (comme un cycle normal). Action client (non déterministe / solo),
 * pas appelée par la boucle de sim — analogue à un ordre joueur. */
function forceRecruit(world, b) {
  if (!b || b.type !== 'recruit' || b.dead) return false;
  spawnUnit(world, b);
  b.spawnTimer = b.interval;   // repart sur un intervalle plein (cohérent avec « démarre à 0 % »)
  return true;
}

/* Initialise l'état de capacité/jauge runtime sur une unité depuis ses stats résolues (st.capacites, st.gauges).
 * Jauges démarrées à 0. N'ajoute les champs u.mana / u.faveur QUE si la jauge est utilisée. Réutilisé par
 * recomputeLiveUnits (re-dérive max/regen/coeffs SANS écraser la valeur courante d'une unité vivante). */
function initGauges(u, st) {
  u.capacites = (st && Array.isArray(st.capacites)) ? st.capacites : [];
  const g = (st && st.gauges) ? st.gauges : null;
  if (!g) return;
  // TABLE GAUGE_DEFS (data.js) : partie GÉNÉRIQUE de chaque jauge (max / regen / remplissage initial). Une 4ᵉ jauge
  //   ne demande aucune ligne ici. Les coeffs de COMBAT propres à la Faveur (onDealt/onTaken) sont posés à part ci-dessous.
  for (const kind in GAUGE_DEFS) {
    const gc = g[kind]; if (!gc) continue;
    if (kind === 'charisme' && u.squadCalled) continue;   // APPEL déjà lancé (one-shot) : la jauge Charisme est retirée définitivement — ne pas la ré-initialiser (recomputeLiveUnits)
    const d = GAUGE_DEFS[kind];
    u[d.max] = gc.max || 0; u[d.regen] = gc.regen || 0;
    if (u[d.cur] == null) u[d.cur] = (gc.start || 0) * u[d.max];   // remplissage INITIAL (fraction de max) au 1er spawn ; valeur préservée si déjà vivante (recompute)
    u[d.cur] = Math.min(u[d.cur], u[d.max]);
  }
  // Faveur : coeffs de charge au COMBAT (jauge only). Les dégâts croissent avec le rang : on ramène le gain à l'échelle
  //   pour laquelle ces coeffs ont été réglés, sinon la jauge d'un haut rang se remplirait en un coup.
  if (g.faveur) {
    const r = u.rankNum || rankNum(u.rank), scale = GAUGE_REF_MULT[tierOfRank(r)] / RANK_MULT[r];
    u.faveurOnDealt = (g.faveur.onDealt || 0) * scale; u.faveurOnTaken = (g.faveur.onTaken || 0) * scale;
  }
}

/* Ré-applique les chiffres d'équilibrage COURANTS (CREATURES/RANK_MULT/… éventuellement édités à chaud
 * par le panneau debug, cf. js/debug-stats.js) aux unités DÉJÀ vivantes. Hors-sim : déclenché par l'UI
 * debug, jamais par le tick. HP scalé au prorata (on conserve le % de vie). Renvoie le nb d'unités mises à jour. */
function recomputeLiveUnits(world) {
  if (!world || !world.units) return 0;
  let n = 0;
  for (const u of world.units) {
    if (u.dead || u.hp <= 0 || !u.creatureId) continue;
    if (u.haste > 0) continue;   // armed by Durga: her life is not hers alone
    if (u.furyBase) endFury(u);   // le profil normal d'abord, sinon la fin de la fureur rendrait les anciens chiffres
    const st = computeStats(u.creatureId, u.rankNum || u.rank, !fullGame(world));
    boostStats(st, u.statUp, u.artefacts); if (u.skills) skillStats(st, u.creatureId, u.skills);   // améliorations de demeure, artefacts et compétences, à l'identique du spawn
    const frac = u.maxHp > 0 ? u.hp / u.maxHp : 1;   // conserve le pourcentage de vie courant
    u.maxHp = Math.round(st.hp);
    u.hp = Math.max(1, Math.round(u.maxHp * frac));
    u.dmg = st.dmg; u.range = st.range; u.speed = st.speed; u.atkSpeed = st.atkSpeed; u.vision = st.vision;
    u.attack = st.attack; u.armor = st.armor;   // types de combat éditables à chaud (panneau d'équilibrage)
    u.formation = !!st.formation;                // re-dérive Synaspismos (docs/14 §9.1) comme attack/armor ; u.formCount (état vivant) préservé
    u.heads = st.heads || 0;                     // re-dérive la morsure multiple (Nichée d'Échidna, docs/14 §9.3)
    if (u.skills) u.maw = st.maw || 0;
    u.tetany = !!st.tetany;                      // re-dérive la tétanie (Cerbère) ; u.statuses (état vivant) préservé
    u.amulet = st.amulet || 0;
    u.dodge = st.dodge || 0;                     // re-dérive l'esquive des tirs (Chasseresses d'Artémis, docs/14 §9.2)
    u.constrict = st.constrict || null;          // re-dérive la config de constriction (Engeance de Lerne, docs/14 §9.4) ; canaux/têtes vivants préservés
    if (u.constrict && u.constrict.regrow && u.hydraHeads === 0) u.hydraHeads = CFG.lerne.headStart;   // Hydre passée en regrow à chaud → initialise ses têtes
    // Re-dérive les CAPACITÉS/JAUGES (defs + max/regen/coeffs) ; initGauges conserve u.mana/u.faveur courants
    // (ne ré-init que la config), donc une unité vivante ne perd pas sa charge accumulée.
    initGauges(u, st);
    n++;
  }
  return n;
}

/* Ré-applique les paramètres de DEMEURE édités à chaud (BUILDING_DEFS[cid].interval/income, cf. panneau
 * debug) aux bâtiments de recrutement DÉJÀ construits. `cost` n'est pas re-appliqué (payé à l'achat → futurs
 * bâtiments seulement). Le revenu joueur dépend de b.income → on recalcule. Renvoie le nb de demeures mises à jour. */
function recomputeLiveBuildings(world) {
  if (!world || !world.buildings) return 0;
  let n = 0;
  for (const b of world.buildings) {
    if (b.dead) continue;
    if (b.type === 'tower') { applyTowerStats(b); continue; }   // multiplicateurs de rang / d'amélioration édités à chaud
    const def = BUILDING_DEFS[b.defId]; if (!def || b.type !== 'recruit') continue;
    // Économie effective du RANG COURANT de la demeure (interval/income par rang via demeureParams).
    const ep = demeureParams(b.defId, b.rankNum || b.rank || 1) || def;
    if (typeof ep.interval === 'number') {
      b.interval = ep.interval;
      if (b.spawnTimer > b.interval) b.spawnTimer = b.interval;   // n'attend pas plus que le nouvel intervalle
    }
    if (typeof ep.income === 'number') b.income = ep.income;
    n++;
  }
  if (world.players) for (const s of ['left', 'right']) if (world.players[s]) recomputeIncome(world, world.players[s]);
  return n;
}

/* --- Dégâts (gère unités / bâtiments / sanctuaire) --- */
/* Bouclier d'Osiris actif côté `side` ? (pouvoir à bascule behavior:'osiris_ward'). */
function osirisActive(world, side) { return osirisLevel(world, side) > 0; }
/* Level of the lit shield, 0 when it is off. From its level: osirisStone (buildings, Sanctuary), osirisAllies (creatures), osirisFire (fire of Ra). */
function osirisLevel(world, side) {
  let lvl = 0;
  for (const p of crewOf(world, side)) { const i = p.toggles ? litPower(p, 'osiris_ward') : -1; if (i >= 0) lvl = Math.max(lvl, divinePowerLvl(p, i)); }
  return lvl;
}
/* Each blow on something it protects costs a little Favour to whoever holds the shield (docs/05): an army in a big fight empties it much sooner. */
/* Favour taken all at once by a power that is lit. At zero it goes out, however fast the Favour comes back. */
function toll(p, i, n) {
  if (costless(p)) return; p.faveur = Math.max(0, p.faveur - n); if (p.faveur <= 0 && p.toggles[i]) putOut(p, i);
}
function osirisToll(world, target, attacker) {
  const O = CFG.osiris; if (!attacker) { if (target.wardT > world.t) return; target.wardT = world.t + O.every; }
  let payer = null, best = 0;
  for (const p of crewOf(world, target.side)) { const i = p.toggles ? litPower(p, 'osiris_ward') : -1, l = i < 0 ? 0 : divinePowerLvl(p, i); if (l > best) { best = l; payer = p; } }
  if (payer) { const i = powerIdx(payer, 'osiris_ward'); toll(payer, i, O.toll * thrift(payer, i)); }
}
function osirisStoneAt(lvl) { return lvl > 0 ? CFG.osiris.resist + (lvl - 1) * CFG.osiris.resistStep : 0; }
function osirisAlliesAt(lvl) { return lvl > 0 ? CFG.osiris.allies[Math.min(lvl, CFG.osiris.allies.length) - 1] : 0; }
function osirisAllies(world, side) { return osirisAlliesAt(osirisLevel(world, side)); }
function osirisFire(world, side) { return osirisLevel(world, side) >= CFG.osiris.fire.lvl; }
/* Fire of Ra around the protected creatures: an enemy near several of them burns only once. */
function burnAround(world, p, dt) {
  const F = CFG.osiris.fire;
  if (divinePowerLvl(p, powerIdx(p, 'osiris_ward')) < F.lvl) { p.osirisT = 0; return; }   // called while it is lit
  p.osirisT += dt;
  if (p.osirisT < F.tick) return;
  p.osirisT -= F.tick;
  const ours = world.units.filter(u => !u.dead && u.side === p.side);
  for (const e of world.units.slice()) if (!e.dead && e.side !== p.side && ours.some(u => groundDist(u, e.x, e.y) <= F.radius)) damage(world, e, F.dps * F.tick, 'magie');
}

/* PÉTRIFICATION — prédicats de chemin de dégât (docs/14 §9.6, §9.7). Une STATUE (pétrifiée) porte
 * `immuneRanged` + `vulnMelee` : elle est BRISÉE (= mort) par une frappe de MÊLÉE/SIÈGE/TRANCHANT et
 * INERTE à tout le reste (tir/magie). Deux prédicats CLAIRS et DOCUMENTÉS, sans world.rng :
 *   - isBreakingHit : brise la pierre → true si le TYPE est 'siege' ou 'tranchant' (déchire/fracasse la pierre,
 *     même à distance : rocher de siège de Catapulter), OU si c'est un COUP DE CONTACT d'une créature (attaquant
 *     `creatureId` SANS projectile → mêlée : masse contondante du Cyclope, lance 'perce' de l'Hoplite au corps-à-corps…).
 *   - isRangedHit : inefficace sur une statue → true pour toute attaque 'magie', tout PROJECTILE (attaquant à
 *     projectile), et toute source SANS attaquant de contact (tour à flèche, pouvoir divin, sort non sourcé = à distance).
 *   Appelé APRÈS isBreakingHit (la mêlée/siège/tranchant est déjà consommée → pas de double classement). */
function isBreakingHit(attack, attacker) {
  if (attack === 'siege' || attack === 'tranchant') return true;
  return !!(attacker && attacker.creatureId && !shoots(attacker));   // coup de contact d'une créature (mêlée)
}
/* A creature that shoots, or that is shooting now with the bow of an ally melted into it (Durga: loosed, while its shot lands). */
const shoots = u => !!(u.projectile || u.loosed);
/* A blow given by the body of a creature, a magic bite included: no projectile, no ability (another kind of attack, or from too far away). */
function atHand(attacker, target, attack) {
  if (!attacker.creatureId || shoots(attacker) || attack !== attacker.attack) return false;
  const more = attacker.spearWall ? CFG.phalange.spearRangeBonus : attacker.constrict ? CFG.lerne.reach + 4 : attacker.heads >= 2 ? CFG.echidna.reach : 2;
  return SimMath.hypot(target.x - attacker.x, target.y - attacker.y) <= attacker.range + more + 8;   // same reach as a blow that lands (pendingHits)
}
function isRangedHit(attack, attacker) {
  if (attack === 'magie') return true;
  if (attacker && shoots(attacker)) return true;                        // projectile (créature à tir)
  return !attacker || !attacker.creatureId;                             // tour/pouvoir divin/sort non sourcé → à distance
}

/* Twilight of the gods (docs/01): minutes gone since it began, 0 before. Never in the sandbox. */
function twilight(world) { return world.sandbox ? 0 : Math.max(0, (world.t - CFG.twilight.start) / 60); }
/* The knell of the gods (docs/01): which bell has rung, 1 to 4, 0 before. Neither in the sandbox, the challenges of the gods nor the introduction. */
function knellPhase(world) { const K = CFG.knell; return world.sandbox || world.workshop || !fullGame(world) || world.t < K.start ? 0 : Math.min(4, 1 + Math.floor((world.t - K.start) / K.every)); }
/* Whole points only: the rest waits on the target. */
function knellHarm(e, kind, phase, dt, cut) {
  const R = CFG.knell[kind], due = (e.knellDue || 0) + (R.flat[phase - 1] + R.share[phase - 1] * e.maxHp) * dt * (cut || 1), n = Math.floor(due); e.knellDue = due - n; return n;
}
/* Buildings and creatures. Nobody has brought them down: neither bounty, loot nor harmony of the spheres. */
function updateKnell(world, dt) {
  const phase = knellPhase(world); if (!phase) return;
  if (world.knellT == null) { world.knellT = 0; for (const b of world.buildings) b.mending = false; for (const s of ['left', 'right']) world.players[s].sanctuaire.mending = false; }   // repairs hold no more (canRepair)
  const step = CFG.knell.tick; world.knellT += dt; if (world.knellT < step) return; world.knellT -= step;
  for (const b of world.buildings) if (!b.dead) { b.hp -= knellHarm(b, 'stone', phase, step); b.flash = 0.12; if (b.hp <= 0) { b.hp = 0; handleDeath(world, b); } }
  for (const u of world.units.slice()) {
    if (u.dead || u.eternal) continue;
    const n = knellHarm(u, 'flesh', phase, step), L = platoonLeader(u); if (n < 1) continue;
    if (L && L.pool != null) { L.pool -= n; if (L.pool <= 0) { L.faded = true; for (const m of L.squad || []) if (m) m.faded = true; collapsePlatoon(world, L); } }
    else { u.hp -= n; if (u.hp <= 0) { u.hp = 0; u.faded = true; handleDeath(world, u); } }
  }
  if (!world.war) knellTemples(world, phase, step, ['left', 'right'].map((s) => ({ sanc: world.players[s].sanctuaire, stones: world.buildings.filter((b) => b.side === s), kills: world.players[s].tally.kills })));
}
/* Gold a building stands for: the full price of each rank, even for Olympus, who pays less, and what the forge was paid. */
function worthOf(b) {
  let n = 0; for (let r = 1; r <= b.rankNum; r++) n += demeureParams(b.defId, r).cost;
  for (const s in b.forge || {}) for (let l = 0; l < b.forge[s]; l++) n += forgeCost(l);
  return n;
}
/* The Sanctuaries, one camp each ; a team shares one life (js/war.js). When all would fall at once, the last one standing is the camp that would have held longest, then the one with most gold in its buildings when the first bell rang, then with most kills. */
function knellTemples(state, phase, dt, camps) {
  const K = CFG.knell, worth = state.knellWorth = state.knellWorth || camps.map((c) => c.stones.reduce((n, b) => n + (b.dead ? 0 : worthOf(b)), 0));
  const live = camps.map((c, i) => ({ c: c, i: i })).filter((o) => o.c.sanc.hp > 0);
  for (const o of live) {
    const cut = 1 - Math.min(K.shelter.most, o.c.stones.reduce((n, b) => n + (b.dead ? 0 : K.shelter.each), 0));
    o.held = o.c.sanc.hp / cut / o.c.sanc.maxHp; o.n = knellHarm(o.c.sanc, 'temple', phase, dt, cut);
  }
  const falls = live.filter((o) => o.c.sanc.hp - o.n <= 0), last = live.length > 1 && falls.length === live.length ? falls.sort((a, b) => b.held - a.held || worth[b.i] - worth[a.i] || (b.c.kills || 0) - (a.c.kills || 0))[0] : null;
  for (const o of live) { const s = o.c.sanc; s.hp = o === last ? Math.min(s.hp, 1) : Math.max(0, s.hp - o.n); s.flash = 0.12; if (s.hp <= 0) handleDeath(state.roads ? state.roads[0] : state, s); }
}
/* Gold for those who bring a building down (docs/02). */
function siegeLoot(world, b) {
  const n = fullGame(world) ? Math.round((b.invested || 0) * CFG.siegeLoot) : 0; if (n < 1) return;
  world.players[opposite(b.side)].gold += n; fxFloat(b.x, b.y - 30, '+' + n + '◆', '#ffd54a');
}
/* A whole number of life points, at least `min` ; what is left over is kept on the creature, under `key`, for the next time. */
function whole(u, key, v, min) { const x = v + (u[key] || 0), n = Math.max(min, Math.round(x)); u[key] = Math.max(-0.5, Math.min(0.5, x - n)); return n; }
function damage(world, target, amount, attack, attacker) {
  if (target.dead || target.hp <= 0) return;
  if (target.unbroken) return true;   // the pyramid of Hapy (js/trials.js)
  const arms = attacker && attacker.creatureId ? armedBy(world, attacker) : null, rod = attacker && target.creatureId && !returning ? boonOf(world, target) : null;
  if (rod && rod.back) giveBack(world, rod, target, attacker, amount, attack);   // the staff of Brahma
  if (boonHolds(world, target, arms ? 'toutes' : attacker ? attack : null)) return true;   // Brahma: as if parried. No attacker = a divine power, which never finds the flaw
  if ((target.creatureId || target.kind === 'sanctuaire') && world.players && world.players[target.side].guard) amount *= world.players[target.side].guard;   // Athena, chosen in the Judgement
  if (world.feat) { amount *= featHurt(world, target, attacker); if (!(amount > 0)) return true; }   // the challenge of a god (js/feats.js)
  const charmed = !attacker && target.amulet > 0; if (charmed) amount *= 1 - target.amulet;   // no attacker = a divine power ; the amulets of Khemet (docs/05)
  if (target.ward) amount *= target.ward;   // a Sanctuary besieged by two rivals at once (js/war.js)
  if (target.bears) amount *= target.bears;   // the bearer of the oar: Hermes protects travellers (js/oar.js)
  if (attacker && attacker.creatureId) amount *= furyMight(world, attacker.side) * (arms ? arms.might : 1) * (world.players[attacker.side].might || 1);   // Sekhmet, Durga, Athena (js/judgement.js)
  let craft = 1;   // what the skills of both sides make of this blow
  if (target.statuses) for (const s of target.statuses) if (s.frail) craft *= s.frail;   // armour cut open by a skill (docs/24)
  if (attacker && attacker.creatureId) {   // skill trees (docs/24): a voice that weakens, a first leap
    if (attacker.banner) craft *= 1 + attacker.banner;
    if (attacker.statuses) for (const s of attacker.statuses) if (s.might) craft *= s.might;
    if (arms) craft *= armsCraft(world, arms, attacker, target); else if (attacker.skills) craft *= skillMight(world, attacker, target);
  }
  // PÉTRIFICATION (docs/14 §9.6) : une STATUE (immuneRanged + vulnMelee, posés par le Regard de Méduse) est BRISÉE
  // par la mêlée/siège/tranchant (= MORT instantanée, AU LIEU des dégâts) et INERTE au reste (tir/magie → 0 dégât).
  // Testé AVANT l'esquive et le calcul de dégât → aucun world.rng parasite (unités non pétrifiées : statuses null → skip).
  if (target.statuses) {
    if (hasStatus(target, 'vulnMelee') && isBreakingHit(attack, attacker)) {
      fxFloat(target.x, target.y - 16, tr('Statue brisée'), '#dfe4ea');   // i18n : à wrapper/traduire (agent i18n)
      fxBurst(target.x, target.y - 6, '#cfd4da', 14, 55);
      // PV MIS EN COMMUN (docs/14 §9.1) : un membre de peloton FORMÉ ne se brise pas seul → dégât de pool (maxHp).
      if (platoonInstantKill(world, target)) return;
      target.hp = 0; handleDeath(world, target); if (attacker && attacker.skills) skillKill(world, attacker, target); return;                  // BRIS = mort (prime de kill normale, camp de l'attaquant)
    }
    if (hasStatus(target, 'immuneRanged') && isRangedHit(attack, attacker)) {
      fxHit(target.x, target.y - 6, '#cfd4da'); return;                   // inerte aux tirs/magie : 0 dégât, aucun crédit de Faveur
    }
  }
  // ESQUIVE (Chasseresses d'Artémis, docs/14 §9.2) : la Nymphe / Atalante ANNULE ENTIÈREMENT (0 dégât) un TIR ennemi
  // — projectile ou attaque à distance/magie AVEC SOURCE (isRangedHit) — avec proba `target.dodge` (par rang). La MÊLÉE
  // n'est jamais esquivée. ORDRE (docs/14 §9.2) : APRÈS pétrification (statue), AVANT le calcul de dégât.
  // Déterministe (world.rng). Court-circuit : si dodge=0 OU coup non-ranged/sans source → aucun world.rng
  // consommé (les unités sans esquive ont dodge 0 → invariant d'aléa des tests existants intact). Les pouvoirs divins
  // (attaquant absent) ne sont PAS esquivés (`attacker &&`) — on n'esquive pas la foudre des dieux, seulement les tirs reçus.
  if (target.dodge > 0 && attacker && isRangedHit(attack, attacker) && world.rng() < target.dodge) {
    fxFloat(target.x, target.y - 16, tr('Esquive'), '#c9ffd6');   // i18n : à wrapper/traduire (agent i18n) ; tr() ne consomme jamais world.rng
    fxHit(target.x, target.y - 6, '#c9ffd6');
    return true;   // comme une parade : le coup n'a pas porté, donc ni poison ni éclaboussure
  }
  if (target.skills && skillParry(world, target)) return true;   // an old skin, an illusion: as if parried (docs/24)
  const struck = amount * blowMult(attack, target.armor, arms); let dealt = world.skilled && attacker && echo ? whole(attacker, 'sparks', struck, 1) : Math.max(1, Math.round(struck));
  // ÉGIDE (docs/14 §9.6) : part de dégât retirée ; la créature qui frappe AU CONTACT est pétrifiée un instant.
  const egide = target.statuses && target.statuses.find(s => s.kind === 'egide');
  if (egide) {
    dealt = Math.max(1, Math.round(dealt * (1 - CFG.gorgone.aegis.dr)));
    if (attacker && attacker.creatureId && !shoots(attacker) && !attacker.dead) petrifyTarget(attacker, egide.source, CFG.gorgone.aegis);
  }
  // Bouclier d'Osiris : bâtiments + Sanctuaire du camp protégé encaissent des dégâts réduits (tous types d'attaque, y c. pouvoir divin).
  const isBuilding = target.type === 'recruit' || target.type === 'tower', isSancT = target.kind === 'sanctuaire';
  // Dès le niveau 3, les créatures alliées aussi, d'une part plus faible.
  const ward = isBuilding || isSancT ? osirisStoneAt(osirisLevel(world, target.side)) : target.creatureId ? osirisAllies(world, target.side) : 0;
  if (ward > 0) { dealt = Math.max(1, Math.round(dealt * (1 - ward))); osirisToll(world, target, attacker); }
  if (target.herd > 0) dealt = whole(target, 'spared', dealt * (1 - target.herd), 1);   // beside a guardian of the herd (js/skills.js)
  if (target.skills) { const g = skillGuard(target, attack); if (g < 1) dealt = whole(target, 'spared', dealt * g, 1); }
  const dusk = twilight(world), byCreature = !!(attacker && attacker.creatureId);
  if (byCreature && (isBuilding || isSancT) && fullGame(world)) dealt = Math.max(1, Math.round(dealt / CFG.stone[attacker.rankNum || 1]));   // stone gives way less than flesh to the high ranks (docs/04)
  if (isSancT && byCreature && attacker.side !== target.side) target.touched = true;   // struck by a creature, not by a power: the challenge of Poseidon (js/trials.js)
  if (dusk > 0 && byCreature && (isBuilding || isSancT)) dealt = Math.round(dealt * (1 + CFG.twilight.crack * dusk));
  else if (dusk > 0 && !byCreature && target.creatureId) dealt = Math.max(1, Math.round(dealt * Math.max(CFG.twilight.floor, 1 - CFG.twilight.fade * dusk)));
  if (craft !== 1) dealt = whole(attacker && attacker.creatureId ? attacker : target, 'crumbs', dealt * craft, 1);   // what the rounding leaves goes to the next blow: 6 % of a weak blow would never show
  // SYNASPISMOS (Phalange, docs/14 §9.1) : mur de boucliers — RÉDUCTION DE DÉGÂT (multiplicative, plafonnée) ∝ nb
  // d'alliés Phalange en formation (u.formCount, maintenu par updateFormations). DÉTERMINISTE (aucun world.rng). Reste
  // un % (jamais une annulation → l'AoE/venin punit encore le regroupement). N'affecte que les porteurs (u.formation).
  if (target.formation && target.shieldWallDR > 0) {
    dealt = Math.max(1, Math.round(dealt * (1 - target.shieldWallDR)));   // valeur persistée par updateFormations ce frame (formule factorisée shieldWallDR)
  }
  // ESCOUADE — CARRÉ FORMÉ (Défense ultime, docs/14 §9.1) : le peloton (Champion + escortes) en carré resserré
  //   (squareOn) a une PROBABILITÉ de PARER chaque attaque de CRÉATURE selon le RANG de l'attaquant (mortel blockMortal /
  //   mythique blockMythic ; légendaire 0 ; pouvoir divin ou dégât sans source-créature 0 → l'AoE punit le regroupement).
  //   Une PARADE annule NET l'attaque (0 dégât : rien sur le pool ni les PV, AUCUNE Faveur des 2 côtés, PAS de venin/Repousse/
  //   flash — elle n'a pas eu lieu) ; une NON-parade passe à PLEIN dégât (plus aucune réduction de carré). Périmètre MÊLÉE
  //   ET DISTANCE (le tir passe pr.src → attacker). Le Synaspismos (mur de boucliers, u.shieldWallDR ci-dessus) reste une DR
  //   distincte et cumulable.
  //   DÉTERMINISME (world.rng) : le tirage de parade est consommé ICI, AVANT le world.rng() du jitter de floater (plus bas)
  //   et AVANT celui de la Repousse de l'Hydre. Il n'est tiré QUE quand un peloton est FORMÉ ET que la parade est POSSIBLE
  //   (block > 0) : hors carré, et pour un attaquant légendaire / sans source-créature, AUCUN tirage n'est consommé — la
  //   séquence RNG des parties sans Défense ultime (et de ces attaques imparables) reste STRICTEMENT INCHANGÉE, comme du
  //   temps de squadDR (qui était pur). Sur une PARADE on RETURN : le world.rng() du floater de dégât n'est alors PAS
  //   consommé sur ce chemin (on n'émet pas ce floater) — le floater « Paré » (fxFloat) ne tire, lui, jamais de world.rng.
  if (platoonFormed(target)) {
    const block = squadBlockChance(attacker);
    if (block > 0 && world.rng() < block) {
      fxFloat(target.x, target.y - 16, tr('Paré'), '#bcd8ff');   // i18n : à wrapper/traduire (agent i18n) ; tr() ne consomme jamais world.rng
      fxRing(target.x, target.y - 6, '#bcd8ff', 20);             // anneau « bouclier » — le joueur DOIT voir le blocage
      fxHit(target.x, target.y - 6, '#bcd8ff');
      return true;   // attaque ANNULÉE : 0 dégât, 0 Faveur (attaquant ET cible), pas de venin/Repousse/flash — elle n'a pas eu lieu. `true` = PARÉE (lu par la morsure à venin, qui ne s'applique alors PAS)
    }
  }
  // FAVEUR DE CRÉATURE (docs/14 §6) : créditée sur les dégâts EFFECTIFS (après table de types / Osiris). L'attaquant
  // gagne une fraction de ce qu'il inflige, la cible une fraction de ce qu'elle subit. `attacker` est optionnel
  // (appels historiques / sorts non sourcés → pas de crédit attaquant, mais le crédit cible reste valide). Clampé.
  if (attacker && attacker.faveurOnDealt != null && !attacker.dead)
    attacker.faveur = Math.min(attacker.faveurMax, attacker.faveur + dealt * attacker.faveurOnDealt);
  if (target.faveurOnTaken != null)
    target.faveur = Math.min(target.faveurMax, target.faveur + dealt * target.faveurOnTaken);
  // PV MIS EN COMMUN (docs/14 §9.1) : toute perte de PV par dégât passe par applyHpLoss (POINT DE PASSAGE UNIQUE) — il
  //   retranche le dégât (après TOUTES les réductions ci-dessus, DR de carré comprise) du POOL COMMUN si la cible est un
  //   membre d'un peloton FORMÉ (hp individuel GELÉ → effondrement à 0), sinon de son hp (mort normale à 0). Le retour
  //   visuel (flash/floater/hit) reste sur le membre EFFECTIVEMENT touché → le joueur voit où ça frappe.
  const lost = Math.min(dealt, target.hp); if (arms) arms.lost = lost;
  applyHpLoss(world, target, dealt);
  if (isBuilding && target.dead) siegeLoot(world, target);
  if (world.workshop) Workshop.struck(world, attacker, target, dealt);
  weighHeart(world, attacker, target, lost);   // Khemet's scales
  if (target.creatureId) onWound(world, target, lost, attacker);   // Gleipnir, vajra
  if (target.dead && target.creatureId && attacker && attacker.creatureId) drinkBlood(world, attacker, target);
  if (world.skilled && lost > 0) wakeUp(target);   // whoever strikes: a tower or a god too
  if (attacker && world.skilled) skillStruck(world, attacker, target, lost, atHand(attacker, target, attack));
  if (target.dead && target.creatureId && attacker && attacker.creatureId) lastBlow(world, target, attacker, attack);
  if (target.creatureId && byCreature && attacker.side !== target.side) { target.foe = attacker.id; target.foeT = world.t; }   // see riposte
  target.flash = 0.12; if (charmed) target.amuletAt = world.t;
  const isUnit = !!target.creatureId, isSanc = target.kind === 'sanctuaire';
  const fy = isSanc ? target.y - 30 : (isUnit ? target.y - 16 : target.y - 28);
  fxFloat(target.x + (world.rng() - 0.5) * 6, fy, '-' + dealt, attack === 'magie' ? '#ffd24a' : '#ffe1e1');
  fxHit(target.x, target.y - 6, '#ffd0a0');
  // REPOUSSE (Hydre de Lerne, docs/14 §9.4) : « couper l'Hydre l'aggrave ». Une attaque TRANCHANTE subie a
  //   headLossChance de trancher une tête → -1 immédiat, puis +regrowCount têtes après regrowDelay s (net +1,
  //   plafond headMax) + heal healFrac × PV max. Garde-fou déterminisme : world.rng() N'EST consommé QUE pour une
  //   Hydre vivante frappée au TRANCHANT (aucune autre créature n'a u.constrict.regrow → zéro tirage parasite).
  // Une Hydre n'est jamais une escorte de peloton → son hp n'est pas gelé, target.hp reflète bien le coup encaissé.
  if (attack === 'tranchant' && target.constrict && target.constrict.regrow && target.hp > 0) {
    if (world.rng() < CFG.lerne.headLossChance) {
      target.hydraHeads = Math.max(0, target.hydraHeads - 1);
      if (!world.regrows) world.regrows = [];
      world.regrows.push({ hydra: target, t: CFG.lerne.regrowDelay });
      fxFloat(target.x, target.y - 22, tr('Tête tranchée'), '#9fe6a0');
    }
  }
}

/* BRUITAGES DE COMBAT (docs/07 §Audio) — cosmétique pur : Sound lit l'unité (famille, x, rang), ne touche à
 * aucun état de sim et n'utilise jamais world.rng. Garde typeof : Sound absent/inerte en headless/serveur. */
let simQuiet = false;   // online, while a cut is made up for (js3d/duel.js): no sound
function sfxCombat(fn, a, b) { if (!simQuiet && typeof Sound !== 'undefined' && Sound && Sound[fn]) Sound[fn](a, b); }

/* Asgard, people without fear of death (docs/05): a creature killed hand to hand strikes its killer once more. Neither a shot, a spell, a tower
 * nor a power is answered ; a last blow never calls for another, since the one who gives it is dead. */
function lastBlow(world, fallen, killer, attack) {
  if (!FACTIONS[ownerOf(world, fallen).faction].specialty.lastBlow || !fullGame(world) || killer.dead || killer.side === fallen.side || isRangedHit(attack, killer)) return;
  if (SimMath.hypot(fallen.x - killer.x, fallen.y - killer.y) > killer.range + (killer.spearWall ? CFG.phalange.spearRangeBonus : 0) + 10) return;   // same reach as a blow that lands
  fxFloat(fallen.x, fallen.y - 22, tr('Dernier coup'), '#cfe8ff'); sfxCombat('unitHit', fallen, killer);
  damage(world, killer, fallen.dmg, fallen.attack, fallen);
}

function handleDeath(world, target) {
  if (target.kind === 'sanctuaire') {
    target.hp = 0; addShake(6);
    fxBurst(target.x, target.y - 10, '#ffd24a', 30, 90);
    sfxCombat('sanctuaryDestroy', target);
    return;
  }
  if (target.type === 'wall') { target.dead = true; fxBurst(target.x, target.y, '#c8b890', 22, 70); addShake(3); return; }   // mur cyclopéen : ni prime ni revenu
  if (target.type === 'recruit' || target.type === 'tower') { // bâtiment
    target.dead = true;
    recomputeIncome(world, ownerOf(world, target));
    fxBurst(target.x, target.y - 8, '#caa', 22, 70); addShake(3);
    sfxCombat('buildingDestroy', target);
    fragmentFalls(world, target);
    return;
  }
  // unité
  target.dead = true;
  gatherSoul(world, target);   // Odin's chosen
  if (world.skilled && !target.faded) skillDeath(world, target);   // docs/24
  if (world.feat && !target.faded) featDied(world, target);   // js/feats.js
  if (!target.faded) feedPyres(world, target);   // Agni
  if (!target.faded) sfxCombat('unitDeath', target);   // cri de mort par famille (humanoïde/bête/monstre/volant)
  // ESCOUADE (Défense ultime, docs/14 §9.1) : un Champion mort LIBÈRE ses escortes (squadLeader effacé → elles
  //   redeviennent des Myrmidons normaux et rejoignent le Synaspismos). Escouade one-shot : les escortes mortes ne
  //   sont pas remplacées (updateSquad saute les morts).
  if (target.squad) {
    // PV MIS EN COMMUN (docs/14 §9.1) : si le chef meurt AVEC un pool encore ouvert (chemin qui a CONTOURNÉ le pool —
    //   sacrifice joueur, mort directe hors damage()), on REDISTRIBUE proportionnellement aux escortes vivantes avant de
    //   les libérer (chef exclu : il est mort). L'effondrement normal a déjà vidé le pool (null) → pas de double compte.
    if (target.pool != null) redistributePool(target);
    for (const m of target.squad) if (m) { m.squadLeader = null; m.squadLeaderRef = null; m.squadSlot = null; }   // escorte libérée → ciblage normal restauré
    target.squad = null; target.squareOn = false; target.pool = null; target.poolMax = null;
  }
  // ENGEANCE DE LERNE (docs/14 §9.4) : un constricteur qui meurt RELÂCHE ses proies (nettoie leurs statuts de
  //   constriction/étouffement — dont le timer LÉTHAL, sinon une proie mourrait alors que son bourreau est mort).
  if (target.constrictTargets && target.constrictTargets.length) {
    for (const c of target.constrictTargets) releaseConstrictionStatuses(c.prey, target.id);
    target.constrictTargets = null; target.constrictLock = false;
  }
  fxBurst(target.x, target.y - 6, burstColor(target.side), 9, 45);
  // prime de mise à mort : la créature rapporte de l'or au camp adverse (celui qui l'a tuée)
  if (!target.spectral && !target.faded && target.creatureId && !target.type) world.players[opposite(target.side)].tally.kills++;
  const bounty = bountyOf(target); if (bounty > 0) payBounty(world, target, bounty);
}
function payBounty(world, u, gold) { world.players[opposite(u.side)].gold += gold; fxFloat(u.x, u.y - 18, '+' + gold + '◆', '#ffd54a'); }

/* Gold a creature brings to those who kill it (docs/02): by its rank, and by the price of its dwelling, since a dearer dwelling sends fewer and stronger creatures. */
function bountyOf(u) {
  if (u.spectral || u.faded) return 0;
  const home = BUILDING_DEFS[u.creatureId];
  return Math.max(1, Math.round(CFG.bounty[rankNum(u.rankNum || u.rank)] * (home ? priceOf(home.id) : 100) / 100));
}

/* Sacrifice volontaire : le joueur retire une de SES unités/bâtiments (touche Suppr).
 * Différent d'une mise à mort ennemie : aucune prime versée à l'adversaire. Le Sanctuaire
 * est protégé (le détruire reviendrait à perdre la partie) → renvoie false dans ce cas. */
function playerDestroy(world, target) {
  if (!target || target.dead || target.hp <= 0 || target.kind === 'sanctuaire') return false;
  target.hp = 0; target.dead = true;
  if (target.type === 'recruit' || target.type === 'tower') {   // bâtiment : recalcul de l'income + remboursement partiel
    const kept = fragmentAt(world.players[target.side], target.id); if (kept) fragmentHome(kept);
    const refund = Math.round((target.invested || 0) * CFG.demolishRefund);
    ownerOf(world, target).gold += refund;
    if (refund > 0) fxFloat(target.x, target.y - 18, '+' + refund + '◆', '#ffd54a');
    recomputeIncome(world, ownerOf(world, target));
    fxBurst(target.x, target.y - 8, '#caa', 22, 70); addShake(3);
  } else {                                                       // créature
    fxBurst(target.x, target.y - 6, burstColor(target.side), 9, 45);
  }
  sfxCombat('buildingDestroy', target);
  return true;
}

/* --- Moving a dwelling (docs/04 « Déplacer ») ---
 * At once, on the same road, for a share of the gold put into it that grows with the distance. Not a tower, and not a dwelling that has lost life: moving would be a way out of an assault. */
function moveBlocked(world, p, b) {
  if (!fullGame(world) || world.shut || b.dead || !owns(p, b) || b.type !== 'recruit') return { ok: false, why: 'Impossible ici' };
  if (b.hp < b.maxHp) return { ok: false, why: 'Cette demeure est abîmée : réparez-la d’abord' };
  return null;
}
/* In card widths: the place a building takes is a square on the ground, not in these units. Turned on the spot: nothing. */
function movePrice(b, x, y) { return Math.ceil((b.invested || 0) * CFG.move.share * SimMath.hypot((x - b.x) / CFG.move.unit[0], (y - b.y) / CFG.move.unit[1])); }
function moveBuilding(world, p, b, x, y, facing) {
  const no = moveBlocked(world, p, b); if (no) return no;
  const turn = facing == null ? b.facing : facing, place = canPlaceBuilding(world, p, b.defId, x, y, turn, b); if (!place.ok) return place;
  if (x === b.x && y === b.y && turn === b.facing) return { ok: true, b: b, still: true };
  const price = movePrice(b, x, y); if (p.gold < price) return { ok: false, why: "Pas assez d'or" };
  p.gold -= price; b.x = x; b.y = y; if (turn != null) b.facing = turn;
  return { ok: true, b: b, paid: price };
}

/* --- Repairs (docs/04 « Réparer ») ---
 * A building being repaired (`mending`) gets its life back little by little, and its owner pays as it goes. Without gold, or just after a blow, it waits, and goes on by itself. */
function repairRate(e) {   // life per second, and gold for each point of life
  const R = CFG.repair; if (e.kind === 'sanctuaire') return R.temple;
  const skill = 1 + (FACTIONS[BUILDING_DEFS[e.defId].faction].specialty.mend || 0);   // Khemet, people of builders (docs/05): the same gold per second gives back more life
  return { hp: e.maxHp * R.speed * skill, gold: (e.invested || 0) * R.share / skill / e.maxHp };
}
function repairPrice(e) { return Math.ceil(Math.max(0, e.maxHp - e.hp) * repairRate(e).gold); }   // gold to all its life
function repairTime(e) { return Math.ceil(Math.max(0, e.maxHp - e.hp) / repairRate(e).hp); }       // s
const clockOf = (world) => (world.war ? world.war.t : world.t);   // the roads of a match share one clock
function repairHeld(world, e) { return e.struck == null ? 0 : Math.max(0, CFG.repair.calm - (clockOf(world) - e.struck)); }   // seconds before it can be repaired again, after a blow
function repairWaits(world, e) { return !!e.mending && (repairHeld(world, e) > 0 || ownerOf(world, e).gold < 1); }
/* Are these damaged buildings already seen to? Those under attack do not count, unless all are. */
function repairsOn(world, hurt) { return hurt.some((e) => e.mending) && hurt.every((e) => e.mending || repairHeld(world, e) > 0); }
/* Can its owner repair it? Not in a challenge of the gods nor in the introduction, which are tuned apart. */
function canRepair(world, p, e) { return fullGame(world) && !knellPhase(world) && !e.dead && e.hp > 0 && owns(p, e) && (e.kind === 'sanctuaire' || e.type === 'recruit' || e.type === 'tower'); }
function setRepair(world, p, list, on) {
  const own = list.filter((e) => canRepair(world, p, e)), hurt = own.filter((e) => e.hp < e.maxHp), calm = hurt.filter((e) => !repairHeld(world, e));
  if (on && !calm.length) return { ok: false, why: hurt.length ? 'Attaqué trop récemment pour être réparé' : own.length ? 'Rien à réparer' : 'Impossible ici' };
  for (const e of on ? calm : own) e.mending = !!on;
  return { ok: true, on: !!on };
}
function repairStep(world, e, dt) {
  if (!e.mending) return;
  if (e.hp >= e.maxHp) { e.mending = false; return; }
  if (repairHeld(world, e) > 0) return;
  const p = ownerOf(world, e), r = repairRate(e); e.mendT = Math.min((e.mendT || 0) + dt * r.hp, Math.max(1, dt * r.hp) + 1);   // held back while it waits for gold
  const n = Math.min(Math.floor(e.mendT), Math.ceil(e.maxHp - e.hp)); if (n < 1) return;
  const due = (e.mendDue || 0) + n * r.gold, pay = Math.floor(due); if (p.gold < pay) return;
  p.gold -= pay; e.mendDue = due - pay; e.mendT -= n; e.hp = Math.min(e.maxHp, e.hp + n);   // mendDue: less than one gold, kept for the next time
  if (e.hp >= e.maxHp) e.mending = false;
}
function updateRepairs(world, dt) {
  for (const b of world.buildings) if (!b.dead) repairStep(world, b, dt);
  for (const side of ['left', 'right']) { const s = world.players[side].sanctuaire; if (s.hp > 0) repairStep(world, s, dt); }
}

/* ===========================================================================
 * SOCLE DE STATUTS D'UNITÉ (docs/14 §9.7) — système générique et DÉTERMINISTE
 * ---------------------------------------------------------------------------
 * Un statut est un effet temporaire posé sur une unité (`u.statuses`, tableau
 * paresseux — `null` tant qu'aucun statut, donc COÛT NUL et zéro consommation
 * d'aléa parasite pour l'immense majorité des unités). Chaque statut porte des
 * EFFETS ATOMIQUES composables :
 *   - rooted        : ne peut plus se DÉPLACER            (→ canMove)
 *   - disarmed      : ne peut plus ATTAQUER               (→ canAttack)
 *   - slowMove   ∈]0,1[ : facteur de vitesse de DÉPLACEMENT (→ moveFactor, produit)
 *   - slowAttack ∈]0,1[ : facteur de CADENCE d'attaque     (→ attackFactor, produit → cooldown allongé)
 *   - immuneRanged  : immunité aux tirs/magie  (modélisé ; interaction dégât déférée à la vague Gorgones)
 *   - vulnMelee     : vulnérable à la mêlée     (idem — bris de pétrification, future)
 *   - dot           : DÉGÂTS SUR DURÉE (points/s, type 'magie' vs armure) — VENIN de l'Hydre (docs/14 §9.4, vague 2).
 *                     Accumulés en fractionnaire (dotAcc) → appliqués en entier (évite l'inflation par arrondi).
 *                     Appliqués SANS aléa / sans crédit de Faveur / sans parade (applyDotDamage) → aucun world.rng parasite.
 * Compositions prévues par le roster (docs/14 §9) :
 *   tétanie        = rooted + disarmed
 *   étouffement    = disarmed (précédé d'un slowAttack progressif) + mode 'lethal'
 *   pétrification  = rooted + disarmed + immuneRanged + vulnMelee (+ 'lethal'/bris)
 * TROIS MODÈLES DE DURÉE (champ `mode`) :
 *   'fixed'      : décompte `t` en dt, expire à t<=0.
 *   'maintained' : « laisse » courte `dur` rafraîchie chaque pas par la source tant qu'une
 *                  condition tient (ex. tétanie tant que Cerbère mord) → expire vite sinon.
 *   'lethal'     : `t` s'ACCUMULE ; à `t>=dur` l'unité MEURT (hook pour l'étouffement du
 *                  Python, vague 2 — câblé mais non exercé ici).
 * Déterminisme : aucun de ces helpers ne consomme `world.rng` (pose/tick = pure logique).
 * =========================================================================== */

/* Pose (ou RAFRAÎCHIT, si `spec.tag` déjà présent) un statut sur `u`. Renvoie le statut. No-op si u mort. */
function applyStatus(u, spec) {
  if (!u || u.dead || u.hp <= 0 || !spec) return null;
  if (!u.statuses) u.statuses = [];
  let dur = spec.dur || 0;
  if (u.skills && spec.kind === 'etourdi') { const w = skill(u, 'watch'); if (w) dur *= w.less; }   // one head keeps watch (docs/24)
  if (spec.tag) {                                   // un même tag = un seul statut (refresh, pas d'empilement)
    for (const s of u.statuses) if (s.tag === spec.tag) {
      s.rooted = !!spec.rooted; s.disarmed = !!spec.disarmed;
      s.immuneRanged = !!spec.immuneRanged; s.vulnMelee = !!spec.vulnMelee;
      s.slowMove = (spec.slowMove != null) ? spec.slowMove : 1;
      s.slowAttack = (spec.slowAttack != null) ? spec.slowAttack : 1;
      s.dot = spec.dot || 0;                        // DoT (venin) : dps rafraîchi ; dotAcc (fractionnaire) PRÉSERVÉ
      s.source = spec.source || null; if (spec.might) s.might = spec.might; if (spec.frail) s.frail = spec.frail;
      if (s.mode !== 'lethal') s.t = dur;           // recharge la durée/laisse (les 'lethal' ne se rafraîchissent pas)
      return s;
    }
  }
  const s = {
    tag: spec.tag || null, kind: spec.kind || spec.tag || 'status', mode: spec.mode || 'fixed',
    rooted: !!spec.rooted, disarmed: !!spec.disarmed,
    immuneRanged: !!spec.immuneRanged, vulnMelee: !!spec.vulnMelee,
    slowMove: (spec.slowMove != null) ? spec.slowMove : 1,
    slowAttack: (spec.slowAttack != null) ? spec.slowAttack : 1,
    dot: spec.dot || 0, dotAcc: 0,                      // DoT (venin, docs/14 §9.4) : dps + accumulateur fractionnaire
    dur: dur, t: (spec.mode === 'lethal') ? 0 : dur,   // fixed/maintained : t décompte de dur→0 ; lethal : t monte 0→dur
    source: spec.source || null,
  };
  if (spec.might) s.might = spec.might;               // part of its damage it still deals (docs/24)
  if (spec.frail) s.frail = spec.frail;               // by how much the blows it takes are multiplied (docs/24)
  u.statuses.push(s);
  return s;
}

/* Décompte les statuts de `u` d'un pas. Retire les 'fixed'/'maintained' expirés ; TUE l'unité si un
 * 'lethal' atteint son seuil (hook étouffement, dormant en vague 1). `world` requis pour la mort. */
function tickStatuses(u, dt, world) {
  if (!u.statuses || u.statuses.length === 0) return;
  for (let i = u.statuses.length - 1; i >= 0; i--) {
    const s = u.statuses[i];
    // VENIN / DoT (docs/14 §9.4 & §9.7) : accumule les dégâts en fractionnaire, applique l'entier (pas d'inflation par
    // arrondi au frame). Déterministe (applyDotDamage ne consomme aucun world.rng). Peut TUER l'unité → on stoppe le tick.
    if (s.dot > 0 && world) {
      s.dotAcc += s.dot * dt;
      if (s.dotAcc >= 1) {
        const hit = Math.floor(s.dotAcc); s.dotAcc -= hit;
        applyDotDamage(world, u, hit, s.source);
        if (u.dead || u.hp <= 0) return;
      }
    }
    if (s.stackStep) {                               // CRI D'EURYALE (docs/14 §9.6) : entrave EMPILABLE → décroissance 1 stack / stackDecay s
      s.t -= dt;
      if (s.t <= 0) {
        s.stacks -= 1;
        if (s.stacks <= 0) { u.statuses.splice(i, 1); continue; }   // plus de stack → l'entrave disparaît
        recomputeCriStatus(s);                       // ré-évalue slow/racine sur le nb de stacks restant
        s.t = s.stackDecay;
      }
      continue;                                      // stacking géré ici (ni 'fixed'/'lethal' générique, ni recharge)
    }
    if (s.mode === 'lethal') {
      s.t += dt;
      if (s.t >= s.dur && world && boonOf(world, u)) continue;   // Brahma's boon: death waits
      if (s.t >= s.dur) {                            // TIMER → MORT (étouffement Python, vague 2)
        u.statuses.splice(i, 1);
        // PV MIS EN COMMUN (docs/14 §9.1) : un membre de peloton FORMÉ ne meurt pas seul → mort nette convertie en
        //   amputation du pool (comme le bris de statue / le Trait). Hors carré : mort normale.
        if (!(world && platoonInstantKill(world, u))) { u.hp = 0; if (world) handleDeath(world, u); }
        if (world && u.dead && s.source && s.source.skills) skillKill(world, s.source, u);   // docs/24: strangled is killed
        return;
      }
    } else {
      s.t -= dt;
      if (s.t <= 0) u.statuses.splice(i, 1);
    }
  }
}

/* Applique un tick de VENIN/DoT (docs/14 §9.4 & §9.7) — dégâts DÉTERMINISTES sans aléa (pas de fxFloat/world.rng),
 * sans crédit de Faveur ni annulation (esquive) : le venin ne doit polluer NI le flux d'aléa NI l'économie de jauge.
 * Type 'magie' vs armure de la cible. Tue via handleDeath (prime de kill normale au camp du venin). */
function applyDotDamage(world, u, amount, source) {
  if (!u || u.dead || u.hp <= 0) return;
  if (boonHolds(world, u, 'magie')) return;   // Brahma's boon
  if (hasStatus(u, 'immuneRanged')) return;   // STATUE pétrifiée (docs/14 §9.6) : inerte à tout dégât à distance/magie, y c. le DoT (venin) — « ne meurt que brisée »
  const dealt = Math.max(1, Math.round(amount * typeMult('magie', u.armor)));
  // PV MIS EN COMMUN (docs/14 §9.1) : un membre de peloton FORMÉ ne meurt PAS seul d'un venin → le DoT draine le POOL
  //   (applyHpLoss : pool si formé, sinon hp + mort). Effondrement si le pool tombe à 0.
  const lost = Math.min(dealt, u.hp);
  applyHpLoss(world, u, dealt); u.flash = 0.12;
  onWound(world, u, lost, null);   // Gleipnir, vajra
  if (u.dead && source && source.skills) skillKill(world, source, u);   // docs/24: its venom kills for it
}

/* Interrogation d'état (zéro coût sans statut). `kind` = nom sémantique (tag/kind) OU atome d'effet. */
function hasStatus(u, kind) {
  if (!u.statuses || u.statuses.length === 0) return false;
  for (const s of u.statuses) {
    if (s.kind === kind || s.tag === kind) return true;
    if (kind === 'rooted' && s.rooted) return true;
    if (kind === 'disarmed' && s.disarmed) return true;
    if (kind === 'immuneRanged' && s.immuneRanged) return true;
    if (kind === 'vulnMelee' && s.vulnMelee) return true;
    if (kind === 'slowMove' && s.slowMove < 1) return true;
    if (kind === 'slowAttack' && s.slowAttack < 1) return true;
  }
  return false;
}
function canMove(u) {
  if (!u.statuses) return true;
  for (const s of u.statuses) if (s.rooted) return false;
  return true;
}
function canAttack(u) {
  if (!u.statuses) return true;
  for (const s of u.statuses) if (s.disarmed) return false;
  return true;
}
function moveFactor(u) {
  let f = u.skills ? skillPace(u, true) : 1;
  if (!u.statuses || u.statuses.length === 0 || (u.skills && skillFree(u))) return f;
  for (const s of u.statuses) if (s.slowMove < 1) f *= s.slowMove;
  return f;
}
/* What a recharge overran in this step, given back to the next one: the pace is exact whatever the frame rate and the speed of the game. A longer wait came from having no target: nothing to give back. */
function overrun(timer, dt) { return timer > -dt ? timer : 0; }
function attackFactor(u) {
  let f = u.skills ? skillPace(u, false) : 1;
  if (u.tempo) f *= 1 + u.tempo;   // the music of an ally (docs/24)
  if (!u.statuses || u.statuses.length === 0 || (u.skills && skillFree(u))) return f;
  for (const s of u.statuses) if (s.slowAttack < 1) f *= s.slowAttack;
  return f;
}

/* --- NICHÉE D'ÉCHIDNA (docs/14 §9.3) : morsure multiple + tétanie -----------
 * MORSURE MULTIPLE : la créature (u.heads têtes : Orthros 2, Cerbère 3) frappe jusqu'à `heads`
 * CRÉATURES ennemies adjacentes (dans sa portée d'attaque + marge CFG.echidna.reach). Moins de cibles
 * que de têtes → les têtes en trop retombent sur la CIBLE PRINCIPALE (dégâts cumulés). Chaque tête = une
 * morsure aux dégâts d'attaque normaux (table de types, crédit de faveur via damage()). Sélection
 * DÉTERMINISTE (distance puis id, aucun world.rng). Renvoie {selected:[{target,heads}], adjacentCreatures}. */
function collectBites(u, tgt, enemyList) {
  const heads = u.heads || 1;
  const reach = u.range + (CFG.echidna ? CFG.echidna.reach : 6);
  const adjacentCreatures = [];      // créatures ennemies dans le rayon (pour la tétanie des mortels)
  const others = [];                 // créatures ennemies dans le rayon, HORS cible principale (cibles de cleave)
  for (const e of enemyList) {
    if (e.dead || e.hp <= 0 || !e.creatureId) continue;   // seules les CRÉATURES (pas bâtiments/sanctuaire)
    if (SimMath.hypot(e.x - u.x, e.y - u.y) > reach) continue;
    adjacentCreatures.push(e);
    if (e !== tgt) others.push({ e, d: SimMath.hypot(e.x - u.x, e.y - u.y) });
  }
  others.sort((a, b) => a.d - b.d || a.e.id - b.e.id);     // déterministe
  const nOthers = Math.min(Math.max(heads, u.maw || 0) - 1, others.length);   // maw: more preys than heads (docs/24), never more jaws on one
  const selected = [{ target: tgt, heads: Math.max(1, heads - nOthers) }];   // principale = têtes restantes (excédent cumulé)
  for (let i = 0; i < nOthers; i++) selected.push({ target: others[i].e, heads: 1 });
  return { selected, adjacentCreatures };
}

/* TÉTANIE (Cerbère seul, u.tetany) : statut MAINTENU (modèle 2, sans durée — laisse CFG.echidna.tetanyLeash
 * rafraîchie chaque pas tant que Cerbère mord ; libérée dès qu'il change de cible/sort de portée/meurt).
 * Une créature tétanisée ne peut ni se déplacer ni attaquer (rooted+disarmed). Par rang de la CIBLE :
 *   mortel adjacent → tétanisé ; mythique MORDU (dans selected) → tétanisé ;
 *   légendaire → tétanisé seulement si ISOLÉ (seule créature adjacente) ET mordu par les 3 têtes. */
function maintainTetany(world, u, bites) {
  const heads = u.heads || 1;
  const bitten = new Map();          // créature mordue → nb de têtes reçues ce pas
  for (const b of bites.selected) if (b.target && b.target.creatureId) bitten.set(b.target, b.heads);
  const isolated = bites.adjacentCreatures.length === 1, gate = u.skills ? skill(u, 'gate') : null;   // docs/24
  for (const e of bites.adjacentCreatures) {
    let tet = false;
    if (e.rank === 'mortel') tet = true;
    else if (e.rank === 'mythique') tet = bitten.has(e);
    else if (e.rank === 'legendaire') tet = gate ? bitten.has(e) : isolated && bitten.get(e) === heads;
    if (tet) applyStatus(e, { tag: 'tetany:' + u.id, kind: 'tetany', rooted: true, disarmed: true,
                              mode: 'maintained', dur: gate ? gate.hold : CFG.echidna.tetanyLeash, source: u });
  }
}

/* --- ENGEANCE DE LERNE (docs/14 §9.4) : CONSTRICTION (Python mythique / Hydre de Lerne légendaire) --------------
 * Capacité AUTO jauge-gatée (Faveur de créature, se charge au COMBAT — décision C). Quand la jauge est PLEINE et
 * qu'une proie ennemie valide est adjacente, le serpent ENSERRE cette proie et CONSOMME la jauge :
 *   - la proie est IMMOBILISÉE d'emblée (rooted, statut maintenu) ;
 *   - sa cadence d'attaque DÉCROÎT sur `n` s (slowMove/slowAttack progressif) jusqu'à l'ÉTOUFFEMENT (disarmed) ;
 *   - maintenue étouffée `m` s → MORT (timer LÉTHAL du socle §9.7 — exercé ici).
 * Par rang de la CIBLE (CFG.lerne.choke) : mortel n/m · mythique n/m · LÉGENDAIRE immunisé (absent → pas de prise).
 * Pendant le canal, le constricteur ne MARCHE plus (u.constrictLock) mais ses autres têtes continuent de MORDRE.
 * Deux constricteurs d'un même camp ne serrent jamais la même proie : un groupe d'Hydres se partage les ennemis.
 * Fin du canal : mort de la proie OU du constricteur → relâche proprement (nettoie les statuts). Aucun world.rng.
 * HYDRE (u.constrict.regrow) : jusqu'à 3 canaux (bridés par le nb de têtes courant), n/m ÷2, + VENIN (DoT). */
function capById(u, id) {
  if (!u.capacites) return null;
  for (const c of u.capacites) if (c.id === id) return c;
  return null;
}
/* Nb de canaux de constriction simultanés autorisés : Python = slots (1) ; Hydre = min(slots, maxConstrict, têtes). */
function constrictSlots(u) {
  const cc = u.constrict; if (!cc) return 0;
  let s = Math.min(cc.slots, CFG.lerne.maxConstrict);
  if (cc.regrow) s = Math.min(s, u.hydraHeads);   // Hydre : plafond baissé tant que des têtes manquent (repousse)
  return Math.max(0, s);
}
/* n/m d'étouffement pour CETTE proie (par son rang), divisés par chokeDiv du constricteur. null = cible IMMUNISÉE (légendaire). */
function chokeParams(u, prey) {
  const tbl = CFG.lerne.choke[prey.rank]; if (!tbl) return null;
  const div = (u.constrict && u.constrict.chokeDiv) || 1;
  return { n: tbl.n / div, m: tbl.m / div };
}
/* Retire de `prey` les statuts posés par le constricteur `srcId` (immobilisation + timer d'étouffement). */
function releaseConstrictionStatuses(prey, srcId) {
  if (!prey || !prey.statuses) return;
  const t1 = 'constrict:' + srcId, t2 = 'choke:' + srcId;
  for (let i = prey.statuses.length - 1; i >= 0; i--) {
    const t = prey.statuses[i].tag;
    if (t === t1 || t === t2) prey.statuses.splice(i, 1);
  }
}
function updateConstriction(world, u, dt, enemyList) {
  const cc = u.constrict; if (!cc) return;
  const reach = u.range + CFG.lerne.reach, leash = CFG.lerne.leash;
  // 1) canaux ACTIFS : avance les timers, rafraîchit les statuts, purge ceux dont la proie est morte/évadée.
  if (u.constrictTargets && u.constrictTargets.length) {
    for (let i = u.constrictTargets.length - 1; i >= 0; i--) {
      const c = u.constrictTargets[i], prey = c.prey;
      const dist = (prey && !prey.dead && prey.hp > 0) ? SimMath.hypot(prey.x - u.x, prey.y - u.y) : 1e9;
      if (!prey || prey.dead || prey.hp <= 0 || dist > reach + 4) {   // proie morte/hors de portée → relâche
        releaseConstrictionStatuses(prey, u.id);
        u.constrictTargets.splice(i, 1);
        continue;
      }
      c.t += dt;
      const cp = c.params;   // {n,m} FIGÉS à la prise (rang de la proie)
      if (c.t < cp.n) {      // phase 1 : immobilisé + cadence décroissante (slowAttack 1→slowFloor sur n)
        const f = Math.max(CFG.lerne.slowFloor, 1 - c.t / cp.n);
        applyStatus(prey, { tag: 'constrict:' + u.id, kind: 'constriction', rooted: true,
          slowAttack: f, mode: 'maintained', dur: leash, source: u });
      } else {               // phase 2 : ÉTOUFFEMENT (immobilisé + désarmé) + timer LÉTHAL m → MORT (socle §9.7)
        applyStatus(prey, { tag: 'constrict:' + u.id, kind: 'etouffement', rooted: true, disarmed: true,
          mode: 'maintained', dur: leash, source: u });
        const spent = c.lethal && !hasStatus(prey, 'choke:' + u.id);   // the timer has run out and the prey still stands: a formed platoon has paid with its common life (platoonInstantKill). Let go, or the grip would never end
        if (spent) { releaseConstrictionStatuses(prey, u.id); u.constrictTargets.splice(i, 1); continue; }
        if (!c.lethal) {     // pose le timer létal UNE fois (les 'lethal' ne se rafraîchissent pas → m décompté proprement)
          applyStatus(prey, { tag: 'choke:' + u.id, kind: 'etouffement', disarmed: true, mode: 'lethal', dur: cp.m, source: u });
          c.lethal = true;
        }
      }
      if (cc.venom) applyStatus(prey, { tag: 'venom:' + u.id, kind: 'venin', dot: CFG.lerne.venom.dps, mode: 'fixed', dur: CFG.lerne.venom.dur, source: u });
    }
  }
  // 2) canal auto-imposé : cloué sur place tant qu'au moins une constriction est active.
  u.constrictLock = !!(u.constrictTargets && u.constrictTargets.length);
  // 3) NOUVELLE prise : jauge PLEINE + slot libre + proie CRÉATURE non-légendaire adjacente, non déjà enserrée.
  const cap = capById(u, 'constriction');
  if (!cap || !abilityReady(u, cap)) return;
  const nActive = u.constrictTargets ? u.constrictTargets.length : 0;
  if (nActive >= constrictSlots(u)) return;
  let best = null, bd = 1e9;                       // sélection DÉTERMINISTE : plus proche, tie-break par id
  for (const e of enemyList) {
    if (e.dead || e.hp <= 0 || !e.creatureId) continue;   // seules les CRÉATURES (pas bâtiments/sanctuaire)
    if (e.rank === 'legendaire') continue;                // légendaire IMMUNISÉ
    if (hasStatus(e, 'constriction') || hasStatus(e, 'etouffement')) continue;   // déjà enserrée, par celui-ci ou par un allié
    const d = SimMath.hypot(e.x - u.x, e.y - u.y);
    if (d > reach) continue;
    if (d < bd || (d === bd && best && e.id < best.id)) { bd = d; best = e; }
  }
  if (!best) return;
  const params = chokeParams(u, best); if (!params) return;
  if (!u.constrictTargets) u.constrictTargets = [];
  u.constrictTargets.push({ prey: best, t: 0, lethal: false, params: params });
  applyStatus(best, { tag: 'constrict:' + u.id, kind: 'constriction', rooted: true, mode: 'maintained', dur: leash, source: u });   // immobilisée « d'emblée »
  if (cc.venom) applyStatus(best, { tag: 'venom:' + u.id, kind: 'venin', dot: CFG.lerne.venom.dps, mode: 'fixed', dur: CFG.lerne.venom.dur, source: u });
  consumeGauge(u, cap);
  u.constrictLock = true;
}

/* --- SŒURS GORGONES (docs/14 §9.6) : Le Cri d'Euryale (entrave empilable) + Regard pétrifiant (cône) ----------
 * DÉTERMINISTE (aucun world.rng). Le CÔNE est une nouvelle forme de zone : sommet = la Gorgone, direction = vers
 * l'avant (Cri) ou vers le point visé (Regard), demi-angle `coneAngle`, portée `portee`. Le mode visée/réticule de
 * cône + dézoom = ressort de `ui-ux` (différé) ; la sim expose la géométrie (CFG.gorgone) et applique l'effet. */

/* Un point (ex,ey) est-il dans le cône de sommet (ax,ay), d'axe unitaire `dir`, de demi-angle (cos = cosHalf) et de portée `range` ? */
function inCone(ax, ay, dir, cosHalf, range, ex, ey) {
  const dx = ex - ax, dy = ey - ay, d = SimMath.hypot(dx, dy);
  if (d > range) return false;
  if (d < 1e-6) return true;                         // pile au sommet → dans le cône
  return (dx * dir.x + dy * dir.y) / d >= cosHalf;   // cos(angle entre (e−a) et l'axe) ≥ cos(demi-angle)
}

/* LE CRI D'EURYALE — pose/rafraîchit un stack d'ENTRAVE (tag 'cri:<source>') sur une cible. Une seule entrée par
 * source ; chaque onde AJOUTE un stack (plafond `hardCap`) et RÉARME le timer de décroissance. Le ralenti
 * (slowMove/slowAttack) croît avec les stacks (planché) ; à `maxStacks` → rooted, SAUF canRoot=false (légendaire :
 * ralenti seul, jamais de racine). La cible enracinée PEUT ENCORE ATTAQUER (rooted seul, pas disarmed). Sans kill. */
function applyCriStack(target, source, p) {
  if (!target || target.dead || target.hp <= 0) return;
  if (!target.statuses) target.statuses = [];
  const tag = 'cri:' + source.id;
  let s = null;
  for (const st of target.statuses) if (st.tag === tag) { s = st; break; }
  if (!s) {
    s = { tag: tag, kind: 'entrave', mode: 'fixed', rooted: false, disarmed: false,
      immuneRanged: false, vulnMelee: false, slowMove: 1, slowAttack: 1, dot: 0, dotAcc: 0,
      stacks: 0, stackStep: p.slowStep, stackFloor: p.slowFloor, maxStacks: p.maxStacks,
      canRoot: p.canRoot, stackDecay: p.stackDecay, dur: p.stackDecay, t: p.stackDecay, source: source };
    target.statuses.push(s);
  }
  s.stacks = Math.min(p.hardCap, s.stacks + 1);
  s.maxStacks = p.maxStacks; s.canRoot = p.canRoot; s.stackStep = p.slowStep; s.stackFloor = p.slowFloor;   // re-dérive (sécurité si le rang de la cible changeait)
  s.stackDecay = p.stackDecay; s.t = p.stackDecay;   // réarme la décroissance
  recomputeCriStatus(s);
}
/* Ré-évalue slowMove/slowAttack/rooted d'un statut d'entrave (Cri) selon son nb de stacks courant. */
function recomputeCriStatus(s) {
  const slow = Math.max(s.stackFloor, 1 - s.stacks * s.stackStep);
  s.slowMove = slow; s.slowAttack = slow;
  s.rooted = !!(s.canRoot && s.stacks >= s.maxStacks);
}
/* Émet l'onde du CRI (cône vers l'avant) : entrave chaque CRÉATURE ennemie du cône selon SON rang (CFG.gorgone.cri.rank).
 * Renvoie le nb de cibles touchées (l'appelant ne consomme la jauge que si > 0 → pas de mana gâchée à vide). */
function fireCriAbility(world, u, cap) {
  const g = CFG.gorgone.cri;
  const dir = { x: (u.side === 'left' ? 1 : -1), y: 0 };   // « devant Euryale » = vers la base ennemie
  const cosHalf = SimMath.cos(g.coneAngle * Math.PI / 180);
  let n = 0;
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || e.side === u.side || !e.creatureId) continue;   // CRÉATURES ennemies uniquement
    if (!inCone(u.x, u.y, dir, cosHalf, g.portee, e.x, e.y)) continue;
    const rp = g.rank[e.rank]; if (!rp) continue;
    applyCriStack(e, u, { slowStep: g.slowStep, slowFloor: g.slowFloor, stackDecay: g.stackDecay,
      hardCap: g.hardCap, maxStacks: rp.maxStacks, canRoot: rp.canRoot });
    n++;
  }
  if (n > 0) {
    addShake(2); fxRing(u.x, u.y - 6, '#c8a0e0'); sfxCombat('power', 'cri', u.x);
    // Marqueur VISUEL transitoire (patron world.beams) : le renderer propage une ONDE d'anneaux dans le CÔNE depuis
    //   Euryale, SYNCHRONISÉE sur cet instant (l'entrave vient d'être appliquée). Purement client (aucun world.rng).
    if (world.cries) world.cries.push({ id: _uid++, srcId: u.id, side: u.side, x: u.x, y: u.y,
      dx: dir.x, dy: dir.y, ang: g.coneAngle, range: g.portee, color: '#c8a0e0', t: CRI_FX_LIFE, life: CRI_FX_LIFE });
  }
  return n;
}

/* REGARD PÉTRIFIANT (Méduse, activable — docs/14 §9.6, combat-sync docs/10). NON instantané : au cast on FIGE la direction
 * de visée (déterminisme) et on met Méduse en VERROU d'anim (`gazeLock` = duration) → elle présente son visage (renderer,
 * clip 'attack'). Le faisceau PART + la pétrification tombe à `releaseFrac × duration` (file `world.pendingGazes`), pas au
 * cast. Même patron que le Rayon de l'œil (`pendingBeams`) / le Trait (`pendingTraits`). NE consomme PAS la jauge (l'appelant le fait). */
function fireGazeAbility(world, u, cap, aimX, aimY) {
  const dir = aimDir(u, aimX, aimY);
  const { duration, delay } = castTiming(cap);
  // VERROU D'ANIM : Méduse est FIGÉE le temps du geste (n'engage/attaque/marche pas). Pas de root-motion (≠ Catapulter)
  //   → la sim ne recale pas la position ; le corps FAIT FACE à la direction figée (renderer, u.gazeDir).
  if (duration > 0) {
    u.gazeLock = duration; u.gazeDir = dir; u.anim = 'gaze';
  }
  const gaze = { src: u, srcId: u.id, side: u.side, dir: dir, t: delay, done: false };
  if (delay > 0) world.pendingGazes.push(gaze);
  else spawnGaze(world, gaze);   // pas de verrou (duration nulle) → regard immédiat
}
/* Émet le REGARD à l'instant de RELEASE (releaseFrac × duration après le cast, ou immédiatement si pas de verrou) :
 * applique la pétrification sur le cône FIGÉ (direction du cast) puis pose le marqueur VISUEL (world.gazes). */
function spawnGaze(world, gaze) {
  applyPetrifyDir(world, gaze.src, gaze.dir);
}

/* REGARD PÉTRIFIANT — API DIRECTE (déterministe, testable) : calcule la direction du cône vers (aimX,aimY) puis applique
 * l'effet IMMÉDIATEMENT. Utilisée par les appelants qui veulent le résultat sur place (tests, futurs auto-casts). Le tir
 * JOUEUR passe par fireGazeAbility (geste + différé). Renvoie le nb de cibles affectées. */
function applyPetrifyCone(world, u, cap, aimX, aimY) {
  return applyPetrifyDir(world, u, aimDir(u, aimX, aimY));
}
/* Cœur de l'effet : pétrifie chaque CRÉATURE ennemie du cône (direction unitaire `dir` déjà figée) selon son rang, et
 * pose le marqueur VISUEL du faisceau AU MÊME INSTANT que l'effet → ordre visuel = ordre sim (la statue ne « tombe »
 * jamais avant le regard). Aucun world.rng. Renvoie le nb de cibles affectées. */
function applyPetrifyDir(world, u, dir) {
  const g = CFG.gorgone.petrify;
  const cosHalf = SimMath.cos(g.coneAngle * Math.PI / 180);
  let n = 0;
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || e.side === u.side || !e.creatureId) continue;
    if (!inCone(u.x, u.y, dir, cosHalf, g.portee, e.x, e.y)) continue;
    petrifyTarget(e, u, g); n++;
  }
  if (n > 0) {
    addShake(5); fxBurst(u.x, u.y - 6, '#b7c0c8', 12, 50); if (typeof Sound !== 'undefined' && Sound && Sound.power) Sound.power('petrify', u.x);
    // Marqueur VISUEL transitoire (patron world.beams) : le renderer projette un FAISCEAU/cône pétrifiant depuis les
    //   YEUX de Méduse (os de tête échantillonné) qui balaie la zone. Posé au MÊME instant que la pétrification (effet
    //   appliqué juste au-dessus) → ordre visuel = ordre sim, la statue ne « tombe » pas avant le regard. Aucun world.rng.
    if (world.gazes) world.gazes.push({ id: _uid++, srcId: u.id, side: u.side, x: u.x, y: u.y,
      dx: dir.x, dy: dir.y, ang: g.coneAngle, range: g.portee, color: '#9be8b0', t: GAZE_FX_LIFE, life: GAZE_FX_LIFE });
  }
  return n;
}
/* Applique la PÉTRIFICATION à une cible selon SON rang (docs/14 §9.6). Tag 'petrify:<source>' (refresh, pas d'empilement).
 *   mortel     → STATUE longue  (rooted+disarmed+immuneRanged+vulnMelee, durMortel) ;
 *   mythique   → STATUE courte  (mêmes atomes, durMythique) ;
 *   légendaire → PARTIEL        (fort slowMove+slowAttack seul ; NI statue NI bris — pas d'immuneRanged/vulnMelee). */
function petrifyTarget(e, source, g) {
  const tag = 'petrify:' + source.id, marble = source.skills && skill(source, 'marble'), k = marble ? 1 + marble.more : 1;   // docs/24
  if (e.rank === 'legendaire') {
    applyStatus(e, { tag: tag, kind: 'petrifie', mode: 'fixed', dur: g.durLegendaire * k,
      slowMove: g.slowLegendaire, slowAttack: g.slowLegendaire, source: source });
  } else {
    const dur = ((e.rank === 'mythique') ? g.durMythique : g.durMortel) * k;
    applyStatus(e, { tag: tag, kind: 'petrifie', mode: 'fixed', dur: dur,
      rooted: true, disarmed: true, immuneRanged: true, vulnMelee: true, source: source });
  }
}

/* Units never leave the road: can `u` hit `e` from its edge (docs/01)? Only buildings stand off the road. Compared to the
 * bare range, not engageRange (+2): the slack leaves room for several attackers side by side. */
function reachableFromRoad(u, e) {
  if (e.type !== 'recruit' && e.type !== 'tower') return true;
  return (Math.abs(e.y - LANE_Y) - CFG.separation.laneHalf) * 0.7 < u.range;
}

/* --- Acquisition de cible : le plus proche parmi les ennemis attaquables --- */
function nearestTarget(u, list, roadOnly) {
  let best = null, bd = 1e9;
  for (const e of list) {
    const dx = e.x - u.x; if (dx >= bd || -dx >= bd || e.dead || e.hp <= 0) continue;   // cheapest test first: half the cost of a long game was here
    const d = SimMath.hypot(dx, e.type === 'wall' ? 0 : (e.y - u.y) * 0.7);   // un mur occupe toute la largeur du couloir
    if (d < bd && !(roadOnly && !reachableFromRoad(u, e))) { bd = d; best = e; }
  }
  return { t: best, d: bd };
}

/* CIBLAGE PAR SECTEUR (Défense ultime, docs/14 §9.1) : une escorte VERROUILLÉE dans un carré FORMÉ ne défend QUE son
 * poste. Direction du secteur = l'offset {f,l} du poste NORMALISÉ vers l'EXTÉRIEUR, exprimé dans le repère MONDE du carré
 * (même frame que updateSquad : forward = fx·x vers l'ennemi, lateral = y). Les 8 postes donnent 8 azimuts espacés de 45°.
 * L'escorte n'engage un ennemi que si son AZIMUT — mesuré DEPUIS LE CENTRE DU CARRÉ (position du chef), en géométrie
 * RÉELLE (pas la métrique de couloir dy·0.7) → « l'ennemi en face du poste » est bien attribué au bon poste — tombe dans
 * ±sectorHalfAngle autour de l'azimut du poste. Dans le secteur, prend le plus proche par la MÊME métrique anisotrope que
 * nearestTarget, MESURÉE DEPUIS L'ESCORTE (→ les tests de vision/portée en aval restent inchangés). Tie-break stable
 * (distance puis id). Aucun ennemi dans le secteur → { t:null } : l'escorte tient la garde (updateSquad la maintient au
 * poste). DÉTERMINISTE : pure géométrie, aucun world.rng. */
function acquireInSector(u, chief, list) {
  const C = (typeof CFG !== 'undefined' && CFG.phalange) ? CFG.phalange.defenseUltime : null;
  const half = ((C && C.sectorHalfAngle != null) ? C.sectorHalfAngle : 45) * Math.PI / 180;   // 45° : tout un CÔTÉ engage, jamais le côté opposé (cf. CFG.phalange.defenseUltime)
  const fx = chief.side === 'left' ? 1 : -1, s = u.squadSlot;
  const slotAz = SimMath.atan2(s.l, s.f * fx);   // azimut MONDE du poste (outward) : forward = fx·x, lateral = y
  let best = null, bd = 1e9;
  for (const e of list) {
    if (e.dead || e.hp <= 0 || !reachableFromRoad(u, e)) continue;
    let diff = SimMath.atan2(e.y - chief.y, e.x - chief.x) - slotAz;   // azimut de l'ennemi DEPUIS LE CENTRE (chef), réel
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (Math.abs(diff) > half) continue;   // hors du secteur du poste → ignoré (un autre poste s'en charge)
    const dx = e.x - u.x, dy = (e.y - u.y) * 0.7, d = SimMath.hypot(dx, dy);   // distance DEPUIS L'ESCORTE, métrique nearestTarget
    if (d < bd || (d === bd && best && e.id < best.id)) { bd = d; best = e; }   // tie-break stable : distance puis id
  }
  return { t: best, d: bd };
}

/* Acquisition de cible d'une unité (point d'extension unique du ciblage d'unité, exporté par le harness de test). Cas
 * général = ennemi le plus proche (nearestTarget) atteignable depuis la route (reachableFromRoad). SEULE dérogation : une ESCORTE de Champion (u.squadLeader) dont le chef
 * VIVANT a le carré FORMÉ (chief.squareOn) → ciblage restreint à SON SECTEUR (acquireInSector). Hors ce cas (chef lui-même,
 * carré défait, escorte libérée à la mort du chef) → ciblage normal INCHANGÉ (aucune branche parasite). */
function acquireTarget(u, list) {
  if (u.grudge && !u.grudge.dead && u.grudge.hp > 0) return { t: u.grudge, d: SimMath.hypot(u.grudge.x - u.x, (u.grudge.y - u.y) * 0.7) };   // apple of discord
  if (u.feud && !u.feud.dead && u.feud.hp > 0) return { t: u.feud, d: SimMath.hypot(u.feud.x - u.x, (u.feud.y - u.y) * 0.7) };   // stone of Cadmus, call of the square (js/skills.js)
  if (u.squadLeader != null && u.squadSlot) {
    const chief = u.squadLeaderRef;
    if (chief && !chief.dead && chief.squareOn) return acquireInSector(u, chief, list);
  }
  return (u.skills && scentedPrey(u, list)) || nearestTarget(u, list, true);
}

/* A creature at the foot of the Sanctuary answers whoever strikes it, instead of letting itself be killed (docs/01). Only the Sanctuary is dropped that way: it is always the nearest. */
function riposte(world, u, res, list) {
  if (!res.t || res.t.kind !== 'sanctuaire' || u.foe == null || world.t - u.foeT > CFG.riposte) return res;
  const e = list.find(o => o.creatureId && o.id === u.foe); if (!e || e.dead || e.hp <= 0) return res;
  const d = SimMath.hypot(e.x - u.x, (e.y - u.y) * 0.7); return d <= u.vision ? { t: e, d: d } : res;
}

/* SYNASPISMOS (Phalange, docs/14 §9.1) — SCAN DE FORMATION (déterministe, aucun world.rng). Pour chaque porteur
 * (u.formation), compte les alliés Phalange (creatureId 'oly_hoplite', vivants, même camp, self exclu) dans le rayon
 * CFG.phalange.formRadius et pose u.formCount = min(count, formCap). Les Hoplites (mortels) comptent comme membres du
 * bloc (ils fournissent le mur) mais NE bénéficient pas eux-mêmes (formation=false → non porteurs). Le CHEVALIER D'ARÈS
 * (oly_hoplite légendaire) est EXCLU du scan (u.rank==='legendaire') : il commande le bloc en tête, il n'agglutine pas
 * et ne compte pas comme membre du mur des Myrmidons. Appelé une fois par
 * pas dans updateWorld (positions du pas précédent) avant la boucle d'unités et les frappes → cohérent pour damage(). */
/* Réduction de dégât du MUR DE BOUCLIERS pour un compte d'alliés donné. Formule UNIQUE (factorisée) : réduction
 * multiplicative plafonnée = min(drCap, count × drPerAlly). Reste un % (jamais une annulation → l'AoE/venin punit
 * encore le regroupement). Utilisée par updateFormations (persistance sur u.shieldWallDR) ET par damage() (via la
 * valeur persistée), pour qu'il n'existe qu'UNE source de vérité. */
function shieldWallDR(count, perAlly) {
  if (!CFG.phalange || count <= 0) return 0;
  return Math.min(CFG.phalange.drCap, count * (perAlly || CFG.phalange.drPerAlly));
}

function updateFormations(world) {
  if (!CFG.phalange) return;
  const r2 = CFG.phalange.formRadius * CFG.phalange.formRadius, cap = CFG.phalange.formCap;
  for (const u of world.units) {
    if (u.dead || !u.formation || u.squadLeader != null) continue;   // une escorte de Champion (docs/14 §9.1) ne participe PAS au Synaspismos : elle suit son chef en carré
    let n = 0;
    for (const e of world.units) {
      if (e === u || e.dead || e.hp <= 0 || e.side !== u.side || e.creatureId !== 'oly_hoplite' || e.squadLeader != null) continue;   // escorte verrouillée exclue du mur
      if (e.rank === 'legendaire') continue;   // le Champion d'Arès n'agglutine pas : il commande le bloc, ne le renforce pas comme membre
      const dx = e.x - u.x, dy = e.y - u.y;
      if (dx * dx + dy * dy <= r2) { n++; if (n >= cap) break; }
    }
    u.formCount = n;
    const S = u.skills && skill(u, 'shoulder');   // docs/24
    u.shieldWallDR = shieldWallDR(n, S ? S.each : 0);   // persisté : lu à l'identique par damage() ce frame (une seule formule)
  }
}

/* SYNASPISMOS — MUR DE LANCES (docs/14 §9.1) : un porteur en formation peut engager par-dessus le rang avant. Renvoie
 * true si un allié Phalange (oly_hoplite) s'INTERPOSE vers `tgt` : plus proche de la cible que `u` (rang devant) ET à
 * portée d'appui de `u` (u.range + spearRangeBonus). Pure géométrie, aucun world.rng → déterministe. */
function hasInterposingPhalange(u, tgt, allies) {
  if (!CFG.phalange || CFG.phalange.spearRangeBonus <= 0) return false;
  const dU2 = (tgt.x - u.x) * (tgt.x - u.x) + (tgt.y - u.y) * (tgt.y - u.y);
  const support = u.range + CFG.phalange.spearRangeBonus, support2 = support * support;
  for (const a of allies) {
    if (a === u || a.dead || a.hp <= 0 || a.creatureId !== 'oly_hoplite' || a.squadLeader != null) continue;   // escorte verrouillée exclue du mur de lances (docs/14 §9.1)
    if (a.rank === 'legendaire') continue;   // le Champion d'Arès n'est pas un membre interposant du mur de lances des Myrmidons
    const dAT2 = (tgt.x - a.x) * (tgt.x - a.x) + (tgt.y - a.y) * (tgt.y - a.y);
    if (dAT2 >= dU2) continue;                                   // l'allié doit être DEVANT (plus proche de la cible)
    const dAU2 = (a.x - u.x) * (a.x - u.x) + (a.y - u.y) * (a.y - u.y);
    if (dAU2 <= support2) return true;                           // et à portée d'appui du porteur
  }
  return false;
}

/* SYNASPISMOS — RÉALIGNEMENT DE PHALANGE, MODÈLE À CRÉNEAUX (docs/14 §9.1). Steering DÉTERMINISTE (aucun world.rng),
 * DOUX (relaxation à poids faible `strength`, comme la séparation : ne casse ni le pathing ni la séparation), appliqué
 * aux SEULS porteurs oly_hoplite en formation (u.formation, formCount>0, hors charge active). Calé sur l'axe d'avance
 * (fx = +1 à gauche, -1 à droite ; le forward est +x vers l'ennemi). Remplace le classement par X instantané (v1, qui
 * parquait les traînards EN COLONNE) par un modèle à créneaux fixes, PARTITIONNÉ EN GROUPES BORNÉS :
 *   • BLOC LOCAL = self + alliés Phalange (oly_hoplite vivants) dans formRadius. On classe le bloc par AVANCEMENT vers
 *     l'ennemi (fwd = a.x·fx), avec HYSTÉRÉSIS : un membre déjà en 1re ligne (formFront du pas précédent) garde un bonus
 *     `frontEps` → il ne cède sa place que si un traînard le dépasse RÉELLEMENT de plus de frontEps (pas de clignotement).
 *   • GROUPES DE `groupMax` (= frontMax + interstices = 4 + 3 = 7) : le bloc classé est DÉCOUPÉ en groupes bornés. Les
 *     `groupMax` plus avancés = GROUPE 0 (la ligne de combat) ; les `groupMax` suivants = GROUPE 1, positionné DERRIÈRE
 *     le groupe 0 (décalé de 2 rangs vers le sanctuaire allié) ; etc. Un 8ᵉ Myrmidon n'épaissit donc PAS un groupe plein :
 *     il AMORCE un nouveau bloc 4+3 derrière. Un groupe = exactement 2 rangs (front + interstices).
 *   • 1re LIGNE D'UN GROUPE = les `frontMax` premiers du groupe (formFront=true). `frontMax` CRÉNEAUX en Y répartis sur
 *     ±laneHalf (espacement dynamique 2·laneHalf/(frontMax−1) → 4 tiennent vraiment). Assignation GLOUTONNE nearest-slot
 *     (chaque membre → créneau libre le plus proche) → minimise les croisements ; si la ligne n'est pas pleine, les créneaux
 *     LATÉRAUX loin de tout membre restent LIBRES (un traînard viendra les combler par le côté). Mur de boucliers.
 *   • RANG ARRIÈRE D'UN GROUPE = les `frontMax−1` suivants (interstices). X reculé d'un rang (rowGap), Y calé sur un
 *     INTERSTICE DISTINCT de la 1re ligne → ils s'interposent naturellement (hasInterposingPhalange) → Mur de lances.
 *   • ATTENTE/COALESCENCE (GROUPE 0 seulement) : un porteur de 1re ligne pose `formHold=true` tant qu'un créneau est LIBRE
 *     (ligne pas pleine) ET qu'un traînard rattrapable (< holdReach, derrière le front) peut venir le combler — la boucle
 *     d'avance ralentit alors ce porteur (bornée par holdMax, cf. updateWorld) pour laisser le traînard remonter SUR LE CÔTÉ.
 * Relatif au front du bloc (qui avance avec lui) → le bloc avance comme un tout, le réalignement ne téléporte pas et ne
 * bloque pas la marche globale. u.formCount (DR) reste basé sur le RAYON (plafonné à formCap=4, qui sature la DR) : pas
 * besoin de le rendre strictement par-groupe. Déterministe : positions + id (tri stable, tie-break id), jamais world.rng.
 * Y borné ±laneHalf. */
/* Assignation de créneau STABLE (mémoire + hystérésis, docs/14 §9.1) — appariement glouton nearest-slot MAIS avec un BONUS
 * D'INCUMBENCE : chaque membre qui possédait déjà un créneau (u.formSlot) voit son coût vers CE créneau réduit de `slotEps`
 * → il le garde tant qu'un rival n'est pas plus proche du créneau de PLUS de slotEps (jamais sur une quasi-égalité). Tue le
 * cycle limite où deux interstices à X/effFwd quasi-égaux échangent leur Y frame après frame. Déterministe (tri stable,
 * tie-break i puis k ; aucun world.rng). Renvoie slotOf[i] = créneau attribué au membre i (−1 si non placé). */
function stableAssign(members, nSlots, slotYFn, slotEps) {
  const m = members.length;
  const slotOf = new Array(m).fill(-1);
  if (m <= 0 || nSlots <= 0) return slotOf;
  const pairs = [];
  for (let i = 0; i < m; i++) for (let k = 0; k < nSlots; k++) {
    const bonus = (members[i].formSlot === k) ? slotEps : 0;   // incumbent de k : coût réduit → hystérésis
    pairs.push({ i, k, d: Math.abs(members[i].y - slotYFn(k)) - bonus });
  }
  pairs.sort((p, q) => p.d - q.d || p.i - q.i || p.k - q.k);   // déterministe
  const memTaken = new Array(m).fill(false), slotTaken = new Array(nSlots).fill(false);
  for (const pr of pairs) { if (memTaken[pr.i] || slotTaken[pr.k]) continue; slotOf[pr.i] = pr.k; memTaken[pr.i] = true; slotTaken[pr.k] = true; }
  return slotOf;
}

function alignFormations(world) {
  const A = (CFG.phalange && CFG.phalange.align) ? CFG.phalange.align : null;
  if (!A) return;
  const r2 = CFG.phalange.formRadius * CFG.phalange.formRadius, lh = CFG.separation.laneHalf;
  const frontMax = Math.max(1, A.frontMax | 0);
  const nInter = Math.max(1, frontMax - 1);                         // nb d'interstices de la 1re ligne (rang arrière d'un groupe)
  const groupMax = A.groupMax ? Math.max(frontMax, A.groupMax | 0) : (frontMax + nInter);   // plafond d'un groupe : 4 avant + 3 interstices = 7
  const holdReach2 = (A.holdReach || 0) * (A.holdReach || 0);
  const slotStep = frontMax > 1 ? (2 * lh) / (frontMax - 1) : 0;   // écart Y entre créneaux (dynamique → 4 tiennent)
  const slotY = k => LANE_Y - lh + k * slotStep;                    // Y monde du créneau k (0..frontMax-1) ; frontMax==1 → LANE_Y-lh… (cas dégénéré non utilisé, frontMax=4)
  const interY = j => frontMax > 1 ? (LANE_Y - lh + (j + 0.5) * slotStep) : LANE_Y;   // Y monde de l'interstice j (0..nInter-1) : entre deux créneaux de 1re ligne
  const slotEps = A.slotEps || 0;                                   // marge d'hystérésis d'assignation de créneau (Y) — mémoire u.formSlot
  for (const u of world.units) {
    if (u.dead || !u.formation || u.squadLeader != null) continue;   // une escorte de Champion (docs/14 §9.1) est placée par updateSquad (carré), PAS par le réalignement Synaspismos
    if (u.formCount <= 0 || u.chargeLock > 0) { u.formFront = false; u.formRow = 0; u.formGroup = 0; u.formHold = false; u.formSlot = -1; continue; }   // isolé / en charge : pas de mur à tenir → LIBÈRE son créneau
    const fx = u.side === 'left' ? 1 : -1;                 // sens d'avance (forward = +x vers l'ennemi)
    // bloc local = self + alliés Phalange (oly_hoplite vivants) dans formRadius
    const block = [];
    for (const a of world.units) {
      if (a.dead || a.hp <= 0 || a.side !== u.side || a.creatureId !== 'oly_hoplite' || a.rank === 'legendaire' || a.squadLeader != null) continue;   // le Champion (légendaire) N'AGGLUTINE PAS + escorte verrouillée exclue → transparents au bloc des Myrmidons (même garde que updateFormations/hasInterposingPhalange)
      if (a !== u) { const dx = a.x - u.x, dy = a.y - u.y; if (dx * dx + dy * dy > r2) continue; }
      block.push(a);
    }
    // fwd + BIAIS D'HYSTÉRÉSIS : un membre déjà en 1re ligne garde +frontEps ; un membre déjà dans un groupe ARRIÈRE
    //   (formGroup>0 du pas précédent) garde une PÉNALITÉ −formGroup·groupEps → il reste rangé derrière et n'oscille pas
    //   entre « dernier du groupe N » et « premier du groupe N+1 » (sinon le 8ᵉ ne s'engage jamais dans le groupe arrière).
    //   tie-break : id plus petit = devant.
    const effFwd = a => a.x * fx + (a.formFront ? A.frontEps : 0) - (a.formGroup || 0) * (A.groupEps || 0);
    const eu = effFwd(u); let ahead = 0;
    for (const a of block) { if (a === u) continue; const ea = effFwd(a); if (ea > eu || (ea === eu && a.id < u.id)) ahead++; }
    // PARTITION : `ahead` = rang d'avancement de u dans le bloc → groupe g et rang DANS le groupe (ar).
    const g = Math.floor(ahead / groupMax);                // index de groupe (0 = ligne de combat), débordement → groupe suivant DERRIÈRE
    const ar = ahead - g * groupMax;                       // rang d'avancement DANS le groupe (0..groupMax-1)
    u.formGroup = g;
    u.formFront = ar < frontMax;                           // les frontMax premiers du groupe = 1re ligne ; les nInter suivants = interstices
    const depthRow = g * 2 + (u.formFront ? 0 : 1);        // profondeur en rangs : un groupe = 2 rangs (front puis interstices)
    u.formRow = depthRow;
    // ordre déterministe du bloc (effFwd desc, tie-break id asc) : sert au découpage en groupes et à l'assignation de créneaux
    const ordered = block.slice().sort((p, q) => { const d = effFwd(q) - effFwd(p); return d !== 0 ? d : (p.id - q.id); });
    // bord d'attaque du bloc = fwd max des `frontMax` plus avancés (1re ligne du groupe 0) ; les rangs reculent depuis là
    let blockFrontFwd = -Infinity;
    const mm = Math.min(ordered.length, frontMax);
    for (let i = 0; i < mm; i++) { const f = ordered[i].x * fx; if (f > blockFrontFwd) blockFrontFwd = f; }
    if (blockFrontFwd === -Infinity) blockFrontFwd = u.x * fx;
    const lineFwd = blockFrontFwd - depthRow * A.rowGap;   // ligne cible (fwd) du rang de u : recule avec le groupe et le rang
    const gStart = g * groupMax;
    if (u.formFront) {
      // 1re LIGNE DE CE GROUPE = ordered[g·groupMax … +frontMax). ASSIGNATION nearest-slot STABLE (mémoire u.formSlot +
      //   hystérésis slotEps) : chaque membre GARDE son créneau tant qu'un rival n'est pas plus proche de PLUS de slotEps
      //   (min. croisements + pas d'échange en boucle ; créneaux latéraux LIBRES quand la ligne n'est pas pleine → coalescence par le côté).
      const gCount = Math.max(0, Math.min(frontMax, ordered.length - gStart));   // nb de membres réellement en 1re ligne de CE groupe
      const gFront = ordered.slice(gStart, gStart + gCount);
      const slotOfMember = stableAssign(gFront, frontMax, slotY, slotEps);
      const ui = gFront.indexOf(u);
      const assigned = ui >= 0 ? slotOfMember[ui] : -1;
      if (ui >= 0) u.formSlot = assigned;                          // MÉMOIRE : le créneau désormais possédé (source d'hystérésis au frame suivant)
      const targetY = assigned >= 0 ? slotY(assigned) : u.y;
      u.x += (lineFwd * fx - u.x) * A.strength;                    // rejoint la ligne de front de son groupe
      u.y += (clamp(targetY, LANE_Y - lh, LANE_Y + lh) - u.y) * A.strength;
      // ATTENTE/COALESCENCE — GROUPE 0 (ligne de combat) uniquement : créneau libre ET traînard rattrapable DERRIÈRE la
      //   ligne, dans holdReach → RALENTIR (borné dans updateWorld) pour le laisser combler un créneau latéral par le côté.
      //   Restreinte au groupe 0 : les groupes arrière ne stallent pas la marche (ils coalescent en avançant).
      let hold = false;
      if (g === 0 && gCount < frontMax) {
        for (const a of world.units) {
          if (a === u || a.dead || a.hp <= 0 || a.side !== u.side || a.creatureId !== 'oly_hoplite') continue;
          if (gFront.indexOf(a) >= 0) continue;                    // déjà en 1re ligne ici → pas un traînard
          if (a.x * fx >= lineFwd - A.frontEps) continue;          // pas derrière le front → rien à attendre
          const dx = a.x - u.x, dy = a.y - u.y;
          if (dx * dx + dy * dy <= holdReach2) { hold = true; break; }
        }
      }
      u.formHold = hold;
    } else {
      // RANG ARRIÈRE DU GROUPE : X reculé d'un rang (lineFwd). Y = un INTERSTICE DISTINCT de la 1re ligne. ASSIGNATION STABLE
      //   (mémoire u.formSlot + hystérésis slotEps) sur les nInter interstices → les traînants se RÉPARTISSENT sur les intervalles
      //   (mur de lances étalé) SANS échanger leur créneau en boucle. Au-delà de nInter, le débordement est déjà passé au GROUPE
      //   suivant par la partition (ar < groupMax). gBack = les interstices de CE groupe, dans l'ordre d'avancement.
      const gBack = ordered.slice(gStart + frontMax, gStart + groupMax);
      const slotOfInter = stableAssign(gBack, nInter, interY, slotEps);
      const bi = gBack.indexOf(u);
      const jAssigned = bi >= 0 ? slotOfInter[bi] : -1;
      if (bi >= 0) u.formSlot = jAssigned;                  // MÉMOIRE de l'interstice possédé (hystérésis au frame suivant)
      const targetY = jAssigned >= 0 ? interY(jAssigned) : u.y;
      u.x += (lineFwd * fx - u.x) * A.strength;
      u.y += (clamp(targetY, LANE_Y - lh, LANE_Y + lh) - u.y) * A.strength;
      u.formHold = false;
    }
    u.y = clamp(u.y, LANE_Y - lh, LANE_Y + lh);            // reste sur la route
  }
}

/* --- Boucle de simulation --- */
/* TOURS SUR LA ROUTE (docs/04 §2) — contournement : une unité EN MARCHE dont le Y tombe dans l'emprise d'une tour proche
 * se décale vers le bord libre le plus proche, à sa vitesse de marche. Jamais de blocage : X n'est pas touché, et s'il
 * n'existe aucun passage dans le couloir l'unité traverse. La cible que l'unité va frapper n'est pas contournée.
 * Déterministe (géométrie pure, égalité tranchée par la parité de l'id) ; sans tour sur la route, ne fait rien. */
function avoidRoadTowers(world, dt) {
  const T = CFG.tower, lo = LANE_Y - CFG.separation.laneHalf, hi = LANE_Y + CFG.separation.laneHalf;
  const road = [];
  for (const b of world.buildings) {
    if (b.dead || b.type !== 'tower') continue;
    const k = towerScale(b.rankNum) * buildingSpan(b.facing), h = T.footY * k;   // tournée, la tour occupe plus de largeur
    if (b.y + h > lo && b.y - h < hi) road.push({ b: b, reach: T.footX * k + T.lookAhead, y0: b.y - h, y1: b.y + h });
  }
  if (!road.length) return;
  for (const u of world.units) {
    if (u.dead || (u.anim !== 'walk' && u.anim !== 'shieldWalk')) continue;   // à l'arrêt, au combat ou figée dans un geste
    const near = road.filter(r => r.b !== u.tgtTower && Math.abs(u.x - r.b.x) < r.reach);
    const free = y => y >= lo && y <= hi && !near.some(r => y > r.y0 && y < r.y1);
    if (!near.length || free(u.y)) continue;
    let best = null, bd = Infinity;
    for (const r of near) for (const y of (u.id % 2 ? [r.y0, r.y1] : [r.y1, r.y0])) {
      const d = Math.abs(y - u.y);
      if (free(y) && d < bd - 1e-6) { best = y; bd = d; }
    }
    if (best == null) continue;
    const step = u.speed * moveFactor(u) * dt * 1.5;   // > recentrage de marche (×0,4)
    u.y += clamp(best - u.y, -step, step);
  }
}

/* Delayed actions (combat-sync): counts each one down, then fires it once. Cancelled if its author dies first. Returns those still waiting. */
function runPending(list, dt, fire) {
  for (const q of list) {
    q.t -= dt;
    if (q.src.dead) q.done = true;
    else if (q.t <= 0) { q.done = true; fire(q); }
  }
  return list.filter(q => !q.done);
}

/* Overtaking on the march (docs/01). pace: what a creature advances at, 0 when it stands (fights, rooted). */
function marchPace(u) { return u.anim === 'walk' ? u.speed * moveFactor(u) : 0; }
/* Where a creature on the march heads across the road: the middle, or the closest free place beside the slower allies in
 * front of it. Road full: it stays on its line and slips through (see the separation). */
function marchLine(world, u) {
  const S = CFG.separation, dir = u.side === 'left' ? 1 : -1, pace = u.speed * moveFactor(u), lo = LANE_Y - S.laneHalf, hi = LANE_Y + S.laneHalf, slow = [];
  for (const o of world.units) {
    if (o === u || o.dead || o.side !== u.side || marchPace(o) >= pace) continue;
    const ahead = (o.x - u.x) * dir;
    if (ahead > -S.radius && ahead < S.overtake.look) slow.push(o.y);
  }
  const free = y => y >= lo && y <= hi && slow.every(s => Math.abs(s - y) >= S.radius);
  if (free(LANE_Y) && slow.every(s => (s - LANE_Y) * (s - u.y) > 0)) return LANE_Y;   // nobody between it and the middle
  if (free(u.y)) return u.y;
  let best = u.y, bestD = Infinity;
  const side = u.id % 2 ? 1 : -1, gap = S.radius + 0.5;   // both sides as good: half of them on each
  for (const s of slow) for (const y of [s + side * gap, s - side * gap]) { const d = Math.abs(y - u.y); if (d < bestD && free(y)) { best = y; bestD = d; } }
  return best;
}

function updateWorld(world, dt) {
  world.t += dt;
  if (Math.floor(world.t / 60) !== Math.floor((world.t - dt) / 60) && fullGame(world)) for (const side of ['left', 'right']) recomputeIncome(world, world.players[side]);

  // 1) économie + Faveur + recharge des pouvoirs
  for (const side of ['left', 'right']) {
    const p = world.players[side];
    if (p.away) { p.sanctuaire.flash = Math.max(0, p.sanctuaire.flash - dt); updateToggles(world, p, dt); continue; }   // his gold and his Favour are counted on his first road
    p.incomeTimer -= dt;
    if (p.incomeTimer <= 0) { p.incomeTimer += CFG.incomeTick; p.gold += p.income; }
    if (world.sandbox || spellsDebug(p)) p.gold = CFG.sandboxGold;   // Bac à sable OU god‑mode (bouton MAX) : or illimité, maintenu chaque frame

    p.faveur = Math.min(faveurMax(p), p.faveur + faveurRegenVal(p) * dt * (p.swift || 1));
    for (let i = 0; i < p.powerCd.length; i++) p.powerCd[i] = Math.max(0, p.powerCd[i] - dt * (p.swift || 1));
    p.sanctuaire.flash = Math.max(0, p.sanctuaire.flash - dt);
    // 1a) pouvoirs à BASCULE (Khemet) : drain de Faveur continu + auto-coupure à 0 (cf. docs/04).
    updateToggles(world, p, dt);
    if (p.cards) updateCards(p, dt);   // docs/18
  }
  if (world.crew) for (const side of ['left', 'right']) for (const g of world.crew[side]) if (g.guest) updateToggles(world, g, dt);
  // 1a-bis) SYNASPISMOS (Phalange, docs/14 §9.1) : scan de formation → u.formCount (mur de boucliers/lances). Fait
  //   AVANT les frappes/dégâts du pas pour que la réduction de dégât s'applique aussi aux AoE de ce frame. Déterministe.
  updateFormations(world);
  if (world.skilled) updateSkills(world, dt);   // docs/24
  // 1b) frappes en attente (éclairs séquentiels)
  for (let i = world.pendingStrikes.length - 1; i >= 0; i--) {
    const s = world.pendingStrikes[i]; s.t -= dt;
    if (s.t <= 0) { applyStrike(world, s.side, s.x, s.y, s.dmg, s.radius, s.crit, s.cast); world.pendingStrikes.splice(i, 1); }
  }
  // 1c) tsunamis (Colère de Poséidon) : la vague heurte chaque ennemi une fois, l'emporte jusqu'où va son niveau, puis le blesse et l'étourdit en se brisant
  if (world.waves) for (let i = world.waves.length - 1; i >= 0; i--) {
    const wv = world.waves[i], T = CFG.tsunami, oar = world.oar ? oarAhead(world, wv) : null;
    if (oar) { wv.end = oar.x; wv.full = false; }   // the oar of Odysseus: the wave goes no further (js/oar.js)
    wv.x += wv.dir * T.speed * dt;
    const enemySanc = world.players[opposite(wv.side)].sanctuaire, shore = wv.full ? enemySanc.x - wv.dir * T.gate : wv.end;
    for (const u of world.units) {                    // une seule fois par vague et par unité (wv.hit)
      if (u.dead || u.side === wv.side || wv.hit[u.id]) continue;
      if (Math.abs(u.x - wv.x) <= T.thickness) {
        wv.hit[u.id] = true;
        if (hasStatus(u, 'immuneRanged')) continue;     // une statue ne bouge pas
        damage(world, u, T.hit, 'magie');
        if (!u.dead) wv.carried.push({ u: u, back: Math.floor(wv.carried.length / 3) % 6 * T.row });   // par rangs de trois, pour ne pas tous finir au même point
      }
    }
    for (const c of wv.carried) if (!c.u.dead) {        // portés par le front, jamais ramenés en arrière, jusqu'au bout de la vague
      const front = (wv.x + wv.dir * T.thickness - shore) * wv.dir < 0 ? wv.x + wv.dir * T.thickness : shore, x = front - wv.dir * c.back;
      if ((x - c.u.x) * wv.dir > 0) c.u.x = x;
      applyStatus(c.u, { tag: 'tsunami', kind: 'emporte', rooted: true, disarmed: true, dur: 0.2 });
    }
    if ((wv.x - wv.end) * wv.dir >= 0) { if (oar) breakOnOar(world, wv, oar);              // elle se brise ; au dernier niveau, contre le Sanctuaire ennemi, qu'elle blesse
      const blow = wv.full ? godsSpare(world, enemySanc, T.sancDmg, wv) : 0; if (blow > 0) damage(world, enemySanc, blow, 'magie');
      addShake(wv.full ? 5 : 3); sfxCombat('power', 'shore', wv.end);
      for (const c of wv.carried) if (!c.u.dead) {
        damage(world, c.u, c.u.maxHp * T.hurt / typeMult('divine', c.u.armor), 'divine');   // the share itself, whatever the armour
        if (!c.u.dead) applyStatus(c.u, { tag: 'tsunami:fin', kind: 'etourdi', rooted: true, disarmed: true, dur: T.stun });
      }
      world.waves.splice(i, 1);
    }
  }

  updatePowers(world, dt);   // two-step powers (docs/05)
  updateFragments(world, dt);
  updateRepairs(world, dt);
  updateKnell(world, dt);

  // 1d) REPOUSSE des têtes de l'Hydre (docs/14 §9.4) : après regrowDelay, +regrowCount têtes (plafond headMax) +
  //     heal healFrac × PV max. La perte (-1) a eu lieu au moment du coup tranchant (damage()) → net +1 par cycle.
  if (world.regrows) for (let i = world.regrows.length - 1; i >= 0; i--) {
    const r = world.regrows[i]; r.t -= dt;
    if (r.t <= 0) {
      const h = r.hydra;
      if (h && !h.dead && h.hp > 0) {
        h.hydraHeads = Math.min(CFG.lerne.headMax, h.hydraHeads + CFG.lerne.regrowCount);
        h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * CFG.lerne.healFrac));
      }
      world.regrows.splice(i, 1);
    }
  }

  // 2) listes d'attaquables par camp (cibles pour l'adversaire)
  const atk = { left: [world.players.left.sanctuaire], right: [world.players.right.sanctuaire] };
  for (const u of world.units) if (!u.dead) atk[u.side].push(u);
  for (const b of world.buildings) if (!b.dead && !b.calm) atk[b.side].push(b);   // calm: a sphinx that lets one through (js/feats.js)
  for (const w of world.walls) if (!w.dead) atk[w.side].push(w);
  const wallX0 = world.walls.length ? new Map(world.units.map(u => [u.id, u.x])) : null;   // positions avant le pas (blockByWalls)

  // 3) spawns + tours
  let together = false;   // a dwelling waits for the others (releaseTogether)
  for (const b of world.buildings) {
    if (b.dead) continue;
    b.flash = Math.max(0, b.flash - dt);
    if (b.sway || b.ward) updateSway(b, dt);   // Bienfaits et Fléaux (docs/18, js/cards.js)
    if (b.type === 'recruit') {
      const pace = knellPhase(world) === 4 ? 0 : b.sway ? swayPace(b) : 1;   // the Silence: nothing is born any more
      if (!b.paused && pace > 0) {   // production interrompue par le joueur → timer gelé (reprend où il en était)
        b.spawnTimer -= dt * pace;
        // Muster (docs/04) : musterSize>0 → l'unité produite est RETENUE (b.reserve++) au lieu de sortir.
        if (b.spawnTimer <= 0) { b.spawnTimer += b.interval; if (b.musterSize > 0 || b.sync) b.reserve++; else spawnUnit(world, b); }
      }
      // Libération du lot dès que le quota est atteint (auto), OU vidange si le muster est repassé à 0 (UI)
      // avec une réserve encore en attente. Chaque frame → réessaie ce que l'unitCap a bloqué au frame précédent.
      if (b.sync) together = true; else if (b.reserve > 0 && (b.musterSize === 0 || b.reserve >= b.musterSize)) releaseMuster(world, b);
    } else { // tour — n'attaque que les unités ennemies
      b.atkTimer -= dt;
      if (b.atkTimer > 0 || b.calm) continue;   // recharge : aucune cible à chercher
      const nt = b.hears ? nearestTarget(b, foesOf(world, b.side).filter((u) => u !== b.hears)) : nearestFoe(world, b);
      if (nt.t && nt.d <= b.range) {
        b.atkTimer = 1 / b.atkSpeed + overrun(b.atkTimer, dt);
        const shot = BUILDING_DEFS[b.defId].shot;   // apparence du tir par faction (docs/04 « Tir des tours »)
        spawnProjectile(world, b, nt.t, b.dmg, b.attack, shot.c, shot.kind);
      }
    }
  }

  if (together) releaseTogether(world);

  // 4) unités : vision limitée → engage si une cible est en vue, sinon marche centrale
  for (const u of world.units) {
    if (u.dead) continue;
    if (u.still) { u.flash = Math.max(0, u.flash - dt); u.anim = 'idle'; continue; }   // js/workshop.js : figée
    if (u.spectral && updateSpectral(world, u, dt)) continue;
    u.flash = Math.max(0, u.flash - dt);
    u.lunge = Math.max(0, u.lunge - dt);
    u.spearWall = false;   // Synaspismos : recalculé chaque frame dans la boucle de frappe (false par défaut = pas de mur de lances ce pas)
    u.animLock = Math.max(0, u.animLock - dt);
    if (u.furyT > 0) { u.furyT -= dt; if (u.furyT <= 0) endFury(u); }   // FUREUR DE L'OURSE (docs/14 §9.2)
    if (u.abilityCds) for (const k in u.abilityCds) if (u.abilityCds[k] > 0) u.abilityCds[k] = Math.max(0, u.abilityCds[k] - dt);   // cooldowns de capacité génériques — déterministe
    u.atkTimer -= dt;
    tickStatuses(u, dt, world);   // SOCLE DE STATUTS (docs/14 §9.7) : décompte/expiration ; un 'lethal' peut tuer l'unité ici
    if (u.dead) continue;         // un statut létal (étouffement, vague 2) vient d'abattre l'unité → on la saute
    // VERROU DE LANCER (CATAPULTER, combat-sync docs/10 & 14) : pendant le clip 'Throw', le Cyclope est FIGÉ dans son
    // geste — il n'engage pas, n'attaque pas, ne marche pas via la logique normale. ANIM-DRIVEN : le clip porte son
    // root-motion → c'est l'ANIM qui déplace le corps (pieds plantés) ; la SIM GÈLE u.x/u.y le temps du geste, puis
    // RECALE la position sur le déplacement final 2D de l'anim (applyCatapultLunge), tourné par le yaw de visée, à
    // l'instant où le verrou retombe. Déterministe (recalage dérivé de throwTx/throwTy/u.x/u.y + constantes). Le rocher
    // différé (pendingCatapults) part à releaseFrac × duration, indépendamment de cette boucle.
    // VERROU DE CHARGE (CHARGE D'ARÈS, docs/14 §9.1) : pendant le dash, le Champion est FIGÉ dans son geste — il
    //   n'acquiert pas de cible, ne se déplace pas normalement, n'attaque pas. updateCharge le fait GLISSER le long du
    //   couloir (sim autoritative → u.x/u.y) et piétine au passage ; à l'échéance il libère l'état et engage au pas
    //   suivant. Placé AVANT throwLock/castLock (états mutuellement exclusifs) : une capacité à la fois par unité.
    if (u.chargeLock > 0) { updateCharge(world, u, dt); continue; }
    if (u.throwLock > 0 && u.throwDur > 0) {
      u.throwLock = Math.max(0, u.throwLock - dt);
      if (u.throwLock <= 0) {   // verrou retombé → recalage final 2D selon la visée
        applyCatapultLunge(u);
        u.throwLunge = null; u.throwDur = 0;
        // ⚠️ HANDOFF SANS POP : on bascule u.anim hors 'throw' DÈS CE TICK — le MÊME où u.x/u.y sautent en avant.
        //   Le renderer coupe alors net throw→idle (modèle repasse in-place) EN SYNCHRO du saut de groupe → monde
        //   continu. Si on laissait u.anim='throw' ce tick (anim bascule au tick suivant), il y aurait 1 frame avec
        //   groupe-avancé + modèle-throw-avancé = double-avance (~+7 u) visible. La logique normale reprend au tick suivant.
        u.anim = 'idle';
      } else {
        u.anim = 'throw';   // encore en plein geste : figé, la sim ne déplace plus u.x/u.y (l'anim porte l'avance dans le groupe)
      }
      continue;   // figé : pas d'engagement/déplacement/attaque normale ce pas
    }
    // VERROU DE RAYON (« Rayon de l'œil », combat-sync docs/10 & 14 §6) : pendant le geste, le Cyclope est FIGÉ —
    //   la TÊTE s'incline vers le bas (procédural, renderer) puis le rayon part à releaseFrac × duration (pendingBeams).
    //   ≠ Catapulter : PAS de root-motion → la sim ne déplace ni ne recale u.x/u.y (le corps reste en place). Le rayon
    //   différé est appliqué dans la passe pendingBeams, indépendamment de cette boucle.
    if (u.castLock > 0) {
      u.castLock = Math.max(0, u.castLock - dt);
      u.anim = u.castLock > 0 ? 'cast' : 'idle';
      if (u.castLock <= 0) { u.castDur = 0; u.beamDir = null; }
      continue;   // figé pendant le canalisation du rayon
    }
    // VERROU DE TRAIT (« Trait d'Atalante », combat-sync docs/10 & 14 §9.2) : pendant le geste de tir à l'arc, Atalante
    //   est FIGÉE — elle n'engage/attaque/marche pas ; le clip 'Attack' joue (renderer, anim 'trait'). La flèche est
    //   décochée à releaseFrac × duration (passe pendingTraits, indépendante). ≠ Catapulter : PAS de root-motion → la
    //   sim ne déplace ni ne recale u.x/u.y. À l'échéance du verrou l'unité reprend son comportement normal au pas suivant.
    if (u.traitLock > 0) {
      u.traitLock = Math.max(0, u.traitLock - dt);
      u.anim = u.traitLock > 0 ? 'trait' : 'idle';
      continue;   // figé pendant le tir infaillible
    }
    // VERROU DE REGARD (« Regard pétrifiant » de Méduse, combat-sync docs/10 & 14 §9.6) : pendant le geste, Méduse est
    //   FIGÉE — elle présente son visage (clip 'attack', renderer, u.anim='gaze') face à la direction figée (u.gazeDir).
    //   Le faisceau + la pétrification tombent à releaseFrac × duration (passe pendingGazes, indépendante). ≠ Catapulter :
    //   PAS de root-motion → la sim ne déplace ni ne recale u.x/u.y. À l'échéance du verrou elle reprend son comportement.
    if (u.gazeLock > 0) {
      u.gazeLock = Math.max(0, u.gazeLock - dt);
      u.anim = u.gazeLock > 0 ? 'gaze' : 'idle';
      if (u.gazeLock <= 0) u.gazeDir = null;
      continue;   // figé pendant la projection du regard
    }
    // VERROU D'APPEL (« Appel aux armes », combat-sync docs/10 & 14 §9.1) : pendant le geste, le Champion est FIGÉ, lance
    //   levée (clip 'rally', renderer). L'escouade APPARAÎT à releaseFrac × duration (passe pendingRallies, indépendante).
    //   ≠ Catapulter : PAS de root-motion → la sim ne déplace pas u.x/u.y (le chef reste sur place → l'escouade naît pile
    //   derrière lui). Le chef mort en plein verrou est déjà écarté (u.dead en tête de boucle) → aucune escouade fantôme.
    if (u.rallyLock > 0) {
      u.rallyLock = Math.max(0, u.rallyLock - dt);
      u.anim = u.rallyLock > 0 ? 'rally' : 'idle';
      continue;   // figé pendant l'appel
    }
    // VISÉE DU TRAIT (docs/14 §9.2) : tant que le joueur VISE avec le Trait, l'unité SOURCE (u.aimingAbility, posé par la
    //   couche UI) BANDE l'arc et NE se déplace/n'attaque PLUS. Le gel SIM manquait — le flag était « purement visuel » (lu
    //   par les seuls renderers), d'où l'Atalante qui GLISSAIT (sim qui avance sous une pose figée) et TIRAIT (attaque
    //   normale sous la pose de visée) pendant la visée. Symétrique amont du verrou traitLock (qui gère la décoche). Gardé
    //   contre les autres verrous (traitLock déjà traité au-dessus). aimingAbility n'est JAMAIS posé en headless → aucun
    //   impact sur les tests ni le déterminisme. Se lève seul dès la décoche/annulation (syncAbilityAim remet le flag à false).
    if (u.aimingAbility && !u.traitLock && !u.throwLock && !u.castLock && !u.chargeLock) { u.anim = 'aim'; continue; }
    // JAUGES DE CRÉATURE (docs/14 §6) : la MANA régénère passivement (clampée) ; la FAVEUR de créature se charge
    // SURTOUT au combat (créditée dans damage()) mais peut porter une régén passive LENTE (faveurRegen) → une capacité
    // de longue portée reste utilisable hors mêlée. Puis les capacités AUTO prêtes tirent d'elles-mêmes (boucle générique).
    // Régén PASSIVE des jauges (TABLE GAUGE_DEFS) : mana (magie), faveur (régén lente optionnelle en plus du combat),
    //   charisme (régén pure de l'Appel). Chaque jauge clampe à son max ; une jauge sans regen (ou retirée) est sautée.
    for (const kind in GAUGE_DEFS) {
      const d = GAUGE_DEFS[kind], rg = u[d.regen];
      if (rg) u[d.cur] = Math.min(u[d.max], (u[d.cur] || 0) + rg * dt);
    }
    if (!u.bears) updateAutoAbilities(world, u, atk);
    if (u.castLock > 0) { u.anim = 'cast'; continue; }   // un rayon vient de démarrer ce pas → figé dès maintenant (pas d'attaque parasite)
    if (u.rallyLock > 0) { u.anim = 'rally'; continue; }   // l'Appel vient de démarrer ce pas → figé dès maintenant (pas de marche parasite → l'escouade naît pile derrière le chef immobile)
    // ENGEANCE DE LERNE (docs/14 §9.4) : évalue/entretient les CONSTRICTIONS. Tant qu'elle enserre une proie (constrictLock),
    //   l'Hydre ne marche plus, mais elle continue de mordre ce qui est à sa portée, proie comprise.
    if (u.constrict && !u.bears) updateConstriction(world, u, dt, atk[opposite(u.side)]);
    const gripping = !!(u.constrict && u.constrictLock);   // nailed in place, still biting
    // Position AVANT tout déplacement de ce pas → sert à dériver la direction de regard « par défaut » (contrat faceX/Y).
    const preMoveX = u.x, preMoveY = u.y;
    // SOCLE DE STATUTS (docs/14 §9.7) : ralenti de déplacement (produit des slowMove).
    let spd = u.speed * moveFactor(u);   // vitesse effective
    // BASCULE Défense ultime (docs/14 §9.1) : le Champion ralentit quand son carré est formé (posture). Les escortes
    //   sont placées par updateSquad (position overridée) → seul le Champion (u.squareOn) porte ce ralenti d'avance.
    if (u.squareOn && CFG.phalange && CFG.phalange.defenseUltime && !(u.skills && skill(u, 'jar'))) spd *= (CFG.phalange.defenseUltime.slowMul || 1);
    // SYNASPISMOS — ATTENTE/COALESCENCE (docs/14 §9.1) : un porteur de 1re ligne avec un créneau libre + un traînard
    //   rattrapable (u.formHold, posé par alignFormations au pas précédent) RALENTIT son avance (×holdSlow) pour laisser
    //   le traînard combler le créneau SUR LE CÔTÉ. BORNÉ : au-delà de holdMax (s) cumulées, ou si l'attente cesse,
    //   l'avance reprend et holdT décroît → jamais de blocage permanent ni d'exploit de stall. N'affecte QUE l'avance.
    if (u.formation) {
      const AH = (CFG.phalange && CFG.phalange.align) ? CFG.phalange.align : null;
      if (AH && u.formHold && u.holdT < AH.holdMax) { u.holdT += dt; spd *= AH.holdSlow; }
      else u.holdT = Math.max(0, u.holdT - dt);
    }
    const res = riposte(world, u, acquireTarget(u, atk[opposite(u.side)]), atk[opposite(u.side)]);       // ciblage d'unité : ennemi le plus proche (plus de priorité Dromos depuis §9.1)
    const armed = u.haste > 0 ? armedBy(world, u) : null, bow = armed && armed.bow;   // Durga: an ally that shoots is in her
    const seen = !u.bears && (res.t && res.d <= (bow ? Math.max(u.vision, bow.vision) : u.vision)) ? res.t : null;   // bears: hands full of the oar, walks on without fighting (js/oar.js)
      // n'engage que dans son champ de vision
    const tgt = seen || (u.call && !u.call.dead && !u.bears ? u.call : null);   // call: someone besieges the Sanctuary, further than it sees (js/war.js)
    // SYNASPISMOS — MUR DE LANCES (docs/14 §9.1) : un porteur en formation dont un allié Phalange s'interpose engage la
    //   cible avec une portée ÉTENDUE (les rangs arrière frappent par-dessus). Sinon portée de mêlée normale (range+2).
    let engageRange = u.range + 2;
    if (u.formation && tgt && hasInterposingPhalange(u, tgt, atk[u.side])) { engageRange = u.range + CFG.phalange.spearRangeBonus; u.spearWall = true; }   // persisté pour le renderer (reflet/trait de lance)
    if (gripping) engageRange = u.range + CFG.lerne.reach + 4;   // as far as her grip holds: the prey itself is always within bite
    const nearby = engageRange; if (bow) engageRange = Math.max(engageRange, bow.range + 2);
    const inRange = seen && res.d <= engageRange;
    if (u.skills) updateSkilled(world, u, dt, !!inRange);   // docs/24
    u.tgtTower = tgt && tgt.type === 'tower' ? tgt : null;   // on ne contourne pas la tour qu'on va frapper (avoidRoadTowers)
    if (inRange) {
      // NICHÉE D'ÉCHIDNA (docs/14 §9.3) : calcule une seule fois la morsure multiple / adjacence du pas.
      // - Cerbère (u.tetany) : recomputé CHAQUE pas engagé pour MAINTENIR la tétanie (modèle 2), même hors frame d'attaque.
      // - Orthros (u.heads>=2 sans tétanie) : recomputé seulement à la frame d'attaque (paresseux ci-dessous).
      let bites = null;
      if (u.tetany) { bites = collectBites(u, tgt, atk[opposite(u.side)]); maintainTetany(world, u, bites); }
      // cible à portée → attaque (bloquée si DÉSARMÉE : tétanie, étouffement…)
      if (canAttack(u) && u.atkTimer <= 0) {
        const cd = (1 / paceOf(u)) / attackFactor(u);   // cadence ralentie (slowAttack) → cooldown allongé (×1 sans statut)
        u.atkTimer = cd + overrun(u.atkTimer, dt); u.lunge = 0.16;
        u.animLock = Math.min(cd, 1.5);   // tient l'état 'attack' ~le temps du cooldown : le clip joue (et boucle) en synchro sans être tronqué (ancien forfait 0.5 s coupait toute attaque à ~50 %). Cap 1.5 s (≥ cycle du preset heavy atkSpeed 0.7 = 1,43 s, sinon flash idle de 30 ms entre deux coups) → un attaquant très lent relâche en idle entre deux coups.
        if (bow && !u.projectile && res.d > nearby) {   // too far for her own weapon: the bow of her ally, and her own again at close quarters
          const cycle = 1 / paceOf(u);
          world.pendingProjectiles.push({ src: u, target: tgt, dmg: u.dmg, attack: bow.attack, kind: bow.projKind, color: bow.projColor || '#ffe9a0', t: Math.min(0.9, u.meleeImpactFrac != null ? u.meleeImpactFrac : 0.4) * cycle, bow: bow });
        } else if (u.heads >= 2) {
          // MORSURE MULTIPLE : distribue les têtes sur les créatures adjacentes (excédent cumulé sur la principale).
          // Chaque morsure = dégâts d'attaque × nb de têtes ; suit le même chemin de dégât (immédiat ou différé à la
          // frame de contact meleeImpactFrac via pendingHits) que l'attaque simple.
          if (!bites) bites = collectBites(u, tgt, atk[opposite(u.side)]);
          const cycle = 1 / paceOf(u);
          const hitDelay = (u.meleeImpactFrac != null) ? Math.min(u.meleeImpactFrac * cycle, cycle * 0.9) : 0;
          for (const b of bites.selected) {
            const bdmg = u.dmg * b.heads;
            if (hitDelay > 0) world.pendingHits.push({ src: u, target: b.target, dmg: bdmg, attack: u.attack, range: u.range, t: hitDelay });
            else { sfxCombat('unitHit', u, b.target); damage(world, b.target, bdmg, u.attack, u); }   // `u` = source → crédit Faveur de créature
          }
        } else if (u.projectile) {
          // Délai d'armement (wind-up) : le projectile ne PART pas à l'instant de l'attaque ; il est mis en
          // attente et lancé à l'instant de LANCER de l'anim. Cale « bras se baisse → ramasse → lève → lance ».
          // Source du délai (en fraction d'abord, repli secondes) :
          //   - projReleaseFrac (0–1) défini → délai = releaseFrac × cycleEffectif (cycle = 1/atkSpeed). En FRACTION
          //     du cycle → reste calé sous un bonus de cadence (qui réduit le cycle, donc le délai, proportionnellement).
          //   - sinon → repli sur projWindup (secondes absolues), comportement historique inchangé.
          // Plafonné sous le cooldown (90 %) pour ne jamais empiéter sur l'attaque suivante.
          const cycle = 1 / paceOf(u);
          const windRaw = (u.projReleaseFrac != null) ? (u.projReleaseFrac * cycle) : (u.projWindup || 0);
          const wind = Math.min(windRaw, cycle * 0.9);
          if (wind > 0) {
            world.pendingProjectiles.push({ src: u, target: tgt, dmg: u.dmg, attack: u.attack,
              kind: u.projKind, color: u.projColor || '#ffe9a0', t: wind });
          } else {
            spawnProjectile(world, u, tgt, u.dmg, u.attack, u.projColor || '#ffe9a0', u.projKind);
          }
        } else if (u.meleeImpactFrac != null) {
          // Mêlée SYNCHRONISÉE (combat-sync, docs/10) : le dégât ne tombe PAS au tick d'attaque ; il est retardé
          // à la frame de CONTACT de l'arme (estoc à l'extension max). Délai = meleeImpactFrac × cycleEffectif,
          // en FRACTION du cycle (1/atkSpeed) → reste calé sous bonus de cadence. Plafonné à 90 % du cooldown
          // pour ne jamais empiéter sur le coup suivant. À l'échéance, le coup ne porte que si la cible est encore
          // valide (vivante + à portée raisonnable) ; sinon il fizzle proprement (comme un projectile à l'arrivée).
          const cycle = 1 / paceOf(u);
          const hitDelay = Math.min(u.meleeImpactFrac * cycle, cycle * 0.9);
          if (hitDelay > 0) {
            // range = engageRange (élargie pour le MUR DE LANCES d'un porteur en formation) → le coup ne fizzle pas au contact.
            // venom : la MORSURE de base à venin (Hydre) est PORTÉE par le coup différé et appliquée au CONTACT (biteVenom),
            //   PAS au windup → une morsure PARÉE (Défense ultime) n'empoisonne pas (docs/14 §9.1). u.constrict null ailleurs → false.
            world.pendingHits.push({ src: u, target: tgt, dmg: u.dmg, attack: u.attack, range: engageRange, t: hitDelay, venom: !!(u.constrict && u.constrict.venom) });
          } else {
            sfxCombat('unitHit', u, tgt);                             // son d'impact = instant du dégât
            const parried = damage(world, tgt, u.dmg, u.attack, u);   // `u` = source → crédit Faveur de créature
            if (!parried) { biteVenom(world, u, tgt); artefactHit(world, u, tgt, u.dmg, u.attack); }   // VENIN (§9.4) seulement si le coup a PORTÉ (pas paré)
          }
        } else {
          sfxCombat('unitHit', u, tgt);                               // son d'impact = instant du dégât
          const parried = damage(world, tgt, u.dmg, u.attack, u);     // mêlée immédiate : `u` = source → crédit Faveur de créature
          if (!parried) { biteVenom(world, u, tgt); artefactHit(world, u, tgt, u.dmg, u.attack); }   // VENIN (§9.4) seulement si le coup a PORTÉ (pas paré)
        }
      }
    } else if (canMove(u) && !gripping) {   // SOCLE DE STATUTS (docs/14 §9.7) : une unité IMMOBILISÉE (rooted : tétanie…) ne se déplace plus
      if (u.errand) {   // the volunteer of the pails walks where he is sent, back included, and waits there (js/pails.js)
        const dx = u.errand.x - u.x, dy = u.errand.y - u.y, d = SimMath.hypot(dx, dy), step = Math.min(d, spd * dt); if (d > 0) { u.x += dx / d * step; u.y += dy / d * step; }
      } else if (tgt) {
        // PAS 2D NORMALISÉ vers la cible (docs/01) : vrai vecteur (X ET Y à pleine vitesse selon la direction) au lieu
        //   du X plein signe + Y demi-vitesse d'avant → l'unité peut REBROUSSER CHEMIN vers un ennemi DERRIÈRE elle
        //   (nearestTarget est déjà omnidirectionnel). Le clamp de couloir (laneHalf) en aval reste le dernier mot.
        const dx = tgt.x - u.x, dy = tgt.y - u.y, d = SimMath.hypot(dx, dy) || 1, step = spd * dt;
        u.x += (dx / d) * step;
        // Composante Y BORNÉE au résidu à parcourir (anti-oscillation sur les blocs de Phalange : on ne dépasse jamais
        //   le Y de la cible, donc pas de va-et-vient quand séparation + steering se disputent le même pas).
        u.y += clamp((dy / d) * step, -Math.abs(dy), Math.abs(dy));
      } else if (!u.held) {   // held: the pillars of Thor bar the road (js/feats.js)
        // rien en vue → avance sur le chemin central vers la base ennemie + recentrage doux sur le couloir (inchangé)
        const dir = u.side === 'left' ? 1 : -1;
        u.x += dir * spd * dt;
        const line = u.formation || u.squad ? LANE_Y : marchLine(world, u), dy = line - u.y;
        u.y += clamp(dy, -1, 1) * Math.min(Math.abs(dy), spd * dt * (line === LANE_Y ? 0.4 : CFG.separation.overtake.steer));
      }
    }
    // CONTRAT DE REGARD (docs/01) — vecteur de regard UNITAIRE + DÉTERMINISTE, source de vérité pour LES DEUX renderers
    //   (« où regarde cette unité »). Priorité : (1) cible acquise EN VISION (même une escorte VERROUILLÉE en carré, même
    //   une cible DERRIÈRE) → faceTgt=true ; (2) sinon direction de déplacement EFFECTIF de ce pas ; (3) sinon (immobile,
    //   rien en vue) → vers la base ennemie. Les regards SPÉCIAUX (Catapulter throwTx/Ty, Charge chargeUx/Uy, Rayon
    //   beamDir, enlacement constrictTargets) sont posés par leurs propres champs et restent PRIORITAIRES CÔTÉ RENDU :
    //   ces unités sont figées par un verrou (continue plus haut) → faceX/Y conserve sa valeur du pas précédent, non lue.
    if (tgt) {
      const gdx = tgt.x - u.x, gdy = tgt.y - u.y, gd = SimMath.hypot(gdx, gdy);
      if (gd > 1e-6) { u.faceX = gdx / gd; u.faceY = gdy / gd; }        // regard vers la cible (norme 1)
      // cible EXACTEMENT superposée (gd≈0) → aucun vecteur défini : on CONSERVE le regard (déjà unitaire) du pas
      //   précédent ; s'il dégénérait aussi, repli sur la base ennemie. Garantit l'invariant « faceX/faceY unitaire ».
      else if (!(SimMath.hypot(u.faceX || 0, u.faceY || 0) > 1e-6)) { u.faceX = (u.side === 'left' ? 1 : -1); u.faceY = 0; }
      u.faceTgt = true;
    } else {
      const mvx = u.x - preMoveX, mvy = u.y - preMoveY, mv = SimMath.hypot(mvx, mvy);
      if (mv > 1e-6) { u.faceX = mvx / mv; u.faceY = mvy / mv; }
      else { u.faceX = (u.side === 'left' ? 1 : -1); u.faceY = 0; }
      u.faceTgt = false;
    }
    // état d'animation (docs/10) : attaque (verrouillé) > shieldWalk (Champion en carré qui avance) > brace/idle
    //   (à portée / immobilisé) > marche.
    //   BRACE (Synaspismos, docs/14 §9.1) : un porteur qui TIENT LA LIGNE (u.formation, formCount>0) à l'arrêt/engagé
    //   (pas en charge — chargeLock a déjà `continue` plus haut — ni en train d'attaquer) pose 'brace' au lieu d'idle.
    //   Le renderer mappe clips.brace avec fallback 'idle' → non-bloquant même avant que le GLB porte le clip.
    if (u.animLock > 0) u.anim = 'attack';
    else if (u.squad && u.squareOn) {
      // CHAMPION en Défense ultime (docs/10 & 14 §9.1) : aspis LEVÉ au-dessus de la tête pendant l'avance du carré
      //   (protection anti-aérienne PUREMENT VISUELLE — la DR du carré couvre déjà les tirs). shieldWalk s'il avance,
      //   brace à l'arrêt. Renderer : fallback shieldWalk → walk si le clip manque → rien ne casse en attendant l'asset.
      u.anim = (inRange || !canMove(u)) ? 'brace' : 'shieldWalk';
    }
    else if (inRange || !canMove(u) || gripping || (u.held && !tgt && !u.errand) || (u.errand && SimMath.hypot(u.errand.x - u.x, u.errand.y - u.y) < 0.5)) u.anim = (u.formation && u.formCount > 0) ? 'brace' : 'idle';
    else u.anim = 'walk';
  }

  // 4a-bis) SYNASPISMOS — RÉALIGNEMENT (docs/14 §9.1) : réoriente/compacte les blocs de Phalange (front qui remplit la
  //   largeur, rangs arrière en colonne derrière). Steering doux, déterministe. AVANT la séparation → celle-ci relaxe
  //   les chevauchements résiduels et le clamp laneHalf final borne le tout. N'affecte QUE les porteurs oly_hoplite.
  alignFormations(world);

  // 4b) séparation douce : empêche les unités d'occuper la même case (docs/01).
  // Passe de relaxation déterministe, biaisée sur l'axe Y (largeur du couloir),
  // rayon < portée de mêlée → ne touche que les unités réellement superposées.
  {
    const R = CFG.separation.radius, R2 = R * R, k = CFG.separation.strength, us = world.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i]; if (a.dead) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j]; if (b.dead) continue;
        let dx = b.x - a.x, dy = b.y - a.y; const d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;                          // pas de chevauchement → rien
        let d = Math.sqrt(d2);
        if (d < 1e-4) { dx = 0; dy = (a.id < b.id ? -1 : 1); d = 1; }   // pile au même point : sépare en Y (déterministe)
        let nx = (dx / d) * 0.35, ny = (dy / d);          // amortit X, écarte surtout en Y
        const nl = SimMath.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const push = (R - d) * 0.5 * k;
        if (a.side === b.side && (a.anim === 'walk' || b.anim === 'walk')) {   // a slower ally on the march never holds a faster one back: sideways only, and the faster one steps aside. Same for an ally that stands exactly in the way
          const gap = marchPace(a) - marchPace(b);
          if (Math.abs(gap) > 0.5 && (a.anim === b.anim || Math.abs(dy) < 1)) { const s = dy > 0 || (dy === 0 && a.id < b.id) ? 1 : -1; if (gap > 0) a.y -= s * push * 2; else b.y += s * push * 2; continue; }
        }
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
    const lh = CFG.separation.laneHalf;
    for (const u of us) if (!u.dead) u.y = clamp(u.y, LANE_Y - lh, LANE_Y + lh);   // reste sur la route
  }
  // 4b-1) TOURS SUR LA ROUTE (docs/04 §2) : les unités en marche les contournent.
  avoidRoadTowers(world, dt);
  // 4b-bis) ESCOUADE (Défense ultime, docs/14 §9.1) : place les escortes vivantes en CARRÉ TROUÉ autour de leur
  //   Champion — DERNIER MOT sur leur position (après la séparation) → le carré ne se disloque pas. Déterministe.
  for (const u of world.units) if (!u.dead && u.squad) updateSquad(world, u);
  if (wallX0) blockByWalls(world, wallX0);   // MUR CYCLOPÉEN : dernier mot sur l'avance des ennemis (docs/14 §9.5)
  updateWalls(world, dt);

  // 4c) projectiles en armement (wind-up) : laissés en attente le temps que l'anim « ramasse → lève » se déroule,
  //     puis lancés. Si la source ou la cible meurt avant la fin du délai, le jet est annulé (rien à lancer).
  world.pendingProjectiles = runPending(world.pendingProjectiles, dt, q => {
    if (!q.off && q.target && !q.target.dead) spawnProjectile(world, q.src, q.target, q.dmg, q.attack, q.color, q.kind, q.bow);
  });

  // 4d) coups de mêlée retardés (combat-sync) : le dégât a été planifié à la frame de CONTACT de l'arme (estoc).
  //     Comme un projectile à l'arrivée, le coup ne porte QUE si la cible est toujours valide à l'échéance :
  //     attaquant vivant, cible vivante, et encore à portée raisonnable (la cible a pu reculer/être repoussée).
  //     Sinon il fizzle proprement — aucun dégât sur une cible morte, aucun crash. Déterministe (délai en s).
  world.pendingHits = runPending(world.pendingHits, dt, h => {
    const tgt = h.target;
    if (h.off || !tgt || tgt.dead || SimMath.hypot(tgt.x - h.src.x, tgt.y - h.src.y) > h.range + 8) return;
    sfxCombat('unitHit', h.src, tgt);                             // son d'impact À LA FRAME DE CONTACT (pas au windup)
    const parried = damage(world, tgt, h.dmg, h.attack, h.src);   // contact : le dégât (et le FX/flinch) tombe ICI ; `h.src` = source → crédit Faveur
    if (!parried) artefactHit(world, h.src, tgt, h.dmg, h.attack);
    if (h.venom && !parried) biteVenom(world, h.src, tgt);        // VENIN (§9.4) au CONTACT, seulement si le coup a PORTÉ (une morsure PARÉE n'empoisonne pas, docs/14 §9.1)
  });

  // 4e) ROCHERS DE CATAPULTER différés (combat-sync) : le rocher a été planifié au CAST avec son impact (ix,iy) FIGÉ
  //      (déterminisme : pas de re-tirage de dispersion), mais ne NAÎT qu'à releaseFrac × duration — l'instant où la
  //      main lâche le rocher dans le clip 'Throw'. À l'échéance, il spawne (origine main côté renderer) ; si le lanceur
  //      est mort entre-temps, le jet est annulé (rien à lancer). Déterministe (délai en s, dt).
  world.pendingCatapults = runPending(world.pendingCatapults, dt, c => spawnCatapultRock(world, c));

  // 4f) RAYONS DE L'ŒIL différés (combat-sync) : la direction a été FIGÉE au cast (déterminisme) ; le rayon ne PART
  //      qu'à releaseFrac × duration — l'instant où la tête atteint son inclinaison max. À l'échéance, les dégâts
  //      perçants tombent sur le couloir (spawnBeam → applyBeamStrike) et le marqueur visuel naît. Lanceur mort → annulé.
  world.pendingBeams = runPending(world.pendingBeams, dt, bm => spawnBeam(world, bm));

  // 4f-0) REGARDS PÉTRIFIANTS différés (combat-sync, docs/14 §9.6) : la direction du cône a été FIGÉE au cast
  //      (déterminisme) ; le faisceau ne PART + la pétrification ne tombe qu'à releaseFrac × duration — l'instant où
  //      Méduse projette son regard. À l'échéance, spawnGaze applique l'effet (applyPetrifyDir) et pose le marqueur
  //      visuel world.gazes → le regard part PUIS les statues apparaissent. Lanceuse morte avant → annulé (fizzle).
  world.pendingGazes = runPending(world.pendingGazes, dt, gz => spawnGaze(world, gz));

  // 4f-bis) FLÈCHES DU TRAIT différées (combat-sync, docs/14 §9.2) : la cible a été FIGÉE au cast (déterminisme) ; la
  //      flèche SUBLIMÉE ne PART qu'à releaseFrac × duration — l'instant où Atalante décoche. À l'échéance, spawnTraitArrow
  //      crée le projectile 'trait-arrow' (homing vers la cible) ; l'EFFET tombe à l'ARRIVÉE (marqueur pr.trait), pas ici.
  //      Tireur mort entre-temps → annulé ; cible morte à la décoche → fizzle propre (dans spawnTraitArrow). Délai en s, dt.
  world.pendingTraits = runPending(world.pendingTraits, dt, t => spawnTraitArrow(world, t));

  // 4f-ter) APPEL AUX ARMES différé (combat-sync, docs/14 §9.1) : l'escouade a été planifiée au CAST mais ne NAÎT qu'à
  //      releaseFrac × duration — l'instant où la lance atteint le sommet. À l'échéance, spawnSquad la pose DERRIÈRE le
  //      Champion (position figée : il est resté immobile sous le verrou). CHEF MORT en plein verrou → annulé (aucune
  //      escouade fantôme) ; garde anti double-appel (chief.squad déjà posé). Délai en s, dt → déterministe.
  for (let i = world.pendingRallies.length - 1; i >= 0; i--) {
    const r = world.pendingRallies[i]; r.t -= dt;
    if (r.t <= 0) {
      const chief = r.chief;
      if (chief && !chief.dead && chief.hp > 0 && chief.id === r.chiefId && !chief.squad) spawnSquad(world, chief, r.cap);
      world.pendingRallies.splice(i, 1);
    }
  }

  // 4g) marqueurs visuels de RAYON (transitoires) : le renderer les consomme (origine affinée à l'œil) puis ils fondent.
  for (const bm of world.beams) bm.t -= dt;
  world.beams = world.beams.filter(bm => bm.t > 0);
  // 4g-bis) marqueurs visuels transitoires du Cri (onde) et du Regard (faisceau) — même patron : fondent sur t/life.
  if (world.cries) { for (const c of world.cries) c.t -= dt; world.cries = world.cries.filter(c => c.t > 0); }
  if (world.gazes) { for (const gz of world.gazes) gz.t -= dt; world.gazes = world.gazes.filter(gz => gz.t > 0); }

  // 5) projectiles
  for (const pr of world.projectiles) {
    const tx = (pr.target && !pr.target.dead) ? pr.target.x : pr.tx;
    const ty = (pr.target && !pr.target.dead) ? pr.target.y - 6 : pr.ty;
    pr.tx = tx; pr.ty = ty;
    const dx = tx - pr.x, dy = ty - pr.y, d = SimMath.hypot(dx, dy);
    pr.dx = dx; pr.dy = dy;
    if (d < 4 || pr.life <= 0) {
      pr.done = true;
      // Impact : le TRAIT d'Atalante (marqueur pr.trait) applique son effet INFAILLIBLE différé (kill / dégât massif) sur
      // la cible figée (applyTraitHit) ; sinon un projectile de capacité de ZONE au sol (pr.aoe) → frappe AoE dispersée à
      // son point d'arrivée (Catapulter) ; sinon impact mono-cible classique (la source `pr.src` crédite la Faveur).
      if (pr.trait || pr.aoe || (pr.target && !pr.target.dead)) sfxCombat('unitImpact', pr);   // son d'impact à l'arrivée
      if (pr.trait) applyTraitHit(world, pr.src, pr.target, pr.trait);
      else if (pr.aoe) applyAbilityStrike(world, pr.src, pr.side, pr.tx, pr.ty, pr.dmg, pr.attack, pr.aoeRadius);
      else if (pr.target && !pr.target.dead) {
        const hit = pr.dmg * (1 - (pr.attack !== 'magie' && artefactRule(pr.target, 'shotGuard') || 0)) * (pr.attack !== 'magie' && pr.target.skills ? skillCover(world, pr.target) : 1);   // Peau du lion de Némée : tirs des créatures et des tours, ni magie ni capacités
        if (pr.bow) pr.src.loosed = true;
        if (!damage(world, pr.target, hit, pr.attack, pr.src)) artefactHit(world, pr.src, pr.target, hit, pr.attack, true);
        if (pr.bow) pr.src.loosed = false;
      }
      else fxHit(pr.x, pr.y, pr.c);
    } else {
      pr.x += (dx / d) * pr.speed * dt; pr.y += (dy / d) * pr.speed * dt; pr.life -= dt;
    }
  }

  // 6) nettoyage
  world.units = world.units.filter(u => !u.dead);
  world.buildings = world.buildings.filter(b => !b.dead);
  world.projectiles = world.projectiles.filter(p => !p.done);
  for (const u of world.units) world.push[u.side] = Math.max(world.push[u.side], Math.abs(u.x - world.players[u.side].sanctuaire.x));

  // 7) condition de victoire (docs/01)
  if (world.war) return;   // decided by team (js/war.js)
  if (world.workshop) { Workshop.step(world); return; }   // nobody wins there
  if (world.players.left.sanctuaire.hp <= 0) { world.state = 'over'; world.winner = 'right'; }
  else if (world.players.right.sanctuaire.hp <= 0) { world.state = 'over'; world.winner = 'left'; }
}
/* `side` gives the game up: the other side wins at once (docs/01 « Abandonner »). Given up before LOTS.lossAfter, the game does not count (`voided`). Online, the server decides instead (server/room.mjs). */
function concede(world, side) {
  if (world.state !== 'playing' || world.war) return false;
  world.state = 'over'; world.winner = opposite(side); world.gaveUp = true; world.voided = world.t < LOTS.lossAfter; return true;
}

/* ---------------------------------------------------------------------------
 * CONTRAT DU PROJECTILE (pour le RENDU 2D/3D et l'ANIM — analogue du contrat de Rê)
 * ---------------------------------------------------------------------------
 * La sim ne dessine rien ; elle pose sur chaque projectile DE QUOI le rendre fidèlement :
 *
 *   pr.id     : identité stable (le renderer poole/suit le projectile entre frames, cf. Map id→objet 3D).
 *   pr.kind   : forme à dessiner. 'arrow' (flèche, défaut, tous les tireurs perçants) ou
 *               'rock' (rocher du Cyclope d'Olympe — le renderer dessine un caillou, PAS une flèche).
 *               Tours (docs/04 « Tir des tours ») : 'rock', 'wave' (onde de cor), 'sunray' et 'bolt'. Ces deux derniers ne
 *               volent pas à l'écran : le trajet sim = temps de CHARGE, la frappe se dessine à la disparition du projectile.
 *               Créatures de Svarga : 'venom' (gouttes de venin), 'breath' (fumée et flammes), 'note' (note de lumière), 'plume' (volée de plumes).
 *   pr.c      : couleur de teinte/traînée (repli '#ffe9a0').
 *   pr.x/y    : position courante ; pr.x0/y0 position de DÉPART figée (arc balistique VISUEL) ;
 *               pr.tx/ty cible courante ; pr.dx/dy direction (mise à jour par updateWorld).
 *
 * MODÈLE « TEMPS-DE-VOL BORNÉ » (vitesse/durée dérivées de la distance, figées au SPAWN) :
 *   Historiquement `speed`/`life` étaient des CONSTANTES (150 / 2.5 s) → plafond de vol = 375 unités-sim.
 *   À très longue portée (range > ~375) `pr.life` tombait à 0 AVANT l'arrivée → le projectile expirait EN
 *   PLEIN VOL (« il s'arrête avant la cible »). Désormais, au spawn :
 *     dist       = hypot(départ→cible)  (mesurée UNE seule fois, au lancer)
 *     flightTime = clamp(dist / PROJ_REF_SPEED, PROJ_T_MIN, PROJ_T_MAX)
 *     speed      = dist / flightTime    → arrive TOUJOURS (pas d'expiration en l'air, quelle que soit la portée)
 *     life       = flightTime + PROJ_LIFE_MARGIN   (marge pour absorber une cible qui bouge un peu)
 *   Invariant : `life` couvre toujours `flightTime` → la condition d'arrêt qui frappe d'abord est `d < 4`
 *   (impact), jamais `pr.life <= 0`. La vitesse s'adapte : courte portée = jet bref ; longue portée = jet
 *   plus rapide mais plafonné par PROJ_T_MAX (sinon le caillou « ramperait »), planché par PROJ_T_MIN
 *   (sinon il « se téléporterait » à courte portée).
 *
 * TIMING « ramasser → lever → lancer » (rocher) — ce que l'anim peut lire sur l'UNITÉ :
 *   - À l'instant de l'attaque (u.atkTimer remis à 1/atkSpeed, u.lunge=0.16, u.animLock posé,
 *     u.anim='attack'), le projectile N'apparaît PAS encore : il est mis en file (world.pendingProjectiles) et
 *     n'est créé qu'à l'instant de LANCER de l'anim.
 *   - Instant de lancer (en FRACTION du cycle d'abord, repli secondes) :
 *       u.projReleaseFrac (0–1) défini → délai = projReleaseFrac × (1/atkSpeed) → le rocher naît à
 *         releaseFrac × cycleEffectif. En fraction → reste calé sous un bonus de cadence (cycle plus court ⇒
 *         délai plus court, proportionnellement) ; c'est le contrat de synchro combat (cf. docs/10).
 *       sinon → repli sur u.projWindup (secondes absolues), comportement historique.
 *   - Donc le clip d'attaque cale : 0 → releaseFrac = le bras descend ramasser puis remonte le rocher ;
 *     à releaseFrac le caillou « naît » (ce spawnProjectile) = le lancer ; ensuite le rocher vole vers la cible.
 *   - Côté RENDU 3D : le rocher naît à la position MONDE de l'os de jet (launchBone, cf. js3d/models.js) —
 *     échantillonné sur le squelette animé via bone.getWorldPosition — au lieu d'une hauteur de torse fixe.
 *   - Champs à lire pour synchroniser : u.atkSpeed (durée d'un cycle = 1/atkSpeed), u.projReleaseFrac (instant
 *     de lancer en fraction) / u.projWindup (repli secondes), u.anim/u.animLock (état d'anim), u.lunge (impulsion brève).
 *   - Cyclope d'Olympe : atkSpeed 0.55 (cycle ~1.8 s), projReleaseFrac 0.50 (lancer à mi-cycle), projKind 'rock'.
 * ------------------------------------------------------------------------- */
// Modèle temps-de-vol borné (cf. CONTRAT DU PROJECTILE ci-dessus). Constantes nommées (à équilibrer),
// partagées par TOUS les projectiles (flèches, rocher du Cyclope, rocher de Catapulter) → robustesse générale.
const PROJ_REF_SPEED = 150;      // vitesse de référence (unités-sim/s) : durée idéale = dist / refSpeed
const PROJ_T_MIN = 0.4;          // durée de vol minimale (s) : courte portée → évite la « téléportation »
const PROJ_T_MAX = 1.6;          // durée de vol maximale (s) : longue portée → vitesse plafonnée, évite le « rampement »
const PROJ_LIFE_MARGIN = 0.5;    // marge ajoutée à life (s) : absorbe une cible mobile sans laisser expirer en vol
const PROJ_T_MIN_FAST = 0.12;    // plancher de durée pour un projectile à VITESSE DE LANCER imposée (évite le tir-flash à bout portant)
// Calcule {speed, life} d'après la distance départ→arrivée (figés au spawn).
//   - Sans `launchSpeed` : modèle temps-de-vol BORNÉ (durée ∈ [tMin, tMax], vitesse ≈ refSpeed). Repli général.
//   - Avec `launchSpeed` (unités-sim/s) : le projectile PART à cette vitesse — calée sur la vitesse de la MAIN
//     qui lance au frame de release (cf. docs/10, contrat de synchro combat) → départ corrélé au geste, plus de
//     rocher qui « décolle » bien plus lentement que la main. Pas de plafond (un jet puissant arrive vite) ;
//     simple plancher de durée à courte portée. La vitesse n'excède jamais `launchSpeed`.
function projFlight(x0, y0, tx, ty, launchSpeed) {
  const dist = SimMath.hypot(tx - x0, ty - y0);
  if (launchSpeed && launchSpeed > 0) {
    const flightTime = Math.max(PROJ_T_MIN_FAST, dist / launchSpeed);
    return { speed: dist / flightTime, life: flightTime + PROJ_LIFE_MARGIN };
  }
  const flightTime = Math.max(PROJ_T_MIN, Math.min(PROJ_T_MAX, dist / PROJ_REF_SPEED));
  return { speed: dist / flightTime, life: flightTime + PROJ_LIFE_MARGIN };
}
function spawnProjectile(world, from, target, dmg, attack, color, kind, bow) {   // bow: whose shot it is, when the shooter borrows it (Durga)
  const x0 = from.x + (from.side === 'left' ? 4 : -4), y0 = from.y - 8;
  const tx = target.x, ty = target.y - 6;
  const f = projFlight(x0, y0, tx, ty, from && from.projSpeed);
  world.projectiles.push({
    id: _uid++,                                          // identité stable → le renderer poole/suit ce projectile entre frames
    srcId: from && from.id != null ? from.id : null,     // id de l'unité lanceuse — RENDU (origine visuelle à l'os de jet, cf. launchBone)
    src: from || null,                                   // réf de la source — SIM : crédit de Faveur de créature à l'impact (null pour les tours)
    x: x0, y: y0,
    x0: x0, y0: y0,                                       // position de DÉPART (figée) → arc balistique VISUEL côté renderer
    tx: tx, ty: ty, target: target,
    dmg: dmg, attack: attack, speed: f.speed, life: f.life, c: color, kind: kind || 'arrow', dx: 0, dy: 0, done: false,
  });
  if (bow) world.projectiles[world.projectiles.length - 1].bow = bow;
  sfxCombat('unitShot', bow || from, kind);   // tir = instant du lâcher (après le wind-up projReleaseFrac, cf. pendingProjectiles)
}
