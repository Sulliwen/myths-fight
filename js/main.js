/* =====================================================================
 * Myths Fight — main.js
 * Boucle de jeu, entrées, HUD, écrans. Joueur (gauche) vs IA (droite).
 * ===================================================================== */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const buf = document.createElement('canvas'); buf.width = VIEW.w; buf.height = VIEW.h;
const bctx = buf.getContext('2d');
const menuBg = new Image();   // fond des écrans de menu
let menuBgLoaded = false;
menuBg.onload = menuBg.onerror = function () { menuBgLoaded = true; };   // onerror : on n'attend pas indéfiniment
menuBg.src = 'assets/ui/menu-bg.png';

let world = makeWorld(1);
// Handle global sur le `world` courant (réassigné à chaque partie) — lu par le panneau debug d'équilibrage
// (js/debug-stats.js) pour ré-appliquer les stats éditées aux unités vivantes.
window.MF_getWorld = function () { return world; };
let view = { scale: 1, ox: 0, oy: 0 };
let last = performance.now(), gt = 0;

const MFUI = {
  mode: 'menu',          // 'menu' | 'faction' | 'sandbox' | 'options' | 'keybinds' | 'codex' | 'codextext' | 'play' | 'pause' | 'over'
  optionsFrom: 'menu',   // écran d'où le menu Options a été ouvert (retour)
  difficulty: 'debutant',// niveau d'IA choisi par défaut (docs/06) : 'debutant' | 'mortelle' | 'mythique'
  rebinding: null,       // id de l'action en cours de réassignation (menu Raccourcis)
  codexFrom: 'menu',     // écran d'où le Codex a été ouvert (retour)
  codexPage: 'histoire', // page de texte du Codex en cours ('histoire' | 'guide')
  codexScroll: 0,        // défilement vertical (px) de la page de texte du Codex
  langOpen: false,       // menu déroulant de langue (widget bas-droite du menu principal) déployé ?
  buttons: [],
  selected: null,        // entité principale de la sélection (fiche d'inspection)
  group: null,           // sélection multiple (docs/01) : entités sélectionnées ensemble, ou null (cf. selectionOf)
  lastTap: null,         // dernier contact sur une entité (détection du double clic)
  divineMode: null,
  abilityMode: null,     // visée d'une capacité de créature : { unit, abilityId } (docs/14 §7), null sinon
  placing: null, aim: null, facing: null,         // type de bâtiment en cours de placement
  buildMenu: false,      // grille de construction déployée ?
  toastMsg: '', toastT: 0,
  hover: null, hoverPrev: null, hoverT: 0,   // bouton survolé (tooltip) + temporisation d'apparition
  touchHold: false,    // tactile : appui maintenu en cours → affiche le tooltip sans délai (cf. touchstart)
  mx: 240, my: 135,    // curseur en coords backbuffer (HUD)
  wx: 240, wy: 135,    // curseur en coords monde (sim)
  touch: (typeof MFEnv !== 'undefined' && MFEnv.touch),   // appareil tactile (bouton Retour à l'écran + routage doigt)
  controlledSide: 'left',    // camp contrôlé : 'left' hors Bac à sable ; bascule J1/J2 (Tab) en sandbox
  sandboxLeft: 'olympe',     // faction du Joueur 1 (gauche) en Bac à sable
  sandboxRight: 'khemet',    // faction du Joueur 2 (droite) en Bac à sable (faction jouable par défaut)
};

function toast(msg) { MFUI.toastMsg = msg; MFUI.toastT = 1.6; }
const player = () => world.players[MFUI.controlledSide];

function shorten(s, n) { return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
// `opts.sandbox` → mode Bac à sable (or illimité, deux camps humains) ; `opts.rightFaction` fige la
// faction adverse (sinon aléatoire ≠ joueur).
function newGame(faction, level, opts) {
  opts = opts || {};
  faction = FACTIONS[faction] ? faction : 'olympe';
  level = AI_LEVELS[level] ? level : MFUI.difficulty;
  let ai;
  if (opts.rightFaction && FACTIONS[opts.rightFaction]) ai = opts.rightFaction;
  else { ai = FACTION_IDS[(Math.random() * FACTION_IDS.length) | 0]; if (ai === faction) ai = FACTION_IDS[(FACTION_IDS.indexOf(faction) + 1) % FACTION_IDS.length]; }
  world = makeWorld((Math.random() * 1e9) | 0, faction, ai, level, opts.sandbox ? { sandbox: true } : undefined);
  MFUI.selected = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.placing = null; MFUI.buildMenu = false; MFUI.toastT = 0;
  MFView2D.reset(player().side);   // cadre la caméra 2D sur le camp du joueur (pan ; sans effet sur desktop)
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
  MFView2D.reset(MFUI.controlledSide);
  MFUI.selected = null; MFUI.placing = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.buildMenu = false;
  toast(tr('Vous contrôlez ') + (MFUI.controlledSide === 'left' ? tr('Joueur 1') : tr('Joueur 2')));
}

/* --- Adaptation à la fenêtre — backbuffer ADAPTATIF au ratio (pas de letterbox en portrait) + caméra 2D
 * (zoom/pan en mobile). Le backbuffer (`buf`) suit VIEW.w/h recalculés par MFView2D. Sur desktop 16:9
 * c'est 480×270 → comportement historique. Voir docs/07 « Échelle & cadrage mobile ». --- */
function resize() {
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  if (typeof MFEnv !== 'undefined') { MFEnv.refresh(); MFUI.touch = MFEnv.touch; }   // (orientation/redim → tactile/compact)
  MFView2D.refresh(canvas.width, canvas.height);                                      // recalcule VIEW + zoom/pan 2D
  if (buf.width !== VIEW.w || buf.height !== VIEW.h) { buf.width = VIEW.w; buf.height = VIEW.h; }
  // Le backbuffer colle au ratio écran → un scale qui REMPLIT l'écran sans bandes noires (letterbox).
  // On garde une scale ENTIÈRE quand elle tombe (presque) juste (pixel-art net, cas desktop 16:9 = ×3/×2),
  // sinon une scale fractionnaire (léger lissage toléré) pour éliminer toute bande sur ratio non 16:9.
  const raw = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  const snapped = Math.round(raw);
  view.scale = (snapped >= 1 && Math.abs(raw - snapped) < 0.02) ? snapped : raw;
  view.ox = Math.floor((canvas.width - VIEW.w * view.scale) / 2);
  view.oy = Math.floor((canvas.height - VIEW.h * view.scale) / 2);
}
window.addEventListener('resize', resize); resize();

/* --- Conversion coords écran → coords backbuffer --- */
function toBuf(e) {
  const r = canvas.getBoundingClientRect();
  const cx = (e.clientX - r.left), cy = (e.clientY - r.top);
  return {
    x: clamp((cx - view.ox) / view.scale, 0, VIEW.w),
    y: clamp((cy - view.oy) / view.scale, 0, VIEW.h),
  };
}

/* --- Entrées --- */
function startPlacing(type) {
  const blocked = buildBlocked(world, player(), type);
  if (blocked) { toast(tr(blocked.why)); Sound.error(); return; }
  // on ne ferme PAS le menu de construction : masqué pendant le placement (buildMenu && !placing),
  // il réapparaît si on annule le placement (Échap), et reste fermé si la grille n'était pas ouverte.
  MFUI.placing = type; MFUI.aim = null; MFUI.facing = null; MFUI.divineMode = null; MFUI.abilityMode = null; MFUI.selected = null;
}
function cancelPlacing() { MFUI.placing = null; MFUI.aim = null; }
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
function trackAim() { aimAt(MFUI, MFUI.wx, MFUI.wy); }

/* Fait monter d'un rang les bâtiments sélectionnés (un ou plusieurs), dans la limite des quotas et de l'or. */
function evolveSelection() {
  const r = evolveBuildings(world, player(), selectedBuildings(MFUI));
  if (r.ok) Sound.evolve(); else { toast(tr(r.why)); Sound.error(); }
}

/* Cap activable « armée » (mode visée) résolue depuis MFUI.abilityMode, ou null si invalide (garde-fou unité morte). */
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
function entityAt(mx, my) {   // unité, bâtiment ou sanctuaire (tous camps)
  let best = null, bd = 11;
  for (const u of world.units) { if (u.dead) continue; const d = Math.hypot(u.x - mx, (u.y - 8) - my); if (d < bd) { bd = d; best = u; } }
  if (best) return best;
  for (const b of world.buildings) { if (b.dead) continue; if (mx >= b.x - 11 && mx <= b.x + 11 && my >= b.y - 30 && my <= b.y + 4) return b; }
  for (const side of ['left', 'right']) { const s = world.players[side].sanctuaire; if (mx >= s.x - 22 && mx <= s.x + 22 && my >= s.y - 40 && my <= s.y + 16) return s; }
  return null;
}
function hitButtons(mx, my) {
  for (let i = MFUI.buttons.length - 1; i >= 0; i--) {
    const b = MFUI.buttons[i];
    if (!b.disabled && b.action && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.action(); return true; }
  }
  return false;
}
// Test PUR (sans exécuter l'action) : un bouton HUD actionnable est-il sous (mx,my) ? Sert à décider
// d'armer le marquee sans déclencher le bouton — l'exécution reste à hitButtons (UNE seule fois).
function buttonAt(mx, my) {
  for (let i = MFUI.buttons.length - 1; i >= 0; i--) {
    const b = MFUI.buttons[i];
    if (!b.disabled && b.action && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return true;
  }
  return false;
}

// MFUI.mx/my : curseur en coords backbuffer (HUD). MFUI.wx/wy : curseur en coords monde (sim), après
// décompression horizontale (facteur WORLD_SX) ET déplacement de la caméra 2D (panX, mobile/portrait).
function setCursor(m) { MFUI.mx = m.x; MFUI.my = m.y; MFUI.wx = MFView2D.panX + m.x / WORLD_SX; MFUI.wy = m.y; }
// Action « Retour / Annuler » unifiée (Échap clavier, clic droit, bouton tactile). True si elle a
// consommé un état de jeu (placement/visée/sélection/build), sinon bascule d'écran.
function backOrCancel() {
  if (typeof Marquee2D !== 'undefined' && Marquee2D.pending) { cancelMarquee2D(); return true; }   // marquee en cours → annule le rectangle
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

// Clic primaire (tap au doigt OU clic gauche) ; MFUI.mx/my/wx/wy doivent déjà être posés au point de contact.
function doubleTapNow2D() { return isDoubleTap(MFUI, MFUI.mx, MFUI.my, DOUBLE_TAP_TOL_2D, performance.now()); }
// `dbl` : ce contact est le second d'un double clic sur une entité → il ne doit PAS cliquer la fiche que le premier vient d'ouvrir.
function handlePrimaryTap2D(dbl) {
  const mx = MFUI.mx, my = MFUI.my;
  if (MFUI.mode === 'menu' || MFUI.mode === 'faction' || MFUI.mode === 'sandbox' || MFUI.mode === 'options' || MFUI.mode === 'keybinds' || MFUI.mode === 'codex' || MFUI.mode === 'codextext' || MFUI.mode === 'pause' || MFUI.mode === 'over') {
    if (!hitButtons(mx, my) && MFUI.mode === 'menu') MFUI.langOpen = false;   // tap dans le vide du menu : referme le déroulant de langue
    return;
  }
  // mode play — les boutons (HUD) sont en coords backbuffer ; le monde en coords sim (MFUI.wx/wy)
  if (MFUI.placing) {
    if (hitButtons(mx, my)) return;        // tap palette = change de bâtiment
    beginPlacement(MFUI.wx, MFUI.wy);      // construit au relâchement (commitPlacement)
    return;
  }
  if (MFUI.abilityMode !== null) {
    if (hitButtons(mx, my)) return;        // tap sur un bouton (annuler/relancer)
    const a = activeAbility();
    if (!a) { MFUI.abilityMode = null; return; }   // unité morte / capacité disparue → on sort proprement
    const r = castAbility(world, a.unit, a.cap.id, MFUI.wx, MFUI.wy);
    if (r.ok) { Sound.divine(); MFUI.abilityMode = null; }
    else { toast(tr(r.why)); Sound.error(); }
    return;
  }
  if (MFUI.divineMode !== null) {
    if (hitButtons(mx, my)) return;        // tap sur "Annuler"
    const r = castDivine(world, player(), MFUI.divineMode, MFUI.wx, MFUI.wy);
    if (r.ok) { if (r.behavior !== 'foudre' && r.behavior !== 'orage') Sound.divine(); MFUI.divineMode = null; }   // foudre/orage : le tonnerre sonne au flash
    else { toast(r.why); Sound.error(); }
    return;
  }
  if (dbl) { doubleTapSelect(MFUI, world); Sound.select(); return; }
  if (hitButtons(mx, my)) return;
  if (MFUI.buildMenu) { MFUI.buildMenu = false; return; }
  tapSelect(MFUI, entityAt(MFUI.wx, MFUI.wy), mx, my, performance.now());
}

/* --- Sélection RTS au cliqué-glissé (marquee), souris/desktop seulement (docs/01) ---
 * En mode jeu hors visée/placement et hors bouton HUD, le clic gauche N'effectue PAS la sélection au
 * mousedown : il arme un marquee « en attente » (point de départ en coords backbuffer). Au-delà d'un
 * seuil de déplacement, on passe en glissé et on dessine le rectangle ; au relâchement, la règle
 * de choix (pickInMarquee : demeures alliées, sinon une seule créature) s'applique. Sous le seuil = clic simple ou double. */
const DOUBLE_TAP_TOL_2D = 6;   // px backbuffer : écart toléré entre les deux contacts d'un double clic
const MARQUEE_DRAG_2D = 5;   // px backbuffer au-delà desquels un clic devient un glissé (marquee)
const Marquee2D = { pending: false, drag: false, dbl: false, x0: 0, y0: 0, x1: 0, y1: 0 };
function marquee2DActive() { return Marquee2D.drag; }
function cancelMarquee2D() { Marquee2D.pending = false; Marquee2D.drag = false; }
// Projette une unité (coords monde sim) vers le backbuffer HUD : inverse de setCursor (panX + WORLD_SX).
function unitToBuf2D(u) { return { x: (u.x - MFView2D.panX) * WORLD_SX, y: u.y, vis: true }; }
function marqueeArmable2D() {
  return MFUI.mode === 'play' && !MFUI.placing && MFUI.divineMode === null && MFUI.abilityMode === null;
}
function resolveMarquee2D() {
  const r = { x0: Math.min(Marquee2D.x0, Marquee2D.x1), y0: Math.min(Marquee2D.y0, Marquee2D.y1), x1: Math.max(Marquee2D.x0, Marquee2D.x1), y1: Math.max(Marquee2D.y0, Marquee2D.y1) };
  setSelection(MFUI, pickInMarquee(world, r, MFUI.controlledSide, unitToBuf2D));   // rectangle vide → désélectionne
  if (MFUI.selected) Sound.select();
}
canvas.addEventListener('mousemove', e => {
  setCursor(toBuf(e)); trackAim();
  if (Marquee2D.pending) {
    Marquee2D.x1 = MFUI.mx; Marquee2D.y1 = MFUI.my;
    if (!Marquee2D.drag && (Math.abs(Marquee2D.x1 - Marquee2D.x0) > MARQUEE_DRAG_2D || Math.abs(Marquee2D.y1 - Marquee2D.y0) > MARQUEE_DRAG_2D)) Marquee2D.drag = true;
  }
});
canvas.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  Sound.resume();
  setCursor(toBuf(e));
  // Marquee : on n'arme QUE si le clic ne tombe pas sur un bouton HUD et hors visée/placement. Les
  // chemins HUD/visée/placement restent gérés au mousedown par handlePrimaryTap2D, inchangés.
  const dbl = marqueeArmable2D() && doubleTapNow2D();
  if (marqueeArmable2D() && (dbl || !buttonAt(MFUI.mx, MFUI.my))) {
    Marquee2D.pending = true; Marquee2D.dbl = dbl; Marquee2D.drag = false; Marquee2D.x0 = Marquee2D.x1 = MFUI.mx; Marquee2D.y0 = Marquee2D.y1 = MFUI.my;
    return;   // sélection (ou désélection) résolue au mouseup : clic simple sous le seuil, sinon glissé
  }
  handlePrimaryTap2D();
});
window.addEventListener('mouseup', e => {
  if (e.button === 0 && MFUI.aim) { setCursor(toBuf(e)); trackAim(); commitPlacement(); return; }
  if (e.button !== 0 || !Marquee2D.pending) return;
  if (Marquee2D.drag) resolveMarquee2D();   // glissé → rectangle de sélection
  else handlePrimaryTap2D(Marquee2D.dbl);   // sous le seuil = clic simple ou double
  cancelMarquee2D();
});
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (Marquee2D.pending) { cancelMarquee2D(); return; } if (MFUI.aim) MFUI.aim = null; else if (MFUI.placing) cancelPlacing(); else if (MFUI.abilityMode !== null) MFUI.abilityMode = null; else if (MFUI.divineMode !== null) MFUI.divineMode = null; });
// molette : défilement des pages de texte du Codex
canvas.addEventListener('wheel', e => { if (MFUI.mode === 'codextext') { MFUI.codexScroll += e.deltaY > 0 ? 24 : -24; e.preventDefault(); } }, { passive: false });

/* ---------- Tactile (mobile) : tap = clic primaire ; glisser = pan caméra (codextext = scroll) ----------
 * Le rendu 2D a désormais une caméra adaptative (MFView2D) : sur petit écran/portrait, un glissé à un
 * doigt déplace la vue le long du couloir (pan horizontal). On distingue un tap d'un glissé par un seuil
 * de déplacement, et on pose MFUI.mx/my AU POINT du tap avant hitButtons. */
