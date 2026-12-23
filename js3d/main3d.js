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
/* mode : 'menu' | 'faction' | 'sandbox' | 'options' | 'keybinds' | 'codex' | 'codextext' | 'play' | 'pause' | 'over' */
const MFUI = { mode: 'menu', optionsFrom: 'menu', codexFrom: 'menu', codexPage: 'histoire', codexScroll: 0, difficulty: 'debutant', rebinding: null, buttons: [], selected: null, group: null, lastTap: null, divineMode: null, abilityMode: null, placing: null, aim: null, facing: null, buildMenu: false, langOpen: false, toastMsg: '', toastT: 0, hover: null, hoverPrev: null, hoverT: 0, touchHold: false, mx: 0, my: 0, nx: 0, ny: 0, touch: (typeof MFEnv !== 'undefined' && MFEnv.touch), controlledSide: 'left', sandboxLeft: 'olympe', sandboxRight: 'khemet' };
// Camp contrôlé par le joueur humain. Toujours 'left' hors Bac à sable ; en sandbox, bascule J1/J2 (Tab).
const player = () => world.players[MFUI.controlledSide];
function toast(m) { MFUI.toastMsg = m; MFUI.toastT = 1.7; }

init3D(sceneCanvas);

function shorten(s, n) { return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
// `opts.sandbox` → mode Bac à sable (or illimité, deux camps humains) ; `opts.rightFaction` fige la
// faction adverse (sinon aléatoire ≠ joueur). Nettoie les objets 3D et réinitialise l'état d'édition.
function newGame(faction, level, opts) {
  opts = opts || {};
  for (const o of U3.values()) scene.remove(o.group); U3.clear();
  while (DEAD3.length) finishDeath(0);   // corps en train de mourir (mort jouée, render3d) de la partie précédente
  for (const o of B3.values()) scene.remove(o.group); B3.clear();
  for (const k in sanc3) scene.remove(sanc3[k].group);
  sanc3 = {};
  faction = FACTIONS[faction] ? faction : 'olympe';
  level = AI_LEVELS[level] ? level : MFUI.difficulty;
  let ai;
  if (opts.rightFaction && FACTIONS[opts.rightFaction]) ai = opts.rightFaction;
  else { ai = FACTION_IDS[(Math.random() * FACTION_IDS.length) | 0]; if (ai === faction) ai = FACTION_IDS[(FACTION_IDS.indexOf(faction) + 1) % FACTION_IDS.length]; }
  world = makeWorld((Math.random() * 1e9) | 0, faction, ai, level, opts.sandbox ? { sandbox: true } : undefined);
  MFUI.selected = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.placing = null; MFUI.buildMenu = false; MFUI.toastT = 0;
  resetCamera(player().side);   // cadre la vue sur le camp du joueur au début de chaque partie
}
function startGame(faction, level) { MFUI.controlledSide = 'left'; newGame(faction, level); MFUI.mode = 'play'; }
// Bac à sable : deux factions choisies, or illimité, aucune IA. Le joueur contrôle J1 (gauche) au départ.
function startSandbox(leftFaction, rightFaction) {
  MFUI.controlledSide = 'left';
  newGame(leftFaction, MFUI.difficulty, { sandbox: true, rightFaction: rightFaction });
  MFUI.mode = 'play';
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
  const blocked = buildBlocked(world, player(), type);
  if (blocked) { toast(tr(blocked.why)); Sound.error(); return; }
  // on ne ferme PAS le menu de construction : il est masqué pendant le placement (buildMenu && !placing)
  // et réapparaît si on annule le placement (Échap), tout en restant fermé si on n'avait pas ouvert la grille.
  MFUI.placing = type; MFUI.aim = null; MFUI.facing = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null;
}
function cancelPlacing() { MFUI.placing = null; MFUI.aim = null; hideGhost(); }
/* Pose en deux temps : l'appui fixe l'emplacement (`MFUI.aim`), glisser oriente la façade vers le curseur, relâcher construit. */
function beginPlacement(x, y) {
  const r = canPlaceBuilding(world, player(), MFUI.placing, x, y), refusal = r.ok ? buildBlocked(world, player(), MFUI.placing) : r;
  if (refusal) { toast(tr(refusal.why)); Sound.error(); return; }
  MFUI.aim = { x: x, y: y };
}
function commitPlacement() {
  const a = MFUI.aim; MFUI.aim = null;
  if (!a || !MFUI.placing || MFUI.mode !== 'play') return;
  const r = buyBuilding(world, player(), MFUI.placing, a.x, a.y, MFUI.facing);
  if (r.ok) { Sound.build(); if (buildBlocked(world, player(), MFUI.placing)) cancelPlacing(); }
  else { toast(tr(r.why)); Sound.error(); }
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

/* Fait monter d'un rang les bâtiments sélectionnés (un ou plusieurs), dans la limite des quotas et de l'or. */
function evolveSelection() {
  const r = evolveBuildings(world, player(), selectedBuildings(MFUI));
  if (r.ok) Sound.evolve(); else { toast(tr(r.why)); Sound.error(); }
}

function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  if (typeof MFEnv !== 'undefined') { MFEnv.refresh(); MFUI.touch = MFEnv.touch; }   // (orientation/redim peut changer tactile/compact)
  resize3D(W, H);
  hud.width = W * DPR; hud.height = H * DPR; hud.style.width = W + 'px'; hud.style.height = H + 'px';
  hctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Action « Retour / Annuler » unifiée (clavier Échap, clic droit, bouton tactile). Renvoie true si
// elle a consommé un état de jeu (placement/visée/sélection/build), sinon bascule play↔pause.
function backOrCancel() {
  if (typeof Marquee3D !== 'undefined' && Marquee3D.pending) { cancelMarquee3D(); return true; }   // marquee en cours → annule le rectangle
  if (MFUI.aim) { MFUI.aim = null; return true; }   // orientation en cours → on relâche l'emplacement, la pose continue
  if (MFUI.placing) { cancelPlacing(); return true; }
  if (MFUI.abilityMode !== null) { MFUI.abilityMode = null; return true; }
  if (MFUI.divineMode !== null) { MFUI.divineMode = null; return true; }
  if (MFUI.buildMenu) { MFUI.buildMenu = false; return true; }
  if (MFUI.mode === 'play' && MFUI.selected) { MFUI.selected = null; return true; }
  if (MFUI.mode === 'play') { MFUI.mode = 'pause'; return true; }
  if (MFUI.mode === 'pause') { MFUI.mode = 'play'; return true; }
  if (MFUI.mode === 'faction') { MFUI.mode = 'menu'; return true; }
  if (MFUI.mode === 'sandbox') { MFUI.mode = 'menu'; return true; }
  if (MFUI.mode === 'keybinds') { MFUI.mode = 'options'; return true; }
  if (MFUI.mode === 'options') { MFUI.mode = MFUI.optionsFrom || 'menu'; return true; }
  if (MFUI.mode === 'codextext') { MFUI.mode = 'codex'; return true; }
  if (MFUI.mode === 'codex') { MFUI.mode = 'menu'; return true; }
  if (MFUI.mode === 'over') { MFUI.mode = 'menu'; return true; }
  return false;
}
window.addEventListener('resize', resize); resize();

/* --- Entrées --- */
// Échelle logique du HUD (≥1 sur petit écran tactile) : le HUD est dessiné dans un espace réduit
// (W/scale × H/scale) puis agrandi → boutons/textes plus gros (cibles ~44 px). Les coords curseur
// vivent dans CE même espace logique (clientX/scale) pour que le test de boutons reste cohérent.
function hudScale() { return (typeof MFEnv !== 'undefined' && MFEnv.uiScale) ? MFEnv.uiScale : 1; }
// Géométrie du bouton flottant « Retour / Annuler » (tactile), dans l'espace HUD logique. Placé dans le
// coin BAS-droit, à droite de la barre « Construire » : pouce accessible et, surtout, dégagé du coin
// haut-droit encombré (barres de Sanctuaire + colonne de pouvoirs) — fini le chevauchement Retour ↔
// barre du Sanctuaire ennemi sur écran étroit. bs borné [44 ; 56] px pour tenir dans la barre du bas.
function backBtnZone(W, H) {
  const bs = Math.max(44, Math.min(56, Math.round(46 * hudScale())));
  return { x: W - bs - 12, y: H - 60 + (60 - bs) / 2, s: bs };   // centré verticalement dans la barre du bas (60 px)
}
function setMouse(e) {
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
  if (MFUI.mode === 'menu' || MFUI.mode === 'faction' || MFUI.mode === 'sandbox' || MFUI.mode === 'options' || MFUI.mode === 'keybinds' || MFUI.mode === 'codex' || MFUI.mode === 'codextext' || MFUI.mode === 'pause' || MFUI.mode === 'over') { const h = hitButtons(MFUI.mx, MFUI.my); if (!h && MFUI.mode === 'menu') MFUI.langOpen = false; return; }
  if (MFUI.placing) {
    if (hitButtons(MFUI.mx, MFUI.my)) return;          // tap palette = change de bâtiment
    const g = pickGround(MFUI.nx, MFUI.ny);
    if (g) beginPlacement(g.x, g.y);                   // construit au relâchement (commitPlacement)
    return;
  }
  if (MFUI.abilityMode !== null) {
    if (hitButtons(MFUI.mx, MFUI.my)) return;
    const a = activeAbility();
    if (!a) { MFUI.abilityMode = null; return; }   // unité morte / capacité disparue → on sort proprement
    const g = pickGround(MFUI.nx, MFUI.ny);
    if (g) { const r = castAbility(world, a.unit, a.cap.id, g.x, g.y); if (r.ok) { Sound.divine(); MFUI.abilityMode = null; } else { toast(tr(r.why)); Sound.error(); } }
    return;
  }
  if (MFUI.divineMode !== null) {
    if (hitButtons(MFUI.mx, MFUI.my)) return;
    const g = pickGround(MFUI.nx, MFUI.ny);
    if (g) { const r = castDivine(world, player(), MFUI.divineMode, g.x, g.y); if (r.ok) { if (r.behavior !== 'foudre' && r.behavior !== 'orage') Sound.divine(); MFUI.divineMode = null; } else { toast(r.why); Sound.error(); } }
    return;
  }
  if (dbl) { doubleTapSelect(MFUI, world); Sound.select(); return; }
  if (hitButtons(MFUI.mx, MFUI.my)) return;
  if (MFUI.buildMenu) { MFUI.buildMenu = false; return; }   // tap ailleurs ferme le menu
  tapSelect(MFUI, pickEntity(MFUI.nx, MFUI.ny), MFUI.mx, MFUI.my, performance.now());
}

/* ---------- Souris (desktop) ---------- */
let orbiting = false, orbLastX = 0, orbLastY = 0;   // ALT + clic gauche glissé = changer l'angle caméra
/* --- Sélection RTS au cliqué-glissé (marquee), souris/desktop seulement (docs/01) ---
 * Le glissé gauche SANS Alt (l'orbite caméra reste sur ALT+glisser, le pan sur les bords) arme un
 * marquee : pending au mousedown, glissé au-delà du seuil, résolution au mouseup (pickInMarquee :
 * demeures alliées, sinon une seule créature). Coords en PIXELS PLEIN ÉCRAN (comme project()/e.clientX). */
const MARQUEE_DRAG_3D = 6;   // px écran au-delà desquels un clic devient un glissé (marquee)
const Marquee3D = { pending: false, drag: false, dbl: false, x0: 0, y0: 0, x1: 0, y1: 0 };
function marquee3DActive() { return Marquee3D.drag; }
function cancelMarquee3D() { Marquee3D.pending = false; Marquee3D.drag = false; }
function marqueeArmable3D() {
  return MFUI.mode === 'play' && !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null;
}
function resolveMarquee3D() {
  const r = { x0: Math.min(Marquee3D.x0, Marquee3D.x1), y0: Math.min(Marquee3D.y0, Marquee3D.y1), x1: Math.max(Marquee3D.x0, Marquee3D.x1), y1: Math.max(Marquee3D.y0, Marquee3D.y1) };
  setSelection(MFUI, pickInMarquee(world, r, MFUI.controlledSide, u => project(u.x, u.y, 0)));   // project rend des px plein écran (vis gérée)
  if (MFUI.selected) Sound.select();
}
hud.addEventListener('mousemove', e => {
  if (orbiting) {
    orbitCamera((e.clientX - orbLastX) * 0.005, -(e.clientY - orbLastY) * 0.005);   // droite → pivote à droite ; haut → plus en plongée
    orbLastX = e.clientX; orbLastY = e.clientY; return;
  }
  setMouse(e); trackAim();
  if (Marquee3D.pending) {
    Marquee3D.x1 = e.clientX; Marquee3D.y1 = e.clientY;
    if (!Marquee3D.drag && (Math.abs(Marquee3D.x1 - Marquee3D.x0) > MARQUEE_DRAG_3D || Math.abs(Marquee3D.y1 - Marquee3D.y0) > MARQUEE_DRAG_3D)) Marquee3D.drag = true;
  }
});
window.addEventListener('mouseup', e => {
  orbiting = false;
  if (e.button === 0 && MFUI.aim) { setMouse(e); trackAim(); commitPlacement(); return; }
  if (e.button === 0 && Marquee3D.pending) {
    if (Marquee3D.drag) resolveMarquee3D();   // glissé → rectangle de sélection
    else handlePrimaryTap(Marquee3D.dbl);     // sous le seuil = clic simple ou double
    cancelMarquee3D();
  }
});
hud.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  Sound.resume(); setMouse(e);
  if (e.altKey && MFUI.mode === 'play') { orbiting = true; orbLastX = e.clientX; orbLastY = e.clientY; e.preventDefault(); return; }   // orbite caméra
  // Marquee : armé seulement hors bouton HUD et hors visée/placement. Les chemins HUD/visée/placement
  // restent gérés au mousedown par handlePrimaryTap, inchangés.
  const dbl = marqueeArmable3D() && doubleTapNow3D();
  if (marqueeArmable3D() && (dbl || !buttonAt(MFUI.mx, MFUI.my))) {
    Marquee3D.pending = true; Marquee3D.dbl = dbl; Marquee3D.drag = false; Marquee3D.x0 = Marquee3D.x1 = e.clientX; Marquee3D.y0 = Marquee3D.y1 = e.clientY;
    return;   // sélection (ou désélection) résolue au mouseup
  }
  handlePrimaryTap();
});
hud.addEventListener('contextmenu', e => { e.preventDefault(); if (Marquee3D.pending) { cancelMarquee3D(); return; } if (MFUI.aim) MFUI.aim = null; else if (MFUI.placing) cancelPlacing(); else if (MFUI.abilityMode !== null) MFUI.abilityMode = null; else if (MFUI.divineMode !== null) MFUI.divineMode = null; });
hud.addEventListener('wheel', e => {
  e.preventDefault();
  if (MFUI.mode === 'codextext') { MFUI.codexScroll += e.deltaY > 0 ? 60 : -60; return; }   // défilement du Codex
  setZoom(zoom * (e.deltaY > 0 ? 0.92 : 1.08));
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
let tPinchDist = 0;             // écartement initial du pinch (px)
let tPinchZoom = 0;            // zoom au début du pinch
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
    if (MFUI.placing && !buttonAt(MFUI.mx, MFUI.my)) { const g = pickGround(MFUI.nx, MFUI.ny); if (g) beginPlacement(g.x, g.y); tHeld = true; return; }   // pose : maintenir puis glisser oriente
    MFUI.touchHold = true;                   // affiche le tooltip immédiatement (court-circuite le délai de survol)
    tHeld = true;                            // le relâchement suivant ne déclenchera pas l'action (cf. touchend)
  }, LONG_PRESS_MS);
}
// Fin d'un appui maintenu : efface le survol (le tooltip disparaît, n'y ayant plus de doigt).
function endTouchHold() { cancelTouchHold(); if (tHeld) { MFUI.hover = null; MFUI.touchHold = false; MFUI.mx = -9999; MFUI.my = -9999; } tHeld = false; }
let tOrbLast = null;           // dernier centre (px) du geste à 2 doigts (orbite)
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
    tPanLast = t.clientX; tPanLastY = t.clientY; tOrbLast = null; tPinchDist = 0;
    startTouchHold({ clientX: t.clientX, clientY: t.clientY });   // amorce l'appui maintenu (tooltip)
  } else if (e.touches.length === 2) {
    endTouchHold(); MFUI.aim = null;   // un 2e doigt annule l'appui maintenu (tooltip ou orientation)
    tPinchDist = dist2(e.touches[0], e.touches[1]); tPinchZoom = zoom;
    tOrbLast = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
    tStart = null; tMoved = true;   // 2 doigts = jamais un tap
  }
  e.preventDefault();
}, { passive: false });
hud.addEventListener('touchmove', e => {
  if (bestiaireOpen()) return;
  if (e.touches.length === 2) {
    cancelTouchHold();   // 2 doigts = geste caméra → jamais un appui maintenu
    // pinch = zoom (3D) ; centre des 2 doigts glissé = orbite (équivaut ALT+glisser)
    const d = dist2(e.touches[0], e.touches[1]);
    if (tPinchDist > 0) setZoom(tPinchZoom * (tPinchDist / Math.max(1, d)));   // écarter = zoomer (zoom = largeur visible → ratio inversé)
    const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2, cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    if (tOrbLast && MFUI.mode === 'play') orbitCamera((cx - tOrbLast.x) * 0.005, -(cy - tOrbLast.y) * 0.005);
    tOrbLast = { x: cx, y: cy };
    e.preventDefault(); return;
  }
  if (e.touches.length === 1) {
    const t = e.touches[0];
    if (MFUI.mode === 'codextext') {   // défilement de la page de texte du Codex au doigt
      cancelTouchHold();
      if (tStart) { MFUI.codexScroll += (tStart.y - t.clientY); tStart.y = t.clientY; }
      e.preventDefault(); return;
    }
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
  if (e.touches.length === 0) {
    // fin du dernier doigt : un contact court et quasi-immobile = TAP (= clic primaire).
    // Un appui maintenu (tHeld) a déjà montré le tooltip → on NE déclenche PAS l'action.
    if (tStart && !tMoved && !tHeld) { touchPt({ clientX: tStart.x, clientY: tStart.y }); handlePrimaryTap(doubleTapNow3D()); }
    commitPlacement();   // tap ou appui maintenu : le relâchement construit
    endTouchHold();
    tStart = null; tMoved = false; tOrbLast = null; tPinchDist = 0;
  } else if (e.touches.length === 1) {
    // on repasse d'un pinch à un doigt : réamorcer le pan sans déclencher de tap
    cancelTouchHold();
    tPanLast = e.touches[0].clientX; tPanLastY = e.touches[0].clientY; tOrbLast = null; tPinchDist = 0; tMoved = true; tStart = null;
  }
  e.preventDefault();
}, { passive: false });
window.addEventListener('keydown', e => {
  Sound.resume();   // 1er geste clavier → autorise l'audio (politique autoplay navigateur)
  // Saisie dans un champ éditable (ex. inputs du panneau d'équilibrage Tweakpane) : laisser Backspace/
  // Entrée/lettres au champ qui a le focus — ne PAS déclencher les raccourcis de jeu par-dessus.
  const _ae = e.target;
  if (_ae && (_ae.isContentEditable || _ae.tagName === 'INPUT' || _ae.tagName === 'TEXTAREA' || _ae.tagName === 'SELECT')) {
    // Entrée = valider : on retire le focus (Tweakpane committe sur blur) plutôt que de laisser le curseur
    // clignoter dans le champ. Hors <textarea> où Entrée insère un saut de ligne.
    if (e.key === 'Enter' && _ae.tagName !== 'TEXTAREA') { try { _ae.blur(); } catch (_) {} e.preventDefault(); }
    return;
  }
  if (bestiaireOpen()) return;   // l'overlay Bestiaire (iframe) capture les entrées ; ne pas piloter le jeu derrière
  // capture d'un raccourci dans le menu Raccourcis (Échap = annuler la capture)
  if (MFUI.mode === 'keybinds' && MFUI.rebinding) {
    if (e.code !== 'Escape') Keybinds.set(MFUI.rebinding, e.code);
    MFUI.rebinding = null; e.preventDefault(); return;
  }
  if (e.code === Keybinds.get('mute')) { toast(Sound.toggleMute() ? '🔇 ' + tr('Son coupé') : '🔊 ' + tr('Son activé')); return; }
  // défilement de la page de texte du Codex (flèches haut/bas)
  if (MFUI.mode === 'codextext' && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp')) {
    const step = (e.key === 'PageDown' || e.key === 'PageUp') ? 200 : 40;
    MFUI.codexScroll += (e.key === 'ArrowDown' || e.key === 'PageDown') ? step : -step;
    e.preventDefault(); return;
  }
  if (e.key === 'Escape') { backOrCancel(); return; }
  // Bac à sable : [Tab] bascule le camp contrôlé (J1 ↔ J2) et recadre la caméra.
  if (MFUI.mode === 'play' && world.sandbox && e.code === Keybinds.get('sandboxSide')) { e.preventDefault(); toggleControlledSide(); return; }
  if (MFUI.mode !== 'play') { if ((e.key === 'Enter' || e.key === ' ') && MFUI.mode === 'menu') MFUI.mode = 'faction'; return; }
  // [Suppr] : sacrifie l'unité/bâtiment allié sélectionné (le Sanctuaire est protégé).
  if (e.code === Keybinds.get('sacrifice')) {
    const s = MFUI.selected;
    if (selectionOf(MFUI).length > 1) { toast(tr('Sélectionnez un seul élément pour le détruire.')); Sound.error(); }   // un groupe ne se détruit pas d'une touche
    else if (s && !s.dead && s.side === MFUI.controlledSide) {
      if (s.kind === 'sanctuaire') { toast(tr('Le Sanctuaire ne peut pas être détruit.')); Sound.error(); }
      else if (playerDestroy(world, s)) MFUI.selected = null;
    }
    e.preventDefault(); return;
  }
  // [Espace] : pause/reprise de la production des demeures alliées sélectionnées.
  if (e.code === Keybinds.get('pauseProd')) {
    const ds = selectedDemeures(MFUI);
    if (ds.length) toast(togglePauseAll(ds) ? tr('Production en pause') : tr('Production reprise'));
    e.preventDefault(); return;
  }
  // Gestion clavier des bâtiments alliés sélectionnés (demeures et tours) : [U] évoluer (rebindable, groupe compris) ·
  // [H/D/C/T/S/V] améliorer une stat (positionnel, fixe ; un seul bâtiment à la fois).
  {
    const ds = selectedBuildings(MFUI), s = ds[0];
    if (ds.length && e.code === Keybinds.get('evolve')) { evolveSelection(); e.preventDefault(); return; }
    if (ds.length === 1 && selectionOf(MFUI).length === 1) {
      const k = e.key.toLowerCase();
      if (BUILDING_STAT_KEYS[k]) { const r = upgradeStat(world, player(), s, BUILDING_STAT_KEYS[k]); if (r.ok) Sound.upgrade(); else { toast(tr(r.why)); Sound.error(); } e.preventDefault(); return; }
    }
  }
  // Visée manuelle de la Protection de Rê (rebindable) : bascule sans cliquer le bouton → le curseur reste sur la cible.
  if (e.code === Keybinds.get('raAim')) {
    const p = player();
    if (FACTIONS[p.faction].powers.some(pw => pw.behavior === 'ra_burn')) {
      const r = toggleRaManual(world, p);
      if (r.ok) { Sound.divineToggle('ra_aim', r.manual); toast(r.manual ? tr('Visée manuelle de Rê') : tr('Visée automatique de Rê')); }
      else { toast(tr(r.why)); Sound.error(); }
      e.preventDefault(); return;
    }
  }
  const order = FACTIONS[player().faction].buildOrder;
  // ouvre/ferme la grille de construction (raccourci personnalisable)
  if (e.code === Keybinds.get('build')) { if (MFUI.placing) cancelPlacing(); MFUI.buildMenu = !MFUI.buildMenu; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null; return; }
  // [1..8] = cases de la grille 2×4, par POSITION physique (e.code → indépendant de l'AZERTY/QWERTY).
  const dg = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if (dg) { const i = +dg[1] - 1; if (order[i]) startPlacing(order[i]); return; }
  // pouvoirs divins : raccourcis personnalisables (défaut A/Z/E/R = Q/W/E/R par position), ordre des sorts
  const act = Keybinds.actionForCode(e.code);
  if (act && act.indexOf('power') === 0) { const i = +act.slice(5) - 1; if (FACTIONS[player().faction].powers[i]) tryDivineMode(i); return; }
});
// Le joueur a-t-il la Protection de Rê active en mode manuel (visée libre) ?
function raManualActive(p) {
  if (!p.raManual || !raManualUnlocked(p)) return false;
  const powers = FACTIONS[p.faction].powers;
  for (let i = 0; i < powers.length; i++) if (powers[i].behavior === 'ra_burn' && p.toggles[i]) return true;
  return false;
}
// Mode manuel de Rê : projette le curseur au sol ; la cible RATTRAPE ce point avec de la « lourdeur »
// (inertie du pyramidion) qui s'allège avec le niveau, jusqu'au contrôle instantané au niveau ultime (raAimRate).
function updateRaAim(dt) {
  const p = player();
  if (!raManualActive(p)) return;
  const gd = pickGround(MFUI.nx, MFUI.ny);
  if (!gd) return;
  const target = raClampToRange(p, gd.x, gd.y);
  const rate = raAimRate(p);
  if (!p.raAim || rate === Infinity) { p.raAim = target; return; }
  const k = 1 - Math.exp(-rate * (dt || 0));   // lerp framerate-indépendant
  p.raAim = raClampToRange(p, p.raAim.x + (target.x - p.raAim.x) * k, p.raAim.y + (target.y - p.raAim.y) * k);
}
function tryDivineMode(idx) {
  idx = idx || 0;
  const p = player();
  // Pouvoir à BASCULE (auras de Khemet) : non ciblé, allumage/extinction immédiat via toggleDivine.
  if (powerDef(p, idx).mode === 'toggle') {
    cancelPlacing(); MFUI.divineMode = null; MFUI.abilityMode = null;
    const r = toggleDivine(world, p, idx);
    if (r.ok) Sound.divineToggle(powerDef(p, idx).behavior, r.active); else { toast(tr(r.why)); Sound.error(); }
    return;
  }
  if (!powerUnlocked(p, idx)) { toast(tr('Pouvoir verrouillé')); Sound.error(); return; }
  if (p.powerCd[idx] > 0) { toast(tr('Pouvoir en recharge')); Sound.error(); return; }
  if (p.faveur < divineCost(p, idx)) { toast(tr('Pas assez de Faveur')); Sound.error(); return; }
  cancelPlacing(); MFUI.abilityMode = null;
  if (powerDef(p, idx).targeted === false) {   // sort non ciblé (ex. tsunami) : lancement immédiat, sans viser
    const r = castDivine(world, p, idx, 0, 0);
    if (r.ok) Sound.divine(); else { toast(r.why); Sound.error(); }
    MFUI.divineMode = null; return;
  }
  MFUI.divineMode = (MFUI.divineMode === idx) ? null : idx;
}

/* Caractéristiques achetables par demeure (clé sim → libellé FR court/long pour les boutons d'amélioration). */
const STAT_UP_LIST = [
  { key: 'hp',       icon: 'hp',    short: tr('PV'),      label: tr('Points de vie') },
  { key: 'dmg',      icon: 'dmg',   short: tr('Dégâts'),  label: tr('Dégâts') },
  { key: 'atkSpeed', icon: 'rate',  short: tr('Cadence'), label: tr('Cadence') },
  { key: 'range',    icon: 'range', short: tr('Portée'),  label: tr('Portée') },
  { key: 'speed',    icon: 'speed', short: tr('Vitesse'), label: tr('Vitesse') },
  { key: 'vision',   icon: 'vision',short: tr('Vision'),  label: tr('Vision') },
];
/* Raccourcis clavier d'amélioration de stat d'une demeure sélectionnée (lettre → clé sim) : H=PV, D=Dégâts, C=Cadence, T=Portée, S=Vitesse, V=Vision. ([U] = Évoluer, géré à part ; T plutôt que R pour ne pas masquer le 4ᵉ pouvoir.) */
const BUILDING_STAT_KEYS = { h: 'hp', d: 'dmg', c: 'atkSpeed', t: 'range', s: 'speed', v: 'vision' };
/* Indice « [X] » de la touche d'amélioration pour une stat (chaîne vide si non mappée), pour les tooltips. */
function statHotkeyHint(stat) { const l = Object.keys(BUILDING_STAT_KEYS).find(k => BUILDING_STAT_KEYS[k] === stat); return l ? '   [' + l.toUpperCase() + ']' : ''; }
/* --- HUD (plein écran) --- */
function T(g, s, x, y, c, align, size, weight) {
  g.font = (weight || 'bold') + ' ' + (size || 14) + 'px monospace'; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(s, x + 1, y + 1); g.fillStyle = c; g.fillText(s, x, y);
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
  g.font = 'bold ' + fs + 'px monospace';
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
function drawIcon3D(g, id, x, y, s, col) {
  s = s || 18; col = col || '#cdd6ee';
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
function sancBar(g, x, y, w, ratio, side, alignRight) {
  const pl = world.players[side], col = SIDE_COL[side];
  const nom = FACTIONS[pl.faction].nom + (pl.isAI ? '  ⚔ ' + aiLevelDef(pl.aiLevel).nom : '');
  T(g, '♛ ' + nom, alignRight ? x + w : x, y - 6, col.banner, alignRight ? 'right' : 'left', 14);
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 1, y - 1, w + 2, 14);
  g.fillStyle = '#3a1414'; g.fillRect(x, y, w, 12);
  const fill = Math.max(0, Math.round(w * ratio)), fx = alignRight ? x + w - fill : x;
  g.fillStyle = ratio > 0.33 ? '#e25a4e' : '#ff3b2f'; g.fillRect(fx, y, fill, 12);
  g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(fx, y, fill, 3);
  T(g, Math.max(0, Math.ceil(ratio * 100)) + '%', x + w / 2, y + 10, '#fff', 'center', 11);
}
/* barre de vie flottante (projetée depuis la position 3D vers le HUD) */
function entityBar(g, sx, sy, ratio, side, wOverride) {
  const w = wOverride || 26, h = 4, x = sx - w / 2, y = sy;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = '#3a1414'; g.fillRect(x, y, w, h);
  g.fillStyle = side === 'left' ? '#5bd1ff' : '#ff7a6a';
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
    const gs = creatureGauges(u); if (!gs.length) continue;
    const v = unitVis(u); const p = project(v.x, v.y, 2.6); if (!p.vis) continue;   // unitVis : suit le corps pendant une capacité anim-driven
    let gy = p.y + 6;   // sous l'emplacement de la barre de vie
    for (const ga of gs) { gaugeBar(g, p.x, gy, ga.max > 0 ? ga.cur / ga.max : 0, ga.color); gy += 5; }
  }
  // 1) collecte des barres projetées à l'écran
  const bars = [];
  for (const u of world.units) {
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
    if (b.hp >= b.maxHp) continue;
    const p = project(b.x, b.y, b.type === 'tower' ? 4.0 * towerScale(b.rankNum) : 3.0); if (!p.vis) continue;
    bars.push({ x: p.x, y: p.y, ratio: hpShownRatio(b, rdt), side: b.side });
  }
  // 2) anti-chevauchement (filet de sécurité) : la séparation des unités règle l'essentiel,
  // mais la perspective peut encore empiler deux barres ; on décale vers le haut celles qui se recouvrent.
  const W = 28, H = 6;   // largeur/hauteur de collision (≥ barre 26×4 + marge)
  bars.sort((a, b) => a.y - b.y || a.x - b.x);
  const placed = [];
  for (const bar of bars) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const o of placed) {
        if (Math.abs(bar.x - o.x) < W && Math.abs(bar.y - o.y) < H) { bar.y = o.y - H; moved = true; }
      }
    }
    placed.push(bar);
    entityBar(g, bar.x, bar.y, bar.ratio, bar.side, bar.platoon ? 42 : 26);   // barre du peloton = plus large (le carré entier)
  }
}
/* Barre de progression de recrutement : remplissage = avancement vers le prochain spawn d'une demeure. */
function drawRecruitProgress(g) {
  for (const b of world.buildings) {
    if (b.dead || b.type !== 'recruit' || !(b.interval > 0)) continue;
    const p = project(b.x, b.y, 3.0); if (!p.vis) continue;
    const prog = Math.max(0, Math.min(1, 1 - b.spawnTimer / b.interval));
    const w = 22, h = 3, x = p.x - w / 2, y = p.y + 8;   // juste sous la barre de vie
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = '#241a07'; g.fillRect(x, y, w, h);
    g.fillStyle = b.paused ? '#7c6a3a' : '#ffd24a';   // doré ; grisé quand la production est en pause
    g.fillRect(x, y, Math.round(w * prog), h);
  }
}
/* Badge « pause » au-dessus des bâtiments de recrutement dont la production est interrompue. */
function drawPausedBadges(g) {
  for (const b of world.buildings) {
    if (!b.paused || b.type !== 'recruit') continue;
    const p = project(b.x, b.y, 3.6); if (!p.vis) continue;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(p.x, p.y, 11, 0, 6.2832); g.fill();
    g.fillStyle = '#ffd24a'; g.fillRect(p.x - 4, p.y - 5, 3, 10); g.fillRect(p.x + 1, p.y - 5, 3, 10);
  }
}
/* Indicateur de recrutement groupé (« muster », docs/07) : « k/n » + jauge de pastilles au-dessus des
 * demeures dont la sortie groupée est active (musterSize>0). Discret ; coût nul si aucune demeure en muster. */
