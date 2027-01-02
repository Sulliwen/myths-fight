/* =====================================================================
 * Myths Fight — data.js
 * Constantes d'équilibrage, palettes, données de créatures & bâtiments.
 * (Valeurs de départ — voir docs/02, docs/03, docs/04, docs/05.)
 * ===================================================================== */

/* --- PRNG seedé (déterministe, voir docs/08) --- */
function makeRNG(seed) {
  let s = seed >>> 0;
  return Object.assign(function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }, { at: () => s >>> 0 });   // at(): where the draw stands ; makeRNG(at()) goes on from there (js/resume.js)
}
/* Life bars that overlap on the screen: each moves up until it clears those already placed. w, h: room a bar takes.
 * Compared with the very value that was written, never by subtracting it again: rounding then found the gap a hair too small, and moved the bar to the same place for ever. */
function spreadBars(bars, w, h) {
  bars.sort((a, b) => a.y - b.y || a.x - b.x);
  bars.forEach((bar, n) => {
    for (let moved = true; moved;) {
      moved = false;
      for (let i = 0; i < n; i++) { const o = bars[i], top = o.y - h; if (Math.abs(bar.x - o.x) < w && bar.y > top && bar.y < o.y + h) { bar.y = top; moved = true; } }
    }
  });
  return bars;
}
function rr(rng, a, b) { return a + (b - a) * rng(); }
function ri(rng, a, b) { return Math.floor(rr(rng, a, b + 1)); }

/* --- Lissage d'affichage de la barre de vie (RENDER-ONLY, partagé 2D/3D) --- voir docs/07.
 * La sim peut retirer des PV par paliers (DoT de Rê en chunks de 0,2 s) ou en un gros coup ;
 * pour que la barre « draine » en continu plutôt que par à-coups, on garde une valeur de PV
 * AFFICHÉE (`entity.hpShown`) qui fond progressivement vers `entity.hp` à chaque frame de rendu.
 * - DOWN : lerp framerate-indépendant (catch-up ~0,18 s) borné pour ne jamais passer sous hp.
 * - UP (soin/regen) : on recale instantanément (pas d'animation montante trompeuse).
 * Ne touche jamais hp/maxHp ni la simulation : zéro impact déterminisme. `dt` = temps de RENDU. */
/* Mathematics of the simulation (docs/08 « Même calcul partout »). Browsers may disagree on the last digit of Math.sin, pow, hypot...:
 * enough to pull the two sides of an online duel apart within a minute. These use only + - * / and square roots, the same everywhere.
 * Rules (sim.js, cards.js, ai.js) call SimMath ; drawing may keep Math. */
const SimMath = (function () {
  const PI = Math.PI, TAU = 2 * PI;
  function sin(x) {
    x -= TAU * Math.round(x / TAU); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
    const y = x * x; let s = 1; for (let k = 20; k > 1; k -= 2) s = 1 - s * y / (k * (k + 1));
    return x * s;
  }
  function atan(z) {   // 0 <= z <= 1 ; halved twice, then the series
    if (z === 1) return PI / 4;   // exact: formations compare with 45 degrees
    for (let i = 0; i < 2; i++) z = z / (1 + Math.sqrt(1 + z * z));
    const y = z * z; let s = 0; for (let k = 23; k > 0; k -= 2) s = 1 / k - y * s;
    return 4 * z * s;
  }
  return {
    hypot: (x, y) => Math.sqrt(x * x + y * y), sin: sin, cos: (x) => sin(x + PI / 2),
    atan2: function (y, x) {
      const a = Math.abs(x), b = Math.abs(y); if (!a && !b) return 0;
      let t = b <= a ? atan(b / a) : PI / 2 - atan(a / b); if (x < 0) t = PI - t;
      return y < 0 ? -t : t;
    },
    pow: function (b, n) { let r = 1; for (let i = 0; i < n; i++) r *= b; return r; },   // n: whole and positive (levels bought)
  };
})();

const HP_DRAIN_TAU = 0.09;   // constante de temps (s) ; ~0,18 s pour combler ~86 % d'un trou
function hpShownRatio(e, dt) {
  if (e.hpShown === undefined || e.hpShown < e.hp) { e.hpShown = e.hp; }   // init + snap UP
  else if (e.hpShown > e.hp) {
    const k = 1 - Math.exp(-Math.max(0, dt) / HP_DRAIN_TAU);   // facteur framerate-indépendant
    e.hpShown += (e.hp - e.hpShown) * k;
    if (e.hpShown < e.hp) e.hpShown = e.hp;                     // clamp : jamais sous hp réel
  }
  return e.maxHp > 0 ? e.hpShown / e.maxHp : 0;
}

/* --- BARRE UNIQUE DU PELOTON (Défense ultime, docs/14 §9.1 + docs/07) — RENDER-ONLY, partagé 2D/3D.
 * Quand le carré est formé, le peloton (Champion + escortes) est UNE créature à UN seul pool de PV : la sim expose
 * platoonPool(u) → { hp, maxHp } (null hors carré formé). On réutilise le LISSAGE de hpShownRatio en stockant un
 * objet-barre PERSISTANT sur le chef (L._poolBar) → la barre unique draine comme une barre normale. Renvoie le ratio
 * lissé [0..1], ou null si `u` n'est pas dans un peloton formé. Ne touche jamais la sim. `dt` = temps de RENDU. */
function platoonBarRatio(u, dt) {
  if (typeof platoonPool !== 'function') return null;
  const pool = platoonPool(u);
  if (!pool) return null;
  const L = (u.squad && u.squareOn) ? u : u.squadLeaderRef;   // barre ancrée sur le CHEF (source du pool)
  if (!L) return null;
  let bar = L._poolBar;
  if (!bar) bar = L._poolBar = { hp: pool.hp, maxHp: pool.maxHp, hpShown: pool.hp };
  bar.hp = pool.hp; bar.maxHp = pool.maxHp;
  return hpShownRatio(bar, dt);
}

/* --- Résolution interne (pixel art) — backbuffer ADAPTATIF au ratio d'écran (voir docs/07
 * « Échelle & cadrage mobile »). Référence desktop 16:9 = 480×270 (inchangé). `MFView2D.refresh()`
 * recalcule VIEW.w/VIEW.h pour coller au ratio de l'écran (pas de letterbox en portrait) :
 * paysage → hauteur ancrée à 270, largeur suit ; portrait → largeur ancrée à 480, hauteur suit. */
const VIEW = { w: 480, h: 270 };
const VIEW_WREF = 480, VIEW_HREF = 270;   // référence desktop 16:9

/* --- Longueur du champ de simulation (couloir entre les deux bases) — voir docs/01.
 * MAP_W est l'axe X de la simulation (les bases sont à ses extrémités). Il est découplé
 * de VIEW.w (backbuffer 2D) : le rendu 2D compresse horizontalement pour tout afficher,
 * le rendu 3D mappe ces coordonnées dans le monde et gère zoom + déplacement de caméra. */
const MAP_W = 920;                       // était 480 → couloir ~2× plus long
/* WORLD_SX = compression horizontale du rendu 2D = VIEW.w / (largeur monde visible). Sur desktop la
 * largeur visible = MAP_W (carte entière, pas de pan) → valeur historique. En mobile, `MFView2D` réduit
 * la largeur visible (zoom) et active le PAN horizontal → unités lisibles (cf. docs/07). RECALCULÉ. */
let WORLD_SX = VIEW.w / MAP_W;

/* --- Caméra 2D adaptative (zoom + pan), miroir de la caméra 3D — voir docs/07 « Échelle & cadrage mobile »
 * `zoomW` = largeur monde (sim) visible dans le backbuffer ; `panX` = bord gauche visible (coords sim).
 * Sur desktop : zoomW = MAP_W (carte entière, panX = 0 → aucun changement). En mobile/compact : zoomW
 * réduit pour garder ~TARGET_PXU px-écran par unité monde, et le pan parcourt la longueur du couloir. */
const MFView2D = (function () {
  const TARGET_PXU = 1.5;     // pixels-écran visés par unité monde (réf. desktop ≈ 1,0–1,6) — « à équilibrer »
  const MIN_W = 240;          // largeur monde visible minimale (ne pas trop zoomer)
  const v = { zoomW: MAP_W, panX: 0, auto: true };
  // Recalcule VIEW (backbuffer) au ratio écran + le zoom de la caméra 2D selon largeur d'écran/compacité.
  v.refresh = function (screenW, screenH) {
    screenW = screenW || (typeof window !== 'undefined' ? window.innerWidth : VIEW_WREF);
    screenH = screenH || (typeof window !== 'undefined' ? window.innerHeight : VIEW_HREF);
    const a = screenW / Math.max(1, screenH);
    if (a >= VIEW_WREF / VIEW_HREF) { VIEW.h = VIEW_HREF; VIEW.w = Math.round(VIEW_HREF * a); }  // paysage
    else { VIEW.w = VIEW_WREF; VIEW.h = Math.round(VIEW_WREF / a); }                              // portrait
    // Adapté sur appareil TACTILE (mobile/tablette, paysage compris) ; la formule s'auto-limite (≤ MAP_W)
    // → sur grand écran tactile, zoomW = MAP_W (carte entière) comme sur desktop, sans régression.
    const touch = (typeof MFEnv !== 'undefined' && MFEnv.touch);
    if (v.auto) v.zoomW = touch ? Math.max(MIN_W, Math.min(MAP_W, screenW / TARGET_PXU)) : MAP_W;
    else v.zoomW = Math.max(MIN_W, Math.min(MAP_W, v.zoomW));
    WORLD_SX = VIEW.w / v.zoomW;
    v.clampPan();
    return v;
  };
  // borne le pan pour ne pas sortir du couloir ; recentre quand toute la carte tient (zoomW ≥ MAP_W)
  v.clampPan = function () {
    const maxPan = Math.max(0, MAP_W - v.zoomW);
    v.panX = v.zoomW >= MAP_W ? 0 : (v.panX < 0 ? 0 : v.panX > maxPan ? maxPan : v.panX);
  };
  v.canPan = function () { return v.zoomW < MAP_W - 1; };
  v.panBy = function (dxWorld) { v.panX += dxWorld; v.clampPan(); };
  // cadre sur le camp du joueur au démarrage (gauche → début du couloir, droite → fin)
  v.reset = function (side) { v.auto = true; v.panX = side === 'right' ? MAP_W : 0; v.clampPan(); };
  return v;
})();

/* Aplatissement vertical des zones d'effet circulaires (réticule + grilles d'éclairs) pour qu'un AOE
 * « rond » en simulation apparaisse comme un DISQUE posé au sol. Le mapping sim→rendu est anisotrope :
 * l'axe Y (nord-sud / profondeur) est plus étiré que l'axe X, donc un vrai cercle paraîtrait un ovale
 * vertical. On comprime donc l'étendue Y de l'AOE de ce facteur ≈ sx/sz du rendu 3D (= 0,105/0,18). */
const AOE_YSCALE = 0.58;

/* --- Détection d'environnement (tactile / petit écran), partagé 2D & 3D — voir docs/07 ---
 * MFEnv.touch : appareil tactile (active la couche d'entrées doigt + boutons à l'écran).
 * MFEnv.compact : petit écran (largeur CSS faible) → HUD agrandi pour des cibles ~44 px.
 * Recalculé à la demande (resize) car la largeur change avec l'orientation/le redimensionnement. */
const MFEnv = (function () {
  const COMPACT_MAX_W = 820;   // largeur CSS au-delà de laquelle on reste en HUD desktop (portrait)
  const COMPACT_MAX_H = 560;   // hauteur CSS : un téléphone EN PAYSAGE (large mais bas) est aussi « compact »
  function detectTouch() {
    try {
      return (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
             (typeof window !== 'undefined' && 'ontouchstart' in window);
    } catch (e) { return false; }
  }
  const o = { touch: detectTouch(), compact: false };
  o.refresh = function () {
    const w = (typeof window !== 'undefined') ? (window.innerWidth || 9999) : 9999;
    const h = (typeof window !== 'undefined') ? (window.innerHeight || 9999) : 9999;
    o.touch = detectTouch();
    // « compact » = tactile ET (écran étroit EN LARGEUR — portrait — OU bas EN HAUTEUR — paysage mobile).
    o.compact = o.touch && (w <= COMPACT_MAX_W || h <= COMPACT_MAX_H);
    o.portrait = h >= w;   // exposé pour le cadrage adaptatif (orientation)
    // facteur d'agrandissement du HUD pour le doigt (1 = desktop) ; borné [1 ; 1,45] pour rester lisible
    // sans clipper les panneaux/menus. Calé sur la PLUS PETITE dimension d'écran → vaut aussi en paysage.
    const s = 760 / Math.max(360, Math.min(w, h));
    o.uiScale = o.compact ? (s < 1 ? 1 : s > 1.45 ? 1.45 : s) : 1;
    return o;
  };
  if (typeof window !== 'undefined') o.refresh();
  return o;
})();

/* --- Réglages joueur (persistés, partagés par les rendus 2D et 3D) — voir docs/07 --- */
const SPEED_STEPS = [1, 1.5, 2, 3, 4, 6];   // vitesse de jeu sélectionnable
/* Game time of one frame, cut into equal steps the simulation can take: at ×6 a single step would cover up to 0.3 s and
 * jump over blows and moves. 1/30 s is the step the balance is measured with (tools/equilibre.js). */
const SIM_STEP = 1 / 30;
function simSteps(sdt) { const n = Math.max(1, Math.ceil(sdt / SIM_STEP - 0.05)); return { n: n, dt: sdt / n }; }   // 0.05: a hair over one step stays one step
// Environnement local de dev (localhost/127.0.0.1, hôtes *.local, ou ouverture en file://) vs
// version déployée (Render, domaine public). Sert à choisir des défauts différents (ex. debug).
function isLocalEnv() {
  try {
    if (typeof location === 'undefined') return false;
    if (location.protocol === 'file:') return true;
    const h = location.hostname || '';
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '' || h.endsWith('.local');
  } catch (e) { return false; }
}
const MFSettings = (function () {
  const KEY = 'mythfight_settings';
  const defaults = {
    showHealthBars: true,   // barre de vie des créatures & bâtiments
    gameSpeed: 1,           // multiplicateur de tempo de la simulation (solo)
    debugMode: isLocalEnv(),    // INTERRUPTEUR MAÎTRE des outils de dev (toggle Options, TweakPane en sandbox,
                                // « toutes les cartes dans les decks »). Défaut = ACTIVÉ en local, DÉSACTIVÉ en prod.
    debugTools: false,          // bouton Debug en partie : montre MAX et « sortir maintenant » (docs/07). Coupé au début de chaque partie.
    debugSpells: false,         // GOD‑MODE (sorts illimités/niveau max + or illimité) — activé via le bouton MAX en jeu
                                // (contributeurs et administrateurs, docs/21). Coupé au début de chaque partie.
    menuTheme: 1,           // thème musical du menu : 1 (défaut, liste de quatre pistes), 2 (second seul) ou 3 (réarrangement orchestral du 1) — voir MENU_THEMES
    fogOfWar: false,        // brouillard de guerre, choisi avant la partie (docs/01, rendu 3D) ; lu une fois, au lancement
    allCards: false,        // test : toutes les cartes sont possédées dans l'éditeur de deck (docs/17), option visible en mode debug
    deckSort: 'lignee',     // cartes de l'éditeur de deck : 'lignee' ou 'rang' (js3d/decks-ui.js, docs/07)
    cardSort: 'lignee',     // cartes de la Collection : 'lignee', 'rang', 'nombre' ou 'reunir'
    menuStyle: 'cartes',    // n'est plus lu : l'accueil « Fresque » n'est plus proposé (js/menu-ui.js, docs/07)
    gorgonHush: false,      // le cri des Gorgones est coupé, des deux camps (icône dans la fiche de leur Antre, docs/07) : le son seul, jamais l'effet
    harmonyTold: false,     // le joueur a déjà posé un fragment : plus de rappel en début de partie (docs/01)
    mapSize: 1,             // taille de la petite carte (js3d/war-ui.js, docs/06)
    mapFold: true,          // petite carte repliée : seule sa barre se voit, jusqu'à ce que le joueur la déplie
    hudStyle: 'cartes',     // HUD de la 3D : 'cartes' ou 'bandeau' (js3d/hud-ui.js, docs/07)
    cursor: 'doree',        // curseur sur le champ de bataille, choisi dans les Options (js3d/cursors3d.js, docs/07)
    graphics: 'auto',       // qualité des graphismes 3D : 'auto' (pas encore choisie par le joueur), 'legere', 'moyenne' ou 'haute' (js3d/graphics3d.js, docs/07)
    resolution: 'auto',     // détails, réglés un par un par le joueur ; 'auto' = selon la qualité. Netteté : 'pleine' ou 'reduite'
    shadows: 'auto',        // ombres : 'nettes', 'simples' ou 'sans'
    decor: 'auto',          // décor du terrain : 'complet' ou 'leger' (js3d/land3d.js)
  };
  let s = Object.assign({}, defaults);
  try { const raw = localStorage.getItem(KEY); if (raw) s = Object.assign(s, JSON.parse(raw)); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  /* The tools of the testers (docs/21 « Contributeurs ») answer « off » for everybody else, whatever this browser remembers. allCards: on a draft only, or it would make a real progress of cards nobody won.
   * js/accounts.js is not loaded everywhere (2D, galleries): what it keeps is read there. No localStorage at all: a test. */
  const TOOLS = ['debugMode', 'debugTools', 'debugSpells', 'allCards'];
  function allowed(k) {
    if (typeof localStorage === 'undefined') return true;
    let a = null; try { a = JSON.parse(localStorage.getItem('mythfight_account')); } catch (e) {}
    return !!a && !!a.token && (!!a.admin || a.tester === 1) && (k !== 'allCards' || !!a.draft);
  }
  return {
    get: function (k) { return s[k] && TOOLS.indexOf(k) >= 0 ? allowed(k) : s[k]; },
    set: function (k, v) { s[k] = v; save(); return v; },
    toggle: function (k) { s[k] = !s[k]; save(); return s[k]; },
    cycle: function (k, steps) { const i = steps.indexOf(s[k]); s[k] = steps[(i + 1) % steps.length]; save(); return s[k]; },
  };
})();

/* --- Raccourcis personnalisables (docs/07). Stockés par POSITION physique (`e.code`) → indépendants
 * de la disposition : KeyB = B partout ; KeyQ/W/E/R = la rangée « A Z E R » (AZERTY) / « Q W E R »
 * (QWERTY). Le libellé affiché est résolu via l'API Keyboard Layout (repli = lettre du code).
 * Le son [M], les cases de construction [1-8] et [Échap] restent fixes. */
const KEYBIND_DEFS = [
  { id: 'build',       label: 'Ouvrir la construction',   def: 'KeyB' },
  { id: 'turnDeck',    label: 'Passer au deck suivant',   def: 'KeyF' },
  { id: 'power1',      label: 'Pouvoir divin 1',          def: 'KeyQ' },
  { id: 'power2',      label: 'Pouvoir divin 2',          def: 'KeyW' },
  { id: 'power3',      label: 'Pouvoir divin 3',          def: 'KeyE' },
  { id: 'power4',      label: 'Pouvoir divin 4',          def: 'KeyR' },
  { id: 'power5',      label: 'Pouvoir divin 5',          def: 'KeyT' },
  { id: 'power6',      label: 'Pouvoir divin 6',          def: 'KeyY' },
  { id: 'evolve',      label: 'Évoluer la demeure',       def: 'KeyU' },
  { id: 'move',        label: 'Déplacer une demeure',     def: 'KeyG' },
  { id: 'sacrifice',   label: 'Sacrifier la sélection',   def: 'Delete' },
  { id: 'pauseProd',   label: 'Pause de production',      def: 'Space' },
  { id: 'raAim',       label: 'Visée manuelle de Rê',     def: 'KeyA' },
  { id: 'sandboxSide', label: 'Camp contrôlé (bac à sable)', def: 'Tab' },
  { id: 'levelView',   label: 'Redresser la vue',         def: 'KeyN' },
  { id: 'mute',        label: 'Couper le son',            def: 'KeyM' },
];
const Keybinds = (function () {
  const KEY = 'mythfight_keybinds';
  // an action newer than what was saved gives way when the player already uses its key for something else
  const later = (o) => { for (const a in def) if (!(a in o) && Object.keys(o).some((b) => o[b] === def[a])) s[a] = null; };
  const def = {}; for (const a of KEYBIND_DEFS) def[a.id] = a.def;
  let s = Object.assign({}, def);
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw); s = Object.assign(s, o); later(o); } } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  return {
    get: function (id) { return s[id]; },
    // assigne `code` à `id` ; si une autre action utilisait `code`, on échange (pas d'action orpheline)
    set: function (id, code) { for (const a in s) if (s[a] === code && a !== id) s[a] = s[id]; s[id] = code; save(); },
    reset: function () { s = Object.assign({}, def); save(); },
    actionForCode: function (code) { for (const a in s) if (s[a] === code) return a; return null; },
  };
})();
let _layoutMap = null;
(function () { try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(function (m) { _layoutMap = m; }).catch(function () {}); } catch (e) {} })();
function keyLabel(code) {
  if (!code) return '—';
  if (_layoutMap) { const v = _layoutMap.get(code); if (v) return v.toUpperCase(); }
  const m = /^(?:Key|Digit)(.)$/.exec(code); if (m) return m[1];
  return ({ Space: tr('Espace'), Escape: tr('Échap'), Enter: tr('Entrée'), Tab: 'Tab', Delete: tr('Suppr'), Backspace: '⌫' })[code] || code;
}

/* --- Configuration / tempo (docs/02 : tempo équilibré, raccourci pour le MVP) --- */
const CFG = {
  startGold: 250,
  sandboxGold: 999999,    // or « illimité » en mode Bac à sable (maintenu chaque frame, voir updateWorld)
  incomeBase: 10,         // or de base par tick (rythme Castle Fight, 2026-12-17 : était 12/5 s)
  incomeGrow: 2,          // or de base de plus par tick à chaque minute écoulée, pour les deux camps (docs/02) « à équilibrer »
  incomeTick: 10,         // secondes par tick d'income (Castle Fight : 10 s ; était 5)
  incomeRank: 1,          // or de plus par tick, pour une demeure, à chaque rang au-dessus du premier (docs/02) « à équilibrer »
  faveurMax: 120,         // capacité de Faveur de base (améliorable au Sanctuaire)
  // Régénération de Faveur = POURCENTAGE de la Faveur MAX du joueur (voir docs/02 + faveurRegenVal dans sim.js).
  // Améliorer la Faveur max (faveurLvl au Sanctuaire) augmente donc AUSSI la vitesse de régén (x/s).
  // 0.0667 ≈ 8/120 → conserve la régén de base historique (~8/s au faveurLvl 0). « à équilibrer »
  faveurRegenPct: 0.0667, // fraction de la Faveur max régénérée par seconde
  unitCap: 130,           // borne anti-explosion (perf)
  fog: { sanctuary: 230, building: 120 },   // brouillard de guerre (docs/01) : rayon éclairé par un Sanctuaire (presque toute sa zone) et par un bâtiment « à équilibrer »
  vision: 80,             // champ de vision par défaut (rayon d'acquisition de cible) — voir docs/01
  evolve: { 2: 100, 3: 180, 4: 260, 5: 360, 6: 480, 7: 640 },   // coût PAR DEMEURE pour atteindre ce rang (docs/03) « à équilibrer »
  // Tours de défense (docs/04 §2) : 7 rangs, sans nombre maximal, comme les demeures, route comprise. « à équilibrer »
  // PV et dégâts × RANK_MULT ; portée et cadence montent d'un pas fixe par rang (rang 7 : 110 et 1,09/s).
  tower: {
    rangeStep: 6, atkSpeedStep: 0.04,
    stats: ['hp', 'dmg', 'atkSpeed', 'range'],   // caractéristiques améliorables à l'or (mêmes coûts que statUpgrade)
    scaleStep: 0.05,                             // taille : +5 % par rang (rendu ET emprise sur la route)
    footX: 14, footY: 8, lookAhead: 18,          // sur la route : demi-emprise contournée par les unités, et distance d'anticipation (sim)
    sancClearX: 57,                              // sur la route : distance minimale en X au centre de son Sanctuaire
  },
  // Cartes en partie (docs/18, règles dans js/cards.js). « à équilibrer »
  cards: {
    handMax: 7,                                   // cartes en main au plus
    start: { lignee: 2, terre: 1, ciel: 2 },      // main de départ : lignées garanties, différentes si possible, puis dessus de chaque pioche
    drawEvery: 20,                                // secondes entre deux pioches gratuites
    turnEvery: 30,                                // set de decks : secondes avant de pouvoir tourner de nouveau les pioches « à équilibrer »
    buy: { baseCost: 50, growth: 1.35 },          // pioche payante : prix × growth à chaque achat, sans plafond
    burnRefund: 0.1,                              // carte rendue au destin : part de son prix en or rendue « à équilibrer »
    // Pioche divine : une carte de pouvoir au choix, face visible, à chacune de ces secondes de partie ; posée sur l'un des `slots` emplacements, sans or.
    // Autant de pioches que d'emplacements. Un peuple peut en avoir plus : `altar` dans FACTIONS (Svarga).
    // Rangs d'un pouvoir (décision du concepteur, 2027-01-02) : ranks = seconde de partie avant laquelle une carte de rang I, II, III n'apparaît pas ;
    // most = cartes de rang II et de rang III qu'un deck peut contenir ; un peuple qui a un emplacement de plus en a une de plus à chaque rang.
    divine: { at: [60, 240, 420, 600, 780, 960], slots: 5, ranks: [0, 360, 780], most: [2, 1] },
    powerLevel: 0.2,                              // par niveau de la carte d'un pouvoir au-dessus du premier : part de Faveur et de recharge en moins
    artefactCost: 200,                            // or pour poser un artefact sur une demeure
    // Bienfaits et Fléaux (INFLUENCES) : prix en or ; ward = secondes pendant lesquelles un bâtiment qui sort d'un Fléau ne peut pas en recevoir un autre ;
    // sur une demeure de rang highRank ou plus, un Fléau ne dure que highShare de son temps, pour laisser jouer les hauts rangs.
    influence: { cost: 100, ward: 60, highRank: 6, highShare: 0.5 },
  },
  // Repairs (docs/04 « Réparer »): gold as long as they last. A dwelling or a tower gets back `speed` of its life per second ; from nothing to all its life costs `share` of the gold put into it.
  // A Sanctuary: `temple.hp` per second, at `temple.gold` each. Nothing is repaired for `calm` seconds after a blow. « à équilibrer »
  repair: { speed: 0.01, share: 0.3, calm: 10, temple: { hp: 2, gold: 0.75 } },
  move: { share: 0.04, unit: [42, 24] },    // unit: distance that costs one share, along the road and across it: the same length on the ground
                                        // déplacer une demeure (docs/04 « Déplacer ») : part de l'or investi à payer par largeur de carte parcourue « à équilibrer »
  demolishRefund: 0.5,                                          // part de l'or investi rendue au sacrifice d'un bâtiment « à équilibrer »
  bounty: { 1: 2, 2: 3, 3: 4, 4: 6, 5: 8, 6: 11, 7: 15 },   // or gagné en tuant une créature ennemie, par rang, pour une demeure à 100 or ; en proportion du prix de sa demeure (bountyOf, js/sim.js) « à équilibrer »
  // améliorations du Sanctuaire (payées en or) :
  // Prix fixés pour qu'un joueur ait tout au niveau 3 à la 20e minute avec un tiers de son or (docs/04).
  divineUp: { baseCost: 100, growth: 1.5, cdStep: 0.1, minCd: 8, maxCdLvl: 3 },   // recharge, de tous les pouvoirs
  faveurUp: { baseCost: 100, growth: 1.5, step: 40, maxLvl: 3 },                   // +capacité de Faveur
  regenUp: { baseCost: 100, growth: 1.5, step: 0.15, maxLvl: 3 },                 // régénération de Faveur, part de plus par niveau « à équilibrer »
  powerUp: { baseCost: { 1: 100, 2: 150, 3: 200 }, growth: 1.5, maxLvl: 3 },       // niveaux d'un pouvoir, selon son rang dans son prodige (ou son propre prix, `up.cost`)
  // A god in his own challenge (docs/20) has levels without a ceiling, apart from those of the players: his own damage (else that of his power), damage added by each level, reach of the sunbeam, levels at which he strikes with rank 1, 2, 3.
  god: { dmg: { foudre: 54 }, dmgStep: { foudre: 0.35, thorfall: 0.35, ra_burn: 0.35, vajra: 0.4 }, raRange: 14, ranks: { olympe: [1, 6, 13], asgard: [1, 3, 6] } },
  // Améliorations de caractéristiques par bâtiment — payées en or, par stat. Avec des cartes, elles ne s'achètent pas : ce sont les points placés sur ses cartes (STAT_POINTS).
  // Coût du prochain achat = baseCost × growth^(niveau actuel) ; chaque niveau ajoute step×100 % à la stat. « à équilibrer »
  statUpgrade: {
    baseCost: 60,   // or pour le 1er niveau (0→1)
    growth: 1.5,    // coût ×growth par niveau déjà acheté
    step: 0.06,     // +6 % de la stat par niveau (cumul multiplicatif)
    stats: ['hp', 'dmg', 'atkSpeed', 'range', 'speed', 'vision'],
  },
  sanctuaire: { hp: 1000, armor: 'batiment' },
  buildingArmor: 'batiment',
  // Health of a dwelling (docs/04): at rank 1, more at each rank ; short: in a challenge of the gods and in the introduction, tuned apart.
  // stone: by how much buildings and Sanctuaries divide the blows of a creature of each rank: ×4.4 at rank 7 instead of ×20 (RANK_MULT). « à équilibrer »
  dwelling: { hp: 800, perRank: 60, short: 320 }, stone: { 1: 1, 2: 1.3, 3: 1.6, 4: 2.1, 5: 2.7, 6: 3.5, 7: 4.5 },
  // Twilight of the gods (docs/01), so that every game ends. From `start` seconds on, for each minute: the powers and the towers hurt creatures less
  // (fade, never under floor), and the creatures hurt buildings and Sanctuaries more (crack). « à équilibrer »
  twilight: { start: 1200, fade: 0.08, floor: 0.2, crack: 0.15 },
  // The knell of the gods (docs/01 « Le Glas des dieux »): from `start` seconds on, a bell every `every` seconds opens a phase, four in all. Everything loses life all the time ; each phase strikes one kind hardest.
  // Per second, in each phase: `flat` points, plus `share` of the whole life. The flat part is what makes the sturdiest last longer. shelter: share off the harm to a Sanctuary for `each` of its buildings still standing, `most` at most ; sturdier walls shelter it longer. « à équilibrer »
  knell: { start: 1500, every: 15, tick: 0.5,
    stone: { flat: [25, 20, 20, 20], share: [0.015, 0.015, 0.05, 0.2] },
    flesh: { flat: [0, 8, 8, 8], share: [0.005, 0.03, 0.02, 0.2] },
    temple: { flat: [0, 0, 0, 0], share: [0.004, 0.008, 0.02, 0.06] }, shelter: { each: 0.06, most: 0.6 } },
  // The forge of the gods (docs/02): at any time, gold buys levels (statUpgrade.step each) for the creatures of one dwelling, on top of the points of the deck.
  // Price: `cost`, plus `more` for each level already bought in this characteristic. No end to life and attack ; `max`: beyond it, the gestures of the creatures could not follow. « à équilibrer »
  forge: { stats: ['hp', 'dmg', 'atkSpeed', 'speed'], cost: 60, more: 40, max: { atkSpeed: 5, speed: 5 } },
  siegeLoot: 0.25,   // share of the gold put into a building that goes to those who bring it down (docs/02) « à équilibrer »
  // Harmony of the spheres (docs/01): the sounding object a god dropped, in two fragments. Where one breaks, a sphere of sound sweeps the enemy creatures away, whatever their rank.
  // at: shares of the health of the Sanctuary at which a fragment kept there breaks ; wake: seconds before a fragment that was moved can break ; charge: it tinkles before the sphere leaves ;
  // radius: of the sphere, sim units ; spread: seconds to reach it. « à équilibrer »
  harmony: { at: [0.5, 0.25], wake: 10, charge: 0.45, radius: 230, spread: 1.1 },
  // Pouvoirs divins : une liste de trois nombres donne la valeur aux niveaux 1, 2 et 3 (atLevel, js/sim.js).
  // Tsunami (Colère de Poséidon) — vague balayant le couloir. « à équilibrer »
  // reach : part de la route parcourue, par niveau ; seule la vague du dernier niveau touche le Sanctuaire ennemi
  // px/s · demi-épaisseur · dégâts magiques du choc · part de la vie maximale perdue à l'arrivée · étourdissement à l'arrivée (s) · distance d'arrêt devant le Sanctuaire ennemi · écart entre deux rangs emportés · dégâts au Sanctuaire
  // A bolt of the Orage or of the Tempête of Zeus strikes this many creatures at full strength ; under a larger crowd, the same damage is shared between them all. Not in the introduction nor in the trials of the gods. « à équilibrer »
  strikeCrowd: 2,
  // The gods do not win alone (docs/04): share of its health below which no divine power brings a Sanctuary or a building: creatures finish them. Not in the introduction nor in the trials of the gods. « à équilibrer »
  godsSpare: { sanctuary: 0.25, building: 0.1 },
  tsunami: { reach: [0.2, 0.6, 1], speed: 280, thickness: 16, hit: 20, hurt: 0.1, stun: 1, gate: 30, row: 7, sancDmg: 40 },
  // Thor's hammer (docs/05, Asgard): power cost = price of the shortest throw, + farCost at the longest. `radius` of the power = electric arc.
  // Planted: a discharge every sparkMin to sparkMax seconds (random), within sparkR ; its lightning is that of thorchain.
  mjolnir: { farCost: 110, minDist: 120, maxDist: 840, halfW: 10, laneReach: 26, arcFrac: 0.5, flyMin: 0.6, flyMax: 1.2, stay: 8, sparkMin: 0.2, sparkMax: 1, sparkR: 45 },
  // Thor's hammer falling from the sky: seconds of fall, of stun, planted, to rise ; share of its damage per discharge, as magic. thorchain: the same share, jumps, reach of a jump, for the second spell and for the throw.
  thorfall: { fall: 0.5, stun: 1, stay: 3, rise: 0.6, sparkFrac: 0.15 },
  thorchain: { sparkFrac: 0.25, jumps: 5, reach: 90 },
  // Odin's chosen: seconds the Valhalla stays open, places, first rank refused, seconds of fight (from the first enemy met) and at most, speed until then.
  elus: { open: 12, cap: [8, 11, 14], rankOut: 7, fight: 10, life: 25, dash: 2.2, gate: 18 },
  // Indra's vajra: seconds coiled, seconds of fall, share of the wounds given back, health given to allies, push, reach of the click, wounds that half fill the waters.
  vajra: { coil: 5, fall: 0.33, share: 0.5, heal: 0.25, push: 26, slide: 0.3, pick: 45, half: 80 },
  // Agni's pyre: seconds without an offering, growth per offering, widest (width of the road), seconds between two burns, longest life.
  // Shiva's tandava: radius of the fire after 0 to 4 beats, seconds before the first beat, seconds between beats, tolerance around a beat (wide: streamed games lag),
  // seconds without a second hit after a good beat, burn per second and its step, seconds of fire after the last beat, seconds the strongest enemy is pinned by the last beat.
  // moves: figure of each beat, on the whole circle (DANCE, js/sim.js) ; push, slide: how far and how long the gust of his hair drives enemies back.
  // Between the beats, a flurry that quickens while the drum keeps its time: steps per beat after 0 to 4 beats, in the order of `phrase`,
  // swell: everything grows with it, damage of steps and beats, size of the effects and loudness, after 0 to 4 beats (the four beats average 1) ; each on one enemy and those within reach ; blow: damage of each,
  // shove: how far a push or a breath sends them, burn: what a flame leaves on them (damage per second, seconds).
  tandava: { radii: [24, 38, 52, 66, 80], lead: 1.6, period: 1.1, tol: 0.25, rest: 0.3, tick: 0.25, tail: 2.475, pin: 2, moves: ['lame', 'souffle', 'talon', 'final'], push: 10, slide: 0.35,
    steps: [2, 4, 6, 8, 8], swell: [0.5, 0.7, 0.9, 1.1, 1.3], phrase: ['talon', 'lame', 'pousse', 'flamme', 'trident', 'souffle', 'lame'], blow: 2.5, reach: 9, shove: 3, burn: { dps: 2, dur: 1.5 } },
  agni: { left: 6, grow: 3, max: 40, tick: 0.25, life: 45 },
  // Weighing of the heart: seconds of weighing, seconds before the bite, first rank that is only bitten, share of life it loses, seconds a survivor is shaken in her jaws (no move, no attack), least time between two hearts drawn.
  // The scales are a trap: laid and waiting, they cost nothing ; their cost per second only runs while an enemy stands in the zone, and each prey of Ammit costs `sortie` Favour more.
  // stand: where the great scales of ranks II and III stand, before the pyramid. Sorties, bite and shake are the same at the three ranks.
  pesee: { sortie: 15, every: [8, 6.5, 5], rise: 0.58, rankBite: 7, bite: 0.5, shake: 1.45, beat: 0.15, stand: 95 },
  // Rank II, lives: an enemy is devoured once it has inflicted so many times its own life since the power was lit ; rest: least seconds between two preys. Rank III, every: seconds between two preys of the guilty lineage. « à équilibrer »
  pesee_each: { lives: [2, 1.75, 1.5], rest: 2.4 },
  pesee_line: { every: [14, 12, 10] },
  // A creature striking the Sanctuary turns against an enemy creature that hits it: seconds it remembers the blow.
  riposte: 3,
  // Flood of the Nile: speed forward and back, furthest reach, distance of the source, health per second (water, black earth), seconds of black earth, seconds between two heals, speed kept by enemies.
  crue: { speed: 16, back: 200, reach: 700, gate: 18, heal: [0.03, 0.045, 0.06], siltHeal: 0.01, silt: 15, tick: 0.5, slow: 0.65 },
  // Apple of discord: seconds of flight, of quarrel, reach of the click. The radius of the power = who fights for it.
  discorde: { fly: 0.5, last: [6, 7.5, 9], pick: 45 },
  // Fury of Sekhmet: Favour per second added each second, damage added at first, per second of fury and at most, life given back per kill,
  // then her anger when the Favour is gone: seconds, seconds between two bites, share of the life per bite.
  sekhmet: { rise: 1.5, might: 0.2, mightStep: 0.02, mightMax: 0.5, drink: [0.15, 0.22, 0.3], wrath: 1.5, tick: 0.5, bite: 0.08 },
  // Vishnu's three strides: radius of each step, seconds of fall, to place the next one, of holy ground, longest stride, distance kept from the enemy Sanctuary, seconds to push out, speed of the push at the edge.
  vishnou: { radii: [40, 55, 70], fall: 0.35, wait: 6, last: [10, 11, 12], call: 3, stride: 230, gate: 70, slide: 0.4, push: 200 },
  // Weapons of Durga: seconds, allies that melt into the champion, reach of the click, seconds of their run to her, attack speed added by each, share of her blow
  // for the other enemies she strikes at once (one for each ally), how much further than her own reach, share of life left to the allies if she dies.
  durga: { last: [6, 7, 8], allies: [3, 4, 5], pick: 45, join: 0.45, haste: 0.03, share: 0.2, reach: 22, spare: 0.25 },
  // Boon of Brahma: seconds, reach of the click, possible flaws (attack types), least time between two blows shown as refused.
  brahma: { last: [10, 11, 12], pick: 45, flaws: ['tranchant', 'perce', 'contondant', 'magie', 'siege'], beat: 0.15 },
  // Ranks II and III of this wonder: every creature of a zone. last: seconds ; back: share of each blow given back to the one who strikes, per level. « à équilibrer »
  brahma_field: { last: [10, 11, 12] },
  brahma_rod: { last: 12, back: [1, 1.25, 1.5] },
  // Gleipnir: seconds bound, creatures bound, share of a wound passed on, pull and hold in seconds, spread once pulled, share of the way for giants.
  gleipnir: { bound: 6, max: [6, 8, 10], share: [1 / 3, 0.4, 0.5], pull: 0.5, hold: 2, spread: 7, giant: 0.5 },
  // --- Pouvoirs à BASCULE de Khemet (auras à drain de Faveur continu, voir docs/04). « à équilibrer » ---
  // Protection de Rê : rayon solaire AUTO-CIBLANT tiré depuis le centre du Sanctuaire. Tant qu'actif,
  // se TÉLÉGRAPHIE une fois (charge) puis tire un FLUX CONTINU sur l'ennemi le plus proche du Sanctuaire
  // dans la portée — ou, en mode manuel (niv ≥ manualReqLvl), au point visé par le joueur (clampé à la
  // portée). Portée SPHÉRIQUE sol+air autour du Sanctuaire. Machine à états (cf. raPhase dans sim.js) :
  //   · charge (chargeDur) = pur télégraphe INITIAL : ni dégâts ni drain (montée d'énergie au sommet de la
  //     pyramide), jouée seulement à l'entrée en combat (idle → fire). Pas de re-charge entre deux cibles.
  //   · fire = faisceau soutenu SANS durée fixe : DoT continu aux ennemis dans aoeRadius du point visé ET
  //     drain de Faveur, jusqu'à ce qu'il n'y ait PLUS de cible en portée (→ idle) ou que la Faveur soit
  //     épuisée (→ coupure du toggle). Re-ciblage TRANSPARENT (sans re-charge) quand la cible meurt et
  //     qu'une autre est en portée.
  // Dégâts : dps = divineDmgVal(p, 0) interprété en DÉGÂTS PAR SECONDE (≈ 18/s au niv 1, monte sur 13 niveaux),
  // appliqué par petits pas dmgTick (≈ 0,1 s) via un accumulateur (≠ par frame → indépendant du framerate ;
  // évite l'inflation du plancher Math.max(1,…) de damage()). NOTE D'ÉQUILIBRAGE : sans les pauses de re-charge
  // de l'ancien modèle intermittent, le DPS EFFECTIF augmente — « à équilibrer » (non re-nerfé volontairement).
  // Le drain (raDrain) ne court QUE pendant le flux (pas de cible / charge / repos → AUCUN drain : la Faveur
  // se régénère entre les engagements).
  // drainBase 14/s + drainPerLvl 2/s par niveau : à faveurLvl bas le drain dépasse la régén (faveurRegenVal),
  // mais un joueur ayant monté sa Faveur max (régén ∝ max) peut soutenir/compenser le toggle → autonomie qui se
  // resserre quand le pouvoir monte mais s'élargit quand la Faveur max monte.
  // baseRange 210 = |centre Sanctuaire (x=20) → bord avant zone alliée (x~230)| ; +rangePerLvl par niveau.
  // Visée manuelle (niv ≥ manualReqLvl) : le point visé RATTRAPE le curseur avec de la « lourdeur » — on
  // simule l'inertie d'orientation du pyramidion. Taux de rattrapage (1/s) interpolé du déblocage (aimRateBase,
  // lourd) au niveau juste avant l'ultime (aimRateTop, quasi instantané), puis INSTANTANÉ au niveau ultime (maxLvl).
  raProtection: { drainBase: 20, drainPerLvl: 2, chargeDur: 0.5, dmgTick: 0.1, aoeRadius: 34, baseRange: 210, rangePerLvl: 56, manualReqLvl: 2, aimRateBase: 3.5, aimRateTop: 18 },
  // Ranks II and III of the wonder of Ra. perch: the capstone flies to one of the player's towers (speed: sim units per second) ; its beam is that of raProtection.
  // zenith: rise: seconds to climb above the road ; last: seconds of fire per level ; speed: how slowly it follows the player ; drain: Favour per second while it burns (more than any reserve but the greatest can pay) ;
  //   stone: share of its damage on buildings and on the Sanctuary ; tick, beat: seconds between two burns of the creatures, of the stones ; back: seconds to leave the sky ; wide: how far from the middle of the road it may go. « à équilibrer »
  ra_perch: { speed: 110 },
  ra_zenith: { rise: 4, last: [16, 22, 28], speed: 38, drain: 30, stone: 0.5, tick: 0.1, beat: 0.5, back: 1.5, wide: 60 },
  // Bouclier d'Osiris : résistance globale des bâtiments + Sanctuaire (tous types d'attaque). drain 12/s → ~40 s d'autonomie.
  // resist : part retirée aux dégâts des bâtiments et du Sanctuaire au niveau 1, + resistStep par niveau. allies : part retirée aux créatures alliées, par niveau.
  // fire : feu de Rê autour des alliés à partir du niveau `lvl` ; un ennemi au contact de plusieurs alliés ne brûle qu'une fois.
  // toll: Favour each blow on a protected creature, building or Sanctuary costs ; a blow without an attacker (a power) counts once per `every` seconds on each target.
  osiris: { drain: 12, toll: 0.4, every: 0.5, resist: 0.5, resistStep: 0.1, allies: [0, 0.2, 0.3], fire: { lvl: 3, radius: 16, dps: 8, tick: 0.5 } },
  // séparation douce des unités (anti-empilement) — voir docs/01. « à équilibrer »
  // radius < portée de mêlée (≈12) : ne pousse que les unités réellement superposées.
  separation: { radius: 7, strength: 0.5, laneHalf: 16,
    overtake: { look: 20, steer: 0.6 } },   // a creature on the march goes round slower allies: how far ahead it looks (sim units) ; sideways speed, as a share of its own
  // Recrutement groupé (« muster ») par demeure — voir docs/04. « à équilibrer »
  // b.musterSize (0 = off, une unité par cycle = comportement normal ; minSize..maxSize = retient la production
  // puis LIBÈRE le lot d'un coup, étalé en formation déterministe près de la demeure). Générique à toute
  // demeure de recrutement (défaut OFF → aucune régression). maxSize 7 = un groupe de formation complet (4 avant + 3 interstices).
  //   cols     = largeur du bloc (unités par rang, aligné sur formCap de la Phalange).
  //   rowStep  = profondeur (u-sim) entre deux rangs successifs, vers l'avant de la demeure.
  //   stagger  = décalage X d'une colonne sur deux (brise l'alignement → pas de chevauchement au spawn).
  //   minSize  = plus petit groupe : un groupe d'une seule créature ne servirait à rien.
  muster: { minSize: 2, maxSize: 7, cols: 4, rowStep: 16, stagger: 12 },
  // Nichée d'Échidna (docs/14 §9.3) — morsure multiple + tétanie. « à équilibrer »
  //   reach       = marge d'adjacence (u-sim) AU-DELÀ de la portée d'attaque : rayon de sélection des cibles de
  //                 morsure/tétanie autour du chien (adjacence = u.range + reach).
  //   tetanyLeash = « laisse » du statut maintenu (s) : la tétanie expire ce délai après le dernier pas où Cerbère
  //                 mord (→ libérée peu après un changement de cible / une sortie de portée / la mort du chien).
  echidna: { reach: 6, tetanyLeash: 0.25 },
  // ENGEANCE DE LERNE (docs/14 §9.4) — Constriction (Python), + multi-têtes / Repousse / Venin (Hydre). « à équilibrer »
  //   reach     = marge d'adjacence (u-sim) au-delà de la portée d'attaque : rayon pour ENGAGER/MAINTENIR une
  //               constriction autour de la tête du serpent (adjacence = u.range + reach).
  //   leash     = « laisse » (s) des statuts de constriction MAINTENUS (immobilisation/étouffement), rafraîchis
  //               chaque pas par le constricteur → libérés vite si le canal rompt (mort du constricteur).
  //   choke     = par rang de la CIBLE : n = durée (s) de décroissance de cadence → ÉTOUFFEMENT ; m = durée (s)
  //               d'étouffement → MORT (timer létal du socle §9.7). Rang 3 (légendaire) ABSENT = IMMUNISÉ.
  //               L'Hydre divise n ET m par son `rankConstrict.*.chokeDiv` (étouffement/mort 2× plus rapides).
  //   slowFloor = plancher du facteur de cadence en fin de phase 1 (évite un cooldown quasi infini avant l'étouffement).
  //   Hydre : headStart→headMax têtes (5→9) ; maxConstrict canaux simultanés ; repousse au TRANCHANT (headLossChance
  //           → -1 tête, +regrowCount en regrowDelay s, plafond headMax, + heal healFrac × PV max) ; venin (DoT léger).
  lerne: {
    reach: 10, leash: 0.3, slowFloor: 0.05,
    choke: { mortel: { n: 5, m: 5 }, mythique: { n: 7, m: 7 } },   // legendaire absent = immunisé
    headStart: 5, headMax: 9, maxConstrict: 3,
    headLossChance: 0.2, regrowDelay: 5, regrowCount: 2, healFrac: 0.2,
    venom: { dps: 4, dur: 3 },   // filet de poison : DoT léger (magie), rester léger (la constriction reste l'outil de kill)
  },
  // SŒURS GORGONES (docs/14 §9.6) — Le Cri d'Euryale (entrave empilable → racine) + Regard pétrifiant (cône). « à équilibrer »
  //   PROPRE à Olympe (lignée `gorgone`) : rien sur l'archétype ARCH partagé → aucune contamination des autres factions.
  //   Toute la géométrie (angles/portées de cône), les paliers d'empilement et les durées de pétrification vivent ICI.
  gorgone: {
    // LE CRI (Euryale, auto/mana) — onde sonore en CÔNE devant Euryale. Chaque onde AJOUTE un stack d'entrave
    //   (slowMove+slowAttack croissants) ; à `maxStacks` (par rang de la CIBLE) → rooted (peut encore ATTAQUER).
    //   Les stacks décroissent 1 à 1 (stackDecay s chacun) faute de rafraîchissement. Sans kill.
    cri: {
      coneAngle: 55,     // demi-angle du cône (deg) devant Euryale
      portee: 130,       // portée de l'onde (u-sim)
      slowStep: 0.05,    // ralenti ajouté par stack : facteur = max(slowFloor, 1 − stacks×step) sur slowMove ET slowAttack
      slowFloor: 0.75,   // plancher du facteur de ralenti (avant la racine)
      stackDecay: 5.0,   // s avant de perdre 1 stack sans nouvelle onde (doit > cadence de tir du cri, sinon jamais de cumul)
      hardCap: 6,        // plafond dur de stacks (sécurité — ex. légendaire qui empile sans jamais s'enraciner)
      // Par RANG DE LA CIBLE : maxStacks (ondes nécessaires pour enraciner) + canRoot. Rang supérieur = plafond atteint
      //   plus tard (empilement « plus lent ») ; LÉGENDAIRE = ralenti seul, JAMAIS de racine (canRoot false).
      rank: {
        mortel:     { maxStacks: 3, canRoot: true },
        mythique:   { maxStacks: 5, canRoot: true },
        legendaire: { maxStacks: 5, canRoot: false },
      },
    },
    // REGARD PÉTRIFIANT (Méduse, activable/mana) — le regard balaie un CÔNE vers un point visé. Effet par rang de la CIBLE :
    //   mortel → statue LONGUE (rooted+disarmed+immuneRanged+vulnMelee) ; mythique → statue COURTE ; légendaire → PARTIEL
    //   (fort ralenti seul, ni statue ni bris). La statue est inerte aux tirs/magie et ne meurt que BRISÉE en mêlée/siège/tranchant.
    petrify: {
      coneAngle: 45,        // demi-angle du cône du regard (deg)
      portee: 150,          // portée du cône (u-sim) — repli/alignement sur cap.portee
      durMortel: 8.0,       // pétrification LONGUE (s) sur les mortels (statue en AoE)
      durMythique: 3.5,     // pétrification COURTE (s) sur les mythiques
      durLegendaire: 4.0,   // durée de l'effet PARTIEL sur un légendaire
      slowLegendaire: 0.35, // facteur de ralenti (slowMove/slowAttack) d'un légendaire touché (pas de statue, pas de bris)
    },
    // ÉGIDE (Méduse de l'Égide, auto) — bouclier divin sur les alliés proches ; qui les frappe AU CONTACT est pétrifié un instant.
    aegis: { trigger: 60, radius: 60, dur: 3, dr: 0.25,            // ennemi à moins de trigger ; alliés couverts dans radius ; part de dégât retirée
      durMortel: 2.5, durMythique: 1.5, durLegendaire: 2.0, slowLegendaire: 0.5 },   // pétrification courte (mêmes champs que petrify)
  },
  // CYCLOPE (docs/14 §9.5) — Mur cyclopéen (auto, dès le rang 3) : un mur de blocs barre le couloir aux seuls ENNEMIS. « à équilibrer »
  cyclope: {
    wall: { minDist: 24, ahead: 0.5, aheadMin: 18, aheadMax: 40,   // ennemi à plus de minDist ; mur posé à ahead × distance, borné
      half: 5, rise: 0.45, dur: 9, hpMult: 0.8, gap: 60 },         // demi-épaisseur, montée (s), durée (s), PV = part de ceux du Cyclope, écart mini entre deux murs du même camp
  },
  // CHASSERESSES D'ARTÉMIS (docs/14 §9.2) — Esquive (passive, Nymphe/Atalante) + Trait d'Atalante (activable, légendaire).
  //   PROPRE à Olympe (lignée `chasseur`) : rien sur l'archétype ARCH partagé → aucune contamination des autres factions.
  //   traitDmgMult = « dégât massif » du Trait sur une cible LÉGENDAIRE (pas de kill) = round(dmg d'Atalante × mult). Sur
  //   une cible mortelle/mythique le Trait TUE (pas de dégât chiffré). « à équilibrer ».
  //   (Les % d'esquive par rang vivent sur la lignée : `rankDodge`, comme rankBite/rankConstrict.)
  //   CONTRAT DU PROJECTILE SUBLIMÉ (combat-sync, docs/10 & 14 §9.2) : le Trait n'est PLUS un kill instantané au cast.
  //   Séquence = geste de tir (verrou `u.traitLock` = `cap.duration`), flèche décochée à `cap.releaseFrac × duration`
  //   (`world.pendingTraits`), effet DIFFÉRÉ à l'IMPACT de la flèche (marqueur `pr.trait` sur le projectile). Ci-dessous :
  //   vitesse de vol pleine carte + couleurs de la traînée radiante (or solaire d'Artémis). « à équilibrer ».
  chasseresse: {
    // FUREUR DE L'OURSE (auto) : un ennemi à moins de trigger → l'arc est lâché, griffes pendant dur secondes. « à équilibrer »
    fury: { trigger: 26, dur: 5, range: 14, dmgMult: 1.4, rateMult: 1.5, attack: 'tranchant', impactFrac: 0.5 },
    traitDmgMult: 12, traitProjSpeed: 620,
    traitFx: { core: '#fff6d8', glow: '#ffcf5a', trail: '#ffe49a' } },   // éclat blanc-doré : cœur, halo, traînée
  // PHALANGE (docs/14 §9.1) — Synaspismos (passive de formation) + Charge d'Arès (activable, Champion). « à équilibrer »
  //   PROPRE à Olympe (lignée `hoplite`) : rien sur l'archétype ARCH partagé → aucune contamination des autres tanks.
  //   SYNASPISMOS — scan déterministe (sim.js updateFormations) : compte les alliés Phalange (oly_hoplite vivants, même
  //     camp) dans `formRadius` ; u.formCount = min(count, formCap). Bénéficient les seuls porteurs (u.formation).
  //       drPerAlly = réduction de dégât par allié (mur de boucliers) ; drCap = plafond (reste un %, JAMAIS une annulation
  //                   → l'AoE/venin punit encore le regroupement). Appliquée dans damage() (multiplicatif).
  //       spearRangeBonus = portée d'engagement AJOUTÉE (mur de lances) quand un allié Phalange s'interpose vers la cible.
  //   CHARGE D'ARÈS — le Champion fonce en LIGNE (applyChargeAres) et, le long du couloir `chargeWidth` × `portee` :
  //       dmgMult   = dégâts de piétinement (type `attack` de la capacité = Percée) = round(u.dmg × dmgMult) ;
  //       knockback = repousse (déplacement le long de l'axe de charge) des ennemis traversés (u-sim) ;
  //       stunDur   = durée d'étourdissement (rooted+disarmed, statut 'fixed' du socle §9.7).
  phalange: {
    formRadius: 40, formCap: 4, drPerAlly: 0.06, drCap: 0.30, spearRangeBonus: 26,
    charge: { dmgMult: 1.5, width: 18, knockback: 12, stunDur: 1.0, dur: 0.24 },   // dur = durée du DASH (s, « à équilibrer ») : la Charge n'est plus instantanée, le Champion GLISSE le long du couloir sur dur et piétine au passage (docs/14 §9.1)
    // DÉFENSE ULTIME (docs/14 §9.1) — ESCOUADE + BASCULE. Le Champion d'Arès (oly_hoplite légendaire) est PRODUIT avec
    //   une ESCOUADE de `squadCount` Myrmidons (mythiques) liés, disposés en CARRÉ TROUÉ (grille 3×3 sans le centre :
    //   le trou = la place du Champion). Escorte GRATUITE, one-shot (morts non remplacés), unitCap respecté. La capacité
    //   'defense-ultime' est une BASCULE gratuite (u.squareOn) : ON → le Champion rejoint le trou central, le carré se
    //   resserre (tightMul), le peloton gagne une PARADE (chance de blocage) + un ralenti ; OFF → le carré se défait.
    //     squadCount  = nb d'escortes Myrmidon (carré troué = 8 max, cf. SQUAD_SLOTS) ;
    //     blockMortal = PROBABILITÉ que le peloton FORMÉ PARE (annule NET, 0 dégât) une attaque d'un attaquant MORTEL
    //                   (0 = jamais). Une parade n'inflige RIEN (ni pool, ni PV), ne crédite AUCUNE Faveur (les 2 camps) et
    //                   ne déclenche aucun effet de dégât (venin, Repousse) — l'attaque n'a pas eu lieu ; une NON-parade passe à PLEIN dégât ;
    //     blockMythic = PROBABILITÉ de parade face à un attaquant MYTHIQUE (légendaire → 0 ; pouvoir divin / dégât sans
    //                   source-créature → 0 : l'AoE punit le regroupement, contre-jeu) ;
    //     slowMul     = facteur de vitesse du Champion quand le carré est formé (ralenti de posture) ;
    //     rowGap      = profondeur (X, axe d'avance) entre deux rangs du carré ; colGap = largeur (Y) entre deux colonnes ;
    //     leadGap     = avance (X) du Champion DEVANT le centre du carré quand la bascule est OFF ;
    //     tightMul    = facteur d'espacement quand le carré est formé (< 1 = resserré).
    //     sectorHalfAngle = CIBLAGE PAR POSTE (sim.js acquireTarget) : quand le carré est FORMÉ, chaque escorte ne défend
    //       QUE son secteur angulaire (l'azimut vers lequel son poste est tourné, vers l'extérieur ; 8 postes = 8 azimuts
    //       à 45°). Une escorte n'engage un ennemi que si son azimut — mesuré depuis le CENTRE du carré (le chef) — tombe
    //       dans ±sectorHalfAngle (degrés).
    //       45° (retenu) = « TOUT UN CÔTÉ ENGAGE, JAMAIS LE CÔTÉ OPPOSÉ » : un ennemi plein avant (0°) tombe dans les
    //       secteurs des postes à −45°, 0° et +45° → les 3 postes du FRONT le prennent ; le poste arrière-centre (180°)
    //       couvre 135°–225° et ne voit donc JAMAIS l'avant (idem pour les flancs). Les postes d'angle couvrent leur
    //       face ET leur flanc, ce qui est le rôle d'un coin. Baisser à 22.5° = pavage strict (un seul poste par
    //       direction, dégâts très dilués) ; monter au-delà = les côtés commencent à se chevaucher. « à équilibrer ».
    defenseUltime: { squadCount: 8, blockMortal: 0.40, blockMythic: 0.10, slowMul: 0.5, rowGap: 16, colGap: 12, leadGap: 34, tightMul: 0.75, sectorHalfAngle: 45, escortRank: 3 },   // « à équilibrer »
    // RÉALIGNEMENT (sim.js alignFormations) — modèle À CRÉNEAUX déterministe & doux qui compacte les blocs de Phalange. « à équilibrer »
    //   frontMax = nb de CRÉNEAUX de la 1re ligne (largeur du mur). Les frontMax porteurs les plus AVANCÉS vers l'ennemi
    //              tiennent la ligne ; ils sont répartis en Y sur ±laneHalf (espacement DYNAMIQUE 2·laneHalf/(frontMax−1)
    //              → 4 tiennent vraiment, là où l'ancien colGap fixe n'en logeait que ~3). NOTE : formCap=4 sature la DR à
    //              24 % ⇒ 4 en 1re ligne = plafond de DR ; le surplus (rang arrière) apporte le mur de LANCES, pas plus de DR.
    //   groupMax = TAILLE MAX d'un groupe de formation = frontMax + interstices (4 + 3 = 7). Le bloc local est PARTITIONNÉ
    //              en groupes de ≤ groupMax : les 7 plus avancés = groupe 0 (ligne de combat), les 7 suivants = groupe 1
    //              positionné DERRIÈRE (décalé de 2 rangs), etc. Un 8ᵉ porteur n'épaissit PAS un groupe plein : il amorce
    //              le groupe suivant. Défaut = frontMax + (frontMax−1) si absent. NOTE : le bloc de partition reste borné par
    //              formRadius (couplé à la DR) → jusqu'à ~2 groupes tiennent dans un scan ; au-delà (15+ porteurs TRÈS serrés),
    //              le surplus sature derrière le 2ᵉ groupe (jamais dans le groupe 0, qui reste plafonné à 7). Limite assumée du modèle local.
    //   rowGap   = profondeur (X, axe d'avance) entre deux rangs successifs ; un groupe occupe 2 rangs (front + interstices),
    //              le groupe suivant recule de 2·rowGap. Garder 2·rowGap ≲ formRadius pour que le groupe 1 reste dans le scan.
    //   strength = poids de relaxation par frame (fraction de l'écart comblée) ; FAIBLE pour ne pas casser pathing/séparation.
    //   frontEps = MARGE D'HYSTÉRÉSIS (X, axe d'avance) : un porteur déjà en 1re ligne le reste tant qu'un traînard ne le
    //              dépasse pas de plus de frontEps → pas de clignotement des rôles front/arrière au contact.
    //   groupEps = MARGE D'HYSTÉRÉSIS DE GROUPE (X) : un porteur déjà dans un groupe arrière garde une pénalité de rang
    //              −formGroup·groupEps → il s'ENGAGE dans le groupe arrière au lieu de se disputer la dernière place du
    //              groupe avant (anti-oscillation quand des traînards sont agglutinés). Garder ≲ rowGap.
    //   holdMax  = plafond (s) du temps d'ATTENTE d'un porteur de 1re ligne du GROUPE 0 (ralentit son avance pour laisser un
    //              traînard combler un créneau latéral libre). Au-delà, ou si aucun traînard proche, le bloc reprend sa marche → anti-stall.
    //   holdReach= portée (unités-sim) de détection d'un traînard rattrapable qui déclenche l'attente (borne la coalescence).
    //   holdSlow = facteur de vitesse d'avance pendant l'attente (0 = arrêt, 1 = pleine vitesse).
    //   slotEps  = MARGE D'HYSTÉRÉSIS D'ASSIGNATION DE CRÉNEAU (Y) : un porteur GARDE le créneau (1re ligne OU interstice) qu'il
    //              occupait (u.formSlot) et ne le cède à un rival que si celui-ci est plus proche du créneau de PLUS de slotEps
    //              → deux porteurs ne se disputent jamais le même interstice frame après frame (anti-oscillation de la 2ᵉ ligne
    //              d'un bloc serré, docs/14 §9.1). ≈ rayon de séparation ; trop grand = un porteur s'accroche à un créneau lointain.
    align: { frontMax: 4, groupMax: 7, rowGap: 13, strength: 0.06, frontEps: 7, groupEps: 10, slotEps: 6, holdMax: 1.5, holdReach: 60, holdSlow: 0.2 },
  },
};

/* =====================================================================
 * Niveaux d'IA (docs/06) — noms thématiques calqués sur les rangs (docs/03).
 * Ces réglages FONT FOI pour le comportement de l'IA ; ai.js les consomme.
 * « à équilibrer ».
 *   lootSkies  : elle ne laisse piocher dans son deck que tant que le joueur n'a pas ouvert plus de ciels que cela (docs/17 « Butin »).
 *   randomFoe  : son peuple est toujours tiré au sort, le joueur ne peut pas le choisir (docs/06).
 *   difficulty : 1 = 100 % (Mythique, référence). La cadence de construction
 *                est inversement proportionnelle : 50 % → ×2 plus lent, 25 % → ×4.
 *   cardPace   : la même cadence dans une partie avec cartes, si elle diffère. Une carte arrive toutes les 20 s : à 25 % (une action toutes les 10 à 17 s), l'IA jouait tout
 *                ce qu'elle piochait, aussi vite qu'à 100 %. Sans cartes (introduction), difficulty seul compte.
 *   evolve     : rang maximal (1..7) jusqu'où l'IA fait évoluer ses demeures
 *   sanctuary  : améliore-t-elle son Sanctuaire (puissance/cooldown/faveur) ?
 *   cast       : lance-t-elle des pouvoirs divins ? (false → jamais, ex. Débutant)
 *   rhythm     : chances de tenir chaque battement du Danse de Shiva
 *   castMin    : amas minimal d'unités ennemies pour déclencher le pouvoir divin
 *   castWait   : délai de réessai quand aucune cible (s)
 *   castPad    : délai imposé après un lancer de pouvoir (s)
 *   waves      : attaque-t-elle par vagues (docs/06 « Vagues ») ? per = créatures retenues par demeure, en moyenne, avant le départ ; stagger = écart maximal (s) entre le premier et le dernier départ ;
 *                guard = distance de ses bâtiments à laquelle un ennemi fait sortir tout le monde ; think = délai entre deux coups d'œil (s) ; until = instant (s) où elle cesse de retenir, pour que toute partie finisse
 *   points     : points de caractéristique de ses lignées, en part de ceux du joueur (docs/17)
 *   deck       : son deck, dans une partie avec cartes (docs/18) : copies des cartes de rang 1 à 7 pour chacune de ses lignées,
 *                tirées au sort à chaque partie, puis pour sa tour, rangs de son premier prodige, autres pouvoirs (divineRoom cartes au plus), artefacts, Bienfaits et Fléaux de son panthéon ([copies, niveau]). Mêmes règles que le joueur (DECK_RULES).
 * ===================================================================== */
const AI_BUILD_BASE = [2.4, 4.2];   // cadence de construction à 100 % (Mythique) — ai.js la divise par difficulty
const AI_POWER_FROM = 3, AI_POWER_SHARE = 0.4, AI_POWER_MAX = 2;   // rang de demeure à partir duquel l'IA met de côté pour un pouvoir divin, part de son revenu, achats au plus par partie. « à équilibrer »
/* The names shown are not the ids, which are written in the saves of the players: 'debutant' is « Fable », 'mortelle' is « Aventure », 'mythique' is « Épopée ». Since 2027-01-02 they are the size of the tale, and not someone you fight: write « au niveau Épopée », never « l'IA Épopée ». They belong to no people and no longer share the words of the tiers of creatures (Mortel, Mythologique, Divin). */
const AI_LEVELS = {
  debutant: {
    nom: 'Fable', desc: 'Apprentissage (4 %) : très lent, reste au rang Mortel, pas de pouvoir divin.',
    lootSkies: 1, difficulty: 0.25, cardPace: 0.04, evolve: 2, sanctuary: false, cast: false, points: 0.5,
    deck: { lines: [[5, 2, 4, 3], [4, 2, 3, 3], [3, 1, 3, 3]], tower: [2, 1, 1] },   // she stays at ranks 1 and 2: more dwellings
  },
  mortelle: {
    nom: 'Aventure', desc: "Difficulté moyenne (12 %) : s'arrête au premier rang Mythique, lance des pouvoirs divins.",
    difficulty: 0.35, cardPace: 0.12, evolve: 3, sanctuary: false, repairs: true, points: 0.75,
    cast: true, castMin: 8, castWait: 2.0, castPad: 4.0, rhythm: 0.6,   // a big crowd only: her powers are what makes her hard (docs/18)
    deck: { lines: [[5, 2, 4, 3], [4, 2, 3, 3], [3, 1, 3, 3]], tower: [2, 1, 1], ranks: 1, powers: 1, influence: [1, 1] },
  },
  mythique: {
    nom: 'Épopée', desc: 'Difficulté maximale (100 %) : build soutenu, 1 Légendaire, sorts agressifs.',
    randomFoe: true, difficulty: 1.0, evolve: 7, sanctuary: true, repairs: true, points: 1,
    cast: true, castMin: 4, castWait: 1.5, castPad: 4.0, rhythm: 0.85,
    waves: { per: 2, stagger: 15, guard: 40, think: 0.25 },
    deck: { lines: [[4, 3, 4, 2, 2, 1, 1], [3, 2, 2, 2, 1], [2, 1, 2, 2], [1, 1]], tower: [3], ranks: 3, powers: 6, artefacts: 1, influence: [2, 2] },
  },
};
const AI_TOWERS_PRESSED = 2;   // tours qu'une IA débordée pose avant toute autre carte. « à équilibrer »
const AI_REPAIR = { from: 0.6, temple: 0.5, start: 80, stop: 20 };   // an AI repairs one building at a time: below this share of its life, once she has `start` gold ; she stops under `stop`. « à équilibrer »
const AI_FORGE = { keep: 700, each: 3 };   // the Divine AI buys at the forge only what she has above `keep` gold (the price of a rank VII), `each` levels at a time. « à équilibrer »
const AI_CARD_RESERVE = 100;   // or qu'une IA avec cartes garde après une carte payée. « à équilibrer »
const AI_LEVEL_IDS = Object.keys(AI_LEVELS);
const AI_LEVEL_ICONS = { debutant: 'skills/kneel', mortelle: 'creatures', mythique: 'trial' };   // a mortal, a creature, a god (paintIcon)
/* The four tiers of a creature, by first rank: the same pictures, and between the mortal and the creature a face that is no longer quite human. */
const TIER_ICONS = { 1: 'skills/kneel', 3: 'skills/mask', 5: 'creatures', 7: 'trial' };
function tierIcon(rank) { return paintIcon(TIER_ICONS[rank > 6 ? 7 : rank > 4 ? 5 : rank > 2 ? 3 : 1], 'is-tier'); }
/* How a god plays his cards in « Défi des dieux » (TRIALS): a profile of his own, absent from the menu, so that the levels above can change without touching the trials. */
const AI_GOD = {
  difficulty: 0.5, evolve: 4, sanctuary: true, points: 0.75,
  cast: true, castMin: 5, castWait: 2.0, castPad: 4.0, rhythm: 0.6,
  deck: { lines: [[4, 3, 4, 3], [3, 2, 3, 3], [3, 1, 2, 2], [2, 1, 2]], tower: [1] },
};
/* Who takes the seat of a player who left an online match (js/war.js): the middle level as it was before it was made easier, or a lost connection would lose the match for the whole team. */
const AI_STAND_IN = Object.assign({}, AI_LEVELS.mortelle, { cardPace: 0.35 });
const AI_HIDDEN = { dieu: AI_GOD, relais: AI_STAND_IN };
function isAiLevel(id) { return !!(AI_HIDDEN[id] || AI_LEVELS[id]); }
function aiLevelDef(id) { return AI_HIDDEN[id] || AI_LEVELS[id] || AI_LEVELS.mythique; }

/* --- Rangs & niveaux cachés (docs/03 : mécanique signature) --- */
const RANK_ORDER = ['mortel', 'mythique', 'legendaire'];
/* Refonte à 7 rangs (docs/03) : le rang joué est numérique (1..7). Les trois paliers historiques ne servent plus qu'à
 * adresser le contenu encore écrit pour 3 rangs (noms, modèles, capacités), en attendant les 7 stades de chaque lignée. */
const RANK_MAX = 7;
const RANK_TIER_FIRST = { mortel: 1, mythique: 3, mythologique: 5, legendaire: 7 };
function rankNum(rank) { return typeof rank === 'number' ? rank : RANK_TIER_FIRST[rank]; }
function tierOfRank(rank) { const n = rankNum(rank); return n >= 7 ? 'legendaire' : n >= 3 ? 'mythique' : 'mortel'; }
/* Content of a lineage at a rank (docs/03 point 4), from the most precise key to the widest: the exact rank (1..7), then its
 * tier. A lineage written for FOUR tiers (Olympe) adds the key 'mythologique' for ranks 5-6; 'mythique' then means ranks 3-4.
 * Without that key, ranks 5-6 read 'mythique', so the other pantheons keep their three tiers.
 * `u.rank` stays on three values: it is the CATEGORY that rules read on a target (parry, petrification, choke). */
function rankContent(map, rank) {
  if (!map) return undefined;
  const n = rankNum(rank);
  if (map[n] !== undefined) return map[n];
  if ((n === 5 || n === 6) && map.mythologique !== undefined) return map.mythologique;
  return map[tierOfRank(n)];
}
function creatureName(creatureId, rank) { return rankContent(CREATURES[creatureId].nom, rank); }

/* Sélection RTS au cliqué-glissé (marquee) — règle « UNE SEULE unité » partagée 2D/3D (docs/01).
 * `units` = world.units (créatures, pas les bâtiments). `rect` = rectangle écran NORMALISÉ
 * { x0, y0, x1, y1 } (x0≤x1, y0≤y1). `project(u)` projette la position MONDE d'une unité vers
 * l'écran et renvoie { x, y, vis } (px écran ; vis=false si derrière la caméra/hors-champ).
 * Priorité : 1) camp contrôlé > ennemi ; 2) rang le plus élevé (RANK_ORDER) ; 3) le plus proche
 * du CENTRE du rectangle (distance écran). Renvoie l'unité choisie ou null si le rectangle est vide. */
function pickOneInMarquee(units, rect, controlledSide, project) {
  const cx = (rect.x0 + rect.x1) / 2, cy = (rect.y0 + rect.y1) / 2;
  let best = null, bestScore = null;
  for (const u of units) {
    if (u.dead) continue;
    const p = project(u);
    if (!p || !p.vis) continue;
    if (p.x < rect.x0 || p.x > rect.x1 || p.y < rect.y0 || p.y > rect.y1) continue;
    const score = [
      u.side === controlledSide ? 0 : 1,                 // 1) camp contrôlé d'abord
      -RANK_ORDER.indexOf(u.rank || 'mortel'),           // 2) rang le plus élevé (indice grand = mieux → négatif)
      (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy),  // 3) plus proche du centre (dist² écran)
    ];
    if (!bestScore || _marqueeLess(score, bestScore)) { best = u; bestScore = score; }
  }
  return best;
}
function _marqueeLess(a, b) {   // ordre lexicographique : a est-il « meilleur » (plus petit) que b ?
  for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return true; if (a[i] > b[i]) return false; }
  return false;
}
/* --- Sélection multiple, partagée 2D/3D (docs/01) ---
 * `ui.selected` = entité principale (fiche d'inspection) ; `ui.group` = entités sélectionnées ensemble, ou null.
 * Un groupe ne compte que s'il contient l'entité principale : remettre `ui.selected` à null suffit à tout désélectionner. */
function selectionOf(ui) {
  if (!ui.selected) return [];
  const g = ui.group ? ui.group.filter(e => !e.dead) : [];
  return g.length > 1 && g.indexOf(ui.selected) >= 0 ? g : [ui.selected];
}
function setSelection(ui, list) { ui.selected = list[0] || null; ui.group = list.length > 1 ? list : null; }
/* Retire les morts ; si l'entité principale tombe, la suivante du groupe prend sa place. */
function pruneSelection(ui) {
  if (ui.selected && ui.selected.dead) setSelection(ui, (ui.group || []).filter(e => !e.dead));
}
/* Clé d'identité : même camp, même joueur à plusieurs routes (`seat`), même lignée (ou même tour) et même rang. null pour un Sanctuaire (unique). */
function selectionKey(e) {
  const who = e.side + (e.seat == null ? '' : e.seat);
  if (e.type === 'recruit' || e.type === 'tower') return who + '|b|' + e.defId + '|' + (e.rankNum || 0);
  return e.creatureId ? who + '|u|' + e.creatureId + '|' + (e.rankNum || rankNum(e.rank)) : null;
}
/* Toutes les entités vivantes identiques à `ent`, sur toute la carte ; `ent` en tête. */
function identicalTo(world, ent) {
  const key = selectionKey(ent); if (!key) return [ent];
  const pool = ent.creatureId && !ent.type ? world.units : world.buildings;
  return [ent].concat(pool.filter(e => e !== ent && !e.dead && selectionKey(e) === key));
}
/* Rectangle : les bâtiments (demeures et tours) du camp contrôlé s'il en contient, sinon UNE seule créature (pickOneInMarquee). */
function pickInMarquee(world, rect, controlledSide, project) {
  const mine = world.buildings.filter(function (b) {
    if (b.dead || b.side !== controlledSide) return false;
    const p = project(b);
    return p && p.vis && p.x >= rect.x0 && p.x <= rect.x1 && p.y >= rect.y0 && p.y <= rect.y1;
  });
  if (mine.length) return mine;
  const u = pickOneInMarquee(world.units, rect, controlledSide, project);
  return u ? [u] : [];
}
/* Double clic / double tap : second contact rapproché (temps et distance) d'un premier qui a touché une entité.
 * On garde l'entité du PREMIER contact, car une créature a pu avancer entre les deux. */
const DOUBLE_TAP_MS = 400;
function isDoubleTap(ui, x, y, tol, now) {
  const l = ui.lastTap;
  return !!(l && !l.ent.dead && now - l.t <= DOUBLE_TAP_MS && Math.abs(x - l.x) <= tol && Math.abs(y - l.y) <= tol);
}
/* Contact simple sur `ent` (ou null = vide) : sélectionne, ou désélectionne si `ent` était déjà seul sélectionné. */
function tapSelect(ui, ent, x, y, now) {
  const alone = ent && ui.selected === ent && selectionOf(ui).length === 1;
  setSelection(ui, ent && !alone ? [ent] : []);
  ui.lastTap = ent ? { ent: ent, x: x, y: y, t: now } : null;
}
function doubleTapSelect(ui, world) {
  setSelection(ui, identicalTo(world, ui.lastTap.ent));
  ui.lastTap = null;
}
/* Bâtiments du camp contrôlé dans la sélection : ceux que [U] fait évoluer (demeures et tours). */
function selectedBuildings(ui) { return selectionOf(ui).filter(e => (e.type === 'recruit' || e.type === 'tower') && !e.dead && e.side === ui.controlledSide && (ui.seat == null || e.seat === ui.seat)); }
/* Demeures du camp contrôlé dans la sélection : celles que la pause commande. */
function selectedDemeures(ui) { return selectionOf(ui).filter(e => e.type === 'recruit' && !e.dead && e.side === ui.controlledSide && (ui.seat == null || e.seat === ui.seat)); }   // seat: which player, when several share a side (js/war.js)
/* Pause commune : si une demeure produit encore, toutes s'arrêtent ; sinon toutes reprennent. Renvoie l'état obtenu. */
function togglePauseAll(demeures) {
  const pause = demeures.some(b => !b.paused);
  for (const b of demeures) b.paused = pause;
  return pause;
}
/* Bouton d'évolution d'un groupe : ce qui montera vraiment avec l'or actuel, sinon (grisé) ce que le deck permettrait. */
function groupEvolveView(world, p, buildings) {
  const now = evolvePlan(world, p, buildings, p.gold), any = now.list.length > 0;
  const shown = any ? now : evolvePlan(world, p, buildings, Infinity), first = shown.list[0];
  const same = first && shown.list.every(b => b.rankNum === first.rankNum);
  return { total: buildings.length, count: shown.list.length, cost: shown.cost, disabled: !any, rankNum: same ? first.rankNum + 1 : null, why: now.why };
}
/* Résumé d'un groupe pour la fiche : une ligne par type identique, la plus nombreuse d'abord. */
function groupInfo(list) {
  const rows = new Map();
  for (const e of list) {
    const k = selectionKey(e), r = rows.get(k);
    if (r) { r.count++; r.hp += Math.max(0, e.hp); r.maxHp += e.maxHp; continue; }
    const isB = !!e.type;
    rows.set(k, {
      nom: e.type === 'tower' ? towerIdentity(e.defId, e.rankNum).nom : isB ? BUILDING_DEFS[e.defId].nom : creatureName(e.creatureId, e.rankNum || e.rank),
      rang: rankLabel(e.rankNum || e.rank), rank: e.rank || null,
      count: 1, hp: Math.max(0, e.hp), maxHp: e.maxHp,
    });
  }
  return Array.from(rows.values()).sort((a, b) => b.count - a.count);
}
const GAUGE_REF_MULT = { mortel: 1.0, mythique: 2.4, legendaire: 5.5 };   // échelle de dégâts de référence des coeffs de jauge onDealt/onTaken
const RANK_MULT = { 1: 1.0, 2: 1.6, 3: 2.7, 4: 4.5, 5: 7.4, 6: 12.1, 7: 20.0 };  // ×1,65 par rang (docs/03) « à équilibrer »

/* Table des types d'attaque × armure (façon Castle Fight / WC3, docs/01) : 6 attaques × 7 armures.
 * Fort = 1.5 (150 %) · Normal = 1.0 (100 %) · Faible = 0.5 (50 %). « à équilibrer ».
 * Attaques : tranchant · perce · contondant · magie · siege · divine
 * Armures  : sansArmure · rembourre (léger) · maille (moyen) · plaque (lourd) · ecaille (bestiale) · batiment · divine
 * Contres physiques nets : Rembourré ↔ Tranchant, Plaque ↔ Contondant, Maille ↔ Percée, Écaille ↔ Percée. */
const TYPE_MULT = {
  // tranchant (lames/griffes) : déchire chair et armure souple ; glisse sur le métal et l'écaille.
  tranchant:  { sansArmure: 1.5, rembourre: 1.5, maille: 0.5, plaque: 0.5, ecaille: 0.5, batiment: 0.5, divine: 0.5 },
  // perce (pointes/flèches) : perfore chair, maille et entre-écailles ; arrêtée par le rembourrage et déviée par la plaque.
  perce:      { sansArmure: 1.5, rembourre: 0.5, maille: 1.5, plaque: 0.5, ecaille: 1.5, batiment: 0.5, divine: 0.5 },
  // contondant (masses/marteaux) : la concussion traverse le métal rigide ; absorbée par le souple et la chair.
  contondant: { sansArmure: 1.0, rembourre: 0.5, maille: 1.5, plaque: 1.5, ecaille: 1.0, batiment: 0.5, divine: 0.5 },
  // magie : ignore le métal ouvragé ; la chair nue et les bêtes ont une résistance naturelle.
  magie:      { sansArmure: 0.5, rembourre: 1.0, maille: 1.5, plaque: 1.5, ecaille: 0.5, batiment: 1.0, divine: 0.5 },
  // siege : anti-structure pur.
  siege:      { sansArmure: 0.5, rembourre: 0.5, maille: 0.5, plaque: 1.0, ecaille: 0.5, batiment: 1.5, divine: 0.5 },
  // divine : bat tout ; seule l'armure divine tient (100 %).
  divine:     { sansArmure: 1.5, rembourre: 1.5, maille: 1.5, plaque: 1.5, ecaille: 1.5, batiment: 1.5, divine: 1.0 },
};
function typeMult(atk, armor) {
  return (TYPE_MULT[atk] && TYPE_MULT[atk][armor]) != null ? TYPE_MULT[atk][armor] : 1.0;
}
/* Libellés FR pour l'affichage (dashboard). Clés internes en anglais ci-dessus. */
const ATK_LABELS = { contondant: 'Contondant', perce: 'Percée', magie: 'Magique', tranchant: 'Tranchant', siege: 'Siège', divine: 'Divine' };
const ARM_LABELS = { sansArmure: 'Sans armure', rembourre: 'Rembourré', maille: 'Maillé', plaque: 'Plaque', ecaille: 'Écaille', batiment: 'Bâtiment', divine: 'Divine' };
/* Glyphe encodant DIRECTEMENT la valeur catégorielle (cf. docs/07 « texte → icône+tooltip »).
 * On ne dessine plus « bouclier générique + texte ŒÉcaille » : le type est lu dans le dessin
 * (shield-* / blade-*), le libellé complet ne vit que dans le tooltip (ARM_LABELS/ATK_LABELS).
 * Repli sûr : 'armor' / 'dmg' si une valeur inconnue arrive (le renderer tolère aussi meta.label). */
const ARMOR_ICONS = {
  sansArmure: 'armBare', rembourre: 'armPadded', maille: 'armMail', plaque: 'armPlate',
  ecaille: 'armScale', batiment: 'armWall', divine: 'armDivine',
};
const ATTACK_ICONS = {
  tranchant: 'atkSlash', perce: 'atkPierce', contondant: 'atkBlunt',
  magie: 'atkMagic', siege: 'atkSiege', divine: 'atkDivine',
};
function armorIcon(v) { return ARMOR_ICONS[v] || 'armor'; }
function attackIcon(v) { return ATTACK_ICONS[v] || 'dmg'; }
/* Painted icon of a statistic, an attack or an armour, as HTML (docs/07 « Icônes peintes »): assets/ui/icons/<id>.webp. */
function statIcon(id) { return '<img class="mf-ico" src="assets/ui/icons/' + id + '.webp" alt="" draggable="false">'; }
/* The other painted icons: gold, padlock, abilities, states… (assets/ui/icons/game). As HTML, an SVG around the picture, so that a screen sizes it like its strokes. 'skills/key' borrows one of the skill trees. */
function paintSrc(id) { return 'assets/ui/icons/' + (id.indexOf('/') < 0 ? 'game/' : '') + id + '.webp'; }
function paintIcon(id, cls) { return '<svg class="mf-paint' + (cls ? ' ' + cls : '') + '" aria-hidden="true" viewBox="0 0 128 128"><image href="' + paintSrc(id) + '" width="128" height="128"/></svg>'; }
/* The same for a canvas: the picture, or null while it loads. */
const PAINTED = {};
function paintImage(id) { let im = PAINTED[id]; if (!im) { im = PAINTED[id] = new Image(); im.src = paintSrc(id); } return im.complete && im.naturalWidth ? im : null; }

/* --- Archétypes de rôle (stats de base partagées ; cf. docs/05 « factions symétriques ») --- */
const ARCH = {
  tank:   { kind: 'soldat', attack: 'contondant', armor: 'maille',    base: { hp: 74, dmg: 8, range: 12, speed: 16, atkSpeed: 0.95, vision: 78 }, build: { cost: 100, income: 3, interval: 20.0 } },
  melee:  { kind: 'soldat', attack: 'tranchant',  armor: 'rembourre', base: { hp: 46, dmg: 9, range: 12, speed: 20, atkSpeed: 1.05, vision: 82 }, build: { cost: 90, income: 3, interval: 19.0 } },
  ranged: { kind: 'archer', attack: 'perce',      armor: 'sansArmure', base: { hp: 30, dmg: 9, range: 58, speed: 15, atkSpeed: 1.05, vision: 105, projectile: true }, build: { cost: 120, income: 3, interval: 23.0 } },
  fast:   { kind: 'bete',   attack: 'tranchant',  armor: 'rembourre', base: { hp: 42, dmg: 7, range: 12, speed: 30, atkSpeed: 1.25, vision: 90 }, build: { cost: 90, income: 2, interval: 17.5 } },
  aoe:    { kind: 'soldat', attack: 'magie',      armor: 'ecaille',   base: { hp: 64, dmg: 14, range: 16, speed: 15, atkSpeed: 0.8, vision: 85 }, build: { cost: 130, income: 3, interval: 25.0 } },
  flyer:  { kind: 'archer', attack: 'perce',      armor: 'sansArmure', base: { hp: 42, dmg: 8, range: 42, speed: 26, atkSpeed: 1.1, vision: 100, projectile: true }, build: { cost: 125, income: 3, interval: 24.0 } },
  heavy:  { kind: 'soldat', attack: 'contondant', armor: 'ecaille',   base: { hp: 92, dmg: 14, range: 14, speed: 12, atkSpeed: 0.7, vision: 74 }, build: { cost: 150, income: 4, interval: 27.5 } },
};
const ROLE_COMP = {
  tank: ['Encaisse les coups', 'Armure lourde', 'Fantassin de ligne'],
  melee: ['Combat de mêlée', 'Polyvalent', 'Bonne cadence'],
  ranged: ['Tir à distance (perçant)', 'Fragile au corps à corps', 'Grande vision'],
  fast: ['Très rapide', 'Charge', 'Harcèlement'],
  aoe: ['Frappe lourde (magique)', 'Brise les blindés', 'Lent'],
  flyer: ['Volant', 'Mobile', 'Harcèle à distance'],
  heavy: ['Tank de siège', 'Très résistant', 'Lent mais dévastateur'],
  // 'heavy' = preset PARTAGÉ de mêlée lourde (Géants d'Asgard, Sobek de Khemet, Éléphant de Svarga, et désormais
  // les 3 rangs du Cyclope d'Olympe — cf. réconciliation 2026-06-29, attaque de base en mêlée).
  // 'heavySiege' = preset de traits « lanceur de rochers » — RÉSERVÉ / actuellement inutilisé (le Cyclope, son
  // ancien porteur, est repassé en mêlée ; le lancer de rochers est désormais la capacité Catapulter). Conservé
  // pour un futur lanceur de siège (clé sérialisée + traduite). Sélection par L.comp/L.rankComp.
  heavySiege: ['Lanceur de rochers à distance', 'Tir de siège lourd', 'Lent mais dévastateur'],
};

/* --- Les 4 panthéons : bestiaire, bâtiments, pouvoir divin (docs/05, fidèle aux mythes) --- */
const FACTIONS = {
  olympe: {
    nom: 'Olympe', accent: '#88d6ff', banner: '#ffd54a', sanctuaire: 'Parthénon',
    specialty: { nom: "Peuple de héros", desc: "Monter une demeure d'un rang coûte {0} % d'or en moins.", evolve: 0.1 },   // docs/05, « à équilibrer »
    powers: [
      { id: 'foudre', nom: 'Foudre de Zeus', cost: 110, cooldown: 75, radius: 34, dmg: 80, unlock: 0, behavior: 'foudre', whole: true, baseCap: { sanctuary: 0.06, building: 0.25 }, up: { dmgStep: 0.075, cost: 80 } },
      // baseCap = most one cast may take from the Sanctuary and from each building, as a share of their maximum health (docs/04). « à équilibrer »
      // Prodige de la Foudre (docs/04) : `wonder` = indice du premier rang, `rank` = rang dans le prodige. La carte se pose sur celle du rang précédent, et le remplace.
      // `needs` = level the rank below must have reached before this one can be laid.
      // `dmg` = dégâts PAR ÉCLAIR.
      { id: 'orage', nom: 'Orage de Zeus', cost: 150, cooldown: 60, radius: 30, dmg: 75, unlock: 700, wonder: 0, rank: 2, needs: 3, behavior: 'orage', up: { dmgStep: 0.35, cost: 120 }, baseCap: { sanctuary: 0.12, building: 0.35 } },
      { id: 'tempete', nom: 'Tempête de Zeus', cost: 240, cooldown: 120, radius: 150, dmg: 50, unlock: 900, wonder: 0, rank: 3, needs: 3, behavior: 'tempete', up: { dmgStep: 0.2 }, critChance: 0.2, baseCap: { sanctuary: 0.2, building: 0.5 } },   // radius = zone de dispersion (= réticule) ; 5× l'Orage (30)
      // Colère de Poséidon : tsunami NON ciblé (part du sanctuaire allié vers l'ennemi) → lancé immédiatement (targeted:false).
      { id: 'poseidon', nom: 'Colère de Poséidon', cost: 120, cooldown: 35, radius: 0, unlock: 700, behavior: 'tsunami', targeted: false, up: { cost: 350 }, desc: "Une vague part de votre Sanctuaire et emporte les ennemis. Le choc inflige 20 dégâts magiques. Quand elle se brise, chacun perd 10 % de sa vie maximale et reste étourdi 1 s." },
      { id: 'discorde', nom: 'Pomme de discorde', cost: 100, cooldown: 120, radius: 45, unlock: 900, behavior: 'discorde', desc: "Un ennemi ramasse la pomme d'or. Ses voisins l'attaquent pour la lui prendre, et il se défend. S'il tombe, le plus proche s'en empare." },
    ],
    tower: { nom: 'Colonne de bronze', lore: "Gardien automate de bronze, façon Talos, qui veille sur le sanctuaire.",
      shot: { kind: 'rock', c: '#8f8a80' } },   // `shot` = apparence du tir (docs/04 « Tir des tours ») : aucun effet sur les dégâts ni leur délai
    lineages: [
      // meleeImpactFrac : instant de CONTACT de l'estoc, en FRACTION du cycle d'attaque (0–1) — pas en secondes,
      //   donc le coup reste calé sous bonus de cadence (le dégât tombe à meleeImpactFrac × cycleEffectif). Mesuré
      //   sur le clip Attack du modèle (1,233 s) : la lance (Spear, enfant de mixamorig:RightHand) atteint son
      //   extension maximale vers l'avant (+Z monde, leading edge de l'apex) à t≈0,53 s → ≈0,43 du clip
      //   (cf. impactSocket/impactFrac/clipDuration dans js3d/models.js). Sans cette fraction, une mêlée applique
      //   son dégât au tick d'attaque (comportement historique, inchangé pour toutes les autres créatures).
      // PHALANGE (docs/14 §9.1) — kit REMPLACÉ le 2026-07-05 : Othismos (parade, rankBlock) + Dromos (ciblage,
      //   rankPriorityTarget) RETIRÉES au profit de Synaspismos (passive de formation) + Charge d'Arès (activable).
      //   SYNASPISMOS (passive, Myrmidon MYTHIQUE uniquement) : chaque allié Phalange (oly_hoplite) proche
      //     confère, cumulatif jusqu'à un plafond, une RÉDUCTION DE DÉGÂT (mur de boucliers) + un MUR DE LANCES (portée
      //     d'engagement étendue quand un allié s'interpose vers la cible). rankFormation = flag par rang → st.formation
      //     → u.formation ; le SCAN (u.formCount) et les effets vivent dans sim.js (updateFormations/damage/boucle).
      //     Tunables dans CFG.phalange. SURVIT à la couche Balance (comme rankBite). Le CHEVALIER D'ARÈS (légendaire)
      //     N'AGGLUTINE PAS : Synaspismos (rang 2) ÉVOLUE en Défense ultime (rang 3, activable) — il commande le bloc
      //     depuis la tête au lieu d'y être fondu (rankFormation legendaire=false → pas de u.formation ; le scan sim.js
      //     l'EXCLUT aussi comme membre du mur des Myrmidons via u.rank==='legendaire').
      //   CHARGE D'ARÈS (activable, jauge FAVEUR de créature, Champion légendaire) : le Champion
      //     FONCE en ligne vers un point visé, PIÉTINE (Percée) + REPOUSSE + ÉTOURDIT les ennemis traversés, puis engage.
      //     behavior 'charge' (id 'charge-ares') dispatché par fireZoneAbility → applyChargeAres (sim.js). CC via le
      //     socle de statuts (§9.7). Tunables dans CFG.phalange.charge. API testable : castAbility(world,u,'charge-ares',x,y).
      { id: 'hoplite', role: 'tank', attack: 'perce', armor: 'maille', base: { hp: 57 }, rankBase: { legendaire: { armor: 'plaque' } },
        rankFormation: { mythique: true, legendaire: false },   // rangs 3 à 6 (Myrmidon puis Sparte)
        //   // Synaspismos : formation au seul Mythique (Myrmidon). Le Champion (légendaire) N'agglutine PAS — Synaspismos évolue en Défense ultime (activable) ; il commande le bloc en tête. PAS au Mortel
        rankCapacites: { mythologique: [
          // SPARTE (rangs 5-6) : même Appel, mais une petite escorte de Myrmidons (squadCount/escortRank priment sur CFG.phalange.defenseUltime).
          { id: 'appel', nom: 'Appel aux armes', type: 'auto', gauge: 'charisme', cost: 100, behavior: 'rally', cible: 'self', duration: 1.167, releaseFrac: 0.479,
            squadCount: 2, escortRank: 3 },
        ], legendaire: [
          {
            // L'APPEL AUX ARMES (docs/14 §9.1) — capacité AUTO one-shot, jauge CHARISME (régén passive PURE, se remplit
            //   dès le recrutement). Le Champion arrive SEUL ; à jauge pleine il LÈVE SA LANCE (verrou d'anim 'rally') et,
            //   à releaseFrac × duration, son escouade de Myrmidons APPARAÎT DERRIÈRE lui (spawnSquad différé, déterministe).
            //   ONE-SHOT : après l'appel la jauge Charisme est retirée (n'apparaît plus au HUD) et l'appel ne se relance jamais.
            //   Contrat combat-sync (docs/10, motif de Catapulter/Rayon) : duration = verrou d'anim, releaseFrac = instant
            //   d'apparition (lance au sommet). Nom de travail — à ciseler par le Conteur.
            id: 'appel', nom: 'Appel aux armes', type: 'auto', gauge: 'charisme', cost: 100,   // cost = charismeMax → jauge PLEINE requise
            // CONTRAT DE SYNCHRO (combat-sync, docs/10) : duration = durée RÉELLE du clip 'Rally' (mesurée dans le binaire
            //   enyalios.glb : 1,167 s) → le verrou d'anim se lève PILE à la fin du geste (pas de frame gelée).
            //   releaseFrac = APEX MESURÉ de la lance (os Spear à la verticale, dir 0/0.998/−0.05) = 0,479 du clip →
            //   l'escouade apparaît à 0,479 × 1,167 ≈ 0,559 s, au sommet exact du geste. NE PAS arrondir à 1,2/0,5 :
            //   l'escouade se poserait 41 ms après le sommet. Cadence de l'appel « à équilibrer » ; ces deux valeurs, non.
            behavior: 'rally', cible: 'self', duration: 1.167, releaseFrac: 0.479,
          },
          {
            id: 'charge-ares', nom: "Charge d'Arès", type: 'activable', gauge: 'faveur', cost: 100,   // cost = faveurMax → jauge PLEINE requise
            // behavior 'charge' : FONCE en ligne vers le point visé (clampé à `portee`). Piétinement (dégâts `attack`) +
            //   repousse + étourdissement le long du couloir (paramètres CFG.phalange.charge). Le mode visée + réticule = ui-ux (différé).
            behavior: 'charge', cible: 'zone', portee: 160, attack: 'perce',
          },
          {
            // DÉFENSE ULTIME (docs/14 §9.1) — capacité activable du Champion : BASCULE (toggle) GRATUITE, sans jauge
            //   ni cooldown (posture de commandement). behavior 'defense-ultime' (sim.js) TOGGLE u.squareOn : ON → le
            //   Champion rejoint le trou central du CARRÉ de son escouade (peloton resserré, DR + ralenti) ; OFF → il
            //   repart EN AVANT. cible 'self' → pas de point visé. cost 0 sur 'faveur' (n'entame pas la Charge).
            //   ⚠️ CONDITIONNÉE à la PRÉSENCE DE L'ESCOUADE (abilityReady → capExtraReady, sim.js) : NON activable tant que
            //   l'Appel n'a pas fait apparaître l'escouade (u.squad vide/absent → bouton grisé côté ui-ux).
            id: 'defense-ultime', nom: 'Défense ultime', type: 'activable', gauge: 'faveur', cost: 0,
            behavior: 'defense-ultime', cible: 'self', mode: 'toggle',   // BASCULE on/off (u.squareOn) → le bouton reflète l'état ALLUMÉ/éteint (ui-ux)
          },
        ] },
        rankGauges: { mythologique: { charisme: { max: 100, regen: 10, start: 0 } }, legendaire: {
          faveur: { max: 100, onDealt: 0.5, onTaken: 0.4, regen: 3, start: 0 },   // Faveur de combat du Champion (alimente la Charge) — « à équilibrer »
          // CHARISME (docs/14 §9.1) : jauge de l'Appel, régén passive PURE (regen seul, pas d'onDealt/onTaken → elle ne
          //   dépend PAS du combat). start:0 → vide au spawn ; regen calibrée pour un 1er appel ~10 s après recrutement
          //   (100/10). One-shot : retirée après l'appel (fireRally). « à équilibrer ».
          charisme: { max: 100, regen: 10, start: 0 },
        } },
        b: 'Gymnase', lignee: 'Phalange', meleeImpactFrac: 0.43,
        noms: { mortel: 'Hoplite', mythique: 'Myrmidon', mythologique: 'Sparte', legendaire: 'Ényalios' },
        // rankLore = fiche PAR RANG (dashboard créature). `lore` ci-dessous = fiche de LIGNÉE (bâtiment). Voix d'Olympe, cf. docs/15 §8.
        rankLore: {
          mortel: "Soldat-citoyen de la cité, casqué de bronze : il tient le rang, l'hoplon serré contre l'épaule de son voisin. Sa force n'est pas dans le bras mais dans la ligne — un mur d'hommes qui jamais n'ouvre sa faille.",
          mythique: "Guerrier-fourmi d'Achille, né du peuple qu'Éaque tira des fourmis d'Égine : jamais seul, toujours en essaim. Serrés boucliers contre boucliers — le Synaspismos —, les Myrmidons dressent une seule carapace de bronze où les lances se répondent.",
          mythologique: "Cadmos sema les dents du dragon d'Arès, et des hommes en armes surgirent du sillon. Le Sparte est né casqué, la lance déjà au poing. Il frappe le sol et d'autres guerriers se lèvent derrière lui.",
          legendaire: "Son nom est le cri que poussent les hoplites en chargeant. Dieu des combats, il marche devant son escouade, la referme en carré hérissé, puis fonce et brise la ligne d'en face. Un dieu ne meurt pas : vaincu, il se retire.",
        },
        lore: "L'hoplite, soldat-citoyen qui tient le rang ; le Myrmidon, guerrier-fourmi d'Achille ; le Sparte, né tout armé des dents du dragon d'Arès ; enfin Ényalios, le dieu dont les hoplites crient le nom en chargeant." },
      // CHASSERESSES D'ARTÉMIS (archères, projectile) — projReleaseFrac = instant de DÉCOCHE en FRACTION du cycle
      //   (0–1), mesuré sur le clip Attack (la main de corde lâche ; cf. launchBone = main d'arc dans js3d/models.js).
      //   Les 3 rangs PARTAGENT le rig + les clips de la base (toxotes.glb) → décoche UNIFORME 0,62, aucun override
      //   par rang. Méta projectile = défaut `arrow`. ⚠️ Refonte 2026-07-03 : l'ancienne lignée Toxotès → Centaure →
      //   Chiron est réalignée sur Chasseresse → Nymphe → Atalante (archères d'Artémis) ; les CENTAURES (Centaure/
      //   Chiron, modèles préservés) partent dans une future lignée Centaure séparée. Audit mythologue ✅, lore conteur.
      // CHASSERESSES D'ARTÉMIS (docs/14 §9.2) — passives/capacités de rang, câblées comme rankBite (survivent à la couche Balance) :
      //   rankDodge = proba d'ESQUIVE (annulation totale) d'un TIR ennemi (projectile/à distance ; la mêlée n'est PAS esquivée),
      //               par rang (Nymphe 20 %, Atalante 40 %). Résolu par rang dans computeStats (st.dodge → u.dodge), tiré dans damage().
      //   rankCapacites.legendaire = TRAIT D'ATALANTE (activable, jauge Faveur) : tir INFAILLIBLE pleine carte (pas de clamp de portée)
      //               → cible mortelle/mythique = MORT instantanée, légendaire = DÉGÂT MASSIF (CFG.chasseresse.traitDmgMult). Ne cible que des créatures.
      { id: 'chasseur', role: 'ranged', base: { hp: 26 }, b: "Bois sacré d'Artémis", lignee: 'Chasseresses d\'Artémis', projReleaseFrac: 0.62,
        rankDodge: { mythologique: 0.40, legendaire: 0.40 },   // esquive des TIRS par rang (0 % au Mortel : absent) — « à équilibrer »
        // FUREUR DE L'OURSE (auto, dès le rang 3) : temps mort seul, sans jauge (la Faveur reste au Trait). Chiffres : CFG.chasseresse.fury.
        rankCapacites: (function () {
          const fury = { id: 'fureur-ourse', nom: "Fureur de l'ourse", desc: "Un ennemi trop près : elle lâche l'arc et frappe à coups de griffes", type: 'auto', cost: 0, cooldown: 14, behavior: 'fury', cible: 'self' };
          return { mythique: [fury], mythologique: [fury], legendaire: [fury, {
          id: 'trait', nom: 'Trait céleste', type: 'activable', gauge: 'faveur', cost: 100,   // cost = faveurMax → jauge PLEINE requise
          // behavior 'trait' : tir INFAILLIBLE mono-cible, PORTÉE = toute la carte (aucun `portee`/clamp — cf. fireZoneAbility → fireTraitShot).
          //   `cible: 'creature'` = ne vise QUE des créatures ennemies (résolution : la plus proche du point désigné). Le dézoom/visée = ui-ux.
          // CONTRAT DE SYNCHRO (combat-sync, docs/10) : geste de tir à l'arc décoché → flèche SUBLIMÉE → effet DIFFÉRÉ à l'impact.
          //   duration = verrou d'anim (= clip Attack d'Atalante 1,6 s) ; releaseFrac 0,62 = DÉCOCHE (aligné sur le contrat modèle
          //   `oly_chasseur`, models.js) → la flèche (projKind 'trait-arrow') part de l'arc (launchBone main gauche) à releaseFrac × duration.
          behavior: 'trait', cible: 'creature', attack: 'perce',   // attack = type du dégât massif (cible légendaire) ; kill direct sinon (pas de type)
          duration: 1.6, releaseFrac: 0.62, projKind: 'trait-arrow',   // verrou d'anim + instant de décoche (fraction du cycle) + kind du projectile sublimé
        }] };
        })(),
        rankGauges: { legendaire: { faveur: { max: 100, onDealt: 0.5, onTaken: 0.4, regen: 3, start: 0 } } },   // Faveur de combat d'Atalante (alimente le Trait) — « à équilibrer »
        rankLore: {
          mortel: "Fille vouée à Artémis, qui enfant dansa l'ourse à Brauron pour la déesse. L'arc bandé sous la lune, elle guette la lisière et décoche de loin : le gibier tombe avant même d'avoir flairé le danger.",
          mythique: "Enfant, elle dansait l'ourse à Brauron. Une nuit, la peau ne s'est plus détachée. De loin elle tire encore ; de près, elle lâche l'arc et ce sont des griffes qui frappent.",
          mythologique: "Exposée au berceau, une ourse d'Artémis l'allaita. Première à blesser le sanglier de Calydon, nul jamais ne la devança à la course : elle court si vite que les flèches la manquent.",
          legendaire: "Compagne d'Artémis changée en ourse, puis placée parmi les étoiles : la Grande Ourse. Son trait tombe du ciel et traverse toute l'arène. Les étoiles lui rendent ce que la métamorphose lui avait pris.",
        },
        noms: { mortel: 'Chasseresse', mythique: 'Femme-ourse', mythologique: 'Atalante', legendaire: 'Callisto' }, lore: "La chasseresse vouée à Artémis, qui enfant dansa l'ourse à Brauron ; puis la femme-ourse, dont la peau de fête ne s'est plus détachée ; Atalante, qu'une ourse de la déesse allaita au berceau et que nul ne devança jamais à la course ; enfin Callisto, la Grande Ourse, placée parmi les étoiles." },
      // LIMIER (morsure, mêlée) — meleeImpactFrac = frame de CLAQUEMENT de la gueule (tête à l'extension max vers la
      //   cible). Mortel = rig maison (clip Attack 1,333 s, socket Jaw) ; Orthros/Cerbère = clip Bite Mesh2Motion (0,867 s,
  //   socket Head). Claquement à 0,525 dans les deux cas → frac PARTAGÉE 0,525 (cf. models.js).
      // NICHÉE D'ÉCHIDNA (docs/14 §9.3) — passives de rang câblées comme rankBite (survivent à la couche Balance) :
      //   rankBite   = nb de gueules mordantes par rang → MORSURE MULTIPLE (Orthros 2, Cerbère 3 ; Molosse : simple).
      //   rankTetany = Cerbère (légendaire) TÉTANISE ses cibles mordues (rooted+disarmed, maintenu tant qu'il mord).
      //   Résolus par rang dans computeStats (st.heads / st.tetany), posés sur l'unité (u.heads / u.tetany). « à équilibrer »
      { id: 'limier', role: 'fast', base: { hp: 36 }, b: 'Chenil de guerre', lignee: 'Nichée d\'Échidna', meleeImpactFrac: 0.525, rankBite: { mythique: 2, mythologique: 3, legendaire: 3 }, rankTetany: { legendaire: true },
        rankLore: {
          mortel: "Chien de guerre de Molossie, en Épire : une seule gueule, mais taillée pour la meute et la traque. Il fond sur les flancs, mord et ne lâche plus — le maillon mortel de la portée d'Échidna.",
          mythique: "Chien bicéphale né d'Échidna, gardien des bœufs rouges de Géryon jusqu'à ce que la massue d'Héraclès l'abatte. Deux gueules qui claquent d'un même élan : sa morsure frappe double, frère de l'Hydre et de Cerbère.",
          mythologique: "Le veilleur tricéphale des Enfers, à la voix d'airain, dont nul mort ne ressort. Trois gueules, trois proies : il mord tout ce qui passe le seuil.",
          legendaire: "Il ne garde plus la porte : la porte est partout où il se couche. Il a retrouvé les cinquante têtes que lui donnait Hésiode, et ce qu'il mord reste cloué sur place, figé et désarmé.",
        },
        noms: { mortel: 'Molosse', mythique: 'Orthros', mythologique: 'Cerbère', legendaire: 'Cerbère déchaîné' }, lore: "Le molosse d'Épire, chien de guerre à tête unique ; puis Orthros le bicéphale, gardien des bœufs rouges de Géryon jusqu'à ce que la massue d'Héraclès l'abatte ; Cerbère aux trois gueules et à la voix d'airain, veilleur des Enfers dont nul mort ne ressort ; enfin Cerbère déchaîné, qui a quitté la porte et retrouvé ses cinquante têtes. Une tête, deux, trois, cinquante : toute la nichée d'Échidna, frères de l'Hydre — plus la lignée gagne de gueules, plus elle s'enfonce chez les morts." },
      // SERPENT (Olympe = morsure, mêlée — role 'aoe' à portée de contact, PAS de projectile) — meleeImpactFrac =
      //   frame de FRAPPE (tête/gueule à l'extension max vers la cible). Clips DISTINCTS par rang → override PAR RANG
      //   via rankBase : Serpent 0,475 (base), Python 0,40, Hydre 0,45. impactSocket = tête (cf. models.js).
      // ENGEANCE DE LERNE (docs/14 §9.4) — CONSTRICTION, capacité PROPRE à Olympe (NE PAS mettre sur l'archétype
      //   'aoe' partagé : les serpents d'Asgard/Khemet ont le même rôle mais NE constrictent pas).
      //   - Python (mythique) & Hydre (légendaire) portent la même capacité auto « Constriction » (jauge FAVEUR de
      //     créature, se charge au combat comme Catapulter) ; le COMPORTEMENT diffère via `rankConstrict` (slots/venin…).
      //   - rankConstrict (résolu par rang → st.constrict → u.constrict, survit à la couche Balance comme rankBite) :
      //       slots    = nb de canaux simultanés (Python 1 ; Hydre 3, bridé par le nb de têtes courant, cf. CFG.lerne).
      //       chokeDiv = diviseur de n/m (Python 1 ; Hydre 2 → 2× plus rapide).
      //       venom    = les morsures/constrictions appliquent le DoT de venin (Hydre seule).
      //       regrow   = têtes dynamiques 5→9 + Repousse au tranchant (Hydre seule).
      { id: 'serpent', role: 'aoe', base: { hp: 55 }, b: 'Marais de Lerne', lignee: 'Engeance de Lerne', meleeImpactFrac: 0.475,
        rankBase: { mythique: { meleeImpactFrac: 0.45 }, legendaire: { meleeImpactFrac: 0.45 } },   // rangs 3 à 7 : clip Bite de l'Hydre
        rankCapacites: (function () {
          const constriction = { id: 'constriction', nom: 'Constriction', type: 'auto', gauge: 'faveur', cost: 100, behavior: 'constrict' };
          return { mythique: [constriction], legendaire: [constriction] };   // rangs 3 à 6, puis 7
        })(),
        rankGauges: (function () {
          const faveur = { max: 100, onDealt: 0.6, onTaken: 0.4, regen: 5, start: 0 };   // se charge au combat (start 0) ; régén-filet pour re-prendre pendant le canal — « à équilibrer »
          return { mythique: { faveur: faveur }, legendaire: { faveur: faveur } };
        })(),
        rankConstrict: { mythique: { slots: 1, chokeDiv: 1, venom: false, regrow: false },
                         mythologique: { slots: 3, chokeDiv: 2, venom: true, regrow: false },   // Hydre de Lerne ; la Repousse attend le rang 7
                         legendaire: { slots: 3, chokeDiv: 2, venom: true, regrow: true } },
        rankLore: {
          mortel: "Le serpent des marais, bas dans les roseaux, froid et patient. Il ne charge pas : il attend, se love et frappe au ras du sol quiconque s'approche trop — le premier anneau de l'engeance de Lerne.",
          mythique: "Ce qu'on prenait pour un nœud de couleuvres n'avait qu'un seul corps. L'Hydre est encore jeune et mince : elle enlace une proie à la fois, mais ne la lâche plus.",
          mythologique: "L'Hydre du marais de Lerne et ses neuf têtes, celle qu'affronta Héraclès. Ses gueules venimeuses enserrent plusieurs proies à la fois et distillent leur poison — on ne l'épuise pas, on s'y enlise.",
          legendaire: "Héraclès n'a pu tuer la tête du milieu : il l'a enterrée sous un rocher, au bord de la route de Lerne. Elle a soulevé la pierre, et un corps a repoussé. Tranchez une tête, deux reviennent.",
        },
        noms: { mortel: 'Serpent', mythique: 'Jeune Hydre', mythologique: 'Hydre de Lerne', legendaire: 'Hydre immortelle' }, lore: "Le serpent des marais ; la jeune Hydre, qu'on prenait pour un nœud de couleuvres ; l'Hydre de Lerne aux neuf têtes ; enfin l'Hydre immortelle, dont la tête enterrée par Héraclès a soulevé son rocher." },
      // CYCLOPE d'Olympe : lignée de MÊLÉE lourde aux 3 rangs (Berger → Artisan → Ouranien). L'attaque de BASE est un
      //   écrasement de CONTACT, identique au Berger pour les 3 rangs (même clip Attack, même meleeImpactFrac).
      //   ⚠️ Réconciliation 2026-06-29 : les rangs 2-3 étaient des LANCEURS DE ROCHERS à distance (rankBase
      //   projectile:true) — repassés en mêlée à la demande design, alignés sur le rang 1. Cf. docs/CHANGELOG + docs/05.
      //  - Les 3 rangs partagent le profil `base` (MÊLÉE), montés par RANK_MULT → Artisan/Ouranien sont des
      //    Bergers plus massifs (hp/dmg ∝ rang). Plus de `rankBase` (aucun override de profil de combat) ni de
      //    `rankComp` (les traits dashboard retombent sur le rôle 'heavy' = tank de siège mêlée pour les 3 rangs).
      //  - Le LANCER DE ROCHERS subsiste, mais UNIQUEMENT comme capacité activable « Catapulter » (rankCapacites, clip
      //    Throw, jauge de Faveur) portée par Artisan + Ouranien : frappe de zone à longue portée déclenchée par le
      //    joueur, ≠ attaque de base. Voir `rankCapacites` plus bas (portée propre `portee`, découplée de la mêlée).
      //  - La lignée des Géants d'Asgard (même rôle 'heavy') reste un tank de mêlée identique — aucun changement.
      { id: 'geant', role: 'heavy', b: 'Forge des Cyclopes', lignee: 'Cyclope',
        // Profil de MÊLÉE lourde PARTAGÉ par les 3 rangs : portée de contact 14, gros dégât d'écrasement, cadence
        //   lente, hp de tank. PAS de projectile. « à équilibrer ».
        // meleeImpactFrac : frame d'ÉCRASEMENT (main RightHand à l'extension max avant, apex du geste à ~50 % du clip
        //   Attack). Le dégât tombe au contact, pas au tick. S'applique aux 3 rangs (même clip/rig Mixamo, cf. models.js).
        base: { range: 14, atkSpeed: 0.62, dmg: 16, hp: 86, vision: 76, meleeImpactFrac: 0.50 },
        build: { cost: 170, income: 3, interval: 29.0 },
        // CAPACITÉ DE CRÉATURE — Catapulter (docs/14 §5) : portée par Cyclope Artisan (mythique) + Cyclope Ouranien (légendaire).
        // Activable, alimentée par la FAVEUR DE CRÉATURE (jauge locale par unité, ≠ Faveur joueur — docs/14 §2) :
        // le colosse charge en frappant/encaissant, puis relâche une frappe lourde longue portée sur une ZONE.
        // Depuis le passage des rangs 2-3 en mêlée (2026-06-29), Catapulter est leur SEULE frappe à distance — une
        // frappe séparée déclenchée par le joueur, jusqu'à sa PORTÉE PROPRE `portee` 250 (≫ vision → zone d'incertitude
        // qui s'élargit au-delà de la vision, cf. docs/14 §4 / docs/01 portée vs vision). La zone de visée suit `portee`
        // (édition live incluse). Toutes les valeurs « à équilibrer ».
        // Catapulter est portée par Artisan (mythique, rang 2) ET Ouranien (légendaire, rang 3) ; PAS le Berger mortel.
        //   Les dégâts sont ∝ aux dégâts d'ATTAQUE `u.dmg` (× dmgMult 1,8) → l'Artisan (dmg plus bas) catapulte
        //   automatiquement plus faiblement que l'Ouranien, par rang, sans réglage dédié. Capacité quasi identique sur
        //   les 2 rangs SAUF le LUNGE (`lunge`), PAR RANG (échelle de rendu, cf. ci-dessous) → un objet par rang.
        rankCapacites: (function () {
          // Base commune (tout sauf `lunge`, qui dépend de l'échelle de rendu du rang).
          const base = {
            id: 'catapulter', nom: 'Catapulter', type: 'activable', gauge: 'faveur', cost: 100,
            // PORTÉE PROPRE `portee: 250` : depuis le passage de l'attaque de BASE en mêlée (range 14, 2026-06-29),
            //   Catapulter ne peut plus indexer la portée d'attaque (sinon réduite à 14). On FIGE donc la portée de la
            //   capacité à 250 (l'ancienne portée des rangs lanceurs) → frappe longue portée préservée. La zone de visée
            //   suit `portee` (édition live incluse) ; `abilityRange()` lit `cap.portee` en priorité (cf. js/sim.js).
            behavior: 'catapult', cible: 'zone', portee: 250, aoeRadius: 42, spreadMax: 250, dmgMult: 1.8, attack: 'siege',   // spreadMax = rayon MAX de la zone d'incertitude (à portée max, hors vision) — « à équilibrer »
            // ===== SYNCHRO ANIM/SIM (combat-sync, docs/10 & 14) — paramètres consommés par la SIM (foi côté sim).
            //   Le tir n'est plus instantané : le Cyclope joue le clip 'Throw' (geste de jet, durée naturelle 2,8 s),
            //   LÂCHE le rocher à releaseFrac du clip (pas au cast). L'AVANCE est ANIM-DRIVEN (le clip porte son
            //   root-motion → l'anim déplace le corps ; la sim gèle puis recale, cf. `lunge` plus bas).
            //   duration   : durée du verrou d'anim, en s — calée sur la durée naturelle du clip Throw (models.js
            //                catapultDuration 2,800). Source de vérité SIM ici ; le rendu lit catapultDuration côté models.js.
            //   releaseFrac: fraction du clip (0–1) où le rocher quitte la main → délai de spawn = releaseFrac × duration
            //                (= 0,58 × 2,8 ≈ 1,624 s). Aligné sur models.js catapultReleaseFrac (geste partagé).
            duration: 2.8, releaseFrac: 0.58,
          };
          // ----- LUNGE PAR RANG (anim-driven, combat-sync docs/10 & 14 §6) -----
          //   `lunge` = déplacement NET du root sur tout le clip 'Throw', dans le repère LOCAL du modèle, en
          //   MÈTRES Blender (mesuré headless FK, scratchpad combat-sync), + l'échelle de RENDU du rang. La SIM
          //   tourne ce vecteur par le yaw de visée puis convertit en u-sim (sim.js applyCatapultLunge) — c'est
          //   l'anim qui PORTE l'avance, la sim ne fait que RECALER la position à la fin du verrou.
          //     forward = +Z_local = +3.057 m (avance) ; lateral = +X_local = −0.385 m (dérive latérale).
          //     scale   = def.scale × RANK_SCALE[rank] (models.js / render3d.js) :
          //       Artisan  (mythique)  : 1.89 × 1.32 = 2.495  (→ lancer droit : u.x += 72.6, u.y += 5.3)
          //       Ouranien (legendaire): 1.62 × 1.70 = 2.754  (→ lancer droit : u.x += 80.2, u.y += 5.9)
          //   La composante avant (72.6 / 80.2 u-sim) recolle aux anciens `advance` (73 / 80) — cohérent. « à équilibrer ».
          const lungeLocal = { forward: 3.057, lateral: -0.385 };   // vecteur LOCAL net du root (mètres Blender), commun aux 2 rangs
          const ouranien = Object.assign({}, base, { lunge: Object.assign({}, lungeLocal, { scale: 2.754 }) });   // Cyclope Ouranien (legendaire)
          // ===== CAPACITÉ AUTO — « Rayon de l'œil » (docs/14 §6), première capacité de type 'auto' livrée. =====
          //   ⚠️ PORTÉE PAR LE SEUL CYCLOPE OURANIEN (légendaire, rang 3) — PAS l'Artisan (mythique, rang 2). Décision
          //   design 2026-06-29 : le rayon oculaire est l'apanage des trois Cyclopes d'Hésiode (Brontès/Stéropès/Argès,
          //   forgerons de la foudre de Zeus) ; l'Artisan maçon ne l'a pas (il garde Catapulter seul).
          //   Attaque MAGIQUE auto-déclenchée : dès que la jauge de MANA est PLEINE et qu'un ennemi est en vision, le
          //   Cyclope incline la tête vers le bas et projette de son œil unique un RAYON PERÇANT (`cible: 'ligne'`) qui
          //   traverse tous les ennemis alignés sur sa trajectoire. La mana se recharge en PASSIF (regen, cf. rankGauges)
          //   → le rayon part périodiquement, indépendamment du combat.
          //   - `cible: 'ligne'` : la direction = vers l'ennemi le plus proche en vue (figée au cast, déterministe) ; les
          //     dégâts touchent TOUTE unité ennemie dans un couloir de demi-largeur `beamWidth` jusqu'à `portee`.
          //   - SYNCHRO ANIM/SIM (combat-sync) : `duration` = verrou d'anim (la tête s'incline de `headPitchDeg` vers le
          //     bas puis revient) ; `releaseFrac` = fraction du verrou où le rayon PART (tête à l'inclinaison max). Le
          //     renderer lit `headPitchDeg`/`color` ; la SIM applique les dégâts à `releaseFrac × duration`. « à équilibrer ».
          const rayon = {
            id: 'oeil-fulgurant', nom: "Rayon de l'œil", type: 'auto', gauge: 'mana', cost: 100,   // cost = manaMax → tire jauge PLEINE
            // beamWidth = demi-largeur du couloir touché. ≈ laneHalf (16, CFG.separation) + marge corps → le rayon balaie
            //   TOUTE la largeur du couloir devant l'œil (les unités sont confinées à LANE_Y ± laneHalf). « à équilibrer ».
            behavior: 'beam', cible: 'ligne', attack: 'magie', portee: 250, beamWidth: 20, dmgMult: 1.1,   // dégâts = u.dmg × dmgMult (magie) — « à équilibrer »
            duration: 1.3, releaseFrac: 0.5, headPitchDeg: 60, color: '#b388ff',   // headPitchDeg/color = contrat VISUEL (renderer) ; duration/releaseFrac = foi SIM
          };
          // MUR CYCLOPÉEN (auto, dès le rang 3, docs/14 §9.5) : temps mort seul, sans jauge. Chiffres : CFG.cyclope.wall.
          const mur = { id: 'mur-cyclopeen', nom: 'Mur cyclopéen', desc: 'Dresse un mur de blocs qui arrête les ennemis', type: 'auto', cost: 0, cooldown: 26, behavior: 'wall', cible: 'self' };
          // Polyphème (rangs 5-6) : son clip 'Throw' est un jet sur place (2,7 s, main tendue à 0,5), sans lunge.
          const polypheme = Object.assign({}, base, { duration: 2.7, releaseFrac: 0.5 });
          return { mythique: [mur], mythologique: [mur, polypheme], legendaire: [mur, ouranien, rayon] };   // rayon = Cyclope Ouranien UNIQUEMENT
        })(),
        // Config des jauges de créature (docs/14 §3.1). Jauges PAR RANG, absentes au Berger :
        //   - FAVEUR (combat) alimente Catapulter (Artisan + Ouranien) : démarre à 80 % + régén passive LENTE.
        //   - MANA (passive) alimente le Rayon de l'œil (Ouranien SEUL) : régén continue, démarre bas → le rayon part
        //     périodiquement. resolveGauges ne retient QUE les jauges utilisées par les capacités du rang → l'Artisan
        //     (sans capacité à mana) n'a pas de jauge mana même si on la déclarait ; on ne la déclare donc qu'au légendaire.
        rankGauges: (function () {
          const faveur = { max: 100, onDealt: 0.6, onTaken: 0.4, regen: 4, start: 0.8 };
          const mana = { max: 100, regen: 8, start: 0.25 };   // ~9-10 s pour le 1er rayon, ~12,5 s ensuite — « à équilibrer »
          return { mythologique: { faveur: faveur }, legendaire: { faveur: faveur, mana: mana } };   // mana = Ouranien seul
        })(),
        rankLore: {
          mortel: "Pâtre de haute taille, il a trouvé au fond d'une caverne un crâne énorme, percé d'un seul trou au milieu du front. Il s'en coiffe, et les voyageurs jurent avoir vu un géant à l'œil unique. Il a pourtant deux yeux pour viser, et ses poings font le reste.",
          mythique: "Gastérocheire, « mains-au-ventre », maçon des murs de Mycènes et de Tirynthe, dont chaque bloc pèse plus qu'un attelage. L'œil unique qu'on croyait voir sous le crâne est devenu vrai. Il dresse un mur en travers de la route.",
          mythologique: "Polyphème, fils de Poséidon, le pâtre géant de l'Odyssée : un pic boisé qui se dresse seul, à l'écart des autres. Ulysse n'est pas encore venu, son œil est grand ouvert. Il ne craint pas Zeus, et lance ses rochers sans se pencher.",
          legendaire: "Brontès, Stéropès, Argès — les trois grands Cyclopes d'Hésiode, fils d'Ouranos, forgerons de la foudre de Zeus. Leur jet de pierre est le plus dévastateur, et de leur œil unique jaillit un rai de feu forgé à la source de l'éclair.",
        },
        noms: { mortel: 'Berger au crâne', mythique: 'Cyclope Artisan', mythologique: 'Polyphème', legendaire: 'Cyclope Ouranien' },
        lore: "Berger au crâne : un colosse à deux yeux, coiffé d'un crâne d'éléphant nain dont le trou passe pour un œil unique ; il broie à mains nues. Cyclope Artisan : gastérocheire (« mains-au-ventre »), bâtisseur des murs cyclopéens de Mycènes, Tirynthe et Argos. Polyphème : le pâtre géant de l'Odyssée, fils de Poséidon, avant la venue d'Ulysse ; il lance des rochers sans jamais se courber. Cyclope Ouranien : Brontès, Stéropès et Argès, les trois grands Cyclopes d'Hésiode, fils d'Ouranos, forgerons de la foudre de Zeus — leur jet est le plus dévastateur." },
      // GORGONE (regard pétrifiant, projectile) — le « tir » est le RAYON DE REGARD projeté depuis la TÊTE (pas un objet
      //   lancé d'une main). launchBone = tête (cf. js3d/models.js). projReleaseFrac = frame où le regard/les serpents se
      //   PROJETTENT vers l'avant (apex du geste de tête/chevelure) : Gorgone & Euryale 0,58 (même rig Mixamo, geste de
      //   présentation main/serpents), Méduse 0,75 (la tête s'avance dans l'axe du regard, serpents projetés). Override
      //   PAR RANG via rankBase. projKind 'gaze' : deux rayons partis des yeux (js3d/shots3d.js) ; projColor = teinte de pétrification.
      { id: 'gorgone', role: 'ranged', base: { hp: 26 }, b: 'Antre des Gorgones', lignee: 'Sœurs Gorgones', projReleaseFrac: 0.57, projKind: 'gaze', projColor: '#4fc878',
        // Mortel (rangs 1-2) = Dame aux tresses : une archère, flèche ordinaire lâchée comme celle de la Chasseresse (0,62).
        rankBase: { mortel: { projReleaseFrac: 0.62, projKind: 'arrow', projColor: '#ffe9a0' }, mythologique: { projColor: '#2fd070' }, legendaire: { projColor: '#35d67a' } },
        // CAPACITÉS DE CRÉATURE (docs/14 §9.6) — jauge MANA partagée (régén passive), résolue par rang :
        //   - Euryale (mythique) : « Le Cri d'Euryale » — AUTO, onde en cône qui empile une entrave (→ racine au plafond).
        //   - Méduse (légendaire) : cumule Le Cri + « Regard pétrifiant » — ACTIVABLE en cône (pétrifie par rang de la cible).
        //   MANA partagée : le Cri (auto) tire à mana PLEINE (cost = manaMax) ; Regard pétrifiant coûte MOINS (cost 50) →
        //   le joueur dispose d'une fenêtre de tir manuel entre 50 et 100 de mana, tandis qu'au plein le Cri part seul.
        //   Le COMPORTEMENT en cône (angles/portées/durées) vit dans CFG.gorgone (foi sim) ; le mode visée + réticule de
        //   cône + dézoom + FX/anneaux = ressort de `ui-ux` (différé). PROPRE à Olympe (aucune contamination ARCH). « à équilibrer ».
        rankCapacites: (function () {
          const cri = { id: 'cri-euryale', nom: 'Le Cri des Gorgones', type: 'auto', gauge: 'mana', cost: 100, behavior: 'cri', cible: 'cone' };
          // CONTRAT DE SYNCHRO (combat-sync, docs/10 & 14 §9.6) : le Regard n'est PLUS instantané. Méduse présente son
          //   visage (verrou d'anim `duration`), le faisceau part + la pétrification tombe à `releaseFrac × duration`
          //   (file `world.pendingGazes`). duration = durée du geste (clip 'attack' de Méduse) ; releaseFrac = instant de
          //   PROJECTION du regard, aligné sur le contrat modèle de Méduse (oly_gorgone rangs 5 à 7 : releaseFrac 0.57,
          //   clipDuration 1.233 → launchBone 'mixamorig:Head'). « à équilibrer ».
          const petrify = { id: 'regard-petrifiant', nom: 'Regard pétrifiant', type: 'activable', gauge: 'mana', cost: 50, behavior: 'petrify', cible: 'cone', portee: 150, duration: 1.233, releaseFrac: 0.57 };
          // ÉGIDE (auto, rang 7) : temps mort seul, sans jauge (le Cri et le Regard se partagent déjà la Mana). Chiffres : CFG.gorgone.aegis.
          const egide = { id: 'egide', nom: 'Égide', desc: 'Protège les alliés proches ; qui les frappe au contact est pétrifié un instant', type: 'auto', cost: 0, cooldown: 22, behavior: 'aegis', cible: 'self' };
          return { mythique: [cri], mythologique: [cri, petrify], legendaire: [cri, petrify, egide] };
        })(),
        rankGauges: (function () {
          const mana = { max: 100, regen: 16, start: 0.3 };   // régén passive (Mana) : 1er cri ~4,4 s puis ~6,3 s ; petrify dispo dès ~1,3 s — « à équilibrer »
          return { mythique: { mana: mana }, legendaire: { mana: mana } };
        })(),
        rankLore: {
          mortel: "Reine des rives du lac Tritonis, elle chasse et mène les Libyens au combat. De loin, on croirait que ses tresses rampent sur ses épaules. Ceux qui l'ont vue en sont restés figés : sa beauté suffit à l'expliquer. Ses flèches, elles, n'ont rien d'une légende.",
          3: "La première des trois sœurs que nomme Hésiode ; son nom évoque la force. Les tresses qu'on croyait voir ramper sont devenues de vrais serpents. Quand elle crie, les membres de ceux d'en face se figent.",
          mythique: "Euryale l'immortelle, dont le hurlement de rage — quand tomba sa sœur — retentit sur toute la terre. Son Cri déferle en onde sur ceux d'en face, et leurs membres, saisis d'effroi, se figent sur place.",
          mythologique: "Méduse, la plus redoutée des trois sœurs, et la seule qui puisse mourir : quiconque croise son regard se change en pierre. À son Cri les rangs vacillent ; sous son Regard, ils se dressent statues.",
          legendaire: "Persée offrit sa tête à Athéna, qui la fixa sur son bouclier. À force de vivre parmi les dieux, la tête a retrouvé un corps, et elle a gardé l'égide : qui frappe ceux qu'elle protège devient pierre.",
        },
        noms: { mortel: 'Dame aux tresses', 3: 'Sthéno', mythique: 'Euryale', mythologique: 'Méduse', legendaire: "Méduse de l'Égide" }, lore: "Dame aux tresses : une reine chasseresse, dont les tresses passent de loin pour des serpents. Sthéno, Euryale et Méduse : les trois Gorgones ; Méduse, la plus célèbre, change en pierre quiconque croise son regard. Méduse de l'Égide : revenue parmi les dieux, elle porte le bouclier d'Athéna où l'on avait fixé sa tête." },
    ],
  },
  asgard: {
    nom: 'Asgard', accent: '#9fe0ff', banner: '#cfe8ff', sanctuaire: 'Valhalla', locked: false,
    specialty: { nom: "Peuple sans peur de la mort", desc: "Ses créatures mortelles, aux rangs I et II, font {0} % de dégâts d'attaque en plus. Tuée au corps à corps, une créature rend un dernier coup à celle qui l'abat.", lastBlow: true, brawn: 0.2, brawnTo: 2 },   // docs/05, « à équilibrer »
    powers: [{ id: 'thorfall', nom: 'Marteau de Thor', cost: 60, cooldown: 12, radius: 34, dmg: 36, unlock: 0, behavior: 'thorfall', up: { dmgStep: 0.35 }, desc: "Le marteau tombe du ciel : il blesse et étourdit 1 s les ennemis touchés, reste planté 3 s en foudroyant autour de lui, puis remonte." },
      // Second and third ranks of the wonder of Mjöllnir (docs/05), like Zeus' Storm and Tempest.
      { id: 'thorchain', nom: 'Foudre de Mjöllnir', cost: 110, cooldown: 35, radius: 34, dmg: 60, unlock: 700, wonder: 0, rank: 2, behavior: 'thorchain', up: { dmgStep: 0.5 }, desc: "Le marteau tombe du ciel et étourdit. Planté 3 s, il lance une foudre plus forte, qui saute d'ennemi en ennemi, jusqu'à cinq fois." },
      { id: 'thor', nom: 'Lancer de Mjöllnir', cost: 90, cooldown: 60, radius: 34, dmg: 90, unlock: 900, wonder: 0, rank: 3, behavior: 'mjolnir', up: { dmgStep: 0.5 } },
      { id: 'elus', nom: "Élus d'Odin", cost: 90, cooldown: 45, radius: 0, unlock: 700, behavior: 'elus', targeted: false, desc: "Pendant 12 s, le Valhalla recueille vos morts. Un second clic les renvoie se battre, à pleine vie, pour 10 s." },
      { id: 'gleipnir', nom: 'Gleipnir', cost: 80, cooldown: 30, radius: 60, unlock: 900, behavior: 'gleipnir', desc: "Lie des ennemis pendant 6 s : quand l'un est blessé, les autres le sont aussi. Un second clic les traîne ensemble et les immobilise." }],
    tower: { nom: 'Veille de Heimdall', lore: "Tour de guet du gardien du Bifröst, qui voit et entend tout.", shot: { kind: 'wave', c: '#ffd24a' } },   // onde du Gjallarhorn
    // CONTRAT DE TIMING (combat-sync, docs/10) — fractions du clip Attack, communes aux sept rangs de chaque lignée
    //   (cf. asg_* dans js3d/models.js et docs/12 « Cas des … »). meleeImpactFrac = frame de CONTACT (dégât différé à
    //   frac × cycle via pendingHits) ; projReleaseFrac = frame où le javelot quitte la main (Valkyries).
    //   Un corps par palier, mais même durée et même image de contact. Timing seulement ; stats « à équilibrer ».
    lineages: [
      { id: 'berserker', role: 'melee', base: { hp: 59 }, b: "Hall d'hydromel", lignee: "Guerriers-ours", meleeImpactFrac: 0.489,
        noms: { mortel: "Raider", mythique: "Berserker", mythologique: "Böðvarr Bjarki", legendaire: "Einheri" },
        rankLore: {
          mortel: "Dans la brume, le veilleur a crié à l'ours. C'était un homme sous une peau d'ours, la tête de la bête sur le crâne, la hache au poing. Le veilleur n'a pas eu le temps de rire de son erreur.",
          mythique: "La peau ne s'enlève plus. Il va sans cotte, mord le bord de son bouclier, et ni le feu ni le fer ne le blessent. Quand la fureur retombe, il demande qui a gagné.",
          mythologique: "Le roi Hrólfr se battait, et Bjarki restait assis dans la salle. Devant le roi, un ours géant brisait les rangs. On vint tirer Bjarki de son banc : il se leva, et l'ours disparut.",
          legendaire: "Il est mort debout, et une Valkyrie l'a vu. Au Valhalla, il tombe chaque jour sous les coups de ses frères, et chaque soir ils boivent ensemble. Il s'exerce pour la bataille qu'ils perdront.",
        },
        lore: "Le raider, que sa peau d'ours fait prendre pour la bête ; le Berserker, dont la peau ne s'enlève plus ; Böðvarr Bjarki, assis dans la salle pendant que son ours combat pour le roi ; enfin l'Einheri, élu du Valhalla, qui tombe le jour et festoie le soir en attendant le Ragnarök." },
      { id: 'loup', role: 'fast', base: { hp: 51 }, b: 'Tanière des Úlfheðnar', lignee: "Loups du Ragnarök", meleeImpactFrac: 0.4375,
        noms: { mortel: "Loup", mythique: "Vargr", mythologique: "Sköll", 6: "Hati", legendaire: "Fenrir" },
        rankLore: {
          mortel: "Gris, maigre, le museau rouge du dernier repas. Un lien rompu lui pend au cou : quelqu'un a cru pouvoir l'attacher. On n'a retrouvé ni l'autre bout, ni la main qui le tenait.",
          mythique: "Dans la forêt de Fer, une vieille géante nourrit la race de Fenrir. Celui-ci est haut comme un cheval, et le rouge de sa gueule ne part plus. Dans le Nord, un même mot dit le loup et le hors-la-loi.",
          mythologique: "Le soleil ne traverse pas le ciel, il fuit. Sköll court derrière lui, une braise déjà prise entre les dents. Il n'a jamais ralenti. Le jour de la morsure est écrit.",
          6: "À son frère le soleil, à lui la lune. Hati la suit chaque nuit, gris comme elle, du sang sur le poil. Le soir où il la tiendra, les étoiles quitteront le ciel avec elle.",
          legendaire: "Deux chaînes de fer ont cédé. Le troisième lien était doux comme la soie ; il a coûté sa main à Týr, et il a cédé aussi. Une épée est restée plantée dans sa gueule. Odin sait qui vient.",
        },
        lore: "Le loup au museau rouge, qu'aucun lien n'a retenu ; le Vargr de la forêt de Fer, de la race de Fenrir ; Sköll, qui chasse le soleil, et Hati, qui chasse la lune ; enfin Fenrir, fils de Loki, qui rompt son lien pour dévorer Odin au Ragnarök." },
      { id: 'geant', role: 'heavy', base: { hp: 117 }, b: 'Glacier de Niflheim', lignee: "Géant de givre", meleeImpactFrac: 0.667,
        noms: { mortel: "Colosse des hauts", mythique: "Jötunn", mythologique: "Hymir", legendaire: "Ymir" },
        rankLore: {
          mortel: "Un bûcheron des hauts, large comme deux hommes sous ses peaux de renne, la barbe prise dans la glace. Quand il neige, on le confond avec le glacier. Au dégel, on voit bien que c'est un homme. Le dégel est loin.",
          mythique: "La glace de sa barbe ne fond plus : elle pousse. Ceux de sa race ont connu le gel avant le soleil, et n'ont jamais bien compris à quoi servait l'autre. Il avance, et l'hiver avec lui.",
          mythologique: "Quand Hymir rentre de la chasse, sa barbe tinte et les glaciers résonnent. Sur son dos, un chaudron profond d'une lieue, assez pour la bière de tous les dieux. Thor le lui a pris une fois. Il n'y en aura pas deux.",
          legendaire: "Au temps d'Ymir, il n'y avait ni sable ni mer, rien que le gouffre. De sa chair on fit la terre, de son sang les vagues, de son crâne le ciel. Vous marchez sur lui depuis toujours. Il se relève.",
        },
        lore: "Le colosse des hauts, un bûcheron que la neige fait prendre pour un glacier ; le Jötunn, du peuple du givre, dont la barbe est de vraie glace ; Hymir, le vieux géant de la mer gelée, son chaudron sur le dos ; enfin Ymir, le premier corps, dans lequel fut taillé le monde. Lents comme la glace ; comme elle, ils broient." },
      // Valkyries : à pied au javelot aux rangs 1-2, en vol dès le rang 3 (docs/05). L'altitude est dans js3d/models.js (yOffset) ; aucune règle de sim.
      //   recruitRole = étiquette de la demeure, qui recrute au rang 1. projColor = pointe qui étincelle, absente au rang Mortel.
      { id: 'valkyrie', role: 'flyer', base: { hp: 45, dmg: 8 }, recruitRole: 'ranged', b: 'Bosquet des corbeaux', lignee: "Aile d'Odin", projReleaseFrac: 0.476, projKind: 'javelin',
        rankBase: { mythique: { projColor: '#a9dcff' }, mythologique: { projColor: '#ff8a3c' }, legendaire: { projColor: '#e4ecff' } },
        noms: { mortel: "Vierge au bouclier", mythique: "Valkyrie", mythologique: "Brynhild", legendaire: "Skuld" },
        rankLore: {
          mortel: "Elle a cousu des plumes de corbeau sur sa cape. Quand elle court, le vent l'ouvre, et ceux d'en face jurent avoir vu des ailes. Elle a les deux pieds dans la boue, et le javelot déjà levé.",
          mythique: "Cette fois, ce sont bien des ailes. Elle passe au-dessus de la mêlée, des étincelles à la pointe de sa lance, et choisit ceux qui tomberont. Être choisi est un honneur. Il ne se refuse pas.",
          mythologique: "Odin avait promis la victoire à un vieux roi ; Brynhild le coucha dans l'herbe. Odin la piqua d'une épine de sommeil et ferma sur elle un mur de flammes. Elle s'est réveillée. Les flammes l'ont suivie.",
          legendaire: "La plus jeune des nornes, qui va au combat avec les Valkyries. Son nom dit la dette, et ce qui doit venir. Elle grave dans le bois le jour de chacun, puis passe le réclamer elle-même.",
        },
        lore: "La vierge au bouclier, qui se bat à pied, le javelot au poing, sous une cape en plumes de corbeau ; la Valkyrie, à qui les ailes sont venues et qui choisit les morts ; Brynhild, qu'Odin endormit derrière un mur de flammes ; enfin Skuld, valkyrie et norne, qui connaît le jour de chacun." },
      { id: 'draugr', role: 'tank', base: { hp: 88 }, b: 'Tertre funéraire', lignee: "Morts-vivants", meleeImpactFrac: 0.556,
        noms: { mortel: "L'enterré vif", mythique: "Draugr", 4: "Haugbúi", mythologique: "Glámr", legendaire: "Champion de Hel" },
        rankLore: {
          mortel: "On l'a mis en terre trop tôt. Il a creusé seul, dans le sol gelé, et il est rentré au village, la peau bleue de froid, une pelle à la main. Personne ne lui a ouvert. Il s'en souvient.",
          mythique: "Celui-là est bien mort. Gros comme un bœuf, bleu-noir, sans une trace de pourriture, il pèse si lourd que les attelages renoncent. On l'a enterré deux fois. Deux fois, il est revenu.",
          4: "Assis dans le noir de son tertre, il a compté son or pendant des siècles. Cette nuit, il manquait un anneau. Le Haugbúi s'est levé.",
          mythologique: "Vivant, il gardait les moutons ; mort, il chevauche les toits et brise les maisons. Grettir le terrassa et vit ses yeux sous la lune. Grettir, qui n'avait peur de rien, n'a plus jamais aimé le noir.",
          legendaire: "Une moitié couleur de chair, l'autre bleu-noir, comme sa maîtresse. Hel ne choisit pas ses morts, elle les reçoit. À celui-ci, elle a tendu une épée. Les poèmes ne disent pas son nom.",
        },
        lore: "L'enterré vif, qu'on prend pour un revenant et qui n'a que froid ; le Draugr, bleu-noir et lourd comme un bœuf ; le Haugbúi, qui veille sur l'or de son tertre ; Glámr, le berger mort dont les yeux firent peur à Grettir ; enfin le Champion de Hel, le bras de celle qui reçoit les morts. Ils sont déjà tombés une fois : ils savent se relever." },
      { id: 'serpent', role: 'aoe', base: { hp: 90 }, b: 'Fjord de Midgard', lignee: "Engeance de Midgard", meleeImpactFrac: 0.528,
        noms: { mortel: "Vipère des tertres", mythique: "Lindorm", mythologique: "Fáfnir", legendaire: "Jörmungandr" },
        rankLore: {
          mortel: "Une vipère grise, un zigzag noir sur le dos. Elle s'est glissée dans un collier d'or, au fond d'un tertre, et n'en est plus sortie. Quand le métal brille, elle paraît deux fois plus grosse. On raconte déjà qu'elle grandit.",
          mythique: "Une jeune fille posa un petit serpent sur de l'or. Il grandit, et l'or avec lui ; bientôt il fit le tour de la maison, et il lui fallut un bœuf à chaque repas. L'or est toujours dessous. Personne ne vient le chercher.",
          mythologique: "Il fut un homme. Pour un trésor maudit, il tua son père, chassa son frère et se coucha sur l'or jusqu'à devenir dragon. Le venin coule devant lui, les pièces lui collent au ventre. Le regard, lui, n'a pas changé.",
          legendaire: "Odin le jeta dans la mer. Il y grandit jusqu'à faire le tour du monde et se mordre la queue. Le jour où il lâchera prise, Thor l'abattra, puis fera neuf pas. Neuf, et pas un de plus.",
        },
        lore: "La vipère des tertres, prise dans un collier d'or ; le Lindorm, que l'or fait grandir ; Fáfnir, l'homme que l'or a changé en dragon et dont le venin précède la gueule ; enfin Jörmungandr, si grand qu'il ceint Midgard en se mordant la queue, et que Thor retrouvera au Ragnarök." },
    ],
  },
  khemet: {
    nom: 'Khemet', accent: '#ffd166', banner: '#7fe3d4', sanctuaire: 'Grande Pyramide', locked: false,
    specialty: { nom: "Peuple bâtisseur", desc: "Ses demeures et ses tours ont {0} % de vie en plus. Elles se réparent {1} % plus vite, pour {2} % d'or en moins. Les amulettes de ses créatures retirent {3} % des dégâts des pouvoirs divins.", solid: 0.2, mend: 0.5, amulet: 0.25 },   // docs/05, « à équilibrer »
    // Pouvoirs à BASCULE (mode:'toggle') : auras non ciblées à drain de Faveur continu (voir docs/04).
    // Protection de Rê = analogue de la Foudre (premier pouvoir du panthéon) ;
    // Bouclier d'Osiris = analogue de la Colère de Poséidon (slot 1, débloqué à l'or).
    powers: [
      // Protection de Rê (rayon solaire auto-ciblant) : `dmg` = DÉGÂTS PAR SECONDE du flux au niveau 1 — volontairement FAIBLE (chip défensif),
      //   qui monte sur les 13 niveaux via up.dmgStep (niv 1 = 18/s ; niv 13 = round(18×5.2) = 94/s). divineDmgVal(p,0) = dps du flux continu ;
      //   le DoT applique dps par petits pas de raProtection.dmgTick via accumulateur (cf. raProtection). « à équilibrer »
      // `drain` statique = seuil d'allumage (garde de toggleDivine) ; aligné sur raProtection.drainBase. La source de vérité du drain réel reste raDrain() (drainBase + drainPerLvl×niveau).
      { id: 're', nom: 'Protection de Rê', cost: 0, cooldown: 0, radius: 0, dmg: 12, unlock: 0, mode: 'toggle', behavior: 'ra_burn', drain: CFG.raProtection.drainBase, rise: 0.2, up: { dmgStep: 2 } },
      // rise: Favour per second added each second it stays lit (p.worn, js/sim.js): without it, a large reserve would pay for ever.
      // Bouclier d'Osiris : réduit tous les dégâts subis par les bâtiments + Sanctuaire du joueur (tous types).
      // resist : la valeur qui fait foi vit dans CFG.osiris.resist (lue par damage()).
      { id: 'osiris', nom: "Bouclier d'Osiris", cost: 0, cooldown: 0, radius: 0, unlock: 700, mode: 'toggle', behavior: 'osiris_ward', drain: CFG.osiris.drain, rise: 0.2, up: { drainStep: 2 } },
      { id: 'pesee', nom: 'Pesée du cœur', cost: 0, cooldown: 20, radius: 70, unlock: 900, mode: 'toggle', targeted: true, behavior: 'pesee', drain: 14, desc: "Un piège. Dès qu'un ennemi entre dans la zone, la balance pèse les dégâts de chacun. Puis Ammit dévore le plus meurtrier, et la pesée recommence. Un rang 7 survit : elle le secoue sans qu'il puisse attaquer, et il perd la moitié de sa vie. Éteinte, la balance doit se recharger avant d'être reposée." },
      { id: 'crue', nom: 'Crue du Nil', cost: 0, cooldown: 0, radius: 0, unlock: 900, mode: 'toggle', behavior: 'crue', drain: 12, rise: 0.2, desc: "L'eau sort de la Pyramide et avance tant que la Faveur est payée. Elle soigne vos créatures et ralentit les ennemis. Éteinte, elle laisse une terre noire qui soigne encore un peu pendant 15 s." },
      { id: 'sekhmet', nom: 'Fureur de Sekhmet', cost: 0, cooldown: 0, radius: 0, unlock: 900, mode: 'toggle', behavior: 'sekhmet', drain: 8, desc: "Vos créatures frappent plus fort et se soignent en tuant. Mais la fureur monte, et son coût avec elle. Éteignez-la à temps : si votre Faveur tombe à zéro, Sekhmet se retourne contre les vôtres." },
      // Wonder of Ra: ranks II and III, at the end of the list (decks name a power by its place). Same beam, range and drain as rank I for the second ; the third is cast, and lasts only a while.
      { id: 're2', nom: 'Pyramidion de Rê', cost: 0, cooldown: 0, radius: 0, dmg: 24, unlock: 700, wonder: 0, rank: 2, needs: 3, mode: 'toggle', behavior: 'ra_perch', drain: CFG.raProtection.drainBase, rise: 0.2, up: { dmgStep: 1 }, desc: "Le pyramidion quitte la pyramide : envoyez-le au-dessus d'une de vos tours. Son rayon part de là. Si la tour tombe, il rentre." },
      { id: 're3', nom: 'Zénith de Rê', cost: 40, cooldown: 75, radius: 40, dmg: 90, unlock: 900, wonder: 0, rank: 3, needs: 3, behavior: 'ra_zenith', baseCap: { sanctuary: 0.12, building: 0.35 }, desc: "Le pyramidion s'élève jusqu'à surplomber la route, puis son rayon tombe droit sous lui. Cliquez pour le diriger : il se déplace lentement. Il dévore la Faveur, et s'éteint avec elle." },
      // Wonder of the scales: ranks II and III, on the whole road.
      { id: 'pesee2', nom: 'Balance de Maât', cost: 0, cooldown: 20, radius: 0, unlock: 900, wonder: 2, rank: 2, needs: 3, mode: 'toggle', behavior: 'pesee_each', drain: 14, desc: "Sur toute la route, une balance se dresse au-dessus de chaque ennemi qui blesse les vôtres, et penche à chaque coup. Quand elle a fini de pencher, Ammit le dévore. L'adversaire la voit aussi." },
      { id: 'pesee3', nom: "Faim d'Ammit", cost: 0, cooldown: 20, radius: 0, unlock: 900, wonder: 2, rank: 3, needs: 3, mode: 'toggle', behavior: 'pesee_line', drain: 14, desc: "Ammit vise la lignée ennemie qui a fait le plus de dégâts depuis le début de la partie. À intervalle régulier, elle en dévore la créature la plus meurtrière, où qu'elle soit sur la route. L'adversaire voit quelle lignée est visée." },
    ],
    // Tour : le SPHINX (remplace l'Obélisque). 3 stades à corps de lion, fidèles à Karnak.
    // `stages` = nom et fiche par PALIER de rang (1-2, 3-6, 7), cf. towerIdentity ; les stats suivent CFG.tower comme toute tour.
    tower: {
      nom: 'Sphinx', lore: "Gardien à corps de lion des allées de Karnak ; son regard canalise le feu de Rê sur les intrus.",
      shot: { kind: 'sunray', c: '#ffb52e' },   // rayon solaire
      stages: [
        { key: 'criosphinx',   nom: 'Criosphinx',   tete: 'bélier (Amon)',     lore: "Sphinx à tête de bélier d'Amon, gardien des allées processionnelles de Karnak." },
        { key: 'hieracosphinx', nom: 'Hiéracosphinx', tete: 'faucon (Horus/Rê)', lore: "Sphinx à tête de faucon, voué au soleil : son regard porte plus loin et frappe plus vite." },
        { key: 'androsphinx',   nom: 'Androsphinx',   tete: 'humaine (Gizeh)',   lore: "Sphinx à tête royale, grand gardien de la nécropole de Gizeh : nul intrus n'échappe à son regard." },
      ],
    },
    lineages: [
      // 1. Légion du Bia — tank ; lignée HORS MYTHOLOGIE (licence assumée, docs/05 « Refonte Khemet pour les 7 rangs », docs/15 §8),
      //   remplace les Soldats de Montou (2026-12-21) ; Montou à tête de faucon passe en réserve (aucune donnée).
      //   7 paliers (conteur) : Conscrit · Porte-Éclat · Veilleur du Seuil · Lance d'Aube · Fils des Étoiles · Porteur du Disque · L'Impérissable.
      //   Format de transition à 3 contenus (tierOfRank) : mortel = rang 1 (Conscrit, rangs 1-2), mythique = rang 3 (Veilleur du Seuil,
      //   premier rang du palier 3-6), legendaire = rang 7 (L'Impérissable). Pas encore de champ « nom par rang 1-7 » en data.
      //   CAPACITÉS À VENIR (pas implémentées) : tir à courte portée d'un globe solaire chargé (dès le Porte-Éclat), puis lance ;
      //   réduction des dégâts subis croissante avec l'armure de bia. Pour l'instant : archétype tank pur.
      // SOLDAT (estoc de lance, mêlée) — meleeImpactFrac = frame de CONTACT de l'estoc, en fraction du cycle (dégât différé via pendingHits).
      //   Les 7 rangs partagent l'armature et le clip Attack du Conscrit (soldat_montou.glb, bia_r2..r7.glb) : pointe à l'extension max à
      //   l'image 19/45 → 0,422 à TOUS les rangs (MESURÉ glb-check --contact SpearTip, 2026-12-21) ; plus de rankBase.
      //   Miroir du contrat khe_bia (js3d/models.js).
      { id: 'bia', role: 'tank', base: { hp: 97 }, b: 'Caserne du Bia', lignee: 'Légion du Bia', meleeImpactFrac: 0.422,
        noms: { mortel: 'Conscrit', mythique: 'Veilleur du Seuil', legendaire: "L'Impérissable" }, lore: "Au Premier Temps, quand les dieux régnaient sur la terre, le ciel était de bia, le métal ; ce qui en tombait, on l'appela l'os de Seth, et Horus le dompta. Le conscrit n'en porte qu'un reflet sous la peau : rang après rang, le métal monte des os à la chair, jusqu'à l'Impérissable, dont les membres sont des étoiles du nord qui ne se couchent jamais." },
      // 2. Serpopard — mêlée/contrôle ; signature Enlacement mortel (immobilise + dégâts).
      // Contrat de mêlée, identique aux quatre paliers (même moteur félin) : la gueule claque à l'image 16/32 du clip Attack → 0,5. Au rang 7, la tête à couronne
      //   blanche mord. Queue de serpent dès le rang 3 : licence demandée par le concepteur (docs/05). Miroir du contrat khe_serpopard (js3d/models.js).
      { id: 'serpopard', role: 'melee', base: { hp: 71 }, b: 'Antre du Serpopard', lignee: "Félin prédynastique", meleeImpactFrac: 0.5,
        noms: { mortel: "Léopard du Nil", mythique: "Serpopard", mythologique: "Serpopard de Narmer", legendaire: "Serpopard des Deux Terres" },
        rankLore: {
          mortel: "Le léopard des rives du Nil. Dans les hautes herbes, on ne voit que sa tête et son dos : le guetteur jure que son cou n'a pas de fin. Le guetteur se trompe. Pour l'instant.",
          mythique: "Le cou s'est allongé pour de bon, et la queue s'est couverte d'écailles. Les graveurs des premiers rois l'ont mis dans la pierre sans écrire son nom : ceux qui le savaient n'ont pas jugé utile de le dire.",
          mythologique: "La bête de la palette du roi Narmer. Deux hommes la tenaient en laisse au jour où l'on comptait les vaincus. La corde est rompue ; la pierre, elle, est restée sur sa peau.",
          legendaire: "Une tête porte la couronne blanche, l'autre la rouge, et un seul cœur bat dessous. Tant que les deux regardent du même côté, les Deux Terres tiennent.",
        },
        lore: "Le léopard du Nil, dont on jure dans les hautes herbes que le cou n'en finit pas ; le Serpopard des palettes, au cou et à la queue de serpent ; celui de Narmer, que deux hommes tenaient en laisse ; enfin le Serpopard des Deux Terres, un seul corps sous deux couronnes. Enlacement mortel : son étreinte fige une cible clé." },
      // 3. Chacal/Anubis — rapide mêlée ; signature Charge de meute.
      // CHACAL (morsure, mêlée) — meleeImpactFrac = image où la gueule CLAQUE, en fraction du cycle (dégât différé via pendingHits).
      //   Rangs 1 à 6 (chacals, même armature) : image 16/32 du clip Attack = extension max de l'os Jaw → 0,5. Rang 7 (Anubis debout, coup de sceptre ouas) :
      //   image 14/32, os SceptreTip → 0,4375. Miroir du contrat khe_chacal (js3d/models.js).
      { id: 'chacal', role: 'fast', base: { hp: 52 }, b: "Sanctuaire d'Anubis", lignee: "Chacal d'Anubis", meleeImpactFrac: 0.5, rankBase: { legendaire: { meleeImpactFrac: 0.4375 } },
        noms: { mortel: "Chacal du désert", mythique: "Gardien d'Anubis", mythologique: "Haleur de la barque de Rê", legendaire: "Anubis" },
        rankLore: {
          mortel: "Il rôde au bord des nécropoles, là où le sable garde les morts. On le chasse, il revient. On a fini par croire qu'il veillait.",
          mythique: "Noir comme la terre qui rend la vie, l'oreille bordée d'or, il se couche sur le coffre des tombes et n'en bouge plus. Aucun sceau ne vaut son regard.",
          mythologique: "Quand le soleil meurt à l'ouest, sa barque ne sait plus avancer seule. Les chacaux prennent la corde et la halent jusqu'au matin. Il n'a jamais lâché la corde.",
          legendaire: "Celui qui est sur sa montagne. Il a lié les bandelettes d'Osiris, il tient la balance et sait le poids de chaque cœur. Il ne juge pas dans la colère. Un dieu ne meurt pas : vaincu, il se retire.",
        },
        lore: "Le chacal du désert qui rôde aux lisières des nécropoles ; le gardien d'Anubis, couché en sentinelle sur le coffre des tombes ; le haleur, qui tire la barque de Rê dans la nuit ; puis Anubis lui-même, qui veille sur la balance et conduit les morts. Charge de meute : harcèle les arrières." },
      // 4. Scorpions d'Isis — zone/poison ; signature Piqûre venimeuse (DoT empilable). Les Sept scorpions qui escortent Isis
      //   (stèle Metternich) : Befen (3-4), Tefen (5-6, les autres versent leur venin sur sa queue), puis la déesse-scorpion Isis-Hededyt (7). Serket reste hors
      //   de la lignée : son lien avec les Sept n'est pas dans la stèle (interprétation moderne). Cf. docs/05 et docs/15 §4.
      // Contrat de mêlée, identique aux quatre paliers : le dard est planté à l'image 18/36 du clip Attack (extension max de l'os Stinger) → 0,5.
      //   Miroir du contrat khe_scorpion (js3d/models.js).
      { id: 'scorpion', role: 'aoe', base: { hp: 103 }, b: 'Nid des Sept', lignee: "Scorpions d'Isis", meleeImpactFrac: 0.5,
        noms: { mortel: "Scorpion noir", mythique: "Befen", mythologique: "Tefen, dard des Sept", legendaire: "Isis-Hededyt" },
        rankLore: {
          mortel: "Il dort sous la pierre plate, et la pierre est chaude. Celui qui la soulève n'a qu'une chose à apprendre, et il l'apprend une fois.",
          mythique: "Isis fuyait Seth, son enfant contre elle, et sept scorpions l'escortaient. Befen marchait derrière. Qui suit une déesse ne regarde pas en arrière : c'est à lui de le faire.",
          mythologique: "Une riche femme ferma sa porte à Isis. Alors les six autres versèrent leur venin sur la queue de Tefen, et Tefen passa sous la porte. Toutes les couleurs de sa queue sont des frères.",
          legendaire: "Le visage est celui d'Isis, le dard est resté. À Edfou, la déesse-scorpion se tient près de Rê et frappe ce qui s'en approche. Une déesse ne meurt pas : vaincue, elle se retire.",
        },
        lore: "Le scorpion noir du désert ; Befen, qui marche derrière Isis quand elle fuit Seth ; Tefen, sur le dard de qui ses frères versèrent tout leur venin le soir où l'on ferma une porte à la déesse ; puis Isis-Hededyt, la déesse-scorpion qui défend Rê. Piqûre venimeuse : dégâts sur la durée empilables." },
      // 5. Serpent — distance ; signature Crachat de venin. Forme de serpent constante (règle 15, docs/03) : Serpent des sables → Rerek (Livre des Morts ch. 39)
      //   → Serpent de Bakhou (ch. 108) → Apophis, l'ennemi de Rê. Le venin part de l'os Mouth à l'image 14/30 → 0,467 aux quatre paliers.
      //   Licence (docs/15 §4) : Apophis ne sert personne, Khemet le lâche contre l'ennemi ; jamais « allié », jamais « Seigneur du Chaos ».
      { id: 'serpent', role: 'ranged', base: { hp: 37 }, b: 'Marais du Nil', lignee: "Serpent du chaos", projReleaseFrac: 0.467, projKind: 'spit', projColor: '#e0a92e',
        rankBase: { mythique: { projColor: '#8aa531' }, mythologique: { projColor: '#ff7a1e' }, legendaire: { projColor: '#6a35b0' } },
        noms: { mortel: "Serpent des sables", mythique: "Rerek", mythologique: "Serpent de Bakhou", legendaire: "Apophis, l'ennemi de Rê" },
        rankLore: {
          mortel: "Deux yeux au ras de la dune, et le sable qui respire. Les caravaniers disent qu'il attend. Il attend, en effet.",
          mythique: "Les morts ont une formule contre lui : arrière, Rerek, ne bouge plus. On l'écrit sur leurs rouleaux depuis des siècles, et depuis des siècles il faut la réécrire.",
          mythologique: "Trente coudées sur la montagne du levant, l'avant du corps cuirassé de silex et de métal. Son nom est « celui qui est dans sa flamme ». Chaque soir, son œil se tourne vers la barque de Rê.",
          legendaire: "Chaque nuit il se dresse devant la barque, chaque nuit on l'abat, chaque nuit il revient. Il ne sert personne. Khemet l'a seulement tourné, une fois, vers ceux qui viennent du dehors.",
        },
        lore: "Le serpent des sables qui guette sous la dune ; Rerek, que le Livre des Morts repousse au nom de Rê ; le serpent de Bakhou, couché sur la montagne du levant, celui qui est dans sa flamme ; puis Apophis, l'ennemi de Rê. Apophis ne sert personne : Khemet le lâche contre ses ennemis comme on ouvre une digue. Crachat de venin à distance." },
      // 6. Sobek — lourd/siège ; signature Terreur (repousse à l'engagement).
      // Contrat de mêlée, identique aux quatre paliers (même armature reptile) : la gueule claque à l'image 18/36 du clip Attack → 0,5.
      //   Miroir du contrat khe_sobek (js3d/models.js).
      { id: 'sobek', role: 'heavy', base: { hp: 138 }, b: 'Bassin de Sobek', lignee: "Crocodile de Sobek", meleeImpactFrac: 0.5,
        noms: { mortel: "Crocodile du Nil", mythique: "Crocodile de cire", mythologique: "Crocodile de Ménès", legendaire: "Sobek, fils de Neith" },
        rankLore: {
          mortel: "Un tronc qui dérive, et qui remonte le courant. Le Nil nourrit tout le monde, lui compris.",
          mythique: "Un prêtre trompé le modela dans la cire, long comme la main, et le posa sur l'eau. Il grandit jusqu'à sept coudées et emporta l'amant au fond du lac. Il attend qu'on le rappelle ; alors il redeviendra cire.",
          mythologique: "Le premier roi fuyait ses propres chiens. Le lac était devant lui, et le crocodile lui offrit son dos. Ménès bâtit une ville sur l'autre rive. Le passeur, lui, porte encore ses fleurs.",
          legendaire: "Fils de Neith, seigneur de Shedet, au visage vigilant. Les eaux sont sa sueur et les rives verdissent quand il passe. Un dieu ne meurt pas : vaincu, il se retire.",
        },
        lore: "Le crocodile du Nil ; le crocodile de cire, qu'un prêtre jeta dans l'eau et qui devint vrai ; le crocodile de Ménès, qui porta le premier roi sur son dos à travers le lac ; puis Sobek, fils de Neith, seigneur de Shedet, au visage vigilant. Terreur : effraie et repousse brièvement les mêlées légères à l'engagement." },
      // 7. Faucon de Rê — volant ; signature Éclair solaire (tir perçant, anti-aérien).
      { id: 'aigle', role: 'flyer', base: { hp: 64, dmg: 9 }, b: 'Pic de Rê', lignee: "Faucon de Rê", projReleaseFrac: 0.476, projKind: 'sunlance', projColor: '#ffb21e',
        rankBase: { mythique: { projColor: '#ff7a1a' }, mythologique: { projColor: '#ffc52e' }, legendaire: { projColor: '#ff8a1e' } },
        noms: { mortel: "Faucon du désert", mythique: "Faucon solaire de Rê", mythologique: "Faucon d'or", legendaire: "Rê-Horakhty" },
        rankLore: {
          mortel: "Il tourne si haut que la chaleur le porte. À midi, on ne peut pas le regarder : il s'est mis devant le soleil.",
          mythique: "Il a volé trop près, trop longtemps. Le bord de ses ailes ne s'est jamais éteint ; il a cessé de s'en étonner.",
          mythologique: "« Je suis apparu en grand faucon d'or, sorti de l'œuf. » Le mort qui sait ces mots se lève avec un dos de sept coudées et des ailes de pierre verte. Rien ne finit : on change de forme.",
          legendaire: "Le faucon des deux horizons. Le matin naît sous son aile gauche, le soir se couche sous la droite. Un dieu ne meurt pas : vaincu, il se retire jusqu'à l'aube.",
        },
        lore: "Le faucon du désert qui fend l'aube ; le faucon solaire de Rê, aux ailes brûlées de lumière ; le Faucon d'or, forme que prend le mort justifié pour monter au ciel ; enfin Rê-Horakhty, le faucon des deux horizons, couronné du disque que ceint l'uræus. Éclair solaire : tir perçant à distance, couvre l'anti-aérien." },
    ],
  },
  svarga: {
    nom: 'Svarga', accent: '#ffb066', banner: '#7f9bff', sanctuaire: 'Mont Meru', locked: false,
    specialty: { nom: "Peuple des offrandes", desc: "Un sixième pouvoir divin, et ses pouvoirs reviennent {0} % plus vite.", zeal: 0.15 },   // zeal: shorter recharge and faster Favour (docs/05), « à équilibrer »
    altar: 6,   // sa spécialité : un emplacement, une pioche et une carte de pouvoir de plus
    powers: [{ id: 'vajra', nom: "Vajra d'Indra", cost: 80, cooldown: 20, radius: 50, dmg: 33, unlock: 0, behavior: 'vajra', up: { dmgStep: 0.35 }, desc: "Désignez un ennemi. Pendant 5 s, chaque coup qu'il reçoit gonfle les eaux. Puis le vajra tombe : les ennemis proches subissent la moitié de ces dégâts et sont repoussés, vos créatures sont soignées." },
      { id: 'agni', nom: "Brasier d'Agni", cost: 90, cooldown: 35, radius: 22, dmg: 12, unlock: 700, behavior: 'agni', up: { dmgStep: 0.35 }, desc: "Un autel brûle les ennemis sur la route. Chaque créature qui y meurt, des deux camps, l'élargit et le ranime. Après 6 s sans offrande, il s'éteint." },
      { id: 'tandava', nom: 'Danse de Shiva', cost: 110, cooldown: 55, radius: 80, dmg: 9, unlock: 900, behavior: 'tandava', up: { dmgStep: 0.25 }, desc: "Shiva danse la fin d'un monde, dans un cercle de flammes. Ses coups pleuvent d'un ennemi à l'autre, de plus en plus vite et de plus en plus fort. Battez son tambour : cliquez quand le cercle clair touche les flammes. Chaque battement réussi élargit le feu et frappe tout le cercle. Au quatrième, son pied cloue au sol l'ennemi le plus fort. Une erreur arrête la danse." },
      { id: 'vishnou', nom: 'Trois Pas de Vishnou', cost: 120, cooldown: 60, radius: 40, unlock: 900, behavior: 'vishnou', desc: "Placez trois pas, chacun plus grand et plus loin : les ennemis en sont repoussés. Cliquez ensuite sur une empreinte : chaque demeure y envoie aussitôt sa vague, et les suivantes y arrivent." },
      { id: 'durga', nom: 'Armes de Durga', cost: 110, cooldown: 70, radius: 60, unlock: 900, behavior: 'durga', desc: "Désignez une de vos créatures. Les alliées proches, de son rang ou en dessous, se fondent en elle et lui donnent leur vie et leur force. Elle frappe plus vite, plusieurs ennemis à la fois, avec tous les types d'attaque. Si l'une d'elles tire, elle tire aussi. Ses coups portent les effets de toutes." },
      { id: 'brahma', nom: 'Vœu de Brahma', cost: 100, cooldown: 55, radius: 12, unlock: 1100, behavior: 'brahma', desc: "Une de vos créatures devient invulnérable, sauf à un seul type d'attaque, tiré au hasard et affiché au-dessus d'elle. L'adversaire le voit aussi. Les pouvoirs divins ne la blessent jamais." },
      // Wonder of Brahma: ranks II and III, at the end of the list (decks name a power by its place).
      { id: 'brahma2', nom: 'Grâce de Brahma', cost: 130, cooldown: 70, radius: 45, unlock: 1100, wonder: 5, rank: 2, needs: 3, behavior: 'brahma_field', desc: "Toutes vos créatures de la zone deviennent invulnérables, sauf à un seul type d'attaque, le même pour toutes, tiré au hasard et affiché au-dessus d'elles." },
      { id: 'brahma3', nom: 'Bâton de Brahma', cost: 160, cooldown: 90, radius: 45, unlock: 1100, wonder: 5, rank: 3, needs: 3, behavior: 'brahma_rod', desc: "Toutes vos créatures de la zone deviennent invulnérables, sauf à un seul type d'attaque, et chaque coup reçu revient à celui qui l'a donné." }],
    tower: { nom: 'Vajra-stupa', lore: "Stûpa surmonté du vajra (foudre) d'Indra, qui frappe les intrus.", shot: { kind: 'bolt', c: '#35c8ff' } },
    lineages: [
      { id: 'naga', role: 'ranged', base: { hp: 30 }, b: 'Patala', lignee: "Nagas", rankBase: { mortel: { projReleaseFrac: 0.619 }, mythique: { projReleaseFrac: 0.472, projKind: 'venom', projColor: '#a6e04a' }, mythologique: { projReleaseFrac: 0.5, projKind: 'venom', projColor: '#6fbf3a' }, legendaire: { projReleaseFrac: 0.5, projKind: 'breath', projColor: '#3a3440' } },
        noms: { mortel: "Dévot du cobra", mythique: "Naga", mythologique: "Takshaka", legendaire: "Vasuki" },
        rankLore: {
          mortel: "À contre-jour, un cobra se dresse, plus haut qu'un homme, le capuchon ouvert. Approche : ce sont des feuilles de palmier tressées, et dessous, un archer. Sa flèche est partie pendant que tu regardais la coiffe.",
          mythique: "Cherche où la coiffe est nouée : il n'y a plus de nœud. Le capuchon s'ouvre quand il respire, et la langue qui goûte l'air est fendue. Son peuple a ses palais sous la terre. Il te regarde comme on regarde quelqu'un qui rêve.",
          mythologique: "On avait annoncé au roi Parikshit la morsure de Takshaka, avant sept jours. Le roi s'enferma dans un palais dressé sur un seul pilier. Le dernier soir, un ver couleur de cuivre sortit d'un fruit, et le roi sourit. C'était Takshaka.",
          legendaire: "Pour tirer l'ambroisie de l'océan, il fallait une corde. Ce fut Vasuki, enroulé autour d'une montagne, les dieux d'un côté, les Asuras de l'autre. Il souffla une fumée noire mêlée de flammes ; elle devint nuage, et sa pluie rafraîchit ceux qui tiraient. Sept têtes te font face. Qui tient la corde, à présent ?",
        },
        lore: "Le dévot du cobra, un archer que sa coiffe de palmes fait prendre pour un serpent ; le Naga, dont le capuchon est devenu chair ; Takshaka, qui se cacha dans un fruit pour mordre un roi ; enfin Vasuki, la corde vivante avec laquelle on baratta l'océan, et dont le souffle mêle la fumée et la flamme." },
      { id: 'garuda', role: 'flyer', base: { hp: 39, dmg: 9 }, b: 'Aire de Garuda', lignee: "Oiseaux de Garuda", projReleaseFrac: 0.476, projKind: 'plume', projColor: '#8a3f20',
        rankBase: { mythique: { projColor: '#c06a1c' }, mythologique: { projColor: '#5a5f68' }, legendaire: { projColor: '#d8901c' } },
        noms: { mortel: "Milan brahmane", mythique: "Suparna", mythologique: "Jatayu", legendaire: "Garuda" },
        rankLore: {
          mortel: "Un rapace roux à tête blanche, comme il en tourne au-dessus des ports. Le soir, le soleil prend dans ses ailes, et des gens joignent les mains : ils ont vu Garuda. Ce n'est qu'un milan, dit le sceptique. Ceux qui joignent les mains le savent aussi.",
          mythique: "Grand comme un homme, il descend des fils de Garuda. Des plumes blanches dessinent sur sa poitrine un nœud de bon augure. Le serpent qui pend à ses serres est son cousin. Son peuple ne vit que de ses parents les serpents, et c'est pourquoi, dit-on, la sainteté des brahmanes lui reste fermée.",
          mythologique: "Il avait soixante mille ans, et il dormait, quand Sita appela. Ravana était jeune, armé, debout sur son char. Jatayu brisa l'arc, puis le char, et ne tomba que les ailes tranchées. Rama le pleura comme un père. Entre ses serres, il serre encore un morceau du char.",
          legendaire: "Pour libérer sa mère, esclave des serpents, il traversa l'armée des dieux et un mur de feu. Il prit l'ambroisie et n'en but pas une goutte. Vishnu lui offrit un vœu : il voulut être placé plus haut que lui. Il en offrit un à son tour : Vishnu lui demanda de le porter. Tous deux ont dit oui. Lequel est au-dessus de l'autre ?",
        },
        lore: "Le milan brahmane, que le soleil du soir fait prendre pour Garuda ; le Suparna, du peuple d'oiseaux qui se nourrit de serpents ; Jatayu, le vieux vautour qui brisa le char de Ravana et y laissa ses ailes ; enfin Garuda, l'oiseau d'or qui vola l'ambroisie aux dieux et devint la monture de Vishnu." },
      { id: 'rakshasa', role: 'melee', base: { hp: 44 }, b: 'Lanka', lignee: "Démons de Lanka", meleeImpactFrac: 0.5,
        noms: { mortel: "Guerrier masqué de Lanka", mythique: "Rakshasa", mythologique: "Kumbhakarna", legendaire: "Ravana" },
        rankLore: {
          mortel: "De longs crocs, des yeux exorbités, une crinière couleur de nuit. Tout cela est en bois peint, et derrière respire un soldat de l'île, trapu, le sabre à la main. Il ne retire plus son masque, même pour dormir. Ses compagnons n'osent plus lui demander pourquoi.",
          mythique: "Il a voulu ôter le masque. Il n'y avait plus de masque. Une nuit, à Lanka, Hanuman a vu ceux de son peuple : les uns difformes, les autres beaux. Ils prennent la forme qui leur plaît, et celui-ci a choisi les crocs.",
          mythologique: "Il dort six mois et veille un jour. Pour le réveiller, on a battu les tambours et fait marcher des éléphants sur lui ; il a bâillé. Il a dit à Ravana, son frère, qu'enlever Sita était une faute. Puis il a pris sa pique, et il y est allé.",
          legendaire: "Tous les mille ans, il jetait au feu une de ses têtes. À la dixième, Brahma l'arrêta et lui rendit les neuf autres. Il n'eut pas l'immortalité, seulement la promesse que ni les dieux ni les démons ne le tueraient. Les hommes ? De la paille, disait-il. Dix visages, et pas un ne l'a prévenu.",
        },
        lore: "Le guerrier masqué de Lanka, dont les crocs sont en bois peint ; le Rakshasa, qui n'a plus de masque à ôter ; Kumbhakarna, le géant qu'on réveille pour une guerre dont il a blâmé la cause ; enfin Ravana, le roi aux dix têtes et aux vingt bras, que les dieux ne pouvaient tuer et qui prenait les hommes pour de la paille." },
      { id: 'vanara', role: 'fast', base: { hp: 39 }, b: 'Forêt de Kishkindha', lignee: "Peuple Vanara", meleeImpactFrac: 0.4444,
        noms: { mortel: "Guerrier au singe", mythique: "Vanara de Kishkindha", mythologique: "Vali", legendaire: "Hanuman" },
        rankLore: {
          mortel: "Il file sous les arbres, et une longue queue rayée fouette l'air derrière lui. C'est une bande d'étoffe, nouée à la ceinture. Un singe est peint sur son plastron, un bâton tourne dans ses mains. Au village, on jure l'avoir vu grimper avec cette queue. Il n'a pas démenti.",
          mythique: "Plus rien n'est noué à sa ceinture, et la queue fouette toujours. Pelage doré, fleur rouge à l'oreille, il se bat avec ce que la forêt lui tend : un rocher, un arbre entier. Son visage te rappelle quelqu'un. Lequel de vous deux imite l'autre ?",
          mythologique: "Avant chaque aurore, il va d'un océan à l'autre saluer le soleil, et revient sans être essoufflé. Un démon à forme de buffle l'a défié à sa porte ; il l'a pris par les cornes. À son cou brille la guirlande d'or d'Indra, son père. Il a tout vu venir, sauf une flèche, et le pardon qu'il devait à son frère.",
          legendaire: "Devant l'océan, chaque Vanara comptait jusqu'où il saurait bondir, et Hanuman se taisait. Il fallut lui rappeler qui il était : le fils du vent. Alors il grandit, et d'un seul bond il fut à Lanka, l'anneau de Rama dans la main, pour rendre l'espoir à Sita. Il demeure tant que l'on conte cette histoire. S'il quitte le combat, c'est qu'on la conte ailleurs.",
        },
        lore: "Le guerrier au singe, un éclaireur dont la queue n'est qu'une étoffe ; le Vanara de Kishkindha, qui arrache les arbres pour se battre ; Vali, le roi que protège la guirlande d'or d'Indra ; enfin Hanuman, le fils du vent, qui franchit l'océan d'un bond pour retrouver Sita. Entre les voir et les avoir sur soi, il n'y a qu'un bond." },
      { id: 'elephant', role: 'heavy', base: { hp: 88 }, b: "Étable d'Airavata", lignee: "Éléphants d'Indra", meleeImpactFrac: 0.5,
        noms: { mortel: "Éléphant de guerre", mythique: "Gaja", mythologique: "Saumanasa", legendaire: "Airavata" },
        rankLore: {
          mortel: "Un éléphant blanc, à quatre défenses : l'ennemi recule, et c'est tout ce qu'on voulait. Deux défenses sont en bois doré, attachées au harnais. La blancheur est de la craie. Quand il pleut, il redevient gris. Il ne devient pas plus léger.",
          mythique: "Il a plu toute la nuit, et il est resté clair comme un nuage. On a cherché les attaches des deux autres défenses : elles poussent. On a vu ses pareils aux portes du palais de Ravana. Il avance sans hâte, et c'est le chemin qui raccourcit.",
          mythologique: "Les fils de Sagara creusaient la terre quand ils trouvèrent, à l'ouest, une montagne qui respirait. C'était Saumanasa, l'un des quatre éléphants qui soutiennent le monde. Ils firent le tour de lui avec respect, prirent de ses nouvelles et creusèrent plus loin. S'il est ici, qui porte l'ouest ?",
          legendaire: "On barattait l'océan, et l'océan rendait ses merveilles : la lune, une déesse, un cheval blanc. Puis parut Airavata, immense, avec ses quatre défenses blanches, et Indra le prit pour monture. Un voile de nuages s'accroche à ses pattes. Suit-il l'orage, ou l'orage le suit-il ?",
        },
        lore: "L'éléphant de guerre, blanchi à la craie et paré de deux fausses défenses ; le Gaja, qui en a quatre vraies et la couleur des nuages ; Saumanasa, qui soutient l'ouest du monde ; enfin Airavata, l'éléphant blanc sorti de l'océan baratté, monture d'Indra. Rien ne les presse : ce qu'ils poussent finit par céder." },
      { id: 'gandharva', role: 'ranged', base: { hp: 30 }, b: 'Cour des Gandharvas', lignee: "Gandharvas", projReleaseFrac: 0.625, rankBase: { legendaire: { projReleaseFrac: 0.5, projKind: 'note', projColor: '#ffd873' } },
        noms: { mortel: "Joueur de vina", mythique: "Gandharva", mythologique: "Chitraratha", legendaire: "Vishvavasu" },
        rankLore: {
          mortel: "De loin, il marche sans toucher terre. C'est l'écharpe : le vent la gonfle, et l'œil fait le reste. Il joue de la vina à la cour, et porte à la main un petit arc que personne ne remarque. On écoute la dernière note ; on n'entend pas la flèche.",
          mythique: "Le vent est tombé, et l'écharpe flotte encore. Regarde l'herbe sous ses pieds : elle n'est pas couchée. Le Rig-Veda dit que les Gandharvas ont le vent pour chevelure. Il tend son arc comme on accorde un instrument, l'oreille contre la corde.",
          mythologique: "Une nuit, il interdit la rive du Gange aux fils de Pandu. Arjuna répondit que le fleuve est à tous, et brûla son char. Le vaincu offrit au vainqueur l'art de voir tout ce que l'on désire voir, et ils furent amis. Son nom parle d'un char splendide. Il le porte à pied.",
          legendaire: "Le Rig-Veda lui demande de chanter ce qui est vrai, et ce que nous ne savons pas. Il mesure l'espace entre la terre et le ciel. Les yeux clos, il joue, et l'horizon tient entre ses mains. Quand la note s'arrête, tu ne sais plus si tu l'écoutais ou si tu en faisais partie.",
        },
        lore: "Le joueur de vina, que son écharpe gonflée semble soulever de terre ; le Gandharva, musicien du ciel à la chevelure de vent ; Chitraratha, l'archer qui défia Arjuna au bord du Gange et y perdit son char ; enfin Vishvavasu, le Gandharva céleste du Rig-Veda, qui mesure l'espace. Leur musique vient de loin ; leurs flèches aussi." },
    ],
  },
};

/* Résout une map rang→clé de ROLE_COMP en map rang→liste de traits (copie, retombe sur la clé brute). */
function buildRankComp(rankCompKeys) {
  const out = {};
  for (const r of RANK_ORDER) {
    const key = rankCompKeys[r];
    out[r] = (ROLE_COMP[key] || []).slice();
  }
  return out;
}

/* Dérivation : construit les maps plates CREATURES / BUILDING_DEFS + l'ordre de build par faction. */
if (typeof MFEssai !== 'undefined') MFEssai.join(FACTIONS);   // a contribution being tried (docs/28)
const CREATURES = {};
const BUILDING_DEFS = {};
const FACTION_IDS = Object.keys(FACTIONS);
// Ordre d'AFFICHAGE des boutons dans l'écran « Choisissez votre faction » (uniquement présentation —
// FACTION_IDS reste l'ordre canonique pour le reste de la logique). Ordre voulu : Olympe, Khemet, Asgard, Svarga.
const FACTION_MENU_IDS = ['olympe', 'khemet', 'asgard', 'svarga'];
// Pantheons still being made (docs/05): the choice screens show them face down. A name only, no rules: they are not in FACTIONS.
const UPCOMING_SKIES = [
  { id: 'chine', nom: 'Kunlun', lieu: 'Montagne des immortels' },
  { id: 'afrique', nom: 'Orun', lieu: 'Monde des orishas' },
  { id: 'japon', nom: 'Takamagahara', lieu: 'Haute Plaine du ciel' },
  { id: 'polynesie', nom: 'Hawaiki', lieu: 'Terre des ancêtres' },
];
// Factions jouables : seule l'Olympe l'est au proto ; les autres sont « en développement » et seront
// débloquées une à une dans le jeu final (cf. docs/06). Source de vérité = flag `locked` ci-dessus.
function factionLocked(fid) { return !!(FACTIONS[fid] && FACTIONS[fid].locked); }

/* Les structures ci-dessus restent la SOURCE FRANÇAISE (canonique). La localisation FR/EN/ZH est
 * appliquée EN PLACE par localizeData() (bas de fichier), re-jouable à chaud depuis un instantané
 * français → changer de langue ne recharge pas la page (cf. js/i18n.js, hook onLangChange). */
(function deriveFactionData() {
  for (const fid of FACTION_IDS) {
    const F = FACTIONS[fid]; F.id = fid; F.divine = F.powers[0]; const order = [];
    for (const L of F.lineages) {
      const A = ARCH[L.role];
      const cid = fid.slice(0, 3) + '_' + L.id;
      L.creatureId = cid;
      // base = preset de rôle (partagé) + override PAR-LIGNÉE (L.base) : permet à une lignée de dévier
      // sans muter ARCH (ex. Cyclope d'Olympe = preset 'heavy' mais projectile/range/atkSpeed propres).
      const base = Object.assign({}, A.base, L.base || {});
      // comp = liste de traits affichés : par défaut celle du rôle, sinon override par clé (L.comp) ou liste explicite.
      const comp = Array.isArray(L.comp) ? L.comp.slice() : (ROLE_COMP[L.comp] || ROLE_COMP[L.role] || []).slice();
      // compByRank = traits de dashboard PAR RANG (pour une lignée dont les traits varient d'un rang à l'autre).
      // L.rankComp mappe rang → clé de ROLE_COMP ; getInfo() choisit la liste selon e.rank, sinon retombe sur `comp`.
      const compByRank = L.rankComp ? buildRankComp(L.rankComp) : null;
      // build = coûts de recrutement du rôle + override par-lignée (L.build) éventuel.
      const build = Object.assign({}, A.build, L.build || {});
      CREATURES[cid] = {
        nom: L.noms, kind: A.kind, base: base, attack: L.attack || A.attack, armor: L.armor || A.armor,
        // lignee = nom de la LIGNÉE (≠ noms par rang) : la famille dont les 3 rangs sont des membres
        // (ex. lignée « Cyclope » → Berger au crâne / Cyclope Artisan / Ouranien). Repli sur le nom Mortel si absent.
        lignee: L.lignee || L.noms.mortel,
        // rankBase = overrides de stats PAR RANG (fusionnés sur `base` dans computeStats selon le rang).
        rankBase: L.rankBase || null,
        // rankFormation (docs/14 §9.1, capacité passive « Synaspismos ») = flag par rang → la lignée bénéficie du mur
        // de boucliers/lances en formation (Myrmidon + Champion). Résolu par rang dans computeStats (st.formation).
        // SURVIT à la couche Balance (non capturé/édité — cf. capture(), comme rankBite). (Remplace rankBlock/rankPriorityTarget, retirés 2026-07-05.)
        rankFormation: L.rankFormation || null,
        // NICHÉE D'ÉCHIDNA (docs/14 §9.3) — passives de rang, résolues par rang (st.heads/st.tetany), SURVIVENT à la
        // couche Balance (non capturées/éditées, comme rankCapacites) : rankBite = nb de têtes ; rankTetany = tétanie (bool).
        rankBite: L.rankBite || null,
        rankTetany: L.rankTetany || null,
        // ENGEANCE DE LERNE (docs/14 §9.4) — config de CONSTRICTION par rang (slots/chokeDiv/venom/regrow), résolue
        // par rang (st.constrict → u.constrict). PROPRE à Olympe (les serpents d'Asgard/Khemet ne la déclarent pas →
        // null). SURVIT à la couche Balance (non capturée/éditée, comme rankBite).
        rankConstrict: L.rankConstrict || null,
        // CHASSERESSES D'ARTÉMIS (docs/14 §9.2) — proba d'ESQUIVE des TIRS par rang (Nymphe/Atalante). Résolue par rang
        // (st.dodge → u.dodge). PROPRE à Olympe (les autres archers `ranged` ne la déclarent pas → 0). SURVIT à la couche Balance.
        rankDodge: L.rankDodge || null,
        faction: fid, role: L.role, competences: comp, compByRank: compByRank, lore: L.lore || '',
        // rankLore = fiche culturelle PAR RANG (mortel/mythique/legendaire). `lore` reste la fiche de LIGNÉE
        // (les 3 rangs d'un coup), consommée par le bâtiment de recrutement et par les lignées qui n'ont pas
        // encore de fiches par rang. getInfo() sert rankLore[rank] en priorité, avec repli sur `lore`.
        rankLore: L.rankLore || null,
        // Contrat projectile pour le RENDU/ANIM (cf. spawnProjectile dans sim.js) : forme du projectile,
        // couleur, délai d'armement « ramasser → lever → lancer ». La sim reste déterministe (aucun état rendu).
        projKind: L.projKind || 'arrow', projColor: L.projColor || null, projWindup: L.projWindup || 0,
        projReleaseFrac: L.projReleaseFrac != null ? L.projReleaseFrac : null,
        // Mêlée : instant de CONTACT en fraction du cycle (0–1). Si défini, le dégât mêlée est retardé à
        // meleeImpactFrac × cycleEffectif (frame de l'estoc) au lieu du tick d'attaque. Cf. sim.js (pendingHits).
        meleeImpactFrac: L.meleeImpactFrac != null ? L.meleeImpactFrac : null,
        // CAPACITÉS DE CRÉATURE (docs/14) : déclarations brutes portées par la lignée, résolues PAR RANG dans
        // computeStats (st.capacites / st.gauges). `capacites` = valable à tous les rangs ; `rankCapacites[rank]`
        // = réservé à un rang (ex. Catapulter au seul légendaire). `gauges` = config de jauge (mana/faveur), surchargée
        // par rang via `rankGauges`. Ces champs SURVIVENT à la couche Balance (non capturés/édités — cf. capture()).
        capacites: L.capacites || null,
        rankCapacites: L.rankCapacites || null,
        gauges: L.gauges || null,
        rankGauges: L.rankGauges || null,
      };
      BUILDING_DEFS[cid] = {
        id: cid, nom: L.b, type: 'recruit', cost: build.cost, income: build.income, interval: build.interval,
        creatureId: cid, faction: fid, role: L.role, recruitRole: L.recruitRole || L.role,
        competences: ['Produit : ' + L.noms.mortel, 'Évoluable (rangs 2 à 7)', 'Génère du revenu'],
        lore: 'Bâtiment de recrutement (' + F.nom + '). ' + (L.lore || ''),
      };
      order.push(cid);
    }
    const tid = fid.slice(0, 3) + '_tour';
    BUILDING_DEFS[tid] = {
      id: tid, nom: F.tower.nom, type: 'tower', cost: 150, hp: 280, range: 74, dmg: 18, atkSpeed: 0.85, attack: 'perce', faction: fid, shot: F.tower.shot,
      competences: ['Attaque les ennemis à portée', 'Évoluable (rangs 2 à 7)', 'Peut se poser sur la route'], lore: F.tower.lore || '',
    };
    order.push(tid);
    F.buildOrder = order;
  }
})();

/* Capacités de créature résolues pour un rang (docs/14 §3) : capacites (tous rangs) ∪ rankCapacites[rank].
 * Renvoie TOUJOURS un tableau (vide si aucune). Les défs sont partagées par référence (pas de mutation runtime). */
function resolveCapacites(c, rank) {
  const out = [];
  if (Array.isArray(c.capacites)) for (const cap of c.capacites) out.push(cap);
  const own = rankContent(c.rankCapacites, rank);
  if (Array.isArray(own)) for (const cap of own) out.push(cap);
  return out;
}

/* Config de jauge effective d'un rang (docs/14 §3.1) : gauges de lignée + override rankGauges[rank], MAIS ne
 * retient QUE les jauges réellement utilisées par les capacités du rang (`cap.gauge`). {} si aucune capacité à jauge. */
function resolveGauges(c, rank, caps) {
  const used = {};
  for (const cap of caps) if (cap && cap.gauge) used[cap.gauge] = true;
  if (!Object.keys(used).length) return {};   // aucune capacité à jauge → pas de jauge (supporte tout nom de jauge, ex. `defense`)
  const merged = {};
  if (c.gauges) for (const g in c.gauges) merged[g] = Object.assign({}, c.gauges[g]);
  const own = rankContent(c.rankGauges, rank);
  if (own) for (const g in own) merged[g] = Object.assign({}, merged[g] || {}, own[g]);
  const out = {};
  for (const g in merged) if (used[g]) out[g] = merged[g];
  return out;
}

/* Values tried in the mode « Rééquilibrage » (js/workshop.js, docs/06), laid over those of the data. null the rest of the time: nothing changes. kind: 'crea', 'home' or 'tower'. */
let TUNING = null;
function tuned(kind, id, rank, st) { return TUNING ? TUNING(kind, id, rankNum(rank), st) : st; }

/* Calcul des stats finales : base × rang (docs/03). `rank` : 1..7, ou un palier historique (son premier rang). */
/* plain: without the strength of its people (docs/05), as in the trials of the gods and the introduction. */
function computeStats(cid, rank, plain) {
  const c = CREATURES[cid];
  const m = RANK_MULT[rankNum(rank)], S = (FACTIONS[c.faction] || {}).specialty, brawn = !plain && S && S.brawn && rankNum(rank) <= S.brawnTo ? 1 + S.brawn : 1;
  // base effective = base de lignée + override PAR RANG éventuel (rankBase[rank]). Permet à une lignée d'ajuster
  // ses stats par rang (ex. Hoplite d'Olympe : armure 'plaque' au Légendaire ; Serpent : meleeImpactFrac par rang),
  // voire de changer de profil de combat. La méta projectile (projKind/projColor/projWindup) peut aussi y être surchargée.
  // At ranks 5-6 the tier override ('mythique', edited by the balance panel) applies first, then the lineage's own one.
  const eb = c.rankBase ? Object.assign({}, c.base, c.rankBase[tierOfRank(rank)], rankContent(c.rankBase, rank)) : c.base;
  // Capacités de créature (docs/14) résolues pour ce rang + config de jauge effective (seules les jauges
  // réellement utilisées par les capacités du rang). `range` de rang sert de repli à `cap.portee` côté sim.
  const capacites = resolveCapacites(c, rank);
  const gauges = resolveGauges(c, rank, capacites);
  return tuned('crea', cid, rank, {
    hp: Math.round(eb.hp * m),
    dmg: Math.round(eb.dmg * m * brawn),
    range: eb.range,
    speed: eb.speed,
    atkSpeed: eb.atkSpeed,
    vision: eb.vision || CFG.vision,
    projectile: !!eb.projectile,
    // attack/armor résolus PAR RANG : override rankBase[rank] (porté par eb) sinon valeur de lignée.
    attack: eb.attack || c.attack, armor: eb.armor || c.armor, kind: c.kind,
    // métadonnées de projectile (forme/couleur/délai d'armement) — consommées par spawnUnit puis spawnProjectile.
    // La méta projectile suit le rang : si rankBase[rank] la fournit, elle prime sur celle de la lignée.
    projKind: eb.projKind || c.projKind || 'arrow',
    projColor: eb.projColor || c.projColor || null,
    projWindup: eb.projWindup != null ? eb.projWindup : (c.projWindup || 0),
    // Instant de lancer en FRACTION du cycle (0–1) — prime sur projWindup (secondes) côté sim s'il est défini.
    projReleaseFrac: eb.projReleaseFrac != null ? eb.projReleaseFrac : (c.projReleaseFrac != null ? c.projReleaseFrac : null),
    // Vitesse de LANCER imposée (unités-sim/s) — calée sur la vitesse de la MAIN au frame de release (cf. docs/10).
    // null → modèle temps-de-vol borné (refSpeed). Suit le rang (eb prime sur la lignée).
    projSpeed: eb.projSpeed != null ? eb.projSpeed : (c.projSpeed != null ? c.projSpeed : null),
    // Mêlée : instant de CONTACT en FRACTION du cycle (0–1) — le dégât mêlée est retardé à cette frame (estoc).
    // Peut être surchargé par rang (eb) ; null → dégât mêlée appliqué au tick (comportement historique).
    meleeImpactFrac: eb.meleeImpactFrac != null ? eb.meleeImpactFrac : (c.meleeImpactFrac != null ? c.meleeImpactFrac : null),
    // Capacités de créature (docs/14) : tableau des défs résolues pour le rang ([] si aucune) + config de jauge
    // effective ({} si aucune). spawnUnit (sim.js) en dérive l'état runtime (u.capacites, u.mana/u.faveur…).
    capacites: capacites,
    gauges: gauges,
    // Synaspismos (docs/14 §9.1) : flag de formation pour CE rang (Myrmidon/Champion → true ; Hoplite/mortel → false).
    // Consommé par spawnUnit (u.formation) puis updateFormations()/damage()/boucle d'unités (mur de lances) dans sim.js.
    formation: !!rankContent(c.rankFormation, rank),
    // Nichée d'Échidna (docs/14 §9.3) : nb de têtes mordantes pour CE rang (0 = attaque simple) et
    // tétanie (bool). Consommés par spawnUnit (u.heads / u.tetany) puis la boucle d'unités (collectBites/maintainTetany).
    heads: rankContent(c.rankBite, rank) || 0,
    tetany: !!rankContent(c.rankTetany, rank),
    amulet: !plain && S && S.amulet || 0,   // Khemet (docs/05): share of the damage of divine powers taken away, read by damage() and by the sheet
    // Engeance de Lerne (docs/14 §9.4) : config de constriction pour CE rang (slots/chokeDiv/venom/regrow) ou null.
    // Consommée par spawnUnit (u.constrict) puis updateConstriction() dans sim.js.
    constrict: rankContent(c.rankConstrict, rank) || null,
    // Chasseresses d'Artémis (docs/14 §9.2) : proba d'ESQUIVE des TIRS pour CE rang (0 = ne pare aucun tir).
    // Consommée par spawnUnit (u.dodge) puis le tirage d'esquive dans damage().
    dodge: rankContent(c.rankDodge, rank) || 0,
  });
}

/* Économie de la DEMEURE (bâtiment de recrutement) résolue PAR RANG (docs/04) : production (`interval`, s),
 * revenu (`income`, + CFG.incomeRank par rang) et `cost`. Le `cost` change de sens selon le rang :
 *   - rang 1   : prix de CONSTRUCTION (BUILDING_DEFS[cid].cost) ;
 *   - rang 2-7 : coût d'ÉVOLUTION PAR DEMEURE pour atteindre ce rang (défaut CFG.evolve[rang]).
 * Overrides dans BUILDING_DEFS[cid].rankBuild[palier] (partagés par les rangs du palier) ; sinon valeurs de base/défaut. */
function demeureParams(cid, rank) {
  const bd = BUILDING_DEFS[cid]; if (!bd) return null;
  const n = rankNum(rank);
  const ov = (bd.rankBuild && bd.rankBuild[tierOfRank(n)]) || {};
  const defCost = n === 1 ? bd.cost : CFG.evolve[n];
  return tuned(bd.type === 'tower' ? 'tower' : 'home', cid, n, {
    interval: ov.interval != null ? ov.interval : bd.interval,
    income:   ov.income   != null ? ov.income   : bd.income + CFG.incomeRank * (n - 1),
    cost:     ov.cost     != null ? ov.cost     : defCost,
  });
}

/* Gold to build it, at rank 1. */
function priceOf(id) { const d = BUILDING_DEFS[id]; return Math.round(tuned(d.type === 'tower' ? 'tower' : 'home', id, 1, { cost: d.cost }).cost); }

/* The specialty of a people, in one sentence (docs/05). */
function specialtyText(faction) { const s = FACTIONS[faction].specialty; return tr(s.desc).replace('{0}', Math.round(100 * (s.evolve || s.solid || s.zeal || s.brawn || 0))).replace('{1}', Math.round(100 * (s.mend || 0))).replace('{2}', Math.round(100 * (1 - 1 / (1 + (s.mend || 0))))).replace('{3}', Math.round(100 * (s.amulet || 0))); }

/* Stats d'une TOUR à un rang donné, améliorations comprises (docs/04 §2). */
function towerScale(rank) { return 1 + CFG.tower.scaleStep * (rankNum(rank) - 1); }
function towerStats(defId, rank, statUp) {
  const d = BUILDING_DEFS[defId], n = rankNum(rank), m = RANK_MULT[n];
  const up = s => 1 + CFG.statUpgrade.step * ((statUp && statUp[s]) || 0);
  const st = tuned('tower', defId, n, { hp: d.hp * m, dmg: d.dmg * m, range: d.range + CFG.tower.rangeStep * (n - 1), atkSpeed: d.atkSpeed + CFG.tower.atkSpeedStep * (n - 1) });
  return { hp: Math.round(st.hp * up('hp')), dmg: Math.round(st.dmg * up('dmg')), range: Math.round(st.range * up('range')), atkSpeed: st.atkSpeed * up('atkSpeed') };
}
/* Nom et fiche du PALIER d'une tour (Sphinx de Khemet : Criosphinx → Hiéracosphinx → Androsphinx) ; sinon ceux de la tour. */
function towerIdentity(defId, rank) {
  const def = BUILDING_DEFS[defId], st = FACTIONS[def.faction].tower.stages;
  const s = st && st[RANK_ORDER.indexOf(tierOfRank(rank || 1))];
  return s ? { nom: tr(s.nom), lore: tr(s.lore) } : { nom: def.nom, lore: def.lore || '' };
}

/* =====================================================================
 * Balance — couche d'OVERRIDE des chiffres d'équilibrage (docs/03).
 *
 * Les défauts canoniques vivent en clair dans CREATURES.base / .rankBase et dans les
 * multiplicateurs globaux (RANK_MULT / CFG.statUpgrade). Ce module pose PAR-DESSUS une
 * couche d'ajustements éditables à chaud (panneau Tweakpane debug, js/debug-stats.js), sans toucher
 * au code source. Workflow voulu : tweaker en live → exporter le DIFF (data/balance.json) → committer
 * ce fichier → il est ré-appliqué au boot. Cf. CLAUDE.md (« les chiffres qui font foi vivent en data »).
 *
 * Précédence au boot : défauts (source) → data/balance.json (baseline committée) → tweaks locaux
 * (localStorage `mythfight_balance`, session de travail en cours). L'export combine les deux derniers
 * en un seul diff autoportant, committable tel quel.
 * ===================================================================== */
const Balance = (function () {
  const KEY = 'mythfight_balance';
  const STAT_KEYS = ['hp', 'dmg', 'range', 'speed', 'atkSpeed', 'vision'];
  // Paramètres de la DEMEURE (bâtiment de recrutement, BUILDING_DEFS[cid]) : vitesse de production
  // (`interval`, secondes entre deux spawns → plus petit = plus rapide), coût et revenu. « à équilibrer ».
  const BUILD_KEYS = ['interval', 'cost', 'income'];
  const num = function (v) { return typeof v === 'number' && isFinite(v); };
  // ne garde que les champs numériques d'un objet (filet de sécurité à l'import d'un JSON arbitraire)
  const numOnly = function (o) { const r = {}; if (o) for (const k in o) if (num(o[k])) r[k] = o[k]; return r; };

  // Applique un override d'économie de demeure. Forme attendue (par rang) : { mortel:{interval,cost,income},
  // mythique:{…}, legendaire:{…} } → Mortel écrit la base de BUILDING_DEFS[cid], Mythique/Légendaire écrivent rankBuild[rank].
  // Tolère l'ANCIEN format plat ({interval,cost,income}) → traité comme le rang Mortel.
  const applyBuild = function (cid, b) {
    const bd = BUILDING_DEFS[cid]; if (!bd || !b) return;
    if (num(b.interval) || num(b.cost) || num(b.income)) { Object.assign(bd, numOnly(b)); return; }   // ancien format plat
    for (const rank in b) {
      const p = numOnly(b[rank]);
      if (rank === 'mortel') { Object.assign(bd, p); continue; }
      if (!bd.rankBuild) bd.rankBuild = {};
      if (!bd.rankBuild[rank]) bd.rankBuild[rank] = {};
      Object.assign(bd.rankBuild[rank], p);
    }
  };

  // Instantané profond des SEULS champs numériques éditables (capturé APRÈS deriveFactionData → base déjà fusionnée).
  function capture() {
    const creatures = {};
    for (const cid in CREATURES) {
      const c = CREATURES[cid];
      // attack/armor : types de combat (enum string, par créature — communs aux 3 rangs). Cf. TYPE_MULT / ATK_LABELS / ARM_LABELS.
      const e = { base: {}, rankBase: {}, build: {}, attack: c.attack, armor: c.armor };
      for (const k of STAT_KEYS) if (num(c.base[k])) e.base[k] = c.base[k];
      if (c.rankBase) for (const r in c.rankBase) {
        e.rankBase[r] = {};
        for (const k of STAT_KEYS) if (num(c.rankBase[r][k])) e.rankBase[r][k] = c.rankBase[r][k];
        // types de combat surchargés PAR RANG (enum string) — cf. computeStats (eb.attack/armor).
        if (typeof c.rankBase[r].attack === 'string') e.rankBase[r].attack = c.rankBase[r].attack;
        if (typeof c.rankBase[r].armor === 'string') e.rankBase[r].armor = c.rankBase[r].armor;
      }
      // Demeure (recrutement) : économie capturée PAR RANG (interval/cost/income effectifs par rang via demeureParams).
      const bd = BUILDING_DEFS[cid];
      if (bd) for (const r of RANK_ORDER) {
        const ep = demeureParams(cid, r); if (!ep) continue;
        e.build[r] = {};
        for (const k of BUILD_KEYS) if (num(ep[k])) e.build[r][k] = ep[k];
      }
      creatures[cid] = e;
    }
    return {
      globals: {
        rankMult: Object.assign({}, RANK_MULT),
        statUpgrade: { baseCost: CFG.statUpgrade.baseCost, growth: CFG.statUpgrade.growth, step: CFG.statUpgrade.step },
      },
      creatures: creatures,
    };
  }

  // DÉFAUTS de référence — instantané servant de base au diff et au reset. Normalement figé ; le bloc de
  // BALANCE BAKÉE (généré dans js/data.js, cf. tools/bake-balance.js) le « rebase » après application pour
  // que les valeurs bakées DEVIENNENT la nouvelle référence (diff vide au reload, reset → valeurs bakées).
  let DEFAULTS = capture();

  // Applique un override (forme = sous-ensemble de capture()) EN PLACE sur les structures vivantes.
  function apply(ov) {
    if (!ov || typeof ov !== 'object') return;
    if (ov.globals) {
      const g = ov.globals;
      if (g.rankMult) Object.assign(RANK_MULT, numOnly(g.rankMult));
      if (g.statUpgrade) Object.assign(CFG.statUpgrade, numOnly(g.statUpgrade));
    }
    if (ov.creatures) for (const cid in ov.creatures) {
      const c = CREATURES[cid]; if (!c) continue;
      const e = ov.creatures[cid]; if (!e) continue;
      if (e.base) Object.assign(c.base, numOnly(e.base));
      if (e.rankBase) for (const r in e.rankBase) {
        if (!c.rankBase) c.rankBase = {};
        if (!c.rankBase[r]) c.rankBase[r] = {};
        Object.assign(c.rankBase[r], numOnly(e.rankBase[r]));
        // types de combat par rang : on n'accepte qu'un enum connu (numOnly ci-dessus a ignoré les strings).
        const er = e.rankBase[r];
        if (typeof er.attack === 'string' && ATK_LABELS[er.attack]) c.rankBase[r].attack = er.attack;
        if (typeof er.armor === 'string' && ARM_LABELS[er.armor]) c.rankBase[r].armor = er.armor;
      }
      if (e.build) applyBuild(cid, e.build);
      // types de combat : on n'accepte qu'une valeur d'enum connue (clé d'ATK_LABELS / ARM_LABELS).
      if (typeof e.attack === 'string' && ATK_LABELS[e.attack]) c.attack = e.attack;
      if (typeof e.armor === 'string' && ARM_LABELS[e.armor]) c.armor = e.armor;
    }
  }

  // Remet les structures vivantes aux défauts pristine (utilisé par reset avant ré-application).
  function restoreDefaults() { apply(DEFAULTS); }

  // Diff minimal entre l'état VIVANT et les défauts pristine → objet committable (uniquement les champs changés).
  function diff() {
    const cur = capture(), out = { version: 1, globals: {}, creatures: {} };
    const dg = DEFAULTS.globals, cg = cur.globals;
    for (const grp of ['rankMult', 'statUpgrade']) {
      const sub = {};
      for (const k in cg[grp]) if (cg[grp][k] !== dg[grp][k]) sub[k] = cg[grp][k];
      if (Object.keys(sub).length) out.globals[grp] = sub;
    }
    if (!Object.keys(out.globals).length) delete out.globals;
    for (const cid in cur.creatures) {
      const d = DEFAULTS.creatures[cid], c = cur.creatures[cid]; if (!d) continue;
      const e = {};
      const baseD = {}; for (const k in c.base) if (c.base[k] !== d.base[k]) baseD[k] = c.base[k];
      if (Object.keys(baseD).length) e.base = baseD;
      const rbD = {};
      for (const r in c.rankBase) {
        const sub = {}; const dr = d.rankBase[r] || {};
        for (const k in c.rankBase[r]) if (c.rankBase[r][k] !== dr[k]) sub[k] = c.rankBase[r][k];
        if (Object.keys(sub).length) rbD[r] = sub;
      }
      if (Object.keys(rbD).length) e.rankBase = rbD;
      const buildD = {}, db = d.build || {}, cb = c.build || {};   // build PAR RANG : { mortel:{…}, mythique:{…}, legendaire:{…} }
      for (const r in cb) {
        const sub = {}, dr = db[r] || {};
        for (const k in cb[r]) if (cb[r][k] !== dr[k]) sub[k] = cb[r][k];
        if (Object.keys(sub).length) buildD[r] = sub;
      }
      if (Object.keys(buildD).length) e.build = buildD;
      if (c.attack !== d.attack) e.attack = c.attack;
      if (c.armor !== d.armor) e.armor = c.armor;
      if (Object.keys(e).length) out.creatures[cid] = e;
    }
    return out;
  }

  // Persistance locale (session de travail) — le diff vivant, re-appliqué au boot par-dessus balance.json.
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(diff())); } catch (e) {} }
  function clearLocal() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function loadLocal() { try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }

  let _committed = null;   // contenu de data/balance.json (baseline committée), pour le reset

  // Boot : défauts (déjà en place) → balance.json (async) → tweaks locaux par-dessus.
  function bootApply() {
    const local = loadLocal();
    let done = false;
    const finish = function () { if (done) return; done = true; if (local) apply(local); };
    try {
      fetch('data/balance.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (ov) { if (ov) { _committed = ov; apply(ov); } finish(); })
        .catch(finish);
    } catch (e) { finish(); }
  }

  return {
    STAT_KEYS: STAT_KEYS,
    apply: apply, diff: diff, capture: capture,
    saveLocal: saveLocal, clearLocal: clearLocal,
    bootApply: bootApply,
    // Rebase la référence sur l'état courant — utilisé par le bloc de BALANCE BAKÉE pour que les valeurs
    // bakées deviennent les nouveaux défauts (diff vide ensuite ; reset y revient).
    rebaseDefaults: function () { DEFAULTS = capture(); },
    // Reset complet : défauts de référence + baseline committée (balance.json), oublie la session locale.
    reset: function () { clearLocal(); restoreDefaults(); if (_committed) apply(_committed); },
  };
})();

/* Zones de construction de chaque joueur (placement libre, façon RTS). Coords sim.
 * Deux rectangles par camp : au-dessus ET en dessous du chemin (lane centrale = y 180). « à équilibrer ».
 * Refonte du terrain (2026-12-16, docs/01 « Dimensions du terrain ») : le rendu 3D mappe la sim de façon
 * ANISOTROPE (1 sim = 0,105 u-monde en X, 0,18 en Z — cf. MAP dans js3d/render3d.js). Les dimensions
 * ci-dessous sont donc calées en unités-MONDE :
 *  - bord intérieur à 36 sim du centre (6,5 u) → un bâtiment (≤ 4,4 u de côté) posé au ras de la zone ne
 *    déborde plus sur la route (route dessinée ±4,2 u = ±laneHalf + corps des unités) ;
 *  - 52 sim de profondeur → 3 rangées de bâtiments (pas BUILD_MIN_DY) ; 218 sim de long → 8 colonnes
 *    (pas BUILD_MIN_DX). 48 emplacements « grille » par camp (l'IA), davantage en placement libre. */
/* BUILD_ZONE : terrain court (3 rangées), celui des épreuves, de l'introduction, de l'Étau et de la Discorde. WIDE_ZONE : 1v1, 2v2 et 3v3 (demande du concepteur, 2026-12-31),
 * plus profond vers l'extérieur : 4 rangées, 64 emplacements « grille » par camp au lieu de 48. Même longueur : le front, le lac et le pont ne bougent pas. */
const BUILD_ZONE = {
  left:  [ { x0: 34, x1: 252, y0: 92, y1: 144 }, { x0: 34, x1: 252, y0: 216, y1: 268 } ],
  // côté droit : miroir de la gauche autour de MAP_W
  right: [ { x0: MAP_W - 252, x1: MAP_W - 34, y0: 92, y1: 144 }, { x0: MAP_W - 252, x1: MAP_W - 34, y0: 216, y1: 268 } ],
};
const WIDE_DEPTH = 100, WIDE_ZONE = {};
for (const side of ['left', 'right']) WIDE_ZONE[side] = [Object.assign({}, BUILD_ZONE[side][0], { y0: BUILD_ZONE[side][0].y1 - WIDE_DEPTH }), Object.assign({}, BUILD_ZONE[side][1], { y1: BUILD_ZONE[side][1].y0 + WIDE_DEPTH })];
/* Is this match played on the wide ground? A duel, a game against the AI, the sandbox, and parallel roads (js/war.js `rows`). */
function wideGround(world) { return !!world && fullGame(world) && !(world.war && !world.war.map.rows); }
function groundOf(world) { return wideGround(world) ? WIDE_ZONE : BUILD_ZONE; }
/* Decks de départ (docs/18) : 20 cartes de Terre et 20 de Ciel. Prêtés dans l'introduction et la leçon, donnés avec un panthéon acheté ; le tout premier deck d'un joueur est tiré au hasard (FIRST_DECK, docs/17). `ref` = id de bâtiment, ou rang du pouvoir dans
 * FACTIONS[f].powers. Une faction absente ici n'a pas encore de cartes. Deux artefacts dans chacun, que ses lignées savent porter. « à équilibrer » */
function rankCards(ref, copies, first) { return copies.map((n, i) => (i ? { kind: 'rang', ref: ref, rank: i + 1, n: n } : { kind: first || 'lignee', ref: ref, n: n })).filter(l => l.n); }
const CARD_DECKS = {
  olympe: [
    ...rankCards('oly_hoplite',  [4, 3, 3, 3, 2, 1, 0]),   // copies of the rank 1 to 7 cards
    ...rankCards('oly_chasseur', [3, 2, 2, 2, 0, 0, 0]),
    ...rankCards('oly_limier',   [2, 2, 2, 2, 0, 0, 0]),
    ...rankCards('oly_tour',     [3, 1, 1, 0, 0, 0, 0], 'tour'),
    { kind: 'artefact', ref: 'lion', n: 1 }, { kind: 'artefact', ref: 'hydre', n: 1 },
    // Aucun pouvoir, dans aucun des quatre : ils se gagnent tous (TRIALS), et leurs cartes rejoignent alors le deck, en plus des 40 (js/decks.js).
  ],
  // Même structure pour les quatre : 3 lignées (aux rangs 6, 4 et 4), 5 cartes de tour, 2 artefacts, sans pouvoir.
  khemet: [
    ...rankCards('khe_bia',     [4, 3, 3, 3, 2, 1, 0]),
    ...rankCards('khe_serpent', [3, 2, 2, 2, 0, 0, 0]),
    ...rankCards('khe_chacal',  [2, 2, 2, 2, 0, 0, 0]),
    ...rankCards('khe_tour',    [3, 1, 1, 0, 0, 0, 0], 'tour'),
    { kind: 'artefact', ref: 'lion', n: 1 }, { kind: 'artefact', ref: 'hydre', n: 1 },
  ],
  asgard: [
    ...rankCards('asg_berserker', [4, 3, 3, 3, 2, 1, 0]),
    ...rankCards('asg_draugr',    [3, 2, 2, 2, 0, 0, 0]),
    ...rankCards('asg_valkyrie',  [2, 2, 2, 2, 0, 0, 0]),
    ...rankCards('asg_tour',      [3, 1, 1, 0, 0, 0, 0], 'tour'),
    { kind: 'artefact', ref: 'lion', n: 1 }, { kind: 'artefact', ref: 'freyja', n: 1 },
  ],
  svarga: [
    ...rankCards('sva_rakshasa', [4, 3, 3, 3, 2, 1, 0]),
    ...rankCards('sva_naga',     [3, 2, 2, 2, 0, 0, 0]),
    ...rankCards('sva_vanara',   [2, 2, 2, 2, 0, 0, 0]),
    ...rankCards('sva_tour',     [3, 1, 1, 0, 0, 0, 0], 'tour'),
    { kind: 'artefact', ref: 'lion', n: 1 }, { kind: 'artefact', ref: 'hydre', n: 1 },
  ],
};
/* Artefacts (docs/18 « Les artefacts ») : une carte posée sur une demeure, qui profite à toute sa lignée. « à équilibrer »
 * from : panthéon d'où vient l'objet ; type : créatures qui le portent (ARTEFACT_TYPES) ; stat, gain : caractéristique augmentée, et part.
 * Sa règle : shotGuard = part des dégâts de tir retirée ; venom = poison des tirs, part de leurs dégâts étalée sur dur (s) ;
 * dodge = part des tirs esquivée ; splash = part des dégâts d'un coup portée aux ennemis à moins de radius de la cible. */
const ARTEFACTS = {
  lion:   { nom: 'Peau du lion de Némée', from: 'olympe', type: 'melee',      stat: 'hp',       gain: 0.2,  shotGuard: 0.4 },
  hydre:  { nom: "Flèches d'Héraclès",    from: 'olympe', type: 'projectile', stat: 'dmg',      gain: 0.1,  venom: { share: 0.3, dur: 4 } },
  freyja: { nom: 'Manteau de Freyja',     from: 'asgard', type: 'flyer',      stat: 'speed',    gain: 0.25, dodge: 0.25 },
  thot:   { nom: 'Papyrus de Thot',       from: 'khemet', type: 'magie',      stat: 'atkSpeed', gain: 0.2,  splash: { share: 0.4, radius: 18 } },
};
const ARTEFACT_TYPES = { melee: (c) => !c.base.projectile, projectile: (c) => !!c.base.projectile, magie: (c) => c.attack === 'magie', flyer: (c) => c.role === 'flyer' };
/* Can this creature carry this artefact? Its type is the same at every rank. */
function canCarry(id, creatureId) { return ARTEFACT_TYPES[ARTEFACTS[id].type](CREATURES[creatureId]); }
/* Artefacts that at least one lineage of this pantheon can carry. */
function artefactsFor(faction) { return Object.keys(ARTEFACTS).filter((id) => FACTIONS[faction].lineages.some((L) => canCarry(id, L.creatureId))); }
function artefactArt(id) { return 'assets/ui/cards/artefact-' + id + '.jpg'; }
/* Its icon: the painting of its card (640 x 857), cut close to the object: left, top, side. Apart from ARTEFACTS, whose numbers can all be changed in « Rééquilibrage ». */
const ARTEFACT_CROP = { lion: [160, 110, 325], hydre: [100, 70, 420], freyja: [60, 70, 530], thot: [175, 85, 410] };
function artefactIcon(id) { const [x, y, s] = ARTEFACT_CROP[id]; return '<svg class="mf-paint is-relic" aria-hidden="true" viewBox="' + [x, y, s, s].join(' ') + '"><image href="' + artefactArt(id) + '" width="640" height="857"/></svg>'; }
/* What an artefact does, in the player's language: who carries it, the raised stat, the rule. The numbers come from ARTEFACTS. */
function artefactText(id) {
  const A = ARTEFACTS[id], pct = (v) => Math.round(v * 100), put = (s, a, b) => josa(s.replace('{0}', a).replace('{1}', b)).replace(/ (?=[%s]( |\.|$))/g, '\u00a0');   // a number stays with its unit
  return [
    { melee: tr('Pour une lignée au corps à corps'), projectile: tr('Pour une lignée à projectiles'), magie: tr('Pour une lignée à attaque magique'), flyer: tr('Pour une lignée volante') }[A.type],
    put({ hp: tr('+{0} % de PV'), dmg: tr('+{0} % de dégâts'), speed: tr('+{0} % de vitesse'), atkSpeed: tr('+{0} % de cadence') }[A.stat], pct(A.gain)),
    A.shotGuard ? put(tr('Les tirs des créatures et des tours font {0} % de dégâts en moins.'), pct(A.shotGuard))
      : A.venom ? put(tr('Chaque tir empoisonne : {0} % de ses dégâts en plus, en {1} s.'), pct(A.venom.share), A.venom.dur)
      : A.dodge ? put(tr('{0} % des tirs sont esquivés.'), pct(A.dodge))
      : put(tr('Chaque coup touche aussi les ennemis autour de la cible, pour {0} % de ses dégâts.'), pct(A.splash.share)),
  ];
}
/* Bienfaits et Fléaux (docs/18 « Bienfaits et Fléaux ») : un geste tiré d'un mythe, posé un moment sur un bâtiment. Chaque carte est réservée à son panthéon. « à équilibrer »
 * from : son panthéon ; bane : true = Fléau, sur un bâtiment ennemi ; false = Bienfait, sur un des siens ; on : type de bâtiment ;
 * levels : par niveau de la carte, pace = vitesse de production (1 = normale, 0 = arrêt), dur = secondes. */
const INFLUENCES = {
  toile:  { nom: 'Toile de Pénélope',   from: 'olympe', bane: true,  on: 'recruit', levels: [{ pace: 0.6, dur: 45 }, { pace: 0.4, dur: 60 }, { pace: 0, dur: 60 }] },
  festin: { nom: 'Festin des Einherjar', from: 'asgard', bane: false, on: 'recruit', levels: [{ pace: 1.4, dur: 45 }, { pace: 1.6, dur: 60 }, { pace: 2, dur: 60 }] },
};
/* Its picture among the painted icons: a creature slowed down, or a birth. */
function influenceIcon(id) { return INFLUENCES[id].bane ? 'slowed' : 'birth'; }
function influenceKind(id) { return INFLUENCES[id].bane ? tr('Fléau') : tr('Bienfait'); }
function influencesFor(faction) { return Object.keys(INFLUENCES).filter((id) => INFLUENCES[id].from === faction); }
function influenceArt(id) { return 'assets/ui/cards/influence-' + id + '.jpg'; }
const influenceLevel = (id, lv) => { const L = INFLUENCES[id].levels; return L[Math.max(1, Math.min(L.length, lv | 0)) - 1]; };
/* What it does at this level, in the player's language: where it goes, then its effect. The numbers come from INFLUENCES. */
function influenceText(id, lv) {
  const I = INFLUENCES[id], L = influenceLevel(id, lv), put = (s, a, b) => josa(s.replace('{0}', a).replace('{1}', b)).replace(/ (?=[%s]( |,|\.|$))/g, '\u00a0');
  return [I.bane ? tr('Sur une demeure ennemie') : tr('Sur une de vos demeures'),
    L.pace === 0 ? put(tr('Elle ne produit plus rien pendant {0} s.'), L.dur, '')
      : L.pace === 2 ? put(tr('Elle produit deux fois plus vite pendant {0} s.'), L.dur, '')
      : put(I.bane ? tr('Elle produit {0} % moins vite pendant {1} s.') : tr('Elle produit {0} % plus vite pendant {1} s.'), Math.round(Math.abs(L.pace - 1) * 100), L.dur)];
}
/* Règles d'un deck composé par le joueur (docs/18, js/decks.js) : cartes par pioche, copies par carte, cartes de rang 7, copies d'un pouvoir ou d'un artefact à son plus haut niveau (PLAYED_CARD), artefacts en tout, copies d'un Bienfait ou d'un Fléau, et leur nombre en tout, et decks par panthéon. « à équilibrer » */
const DECK_RULES = { pile: 20, copies: 5, divine: 1, artefact: 3, artefacts: 6, influence: 2, influences: 4, maxDecks: 6, set: 3, maxSets: 3, nameMax: 18, starterName: { olympe: 'Première phalange', khemet: 'Première crue', asgard: 'Premier hiver', svarga: 'Première aube' } };
/* Characteristic points (docs/17 « Les points de caractéristique »): a point is one level (CFG.statUpgrade.step) of a characteristic, for free, on the buildings that stand at the rank of the card it is placed on, towers included.
 * A deck has as many points as the level of the player's profile (js/profile.js) ; a card takes as many as its own level, 1 at first, one more each time identical cards are united.
 * levelMax: of a card ; each: points in one characteristic ; base: levels every building has in a match with cards, on both sides, on top of the points.
 * The AI gets a share of the points the player placed (AI_LEVELS[].points), on its cards of the same ranks, placed in the order `ai`. « à équilibrer » */
const STAT_POINTS = { levelMax: 12, each: 5, base: { hp: 1, dmg: 1 }, ai: ['hp', 'dmg', 'atkSpeed'] };
/* Lineage cards (docs/17 « La carte de lignée »): one per lineage, which carries its skill tree. levels: mastery it takes to be at level 1, 2... ; a finished game gives `win` or `loss` (a lost one must last `after` seconds)
 * to each lineage that reached `rank` in it. « à équilibrer » */
const LINEAGE_CARD = { levels: [0, 4, 10, 20, 35, 55], win: 2, loss: 1, after: 360, rank: 2 };
/* Power and artefact cards (docs/17 « Pouvoirs et artefacts »): same mastery as above, for each one laid during the game. At level n, a deck may hold n copies. « à équilibrer » */
const PLAYED_CARD = { levels: [0, 6, 20] };
/* The skill tree (docs/24, js/skills.js): the same fifteen places for every lineage. rank: of the creatures it changes, and the one to reach before taking it ; from: a place opens once one of these is taken (none: the foot of the tree).
 * L: attack, C: control, R: defence. */
const SKILL_TREE = {
  A1: { rank: 2, from: [] }, B1: { rank: 2, from: [] },
  L1: { rank: 3, from: ['A1'] }, R1: { rank: 3, from: ['B1'] },
  L2: { rank: 4, from: ['L1'] }, R2: { rank: 4, from: ['R1'] },
  L3: { rank: 5, from: ['L2'] }, C1: { rank: 5, from: ['L2', 'R2'] }, R3: { rank: 5, from: ['R2'] },
  L4: { rank: 6, from: ['L3'] }, C2: { rank: 6, from: ['C1'] }, R4: { rank: 6, from: ['R3'] },
  L5: { rank: 7, from: ['L4'] }, C3: { rank: 7, from: ['C2'] }, R5: { rank: 7, from: ['R4'] },
};
/* What each lineage puts in it. branches: names of the left, middle and right ones ; paths: ready-made ones, in order of rank, followed by the AI ;
 * a skill: fx (its rule in js/skills.js), n (its numbers: shares, seconds, distances), nom, does, myth. A lineage left out has no tree yet. « à équilibrer » */
const LINEAGE_SKILLS = (function () {
  const pct = (v) => Math.round(v * 100), put = (s, ...v) => josa(v.reduce((t, x, i) => t.replace('{' + i + '}', x), s)).replace(/ (?=[%s]( |\.|,|$))/g, '\u00a0');   // a number stays with its unit
  return {
    oly_limier: {
      branches: { L: () => tr('La Traque'), C: () => tr('Le Seuil'), R: () => tr('La Garde') },
      paths: [
        { nom: () => tr('Le Chasseur'), why: () => tr('Tue et repart'), own: ['A1', 'L1', 'L2', 'L3', 'L4', 'L5'] },
        { nom: () => tr('Le Portier'), why: () => tr('Personne ne passe'), own: ['B1', 'R1', 'R2', 'C1', 'C2', 'C3'] },
        { nom: () => tr('Le Venimeux'), why: () => tr('Le frapper coûte cher'), own: ['B1', 'R1', 'R2', 'R3', 'R4', 'R5'] },
        { nom: () => tr('Le Touche-à-tout'), why: () => tr('Renonce au sommet'), own: ['A1', 'B1', 'L1', 'R1', 'L2', 'C1'] },
      ],
      skills: {
        A1: { fx: 'scent', icon: 'nose', n: { vision: 0.25 }, nom: () => tr("Flair d'Épire"), does: (n) => put(tr("Vision +{0} %. Parmi les proies à portée, il mord d'abord la plus blessée."), pct(n.vision)),
          myth: () => tr("Aristote cite les molosses de chasse d'Épire (Histoire des animaux, IX, 1).") },
        B1: { fx: 'spikes', icon: 'collar', n: { back: 0.15 }, nom: () => tr('Collier clouté'), does: (n) => put(tr('Renvoie {0} % des dégâts de mêlée à celui qui le frappe.'), pct(n.back)),
          myth: () => tr('Varron décrit ce collier à clous, qui protège les chiens de berger des loups (II, 9).') },
        L1: { fx: 'leap', icon: 'leap', n: { more: 0.5 }, nom: () => tr('Premier bond'), does: (n) => put(tr('Sa première morsure sur une nouvelle proie est un bond : dégâts +{0} %.'), pct(n.more)),
          myth: () => tr('Orthros sentit venir Héraclès et se jeta sur lui (Apollodore, II, 5, 10).') },
        R1: { fx: 'herd', icon: 'bull', n: { dr: 0.1, radius: 36 }, nom: () => tr('Gardien du troupeau'), does: (n) => put(tr('Les créatures alliées proches subissent {0} % de dégâts en moins. Ne se cumule pas.'), pct(n.dr)),
          myth: () => tr('Orthros gardait les bœufs rouges de Géryon (Apollodore, II, 5, 10).') },
        L2: { fx: 'rush', icon: 'bone', n: { more: 0.3, dur: 3 }, nom: () => tr('Curée'), does: (n) => put(tr('Après avoir tué : vitesse et cadence +{0} % pendant {1} s.'), pct(n.more), n.dur),
          myth: () => tr("À la curée, la meute reçoit sa part de la chasse.") },
        R2: { fx: 'watch', icon: 'eyes', n: { less: 0.5 }, nom: () => tr('Une tête veille'), does: () => tr('Les étourdissements durent moitié moins longtemps sur lui.'),
          myth: () => tr("À deux têtes, on ne dort jamais tout à fait.") },
        L3: { fx: 'raw', icon: 'fang', n: { heal: 0.2 }, nom: () => tr('Chair crue'), does: (n) => put(tr('Il récupère en PV {0} % des dégâts de ses morsures sur les créatures.'), pct(n.heal)),
          myth: () => tr('« Mangeur de chair crue » : le nom que lui donne Hésiode (Théogonie, 311).') },
        C1: { fx: 'howl', icon: 'howl', n: { weaken: 0.15, dur: 4, radius: 40, calm: 4 }, nom: () => tr("Voix d'airain"), does: (n) => put(tr('En entrant au combat, il aboie : les ennemis proches infligent {0} % de dégâts en moins pendant {1} s.'), pct(n.weaken), n.dur),
          myth: () => tr("« Le chien d'Hadès à la voix d'airain » (Hésiode, Théogonie, 311).") },
        R3: { fx: 'snakes', icon: 'snake', n: { share: 0.2, dur: 3 }, nom: () => tr('Échine de serpents'), does: (n) => put(tr('Qui le frappe en mêlée est mordu à son tour : venin pendant {0} s.'), n.dur),
          myth: () => tr('Des têtes de serpents lui poussent sur le dos (Apollodore, II, 5, 12).') },
        L4: { fx: 'chain', icon: 'chain', n: {}, nom: () => tr('Chaîne rompue'), does: () => tr('Rien ne le ralentit. Chaque proie tuée lui rend son Premier bond.'),
          myth: () => tr("Héraclès le tira au jour avec des chaînes d'adamant (Ovide, Métamorphoses, VII, 412).") },
        C2: { fx: 'threshold', icon: 'gate', n: { slow: 0.3, dur: 4, reach: 40, past: 3 }, nom: () => tr('Nul ne ressort'), does: (n) => put(tr('Un ennemi qui le dépasse est ralenti de {0} % pendant {1} s.'), pct(n.slow), n.dur),
          myth: () => tr('Il flatte ceux qui entrent et dévore ceux qui veulent sortir (Hésiode, Théogonie, 769-773).') },
        R4: { fx: 'foam', icon: 'drops', n: { share: 0.12, dur: 4, every: 2, radius: 12, ahead: 8 }, nom: () => tr("Écume d'aconit"), does: (n) => put(tr('Là où il se bat, sa bave laisse une flaque de venin pendant {0} s.'), n.dur),
          myth: () => tr("L'aconit est né de son écume (Ovide, Métamorphoses, VII, 415-419).") },
        L5: { fx: 'maw', icon: 'maw', n: { preys: 5 }, nom: () => tr('Cinquante gueules'), does: () => tr("Il mord jusqu'à cinq proies à la fois, au lieu de trois."),
          myth: () => tr('« Aux cinquante têtes » (Hésiode, Théogonie, 312).') },
        C3: { fx: 'gate', icon: 'key', n: { hold: 1 }, nom: () => tr('La porte est partout'), does: (n) => put(tr('La Tétanie saisit aussi un être divin entouré des siens, et tient {0} s après la morsure.'), n.hold),
          myth: () => tr("Il ne garde plus la porte : elle est partout où il se couche.") },
        R5: { fx: 'tail', icon: 'tail', n: { every: 6, radius: 24, push: 14, share: 0.12, dur: 3 }, nom: () => tr('Queue de dragon'), does: (n) => put(tr('Toutes les {0} s, sa queue balaie derrière lui : ennemis repoussés et envenimés.'), n.every),
          myth: () => tr("Sa queue est celle d'un dragon (Apollodore, II, 5, 12).") },
      },
    },
    oly_hoplite: {
      branches: { L: () => tr('La Lance'), C: () => tr('Le Rang'), R: () => tr('Le Bouclier') },
      paths: [
        { nom: () => tr('Le Piquier'), why: () => tr('Frappe loin et finit'), own: ['A1', 'L1', 'L2', 'L3', 'L4', 'L5'] },
        { nom: () => tr('Le Meneur'), why: () => tr("Plus d'hommes, plus tôt"), own: ['A1', 'L1', 'L2', 'C1', 'C2', 'C3'] },
        { nom: () => tr('Le Rempart'), why: () => tr('Ne recule pas'), own: ['B1', 'R1', 'R2', 'R3', 'R4', 'R5'] },
        { nom: () => tr('Le Touche-à-tout'), why: () => tr('Renonce au sommet'), own: ['A1', 'B1', 'L1', 'R1', 'R2', 'C1'] },
      ],
      skills: {
        A1: { fx: 'reach', icon: 'spear', n: { reach: 0.2 }, nom: () => tr('Longue lance'), does: (n) => put(tr('Portée de sa lance +{0} % : il frappe le premier.'), pct(n.reach)),
          myth: () => tr('La lance grecque, la dory, mesurait plus de deux mètres.') },
        B1: { fx: 'cover', icon: 'shield', n: { less: 0.15 }, nom: () => tr('Avec lui ou sur lui'), does: (n) => put(tr('Les tirs des créatures et des tours, sauf la magie, lui font {0} % de dégâts en moins.'), pct(n.less)),
          myth: () => tr('Une mère de Sparte tend le bouclier à son fils : reviens avec, ou dessus (Plutarque, Moralia, 241 F).') },
        L1: { fx: 'run', icon: 'run', n: { more: 0.2 }, nom: () => tr('Pas de course'), does: (n) => put(tr("Vitesse +{0} % tant qu'aucun ennemi n'est à portée de sa lance."), pct(n.more)),
          myth: () => tr('À Marathon, les Athéniens chargèrent en courant (Hérodote, VI, 112).') },
        R1: { fx: 'shoulder', icon: 'wall', n: { each: 0.075 }, nom: () => tr('Épaule contre épaule'),
          does: (n) => { const s = (v) => (Math.round(v * 1000) / 10).toLocaleString(typeof MFI18N === 'undefined' ? 'fr' : MFI18N.getLang()); return put(tr('Dans le mur de boucliers, chaque voisin compte pour {0} % de dégâts en moins, au lieu de {1} %.'), s(n.each), s(CFG.phalange.drPerAlly)); },
          myth: () => tr('Chacun abrite son côté nu derrière le bouclier du voisin de droite (Thucydide, V, 71).') },
        L2: { fx: 'second', icon: 'rows', n: { more: 0.2 }, nom: () => tr('Second rang'), does: (n) => put(tr('Placé derrière un allié du mur, il fait {0} % de dégâts en plus.'), pct(n.more)),
          myth: () => tr("Dans la phalange, les premiers rangs frappent ensemble, les lances l'une sur l'autre.") },
        R2: { fx: 'rest', icon: 'ant', n: { heal: 0.02, calm: 2 }, nom: () => tr("Endurance d'Égine"), does: (n) => put(tr('Hors combat, il récupère {0} % de ses PV par seconde.'), pct(n.heal)),
          myth: () => tr('Nés des fourmis, les Myrmidons en gardent la patience au travail (Ovide, Métamorphoses, VII, 655-657).') },
        L3: { fx: 'butt', icon: 'butt', n: { under: 0.45, times: 2 }, nom: () => tr('Talon de bronze'), does: (n) => put(tr('Dégâts doublés contre une créature qui a moins de {0} % de ses PV.'), pct(n.under)),
          myth: () => tr('La lance grecque portait souvent une seconde pointe au talon, le sauroter.') },
        C1: { fx: 'teeth', icon: 'teeth', n: { haste: 1.25, men: 1 }, nom: () => tr('Dents du dragon'), does: (n) => put(tr("L'Appel aux armes se charge {0} % plus vite. Le Sparte lève un Myrmidon de plus."), pct(n.haste - 1)),
          myth: () => tr('Cadmos sème les dents du dragon, et les Spartes en sortent tout armés (Apollodore, III, 4, 1).') },
        R3: { fx: 'kneel', icon: 'kneel', n: { less: 0.35, after: 1 }, nom: () => tr('Genou en terre'), does: (n) => put(tr('Immobile depuis {0} s, il subit {1} % de dégâts en moins.'), n.after, pct(n.less)),
          myth: () => tr("Chabrias fit attendre l'ennemi ainsi, et Agésilas arrêta sa charge (Cornélius Népos, Chabrias, 1).") },
        L4: { fx: 'hymn', icon: 'lyre', n: { more: 0.15, men: 3, radius: 40 }, nom: () => tr('Chant de Tyrtée'), does: (n) => put(tr('À trois ou plus côte à côte, cadence +{0} %.'), pct(n.more)),
          myth: () => tr('En campagne, les Spartiates chantaient les poèmes de Tyrtée (Athénée, XIV, 630 f).') },
        C2: { fx: 'stone', icon: 'stone', n: { radius: 44, dur: 2 }, nom: () => tr('Pierre de Cadmos'),
          does: (n) => put(tr("Après l'Appel aux armes, il jette une pierre : dès que deux ennemis sont proches, ils se battent entre eux pendant {0} s."), n.dur),
          myth: () => tr("Cadmos jeta des pierres parmi les Spartes : chacun crut que l'autre l'attaquait (Phérécyde, cité par Apollodore, III, 4, 1).") },
        R4: { fx: 'five', icon: 'five', n: { left: 0.2 }, nom: () => tr('Les cinq survivants'), does: (n) => put(tr('Une fois dans sa vie, un coup mortel le laisse debout avec {0} % de ses PV.'), pct(n.left)),
          myth: () => tr('Cinq Spartes seulement survécurent à leur combat (Apollodore, III, 4, 1).') },
        L5: { fx: 'cry', icon: 'cry', n: { cost: 0.5 }, nom: () => tr("Cri d'Ényalios"), does: () => tr("La Charge d'Arès ne coûte plus que la moitié de la Faveur."),
          myth: () => tr("Les Grecs poussent le cri d'Ényalios et se mettent à courir (Xénophon, Anabase, I, 8, 18).") },
        C3: { fx: 'battle', icon: 'square', n: { radius: 60, dur: 4, every: 12 }, nom: () => tr('La bataille vient à lui'),
          does: (n) => put(tr("Quand le carré se forme, les créatures ennemies proches doivent l'attaquer pendant {0} s. Une fois toutes les {1} s au plus."), n.dur, n.every),
          myth: () => tr("Là où Ényalios plante sa lance, la bataille vient à lui.") },
        R5: { fx: 'jar', icon: 'jar', n: { hp: 0.3 }, nom: () => tr('Jarre de bronze'), does: (n) => put(tr("Le carré a {0} % de PV en plus et n'est plus ralenti."), pct(n.hp)),
          myth: () => tr('Arès resta treize mois enfermé dans une jarre de bronze, et en sortit vivant (Iliade, V, 385-391).') },
      },
    },
  };
})();
/* « Défi des dieux » (docs/20, js/trials.js): each god is an opponent, who plays the pantheon the trial belongs to. « à équilibrer »
 * power: the one he strikes with, and the one to win ; hold: seconds to last ; ai: how he plays his cards (AI_GOD) ; gold: what he gets on top of his income, per second ;
 * first, every: seconds before his first strike, then between two ; min: creatures it takes to be worth one ; level: of his power at the start, one more every `grow` seconds. */
const TRIALS = {
  olympe: [
    { id: 'zeus', power: 0, feat: 'renvoi', hold: 300, unbroken: true, ai: 'debutant', gold: 0, own: true, min: 2, level: 1 },
    { id: 'poseidon', power: 3, touch: true, ai: 'dieu', gold: 2, first: 25, every: 18, min: 2, level: 3 },
    { id: 'eris', power: 4, feat: 'pomme', unbroken: true, ai: 'dieu', gold: 0, first: 20, every: 26, min: 2, level: 1 },
  ],
  /* Zeus plays like a beginner: someone keeps calling him to table. Most players reach the last second, where he cheats. */
  /* pails: the challenge of the jars (js/pails.js) ; unbroken: his pyramid cannot fall ; last: seconds a power that stays lit does stay lit. */
  /* feat: the challenge of the god (js/feats.js, FEATS) ; hold: also how long it lasts, for Ra and Anubis ; lit: his power never goes out ; own: the challenge strikes by itself. */
  khemet: [
    { id: 'hapy', power: 3, pails: true, unbroken: true, ai: 'dieu', gold: 1, first: 25, every: 45, last: 25, level: 1 },
    { id: 'anubis', power: 2, feat: 'serments', hold: 300, ai: 'dieu', gold: 0, first: 25, every: 40, last: 22, level: 1, min: 2 },
    { id: 'sekhmet', power: 4, feat: 'biere', ai: 'dieu', gold: 0, lit: true, level: 1 },
    { id: 'osiris', power: 1, feat: 'crosse', ai: 'dieu', gold: 0, lit: true, level: 2 },
    { id: 're', power: 0, feat: 'offrandes', hold: 360, ai: 'dieu', gold: -2.5, first: 20, every: 30, last: 8, level: 1 },
  ],
  asgard: [
    { id: 'thor', power: 0, feat: 'marteau', unbroken: true, ai: 'dieu', gold: 2, first: 25, every: 22, min: 2, level: 1 },
    { id: 'tyr', power: 4, feat: 'liens', unbroken: true, ai: 'dieu', gold: 3, first: 25, every: 20, min: 1, level: 1 },
    { id: 'odin', power: 3, feat: 'joute', ai: 'dieu', gold: 3, own: true, level: 1 },
  ],
  svarga: [
    { id: 'agni', power: 1, feat: 'feux', unbroken: true, ai: 'dieu', gold: 0, own: true, level: 1 },
    { id: 'indra', power: 0, feat: 'pluies', ai: 'dieu', gold: 1, first: 25, every: 13, min: 2, level: 2 },
    { id: 'shiva', power: 2, feat: 'danses', ai: 'dieu', gold: 2, own: true, min: 2, level: 1 },
    { id: 'durga', power: 4, feat: 'formes', ai: 'dieu', gold: 2, own: true, level: 1 },
    { id: 'vishnou', power: 3, feat: 'promesse', ai: 'dieu', gold: 1.5, own: true, level: 1 },
    { id: 'brahma', power: 5, feat: 'voeu', ai: 'dieu', gold: 0, own: true, level: 1 },
  ],
};
/* What each challenge is made of (docs/20, js/feats.js). Distances along the road (MAP_W), times in seconds. « à équilibrer »
 * offrandes: altar: from his Sanctuary ; reach: how close one lays an offering ; side: from the middle of the road, where things grow ; good: what Ra receives (Papyrus Harris I) ; scents: the incense of the morning, of noon, of the evening (Plutarch, De Iside 52 and 80) ; sun: levels more for his ray at each hour ;
 *   wild: what is found, first, every, last, max: when, how long, how many at once ; wet: by the river ; lo, hi, bank, gap: where ; grove: the sources of the temple, ripe: seconds to grow back ; basket, tray: places, tray before and after the last lesson ; soldier, pure, incense: hotep for one offering, for one of the tray, for the right incense ; guard: share of the damage a bearer takes ; meal: share of life given back to the troops ; calm: how much less his creatures strike once he is fully satisfied ; gold: more at the start for each lesson ;
 *   who: the volunteer, bank: from the middle of the river, where he washes ; bath, wait: seconds, to wash and before another one comes ; stain: share of his life lost that soils him.
 * crosse: gates: [place, rank] of each pair ; side: from the middle of the road ; altar, great: from his Sanctuary ; stela: before a pair, where one reads ; far: further back for who cannot ; back, sulk: steps back and seconds after a wrong answer ; read, blank, joke: seconds to say the words, before the great sphinx laughs, before he gives the crook ; riddles: of each pair ;
 *   reach: how close one takes the crook ; home: from the Sanctuary, where it is brought ; wait: seconds on the ground before it goes back to the altar ; stone: share of the blows that hurts a sphinx ; spare: share of theirs that hurts the volunteer ; gold: more at the start for each lesson ; who: the volunteer, like Ra's.
 * biere: want: jars to be drunk ; rise, calm: her anger per second, in % of damage, and what one jar takes off ; dead, r: creatures that must die within r ; learnt: what each lesson of the brewery changes, in their order ; last, drink, every, max: life of a jar, time she drinks, delay between two, jars at once.
 * serments: n among list ; rank, lines, homes, gold: the limits sworn ; scales: lessons learnt from which his Weighing lasts only `short` seconds. No gold for the lessons: it would break an oath.
 * serment: refs: the lineages that swear ; reach: from how close the horn is picked up ; guard: share of the blows the oath-bearer takes ; hp: of the first one, then of each one who takes over ; home: from the Sanctuary, where a Raider comes ; wait: s the horn stays on the ground, or before another Raider comes.
 * marteau: posts: [x, where across the road, -1 to 1], mirrored one time in two ; lane: from the middle of the road to where 1 is ; wide: how far off the hammer still strikes a pillar ; stay: s the hammer stays planted ; dash: how much faster he runs to it, hand: from how close he seizes it ;
 *   lift: s before it leaves, speed: of its flight, end: how far from the Sanctuary it stops, bare: s bare hands hold on, weak: how little he leans the flight without the belt, step to every: rideLean (js/feats.js) ; dmg, stun, shock: to those it goes through, and around the place where he falls ; down: s before he gets up, heal: share of his life a pillar gives back ;
 *   calm: s without another hammer.
 * joute: want: right answers ; time: to answer, calm: more with the third lesson ; loss: right answers lost with a wrong one ; back: dead sent back after it ; hard: right answers from which only the hard questions are asked ; recall: fallen that Muninn recalls, on each side, with the first lesson ; gold: more at the start for each lesson.
 * liens: at, range: where the wolf is, and how far he roams, from the middle of the river ; sight: how far he sees, speed, stroll: after a prey, or for no reason ; bite: from how close he eats, hear: from how close he hears the oath-bearer come ; maw: life he takes, eat: s of a meal, by chains already snapped ; full: ranks eaten before he lies down, nap: s ; fang: share of his life it costs to be heard ;
 *   gap, near: where the oath-bearer stands beside him ; dash: how much faster he runs ; tie: s to pass the first two chains, strain: s before they snap ; shock, stun: around ; end: s the bound wolf is seen before the victory ;
 *   nip, back: share of life, and depth, lost to a bite ; jaw: the wolf's jaws, before and after the last lesson (jawStep, js/feats.js).
 * pluies: want: rains ; r, need: size of the hill, creatures that carry it ; crush: share of life lost under it. feux: at: the three places, dealt at random ; starve: seconds a fire lasts when given nothing ; wild: how fast it starves with grass around it ; back: seconds before one that is out catches again from the others ; heat: share of the damage of the power ; grow: radius won with each meal ; gorge, digest: helpings of butter that make it ill, and what it digests per second ; price, pour: gold for one, seconds between two ; reach: how close to a fire one must tap ;
 *   edge: how far from the flames the disciple stands ; work: seconds to burn a ring around a fire, or to pour all the butter ; gold: more at the start for each lesson ; who: the disciple, like the volunteer of Ra.
 * pluies, with lessons: early: s the target is known sooner ; call: from how far they come under the hill by themselves ; alone: creatures it then takes to carry it. danses: heal: share of life a right beat gives back. promesse: longer: s more to choose, small: size of each step. formes: sight: s before it strikes, a weapon shows ; turn: s to change shape ; care: how much more a weapon held heals. voeu: soon: between two provocations, warn: s before the hour, the conch sounds.
 * danses: lead: silence before the count ; beats: seconds between the beats of each dance ; veil: the one without the ring ; count: drum strokes that give the pace before the first beat ; r, step, least, most: the flames ; dps. promesse: lo, hi: where ground may be given ; time: to choose ; stand: to last afterwards.
 * formes: forms: their armour ; weapons: [name, type of attack], in the order of the Devi Mahatmya ; at, hp, guard: the champion ; faster: seconds less after each one held ; wound, heal: share of life. voeu: vows: [place, hour] ; hours: day, dusk, night, dawn ; river, bank: from its middle ; every: between two provocations. */
/* renvoi: cheat: s left on the count when Zeus loses patience, without the Aegis ; first, every: s between two of his bolts on the troops. With it: pieces: of the quest it takes ; want: bolts turned away ; bouts: for each of them, all: s the sneeze takes to come, fakes: how many come to nothing before it, dealt at random ;
 *   stop: how far one of those goes, gap: s before the next one ; calm: s of rest once a bolt has fallen ; up: s the Aegis stays raised, rest: s before it can be raised again, counted from the moment it is ; ready: how close the light must be for the gold of the gauge ; a single bolt that finds the Aegis down loses the challenge ; gold: more at the start for each lesson. */
/* pomme: x, y: where the apple lies, y from the middle of the road ; size: at the start, small enough to be carried, at most ; drop: too big for the arms ; body: radius, for each unit of size and of its square ; r, near: how close a blow swells it, on the road and in the arms ; hit, jolt: what a blow adds, on the road and in the arms, at most `rush` per s ; calm: s without a blow before it shrinks, watch: s Eris forgets it after a blow struck elsewhere, melt: how fast ; roll: speed of a dropped apple, back to the middle of the road ;
 *   swing, club: s between two blows of a soldier with nothing better to strike, and what each one adds ; stop: how far from it he stands ; leash: how far past the flag an enemy is still met ; edge: from both Sanctuaries, where a flag may stand ; pace: speed of the bearer, less for each unit of size ; itch: what a soldier who carries it adds per s ; short: how much shorter the quarrels are after the second lesson ;
 *   truce: last, every: s, r: around the trainee, melt: how fast it shrinks in his arms meanwhile ; gold: more at the start for each lesson ; who: the trainee, stun: s on the ground when he drops it, heal: hp per s back at the Sanctuary. */
const FEATS = {
  pomme: { x: 500, y: 11, size: [5, 1.6, 6.5], drop: 3.6, body: [2.2, 0.45], r: 85, near: 80, hit: 0.06, jolt: 0.22, rush: 2, calm: 1.5, watch: 4, melt: 0.12, roll: 70, swing: 1.1, club: 0.16, stop: 20, leash: 45, edge: 70, pace: [23, 4.5], itch: 0.045, short: 0.7, truce: { last: 6, every: 30, r: 100, melt: 0.35 }, gold: 100, who: { ref: 'oly_hoplite', home: 50, hp: 500, speed: 26, guard: 0.12, wait: 12, stun: 2.5, heal: 40 } },
  renvoi: { cheat: 1, first: 25, every: 14, pieces: 4, want: 4, bouts: [{ all: 4.4, fakes: [0] }, { all: 4, fakes: [1] }, { all: 3.6, fakes: [1, 2] }, { all: 3.4, fakes: [2, 3] }], stop: [0.55, 0.84], gap: [0.9, 1.7], calm: 15, up: 0.9, rest: 5.5, ready: 0.86, gold: 100 },
  offrandes: { altar: 140, reach: 14, side: 34, bank: 34, basket: 4, tray: [2, 3], soldier: 2, pure: 8, incense: 11, guard: 0.5, meal: 0.3, calm: 0.8, gold: 100, sun: [0, 1, 0], good: ['dattes', 'figues', 'raisin', 'lotus', 'papyrus', 'miel'], scents: ['resine', 'myrrhe', 'kyphi'],
    wild: { kinds: ['dattes', 'lotus', 'papyrus', 'laitue', 'poisson'], wet: ['lotus', 'papyrus', 'poisson'], first: 4, every: 6, last: 30, max: 5, lo: 120, hi: 400, bank: 90, gap: 26 }, grove: { kinds: ['dattes', 'figues', 'raisin', 'lotus', 'miel'], first: 3, ripe: 20, from: 44, gap: 26 },
    who: { ref: 'khe_bia', home: 50, hp: 500, speed: 22, guard: 0.12, bath: 4, stain: 0.35, wait: 12 } },
  crosse: { gates: [[540, 1], [625, 3], [710, 5]], side: 38, altar: 112, great: 62, stela: 24, far: 90, back: 45, sulk: 6, read: 4, blank: 9, joke: 6, riddles: [0, 1, 2, 3], reach: 16, home: 40, wait: 20, stone: 0.5, spare: 0.5, gold: 100, who: { ref: 'khe_bia', home: 50, hp: 600, speed: 22, guard: 0.2, wait: 12 } },
  biere: { want: 7, rise: 0.2, calm: 10, dead: 3, r: 42, last: 45, drink: 2.5, every: 8, max: 2, learnt: [{ dead: 2 }, { every: 5 }, { max: 3 }, { want: 6 }] },
  serments: { n: 3, list: ['tour', 'rang', 'lignees', 'demeures', 'or', 'achat'], rank: 3, lines: 2, homes: 4, gold: 300, scales: 1, short: 12 },
  serment: { refs: ['asg_berserker', 'asg_valkyrie'], reach: 26, guard: 0.3, hp: [260, 340, 420, 500], home: 50, wait: 12 },
  marteau: { posts: [[590, -0.65], [690, 0.7], [790, -0.35]], bar: 70, push: 90, lane: 14, wide: 0.17, stay: 6, dash: 3, hand: 12, lift: 0.9, speed: 85, end: 34, bare: 1.6, weak: 0.1, step: 1.5, ease: 6, gust: [1.3, 2.1], last: 0.9, every: [0.2, 0.7],
    dmg: 30, stun: 2, shock: 60, down: 0.8, heal: 0.35, calm: 5, gold: 100 },
  joute: { first: 40, every: 24, time: 9, calm: 6, want: 5, loss: 1, back: 6, hard: 2, recall: 3, gold: 100 },
  liens: { at: 40, range: [-30, 110], sight: 90, speed: 34, stroll: 14, bite: 16, hear: 45, maw: 260, eat: [3.2, 2.7, 2.3], full: 6, nap: 7, fang: 0.55, gap: 26, near: 7, dash: 2.2, tie: [6, 8], strain: 2.6, shock: 80, stun: 2, end: 3.5, gold: 100,
    nip: 0.35, back: 0.3, jaw: [{ deep: 0.11, ahead: 0.12, calm: [1.3, 2.3], warn: 0.45, growl: [1, 1.8], slack: 0.035 }, { deep: 0.11, ahead: 0.12, calm: [2, 3.5], warn: 0.9, growl: [1, 1.8], slack: 0.05 }] },
  pluies: { want: 7, r: 36, need: 3, crush: 0.3, early: 3, call: 170, alone: 1, gold: 100 },
  feux: { fires: ['foyer', 'offrandes', 'ancetres'], at: [170, 280, 390], first: 25, starve: { foyer: 32, ancetres: 25 }, wild: 0.3, back: 25, heat: 0.5, grow: 2, gorge: 6, digest: 0.08, price: 40, pour: 0.6, reach: 60, edge: 12, work: { ring: 5, feast: 4 }, gold: 100,
    who: { ref: 'sva_vanara', home: 50, hp: 500, speed: 22, guard: 0.12, wait: 12 } },
  danses: { first: 25, every: 9, heal: 0.06, gold: 100, lead: 0.5, r: 58, step: 11, least: 14, most: 95, dps: 9, veil: 3, count: 2, beats: [[1.2, 1.2, 1.2, 1.2], [1.3, 1.3, 1.3, 1.3, 1.3, 1.3], [0.8, 0.8, 0.8, 0.8, 0.8, 0.8], [1.2, 1.2, 1.2, 1.2], [1.4, 1.25, 1.1, 1, 0.9, 0.8]] },
  promesse: { first: 25, every: 25, time: 20, lo: 70, hi: 455, stand: 120, longer: 10, small: 0.8, gold: 100 },
  formes: { who: 'sva_rakshasa', rank: 5, at: 200, hp: 1400, guard: 0.12, first: 20, every: 9, faster: 0.4, wound: 0.3, heal: 0.06, sight: 4, turn: 1.5, care: 3, gold: 100, forms: { homme: 'sansArmure', buffle: 'plaque', lion: 'ecaille', elephant: 'rembourre' },
    weapons: [['trident', 'perce'], ['disque', 'tranchant'], ['lance', 'perce'], ['arc', 'perce'], ['foudre', 'magie'], ['baton', 'contondant'], ['epee', 'tranchant'], ['hache', 'tranchant']] },
  voeu: { who: 'sva_rakshasa', rank: 4, hp: 380, hours: [26, 12, 20, 12], river: 26, bank: 60, every: 5, soon: 2.5, warn: 6, gold: 100, vows: [['riviere', 'crepuscule'], ['rive', 'crepuscule'], ['riviere', 'nuit'], ['rive', 'nuit']] },
};
/* Alpha version (docs/20 « Terminer sans jouer »). quickQuests: a small link ends the lesson, or the quest played in the Arena. Set it to false and every quest must be played again. film: the last scene of Zeus is the nod to a film (js3d/doc3d.js) ; false in the paid version, where Archimedes plays it. */
const ALPHA = { quickQuests: true, film: true };
/* « L'Égide d'Athéna » (docs/20, js/quests.js, js/lessons-olympe.js): the quest that lets a beginner beat Zeus, learnt in Delphi. pieces: what each one asks, `n` in all, or in a single game (`best`) ; the first is the false round itself ; finds: what it brings back (LESSONS.ronde), one piece for each of the three others ; marks: scenes already seen in the temple of Athena: her story, the pieces made one (js3d/athena3d.js).
 * What each one brings against him: FEATS.renvoi. « à équilibrer » */
const QUESTS = {
  egide: { trial: 'zeus', lessons: true, place: 'delphes', finds: ['tisser', 'reflet', 'meduse'], marks: ['tale', 'fused'], tops: ['franges'], pieces: ['ronde', 'tisser', 'reflet', 'meduse'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « La Rame d'Ulysse » (js/oar.js), against Poseidon. home: from the Sanctuary, where the oar waits ; foot: from the enemy Sanctuary, where it is delivered: the edge of the enemy's camp ; nearer: added after each game in which it was carried and lost, up to footMax: the people come to meet it ; guard: share of the damage its bearer takes ; reach: how close a creature must be to take it once planted ;
   * river: half width ; hp: once planted ; splash: the wave that breaks falls back on the creatures of the god, up to `r` from the oar: share of their life, seconds of stun ; gold: more at the start of the trial. */
  rame: { trial: 'poseidon', gold: 300, home: 60, foot: 230, nearer: 60, footMax: 410, guard: 0.5, reach: 60, river: 26, hp: 900, splash: { r: 110, hurt: 1, stun: 2 }, pieces: [{ id: 'rame', stat: 'oar', n: 1, best: true }] },
  /* « La pomme d'or », against Eris, in Delphi: three lessons (js/lessons-olympe.js), then the Judgement, where the player gives the apple to a goddess (js/judgement.js, js3d/judgement3d.js). What the lessons bring: FEATS.pomme.
   * goddesses: hera gold per second taken from Eris for the player, or tribute per second given to her ; athena might and guard: damage dealt by the player's creatures, taken by them and his Sanctuary, swell: how much a blow still makes the apple grow, or wrath: damage dealt by those of Eris ; aphrodite charm: seconds during which the creatures of Eris up to `r` from each apple lay down their arms, shrink: what the golden apple loses each time, or longer: seconds added to the quarrels. */
  jugement: { trial: 'eris', lessons: true, place: 'delphes', goddesses: { hera: { gold: 2, tribute: 1 }, athena: { might: 1.7, guard: 0.4, swell: 0.5, wrath: 1.1 }, aphrodite: { charm: 8, r: 220, shrink: 0.8, longer: 2 } }, pieces: ['pomme', 'banquet', 'treve', 'jugement'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « Le temple d'Héliopolis » (js/lessons.js), against Ra. lessons: its pieces are learnt in the temple, one after the other, not won in games ; what they bring: FEATS.offrandes. */
  /* place: where its lessons are taught, a page of its own (LessonPlaces, js/menu-ui.js). */
  /* « Le porteur d'eau » (js/lessons.js), against Hapy: one volunteer learns to carry water. What each lesson brings: js/pails.js. */
  porteur: { trial: 'hapy', lessons: true, place: 'temple', pieces: ['tenir', 'marcher', 'encaisser', 'mesurer'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « La salle des Deux Vérités » (js/lessons-verites.js), against Anubis, in a painted hall. Three more lessons to come (docs/20) ; what each one brings: FEATS.serments. */
  verites: { trial: 'anubis', lessons: true, place: 'verites', pieces: ['balance'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « La bière rouge » (js/lessons-sekhmet.js), against Sekhmet, in a painted brewery. What each lesson brings: FEATS.biere, in this order. */
  brasserie: { trial: 'sekhmet', lessons: true, place: 'brasserie', pieces: ['teinte', 'messagers', 'plaine', 'derniere'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « La Maison de Vie » (js/lessons.js), against Osiris: learn to read. Each lesson opens one more inscription of his guard (FEATS.crosse). */
  ecriture: { trial: 'osiris', lessons: true, place: 'temple', pieces: ['regard', 'sons', 'muets', 'cartouche'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « Les trois feux » (js/lessons-svarga.js), against Agni, in the forest of Naimisha. What each lesson brings: FEATS.feux. */
  feux: { trial: 'agni', lessons: true, place: 'naimisha', pieces: ['allumer', 'tracer', 'nourrir'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* The places the storyteller opens (js/lessons-naimisha.js, js3d/naimisha-stage.js), from the same forest: three lessons against each of the five other gods. What they bring: FEATS.pluies, danses, formes, promesse, voeu. */
  colline: { trial: 'indra', lessons: true, place: 'naimisha', pieces: ['ciel', 'troupeau', 'baton'].map((id) => ({ id: id, stat: id, n: 1 })) },
  tambour: { trial: 'shiva', lessons: true, place: 'naimisha', pieces: ['metres', 'silence', 'cercle'].map((id) => ({ id: id, stat: id, n: 1 })) },
  buffle: { trial: 'durga', lessons: true, place: 'naimisha', pieces: ['dons', 'formes', 'instant'].map((id) => ({ id: id, stat: id, n: 1 })) },
  bali: { trial: 'vishnou', lessons: true, place: 'naimisha', pieces: ['corde', 'place', 'navire'].map((id) => ({ id: id, stat: id, n: 1 })) },
  voeux: { trial: 'brahma', lessons: true, place: 'naimisha', pieces: ['krama', 'ecume', 'seuil'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « Uppsala » (js/lessons-asgard.js), against Thor: what each lesson brings: FEATS.marteau. */
  uppsala: { trial: 'thor', lessons: true, place: 'uppsala', pieces: ['marais', 'soufflet', 'enclume', 'pre'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « Gleipnir » (js/lessons-asgard.js), against Tyr, in Uppsala too: what each lesson brings: FEATS.liens. */
  gleipnir: { trial: 'tyr', lessons: true, place: 'uppsala', pieces: ['chat', 'riens', 'ruban', 'gage'].map((id) => ({ id: id, stat: id, n: 1 })) },
  /* « L'hôte aveugle » (js/lessons-asgard.js, lessons-odin.js), against Odin, in Uppsala too: what each lesson brings: FEATS.joute. */
  hote: { trial: 'odin', lessons: true, place: 'uppsala', pieces: ['corbeau', 'pierre', 'table', 'enigmes'].map((id) => ({ id: id, stat: id, n: 1 })) },
  temple: { trial: 're', lessons: true, place: 'temple', pieces: ['jardin', 'bassin', 'heures', 'service'].map((id) => ({ id: id, stat: id, n: 1 })) },
};
/* The four lessons (js/lessons.js), « à équilibrer ». jardin: good: on the list of Ra ; wrong: not on it ; read, again: s the scroll stays open, at first and after a mistake.
 * bassin: day: s a day lasts, at least and at most ; days: of purity ; late: days one may stay too long before the service begins ; razor: days in a row without it that spoil everything.
 * heures: scents: morning, noon, evening ; sun: parts of the day (0 sunrise, 1 sunset) that belong to each ; ember: s to answer ; want: right answers, a mistake takes one back.
 * allumer: full: how far a stroke must go ; beat: [quickest, slowest] s between two ; warm, cool: heat won by a stroke, lost per s ; pull: speed of the hand ; follow: how soon the ember is where the finger is, so that a jerky pointer is not a hasty one ; last: s the ember lives, soft: speed from which the wind eats it, wind: how fast ; again: heat left when it dies ; glow, fade, breath: of the straw ; low: glow under which one may blow ; want: breaths.
 * tracer: figures: the three hearths on the ground, in metres, north upwards: west, east, south ; r: of the round one ; shape: the outline, same area for the three ; reach: how close to a hearth one starts ; slack: how far from its outline the rope still draws ; skip: points of the outline that may be jumped between two moves.
 * nourrir: turn: how fast the ladle tips ; lip, deep: the tilt at which it runs when full, and what an empty one adds ; gain, size: flow for the tilt, and what the ladle holds ; upright, scoop: under this tilt it fills again, per s ; lose: seconds lost per s of flood ; rounds: hold: s of good thread, band: the good flow.
 * service: order: of the rite ; rounds: how many gestures each time ; show: s for each one the priest shows. */
const LESSONS = {
  /* Naimisha, the fifteen lessons of js/lessons-naimisha.js. Against Indra. ciel: n: squares of the field on each side, beasts on it, loud: at most so many that announce the cloud.
   * troupeau: field: its size, a calf being about 1 ; hill: [x, y, radius] ; speed, heavy: of the cowherd, lost for each calf behind him ; gap: between two of them ; reach: to gather one ; graze, bolt, flee, scared: pace of a calf, and when frightened: pace, how far, for how long ; warn: s before the lightning falls, r: around it ; stun: s ; rounds: n: calves, every: s between two bolts, aim: share of them that seek him.
   * baton: days ; day: s ; hand: how fast the staff moves, drift: the weight, on the first day and the last ; slack: how far apart they may be ; slip, rest: strain won and lost per s. */
  ciel: { rounds: [{ n: 4, beasts: 3, loud: 2 }, { n: 5, beasts: 4, loud: 2 }, { n: 6, beasts: 5, loud: 2 }] },
  troupeau: { field: [12.5, 9], hill: [6.25, 1.7, 1.5], speed: 5.4, heavy: 0.32, gap: 0.72, reach: 0.8, graze: 0.5, bolt: 3.4, flee: 2.6, scared: 1.1, warn: 1.1, r: 1.1, stun: 0.9, rounds: [{ n: 6, every: [1.1, 1.7], aim: 0.45 }, { n: 9, every: [0.65, 1.1], aim: 0.55 }] },
  baton: { days: 7, day: 5, hand: 2.6, drift: [0.35, 0.85], slack: 0.26, slip: 1.5, rest: 0.45 },
  /* Against Shiva. metres: beats of a bar ; ask: say how many ways there are, among `say`. silence: heard: beats one hears, rest: those one counts alone, up to the blow ; beat: s ; near: s off that still count ; lead: s before the first beat, lag: how late a hand and a loudspeaker are ; show: s the answer stays.
   * cercle: speed of the dancer ; flame: s a figure burns ; lives: burns in one act before it begins again ; acts: beat: s, n: figures, veil: s the figure shows before it is hidden. */
  metres: { rounds: [{ beats: 4 }, { beats: 5 }, { beats: 6, ask: true }], say: [10, 11, 13, 16] },
  silence: { heard: 4, lead: 0.7, lag: 0.05, show: 1.5, rounds: [{ rest: 2, beat: 0.7, near: 0.2 }, { rest: 4, beat: 0.6, near: 0.24 }, { rest: 6, beat: 0.75, near: 0.34 }] },
  cercle: { speed: 2.1, flame: 0.3, lives: 3, acts: [{ k: 'eclosion', beat: 1.25, n: 7 }, { k: 'anneaux', beat: 1.2, n: 8 }, { k: 'eventail', beat: 1.1, n: 8 }, { k: 'couloirs', beat: 1.3, n: 7, veil: 0.55 }, { k: 'grace', beat: 0.98, n: 10 }] },
  /* Against Durga, with the weapons and the shapes of her challenge (FEATS.formes). dons: n: weapons in the row, wide: at least so many answers before the shapes are counted. formes: lives ; rest, fall: s between two charges, and once he has passed ; at: where he may change shape on the way ; rounds: n: to throw back, pace: s a charge lasts, turn: how often he changes.
   * instant: rounds: n: hits, speed: how fast he comes out, fall: s the sword takes, band: what is half out, feints: hesitations at most ; show: s the blow stays. */
  dons: { rounds: [{ n: 4, wide: 6 }, { n: 6, wide: 14 }, { n: 8, wide: 30 }] },
  formes: { lives: 3, rest: 0.45, fall: 1.4, at: [0.42, 0.72], rounds: [{ n: 6, pace: 2.6, turn: 0 }, { n: 8, pace: 2.1, turn: 0.4 }, { n: 10, pace: 1.7, turn: 0.55 }] },
  instant: { show: 1.1, rounds: [{ n: 1, speed: 0.34, fall: 0.3, band: [0.4, 0.64], feints: 0 }, { n: 2, speed: 0.46, fall: 0.35, band: [0.41, 0.62], feints: 1 }, { n: 2, speed: 0.6, fall: 0.35, band: [0.41, 0.61], feints: 2 }] },
  /* Against Vishnu. corde: field: its size ; look: s the rope is shown ; long: its length, least and most, for one, two and three times ; near: how far off is still right, as a share. place: n: squares of the field on each side ; sizes: of the three grounds.
   * navire: first: where the rocks begin, deep: length of the ship ; swim: speed of the fish across ; rope, drag: how the ship follows ; beam: half its width ; gap: half the way left between two rocks ; hull: knocks it takes, safe: s after one, bump ; rounds: long, pace: of the way, per s, every: between two rows, swing: how far the passage moves, logs: how often logs stand in it, want: seeds to bring. */
  corde: { field: [1.6, 0.9], look: 2.6, long: [[0.34, 0.6], [0.26, 0.42], [0.2, 0.3]], rounds: [{ times: 1, near: 0.1 }, { times: 2, near: 0.1 }, { times: 3, near: 0.1 }] },
  place: { rounds: [{ n: 5, sizes: [2, 2, 3] }, { n: 6, sizes: [2, 3, 3] }, { n: 7, sizes: [2, 3, 4] }] },
  navire: { first: 6, deep: 0.45, swim: 2.4, rope: 26, drag: 7, beam: 0.09, gap: 0.24, hull: 3, safe: 1.1, bump: 1.6, rounds: [{ long: 46, pace: 3, every: 4.2, swing: 0.55, logs: 0.2, want: 5 }, { long: 62, pace: 3.9, every: 4.2, swing: 0.7, logs: 0.35, want: 8 }, { long: 78, pace: 4.8, every: 4.3, swing: 0.8, logs: 0.45, want: 11 }] },
  /* Against Brahma. krama: words: the pictures ; rounds: mode: the way to recite, n: words, given: groups the storyteller says. ecume: hand: how fast he crosses ; lose: s lost per s off the line, grace: s before he is told ; rounds: hold: s on the line, wide: half of it, reach: how far the wave goes, beats: its two paces.
   * seuil: hours: s of day, dusk, night, dawn ; sill: half the threshold ; stay: s the demon stops ; hits: for each of them ; show: s a blow is seen ; rounds: vow: the hours and the places that protect him, walk: his pace. */
  krama: { words: ['paon', 'grenouille', 'veau', 'lion', 'elephant', 'poisson', 'arbre', 'buffle'], rounds: [{ mode: 'krama', n: 5, given: 2 }, { mode: 'jata', n: 4, given: 1 }, { mode: 'ghana', n: 4, given: 1 }] },
  ecume: { hand: 1.5, lose: 0.7, grace: 0.35, rounds: [{ hold: 8, wide: 0.11, reach: 0.26, beats: [0.9, 1.5] }, { hold: 10, wide: 0.1, reach: 0.34, beats: [1.1, 1.9] }, { hold: 12, wide: 0.09, reach: 0.4, beats: [1.3, 2.3] }] },
  seuil: { hours: [4, 2.6, 4, 2.6], sill: 0.11, stay: [0.5, 1.2], hits: 2, show: 1.1, rounds: [{ vow: { h: ['jour', 'nuit'], p: ['cour', 'maison'] }, walk: 0.42 }, { vow: { h: ['jour', 'crepuscule', 'aube'], p: ['seuil', 'maison'] }, walk: 0.5 }, { vow: { h: ['nuit', 'jour', 'crepuscule'], p: ['cour', 'seuil'] }, walk: 0.58 }] },
  /* Uppsala, against Tyr. chat: cols, rows: planks of the hall ; paths: steps of the cat, for each crossing ; pace: s between two of them, for each crossing.
   * riens: want: the things that do not exist, the sixth is given ; real: those that do, however strange ; n: jars shown at once. ruban: rows: tablets of each row ; hues: colours of a tablet ; least: turns it takes, at least ; hint: turns before the volva helps.
   * gage: rounds: the jaws of the old dog, three times (jawStep, js/feats.js). */
  chat: { cols: 4, rows: 6, paths: [6, 8, 10], pace: [0.7, 0.6, 0.52] },
  riens: { want: ['pas', 'femme', 'montagne', 'poisson', 'oiseau'], real: ['moule', 'nid', 'phoque', 'dent', 'seiche', 'narval', 'glace', 'cheval', 'bourdon', 'crabe'], n: 3 },
  ruban: { rows: [3, 4, 5], hues: 4, least: 3, hint: 12 },
  gage: { rounds: [{ deep: 0.2, ahead: 0.16, calm: [2.2, 3.2], warn: 1, growl: [1, 1.6], slack: 0.05 }, { deep: 0.16, ahead: 0.14, calm: [1.6, 3], warn: 0.75, growl: [1, 2], slack: 0.05 }, { deep: 0.13, ahead: 0.12, calm: [1.2, 3], warn: 0.6, growl: [1, 2.4], slack: 0.05 }] },
  allumer: { full: 0.6, beat: [0.26, 0.9], warm: 0.1, cool: 0.05, pull: 14, follow: 8, last: 9, soft: 0.5, wind: 1.2, again: 0.5, glow: 0.75, fade: 0.32, breath: 0.45, low: 0.4, want: 5 },
  tracer: { figures: [{ id: 'foyer', x: -2.9, y: 0 }, { id: 'offrandes', x: 2.9, y: 0 }, { id: 'ancetres', x: 0, y: -2.6 }], r: 1.15, reach: 2.3, slack: 0.42, skip: 5,
    shape(id) {
      const f = this.figures.find((q) => q.id === id), r = this.r, n = 48, l = []; if (id === 'foyer') for (let i = 0; i < n; i++) l.push([f.x + r * Math.cos(i / n * Math.PI * 2), f.y + r * Math.sin(i / n * Math.PI * 2)]);
      else if (id === 'offrandes') { const s = r * Math.sqrt(Math.PI), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < n; i++) { const k = Math.floor(i / 12), t = i % 12 / 12, a = c[k], b = c[(k + 1) % 4]; l.push([f.x + s / 2 * (a[0] + (b[0] - a[0]) * t), f.y + s / 2 * (a[1] + (b[1] - a[1]) * t)]); } }
      else { const R = r * Math.SQRT2, m = 29; for (let i = 0; i < m; i++) l.push([f.x + R * Math.cos(Math.PI + i / m * Math.PI), f.y + R * Math.sin(Math.PI + i / m * Math.PI)]); for (let i = 0; i < n - m; i++) l.push([f.x + R - i / (n - m) * 2 * R, f.y]); } return l;
    } },
  nourrir: { turn: 2.5, lip: 0.15, deep: 0.5, gain: 3, size: 3, upright: 0.08, scoop: 1.4, lose: 0.6, rounds: [{ hold: 4, band: [0.35, 1.05] }, { hold: 6, band: [0.4, 0.9] }, { hold: 8, band: [0.45, 0.8] }] },
  /* teinte: three rounds of dyeing (js/lessons-sekhmet.js). n: measures of the jar, twice as many for each gesture more ; want: measures of red that may be asked, all odd ; pours: gestures ; jars: how many in a row ; pour: seconds a gesture takes. */
  teinte: { rounds: [{ n: 4, want: [1, 3], pours: 2, jars: 1 }, { n: 8, want: [1, 3, 5], pours: 3, jars: 1 }, { n: 16, want: [3, 5, 7, 9, 11, 13], pours: 4, jars: 2 }], pour: 3.2 },
  /* messagers: what each messenger burns to cross the ford, one set drawn per try: three of them, then four whose two slowest must cross together, then four whose fastest must lead each of the others. walk: seconds a crossing takes. */
  messagers: { rounds: [{ sets: [[1, 2, 5], [1, 3, 6], [2, 3, 7]] }, { sets: [[1, 2, 5, 10], [1, 2, 6, 8], [2, 3, 7, 9]] }, { sets: [[1, 4, 5, 6], [1, 5, 6, 8], [2, 5, 6, 9]] }], walk: 1.8 },
  /* plaine: deep: palms wanted in every field ; rounds: fields across and down, and the walls of stone between two of them ; flow: seconds the beer takes to settle. */
  plaine: { rounds: [{ w: 4, h: 1, walls: [] }, { w: 4, h: 2, walls: [] }, { w: 4, h: 2, walls: [[0, 1], [1, 2], [2, 3]] }], deep: 3, flow: 1.3 },
  /* derniere: jars that may be laid, and how many one may take at once ; carry, think: seconds. */
  derniere: { rounds: [{ jars: [5, 6], max: 2 }, { jars: [7, 8, 10], max: 2 }, { jars: [11, 12, 13, 14], max: 3 }], carry: 1, think: 0.9 },
  /* balance: three puzzles of weighing (js/lessons-verites.js). wax: the weights the lump may have, none of them reached without putting a weight beside it ; n pebbles, tries: weighings, both: the false one may be lighter too ; nag: seconds on this puzzle after which the baboon speaks, the last time to say how hard it is and grant the victory ; letters: answers from the dead, from then on ; swing: degrees per deben, max: at most ; fall: degrees when pebbles are weighed, show: seconds it stays so, before the beam is tied again ; demo: when the baboon plays, seconds before the pebbles are placed, then weighed ; pull, drag: how it comes to rest. */
  balance: { rounds: [{ kind: 'cire', wax: [5, 6, 7], ducks: [1, 3, 9] }, { kind: 'caillou', n: 9, tries: 2 }, { kind: 'caillou', n: 12, tries: 3, both: true, nag: [180, 240, 300, 360], letters: 4 }], swing: 2.2, max: 11, fall: 8, show: 4, demo: [0.9, 2.6], pull: 26, drag: 3.4 },
  jardin: { good: ['raisin', 'miel', 'dattes', 'figues', 'lotus'], wrong: ['laitue', 'poisson', 'ished'], read: 9, again: 4 },
  bassin: { days: 10, late: 2, razor: 2, day: [2.4, 4] },
  heures: { scents: ['resine', 'myrrhe', 'kyphi'], sun: [[0.1, 0.3], [0.45, 0.55], [0.7, 0.9]], ember: 10, want: 5 },
  /* The hieroglyphs. words, groups, kings: the signs themselves are in js3d/glyphs.js. regard: want: right answers, cols: from this one on, two columns. sons: read, again: s the signs stay shown. muets: each word with two wrong meanings. kings: say: the sounds in order ; keys: the buttons. */
  regard: { want: 6, cols: 4, words: ['chat', 'chien', 'lion', 'serpent', 'ounas', 'kheops'] },
  sons: { groups: [['r', 'n', 'm', 's'], ['ou', 'i', 't', 'p'], ['f', 'kh', 'b', 'k']], read: 18, again: 10 },
  muets: { want: 7, words: { chat: ['barque', 'aller'], chien: ['soleil', 'biere'], soleil: ['serpent', 'sortir'], sortir: ['lion', 'biere'], barque: ['chien', 'soleil'], biere: ['aller', 'chat'], serpent: ['barque', 'soleil'], lion: ['aller', 'barque'], aller: ['serpent', 'biere'] } },
  cartouche: { kings: [{ id: 'pepi', say: ['p', 'p', 'i'], keys: ['p', 'i', 't', 's'] }, { id: 'teti', say: ['t', 't', 'i'], keys: ['t', 'i', 'k', 'r'] }, { id: 'ounas', say: ['oun', 'i', 's'], keys: ['oun', 'i', 's', 'n'] }, { id: 'kheops', say: ['kh', 'ou', 'f', 'ou'], keys: ['kh', 'ou', 'f', 'k', 'r'] }] },
  /* The water carrier. The balance, for the first three: start: the lean at the start, lean: the lean at which the jar falls ; fall: how fast it topples by itself, drag: what slows it ; step, ease: how fast he follows the hand ; calm: s before the first push ; wind: [least, most] strength of a push, gust: s it lasts, every: s between two. tenir: hold: s to keep the jar on the head.
   * marcher: road: [ground, length] in order ; grounds: pace: length walked per second, and how each ground pushes (wind, gust, every, and its own fall) ; the steps are meant to be the hardest part.
   * encaisser: hit: how hard a ball knocks the jar over, for shock seconds ; soak: the part that bent knees take ; squat: how fast they bend (per s), slow: how much slower he then steps ; tire, breath: what the legs lose and get back per second, back: what spent legs need before they bend again ; first: s before the first throw ; both: s between two balls thrown as a pair ; arm: s between two throws of the same hand ; series: n: balls, fly: s in the air, gap: s between two blows, pair: how often the other side throws at once, feint: how often a hand throws nothing. mesurer: caps: the two jars, in litres ; rounds: what must be measured, one after the other. */
  tenir: { hold: 15, start: 0.08, lean: 0.37, fall: 3.2, drag: 1.6, step: 2, ease: 14, calm: 2, wind: [0.7, 1.3], gust: 1.3, every: [0.5, 1.3] },
  marcher: { road: [['dalle', 4], ['sable', 3], ['marche', 2.4], ['dalle', 4], ['sable', 3], ['marche', 2.4]], start: 0.08, lean: 0.4, fall: 3, drag: 1.6, step: 2, ease: 14, calm: 1.2,
    grounds: { dalle: { pace: 1, wind: [0.2, 0.4], gust: 1.3, every: [0.6, 1.2] }, sable: { pace: 0.7, wind: [0.6, 0.95], gust: 1.7, every: [0.2, 0.6] }, marche: { pace: 0.6, fall: 5, wind: [1.8, 2.2], gust: 1, every: [0.3, 0.5] } } },
  encaisser: { start: 0.08, lean: 0.5, fall: 2.6, drag: 1.6, step: 2, ease: 14, calm: 1.2, wind: [0.15, 0.3], gust: 1.3, every: [0.6, 1.4], hit: 6.5, shock: 0.5, soak: 0.95, squat: 8, slow: 0.6, tire: 0.8, breath: 0.6, back: 0.3, first: 0.8, both: 0.4, arm: 0.5,
    series: [{ n: 4, fly: [1.2, 1.9], gap: [1.8, 2.5], pair: 0, feint: 0 }, { n: 6, fly: [0.8, 1.5], gap: [1.4, 2.1], pair: 0, feint: 0.4 }, { n: 8, fly: [0.7, 1.9], gap: [1.3, 1.9], pair: 0.35, feint: 0.2 }] },
  mesurer: { caps: [3, 5], rounds: [2, 1, 4] },
  /* The lessons of Delphi, against Zeus (js/lessons-olympe.js).
   * tisser: rows: how each fringe hangs and how it must end, from left to right: o a golden cord, c a leather thong, A to D a viper ; herd: oxen, each worth ten ; bite, tip: oxen lost by a bite, by asking for advice ; ruin: s before it is hung again, once the herd is gone.
   * frange: the same without end: rows: set: what hangs, par: crossings of the shortest way, least and most ; each: fringes at each step ; bonus: oxen a perfect one brings back ; rest: s before the next one.
   * chant: verses: bpm: beats a minute, a beat being a long syllable ; lines: beat: '-' long, 'u' short ; foot: its name (js3d/athena3d.js, FOOT) ; together: she sings with the player ; words: syllables of the Iliad, II, 447.
   *   teach: the blows learnt first, in this order ; count, lead, gap, tail: short syllables of silence before the first line, before the others, between her and the player, at the end ; a line may have its own count ; hold: s before the first nail where the song waits for the player ; near, fine: s before or after in which a blow counts, or is perfect ; wide: the same for the very first line ; lag: how late the player strikes: at first, least, most ; learn: how fast it is corrected ; rest: s between two blows ; pass: share of a line that must be right ; off: what a blow on the wrong part of the skin is worth ; faults: lines missed before the verse begins again ; ease, more, mercy: each time it does, up to three times: how much slower it is, s added to near, taken off pass.
   * meduse: pace: share of the way per second ; sway: how far she drifts, at first and at the end, in radii of the ring ; grace: s out of the ring ; marks: where one starts again from ; blow: how close to the middle she must be for the blow ; soft: s before she really moves. */
  /* « La fausse ronde » (js/lessons-olympe.js, js3d/ronde3d.js): the trainee looks for the three pieces of the Aegis in Delphi while Zeus looks elsewhere.
   * map: where he stands at each place, [x, floor, z] ; start: [x, z] ; body: how wide he is, from his middle. The ground, measured on the sculpted sanctuary (delphes.py) ; test/delphes.test.js checks it: zones: where his middle may be, [x0, x1, z0, z1] ; blocks: what stands there, the same or [x, z, radius] ;
   *   stairs: [x0, x1, z0, z1, where they begin, where they end, floor below, floor above] ; slack: how far off a corner he passes, and what a tighter one costs him, in length ; bend: how early he starts to turn ; beat: his round: how far each way, pace: steps per second, halt: s at each end. hides: where something can be hidden, `far`: where the pieces are at first, and where the one he held flies when he is struck.
   * speed, load: steps per second, without and with a piece ; search: s to look behind something ; pause: s before he walks his round again once he has searched, or brought a piece home ; slip: s before Zeus sees him, when he is sent off under his very eyes ; toss: s a piece flies ; warn: s between the first sign and the look: enough to throw, then to go back to the round ; miss: how likely he is to miss a place: base, far: more per step of distance, most ; near: it then lands in one of the n nearest ; scare: s he stays frozen when seen on tiptoe ;
   * away: s Zeus is busy, by reason ; look: s he watches ; feint: chance that he looks back at once, once a piece is home ; eyes: how many times he may see him on tiptoe: the last one loses the round, as does, at once, a piece in his arms or in the air ; stun: s under the small bolt before the round is over. */
  ronde: {
    speed: 4.2, load: 3.4, search: 1.2, slip: 0.35, toss: 0.9, warn: 3.8, miss: { base: 0.12, far: 0.035, most: 0.6, near: 3 }, scare: 1.1, away: { sieste: [9, 12], hera: [6.5, 8.5], aigle: [5, 6.5] }, look: [3, 4.2], feint: { odds: 0.22, away: 1.6, warn: 3 }, eyes: 3, stun: 2.4,
    map: { athena: [-9.7, 0, 5.3], metier: [-6.7, 0, 0], cypres: [-6.4, 0, 6], olivier: [-3.1, 0, 0.3], lauriers: [2.4, 0, 6], trepied: [6.7, 0.8, 4.3], jarres: [10.2, 0.8, 4.6], omphalos: [-0.65, 1.6, -5.5], autel: [5.35, 1.6, -5.2], salle: [7.6, 1.6, -7.3], verger: [1.1, 1.6, -9.8], poste: [0.3, 0, 3.4] },   // poste: where his spear stands when he leaves his round ; dash: how fast he runs back to it, and the s it takes at most
    start: [0.3, 3.4], dash: [8, 1.5], body: 0.4, slack: [[0.6, 0], [0.4, 0.25], [0.2, 0.6]], bend: 1.2, beat: { far: 2.4, pace: 1.5, halt: 0.5 },
    zones: [[-12.2, -2.7, -0.9, 6.4], [-4, 3.2, 1.2, 6.4], [-1.6, 3.2, 5, 8.3], [-1.15, 0.95, -5, 2.6], [-8.4, 12.2, -12.2, -3.75], [1.8, 7, 1.7, 3.1], [4.8, 12.2, -0.9, 5]],
    blocks: [[-11.9, -7.4, -1.2, 4.5], [-7.6, -0.6, 0.5], [-6.35, -3.85, 0.6, 1.7], [-3.2, -1.7, 1.2], [-3.7, -2.5, 3.8, 4.9], [-7.4, 6.9, 0.6], [-9.5, 7, 0.5], [-5.9, 7, 0.5], [-2.9, 6.9, 0.8], [3.4, 6.8, 0.8], [3.4, 0.8, 0.8], [-2.15, -1.6, -3, 0.7], [1.4, 1.9, -3, 0.7],
      [6.9, 10.7, -0.8, 3.45], [5.9, -0.8, 1.1], [5.8, 4.9, 0.5], [11.4, 5.05, 0.6], [12.2, 5.2, 0.75], [12.3, -0.6, 0.8], [-8.2, -1.3, -13, -4], [0.6, -5.4, 0.65], [2.35, 4.45, -5.9, -4.5], [2.1, -7, 0.5], [6.3, -4, 0.7], [9, -3.7, 0.5], [12.4, -4, 0.95], [3.7, 11.5, -11.6, -7.75], [-0.6, -12.2, 0.95], [1.3, -12.4, 0.95], [2.5, -11, 1.25]],
    stairs: [[-1.7, 1.5, -3, 0.2, 0.2, -3, 0, 1.6], [3.7, 5.3, 1.2, 3.6, 3.7, 5.3, 0, 0.8]],
    hides: ['metier', 'cypres', 'olivier', 'lauriers', 'trepied', 'jarres', 'omphalos', 'autel', 'salle', 'verger'], far: ['jarres', 'autel', 'salle', 'verger', 'trepied'], pieces: ['tisser', 'reflet', 'meduse'], junk: ['sandale', 'fromage'],
  },
  tisser: { herd: 10, bite: 2, tip: 1, ruin: 2.4, rows: [{ from: 'Aoo', to: 'ooA' }, { from: 'ABo', to: 'BAo' }, { from: 'oABo', to: 'BooA' }, { from: 'cABo', to: 'BocA' }, { from: 'oABCo', to: 'ooCBA' }] },
  frange: { herd: 10, bite: 2, tip: 1, ruin: 2.4, bonus: 2, rest: 1.5, each: 2, rows: [{ set: 'ABo', par: [3, 4] }, { set: 'ABoo', par: [4, 5] }, { set: 'ABoc', par: [5, 7] }, { set: 'ABCo', par: [5, 7] }, { set: 'ABCoo', par: [6, 8] }, { set: 'ABCoc', par: [7, 10] }, { set: 'ABCDoo', par: [8, 11] }, { set: 'ABCDoc', par: [9, 13] }] },
  chant: {
    teach: ['doum', 'tac'], count: 4, lead: 2, gap: 2, tail: 2, hold: 0.15, near: 0.14, fine: 0.055, wide: [-0.2, 0.45], lag: [0.05, -0.05, 0.36], learn: 0.15, rest: 0.05, pass: 0.7, off: 0.25, faults: 3, ease: 0.08, more: 0.012, mercy: 0.06,
    verses: [
      { id: 'berceau', bpm: 84, lines: [{ foot: 'spondee', beat: '----' }, { foot: 'dactyle', beat: '-uu--' }, { foot: 'homere', beat: '-uu-uu' }, { foot: 'phrase', beat: '-uu-uu-uu--' }] },
      { id: 'couretes', bpm: 94, lines: [{ foot: 'anapeste', beat: 'uu-uu-' }, { foot: 'marche', beat: 'uu-uu-uu-uu-' }, { foot: 'cretique', beat: '-u--u-' }, { foot: 'peon', beat: '-u--uuu' }] },
      { id: 'titans', bpm: 96, lines: [{ foot: 'vers1', beat: '-uu-uu-uu', from: 0 }, { foot: 'vers2', beat: '---uu--', from: 9 }, { foot: 'vers', beat: '-uu-uu-uu---uu--', from: 0, together: true, count: 8 }] },
    ],
    words: ['ai', 'gi', 'd’e', 'khou', 's’e', 'ri', 'ti', 'mo', 'n’a', 'gè', 'rô', 'n’a', 'tha', 'na', 'tèn', 'te'],
  },
  meduse: { pace: 0.05, sway: [1, 1.8], beat: 0.8, soft: 2, ease: 12, grace: 0.9, marks: [0.35, 0.7, 1], blow: 0.55, reach: 5 },
  /* Against Eris (js/lessons-olympe.js). pomme: size: at first, small enough to be carried, at most ; grow: with each blow ; calm: s without one before it shrinks, melt: how fast, first: s more at the start ; baits: what Eris tries meanwhile, [name, s of calm at which it shows, s it stays].
   * banquet: grudges: who must not sit side by side ; tables: the guests, wish: two who want to be neighbours ; rest: s between two tables ; hint: after how many failures the advice comes.
   * treve: a libation for each line: need: s of good stream, drain: wine spent per s at full stream, band: the good stream, bump: how far a blow of the two soldiers pushes the jug, every: s. lip: how far to lean before it runs, jug full and jug empty ; full: lean from the first drop to the full stream ; grace: s the stream may break before they fight again, lost: how fast the truce fades then ; turn: how fast the jug follows the hand. */
  pomme: { size: [2, 0.55, 3.2], grow: 0.34, calm: 1.3, melt: 0.1, first: 5, baits: [['cri', 1.6, 2.6], ['petit', 4.8, 3], ['compte', 8.4, 3.6], ['suite', 12.4, 3.4], ['prendre', 16.2, 3]] },
  banquet: { grudges: [['athena', 'ares'], ['athena', 'poseidon'], ['ares', 'hephaistos'], ['aphrodite', 'hephaistos'], ['hera', 'dionysos'], ['hera', 'hephaistos'], ['hera', 'artemis']], rest: 2.6, hint: 3,
    tables: [{ guests: ['athena', 'ares', 'poseidon', 'hephaistos', 'aphrodite'] }, { guests: ['ares', 'hephaistos', 'aphrodite', 'hera', 'dionysos', 'artemis'] }, { guests: ['athena', 'ares', 'poseidon', 'hephaistos', 'aphrodite', 'hera', 'zeus'], wish: ['hera', 'zeus'] }] },
  treve: { lip: [0.22, 0.72], full: 0.34, turn: 7, grace: 0.5, lost: 0.8, rest: 1.8, cups: [{ need: 5, drain: 0.3, band: [0.25, 0.7], bump: 0, every: 9 }, { need: 6, drain: 0.27, band: [0.25, 0.66], bump: 0.1, every: 1.9 }, { need: 7, drain: 0.25, band: [0.27, 0.62], bump: 0.15, every: 1.5 }] },
  /* Uppsala (js/lessons-asgard.js). marais: want: iron pools among the pools ; ore: among the lumps under the turf. soufflet: want: s of hot fire, hot, dead: heats ; cool, blow: heat lost per s, won per blow ; gap: s before the bellows is full again ; bites: after how many hot seconds, sting: s each one lasts, sore: share of a blow meanwhile, swat: heat lost by chasing the fly ; grace: s to light the fire.
   * enclume: right: the heats at which the iron takes a blow ; heat, cool: per s, thin: how much sooner it cools with each blow, chill: heat taken by a blow, burnt: blows lost when it burns, from: its heat at first. pre: at: where the stakes stand, off: how far across, wide: how far off they still fall ; pace: length towed per s, one for each run ; the rest: rideLean (js/feats.js). */
  marais: { pools: 6, want: 3, lumps: 5, ore: 2 },
  soufflet: { want: 22, hot: 0.5, dead: 0.06, cool: 0.13, blow: 0.14, gap: 0.42, grace: 4, bites: [4, 10, 16], sting: 2.6, sore: 0.8, swat: 0.4 },
  enclume: { want: 14, right: [0.54, 0.77], heat: 0.3, cool: 0.14, thin: 0.06, chill: 0.02, gap: 0.28, burnt: 3, from: 0.15 },
  /* Against Odin. corbeau: the raven over the plain. flights: falls: fights below, pace: units per s, gap: units between two fights, hawks, asks: questions once back ; kinds: who fights ; wide: units of the place for 1 across ; first: units before the first fight ;
   * dive: s going down, staying low, climbing back ; low: depth from which he sees ; reach: how far across, [ahead, behind]: how far along ; fall: s before he is there, when the loser goes down ; gas: share of the pace won or lost ; side: fastest across, per s, turn: how soon he gets there, follow: how fast he comes to the place pointed at ;
   * hawk: warn: s it is heard before it strikes, aim: s before the strike when it no longer changes its mind, body: how close it hits, daze: s the raven is lost. */
  corbeau: { flights: [{ falls: 3, pace: 4.6, gap: 15, hawks: 0, asks: 1 }, { falls: 4, pace: 5.3, gap: 15, hawks: 1, asks: 2 }, { falls: 5, pace: 6, gap: 16, hawks: 2, asks: 3 }], kinds: ['asg_berserker', 'asg_loup', 'asg_valkyrie', 'asg_draugr'],
    wide: 3.4, first: 17, dive: [0.36, 0.6, 0.6], low: 0.72, reach: 0.34, sight: [6.5, 0.5], fall: 1.05, gas: 0.25, side: 1.5, turn: 7, follow: 3.4, side0: 0.75, hawk: { warn: 1.5, aim: 0.45, body: 0.24, daze: 1.1 } },
  /* pierre: high, gap: of the runes, in metres on the stone ; grab: how near the point the hand must land, ahead: how far along it may run before the chisel, stray: how far beside, back: what a slip costs ; rate: m per s, beat: s between two blows, blow: length of a single one ;
   * drop, brush: paint ; read: the words with a false rune (RUNE_WORDS), tries: wrong answers before another fault is cut.
   * table: boards: n: moves to get out, first: the only good first move, rows: as in TAFL (made by tools/tafl-problems.js) ; wait, rest: s before they answer, before the next board. enigmes: want: riddles, then the last question ; tries: mistakes before he tells ; rest: s to hear the answer. */
  pierre: { high: 0.46, gap: 0.10, grab: 0.10, ahead: 0.16, stray: 0.085, back: 0.05, rate: 0.55, beat: 0.17, blow: 0.09, drop: 0.022, brush: 0.05, read: ['runes', 'pierre', 'dressa'], tries: 2 },
  table: { wait: 0.9, rest: 1.6, boards: [
    { n: 2, first: [41, 23], rows: ['.....AA..', '.......GA', '.........', '........A', '.....K.G.', '..G......', '.A.......', '....A....', '.....A...'] },
    { n: 2, first: [37, 10], rows: ['.........', '..AG.....', '...A.....', '.......A.', '.G.K..A..', '...AG..A.', '.........', '....A....', '.G.......'] },
    { n: 3, first: [10, 12], rows: ['..A....A.', '.G..AG...', '.........', '.A..K.G..', '.........', '.A...A...', '...A.....', '.........', '.........'] },
  ] },
  enigmes: { want: 6, tries: 2, rest: 2.2, things: ['ancre', 'bouclier', 'biere', 'tafl', 'poireau', 'marteau', 'soufflet', 'fleche', 'araignee', 'brume'] },
  /* Distances in units of the place (js3d/uppsala-land.js), times in seconds ; across: -1 to 1. runs: long, pace, posts to strike, how many are needed, what stands in the way.
   * first: s before the first post ; side: how far from the middle the posts are ; near: closer, the horse treads on it ; reach: farther, the mallet does not touch it ; early, late: the blow counts from so long before the post to so long after ; gap: s between two blows ; buffer: a blow asked for so much too soon waits for the post ; body: half width of the horse ; mud: [speed kept, s] ; stop: the horse stops so far before a rock or a sheep, past: so far beyond it he is clear of it ;
   * The reins. top: the fastest he goes in this run ; min: slower, the blow lacks force ; gaits: the speeds he keeps when he is left alone, turns: from which speed on each of them ; spur, brake: speed won or lost per s while asked ; start, push: how fast he gets there, and the most he wins or loses per s ; settle: how fast he falls back into a gait ;
   * lean: how far he turns from the lane (rad), at a walk and at a gallop ; turn: how fast ; follow: how fast he comes to the place pointed at ; wide: units of the place for 1 across ; creep: how fast he sidesteps when something stops him ; brave: slower than this, he stops before a rock and nobody falls ; fall: s before he rides again. */
  pre: { runs: [{ long: 14, pace: 1.1, top: 2.6, min: 0, posts: 4, need: 3, things: ['flaque'] }, { long: 28, pace: 2.2, top: 3.8, min: 1.65, posts: 6, need: 4, things: ['flaque', 'rocher', 'flaque'] }, { long: 50, pace: 4.2, top: 5.2, min: 3.1, posts: 8, need: 5, things: ['rocher', 'flaque', 'mouton', 'rocher'] }],
    gaits: [1.1, 2.2, 4.2], turns: [0.5, 1.65, 3.1], spur: 2.8, brake: 4.5, start: 6, push: [4.5, 7], settle: 1.2, lean: [0.9, 0.52], turn: 13, follow: 6, wide: 1.3, creep: 0.8, brave: 1.5,
    first: 2.4, side: [0.35, 0.9], near: 0.16, reach: 0.62, early: 0.28, late: 0.12, buffer: 0.2, gap: 0.45, body: 0.26, mud: [0.45, 0.8], stop: 0.9, past: 0.4, fall: 3.2 },
  service: { order: ['torche', 'encens', 'sceau', 'verrou', 'hymne', 'lin', 'huile', 'pas'], rounds: [3, 5, 8], show: 1.1 },
};
/* Players from before the trials lose the power of their starter deck ; this Sky card takes its place (js/decks.js). */
const TRIAL_GIFT = { olympe: 'oly_limier.3', khemet: 'khe_chacal.3', asgard: 'asg_valkyrie.3', svarga: 'sva_vanara.3' };
/* « Les jarres » (docs/20, js/pails.js): the volunteer and his two jars. who: his creature ; home, gap: from the Sanctuary, where the first pail stands, and between the two ; bank: from the middle of the river, where he fills them ; speed, swift, hp, guard: his own, swift once he has learnt to walk (QUESTS.porteur), guard being the share of the damage he takes ; gold: more at the start for each lesson learnt ;
 * work, pour: seconds to fill or empty at the river, to pour one into the other ; sets: [smaller jar, larger jar, litres to bring]: the first for whoever has not won yet, then one of the others, all three trips long. « à équilibrer » */
const PAILS = { who: 'khe_bia', home: 62, gap: 26, bank: 34, speed: 16, swift: 24, hp: 600, guard: 0.2, gold: 100, work: 2, pour: 1.5, sets: [[3, 5, 4], [4, 7, 6], [5, 7, 4], [5, 8, 6]] };
/* « La jarre » (docs/20, js/pails.js): the same challenge before the quest, with one jar and any soldier. want, cap: what Hapy asks for and what the jar holds, in tenths of a litre ; bank: from the middle of the river ; altar: from his Sanctuary ; speed, guard: of the bearer, guard being the share of the damage he takes ;
 * drop: tenths spilt at a blow, gap: seconds between two spills ; pour: seconds for the god to measure ; back: seconds before a fallen jar is home again.
 * shape: no two jars are alike: least and most, in shares of its width, for the foot, the belly and the neck, and, in shares of its height, where the belly is. slide: the water follows the finger (part of the gap per second) ; sway, beat: how far the current moves it (part of the height), and how fast. « à équilibrer » */
const JAR = { want: 40, cap: 60, bank: 34, altar: 112, speed: 16, guard: 0.5, drop: 1, gap: 0.8, pour: 2.5, back: 6, shape: { foot: [0.3, 0.6], belly: [0.88, 1], neck: [0.34, 0.6], at: [0.35, 0.62] }, slide: 5, sway: 0.022, beat: 1.9 };
/* The deck the fortune teller gives a new player (docs/17 « Le premier deck », randomDeck in js/decks.js). tops: highest rank of each of its lineages ; ranks: cards of each rank, towers included: 20 of Earth (I, II) and 20 of Sky ;
 * base, tower: copies of each rank that a lineage and the tower get before chance shares out the rest. « à équilibrer » */
const FIRST_DECK = { name: 'Premier tirage', tops: [6, 5, 4], ranks: [12, 8, 9, 7, 3, 1], base: [2, 1, 1, 1, 1, 1], tower: [2, 1, 1] };
function trialsOf(sky) { return TRIALS[sky] || []; }
function trialOf(sky, power) { return trialsOf(sky).find((t) => t.power === power) || null; }
/* Portrait d'une carte de rang (assets/ui/cards/<lignée ou tour>-<n>.webp) : rang → n. Une lignée absente suit son panthéon, sinon `base` ; une tour a un modèle par palier. */
const CARD_PORTRAITS = { base: [1, 1, 3, 3, 5, 5, 7], tower: [1, 1, 3, 3, 3, 3, 7], asgard: [1, 2, 3, 3, 5, 5, 7], svarga: [1, 2, 3, 3, 5, 5, 7],
  oly_gorgone: [1, 1, 3, 4, 5, 5, 7], khe_bia: [1, 2, 3, 4, 5, 6, 7], asg_loup: [1, 2, 3, 3, 5, 6, 7], asg_draugr: [1, 2, 3, 4, 5, 5, 7] };
function cardPortraits(ref) { return CARD_PORTRAITS[ref] || (BUILDING_DEFS[ref].type === 'tower' ? CARD_PORTRAITS.tower : CARD_PORTRAITS[BUILDING_DEFS[ref].faction] || CARD_PORTRAITS.base); }
/* Collection et lots de la Cartomancienne (docs/17 « Contre l'IA », js/decks.js). « à équilibrer »
 * influence : chance (%) qu'une carte d'un lot du hasard soit un Bienfait ou un Fléau d'un ciel ouvert ; faction : prix d'un nouveau panthéon, avec tout son deck de départ ; cards : cartes par lot ; odds : chances (%) des rangs 1 à 6, plus de hauts rangs au hasard (any), plus de Mortels dans une lignée choisie (chosen) ; burn : Braises
 * rendues par carte brûlée, rang 1 à 6 (toujours moins que son prix, sinon l'autel fabriquerait des Braises) ; towers : Tours de rang 1 au départ ; fuse : cartes identiques à réunir pour une
 * carte du rang suivant, jusqu'au rang 6 ; loot : cartes piochées dans la Terre du vaincu (rangs 1 et 2), pour toute victoire, Sanctuaire intact, ou terres jamais atteintes. */
const LOTS = { embers: 200, towers: 5, cards: 5, any: 100, chosen: 250, influence: 8, faction: 1100, odds: { any: [40, 25, 18, 10, 5, 2], chosen: [52, 33, 9, 3, 2, 1] }, burn: [5, 5, 10, 10, 20, 30], fuse: 3,
  win: 60, loss: 25, lossAfter: 360, ai: { debutant: 0.5, mortelle: 0.75, mythique: 1 }, loot: [1, 2, 3],
  first: { level: 'mythique', embers: 200, cards: 15, ranks: [4, 3, 3, 2, 2, 1] },   // gift of the first victory of each people against this level of the AI: these embers, and that many cards of one lineage of the people played ; ranks: weights of ranks 1 to 6 in the draw (giftRanks, js/decks.js) (docs/17 « La première victoire au niveau Épopée »)
  conquest: { level: 'mythique', wins: 3 } };   // a closed pantheon opens for free once its people has been beaten that many times at that level of the AI (docs/17)
/* Experience of the player (docs/22, js/profile.js). ai: a game against the AI, times LOTS.ai of its level ; duel: online ; after: seconds a lost game must last to count (a duel given up too) ; trial: once its power is won, or lost after `after` s ;
 * intro, power, piece, quest: earned once ; old: per win from before profiles existed ; level: from level 1 to 2, then more for each next one ; embers: given at each level. « à équilibrer » */
const XP = { ai: { win: 100, loss: 40 }, duel: { win: 150, loss: 75 }, after: 360, trial: { again: 60, loss: 25, after: 120 }, intro: 100, power: 300, piece: 60, quest: 100, old: 75, level: [100, 50], embers: 50 };
/* What an administrator can give at most (docs/21, js/unlocks.js). level: of the profile, which has no end: enough points to fill every card of a deck ; embers. « à équilibrer » */
const UNLOCK = { level: 500, embers: 10000 };
/* Espacement minimal entre centres de bâtiments, PAR AXE (rectangle d'emprise, pas un cercle) : deux bâtiments
 * sont trop proches si |dx| < BUILD_MIN_DX ET |dy| < BUILD_MIN_DY. 30 sim × 0,105 = 3,15 u ; 26 × 0,18 = 4,68 u
 * = la carte posée au sol (PLATE, js3d/cards3d.js) : deux cartes voisines se touchent bord à bord, sans vide ni chevauchement ;
 * un bâtiment plus large que sa carte est réduit à l'affichage. « à équilibrer ». */
const BUILD_MIN_DX = 30, BUILD_MIN_DY = 26;
/* Zones où un type de bâtiment peut se poser : les deux zones pour une demeure ; pour une TOUR, un seul tenant,
 * route comprise, du Sanctuaire au pont (docs/04 « placement »). */
/* Une tour s'avance jusqu'au début du pont : son emprise le touche. BRIDGE_HALF = demi-longueur du pont, en sim (4,3 u-monde).
 * Entre deux routes parallèles, un lac borde le pont (`world.lakes`, js/war.js) : de ce côté, l'avancée se limite à la route et à ses bords. */
const BRIDGE_HALF = 41, TOWER_ZONE = {};
function towerZones(side, world) {
  const up = !!(world && world.lakes && world.lakes.up), down = !!(world && world.lakes && world.lakes.down), wide = wideGround(world), key = side + (up ? '^' : '') + (down ? 'v' : '') + (wide ? 'w' : '');
  if (TOWER_ZONE[key]) return TOWER_ZONE[key];
  const [a, b] = BUILD_ZONE[side], left = side === 'left', front = MAP_W / 2 - BRIDGE_HALF - BUILD_MIN_DX / 2, far = left ? front : MAP_W - front;
  const all = { x0: left ? a.x0 : far, x1: left ? far : a.x1, y0: a.y0, y1: b.y1 };
  if (!up && !down && !wide) return TOWER_ZONE[key] = [all];
  const [A, B] = groundOf(world)[side];   // the outer rows of a wide ground stop where those of the dwellings do: the river winds beyond
  return TOWER_ZONE[key] = [{ x0: a.x0, x1: a.x1, y0: A.y0, y1: B.y1 }, Object.assign({}, all, left ? { x0: a.x1 } : { x1: a.x0 }, up ? { y0: a.y1 } : {}, down ? { y1: b.y0 } : {})];
}
/* Orientation d'un bâtiment (docs/04 « placement ») : `facing` = direction de la façade en radians dans le plan du sol
 * (0 = vers +x, π/2 = vers le bas de la carte / la caméra) ; absent = demeure vers le chemin, tour vers l'ennemi (defaultFacing, js3d/render3d.js).
 * buildingSpan : élargissement de l'emprise, 1 droit → √2 en diagonale (l'emprise est quasi carrée en unités-monde). */
function buildingSpan(facing) { return facing == null ? 1 : Math.abs(SimMath.cos(facing)) + Math.abs(SimMath.sin(facing)); }
/* Pose orientée, partagée 2D/3D : `ui.aim` = point fixé tant que le clic est maintenu, `ui.facing` = orientation choisie.
 * Le curseur (coords sim) donne la direction ; trop près du centre, on garde la précédente (clic simple = pas de rotation). */
const AIM_MIN = 0.25;   // en fraction de l'emprise
function aimAt(ui, x, y) {
  if (!ui.aim) return;
  const dx = (x - ui.aim.x) / BUILD_MIN_DX, dy = (y - ui.aim.y) / BUILD_MIN_DY;
  if (Math.hypot(dx, dy) >= AIM_MIN) ui.facing = Math.atan2(dy, dx);
}
/* `world.strip` (js/war.js): only the outer side of the road is built on, road included for a tower, and twice as deep: as many places along each road as in a duel.
 * STRIP_DEEP: outer edge, 5 rows (BUILD_MIN_DY) ; the towers that come up to the bridge keep to the usual depth. « à équilibrer » */
const STRIP_ZONE = {}, STRIP_DEEP = 340;
function buildZonesFor(side, defId, world) {
  const tower = !!BUILDING_DEFS[defId] && BUILDING_DEFS[defId].type === 'tower', all = tower ? towerZones(side, world) : groundOf(world)[side]; if (!world || !world.strip) return all;
  const key = side + (tower ? '+' : ''); if (STRIP_ZONE[key]) return STRIP_ZONE[key];
  const home = BUILD_ZONE[side][1]; if (!tower) return STRIP_ZONE[key] = [Object.assign({}, home, { y1: STRIP_DEEP })];
  const y0 = LANE_Y - CFG.separation.laneHalf;
  return STRIP_ZONE[key] = [Object.assign({}, home, { y0: y0, y1: STRIP_DEEP }), Object.assign({}, all[0], side === 'left' ? { x0: home.x1 } : { x1: home.x0 }, { y0: y0 })];
}

/* --- Modes de jeu (docs/06). `available: false` = à venir. --- */
const GAME_MODES = [
  { id: 'intro',   nom: 'Introduction',      available: true },   // didacticiel (js3d/tutorial.js) ; il ouvre les autres (js/progress.js)
  { id: 'ia',      nom: "L'Arène",           available: true },
  { id: 'defi',    nom: 'Défi des dieux',    available: true },   // épreuves où se gagnent les pouvoirs divins (docs/20)
  { id: 'decks',   nom: 'Decks',             available: true },   // 3D seulement
  { id: 'multi',   nom: 'Multijoueur',       available: false },   // en ligne ; ouvert par js3d/duel.js quand il y a un serveur
  { id: 'sandbox', nom: 'Bac à sable',       available: true },
  { id: 'editeur', nom: 'Éditeur de cartes',  available: false },
];

/* =====================================================================
 * Système d'icônes UI (docs/07). Métadonnées partagées par les deux rendus :
 * chaque renderer DESSINE l'icône (pixel-art en 2D, formes vectorielles en 3D)
 * à partir de l'identifiant `icon` ci-dessous ; le `label` sert de tooltip
 * (nom complet de la stat) ou de repli texte. Aucune icône emoji couleur en
 * 2D (rendu non garanti à 6-8px) : les renderers tracent des glyphes pixel.
 *
 * STAT_ICONS : clé = libellé FR de la stat tel que produit par getInfo().
 * POWER_ICONS : clé = `icon` d'un pouvoir (dérivé de behavior/id, voir powerIcon).
 * ===================================================================== */
const STAT_ICONS = {
  'PV':       { icon: 'hp',     label: 'Points de vie' },
  'Dégâts':   { icon: 'dmg',    label: 'Dégâts par attaque' },
  'Cadence':  { icon: 'rate',   label: "Cadence d'attaque (coups/s)" },
  'Portée':   { icon: 'range',  label: "Portée d'attaque" },
  'Vision':   { icon: 'vision', label: "Rayon de vision (acquisition de cible)" },
  'Vitesse':  { icon: 'speed',  label: 'Vitesse de déplacement' },
  'Attaque':  { icon: 'atktype',label: "Type d'attaque" },
  'Armure':   { icon: 'armor',  label: 'Type d\'armure' },
  'Produit':  { icon: 'spawn',  label: 'Créature produite' },
  'Rang':     { icon: 'rank',   label: 'Rang actuel' },
  'Revenu':   { icon: 'gold',   label: 'Revenu par tick' },
  'Production':{ icon: 'prod',   label: 'État de la production' },
};
/* Icônes de pouvoirs divins par identifiant visuel. Le mapping pouvoir→icon
 * vit dans powerIcon() (dérivé de behavior/id pour rester data-driven). */
const POWER_ICONS = {
  foudre:  { icon: 'bolt',    label: 'Foudre' },
  orage:   { icon: 'storm',   label: 'Orage' },
  tempete: { icon: 'tempest', label: 'Tempête' },
  tsunami: { icon: 'wave',    label: 'Vague' },
  thorfall:  { icon: 'hammer', label: 'Marteau de Thor' },
  thorchain: { icon: 'bolt',   label: 'Foudre de Mjöllnir' },
  mjolnir: { icon: 'hammer',  label: 'Lancer de Mjöllnir' },
  elus:     { icon: 'shield', label: "Élus d'Odin" },
  gleipnir: { icon: 'bolt',   label: 'Gleipnir' },
  vajra:    { icon: 'bolt',   label: "Vajra d'Indra" },
  agni:     { icon: 'sun',    label: "Brasier d'Agni" },
  tandava:  { icon: 'sun',    label: 'Danse de Shiva' },
  // Pouvoirs à bascule de Khemet (auras à drain de Faveur). Icônes `sun`/`shield` à dessiner par les
  // deux renderers (nouveaux glyphes) ; repli sûr sur 'bolt' si non encore implémentés (cf. powerIcon).
  ra_burn:     { icon: 'sun',    label: 'Protection de Rê' },
  osiris_ward: { icon: 'shield', label: "Bouclier d'Osiris" },
  pesee:       { icon: 'shield', label: 'Pesée du cœur' },
  pesee_each:  { icon: 'shield', label: 'Balance de Maât' },
  pesee_line:  { icon: 'shield', label: "Faim d'Ammit" },
  crue:        { icon: 'sun',    label: 'Crue du Nil' },
  discorde:    { icon: 'sun',    label: 'Pomme de discorde' },
  sekhmet:     { icon: 'sun',    label: 'Fureur de Sekhmet' },
  vishnou:     { icon: 'sun',    label: 'Trois Pas de Vishnou' },
  durga:       { icon: 'shield', label: 'Armes de Durga' },
  brahma:      { icon: 'shield', label: 'Vœu de Brahma' },
  brahma_field: { icon: 'shield', label: 'Grâce de Brahma' },
  brahma_rod:  { icon: 'shield', label: 'Bâton de Brahma' },
  ra_perch:    { icon: 'sun',    label: 'Pyramidion de Rê' },
  ra_zenith:   { icon: 'sun',    label: 'Zénith de Rê' },
};
/* Identifiant d'icône d'un pouvoir (data-driven, jamais en dur dans le rendu). */
function powerIcon(power) {
  if (!power) return 'bolt';
  if (POWER_ICONS[power.behavior]) return POWER_ICONS[power.behavior].icon;
  if (POWER_ICONS[power.id]) return POWER_ICONS[power.id].icon;
  return 'bolt';
}
/* Painted card of a power: 3D HUD, cards of a match, decks (docs/07 « HUD »). The glyphs above stay for the 2D. */
/* Where a picture of the game is: elsewhere for a contribution being tried (js/essai.js). */
function artFile(path) { return typeof MFEssai !== 'undefined' ? MFEssai.art(path) : path; }
function powerArt(power) { return 'assets/ui/cards/pouvoir-' + power.id + '.jpg'; }
/* Icônes de CAPACITÉS de créature (docs/14) par identifiant visuel. Comme POWER_ICONS, le mapping
 * capacité→icon est dérivé du `behavior` puis de l'`id` (data-driven) ; repli sûr sur 'ability'
 * (glyphe générique d'éclat). Les glyphes vivent dans drawIcon2D/3D (parité 2D/3D). */
const ABILITY_ICONS = {
  catapult: 'catapult',   // Catapulter (Cyclope Ouranien) : bras de catapulte + rocher en cloche
  cri: 'cri',             // Le Cri d'Euryale (Gorgone, docs/14 §9.6) : onde sonore — PLACEHOLDER (glyphe HUD = ui-ux)
  petrify: 'petrify',     // Regard pétrifiant (Méduse, docs/14 §9.6) : cône de regard — PLACEHOLDER (glyphe HUD = ui-ux)
  trait: 'trait',         // Trait d'Atalante (Chasseresse, docs/14 §9.2) : flèche infaillible (glyphe HUD + mode visée pleine carte + dézoom)
  charge: 'charge',       // Charge d'Arès (Phalange Champion, docs/14 §9.1) : charge de ligne (glyphe HUD + réticule en couloir)
  rally: 'charisme',      // Appel aux armes (Phalange Champion, docs/14 §9.1) : étendard de ralliement — même glyphe que la jauge Charisme
  appel: 'charisme',      // (fallback par id, nom de travail — glyphe partagé avec la jauge Charisme)
  'defense-ultime': 'defense-ultime',   // Défense ultime (Phalange Champion, docs/14 §9.1) : bouclier + muster de lances (cast direct, cible:'self' → pas de réticule)
  fury: 'bite',           // Fureur de l'ourse (docs/14 §9.2)
  wall: 'armWall',        // Mur cyclopéen (docs/14 §9.5)
  aegis: 'armDivine',     // Égide (docs/14 §9.6)
  beam: 'beam',           // Rayon de l'œil (Cyclope, docs/14 §9.5)
  constrict: 'constrict', // Constriction (Engeance de Lerne, docs/14 §9.4) : serpent qui enserre (auto — icône informative)
};
function abilityIcon(cap) {
  if (!cap) return 'ability';
  if (cap.behavior && ABILITY_ICONS[cap.behavior]) return ABILITY_ICONS[cap.behavior];
  if (cap.id && ABILITY_ICONS[cap.id]) return ABILITY_ICONS[cap.id];
  return 'ability';
}

/* --- Fiches culturelles (aspect éducatif) : lore/compétences vivent dans CREATURES/BUILDING_DEFS. --- */
const SANCTUAIRE_LORE = "Cœur spirituel et militaire de votre civilisation : le détruire met fin à la partie. Il canalise la Faveur des dieux pour invoquer des pouvoirs divins et financer des améliorations globales.";
function facNom(fid) { return FACTIONS[fid] ? FACTIONS[fid].nom : ''; }

function rankLabel(r) { return tr('Rang') + ' ' + rankNum(r); }
function entityKind(e) {
  if (e.type === 'recruit' || e.type === 'tower') return 'batiment';
  if (e.kind === 'sanctuaire') return 'sanctuaire';
  return 'creature';
}

/* Jauges de RESSOURCE d'une créature (Mana / Faveur de créature, docs/14 §2) présentes sur l'entité.
 * Forme partagée par les deux renderers : { kind, label, icon, cur, max, color }.
 * Garde `!= null` : une jauge n'est posée sur l'unité que si une de ses capacités l'utilise. */
/* Registre des JAUGES DE CRÉATURE (docs/14 §3.1). Chaque jauge = pool séparé sur l'unité :
 *   cur/max/regen = noms des CHAMPS runtime (u[cur], u[max], u[regen]) ; color/label/icon = présentation HUD.
 * Ajouter une jauge = UNE entrée ici : gaugeOf/consumeGauge/initGauges/la régén du tick (sim.js) et creatureGauges
 * itèrent cette table — plus de cascade de `if`. L'ORDRE d'insertion = ordre d'affichage au HUD (mana, faveur, charisme).
 *   - mana    : jauge magique (régén passive) — Rayon de l'œil, Cri d'Euryale.
 *   - faveur  : jauge de COMBAT (se charge en frappant/encaissant, coeffs onDealt/onTaken) — Charge d'Arès, Trait.
 *   - charisme: régén passive PURE (regen seul, pas de coeffs de combat) — l'Appel aux armes du Champion (docs/14 §9.1). */
const GAUGE_DEFS = {
  mana:     { cur: 'mana',     max: 'manaMax',     regen: 'manaRegen',     color: '#5b8cff', label: 'Mana',     icon: 'mana' },
  faveur:   { cur: 'faveur',   max: 'faveurMax',   regen: 'faveurRegen',   color: '#ffb347', label: 'Faveur',   icon: 'faveur' },
  charisme: { cur: 'charisme', max: 'charismeMax', regen: 'charismeRegen', color: '#c77dff', label: 'Charisme', icon: 'charisme' },
};
function creatureGauges(e) {
  const out = [];
  for (const kind in GAUGE_DEFS) {
    const d = GAUGE_DEFS[kind], max = e[d.max];
    if (max != null && max > 0) out.push({ kind: kind, label: tr(d.label), icon: d.icon, cur: e[d.cur] || 0, max: max, color: d.color });
  }
  return out;
}
/* Descripteur d'FX de STATUT visuel (UI, LECTURE SEULE — docs/14 §7). Lit l'état de statut exposé par la
 * sim (`u.statuses`, tableau paresseux) + les états composites (`u.constrictLock`, `u.hydraHeads`,
 * `u.formCount`) et renvoie ce que le rendu doit MONTRER (2D + 3D, parité). Ne modifie RIEN (pas de gameplay).
 * Renvoie `null` s'il n'y a rien à afficher — CHEMIN RAPIDE : l'immense majorité des unités ont
 * `statuses:null` et aucun de ces états, donc coût ~nul et zéro allocation. Classification par le `kind`
 * SÉMANTIQUE posé par la sim (petrifie / etouffement / constriction / etourdi / tetany / entrave / venin).
 * Priorité de lisibilité : STATUE > étouffement > immobilisé > enraciné (une seule affliction « primaire »). */
function statusFX(u) {
  const st = u.statuses, hasSt = !!(st && st.length);
  const constricting = !!u.constrictLock;                        // constricteur en canal (Python/Hydre)
  const heads = (typeof u.hydraHeads === 'number' && u.hydraHeads > 0) ? u.hydraHeads : null;   // Hydre : 5 → 9 têtes (0 = pas une Hydre → pas de compteur)
  const form = u.formCount || 0;                                 // Synaspismos : membres de la formation
  const fury = u.furyT > 0;                                      // Fureur de l'ourse (docs/14 §9.2)
  if (!hasSt && !constricting && heads == null && form <= 0 && !fury) return null;
  let aegis = false, statue = false, poison = false, choke = false, immob = false, stun = false, root = false, slowed = false, slowStacks = 0;
  if (hasSt) for (const s of st) {
    if (s.kind === 'emporte' || s.kind === 'priere' || s.kind === 'brule') continue;                          // porté par la vague de Poséidon : la vague se voit, pas d'icône
    if (s.kind === 'egide') { aegis = true; continue; }          // sous l'Égide (docs/14 §9.6)
    if (s.dot > 0) poison = true;                                // venin (DoT) — orthogonal au reste
    if (s.kind === 'petrifie' && s.immuneRanged) { statue = true; continue; }   // STATUE (mortel/mythique) ≠ pétrif. partielle légendaire
    if (s.kind === 'etouffement') { choke = true; continue; }    // étouffement (constriction phase 2 / timer létal)
    if (s.kind === 'constriction') { immob = true; continue; }   // enserré (phase 1) → immobilisé
    if (s.kind === 'etourdi') { immob = stun = true; continue; }   // étourdi (Charge, vague de Poséidon) : spirale
    if (s.kind === 'tetany') { immob = true; continue; }           // tétanisé (Cerbère)
    if (s.kind === 'entrave') { if (s.rooted) root = true; else if (s.stacks > 0) { slowed = true; slowStacks = Math.max(slowStacks, s.stacks); } continue; }   // Cri : ralenti empilable → racine
    if (s.rooted && s.disarmed) { immob = true; continue; }      // repli générique : ni bouger ni attaquer
    if (s.rooted) { root = true; continue; }                     // enraciné seul (peut encore attaquer)
    if (s.slowMove < 1 || s.slowAttack < 1) slowed = true;       // ralenti seul (ex. pétrif. partielle légendaire)
  }
  return {
    statue: statue,
    aegis: aegis,
    fury: fury,
    poison: poison && !statue,                                   // la statue est inerte au venin
    choke: choke && !statue,
    immob: immob && !statue && !choke,
    stun: stun && !statue && !choke,
    root: root && !statue && !choke && !immob,
    slowed: slowed && !statue,
    slowStacks: slowStacks,
    constricting: constricting,
    heads: heads,
    form: form,
    // Synaspismos (docs/14 §9.1) — état VIVANT du mur, lu par le rendu (2D + 3D, parité) :
    //   shieldWallDR = réduction de dégâts réellement appliquée ce frame (0..drCap) → intensité du halo de mur de boucliers ;
    //   spearWall    = ce porteur frappe par-dessus le rang avant ce frame (mur de lances) → glyphe de pointe distinct.
    shieldWallDR: u.shieldWallDR || 0,
    spearWall: !!u.spearWall,
  };
}
/* Badge « Synaspismos actif » (docs/14 §9.1) du dashboard d'inspection : état VIVANT de la formation
 * (lu chaque frame, ≠ getInfo statique). Renvoie null hors formation. `face` = nombre décisif (réduction
 * en cours) posé SUR la pastille ; le détail complet va dans le `tooltip` (préférence projet icône+nombre).
 * FR source (wrappé tr()) — l'i18n traduira. Forme partagée par les deux renderers (parité 2D/3D). */
function formationBadge(e) {
  if (!e || !(e.formCount > 0)) return null;
  const drPct = Math.round((e.shieldWallDR || 0) * 100);
  const spear = !!e.spearWall;
  let tip = tr('Synaspismos actif') + ' ×' + e.formCount + '\n-' + drPct + '% ' + tr('dégâts subis');
  if (spear) tip += '\n+ ' + tr('portée (mur de lances)');
  return { count: e.formCount, drPct: drPct, spearWall: spear, face: '-' + drPct + '%', icon: 'synaspismos', tooltip: tip };
}
/* Capacités d'une créature pour le dashboard (docs/14 §7) : nom, type, état prêt/charge, déf brute.
 * Forme partagée : { def, nom, type, gauge, ready, cost, cur, portee, aoeRadius }. `def` permet à l'UI
 * d'armer le mode visée ; `cur`/`cost` donnent la fraction de charge (jauge en cours / coût) à afficher. */
/* État ALLUMÉ d'une capacité-bascule (docs/14 §9.1). LECTURE SEULE de l'état sim exposé sur l'unité.
 * Défense ultime (Champion d'Arès) → u.squareOn (carré resserré actif). Autres bascules à brancher ici. */
function capToggled(e, cap) {
  if (cap.behavior === 'defense-ultime') return !!e.squareOn;
  return false;
}
/* Raison FR (wrappée tr()) qu'une capacité NON prête ne l'est PAS pour une cause NON liée à sa jauge
 * (docs/14 §9.1) : le HUD l'affiche en tooltip à la place du générique « En charge » / « Inactif ».
 * Retourne null quand le blocage vient (ou pourrait venir) de la jauge — l'anneau de charge suffit alors. */
function capBlockReason(cap) {
  if (cap.behavior === 'defense-ultime') return tr('Nécessite l’escouade — lance d’abord l’Appel aux armes');
  return null;
}
/* What each ability does, for those whose data has no text of its own (`desc`): sheet of a creature in play, Codex. The figures come from CFG. */
const fillText = (s, ...v) => v.reduce((t, x, i) => t.split('{' + i + '}').join(x), s).replace(/ (?=%)/g, '\u00a0');
const CAP_TEXT = {
  appel: (c) => fillText(tr('Sa jauge pleine, il lève sa lance : {0} Myrmidons apparaissent derrière lui. Une seule fois.'), c.squadCount || CFG.phalange.defenseUltime.squadCount),
  'charge-ares': () => tr('Vous visez un point : il fonce tout droit, piétine et étourdit les ennemis sur son chemin.'),
  'defense-ultime': () => tr('Avec son escouade, il forme un carré de boucliers : plus lent, mais bien mieux protégé.'),
  trait: () => tr("Vous désignez un ennemi visible, même très loin : la flèche le tue. Une créature Divine y survit, gravement blessée."),
  constriction: () => tr("S'enroule autour d'un ennemi au contact : il ne bouge plus, frappe de plus en plus lentement, puis meurt étouffé. Continue de mordre pendant ce temps. Sans effet sur le rang VII."),
  catapulter: () => tr('Vous visez un endroit, même lointain : il y lance un rocher qui écrase tout autour.'),
  'oeil-fulgurant': () => tr('Un rayon jaillit de son œil et traverse tous les ennemis alignés.'),
  'cri-euryale': () => { const C = CFG.gorgone.cri; return fillText(tr("Un cri devant elle : chacun ralentit les ennemis de {0} %. Au bout de {1} cris, ceux des rangs I et II sont cloués sur place ; il en faut {2} du rang III au rang VI. Le rang VII n'est que ralenti."), Math.round(C.slowStep * 100), C.rank.mortel.maxStacks, C.rank.mythique.maxStacks); },
  'regard-petrifiant': () => tr("Vous visez une direction : les ennemis devant elle deviennent pierre. Un coup au corps à corps brise la statue."),
};
const capText = (cap) => (CAP_TEXT[cap.id] ? CAP_TEXT[cap.id](cap) : cap.desc ? tr(cap.desc) : '');
function creatureCaps(e) {
  const out = [];
  if (Array.isArray(e.capacites)) {
    for (const cap of e.capacites) {
      const isToggle = cap.mode === 'toggle';   // BASCULE (posture on/off) : le bouton reflète un ÉTAT allumé/éteint
      const rdy = abilityReady(e, cap);
      // Blocage NON lié à la jauge (ex. Défense ultime tant que l'escouade n'est pas appelée) : on n'expose la
      // raison que si la jauge est PLEINE (ou absente) — sinon c'est un simple manque de charge (anneau suffit).
      const gaugeOk = !cap.cost || gaugeOf(e, cap.gauge) >= cap.cost;
      out.push({
        def: cap, nom: cap.nom, type: cap.type, gauge: cap.gauge, ready: rdy,
        reason: (!rdy && gaugeOk) ? capBlockReason(cap) : null,   // tooltip « pourquoi indisponible » (null = c'est la jauge)
        cost: cap.cost, cur: gaugeOf(e, cap.gauge), portee: cap.cible === 'self' || cap.behavior === 'constrict' ? null : cap.behavior === 'cri' ? CFG.gorgone.cri.portee : abilityRange(e, cap),   // told to the player: nothing for what stays on the creature or at its contact
        aoeRadius: cap.aoeRadius,
        desc: capText(cap),
        icon: abilityIcon(cap),   // glyphe encodant la capacité (icône+tooltip, plus de bouton texte)
        isToggle: isToggle, toggled: isToggle ? capToggled(e, cap) : false,   // état ON de la bascule (ex. Défense ultime → u.squareOn)
      });
    }
  }
  // Passives / effets de rang INFORMATIFS (docs/14 §9) : icône pleine (ready), pas de jauge/mode visée.
  for (const p of creaturePassives(e)) out.push(p);
  return out;
}
/* Passives d'une créature (docs/14 §9) dérivées de ses champs runtime résolus par rang (u.formation/dodge/
 * heads/tetany/constrict). Ce ne sont PAS des capacités activables : rendues comme icônes informatives
 * (type 'passive' → non cliquables, sans anneau de charge, tooltip seul). FR source (wrappé tr()). */
function creaturePassives(e) {
  const out = [];
  function add(id, icon, nom, desc) {
    out.push({ def: { id: id }, nom: nom, type: 'passive', gauge: null, ready: true,
      cost: 0, cur: 0, portee: null, aoeRadius: null, icon: icon, desc: desc });
  }
  if (e.formation) add('synaspismos', 'synaspismos', tr('Synaspismos'), fillText(tr('Mur de boucliers : chaque voisin de sa lignée retire {0} % des dégâts reçus, jusqu’à {1} %. Au deuxième rang, sa lance frappe par-dessus les autres.'), Math.round(CFG.phalange.drPerAlly * 100), Math.round(Math.min(CFG.phalange.drCap, CFG.phalange.formCap * CFG.phalange.drPerAlly) * 100)));
  if (e.dodge > 0) add('dodge', 'dodge', tr('Esquive'), tr('Esquive') + ' ' + Math.round(e.dodge * 100) + '% ' + tr('des tirs ennemis'));
  if (e.heads >= 3) add('bite', 'bite', tr('Triple morsure'), tr('Frappe jusqu’à 3 cibles adjacentes'));
  else if (e.heads >= 2) add('bite', 'bite', tr('Double morsure'), tr('Frappe jusqu’à 2 cibles adjacentes'));
  if (e.amulet) add('amulet', 'amulet', tr('Amulette'), fillText(tr('Retire {0} % des dégâts des pouvoirs divins.'), Math.round(e.amulet * 100)));
  if (e.tetany) add('tetany', 'tetany', tr('Tétanie'), tr('Fige la cible tant qu’elle est mordue'));
  if (e.constrict && e.constrict.venom) add('venom', 'venom', tr('Venin'), fillText(tr('Ses morsures empoisonnent : {0} dégâts par seconde pendant {1} s'), CFG.lerne.venom.dps, CFG.lerne.venom.dur));
  if (e.constrict && e.constrict.regrow) add('regrow', 'regrow', tr('Repousse des têtes'), fillText(tr('Une attaque tranchante peut lui couper une tête. {0} s plus tard, {1} repoussent et lui rendent {2} % de ses PV.'), CFG.lerne.regrowDelay, CFG.lerne.regrowCount, Math.round(CFG.lerne.healFrac * 100)));
  return out;
}

/* Fiche d'information d'une entité (créature, bâtiment ou sanctuaire) pour le dashboard.
 * NB : le niveau caché n'est jamais révélé (cf. docs/03) — seules les stats observables. */
/* Icône CATÉGORIELLE ACCOLÉE à une stat numérique (4e élément d'une entrée de stat) : le glyphe
 * d'armure se colle à droite de l'icône PV, l'attaque à droite de l'icône Dégâts (l'armure est une
 * « extension » des PV, l'attaque une extension des dégâts). Forme : { icon, tooltip } — hitbox/tooltip
 * propres, aucune valeur texte. Les deux renderers dessinent ce 4e élément juste après l'icône de tête. */
/* What an attack does to each armour, and the other way round. The divine type is left out: it beats, or holds against, everything. */
const strongAgainst = (atk, good) => Object.keys(ARM_LABELS).filter((a) => a !== 'divine' && (good ? typeMult(atk, a) > 1 : typeMult(atk, a) < 1)).map((a) => ARM_LABELS[a]);
const facingArmor = (arm, bad) => Object.keys(ATK_LABELS).filter((a) => a !== 'divine' && (bad ? typeMult(a, arm) > 1 : typeMult(a, arm) < 1)).map((a) => ATK_LABELS[a]);
const typeLines = (rows) => rows.filter((r) => r[1].length).map(([name, list, pct]) => '\n' + name + ' (' + pct + '\u00a0%) : ' + list.join(', ')).join('');
function armorAdj(v) { const l = ARM_LABELS[v] || v; return { icon: armorIcon(v), tooltip: tr("Type d'armure") + ' : ' + l + typeLines([[tr('Craint'), facingArmor(v, true), 150], [tr('Résiste à'), facingArmor(v, false), 50]]) }; }
function attackAdj(v) { const l = ATK_LABELS[v] || v; return { icon: attackIcon(v), tooltip: tr("Type d'attaque") + ' : ' + l + typeLines([[tr('Forte contre'), strongAgainst(v, true), 150], [tr('Faible contre'), strongAgainst(v, false), 50]]) }; }
/* Séparateur de groupe dans la liste de stats (intertitre compact dans le bandeau). */
function statGroup(name) { return ['§', name]; }
/* Disposition partagée du bandeau de caractéristiques (parité 2D/3D). Découpe la liste `stats`
 * (entrées normales + séparateurs ['§', titre]) en 2 colonnes équilibrées SANS couper un groupe :
 * une colonne contient des groupes entiers (titre + ses stats). Renvoie [[items col0], [items col1]]
 * où chaque item est { group } (intertitre) ou { stat } (ligne de stat). Si aucun séparateur n'est
 * présent (bâtiments/tours/sanctuaire), répartit simplement les stats moitié/moitié. */
function layoutStats(stats) {
  const hasGroups = stats.some(function (s) { return s[0] === '§'; });
  if (!hasGroups) {
    const half = Math.ceil(stats.length / 2), col0 = [], col1 = [];
    stats.forEach(function (s, i) { (i < half ? col0 : col1).push({ stat: s }); });
    return [col0, col1];
  }
  // Regroupe en blocs { title, stats:[…] } puis remplit la colonne 0 jusqu'à ~moitié des lignes.
  const blocks = []; let cur = null;
  stats.forEach(function (s) {
    if (s[0] === '§') { cur = { title: s[1], stats: [] }; blocks.push(cur); }
    else if (cur) cur.stats.push(s);
    else { cur = { title: null, stats: [s] }; blocks.push(cur); }
  });
  // Choisit la frontière (entre blocs) qui minimise la hauteur de la plus grande colonne.
  const costs = blocks.map(function (b) { return 1 + b.stats.length; });
  const total = costs.reduce(function (a, b) { return a + b; }, 0);
  let bestSplit = 1, bestMax = Infinity;
  for (let s = 1; s < blocks.length; s++) {
    let left = 0; for (let i = 0; i < s; i++) left += costs[i];
    const mx = Math.max(left, total - left);
    if (mx < bestMax) { bestMax = mx; bestSplit = s; }
  }
  if (blocks.length < 2) bestSplit = blocks.length;   // un seul bloc → tout en colonne 0
  const col0 = [], col1 = [];
  blocks.forEach(function (b, i) {
    const dest = i < bestSplit ? col0 : col1;
    if (b.title) dest.push({ group: b.title });
    b.stats.forEach(function (s) { dest.push({ stat: s }); });
  });
  return [col0, col1];
}
function getInfo(e) {
  const k = entityKind(e);
  if (k === 'creature') {
    const c = CREATURES[e.creatureId];
    // DÉFENSE ULTIME (docs/14 §9.1) : un membre d'un peloton FORMÉ n'a de PV qu'EN COMMUN (pool unique) — ses hp
    //   individuels sont GELÉS. Le dashboard affiche donc les PV DU PELOTON (foi sim platoonPool) plutôt qu'un chiffre
    //   figé trompeur. Hors carré (ou pool fermé) → PV individuels classiques.
    const pp = (typeof platoonPool === 'function') ? platoonPool(e) : null;
    const pvLine = pp ? (Math.max(0, Math.round(pp.hp)) + ' / ' + pp.maxHp + tr(' (peloton)'))
      : (Math.max(0, Math.round(e.hp)) + ' / ' + e.maxHp);
    return {
      titre: creatureName(e.creatureId, e.rankNum || e.rank), rank: e.rank,
      sousTitre: tr('Créature') + ' · ' + rankLabel(e.rankNum || e.rank) + ' · ' + facNom(c.faction),
      // Bandeau en 3 groupes (défense / mobilité / offense). Les stats catégorielles ne sont PLUS des
      // lignes à part : l'icône d'ARMURE est ACCOLÉE à l'icône PV (4e élément `adj`), l'icône d'ATTAQUE
      // accolée à l'icône Dégâts. Glyphe encodant la valeur + tooltip propre, sans valeur texte.
      stats: [
        statGroup(tr('DÉFENSE')),
        ['PV', pvLine, null, armorAdj(e.armor)],
        statGroup(tr('MOBILITÉ')),
        ['Vitesse', e.speed], ['Vision', e.vision],
        statGroup(tr('OFFENSE')),
        ['Dégâts', e.dmg, null, attackAdj(e.attack)],
        ['Cadence', e.atkSpeed.toFixed(2) + '/s'], ['Portée', e.range + (e.projectile ? tr(' (dist.)') : tr(' (mêlée)'))],
      ],
      // Compétences (traits descriptifs) RETIRÉES du bandeau créature (aucune info utile) : la colonne B
      // affiche désormais les CAPACITÉS en icônes cliquables. Le modèle garde competences/compByRank
      // (consommés par les tests / d'éventuels autres usages) ; on ne les expose juste plus à l'UI.
      competences: [], recrutement: null, lore: rankContent(c.rankLore, e.rankNum || e.rank) || c.lore || '',
      // Jauges & capacités de créature (docs/14 §7) — lus directement sur l'entité vivante par les deux renderers.
      gauges: creatureGauges(e), capacites: creatureCaps(e),
    };
  }
  if (k === 'batiment') {
    const def = BUILDING_DEFS[e.defId];
    if (e.type === 'recruit') {
      return {
        titre: def.nom, rank: e.rank, sousTitre: tr('Bâtiment de recrutement') + ' · ' + facNom(def.faction),
        stats: [
          ['PV', Math.max(0, Math.round(e.hp)) + ' / ' + e.maxHp, null, armorAdj(e.armor)],
          ['Produit', creatureName(e.creatureId, e.rankNum || e.rank)], ['Rang', rankLabel(e.rankNum || e.rank)],
          ['Revenu', '+' + e.income + tr(' or/tick')], ['Production', e.paused ? tr('⏸ en pause') : tr('active')],
        ],
        competences: def.competences || [],
        recrutement: tr('Temps de recrutement :') + ' ' + e.interval.toFixed(1) + tr(' s par vague'),
        lore: def.lore || '',
      };
    }
    const id = towerIdentity(e.defId, e.rankNum);
    return {
      titre: id.nom, rank: e.rank || 'mortel', sousTitre: tr('Tour de défense') + ' · ' + rankLabel(e.rankNum || 1) + ' · ' + facNom(def.faction),
      stats: [
        ['PV', Math.max(0, Math.round(e.hp)) + ' / ' + e.maxHp, null, armorAdj(e.armor)],
        ['Dégâts', e.dmg, null, attackAdj(e.attack)],
        ['Portée', e.range], ['Cadence', e.atkSpeed.toFixed(2) + '/s'],
      ],
      competences: def.competences || [], recrutement: null, lore: id.lore,
    };
  }
  const F = FACTIONS[e.faction];
  return {
    titre: (F ? F.sanctuaire : tr('Sanctuaire')) + ' — ' + facNom(e.faction), rank: null, sousTitre: tr('Bâtiment principal (objectif)'),
    stats: [['PV', Math.max(0, Math.round(e.hp)) + ' / ' + e.maxHp, null, armorAdj(e.armor)]],
    competences: [tr('Pouvoir divin :') + ' ' + (F ? F.divine.nom : '—'), tr('Améliorations globales')], recrutement: null, lore: tr(SANCTUAIRE_LORE),
  };
}

/* =====================================================================
 * CODEX (docs/07) — contenus encyclopédiques affichés dans le menu.
 * Textes joueur en FRANÇAIS (CLAUDE.md). Structure data-driven : le rendu
 * (2D et 3D) lit ces tableaux et ne contient aucun texte en dur.
 *
 * Le « Guide » DÉCRIT les règles, il ne les recode pas : les chiffres qui
 * font foi (or de départ, income, évolutions…) sont lus depuis CFG via
 * codexGuide() — ils restent synchronisés avec l'équilibrage.
 * ===================================================================== */

// Entrées du hub Codex — extensible (on pourra ajouter Pouvoirs, Crédits…).
const CODEX_ENTRIES = [
  { id: 'histoire', glyph: '📜', label: 'Histoire', desc: 'Le monde de Myths Fight et le choc des panthéons.' },
  { id: 'bestiaire', glyph: '🏛️', label: 'Galerie 3D', desc: 'Tous les modèles 3D : créatures, bâtiments, sanctuaires.' },
  { id: 'guide',    glyph: '📖', label: 'Guide',     desc: 'Apprenez à jouer : règles, économie, contrôles.' },
];

// Récit fondateur du Codex — lore & introspection (le « comment jouer » est dans codexGuide()).
// Source narrative : docs/00-vision.md (« Récit fondateur »). Textes joueur en français (CLAUDE.md).
const CODEX_HISTOIRE = [
  "Il y a toujours eu des dieux. Avant la première aube, avant que la première vague ne vienne",
  "mourir sur le premier rivage, ils étaient déjà là — immenses, patients, dressés au-dessus du",
  "monde comme les montagnes au-dessus des plaines. Le ciel n'a jamais été vide ; il ne l'a pas été",
  "un seul instant. Les dieux ne sont pas venus après les choses : ils sont la trame sur laquelle",
  "les choses ont été tissées, la loi secrète qui fait lever le soleil et tomber la pluie. Leur",
  "règne n'a ni commencement que l'on puisse dater, ni fin que l'on puisse craindre. Ils étaient",
  "avant nous ; ils seront après nous. C'est la première vérité de ce monde, et toutes les autres",
  "en découlent.",
  "",
  "L'homme, lui, est né tard, et il est né sous les dieux comme on naît sous un ciel. Jamais, en",
  "aucun lieu, en aucun âge, il n'a vécu sans eux. Partout où un peuple a planté ses tentes ou",
  "dressé ses murs, il a d'abord levé les yeux et reconnu, au-dessus de lui, des puissances plus",
  "vastes que lui ; et il leur a donné des noms dans sa langue, des visages selon son cœur, des",
  "temples à la mesure de sa peur et de son espérance. Mais qu'on ne s'y trompe pas : l'homme n'a",
  "pas inventé les dieux. On n'invente pas ce qui vous précède. Il les a rencontrés. Il les a",
  "nommés comme on nomme une étoile que l'on n'a pas allumée, une mer que l'on n'a pas creusée. Les",
  "noms changent d'un peuple à l'autre ; ce qu'ils désignent était là bien avant le premier nom, et",
  "le demeurera bien après le dernier.",
  "",
  "Car voici ce qui a varié au fil des siècles — non l'existence des dieux, qui ne varie jamais,",
  "mais le visage de ceux que les hommes ont servis. Il fut un âge où l'on jurait par le tonnerre",
  "de l'Olympe, et des cités entières s'élevaient en colonnes blanches à la gloire de ses maîtres.",
  "Il fut un âge où, sous des cieux glacés, on levait la corne en l'honneur des seigneurs d'Asgard.",
  "Il fut un âge où, le long d'un fleuve sans fin, on embaumait les morts pour les dieux de Khemet",
  "; et un âge où, sur les pentes du monde, on offrait le feu et le lait aux innombrables divinités",
  "du Svarga. Les empires montaient sous un panthéon, puis tombaient ; et tandis qu'ils tombaient,",
  "d'autres dieux montaient ailleurs, dans d'autres bouches, sur d'autres autels. Ce ne sont pas",
  "les dieux qui passent : ce sont les hommes, et la mémoire des hommes.",
  "",
  "Et c'est pourquoi, d'un bout à l'autre de la terre, les mêmes grandes puissances reviennent sous",
  "des noms différents. Là où les Grecs voyaient Zeus brandir la foudre, les hommes du Nord",
  "reconnaissaient Thor et son marteau, et ceux de l'Inde, Indra et son tonnerre : trois noms,",
  "trois visages, pour la même force qui gronde dans l'orage. Partout l'homme a salué un maître du",
  "soleil, une dame de l'amour, un passeur des morts, un forgeron d'armes divines. Faut-il s'en",
  "étonner ? Si les dieux précèdent les peuples, il est naturel que les peuples, en levant les",
  "yeux, aient aperçu les mêmes hauteurs et balbutié, chacun dans sa langue, le même",
  "émerveillement. Mais ces familles de dieux, pour se répondre ainsi de loin en loin, n'en sont",
  "pas moins distinctes, jalouses chacune de son ciel et de sa loi ; et lorsque vient l'heure de",
  "régner sur un même âge, ce qui les rapproche ne pèse plus rien devant ce qui les oppose.",
  "",
  "Et lorsqu'un peuple s'éteint, lorsque sa langue se tait et que ses temples se couvrent de",
  "ronces, ses dieux ne meurent pas pour autant. Comprends bien cela, car c'est ici que tout se",
  "joue : un dieu ne peut pas mourir. Il peut seulement cesser de régner. Privé d'autels, de chants",
  "et de mains jointes, il perd son emprise sur le monde des hommes ; il se retire au-delà du",
  "voile, dans une grandeur silencieuse, et là il attend — patient comme la pierre, sûr de lui",
  "comme l'est l'éternité — qu'une voix nouvelle le rappelle au règne. Les dieux endormis ne rêvent",
  "pas leur fin, car ils n'en ont pas. Ils attendent leur retour.",
  "",
  "Telle est en effet la seule chose que les dieux, dans toute leur puissance, ne peuvent se donner",
  "à eux-mêmes : le règne. Ils n'ont pas besoin de nous pour exister — ils existaient quand nul œil",
  "ne les voyait, ils existeront quand toute mémoire se sera éteinte. Mais c'est par nous qu'ils",
  "gouvernent. C'est la ferveur des hommes qui plie le monde à leur image, qui fait d'une puissance",
  "lointaine le maître d'un âge, qui change une présence en empire. La prière n'allume pas le dieu",
  "; elle ouvre la porte par laquelle il entre dans le monde et le façonne. Voilà pourquoi les",
  "dieux veulent les hommes comme un roi veut un royaume : non pour être, mais pour régner. Et",
  "voilà pourquoi, lorsqu'un peuple hésite entre ses dieux, c'est tout l'équilibre du ciel qui se",
  "met à trembler.",
  "",
  "Devant quoi, d'abord, l'homme s'est-il agenouillé ? Devant la mort. C'est elle qui a creusé le",
  "premier autel ; c'est devant le corps froid d'un être aimé que l'homme, refusant le néant, s'est",
  "tourné vers les puissances d'en haut pour leur demander : que devient-on, après ? Et à cette",
  "même question, chaque panthéon a répondu autrement, car chaque famille de dieux porte sur le",
  "monde, sur la vie et sur la fin un regard qui n'appartient qu'à elle. Servir des dieux, ce n'est",
  "pas seulement les craindre : c'est épouser leur réponse, faire sienne leur façon de regarder le",
  "gouffre. En choisissant ses dieux, l'homme ne choisit pas seulement des maîtres. Il choisit un",
  "sens à donner à sa vie, et une manière de mourir.",
  "",
  "Or il vient, dans l'histoire du monde, des heures où plusieurs de ces grands règnes, longtemps",
  "tenus à distance par les mers et par les siècles, se trouvent soudain rappelés ensemble. Un âge",
  "s'achève ; un autre hésite à naître ; et l'humanité, sur ce seuil, ne sait plus quels dieux elle",
  "servira. Alors les puissances anciennes, tirées de leur sommeil par ce grand vacillement,",
  "convergent vers un lieu qui n'est sur aucune carte. Elles laissent derrière elles les ruines de",
  "leurs empires perdus, et elles viennent, intactes et terribles, disputer ce qui ne se partage",
  "pas. Les hommes croient se battre pour des trônes et des frontières ; ils ne savent pas que,",
  "bien au-dessus de leurs guerres, les cieux eux-mêmes sont entrés en lice.",
  "",
  "Ce lieu, c'est l'Arène. Elle n'a ni sol ni saison, ni nord ni midi : elle est le seuil où tous",
  "les cieux se touchent, le point unique où le firmament de l'Olympe, celui d'Asgard, celui de",
  "Khemet et celui du Svarga se rejoignent enfin face à face. Là se dressent quatre demeures que",
  "les mers du monde avaient toujours séparées : le Parthénon de marbre, où la foudre dort au creux",
  "des colonnes ; le Valhalla aux innombrables portes, d'où monte sans fin le fracas d'un festin de",
  "guerriers ; la Grande Pyramide de Khemet, lourde du silence des morts et de la promesse obstinée",
  "du matin ; et le Mont Meru, l'axe du monde, dont le sommet se perd là-haut, où les dieux dansent",
  "par-dessus les étoiles. Quatre Sanctuaires. Quatre cieux. Et, pour le règne qui vient, une seule",
  "place.",
  "",
  "Car telle est la loi de l'Arène, et elle est sans appel : un âge des hommes ne peut",
  "s'agenouiller que devant un seul ciel. Les dieux le savent, eux qui ne se battent pas ici pour",
  "survivre — l'éternité leur est acquise — mais pour régner sur ce qui vient. Le panthéon",
  "vainqueur deviendra le ciel sous lequel l'humanité vivra, aimera, mourra et espérera ; sa vision",
  "deviendra la forme même du monde et la mesure de toute chose. Les vaincus, eux, sans mourir,",
  "retourneront derrière le voile attendre un autre tournant, fût-ce dans mille ans. Ce n'est donc",
  "pas une guerre pour un territoire, ni même pour la gloire. C'est une guerre pour le droit de",
  "répondre, devant l'éternité, à la seule question qui vaille : qu'est-ce qu'un homme, et quels",
  "dieux est-il digne de servir ?",
  "",
  "Écoute d'abord les dieux de l'Olympe, car leur règne est celui de l'ordre. Avant eux béait le",
  "Chaos, informe et sans loi ; ils l'ont vaincu, et de cette victoire ils ont tiré le cosmos — un",
  "monde mesuré, gouverné par des lois, où chaque chose a sa juste place. Ces dieux-là aiment, dans",
  "l'homme, ce qui leur ressemble : l'audace de bâtir, la soif de connaître, le courage de se tenir",
  "droit et de porter, parfois, le défi jusqu'aux portes du ciel. Sous l'Olympe, l'homme est appelé",
  "à la grandeur, à se faire presque l'égal des dieux par ses œuvres et ses exploits. Mais ces",
  "dieux sont jaloux de leur ordre, et celui qui ose franchir la mesure, ils le brisent sans pitié.",
  "Leur réponse à la question est d'une clarté terrible : l'homme est digne quand il se dresse,",
  "lucide et fier, maître de ses actes, et qu'il assume jusqu'au bout le destin que les dieux lui",
  "ont mesuré.",
  "",
  "Écoute maintenant les seigneurs d'Asgard, et tu entendras tout autre chose. Ces dieux-là ne",
  "promettent pas le salut, car eux-mêmes ne seront pas sauvés : il est écrit depuis l'origine que",
  "viendra le Ragnarök, le crépuscule où le loup dévorera le soleil et où les dieux, l'un après",
  "l'autre, tomberont dans la dernière bataille. Voilà l'effroyable grandeur d'Asgard : ses dieux",
  "connaissent l'heure de leur fin, et ils la regardent sans ciller. Ils honorent l'homme qui leur",
  "ressemble — celui qui rit au festin, qui ne ploie pas sous la peur, qui meurt l'arme au poing",
  "plutôt que de vivre courbé. Sous leurs bannières, la valeur d'un être ne se mesure pas à ce",
  "qu'il remporte, puisque tout sera finalement perdu, mais à la manière dont il fait face. Leur",
  "réponse à la question, c'est : l'homme est digne quand il regarde sa propre fin dans les yeux",
  "sans une plainte, et qu'il aime assez son destin pour le porter debout.",
  "",
  "Écoute les dieux de Khemet, et le vertige change de sens. Là où le Nord embrasse la fin, eux ne",
  "la connaissent pas. Chaque nuit, leur soleil descend au royaume des morts ; chaque matin, contre",
  "toute raison, il en triomphe et renaît. Sous leur règne, rien ne s'achève vraiment : tout",
  "revient, tout se transforme, et la mort n'est qu'un seuil étroit entre deux salles d'une même",
  "demeure sans bornes. Mais cette éternité a une condition, et elle porte un nom : la Maât —",
  "l'ordre juste, la vérité, l'équilibre du monde. À la porte des morts, ces dieux pèsent le cœur",
  "de l'homme contre une plume : qu'il soit alourdi de mensonges et de violences, et il est dévoré",
  "; qu'il soit léger, et il vit à jamais. Leur réponse à la question, c'est : l'homme est digne",
  "par sa droiture, lorsqu'il accorde sa vie à un ordre plus grand que lui, afin que le matin,",
  "toujours, garde le droit de se lever.",
  "",
  "Écoute enfin les dieux du Svarga, et prépare-toi à voir la question elle-même se dissoudre. Ils",
  "sont innombrables ; ils ont mille bras et mille visages, et leur règne est une danse — le grand",
  "jeu, la lîlâ, par lequel l'Un se fait multiple pour la seule joie d'être. Le monde,",
  "enseignent-ils, est un voile : la maya, l'illusion somptueuse derrière laquelle ne veille qu'une",
  "seule et même réalité. Tu crois affronter un ennemi ? Regarde mieux. Derrière le masque du héros",
  "et derrière celui du monstre, derrière le visage du dieu comme derrière le tien, c'est le même",
  "Soi qui se contemple, déguisé en mille formes pour ne pas s'ennuyer dans son éternité. Pour ces",
  "dieux, l'homme n'est pas digne par ce qu'il accomplit, mais par ce qu'il finit par comprendre :",
  "le jour où il perce le voile, où il cesse de prendre ses masques pour lui-même, il touche au",
  "divin qui l'habitait depuis toujours — et la guerre, soudain, n'est plus qu'un songe dont on",
  "s'éveille.",
  "",
  "Voilà les quatre cieux, et les quatre réponses qu'ils tendent à l'humanité. Ils ne s'affrontent",
  "pas seulement par les armes : ils s'affrontent par le sens. Car l'enjeu de l'Arène n'a jamais",
  "été de savoir quel dieu frappe le plus fort — la force, parfois, n'a pas raison. L'enjeu, c'est",
  "de savoir sous quel ciel l'homme devient le plus pleinement lui-même. Faut-il qu'il se dresse,",
  "fier et tragique, sous l'ordre de l'Olympe ? Qu'il rie de sa propre mort sous les bannières",
  "d'Asgard ? Qu'il cherche la justice éternelle sous le soleil de Khemet ? Ou qu'il s'éveille du",
  "rêve, sous le voile du Svarga, et se découvre lui-même divin ? Aucune réponse n'est écrite",
  "d'avance. Il y a celle que l'on embrasse, celle pour laquelle on accepte de se battre. Et c'est",
  "en cela que l'Arène, sous ses dehors de champ de bataille, est tout autre chose : elle est le",
  "miroir où l'humanité, en choisissant ses dieux, finit par apprendre qui elle est.",
  "",
  "Qui donc tranchera, demandes-tu ? Les dieux sont éternels, et nul d'entre eux ne s'inclinera de",
  "bon gré devant un autre. Le fléau de la balance, ce sont les hommes. C'est leur ferveur qui",
  "donne à un panthéon le poids d'un monde ; c'est vers qui ils se tournent, à l'heure du choix,",
  "que penche le ciel tout entier. Les dieux peuvent tout, sauf se passer de ceux qui les servent.",
  "Et c'est pourquoi, dans cette guerre des cieux, le rôle le plus humble est en vérité le plus",
  "décisif : celui de la main mortelle qui, en bas, relève un autel tombé et rappelle des dieux au",
  "règne.",
  "",
  "Cette main, c'est la tienne. Te voici au seuil de l'Arène, devant un Sanctuaire où sommeillent",
  "des dieux qui n'attendent qu'un appel pour reprendre le monde. Tu n'es pas leur égal, et tu n'es",
  "pas non plus un simple général qui aligne des pions : tu es leur champion, la voix qui les",
  "réveille et le bras par lequel ils rentrent dans le monde des vivants. En posant ta main sur le",
  "Parthénon, le Valhalla, la Pyramide ou le Meru, tu relèves un règne tombé et tu te fais le",
  "porteur de sa réponse. Tes choix sont une prière ; tout ce que tu dresses et lances au combat en",
  "est la parole vivante ; et la chute du Sanctuaire adverse en sera l'exaucement. Souviens-t'en",
  "quand tu croiras ne livrer qu'une guerre : à chaque assaut, c'est à la question que tu réponds.",
  "Tu dis quels dieux tu sers, et donc ce que tu crois, ce que tu veux être, qui tu es au plus",
  "profond. Et si ton panthéon l'emporte, tu n'auras pas seulement gagné une bataille — tu auras",
  "choisi, pour tout un âge du monde, sous quel ciel l'humanité lèvera les yeux.",
];

/* =====================================================================
 * i18n — localisation des données AFFICHÉES, re-jouable à chaud.
 *
 * `I18N_SRC` = instantané FRANÇAIS (source canonique) de toutes les chaînes data-driven, capturé une
 * fois pendant que les structures sont encore en français. `localizeData()` re-dérive chaque champ
 * EN PLACE depuis cet instantané via tr() : on peut donc la rappeler à n'importe quel moment pour
 * changer de langue SANS recharger la page (→ la musique n'est pas réinitialisée). Repli FR transparent.
 * NB : pour STAT_ICONS, seul le `label` (tooltip) est traduit ; la CLÉ reste française (clé de lookup).
 * ===================================================================== */
const I18N_SRC = (function captureFrenchSource() {
  const fac = {};
  for (const fid of FACTION_IDS) {
    const F = FACTIONS[fid];
    fac[fid] = {
      nom: F.nom, sanctuaire: F.sanctuaire,
      towerNom: F.tower ? F.tower.nom : '', towerLore: F.tower ? (F.tower.lore || '') : '',
      powers: F.powers.map(function (p) { return p.nom; }), powerDescs: F.powers.map(function (p) { return p.desc || ''; }),
      lineages: F.lineages.map(function (L) {
        return {
          b: L.b, lore: L.lore || '', lignee: L.lignee || L.noms.mortel,
          noms: Object.assign({}, L.noms),   // one name per tier, or per exact rank (rankContent)
          // rankLore : fiche par rang (peut être absente → null, repli sur `lore` côté getInfo).
          rankLore: L.rankLore ? Object.assign({}, L.rankLore) : null,
        };
      }),
    };
  }
  const copyVals = function (o) { const r = {}; for (const k in o) r[k] = o[k]; return r; };
  const copyLabels = function (o) { const r = {}; for (const k in o) r[k] = o[k].label; return r; };
  return {
    fac: fac,
    roleComp: (function () { const r = {}; for (const k in ROLE_COMP) r[k] = ROLE_COMP[k].slice(); return r; })(),
    aiLevels: (function () { const r = {}; for (const id in AI_LEVELS) r[id] = { nom: AI_LEVELS[id].nom, desc: AI_LEVELS[id].desc }; return r; })(),
    gameModes: GAME_MODES.map(function (m) { return m.nom; }),
    upcomingSkies: UPCOMING_SKIES.map(function (u) { return { nom: u.nom, lieu: u.lieu }; }),
    artefacts: (function () { const r = {}; for (const id in ARTEFACTS) r[id] = ARTEFACTS[id].nom; return r; })(),
    influences: (function () { const r = {}; for (const id in INFLUENCES) r[id] = INFLUENCES[id].nom; return r; })(),
    keybinds: KEYBIND_DEFS.map(function (k) { return k.label; }),
    atk: copyVals(ATK_LABELS), arm: copyVals(ARM_LABELS),
    statIcons: copyLabels(STAT_ICONS), powerIcons: copyLabels(POWER_ICONS),
    codexEntries: CODEX_ENTRIES.map(function (e) { return { label: e.label, desc: e.desc }; }),
    codexHistoire: CODEX_HISTOIRE.slice(),
  };
})();

function localizeData() {
  const S = I18N_SRC;
  // 1) Atomes par panthéon (traduits depuis la source FR).
  for (const fid of FACTION_IDS) {
    const F = FACTIONS[fid], s = S.fac[fid];
    F.nom = tr(s.nom); F.sanctuaire = tr(s.sanctuaire);
    if (F.tower) { F.tower.nom = tr(s.towerNom); F.tower.lore = tr(s.towerLore); }
    for (let i = 0; i < F.powers.length; i++) { F.powers[i].nom = tr(s.powers[i]); if (s.powerDescs[i]) F.powers[i].desc = tr(s.powerDescs[i]); }
    for (let j = 0; j < F.lineages.length; j++) {
      const L = F.lineages[j], ls = s.lineages[j];
      L.b = tr(ls.b); L.lore = tr(ls.lore); L.lignee = tr(ls.lignee);
      for (const k in ls.noms) L.noms[k] = tr(ls.noms[k]);
      if (ls.rankLore) { L.rankLore = {}; for (const k in ls.rankLore) L.rankLore[k] = tr(ls.rankLore[k]); }
    }
  }
  for (const k in ROLE_COMP) ROLE_COMP[k] = S.roleComp[k].map(tr);
  // 2) Dérivés : CREATURES.nom est une réf vers L.noms (déjà traduit) ; on re-bâtit competences/lore
  //    et les bâtiments (chaînes composées) à partir des atomes fraîchement traduits.
  for (const fid of FACTION_IDS) {
    const F = FACTIONS[fid];
    for (const L of F.lineages) {
      const cid = L.creatureId;
      // re-bâtit les traits en respectant l'override par-lignée (L.comp = clé d'une autre liste, ou liste explicite).
      CREATURES[cid].competences = Array.isArray(L.comp)
        ? L.comp.map(tr)
        : (ROLE_COMP[L.comp] || ROLE_COMP[L.role] || []).slice();
      // ROLE_COMP est déjà re-traduit ci-dessus → re-bâtir les traits PAR RANG depuis les clés de la lignée.
      if (L.rankComp) CREATURES[cid].compByRank = buildRankComp(L.rankComp);
      CREATURES[cid].lore = L.lore || '';
      CREATURES[cid].rankLore = L.rankLore || null;       // fiches par rang re-synchronisées après localisation
      CREATURES[cid].lignee = L.lignee || L.noms.mortel;  // nom de lignée re-synchronisé après localisation
      const B = BUILDING_DEFS[cid];
      B.nom = L.b;
      B.competences = [tr('Produit :') + ' ' + L.noms.mortel, tr('Évoluable (rangs 2 à 7)'), tr('Génère du revenu')];
      B.lore = tr('Bâtiment de recrutement') + ' (' + F.nom + '). ' + (L.lore || '');
    }
    const T = BUILDING_DEFS[fid.slice(0, 3) + '_tour'];
    T.nom = F.tower.nom;
    T.competences = [tr('Attaque les ennemis à portée'), tr('Évoluable (rangs 2 à 7)'), tr('Peut se poser sur la route')];
    T.lore = F.tower.lore || '';
  }
  // 3) Données d'UI.
  for (const id in AI_LEVELS) { AI_LEVELS[id].nom = tr(S.aiLevels[id].nom); AI_LEVELS[id].desc = tr(S.aiLevels[id].desc); }
  for (let i = 0; i < GAME_MODES.length; i++) GAME_MODES[i].nom = tr(S.gameModes[i]);
  for (let i = 0; i < UPCOMING_SKIES.length; i++) { UPCOMING_SKIES[i].nom = tr(S.upcomingSkies[i].nom); UPCOMING_SKIES[i].lieu = tr(S.upcomingSkies[i].lieu); }
  for (const id in ARTEFACTS) ARTEFACTS[id].nom = tr(S.artefacts[id]);
  for (const id in INFLUENCES) INFLUENCES[id].nom = tr(S.influences[id]);
  for (let i = 0; i < KEYBIND_DEFS.length; i++) KEYBIND_DEFS[i].label = tr(S.keybinds[i]);
  for (const k in ATK_LABELS) ATK_LABELS[k] = tr(S.atk[k]);
  for (const k in ARM_LABELS) ARM_LABELS[k] = tr(S.arm[k]);
  for (const k in STAT_ICONS) STAT_ICONS[k].label = tr(S.statIcons[k]);
  for (const k in POWER_ICONS) POWER_ICONS[k].label = tr(S.powerIcons[k]);
  for (let i = 0; i < CODEX_ENTRIES.length; i++) { CODEX_ENTRIES[i].label = tr(S.codexEntries[i].label); CODEX_ENTRIES[i].desc = tr(S.codexEntries[i].desc); }
  for (let i = 0; i < CODEX_HISTOIRE.length; i++) CODEX_HISTOIRE[i] = tr(S.codexHistoire[i]);
}

// Localise au chargement (langue persistée), puis re-localise À CHAUD à chaque changement de langue
// (hook onLangChange de js/i18n.js) — sans reload, donc sans couper la musique.
if (typeof MFI18N !== 'undefined') {
  localizeData();
  if (MFI18N.onLangChange) MFI18N.onLangChange(localizeData);
}

// Applique au boot la couche d'équilibrage (data/balance.json committé + tweaks locaux). Async, mais
// terminé bien avant tout spawn (l'utilisateur passe par le menu). N'altère que des chiffres → indépendant de la langue.
Balance.bootApply();

// Guide « comment jouer » — construit dynamiquement pour citer CFG (pas de chiffres figés).
function codexGuide() {
  const inc = CFG.incomeBase, tick = CFG.incomeTick, gold = CFG.startGold;
  // Raccourcis affichés via keyLabel : restent justes même après réassignation.
  const kl = (typeof keyLabel === 'function') ? keyLabel : (c => c);
  const p1 = kl((typeof Keybinds !== 'undefined') ? Keybinds.get('power1') : 'KeyA');
  const p2 = kl((typeof Keybinds !== 'undefined') ? Keybinds.get('power2') : 'KeyZ');
  const p3 = kl((typeof Keybinds !== 'undefined') ? Keybinds.get('power3') : 'KeyE');
  const p4 = kl((typeof Keybinds !== 'undefined') ? Keybinds.get('power4') : 'KeyR');
  // tpl(clé, …valeurs) : traduit la clé FR puis substitue {0},{1}… (garde les dictionnaires propres).
  const tpl = function (s) { const a = arguments; return josa(tr(s).replace(/\{(\d+)\}/g, function (_, i) { return a[+i + 1]; })); };
  return [
    { h: tr('But du jeu') },
    tr("Détruisez le Sanctuaire adverse, à l'autre bout du couloir."),
    tr("Le vôtre doit tenir : s'il tombe, vous perdez."),
    "",
    { h: tr('Or et Faveur') },
    tpl("Vous démarrez avec {0} or, puis +{1} or toutes les {2} s.", gold, inc, tick),
    tr("Chaque bâtiment de recrutement augmente ce revenu : construire, c'est investir."),
    tr("La Faveur se régénère seule et finance les pouvoirs divins."),
    "",
    { h: tr('Recruter') },
    tr("Choisissez un bâtiment en bas de l'écran ou avec les touches 1 à 8, puis posez-le dans votre zone."),
    tr("Le bâtiment fait apparaître ses créatures par vagues. Elles avancent et combattent seules."),
    "",
    { h: tr('Évoluer') },
    tpl("Sélectionnez un bâtiment pour le monter d'un rang. Le rang 2 coûte {0} or, le rang 7 en coûte {1}.", CFG.evolve[2], CFG.evolve[7]),
    tr("Aucune limite par rang : montez autant de demeures que votre or et vos cartes le permettent."),
    tr("Un double clic prend toutes les demeures identiques : elles évoluent ensemble."),
    "",
    { h: tr('Pouvoirs divins') },
    tr("Dépensez la Faveur en sorts pour renverser un échange ou défendre."),
    tr("Foudre, Orage et Tempête de Zeus, Colère de Poséidon… chaque panthéon a les siens."),
    tpl("Raccourcis : {0}, {1}, {2} et {3}.", p1, p2, p3, p4),
    "",
    { h: tr('Contrôles') },
    tr("Clic gauche : poser, sélectionner, cibler. Clic droit ou Échap : annuler."),
    tr("Molette : zoom. Souris au bord ou flèches du clavier : défilement. Molette enfoncée et glissée : angle de vue. Clic molette : vue redressée."),
    tpl("Touche « {0} » : couper le son. Échap : pause.", kl((typeof Keybinds !== 'undefined') ? Keybinds.get('mute') : 'KeyM')),
  ];
}

// Overlay des deux galeries : iframe plein écran (viewer.html, la Galerie 3D, ou art.html, la Galerie d'art) par-dessus le canvas du jeu.
// Partagé par les deux rendus (2D/3D) — la page viewer est autonome. Au Retour : revient au Codex.
/* target: what to show first, as a link of viewer.html ('oly_hoplite@3', 'asg_thorfall') ; from: page of the Codex to come back to, '' for its first page, 'defis' for the trials of the gods ; page: 'art.html' for the art gallery. */
let _galleryFrom = '', _galleryPage = 'viewer.html';
function openBestiaireOverlay(target, from, page) {
  _galleryFrom = from || ''; _galleryPage = page || 'viewer.html';
  if (typeof document === 'undefined') return;
  let ov = document.getElementById('mf-bestiaire-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'mf-bestiaire-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0c1020;display:none;';
    const frame = document.createElement('iframe');
    frame.id = 'mf-bestiaire-frame';
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
    const back = document.createElement('div');   // the same two signs as on the pages of the menu
    back.id = 'mf-bestiaire-back';
    back.style.cssText = '--u:min(calc(100vw / 1600), calc(100vh / 900));position:absolute;top:max(8px, calc(var(--u) * 26));left:max(14px, calc(50vw - var(--u) * 752));z-index:1;';
    back.onclick = function (e) { const b = e.target.closest('[data-act]'); if (b) { closeBestiaireOverlay(); if (b.dataset.act === 'home') MFUI.mode = 'menu'; } };
    ov.appendChild(frame);
    ov.appendChild(back);
    document.body.appendChild(ov);
  }
  const frame = document.getElementById('mf-bestiaire-frame');
  // Rafraîchit les libellés à CHAQUE ouverture (la langue a pu changer à chaud entre deux ouvertures,
  // l'overlay étant créé une seule fois) → les deux boutons suivent la langue active.
  frame.title = _galleryPage === 'art.html' ? tr("Galerie d'art") : _galleryPage === 'sheets.html' ? tr('Fiches complètes') : tr('Galerie 3D');
  const back = document.getElementById('mf-bestiaire-back');
  if (back) back.innerHTML = MFMenu.nav();
  // (re)charge le viewer à chaque ouverture (état frais)
  frame.src = _galleryPage + '?t=' + Date.now() + (window.MF_V || '').replace('?', '&') + (target ? '#' + target : '');   // a new address each time: a change of target alone would not reload the page
  ov.style.display = 'block';
}
function bestiaireOpen() {
  if (typeof document === 'undefined') return false;
  const ov = document.getElementById('mf-bestiaire-overlay');
  return !!ov && ov.style.display !== 'none';
}
const openArtGallery = () => openBestiaireOverlay('', '', 'art.html'), artGalleryOpen = () => bestiaireOpen() && _galleryPage === 'art.html';
const openSheets = (from) => openBestiaireOverlay('', from, 'sheets.html'), sheetsOpen = () => bestiaireOpen() && _galleryPage === 'sheets.html';   // js3d/sheets-page.js
/* The art gallery plays its own music: that of the game is silent meanwhile (js3d/art-gallery.js). */
function galleryHush(on) { Sound.hush(on); }
function closeBestiaireOverlay() {
  galleryHush(false);
  if (typeof document === 'undefined') return;
  const ov = document.getElementById('mf-bestiaire-overlay');
  if (ov) {
    ov.style.display = 'none';
    const frame = document.getElementById('mf-bestiaire-frame');
    if (frame) frame.src = 'about:blank';   // libère le contexte WebGL du viewer
  }
  // de retour à la page du Codex d'où l'on vient, sinon à son accueil, quel que soit le rendu
  if (typeof MFUI !== 'undefined') { MFUI.mode = _galleryFrom === 'defis' ? 'defis' : _galleryFrom ? 'codextext' : 'codex'; if (MFUI.mode === 'codextext') MFUI.codexPage = _galleryFrom; }
}

/* --- Palette / direction artistique (docs/07) --- */
const SIDE_COL = {
  left:  { name: 'Olympe', cloak: '#2f6fd0', accent: '#88d6ff', metal: '#c2ccd8', skin: '#f0c089', banner: '#ffd54a' },
  right: { name: 'Asgard', cloak: '#b83b2e', accent: '#ff9d6e', metal: '#cdbfa6', skin: '#e8bd86', banner: '#9fe0ff' },
};
/* The colour of whoever holds this side of the road on the screen. With several roads (js/war.js), one colour per player whatever the road, that of the small map. */
function campColor(side) { return typeof War3D !== 'undefined' && War3D.on() ? War3D.tint(side) : SIDE_COL[side].accent; }
function burstColor(side) { return typeof War3D !== 'undefined' && War3D.on() ? War3D.tint(side) : SIDE_COL[side].cloak; }
const RANK_AURA = { mortel: null, mythique: '#d4ecff', legendaire: '#ffd24a' };

/* =====================================================================
 * Audio procédural (WebAudio) — SFX + musique par faction (docs/07).
 * Tout est synthétisé : aucun asset binaire à charger. Tolérant aux erreurs
 * (sur serveur ou navigateur sans WebAudio, tous les appels sont inertes).
 *
 * API SFX   : build · evolve · divine · divineCrit · win · lose · error ·
 *             spawn(side) · buildingDestroy() · sanctuaryDestroy()
 * API musique : musicFor(mode, faction) — appelé chaque frame, idempotent ;
 *               toggleMute() · isMuted() · setVolume(0..1) · getVolume() · resume()
 * ===================================================================== */
/* FAMILLES SONORES DE COMBAT par lignée (docs/07 §Audio — « Bruits de combat »). Purement COSMÉTIQUE :
 * lu par Sound (unitHit/unitShot/unitImpact/unitDeath), jamais par la sim. Clé = creatureId.
 *   hit   : impact de mêlée  — 'blade' (lame) · 'blunt' (massue/poing/contondant) · 'pierce' (lance/estoc/dard) · 'bite' (morsure/griffe)
 *   shot  : tir (au lâcher)   — 'bow' (arc/javelot) · 'spit' (crachat de venin) · 'rock' (rocher) · 'magic' (regard/sort)
 *   death : cri de mort       — 'human' (humanoïde) · 'beast' (bête) · 'monster' (monstre/géant) · 'flyer' (volant)
 * Lignée absente / champ omis → repli par type d'attaque, projKind et kind (cf. Sound.cmbFamily).
 * Une famille peut être une LISTE de candidates (['leopard', 'bite']) : la première dont la banque existe dans
 * SFX_BANKS est jouée, sinon la dernière (qui doit donc toujours être une banque présente) — une banque pas
 * encore livrée retombe ainsi sur l'ancien son, jamais sur un silence. Un nom de banque entier ('shot_cobra') vaut aussi : un
 * serpent mord avec le sifflement du cobra. `bite` et `beast` sont des prises de LOUP : chiens et loups seulement (retour d'un testeur, 2027-01-01). `rank` surcharge par rang
 * (mortel / mythique / mythologique, rangs 5-6 / legendaire) : un dieu à forme humaine ne mord pas comme la bête du rang Mortel. */
const COMBAT_SFX = {
  // Olympe
  oly_hoplite:  { hit: 'pierce', death: 'human' },
  oly_chasseur: { hit: 'blade',  shot: 'bow',   death: ['woman', 'human'] },
  oly_limier:   { hit: 'bite',   death: 'beast' },
  oly_serpent:  { hit: ['serpent', 'shot_cobra'], death: ['serpent', 'cobra'], rank: { mythologique: { death: 'monster' }, legendaire: { death: 'monster' } } },   // a snake, then the Hydra of Lerna
  oly_geant:    { hit: 'blunt',  shot: 'rock',  death: 'monster', rank: { mortel: { death: 'human' } } },   // Mortel : un homme
  oly_gorgone:  { hit: ['serpent', 'shot_cobra'], shot: 'magic', death: 'goddess', rank: { mortel: { hit: 'blade', shot: 'bow', death: ['woman', 'human'] } } },   // Mortel : une archère
  // Asgard
  asg_berserker: { hit: 'blade', death: 'human' },
  asg_loup:      { hit: 'bite',  death: 'beast' },
  asg_geant:     { hit: 'blunt', death: 'monster', rank: { mortel: { death: 'human' } } },   // Mortel : un homme
  asg_valkyrie:  { hit: 'pierce', shot: ['javelin', 'bow'], death: 'goddess', rank: { mortel: { death: ['woman', 'human'] } } },   // javelot
  asg_draugr:    { hit: 'blade', death: 'human', rank: { mythique: { hit: 'blunt' } } },   // pelle, puis poings nus (3-6), puis épée
  asg_serpent:   { hit: ['serpent', 'shot_cobra'], death: ['serpent', 'cobra'], rank: { mythologique: { death: 'monster' }, legendaire: { death: 'monster' } } },   // a viper, a lindworm, then Fáfnir and Jörmungandr
  // Khemet
  // Khemet — every sound must come from the faction's OWN AI-generated set (cf. assets/audio/NOTICE.md).
  //   All banks are delivered (2026-12-21). The candidate lists are kept as a safety net : if a bank is ever
  //   removed from SFX_BANKS the next candidate plays instead of silence. Cf. docs/07 §Audio « Khemet ».
  //   Only Anubis (rank 7, standing) gets a weapon + a god's death ; L'Impérissable hits with a weapon but dies as a man.
  //   khe_bia : L'Impérissable is a man, not a god, and fights with a spear at every rank (spear-sceptre at rank 7).
  khe_bia:       { hit: ['spear', 'pierce'], death: 'soldier' },
  khe_serpopard: { hit: ['leopard', 'bite'], death: ['leopard', 'beast'] },
  khe_chacal:    { hit: 'jackal', death: 'jackal',
                   rank: { legendaire: { hit: ['khopesh', 'jackal'], death: ['god', 'jackal'] } } },
  khe_scorpion:  { hit: 'scorpion', death: ['scorpion', 'monster'] },   // Isis-Hededyt (rank 7) keeps the scorpion body, so its sounds too
  khe_serpent:   { hit: ['serpent', 'shot_cobra'],   shot: 'cobra', death: ['cobra', 'monster'] },   // ranged only : `hit` is never triggered
  khe_sobek:     { hit: 'croc',   death: 'croc' },   // Sobek, fils de Neith, is a crocodile at every rank (rule 15)
  khe_aigle:     { hit: 'pierce',   shot: 'falcon', death: ['falcon', 'flyer'],     // ranged only : `hit` is never triggered
                   rank: { legendaire: { shot: ['sunbolt', 'falcon'], death: ['falcon', 'flyer'] } } },   // Rê-Horakhty in falcon form
  // Svarga
  sva_naga:      { hit: 'blade', shot: 'spit',  death: ['serpent', 'cobra'], rank: { mortel: { shot: 'bow', death: 'human' }, legendaire: { shot: ['breath', 'magic'] } } },   // archer, puis venin, puis souffle
  sva_garuda:    { hit: 'pierce',  shot: ['plume', 'falcon', 'bow'], death: 'flyer' },   // volée de plumes
  sva_rakshasa:  { hit: 'blade', death: 'monster', rank: { mortel: { death: 'human' }, mythique: { hit: ['claw', 'leopard'] }, mythologique: { hit: 'pierce' } } },   // sabre, griffes, pique, épée
  sva_vanara:    { hit: 'blunt', death: ['monkey', 'human'], rank: { mortel: { death: 'human' }, legendaire: { death: ['god', 'human'] } } },   // Hanuman s'envole, il ne meurt pas
  sva_elephant:  { hit: ['elephant', 'blunt'], death: ['elephant', 'monster'] },
  sva_gandharva: { hit: 'blade', shot: 'bow',   death: 'human', rank: { legendaire: { shot: ['note', 'magic'] } } },   // arc, puis vina au rang 7
};
/* What strikes from afar without a shot: the eye of the Cyclops (spawnBeam, js/sim.js) and the skill 'bolt' of three lineages (js/skills.js). Lineage → bank. */
const STRIKE_SFX = { oly_geant: 'beam_eye', khe_bia: 'sky_star', khe_aigle: 'sky_sun', sva_elephant: 'sky_storm' };
/* Tir des TOURS par faction (même format que COMBAT_SFX, clé = faction). Faction absente → famille 'bow'. */
const TOWER_SFX = {
  olympe: { shot: 'rock' },     // rocher de Talos
  asgard: { shot: 'horn' },     // Gjallarhorn : appel de cor
  svarga: { shot: 'bolt' },     // vajra : claquement joué à la FRAPPE (fin de charge), pas au début
  khemet: { shot: 'sphinx' },   // Sphinx : jet de feu solaire, pas une flèche
};
/* Bascules de pouvoir (mode:'toggle') et de visée : behavior → banque à l'allumage / à l'extinction.
 * Banque absente de SFX_BANKS → « boum » générique Sound.divine() (cf. Sound.divineToggle). */
const TOGGLE_SFX = {
  osiris_ward: { on: 'osiris_ward', off: 'osiris_off' },
  ra_burn:     { on: 'ra_on',       off: 'ra_off' },
  ra_perch:    { on: 'ra_on',       off: 'ra_off' },
  ra_aim:      { on: 'ra_aim',      off: 'ra_aim' },   // visée manuelle / automatique du rayon de Rê
};

/* Divine powers that live in world.powers (docs/19): what is heard at each step. Read each frame by Sound.powers, for both sides ;
 * the simulation never calls it. start = the power appears ; phase = it enters this phase (a list = together) ; loop = held during
 * this phase ; bySky = one bank per faction of the caster, `<bank>_<faction>` ; hush = the music steps back for this long (s) ; log = for each event: once = only the first one of the power, last = the bank of the final beat, row = one bank after the other (place of the step, e.i), over = heard on top, by = on top too, one bank per figure (e.m) ; for a step, only when it strikes somebody (e.id).
 * A dance led by the challenge of Shiva (held) has neither loop nor hush: one must hear the drum.
 * A bank missing from SFX_BANKS stays silent. */
const POWER_SFX = {
  thorfall:  { start: 'mj_vol', phase: { stuck: 'thor', rise: 'mj_retour' }, loop: { stuck: 'mj_plante' } },
  thorchain: { start: 'mj_vol', phase: { stuck: 'thor', rise: 'mj_retour' }, loop: { stuck: 'mj_plante' } },
  mjolnir:  { start: 'mj_vol', phase: { stuck: 'thor', back: 'mj_retour' }, loop: { stuck: 'mj_plante' }, log: { hit: { bank: 'mj_coup' } } },
  elus:     { start: 'el_portes', phase: { charge: 'el_charge' }, log: { soul: { bank: 'el_ame', once: true } } },
  gleipnir: { start: 'gl_lien', phase: { pulled: 'gl_serre' }, log: { echo: { bank: 'gl_echo' } } },
  vajra:    { start: 'vj_vritra', phase: { burst: ['vajra', 'vj_eaux'] }, log: { hit: { bank: 'vj_coup' } } },
  // His dance is its own music: a drone, the strokes of a mridangam and the bells of his ankles on every footfall, cymbals and a sound of its own on every figure.
  tandava:  { start: 'ta_feu', hush: 8, loop: { dance: 'ta_tanpura' }, log: { tick: { bank: 'ta_tambour' }, step: { row: ['ta_dhom', 'ta_ki', 'ta_ta', 'ta_ki', 'ta_dhom', 'ta_ta', 'ta_ki', 'ta_ta'], over: ['ta_grelots'],
      by: { talon: 'hit_blunt', lame: 'hit_blade', pousse: 'ta_pousse', flamme: 'ta_flamme', trident: 'hit_pierce', souffle: 'ta_pousse' } },
    beat: { bank: 'ta_tambour', last: 'ta_final', over: ['ta_talam', 'ta_dhom'], by: { lame: 'ta_lame', souffle: 'ta_souffle', talon: 'ta_talon', final: 'ta_pilier' } } } },
  agni:     { start: 'ag_allume', loop: { burn: 'ag_feu' }, log: { feed: { bank: 'ag_offrande' } } },
  pesee:    { start: 'pe_balance', phase: { rise: 'pe_ammit' }, log: { hit: { bank: 'pe_coeur' }, devour: { bank: 'pe_machoire' } } },
  pesee_each: { start: 'pe_balance', phase: { rise: 'pe_ammit' }, log: { devour: { bank: 'pe_machoire' } } },
  pesee_line: { start: 'pe_balance', phase: { rise: 'pe_ammit' }, log: { devour: { bank: 'pe_machoire' } } },
  crue:     { loop: { rise: 'cr_monte' }, phase: { ebb: 'cr_retrait' } },
  // The five powers of 2026-12-24: borrowed banks, until they get sounds of their own (docs/07).
  discorde: { start: 'mj_vol', log: { grab: { bank: 'gl_echo' } } },
  sekhmet:  { start: 'ag_allume', phase: { wrath: 'pe_ammit' }, log: { drink: { bank: 'ag_offrande' }, bite: { bank: 'pe_machoire' } } },
  vishnou:  { log: { step: { bank: 'mur' }, arrive: { bank: 'el_ame', once: true } } },
  durga:    { start: 'egide' },
  brahma:   { start: 'el_ame', log: { refuse: { bank: 'gl_echo' } } },
  brahma_field: { start: 'el_ame', log: { refuse: { bank: 'gl_echo' } } },
  brahma_rod: { start: 'el_ame', log: { refuse: { bank: 'gl_echo' }, back: { bank: 'vj_coup' } } },
  ra_zenith: { start: 'ra_on', phase: { back: 'ra_off' } },   // its beam is held by Sound.raBeam, like that of the two ranks below
  harmonie: { bySky: true, hush: 2.6, start: 'har_tinte', phase: { run: 'har_sphere' } },   // harmony of the spheres (docs/01): the fragment trembles, then its sphere
};
/* Other powers and creature abilities with their own bank, played by the simulation when the effect lands (Sound.power). */
const ABILITY_SFX = { tsunami: 'tsunami', shore: 'ts_arrivee', cri: 'cri_gorgones', petrify: 'petrify', aegis: 'egide', wall: 'mur' };
/* Quests (docs/20): who arrives (id of the quest), then its steps. Generated banks only, and no synthesised fallback: silence is better. */
const QUEST_SFX = { mystere: ['har_tinte_olympe', 0.7], pas: ['me_pas', 0.9], grotte: ['me_grotte', 0.34], viperes: ['me_viperes', 0.36], haleine: ['me_souffle', 0.95], torche: ['me_torche', 0.6], coeur: ['pe_coeur', 0.75], ecailles: ['vj_vritra', 0.4], gorgones: ['cri_gorgones', 0.85], taille: ['hit_pierce', 0.9], bebe: ['cri_bebe', 0.5], chevre: ['cri_chevre', 0.5], doum: ['ch_doum', 0.95], tac: ['ch_tac', 0.8], pof: ['ch_pof', 0.9], etoile: ['har_tinte_olympe', 0.4], gong: ['mj_coup', 0.5], fused: ['evolve_divin', 0.6], verites: ['codex_reveal', 0.45], brasserie: ['codex_reveal', 0.45], porteur: ['codex_reveal', 0.45], feux: ['codex_reveal', 0.45], voeux: ['codex_reveal', 0.45], bali: ['codex_reveal', 0.45], buffle: ['codex_reveal', 0.45], tambour: ['codex_reveal', 0.45], colline: ['codex_reveal', 0.45], temple: ['codex_reveal', 0.45], brasier: ['ag_allume', 0.8], ecriture: ['codex_reveal', 0.45], jugement: ['mj_vol', 0.6], egide: ['egide', 0.6], rame: ['evolve_surnaturel', 0.45], open: ['codex_reveal', 0.45], give: ['spawn', 0.5], plant: ['imp_rock', 0.55], won: ['win', 0.8], water: ['vj_eaux', 0.4], stone: ['petrify', 0.6], uppsala: ['codex_reveal', 0.45], souffle: ['mj_vol', 0.16], maillet: ['ma_coup', 1], elan: ['ma_vent', 0.34], arrache: ['ma_arrache', 0.6], tombe: ['ma_tombe', 0.6], plonge: ['ma_vent', 0.5], tue_h: ['death_human', 0.5], tue_f: ['death_woman', 0.5], tue_b: ['death_beast', 0.5], tue_m: ['death_monster', 0.5], faucon: ['shot_falcon', 0.7], fer2: ['hit_pierce', 0.35], taille2: ['hit_pierce', 0.30], pinceau: ['ma_vent', 0.10], pion: ['ch_tac', 0.45], sabot: ['me_pas', 0.32], chute: ['ch_pof', 0.9], fer: ['hit_pierce', 0.4], croise: ['mj_vol', 0.10], anneau: ['har_tinte_olympe', 0.30], mord: ['hit_bite', 0.7], gleipnir: ['codex_reveal', 0.45], patte: ['imp_rock', 0.2], creak: ['pe_balance', 0.6], ruban: ['gl_serre', 0.35], grogne: ['pe_ammit', 0.35], croc: ['pe_machoire', 0.35], casse: ['gl_serre', 0.8], tient: ['gl_lien', 0.6] };

/* Rank evolution (docs/07 §Audio): the bank follows the tier of the rank just reached (docs/03: 1-2, 3-4, 5-6, 7). */
function evolveBank(rank) { const n = rankNum(rank || 1); return n >= 7 ? 'evolve_divin' : n >= 3 ? 'evolve_surnaturel' : 'evolve_mortel'; }

const Sound = (function () {
  const SEMI = i => Math.pow(2, i / 12);          // ratio de fréquence pour i demi-tons
  const SFX_VOL = 0.9, MUSIC_VOL = 0.5;
  const COMBAT_VOL = 0.55, COMBAT_DUCK = 0.35;   // bus combat (relatif à SFX_VOL) + niveau pendant un pouvoir divin — à équilibrer

  let ac = null, master = null, sfxBus = null, musBus = null, musHush = null, cmbBus = null, noiseBuf = null;
  let muted = false, lastSpawn = 0, lastThunder = 0, vol = 1;   // vol = volume maître (0..1), persisté
  let raLoop = null;   // handle de la boucle SOUTENUE du rayon de Rê (flux continu) — un seul à la fois
  /* Échantillons audio enregistrés (SFX trop crédibles pour être synthétisés).
     Décodés en AudioBuffer au démarrage, joués via sfxBus. Voir assets/audio/NOTICE.md. */
  const SAMPLES = { thunder: 'assets/audio/sfx/thunder.wav' };
  /* Banques de bruitages enregistrés (CC0, cf. NOTICE.md) : groupe → nb de variantes. Fichiers
     assets/audio/sfx/<groupe>_<i>.ogg (ou <groupe>.ogg si 1 seule variante). Une variante est tirée
     au hasard (Math.random, jamais world.rng) à chaque déclenchement, sans répéter la précédente. */
  const SFX_BANKS = {
    hit_blade: 4, hit_blunt: 4, hit_pierce: 3, hit_bite: 3,             // impacts de mêlée par arme
    shot_bow: 3, shot_spit: 3, shot_rock: 3, shot_magic: 3,             // tirs (au lâcher)
    shot_horn: 3, shot_bolt: 3,                                         // tours : Gjallarhorn, éclair du Vajra
    imp_arrow: 3, imp_rock: 3, imp_spit: 3,                             // impacts de projectile
    imp_gaze: 3, shot_javelin: 3, imp_javelin: 3, shot_plume: 3, imp_plume: 3, shot_breath: 3, imp_breath: 3, shot_note: 3, imp_note: 3,   // un son par tir (2026-12-30)
    shot_trait: 3, imp_trait: 3, imp_horn: 3, beam_eye: 3, sky_star: 3, sky_sun: 3, sky_storm: 3,
    death_human: 3, death_beast: 3, death_monster: 3, death_flyer: 3,   // morts d'unité
    hit_serpent: 3, hit_claw: 3, hit_elephant: 3, death_serpent: 3, death_elephant: 3, death_monkey: 3, death_woman: 3,   // à chaque bête sa voix (2027-01-01)
    ui_select: 1, ui_error: 1, ui_build: 2, ui_upgrade: 1, spawn: 3,
    evolve_mortel: 1, evolve_surnaturel: 1, evolve_divin: 1,            // évolution de rang, par palier atteint : cf. evolveBank
    glas_1: 1, glas_2: 1, glas_3: 1, glas_4: 1,                         // les quatre coups du Glas des dieux : cf. Sound.knell
    codex_reveal: 1,                                                    // « Codex » apparaît au menu : cf. Sound.appear
    bld_destroy: 3, sanct_destroy: 3, win: 1, lose: 1,
    // Pouvoirs divins et capacités (2026-12-24, prises choisies par le concepteur) : cf. POWER_SFX et ABILITY_SFX
    me_pas: 3, me_grotte: 3, me_viperes: 3, me_souffle: 3, me_torche: 3,   // the den of Medusa (js3d/athena3d.js)
    ma_coup: 4, ma_arrache: 3, ma_tombe: 3, ma_vent: 3,   // the mallet on horseback (js3d/rider3d.js, stakes3d.js)
    cri_bebe: 3, cri_chevre: 3, ch_doum: 1, ch_tac: 1, ch_pof: 1,   // the song of Amalthea (js3d/athena3d.js)
    mj_vol: 1, mj_coup: 1, thor: 1, mj_plante: 1, mj_retour: 1, el_portes: 1, el_ame: 1, el_charge: 1, gl_lien: 1, gl_echo: 1, gl_serre: 1,
    vj_vritra: 1, vj_coup: 1, vajra: 1, vj_eaux: 1, ta_feu: 1, ta_tambour: 1, ta_final: 1, ta_pilier: 3, ta_grelots: 3, ta_ta: 2, ta_ki: 2, ta_dhom: 2, ta_talam: 2, ta_lame: 3, ta_souffle: 3, ta_talon: 3, ta_flamme: 3, ta_pousse: 3, ta_tanpura: 1, ag_allume: 1, ag_feu: 1, ag_offrande: 1,
    pe_balance: 1, pe_coeur: 1, pe_ammit: 1, pe_machoire: 1, cr_monte: 1, cr_retrait: 1,
    tsunami: 1, ts_arrivee: 1, cri_gorgones: 1, petrify: 1, egide: 1, mur: 1,
    har_tinte_olympe: 1, har_tinte_khemet: 1, har_tinte_asgard: 1, har_tinte_svarga: 1,
    har_sphere_olympe: 1, har_sphere_khemet: 1, har_sphere_asgard: 1, har_sphere_svarga: 1,
    // Khemet, générés par IA (fal / ElevenLabs SFX v3, cf. NOTICE.md) : banques propres à une lignée + pouvoirs
    hit_jackal: 2, hit_croc: 2, hit_scorpion: 2, shot_cobra: 2, shot_falcon: 2, shot_sphinx: 2,
    death_jackal: 2, death_croc: 2, death_soldier: 2,
    osiris_ward: 2, ra_charge: 1, ra_beam: 1,
    // Khemet, second lot (2026-12-21) : plus aucune banque CC0 ne joue pour la faction (docs/07 §Audio « Khemet »).
    hit_spear: 2, hit_khopesh: 2, hit_leopard: 2, shot_sunbolt: 2, imp_venom: 2, imp_sunbolt: 2,
    death_leopard: 2, death_scorpion: 2, death_cobra: 2, death_falcon: 2, death_god: 2, death_goddess: 2,
    spawn_khemet: 2, build_khemet: 2, bld_destroy_khemet: 2, sanct_destroy_khemet: 2,
    ra_on: 2, ra_off: 2, ra_aim: 2, ra_beam_end: 1, osiris_off: 2,
  };
  /* Rayon de Rê : points de boucle (s) de ra_beam.ogg. Le fichier est PÉRIODIQUE de part et d'autre des deux
     points (marge de 0,15 s recopiée avant et après le corps de 3,4 s) → couture sans clic. Liés au fichier. */
  const RA_BEAM_LOOP = { start: 0.15, end: 3.55 };
  /* Boucles des pouvoirs divins : le fichier se joue depuis son début, puis tourne entre ces deux points (fondu enchaîné fait hors ligne). */
  const POWER_LOOPS = { ta_tanpura: { start: 0.15, end: 6.15 }, mj_plante: { start: 0.3, end: 2.5 }, ag_feu: { start: 0.4, end: 5.9 }, cr_monte: { start: 0.4, end: 4.5 }, me_grotte: { start: 0.15, end: 12.15 }, me_viperes: { start: 0.15, end: 4.15 } };
  const drones = new Map();   // step of a quest → its loop (Sound.drone)
  const POWER_VOL = {   // gain par banque — à équilibrer
    mj_vol: 0.6, mj_coup: 0.45, thor: 0.9, mj_plante: 0.28, mj_retour: 0.65, el_portes: 0.7, el_ame: 0.5, el_charge: 0.75,
    gl_lien: 0.75, gl_echo: 0.6, gl_serre: 0.85, vj_vritra: 0.65, vj_coup: 0.4, vajra: 0.9, vj_eaux: 0.6,
    ta_feu: 0.5, ta_tambour: 0.7, ta_final: 0.9, ta_pilier: 1, ta_grelots: 0.3, ta_ta: 0.5, ta_ki: 0.4, ta_dhom: 0.65, ta_talam: 0.4, ta_lame: 0.8, ta_souffle: 0.8, ta_talon: 0.95, ta_flamme: 0.4, ta_pousse: 0.4, hit_blade: 0.3, hit_blunt: 0.35, hit_pierce: 0.3, ta_tanpura: 0.3, ag_allume: 0.75, ag_feu: 0.3, ag_offrande: 0.5,
    pe_balance: 0.7, pe_coeur: 0.7, pe_ammit: 0.6, pe_machoire: 0.9, cr_monte: 0.45, cr_retrait: 0.65,
    tsunami: 0.9, ts_arrivee: 0.9, cri_gorgones: 0.5, petrify: 0.7, egide: 0.5, mur: 0.65,
    har_tinte_olympe: 0.6, har_tinte_khemet: 0.6, har_tinte_asgard: 0.6, har_tinte_svarga: 0.6,
    har_sphere_olympe: 0.95, har_sphere_khemet: 0.95, har_sphere_asgard: 0.95, har_sphere_svarga: 0.95,   // mastered louder too: a shock wave
  };
  // Écart minimal (s) entre deux départs d'une même banque : un cœur ou une corde ne se double pas quand deux ennemis frappent ensemble. À équilibrer.
  const POWER_GAP = { pe_coeur: 0.7, gl_echo: 0.4, vj_coup: 0.25, other: 0.12 };
  const powerGap = (bank) => POWER_GAP[bank] || POWER_GAP.other;
  for (const g in SFX_BANKS) {
    const n = SFX_BANKS[g];
    if (n === 1) SAMPLES[g] = 'assets/audio/sfx/' + g + '.ogg';
    else for (let i = 1; i <= n; i++) SAMPLES[g + '_' + i] = 'assets/audio/sfx/' + g + '_' + i + '.ogg';
  }
  const sampleBuf = {};
  const lastVariant = {};
  // Tire le nom d'une variante d'une banque (évite de rejouer la même deux fois de suite).
  function variant(g) {
    const n = SFX_BANKS[g] || 0; if (n <= 1) return g;
    let i = 1 + Math.floor(Math.random() * n);
    if (i === lastVariant[g]) i = 1 + (i % n);
    lastVariant[g] = i; return g + '_' + i;
  }
  try { muted = localStorage.getItem('mythfight_muted') === '1'; } catch (e) {}
  try { const v = parseFloat(localStorage.getItem('mythfight_volume')); if (!isNaN(v)) vol = Math.max(0, Math.min(1, v)); } catch (e) {}

  let noAudio = false;                                   // headless/tests : pas d'AudioContext → on ne réessaie plus
  function ensure() {
    if (ac) return ac;
    if (noAudio) return null;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = muted ? 0 : SFX_VOL; sfxBus.connect(master);
      musBus = ac.createGain(); musBus.gain.value = 0;
      musHush = ac.createGain(); musBus.connect(musHush); musHush.connect(master);   // apart from musBus: mute and pause keep their own fade
      // Bus COMBAT (sous-bus de sfxBus → mute/volume maître respectés) : nettement sous la musique et
      // les pouvoirs divins ; atténué temporairement (ducking) quand un pouvoir divin frappe.
      cmbBus = ac.createGain(); cmbBus.gain.value = COMBAT_VOL; cmbBus.connect(sfxBus);
      for (const k in SAMPLES) loadSample(k);            // décodage anticipé (prêt avant le 1er sort)
    } catch (e) { ac = null; noAudio = true; }
    return ac;
  }
  function loadSample(name) {
    if (!ac || sampleBuf[name] || typeof fetch !== 'function') return;
    fetch(SAMPLES[name]).then(function (r) { return r.arrayBuffer(); })
      .then(function (b) { return ac.decodeAudioData(b); })
      .then(function (buf) { sampleBuf[name] = buf; })
      .catch(function () {});                            // échec → repli synthétique au moment de jouer
  }
  /* Joue un échantillon décodé : variation de hauteur (rate), volume, pan, et
     fenêtre (offset/dur) + fondu de sortie optionnels. Renvoie false si non prêt. */
  function playSample(name, opt) {
    opt = opt || {}; const buf = sampleBuf[name]; if (!ac || !buf) return false;
    const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = opt.rate || 1;
    const g = ac.createGain(); g.gain.value = opt.vol == null ? 1 : opt.vol;
    s.connect(g);
    let out = g; const pn = panNode(opt.pan); if (pn) { g.connect(pn); out = pn; }
    out.connect(opt.bus || sfxBus);
    const t = now() + (opt.delay || 0);
    if (opt.fade && opt.dur) { g.gain.setValueAtTime(g.gain.value, t + opt.dur - opt.fade); g.gain.linearRampToValueAtTime(0.0001, t + opt.dur); }
    if (opt.rise) { const v = g.gain.value, c = new Float32Array(48); for (let i = 0; i < 48; i++) c[i] = Math.max(0.0001, v * Math.pow(i / 47, 1.8)); g.gain.setValueCurveAtTime(c, t, opt.rise); }   // rise: seconds it takes to swell from silence, evenly to the ear
    s.start(t, opt.offset || 0, opt.dur);                // dur indéfini = jusqu'à la fin
    if (opt.keep) opt.keep(() => { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0.0001, n + 0.125); s.stop(n + 0.15); });   // keep: receives what hushes this sound
    return t + (opt.dur || buf.duration) / (opt.rate || 1);   // instant de fin (vérité : true)
  }
  // Joue une variante d'une banque avec légère variation hauteur/volume (cosmétique, Math.random).
  function playBank(g, opt) {
    opt = opt || {};
    const r = opt.rate || 1, v = opt.vol == null ? 1 : opt.vol;
    return playSample(variant(g), { rate: r * (0.93 + Math.random() * 0.14), vol: v * (0.82 + Math.random() * 0.18),
      pan: opt.pan, bus: opt.bus, delay: opt.delay, dur: opt.dur, fade: opt.fade, keep: opt.keep });
  }
  function now() { return ac ? ac.currentTime : 0; }
  function noise() {
    if (noiseBuf) return noiseBuf;
    const n = (ac.sampleRate * 1.2) | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = b; return b;
  }
  function panNode(pan) {
    if (pan == null || !ac.createStereoPanner) return null;
    const p = ac.createStereoPanner(); p.pan.value = pan; return p;
  }
  /* Voix oscillateur enveloppée (attaque exp. + déclin exp.), avec balayage
     de fréquence optionnel (f→f2) et panoramique. */
  function tone(t, opt) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(opt.f, t);
    if (opt.f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, opt.f2), t + opt.dur);
    const peak = opt.vol == null ? 0.2 : opt.vol, atk = opt.atk == null ? 0.005 : opt.atk;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opt.dur);
    o.connect(g);
    let out = g; const pn = panNode(opt.pan); if (pn) { g.connect(pn); out = pn; }
    out.connect(opt.bus || sfxBus);
    o.start(t); o.stop(t + opt.dur + 0.02);
  }
  /* Bruit filtré (impacts, effondrements, percussions). */
  function hit(t, opt) {
    const s = ac.createBufferSource(); s.buffer = noise();
    const f = ac.createBiquadFilter(); f.type = opt.ftype || 'lowpass';
    f.frequency.setValueAtTime(opt.f || 1200, t);
    if (opt.f2) f.frequency.exponentialRampToValueAtTime(Math.max(40, opt.f2), t + opt.dur);
    if (opt.q) f.Q.value = opt.q;
    const g = ac.createGain();
    g.gain.setValueAtTime(opt.vol == null ? 0.2 : opt.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opt.dur);
    s.connect(f); f.connect(g);
    let out = g; const pn = panNode(opt.pan); if (pn) { g.connect(pn); out = pn; }
    out.connect(opt.bus || sfxBus);
    s.start(t); s.stop(t + opt.dur + 0.02);
  }

  /* --- Combat : familles, limitation de voix, spatialisation, ducking --------------------------
     Des dizaines d'unités se battent en même temps : chaque déclenchement passe par combat(), qui
     (1) impose un écart minimal par banque (CMB_GAP), (2) plafonne les voix simultanées par catégorie
     (CMB_LIMIT) et au total (CMB_TOTAL), (3) panoramique + atténue selon la distance au centre de la
     vue (listen), (4) route sur cmbBus (sous la musique/les pouvoirs). Variation hauteur/volume et
     choix de variante : Math.random (cosmétique, jamais world.rng). Valeurs « à équilibrer ». */
  const CMB_LIMIT = { hit: 6, shot: 4, imp: 4, death: 4 }, CMB_TOTAL = 12, CMB_GAP = 0.035;
  const CMB_VOL = {   // gain de base par banque (compense l'énergie des fichiers + hiérarchie du mix)
    hit_blade: 0.45, hit_blunt: 0.5, hit_pierce: 0.7, hit_bite: 0.6,
    shot_bow: 0.3, shot_spit: 0.45, shot_rock: 0.55, shot_magic: 0.35, shot_horn: 0.35, shot_bolt: 0.5,
    imp_arrow: 0.32, imp_rock: 0.65, imp_spit: 0.4,
    imp_gaze: 0.4, shot_javelin: 0.32, imp_javelin: 0.45, shot_plume: 0.3, imp_plume: 0.35, shot_breath: 0.42, imp_breath: 0.4, shot_note: 0.35, imp_note: 0.35,
    shot_trait: 0.6, imp_trait: 0.65, imp_horn: 0.4, beam_eye: 0.6, sky_star: 0.45, sky_sun: 0.42, sky_storm: 0.45,
    death_human: 0.5, death_beast: 0.5, death_monster: 0.6, death_flyer: 0.5,
    hit_serpent: 0.5, hit_claw: 0.5, hit_elephant: 0.6, death_serpent: 0.5, death_elephant: 0.55, death_monkey: 0.4, death_woman: 0.45,
    hit_jackal: 0.5, hit_croc: 0.6, hit_scorpion: 0.6, shot_cobra: 0.45,   // banques par lignée (Khemet) — à équilibrer
    death_jackal: 0.5, death_croc: 0.6, death_soldier: 0.5,
    shot_falcon: 0.3, shot_sphinx: 0.5,
    hit_spear: 0.55, hit_khopesh: 0.5, hit_leopard: 0.5, shot_sunbolt: 0.4, imp_venom: 0.4, imp_sunbolt: 0.35,
    death_leopard: 0.5, death_scorpion: 0.55, death_cobra: 0.5, death_falcon: 0.4, death_god: 0.6, death_goddess: 0.55,
  };
  const CMB_SLOW = { shot_horn: 0.5 };   // écart minimal propre à une banque longue : quelques cors ne doivent pas prendre toutes les voix de tir
  // Famille de tir → banque d'impact du projectile (liste de candidates : même règle que COMBAT_SFX).
  const SHOT_IMPACT = { bow: 'imp_arrow', rock: 'imp_rock', spit: 'imp_spit', magic: 'imp_gaze', horn: 'imp_horn', bolt: null, javelin: 'imp_javelin', plume: 'imp_plume', breath: 'imp_breath', note: 'imp_note', trait: 'imp_trait',
    cobra: ['imp_venom', 'imp_spit'], falcon: ['imp_sunbolt', 'imp_arrow'], sunbolt: ['imp_sunbolt', 'imp_arrow'], sphinx: ['imp_sunbolt', 'imp_arrow'] };
  // Première candidate dont la banque (prefix + nom) existe ; à défaut la dernière (ancien son, jamais un silence).
  function firstBank(prefix, v) {
    if (!Array.isArray(v)) return v;
    for (const f of v) if (SFX_BANKS[prefix + f] || SFX_BANKS[f]) return f;
    return v[v.length - 1];
  }
  const named = (prefix, f) => (SFX_BANKS[f] ? f : prefix + f);   // a family, or the name of a whole bank
  // Faction d'une entité de sim (Sanctuaire : champ direct ; bâtiment/tour : BUILDING_DEFS ; créature : CREATURES).
  function factionOf(e) {
    if (!e) return null;
    if (e.faction) return e.faction;
    const d = (e.defId && typeof BUILDING_DEFS !== 'undefined' && BUILDING_DEFS[e.defId])
      || (e.creatureId && typeof CREATURES !== 'undefined' && CREATURES[e.creatureId]);
    return (d && d.faction) || null;
  }
  // Banque propre à une faction (<base>_<faction>) si elle existe, sinon la banque commune.
  function facBank(base, faction) { return faction && SFX_BANKS[base + '_' + faction] ? base + '_' + faction : base; }
  let curFaction = null;   // faction du joueur (posée par musicFor, chaque frame) → son de construction propre
  const voices = { hit: [], shot: [], imp: [], death: [] }, lastBankT = {};
  let listenX = (typeof MAP_W !== 'undefined' ? MAP_W : 920) / 2, listenHalf = listenX;
  let duckUntil = 0;
  function spatial(x) {
    if (x == null || !isFinite(x)) return { pan: 0, gain: 1 };
    const d = x - listenX, h = Math.max(40, listenHalf), over = Math.abs(d) - h;
    return { pan: Math.max(-1, Math.min(1, d / h)) * 0.6, gain: over <= 0 ? 1 : Math.max(0.1, 1 - over / h) };
  }
  // Famille sonore d'une unité (table COMBAT_SFX, repli par attaque/projKind/kind).
  function cmbFamily(u) {
    const e = (u && u.type === 'tower' ? (typeof TOWER_SFX !== 'undefined' && TOWER_SFX[factionOf(u)])
      : (u && u.creatureId && typeof COMBAT_SFX !== 'undefined' && COMBAT_SFX[u.creatureId])) || {};
    const r = (e.rank && u.rank && rankContent(e.rank, u.rankNum || u.rank)) || {};   // surcharge de rang (dieu à forme humaine ≠ bête)
    const atk = u && u.attack, beast = u && u.kind === 'bete';
    return {
      hit: firstBank('hit_', r.hit || e.hit) || (atk === 'contondant' || atk === 'siege' ? 'blunt' : atk === 'perce' ? 'pierce' : beast ? 'bite' : 'blade'),
      shot: firstBank('shot_', r.shot || e.shot) || (u && u.projKind === 'rock' ? 'rock' : atk === 'magie' ? 'magic' : 'bow'),
      death: firstBank('death_', r.death || e.death) || (beast ? 'beast' : 'human'),
    };
  }
  // Rang → un légendaire sonne plus grave et un peu plus fort.
  function rankRate(u) { return !u ? 1 : u.rank === 'legendaire' ? 0.86 : u.rank === 'mythique' ? 0.94 : 1; }
  function rankVol(u)  { return u && u.rank === 'legendaire' ? 1.2 : 1; }
  function combat(cat, bank, x, u, extra) {
    if (!ensure() || ac.state !== 'running' || muted || !bank) return false;
    const t = now();
    if (lastBankT[bank] != null && t - lastBankT[bank] < (CMB_SLOW[bank] || CMB_GAP)) return false;
    let total = 0;
    for (const k in voices) { const l = voices[k]; let n = 0; for (const e of l) if (e > t) l[n++] = e; l.length = n; total += n; }
    if (voices[cat].length >= CMB_LIMIT[cat] || total >= CMB_TOTAL) return false;
    const sp = spatial(x), g = (CMB_VOL[bank] || 0.4) * rankVol(u) * sp.gain;
    if (g < 0.02) return false;
    let end = playBank(bank, { vol: g, pan: sp.pan, bus: cmbBus, rate: rankRate(u) }); const rec = !!end;
    if (!end) {                                     // échantillon pas encore décodé → clic synthétique discret
      hit(t, { f: 1600, f2: 300, q: 0.8, vol: 0.05 * g, dur: 0.07, pan: sp.pan, bus: cmbBus });
      end = t + 0.07;
    }
    if (extra) extra(t, g, sp.pan, rec);
    lastBankT[bank] = t; voices[cat].push(end);
    return true;
  }
  // Ducking : le combat s'efface sous un pouvoir divin / l'effondrement du Sanctuaire.
  function duckCombat(dur) {
    if (!cmbBus) return; const t = now(); duckUntil = Math.max(duckUntil, t + dur);
    cmbBus.gain.cancelScheduledValues(t);
    cmbBus.gain.setTargetAtTime(COMBAT_DUCK, t, 0.03);
    cmbBus.gain.setTargetAtTime(COMBAT_VOL, duckUntil, 0.35);
  }

  /* The music steps back under a great moment, then comes back slowly. À équilibrer. */
  const HUSH = { level: 0.45, down: 0.12, back: 0.8 };
  function hushMusic(dur) {
    if (!musHush) return; const t = now(), g = musHush.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(HUSH.level, t, HUSH.down); g.setTargetAtTime(1, t + dur, HUSH.back);
  }

  /* --- Pouvoirs divins et capacités (POWER_SFX, ABILITY_SFX) --- un pouvoir s'entend toujours, même hors de la vue. */
  let pwWorld = null; const pwSeen = new Map(), pwLoops = new Map(), pwLast = {};   // power id → { phase, n, done } ; "id:phase" → loop
  function powerPlace(x) { const sp = spatial(x); return { pan: sp.pan, gain: Math.max(0.35, sp.gain) }; }
  function playPower(bank, x, delay, strong, swell) {
    if (!SFX_BANKS[bank]) return false;
    const t = now(); if (pwLast[bank] != null && t - pwLast[bank] < powerGap(bank)) return false;
    const sp = powerPlace(x), end = playBank(bank, { vol: (POWER_VOL[bank] || 0.6) * sp.gain * (swell || 1), pan: sp.pan, delay: delay });
    if (end) { pwLast[bank] = t; if (strong) duckCombat(0.8); }
    return end;
  }
  function startPowerLoop(bank, x) {
    const buf = sampleBuf[bank], L = POWER_LOOPS[bank]; if (!buf || !L) return null;   // not decoded yet: tried again next frame
    const t = now(), sp = powerPlace(x), s = ac.createBufferSource(), g = ac.createGain(), pn = panNode(sp.pan);
    s.buffer = buf; s.loop = true; s.loopStart = L.start; s.loopEnd = Math.min(L.end, buf.duration);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(POWER_VOL[bank] * sp.gain, t + 0.15);
    s.connect(g); if (pn) { g.connect(pn); pn.connect(sfxBus); } else g.connect(sfxBus);
    s.start(t); return { s: s, g: g, pn: pn, bank: bank, t: t };
  }
  function movePowerLoop(l, x) {
    const t = now(); if (t - l.t < 0.2) return;   // leaves the fade-in alone
    const sp = powerPlace(x); l.g.gain.setTargetAtTime(POWER_VOL[l.bank] * sp.gain, t, 0.1); if (l.pn) l.pn.pan.setTargetAtTime(sp.pan, t, 0.1);
  }
  function stopPowerLoop(key) {
    const l = pwLoops.get(key), t = now(); pwLoops.delete(key);
    l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0.0001, t, 0.08); try { l.s.stop(t + 0.5); } catch (e) {}
  }

  /* --- Musique procédurale ------------------------------------------------
     Une piste = tempo + gamme (offsets en demi-tons évoquant la culture) +
     progression d'accords (degrés de la gamme) + timbres. Le séquenceur
     planifie des doubles-croches en avance (lookahead) ; le changement de
     piste se fait par fondu enchaîné. */
  const TRACKS = {
    // ambiance neutre mythologique (menus)
    menu:   { bpm: 68,  root: 220.00, scale: [0, 2, 4, 5, 7, 9, 11], prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], lead: 'triangle', pad: 'sine',     plead: 0.40, drone: false },
    // ⚡ Olympe — majeur lumineux, héroïque
    olympe: { bpm: 104, root: 261.63, scale: [0, 2, 4, 5, 7, 9, 11], prog: [[0, 2, 4], [4, 6, 1], [5, 0, 2], [3, 5, 0]], lead: 'triangle', pad: 'sawtooth', plead: 0.70, drone: false },
    // ❄️ Asgard — mineur naturel, froid et lourd
    asgard: { bpm: 74,  root: 196.00, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [6, 1, 3]], lead: 'sine',     pad: 'sawtooth', plead: 0.48, drone: true },
    // ☀️ Khemet — gamme double harmonique (b2, b6), drone solaire
    khemet: { bpm: 92,  root: 233.08, scale: [0, 1, 4, 5, 7, 8, 11], prog: [[0, 2, 4], [0, 2, 4], [6, 1, 3], [0, 2, 4]], lead: 'square',   pad: 'triangle', plead: 0.60, drone: true },
    // 🔱 Svarga — couleur raga (Bhairav), bourdon de tanpura
    svarga: { bpm: 84,  root: 246.94, scale: [0, 1, 4, 5, 7, 8, 11], prog: [[0, 2, 4], [3, 5, 0], [0, 2, 4], [4, 6, 1]], lead: 'sawtooth', pad: 'sine',     plead: 0.66, drone: true },
  };
  /* Pistes audio composées (priment sur la version procédurale de même nom).
     Une faction sans fichier ici retombe sur son thème synthétisé ci-dessus.
     (Ajouter les autres factions au fur et à mesure de leur composition.) */
  // Thèmes de menu interchangeables (réglage MFSettings.menuTheme, toggle dans Options).
  // Même forme que les variantes de faction ci-dessous : { src, vol, chain }.
  const MENU_THEMES = {
    // Thème 1 (défaut) — liste de lecture en boucle (2026-12-22, demande du concepteur) : premier thème composé (Suno),
    // second thème, puis les deux prises Mureka. `vol` aligne les pistes sur la première (≈ -14 LUFS). À équilibrer.
    1: { src: 'assets/audio/menu-theme-1.mp3', chain: [
      { src: 'assets/audio/menu-theme-2.mp3', vol: 0.80 },
      { src: 'assets/audio/menu-theme-4.mp3', vol: 0.95 },
      { src: 'assets/audio/menu-theme-5.mp3', vol: 0.85 },
    ] },
    2: { src: 'assets/audio/menu-theme-2.mp3' },   // Thème 2 — second thème seul (croppé 1:12 → fin)
    3: { src: 'assets/audio/menu-theme-3.mp3' },   // Thème 3 — réarrangement orchestral du thème 1 (sources : assets/audio/sources/menu-theme-1-arr/)
  };
  // Salle des cartes (Decks, Collection, Cartomancienne) : sa propre musique, pour qu'on sente changer de pièce.
  // PROVISOIRE : réarrangement orchestral du thème 1, en attendant la piste composée pour elle (docs/07).
  const DECKS_THEME = { src: 'assets/audio/menu-theme-3.mp3' };
  // The temple of Heliopolis (js3d/temple3d.js): two takes of the same theme, one after the other, in a loop.
  const TEMPLE_THEME = { src: 'assets/audio/heliopolis-1.mp3', chain: [{ src: 'assets/audio/heliopolis-2.mp3' }] };
  // The sanctuary of Delphi (js3d/delphes3d.js): the same principle.
  const DELPHI_THEME = { src: 'assets/audio/delphes-1.mp3', chain: [{ src: 'assets/audio/delphes-2.mp3' }] };
  // Uppsala (js3d/uppsala3d.js): two takes of its theme too, `vol` brings them to the loudness of the temple.
  const UPPSALA_THEME = { src: 'assets/audio/uppsala-1.mp3', vol: 0.93, chain: [{ src: 'assets/audio/uppsala-2.mp3', vol: 0.9 }] };
  // The knell of the gods (docs/01): the last minute of a game, for every people.
  const KNELL_THEME = { src: 'assets/audio/glas.mp3' };
  // Variantes de thème par faction, choisies en jeu (menu pause). Index 0 = thème par défaut.
  // Une faction absente d'ici garde son repli procédural (TRACKS).
  // `skip` : secondes presque muettes au début du fichier, sautées quand la partie commence (pas quand la liste reboucle).
  const FACTION_THEMES = {
    khemet: [
      // `chain` : pistes jouées À LA SUITE de `src`, puis retour à `src` (liste de lecture en boucle).
      //   `vol` (0..1, sur `src` comme sur une piste de `chain`) aligne les niveaux : Dawn est 3,3 dB plus forte (RMS) que Rising → 0.68. À équilibrer.
      //   Ordre (2026-12-21, demande du concepteur) : Dawn of Khemet d'abord, puis Khemet Rising, en boucle.
      { src: 'assets/audio/khemet-dawn.mp3',     label: 'Khemet Rising', vol: 0.68, skip: 0.9, chain: [{ src: 'assets/audio/khemet.mp3' }] },
      { src: 'assets/audio/khemet-rising-2.mp3', label: 'Khemet Rising 2' },
      { src: 'assets/audio/khemet-throne.mp3',   label: 'Throne of Khemet' },
    ],
    // Une seule variante = pas de sélecteur en pause. Pistes Mureka (2026-12-22) ; `vol` : écart de LUFS, à équilibrer.
    olympe: [
      { src: 'assets/audio/olympe.mp3', label: "L'Aube d'Olympe", chain: [{ src: 'assets/audio/olympe-phalanx.mp3', vol: 0.78 }] },
    ],
    asgard: [
      { src: 'assets/audio/asgard-fjords.mp3', label: 'Nordic theme', vol: 0.68, skip: 3, chain: [
        { src: 'assets/audio/asgard-shieldwall.mp3', vol: 0.62 },
        { src: 'assets/audio/asgard.mp3' },
      ] },
    ],
    svarga: [
      { src: 'assets/audio/svarga-dawn.mp3', label: 'Svarga', vol: 0.71, skip: 1.3, chain: [{ src: 'assets/audio/svarga-storm.mp3', vol: 0.65 }] },
    ],
  };
  // Index de variante choisi par faction (persisté). Lu/écrit via cycleFactionTheme.
  const factionThemeIdx = {};
  try { const raw = localStorage.getItem('mythfight_faction_themes'); if (raw) Object.assign(factionThemeIdx, JSON.parse(raw)); } catch (e) {}
  function themeIdx(faction) {
    const list = FACTION_THEMES[faction]; if (!list) return 0;
    return ((factionThemeIdx[faction] | 0) % list.length + list.length) % list.length;
  }
  // Thème courant { src, vol, chain } selon le choix du joueur ; null = pas de fichier → repli procédural (TRACKS).
  function musicTheme(name) {
    if (name === 'menu') return MENU_THEMES[MFSettings.get('menuTheme')] || MENU_THEMES[1];
    if (name === 'decks') return DECKS_THEME;
    if (name === 'temple') return TEMPLE_THEME;
    if (name === 'delphes') return DELPHI_THEME;
    if (name === 'uppsala') return UPPSALA_THEME;
    if (name === 'glas') return KNELL_THEME;
    return FACTION_THEMES[name] ? FACTION_THEMES[name][themeIdx(name)] : null;
  }
  // Liste de lecture d'une piste : [{ src, vol }]. Une seule entrée = boucle simple ; plusieurs = enchaînement
  // (thème avec `chain`), rejoué en boucle dans l'ordre.
  function musicList(name) {
    const th = musicTheme(name);
    return [th].concat(th.chain || []).map(function (p) { return { src: p.src, vol: p.vol == null ? 1 : p.vol }; });
  }
  function degFreq(tk, deg, oct) {
    const len = tk.scale.length; let d = deg, o = oct || 0;
    while (d >= len) { d -= len; o++; }
    while (d < 0)    { d += len; o--; }
    return tk.root * SEMI(tk.scale[d] + 12 * o);
  }
  const ROOMS = ['menu', 'decks', 'temple', 'delphes', 'uppsala'], left = {};   // menus, cards room, temple, Delphi and Uppsala: where their music was left, { i, t }, so that going from one to the other does not start it over
  let mus = null, ducked = false, hushed = false, talking = false;     // piste courante : { name, kind:'proc'|'file', gain, ... }

  function applyMusVol() {
    if (!musBus) return;
    const target = muted || hushed ? 0 : (ducked ? MUSIC_VOL * 0.4 : MUSIC_VOL) * (talking ? 0.35 : 1);
    musBus.gain.setTargetAtTime(target, now(), 0.15);
  }
  /* The themes of a match all begin 5 to 9 dB under their own average: they are lifted at first, then brought back as they grow. À équilibrer. */
  const LIFT = { gain: 2, fade: 0.5, over: 30 };
  function newTrackGain(lift) {
    const g = ac.createGain(); g.gain.value = 0;
    g.gain.linearRampToValueAtTime(lift ? LIFT.gain : 1, now() + (lift ? LIFT.fade : 1.2));     // fondu d'entrée
    if (lift) g.gain.linearRampToValueAtTime(1, now() + LIFT.over);
    g.connect(musBus); return g;
  }
  /* Piste audio composée (fichier mp3/ogg) jouée en streaming et bouclée. Une liste de lecture de plusieurs
     pistes (musicList) s'enchaîne sur le MÊME élément audio : à la fin d'une piste, la suivante démarre, et
     la dernière renchaîne sur la première. */
  function startFileTrack(name) {
    const g = newTrackGain(!!FACTION_THEMES[name]), from = left[name] || { i: 0, t: musicTheme(name).skip || 0 };
    const st = { name: name, kind: 'file', gain: g, el: null, i: from.i };
    try {
      const list = musicList(name);
      if (st.i >= list.length) { st.i = 0; from.t = 0; }
      const el = new Audio(list[st.i].src);
      el.loop = list.length === 1; el.preload = 'auto'; el.volume = list[st.i].vol;
      if (from.t) el.currentTime = from.t;
      if (list.length > 1) {
        el.addEventListener('ended', function () {
          if (mus !== st) return;                          // piste remplacée entre-temps → ne relance rien
          st.i = (st.i + 1) % list.length;
          el.src = list[st.i].src; el.volume = list[st.i].vol;
          const p = el.play(); if (p && p.catch) p.catch(function () {});
        });
      }
      ac.createMediaElementSource(el).connect(g);        // routé via musBus (mute/duck respectés)
      const pr = el.play(); if (pr && pr.catch) pr.catch(function () {});
      st.el = el;
    } catch (e) { /* échec de lecture → piste silencieuse, on n'interrompt pas le jeu */ }
    mus = st;
  }
  /* Piste procédurale (séquenceur WebAudio). */
  function startProcTrack(name) {
    const tk = TRACKS[name]; if (!tk) return;
    const st = { tk: tk, name: name, kind: 'proc', gain: newTrackGain(), step: 0, nextT: now() + 0.06 };
    st.timer = setInterval(function () { schedule(st); }, 25);
    mus = st;
  }
  function startTrack(name) {
    if (musicTheme(name)) startFileTrack(name);
    else startProcTrack(name);
  }
  function stopTrack(st, fade) {
    if (!st) return; fade = fade || 0.8;
    try {
      st.gain.gain.cancelScheduledValues(now());
      st.gain.gain.setValueAtTime(st.gain.gain.value, now());
      st.gain.gain.linearRampToValueAtTime(0.0001, now() + fade);
    } catch (e) {}
    if (st.timer) clearInterval(st.timer);
    setTimeout(function () {
      try { st.gain.disconnect(); } catch (e) {}
      if (st.el) { try { st.el.pause(); st.el.src = ''; } catch (e) {} }   // libère l'élément audio
    }, (fade + 0.3) * 1000);
  }
  function schedule(st) {
    if (!ac || ac.state !== 'running' || mus !== st) return;
    const stepDur = (60 / st.tk.bpm) / 4;               // double-croche
    while (st.nextT < now() + 0.12) { playStep(st, st.step, st.nextT); st.step++; st.nextT += stepDur; }
  }
  function playStep(st, step, t) {
    const tk = st.tk, bus = st.gain, spb = 60 / tk.bpm, stepDur = spb / 4;
    const s16 = step % 16, bar = (step >> 4) % tk.prog.length, chord = tk.prog[bar];
    if (s16 === 0) {                                    // pad : accord tenu sur la mesure
      for (let i = 0; i < chord.length; i++)
        tone(t, { f: degFreq(tk, chord[i], 0), type: tk.pad, vol: 0.045, atk: spb * 0.5, dur: spb * 4.2, bus: bus });
      if (tk.drone) tone(t, { f: degFreq(tk, 0, -1), type: 'sawtooth', vol: 0.05, atk: 0.4, dur: spb * 4.2, bus: bus });
    }
    if (s16 % 4 === 0) tone(t, { f: degFreq(tk, chord[0], -1), type: 'triangle', vol: 0.11, dur: spb * 0.85, bus: bus });   // basse
    if (Math.random() < tk.plead) {                     // arpège mélodique
      const note = chord[(s16 + (step >> 2)) % chord.length];
      tone(t, { f: degFreq(tk, note, 1), type: tk.lead, vol: 0.055, dur: stepDur * 3, bus: bus });
    }
    if (s16 % 8 === 4) hit(t, { f: 2600, f2: 500, q: 1, vol: 0.035, dur: 0.1,  ftype: 'bandpass', bus: bus });   // contretemps
    if (s16 % 4 === 0) hit(t, { f: 150,  f2: 55,  q: 2, vol: 0.07,  dur: 0.15, ftype: 'lowpass',  bus: bus });   // grosse caisse
  }

  /* Pilote l'état musical depuis la boucle de jeu (idempotent). */
  function musicFor(mode, faction) {
    curFaction = faction || curFaction;
    if (!ensure() || ac.state !== 'running') return;    // attend le 1er geste utilisateur (resume)
    let want = null;
    if (mode === 'menu' || mode === 'faction' || mode === 'multi' || mode === 'options' || mode === 'keybinds' || mode === 'codex' || mode === 'codextext' || mode === 'defis' || mode === 'journal' || mode === 'sandbox' || mode === 'profil' || mode === 'empyree' || mode === 'amis' || mode === 'compte' || mode === 'admin' || mode === 'naimisha') want = 'menu';
    else if (mode === 'decks' || mode === 'collection' || mode === 'lignee' || mode === 'lots' || mode === 'ways' || mode === 'loot') want = 'decks';
    else if (mode === 'temple' || mode === 'delphes' || mode === 'uppsala') want = mode; else if (mode === 'jugement') want = 'delphes';
    else if (mode === 'glas') want = 'glas';
    else if (mode === 'pronaia') want = 'delphes';
    else if (mode === 'verites' || mode === 'brasserie') want = 'temple';
    else if (mode === 'play' || mode === 'pause') want = TRACKS[faction] ? faction : 'olympe';
    // 'over' → want = null : on coupe la musique pour laisser sonner le sting de fin.
    ducked = (mode === 'pause');
    applyMusVol();
    if (want === (mus && mus.name)) return;
    const old = mus; mus = null;
    if (!ROOMS.includes(want)) for (const r of ROOMS) delete left[r];   // after a match, the menu starts again from its first track
    else if (old && old.el && old.name !== want && ROOMS.includes(old.name)) left[old.name] = { i: old.i, t: old.el.currentTime };
    if (old) stopTrack(old, 0.8);
    if (want) startTrack(want);
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('mythfight_muted', muted ? '1' : '0'); } catch (e) {}
    if (ac) { if (sfxBus) sfxBus.gain.setTargetAtTime(muted ? 0 : SFX_VOL, now(), 0.05); applyMusVol(); }
    return muted;
  }
  function setVolume(v) {
    vol = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('mythfight_volume', String(vol)); } catch (e) {}
    if (master) master.gain.setTargetAtTime(vol, now(), 0.03);
    return vol;
  }

  return {
    resume: function () { if (ensure() && ac.state === 'suspended') ac.resume(); },
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
    setVolume: setVolume,
    hush: function (on) { hushed = !!on; applyMusVol(); },   // silences the music only, whatever the settings
    talk: function (on) { if (talking === !!on) return; talking = !!on; if (ac) applyMusVol(); },   // a voice call: the music steps back (à équilibrer)
    getVolume: function () { return vol; },
    musicFor: musicFor,
    // Rejoue immédiatement la musique de menu (après changement de thème dans Options).
    reloadMenu: function () {
      if (mus && mus.name === 'menu') { const old = mus; mus = null; stopTrack(old, 0.4); delete left.menu; startTrack('menu'); }
    },
    // Nombre de variantes de thème d'une faction (>1 ⇒ sélecteur affiché en jeu).
    factionThemeCount: function (faction) { return (FACTION_THEMES[faction] || []).length; },
    // Libellé de la variante de thème couramment choisie pour une faction.
    factionThemeLabel: function (faction) { const l = FACTION_THEMES[faction]; return l ? l[themeIdx(faction)].label : ''; },
    // Passe à la variante suivante (persisté) ; relance la piste à chaud si cette faction joue.
    cycleFactionTheme: function (faction, step) {   // step : 1 (défaut) = suivant, -1 = précédent
      const list = FACTION_THEMES[faction]; if (!list) return null;
      factionThemeIdx[faction] = (themeIdx(faction) + (step || 1) + list.length) % list.length;
      try { localStorage.setItem('mythfight_faction_themes', JSON.stringify(factionThemeIdx)); } catch (e) {}
      if (mus && mus.name === faction) { const old = mus; mus = null; stopTrack(old, 0.4); startTrack(faction); }
      return list[themeIdx(faction)].label;
    },

    // Sélection RTS (marquee) : court blip discret confirmant qu'une unité a été retenue.
    // Échantillons enregistrés (CC0) en priorité ; repli synthé si pas encore décodés.
    select: function () { if (!ensure()) return; const t = now();
      if (!playBank('ui_select', { vol: 0.32 })) tone(t, { f: 660, f2: 880, type: 'triangle', vol: 0.06, dur: 0.07 });
    },
    build: function () { if (!ensure()) return; const t = now();
      const fb = facBank('build', curFaction);   // build_<faction> si livrée, sinon le coup de bois commun
      if (playBank(fb === 'build' ? 'ui_build' : fb, { vol: 0.7 })) { if (fb === 'build') tone(t, { f: 120, f2: 70, type: 'sine', vol: 0.12, dur: 0.18 }); return; }   // + socle grave (poids) sous le son commun seulement
      hit(t, { f: 700, f2: 120, q: 1, vol: 0.16, dur: 0.18 });
      tone(t + 0.02, { f: 360, type: 'triangle', vol: 0.10, dur: 0.14 });
      tone(t + 0.08, { f: 540, type: 'square',   vol: 0.05, dur: 0.12 });
    },
    // Évolution de rang : chœur de prêtres du palier atteint (`rank` = rang d'arrivée) ; repli synthé (arpège) si pas encore décodé.
    /* A menu card turns over (docs/06): the card moves, then the choir of the Supernatural tier as its face appears, `delay` s later. */
    reveal: function (delay) { if (!ensure()) return; const t = now();
      hit(t, { f: 900, f2: 3200, q: 0.8, vol: 0.16, dur: delay, ftype: 'bandpass' });
      tone(t + delay, { f: 130, f2: 62, type: 'sine', vol: 0.22, dur: 0.35 });
      if (!playBank('evolve_surnaturel', { vol: 0.6, delay: delay })) tone(t + delay, { f: 523, type: 'triangle', vol: 0.1, dur: 0.7 });
    },
    /* Cards laid one by one on a table, `gap` s apart (js3d/decks-ui.js): a short rub, then the tap of the card. */
    deal: function (n, gap) { if (!ensure()) return; const t = now();
      for (let i = 0; i < n; i++) { const at = t + i * gap;
        hit(at, { f: 2600 + (i % 3) * 350, f2: 900, q: 0.9, vol: 0.075, dur: 0.09, ftype: 'bandpass' });
        hit(at + 0.06, { f: 420, f2: 160, q: 1.2, vol: 0.09, dur: 0.05, ftype: 'lowpass' });
      }
    },
    /* A closed sky: the veil stirs and does not lift. */
    veil: function () { if (!ensure()) return; const t = now();
      hit(t, { f: 500, f2: 1300, q: 0.7, vol: 0.08, dur: 0.22, ftype: 'bandpass' });
      tone(t + 0.05, { f: 196, f2: 185, type: 'sine', vol: 0.11, dur: 0.6 }); tone(t + 0.05, { f: 233, f2: 220, type: 'sine', vol: 0.06, dur: 0.6 });
    },
    quest: function (step, keep, gain, pan, rate, tune) { const q = QUEST_SFX[step]; if (q && ensure() && tune) playSample(q[0], { vol: q[1] * (gain == null ? 1 : gain), keep: keep, rise: tune.rise }); else if (q && ensure()) playBank(q[0], { vol: q[1] * (gain == null ? 1 : gain), pan: pan, keep: keep, rate: rate }); },   // keep: see playSample ; gain: 0 to 1, on top of its own volume ; pan: -1 to 1 ; rate: higher or lower, 1 as it is ; tune: { rise }: a music, always at its own pitch, speed and loudness, unlike a noise ; rise: see playSample
    /* The same sounds, in time: `delay` s from now, at their own pitch (`rate`), without the chance that quest() leaves. o: gain, rate, pan, from: s skipped at its beginning, dur: s it lasts. Gives nothing back but whether it plays. */
    beat: function (step, delay, o) { const q = QUEST_SFX[step]; if (!q || !ensure()) return false; o = o || {}; return !!playSample(variant(q[0]), { vol: q[1] * (o.gain == null ? 1 : o.gain), rate: o.rate, pan: o.pan, delay: Math.max(0, delay || 0), offset: o.from, dur: o.dur, fade: o.dur && Math.min(0.06, o.dur / 3) }); },
    /* A loop of a quest, told at every image how loud it is (0 to 1): it starts by itself, and stops at 0. fade: s ; take: which one of its bank, otherwise another one every time ; several takes can run together */
    drone: function (step, gain, fade, take) {
      const key = step + (take || ''); let l = drones.get(key); if (!l && !(gain > 0)) return; const q = QUEST_SFX[step], L = q && POWER_LOOPS[q[0]]; if (!L || !ensure()) return; const t = now(), v = gain > 0 ? q[1] * gain : 0;
      if (!l) { const buf = sampleBuf[take ? q[0] + '_' + take : variant(q[0])]; if (!buf) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = true; s.loopStart = L.start; s.loopEnd = Math.min(L.end, buf.duration); g.gain.setValueAtTime(0.0001, t); s.connect(g); g.connect(sfxBus); s.start(t); l = { s: s, g: g, v: 0 }; drones.set(key, l); }
      if (v && Math.abs(v - l.v) < 0.01) return; l.v = v; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(v || 0.0001, t, (fade || 0.6) / 3); if (!v) { drones.delete(key); l.s.stop(t + (fade || 0.6) * 2); }
    },
    /* No music at all, until told otherwise. */
    /* Generated sounds that only one scene plays, fetched when it asks: { bank: gain }. They are then steps of Sound.quest. */
    bring: function (table) { for (const k in table) { if (SAMPLES[k]) continue; SFX_BANKS[k] = 1; SAMPLES[k] = 'assets/audio/sfx/' + k + '.ogg'; QUEST_SFX[k] = [k, table[k]]; loadSample(k); } },
    still: function (on) { if (!ensure() || !musHush) return; const t = now(), g = musHush.gain; g.cancelScheduledValues(t); g.setTargetAtTime(on ? 0 : 1, t, on ? 0.5 : 1.2); },
    /* The Codex appears in the menu (docs/06): lights gather, higher and higher, then a bell chord as the word shows, `delay` s later. */
    knell: function (n) { if (ensure()) { hushMusic(2.5); playSample('glas_' + n, { vol: 0.95 }); } },   // the bells of the knell of the gods, 1 to 4
    appear: function (delay) { if (!ensure()) return;
      if (playSample('codex_reveal', { vol: 0.45, delay: delay - 0.09 })) return;   // its chord blooms 0.3 s into the file, as the word shows. No random pitch: it is timed
      const t = now(), up = [0, 4, 7, 9, 12, 16, 19, 21, 24], bell = [0, 7, 12, 16, 24];
      hit(t, { f: 700, f2: 6200, q: 1.4, vol: 0.07, dur: delay, ftype: 'bandpass' });
      up.forEach((n, i) => tone(t + delay * Math.sqrt(i / up.length), { f: 784 * SEMI(n), type: 'sine', vol: 0.03 + i * 0.004, dur: 0.35 }));
      bell.forEach((n, i) => { const at = t + delay + i * 0.035; tone(at, { f: 523 * SEMI(n), type: 'sine', vol: 0.11 - i * 0.012, dur: 2.2 - i * 0.2 }); tone(at, { f: 523 * SEMI(n) * 2.76, type: 'sine', vol: 0.018, dur: 0.7 }); });
      tone(t + delay, { f: 131, type: 'sine', vol: 0.12, atk: 0.05, dur: 1.4 });
    },
    evolve: function (rank) { if (!ensure()) return; const t = now(), seq = [0, 4, 7, 12];
      if (playBank(evolveBank(rank), { vol: 0.6 })) return;
      for (let i = 0; i < seq.length; i++) { const f = 392 * SEMI(seq[i]);
        tone(t + i * 0.085, { f: f,     type: 'triangle', vol: 0.12, dur: 0.5 });
        tone(t + i * 0.085, { f: f * 2, type: 'sine',     vol: 0.04, dur: 0.4 });
      }
      hit(t, { f: 3000, f2: 1200, q: 0.7, vol: 0.05, dur: 0.5, ftype: 'bandpass' });
    },
    /* A boon or a bane is laid on a building, in sight (docs/18): sounds already in the game, the chains of Gleipnir or the choir of the Mortal tier. */
    sway: function (bane, x) { if (ensure()) playPower(bane ? 'gl_lien' : 'evolve_mortel', x); },
    // Amélioration (stat, pouvoir, déblocage) : pièces d'or dépensées — distinct de l'évolution de rang.
    upgrade: function () { if (!ensure()) return;
      if (!playBank('ui_upgrade', { vol: 0.5 })) this.evolve();
    },
    divine: function () { if (!ensure()) return; const t = now(); duckCombat(0.8);
      tone(t, { f: 150, f2: 42, type: 'sine',     vol: 0.32, dur: 0.7 });    // chute sub
      tone(t, { f: 220, f2: 70, type: 'sawtooth', vol: 0.12, dur: 0.45 });
      hit(t,  { f: 5000, f2: 300, q: 0.6, vol: 0.22, dur: 0.5 });            // craquement
    },
    divineCrit: function () { if (!ensure()) return; const t = now(); duckCombat(1.1);
      tone(t, { f: 170, f2: 36, type: 'sine',     vol: 0.40, dur: 1.0 });
      tone(t, { f: 240, f2: 60, type: 'sawtooth', vol: 0.16, dur: 0.6 });
      hit(t,  { f: 6500, f2: 250, q: 0.5, vol: 0.30, dur: 0.7 });
      tone(t + 0.04, { f: 1200, f2: 200, type: 'square', vol: 0.10, dur: 0.3 });
    },
    /* Bascule d'un pouvoir mode:'toggle' (auras de Khemet) ou de la visée de Rê ('ra_aim'), appelée par l'UI
       quand toggleDivine / toggleRaManual réussit. La banque vient de TOGGLE_SFX (allumage / extinction) ;
       livrée aujourd'hui : l'allumage du Bouclier d'Osiris (`osiris_ward`, gong + verrou de pierre). Banque
       pas encore livrée ou échantillon pas prêt → « boum » générique divine(). */
    divineToggle: function (behavior, active) { if (!ensure() || POWER_SFX[behavior]) return;   // Pesée, Crue : Sound.powers
      const e = typeof TOGGLE_SFX !== 'undefined' && TOGGLE_SFX[behavior], bank = e && (active ? e.on : e.off);
      if (bank && SFX_BANKS[bank] && playBank(bank, { vol: 0.8 })) { if (behavior !== 'ra_aim') duckCombat(0.8); return; }
      this.divine();
    },
    /* Player's click on a power or an ability: silent when it has its own sounds, played when things happen (powers, power). */
    cast: function (behavior) { if (!POWER_SFX[behavior] && !ABILITY_SFX[behavior]) this.divine(); },
    /* One-shot of ABILITY_SFX, called by the simulation at the instant of the effect ; generic boom until the sample is decoded. */
    power: function (behavior, x) { if (!ensure()) return;
      if (behavior === 'cri' && MFSettings.get('gorgonHush')) return;
      const bank = ABILITY_SFX[behavior], t = now();
      if (pwLast[bank] != null && t - pwLast[bank] < powerGap(bank)) return;
      if (!playPower(bank, x, 0, true)) this.divine();
    },
    /* Powers of world.powers, called EACH FRAME by the render loop. Only reads the world: a new power, a new phase or a new event
       starts its sound ; a loop lasts as long as its phase. `playing` false (pause, menu, end) fades the loops out. */
    powers: function (world, playing) { if (!ensure()) return;
      if (world !== pwWorld) { for (const k of Array.from(pwLoops.keys())) stopPowerLoop(k); pwSeen.clear(); pwWorld = world; }
      const held = new Set(), alive = new Set();
      if (playing) for (const o of world.powers) {
        const S = POWER_SFX[o.kind]; alive.add(o.id); if (!S) continue;
        const x = o.kind === 'crue' ? o.front : o.x;
        let m = pwSeen.get(o.id); const sky = S.bySky ? '_' + world.players[o.side].faction : '';
        if (!m) { pwSeen.set(o.id, m = { phase: o.phase, n: 0, done: {} }); if (S.start) playPower(S.start + sky, x, 0, true); if (S.hush && !o.held) hushMusic(S.hush); }
        if (m.phase !== o.phase) { m.phase = o.phase; [].concat((S.phase && S.phase[o.phase]) || []).forEach(function (b, i) { playPower(b + sky, x, i * 0.05, true); }); }
        const heard = {};   // one start at most per kind of event and per frame
        for (; m.n < o.log.length; m.n++) {
          const e = o.log[m.n], r = S.log && S.log[e.k]; if (!r || heard[e.k] || (r.once && m.done[e.k])) continue;
          heard[e.k] = true; m.done[e.k] = true;
          const at = e.x == null ? x : e.x, end = r.last && o.next == null;
          playPower(r.row ? r.row[e.i % r.row.length] : end ? r.last : r.bank, at, 0, !!r.last, e.v);
          if (e.m) for (const b of (r.over || []).concat((r.by && !(r.row && e.id == null) && r.by[e.m]) || [])) playPower(b, at, 0, false, e.v);
        }
        const lb = !o.held && S.loop && S.loop[o.phase];
        if (lb) { const k = o.id + ':' + o.phase, l = pwLoops.get(k); held.add(k); if (l) movePowerLoop(l, x); else { const nl = startPowerLoop(lb, x); if (nl) pwLoops.set(k, nl); } }
      }
      for (const k of Array.from(pwLoops.keys())) if (!held.has(k)) stopPowerLoop(k);
      if (playing) for (const id of Array.from(pwSeen.keys())) if (!alive.has(id)) pwSeen.delete(id);
    },
    /* Foudre d'Olympe : vrai coup de tonnerre enregistré (échantillon) + socle sub
       synthétique pour le poids. Calé sur le flash de l'éclair (appelé depuis applyStrike).
       Variation de hauteur/pan à chaque coup ; les coups rapprochés d'un orage jouent une
       version courte et plus douce pour ne pas saturer. Repli synthétique si non chargé. */
    thunder: function (opt) {
      if (!ensure()) return; opt = opt || {};
      const t = now(), crit = !!opt.crit;
      duckCombat(crit ? 1.4 : 1.0);
      const rapid = (t - lastThunder) < 0.45;   // un clap complet a-t-il déjà sonné récemment ? (orage/ultime)
      const rate = (crit ? 0.86 : 1.0) * (0.94 + Math.random() * 0.12);   // crit plus grave ; léger random
      const pan = (Math.random() - 0.5) * 0.5;
      let ok;
      if (rapid) {                              // coup rapproché → crack court (évite d'empiler les roulements)
        ok = playSample('thunder', { rate: rate * 1.06, vol: crit ? 0.6 : 0.42, offset: 0, dur: 0.5, fade: 0.12, pan: pan });
      } else {                                  // clap complet + roulement, + socle sub pour le poids
        ok = playSample('thunder', { rate: rate, vol: crit ? 1.0 : 0.82, pan: pan });
        lastThunder = t;                        // n'arme le throttle que sur un clap complet
        if (ok) tone(t, { f: crit ? 80 : 95, f2: crit ? 30 : 40, type: 'sine', vol: crit ? 0.34 : 0.22, dur: crit ? 0.9 : 0.6 });
      }
      if (!ok) (crit ? this.divineCrit : this.divine)();   // échantillon pas prêt → repli synthé
    },
    /* Protection de Rê (Khemet) — montée d'énergie solaire au sommet de la pyramide (phase CHARGE,
       ~chargeDur). Balayage ascendant + scintillement brillant, sans impact : c'est le télégraphe.
       Échantillon généré (`ra_charge`, ~1,2 s) ACCÉLÉRÉ pour tenir dans la charge (chargeDur + 0,3 s de
       recouvrement avec le début du flux, plafonné à ×1,6) ; repli synthétisé si pas encore décodé.
       Volumes « à équilibrer ». */
    raCharge: function () { if (!ensure()) return; const t = now();
      const rb = sampleBuf['ra_charge'];
      if (rb) {
        const span = ((typeof CFG !== 'undefined' && CFG.raProtection && CFG.raProtection.chargeDur) || 0.5) + 0.3;
        if (playSample('ra_charge', { rate: Math.max(1, Math.min(1.6, rb.duration / span)), vol: 0.5 })) return;
      }
      tone(t, { f: 220, f2: 660, type: 'sine',     vol: 0.10, atk: 0.08, dur: 0.5 });   // montée d'énergie
      tone(t, { f: 440, f2: 1320, type: 'triangle', vol: 0.05, atk: 0.1,  dur: 0.5 });   // harmonique brillante
      hit(t,  { f: 1800, f2: 5200, q: 0.7, vol: 0.04, dur: 0.5, ftype: 'bandpass' });     // souffle d'air chaud qui s'ouvre
    },
    /* Rayon solaire SOUTENU (phase FIRE) — flux CONTINU. API IDEMPOTENTE pilotée chaque frame par l'état de
       la sim depuis les boucles de rendu : Sound.raBeam(true) tant que raFiring(joueur) est vrai, false sinon.
       - raBeam(true)  : DÉMARRE la boucle si pas déjà en cours (fondu d'entrée court, anti-clic).
       - raBeam(false) : ARRÊTE la boucle si en cours (fondu de sortie court, anti-clic).
       Un SEUL son de flux à la fois (handle interne raLoop). Source BOUCLÉE :
       · échantillon GÉNÉRÉ `ra_beam` (rayon de soleil soutenu, grésillement de chaleur ; cf. NOTICE.md), bouclé
         entre RA_BEAM_LOOP.start et .end : le fichier est périodique autour des deux points (fondu enchaîné fait
         hors ligne) → pas de clic à la couture. Départ à un instant aléatoire de la boucle (Math.random, cosmétique) ;
       · repli SYNTHÉ si le sample n'est pas encore décodé : deux voix désaccordées (battement « énergie »)
         + sifflement de chaleur filtré, le tout en boucle continue.
       À l'arrêt : échantillon `ra_beam_end` (extinction du rayon), SAUF si `quiet` est vrai — les boucles de rendu
       passent quiet = (mode ≠ 'play') : pause, retour menu et fin de partie coupent le flux par simple fondu.
       Pas un tonnerre (réservé à Zeus) : chaleur solaire. Volume DISCRET (boucle soutenue → moins fort
       qu'un one-shot pour ne pas fatiguer ni couvrir le tonnerre/les autres SFX), « à équilibrer ». */
    raBeam: function (on, quiet) {
      if (!ensure()) return;
      const t = now();
      if (on) {
        if (raLoop) return;                                          // déjà en cours → idempotent
        const VOL = 0.45;                                            // boucle soutenue, discrète — à équilibrer (fichier à -17 dBFS RMS)
        const FADE_IN = 0.12;
        const out = ac.createGain();                                 // gain commun (fondus d'entrée/sortie)
        out.gain.setValueAtTime(0.0001, t);
        out.gain.linearRampToValueAtTime(1, t + FADE_IN);
        const pn = panNode((Math.random() - 0.5) * 0.4); let tail = out;
        if (pn) { out.connect(pn); tail = pn; }
        tail.connect(sfxBus);
        const nodes = [];                                            // voix à arrêter au stop
        const buf = sampleBuf['ra_beam'];
        if (buf) {                                                   // --- échantillon généré, bouclé sans couture ---
          const s = ac.createBufferSource(); s.buffer = buf;
          const ls = Math.min(RA_BEAM_LOOP.start, buf.duration * 0.25), le = Math.min(RA_BEAM_LOOP.end, buf.duration - ls);   // bornes sûres si le fichier change
          s.loop = true; s.loopStart = ls; s.loopEnd = le;
          s.playbackRate.value = 0.96 + Math.random() * 0.08;        // légère variation, purement cosmétique
          const g = ac.createGain(); g.gain.value = VOL;
          s.connect(g); g.connect(out); s.start(t, ls + Math.random() * (le - ls));   // entre dans la boucle à un instant aléatoire
          nodes.push(s);
        } else {                                                     // --- repli synthé bouclé (sample pas prêt) ---
          const beam = function (f, type, v) {
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = type; o.frequency.value = f; g.gain.value = v;
            const lfo = ac.createOscillator(), lg = ac.createGain();   // trémolo solaire (pulsation d'intensité)
            lfo.frequency.value = 11; lg.gain.value = v * 0.18;
            lfo.connect(lg); lg.connect(g.gain);
            o.connect(g); g.connect(out); o.start(t); lfo.start(t);
            nodes.push(o, lfo);
          };
          beam(680, 'sawtooth', VOL * 0.55);
          beam(686, 'sine',     VOL * 0.40);                         // léger désaccord → battement « énergie »
          const s = ac.createBufferSource(); s.buffer = noise(); s.loop = true;   // sifflement de chaleur
          const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3600; bp.Q.value = 2.5;
          const ng = ac.createGain(); ng.gain.value = VOL * 0.45;
          s.connect(bp); bp.connect(ng); ng.connect(out); s.start(t);
          nodes.push(s);
        }
        raLoop = { out: out, nodes: nodes };
      } else {
        if (!raLoop) return;                                         // déjà arrêté → idempotent
        const FADE_OUT = 0.18, l = raLoop; raLoop = null;
        l.out.gain.cancelScheduledValues(t);
        l.out.gain.setValueAtTime(Math.max(0.0001, l.out.gain.value), t);
        l.out.gain.linearRampToValueAtTime(0.0001, t + FADE_OUT);    // fondu de sortie → pas de clic
        for (const n of l.nodes) { try { n.stop(t + FADE_OUT + 0.03); } catch (e) {} }
        if (!quiet && SFX_BANKS.ra_beam_end) playBank('ra_beam_end', { vol: 0.4 });   // extinction du rayon : seulement quand le flux s'arrête EN JEU
      }
    },
    win: function () { if (!ensure() || playSample('win', { vol: 0.8 })) return; const t = now(), seq = [0, 4, 7, 12, 16];   // fanfare majeure
      for (let i = 0; i < seq.length; i++) { const f = 523.25 * SEMI(seq[i]);
        tone(t + i * 0.13, { f: f,       type: 'triangle', vol: 0.14, dur: 0.6 });
        tone(t + i * 0.13, { f: f * 1.5, type: 'sine',     vol: 0.04, dur: 0.5 });
      }
    },
    lose: function () { if (!ensure() || playSample('lose', { vol: 0.8 })) return; const t = now(), seq = [0, -2, -3, -5];   // descente mineure
      for (let i = 0; i < seq.length; i++) tone(t + i * 0.22, { f: 311.13 * SEMI(seq[i]), type: 'sawtooth', vol: 0.13, atk: 0.01, dur: 0.7 });
    },
    error: function () { if (!ensure()) return;
      if (!playBank('ui_error', { vol: 0.45 })) tone(now(), { f: 160, f2: 90, type: 'square', vol: 0.07, dur: 0.12 });
    },
    spawn: function (side, u) { if (!ensure()) return; const t = now();   // u (optionnel) = unité sortie → banque propre à sa faction
      if (t - lastSpawn < 0.06) return; lastSpawn = t;   // anti-mitraillage quand plusieurs unités sortent ensemble
      const pan = side === 'left' ? -0.35 : side === 'right' ? 0.35 : 0;
      if (playBank(facBank('spawn', factionOf(u)), { vol: 0.28, pan: pan })) return;   // cliquetis d'équipement (armure/maille) enregistré
      hit(t,  { f: 1800, f2: 600, q: 1, vol: 0.05, dur: 0.1, ftype: 'bandpass', pan: pan });
      tone(t, { f: side === 'right' ? 300 : 330, f2: side === 'right' ? 360 : 400, type: 'triangle', vol: 0.05, dur: 0.1, pan: pan });
    },
    buildingDestroy: function (b) { if (!ensure()) return; const t = now();   // b (optionnel) = bâtiment détruit → banque propre à sa faction
      const db = facBank('bld_destroy', factionOf(b));              // bld_destroy_<faction> si livrée (jouée seule, sans socle synthé)
      if (playBank(db, { vol: 0.75 })) return;
      hit(t,  { f: 800, f2: 80, q: 0.7, vol: 0.20, dur: 0.5 });
      tone(t, { f: 120, f2: 50, type: 'square', vol: 0.12, dur: 0.4 });
    },
    sanctuaryDestroy: function (sanc) { if (!ensure()) return; const t = now();   // l'événement décisif : long et grave
      duckCombat(2.5);
      const sb = facBank('sanct_destroy', factionOf(sanc));   // sanct_destroy_<faction> si livrée : jouée seule (elle porte son éboulis et son grave)
      if (playSample(variant(sb), { vol: 0.95 })) return;
      tone(t, { f: 90,  f2: 30, type: 'sine',     vol: 0.42, dur: 1.6 });    // boom profond
      tone(t, { f: 160, f2: 40, type: 'sawtooth', vol: 0.16, dur: 1.0 });
      hit(t,  { f: 4000, f2: 120, q: 0.5, vol: 0.28, dur: 1.4 });            // effondrement
      tone(t + 0.2, { f: 300, f2: 60, type: 'triangle', vol: 0.10, dur: 0.8 });
    },

    /* --- Bruits de combat (déclenchés par la sim, gardés typeof Sound) --------------------------
       Cosmétique pur : lit des champs d'unité, ne modifie rien, n'utilise jamais world.rng. */
    // Centre de la vue (x sim) + demi-largeur visible : panoramique/atténuation. Appelé par les boucles de rendu.
    listen: function (cx, halfW) { if (isFinite(cx)) listenX = cx; if (isFinite(halfW) && halfW > 0) listenHalf = halfW; },
    cmbFamily: cmbFamily,
    // Impact de mêlée — appelé À L'INSTANT où le dégât est appliqué (frame de contact).
    unitHit: function (src, tgt) {
      combat('hit', named('hit_', cmbFamily(src).hit), tgt ? tgt.x : (src && src.x), src);
    },
    // Tir — appelé au LÂCHER du projectile (spawnProjectile). src = unité ou tour.
    unitShot: function (src, kind) {
      const f = kind === 'rock' ? 'rock' : kind === 'trait-arrow' ? 'trait' : cmbFamily(src).shot;
      if (kind === 'bolt') return;          // l'éclair se charge en silence, il claque à la frappe (unitImpact)
      if (f === 'horn') {
        combat('shot', 'shot_horn', src && src.x, src, function (t, g, pan, rec) {   // repli synthé : quinte grave, attaque douce
          if (rec) return;
          tone(t, { f: 147, f2: 156, type: 'sawtooth', vol: 0.10 * g, dur: 0.42, pan: pan, bus: cmbBus });
          tone(t + 0.03, { f: 220, f2: 233, type: 'triangle', vol: 0.12 * g, dur: 0.38, pan: pan, bus: cmbBus });
        });
        return;
      }
      combat('shot', 'shot_' + f, src && src.x, src);
    },
    // A blow from afar that no shot carries (STRIKE_SFX): called by the simulation at the instant of the damage.
    strike: function (src, tgt) { combat('shot', src && STRIKE_SFX[src.creatureId], (tgt || src || {}).x, src); },
    // Impact de projectile — appelé quand le projectile touche (dégât appliqué).
    unitImpact: function (pr) {
      if (!pr) return;
      if (pr.kind === 'bolt') {
        combat('shot', 'shot_bolt', pr.x, pr.src, function (t, g, pan, rec) {        // repli synthé : claquement sec + grondement court
          if (rec) return;
          hit(t, { f: 6500, f2: 500, q: 0.6, vol: 0.5 * g, dur: 0.16, pan: pan, bus: cmbBus });
          tone(t, { f: 180, f2: 55, type: 'sawtooth', vol: 0.14 * g, dur: 0.22, pan: pan, bus: cmbBus });
        });
        return;
      }
      const f = pr.kind === 'rock' ? 'rock' : pr.kind === 'trait-arrow' ? 'trait' : cmbFamily(pr.src).shot;
      combat('imp', firstBank('', SHOT_IMPACT[f]), pr.x, pr.src);
    },
    // Mort d'une unité (handleDeath).
    unitDeath: function (u) {
      combat('death', named('death_', cmbFamily(u).death), u && u.x, u);
    },
  };
})();

/* A contribution being tried (docs/28, js/essai.js). */
if (typeof MFEssai !== 'undefined') MFEssai.rest({ FACTIONS, CREATURES, CARD_DECKS, CARD_PORTRAITS, TRIALS, COMBAT_SFX, STRIKE_SFX, rankCards });