const TAP_MOVE_2D = 10;   // px écran au-delà desquels le contact n'est plus un tap
const LONG_PRESS_MS_2D = 450;   // appui maintenu (sans bouger) → tooltip sous le doigt (pas d'action)
let t2Start = null, t2Moved = false, t2LastY = 0, t2LastX = 0;
let t2HoldTimer = 0, t2Held = false;
// Tactile : pas de « survol ». Un appui maintenu ~450 ms pose le curseur sous le doigt et force le
// tooltip de l'élément touché, sans déclencher l'action (le tap court garde l'action).
function cancelHold2D() { if (t2HoldTimer) { clearTimeout(t2HoldTimer); t2HoldTimer = 0; } }
function startHold2D(t) {
  cancelHold2D(); t2Held = false;
  t2HoldTimer = setTimeout(function () {
    t2HoldTimer = 0;
    if (t2Moved || !t2Start) return;
    setCursor(toBuf({ clientX: t.clientX, clientY: t.clientY }));   // curseur sous le doigt → registerButton détecte le survol
    if (MFUI.placing && !buttonAt(MFUI.mx, MFUI.my)) { beginPlacement(MFUI.wx, MFUI.wy); t2Held = true; return; }   // pose : maintenir puis glisser oriente
    MFUI.touchHold = true;   // court-circuite le délai d'apparition du tooltip
    t2Held = true;           // le relâchement suivant ne déclenchera pas l'action
  }, LONG_PRESS_MS_2D);
}
function endHold2D() { cancelHold2D(); if (t2Held) { MFUI.hover = null; MFUI.touchHold = false; MFUI.mx = -9999; MFUI.my = -9999; } t2Held = false; }
canvas.addEventListener('touchstart', e => {
  Sound.resume();
  if (bestiaireOpen()) return;
  if (e.touches.length === 1) {
    const t = e.touches[0]; setCursor(toBuf(t));
    t2Start = { x: t.clientX, y: t.clientY }; t2Moved = false; t2LastY = t.clientY; t2LastX = t.clientX;
    startHold2D({ clientX: t.clientX, clientY: t.clientY });   // amorce l'appui maintenu (tooltip)
  } else { endHold2D(); MFUI.aim = null; t2Start = null; t2Moved = true; }   // multi-doigts : jamais un tap (pas de geste caméra en 2D)
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  if (bestiaireOpen() || e.touches.length !== 1) return;
  const t = e.touches[0];
  if (t2Start && (Math.abs(t.clientX - t2Start.x) > TAP_MOVE_2D || Math.abs(t.clientY - t2Start.y) > TAP_MOVE_2D)) { t2Moved = true; cancelHold2D(); }   // glissé franc → plus un appui maintenu
  if (MFUI.mode === 'codextext' && t2Start) {   // défilement de la page de texte du Codex au doigt
    cancelHold2D();
    MFUI.codexScroll += (t2LastY - t.clientY) / Math.max(1, view.scale); t2LastY = t.clientY;
  } else if (MFUI.placing || MFUI.divineMode !== null || MFUI.abilityMode !== null) {
    setCursor(toBuf(t)); trackAim();   // pendant placement/visée, suivre le doigt met à jour le fantôme/réticule (ou l'orientation)
  } else if (t2Moved && MFUI.mode === 'play' && MFView2D.canPan()) {
    // glisser à un doigt = déplacement de la caméra 2D (mobile/portrait) ; Δécran → Δmonde via WORLD_SX·scale
    MFView2D.panBy((t2LastX - t.clientX) / Math.max(0.0001, WORLD_SX * view.scale));
  }
  t2LastX = t.clientX;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', e => {
  if (bestiaireOpen()) return;
  // un appui maintenu (t2Held) a déjà montré le tooltip → on NE déclenche PAS l'action.
  if (e.touches.length === 0 && t2Start && !t2Moved && !t2Held) { setCursor(toBuf({ clientX: t2Start.x, clientY: t2Start.y })); handlePrimaryTap2D(doubleTapNow2D()); }
  if (e.touches.length === 0) commitPlacement();   // tap ou appui maintenu : le relâchement construit
  if (e.touches.length === 0) { endHold2D(); t2Start = null; t2Moved = false; }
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
    const step = (e.key === 'PageDown' || e.key === 'PageUp') ? 80 : 16;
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
// Mode manuel de Rê : la cible RATTRAPE le curseur avec de la « lourdeur » (inertie du pyramidion),
// qui s'allège à mesure que le pouvoir monte, jusqu'au contrôle instantané au niveau ultime (raAimRate).
function updateRaAim(dt) {
  const p = player();
  if (!raManualActive(p)) return;
  const target = raClampToRange(p, MFUI.wx, MFUI.wy);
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
  { key: 'hp',       icon: 'hp',    short: tr('PV'),  label: tr('Points de vie') },
  { key: 'dmg',      icon: 'dmg',   short: tr('Dég'), label: tr('Dégâts') },
  { key: 'atkSpeed', icon: 'rate',  short: tr('Cad'), label: tr('Cadence') },
  { key: 'range',    icon: 'range', short: tr('Por'), label: tr('Portée') },
  { key: 'speed',    icon: 'speed', short: tr('Vit'), label: tr('Vitesse') },
  { key: 'vision',   icon: 'vision',short: tr('Vis'), label: tr('Vision') },
];
/* Raccourcis clavier d'amélioration de stat d'une demeure sélectionnée (lettre → clé sim) : H=PV, D=Dégâts, C=Cadence, T=Portée, S=Vitesse, V=Vision. ([U] = Évoluer, géré à part ; T plutôt que R pour ne pas masquer le 4ᵉ pouvoir.) */
const BUILDING_STAT_KEYS = { h: 'hp', d: 'dmg', c: 'atkSpeed', t: 'range', s: 'speed', v: 'vision' };
/* Indice « [X] » de la touche d'amélioration pour une stat (chaîne vide si non mappée), pour les tooltips. */
function statHotkeyHint(stat) { const l = Object.keys(BUILDING_STAT_KEYS).find(k => BUILDING_STAT_KEYS[k] === stat); return l ? ' [' + l.toUpperCase() + ']' : ''; }
/* --- HUD --- */
// Survol & tooltip (coords backbuffer). `MFUI.hover` = bouton sous le curseur cette frame ;
// l'apparition est temporisée (anti-scintillement) via MFUI.hoverT (cf. TOOLTIP_DELAY).
const TOOLTIP_DELAY = 0.25;   // s avant affichage du tooltip
function registerButton(b) {
  MFUI.buttons.push(b);
  // un bouton désactivé montre quand même son tooltip (le joueur veut connaître le nom/coût d'un pouvoir pas encore payable) ; seule l'ACTION est bloquée (cf. hitButtons).
  if (b.tooltip && MFUI.mx >= b.x && MFUI.mx <= b.x + b.w && MFUI.my >= b.y && MFUI.my <= b.y + b.h) MFUI.hover = b;
}
function uiBtn(g, x, y, w, h, label, opts) {
  opts = opts || {};
  const hot = !opts.disabled && MFUI.mx >= x && MFUI.mx <= x + w && MFUI.my >= y && MFUI.my <= y + h;
  px(g, x, y, w, h, opts.disabled ? 'rgba(34,36,48,0.88)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
  g.strokeStyle = opts.disabled ? '#3a3f52' : hot ? '#a9caff' : (opts.border || '#56688f'); g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  txt(g, label, x + (opts.center ? w / 2 : 4), y + (h - 7) / 2 + 1, opts.disabled ? '#777e94' : (opts.color || '#e6edff'), opts.center ? 'center' : 'left', 7);
  if (opts.action || opts.tooltip) registerButton({ x: x, y: y, w: w, h: h, action: opts.action, disabled: opts.disabled, tooltip: opts.tooltip });
  return hot;
}
/* Tooltip canvas (coords backbuffer) : boîte multi-lignes près du curseur, clampée aux bords.
 * `lines` : string ou tableau ; la 1re ligne (titre) est dorée, les suivantes plus douces. */
function drawTooltip2D(g, lines, mx, my) {
  if (typeof lines === 'string') lines = lines.split('\n');
  lines = lines.filter(function (l) { return l != null; });
  if (!lines.length) return;
  const pad = 4, lh = 8;
  g.font = 'bold 7px monospace';
  let tw = 0; for (const l of lines) tw = Math.max(tw, g.measureText(l).width);
  const bw = Math.min(VIEW.w - 4, tw + pad * 2), bh = lines.length * lh + pad * 2 - 1;
  let bx = mx + 8, by = my + 8;
  if (bx + bw > VIEW.w - 2) bx = mx - 8 - bw;       // bascule à gauche du curseur si débordement
  if (bx < 2) bx = 2;
  if (by + bh > VIEW.h - 2) by = my - 8 - bh;       // bascule au-dessus si débordement
  if (by < 2) by = 2;
  px(g, bx, by, bw, bh, 'rgba(8,12,24,0.97)');
  g.strokeStyle = '#7a5cff'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  for (let i = 0; i < lines.length; i++) txt(g, lines[i], bx + pad, by + pad + i * lh, i === 0 ? '#ffd54a' : '#cdd6ee', 'left', 7);
}
/* Petites icônes pixel (monochrome, sûres multi-plateforme à 6-8px) pour stats & pouvoirs.
 * `id` = identifiant STAT_ICONS/POWER_ICONS ; dessine dans une boîte ~9×9 centrée sur (x,y). */
/* Silhouette de bouclier partagée par les glyphes d'armure 2D (contour ~8px) ; `set` restaure la couleur. */
function shield2D(g, cx, cy, set) {
  g.fillRect(cx - 3, cy - 4, 6, 1); g.fillRect(cx - 4, cy - 4, 1, 4); g.fillRect(cx + 3, cy - 4, 1, 4);
  g.fillRect(cx - 3, cy, 1, 2); g.fillRect(cx + 2, cy, 1, 2); g.fillRect(cx - 2, cy + 2, 1, 1); g.fillRect(cx + 1, cy + 2, 1, 1);
  g.fillRect(cx - 1, cy + 3, 2, 1);
}
function drawIcon2D(g, id, x, y, col) {
  col = col || '#cdd6ee';
  const cx = x + 4, cy = y + 4;
  function set(c) { g.fillStyle = c; }
  switch (id) {
    case 'hp':   set('#ff6a6a'); g.fillRect(cx - 3, cy - 2, 3, 3); g.fillRect(cx + 1, cy - 2, 3, 3); g.fillRect(cx - 3, cy + 1, 7, 1); g.fillRect(cx - 2, cy + 2, 5, 1); g.fillRect(cx - 1, cy + 3, 3, 1); g.fillRect(cx, cy + 4, 1, 1); break;
    case 'dmg':  set('#ffb86a'); g.fillRect(cx - 1, cy - 4, 2, 6); g.fillRect(cx - 3, cy + 1, 6, 1); g.fillRect(cx - 1, cy + 2, 2, 2); g.fillRect(cx, cy - 5, 1, 1); break;     // épée : lame verticale + garde + pommeau
    case 'rate': set('#9fd6ff'); g.fillRect(cx - 3, cy - 3, 6, 1); g.fillRect(cx - 3, cy - 3, 1, 6); g.fillRect(cx + 2, cy - 3, 1, 6); g.fillRect(cx - 3, cy + 2, 6, 1); g.fillRect(cx, cy - 2, 1, 3); g.fillRect(cx, cy, 2, 1); break;   // horloge
    case 'range':set('#9fd6a0'); g.fillRect(cx - 1, cy - 3, 2, 1); g.fillRect(cx - 1, cy + 2, 2, 1); g.fillRect(cx - 3, cy - 1, 1, 2); g.fillRect(cx + 2, cy - 1, 1, 2); g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 1, cy - 2, 1, 1); g.fillRect(cx - 2, cy + 1, 1, 1); g.fillRect(cx + 1, cy + 1, 1, 1); g.fillRect(cx - 1, cy - 1, 2, 2); break;   // cible (bullseye) : anneau + mille
    case 'vision':set('#7fd2ff');g.fillRect(cx - 3, cy - 1, 1, 1); g.fillRect(cx + 3, cy - 1, 1, 1); g.fillRect(cx - 2, cy - 2, 4, 1); g.fillRect(cx - 2, cy + 1, 4, 1); g.fillRect(cx - 1, cy - 1, 2, 2); set('#0c1020'); g.fillRect(cx, cy, 1, 1); break;   // œil
    case 'speed':set('#e0d06a'); g.fillRect(cx - 1, cy - 4, 4, 2); g.fillRect(cx - 2, cy - 2, 2, 4); g.fillRect(cx - 3, cy + 2, 2, 1); g.fillRect(cx + 1, cy - 2, 2, 3); g.fillRect(cx + 2, cy + 1, 2, 2); break;    // jambes en pose de course
    case 'armor':set('#c9cdd6'); g.fillRect(cx - 3, cy - 3, 6, 1); g.fillRect(cx - 3, cy - 3, 1, 5); g.fillRect(cx + 2, cy - 3, 1, 5); g.fillRect(cx - 2, cy + 2, 4, 1); g.fillRect(cx - 1, cy + 3, 2, 1); g.fillRect(cx, cy + 4, 0, 0); break;   // bouclier
    case 'atktype':set('#d6b58a');g.fillRect(cx, cy - 4, 1, 4); g.fillRect(cx - 1, cy - 4, 3, 1); g.fillRect(cx - 1, cy, 3, 1); g.fillRect(cx - 2, cy + 1, 5, 3); break;   // lame
    // ---- types d'ARMURE (le glyphe encode la valeur ; libellé complet en tooltip) ----
    // Tous partagent la silhouette de bouclier (contour) ; le motif interne distingue le type.
    case 'armBare':   set('#caa98c'); g.fillRect(cx - 2, cy - 4, 4, 2); g.fillRect(cx - 2, cy - 1, 1, 1); g.fillRect(cx + 1, cy - 1, 1, 1); g.fillRect(cx - 3, cy + 1, 6, 3); g.fillRect(cx - 1, cy + 1, 2, 1); break;   // buste nu (tête + épaules), pas de bouclier
    case 'armPadded': set('#d8c27a'); shield2D(g, cx, cy, set); set('#b89a4a'); g.fillRect(cx - 1, cy - 2, 1, 5); g.fillRect(cx - 3, cy, 5, 1); break;   // bouclier matelassé : capitonnage (croix quadrillée)
    case 'armMail':   set('#aab6c4'); shield2D(g, cx, cy, set); set('#6f7c8e'); g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx, cy - 2, 1, 1); g.fillRect(cx - 1, cy, 1, 1); g.fillRect(cx + 1, cy, 1, 1); g.fillRect(cx - 2, cy + 2, 1, 1); g.fillRect(cx, cy + 2, 1, 1); break;   // maille : semis d'anneaux (points)
    case 'armPlate':  set('#dfe4ee'); shield2D(g, cx, cy, set); set('#ffffff'); g.fillRect(cx, cy - 2, 1, 4); set('#9aa6bc'); g.fillRect(cx + 1, cy - 1, 1, 3); break;   // plaque lisse : reflet vertical
    case 'armScale':  set('#a9c4a0'); shield2D(g, cx, cy, set); set('#5e7d57');   // écailles : 3 chevrons « ∨ » superposés
                      g.fillRect(cx - 2, cy - 3, 1, 1); g.fillRect(cx + 1, cy - 3, 1, 1); g.fillRect(cx - 1, cy - 2, 1, 1); g.fillRect(cx, cy - 2, 1, 1);
                      g.fillRect(cx - 2, cy - 1, 1, 1); g.fillRect(cx + 1, cy - 1, 1, 1); g.fillRect(cx - 1, cy, 1, 1); g.fillRect(cx, cy, 1, 1);
                      g.fillRect(cx - 2, cy + 1, 1, 1); g.fillRect(cx + 1, cy + 1, 1, 1); break;
    case 'armWall':   set('#b9a98f'); g.fillRect(cx - 3, cy - 3, 2, 2); g.fillRect(cx, cy - 3, 1, 2); g.fillRect(cx + 2, cy - 3, 1, 2); g.fillRect(cx - 3, cy - 1, 6, 5); set('#7a6f5a'); g.fillRect(cx - 1, cy, 1, 4); g.fillRect(cx - 3, cy + 1, 6, 1); break;   // mur crénelé
    case 'armDivine': set('#ffe08a'); shield2D(g, cx, cy, set); set('#fff4c0'); g.fillRect(cx, cy - 1, 1, 1); g.fillRect(cx, cy - 5, 1, 1); g.fillRect(cx - 4, cy + 1, 1, 1); g.fillRect(cx + 4, cy + 1, 1, 1); g.fillRect(cx - 3, cy - 4, 1, 1); g.fillRect(cx + 3, cy - 4, 1, 1); break;   // bouclier auréolé (rayons)
    // ---- types d'ATTAQUE ----
    case 'atkSlash':  set('#e6e9f0'); g.fillRect(cx - 1, cy - 4, 2, 6); g.fillRect(cx, cy - 5, 1, 1); g.fillRect(cx - 3, cy + 2, 6, 1); g.fillRect(cx - 1, cy + 3, 2, 2); break;   // épée (lame + garde + pommeau)
    case 'atkPierce': set('#cfe0a0'); g.fillRect(cx, cy - 5, 1, 1); g.fillRect(cx - 1, cy - 4, 3, 1); g.fillRect(cx - 1, cy - 3, 1, 1); g.fillRect(cx + 1, cy - 3, 1, 1); g.fillRect(cx, cy - 2, 1, 7); break;   // pointe de flèche/lance
    case 'atkBlunt':  set('#cdbf9f'); g.fillRect(cx - 3, cy - 4, 5, 4); set('#8c7d5e'); g.fillRect(cx - 3, cy - 4, 5, 1); g.fillRect(cx - 3, cy - 1, 5, 1); set('#cdbf9f'); g.fillRect(cx, cy, 1, 5); break;   // masse/marteau (tête + manche)
    case 'atkMagic':  set('#d9b8ff'); g.fillRect(cx - 1, cy - 1, 3, 3); set('#fff'); g.fillRect(cx, cy, 1, 1); set('#d9b8ff'); g.fillRect(cx, cy - 4, 1, 2); g.fillRect(cx, cy + 3, 1, 2); g.fillRect(cx - 4, cy, 2, 1); g.fillRect(cx + 3, cy, 2, 1); break;   // étincelle/orbe
    case 'atkSiege':  set('#b79b73'); g.fillRect(cx - 4, cy - 1, 7, 3); set('#8a6e4a'); g.fillRect(cx - 4, cy - 2, 2, 1); g.fillRect(cx + 3, cy - 1, 1, 3); g.fillRect(cx - 4, cy + 2, 7, 1); break;   // bélier (poutre + tête ferrée)
    case 'atkDivine': set('#ffe08a'); g.fillRect(cx - 1, cy - 1, 3, 3); set('#fff4c0'); g.fillRect(cx, cy - 5, 1, 3); g.fillRect(cx, cy + 3, 1, 3); g.fillRect(cx - 5, cy, 3, 1); g.fillRect(cx + 3, cy, 3, 1); g.fillRect(cx - 3, cy - 3, 1, 1); g.fillRect(cx + 3, cy - 3, 1, 1); break;   // glyphe rayonnant
    case 'spawn':set('#bfe7b0'); g.fillRect(cx - 1, cy - 4, 2, 8); g.fillRect(cx - 4, cy - 1, 8, 2); break;   // +
    case 'plus': set(col === '#777e94' ? col : '#7fe0a0'); g.fillRect(cx - 1, cy - 3, 2, 6); g.fillRect(cx - 3, cy - 1, 6, 2); break;   // bouton « améliorer » (croix d'incrément)
    case 'minus': set(col === '#777e94' ? col : '#e0a06a'); g.fillRect(cx - 3, cy - 1, 6, 2); break;   // bouton « réduire » (barre de décrément)
    case 'rank': set('#ffd24a'); g.fillRect(cx, cy - 4, 1, 1); g.fillRect(cx - 1, cy - 3, 3, 1); g.fillRect(cx - 3, cy - 1, 7, 1); g.fillRect(cx - 2, cy, 5, 3); break;   // chevron/couronne
    case 'gold': set('#ffd54a'); g.fillRect(cx - 3, cy - 2, 6, 5); set('#0c1020'); g.fillRect(cx - 1, cy - 1, 1, 3); g.fillRect(cx + 1, cy - 1, 1, 3); break;
    case 'prod': set('#bfe7b0'); g.fillRect(cx - 3, cy - 3, 2, 6); g.fillRect(cx + 1, cy - 3, 2, 6); break;   // pause
    // pouvoirs
    case 'bolt': set('#ffe08a'); g.fillRect(cx, cy - 4, 2, 4); g.fillRect(cx - 2, cy, 3, 1); g.fillRect(cx - 1, cy + 1, 2, 4); break;
    case 'storm':set('#bfe7ff'); g.fillRect(cx - 4, cy - 3, 8, 2); g.fillRect(cx - 3, cy - 1, 2, 2); g.fillRect(cx + 1, cy - 1, 2, 2); g.fillRect(cx, cy + 1, 2, 3); break;   // nuage + éclair
    case 'tempest':set('#dcd0ff');g.fillRect(cx - 4, cy - 2, 8, 2); g.fillRect(cx - 2, cy + 1, 2, 1); g.fillRect(cx + 1, cy + 2, 2, 1); g.fillRect(cx - 4, cy + 3, 2, 1); break;
    case 'wave': set('#7fc8ff'); g.fillRect(cx - 4, cy + 1, 2, 2); g.fillRect(cx - 2, cy - 1, 2, 2); g.fillRect(cx, cy - 3, 2, 2); g.fillRect(cx + 2, cy - 1, 2, 2); break;
    case 'hammer':set('#cdbf9f'); g.fillRect(cx - 3, cy - 3, 6, 3); g.fillRect(cx - 1, cy, 2, 5); break;
    case 'sun':  set(col === '#777e94' ? col : '#ffd24a'); g.fillRect(cx - 1, cy - 1, 2, 2);   // Protection de Rê : disque solaire + 8 rayons
                 g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 1, cy - 2, 1, 1); g.fillRect(cx - 2, cy + 1, 1, 1); g.fillRect(cx + 1, cy + 1, 1, 1);
                 g.fillRect(cx, cy - 4, 1, 2); g.fillRect(cx, cy + 2, 1, 2); g.fillRect(cx - 4, cy, 2, 1); g.fillRect(cx + 2, cy, 2, 1);
                 g.fillRect(cx - 3, cy - 3, 1, 1); g.fillRect(cx + 2, cy - 3, 1, 1); g.fillRect(cx - 3, cy + 2, 1, 1); g.fillRect(cx + 2, cy + 2, 1, 1); break;
    case 'aim': set(col === '#777e94' ? col : '#ffd24a');   // visée solaire : réticule + petits rayons
                 g.fillRect(cx - 4, cy, 2, 1); g.fillRect(cx + 3, cy, 2, 1); g.fillRect(cx, cy - 4, 1, 2); g.fillRect(cx, cy + 3, 1, 2);   // branches du réticule
                 g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 2, cy - 2, 1, 1); g.fillRect(cx - 2, cy + 2, 1, 1); g.fillRect(cx + 2, cy + 2, 1, 1);   // anneau (4 coins)
                 g.fillRect(cx - 1, cy - 2, 2, 1); g.fillRect(cx - 1, cy + 2, 2, 1); g.fillRect(cx - 2, cy - 1, 1, 2); g.fillRect(cx + 2, cy - 1, 1, 2);
                 set('#fff8d2'); g.fillRect(cx, cy, 1, 1); break;   // mille central lumineux
    case 'shield':set(col === '#777e94' ? col : '#ffd54a'); g.fillRect(cx - 3, cy - 4, 6, 1);   // Bouclier d'Osiris : égide dorée + œil oudjat
                 g.fillRect(cx - 3, cy - 4, 1, 4); g.fillRect(cx + 2, cy - 4, 1, 4); g.fillRect(cx - 2, cy, 4, 1); g.fillRect(cx - 1, cy + 1, 2, 2); g.fillRect(cx, cy + 3, 1, 1);
                 set(col === '#777e94' ? '#22242f' : '#7a4b12'); g.fillRect(cx - 1, cy - 2, 2, 1); break;
    case 'mana': set(col);   // goutte d'énergie arcanique
                 g.fillRect(cx, cy - 4, 1, 1); g.fillRect(cx - 1, cy - 3, 3, 1); g.fillRect(cx - 2, cy - 2, 5, 1); g.fillRect(cx - 3, cy - 1, 7, 2); g.fillRect(cx - 2, cy + 1, 5, 1); g.fillRect(cx - 1, cy + 2, 3, 1);
                 set('rgba(255,255,255,0.6)'); g.fillRect(cx - 1, cy, 1, 1); break;
    case 'faveur': set(col);   // étoile à 5 branches (faveur de créature)
                 g.fillRect(cx, cy - 4, 1, 1); g.fillRect(cx, cy - 3, 1, 2); g.fillRect(cx - 3, cy - 1, 7, 1); g.fillRect(cx - 2, cy, 5, 1); g.fillRect(cx - 2, cy + 1, 2, 2); g.fillRect(cx + 1, cy + 1, 2, 2); break;
    case 'charisme': set(col);   // Charisme : étendard de ralliement (hampe + oriflamme triangulaire flottante)
                 g.fillRect(cx - 2, cy - 4, 1, 8);   // hampe (pole)
                 g.fillRect(cx - 1, cy - 4, 5, 1); g.fillRect(cx - 1, cy - 3, 4, 1); g.fillRect(cx - 1, cy - 2, 3, 1); g.fillRect(cx - 1, cy - 1, 2, 1); g.fillRect(cx - 1, cy, 1, 1);   // oriflamme (triangle décroissant)
                 set('rgba(255,255,255,0.6)'); g.fillRect(cx - 2, cy - 5, 1, 1); break;   // pommeau de hampe
    case 'ability': set(col === '#777e94' ? col : (col || '#dcd0ff'));   // capacité : anneau d'impact + étincelle
                 g.fillRect(cx - 3, cy - 1, 1, 2); g.fillRect(cx + 2, cy - 1, 1, 2); g.fillRect(cx - 1, cy - 3, 2, 1); g.fillRect(cx - 1, cy + 2, 2, 1);   // anneau (croix de bord)
                 g.fillRect(cx, cy - 2, 1, 2); g.fillRect(cx - 1, cy, 1, 2); break;   // éclair central
    case 'catapult': set(col === '#777e94' ? col : (col || '#cdbf9f'));   // Catapulter : bras de catapulte + rocher en cloche
                 g.fillRect(cx - 4, cy + 3, 7, 1); g.fillRect(cx - 3, cy + 2, 1, 1); g.fillRect(cx + 1, cy + 2, 1, 1);   // châssis + roues
                 g.fillRect(cx - 2, cy - 1, 1, 4); g.fillRect(cx - 1, cy - 1, 2, 1); g.fillRect(cx, cy - 2, 2, 1); g.fillRect(cx + 1, cy - 3, 2, 1);   // bras incliné (godet en haut à droite)
                 set(col === '#777e94' ? col : '#9aa6c4'); g.fillRect(cx + 2, cy - 5, 2, 2); break;   // rocher lancé en cloche
    case 'charge': set(col === '#777e94' ? col : (col || '#ffcaa0'));   // Charge d'Arès : chevrons vers l'avant
                 for (const bx of [-4, -1, 2]) { g.fillRect(cx + bx, cy - 2, 1, 1); g.fillRect(cx + bx + 1, cy - 1, 1, 1); g.fillRect(cx + bx + 2, cy, 1, 1); g.fillRect(cx + bx + 1, cy + 1, 1, 1); g.fillRect(cx + bx, cy + 2, 1, 1); } break;
    case 'defense-ultime': set(col === '#777e94' ? col : (col || '#8fc0f0'));   // Défense ultime : bouclier + lances dressées (renfort qui se rallie)
                 for (const ox of [-3, 0, 3]) { g.fillRect(cx + ox, cy - 4, 1, 3); g.fillRect(cx + ox - 1, cy - 5, 3, 1); }   // 3 fers de lance dressés
                 g.fillRect(cx - 3, cy - 1, 6, 1); g.fillRect(cx - 3, cy - 1, 1, 3); g.fillRect(cx + 2, cy - 1, 1, 3); g.fillRect(cx - 2, cy + 2, 4, 1); g.fillRect(cx - 1, cy + 3, 2, 1);   // bouclier
                 set('rgba(255,255,255,0.85)'); g.fillRect(cx, cy, 1, 3); break;   // nervure centrale
    case 'trait': set(col === '#777e94' ? col : (col || '#c9ffd6'));   // Trait d'Atalante : flèche en diagonale
                 g.fillRect(cx - 3, cy + 2, 1, 1); g.fillRect(cx - 2, cy + 1, 1, 1); g.fillRect(cx - 1, cy, 1, 1); g.fillRect(cx, cy - 1, 1, 1); g.fillRect(cx + 1, cy - 2, 1, 1); g.fillRect(cx + 2, cy - 3, 1, 1);   // hampe
                 g.fillRect(cx + 1, cy - 3, 2, 1); g.fillRect(cx + 2, cy - 3, 1, 2);   // pointe
                 g.fillRect(cx - 3, cy + 1, 1, 2); g.fillRect(cx - 3, cy + 2, 2, 1); break;   // empennage
    case 'petrify': set(col === '#777e94' ? col : (col || '#c8b8d8'));   // Regard pétrifiant : œil + cône
                 g.fillRect(cx - 4, cy - 1, 2, 2);   // œil/pupille
                 g.fillRect(cx - 1, cy - 1, 1, 1); g.fillRect(cx + 1, cy - 2, 1, 1); g.fillRect(cx + 3, cy - 3, 1, 1);
                 g.fillRect(cx - 1, cy + 1, 1, 1); g.fillRect(cx + 1, cy + 2, 1, 1); g.fillRect(cx + 3, cy + 3, 1, 1); break;   // bords du cône
    case 'cri': set(col === '#777e94' ? col : (col || '#c8a0e0'));   // Le Cri d'Euryale : onde sonore
                 g.fillRect(cx - 4, cy - 1, 1, 2);   // source
                 g.fillRect(cx - 1, cy - 2, 1, 1); g.fillRect(cx, cy - 1, 1, 3); g.fillRect(cx - 1, cy + 2, 1, 1);   // 1er front
                 g.fillRect(cx + 2, cy - 3, 1, 1); g.fillRect(cx + 3, cy - 2, 1, 2); g.fillRect(cx + 3, cy + 1, 1, 1); g.fillRect(cx + 2, cy + 2, 1, 1); break;   // 2e front
    case 'constrict': set(col === '#777e94' ? col : (col || '#a9c4a0'));   // Constriction : serpent enroulé (zigzag)
                 g.fillRect(cx - 2, cy - 3, 3, 1); g.fillRect(cx + 1, cy - 2, 1, 1); g.fillRect(cx - 1, cy - 1, 3, 1); g.fillRect(cx - 2, cy, 1, 1); g.fillRect(cx - 1, cy + 1, 3, 1); g.fillRect(cx + 1, cy + 2, 1, 1); g.fillRect(cx - 2, cy + 3, 3, 1);
                 g.fillRect(cx - 3, cy + 3, 1, 1); break;   // tête
    case 'synaspismos': set(col === '#777e94' ? col : (col || '#c9cdd6'));   // Synaspismos : mur de boucliers + lance
                 for (const ox of [-3, 0]) { g.fillRect(cx + ox, cy - 3, 3, 1); g.fillRect(cx + ox, cy - 2, 3, 4); g.fillRect(cx + ox + 1, cy + 2, 1, 1); }
                 set(col === '#777e94' ? col : '#8c6a3a'); g.fillRect(cx + 3, cy - 4, 1, 5); break;   // lance dressée
    case 'dodge': set('#8f8f9a'); g.fillRect(cx + 2, cy - 3, 2, 2);   // Esquive : tir esquivé + swoosh
                 set(col === '#777e94' ? col : (col || '#bfe7c0'));
                 g.fillRect(cx - 3, cy + 2, 1, 1); g.fillRect(cx - 2, cy, 1, 1); g.fillRect(cx - 1, cy - 1, 1, 1); g.fillRect(cx, cy - 2, 1, 1); g.fillRect(cx + 1, cy - 1, 1, 1); g.fillRect(cx + 1, cy, 1, 1); break;
    case 'bite': set(col === '#777e94' ? col : (col || '#e6d9c4'));   // Double/Triple morsure : crocs
                 for (const ox of [-3, 0, 3]) { g.fillRect(cx + ox - 1, cy - 3, 3, 1); g.fillRect(cx + ox, cy - 2, 1, 1); }   // crocs sup.
                 for (const ox of [-2, 2]) { g.fillRect(cx + ox - 1, cy + 2, 3, 1); g.fillRect(cx + ox, cy + 1, 1, 1); } break;   // crocs inf.
    case 'tetany': set(col === '#777e94' ? col : (col || '#ffe08a'));   // Tétanie : cible figée + étincelles
                 g.fillRect(cx - 1, cy, 2, 2);
                 g.fillRect(cx - 3, cy - 3, 1, 1); g.fillRect(cx + 3, cy - 3, 1, 1); g.fillRect(cx, cy - 4, 1, 1); g.fillRect(cx - 4, cy - 1, 1, 1); g.fillRect(cx + 3, cy + 1, 1, 1); break;
    case 'venom': set(col === '#777e94' ? col : (col || '#9fe08a'));   // Venin : goutte de poison
                 g.fillRect(cx, cy - 4, 1, 1); g.fillRect(cx - 1, cy - 3, 3, 1); g.fillRect(cx - 2, cy - 2, 5, 3); g.fillRect(cx - 1, cy + 1, 3, 1);
                 set(col === '#777e94' ? '#22242f' : '#3a5a2a'); g.fillRect(cx - 1, cy - 1, 1, 1); g.fillRect(cx + 1, cy, 1, 1); break;
    case 'regrow': set(col === '#777e94' ? col : (col || '#a9c4a0'));   // Repousse : cou qui se dédouble en 2 têtes
                 g.fillRect(cx, cy, 1, 4); g.fillRect(cx - 1, cy - 1, 1, 1); g.fillRect(cx - 2, cy - 2, 1, 1); g.fillRect(cx + 1, cy - 1, 1, 1); g.fillRect(cx + 2, cy - 2, 1, 1);
                 g.fillRect(cx - 3, cy - 4, 2, 2); g.fillRect(cx + 2, cy - 4, 2, 2); break;
    // ---- MARQUEURS DE STATUT (FX en jeu, docs/14 §7) ----
    case 'stone': set(col || '#9a9aa2');   // PÉTRIFIÉ : bloc de pierre fissuré
                 g.fillRect(cx - 3, cy - 3, 6, 6); g.fillRect(cx - 4, cy - 1, 1, 4); g.fillRect(cx + 3, cy - 2, 1, 4);
                 set('#4a4a52'); g.fillRect(cx - 1, cy - 3, 1, 2); g.fillRect(cx, cy - 1, 1, 2); g.fillRect(cx - 1, cy + 1, 1, 2); g.fillRect(cx + 1, cy, 2, 1); break;   // fissures
    case 'choke': set(col || '#c8b0d8');   // ÉTOUFFEMENT : bulles d'air
                 g.fillRect(cx - 3, cy + 1, 2, 2); g.fillRect(cx, cy - 1, 3, 3); g.fillRect(cx + 1, cy - 4, 2, 2); break;
    case 'chains': set(col || '#c9cdd6');   // IMMOBILISÉ : maillons de chaîne (diagonale)
                 g.fillRect(cx - 4, cy - 3, 2, 2); g.fillRect(cx - 3, cy - 2, 1, 1); g.fillRect(cx - 1, cy - 1, 2, 2); g.fillRect(cx, cy, 1, 1); g.fillRect(cx + 2, cy + 1, 2, 2); g.fillRect(cx + 3, cy + 2, 1, 1); break;
    case 'roots': set(col || '#a98f6a');   // ENRACINÉ (peut attaquer) : racines vers le bas
                 g.fillRect(cx, cy - 4, 1, 4); g.fillRect(cx - 1, cy, 3, 1);
                 g.fillRect(cx - 3, cy + 1, 1, 1); g.fillRect(cx - 4, cy + 2, 1, 2); g.fillRect(cx - 1, cy + 1, 1, 3); g.fillRect(cx + 1, cy + 1, 1, 2); g.fillRect(cx + 3, cy + 1, 1, 1); g.fillRect(cx + 4, cy + 2, 1, 2); break;
    default:     set(col); g.fillRect(cx - 2, cy - 2, 4, 4);
  }
  g.fillStyle = '#fff';
}