function drawMusterMarkers(g) {
  for (const b of world.buildings) {
    if (b.dead || b.type !== 'recruit' || !(b.musterSize > 0)) continue;
    const n = b.musterSize | 0, k = Math.max(0, Math.min(n, b.reserve | 0)), full = k >= n;
    const p = project(b.x, b.y, 4.2); if (!p.vis) continue;
    const label = k + '/' + n;
    g.font = 'bold 12px monospace'; const tw = g.measureText(label).width;
    const bw = tw + 10 + 16, bh = 15, bx0 = p.x - bw / 2, by0 = p.y;
    g.fillStyle = 'rgba(10,12,22,0.72)'; g.fillRect(bx0, by0, bw, bh);
    g.strokeStyle = full ? '#ffd54a' : '#7a5cff'; g.lineWidth = 1; g.strokeRect(bx0 + 0.5, by0 + 0.5, bw - 1, bh - 1);
    drawIcon3D(g, 'synaspismos', bx0 + 2, by0 + 1, 13, full ? '#ffe08a' : '#c9b6ff');
    T(g, label, bx0 + 21, by0 + 11, full ? '#ffe08a' : '#e6edff', 'left', 12, 'bold');
    // jauge de pastilles (une par unité du bloc) sous le badge
    const pipW = 4, pipG = 1, totW = n * pipW + (n - 1) * pipG, px0 = p.x - totW / 2, py0 = by0 + bh + 2;
    for (let i = 0; i < n; i++) { g.fillStyle = i < k ? (full ? '#ffd54a' : '#9a7cff') : 'rgba(120,124,148,0.5)'; g.fillRect(px0 + i * (pipW + pipG), py0, pipW, 3); }
  }
}
/* MARQUEURS DE STATUT en jeu (docs/14 §7) — glyphes/particules projetés au-dessus des unités affligées.
 * Lit le descripteur partagé statusFX(u) (LECTURE SEULE, sim). Déterminisme visuel non requis : la pulsation
 * suit l'horloge de RENDU (gt), jamais world.rng. Chemin rapide : statusFX renvoie null pour la quasi-totalité
 * des unités → la boucle les saute aussitôt (perf préservée avec beaucoup d'unités à l'écran). */