function sanctuaireBar(g, x, y, w, ratio, side, alignRight) {
  const pl = world.players[side], col = SIDE_COL[side];
  const nom = FACTIONS[pl.faction].nom + (pl.isAI ? ' ⚔' + aiLevelDef(pl.aiLevel).nom : '');
  txt(g, '♛ ' + nom, alignRight ? x + w : x, y - 8, col.banner, alignRight ? 'right' : 'left', 8);
  px(g, x - 1, y - 1, w + 2, 8, 'rgba(0,0,0,0.55)');
  px(g, x, y, w, 6, '#3a1414');
  const fill = Math.max(0, Math.round(w * ratio));
  const fx = alignRight ? x + w - fill : x;
  px(g, fx, y, fill, 6, ratio > 0.33 ? '#e25a4e' : '#ff3b2f');
  px(g, fx, y, fill, 1, 'rgba(255,255,255,0.35)');
  txt(g, Math.max(0, Math.ceil(ratio * 100)) + '%', x + w / 2, y - 1, '#fff', 'center', 7);
}

const ROLE_COL2 = { tank: '#c9cdd6', melee: '#d6b58a', ranged: '#9fd6a0', fast: '#e0b86a', aoe: '#c98bff', flyer: '#7fd2ff', heavy: '#b08a6a' };
const ROLE_LBL2 = { tank: tr('Tank'), melee: tr('Mêlée'), ranged: tr('Distance'), fast: tr('Rapide'), aoe: tr('Zone'), flyer: tr('Volant'), heavy: tr('Siège') };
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
function drawBuildIcon2D(g, x, y, cell, def, fid, dis) {
  g.globalAlpha = dis ? 0.5 : 1;
  const im = def.id ? buildIcon(def.id) : null;
  if (im && im.complete && im.naturalWidth) {
    const m = 2, s = cell - 2 * m, sm = g.imageSmoothingEnabled;   // image carrée, fidèle au modèle 3D
    g.imageSmoothingEnabled = true; g.drawImage(im, x + m, y + m, s, s); g.imageSmoothingEnabled = sm;
  } else {                                     // repli procédural tant que la vignette n'est pas chargée
    const cx = x + cell / 2, cy = y + cell / 2 + 4;
    if (def.type === 'tower') {
      px(g, cx - 3, cy - 7, 6, 11, '#8a8a98'); px(g, cx - 5, cy - 9, 10, 3, '#9aa0ac'); px(g, cx - 2, cy - 7, 4, 3, FACTIONS[fid].accent);
    } else {
      const roof = ROLE_COL2[def.role] || '#cdbf9f';
      px(g, cx - 7, cy - 2, 14, 8, '#b9a888');
      g.fillStyle = roof; g.beginPath(); g.moveTo(cx - 8, cy - 2); g.lineTo(cx, cy - 9); g.lineTo(cx + 8, cy - 2); g.fill();
      px(g, cx - 2, cy + 1, 4, 5, '#5a4630');
    }
  }
  g.globalAlpha = 1;
}
function drawBuildTooltip2D(g, def, x, yBottom) {
  const tw = 224, body = [];
  if (def.type === 'recruit') { body.push(tr('Produit :') + ' ' + CREATURES[def.creatureId].nom.mortel + ' · ' + (ROLE_LBL2[def.role] || def.role)); body.push('◆' + def.cost + ' · +' + def.income + '/tick · ' + def.interval.toFixed(1) + 's'); }
  else { body.push(tr('Tour de défense') + ' · ◆' + def.cost); body.push(tr('Peut se poser sur la route')); }
  const lore = wrapTxt(g, def.lore || '', tw - 10, 6).slice(0, 4);
  const th = 14 + body.length * 8 + lore.length * 8 + 4, ty = Math.max(2, yBottom - th - 3);
  px(g, x, ty, tw, th, 'rgba(8,12,24,0.97)');
  g.strokeStyle = '#56688f'; g.lineWidth = 1; g.strokeRect(x + 0.5, ty + 0.5, tw - 1, th - 1);
  txt(g, def.nom, x + 4, ty + 3, '#ffd54a', 'left', 7);
  let yy = ty + 13;
  for (const b of body) { txt(g, b, x + 4, yy, '#cdd6ee', 'left', 6); yy += 8; }
  for (const l of lore) { txt(g, l, x + 4, yy, '#9fb3d4', 'left', 6); yy += 8; }
}
function drawGhost2D(g) {
  const type = MFUI.placing; if (!type) return;
  const side = player().side;   // Bac à sable : la zone affichée suit le camp contrôlé
  // zones constructibles (au-dessus et en dessous du chemin ; route comprise pour une tour)
  for (const z of buildZonesFor(side, type)) {
    g.globalAlpha = 0.1; px(g, z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0, '#7fd2ff'); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(127,210,255,0.7)'; g.lineWidth = 1; g.strokeRect(z.x0 + 0.5, z.y0 + 0.5, z.x1 - z.x0, z.y1 - z.y0);
  }
  const x = MFUI.aim ? MFUI.aim.x : MFUI.wx, y = MFUI.aim ? MFUI.aim.y : MFUI.wy, span = buildingSpan(MFUI.facing);
  const valid = canPlaceBuilding(world, player(), type, x, y, MFUI.facing).ok && !buildBlocked(world, player(), type);
  // empreinte
  g.strokeStyle = valid ? 'rgba(255,255,255,0.9)' : 'rgba(255,90,90,0.95)'; g.lineWidth = 1;
  g.strokeRect(x - BUILD_MIN_DX * span / 2 + 0.5, y - BUILD_MIN_DY * span / 2 + 0.5, BUILD_MIN_DX * span, BUILD_MIN_DY * span);
  if (MFUI.facing != null) {   // flèche : direction de la façade
    const c = Math.cos(MFUI.facing), s = Math.sin(MFUI.facing), P = (a, b) => [x + (c * a - s * b) * BUILD_MIN_DX, y + (s * a + c * b) * BUILD_MIN_DY];
    g.fillStyle = '#ffc21a'; g.beginPath(); g.moveTo(...P(0.95, 0)); g.lineTo(...P(0.72, 0.16)); g.lineTo(...P(0.72, -0.16)); g.fill();
  }
  // bâtiment fantôme + teinte blanche (valide) / rouge (invalide)
  const ghost = { type: BUILDING_DEFS[type].type, defId: type, side: side, x: x, y: y, flash: 0, rank: 'mortel', rankNum: 1, hp: 1, maxHp: 1, facing: MFUI.facing };
  g.globalAlpha = 0.5; drawBuilding(g, ghost, gt); g.globalAlpha = 1;
  g.globalAlpha = 0.34; px(g, x - 11, y - 30, 22, 32, valid ? '#ffffff' : '#ff4444'); g.globalAlpha = 1;
}

function drawHUD(g, w) {
  MFUI.buttons.length = 0; MFUI.hover = null;
  const p = player(), ai = w.players[opposite(p.side)];

  // bandeaux de lisibilité
  const top = g.createLinearGradient(0, 0, 0, 34); top.addColorStop(0, 'rgba(8,10,22,0.7)'); top.addColorStop(1, 'rgba(8,10,22,0)');
  g.fillStyle = top; g.fillRect(0, 0, VIEW.w, 34);
  px(g, 0, 249, VIEW.w, 21, 'rgba(8,10,22,0.82)');
  px(g, 0, 249, VIEW.w, 1, '#2a3450');

  // Sanctuaires (objectif)
  sanctuaireBar(g, 150, 16, 80, p.sanctuaire.hp / p.sanctuaire.maxHp, 'left', false);
  sanctuaireBar(g, 250, 16, 80, ai.sanctuaire.hp / ai.sanctuaire.maxHp, 'right', true);
  txt(g, 'VS', 240, 14, '#cdd6ee', 'center', 8);   // VS universel — non traduit
  // income de l'ennemi (sous sa barre, en miroir de celui du joueur)
  txt(g, '+' + ai.income + '/' + CFG.incomeTick + 's', 330, 24, '#bfe7b0', 'right', 7);

  // Bac à sable : bascule du camp contrôlé (J1 ↔ J2). Bouton compact centré sous le « VS ».
  if (w.sandbox) {
    const ctrlLeft = MFUI.controlledSide === 'left', sbw = 90, sbx = 240 - sbw / 2, sby = 22;
    uiBtn(g, sbx, sby, sbw, 14, '🎮 ' + (ctrlLeft ? tr('Joueur 1') : tr('Joueur 2')), {
      center: true, color: '#ffe39a', border: '#ffd24a', action: function () { toggleControlledSide(); },
    });
  }

  // Ressources joueur (haut-gauche)
  txt(g, '◆ ' + ((w.sandbox || spellsDebug(p)) ? '∞' : Math.floor(p.gold)), 6, 5, '#ffd54a', 'left', 9);
  txt(g, '+' + p.income + '/' + CFG.incomeTick + 's', 6, 16, '#bfe7b0', 'left', 7);
  // DEBUG (mode debug) : bouton MAX → bascule god‑mode (sorts max + or illimité)
  if (MFSettings.get('debugMode')) {
    const on = MFSettings.get('debugSpells');
    uiBtn(g, 6, 26, 36, 11, 'MAX', { center: true, color: on ? '#ffd24a' : '#cdd6ee', border: on ? '#ffd24a' : '#7a5cff', action: () => { MFSettings.toggle('debugSpells'); toast(MFSettings.get('debugSpells') ? tr('God‑mode activé') : tr('God‑mode désactivé')); }, tooltip: tr('MAX (debug) : sorts au max + or illimité') });
  }
  // Faveur
  px(g, 70, 7, 64, 6, 'rgba(0,0,0,0.5)'); px(g, 70, 7, 64, 6, '#2a2438');
  px(g, 70, 7, Math.round(64 * p.faveur / faveurMax(p)), 6, '#c98bff');
  txt(g, tr('FAVEUR') + ' ' + Math.floor(p.faveur) + '/' + faveurMax(p) + ' · +' + (Math.round(faveurRegenVal(p) * 10) / 10) + '/s', 70, 15, '#c98bff', 'left', 6);

  // Bouton « Construire » (déploie une grille d'icônes)
  const order = FACTIONS[p.faction].buildOrder;
  uiBtn(g, 4, 251, 92, 16, (MFUI.buildMenu ? '▾ ⚒ ' : '▸ ⚒ ') + tr('Construire'), { center: true, border: MFUI.buildMenu ? '#ffd24a' : '#56688f', color: MFUI.buildMenu ? '#ffd24a' : '#e6edff', action: function () { MFUI.buildMenu = !MFUI.buildMenu; MFUI.selected = null; } });
  if (MFUI.placing) txt(g, tr('Clic = placer · maintenir et glisser = orienter · clic droit/Échap = annuler'), 240, 241, '#9fe0ff', 'center', 7);
  if (MFUI.buildMenu && !MFUI.placing) {
    const cell = 30, cgap = 2, cols = 4, rows = Math.ceil(order.length / cols);
    const gx = 4, gy = 249 - (rows * (cell + cgap) - cgap) - 6;
    px(g, gx - 3, gy - 3, cols * (cell + cgap) - cgap + 6, rows * (cell + cgap) - cgap + 6, 'rgba(10,14,26,0.97)');
    g.strokeStyle = '#56688f'; g.lineWidth = 1; g.strokeRect(gx - 2.5, gy - 2.5, cols * (cell + cgap) - cgap + 5, rows * (cell + cgap) - cgap + 5);
    let hover = -1;
    for (let i = 0; i < order.length; i++) {
      const def = BUILDING_DEFS[order[i]], cl = i % cols, rw = (i / cols) | 0, x = gx + cl * (cell + cgap), y = gy + rw * (cell + cgap);
      const dis = !!buildBlocked(world, p, def.id), hot = MFUI.mx >= x && MFUI.mx <= x + cell && MFUI.my >= y && MFUI.my <= y + cell;
      if (hot) hover = i;
      px(g, x, y, cell, cell, dis ? 'rgba(34,36,48,0.92)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)');
      g.strokeStyle = hot ? '#a9caff' : '#37436b'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      drawBuildIcon2D(g, x, y, cell, def, p.faction, dis);
      txt(g, '' + (i + 1), x + 2, y + 1, '#9fb3d4', 'left', 6);
      txt(g, def.cost + '', x + cell - 2, y + cell - 7, dis ? '#9a7' : '#ffd54a', 'right', 6);
      MFUI.buttons.push({ x: x, y: y, w: cell, h: cell, action: (function (bid) { return function () { startPlacing(bid); }; })(order[i]), disabled: dis });
    }
    if (hover >= 0) drawBuildTooltip2D(g, BUILDING_DEFS[order[hover]], gx, gy - 3);
  }

  // Pouvoir(s) divin(s) — en HAUT À DROITE. Icône + raccourci + coût TOUJOURS visibles ;
  // le nom complet (+ niveau, dégâts, cooldown) passe dans le tooltip — plus de troncature.
  const powers = FACTIONS[p.faction].powers, dx = 398, dw = 78, dh = 14;
  let dyTop = 28;
  for (let idx = 0; idx < powers.length; idx++) {
    if (!powerUnlocked(p, idx)) continue;
    const dy = dyTop, cost = divineCost(p, idx), armed = MFUI.divineMode === idx;
    const isToggle = powers[idx].mode === 'toggle', active = isToggle && p.toggles[idx];
    const ready = active || (p.faveur >= cost && p.powerCd[idx] <= 0);
    const key = idx < 4 ? keyLabel(Keybinds.get('power' + (idx + 1))) : '';
    const lvl = divinePowerLvl(p, idx);
    // Drain réel : Rê monte avec le niveau (raDrain) et ne court que pendant le flux ; les autres bascules = champ statique.
    const drain = (powers[idx].behavior === 'ra_burn') ? Math.round(raDrain(p)) : (powers[idx].drain || 0);
    const drainNote = (powers[idx].behavior === 'ra_burn') ? '\n' + tr('Draine la Faveur seulement en tirant') : '';
    const tip = divineName(p, idx) + (powers[idx].leveled ? ' (' + tr('niv') + ' ' + lvl + '/' + powers[idx].maxLvl + ')' : '')
      + (isToggle
          ? '\n' + (powers[idx].dmg ? divineDmgVal(p, idx) + ' ' + tr('dég.') + '  ·  ' : '') + tr('Drain :') + ' ' + drain + ' ' + tr('Faveur') + '/s' + drainNote
            + '\n' + (active ? tr('Actif — cliquer pour éteindre') : tr('Cliquer pour activer')) + (key ? '  ·  [' + key + ']' : '')
          : '\n' + divineDmgVal(p, idx) + ' ' + tr('dég.') + '  ·  ' + tr('recharge') + ' ' + divineCooldownVal(p, idx).toFixed(0) + 's'
            + '\n' + tr('Coût :') + ' ' + cost + ' ' + tr('Faveur') + (key ? '  ·  [' + key + ']' : ''));
    // fond + bord du bouton (on dessine le contenu nous-mêmes : icône + raccourci + coût)
    const hot = (ready || armed) && MFUI.mx >= dx && MFUI.mx <= dx + dw && MFUI.my >= dy && MFUI.my <= dy + dh;
    const dis = !ready && !armed && !active;
    px(g, dx, dy, dw, dh, active ? 'rgba(96,72,18,0.92)' : dis ? 'rgba(34,36,48,0.88)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
    if (active) { const pulse = 0.55 + 0.45 * Math.sin(gt * 5); g.globalAlpha = pulse; px(g, dx, dy, dw, dh, 'rgba(255,210,74,0.18)'); g.globalAlpha = 1; }
    g.strokeStyle = active ? '#ffd24a' : dis ? '#3a3f52' : armed ? '#ffd24a' : hot ? '#a9caff' : '#7a5cff'; g.lineWidth = active ? 2 : 1; g.strokeRect(dx + (active ? 1 : 0.5), dy + (active ? 1 : 0.5), dw - (active ? 2 : 1), dh - (active ? 2 : 1)); g.lineWidth = 1;
    if (armed) { txt(g, tr('ANNULER'), dx + dw / 2, dy + 4, '#ffd24a', 'center', 7); }
    else {
      drawIcon2D(g, powerIcon(powers[idx]), dx + 2, dy + 3, dis ? '#777e94' : '#ffe08a');
      const lbl = (key ? '[' + key + ']' : '') + (powers[idx].leveled ? ' n' + lvl : '');
      txt(g, lbl, dx + 13, dy + 4, dis ? '#777e94' : active ? '#fff0c0' : '#bcd0ff', 'left', 6);
      if (isToggle) txt(g, active ? '◆' + drain + '/s' : tr('ON'), dx + dw - 3, dy + 4, active ? '#ffd54a' : dis ? '#777e94' : '#9fd6a0', 'right', 6);
      else txt(g, '✨' + cost, dx + dw - 3, dy + 4, dis ? '#9a7' : '#ffd54a', 'right', 6);
    }
    if (!isToggle && p.powerCd[idx] > 0) px(g, dx, dy, dw, dh * (p.powerCd[idx] / divineCooldownVal(p, idx)), 'rgba(0,0,0,0.55)');
    registerButton({ x: dx, y: dy, w: dw, h: dh, action: (function (i) { return function () { tryDivineMode(i); }; })(idx), disabled: dis, tooltip: armed ? null : tip });
    // Bouton-icône de CONTRÔLE MANUEL du rayon de Rê (distinct de l'allumage), à gauche du bouton — débloqué au niv 6.
    if (powers[idx].behavior === 'ra_burn' && raManualUnlocked(p)) {
      const mw = 13, mx = dx - mw - 2, my = dy, manual = p.raManual;
      const mhot = MFUI.mx >= mx && MFUI.mx <= mx + mw && MFUI.my >= my && MFUI.my <= my + dh;
      px(g, mx, my, mw, dh, manual ? 'rgba(96,72,18,0.92)' : mhot ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
      g.strokeStyle = manual ? '#ffd24a' : mhot ? '#a9caff' : '#7a5cff'; g.lineWidth = manual ? 2 : 1;
      g.strokeRect(mx + (manual ? 1 : 0.5), my + (manual ? 1 : 0.5), mw - (manual ? 2 : 1), dh - (manual ? 2 : 1)); g.lineWidth = 1;
      drawIcon2D(g, 'aim', mx + 2, my + 3, manual ? '#fff0c0' : '#ffe08a');
      registerButton({ x: mx, y: my, w: mw, h: dh, action: function () { const r = toggleRaManual(world, player()); if (r.ok) Sound.divineToggle('ra_aim', r.manual); else { toast(tr(r.why)); Sound.error(); } },
        tooltip: tr('Contrôle manuel') + ' [Maj+A]' + '\n' + (manual ? tr('Actif — cliquer pour repasser en auto') : tr('Cliquer pour viser manuellement')) });
    }
    dyTop += dh + 2;
  }

  // Dashboard d'information (panneau bas — HUD non compressé). Le marqueur de sélection sur
  // l'entité est dessiné dans l'overlay monde (drawWorldOverlays2D).
  if (MFUI.selected && !MFUI.selected.dead) drawDashboard2D(g);

  // Bouton flottant « Retour / Annuler » (tactile) — équivaut à Échap / clic droit.
  if (MFUI.touch) {
    const bs = 18, bx = VIEW.w - bs - 4, by = 4;
    const hot = MFUI.mx >= bx && MFUI.mx <= bx + bs && MFUI.my >= by && MFUI.my <= by + bs;
    px(g, bx, by, bs, bs, hot ? 'rgba(74,98,150,0.96)' : 'rgba(24,34,58,0.92)');
    g.strokeStyle = hot ? '#a9caff' : '#56688f'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
    // pictogramme : flèche de retour (boucle + pointe)
    const cx = bx + bs / 2, cy = by + bs / 2, r = bs * 0.26;
    g.strokeStyle = '#e6edff'; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.arc(cx + r * 0.2, cy, r, Math.PI * 0.55, Math.PI * 1.9); g.stroke();
    const hx = cx + r * 0.2 + Math.cos(Math.PI * 0.55) * r, hy = cy + Math.sin(Math.PI * 0.55) * r;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx - r * 0.6, hy - r * 0.4); g.moveTo(hx, hy); g.lineTo(hx + r * 0.1, hy - r * 0.75); g.stroke();
    g.lineWidth = 1; g.lineCap = 'butt';
    registerButton({ x: bx, y: by, w: bs, h: bs, action: backOrCancel, tooltip: tr('Retour / Annuler') });
  }

  // Toast
  if (MFUI.toastT > 0) {
    g.globalAlpha = Math.min(1, MFUI.toastT); txt(g, MFUI.toastMsg, 240, 232, '#ffd0d0', 'center', 8); g.globalAlpha = 1;
  }

  // Tooltip (dessiné en dernier, au-dessus de tout) avec délai d'apparition anti-scintillement.
  updateHoverTimer();
  // tactile : un appui maintenu (MFUI.touchHold) court-circuite le délai ; sinon délai anti-scintillement.
  if (MFUI.hover && MFUI.hover.tooltip && (MFUI.touchHold || MFUI.hoverT >= TOOLTIP_DELAY)) drawTooltip2D(g, MFUI.hover.tooltip, MFUI.mx, MFUI.my);
}
// Met à jour la temporisation du tooltip : remise à zéro si l'on change de bouton survolé.
function updateHoverTimer() {
  const id = MFUI.hover ? (MFUI.hover.x + ',' + MFUI.hover.y) : null;
  if (id !== MFUI.hoverPrev) { MFUI.hoverPrev = id; MFUI.hoverT = 0; }
  else if (id != null) MFUI.hoverT += 1 / 60;   // approx. (la boucle tourne à ~rAF)
}

function rankCol(rank) { return rank === 'legendaire' ? '#ffd24a' : rank === 'mythique' ? '#d4ecff' : '#cdbf9f'; }
// Tronque AU PIXEL (measureText) plutôt qu'au compte de caractères : on ne coupe que ce qui déborde réellement.
function fitTxt2D(g, text, maxW, size) {
  g.font = 'bold ' + size + 'px monospace';
  if (g.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function wrapTxt(g, text, maxW, size) {
  g.font = 'bold ' + size + 'px monospace'; const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function drawSelMarker2D(g, e) {
  const col = e.side === 'left' ? '#7fd2ff' : e.side === 'right' ? '#ff9d6e' : '#ffd24a';
  g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.ellipse(e.x, e.y, 9, 5, 0, 0, 7); g.stroke();
}
// Rectangle de sélection RTS (marquee), dessiné en espace HUD/backbuffer (PAS dans le monde scalé).
function drawMarquee2D(g) {
  if (!marquee2DActive()) return;
  const x = Math.min(Marquee2D.x0, Marquee2D.x1), y = Math.min(Marquee2D.y0, Marquee2D.y1);
  const w = Math.abs(Marquee2D.x1 - Marquee2D.x0), h = Math.abs(Marquee2D.y1 - Marquee2D.y0);
  g.fillStyle = 'rgba(122,92,255,0.16)';      // voile violet/accent du HUD
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#9fc4ff'; g.lineWidth = 1; // bordure nette bleu doux
  g.strokeRect(x + 0.5, y + 0.5, w, h);
}
function drawDivineTarget2D(g) {
  const p = player(), x = MFUI.wx, y = MFUI.wy, R = powerDef(p, MFUI.divineMode).radius;
  g.strokeStyle = 'rgba(255,210,74,0.9)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(x, y, R, R * AOE_YSCALE, 0, 0, 7); g.stroke();   // ellipse aplatie Y → disque au sol
  g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
  g.save(); g.translate(x, 0); g.scale(1 / WORLD_SX, 1); txt(g, tr('Choisissez une cible'), 0, y - R * AOE_YSCALE - 9, '#ffd24a', 'center', 7); g.restore();
}
// Calques liés au monde (compressés comme lui) : fantôme de placement, marqueur de sélection, ciblage divin.
function drawWorldOverlays2D(g) {
  g.save(); g.scale(WORLD_SX, 1); g.translate(-MFView2D.panX, 0);   // même cadrage que le monde (pan 2D)
  if (MFUI.placing) drawGhost2D(g);
  for (const e of selectionOf(MFUI)) if (!e.dead) drawSelMarker2D(g, e);
  if (MFUI.divineMode !== null) drawDivineTarget2D(g);
  if (MFUI.abilityMode !== null) drawAbilityTarget2D(g);
  drawRaAimReticle2D(g);
  g.restore();
}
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
/* Libellé de réticule NON compressé (annule WORLD_SX comme drawDivineTarget2D). */
function abilityLabel2D(g, x, y, s, col) { g.save(); g.translate(x, 0); g.scale(1 / WORLD_SX, 1); txt(g, s, 0, y, col || '#dcd0ff', 'center', 7); g.restore(); }
/* Réticule d'une capacité de créature (docs/14 §7/§9) selon la forme de visée (behavior) : ZONE dispersée
 * (Catapulter), CÔNE (Regard pétrifiant), COULOIR (Charge d'Arès), PLEINE CARTE (Trait d'Atalante — dézoom
 * géré par syncAbilityZoom). Dessiné dans l'espace MONDE (déjà scalé par WORLD_SX dans drawWorldOverlays2D). */
function drawAbilityTarget2D(g) {
  const a = activeAbility();
  if (!a) { MFUI.abilityMode = null; return; }   // unité morte / capacité disparue → ferme le mode
  const u = a.unit, cap = a.cap, beh = cap.behavior;
  // halo de l'unité source (commun)
  g.strokeStyle = 'rgba(122,92,255,0.85)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(u.x, u.y, 6, 6 * AOE_YSCALE, 0, 0, 7); g.stroke();

  if (beh === 'trait') {
    // TRAIT D'ATALANTE (docs/14 §9.2) — visée PLEINE CARTE : surligne la créature ennemie la plus proche du curseur.
    const tgt = nearestEnemyCreatureToPoint(u, MFUI.wx, MFUI.wy);
    if (tgt) {
      g.strokeStyle = 'rgba(201,255,214,0.7)'; g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(tgt.x, tgt.y); g.stroke();
      g.strokeStyle = 'rgba(201,255,214,0.98)'; g.beginPath(); g.ellipse(tgt.x, tgt.y - 4, 8, 8 * AOE_YSCALE, 0, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(tgt.x - 5, tgt.y - 4); g.lineTo(tgt.x + 5, tgt.y - 4); g.moveTo(tgt.x, tgt.y - 9); g.lineTo(tgt.x, tgt.y + 1); g.stroke();
      abilityLabel2D(g, tgt.x, tgt.y - 16, tr(cap.nom), '#c9ffd6');
    } else abilityLabel2D(g, MFUI.wx, MFUI.wy - 8, tr(cap.nom) + ' — ' + tr('Choisissez une cible'), '#c9ffd6');
  } else if (beh === 'petrify') {
    // REGARD PÉTRIFIANT (docs/14 §9.6) — CÔNE vers le curseur (angle/portée depuis CFG.gorgone.petrify).
    const gg = (CFG.gorgone && CFG.gorgone.petrify) ? CFG.gorgone.petrify : { coneAngle: 45, portee: cap.portee || 150 };
    const range = (cap.portee != null) ? cap.portee : gg.portee;
    const dx = MFUI.wx - u.x, dy = MFUI.wy - u.y, base = Math.atan2(dy, dx), half = gg.coneAngle * Math.PI / 180, N = 24;
    g.beginPath(); g.moveTo(u.x, u.y);
    for (let i = 0; i <= N; i++) { const th = base - half + 2 * half * i / N; g.lineTo(u.x + Math.cos(th) * range, u.y + Math.sin(th) * range); }
    g.closePath(); g.fillStyle = 'rgba(180,140,220,0.16)'; g.fill(); g.strokeStyle = 'rgba(200,160,224,0.95)'; g.lineWidth = 1; g.stroke();
    abilityLabel2D(g, u.x + Math.cos(base) * range * 0.6, u.y + Math.sin(base) * range * 0.6 - 8, tr(cap.nom));
  } else if (beh === 'charge') {
    // CHARGE D'ARÈS (docs/14 §9.1) — COULOIR de l'unité vers le point visé (largeur/portée depuis CFG.phalange.charge).
    const cc = (CFG.phalange && CFG.phalange.charge) ? CFG.phalange.charge : { width: 18 };
    const portee = abilityRange(u, cap);
    let dx = MFUI.wx - u.x, dy = MFUI.wy - u.y, d = Math.hypot(dx, dy) || 1;
    const dist = Math.min(d, portee), ux = dx / d, uy = dy / d, ex = u.x + ux * dist, ey = u.y + uy * dist, nx = -uy * cc.width, ny = ux * cc.width;
    g.beginPath(); g.moveTo(u.x + nx, u.y + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(ex - nx, ey - ny); g.lineTo(u.x - nx, u.y - ny); g.closePath();
    g.fillStyle = 'rgba(255,150,90,0.15)'; g.fill(); g.strokeStyle = 'rgba(255,180,120,0.95)'; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.ellipse(ex, ey, 4, 4 * AOE_YSCALE, 0, 0, 7); g.stroke();
    abilityLabel2D(g, ex, ey - 8, tr(cap.nom), '#ffcaa0');
  } else {
    // ZONE dispersée (Catapulter) — centre clampé au disque de portée + cercle de DISPERSION (ellipse aplatie = disque au sol).
    const portee = abilityRange(u, cap);
    let dx = MFUI.wx - u.x, dy = MFUI.wy - u.y, d = Math.hypot(dx, dy);
    if (d > portee && d > 0) { const k = portee / d; dx *= k; dy *= k; }
    const ax = u.x + dx, ay = u.y + dy, scatterR = Math.max(abilityScatterRadius(u, cap, ax, ay), cap.aoeRadius || 0);
    g.strokeStyle = 'rgba(122,92,255,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(ax, ay); g.stroke();
    g.strokeStyle = 'rgba(122,92,255,0.95)'; g.beginPath(); g.ellipse(ax, ay, scatterR, scatterR * AOE_YSCALE, 0, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(220,208,255,0.95)'; g.beginPath(); g.moveTo(ax - 5, ay); g.lineTo(ax + 5, ay); g.moveTo(ax, ay - 5); g.lineTo(ax, ay + 5); g.stroke();
    abilityLabel2D(g, ax, ay - scatterR * AOE_YSCALE - 9, tr(cap.nom));
  }
}
/* Dézoom PLEINE CARTE pendant le mode visée du Trait d'Atalante (docs/14 §9.2) — cosmétique (aucun impact sim).
 * Idempotent : sauvegarde/restaure l'état caméra 2D (MFView2D) quel que soit le chemin de sortie. Sur desktop
 * (carte déjà entièrement visible) c'est un no-op ; en mobile/compact il élargit la vue à toute la carte. */
let _abilitySaved2D = null;     // état caméra d'origine (non-null tant qu'engagé OU en cours de restauration)
let _abilityZoomOn2D = false;
const ABILITY_ZOOM_K_2D = 9;    // raideur du tween (cf. version 3D)
function abilityIsFullMap() { if (MFUI.abilityMode === null) return false; const a = activeAbility(); return !!(a && a.cap && a.cap.behavior === 'trait'); }
/* TRAIT D'ATALANTE — flag client de VISÉE (combat-sync, docs/14 §9.2), symétrique de la 3D. Marque l'unité SOURCE
 * (`u.aimingAbility`) tant qu'on vise avec le Trait. PUREMENT VISUEL (aucun impact sim) ; consommé par le rendu 3D. */
let _aimingUnit2D = null;
function syncAbilityAim() {
  let unit = null;
  if (MFUI.abilityMode !== null) { const a = activeAbility(); if (a && a.cap && a.cap.behavior === 'trait') unit = a.unit; }
  if (_aimingUnit2D && _aimingUnit2D !== unit) _aimingUnit2D.aimingAbility = false;
  if (unit) unit.aimingAbility = true;
  _aimingUnit2D = unit;
}
function syncAbilityZoom(dt) {
  const full = abilityIsFullMap();
  if (full && !_abilityZoomOn2D) {                              // entrée : mémorise l'état, verrouille l'auto-cadrage
    if (_abilitySaved2D === null) _abilitySaved2D = { auto: MFView2D.auto, zoomW: MFView2D.zoomW, panX: MFView2D.panX };
    MFView2D.auto = false; _abilityZoomOn2D = true;
  } else if (!full && _abilityZoomOn2D) { _abilityZoomOn2D = false; }   // sortie : bascule en restauration
  if (_abilitySaved2D === null) return;                        // rien à animer
  const tW = _abilityZoomOn2D ? MAP_W : _abilitySaved2D.zoomW;
  const tX = _abilityZoomOn2D ? 0 : _abilitySaved2D.panX;
  const f = 1 - Math.exp(-ABILITY_ZOOM_K_2D * (dt || 0.016));
  const doneW = Math.abs(tW - MFView2D.zoomW) < 0.5, doneX = Math.abs(tX - MFView2D.panX) < 0.5;
  MFView2D.zoomW = doneW ? tW : MFView2D.zoomW + (tW - MFView2D.zoomW) * f;
  MFView2D.panX  = doneX ? tX : MFView2D.panX + (tX - MFView2D.panX) * f;
  MFView2D.refresh();
  if (!_abilityZoomOn2D && doneW && doneX) { MFView2D.auto = _abilitySaved2D.auto; MFView2D.refresh(); _abilitySaved2D = null; }   // fin de restauration
}
// Réticule de visée manuelle de Rê (borné au cercle de portée, suit p.raAim déjà clampé).
function drawRaAimReticle2D(g) {
  const p = player(); if (!raManualActive(p) || !p.raAim) return;
  const x = p.raAim.x, y = p.raAim.y;
  g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(x, y, 5, 5 * AOE_YSCALE, 0, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x - 2, y); g.moveTo(x + 2, y); g.lineTo(x + 8, y);
  g.moveTo(x, y - 6); g.lineTo(x, y - 2); g.moveTo(x, y + 2); g.lineTo(x, y + 6); g.stroke();
  px(g, x, y, 1, 1, '#fff8d2');
}
function drawSanctuaireDashboard2D(g, e) {
  const P = player(), F = FACTIONS[P.faction], powers = F.powers;
  const X = 2, Y = 150, Wd = 476, Hd = 96;
  px(g, X, Y, Wd, Hd, 'rgba(10,14,26,0.93)');
  g.strokeStyle = '#37436b'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, Wd - 1, Hd - 1);
  txt(g, F.sanctuaire + ' — ' + F.nom, X + 6, Y + 4, '#ffd54a', 'left', 9);
  txt(g, tr('Faveur') + ' ' + Math.floor(P.faveur) + '/' + faveurMax(P) + ' · ' + tr('régén') + ' ' + (Math.round(faveurRegenVal(P) * 10) / 10) + '/s', X + 6, Y + 16, '#c98bff', 'left', 7);
  txt(g, '[Échap] ' + tr('fermer'), X + Wd - 6, Y + 4, '#5a688c', 'right', 7);
  const cA = X + 6, cB = X + 168, cC = X + 332;
  txt(g, tr('POUVOIRS'), cA, Y + 29, '#7fa8e0', 'left', 7);
  let ay = Y + 38;
  for (let i = 0; i < powers.length; i++) {
    const pw = powers[i], lvl = divinePowerLvl(P, i), unl = powerUnlocked(P, i);
    const tier = (pw.behavior === 'foudre' && lvl >= 3) ? ' ' + tr('Crit') : '';   // Foudre : éclair critique (rouge) dès le niv 3
    const lk = (!unl && pw.reqLvl) ? ' (' + tr('Foudre') + ' n' + pw.reqLvl + ')' : '';   // débloqué par le niveau de la Foudre
    // icône colorée si débloqué, grisée sinon ; nom COMPLET (la colonne est assez large)
    drawIcon2D(g, powerIcon(pw), cA, ay - 1, unl ? '#ffe08a' : '#5a5e70');
    txt(g, divineName(P, i) + (pw.leveled ? ' n' + lvl : '') + lk, cA + 11, ay, unl ? '#dcd0ff' : '#7a7e94', 'left', 7); ay += 9;
    if (unl) { txt(g, '  ' + divineDmgVal(P, i) + 'dg ' + divineCooldownVal(P, i).toFixed(0) + 's ' + divineCost(P, i) + '✨' + tier, cA + 11, ay, '#9fb3d4', 'left', 6); ay += 11; }
  }
  txt(g, tr('AMÉLIORATIONS'), cB, Y + 29, '#7fa8e0', 'left', 7);
  let by = Y + 39; const bw = 152;
  function up(track, label, color, tip) {
    const m = divineUpMaxed(P, track), c = divineUpCost(P, track);
    uiBtn(g, cB, by, bw, 11, m ? label + ' ' + tr('MAX') : label + ' ◆' + c, { disabled: m || P.gold < c, color: color, border: '#7a5cff', tooltip: tip, action: function () { const r = upgradeDivine(world, P, track); if (r.ok) Sound.upgrade(); else { toast(r.why); Sound.error(); } } });
    by += 13;
  }
  up('power', '⚡ ' + tr('Puiss.→n') + (divinePowerLvl(P, 0) + 1), '#ffd24a');
  up('cooldown', '⏳ ' + tr('Cooldown'), '#9fe0ff');
  // la régén de Faveur étant proportionnelle à la Faveur max, l'upgrade augmente aussi la régén
  const favNextRegen = divineUpMaxed(P, 'faveur') ? null : Math.round(CFG.faveurRegenPct * (faveurMax(P) + CFG.faveurUp.step) * 10) / 10;
  up('faveur', '✨ ' + tr('Faveur') + ' +' + CFG.faveurUp.step, '#c98bff',
    tr('Faveur max') + ' +' + CFG.faveurUp.step + '\n' + tr('régén') + ' : ' + (Math.round(faveurRegenVal(P) * 10) / 10) + '/s' + (favNextRegen != null ? ' → ' + favNextRegen + '/s' : ''));
  txt(g, tr('DÉBLOQUER'), cC, Y + 29, '#7fa8e0', 'left', 7);
  let uy = Y + 39; const uw = (X + Wd) - cC - 6; let locked = false;
  for (let i = 0; i < powers.length; i++) {
    if (P.unlocked[i]) continue; locked = true;
    const c = powers[i].unlock, dis = P.gold < c;
    // icône + nom complet + coût ; tooltip détaille le pouvoir
    const dy = uy, hot = !dis && MFUI.mx >= cC && MFUI.mx <= cC + uw && MFUI.my >= dy && MFUI.my <= dy + 11;
    px(g, cC, dy, uw, 11, dis ? 'rgba(34,36,48,0.88)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
    g.strokeStyle = dis ? '#3a3f52' : hot ? '#a9caff' : '#3a7ad0'; g.lineWidth = 1; g.strokeRect(cC + 0.5, dy + 0.5, uw - 1, 10);
    drawIcon2D(g, powerIcon(powers[i]), cC + 1, dy + 1, dis ? '#777e94' : '#7dffa0');
    txt(g, powers[i].nom, cC + 11, dy + 2, dis ? '#cc9' : '#7dffa0', 'left', 7);
    txt(g, '◆' + c, cC + uw - 3, dy + 2, dis ? '#cc9' : '#ffd54a', 'right', 7);
    const tip = powers[i].nom + '\n' + (powers[i].dmg ? powers[i].dmg + ' ' + tr('dég.') + ' · ' : '') + tr('recharge') + ' ' + powers[i].cooldown + 's\n' + tr('Débloquer :') + ' ◆' + c;
    registerButton({ x: cC, y: dy, w: uw, h: 11, disabled: dis, tooltip: tip, action: (function (idx) { return function () { const r = unlockPower(world, P, idx); if (r.ok) Sound.upgrade(); else { toast(r.why); Sound.error(); } }; })(i) });
    uy += 13;
  }
  if (!locked) txt(g, tr('Tous débloqués.'), cC, uy, '#9aa6c4', 'left', 7);
}
/* Fiche d'une sélection multiple (docs/01) : composition du groupe + commandes communes des bâtiments alliés (pause : demeures seules). */
function drawGroupDashboard2D(g, list) {
  const rows = groupInfo(list), X = 2, Y = 150, Wd = 476, Hd = 96, perCol = 5;
  px(g, X, Y, Wd, Hd, 'rgba(10,14,26,0.93)');
  g.strokeStyle = '#37436b'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, Wd - 1, Hd - 1);
  txt(g, tr('Sélection multiple') + ' ×' + list.length, X + 6, Y + 4, '#e6edff', 'left', 9);
  txt(g, '[Échap] ' + tr('fermer'), X + Wd - 6, Y + 4, '#5a688c', 'right', 7);
  const max = perCol * 2, shown = rows.length > max ? rows.slice(0, max - 1) : rows;
  for (let i = 0; i < shown.length; i++) {
    const r = shown[i], rx = X + 6 + ((i / perCol) | 0) * 236, ry = Y + 20 + (i % perCol) * 10;
    txt(g, fitTxt2D(g, r.count + '× ' + r.nom + (r.rang ? ' · ' + r.rang : ''), 168, 7), rx, ry, r.rank ? rankCol(r.rank) : '#e6edff', 'left', 7);
    txt(g, Math.round(r.hp) + '/' + r.maxHp, rx + 226, ry, '#9fb3d4', 'right', 6);
  }
  if (shown.length < rows.length) txt(g, '… +' + (rows.length - shown.length), X + 242, Y + 20 + (perCol - 1) * 10, '#9aa6c4', 'left', 7);
  const ds = selectedDemeures(MFUI), bs = selectedBuildings(MFUI); if (!bs.length) return;
  const by = Y + 80, paused = ds.every(b => b.paused), ev = groupEvolveView(world, player(), bs);
  if (ds.length) uiBtn(g, X + 6, by, 150, 12, (paused ? '▶ ' + tr('Reprendre la production') : '⏸ ' + tr('Mettre en pause')) + ' [' + tr('Espace') + ']', { color: paused ? '#ffd24a' : '#e6edff', border: paused ? '#ffd24a' : '#56688f', action: () => { toast(togglePauseAll(ds) ? tr('Production en pause') : tr('Production reprise')); } });
  if (ev.count) {
    const col = ev.rankNum ? rankCol(tierOfRank(ev.rankNum)) : '#e6edff';
    uiBtn(g, X + 166, by, 150, 12, '▲ ' + (ev.rankNum ? rankLabel(ev.rankNum) : tr('Évoluer')) + ' ×' + ev.count + (ev.count < ev.total ? '/' + ev.total : '') + ' ◆' + ev.cost + ' [U]', { disabled: ev.disabled, color: ev.disabled ? '#c98' : col, border: col, action: evolveSelection });
  }
  if (ev.why) txt(g, tr(ev.why), X + (ev.count ? 322 : 166), by + 3, '#c98', 'left', 7);
}
function drawDashboard2D(g) {
  const e = MFUI.selected, list = selectionOf(MFUI);
  if (list.length > 1) { drawGroupDashboard2D(g, list); return; }
  if (e.kind === 'sanctuaire' && e.side === player().side) { drawSanctuaireDashboard2D(g, e); return; }
  const info = getInfo(e);
  const X = 2, Y = 150, Wd = 476, Hd = 96;
  px(g, X, Y, Wd, Hd, 'rgba(10,14,26,0.93)');
  g.strokeStyle = '#37436b'; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, Wd - 1, Hd - 1);
  txt(g, info.titre, X + 6, Y + 4, info.rank ? rankCol(info.rank) : '#e6edff', 'left', 9);
  txt(g, info.sousTitre, X + 6, Y + 16, '#9fb3d4', 'left', 7);
  txt(g, '[Échap] ' + tr('fermer'), X + Wd - 6, Y + 4, '#5a688c', 'right', 7);
  // Badge « Synaspismos actif » (docs/14 §9.1) — icône + réduction en cours sur la face, détail au tooltip.
  const fb = (typeof formationBadge === 'function') ? formationBadge(e) : null;
  if (fb) {
    const bw = fb.spearWall ? 56 : 44, bxp = X + Wd - 6 - bw, byp = Y + 14;
    px(g, bxp, byp, bw, 10, 'rgba(226,200,138,0.18)');
    if (typeof drawIcon2D === 'function') drawIcon2D(g, 'synaspismos', bxp + 1, byp + 1, '#ffd54a');
    txt(g, fb.face, bxp + 10, byp + 2, '#ffe08a', 'left', 7);
    if (fb.spearWall && typeof drawIcon2D === 'function') drawIcon2D(g, 'range', bxp + bw - 9, byp + 1, '#bcd0e8');
    registerButton({ x: bxp, y: byp, w: bw, h: 10, disabled: false, tooltip: fb.tooltip });
  }
  // Recrutement groupé (« muster », docs/07) : stepper compact en haut à droite, pour une DEMEURE du joueur.
  // Icône (mur de formation) + valeur décisive (N ou « off ») + pastilles −/+ ; explication au tooltip.
  if (e.type === 'recruit' && e.side === player().side) {
    const maxN = (typeof CFG !== 'undefined' && CFG.muster) ? CFG.muster.maxSize : 8, ms = e.musterSize | 0;
    const sw = 84, sx = X + Wd - 6 - sw, sy = Y + 15, bh = 12, my0 = sy + 1, bwB = 11;
    px(g, sx, sy, sw, bh, 'rgba(122,92,255,0.14)');
    g.strokeStyle = '#4a4470'; g.lineWidth = 1; g.strokeRect(sx + 0.5, sy + 0.5, sw - 1, bh - 1);
    drawIcon2D(g, 'synaspismos', sx + 1, sy + 2, ms > 0 ? '#c9b6ff' : '#8a8fb0');
    const tip = tr('Sortie groupée') + ' : ' + tr('retient les unités produites puis libère le bloc') + ' (0–' + maxN + ', 0 = ' + tr('sortie normale') + ')';
    registerButton({ x: sx, y: sy, w: 10, h: bh, disabled: false, tooltip: tip });
    const minX = sx + 11, disMinus = ms <= 0, hotM = !disMinus && MFUI.mx >= minX && MFUI.mx <= minX + bwB && MFUI.my >= my0 && MFUI.my <= my0 + 10;
    px(g, minX, my0, bwB, 10, disMinus ? '#222430' : hotM ? '#3a3050' : '#241c34');
    g.strokeStyle = disMinus ? '#3a3f52' : '#6a5a9e'; g.strokeRect(minX + 0.5, my0 + 0.5, bwB - 1, 9);
    drawIcon2D(g, 'minus', minX + 1, my0, disMinus ? '#777e94' : null);
    registerButton({ x: minX, y: my0, w: bwB, h: 10, disabled: disMinus, tooltip: tr('Réduire la taille du bloc'), action: () => { e.musterSize = Math.max(0, (e.musterSize | 0) - 1); } });
    txt(g, ms > 0 ? String(ms) : tr('Off'), sx + 47, sy + 3, ms > 0 ? '#ffe08a' : '#8a8fb0', 'center', 7);
    const plusX = sx + sw - 11 - 1, disPlus = ms >= maxN, hotP = !disPlus && MFUI.mx >= plusX && MFUI.mx <= plusX + bwB && MFUI.my >= my0 && MFUI.my <= my0 + 10;
    px(g, plusX, my0, bwB, 10, disPlus ? '#222430' : hotP ? '#2c5a3e' : '#1a2a20');
    g.strokeStyle = disPlus ? '#3a3f52' : '#4f9e6e'; g.strokeRect(plusX + 0.5, my0 + 0.5, bwB - 1, 9);
    drawIcon2D(g, 'plus', plusX + 1, my0, disPlus ? '#777e94' : null);
    registerButton({ x: plusX, y: my0, w: bwB, h: 10, disabled: disPlus, tooltip: tr('Agrandir le bloc'), action: () => { e.musterSize = Math.min(maxN, (e.musterSize | 0) + 1); } });
  }
  // caractéristiques (2 sous-colonnes groupées défense/mobilité/offense) : icône + valeur ;
  // stats catégorielles (armure/attaque) = glyphe encodant la valeur, libellé en tooltip.
  const ax = X + 6;
  txt(g, tr('CARACTÉRISTIQUES'), ax, Y + 29, '#7fa8e0', 'left', 7);
  const cols2 = layoutStats(info.stats);
  for (let c = 0; c < 2; c++) {
    const sx = ax + c * 78; let sy = Y + 40;
    for (const it of cols2[c]) {
      if (it.group) { txt(g, it.group, sx, sy, '#6f86b0', 'left', 6); sy += 8; continue; }
      const lbl = it.stat[0], over = it.stat[2], adj = it.stat[3], meta = STAT_ICONS[lbl];
      const icon = over && over.icon ? over.icon : (meta ? meta.icon : null);
      const tip = over && over.tooltip ? over.tooltip : ((meta ? (meta.label || lbl) : lbl) + ' : ' + it.stat[1]);
      if (icon) { drawIcon2D(g, icon, sx, sy - 1, '#9fb3d4'); registerButton({ x: sx, y: sy - 1, w: 8, h: 8, disabled: false, tooltip: tip }); }
      else txt(g, lbl, sx, sy, '#8fa0c4', 'left', 7);
      // icône catégorielle ACCOLÉE (armure→PV, attaque→Dégâts) : glyphe + hitbox/tooltip propres
      if (adj && adj.icon) { drawIcon2D(g, adj.icon, sx + 9, sy - 1, '#9fb3d4'); registerButton({ x: sx + 9, y: sy - 1, w: 8, h: 8, disabled: false, tooltip: adj.tooltip }); }
      if (!(over && over.hideValue)) txt(g, '' + it.stat[1], sx + 72, sy, '#e6edff', 'right', 7);
      sy += 8;
    }
  }
  // colonne B : compétences (bâtiments/tours/sanctuaire) OU capacités-icônes (créatures) + recrutement + évolution
  const bx = X + 166;
  let by = Y + 40;
  if (info.competences && info.competences.length) {
    txt(g, tr('COMPÉTENCES'), bx, Y + 29, '#7fa8e0', 'left', 7);
    for (let i = 0; i < info.competences.length; i++) txt(g, '• ' + info.competences[i], bx, by + i * 9, '#cdd6ee', 'left', 7);
    by += info.competences.length * 9 + 3;
  }
  // (Jauges de ressource créature retirées du dashboard : la charge est déjà lisible via l'anneau de
  //  charge autour de l'icône de chaque capacité. La mini-jauge flottante sous l'unité subsiste.)
  // CAPACITÉS de créature : rangée d'icônes cliquables (icône+tooltip, plus de bouton texte)
  if (info.capacites && info.capacites.length) by = drawCreatureCaps2D(g, e, info, bx, by, 124);
  if (info.recrutement) { txt(g, info.recrutement, bx, by, '#bfe7b0', 'left', 7); by += 11; }
  if ((e.type === 'recruit' || e.type === 'tower') && e.side === player().side) {
    const c = canEvolve(world, player(), e);
    if (c && c.ok) { const dis = player().gold < c.cost; uiBtn(g, bx, by, 122, 12, '▲ ' + rankLabel(c.rankNum) + ' ◆' + c.cost + ' [U]', { disabled: dis, color: dis ? '#c98' : rankCol(c.rank), border: rankCol(c.rank), action: evolveSelection }); }
    else if (c && !c.ok) txt(g, tr(c.why), bx, by, '#c98', 'left', 7);
    else txt(g, tr('Rang maximal atteint'), bx, by, '#9aa6c4', 'left', 7);
    // pause / reprise de la production (sous la colonne caractéristiques)
    if (e.type === 'recruit') uiBtn(g, ax, Y + 80, 150, 12, (e.paused ? '▶ ' + tr('Reprendre la production') : '⏸ ' + tr('Mettre en pause')) + ' [' + tr('Espace') + ']', { color: e.paused ? '#ffd24a' : '#e6edff', border: e.paused ? '#ffd24a' : '#56688f', action: () => { e.paused = !e.paused; toast(e.paused ? tr('Production en pause') : tr('Production reprise')); } });
    // DEBUG (mode debug) : sortir immédiatement la prochaine créature (bypass du temps de recrutement)
    if (e.type === 'recruit' && MFSettings.get('debugMode')) {
      uiBtn(g, ax, Y + 80 - 14, 150, 12, '⏩ ' + tr('Sortir maintenant') + ' (debug)', { color: '#e0b3ff', border: '#7a5cff', action: () => { if (forceRecruit(world, e)) { if (typeof Sound !== 'undefined') Sound.spawn(e.side); toast(tr('Créature sortie immédiatement')); } } });
    }
  }
  // achats de caractéristiques primaires (or → +stat, coût escaladant par stat).
  // Panneau 2D très serré : on les place en bas de la colonne C, sous une description raccourcie.
  const upGrid = ((e.type === 'recruit' || e.type === 'tower') && e.side === player().side);
  if (upGrid) {
    // Améliorations compactes : pour chaque stat améliorable, [icône stat][+]. Coût/niveau → tooltip.
    // Deux colonnes de 3 paires, ancrées en bas de la colonne C (gain de place vs grille de boutons larges).
    const guX = X + 300, colW = 84, cellH = 11;
    const guY0 = Y + 80 - 2 * cellH;   // 3 lignes ancrées en bas de colonne C
    txt(g, tr('AMÉLIORATIONS'), guX, guY0 - 8, '#7fa8e0', 'left', 7);
    let n = 0;
    for (let i = 0; i < STAT_UP_LIST.length; i++) {
      const su = STAT_UP_LIST[i];
      const u = canUpgradeStat(world, player(), e, su.key);
      if (!u || !u.ok) continue;
      const col = (n / 3) | 0, row = n % 3; n++;
      const sx = guX + col * colW, sy = guY0 + row * cellH;
      const dis = player().gold < u.cost, lvl = (e.statUp && e.statUp[su.key]) || 0;
      drawIcon2D(g, su.icon, sx, sy, dis ? '#777e94' : '#9fb3d4');   // icône de la stat
      // petit bouton-icône « + » à droite de l'icône de la stat
      const px0 = sx + 11, py0 = sy - 1, ps = 10, hot = !dis && MFUI.mx >= px0 && MFUI.mx <= px0 + ps && MFUI.my >= py0 && MFUI.my <= py0 + ps;
      px(g, px0, py0, ps, ps, dis ? '#222430' : hot ? '#2c5a3e' : '#1a2a20');
      g.strokeStyle = dis ? '#3a3f52' : hot ? '#a9e6c0' : '#4f9e6e'; g.lineWidth = 1; g.strokeRect(px0 + 0.5, py0 + 0.5, ps - 1, ps - 1);
      drawIcon2D(g, 'plus', px0 + 1, py0 + 1, dis ? '#777e94' : null);
      registerButton({ x: px0, y: py0, w: ps, h: ps, disabled: dis, tooltip: su.label + ' (' + tr('niv') + ' ' + lvl + ') → ◆' + u.cost + statHotkeyHint(su.key), action: (function (k) { return function () { const r = upgradeStat(world, player(), e, k); if (r.ok) Sound.upgrade(); else { toast(tr(r.why)); Sound.error(); } }; })(su.key) });
    }
  }
  // description culturelle
  const cx = X + 300;
  txt(g, tr('DESCRIPTION CULTURELLE'), cx, Y + 29, '#7fa8e0', 'left', 7);
  const lines = wrapTxt(g, info.lore, (X + Wd) - cx - 8, 7);
  // pour une demeure améliorable, la grille d'achats occupe le bas de la colonne C → lore raccourci.
  const loreMax = upGrid ? 1 : 7;   // la liste d'améliorations compacte occupe le bas de la colonne C
  for (let i = 0; i < lines.length && i < loreMax; i++) txt(g, lines[i], cx, Y + 40 + i * 9, '#c3cde6', 'left', 7);
}
/* Capacités d'une créature dans le dashboard 2D (docs/14 §7) — panneau étroit (480×270).
 * Pour une créature ALLIÉE, chaque capacité 'activable' devient un bouton-icône (mode visée si prête). */
/* CAPACITÉS de créature (docs/14 §7) : intertitre « CAPACITÉS » + rangée de BOUTONS-ICÔNES (zéro texte
 * sur la face — nom & état dans le tooltip). Icône PLEINE quand prête, ATTÉNUÉE + jauge de charge sous
 * l'icône quand en recharge (cooldown compact). Le clic conserve le comportement : armement du mode
 * visée (enterAbilityMode) pour une capacité ACTIVABLE d'une créature ALLIÉE. Renvoie le Y final. */
function drawCreatureCaps2D(g, e, info, bx, y0, bw) {
  const allied = e.side === MFUI.controlledSide && !e.dead;
  txt(g, tr('CAPACITÉS'), bx, y0, '#7fa8e0', 'left', 7);
  let cx = bx, cy = y0 + 9; const cell = 12, gap = 3;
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
    if (cx + cell > bx + bw) { cx = bx; cy += cell + gap + 2; }   // retour à la ligne si la rangée déborde
    const clickable = isAct && allied, dis = clickable && !cap.ready;
    const armed = clickable && MFUI.abilityMode && MFUI.abilityMode.unit === e && MFUI.abilityMode.abilityId === cap.def.id;   // capacité de visée en cours d'armement
    const lit = clickable && on;   // bascule ALLUMÉE : liseré + fond doré (posture active)
    const hot = clickable && !dis && MFUI.mx >= cx && MFUI.mx <= cx + cell && MFUI.my >= cy && MFUI.my <= cy + cell;
    px(g, cx, cy, cell, cell, dis ? 'rgba(34,36,48,0.88)' : lit ? 'rgba(150,118,40,0.96)' : armed ? 'rgba(90,74,180,0.96)' : hot ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
    g.strokeStyle = clickable ? (dis ? '#3a3f52' : lit ? '#ffd54a' : armed ? '#c9b8ff' : hot ? '#a9caff' : '#7a5cff') : '#56688f'; g.lineWidth = 1; g.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
    drawIcon2D(g, cap.icon, cx + 2, cy + 1, cap.ready ? (lit ? '#fff2c0' : clickable ? '#dcd0ff' : '#cdd6ee') : '#777e94');
    if (lit) px(g, cx + cell - 3, cy + 1, 2, 2, '#ffd54a');   // pastille d'état ON
    if (!cap.ready) { px(g, cx + 1, cy + cell - 2, cell - 2, 1, '#1b2236'); px(g, cx + 1, cy + cell - 2, Math.round((cell - 2) * frac), 1, '#c9a04a'); }   // jauge de charge sous l'icône
    // Action au clic : cible:'self' → cast direct (castAbility) ; sinon → armement du mode visée (réticule).
    registerButton({ x: cx, y: cy, w: cell, h: cell, disabled: dis, tooltip: tip, action: clickable ? (function (u, cp, sf) { return function () {
      if (sf) { const r = castAbility(world, u, cp.def.id, u.x, u.y); if (r.ok) { Sound.divine(); MFUI.abilityMode = null; } else { toast(tr(r.why)); Sound.error(); } }
      else enterAbilityMode(u, cp.def.id);
    }; })(e, cap, self) : undefined });
    cx += cell + gap;
  }
  return cy + cell + 3;
}

/* --- Écrans menu / fin --- */
/* Titre du jeu : bleu ciel dégradé + contour blanc « nuage » (ambiance paradis grec). */
function drawTitle2D(g, x, y, size) {
  g.save();
  g.font = 'bold ' + size + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
  g.lineWidth = Math.max(2, size * 0.10); g.strokeStyle = '#ffffff'; g.strokeText('MYTHS FIGHT', x, y);
  const grad = g.createLinearGradient(0, y, 0, y + size);
  grad.addColorStop(0, '#eaf6ff'); grad.addColorStop(0.5, '#8fd2ff'); grad.addColorStop(1, '#4fb0f0');
  g.fillStyle = grad; g.fillText('MYTHS FIGHT', x, y);
  g.restore();
}
function mfHash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const ORB_FX = 0.343, ORB_FY = 0.200;   // position (fraction de l'image) du centre de la lueur de l'orbe au-dessus de la pyramide
/* Ambiance légère du menu (analytique, sans état) : halo chaud pulsant + rayons + braises.
 * (rx, ry) = source des rayons divins (centre de l'orbe au-dessus de la pyramide). */
function drawMenuAmbiance2D(g, t, rx, ry) {
  const W = VIEW.w, H = VIEW.h;
  g.save();
  g.globalCompositeOperation = 'lighter';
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
  for (let i = 0; i < 22; i++) {
    const dur = 16 + mfHash(i + 99) * 12, off = mfHash(i + 7);
    const p = ((t / dur) + off) % 1, alpha = Math.sin(p * Math.PI) * 0.4;
    if (alpha < 0.01) continue;
    const x = mfHash(i) * W + Math.sin(t * (0.3 + mfHash(i + 13) * 0.4) + off * 6.28) * (4 + mfHash(i + 21) * 8);
    const y = H * (1 - p), sz = 0.6 + mfHash(i + 31) * 1.4;
    g.fillStyle = 'rgba(255,212,120,' + alpha.toFixed(3) + ')';
    g.beginPath(); g.arc(x, y, sz, 0, 7); g.fill();
  }
  g.restore();
}
function drawMenuBg2D(g, scrim) {
  let rx = VIEW.w * ORB_FX, ry = VIEW.h * ORB_FY;   // repli si l'image n'est pas (encore) chargée
  if (menuBg.complete && menuBg.naturalWidth) {
    const s = Math.max(VIEW.w / menuBg.naturalWidth, VIEW.h / menuBg.naturalHeight);
    const w = menuBg.naturalWidth * s, h = menuBg.naturalHeight * s, dx = (VIEW.w - w) / 2, dy = (VIEW.h - h) / 2;
    g.imageSmoothingEnabled = true;        // l'illustration n'est pas du pixel-art
    g.filter = 'brightness(1.22) saturate(1.08)';   // éclaircit l'illustration (ambiance paradis lumineux)
    g.drawImage(menuBg, dx, dy, w, h);
    g.filter = 'none';
    g.imageSmoothingEnabled = false;
    rx = dx + ORB_FX * w; ry = dy + ORB_FY * h;   // source des rayons = orbe, suit le cadrage cover-fit
  } else { px(g, 0, 0, VIEW.w, VIEW.h, '#0c1020'); }
  px(g, 0, 0, VIEW.w, VIEW.h, 'rgba(8,10,22,' + (scrim == null ? 0.3 : scrim) + ')');
  // lavis chaud très léger (additif) pour l'effet « heaven » lumineux
  g.save(); g.globalCompositeOperation = 'lighter'; px(g, 0, 0, VIEW.w, VIEW.h, 'rgba(255,248,228,0.05)'); g.restore();
  drawMenuAmbiance2D(g, gt, rx, ry);
}
function drawMainMenu(g, t) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.14);
  drawTitle2D(g, 240, 28, 28);
  txt(g, tr('Choisissez votre mode de jeu'), 240, 60, '#9fc4ff', 'center', 9);
  for (let i = 0; i < GAME_MODES.length; i++) {
    const md = GAME_MODES[i], y = 84 + i * 26;
    uiBtn(g, 140, y, 200, 20, md.nom + (md.available ? '' : '  — ' + tr('à venir')), {
      center: true, disabled: !md.available,
      color: md.available ? '#ffe39a' : '#777e94', border: md.available ? '#7a5cff' : '#3a3f52',
      action: md.available ? (function (id) { return function () { MFUI.langOpen = false; if (id === 'sandbox') { MFUI.controlledSide = 'left'; MFUI.mode = 'sandbox'; } else { MFUI.mode = 'faction'; } }; })(md.id) : null,
    });
  }
  // boutons Codex & Options côte à côte, en bas de la liste
  const by = 84 + GAME_MODES.length * 26;
  uiBtn(g, 140, by, 98, 20, '📜 ' + tr('Codex'), {
    center: true, color: '#cdd6ee', border: '#56688f',
    action: () => { MFUI.langOpen = false; MFUI.codexFrom = 'menu'; MFUI.mode = 'codex'; },
  });
  uiBtn(g, 242, by, 98, 20, '⚙ ' + tr('Options'), {
    center: true, color: '#cdd6ee', border: '#56688f',
    action: () => { MFUI.langOpen = false; MFUI.optionsFrom = 'menu'; MFUI.mode = 'options'; },
  });
  // toggle rendu 2D / 3D
  const cur = window.MF_RENDER || '2d';
  uiBtn(g, 300, 6, 174, 16, '⇄ ' + (cur === '3d' ? tr('Passer en 2D') : tr('Passer en 3D')), {
    center: true, color: '#9fe0ff', border: '#3a7ad0',
    action: () => { MFUI.langOpen = false; if (window.MF_toggleRenderer) window.MF_toggleRenderer(); },
  });
  txt(g, tr('rendu :') + ' ' + cur.toUpperCase(), 387, 25, '#6a86c8', 'center', 7);
  // widget de langue (globe + code) ancré en bas à droite, avec menu déroulant vers le haut
  drawLangWidget2D(g);
}
/* Glyphe « langue/région » universel : cercle + un méridien (ellipse verticale) + deux parallèles. */
function drawGlobe2D(g, cx, cy, r, col) {
  g.strokeStyle = col; g.lineWidth = 1;
  g.beginPath(); g.arc(cx + 0.5, cy + 0.5, r, 0, Math.PI * 2); g.stroke();                 // contour du globe
  g.beginPath(); g.ellipse(cx + 0.5, cy + 0.5, Math.max(1, r * 0.5), r, 0, 0, Math.PI * 2); g.stroke(); // méridien central
  g.beginPath(); g.moveTo(cx - r + 0.5, cy - r * 0.45 + 0.5); g.lineTo(cx + r + 0.5, cy - r * 0.45 + 0.5); g.stroke(); // parallèle haut
  g.beginPath(); g.moveTo(cx - r + 0.5, cy + r * 0.45 + 0.5); g.lineTo(cx + r + 0.5, cy + r * 0.45 + 0.5); g.stroke(); // parallèle bas
}
/* Code court (2-3 car.) affiché à côté du globe pour la langue active. */
function langShortCode(code) {
  if (code === 'zh') return '中';
  return (code || 'fr').slice(0, 2).toUpperCase();
}
function drawLangWidget2D(g) {
  const bw = 42, bh = 16, bx = VIEW.w - bw - 4, by = VIEW.h - bh - 6;   // bas-droite, marge des bords
  const cur = MFI18N.getLang();
  // menu déroulant (au-dessus du bouton) — dessiné d'abord pour que ses boutons soient testés en priorité
  if (MFUI.langOpen) {
    const rw = 92, rh = 14, n = MFI18N.LANGS.length;
    const ph = n * rh + 4, px0 = bx + bw - rw, py0 = by - ph - 2;
    px(g, px0, py0, rw, ph, 'rgba(8,12,24,0.97)');
    g.strokeStyle = '#7a5cff'; g.lineWidth = 1; g.strokeRect(px0 + 0.5, py0 + 0.5, rw - 1, rh * n + 4 - 1);
    for (let i = 0; i < n; i++) {
      const l = MFI18N.LANGS[i], ry = py0 + 2 + i * rh, on = l.code === cur;
      const hot = MFUI.mx >= px0 && MFUI.mx <= px0 + rw && MFUI.my >= ry && MFUI.my <= ry + rh;
      if (on) px(g, px0 + 1, ry, rw - 2, rh, 'rgba(122,92,255,0.32)');
      else if (hot) px(g, px0 + 1, ry, rw - 2, rh, 'rgba(74,98,150,0.5)');
      txt(g, l.label, px0 + 7, ry + (rh - 7) / 2 + 1, on ? '#ffd54a' : '#e6edff', 'left', 7);
      if (on) txt(g, '✓', px0 + rw - 10, ry + (rh - 7) / 2 + 1, '#ffd54a', 'left', 7);
      registerButton({ x: px0, y: ry, w: rw, h: rh, action: (function (lc) { return function () { MFI18N.setLang(lc); MFUI.langOpen = false; }; })(l.code) });
    }
  }
  // bouton compact : globe + code de la langue active
  const hot = MFUI.mx >= bx && MFUI.mx <= bx + bw && MFUI.my >= by && MFUI.my <= by + bh;
  px(g, bx, by, bw, bh, hot || MFUI.langOpen ? 'rgba(74,98,150,0.96)' : 'rgba(26,36,60,0.92)');
  g.strokeStyle = (hot || MFUI.langOpen) ? '#a9caff' : '#56688f'; g.lineWidth = 1;
  g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  drawGlobe2D(g, bx + 9, by + bh / 2, 5, '#9fe0ff');
  txt(g, langShortCode(cur), bx + 20, by + (bh - 7) / 2 + 1, '#e6edff', 'left', 7);
  registerButton({ x: bx, y: by, w: bw, h: bh, action: () => { MFUI.langOpen = !MFUI.langOpen; }, tooltip: tr('Langue') });
}
/* Volets cohérents des Options (2D). Chaque `rows[]` dessine une ligne (label + contrôle) à (g, lx, y, R). */
function optionPanels2D() {
  return [
    { id: 'interface', title: tr('Interface'), rows: [
      (g, lx, y, R) => { txt(g, tr('Barres de vie (créatures & bâtiments)'), lx, y + 4, '#cdd6ee', 'left', 8); const hb = MFSettings.get('showHealthBars'); uiBtn(g, R - 80, y, 80, 16, hb ? tr('Affichées') : tr('Masquées'), { center: true, color: hb ? '#7dff9b' : '#ff9a8a', border: hb ? '#3a8a4a' : '#8a4a3a', action: () => MFSettings.toggle('showHealthBars') }); },
      (g, lx, y, R) => { txt(g, tr('Rendu graphique'), lx, y + 4, '#cdd6ee', 'left', 8); const cur = window.MF_RENDER || '2d'; uiBtn(g, R - 120, y, 120, 16, cur === '3d' ? tr('3D → passer en 2D') : tr('2D → passer en 3D'), { center: true, color: '#9fe0ff', border: '#3a7ad0', action: () => { if (window.MF_toggleRenderer) window.MF_toggleRenderer(); } }); },
    ] },
    { id: 'sons', title: tr('Sons'), rows: [
      (g, lx, y, R) => { txt(g, tr('Volume du son'), lx, y + 4, '#cdd6ee', 'left', 8); const vp = Math.round(Sound.getVolume() * 100); uiBtn(g, R - 80, y, 16, 16, '–', { center: true, action: () => Sound.setVolume(Sound.getVolume() - 0.1) }); txt(g, vp === 0 ? tr('Coupé') : vp + '%', R - 40, y + 4, vp === 0 ? '#ff9a8a' : '#e6edff', 'center', 8); uiBtn(g, R - 16, y, 16, 16, '+', { center: true, action: () => Sound.setVolume(Sound.getVolume() + 0.1) }); },
      (g, lx, y, R) => { txt(g, tr('Musique du menu'), lx, y + 4, '#cdd6ee', 'left', 8); uiBtn(g, R - 80, y, 80, 16, tr('Thème') + ' ' + (MFSettings.get('menuTheme') || 1), { center: true, color: '#c9b6ff', border: '#7a5cff', action: () => { MFSettings.cycle('menuTheme', [1, 2, 3]); Sound.reloadMenu(); } }); },
    ] },
    { id: 'jeu', title: tr('Jeu'), rows: [
      (g, lx, y, R) => { txt(g, tr('Vitesse de jeu'), lx, y + 4, '#cdd6ee', 'left', 8); uiBtn(g, R - 80, y, 80, 16, '× ' + (MFSettings.get('gameSpeed') || 1), { center: true, color: '#ffe39a', action: () => MFSettings.cycle('gameSpeed', SPEED_STEPS) }); },
      (g, lx, y, R) => { txt(g, tr('Mode debug (outils de dev)'), lx, y + 4, '#cdd6ee', 'left', 8); const dbg = MFSettings.get('debugMode'); uiBtn(g, R - 80, y, 80, 16, dbg ? tr('ACTIVÉ') : tr('Désactivé'), { center: true, color: dbg ? '#ffd24a' : '#9aa6c4', border: dbg ? '#ffd24a' : '#56688f', action: () => MFSettings.toggle('debugMode') }); },
    ] },
    { id: 'raccourcis', title: tr('Raccourcis'), rows: [
      (g, lx, y, R) => { txt(g, tr('Raccourcis clavier'), lx, y + 4, '#cdd6ee', 'left', 8); uiBtn(g, R - 120, y, 120, 16, '⌨ ' + tr('Configurer'), { center: true, color: '#9fe0ff', border: '#3a7ad0', action: () => { MFUI.rebinding = null; MFUI.mode = 'keybinds'; } }); },
    ] },
  ];
}
function drawOptions(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.44);
  if (!MFUI.optPanels) MFUI.optPanels = { interface: true, sons: false, jeu: false, raccourcis: false };
  txt(g, tr('OPTIONS'), 240, 18, '#ffd54a', 'center', 18);
  const lx = 60, R = 420;   // lx = bord gauche des volets ; R = bord droit des contrôles
  let y = 36;
  for (const p of optionPanels2D()) {
    const open = !!MFUI.optPanels[p.id];
    uiBtn(g, lx, y, R - lx, 13, (open ? '▾ ' : '▸ ') + p.title, { color: '#ffd54a', border: '#7a5cff', action: (function (id) { return function () { MFUI.optPanels[id] = !MFUI.optPanels[id]; }; })(p.id) });
    y += 17;
    if (open) { for (const row of p.rows) { row(g, lx, y, R); y += 20; } y += 2; }
  }
  y += 2;
  uiBtn(g, 150, y, 180, 14, tr('Retour'), { center: true, color: '#e6edff', action: () => { MFUI.mode = MFUI.optionsFrom || 'menu'; } });
}
/* Écran dédié à la personnalisation des raccourcis clavier (2D). */
function drawKeybinds(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.5);
  txt(g, tr('RACCOURCIS'), 240, 20, '#ffd54a', 'center', 20);
  txt(g, MFUI.rebinding ? tr('Appuyez sur une touche…') + '  ([Échap] ' + tr('annule') + ')' : tr('Cliquez sur un raccourci pour le réassigner'), 240, 40, '#9fc4ff', 'center', 7);
  // Deux colonnes (480×270 trop court pour une seule) : 6 raccourcis à gauche, le reste à droite.
  const cols = [20, 250], y0 = 58, pitch = 24, perCol = 6;
  for (let i = 0; i < KEYBIND_DEFS.length; i++) {
    const a = KEYBIND_DEFS[i];
    const cx = cols[i < perCol ? 0 : 1];
    const y = y0 + (i < perCol ? i : i - perCol) * pitch;
    txt(g, a.label, cx, y + 4, '#cdd6ee', 'left', 7);
    const capturing = MFUI.rebinding === a.id;
    uiBtn(g, cx + 160, y, 64, 16, capturing ? '…' : keyLabel(Keybinds.get(a.id)), {
      center: true, color: capturing ? '#ffd24a' : '#e6edff', border: capturing ? '#ffd24a' : '#56688f',
      action: (function (id) { return function () { MFUI.rebinding = id; }; })(a.id),
    });
  }
  const y = y0 + perCol * pitch + 6;
  uiBtn(g, 20, y, 120, 16, '↺ ' + tr('Réinitialiser'), { center: true, color: '#ffb0a0', border: '#8a4a3a', action: () => { Keybinds.reset(); MFUI.rebinding = null; } });
  uiBtn(g, 340, y, 120, 16, tr('Retour'), { center: true, color: '#e6edff', action: () => { MFUI.rebinding = null; MFUI.mode = 'options'; } });
  txt(g, tr('Cases [1-8], stats [H/D/C/T/S/V] et [Échap] restent fixes.'), 240, y + 26, '#7c89a8', 'center', 7);
}
/* Codex — hub : 3 entrées (Histoire / Bestiaire / Guide). Extensible (cf. CODEX_ENTRIES). */
function drawCodex(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.44);
  txt(g, tr('CODEX'), 240, 30, '#ffd54a', 'center', 22);
  txt(g, tr('Le savoir des panthéons'), 240, 52, '#9fc4ff', 'center', 8);
  let y = 80;
  for (const ent of CODEX_ENTRIES) {
    uiBtn(g, 120, y, 240, 22, ent.glyph + '  ' + ent.label, {
      center: true, color: '#ffe39a', border: '#7a5cff',
      action: (function (id) {
        return function () {
          if (id === 'bestiaire') { openBestiaireOverlay(); return; }
          MFUI.codexPage = id; MFUI.codexScroll = 0; MFUI.mode = 'codextext';
        };
      })(ent.id),
    });
    txt(g, ent.desc, 240, y + 25, '#9fb3d4', 'center', 7);
    y += 44;
  }
  uiBtn(g, 150, 232, 180, 16, tr('Retour'), { center: true, color: '#e6edff', action: () => { MFUI.mode = MFUI.codexFrom || 'menu'; } });
  txt(g, '[Échap] ' + tr('retour'), 240, 254, '#9aa6c4', 'center', 7);
}
/* Codex — page de texte défilable (Histoire / Guide). Source : CODEX_HISTOIRE / codexGuide(). */
function drawCodexText(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.52);
  const isGuide = MFUI.codexPage === 'guide';
  const lines = isGuide ? codexGuide() : CODEX_HISTOIRE;
  txt(g, isGuide ? tr('GUIDE') : tr('HISTOIRE'), 240, 18, '#ffd54a', 'center', 18);
  // zone de texte clippée + défilement
  const top = 44, bottom = 224, lh = 11;
  const totalH = lines.length * lh;
  const maxScroll = Math.max(0, totalH - (bottom - top));
  MFUI.codexScroll = clamp(MFUI.codexScroll, 0, maxScroll);
  g.save();
  g.beginPath(); g.rect(40, top, 400, bottom - top); g.clip();
  let ty = top - MFUI.codexScroll;
  for (const ln of lines) {
    if (ty > top - lh && ty < bottom) {
      if (typeof ln === 'object') txt(g, ln.h, 56, ty, '#ffd54a', 'left', 8);
      else if (ln !== '') txt(g, ln, 56, ty, '#cdd6ee', 'left', 7);
    }
    ty += lh;
  }
  g.restore();
  // indicateur de défilement
  if (maxScroll > 0) {
    const sbH = Math.max(16, (bottom - top) * (bottom - top) / totalH);
    const sbY = top + (bottom - top - sbH) * (MFUI.codexScroll / maxScroll);
    px(g, 434, top, 3, bottom - top, 'rgba(255,255,255,0.10)');
    px(g, 434, sbY, 3, sbH, '#7a5cff');
  }
  uiBtn(g, 150, 232, 180, 16, tr('Retour'), { center: true, color: '#e6edff', action: () => { MFUI.mode = 'codex'; } });
  txt(g, tr('↑↓ / molette : défiler') + ' · [Échap] ' + tr('retour'), 240, 254, '#9aa6c4', 'center', 7);
}
function drawPause(g) {
  MFUI.buttons.length = 0;
  px(g, 0, 0, VIEW.w, VIEW.h, 'rgba(8,10,22,0.66)');
  txt(g, tr('PAUSE'), 240, 56, '#ffffff', 'center', 24);
  const opts = [
    [tr('Reprendre'), () => { MFUI.mode = 'play'; }],
    ['⚙ ' + tr('Options'), () => { MFUI.optionsFrom = 'pause'; MFUI.mode = 'options'; }],
    [tr('Recommencer'), () => world.sandbox ? startSandbox(world.players.left.faction, world.players.right.faction) : startGame(world.players.left.faction, world.players.right.aiLevel)],
    [tr('Menu principal'), () => { MFUI.mode = 'menu'; }],
  ];
  for (let i = 0; i < opts.length; i++) uiBtn(g, 150, 92 + i * 26, 180, 20, opts[i][0], { center: true, color: '#e6edff', action: opts[i][1] });
  // Sélecteur de thème musical de la faction jouée (si plusieurs variantes existent).
  const fac = player() && player().faction;
  if (fac && Sound.factionThemeCount(fac) > 1) {
    const ty = 92 + opts.length * 26 + 4;
    txt(g, tr('Thème musical'), 240, ty, '#9aa6c4', 'center', 7);
    uiBtn(g, 150, ty + 9, 180, 18, '♪ ' + Sound.factionThemeLabel(fac), { center: true, color: '#c9b6ff', border: '#7a5cff', action: () => { const l = Sound.cycleFactionTheme(fac); if (l) toast(tr('Thème') + ' : ' + l); } });
  }
  txt(g, '[Échap] ' + tr('reprendre'), 240, 230, '#9aa6c4', 'center', 7);
}
function drawFactionMenu(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.34);
  txt(g, tr('CHOISISSEZ VOTRE FACTION'), 240, 14, '#ffd54a', 'center', 12);
  const n = FACTION_MENU_IDS.length, cw = 114, gap = 4, totalW = n * cw + (n - 1) * gap, x0 = (VIEW.w - totalW) / 2, y = 36, h = 178;
  for (let i = 0; i < n; i++) {
    const fid = FACTION_MENU_IDS[i], F = FACTIONS[fid], x = x0 + i * (cw + gap);
    const locked = factionLocked(fid);
    const hot = MFUI.mx >= x && MFUI.mx <= x + cw && MFUI.my >= y && MFUI.my <= y + h;
    px(g, x, y, cw, h, (hot && !locked) ? 'rgba(40,56,92,0.96)' : 'rgba(20,28,50,0.92)');
    g.strokeStyle = locked ? '#4a5570' : (hot ? '#a9caff' : F.accent); g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cw - 1, h - 1);
    txt(g, F.nom, x + cw / 2, y + 6, locked ? '#7c89a8' : F.accent, 'center', 11);
    // Image du Sanctuaire (remplace le nom du sanctuaire + la liste des lignées)
    const sim = sanctuaryImg(fid), ix = x + 5, iy = y + 22, iw = cw - 10, ih = h - 42;
    g.globalAlpha = locked ? 0.32 : 1;
    if (sim && sim.complete && sim.naturalWidth) {
      const r = Math.min(iw / sim.naturalWidth, ih / sim.naturalHeight), dw = sim.naturalWidth * r, dh = sim.naturalHeight * r;
      const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
      g.drawImage(sim, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
      g.imageSmoothingEnabled = sm;
    } else {
      txt(g, F.sanctuaire, x + cw / 2, y + h / 2 - 2, '#9fb3d4', 'center', 8);   // repli tant que la vignette n'est pas chargée
    }
    g.globalAlpha = 1;
    txt(g, '⚡ ' + fitTxt2D(g, F.divine.nom, cw - 14, 7), x + 5, y + h - 12, locked ? '#6b748f' : '#dcd0ff', 'left', 7);
    if (locked) {   // voile + cadenas : faction en cours de développement
      txt(g, '🔒', x + cw / 2, y + h / 2 - 18, '#e6edff', 'center', 18);
      txt(g, tr('VERROUILLÉE'), x + cw / 2, y + h / 2 + 4, '#ffd54a', 'center', 8);
      txt(g, fitTxt2D(g, tr('En développement'), cw - 10, 7), x + cw / 2, y + h / 2 + 18, '#9fb3d4', 'center', 7);
    }
    MFUI.buttons.push({ x: x, y: y, w: cw, h: h, action: locked
      ? () => { toast(tr('Faction en développement — bientôt jouable')); Sound.error(); }
      : () => startGame(fid) });
  }
  // Sélecteur de difficulté (docs/06) — le clic sur une faction lance la partie avec ce niveau d'IA
  txt(g, tr('DIFFICULTÉ'), 240, 218, '#ffd54a', 'center', 8);
  const dn = AI_LEVEL_IDS.length, dbw = 120, dgap = 6, dtot = dn * dbw + (dn - 1) * dgap, dx0 = (VIEW.w - dtot) / 2, dby = 229, dbh = 17;
  for (let i = 0; i < dn; i++) {
    const lid = AI_LEVEL_IDS[i], def = AI_LEVELS[lid], bx = dx0 + i * (dbw + dgap), on = MFUI.difficulty === lid;
    uiBtn(g, bx, dby, dbw, dbh, (on ? '◆ ' : '') + def.nom, {
      center: true, color: on ? '#ffe08a' : '#cdd6ee', border: on ? '#ffd54a' : '#56688f',
      action: () => { MFUI.difficulty = lid; },
    });
  }
  txt(g, aiLevelDef(MFUI.difficulty).desc, 240, 249, '#9fb3d4', 'center', 7);
  txt(g, '[Échap] ' + tr('retour'), 240, 260, '#9aa6c4', 'center', 7);
}
// Écran de choix des factions du Bac à sable : J1 (gauche) et J2 (droite) choisis séparément.
function drawSandboxMenu(g) {
  MFUI.buttons.length = 0;
  drawMenuBg2D(g, 0.34);
  txt(g, tr('BAC À SABLE'), 240, 8, '#ffd54a', 'center', 12);
  txt(g, fitTxt2D(g, tr('Or illimité') + ' · ' + tr('aucune IA') + ' · ' + tr('contrôlez les deux camps [Tab]'), VIEW.w - 12, 7), 240, 24, '#9fc4ff', 'center', 7);
  const n = FACTION_MENU_IDS.length, cw = 110, gap = 4, totalW = n * cw + (n - 1) * gap, x0 = (VIEW.w - totalW) / 2, h = 84;
  const rows = [
    { label: tr('Joueur 1'), key: 'sandboxLeft', y: 46 },
    { label: tr('Joueur 2'), key: 'sandboxRight', y: 46 + h + 22 },
  ];
  for (const row of rows) {
    txt(g, row.label, x0, row.y - 9, '#cdd6ee', 'left', 9);
    for (let i = 0; i < n; i++) {
      const fid = FACTION_MENU_IDS[i], F = FACTIONS[fid], x = x0 + i * (cw + gap), y = row.y;
      const locked = factionLocked(fid), sel = MFUI[row.key] === fid;
      const hot = MFUI.mx >= x && MFUI.mx <= x + cw && MFUI.my >= y && MFUI.my <= y + h;
      px(g, x, y, cw, h, sel ? 'rgba(96,72,18,0.92)' : (hot && !locked) ? 'rgba(40,56,92,0.96)' : 'rgba(20,28,50,0.92)');
      g.strokeStyle = locked ? '#4a5570' : sel ? '#ffd24a' : (hot ? '#a9caff' : F.accent); g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, cw - 1, h - 1);
      txt(g, F.nom, x + cw / 2, y + 4, locked ? '#7c89a8' : F.accent, 'center', 9);
      const sim = sanctuaryImg(fid), ix = x + 5, iy = y + 18, iw = cw - 10, ih = h - 24;
      g.globalAlpha = locked ? 0.32 : 1;
      if (sim && sim.complete && sim.naturalWidth) {
        const r = Math.min(iw / sim.naturalWidth, ih / sim.naturalHeight), dw = sim.naturalWidth * r, dh = sim.naturalHeight * r;
        const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
        g.drawImage(sim, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
        g.imageSmoothingEnabled = sm;
      } else txt(g, F.sanctuaire, x + cw / 2, y + h / 2, '#9fb3d4', 'center', 7);
      g.globalAlpha = 1;
      if (locked) { txt(g, '🔒', x + cw / 2, y + h / 2 - 8, '#e6edff', 'center', 16); txt(g, tr('VERROUILLÉE'), x + cw / 2, y + h - 10, '#ffd54a', 'center', 7); }
      MFUI.buttons.push({ x: x, y: y, w: cw, h: h, action: locked
        ? () => { toast(tr('Faction en développement — bientôt jouable')); Sound.error(); }
        : (function (k, id) { return function () { MFUI[k] = id; }; })(row.key, fid) });
    }
  }
  const ly = rows[1].y + h + 8;
  uiBtn(g, 150, ly, 180, 18, '▶ ' + tr('Lancer la partie'), { center: true, color: '#ffe39a', border: '#7a5cff', action: () => startSandbox(MFUI.sandboxLeft, MFUI.sandboxRight) });
  txt(g, '[Échap] ' + tr('retour'), 240, ly + 24, '#9aa6c4', 'center', 7);
}
function drawOver(g, t) {
  MFUI.buttons.length = 0;
  px(g, 0, 0, VIEW.w, VIEW.h, 'rgba(8,10,22,0.62)');
  const win = world.winner === player().side;
  txt(g, win ? tr('VICTOIRE !') : tr('DÉFAITE'), 240, 64, win ? '#7dff9b' : '#ff6a5a', 'center', 26);
  txt(g, win ? tr('Le Sanctuaire ennemi est tombé.') : tr('Votre Sanctuaire est tombé.'), 240, 98, '#cdd6ee', 'center', 8);
  uiBtn(g, 150, 124, 180, 20, tr('Rejouer'), { center: true, color: '#e6edff', action: () => world.sandbox ? startSandbox(world.players.left.faction, world.players.right.faction) : startGame(world.players.left.faction, world.players.right.aiLevel) });
  uiBtn(g, 150, 150, 180, 20, tr('Menu principal'), { center: true, color: '#e6edff', action: () => { MFUI.mode = 'menu'; } });
}