const _statusMem = new Map();   // u.id → { heads, headFlash, venAcc } (flash de repousse + détection du tick de venin)
function drawStatusMarkers(g) {
  const showExtras = MFSettings.get('showHealthBars');
  const now = gt;
  for (const u of world.units) {
    const fx = statusFX(u); if (!fx) continue;
    const v = unitVis(u); const p = project(v.x, v.y, 2.9); if (!p.vis) continue;
    let mem = _statusMem.get(u.id); if (!mem) { mem = { heads: fx.heads, headFlash: 0, venAcc: 0 }; _statusMem.set(u.id, mem); }
    const pulse = 0.6 + 0.4 * Math.sin(now * 4 + u.id);
    // --- affliction PRIMAIRE (une seule, centrée au-dessus de l'unité) ---
    let icon = null, icol = null;
    if (fx.statue) { icon = 'stone'; icol = '#b8b8c0'; }
    else if (fx.choke) { icon = 'choke'; icol = '#d0b6e4'; }
    else if (fx.immob) { icon = 'chains'; icol = '#d6dae4'; }
    else if (fx.root) { icon = 'roots'; icol = '#c2a678'; }
    else if (fx.constricting) { icon = 'constrict'; icol = '#a9c4a0'; }   // constricteur en plein canal (placeholder — anim d'enlacement = combat-sync)
    if (icon) {
      const my = p.y - 22;
      g.fillStyle = 'rgba(10,12,22,0.72)'; g.beginPath(); g.arc(p.x, my, 13, 0, 6.2832); g.fill();   // pastille sombre = lisibilité sur fond clair
      g.globalAlpha = 0.9 + 0.1 * pulse; drawIcon3D(g, icon, p.x - 10, my - 10, 20, icol); g.globalAlpha = 1;
    }
    // --- venin (secondaire) + TICK sim-synchronisé : dotAcc qui retombe = un point de venin vient de frapper ---
    if (fx.poison) {
      let acc = 0; if (u.statuses) for (const s of u.statuses) if (s.dot > 0) { acc = s.dotAcc || 0; break; }
      if (acc < mem.venAcc - 1e-4) fxBurst(v.x, v.y + 2, '#8ef07a', 6, 26);   // pop de particules vertes au tick
      mem.venAcc = acc;
      const vx = p.x + (icon ? 16 : 0), vy = p.y - 22;
      g.fillStyle = 'rgba(10,12,22,0.6)'; g.beginPath(); g.arc(vx, vy, 10, 0, 6.2832); g.fill();
      g.globalAlpha = 0.85 + 0.15 * pulse; drawIcon3D(g, 'venom', vx - 8, vy - 8, 16, '#9fe08a'); g.globalAlpha = 1;
    }
    // --- ralenti (Cri d'Euryale) : petit bandeau segmenté d'entrave, nombre de segments ∝ stacks (discret) ---
    if (fx.slowed && !fx.immob) {
      const n = Math.min(5, Math.max(1, fx.slowStacks || 1)), bw = n * 4 + 2, by2 = p.y - (icon ? 40 : 14);
      g.fillStyle = 'rgba(10,12,22,0.6)'; g.fillRect(p.x - bw / 2, by2, bw, 5);
      g.fillStyle = '#7fb2ff'; for (let k = 0; k < n; k++) g.fillRect(p.x - bw / 2 + 2 + k * 4, by2 + 1, 2, 3);
    }
    // --- lectures « extra » (gouvernées par l'option Barres de vie, comme les jauges) ---
    if (showExtras) {
      if (fx.heads != null) {   // Hydre : compteur de têtes 5→9, flash à la perte/repousse
        if (fx.heads !== mem.heads) { mem.heads = fx.heads; mem.headFlash = now + 0.5; }
        const fl = now < mem.headFlash, bx = p.x - 22, by = p.y - 6;
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(bx, by, 8, 0, 6.2832); g.fill();
        drawIcon3D(g, 'regrow', bx - 8, by - 8, 16, fl ? '#eaffea' : '#8fd07a');
        g.fillStyle = fl ? '#eaffea' : '#cfeecc'; g.font = 'bold 11px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('×' + fx.heads, bx + 8, by);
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
    if (!u.squad || !u.squareOn) continue;   // seul le chef, carré ACTIF
    const puls = 0.5 + 0.5 * Math.sin(gt * 3 + u.id);
    drawGuardRing3D(g, u, puls);
    for (const m of u.squad) if (m && !m.dead) drawGuardRing3D(g, m, puls);
    // badge BOUCLIER SEUL au-dessus du chef (posture de garde) — pas de pourcentages
    const v = unitVis(u); const p = project(v.x, v.y, 3.4); if (!p.vis) continue;
    const w = 20, h = 18, x0 = p.x - w / 2, y0 = p.y - 30 - h / 2;   // 3 + icône 14 + 3
    g.fillStyle = 'rgba(10,14,26,0.85)'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = 'rgba(143,192,240,0.75)'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
    drawIcon3D(g, 'defense-ultime', x0 + 3, y0 + 2, 14, '#cfe4ff');
  }
}
/* Liseré de garde au sol (posture défensive du carré) sous une unité : ellipse bleu acier projetée au sol (h=0). */
function drawGuardRing3D(g, ent, puls) {
  const v = unitVis(ent); const pg = project(v.x, v.y, 0); if (!pg.vis) return;
  const e2 = project(v.x + 10, v.y, 0), rr = Math.max(9, Math.abs(e2.x - pg.x));
  g.strokeStyle = 'rgba(143,192,240,' + (0.4 + 0.3 * puls).toFixed(2) + ')'; g.lineWidth = 1.5;
  g.beginPath(); g.ellipse(pg.x, pg.y, rr, rr * 0.42, 0, 0, 6.2832); g.stroke();
}
const ROLE_COL3 = { tank: '#c9cdd6', melee: '#d6b58a', ranged: '#9fd6a0', fast: '#e0b86a', aoe: '#c98bff', flyer: '#7fd2ff', heavy: '#b08a6a' };
const ROLE_LBL = { tank: tr('Tank'), melee: tr('Mêlée'), ranged: tr('Distance'), fast: tr('Rapide'), aoe: tr('Zone'), flyer: tr('Volant'), heavy: tr('Siège') };
// Vignettes des bâtiments (rendus du vrai modèle 3D, fond transparent) — chargées paresseusement, en cache.
const buildIcons = {};
function buildIcon(id) {
  let im = buildIcons[id];
  if (!im) { im = new Image(); im.src = 'assets/ui/build-icons/' + id + '.png'; buildIcons[id] = im; }
  return im;
}
// Vignettes des Sanctuaires (rendus des modèles 3D, fond transparent) — écran de choix de faction.
const sanctuaryIcons = {};
function sanctuaryImg(fid) {
  let im = sanctuaryIcons[fid];
  if (!im) { im = new Image(); im.src = 'assets/ui/sanctuaries/' + fid + '.png'; sanctuaryIcons[fid] = im; }
  return im;
}
function drawBuildIcon(g, x, y, cell, def, fid, dis) {
  g.globalAlpha = dis ? 0.5 : 1;
  const im = def.id ? buildIcon(def.id) : null;
  if (im && im.complete && im.naturalWidth) {
    const m = 3, s = cell - 2 * m;            // image carrée, fidèle au modèle 3D
    g.drawImage(im, x + m, y + m, s, s);
  } else {                                     // repli procédural tant que la vignette n'est pas chargée
    const cx = x + cell / 2, cy = y + cell / 2 + 6;
    if (def.type === 'tower') {
      g.fillStyle = '#8a8a98'; g.fillRect(cx - 6, cy - 12, 12, 18);
      g.fillStyle = '#9aa0ac'; g.fillRect(cx - 9, cy - 16, 18, 5);
      g.fillStyle = FACTIONS[fid].accent; g.fillRect(cx - 3, cy - 13, 6, 6);
    } else {
      const roof = ROLE_COL3[def.role] || '#cdbf9f';
      g.fillStyle = '#b9a888'; g.fillRect(cx - 12, cy - 4, 24, 14);
      g.fillStyle = roof; g.beginPath(); g.moveTo(cx - 14, cy - 4); g.lineTo(cx, cy - 17); g.lineTo(cx + 14, cy - 4); g.fill();
      g.fillStyle = '#5a4630'; g.fillRect(cx - 3, cy + 2, 6, 8);
    }
  }
  g.globalAlpha = 1;
}
function drawBuildTooltip(g, def, x, yBottom) {
  const tw = 380, body = [];
  if (def.type === 'recruit') {
    body.push(tr('Produit') + ' : ' + CREATURES[def.creatureId].nom.mortel + '  ·  ' + (ROLE_LBL[def.role] || def.role));
    body.push(tr('Coût') + ' ◆' + def.cost + '   ' + tr('revenu') + ' +' + def.income + '/tick   ' + tr('vague') + ' ' + def.interval.toFixed(1) + 's');
  } else body.push(tr('Tour de défense') + '  ·  ' + tr('Coût') + ' ◆' + def.cost, tr('Peut se poser sur la route'));
  const lore = wrapLines(g, def.lore || '', tw - 24, '12px monospace').slice(0, 3);
  const th = 30 + body.length * 16 + lore.length * 15 + 6, ty = yBottom - th - 6;
  g.fillStyle = 'rgba(8,12,24,0.97)'; g.fillRect(x, ty, tw, th);
  g.strokeStyle = '#56688f'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, ty + 0.5, tw - 1, th - 1);
  T(g, def.nom, x + 12, ty + 22, '#ffd54a', 'left', 15);
  let yy = ty + 40;
  for (const b of body) { T(g, b, x + 12, yy, '#cdd6ee', 'left', 12, 'normal'); yy += 16; }
  for (const l of lore) { T(g, l, x + 12, yy, '#9fb3d4', 'left', 12, 'normal'); yy += 15; }
}

/* --- Modes de visée des CAPACITÉS ACTIVABLES (docs/14 §7/§9) : cône (Regard), couloir (Charge),
 * pleine carte + dézoom (Trait). Les réticules sont dessinés en coords SIM puis projetés au sol
 * (project), pour matcher exactement la région touchée par la sim (inCone / applyChargeAres / applyTraitShot). --- */
/* Créature ennemie vivante la plus proche d'un point (mirroir de applyTraitShot — surlignage UNIQUEMENT). */
function nearestEnemyCreatureToPoint(u, x, y) {
  let best = null, bd = Infinity;
  for (const e of world.units) {
    if (e.dead || e.hp <= 0 || !e.creatureId || e.side === u.side) continue;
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
function abilityIsFullMap() { if (MFUI.abilityMode === null) return false; const a = activeAbility(); return !!(a && a.cap && a.cap.behavior === 'trait'); }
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
function drawHUD(g, W, H) {
  MFUI.buttons.length = 0; MFUI.hover = null;
  const p = player(), ai = world.players[opposite(p.side)];

  // Cadrage adaptatif (voir docs/07 « Échelle & cadrage mobile ») : en LARGEUR LOGIQUE étroite (portrait
  // mobile, HUD agrandi), le panneau ressources occupe presque toute la largeur → on DESCEND les barres de
  // Sanctuaire sur une SECONDE rangée pour éviter le chevauchement. Sinon (paysage/desktop) : tout sur la
  // 1re rangée comme avant (desktop strictement inchangé).
  const narrow = W < 560;
  // panneau ressources (haut-gauche) — largeur bornée à l'espace dispo en portrait
  const panW = Math.min(250, W - 8);
  g.fillStyle = 'rgba(10,14,26,0.7)'; g.fillRect(0, 0, panW, 64);
  T(g, '◆ ' + ((world.sandbox || spellsDebug(p)) ? '∞' : Math.floor(p.gold)), 12, 26, '#ffd54a', 'left', 22);
  T(g, '+' + p.income + '/' + CFG.incomeTick + 's', 14, 44, '#bfe7b0', 'left', 13);
  // DEBUG (mode debug) : bouton MAX → bascule god‑mode (sorts débloqués/niveau max + or illimité).
  if (MFSettings.get('debugMode')) {
    const on = MFSettings.get('debugSpells');
    winBtn(g, 8, 70, 56, 24, 'MAX', { center: true, size: 14, color: on ? '#ffd24a' : '#cdd6ee', border: on ? '#ffd24a' : '#7a5cff', action: () => { MFSettings.toggle('debugSpells'); toast(MFSettings.get('debugSpells') ? tr('God‑mode activé') : tr('God‑mode désactivé')); }, tooltip: tr('MAX (debug) : sorts au max + or illimité') });
  }
  const favX = 120, favW = Math.max(80, panW - favX - 12);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(favX, 30, favW, 12);
  g.fillStyle = '#5a3f7a'; g.fillRect(favX, 30, favW, 12);
  g.fillStyle = '#c98bff'; g.fillRect(favX, 30, Math.round(favW * p.faveur / faveurMax(p)), 12);
  T(g, tr('FAVEUR') + ' ' + Math.floor(p.faveur) + '/' + faveurMax(p) + ' · +' + (Math.round(faveurRegenVal(p) * 10) / 10) + '/s', favX + 2, 56, '#c98bff', 'left', 11);

  // barres de Sanctuaire (objectif). Largeur RESPONSIVE ; en portrait étroit on les pose SOUS le panneau.
  const barY = narrow ? 80 : 30;
  const cx = W / 2;
  const bw = Math.max(70, Math.min(190, cx - 26 - 6));   // barre droite : de cx+26 à W-6 au plus ; barre gauche en miroir
  sancBar(g, cx - bw - 26, barY, bw, p.sanctuaire.hp / p.sanctuaire.maxHp, 'left', false);
  sancBar(g, cx + 26, barY, bw, ai.sanctuaire.hp / ai.sanctuaire.maxHp, 'right', true);
  T(g, 'VS', cx, barY + 10, '#cdd6ee', 'center', 16);
  // income de l'ennemi (sous sa barre, en miroir de celui du joueur)
  T(g, '+' + ai.income + '/' + CFG.incomeTick + 's', cx + 26 + bw, barY + 26, '#bfe7b0', 'right', 13);

  // Bac à sable : bascule du camp contrôlé (J1 ↔ J2). Bouton compact centré sous le « VS ».
  if (world.sandbox) {
    const sbw = 132, sbh = 30, sbx = cx - sbw / 2, sby = barY + 22;
    const ctrlLeft = MFUI.controlledSide === 'left';
    winBtn(g, sbx, sby, sbw, sbh, '🎮 ' + (ctrlLeft ? tr('Joueur 1') : tr('Joueur 2')), {
      center: true, size: 15, color: '#ffe39a', border: '#ffd24a',
      action: function () { toggleControlledSide(); },
    });
    T(g, tr('Or illimité') + ' · [Tab]', cx, sby + sbh + 14, '#9fd6a0', 'center', 12, 'normal');
  }

  // barre du bas : bouton « Construire » (déploie une grille d'icônes)
  g.fillStyle = 'rgba(10,14,26,0.85)'; g.fillRect(0, H - 60, W, 60);
  g.fillStyle = '#2a3450'; g.fillRect(0, H - 60, W, 2);
  const order = FACTIONS[p.faction].buildOrder;
  const cbw = 176, cbx = 14, cby = H - 48;
  winBtn(g, cbx, cby, cbw, 38, (MFUI.buildMenu ? '▾  ⚒ ' : '▸  ⚒ ') + tr('Construire'), { center: true, size: 15, border: MFUI.buildMenu ? '#ffd24a' : '#56688f', color: MFUI.buildMenu ? '#ffd24a' : '#e6edff', action: function () { MFUI.buildMenu = !MFUI.buildMenu; MFUI.selected = null; } });
  if (MFUI.placing) T(g, tr('Clic = placer') + '  ·  ' + tr('maintenir et glisser = orienter') + '  ·  ' + tr('clic droit / Échap = annuler'), cbx + cbw + 24, H - 36, '#9fe0ff', 'left', 14, 'normal');

  // grille d'icônes de construction (popup au-dessus du bouton)
  if (MFUI.buildMenu && !MFUI.placing) {
    const cell = 56, cgap = 6, cols = 4, rows = Math.ceil(order.length / cols);
    const gW = cols * cell + (cols - 1) * cgap, gH = rows * cell + (rows - 1) * cgap, gx = cbx, gy = H - 60 - gH - 12;
    g.fillStyle = 'rgba(10,14,26,0.97)'; g.fillRect(gx - 8, gy - 8, gW + 16, gH + 16);
    g.strokeStyle = '#56688f'; g.lineWidth = 1.5; g.strokeRect(gx - 7.5, gy - 7.5, gW + 15, gH + 15);
    let hover = -1;
    for (let i = 0; i < order.length; i++) {
      const def = BUILDING_DEFS[order[i]], col = i % cols, row = (i / cols) | 0, x = gx + col * (cell + cgap), y = gy + row * (cell + cgap);
      const dis = !!buildBlocked(world, p, def.id), hot = MFUI.mx >= x && MFUI.mx <= x + cell && MFUI.my >= y && MFUI.my <= y + cell;
      if (hot) hover = i;
      g.fillStyle = dis ? 'rgba(34,36,48,0.92)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)'; g.fillRect(x, y, cell, cell);
      g.strokeStyle = hot ? '#a9caff' : '#37436b'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      drawBuildIcon(g, x, y, cell, def, p.faction, dis);
      T(g, '' + (i + 1), x + 5, y + 13, '#9fb3d4', 'left', 11);
      T(g, '◆' + def.cost, x + cell - 4, y + cell - 5, dis ? '#9a7' : '#ffd54a', 'right', 10);
      MFUI.buttons.push({ x: x, y: y, w: cell, h: cell, action: (function (bid) { return function () { startPlacing(bid); }; })(order[i]), disabled: dis });
    }
    if (hover >= 0) drawBuildTooltip(g, BUILDING_DEFS[order[hover]], gx, gy - 8);
  }

  // pouvoir(s) divin(s) — en HAUT À DROITE. Icône + raccourci + coût TOUJOURS visibles ;
  // nom complet (+ niveau, dégâts, cooldown) dans le tooltip — plus de troncature.
  const powers = FACTIONS[p.faction].powers, dw = 188, dh = 34, ddx = W - dw - 14;
  let ddy = 44;
  for (let idx = 0; idx < powers.length; idx++) {
    if (!powerUnlocked(p, idx)) continue;
    const cost = divineCost(p, idx), armed = MFUI.divineMode === idx;
    const isToggle = powers[idx].mode === 'toggle', active = isToggle && p.toggles[idx];
    const ready = active || (p.faveur >= cost && p.powerCd[idx] <= 0);
    const key = idx < 4 ? keyLabel(Keybinds.get('power' + (idx + 1))) : '';
    const lvl = divinePowerLvl(p, idx);
    // Drain réel : Rê monte avec le niveau (raDrain) et ne court que pendant le flux ; les autres bascules = champ statique.
    const drain = (powers[idx].behavior === 'ra_burn') ? Math.round(raDrain(p)) : (powers[idx].drain || 0);
    const drainNote = (powers[idx].behavior === 'ra_burn') ? '\n' + tr('Draine la Faveur seulement en tirant') : '';
    const dis = !ready && !armed && !active;
    const hot = !dis && MFUI.mx >= ddx && MFUI.mx <= ddx + dw && MFUI.my >= ddy && MFUI.my <= ddy + dh;
    g.fillStyle = active ? 'rgba(96,72,18,0.92)' : dis ? 'rgba(34,36,48,0.9)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)'; g.fillRect(ddx, ddy, dw, dh);
    if (active) { const pulse = 0.55 + 0.45 * Math.sin(gt * 5); g.globalAlpha = pulse; g.fillStyle = 'rgba(255,210,74,0.18)'; g.fillRect(ddx, ddy, dw, dh); g.globalAlpha = 1; }
    g.strokeStyle = active ? '#ffd24a' : dis ? '#3a3f52' : armed ? '#ffd24a' : hot ? '#a9caff' : '#7a5cff'; g.lineWidth = active ? 2.5 : 1.5; g.strokeRect(ddx + 0.5, ddy + 0.5, dw - 1, dh - 1); g.lineWidth = 1.5;
    if (armed) { T(g, tr('ANNULER'), ddx + dw / 2, ddy + dh / 2 + 5, '#ffd24a', 'center', 14); }
    else {
      drawIcon3D(g, powerIcon(powers[idx]), ddx + 6, ddy + (dh - 24) / 2, 24, dis ? '#777e94' : '#ffe08a');
      T(g, (key ? '[' + key + ']' : '') + (powers[idx].leveled ? '  ' + tr('niv') + ' ' + lvl : ''), ddx + 36, ddy + dh / 2 + 5, dis ? '#777e94' : active ? '#fff0c0' : '#bcd0ff', 'left', 13, 'normal');
      if (isToggle) T(g, active ? '◆' + drain + '/s' : tr('ON'), ddx + dw - 8, ddy + dh / 2 + 5, active ? '#ffd54a' : dis ? '#777e94' : '#9fd6a0', 'right', 13);
      else T(g, cost + '✨', ddx + dw - 8, ddy + dh / 2 + 5, dis ? '#9a7' : '#ffd54a', 'right', 13);
    }
    if (!isToggle && p.powerCd[idx] > 0) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(ddx, ddy, dw, dh * (p.powerCd[idx] / divineCooldownVal(p, idx))); }
    const tip = divineName(p, idx) + (powers[idx].leveled ? ' (' + tr('niv') + ' ' + lvl + '/' + powers[idx].maxLvl + ')' : '')
      + (isToggle
          ? '\n' + (powers[idx].dmg ? divineDmgVal(p, idx) + ' ' + tr('dég.') + '  ·  ' : '') + tr('Drain') + ' : ' + drain + ' ' + tr('Faveur') + '/s' + drainNote
            + '\n' + (active ? tr('Actif — cliquer pour éteindre') : tr('Cliquer pour activer')) + (key ? '  ·  [' + key + ']' : '')
          : '\n' + divineDmgVal(p, idx) + ' ' + tr('dég.') + '  ·  ' + tr('recharge') + ' ' + divineCooldownVal(p, idx).toFixed(0) + 's'
            + '\n' + tr('Coût') + ' : ' + cost + ' ' + tr('Faveur') + (key ? '  ·  [' + key + ']' : ''));
    registerButton({ x: ddx, y: ddy, w: dw, h: dh, disabled: dis, tooltip: armed ? null : tip, action: (function (i) { return function () { tryDivineMode(i); }; })(idx) });
    // Bouton-icône de CONTRÔLE MANUEL du rayon de Rê (distinct de l'allumage), à gauche du bouton — débloqué au niv 6.
    if (powers[idx].behavior === 'ra_burn' && raManualUnlocked(p)) {
      const mw = 34, mx = ddx - mw - 6, my = ddy, manual = p.raManual;
      const mhot = MFUI.mx >= mx && MFUI.mx <= mx + mw && MFUI.my >= my && MFUI.my <= my + dh;
      g.fillStyle = manual ? 'rgba(96,72,18,0.92)' : mhot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)'; g.fillRect(mx, my, mw, dh);
      g.strokeStyle = manual ? '#ffd24a' : mhot ? '#a9caff' : '#7a5cff'; g.lineWidth = manual ? 2.5 : 1.5; g.strokeRect(mx + 0.5, my + 0.5, mw - 1, dh - 1); g.lineWidth = 1.5;
      drawIcon3D(g, 'aim', mx + (mw - 24) / 2, my + (dh - 24) / 2, 24, manual ? '#fff0c0' : '#ffe08a');
      registerButton({ x: mx, y: my, w: mw, h: dh, action: function () { const r = toggleRaManual(world, player()); if (r.ok) Sound.divineToggle('ra_aim', r.manual); else { toast(tr(r.why)); Sound.error(); } },
        tooltip: tr('Contrôle manuel') + ' [Maj+A]' + '\n' + (manual ? tr('Actif — cliquer pour repasser en auto') : tr('Cliquer pour viser manuellement')) });
    }
    ddy += dh + 4;
  }

  // dashboard d'information (toute entité) + marqueur de sélection
  if (MFUI.selected) { for (const e of selectionOf(MFUI)) drawSelMarker(g, e); drawDashboard(g, W, H); }

  // ciblage du sort
  if (MFUI.divineMode !== null) {
    const gd = pickGround(MFUI.nx, MFUI.ny);
    if (gd) {
      // réticule = VRAIE projection du cercle de rayon R au sol (polygone projeté) — épouse exactement
      // la zone où tombent les éclairs (l'ancienne ellipse rad×0,5 sous-estimait l'étendue en profondeur).
      const R = powerDef(p, MFUI.divineMode).radius, us = hudScale();   // project() rend des px ; ce bloc est dessiné dans l'espace HUD scalé → diviser par us
      g.strokeStyle = 'rgba(255,210,74,0.9)'; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = project(gd.x + Math.cos(a) * R, gd.y + Math.sin(a) * R * AOE_YSCALE, 0); if (i === 0) g.moveTo(q.x / us, q.y / us); else g.lineTo(q.x / us, q.y / us); }
      g.closePath(); g.stroke();
    }
    g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(MFUI.mx - 9, MFUI.my); g.lineTo(MFUI.mx + 9, MFUI.my); g.moveTo(MFUI.mx, MFUI.my - 9); g.lineTo(MFUI.mx, MFUI.my + 9); g.stroke();
    T(g, tr('Choisissez une cible'), MFUI.mx, MFUI.my - 16, '#ffd24a', 'center', 13);
  }

  // ciblage d'une capacité de créature (docs/14 §7/§9) — réticule selon la forme de visée (behavior)
  if (MFUI.abilityMode !== null) {
    const a = activeAbility();
    if (!a) MFUI.abilityMode = null;                 // unité morte / capacité disparue → ferme le mode
    else {
      const u = a.unit, cap = a.cap, us = hudScale(), beh = cap.behavior;
      const P = function (x, y) { const q = project(x, y, 0); return { x: q.x / us, y: q.y / us, vis: q.vis }; };   // sim → HUD (espace scalé)
      const srcP = P(u.x, u.y);
      const gd = pickGround(MFUI.nx, MFUI.ny);
      // halo de l'unité source (commun à toutes les formes)
      if (srcP.vis) { g.strokeStyle = 'rgba(122,92,255,0.85)'; g.lineWidth = 2; g.beginPath(); g.ellipse(srcP.x, srcP.y, 14 / us, 14 * 0.45 / us, 0, 0, 7); g.stroke(); }

      if (beh === 'trait') {
        // TRAIT D'ATALANTE (docs/14 §9.2) — visée PLEINE CARTE (dézoom géré par syncAbilityZoom) : surligne la
        //   créature ennemie la plus proche du curseur (celle que la sim ciblera : applyTraitShot).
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

  // bouton flottant « Retour / Annuler » (tactile) — équivaut à Échap / clic droit. Toujours présent
  // sur tactile en jeu ; déclenche backOrCancel() (annule placement/visée/sélection, sinon pause).
  if (MFUI.touch) {
    const z = backBtnZone(W, H);
    drawTouchBackBtn(g, z.x, z.y, z.s);
    registerButton({ x: z.x, y: z.y, w: z.s, h: z.s, action: backOrCancel, tooltip: tr('Retour / Annuler') });
  }

  // rectangle de sélection RTS (marquee) — coords plein écran (px) divisées par us car drawHUD est scalé
  if (marquee3DActive()) {
    const us = hudScale();
    const rx = Math.min(Marquee3D.x0, Marquee3D.x1) / us, ry = Math.min(Marquee3D.y0, Marquee3D.y1) / us;
    const rw = Math.abs(Marquee3D.x1 - Marquee3D.x0) / us, rh = Math.abs(Marquee3D.y1 - Marquee3D.y0) / us;
    g.fillStyle = 'rgba(122,92,255,0.16)'; g.fillRect(rx, ry, rw, rh);          // voile violet/accent du HUD
    g.strokeStyle = '#9fc4ff'; g.lineWidth = 1.5; g.strokeRect(rx, ry, rw, rh); // bordure nette bleu doux
  }

  // toast
  if (MFUI.toastT > 0) { g.globalAlpha = Math.min(1, MFUI.toastT); T(g, MFUI.toastMsg, W / 2, H - 76, '#ffd0d0', 'center', 15); g.globalAlpha = 1; }

  // aide caméra (gestes selon l'environnement)
  if (!MFUI.touch) T(g, tr('molette = zoom'), W - 14, 22, '#5a688c', 'right', 11, 'normal');
}
// Pictogramme « Retour / Annuler » (flèche de retour arrondie dans une pastille).
function drawTouchBackBtn(g, x, y, s) {
  const hot = MFUI.mx >= x && MFUI.mx <= x + s && MFUI.my >= y && MFUI.my <= y + s;
  g.fillStyle = hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)'; g.fillRect(x, y, s, s);
  g.strokeStyle = hot ? '#a9caff' : '#56688f'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  const cx = x + s / 2, cy = y + s / 2, r = s * 0.26;
  g.strokeStyle = '#e6edff'; g.lineWidth = Math.max(2, s * 0.07); g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(cx + r * 0.2, cy, r, Math.PI * 0.55, Math.PI * 1.9); g.stroke();   // boucle de la flèche
  // pointe de la flèche (en haut à gauche)
  const hx = cx + r * 0.2 + Math.cos(Math.PI * 0.55) * r, hy = cy + Math.sin(Math.PI * 0.55) * r;
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx - r * 0.55, hy - r * 0.35); g.moveTo(hx, hy); g.lineTo(hx + r * 0.1, hy - r * 0.7); g.stroke();
}
function rankColor(rank) { return rank === 'legendaire' ? '#ffd24a' : rank === 'mythique' ? '#d4ecff' : '#cdbf9f'; }
// Tronque AU PIXEL (measureText) plutôt qu'au compte de caractères.
function fitTxt3D(g, text, maxW, font) {
  g.font = font;
  if (g.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function wrapLines(g, text, maxW, font) {
  g.font = font; const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function drawSelMarker(g, e) {
  const v = unitVis(e); const base = project(v.x, v.y, 0); if (!base.vis) return;   // unitVis : suit le corps pendant une capacité anim-driven
  const e2 = project(v.x + 14, v.y, 0), r = Math.max(8, Math.abs(e2.x - base.x)), us = hudScale();   // marqueur ancré au monde (px) ; compensé par us car drawHUD est dans l'espace scalé
  const col = e.side === 'left' ? '#7fd2ff' : e.side === 'right' ? '#ff9d6e' : '#ffd24a';
  g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.ellipse(base.x / us, base.y / us, r / us, r * 0.45 / us, 0, 0, 7); g.stroke();
}
function drawSanctuaireDashboard(g, W, H, e) {
  const P = player(), F = FACTIONS[P.faction], powers = F.powers;
  const x = 10, PW = W - 20, PH = 206, y = H - 60 - PH - 6;
  g.fillStyle = 'rgba(10,14,26,0.93)'; g.fillRect(x, y, PW, PH);
  g.strokeStyle = '#37436b'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, PW - 1, PH - 1);
  T(g, F.sanctuaire + ' — ' + F.nom, x + 18, y + 30, '#ffd54a', 'left', 22);
  T(g, tr('PV') + ' ' + Math.max(0, Math.round(e.hp)) + '/' + e.maxHp + '   ·   ' + tr('Faveur') + ' ' + Math.floor(P.faveur) + '/' + faveurMax(P) + '   ·   ' + tr('régén') + ' ' + (Math.round(faveurRegenVal(P) * 10) / 10) + '/s', x + 18, y + 50, '#9fb3d4', 'left', 13, 'normal');
  T(g, '[Échap] ' + tr('fermer'), x + PW - 14, y + 20, '#5a688c', 'right', 11, 'normal');
  const cA = x + 18, cB = x + Math.min(440, PW * 0.40), cC = x + Math.min(780, PW * 0.66);
  // A : pouvoirs et effets — icône + nom complet (tronqué au pixel si la colonne est étroite)
  T(g, tr('POUVOIRS DIVINS'), cA, y + 78, '#7fa8e0', 'left', 12);
  let ay = y + 98; const colW = cB - cA - 20;
  for (let i = 0; i < powers.length; i++) {
    const pw = powers[i], lvl = divinePowerLvl(P, i), unl = powerUnlocked(P, i);
    const tier = (pw.behavior === 'foudre' && lvl >= 3) ? ' — ' + tr('éclair critique (rouge)') : '';   // Foudre : crit dès le niv 3
    const lk = (!unl && pw.reqLvl) ? ' — ' + tr('débloqué à Foudre niv') + ' ' + pw.reqLvl : '';
    drawIcon3D(g, powerIcon(pw), cA, ay - 13, 16, unl ? '#ffe08a' : '#5a5e70');
    T(g, fitTxt3D(g, divineName(P, i) + (pw.leveled ? ' (' + tr('niv') + ' ' + lvl + '/' + pw.maxLvl + ')' : '') + lk, colW - 22, '13px monospace'), cA + 22, ay, unl ? '#dcd0ff' : '#7a7e94', 'left', 13, 'normal'); ay += 16;
    if (unl) { T(g, fitTxt3D(g, divineDmgVal(P, i) + ' ' + tr('dég.') + ' · ' + divineCooldownVal(P, i).toFixed(0) + 's · ' + divineCost(P, i) + '✨' + tier, colW - 22, '12px monospace'), cA + 22, ay, '#9fb3d4', 'left', 12, 'normal'); ay += 22; }
    else { ay += 6; }
  }
  // B : améliorations
  T(g, tr('AMÉLIORATIONS'), cB, y + 78, '#7fa8e0', 'left', 12);
  let by = y + 98; const bw = Math.min(300, cC - cB - 16);
  function upBtn(track, label, color, tip) {
    const maxed = divineUpMaxed(P, track), cost = divineUpCost(P, track);
    winBtn(g, cB, by, bw, 28, maxed ? label + ' — ' + tr('MAX') : label + '   ◆' + cost, { size: 12, disabled: maxed || P.gold < cost, color: color, border: '#7a5cff', tooltip: tip, action: function () { const r = upgradeDivine(world, P, track); if (r.ok) Sound.upgrade(); else { toast(r.why); Sound.error(); } } });
    by += 32;
  }
  upBtn('power', '⚡ ' + tr('Puissance → niv') + ' ' + (divinePowerLvl(P, 0) + 1), '#ffd24a');
  upBtn('cooldown', '⏳ ' + tr('Cooldown') + ' −' + Math.round(CFG.divineUp.cdStep * 100) + '%', '#9fe0ff');
  // la régén de Faveur est proportionnelle à la Faveur max : l'upgrade augmente aussi la régén
  const favNextRegen = divineUpMaxed(P, 'faveur') ? null : Math.round(CFG.faveurRegenPct * (faveurMax(P) + CFG.faveurUp.step) * 10) / 10;
  upBtn('faveur', '✨ ' + tr('Faveur max') + ' +' + CFG.faveurUp.step, '#c98bff',
    tr('Faveur max') + ' +' + CFG.faveurUp.step + '\n' + tr('régén') + ' : ' + (Math.round(faveurRegenVal(P) * 10) / 10) + '/s' + (favNextRegen != null ? ' → ' + favNextRegen + '/s' : ''));
  // C : déblocage
  T(g, tr('DÉBLOQUER UN POUVOIR'), cC, y + 78, '#7fa8e0', 'left', 12);
  let uy = y + 98; const uw = (x + PW) - cC - 16; let anyLocked = false;
  for (let i = 0; i < powers.length; i++) {
    if (P.unlocked[i]) continue; anyLocked = true;
    const cost = powers[i].unlock, dis = P.gold < cost;
    // fond/bord du bouton (contenu dessiné : icône + nom + coût) + tooltip détaillé
    const by2 = uy, hot = !dis && MFUI.mx >= cC && MFUI.mx <= cC + uw && MFUI.my >= by2 && MFUI.my <= by2 + 28;
    g.fillStyle = dis ? 'rgba(34,36,48,0.9)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)'; g.fillRect(cC, by2, uw, 28);
    g.strokeStyle = dis ? '#3a3f52' : hot ? '#a9caff' : '#3a7ad0'; g.lineWidth = 1.5; g.strokeRect(cC + 0.5, by2 + 0.5, uw - 1, 27);
    drawIcon3D(g, powerIcon(powers[i]), cC + 5, by2 + 5, 18, dis ? '#777e94' : '#7dffa0');
    T(g, fitTxt3D(g, powers[i].nom, uw - 90, '13px monospace'), cC + 28, by2 + 19, dis ? '#cc9' : '#7dffa0', 'left', 13, 'normal');
    T(g, '◆' + cost, cC + uw - 8, by2 + 19, dis ? '#cc9' : '#ffd54a', 'right', 13);
    const tip = powers[i].nom + '\n' + (powers[i].dmg ? powers[i].dmg + ' ' + tr('dég.') + '  ·  ' : '') + tr('recharge') + ' ' + powers[i].cooldown + 's\n' + tr('Débloquer') + ' : ◆' + cost;
    registerButton({ x: cC, y: by2, w: uw, h: 28, disabled: dis, tooltip: tip, action: (function (idx) { return function () { const r = unlockPower(world, P, idx); if (r.ok) Sound.upgrade(); else { toast(r.why); Sound.error(); } }; })(i) });
    uy += 32;
  }
  if (!anyLocked) T(g, tr('Tous les pouvoirs sont débloqués.'), cC, uy, '#9aa6c4', 'left', 12, 'normal');
}
/* Fiche d'une sélection multiple (docs/01) : composition du groupe + commandes communes des bâtiments alliés (pause : demeures seules). */
function drawGroupDashboard(g, W, H, list) {
  const rows = groupInfo(list), x = 10, PW = W - 20, PH = 206, y = H - 60 - PH - 6, perCol = 5;
  g.fillStyle = 'rgba(10,14,26,0.93)'; g.fillRect(x, y, PW, PH);
  g.strokeStyle = '#37436b'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, PW - 1, PH - 1);
  T(g, tr('Sélection multiple') + ' ×' + list.length, x + 18, y + 30, '#e6edff', 'left', 22);
  T(g, '[Échap] ' + tr('fermer'), x + PW - 14, y + 20, '#5a688c', 'right', 11, 'normal');
  const colW = Math.min(520, (PW - 36) / 2), max = perCol * 2, shown = rows.length > max ? rows.slice(0, max - 1) : rows;
  for (let i = 0; i < shown.length; i++) {
    const r = shown[i], rx = x + 18 + ((i / perCol) | 0) * colW, ry = y + 60 + (i % perCol) * 20;
    T(g, fitTxt3D(g, r.count + '×  ' + r.nom + (r.rang ? '  ·  ' + r.rang : ''), colW - 130, 'bold 14px monospace'), rx, ry, r.rank ? rankColor(r.rank) : '#e6edff', 'left', 14);
    T(g, tr('PV') + ' ' + Math.round(r.hp) + '/' + r.maxHp, rx + colW - 24, ry, '#9fb3d4', 'right', 12, 'normal');
  }
  if (shown.length < rows.length) T(g, '… +' + (rows.length - shown.length), x + 18 + colW, y + 60 + (perCol - 1) * 20, '#9aa6c4', 'left', 14);
  const ds = selectedDemeures(MFUI), bs = selectedBuildings(MFUI); if (!bs.length) return;
  const by = y + PH - 36, bw = Math.min(250, (PW - 50) / 2), paused = ds.every(b => b.paused), ev = groupEvolveView(world, player(), bs);
  if (ds.length) winBtn(g, x + 18, by, bw, 28, (paused ? '▶  ' + tr('Reprendre la production') : '⏸  ' + tr('Mettre en pause')) + '  [' + tr('Espace') + ']', { size: 13, color: paused ? '#ffd24a' : '#e6edff', border: paused ? '#ffd24a' : '#56688f', action: () => { toast(togglePauseAll(ds) ? tr('Production en pause') : tr('Production reprise')); } });
  const ex = x + 18 + bw + 14;
  if (ev.count) {
    const col = ev.rankNum ? rankColor(tierOfRank(ev.rankNum)) : '#e6edff';
    winBtn(g, ex, by, bw, 28, '▲ ' + (ev.rankNum ? rankLabel(ev.rankNum) : tr('Évoluer')) + '  ×' + ev.count + (ev.count < ev.total ? '/' + ev.total : '') + '   ◆' + ev.cost + '   [U]', { size: 13, disabled: ev.disabled, color: ev.disabled ? '#cc9' : col, border: col, action: evolveSelection });
  }
  if (ev.why) T(g, tr(ev.why), ex, by + (ev.count ? -8 : 18), '#cc9', 'left', 12, 'normal');
}
function drawDashboard(g, W, H) {
  const e = MFUI.selected, list = selectionOf(MFUI);
  if (list.length > 1) { drawGroupDashboard(g, W, H, list); return; }
  if (e.kind === 'sanctuaire' && e.side === player().side) { drawSanctuaireDashboard(g, W, H, e); return; }
  const info = getInfo(e);
  const x = 10, PW = W - 20, PH = 206, y = H - 60 - PH - 6;
  g.fillStyle = 'rgba(10,14,26,0.93)'; g.fillRect(x, y, PW, PH);
  g.strokeStyle = '#37436b'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, PW - 1, PH - 1);
  // en-tête
  T(g, info.titre, x + 18, y + 30, info.rank ? rankColor(info.rank) : '#e6edff', 'left', 22);
  T(g, info.sousTitre, x + 18, y + 50, '#9fb3d4', 'left', 13, 'normal');
  // Badge « Synaspismos actif » (docs/14 §9.1) — icône + réduction en cours sur la face, détail au tooltip.
  const fb = (typeof formationBadge === 'function') ? formationBadge(e) : null;
  if (fb) {
    const bw = fb.spearWall ? 88 : 70, bh = 20, bxp = x + PW - 14 - bw, byp = y + 34;
    g.fillStyle = 'rgba(226,200,138,0.16)'; g.fillRect(bxp, byp, bw, bh);
    g.strokeStyle = '#e2c88a'; g.lineWidth = 1; g.strokeRect(bxp + 0.5, byp + 0.5, bw - 1, bh - 1);
    drawIcon3D(g, 'synaspismos', bxp + 3, byp + 3, 14, '#ffd54a');
    T(g, fb.face, bxp + 21, byp + 14, '#ffe08a', 'left', 13, 'bold');
    if (fb.spearWall) drawIcon3D(g, 'range', bxp + bw - 17, byp + 3, 14, '#bcd0e8');   // + glyphe portée si mur de lances
    registerButton({ x: bxp, y: byp, w: bw, h: bh, disabled: false, tooltip: fb.tooltip });
  }
  // Recrutement groupé (« muster », docs/07) : stepper en haut à droite, pour une DEMEURE du joueur.
  // Icône (mur de formation) + valeur décisive (N ou « Off ») + boutons −/+ ; explication au tooltip.
  if (e.type === 'recruit' && e.side === player().side) {
    const maxN = (typeof CFG !== 'undefined' && CFG.muster) ? CFG.muster.maxSize : 8, ms = e.musterSize | 0;
    const sw = 168, sh = 24, bxp = x + PW - 14 - sw, byp = y + 34, bwB = 24, bhB = 18, my0 = byp + 3;
    g.fillStyle = 'rgba(122,92,255,0.14)'; g.fillRect(bxp, byp, sw, sh);
    g.strokeStyle = '#5a4f8e'; g.lineWidth = 1; g.strokeRect(bxp + 0.5, byp + 0.5, sw - 1, sh - 1);
    drawIcon3D(g, 'synaspismos', bxp + 5, byp + 4, 16, ms > 0 ? '#c9b6ff' : '#8a8fb0');
    const tip = tr('Sortie groupée') + ' : ' + tr('retient les unités produites puis libère le bloc') + ' (0–' + maxN + ', 0 = ' + tr('sortie normale') + ')';
    registerButton({ x: bxp + 3, y: byp, w: 22, h: sh, disabled: false, tooltip: tip });
    const minX = bxp + 28, disMinus = ms <= 0, hotM = !disMinus && MFUI.mx >= minX && MFUI.mx <= minX + bwB && MFUI.my >= my0 && MFUI.my <= my0 + bhB;
    g.fillStyle = disMinus ? 'rgba(34,36,48,0.9)' : hotM ? 'rgba(58,48,80,0.96)' : 'rgba(36,28,52,0.92)'; g.fillRect(minX, my0, bwB, bhB);
    g.strokeStyle = disMinus ? '#3a3f52' : '#6a5a9e'; g.lineWidth = 1.5; g.strokeRect(minX + 0.5, my0 + 0.5, bwB - 1, bhB - 1);
    drawIcon3D(g, 'minus', minX + (bwB - 16) / 2, my0 + (bhB - 16) / 2, 16, disMinus ? '#777e94' : null);
    registerButton({ x: minX, y: my0, w: bwB, h: bhB, disabled: disMinus, tooltip: tr('Réduire la taille du bloc'), action: () => { e.musterSize = Math.max(0, (e.musterSize | 0) - 1); } });
    T(g, ms > 0 ? String(ms) : tr('Off'), bxp + 96, byp + 17, ms > 0 ? '#ffe08a' : '#8a8fb0', 'center', 14, 'bold');
    const plusX = bxp + sw - 4 - bwB, disPlus = ms >= maxN, hotP = !disPlus && MFUI.mx >= plusX && MFUI.mx <= plusX + bwB && MFUI.my >= my0 && MFUI.my <= my0 + bhB;
    g.fillStyle = disPlus ? 'rgba(34,36,48,0.9)' : hotP ? 'rgba(44,90,62,0.96)' : 'rgba(26,42,32,0.92)'; g.fillRect(plusX, my0, bwB, bhB);
    g.strokeStyle = disPlus ? '#3a3f52' : '#4f9e6e'; g.lineWidth = 1.5; g.strokeRect(plusX + 0.5, my0 + 0.5, bwB - 1, bhB - 1);
    drawIcon3D(g, 'plus', plusX + (bwB - 16) / 2, my0 + (bhB - 16) / 2, 16, disPlus ? '#777e94' : null);
    registerButton({ x: plusX, y: my0, w: bwB, h: bhB, disabled: disPlus, tooltip: tr('Agrandir le bloc'), action: () => { e.musterSize = Math.min(maxN, (e.musterSize | 0) + 1); } });
  }
  const cB = x + Math.min(360, PW * 0.34), cC = x + Math.min(700, PW * 0.62);
  // colonne A : caractéristiques (2 sous-colonnes groupées défense/mobilité/offense) — icône + valeur ;
  // stats catégorielles (armure/attaque) = glyphe encodant la valeur, libellé en tooltip.
  T(g, tr('CARACTÉRISTIQUES'), x + 18, y + 76, '#7fa8e0', 'left', 12);
  const cols3 = layoutStats(info.stats);
  for (let c = 0; c < 2; c++) {
    const sx = x + 18 + c * 168; let sy = y + 96;
    for (const it of cols3[c]) {
      if (it.group) { T(g, it.group, sx, sy - 2, '#6f86b0', 'left', 10); sy += 16; continue; }
      const lbl = it.stat[0], over = it.stat[2], adj = it.stat[3], meta = STAT_ICONS[lbl];
      const icon = over && over.icon ? over.icon : (meta ? meta.icon : null);
      const tip = over && over.tooltip ? over.tooltip : ((meta ? (meta.label || lbl) : lbl) + ' : ' + it.stat[1]);
      if (icon) { drawIcon3D(g, icon, sx, sy - 13, 16, '#9fb3d4'); registerButton({ x: sx, y: sy - 13, w: adj ? 18 : 158, h: 17, disabled: false, tooltip: tip }); }
      else T(g, lbl, sx, sy, '#8fa0c4', 'left', 12, 'normal');
      // icône catégorielle ACCOLÉE (armure→PV, attaque→Dégâts) : glyphe + hitbox/tooltip propres
      if (adj && adj.icon) { drawIcon3D(g, adj.icon, sx + 20, sy - 13, 16, '#9fb3d4'); registerButton({ x: sx + 20, y: sy - 13, w: 18, h: 17, disabled: false, tooltip: adj.tooltip }); }
      if (!(over && over.hideValue)) T(g, '' + it.stat[1], sx + 158, sy, '#e6edff', 'right', 12);
      sy += 18;
    }
  }
  // colonne B : compétences (bâtiments/tours/sanctuaire) OU capacités-icônes (créatures) + recrutement + évolution
  let by = y + 96;
  const bw3 = Math.min(360, (cC - cB) - 14);
  if (info.competences && info.competences.length) {
    T(g, tr('COMPÉTENCES'), cB, y + 76, '#7fa8e0', 'left', 12);
    for (let i = 0; i < info.competences.length; i++) T(g, '• ' + info.competences[i], cB, by + i * 18, '#cdd6ee', 'left', 12, 'normal');
    by += info.competences.length * 18 + 6;
  }
  // (Jauges de ressource créature retirées du dashboard : la charge est déjà lisible via l'anneau de
  //  charge autour de l'icône de chaque capacité. La mini-jauge flottante sous l'unité subsiste.)
  // CAPACITÉS de créature : rangée de boutons-icônes cliquables (icône+tooltip, plus de bouton texte)
  if (info.capacites && info.capacites.length) by = drawCreatureCaps3D(g, e, info, cB, by, bw3);
  if (info.recrutement) { T(g, '⏱ ' + info.recrutement, cB, by, '#bfe7b0', 'left', 12, 'normal'); by += 20; }
  if ((e.type === 'recruit' || e.type === 'tower') && e.side === player().side) {
    const c = canEvolve(world, player(), e);
    if (c && c.ok) {
      const dis = player().gold < c.cost;
      winBtn(g, cB, by, 250, 28, '▲ ' + tr('Évoluer en') + ' ' + rankLabel(c.rankNum) + '   ◆' + c.cost + '   [U]', { size: 13, disabled: dis, color: dis ? '#cc9' : rankColor(c.rank), border: rankColor(c.rank), action: evolveSelection });
    } else if (c && !c.ok) { T(g, tr(c.why), cB, by, '#cc9', 'left', 12, 'normal'); }
    else { T(g, tr('Rang maximal atteint'), cB, by, '#9aa6c4', 'left', 12, 'normal'); }
    // pause / reprise de la production — en bas à gauche du panneau (sous les caractéristiques)
    if (e.type === 'recruit') winBtn(g, x + 18, y + PH - 36, 250, 28, (e.paused ? '▶  ' + tr('Reprendre la production') : '⏸  ' + tr('Mettre en pause')) + '  [' + tr('Espace') + ']', { size: 13, color: e.paused ? '#ffd24a' : '#e6edff', border: e.paused ? '#ffd24a' : '#56688f', action: () => { e.paused = !e.paused; toast(e.paused ? tr('Production en pause') : tr('Production reprise')); } });
    // DEBUG (mode debug) : sortir immédiatement la prochaine créature en bypassant le temps de recrutement
    if (e.type === 'recruit' && MFSettings.get('debugMode')) {
      winBtn(g, x + 18, y + PH - 68, 250, 24, '⏩  ' + tr('Sortir maintenant') + '  (debug)', { size: 12, color: '#e0b3ff', border: '#7a5cff', action: () => { if (forceRecruit(world, e)) { if (typeof Sound !== 'undefined') Sound.spawn(e.side); toast(tr('Créature sortie immédiatement')); } } });
    }
  }
  // colonne C : description culturelle
  T(g, tr('DESCRIPTION CULTURELLE'), cC, y + 76, '#7fa8e0', 'left', 12);
  const lines = wrapLines(g, info.lore, (x + PW) - cC - 18, '13px monospace');
  // pour une demeure améliorable, la grille d'achats occupe le bas de la colonne C → lore raccourci.
  const upGrid = ((e.type === 'recruit' || e.type === 'tower') && e.side === player().side);
  const loreMax = upGrid ? 2 : 6;   // la liste d'améliorations compacte occupe le bas de la colonne C
  for (let i = 0; i < lines.length && i < loreMax; i++) T(g, lines[i], cC, y + 96 + i * 17, '#c3cde6', 'left', 13, 'normal');
  // achats de caractéristiques primaires (or → +stat, coût escaladant par stat).
  // Grille 2×3 ancrée en bas de la colonne C, sous la description raccourcie (parité avec le 2D).
  if (upGrid) {
    // Améliorations compactes : pour chaque stat améliorable, [icône stat][+]. Coût/niveau → tooltip.
    // Deux colonnes de 3 paires, ancrées en bas de la colonne C (gain de place vs grille de boutons larges).
    const guX = cC, colW = 76, cellH = 24, ps = 20;
    const guY0 = y + PH - 30 - 2 * cellH;   // 3 lignes ancrées en bas
    T(g, tr('AMÉLIORATIONS'), guX, guY0 - 6, '#7fa8e0', 'left', 11);
    let n = 0;
    for (let i = 0; i < STAT_UP_LIST.length; i++) {
      const su = STAT_UP_LIST[i];
      const u = canUpgradeStat(world, player(), e, su.key);
      if (!u || !u.ok) continue;
      const col = (n / 3) | 0, row = n % 3; n++;
      const sx = guX + col * colW, sy = guY0 + row * cellH;
      const dis = player().gold < u.cost, lvl = (e.statUp && e.statUp[su.key]) || 0;
      drawIcon3D(g, su.icon, sx, sy, 18, dis ? '#777e94' : '#9fb3d4');   // icône de la stat
      // petit bouton-icône « + » à droite de l'icône de la stat
      const px0 = sx + 22, py0 = sy - 1, hot = !dis && MFUI.mx >= px0 && MFUI.mx <= px0 + ps && MFUI.my >= py0 && MFUI.my <= py0 + ps;
      g.fillStyle = dis ? 'rgba(34,36,48,0.9)' : hot ? 'rgba(44,90,62,0.96)' : 'rgba(26,42,32,0.92)'; g.fillRect(px0, py0, ps, ps);
      g.strokeStyle = dis ? '#3a3f52' : hot ? '#a9e6c0' : '#4f9e6e'; g.lineWidth = 1.5; g.strokeRect(px0 + 0.5, py0 + 0.5, ps - 1, ps - 1);
      drawIcon3D(g, 'plus', px0 + (ps - 16) / 2, py0 + (ps - 16) / 2, 16, dis ? '#777e94' : null);
      registerButton({ x: px0, y: py0, w: ps, h: ps, disabled: dis, tooltip: su.label + ' (' + tr('niv') + ' ' + lvl + ') → ◆' + u.cost + statHotkeyHint(su.key), action: (function (k) { return function () { const r = upgradeStat(world, player(), e, k); if (r.ok) Sound.upgrade(); else { toast(tr(r.why)); Sound.error(); } }; })(su.key) });
    }
  }
  T(g, '[Échap] ' + tr('fermer'), x + PW - 14, y + 20, '#5a688c', 'right', 11, 'normal');
}
/* CAPACITÉS de créature (docs/14 §7) : intertitre « CAPACITÉS » + rangée de BOUTONS-ICÔNES (zéro texte
 * sur la face — nom & état dans le tooltip). Icône PLEINE quand prête, ATTÉNUÉE + anneau de charge
 * autour de l'icône en recharge (cooldown). Le clic conserve le comportement : armement du mode visée
 * (enterAbilityMode) pour une capacité ACTIVABLE d'une créature ALLIÉE. Renvoie le Y final. */
function drawCreatureCaps3D(g, e, info, bx, y0, bw) {
  const allied = e.side === MFUI.controlledSide && !e.dead;
  T(g, tr('CAPACITÉS'), bx, y0, '#7fa8e0', 'left', 12);
  let cx = bx, cy = y0 + 8; const cell = 28, gap = 6;
  for (const cap of (info.capacites || [])) {
    const isAct = cap.type === 'activable', isPassive = cap.type === 'passive';
    const frac = cap.cost ? Math.max(0, Math.min(1, (cap.cur || 0) / cap.cost)) : 1;
    const typeLbl = isAct ? tr('activable') : isPassive ? tr('passive') : tr('auto');
    const self = isAct && cap.def && cap.def.cible === 'self';   // cible:'self' → CAST DIRECT (pas de mode visée / réticule)
    const isToggle = cap.isToggle, on = cap.toggled;             // BASCULE : le bouton reflète un ÉTAT allumé/éteint
    // cap.reason = blocage NON lié à la jauge (ex. Défense ultime sans escouade) → prime sur l'état ordinaire.
    const stateLbl = cap.reason ? cap.reason
      : isToggle ? (on ? tr('Actif') : tr('Inactif'))
      : cap.ready ? tr('Prêt') : tr('En charge') + (cap.cost ? ' ' + Math.floor(cap.cur || 0) + '/' + cap.cost : '');
    const tip = tr(cap.nom) + '\n' + tr('Capacité') + ' — ' + typeLbl
      + (isToggle ? '\n' + tr('Cliquer pour basculer') : self ? '\n' + tr('Activation directe') : '')
      + (cap.portee != null ? '\n' + tr('Portée') + ' ' + cap.portee : '') + (cap.aoeRadius != null ? ' · ' + tr('Zone') + ' ' + cap.aoeRadius : '')
      + (cap.desc ? '\n' + cap.desc : '') + (isPassive ? '' : '\n' + stateLbl);
    if (cx + cell > bx + bw) { cx = bx; cy += cell + gap; }   // retour à la ligne si la rangée déborde
    const clickable = isAct && allied, dis = clickable && !cap.ready;
    const armed = clickable && MFUI.abilityMode && MFUI.abilityMode.unit === e && MFUI.abilityMode.abilityId === cap.def.id;   // capacité de visée en cours d'armement
    const lit = clickable && on;   // bascule ALLUMÉE : liseré + fond doré (posture active)
    const hot = clickable && !dis && MFUI.mx >= cx && MFUI.mx <= cx + cell && MFUI.my >= cy && MFUI.my <= cy + cell;
    g.fillStyle = dis ? 'rgba(34,36,48,0.9)' : lit ? 'rgba(150,118,40,0.96)' : armed ? 'rgba(90,74,180,0.96)' : hot ? 'rgba(74,98,150,0.96)' : (clickable ? 'rgba(26,36,60,0.92)' : 'rgba(20,26,42,0.85)'); g.fillRect(cx, cy, cell, cell);
    g.strokeStyle = clickable ? (dis ? '#3a3f52' : lit ? '#ffd54a' : armed ? '#c9b8ff' : hot ? '#a9caff' : '#7a5cff') : '#56688f'; g.lineWidth = lit ? 2 : 1.5; g.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
    drawIcon3D(g, cap.icon, cx + (cell - 18) / 2, cy + (cell - 18) / 2, 18, cap.ready ? (lit ? '#fff2c0' : clickable ? '#dcd0ff' : '#cdd6ee') : '#777e94');
    if (lit) { g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(cx + cell - 4, cy + 4, 2.6, 0, 6.2832); g.fill(); }   // pastille d'état ON
    if (!cap.ready) {   // anneau de charge (cooldown) autour de l'icône
      g.strokeStyle = '#c9a04a'; g.lineWidth = 2; g.beginPath();
      g.arc(cx + cell / 2, cy + cell / 2, cell * 0.42, -Math.PI / 2, -Math.PI / 2 + frac * 6.2832); g.stroke();
    }
    // Action au clic : cible:'self' → cast direct (castAbility) ; sinon → armement du mode visée (réticule).
    registerButton({ x: cx, y: cy, w: cell, h: cell, disabled: dis, tooltip: tip, action: clickable ? (function (u, cp, sf) { return function () {
      if (sf) { const r = castAbility(world, u, cp.def.id, u.x, u.y); if (r.ok) { Sound.divine(); MFUI.abilityMode = null; } else { toast(tr(r.why)); Sound.error(); } }
      else enterAbilityMode(u, cp.def.id);
    }; })(e, cap, self) : undefined });
    cx += cell + gap;
  }
  return cy + cell + 6;
}
/* Image de fond des écrans de menu (cover-fit + voile pour la lisibilité de l'UI) */
const menuBg = new Image();
let menuBgLoaded = false;
menuBg.onload = menuBg.onerror = function () { menuBgLoaded = true; };   // onerror : on n'attend pas indéfiniment
menuBg.src = 'assets/ui/menu-bg.png';
/* Écran de chargement : affiché tant que le fond du menu n'est pas prêt (tout apparaît ensuite d'un coup). */
function drawLoading(g, W, H) {
  g.fillStyle = '#0c1020'; g.fillRect(0, 0, W, H);
  drawTitle(g, W / 2, H / 2 - 24, 56);
  const cx = W / 2, cy = H / 2 + 44, r = 17, a0 = (gt * 4) % 6.2832;
  g.strokeStyle = '#7a5cff'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, a0, a0 + Math.PI * 1.4); g.stroke(); g.lineCap = 'butt';
  T(g, tr('Chargement…'), W / 2, H / 2 + 92, '#9fc4ff', 'center', 16, 'normal');
}
/* Titre du jeu : bleu ciel dégradé + contour blanc « nuage » + halo doux (ambiance paradis grec). */
function drawTitle(g, x, y, size) {
  g.save();
  g.font = 'bold ' + size + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(220,240,255,0.75)'; g.shadowBlur = size * 0.28;
  g.lineWidth = Math.max(3, size * 0.11); g.strokeStyle = '#ffffff'; g.strokeText('MYTHS FIGHT', x, y);
  g.shadowBlur = 0;
  const grad = g.createLinearGradient(0, y - size * 0.95, 0, y + size * 0.1);
  grad.addColorStop(0, '#eaf6ff'); grad.addColorStop(0.5, '#8fd2ff'); grad.addColorStop(1, '#4fb0f0');
  g.fillStyle = grad; g.fillText('MYTHS FIGHT', x, y);
  g.restore();
}
const ORB_FX = 0.343, ORB_FY = 0.200;   // position (fraction de l'image) du centre de la lueur de l'orbe au-dessus de la pyramide
function mfHash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
/* Ambiance légère du menu (analytique, sans état) : halo chaud pulsant + rayons + braises.
 * (rx, ry) = source des rayons divins en pixels écran (centre de l'orbe au-dessus de la pyramide). */