/* Écran de chargement : affiché tant que le fond du menu n'est pas prêt (tout apparaît ensuite d'un coup). */
function drawLoading2D(g) {
  px(g, 0, 0, VIEW.w, VIEW.h, '#0c1020');
  drawTitle2D(g, 240, 108, 28);
  const cx = 240, cy = 158, r = 10, a0 = (gt * 4) % 6.2832;
  g.strokeStyle = '#7a5cff'; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, a0, a0 + Math.PI * 1.4); g.stroke(); g.lineCap = 'butt';
  txt(g, tr('Chargement…'), 240, 178, '#9fc4ff', 'center', 8);
}

/* --- Boucle principale --- */
function frame(now) {
  let dt = (now - last) / 1000; last = now; if (dt > 0.05) dt = 0.05; gt += dt;

  Sound.musicFor(MFUI.mode, player().faction);   // musique pilotée par l'état du jeu
  // Bruits de combat : panoramique/atténuation selon la portion de couloir visible (MFView2D).
  if (Sound.listen && typeof MFView2D !== 'undefined') Sound.listen(MFView2D.panX + MFView2D.zoomW / 2, MFView2D.zoomW / 2);
  // Éditeur d'équilibrage (Tweakpane) : visible UNIQUEMENT en partie de Bac à sable (idempotent).
  if (window.MFDebugStats) MFDebugStats.setEnabled(MFSettings.get('debugMode') && world.sandbox && (MFUI.mode === 'play' || MFUI.mode === 'pause'));

  if (MFUI.mode === 'play') {
    const sdt = dt * (MFSettings.get('gameSpeed') || 1);
    updateWorld(world, sdt);
    for (const s of ['left', 'right']) { const ap = world.players[s]; if (ap.isAI) updateAI(ap, world, sdt); }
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
  syncAbilityAim();      // Trait d'Atalante : marque le tireur source pendant la visée (flag client, purement visuel — consommé par le rendu 3D)
  canvas.style.cursor = (MFUI.mode === 'play' && MFUI.placing) ? 'none' : 'crosshair';

  // rendu dans le backbuffer (avec screen shake)
  bctx.save();
  bctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (FX.shake > 0.1) bctx.translate((fxr() - 0.5) * FX.shake, (fxr() - 0.5) * FX.shake);
  drawWorld(bctx, world, gt);
  bctx.restore();
  const menuMode = (MFUI.mode === 'menu' || MFUI.mode === 'faction' || MFUI.mode === 'sandbox' || MFUI.mode === 'options' || MFUI.mode === 'keybinds' || MFUI.mode === 'codex' || MFUI.mode === 'codextext');
  if (menuMode && !menuBgLoaded) {
    drawLoading2D(bctx);   // on attend le fond du menu → tout apparaît ensuite simultanément
  } else {
    if (MFUI.mode === 'play') drawWorldOverlays2D(bctx);   // fantôme/sélection/ciblage (compressés comme le monde)
    if (MFUI.mode === 'play' || MFUI.mode === 'over') drawHUD(bctx, world);
    if (MFUI.mode === 'play') drawMarquee2D(bctx);   // rectangle de sélection (au-dessus du HUD, espace backbuffer)
    if (MFUI.mode === 'menu') drawMainMenu(bctx, gt);
    if (MFUI.mode === 'faction') drawFactionMenu(bctx);
    if (MFUI.mode === 'sandbox') drawSandboxMenu(bctx);
    if (MFUI.mode === 'options') drawOptions(bctx);
    if (MFUI.mode === 'keybinds') drawKeybinds(bctx);
    if (MFUI.mode === 'codex') drawCodex(bctx);
    if (MFUI.mode === 'codextext') drawCodexText(bctx);
    if (MFUI.mode === 'pause') drawPause(bctx);
    if (MFUI.mode === 'over') drawOver(bctx, gt);
  }

  // blit scalé en entier
  ctx.fillStyle = '#0c1020'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, VIEW.w, VIEW.h, view.ox, view.oy, VIEW.w * view.scale, VIEW.h * view.scale);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Best-effort : tente de démarrer l'audio ~0,5 s après le chargement. Si le navigateur exige un
// geste (autoplay bloqué), reste suspendu sans bruit et la musique démarrera au 1er clic/touche.
setTimeout(function () { Sound.resume(); }, 500);