function drawMenuAmbiance(g, W, H, t, rx, ry) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  // halo central (soleil de l'illustration) — lueur chaude qui respire lentement
  const hx = W * 0.5, hy = H * 0.4, pulse = 0.5 + 0.5 * Math.sin(t * 0.5);
  const R = Math.min(W, H) * (0.30 + 0.02 * pulse), a = 0.07 + 0.05 * pulse;
  const grad = g.createRadialGradient(hx, hy, 0, hx, hy, R);
  grad.addColorStop(0, 'rgba(255,226,150,' + a.toFixed(3) + ')');
  grad.addColorStop(0.45, 'rgba(255,200,90,' + (a * 0.35).toFixed(3) + ')');
  grad.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // rayons divins : fins faisceaux issus de l'orbe (au-dessus de la pyramide), rotation lente + scintillement
  const maxD = Math.max(W, H), rays = 7;
  for (let i = 0; i < rays; i++) {
    const ang = i * (6.2832 / rays) + t * 0.02, ph = mfHash(i + 51);
    const ra = (0.045 + 0.03 * pulse) * (0.55 + 0.45 * Math.sin(t * 0.8 + ph * 6.28));
    if (ra < 0.005) continue;
    const L = maxD * (0.85 + mfHash(i + 61) * 0.4), hw = L * 0.035;
    g.save(); g.translate(rx, ry); g.rotate(ang);
    const rg = g.createLinearGradient(0, 0, L, 0);
    rg.addColorStop(0, 'rgba(255,228,150,' + ra.toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(255,210,110,0)');
    g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, -hw); g.lineTo(L, hw); g.closePath(); g.fill();
    g.restore();
  }
  // braises montantes (peu nombreuses, fondu en haut/bas)
  for (let i = 0; i < 24; i++) {
    const dur = 16 + mfHash(i + 99) * 12, off = mfHash(i + 7);
    const p = ((t / dur) + off) % 1, alpha = Math.sin(p * Math.PI) * 0.4;
    if (alpha < 0.01) continue;
    const x = mfHash(i) * W + Math.sin(t * (0.3 + mfHash(i + 13) * 0.4) + off * 6.28) * (8 + mfHash(i + 21) * 16);
    const y = H * (1 - p), sz = 1 + mfHash(i + 31) * 2.2;
    g.fillStyle = 'rgba(255,212,120,' + alpha.toFixed(3) + ')';
    g.beginPath(); g.arc(x, y, sz, 0, 7); g.fill();
  }
  g.restore();
}
function drawMenuBg(g, W, H, scrim) {
  let rx = W * ORB_FX, ry = H * ORB_FY;   // repli si l'image n'est pas (encore) chargée
  if (menuBg.complete && menuBg.naturalWidth) {
    const s = Math.max(W / menuBg.naturalWidth, H / menuBg.naturalHeight);
    const w = menuBg.naturalWidth * s, h = menuBg.naturalHeight * s, dx = (W - w) / 2, dy = (H - h) / 2;
    g.save(); g.filter = 'brightness(1.22) saturate(1.08)';   // éclaircit l'illustration (ambiance paradis lumineux)
    g.drawImage(menuBg, dx, dy, w, h);
    g.restore();
    rx = dx + ORB_FX * w; ry = dy + ORB_FY * h;   // source des rayons = orbe, suit le cadrage cover-fit
  } else { g.fillStyle = '#0c1020'; g.fillRect(0, 0, W, H); }
  g.fillStyle = 'rgba(8,10,22,' + (scrim == null ? 0.32 : scrim) + ')'; g.fillRect(0, 0, W, H);
  // lavis chaud très léger (additif) pour l'effet « heaven » lumineux
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,248,228,0.05)'; g.fillRect(0, 0, W, H); g.restore();
  drawMenuAmbiance(g, W, H, gt, rx, ry);
}
function drawMainMenu(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.14);
  drawTitle(g, W / 2, H / 2 - 110, 64);
  T(g, '—  ' + tr('version 3D') + '  —', W / 2, H / 2 - 74, '#9fc4ff', 'center', 18);
  T(g, tr('Choisissez votre mode de jeu'), W / 2, H / 2 - 38, '#cdd6ee', 'center', 16, 'normal');
  for (let i = 0; i < GAME_MODES.length; i++) {
    const md = GAME_MODES[i], w = 320, x = W / 2 - w / 2, y = H / 2 - 12 + i * 52;
    winBtn(g, x, y, w, 40, md.nom + (md.available ? '' : '   — ' + tr('à venir')), {
      center: true, size: 16, disabled: !md.available,
      color: md.available ? '#ffe39a' : '#777e94', border: md.available ? '#7a5cff' : '#3a3f52',
      action: md.available ? (function (id) { return function () { MFUI.langOpen = false; if (id === 'sandbox') { MFUI.controlledSide = 'left'; MFUI.mode = 'sandbox'; } else { MFUI.mode = 'faction'; } }; })(md.id) : null,
    });
  }
  // boutons Codex & Options côte à côte, en bas de la liste
  const by = H / 2 - 12 + GAME_MODES.length * 52;
  winBtn(g, W / 2 - 160, by, 156, 40, '📜 ' + tr('Codex'), {
    center: true, size: 16, color: '#cdd6ee', border: '#56688f',
    action: () => { MFUI.langOpen = false; MFUI.codexFrom = 'menu'; MFUI.mode = 'codex'; },
  });
  winBtn(g, W / 2 + 4, by, 156, 40, '⚙ ' + tr('Options'), {
    center: true, size: 16, color: '#cdd6ee', border: '#56688f',
    action: () => { MFUI.langOpen = false; MFUI.optionsFrom = 'menu'; MFUI.mode = 'options'; },
  });
  // toggle rendu 2D / 3D
  const cur = window.MF_RENDER || '3d';
  winBtn(g, W - 226, 18, 208, 34, '⇄ ' + (cur === '3d' ? tr('Passer en 2D') : tr('Passer en 3D')), {
    center: true, size: 14, color: '#9fe0ff', border: '#3a7ad0',
    action: () => { if (window.MF_toggleRenderer) window.MF_toggleRenderer(); },
  });
  T(g, tr('rendu') + ' : ' + cur.toUpperCase(), W - 122, 64, '#6a86c8', 'center', 12, 'normal');
  drawLangWidget(g, W, H);
}
/* Petit globe vectoriel (méridien + parallèles) — glyphe universel de langue/région. */
function drawGlobe(g, cx, cy, r, col) {
  g.save();
  g.strokeStyle = col; g.lineWidth = 1.5; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.stroke();           // disque
  g.beginPath(); g.ellipse(cx, cy, r * 0.45, r, 0, 0, 6.2832); g.stroke(); // méridien
  g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke();   // équateur
  g.beginPath(); g.moveTo(cx - r * 0.78, cy - r * 0.5); g.lineTo(cx + r * 0.78, cy - r * 0.5); g.stroke();
  g.beginPath(); g.moveTo(cx - r * 0.78, cy + r * 0.5); g.lineTo(cx + r * 0.78, cy + r * 0.5); g.stroke();
  g.restore();
}
/* Code court de langue affiché à côté du globe (FR / EN / 中). */
function langShort(code) { return code === 'zh' ? '中' : (code || 'fr').toUpperCase(); }
/* Widget de langue bas-droite du menu principal : bouton globe + dropdown au-dessus. */
function drawLangWidget(g, W, H) {
  const bw = 92, bh = 38, bx = W - 16 - bw, by = H - 16 - bh;
  const cur = MFI18N.getLang();
  // dropdown (au-dessus du bouton) — dessiné d'abord pour que le bouton reste lisible
  if (MFUI.langOpen) {
    const langs = MFI18N.LANGS, rh = 34, gap = 6, dw = bw;
    g.font = 'bold 14px monospace';
    let lw = dw; for (const l of langs) lw = Math.max(lw, g.measureText(l.label).width + 24);
    const dww = lw, dh = langs.length * rh, dx = bx + bw - dww, dy = by - gap - dh;
    g.fillStyle = 'rgba(8,12,24,0.97)'; g.fillRect(dx, dy, dww, dh);
    g.strokeStyle = '#7a5cff'; g.lineWidth = 1.5; g.strokeRect(dx + 0.5, dy + 0.5, dww - 1, dh - 1);
    for (let i = 0; i < langs.length; i++) {
      const l = langs[i], ry = dy + i * rh, on = l.code === cur;
      const hot = MFUI.mx >= dx && MFUI.mx <= dx + dww && MFUI.my >= ry && MFUI.my <= ry + rh;
      if (on || hot) { g.fillStyle = on ? 'rgba(122,92,255,0.30)' : 'rgba(74,98,150,0.45)'; g.fillRect(dx + 1, ry + 1, dww - 2, rh - 2); }
      T(g, l.label, dx + 12, ry + rh / 2 + 5, on ? '#ffe39a' : '#e6edff', 'left', 15, on ? 'bold' : 'normal');
      registerButton({ x: dx, y: ry, w: dww, h: rh, action: (function (code) { return function () { MFI18N.setLang(code); MFUI.langOpen = false; }; })(l.code) });
    }
  }
  // bouton globe + code courant
  const hot = MFUI.mx >= bx && MFUI.mx <= bx + bw && MFUI.my >= by && MFUI.my <= by + bh;
  g.fillStyle = MFUI.langOpen ? 'rgba(74,98,150,0.96)' : hot ? 'rgba(74,98,150,0.7)' : 'rgba(24,34,58,0.92)';
  g.fillRect(bx, by, bw, bh);
  g.strokeStyle = (MFUI.langOpen || hot) ? '#a9caff' : '#56688f'; g.lineWidth = 1.5; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  drawGlobe(g, bx + 20, by + bh / 2, 11, '#9fe0ff');
  T(g, langShort(cur), bx + 40, by + bh / 2 + 6, '#e6edff', 'left', 16, 'bold');
  registerButton({ x: bx, y: by, w: bw, h: bh, action: () => { MFUI.langOpen = !MFUI.langOpen; } });
}
function optionRow(g, rx, ry, rw, label) {
  g.fillStyle = 'rgba(20,28,50,0.92)'; g.fillRect(rx, ry, rw, 48);
  g.strokeStyle = '#56688f'; g.lineWidth = 1.5; g.strokeRect(rx + 0.5, ry + 0.5, rw - 1, 47);
  T(g, label, rx + 18, ry + 30, '#cdd6ee', 'left', 15, 'normal');
}
/* En-tête d'un volet enroulable des Options : clic = ouvre/ferme. Renvoie l'état ouvert. */
function optPanelHeader(g, rx, ry, rw, id, title) {
  const open = !!MFUI.optPanels[id];
  winBtn(g, rx, ry, rw, 36, (open ? '▾  ' : '▸  ') + title, { size: 17, color: '#ffd54a', border: '#7a5cff', action: () => { MFUI.optPanels[id] = !MFUI.optPanels[id]; } });
  return open;
}
/* Volets cohérents des Options. Chaque `rows[]` dessine une ligne (label + contrôle) à (rx, ry, rw). */
function optionPanels() {
  return [
    { id: 'interface', title: tr('Interface'), rows: [
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Barres de vie (créatures & bâtiments)')); const hb = MFSettings.get('showHealthBars'); winBtn(g, rx + rw - 144, ry + 8, 130, 32, hb ? tr('Affichées') : tr('Masquées'), { center: true, size: 14, color: hb ? '#7dff9b' : '#ff9a8a', border: hb ? '#3a8a4a' : '#8a4a3a', action: () => MFSettings.toggle('showHealthBars') }); },
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Rendu graphique')); const cur = window.MF_RENDER || '3d'; winBtn(g, rx + rw - 184, ry + 8, 170, 32, cur === '3d' ? tr('3D → passer en 2D') : tr('2D → passer en 3D'), { center: true, size: 14, color: '#9fe0ff', border: '#3a7ad0', action: () => { if (window.MF_toggleRenderer) window.MF_toggleRenderer(); } }); },
    ] },
    { id: 'sons', title: tr('Sons'), rows: [
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Volume du son')); const vp = Math.round(Sound.getVolume() * 100); winBtn(g, rx + rw - 144, ry + 8, 32, 32, '–', { center: true, size: 18, action: () => Sound.setVolume(Sound.getVolume() - 0.1) }); T(g, vp === 0 ? tr('Coupé') : vp + '%', rx + rw - 78, ry + 30, vp === 0 ? '#ff9a8a' : '#e6edff', 'center', 15); winBtn(g, rx + rw - 46, ry + 8, 32, 32, '+', { center: true, size: 18, action: () => Sound.setVolume(Sound.getVolume() + 0.1) }); },
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Musique du menu')); winBtn(g, rx + rw - 144, ry + 8, 130, 32, tr('Thème') + ' ' + (MFSettings.get('menuTheme') || 1), { center: true, size: 14, color: '#c9b6ff', border: '#7a5cff', action: () => { MFSettings.cycle('menuTheme', [1, 2, 3]); Sound.reloadMenu(); } }); },
    ] },
    { id: 'jeu', title: tr('Jeu'), rows: [
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Vitesse de jeu')); winBtn(g, rx + rw - 144, ry + 8, 130, 32, '× ' + (MFSettings.get('gameSpeed') || 1), { center: true, size: 14, color: '#ffe39a', action: () => MFSettings.cycle('gameSpeed', SPEED_STEPS) }); },
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Mode debug (outils de dev)')); const dbg = MFSettings.get('debugMode'); winBtn(g, rx + rw - 144, ry + 8, 130, 32, dbg ? tr('ACTIVÉ') : tr('Désactivé'), { center: true, size: 14, color: dbg ? '#ffd24a' : '#cdd6ee', border: dbg ? '#ffd24a' : '#56688f', action: () => MFSettings.toggle('debugMode') }); },
    ] },
    { id: 'raccourcis', title: tr('Raccourcis'), rows: [
      (g, rx, ry, rw) => { optionRow(g, rx, ry, rw, tr('Raccourcis clavier')); winBtn(g, rx + rw - 144, ry + 8, 130, 32, '⌨ ' + tr('Configurer'), { center: true, size: 14, color: '#9fe0ff', border: '#3a7ad0', action: () => { MFUI.rebinding = null; MFUI.mode = 'keybinds'; } }); },
    ] },
  ];
}
function drawOptions(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.44);
  if (!MFUI.optPanels) MFUI.optPanels = { interface: true, sons: false, jeu: false, raccourcis: false };
  T(g, tr('OPTIONS'), W / 2, 64, '#ffd54a', 'center', 44);
  T(g, tr('Configuration, affichage & son'), W / 2, 100, '#9fc4ff', 'center', 16, 'normal');
  const rw = 480, rx = W / 2 - rw / 2;
  let ry = 132;
  for (const p of optionPanels()) {
    const open = optPanelHeader(g, rx, ry, rw, p.id, p.title);
    ry += 42;
    if (open) { for (const row of p.rows) { row(g, rx, ry, rw); ry += 54; } ry += 8; }
  }
  ry += 8;
  winBtn(g, W / 2 - 150, ry, 300, 40, tr('Retour'), { center: true, size: 16, color: '#e6edff', action: () => { MFUI.mode = MFUI.optionsFrom || 'menu'; } });
  T(g, '[Échap] ' + tr('retour'), W / 2, ry + 60, '#9aa6c4', 'center', 13, 'normal');
}
/* Écran dédié à la personnalisation des raccourcis clavier. */
function drawKeybinds(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.5);
  T(g, tr('RACCOURCIS'), W / 2, H / 2 - 200, '#ffd54a', 'center', 44);
  T(g, MFUI.rebinding ? tr('Appuyez sur une touche…  ([Échap] annule)') : tr('Cliquez sur un raccourci pour le réassigner'), W / 2, H / 2 - 166, '#9fc4ff', 'center', 16, 'normal');
  // Deux colonnes : 6 raccourcis à gauche, le reste à droite (la liste s'est allongée).
  const colW = 440, cols = [W / 2 - 460, W / 2 + 20], y0 = H / 2 - 140, pitch = 50, perCol = 6;
  for (let i = 0; i < KEYBIND_DEFS.length; i++) {
    const a = KEYBIND_DEFS[i];
    const rx = cols[i < perCol ? 0 : 1];
    const ry = y0 + (i < perCol ? i : i - perCol) * pitch;
    optionRow(g, rx, ry, colW, a.label);
    const capturing = MFUI.rebinding === a.id;
    winBtn(g, rx + colW - 144, ry + 8, 130, 32, capturing ? '…' : keyLabel(Keybinds.get(a.id)), {
      center: true, size: 15, color: capturing ? '#ffd24a' : '#e6edff', border: capturing ? '#ffd24a' : '#56688f',
      action: (function (id) { return function () { MFUI.rebinding = id; }; })(a.id),
    });
  }
  const ry = y0 + perCol * pitch + 8;
  winBtn(g, cols[0], ry, 230, 38, '↺ ' + tr('Réinitialiser'), { center: true, size: 15, color: '#ffb0a0', border: '#8a4a3a', action: () => { Keybinds.reset(); MFUI.rebinding = null; } });
  winBtn(g, cols[1] + colW - 230, ry, 230, 38, tr('Retour'), { center: true, size: 16, color: '#e6edff', action: () => { MFUI.rebinding = null; MFUI.mode = 'options'; } });
  T(g, tr('Les cases de construction [1-8], les stats [H/D/C/T/S/V] et [Échap] restent fixes.'), W / 2, ry + 64, '#7c89a8', 'center', 12, 'normal');
}
/* Codex — hub : 3 entrées (Histoire / Bestiaire / Guide). Extensible (cf. CODEX_ENTRIES). */
function drawCodex(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.44);
  T(g, tr('CODEX'), W / 2, H / 2 - 170, '#ffd54a', 'center', 48);
  T(g, tr('Le savoir des panthéons'), W / 2, H / 2 - 132, '#9fc4ff', 'center', 16, 'normal');
  let y = H / 2 - 96;
  for (const ent of CODEX_ENTRIES) {
    winBtn(g, W / 2 - 230, y, 460, 44, ent.glyph + '   ' + ent.label, {
      center: true, size: 18, color: '#ffe39a', border: '#7a5cff',
      action: (function (id) {
        return function () {
          if (id === 'bestiaire') { openBestiaireOverlay(); return; }
          MFUI.codexPage = id; MFUI.codexScroll = 0; MFUI.mode = 'codextext';
        };
      })(ent.id),
    });
    T(g, ent.desc, W / 2, y + 62, '#9fb3d4', 'center', 13, 'normal');
    y += 84;
  }
  winBtn(g, W / 2 - 150, y + 10, 300, 40, tr('Retour'), { center: true, size: 16, color: '#e6edff', action: () => { MFUI.mode = MFUI.codexFrom || 'menu'; } });
  T(g, '[Échap] ' + tr('retour'), W / 2, y + 74, '#9aa6c4', 'center', 13, 'normal');
}
/* Codex — page de texte défilable (Histoire / Guide). Source : CODEX_HISTOIRE / codexGuide(). */
function drawCodexText(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.52);
  const isGuide = MFUI.codexPage === 'guide';
  const lines = isGuide ? codexGuide() : CODEX_HISTOIRE;
  T(g, isGuide ? tr('GUIDE') : tr('HISTOIRE'), W / 2, 64, '#ffd54a', 'center', 40);
  const top = 96, bottom = H - 120, lh = 30, colW = Math.min(900, W - 160), x0 = W / 2 - colW / 2;
  const totalH = lines.length * lh;
  const maxScroll = Math.max(0, totalH - (bottom - top));
  MFUI.codexScroll = Math.max(0, Math.min(MFUI.codexScroll, maxScroll));
  g.save();
  g.beginPath(); g.rect(x0 - 10, top, colW + 20, bottom - top); g.clip();
  let ty = top - MFUI.codexScroll + 20;   // +20 : baseline alphabetic (le texte descend depuis ty)
  for (const ln of lines) {
    if (ty > top - lh && ty < bottom + lh) {
      if (typeof ln === 'object') T(g, ln.h, x0, ty, '#ffd54a', 'left', 20);
      else if (ln !== '') T(g, ln, x0, ty, '#cdd6ee', 'left', 16, 'normal');
    }
    ty += lh;
  }
  g.restore();
  // indicateur de défilement
  if (maxScroll > 0) {
    const sbH = Math.max(40, (bottom - top) * (bottom - top) / totalH);
    const sbY = top + (bottom - top - sbH) * (MFUI.codexScroll / maxScroll);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x0 + colW + 14, top, 6, bottom - top);
    g.fillStyle = '#7a5cff'; g.fillRect(x0 + colW + 14, sbY, 6, sbH);
  }
  winBtn(g, W / 2 - 150, H - 96, 300, 40, tr('Retour'), { center: true, size: 16, color: '#e6edff', action: () => { MFUI.mode = 'codex'; } });
  T(g, '↑↓ / ' + tr('molette : défiler') + ' · [Échap] ' + tr('retour'), W / 2, H - 36, '#9aa6c4', 'center', 13, 'normal');
}
function drawFactionMenu(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.34);
  T(g, tr('CHOISISSEZ VOTRE FACTION'), W / 2, H / 2 - 150, '#ffd54a', 'center', 40);
  const n = FACTION_MENU_IDS.length, bw = Math.min(270, (W - 80) / n - 18), gap = 18, totalW = n * bw + (n - 1) * gap, x0 = W / 2 - totalW / 2, y = H / 2 - 100, h = 210;
  for (let i = 0; i < n; i++) {
    const fid = FACTION_MENU_IDS[i], F = FACTIONS[fid], x = x0 + i * (bw + gap);
    const locked = factionLocked(fid);
    const hot = MFUI.mx >= x && MFUI.mx <= x + bw && MFUI.my >= y && MFUI.my <= y + h;
    g.fillStyle = (hot && !locked) ? 'rgba(40,56,92,0.96)' : 'rgba(20,28,50,0.92)'; g.fillRect(x, y, bw, h);
    g.strokeStyle = locked ? '#4a5570' : (hot ? '#a9caff' : F.accent); g.lineWidth = 2; g.strokeRect(x + 0.5, y + 0.5, bw - 1, h - 1);
    T(g, F.nom, x + bw / 2, y + 34, locked ? '#7c89a8' : F.accent, 'center', 24);
    // Image du Sanctuaire (remplace le nom du sanctuaire + la liste des lignées)
    const sim = sanctuaryImg(fid), ix = x + 12, iy = y + 46, iw = bw - 24, ih = h - 74;
    g.globalAlpha = locked ? 0.32 : 1;
    if (sim && sim.complete && sim.naturalWidth) {
      const r = Math.min(iw / sim.naturalWidth, ih / sim.naturalHeight), dw = sim.naturalWidth * r, dh = sim.naturalHeight * r;
      g.drawImage(sim, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
    } else {
      T(g, F.sanctuaire, x + bw / 2, y + h / 2, '#9fb3d4', 'center', 14, 'normal');   // repli tant que la vignette n'est pas chargée
    }
    g.globalAlpha = 1;
    T(g, '⚡ ' + F.divine.nom, x + 14, y + h - 12, locked ? '#6b748f' : '#dcd0ff', 'left', 12, 'normal');
    if (locked) {   // voile + cadenas : faction en cours de développement
      T(g, '🔒', x + bw / 2, y + h / 2 - 24, '#e6edff', 'center', 40);
      T(g, tr('VERROUILLÉE'), x + bw / 2, y + h / 2 + 22, '#ffd54a', 'center', 16);
      T(g, tr('En développement'), x + bw / 2, y + h / 2 + 44, '#9fb3d4', 'center', 13, 'normal');
    }
    MFUI.buttons.push({ x: x, y: y, w: bw, h: h, action: locked
      ? () => { toast(tr('Faction en développement — bientôt jouable')); Sound.error(); }
      : () => startGame(fid) });
  }
  // Sélecteur de difficulté (docs/06) — le clic sur une faction lance la partie avec ce niveau d'IA
  T(g, tr('DIFFICULTÉ'), W / 2, H / 2 + 132, '#ffd54a', 'center', 18);
  const dn = AI_LEVEL_IDS.length, dbw = 220, dgap = 14, dtot = dn * dbw + (dn - 1) * dgap, dx0 = W / 2 - dtot / 2, dby = H / 2 + 146, dbh = 34;
  for (let i = 0; i < dn; i++) {
    const lid = AI_LEVEL_IDS[i], def = AI_LEVELS[lid], bx = dx0 + i * (dbw + dgap), on = MFUI.difficulty === lid;
    winBtn(g, bx, dby, dbw, dbh, (on ? '◆ ' : '') + def.nom, {
      center: true, size: 16, color: on ? '#ffe08a' : '#cdd6ee', border: on ? '#ffd54a' : '#56688f',
      action: () => { MFUI.difficulty = lid; },
    });
  }
  T(g, aiLevelDef(MFUI.difficulty).desc, W / 2, H / 2 + 200, '#9fb3d4', 'center', 14, 'normal');
  T(g, '[Échap] ' + tr('retour'), W / 2, H / 2 + 226, '#9aa6c4', 'center', 13, 'normal');
}
// Écran de choix des factions du Bac à sable : J1 (gauche) et J2 (droite) choisis séparément.
function drawSandboxMenu(g, W, H) {
  MFUI.buttons.length = 0;
  drawMenuBg(g, W, H, 0.34);
  T(g, tr('BAC À SABLE'), W / 2, H / 2 - 196, '#ffd54a', 'center', 40);
  T(g, tr('Or illimité') + ' · ' + tr('aucune IA') + ' · ' + tr('contrôlez les deux camps [Tab]'), W / 2, H / 2 - 162, '#9fc4ff', 'center', 15, 'normal');
  const n = FACTION_MENU_IDS.length, bw = Math.min(220, (W - 80) / n - 16), gap = 16, totalW = n * bw + (n - 1) * gap, x0 = W / 2 - totalW / 2, h = 118;
  // rangées : J1 puis J2 (sélecteur de faction par camp)
  const rows = [
    { label: tr('Joueur 1'), key: 'sandboxLeft', y: H / 2 - 134 },
    { label: tr('Joueur 2'), key: 'sandboxRight', y: H / 2 - 134 + h + 44 },
  ];
  for (const row of rows) {
    T(g, row.label, x0, row.y - 8, '#cdd6ee', 'left', 18);
    for (let i = 0; i < n; i++) {
      const fid = FACTION_MENU_IDS[i], F = FACTIONS[fid], x = x0 + i * (bw + gap), y = row.y;
      const locked = factionLocked(fid), sel = MFUI[row.key] === fid;
      const hot = MFUI.mx >= x && MFUI.mx <= x + bw && MFUI.my >= y && MFUI.my <= y + h;
      g.fillStyle = sel ? 'rgba(96,72,18,0.92)' : (hot && !locked) ? 'rgba(40,56,92,0.96)' : 'rgba(20,28,50,0.92)'; g.fillRect(x, y, bw, h);
      g.strokeStyle = locked ? '#4a5570' : sel ? '#ffd24a' : (hot ? '#a9caff' : F.accent); g.lineWidth = sel ? 2.5 : 2; g.strokeRect(x + 0.5, y + 0.5, bw - 1, h - 1); g.lineWidth = 1.5;
      T(g, F.nom, x + bw / 2, y + 24, locked ? '#7c89a8' : F.accent, 'center', 18);
      const sim = sanctuaryImg(fid), ix = x + 10, iy = y + 32, iw = bw - 20, ih = h - 44;
      g.globalAlpha = locked ? 0.32 : 1;
      if (sim && sim.complete && sim.naturalWidth) {
        const r = Math.min(iw / sim.naturalWidth, ih / sim.naturalHeight), dw = sim.naturalWidth * r, dh = sim.naturalHeight * r;
        g.drawImage(sim, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
      } else T(g, F.sanctuaire, x + bw / 2, y + h / 2 + 8, '#9fb3d4', 'center', 13, 'normal');
      g.globalAlpha = 1;
      if (locked) { T(g, '🔒', x + bw / 2, y + h / 2 + 2, '#e6edff', 'center', 30); T(g, tr('VERROUILLÉE'), x + bw / 2, y + h - 8, '#ffd54a', 'center', 12); }
      MFUI.buttons.push({ x: x, y: y, w: bw, h: h, action: locked
        ? () => { toast(tr('Faction en développement — bientôt jouable')); Sound.error(); }
        : (function (k, id) { return function () { MFUI[k] = id; }; })(row.key, fid) });
    }
  }
  const ly = rows[1].y + h + 22;
  winBtn(g, W / 2 - 170, ly, 340, 42, '▶  ' + tr('Lancer la partie'), {
    center: true, size: 18, color: '#ffe39a', border: '#7a5cff',
    action: () => startSandbox(MFUI.sandboxLeft, MFUI.sandboxRight),
  });
  T(g, '[Échap] ' + tr('retour'), W / 2, ly + 66, '#9aa6c4', 'center', 13, 'normal');
}
function drawPause(g, W, H) {
  MFUI.buttons.length = 0;
  g.fillStyle = 'rgba(8,10,22,0.66)'; g.fillRect(0, 0, W, H);
  T(g, tr('PAUSE'), W / 2, H / 2 - 90, '#ffffff', 'center', 48);
  const opts = [
    [tr('Reprendre'), () => { MFUI.mode = 'play'; }],
    ['⚙ ' + tr('Options'), () => { MFUI.optionsFrom = 'pause'; MFUI.mode = 'options'; }],
    [tr('Recommencer'), () => world.sandbox ? startSandbox(world.players.left.faction, world.players.right.faction) : startGame(world.players.left.faction, world.players.right.aiLevel)],
    [tr('Menu principal'), () => { MFUI.mode = 'menu'; }],
  ];
  for (let i = 0; i < opts.length; i++) { const w = 300, x = W / 2 - w / 2, y = H / 2 - 66 + i * 52; winBtn(g, x, y, w, 40, opts[i][0], { center: true, size: 16, color: '#e6edff', action: opts[i][1] }); }
  // Sélecteur de thème musical de la faction jouée (si plusieurs variantes existent).
  const fac = player() && player().faction;
  if (fac && Sound.factionThemeCount(fac) > 1) {
    const ty = H / 2 - 66 + opts.length * 52 + 8;
    T(g, tr('Thème musical'), W / 2, ty, '#9aa6c4', 'center', 13, 'normal');
    winBtn(g, W / 2 - 150, ty + 18, 300, 36, '♪  ' + Sound.factionThemeLabel(fac), { center: true, size: 15, color: '#c9b6ff', border: '#7a5cff', action: () => { const l = Sound.cycleFactionTheme(fac); if (l) toast(tr('Thème') + ' : ' + l); } });
  }
  T(g, '[Échap] ' + tr('reprendre'), W / 2, H / 2 + 200, '#9aa6c4', 'center', 13, 'normal');
}
function drawOver(g, W, H) {
  MFUI.buttons.length = 0;
  g.fillStyle = 'rgba(8,10,22,0.62)'; g.fillRect(0, 0, W, H);
  const win = world.winner === player().side;
  T(g, win ? tr('VICTOIRE !') : tr('DÉFAITE'), W / 2, H / 2 - 70, win ? '#7dff9b' : '#ff6a5a', 'center', 56);
  T(g, win ? tr('Le Sanctuaire ennemi est tombé.') : tr('Votre Sanctuaire est tombé.'), W / 2, H / 2 - 28, '#cdd6ee', 'center', 16, 'normal');
  winBtn(g, W / 2 - 150, H / 2 + 4, 300, 40, tr('Rejouer'), { center: true, size: 16, color: '#e6edff', action: () => world.sandbox ? startSandbox(world.players.left.faction, world.players.right.faction) : startGame(world.players.left.faction, world.players.right.aiLevel) });
  winBtn(g, W / 2 - 150, H / 2 + 56, 300, 40, tr('Menu principal'), { center: true, size: 16, color: '#e6edff', action: () => { MFUI.mode = 'menu'; } });
}

/* --- Placement : positionne le bâtiment fantôme sous le curseur --- */
function updatePlacement3D() {
  if (MFUI.mode === 'play' && MFUI.placing) {
    setGhost(MFUI.placing);
    trackAim();   // la caméra peut défiler pendant l'orientation
    const g = MFUI.aim || pickGround(MFUI.nx, MFUI.ny);
    if (g) {
      const valid = canPlaceBuilding(world, player(), MFUI.placing, g.x, g.y, MFUI.facing).ok && !buildBlocked(world, player(), MFUI.placing);
      showGhost(g.x, g.y, valid, player().side, MFUI.facing);
    } else hideGhost();
  } else hideGhost();
  // curseur : flèche de défilement (prioritaire ; horizontale puis verticale) > viseur de placement masqué > crosshair
  if (MFUI.mode === 'play' && panDir !== 0) hud.style.cursor = CURSOR_PAN[panDir];
  else if (MFUI.mode === 'play' && panDirV !== 0) hud.style.cursor = CURSOR_PAN_V[panDirV];
  else if (MFUI.mode === 'play' && MFUI.placing) hud.style.cursor = 'none';
  else hud.style.cursor = 'crosshair';
}

/* --- Déplacement de la caméra : la souris bute contre un bord de l'écran (façon RTS) --- */
/* Bords gauche/droit → pan HORIZONTAL (le long du couloir) ; bords haut/bas → pan VERTICAL (profondeur, vers
 * les zones de construction qui flanquent le couloir). Chaque axe est indépendant : il ne défile que si son
 * étendue n'est pas déjà entièrement visible (canPan / canPanV) — typiquement le vertical n'agit que zoomé. */
const EDGE_SCROLL_PX = 46;     // largeur de la bande de bord déclenchant le défilement
let panDir = 0;                // défilement horizontal en cours : -1 gauche, 0 aucun, 1 droite
let panDirV = 0;               // défilement vertical en cours : -1 haut (vers le fond), 0 aucun, 1 bas
function edgeScroll(dt) {
  panDir = 0; panDirV = 0;
  if (orbiting) return;        // pas de défilement par les bords pendant l'orbite (ALT + glisser)
  const W = window.innerWidth, H = window.innerHeight;
  if (canPan()) { if (MFUI.mx <= EDGE_SCROLL_PX) panDir = -1; else if (MFUI.mx >= W - EDGE_SCROLL_PX) panDir = 1; }
  if (canPanV()) { if (MFUI.my <= EDGE_SCROLL_PX) panDirV = -1; else if (MFUI.my >= H - EDGE_SCROLL_PX) panDirV = 1; }
  // vitesses ∝ étendue visible de chaque axe → ressenti cohérent quel que soit le zoom
  if (panDir || panDirV) panCamera(panDir * zoom * 0.9 * dt, panDirV * visibleWorldD() * 0.9 * dt);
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

/* Tsunami (Colère de Poséidon) : empreinte d'eau au sol, projetée sur l'overlay HUD */
function drawWaves3D(g) {
  if (!world.waves) return;
  const T = CFG.tsunami, y0 = 96, y1 = 264;
  for (const wv of world.waves) {
    const thick = T.thickness;
    const a = project(wv.x - thick, y0, 0), b = project(wv.x + thick, y0, 0), c = project(wv.x + thick, y1, 0), d = project(wv.x - thick, y1, 0);
    if (!(a.vis || b.vis || c.vis || d.vis)) continue;
    g.fillStyle = 'rgba(58,140,225,0.42)';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
    const f0 = project(wv.x + wv.dir * thick, y0, 0), f1 = project(wv.x + wv.dir * thick, y1, 0);   // crête d'écume (bord avant)
    g.strokeStyle = 'rgba(225,242,255,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(f0.x, f0.y); g.lineTo(f1.x, f1.y); g.stroke();
  }
}

/* --- Pouvoirs à bascule de Khemet (FX overlay client : lit p.toggles + raCenter/raRange/osirisActive de sim.js) --- */
function raBurnActive3D(side) {
  const p = world.players && world.players[side]; if (!p || !p.toggles) return false;
  const powers = FACTIONS[p.faction].powers;
  for (let i = 0; i < powers.length; i++) if (powers[i].behavior === 'ra_burn' && p.toggles[i]) return true;
  return false;
}
// Cercle de portée projeté au sol (polygone), opacité selon manuel/auto.
function strokeRaRange(g, c, rng, alpha, fill) {
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,210,74,0.95)'; g.globalAlpha = alpha; g.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = project(c.x + Math.cos(a) * rng, c.y + Math.sin(a) * rng * AOE_YSCALE, 0); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); }
  g.closePath(); if (fill) { g.fillStyle = '#ffd24a'; g.globalAlpha = alpha * 0.18; g.fill(); g.globalAlpha = alpha; } g.stroke(); g.globalAlpha = 1;
}
// Soleil de Rê au pyramidion (3D) : cœur doré-blanc chaud + couronne de rayons en rotation lente,
// PRÉSENT tant que le pouvoir est actif. `boost` (0→1, la charge) l'intensifie. Dessiné au point apex
// projeté (sx, sy) — identique à l'origine du faisceau pour suivre toute correction de calibrage.
function drawRaSun3D(g, sx, sy, boost) {
  const b = boost || 0;
  const breathe = 0.5 + 0.5 * Math.sin(gt * 1.7);                         // pulsation douce (non clignotante)
  const rot = gt * 0.5;                                                   // rotation lente de la couronne
  const core = 7 + 3 * breathe + 9 * b;                                   // rayon du cœur (échelle écran 3D)
  g.save();
  g.translate(sx, sy);
  const prevOp = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';  // additif → lumière chaude
  // halo diffus
  const hr = core * 3.2;
  let grd = g.createRadialGradient(0, 0, 0, 0, 0, hr);
  grd.addColorStop(0, 'rgba(255,248,210,0.5)');
  grd.addColorStop(0.4, 'rgba(255,210,90,0.26)');
  grd.addColorStop(1, 'rgba(255,180,60,0)');
  g.globalAlpha = 0.55 + 0.25 * breathe + 0.2 * b; g.fillStyle = grd;
  g.beginPath(); g.arc(0, 0, hr, 0, 6.2832); g.fill();
  // couronne de rayons en rotation lente (deux jeux contra-rotatifs)
  g.strokeStyle = 'rgba(255,224,130,0.9)'; g.lineCap = 'round';
  const nRays = 9, rOut = core * (2.1 + 0.4 * breathe + 0.6 * b);
  for (let pass = 0; pass < 2; pass++) {
    g.lineWidth = pass === 0 ? 2.5 : 1.5;
    g.globalAlpha = (pass === 0 ? 0.6 : 0.3) * (0.7 + 0.3 * breathe) * (0.8 + 0.4 * b);
    for (let i = 0; i < nRays; i++) {
      const a = rot * (pass === 0 ? 1 : -0.6) + (i + pass * 0.5) * (6.2832 / nRays);
      const ca = Math.cos(a), sa = Math.sin(a), rin = core * 1.25, ro = rOut + (pass ? core * 0.9 : 0);
      g.beginPath(); g.moveTo(ca * rin, sa * rin); g.lineTo(ca * ro, sa * ro); g.stroke();
    }
  }
  g.lineCap = 'butt';
  // cœur lumineux doré-blanc
  grd = g.createRadialGradient(0, 0, 0, 0, 0, core);
  grd.addColorStop(0, 'rgba(255,255,250,1)');
  grd.addColorStop(0.55, 'rgba(255,240,170,0.95)');
  grd.addColorStop(1, 'rgba(255,200,80,0.2)');
  g.globalAlpha = 0.85 + 0.15 * breathe; g.fillStyle = grd;
  g.beginPath(); g.arc(0, 0, core, 0, 6.2832); g.fill();
  g.globalCompositeOperation = prevOp; g.globalAlpha = 1;
  g.restore();
}
function drawKhemetToggles3D(g) {
  if (!world.players) return;
  const y0 = 96, y1 = 264;
  for (const side of ['left', 'right']) {
    // Rayon solaire de Rê : cycle CHARGE (montée d'énergie à l'apex) → FLUX (faisceau soutenu + impact AoE),
    // piloté par l'état de la sim (raPhase) via raCharging/raFiring/raChargeFrac/raTargetPoint. Cercle de portée toujours visible.
    if (raBurnActive3D(side)) {
      const p = world.players[side], c = raCenter(side), rng = raRange(p), pulse = 0.5 + 0.5 * Math.sin(gt * 2.6);
      const manual = p.raManual && raManualUnlocked(p);
      // cercle de portée : discret en auto, bien visible en manuel (limite de visée). TOUJOURS dessiné (pouvoir armé).
      strokeRaRange(g, c, rng, manual ? 0.5 + 0.25 * pulse : 0.16 + 0.08 * pulse, manual);
      // origine du faisceau = pyramidion (capstone) mesuré sur le GLB ; cf. SANCTUARY_MODELS.khemet.apex.
      // sommet centré (dx=dy=0) → identique gauche/droite ; h=5.4 = hauteur rendue de la pointe (bbox).
      const ax = (SANCTUARY_MODELS.khemet && SANCTUARY_MODELS.khemet.apex) || { dx: 0, dy: 0, h: 5.4 };
      const apex = project(c.x + ax.dx, c.y + ax.dy, ax.h);              // sommet mesuré du pyramidion
      // Soleil permanent au pyramidion (toggle actif) : la charge le fait gonfler ; même apex que le faisceau.
      if (apex.vis) drawRaSun3D(g, apex.x, apex.y, raCharging(p) ? raChargeFrac(p) : 0);
      const tgt = raTargetPoint(world, p);
      if (tgt) {
        if (raCharging(p)) {
          // PHASE CHARGE : télégraphe (le soleil à l'apex, déjà dessiné, gonfle via le boost de charge).
          const f = raChargeFrac(p), imp = project(tgt.x, tgt.y, 0);
          if (apex.vis) {
            // anneau convergent (rayon décroissant avec la charge)
            g.strokeStyle = 'rgba(255,210,74,0.9)'; g.lineWidth = 2; g.globalAlpha = 0.5 * f;
            const ring = 36 * (1 - f) + 6; g.beginPath(); g.arc(apex.x, apex.y, ring, 0, 6.2832); g.stroke();
            // pré-lueur pointillée vers la cible (intensité croissante)
            g.globalAlpha = 0.1 + 0.35 * f; g.strokeStyle = 'rgba(255,200,80,0.8)'; g.lineWidth = 2;
            g.setLineDash([4, 8]); g.beginPath(); g.moveTo(apex.x, apex.y); g.lineTo(imp.x, imp.y); g.stroke(); g.setLineDash([]);
            g.globalAlpha = 1;
          }
        } else if (raFiring(p)) {
          // PHASE FLUX : faisceau soutenu + halo d'impact AoE continu (léger scintillement).
          const R = CFG.raProtection.aoeRadius, flick = 0.9 + 0.1 * pulse;
          // halo AoE au sol au point d'impact (polygone projeté, aplati par AOE_YSCALE)
          g.beginPath();
          for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, q = project(tgt.x + Math.cos(a) * R, tgt.y + Math.sin(a) * R * AOE_YSCALE, 0); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); }
          g.closePath();
          g.fillStyle = '#ffd24a'; g.globalAlpha = 0.18 + 0.1 * pulse; g.fill();
          g.strokeStyle = 'rgba(255,236,150,0.95)'; g.lineWidth = 2; g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1;
          const imp = project(tgt.x, tgt.y, 0);
          if (apex.vis || imp.vis) {
            g.lineCap = 'round';
            g.globalAlpha = 0.42 * flick; g.strokeStyle = 'rgba(255,200,80,0.9)'; g.lineWidth = 9;
            g.beginPath(); g.moveTo(apex.x, apex.y); g.lineTo(imp.x, imp.y); g.stroke();
            g.globalAlpha = 0.95 * flick; g.strokeStyle = 'rgba(255,248,210,0.95)'; g.lineWidth = 3;
            g.beginPath(); g.moveTo(apex.x, apex.y); g.lineTo(imp.x, imp.y); g.stroke();
            g.lineCap = 'butt'; g.globalAlpha = 1;
          }
        }
      }
    }
    // Aura d'Osiris : halo doré pulsé sur chaque bâtiment ami + le Sanctuaire.
    if (typeof osirisActive === 'function' && osirisActive(world, side)) {
      const pulse = 0.5 + 0.5 * Math.sin(gt * 3);
      const drawWard = function (ex, ey, hh, rad) {
        const base = project(ex, ey, hh); if (!base.vis) return;
        const e2 = project(ex + rad, ey, hh), r = Math.max(10, Math.abs(e2.x - base.x));
        g.globalAlpha = 0.18 + 0.12 * pulse; g.fillStyle = '#ffd24a';
        g.beginPath(); g.ellipse(base.x, base.y, r, r * 0.5, 0, 0, 6.2832); g.fill();
        g.globalAlpha = 0.5 + 0.2 * pulse; g.strokeStyle = 'rgba(255,236,150,0.9)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(base.x, base.y, r, r * 0.5, 0, 0, 6.2832); g.stroke(); g.globalAlpha = 1;
      };
      const s = world.players[side].sanctuaire; drawWard(s.x, s.y, 5, 22);
      for (const b of world.buildings) if (!b.dead && b.side === side && (b.type === 'recruit' || b.type === 'tower')) drawWard(b.x, b.y, b.type === 'tower' ? 4 * towerScale(b.rankNum) : 3, 14);
    }
  }
  // Réticule de visée manuelle de Rê (côté joueur ; borné au cercle de portée, suit p.raAim déjà clampé).
  const me = player();
  if (raManualActive(me) && me.raAim) {
    const q = project(me.raAim.x, me.raAim.y, 0);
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
function frame(now) {
  let dt = (now - last) / 1000; last = now; if (dt > 0.05) dt = 0.05; gt += dt;
  Sound.musicFor(MFUI.mode, player().faction);   // musique pilotée par l'état du jeu
  // Bruits de combat : panoramique/atténuation selon le centre de la vue (x sim) et la demi-largeur visible.
  if (Sound.listen && typeof MAP !== 'undefined' && typeof panX !== 'undefined' && typeof _visW !== 'undefined') Sound.listen(MAP.cx + panX / MAP.sx, _visW / MAP.sx / 2);
  // Éditeur d'équilibrage (Tweakpane) : visible UNIQUEMENT en partie de Bac à sable (idempotent).
  if (window.MFDebugStats) MFDebugStats.setEnabled(MFSettings.get('debugMode') && world.sandbox && (MFUI.mode === 'play' || MFUI.mode === 'pause'));
  const sp = (MFUI.mode === 'play') ? (MFSettings.get('gameSpeed') || 1) : 1;
  const sdt = dt * sp;   // tempo de la simulation (et des animations) à la vitesse choisie
  if (MFUI.mode === 'play') {
    updateWorld(world, sdt);
    for (const s of ['left', 'right']) { const ap = world.players[s]; if (ap.isAI) updateAI(ap, world, sdt); }
    edgeScroll(dt);
    updateRaAim(sdt);   // mode manuel de Rê : la cible rattrape le curseur avec inertie (raAimRate)
    if (world.state === 'over') { MFUI.mode = 'over'; (world.winner === player().side ? Sound.win : Sound.lose)(); }
  }
  // Boucle SOUTENUE du rayon de Rê pilotée par l'état (joueur humain) : suit raFiring tant qu'on est en jeu,
  // coupée (fondu) hors 'play' (pause/menu/fin) — l'API est idempotente.
  Sound.raBeam(MFUI.mode === 'play' && raFiring(player()), MFUI.mode !== 'play');   // 2e arg : hors jeu (pause/menu/fin) → coupe sans le son d'extinction
  if (MFUI.mode !== 'pause') updateFX(dt);
  if (MFUI.toastT > 0) MFUI.toastT -= dt;
  pruneSelection(MFUI);
  syncAbilityZoom(dt);   // Trait d'Atalante : dézoom pleine carte (transition douce) pendant sa visée, restauré à la sortie (docs/14 §9.2)
  syncAbilityAim();      // Trait d'Atalante : arc BANDÉ figé sur le tireur source pendant la visée (flag client, purement visuel)

  syncScene(world, gt, sdt);
  updatePlacement3D();
  renderScene();

  const Wpx = window.innerWidth, Hpx = window.innerHeight;
  hctx.clearRect(0, 0, Wpx, Hpx);
  // Les FX/overlays « monde » utilisent project() (px plein écran) → JAMAIS scalés.
  if (MFUI.mode === 'play' || MFUI.mode === 'over') { drawKhemetToggles3D(hctx); drawWaves3D(hctx); drawFXOverlay(hctx); drawEntityBars(hctx, dt); drawStatusMarkers(hctx); drawSquareBadges3D(hctx); drawRecruitProgress(hctx); drawPausedBadges(hctx); drawMusterMarkers(hctx); }
  // HUD/menus agrandis sur petit écran tactile : dessinés dans un espace logique réduit, mis à l'échelle.
  const us = hudScale();
  hctx.save(); if (us !== 1) hctx.scale(us, us);
  const W = Wpx / us, H = Hpx / us;   // dimensions logiques (= px sur desktop, us=1)
  const menuMode = (MFUI.mode === 'menu' || MFUI.mode === 'faction' || MFUI.mode === 'sandbox' || MFUI.mode === 'options' || MFUI.mode === 'keybinds' || MFUI.mode === 'codex' || MFUI.mode === 'codextext');
  if (menuMode && !menuBgLoaded) {
    drawLoading(hctx, W, H);   // on attend le fond du menu → tout apparaît ensuite simultanément
  } else {
    if (MFUI.mode === 'play' || MFUI.mode === 'over') drawHUD(hctx, W, H);
    if (MFUI.mode === 'menu') drawMainMenu(hctx, W, H);
    if (MFUI.mode === 'faction') drawFactionMenu(hctx, W, H);
    if (MFUI.mode === 'sandbox') drawSandboxMenu(hctx, W, H);
    if (MFUI.mode === 'options') drawOptions(hctx, W, H);
    if (MFUI.mode === 'keybinds') drawKeybinds(hctx, W, H);
    if (MFUI.mode === 'codex') drawCodex(hctx, W, H);
    if (MFUI.mode === 'codextext') drawCodexText(hctx, W, H);
    if (MFUI.mode === 'pause') drawPause(hctx, W, H);
    if (MFUI.mode === 'over') drawOver(hctx, W, H);
    // Tooltip (au-dessus de tout) avec délai d'apparition anti-scintillement.
    const id = MFUI.hover ? (MFUI.hover.x + ',' + MFUI.hover.y) : null;
    if (id !== MFUI.hoverPrev) { MFUI.hoverPrev = id; MFUI.hoverT = 0; } else if (id != null) MFUI.hoverT += dt;
    // tactile : un appui maintenu (MFUI.touchHold) court-circuite le délai de survol ; sinon délai anti-scintillement.
    if (MFUI.hover && MFUI.hover.tooltip && (MFUI.touchHold || MFUI.hoverT >= TOOLTIP_DELAY)) drawTooltip3D(hctx, MFUI.hover.tooltip, MFUI.mx, MFUI.my, W, H);
  }
  hctx.restore();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Best-effort : tente de démarrer l'audio ~0,5 s après le chargement. Si le navigateur exige un
// geste (autoplay bloqué), reste suspendu sans bruit et la musique démarrera au 1er clic/touche.
setTimeout(function () { Sound.resume(); }, 500);
