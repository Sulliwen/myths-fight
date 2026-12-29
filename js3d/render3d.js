/* =====================================================================
 * Myths Fight 3D — render3d.js
 * Rendu Three.js (low-poly procédural) façon RTS Warcraft 3.
 * Réutilise la simulation 2D (data.js / sim.js / ai.js) — seul le rendu change.
 * Fournit aussi les fonctions FX & utilitaires dont sim.js dépend.
 * ===================================================================== */

/* --- Utilitaires partagés (repris de render.js, requis par sim.js) --- */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
const fxr = makeRNG(7);

/* --- Mapping coordonnées simulation (x:0..MAP_W, y:~150..210) → monde 3D --- */
const MAP = { cx: MAP_W / 2, cy: LANE_Y, sx: 0.105, sz: 0.18 };   // cx = centre du couloir, cy = lane centrale
const MAP_WORLD_W = MAP_W * MAP.sx;     // largeur du champ en unités monde (bases aux extrémités, ≈ ±48)
function wx(x) { return (x - MAP.cx) * MAP.sx; }
function wz(y) { return (y - MAP.cy) * MAP.sz; }
function toWorld(x, y, h) { return new THREE.Vector3(wx(x), h || 0, wz(y)); }
// Demi-PROFONDEUR du contenu sur l'axe Z (monde) : dérivée des zones de construction (qui flanquent le
// couloir au-dessus/en dessous) → c'est l'étendue verticale réelle à révéler par le pan vertical. Data-driven
// (reste synchro si les zones changent dans data.js). ≈ ±15,5 u pour les zones y:94..266 autour de LANE_Y.
const MAP_WORLD_D_HALF = (function () {
  let m = 0;
  for (const side of ['left', 'right']) for (const z of BUILD_ZONE[side]) m = Math.max(m, Math.abs(wz(z.y0)), Math.abs(wz(z.y1)));
  return m;
})();

/* --- Caméra : zoom (= largeur visible en unités monde) + déplacement latéral (panX) & vertical (panZ) --- */
const ZOOM_MIN = 26;                         // vue rapprochée (tactique)
const ZOOM_MAX = MAP_WORLD_W + 12;           // dézoom max : encadre les deux bases + marge
let panX = 0;                                // décalage latéral de la caméra (axe X monde)
let panZ = 0;                                // décalage vertical (profondeur, axe Z monde) — pan vertical
let _visD = 0;                               // PROFONDEUR sol réellement visible (axe Z), calculée par fitCamera
/* --- Cadrage adaptatif au ratio d'écran (paysage + portrait) — voir docs/07 « Échelle & cadrage mobile »
 * Deux leviers indépendants gardent les unités/bâtiments à une taille LISIBLE quel que soit le ratio :
 *  1. ZOOM PAR DÉFAUT ∝ largeur d'écran (`defaultZoom`) → px/unité ≈ constant (cible CAM_TARGET_PXU).
 *  2. HAUTEUR VISIBLE AU DÉPART (`CAM_LANE_VIEW_H`) → en portrait, le « fit largeur » montrerait une
 *     immense bande verticale (le couloir est mince) ; la vue par défaut est donc resserrée sur le couloir
 *     (`laneWidth`). On ne montre qu'un tronçon, et le PAN horizontal parcourt la longueur.
 *  Ces leviers ne règlent que la vue PAR DÉFAUT : le joueur zoome et dézoome librement autour (zoomMin, zoomMax). */
const CAM_TARGET_PXU = 20;        // pixels-écran par unité monde visés (réf. desktop 1440px @ zoom 72)
const CAM_LANE_VIEW_H = 42;       // hauteur visible au départ, en portrait (unités monde)
const PORTRAIT_NEAR = 0.5;        // portrait : vue la plus rapprochée, en part de la vue par défaut
let _visW = ZOOM_MAX;             // largeur visible (= zoom), lue par clampPan/pan tactile
let _zoomAuto = true;             // vrai tant que le joueur n'a pas zoomé à la main → le resize re-cale le défaut
const CAM_DEFAULT_ZOOM = 72;      // zoom desktop historique (largeur visible) — préservé tel quel sur grand écran
/* Zoom par défaut adapté au ratio. Sur desktop (non compact) → zoom historique inchangé (aucune
 * régression grand écran 16:9). Sur écran compact/étroit (mobile, portrait) → largeur visible réduite
 * pour que px/unité reste ≥ CAM_TARGET_PXU (unités lisibles), sans jamais dézoomer au-delà du défaut. */
function defaultZoom(w) {
  w = w || VW;
  // Adapté sur appareil TACTILE (mobile/tablette, paysage compris) ; la formule s'auto-limite (≤ défaut)
  // donc sur grand écran tactile elle retombe sur le zoom historique → aucune régression desktop/tablette large.
  const touch = (typeof MFEnv !== 'undefined' && MFEnv.touch);
  if (!touch) return Math.min(CAM_DEFAULT_ZOOM, laneWidth());   // desktop souris : strictement inchangé
  return Math.min(clamp(w / CAM_TARGET_PXU, ZOOM_MIN, CAM_DEFAULT_ZOOM), laneWidth());
}
/* Width of a view CAM_LANE_VIEW_H high, on a screen taller than wide (no limit otherwise). */
function laneWidth() { return camera.aspect < 1 ? CAM_LANE_VIEW_H * camera.aspect : Infinity; }
// Orbite (clic molette glissé). Lacet (yaw) LIBRE 360° (l'anneau d'horizon masque le tour) ;
// tangage (pitch) borné (jamais à plat ni à la verticale). Défaut = vue RTS d'origine.
const CAM_PITCH_DEF = 51 * Math.PI / 180, CAM_PITCH_MIN = 30 * Math.PI / 180, CAM_PITCH_MAX = 72 * Math.PI / 180;
let camYaw = 0, camPitch = CAM_PITCH_DEF;

/* --- Caches géométrie / matériaux (perf : partage entre unités) --- */
const _geo = {}, _mat = {}, _emat = {};
/* A geometry built once and shared by every mesh that asks for this key. Never dispose it. */
function sharedG(k, make) { return _geo[k] || (_geo[k] = make()); }
function boxG(w, h, d) { const k = w + '_' + h + '_' + d; if (!_geo[k]) _geo[k] = new THREE.BoxGeometry(w, h, d); return _geo[k]; }
function mat(c) { if (!_mat[c]) _mat[c] = new THREE.MeshLambertMaterial({ color: new THREE.Color(c) }); return _mat[c]; }
function emat(c, o) { const k = c + (o || 0.6); if (!_emat[k]) _emat[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o || 0.6 }); return _emat[k]; }
// Matériau LUMINEUX ADDITIF (halo/traînée radiante) — cf. FX « sublimé » du Trait d'Atalante (or solaire). Mélange
//   additif (les couches s'éclaircissent), sans écriture de profondeur (ne masque pas ce qu'il y a derrière).
const _gmat = {};
function gmat(c, o) { const k = c + '|' + (o || 0.7); if (!_gmat[k]) _gmat[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o || 0.7, blending: THREE.AdditiveBlending, depthWrite: false }); return _gmat[k]; }
function box(w, h, d, c, x, y, z) { const m = new THREE.Mesh(boxG(w, h, d), mat(c)); m.position.set(x || 0, y || 0, z || 0); return m; }
// Matériau PIERRE partagé (docs/14 §7 — pétrification). Gris froid, double-face (comme les meshes de créature).
// Un seul matériau pour toutes les statues : look identique → aucune allocation par unité (les originaux sont
// sauvegardés par mesh et restaurés à la fin de la pétrification, cf. setPetrified3D).
let _stoneMat = null;
function stoneMat() { if (!_stoneMat) _stoneMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#8d8d95'), emissive: new THREE.Color('#3a3a40'), side: THREE.DoubleSide }); return _stoneMat; }
/* Bascule l'unité modèle en PIERRE (swap des matériaux) ou restaure ses matériaux d'origine. Idempotent.
 * Les meshes d'une créature partagent leurs matériaux entre clones (SkeletonUtils.clone) : on ne mute donc
 * JAMAIS le matériau d'origine — on remplace la référence sur CE mesh et on garde l'original en userData. */
function setPetrified3D(o, on) {
  if (!o.model || o.petrified === on) return;
  o.petrified = on;
  if (!o.meshList) { o.meshList = []; o.model.traverse(function (m) { if (m.isMesh && !m.userData.unitFx) o.meshList.push(m); }); }
  const sm = stoneMat();
  for (const m of o.meshList) {
    if (on) { if (m.userData._origMat === undefined) m.userData._origMat = m.material; m.material = sm; }
    else if (m.userData._origMat !== undefined) { m.material = m.userData._origMat; m.userData._origMat = undefined; }
  }
}

/* --- État Three.js --- */
let scene, camera, renderer, groundMesh, sunLight;
let stage;                               // the whole scene ; `scene` is where things are added: the same, or the group of one road when there are several (roads3d.js)
let roadMatrix = null, roadAside = false;   // several roads: where the road being drawn lies, and whether it is another one than the one in focus
let VW = 960, VH = 540, zoom = 72;   // zoom = largeur visible en unités monde (voir ZOOM_MIN/MAX)
let _camBase = new THREE.Vector3(), _camTarget = new THREE.Vector3(0, 0, 0);
let U3 = new Map(), B3 = new Map(), P3 = new Map();   // id sim → objet 3D (unités / bâtiments / projectiles)
let BEAM3 = new Map();                                // id sim (world.beams) → mesh du Rayon de l'œil (transitoire)
let CRI3 = new Map();                                 // id sim (world.cries) → onde du Cri d'Euryale (anneaux dans le cône, transitoire)
let WALL3 = new Map();                                // id sim (world.walls) → mur cyclopéen (docs/14 §9.5)
let GAZE3 = new Map();                                // id sim (world.gazes) → faisceau du Regard pétrifiant de Méduse (cône, transitoire)
let COIL3 = new Map();                                // clé 'constricteur:proie' → spirale d'enlacement (Python/Hydre, persistante tant que le canal dure)
let sanc3 = {};
/* Définitions des modèles (UNIT_MODELS / BUILDING_MODELS / SANCTUARY_MODELS) → js3d/models.js
 * (chargé avant ce fichier). Ici, uniquement les caches runtime. */
const loadedModels = {};                // creatureId -> { scene, animations, def }
const loadedBuildingModels = {};        // defId -> { scene, def } ; sanctuaire: clé 'sanc_<faction>'

let selectables = [];                 // groupes raycastables (unités, bâtiments, sanctuaires)

/* Sol, route, décor, horizon, ciel et brouillard : js3d/terrain3d.js (terrain procédural par faction, reconstruit
 * à chaque partie par ensureTerrain(world), appelé depuis syncScene). Ici : uniquement le PLAN DE PICK invisible. */
let hemiLight = null;

function init3D(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = stage = new THREE.Scene();
  scene.background = null;                                            // ciel : dégradé posé par ensureTerrain (biomes)
  scene.fog = new THREE.Fog(new THREE.Color('#c9d7e3'), 70, 210);    // couleur/portée recalées par ensureTerrain

  camera = new THREE.PerspectiveCamera(44, VW / VH, 0.5, CAM_FAR);

  // lumières
  hemiLight = new THREE.HemisphereLight(0xbcd2ff, 0x5a5a3a, 0.85);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xfff2d6, 0.95);
  sunLight.position.set(-26, 44, 22); sunLight.castShadow = true;
  // Ombres : boîte calée sur la zone JOUABLE (couloir + zones de construction + lisière de décor), carte 2:1
  // (le champ est ~2× plus long que profond) → même densité de texels qu'avant en X, meilleure en Z.
  sunLight.shadow.mapSize.set(2048, 1024);
  const sc = sunLight.shadow.camera; sc.left = -MAP_WORLD_W / 2 - 12; sc.right = MAP_WORLD_W / 2 + 12; sc.top = MAP_WORLD_D_HALF + 10; sc.bottom = -MAP_WORLD_D_HALF - 10; sc.near = 1; sc.far = 140;
  scene.add(sunLight); scene.add(sunLight.target);

  // PLAN DE PICK : plat (y=0), invisible, large. pickGround() raycaste dessus → la pose des bâtiments et la visée
  // des sorts ignorent le relief décoratif du terrain (qui n'existe de toute façon que hors de la zone jouable).
  groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ visible: false }));
  groundMesh.rotation.x = -Math.PI / 2; groundMesh.name = 'pickPlane';
  scene.add(groundMesh);

  resize3D(window.innerWidth, window.innerHeight);
}

/* Model files, fetched on demand (docs/08 « Chargement des modèles »): only the pantheons of the current game, the first
 * ones needed first. A model's `need` is the lowest rank that shows it: 1 = sanctuary, buildings and Mortel creatures, without
 * which a game does not start (modelsReady) ; the rest comes during the game, and replaces the lower tier standing in for it. */
const MODELS_AT_ONCE = 6;               // parallel downloads
const TIER_NEED = { mythique: 3, mythologique: 5, legendaire: 7 };
const modelFiles = new Map();           // url → { url, fac, need, uses, gltf, done } : a file shared by several ranks is fetched and parsed once
const modelKeysAsked = new Set();
let gltfLoader = null, modelsLoading = 0, modelFactions = [];
const factionPrefix = (fid) => fid.slice(0, 3);                     // olympe → oly : prefix of its creatures and buildings (js/data.js)

function wantModel(fac, need, key, def, use) {
  if (modelKeysAsked.has(key)) return;
  modelKeysAsked.add(key);
  let f = modelFiles.get(def.url);
  if (!f) modelFiles.set(def.url, f = { url: def.url, fac: fac, need: need, uses: [], gltf: null, done: false, started: false });
  f.need = Math.min(f.need, need);
  if (f.gltf) use(f.gltf); else f.uses.push(use);
}
/* Asks for the models of these pantheons, up to the rank `upTo` (all of them by default). Asking twice is free. */
function requestModels(factions, upTo) {
  if (!THREE.GLTFLoader) return;
  upTo = upTo || 7;
  const prefixes = factions.map(factionPrefix), of = (id) => prefixes.indexOf(id.split('_')[0]);
  const unit = (fac, need, id, key, def) => {
    if (need <= upTo) wantModel(fac, need, key, def, (gltf) => { prepareUnitScene(gltf.scene); loadedModels[key] = { scene: gltf.scene, animations: gltf.animations, def: def }; invalidateUnits(id); });
  };
  const building = (fac, need, key, def, then) => { if (need <= upTo) wantModel(fac, need, 'b:' + key, def, (gltf) => { paintPlot(gltf.scene); loadedBuildingModels[key] = { scene: gltf.scene, def: def }; then(key); }); };
  for (const id in UNIT_MODELS) {
    const base = UNIT_MODELS[id], i = of(id); if (i < 0) continue;   // neu_* : animals of the gallery, never in a game
    const fac = factions[i];
    unit(fac, 1, id, id, base);
    for (const rk in base.ranks) unit(fac, TIER_NEED[rk], id, id + '@' + rk, unitModelDef(base, rk));                 // par PALIER (hérite de la base)
    for (const n in base.byRank) unit(fac, +n, id, id + '#' + n, unitModelDef(base, tierOfRank(+n), +n));             // par RANG 1-7 (par-dessus son palier)
  }
  for (const id in BUILDING_MODELS) {
    const d = BUILDING_MODELS[id], i = of(id); if (i < 0) continue;
    building(factions[i], 1, id, d, invalidateBuildings);
    for (const tier in d.tiers) building(factions[i], TIER_NEED[tier] || 1, id + '@' + tier, d.tiers[tier], invalidateBuildings);   // variantes par palier (Sphinx)
  }
  for (const fac of factions) if (SANCTUARY_MODELS[fac]) building(fac, 1, 'sanc_' + fac, SANCTUARY_MODELS[fac], invalidateSanctuaires);
  for (const fac of factions) if (LAND_MODELS[fac]) wantModel(fac, 1, 'land_' + fac, LAND_MODELS[fac], (gltf) => Land3D.props(fac, gltf.scene));
  for (const fac of factions) if (POWER_MODELS[fac]) wantModel(fac, 1, 'powers_' + fac, POWER_MODELS[fac], (gltf) => Powers3D.props(gltf.scene));
  for (const fac of factions) if ((POWER_MODELS[fac] || {}).harmony) wantModel(fac, 1, 'harmony_' + fac, POWER_MODELS[fac].harmony, (gltf) => Powers3D.props(gltf.scene));   // docs/01
  for (const fac of factions) { const L = (POWER_MODELS[fac] || {}).beasts; for (const k in L) wantModel(fac, 1, 'beast_' + k, L[k], (gltf) => { prepareUnitScene(gltf.scene); Powers3D.beast(k, gltf, L[k]); }); }
  pumpModels();
}
/* A new game: its two pantheons go to the head of the queue. */
function loadGameModels(factions, upTo) { modelFactions = factions; requestModels(factions, upTo); }
const gameModelsNeeded = () => [...modelFiles.values()].filter((f) => f.need <= 1 && modelFactions.includes(f.fac));
function modelsReady() { return gameModelsNeeded().every((f) => f.done); }
function modelsProgress() { const l = gameModelsNeeded(); return l.length ? l.filter((f) => f.done).length / l.length : 1; }

function pumpModels() {
  gltfLoader = gltfLoader || new THREE.GLTFLoader();
  const late = (f) => (modelFactions.includes(f.fac) ? 0 : 10) + f.need;
  while (modelsLoading < MODELS_AT_ONCE) {
    let f = null;
    for (const c of modelFiles.values()) if (!c.started && (!f || late(c) < late(f))) f = c;
    if (!f) return;
    f.started = true; modelsLoading++;
    const end = () => { f.done = true; f.uses = []; modelsLoading--; pumpModels(); };
    gltfLoader.load(f.url,
      (gltf) => { f.gltf = gltf; try { for (const use of f.uses) use(gltf); } finally { end(); } },
      undefined,
      () => { MFReport.send('modele', f.url, ''); console.warn('Myths Fight: modèle non chargé', f.url, '(servir via http, pas file://)'); end(); });   // repli procédural
  }
}
/* Créatures = meshes low-poly « shell soup » hand-editées (greffes, fills, recombinaisons) : leurs normales sont peu fiables ->
 * matériaux DOUBLE-FACE pour qu'aucune face (normale inversée ou paroi) ne disparaisse par backface culling (sinon « trous »). */
function prepareUnitScene(root) {
  root.traverse(function (o) {
    if (!o.isMesh) return;
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) if (mat) {
      mat.side = THREE.DoubleSide;
      // Le rendu sort en linéaire. Garder les couleurs du JPEG 2K sans réencoder le fichier.
      if (mat.userData.mfDisplayTexture && mat.map && renderer.outputEncoding === THREE.LinearEncoding) mat.map.encoding = THREE.LinearEncoding;
    }
  });
}
/* A creature's model has just arrived: its units drawn with a stand-in (lower tier or simple shapes) are built again. */
function invalidateUnits(creatureId) { War3D.each(() => {
  for (const [id, o] of U3) {
    const u = o.group.userData.simRef;
    if (!u || u.creatureId !== creatureId || o.modelKey === bestModelKey(creatureId, u.rank, u.rankNum)) continue;
    scene.remove(o.group); U3.delete(id);
  }
}); }
/* Men without weapons (`unarmed`, js3d/models.js): the volunteers of the trials of Khemet, and the soldier who is given the jar of Hapy. And the disciple of the trial of Agni. Their file is only fetched for these trials, from the first image on. */
const BARE = ['offrandes', 'crosse', 'feux'], bearersOf = (w) => { const F = w.feat, l = []; if (w.pails) l.push(w.pails.who); if (w.jar) l.push(w.jar.vol, w.jar.who); if (F && BARE.includes(F.kind)) l.push(F.who); return l; };
function wantUnarmed(w) {
  if (!w.pails && !w.jar && !(w.feat && BARE.includes(w.feat.kind))) return;
  const V = w.feat && FEATS[w.feat.kind].who, id = V ? V.ref : BUILDING_DEFS[PAILS.who].creatureId, key = id + '@unarmed', def = unarmedModelDef(UNIT_MODELS[id]); if (!def || modelKeysAsked.has(key)) return;
  wantModel(CREATURES[id].faction, 1, key, def, (gltf) => { prepareUnitScene(gltf.scene); loadedModels[key] = { scene: gltf.scene, animations: gltf.animations, def: def }; }); pumpModels();
}
/* The model of this unit when its hands are empty, '' for every other one. */
function bareKey(w, u) { const key = u.creatureId + '@unarmed'; return loadedModels[key] && (u.rankNum || 1) === 1 && bearersOf(w).includes(u) ? key : ''; }
const bestModelKey = (creatureId, rank, rankNum) => unitModelKeys(creatureId, rank, rankNum).find((k) => loadedModels[k]);

/* Modèle chargé après coup : purge les instances bâties en repli procédural
 * pour qu'elles soient reconstruites avec le vrai modèle au prochain syncScene. */
function invalidateBuildings(key) { const defId = key.split('@')[0]; War3D.each(() => {
  for (const [id, o] of B3) {
    const ref = o.base && o.base.userData && o.base.userData.simRef;
    if (ref && ref.defId === defId) { scene.remove(o.group); B3.delete(id); }
  }
}); }
function invalidateSanctuaires() { War3D.each(() => {
  for (const side of ['left', 'right']) if (sanc3[side]) scene.remove(sanc3[side].group);
  for (const k in sanc3) delete sanc3[k];
}); }

/* Instancie un modèle de bâtiment : clone, mise à l'échelle (def.height), pose au sol. */
function instBuildingModel(entry) {
  const clone = entry.scene.clone(true);
  if (entry.def.yaw) clone.rotation.y = entry.def.yaw;   // def.yaw = model authored with its front on another axis (e.g. Great Pyramid portal on Z → turned to face the road)
  let bb = new THREE.Box3().setFromObject(clone), sz = new THREE.Vector3(); bb.getSize(sz);
  clone.scale.setScalar((entry.def.height || 2.5) / (sz.y || 1));
  bb = new THREE.Box3().setFromObject(clone); clone.position.y = -bb.min.y;
  const g = new THREE.Group(); g.add(clone);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* Name of the graphics card, as the browser gives it. */
let _gpu = null;
function gpuName() { if (_gpu == null) try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); _gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)).slice(0, 120); } catch (e) { _gpu = ''; } return _gpu; }
function resize3D(w, h) {
  const usual = defaultZoom(VW);
  VW = w; VH = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  // Sur changement d'orientation/de taille, re-cale le zoom par défaut adapté au nouveau ratio tant que
  // le joueur n'a pas zoomé à la main → l'ouverture reste bien cadrée en portrait comme en paysage.
  // Sinon son zoom suit la nouvelle vue par défaut (téléphone tourné : ni trop près, ni trop loin).
  zoom = _zoomAuto ? defaultZoom(w) : clamp(zoom * defaultZoom(w) / usual, zoomMin(), zoomMax());
  applyInsets(); fitCamera(); clampPan(); fitCamera();
}
/* Screen edges covered by the HUD (CSS px): the view is centred in what is left between them. It is a shift of the
 * projection, so project() and pickGround() follow without knowing about it. */
let _insTop = 0, _insBottom = 0;
function setViewInsets(top, bottom) {
  if (Math.abs(top - _insTop) < 1 && Math.abs(bottom - _insBottom) < 1) return;
  _insTop = top; _insBottom = bottom; applyInsets(); clampPan(); fitCamera();
}
function applyInsets() { camera.setViewOffset(VW, VH, 0, (_insBottom - _insTop) / 2, VW, VH); }
function freeDepth() { return _visD * Math.max(0.3, 1 - (_insTop + _insBottom) / Math.max(1, VH)); }   // ground depth not covered by the HUD

function fitCamera() {
  const vfov = camera.fov * Math.PI / 180;
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  // The width asked for is the width shown, whatever the shape of the screen: a cap on the height here once froze the
  // zoom of every phone held upright (docs/07). What suits a tall screen belongs to defaultZoom.
  const dist = (zoom / 2) / Math.tan(hfov / 2);
  _visW = zoom;
  setHaze(dist);
  // PROFONDEUR sol visible (axe Z) : la caméra plonge au pitch → le champ vertical (vfov) couvre, projeté au
  // sol, une bande [near, far] d'autant plus PROFONDE que la plongée est rasante. Sert au clamp du pan vertical.
  // Le sommet de l'image regarde plus à l'horizontale (élévation pitch−vfov/2) → si quasi-horizon, on borne.
  const cot = a => Math.cos(a) / Math.sin(a);
  const hCam = dist * Math.sin(camPitch);              // hauteur caméra au-dessus du sol (cible en y=0)
  const elTop = camPitch - vfov / 2;                   // élévation du rayon « haut d'écran » (plus rasant)
  const far = elTop > 0.05 ? hCam * (cot(elTop) - cot(camPitch)) : MAP_WORLD_D_HALF * 4;   // profondeur au-delà de la cible
  const near = hCam * (cot(camPitch) - cot(camPitch + vfov / 2));                          // profondeur en deçà
  _visD = far + near;
  const horiz = dist * Math.cos(camPitch);             // orbite sphérique autour de la cible (yaw + pitch bornés)
  _camTarget.x = panX;
  _camTarget.z = panZ;
  _camBase.set(
    _camTarget.x + Math.sin(camYaw) * horiz,
    _camTarget.y + dist * Math.sin(camPitch),
    _camTarget.z + Math.cos(camYaw) * horiz
  );
}
/* The haze of the horizon. A tall screen sees the same width from much further away: past HAZE_FROM, haze and far plane step back with the camera. */
const HAZE_FROM = 90, CAM_FAR = 400, _haze = { near: 70, far: 210, back: 0 };
function setHaze(dist, near, far) {
  if (near) { _haze.near = near; _haze.far = far; }
  if (dist != null) _haze.back = camera.aspect < 1 ? Math.max(0, dist - HAZE_FROM) : 0;
  stage.fog.near = _haze.near + _haze.back; stage.fog.far = _haze.far + _haze.back;
  if (Math.abs(camera.far - CAM_FAR - _haze.back) > 0.01) { camera.far = CAM_FAR + _haze.back; camera.updateProjectionMatrix(); }
}
// fait pivoter la caméra (radians) autour de la cible ; angles bornés pour garder le couloir lisible
function orbitCamera(dYaw, dPitch) {
  War3D.release();
  camYaw += dYaw;   // rotation est-ouest LIBRE (360°) — sin/cos gèrent n'importe quel angle
  camPitch = clamp(camPitch + dPitch, CAM_PITCH_MIN, CAM_PITCH_MAX);
  fitCamera();
}
// How far the view may slide along the road: up to a Sanctuary in the middle of the screen. Near the widest zoom, where
// both bases already fit, the reach shrinks steadily to 0 so that zooming out brings the whole map back without a jump.
const SANCTUARY_PAN = wx(MAP_W - 20);
function maxPanX() { return clamp((ZOOM_MAX - _visW) * 2, 0, SANCTUARY_PAN) + (typeof WorkshopUI !== 'undefined' && WorkshopUI.on() ? _visW * 0.25 : 0); }   // « Rééquilibrage »: its panels cover both ends
const zoomMax = () => ZOOM_MAX * (War3D.on() ? 1.35 : 1);   // several roads: a wider view
const zoomMin = () => Math.min(ZOOM_MIN, laneWidth() * PORTRAIT_NEAR);
// Where a view of width `z` stops when it is framed FOR the player (start of a match, lessons): it looks at `x` but shows
// no more than 5 units past the end of the map. The player may then scroll further, up to maxPanX().
function framedPanX(x, z) {
  const max = Math.max(0, MAP_WORLD_W / 2 - z / 2 + 5);
  return clamp(x, -max, max);
}
// borne le pan : au Sanctuaire centré (X, maxPanX) et aux zones de construction (Z). Le pan vertical n'a d'effet que
// zoomé (profondeur visible < contenu) ; dézoomé, tout le couloir tient à l'écran → panZ revient à 0.
function clampPan() {
  if (War3D.on()) { const z = Math.max(0, MAP_WORLD_D_HALF - freeDepth() / 2 + 3); War3D.clampView(maxPanX(), z); return; }
  const maxPan = maxPanX();
  panX = clamp(panX, -maxPan, maxPan);
  const visDHalf = freeDepth() / 2, marginZ = 3;
  const maxPanZ = Math.max(0, MAP_WORLD_D_HALF - visDHalf + marginZ);
  panZ = clamp(panZ, -maxPanZ, maxPanZ);
}
function setZoom(z) { zoom = clamp(z, zoomMin(), zoomMax()); _zoomAuto = false; fitCamera(); clampPan(); fitCamera(); }   // refit: the clamp may have moved the view
// pan caméra : dxWorld le long du couloir (X), dzWorld en profondeur (Z, +Z = vers la caméra / bas d'écran)
function panCamera(dxWorld, dzWorld) { War3D.halt(); if (War3D.on() && camYaw) { const c = Math.cos(camYaw), s = Math.sin(camYaw), x = dxWorld, z = dzWorld || 0; dxWorld = x * c + z * s; dzWorld = z * c - x * s; }
  panX += dxWorld; if (dzWorld) panZ += dzWorld; clampPan(); fitCamera(); }
// Cadre sur le camp du joueur au démarrage (gauche pour J1, droite pour J2) ; le zoom par défaut est
// (re)calé sur le ratio courant pour une ouverture bien cadrée en portrait comme en paysage.
function resetCamera(side) { zoom = defaultZoom(VW); _zoomAuto = true; camYaw = 0; camPitch = CAM_PITCH_DEF; panZ = 0; fitCamera(); panX = framedPanX((side === 'right') ? wx(MAP_W - 20) : wx(20), zoom); clampPan(); fitCamera(); }
// vrai quand la vue peut glisser le long du couloir (faux au dézoom maximum : les deux bases sont déjà cadrées)
function canPan() { return maxPanX() > 1 || War3D.on(); }
// vrai quand la profondeur visible ne montre pas tout le contenu (→ le pan vertical a un effet, surtout zoomé)
function canPanV() { return War3D.on() || freeDepth() / 2 < MAP_WORLD_D_HALF - 1; }
// largeur monde visible — pour le pan tactile
function visibleWorldW() { return _visW; }
// profondeur sol réellement visible (axe Z) — pour la vitesse du pan vertical tactile
function visibleWorldD() { return _visD; }

/* --- Modèles : unités --- */
function auraRing(rank, scale) {
  const a = RANK_AURA[rank]; if (!a) return null;
  const ring = new THREE.Mesh(sharedG('rankRing', () => new THREE.RingGeometry(0.55, 0.85, 20)), emat(a, 0.5));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.scale.setScalar(scale);
  return ring;
}
/* First bone of `root` with this name, punctuation ignored (GLTFLoader drops the ':'), or null. */
function findBone(root, name, anyCase) {
  const norm = s => { const k = s.replace(/[^a-zA-Z0-9]/g, ''); return anyCase ? k.toLowerCase() : k; }, want = norm(name);
  let bone = null;
  root.traverse(n => { if (!bone && n.isBone && norm(n.name) === want) bone = n; });
  return bone;
}
function buildModelUnit(creatureId, side, rank, kind, rankNum, key) {   // key: another model than the one of its rank (bareKey)
  // modèle du RANG 1-7 s'il est déclaré (byRank, ex. Légion du Bia), sinon celui du PALIER (ex. Mythique → Myrmidon), sinon le modèle de base
  const M = loadedModels[key || bestModelKey(creatureId, rank, rankNum)];
  const g = new THREE.Group();
  const clone = THREE.SkeletonUtils.clone(M.scene);
  // def.rankScale (facultatif) = échelle propre à CE rang (croissance progressive, docs/03 règle 15) ; sinon l'échelle du palier.
  const def = M.def, sc = def.rankScale != null ? def.rankScale : RANK_SCALE[rank];
  // échelle (def.scale explicite, sinon calée sur def.height) + pose au sol + orientation
  let bb = new THREE.Box3().setFromObject(clone), szv = new THREE.Vector3(); bb.getSize(szv);
  clone.scale.setScalar(def.scale ? def.scale * sc : ((def.height || 2.6) * sc) / (szv.y || 1));
  // yOffsetRankScaled (volants qui réutilisent le MÊME modèle aux 3 rangs, ex. Corbeau d'Asgard) : l'altitude de vol suit
  //   l'échelle de rang (yOffset × RANK_SCALE) → le clip Death, qui descend de yOffset/scale en unités MODÈLE, finit
  //   PILE au sol à tous les rangs (sinon il s'enfoncerait de (sc−1)·yOffset au Mythique/Légendaire).
  bb = new THREE.Box3().setFromObject(clone); clone.position.y = -bb.min.y + (def.yOffset || 0) * (def.yOffsetRankScaled ? sc : 1);
  clone.rotation.y = (side === 'left' ? Math.PI / 2 : -Math.PI / 2) + (def.faceOffset || 0);   // faceOffset = corrige l'axe avant du modèle
  let soles = null;
  clone.traverse(function (m) {
    if (m.isMesh) m.castShadow = false;
    if (m.isSkinnedMesh && m.userData.mfSoles) {
      soles = { mesh: m, indices: m.userData.mfSoles, baseY: clone.position.y, until: 0 };
    }
  });
  g.add(clone);
  // anneau d'équipe (le modèle n'est pas teinté par camp) + aura de rang
  const ring = new THREE.Mesh(sharedG('teamRing', () => new THREE.RingGeometry(0.5, 0.72, 18)), emat(SIDE_COL[side].accent, 0.6));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
  const aura = auraRing(rank, 1); if (aura) g.add(aura);
  // mixer + une action par état d'animation (via la clip map)
  const mixer = new THREE.AnimationMixer(clone);
  const byName = {}; for (const c of M.animations) byName[c.name] = c;
  const actions = {};
  for (const state in M.def.clips) { const c = byName[M.def.clips[state]]; if (c) { const a = mixer.clipAction(c); a._dur = c.duration; actions[state] = a; } }
  // ===== RETARGETING D'ATTAQUE (combat-sync, docs/10) — POING DE LIGNÉE PARTAGÉ =====
  // (l'état initial est joué par le 1er switchAction, déclenché par updateUnit — cf. activeAction:null plus bas)
  // Contrat de synchro combat (cf. docs/10) : os de jet d'où NAÎT le projectile (position monde échantillonnée
  // au lancer). On résout le bone une fois ici (le clone est skinné) ; null si la créature n'a pas de launchBone.
  // ⚠️ GLTFLoader ASSAINIT les noms (retire ':' → 'mixamorig:RightHand' devient 'mixamorigRightHand') : on compare
  //    donc les noms NORMALISÉS (caractères non alphanumériques retirés) pour retrouver l'os quel que soit le rig.
  const launchBone = def.launchBone ? findBone(clone, def.launchBone) : null;
  // OS RACINE (Hips Mixamo) — sert à faire SUIVRE les éléments visuels (anneaux + HUD projeté) le déplacement
  //   root-motion du modèle pendant une capacité ANIM-DRIVEN (ex. Catapulter : le groupe est figé à wx(u.x) et
  //   c'est l'anim qui avance le corps). null si introuvable (rig non-Mixamo) → suivi désactivé, ancrage sim (avant).
  const rootBone = findBone(clone, 'mixamorighips', true);
  // CONTRAT « Rayon de l'œil » (combat-sync, docs/10) : os de TÊTE (inclinaison procédurale + origine du rayon) +
  //   ancre de l'ŒIL. Résolus UNE fois (clone skinné). Le rayon n'existe que pour le Cyclope myth/lég, mais l'os est
  //   résolu pour les 3 rangs (contrat hérité) — inerte tant que u.anim n'est pas 'cast'. Noms d'os NORMALISÉS (le
  //   GLTFLoader retire ':') comme launchBone. L'ancre d'œil est un Object3D enfant de l'os de tête, à un offset
  //   LOCAL constant (forward/up de la face, calculé depuis la pose de repos) → elle suit lacet + inclinaison.
  let headBone = null, eyeAnchor = null;
  if (def.beamHeadBone) {
    headBone = findBone(clone, def.beamHeadBone);
    if (headBone) {
      clone.updateWorldMatrix(true, true);
      // forward MONDE de la face au repos = direction du facing par défaut (baseYaw = ±π/2 + faceOffset), exprimée
      //   dans le repère LOCAL de l'os de tête (invariant rig-agnostique : marche gauche/droite, faceOffset inclus).
      const baseYaw = clone.rotation.y;
      const inv = headBone.getWorldQuaternion(new THREE.Quaternion()).invert();
      const fwd = new THREE.Vector3(Math.sin(baseYaw), 0, Math.cos(baseYaw)).applyQuaternion(inv);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(inv);
      const ms = clone.scale.x || 1;   // offset donné en unités MONDE → ÷ scale pour l'exprimer en LOCAL d'os
      const ef = (def.beamEyeForward != null ? def.beamEyeForward : 0.95) / ms;
      const eu = (def.beamEyeUp != null ? def.beamEyeUp : 0.15) / ms;
      eyeAnchor = new THREE.Object3D();
      eyeAnchor.position.copy(fwd.multiplyScalar(ef).add(up.multiplyScalar(eu)));
      headBone.add(eyeAnchor);
    }
  }
  const pitchAxis = def.beamPitchAxis === 'y' ? new THREE.Vector3(0, 1, 0)
    : def.beamPitchAxis === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  // ⚠️ État d'anim initial NON résolu (current/activeAction = null) : le PREMIER updateUnit force alors un
  //   switchAction(o, u.anim||'walk', u) qui applique la cadence correcte (clamp speed + walkRate). Si on
  //   initialisait current:'walk', updateUnit court-circuiterait switchAction (want===current) et la marche
  //   resterait au timeScale par défaut 1 (walkRate jamais appliqué) jusqu'à la 1re transition (bug : Cyclope
  //   rang 2/3 marchait trop vite au spawn puis ralentissait après le 1er throw/idle/attaque).
  const o = { group: g, kind: kind || 'bete', side: side, rank: rank, sc: sc, animated: true, mixer: mixer, actions: actions, activeAction: null, current: null, launchBone: launchBone,
    nockedArrow: clone.getObjectByName('NockedArrow'), soles: soles,
    // suivi visuel root-motion (cf. updateUnit) : os racine + anneaux au sol à décaler + position VISUELLE (coords sim)
    rootBone: rootBone, rings: [ring, aura].filter(Boolean), throwBase: null, vx: null, vy: null,
    // « Rayon de l'œil » : os de tête (pitch procédural), ancre de l'œil (origine du rayon), axe/sens de pitch,
    //   échelle du modèle (pour les rayons de l'œil / offsets monde). beamPitchDeg = magnitude résolue à la 1re
    //   frame de cast depuis u.capacites (foi data.js), mise en cache. Cf. updateUnit (pitch) + buildBeam (origine).
    headBone: headBone, eyeAnchor: eyeAnchor, beamPitchAxis: pitchAxis, beamPitchSign: (def.beamPitchSign || 1),
    beamPitchDeg: null, modelScale: (clone.scale.x || 1),
    // walkRate = calibration anti foot-sliding (cf. switchAction) : multiplicateur de la cadence de marche
    //   propre à CETTE créature/CE rang (défaut 1 → cadence inchangée). Reporté depuis def.walkRate.
    //   walkRateRankScaled : modèle UNIQUE réutilisé aux 3 rangs (pas de `ranks:`) → la foulée-monde grandit avec RANK_SCALE,
    //   donc la cadence anti-glissement se divise par sc (sinon le Légendaire patine ×1,7). Ex. créatures d'Asgard (docs/10).
    walkRate: (def.walkRate || 1) / (def.walkRateRankScaled ? sc : 1),
    // orientation : `model` = mesh tourné (≠ groupe), `baseYaw` = facing par défaut vers l'ennemi (restauré hors lancer),
    //   `faceOffset` = correction d'axe avant du modèle (reportée quand on vise une cible — cf. Catapulter).
    model: clone, baseYaw: clone.rotation.y, faceOffset: (def.faceOffset || 0) };
  if (def.ghost || def.flames) attachUnitFx(o, def);
  return o;
}
/* EFFETS PORTÉS par un modèle (docs/10), déclarés dans js3d/models.js. Purement visuels.
 *   ghost: { model, scale, back, up, color, opacity, lag, hide } = double translucide d'un autre modèle, dressé derrière l'unité, qui
 *     répète ses gestes (Böðvarr Bjarki : l'ours de fumée). `model` = clé de loadedModels aux mêmes clips ; `hide` = os effacés (armes).
 *   flames: { radius, height, color, core } = cercle de flammes au sol (Brynhild). */
// Fumée : contour plus dense que le centre, volutes qui montent, pieds dissous. Une passe de profondeur (smokeDepth) garde une seule épaisseur.
function smokeMaterial(color) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0, depthWrite: false, skinning: true });
  m.userData.u = { uT: { value: 0 }, uCol: { value: new THREE.Color(color) } };
  m.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'varying float vRim; varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' +
      'vRim = 1.0 - abs(dot(normalize(transformedNormal), normalize(-mvPosition.xyz))); vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying float vRim; varying vec3 vW; uniform float uT; uniform vec3 uCol;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      'float w = sin(vW.y * 3.1 - uT * 2.3 + sin(vW.x * 2.7 + uT) * 1.4) * 0.5 + 0.5; w = mix(w, sin(vW.y * 7.3 - uT * 3.7 + vW.z * 4.0 + vW.x * 3.0) * 0.5 + 0.5, 0.35);' +
      'float a = (0.68 + 0.32 * smoothstep(0.1, 0.8, vRim)) * (0.66 + 0.34 * w) * smoothstep(0.1, 1.9, vW.y);' +
      'gl_FragColor = vec4(uCol * (0.6 + 0.8 * vRim), opacity * a);');
  };
  return m;
}
// Flammes : langues qui montent et se déchirent, rouge sombre en haut, cœur clair en bas.
function flameMaterial(color, core, alpha, seed) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: alpha }, uS: { value: seed }, uCol: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec2 vUv; uniform float uT, uA, uS; uniform vec3 uCol, uCore;',
      'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float n(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, w), b = mod(i.x + 1.0, w);',
      '  return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), f.x), mix(h(vec2(a, i.y + 1.0)), h(vec2(b, i.y + 1.0)), f.x), f.y); }',
      'void main() {',
      '  float x = vUv.x + uT * 0.06, y = vUv.y;',   // the ring turns slowly
      '  float a = n(vec2(x * 14.0 + uS, y * 1.6 - uT * 1.9), 14.0) * 0.62 + n(vec2(x * 32.0 + uS, y * 3.4 - uT * 3.3), 32.0) * 0.38;',
      '  float d = a * 1.25 - y;',
      '  float k = smoothstep(0.0, 0.16, d); if (k < 0.01) discard;',
      '  vec3 c = mix(uCol * 0.75, uCol, smoothstep(0.0, 0.25, d)); c = mix(c, uCore, smoothstep(0.3, 0.75, d));',
      '  gl_FragColor = vec4(c, k * uA * (1.0 - 0.45 * y) * smoothstep(0.0, 0.05, y));',
      '}'].join('\n') });
}
let _smokeDepth = null;
const smokeDepth = () => _smokeDepth || (_smokeDepth = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, skinning: true }));
function attachUnitFx(o, def) {
  if (def.ghost && loadedModels[def.ghost.model]) {
    const G = def.ghost, M = loadedModels[G.model], c = THREE.SkeletonUtils.clone(M.scene), actions = {}, hide = [];
    const m = smokeMaterial(G.color), skins = [];
    c.traverse(function (n) {
      if (n.isMesh) { n.material = Array.isArray(n.material) ? n.material.map(function () { return m; }) : m; n.castShadow = false; n.userData.unitFx = true; n.frustumCulled = false; n.renderOrder = 3; if (n.isSkinnedMesh) skins.push(n); }
      if (n.isBone && (G.hide || []).indexOf(n.name) >= 0) hide.push(n);
    });
    for (const n of skins) {
      const d = new THREE.SkinnedMesh(n.geometry, smokeDepth()); d.bind(n.skeleton, n.bindMatrix);
      d.position.copy(n.position); d.quaternion.copy(n.quaternion); d.scale.copy(n.scale);
      d.userData.unitFx = true; d.frustumCulled = false; d.renderOrder = 2; n.parent.add(d);
    }
    const k = G.scale / o.modelScale;   // enfant du modèle : hérite de son orientation et de son échelle
    c.scale.setScalar(k); c.position.set(0, (G.up || 0) / o.modelScale, -(G.back || 0) / o.modelScale);
    o.model.add(c);
    const mixer = new THREE.AnimationMixer(c), clips = Object.assign({}, UNIT_MODELS[G.model.split('@')[0]].clips, M.def.clips);
    for (const st in clips) { const cl = M.animations.find(function (a) { return a.name === clips[st]; }); if (cl) { actions[st] = mixer.clipAction(cl); actions[st]._dur = cl.duration; } }
    o.ghost = { mixer: mixer, actions: actions, active: null, mat: m, max: G.opacity, lag: G.lag || 0, hide: hide, root: c };
  }
  if (def.flames) {
    const F = def.flames;   // two open cylinders, flame tongues cut in the shader
    o.flames = [[1, 1, 0.9], [0.86, 0.7, 0.75]].map(function (d, i) {
      const geo = sharedG('flame' + F.radius + '_' + F.height + '_' + i, () => new THREE.CylinderGeometry(F.radius * d[0] * 0.93, F.radius * d[0], F.height * d[1], 40, 6, true).translate(0, F.height * d[1] / 2, 0));
      const f = new THREE.Mesh(geo, flameMaterial(F.color, F.core, d[2], i * 3.7));
      f.position.y = 0.03; f.renderOrder = 2; o.group.add(f); return f;
    });
  }
}
const GHOST_FADE = 0.15;
function updateUnitFx(o, dt, dead) {
  if (o.ghost) {
    const G = o.ghost, st = o.current, act = G.actions[st] || G.actions.idle, src = o.activeAction;
    if (act && src && act !== G.active) {
      if (G.active) G.active.fadeOut(GHOST_FADE);
      act.reset(); act.setEffectiveWeight(1); if (G.active) act.fadeIn(GHOST_FADE); act.play(); act.timeScale = 0; G.active = act;
    }
    if (G.active && src) {   // même instant du geste que l'unité, avec un léger retard de fumée
      const f = src.time / (src._dur || 1) - (dead || st === 'attack' ? 0 : G.lag);
      G.active.time = (dead ? Math.min(1, f) : ((f % 1) + 1) % 1) * G.active._dur;
    }
    G.mixer.update(dt);
    for (const b of G.hide) b.scale.setScalar(1e-4);
    const goal = dead || o.petrified ? 0 : G.max * (0.86 + 0.14 * Math.sin(o.mixer.time * 2.1));
    G.mat.opacity += (goal - G.mat.opacity) * Math.min(1, dt * 3);
    G.mat.userData.u.uT.value = o.mixer.time;
    G.root.visible = G.mat.opacity > 0.01;
  }
  if (o.flames) for (const f of o.flames) { f.visible = !dead && !o.petrified; f.material.uniforms.uT.value = o.mixer.time; }
}
// TRAIT D'ATALANTE (combat-sync, docs/10 & 14 §9.2) : fraction du clip 'Attack' où l'on FIGE l'arc bandé pendant la VISÉE
//   ('aim'). Juste avant la décoche (releaseFrac 0,62 du contrat modèle) → tension max, corde tirée. Purement RENDU.
const AIM_DRAW_FRAC = 0.5;
// DÉFENSE ULTIME — MARCHE EN FORMATION (docs/07, docs/14 §9.1). Le Myrmidon (rang mythique d'oly_hoplite) porte
//   4 clips de pas chassé directionnels (braceWalkF/B/L/R) EN PLUS de 'brace'. Quand le carré AVANCE, l'escorte
//   ne doit pas glisser : on choisit le clip selon la direction de déplacement MESURÉE, exprimée dans le repère
//   de l'escorte (elle regarde radialement DEHORS depuis le chef). Repli en cascade si les clips manquent
//   (Hoplite mortel / Champion légendaire ne les ont pas) — cf. switchAction.
const BRACE_WALK = { braceWalkF: 1, braceWalkB: 1, braceWalkL: 1, braceWalkR: 1 };
// Seuil « immobile » en unités MONDE/s (vitesse lissée) : sous ce seuil l'escorte tient la ligne statique ('brace').
//   Un carré qui avance donne ~0.6–0.9 u-monde/s (vitesse ralentie × MAP.sx) ; 0.2 sépare franchement l'arrêt du pas.
const BRACE_MOVE_EPS = 0.2;
// Choisit le pas chassé d'une escorte selon sa vitesse MONDE lissée (o.velSX/velSY en sim/s → ×MAP) projetée sur son
//   facing EFFECTIF (dehors OU vers la cible). Octant à plus grande |composante| : avant/arrière (F/B) vs gauche/droite
//   (L/R). Repère Mixamo : gauche du perso = +X local → Gauche_monde = (fz, -fx). Immobile ou pas d'axe → 'brace'.
//   Le facing effectif DOIT coïncider avec la rotation du modèle (contrat de regard, docs/01) : cible acquise
//   (u.faceTgt) → vecteur de regard sim (u.faceX/Y) ; sinon radial DEHORS depuis le chef (trou central quand squareOn).
function pickBraceWalk(o, u) {
  const mWX = (o.velSX || 0) * MAP.sx, mWZ = (o.velSY || 0) * MAP.sz;   // déplacement monde (échelles X≠Z)
  if (Math.hypot(mWX, mWZ) < BRACE_MOVE_EPS) return 'brace';           // tenue de ligne à l'arrêt
  let fxw, fzw;
  if (u.faceTgt) { fxw = (u.faceX || 0) * MAP.sx; fzw = (u.faceY || 0) * MAP.sz; }   // cible acquise → regard sim
  else { const L = u.squadLeaderRef; fxw = (u.x - L.x) * MAP.sx; fzw = (u.y - L.y) * MAP.sz; }   // sinon radial dehors
  const r = Math.hypot(fxw, fzw); if (r < 1e-4) return 'brace';        // pas d'axe (escorte au trou central sans cible)
  const fx = fxw / r, fz = fzw / r;
  const fwd = mWX * fx + mWZ * fz;                                     // + = vers l'avant (regard), − = arrière
  const lft = mWX * fz - mWZ * fx;                                     // + = vers SA gauche, − = vers SA droite
  if (Math.abs(fwd) >= Math.abs(lft)) return fwd >= 0 ? 'braceWalkF' : 'braceWalkB';
  return lft >= 0 ? 'braceWalkL' : 'braceWalkR';
}
// Cadence des clips de pas chassé (anti foot-sliding) : MÊME mécanique que 'walk' (clamp(speed/18) × walkRate), mais
//   pilotée par la vitesse RÉELLE mesurée — le carré est ralenti (slowMul) donc u.speed surestimerait la cadence.
//   ⚠️ Les clips braceWalk ont leur PROPRE foulée (≠ 'Walk') : calibration fine du sliding = lot séparé (harnais ToeBase).
function braceWalkRate(o) {
  return clamp(Math.hypot(o.velSX || 0, o.velSY || 0) / 18, 0.6, 2.2) * (o.walkRate || 1);
}
// ROTATION VISUELLE DOUCE DU FACING (contrat de regard, docs/01/07) : le regard d'une unité peut basculer d'un pas à
//   l'autre (cible acquise ↔ direction de marche ↔ radial du carré). On INTERPOLE le yaw vers sa cible par le plus court
//   chemin, borné par une vitesse de rotation en rad/s → pas de « claquement ». Purement RENDU (aucune incidence sim).
//   Les poses VERROUILLÉES (charge/cast/throw/enlacement) gardent le calage INSTANTANÉ (elles pilotent un effet calé).
const YAW_TURN_RATE = 9;   // rad/s (~515°/s) : un demi-tour (π) se joue en ~0,35 s
function approachYaw(cur, tgt, maxStep) {
  let d = tgt - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));   // repli sur [-π, π] → plus court chemin
  if (!(maxStep > 0) || Math.abs(d) <= maxStep) return tgt;
  return cur + (d > 0 ? maxStep : -maxStep);
}
// Machine d'états : fondu enchaîné vers le clip correspondant à u.anim
function switchAction(o, want, u) {
  // TRAIT D'ATALANTE : deux états réutilisent le MÊME clip 'attack' (tir à l'arc), gérés explicitement AVANT le garde
  //   d'égalité d'action générique (qui empêcherait la reconfiguration aim→trait sur la même action) :
  //   - 'aim'   : arc BANDÉ figé (visée) — clip 'attack' mis en pause à AIM_DRAW_FRAC (phase de tension) ;
  //   - 'trait' : DÉCOCHE — clip 'attack' joué UNE fois à sa durée naturelle (= verrou sim u.traitLock = cap.duration),
  //               la flèche part à releaseFrac × duration (spawnTraitArrow). clampWhenFinished gèle la dernière frame.
  if (want === 'aim' || want === 'trait') {
    const act = o.actions.attack || o.actions.idle || o.actions.walk;
    if (!act) return;
    if (o.activeAction && o.activeAction !== act) o.activeAction.fadeOut(0.12);
    act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.timeScale = 1;
    if (want === 'aim') { act.time = AIM_DRAW_FRAC * (act._dur || 1.6); act.paused = true; }   // arc bandé, figé
    else { act.paused = false; act.time = 0; }                                                  // décoche : joue depuis le début
    act.setEffectiveWeight(1); act.play();
    o.activeAction = act;
    return;
  }
  // 'cast' (Rayon de l'œil) n'a PAS de clip dédié : on tient la pose IDLE figée (le corps reste planté, seule la
  //   TÊTE s'incline par procédure — cf. updateUnit). Sans ce repli, le fallback walk/idle ferait MARCHER sur place
  //   le Cyclope pendant la canalisation.
  // 'brace' (Synaspismos, docs/14 §9.1) = TENUE DE LIGNE : clip 'Brace' (boucle « mur planté », cadence naturelle).
  //   Fallback propre sur IDLE si la créature n'a pas de clip Brace (porteur sans GLB régénéré → il reste planté,
  //   ne MARCHE pas sur place). Passe par la voie générique en boucle ci-dessous (LoopRepeat, timeScale 1).
  // Pas chassé de formation (braceWalkF/B/L/R) : repli en CASCADE braceWalkX → brace → idle → walk (une créature
  //   sans ces clips, Hoplite/Champion, ne casse rien — elle retombe sur la tenue de ligne puis idle).
  // 'shieldWalk' (Champion d'Arès qui avance en carré, docs/10 & 14 §9.1) = MARCHE aspis LEVÉ au-dessus de la tête
  //   (anti-aérien PUREMENT VISUEL). Repli PROPRE sur 'walk' tant que le clip ShieldWalk n'est pas dans le GLB (item
  //   Blender différé) → le Champion marche normalement, rien ne casse. Même motif que 'brace' → 'idle'.
  const next = (want === 'cast' ? (o.actions.idle || o.actions.walk)
    : want === 'brace' ? (o.actions.brace || o.actions.idle || o.actions.walk)
    : want === 'shieldWalk' ? (o.actions.shieldWalk || o.actions.walk || o.actions.idle)
    : BRACE_WALK[want] ? (o.actions[want] || o.actions.brace || o.actions.idle || o.actions.walk)
    : o.actions[want]) || o.actions.walk || o.actions.idle;
  // Polyphème's 'throw' and 'attack' share one clip: that switch must still be configured (LoopOnce ↔ LoopRepeat).
  const same = next === o.activeAction;
  if (!next || (same && want !== 'throw' && o.current !== 'throw')) return;
  next.reset();
  // CATAPULTER (combat-sync, docs/10) — HANDOFF SANS POP. Le clip 'Throw' porte son ROOT-MOTION : pendant le geste,
  //   le modèle avance DANS le groupe (figé à wx(u.x)), pieds plantés. À la FIN, la sim RECALE u.x/u.y en avant (le
  //   groupe saute du même déplacement-monde que celui que l'anim a appliqué localement). Pour que le MONDE reste
  //   continu, on COUPE NET la transition throw→idle/walk (pas de crossfade) : sur la frame du recalage, le groupe
  //   saute de +Δ pendant que l'offset LOCAL du root retombe de +Δ à ~0 (Walk/Idle sont in-place) → somme constante.
  //   Un crossfade ici garderait l'offset local +Δ en fondu PENDANT que le groupe a déjà sauté → glissement arrière.
  const hardCut = (o.current === 'throw' && want !== 'throw');
  if (want === 'throw' || want === 'rally') {
    // Gestes PONCTUELS verrouillés par la sim : ils jouent UNE SEULE FOIS, à leur durée naturelle (timeScale 1) → le
    // clip cale exactement le verrou sim (throwLock = catapultDuration ; rallyLock = cap.duration, alignée sur la durée
    // RÉELLE du clip 'Rally'). clampWhenFinished gèle la dernière frame jusqu'à ce que la sim rende la main.
    //   'throw'  (Catapulter) : le clip porte son root-motion → coupe nette au retour (cf. hardCut ci-dessus).
    //   'rally'  (Appel aux armes, docs/14 §9.1) : la lance monte à la verticale ; l'escouade apparaît à l'APEX
    //            (releaseFrac × duration) — un LoopRepeat rejouerait le geste sous le verrou. In-place, pas de hardCut.
    next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; next.timeScale = 1;
  } else {
    next.setLoop(THREE.LoopRepeat, Infinity); next.clampWhenFinished = false;
    if (want === 'attack') next.timeScale = clamp((next._dur || 1) * u.atkSpeed, 0.7, 3);
    else if (want === 'walk' || want === 'shieldWalk') {
      // Cadence de marche ∝ vitesse de déplacement (heuristique globale). `walkRate` (défaut 1, donc
      // AUCUN effet pour la quasi-totalité des créatures) la corrige PAR CRÉATURE/RANG contre le FOOT
      // SLIDING : un modèle réutilisant un cycle Mixamo humanoïde mais mis à une grande échelle (Cyclope
      // ~4–5 m) a une vitesse-monde de pied au contact qui ne colle plus à sa vitesse de déplacement → ses
      // pieds patinent. On AJUSTE la cadence du clip (la vitesse de DÉPLACEMENT, pilotée par la sim, reste
      // IDENTIQUE) pour que la vitesse-monde du pied posé ≈ la vitesse-monde de locomotion. Pour les rangs
      // mythique/légendaire du Cyclope ce facteur RALENTIT (pied trop rapide) ; pour le mortel il l'accélère un
      // peu (clip à foulée courte). Cf. js3d/models.js (oly_geant) pour les valeurs et leur calibration.
      // ⚠️ `walkRate` est appliqué APRÈS le clamp(…,0.6,2.2) : un facteur < 1 doit pouvoir descendre sous la
      //    borne basse 0.6 (les rangs myth/légendaire visent ~0.32–0.39 absolu), sinon le clamp mangerait le
      //    ralentissement voulu ; un facteur > 1 (mortel) peut aussi dépasser 0.667 sans toucher au clamp.
      next.timeScale = clamp(u.speed / 18, 0.6, 2.2) * (o.walkRate || 1);
    }
    // Pas chassé de formation : même rate-fit que 'walk' mais sur la vitesse mesurée. Le rate-fit ne vaut QUE si le
    //   vrai clip braceWalk est présent ; en repli (brace/idle), cadence naturelle (timeScale 1).
    else if (BRACE_WALK[want]) next.timeScale = (next === o.actions[want]) ? braceWalkRate(o) : 1;
    else next.timeScale = 1;
  }
  if (hardCut) {
    // Coupe nette : on arrête immédiatement 'Throw' (son offset root cesse d'être appliqué) et on démarre la
    // cible à plein poids le MÊME frame que le saut de groupe → continuité monde (ni pop avant, ni glissement arrière).
    if (o.activeAction) o.activeAction.stop();
    next.setEffectiveWeight(1); next.play();
  } else if (o.activeAction && !same) {
    o.activeAction.fadeOut(0.15);
    next.fadeIn(0.15).play();
    if (o.soles) o.soles.until = o.mixer.time + 0.15;
  } else {
    // Premier état (spawn) : aucune action active → on joue à plein poids sans fondu depuis le néant.
    next.setEffectiveWeight(1); next.play();
  }
  o.activeAction = next;
}

// Le fondu des rotations peut allonger la jambe d'appui entre deux poses
// calées au sol. Ne relever que le modèle pendant ce fondu, sans déplacer l'unité.
function groundBlendedPose(o) {
  const s = o.soles;
  o.model.position.y = s.baseY;
  if (o.mixer.time >= s.until) { s.until = 0; return; }
  o.group.updateMatrixWorld(true);
  let minY = 0;
  for (const i of s.indices) {
    s.mesh.boneTransform(i, _boneWorld).applyMatrix4(s.mesh.matrixWorld);
    minY = Math.min(minY, _boneWorld.y);
  }
  o.model.position.y -= minY;
}

function buildUnit(kind, side, rank, creatureId, rankNum, key) {
  if (loadedModels[creatureId]) { try { return buildModelUnit(creatureId, side, rank, kind, rankNum, key); } catch (e) { console.error('buildModelUnit a échoué, repli procédural:', e && e.message); } }
  const g = new THREE.Group();
  const t = SIDE_COL[side];
  if (kind === 'soldat') {
    g.add(box(0.22, 0.6, 0.22, '#2c2c33', -0.16, 0.3, 0));
    g.add(box(0.22, 0.6, 0.22, '#2c2c33', 0.16, 0.3, 0));
    g.add(box(0.62, 0.8, 0.42, t.cloak, 0, 1.0, 0));
    g.add(box(0.4, 0.4, 0.4, t.skin, 0, 1.6, 0));
    g.add(box(0.46, 0.22, 0.46, t.metal, 0, 1.86, 0));
    g.add(box(0.14, 0.34, 0.42, t.banner, 0, 2.08, 0));
    g.add(box(0.14, 0.62, 0.5, t.accent, 0.5, 1.05, 0));     // bouclier (devant = +x)
    g.add(box(0.08, 1.8, 0.08, '#cfd6de', 0.62, 1.2, 0));    // lance
  } else if (kind === 'archer') {
    g.add(box(0.4, 0.7, 0.34, '#cdae6a', 0, 0.55, 0));
    g.add(box(0.36, 0.36, 0.36, t.skin, 0, 1.18, 0));
    g.add(box(0.34, 0.2, 0.34, t.cloak, 0, 1.34, 0));        // capuche
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 10, Math.PI * 1.3), mat('#7a4a22'));
    bow.position.set(0.42, 0.95, 0); bow.rotation.y = Math.PI / 2; g.add(bow);
  } else { // bete (centaure)
    g.add(box(1.2, 0.5, 0.42, '#7a5230', 0, 0.7, 0));        // corps
    for (const lx of [-0.45, 0.45]) for (const lz of [-0.16, 0.16]) g.add(box(0.16, 0.5, 0.16, '#5a3c22', lx, 0.25, lz));
    g.add(box(0.5, 0.85, 0.4, t.cloak, 0.5, 1.35, 0));       // torse
    g.add(box(0.36, 0.36, 0.36, t.skin, 0.55, 1.85, 0));     // tête
    g.add(box(0.08, 1.4, 0.08, '#cfd6de', 0.72, 1.5, 0));    // lance
  }
  const sc = RANK_SCALE[rank];
  g.scale.setScalar(sc);
  if (rank === 'legendaire') { const crown = box(0.5, 0.18, 0.5, '#ffd24a', 0, 2.25, 0); g.add(crown); }
  const ring = auraRing(rank, 1); if (ring) g.add(ring);
  g.rotation.y = side === 'left' ? 0 : Math.PI;   // orienter vers l'ennemi
  g.traverse(o => { if (o.isMesh && o.geometry.type === 'BoxGeometry') o.castShadow = false; });
  return { group: g, kind: kind, side: side, rank: rank, sc: sc, phase: fxr() * 6.28 };
}

// ===== MORT JOUÉE EN JEU (docs/10) — purement RENDU, la sim a déjà retiré l'unité (déterminisme intact) =====
//   Death joué UNE fois (LoopOnce + clamp), tenu DEATH_HOLD s, puis le corps s'ENFONCE dans le sol en DEATH_SINK s et
//   est retiré (mixer arrêté + uncacheRoot ; géométries/matériaux PARTAGÉS avec le modèle chargé → non disposés).
let DEAD3 = [];
const DEATH_HOLD = 0.7, DEATH_SINK = 1.0, DEATH_MAX = 80;   // plafond de corps simultanés (bataille de masse)
function startDeath(o) {
  const act = o.animated && o.actions && o.actions.death;
  if (!act || o.petrified) return false;
  if (DEAD3.length >= DEATH_MAX) finishDeath(0);
  if (o.activeAction && o.activeAction !== act) o.activeAction.fadeOut(0.12);
  act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.timeScale = 1;
  act.setEffectiveWeight(1); act.fadeIn(0.12).play();
  if (o.soles) o.soles.until = o.mixer.time + 0.12;
  o.activeAction = act; o.current = 'death';
  if (o.rings) for (const r of o.rings) r.visible = false;   // anneau d'équipe / aura de rang : plus une unité active
  DEAD3.push({ o: o, t: 0, dur: act._dur || 1, sink: null });
  return true;
}
function finishDeath(i) {
  const o = DEAD3[i].o;
  scene.remove(o.group); o.mixer.stopAllAction(); o.mixer.uncacheRoot(o.model);
  DEAD3.splice(i, 1);
}
function updateDying(dt) {
  const d0 = dt || 0;   // dt de sim : pause → les corps se figent aussi
  for (let i = DEAD3.length - 1; i >= 0; i--) {
    const d = DEAD3[i], o = d.o;
    o.mixer.update(d0); d.t += d0;
    if (o.ghost || o.flames) updateUnitFx(o, d0, true);
    if (o.soles && o.soles.until) groundBlendedPose(o);
    const ts = d.t - d.dur - DEATH_HOLD;
    if (ts <= 0) continue;
    if (d.sink == null) { const bb = new THREE.Box3().setFromObject(o.model); d.sink = Math.max(0.4, bb.max.y - o.group.position.y) + 0.1; }
    o.group.position.y = -d.sink * Math.min(1, ts / DEATH_SINK);
    if (ts >= DEATH_SINK) finishDeath(i);
  }
}

function updateUnit(o, u, t, dt) {
  const g = o.group;
  if (o.animated) {
    // STATUT PÉTRIFIÉ (docs/14 §7/§9.6) : l'unité vire PIERRE (matériaux gris) et se FIGE (le mixer n'avance
    //   plus → la pose reste gelée dans son geste). Détecté via le descripteur partagé statusFX(u) (lecture seule).
    const _sfx = (typeof statusFX === 'function') ? statusFX(u) : null;
    const petri = !!(_sfx && _sfx.statue);
    setPetrified3D(o, petri);
    // ENLACEMENT (constriction Python/Hydre, docs/14 §9.4) : entre deux morsures, le constricteur tient une POSE DE PRISE :
    //   le clip courant est RALENTI (0,18×). Quand il mord, il joue son attaque à pleine vitesse, vers celui qu'il mord.
    const gripping = !!(u.constrictLock && u.constrictTargets && u.constrictTargets.length) && u.anim !== 'attack';
    const arate = petri ? 0 : (gripping ? 0.18 : 1);
    if (o.mixer) o.mixer.update((dt || 0) * arate);   // gelé si statue ; ralenti si enlacement
    g.position.set(wx(u.x), 0, wz(u.y));
    if (o.soles && o.soles.until) groundBlendedPose(o);
    // VITESSE SIM LISSÉE (unités sim/s) — pilote le CHOIX et la CADENCE du pas chassé de formation (Défense ultime).
    //   Lissage exponentiel léger : absorbe l'à-coup du resserrement (updateSquad replace l'escorte d'un bloc à la bascule).
    if (o.pSimX == null) { o.pSimX = u.x; o.pSimY = u.y; o.velSX = 0; o.velSY = 0; }
    if (dt > 0) { o.velSX += ((u.x - o.pSimX) / dt - o.velSX) * 0.18; o.velSY += ((u.y - o.pSimY) / dt - o.velSY) * 0.18; }
    o.pSimX = u.x; o.pSimY = u.y;
    // TRAIT D'ATALANTE — VISÉE (combat-sync, docs/14 §9.2) : tant que ce tireur est la SOURCE du mode visée (flag client
    //   `u.aimingAbility`, posé par la couche UI — purement visuel), on FIGE l'arc bandé ('aim') au lieu de la pose sim
    //   (idle/walk/attack). Dès la décoche, la sim pose u.traitLock (u.anim='trait') → l'override s'efface de lui-même.
    let want = u.anim || 'walk';
    if (u.aimingAbility && !u.traitLock && !u.throwLock && !u.castLock && !u.chargeLock) want = 'aim';
    // GESTE DE REGARD PÉTRIFIANT (Méduse, wind-up combat-sync docs/10 & 14 §9.6) : la sim pose u.anim='gaze' pendant le
    //   verrou gazeLock → Méduse présente son visage (clip 'attack'). Le faisceau + la pétrification tombent à
    //   releaseFrac × duration (naissance du marqueur world.gazes) → la statue ne « tombe » jamais avant le regard.
    if (want === 'gaze') want = (!u.throwLock && !u.castLock && !u.chargeLock && !u.traitLock && !gripping) ? 'attack' : 'idle';
    // GESTE DE CRI / DE REGARD (Gorgones, docs/14 §9.6) — client-only : à la naissance d'un marqueur world.cries/gazes,
    //   syncScene arme o.gestureT ; tant qu'il court, Euryale/Méduse jouent leur clip 'attack' (cri lancé / regard projeté).
    //   Aucun verrou sim (≠ Rayon/Catapulter) → n'altère ni la position ni le timing de l'effet (déjà appliqué par la sim).
    if (o.gestureT > 0) {
      o.gestureT -= (dt || 0);
      if (!u.throwLock && !u.castLock && !u.chargeLock && !u.traitLock && !gripping) want = 'attack';
    }
    // DÉFENSE ULTIME (docs/14 §9.1) : peloton FORMÉ (carré resserré, u.squareOn). La SIM pose déjà l'état du Champion
    //   ('brace' à l'arrêt, 'shieldWalk' en avance : aspis LEVÉ au-dessus de la tête, anti-aérien PUREMENT VISUEL). Les
    //   ESCORTES, elles, reçoivent l'état neutre (walk/idle) de la sim → le renderer les convertit en tenue de ligne
    //   ('brace') à l'arrêt ou en pas chassé directionnel (braceWalkF/B/L/R) en mouvement, pour qu'elles ne glissent pas.
    const chiefFormed = !!(u.squad && u.squareOn);
    const escortFormed = !!(u.squadLeaderRef && !u.squadLeaderRef.dead && u.squadLeaderRef.squareOn);
    // Chef : shieldWalk/brace viennent de la sim ; ce repli (→ tenue plantée) ne joue que sur une frame de désync.
    if (chiefFormed && (want === 'walk' || want === 'idle')) want = 'brace';
    // Escorte : à l'arrêt → 'brace' (mur planté) ; en mouvement → pas chassé directionnel (braceWalkF/B/L/R) → ne glisse pas.
    else if (escortFormed && (want === 'walk' || want === 'idle')) want = pickBraceWalk(o, u);
    if (want !== o.current) { switchAction(o, want, u); o.current = want; }
    // Cadence du pas chassé rafraîchie chaque frame (la vitesse du carré varie) → évite un timeScale figé au 1er frame.
    else if (BRACE_WALK[o.current] && o.actions[o.current] && o.activeAction) o.activeAction.timeScale = braceWalkRate(o);
    // RECALAGE DE PHASE D'ATTAQUE (combat-sync, docs/10) : à CHAQUE coup sim (u.atkTimer rechargé), le clip Attack
    //   repart de 0 → la frame de contact (impactFrac × clip / timeScale) tombe pile sur le dégât différé
    //   (meleeImpactFrac × 1/atkSpeed), même si le cooldown réel ≠ 1/atkSpeed (slowAttack) ou après une dérive de boucle.
    if (o.current === 'attack' && o.activeAction === o.actions.attack && u.atkTimer > (o.prevAtkT || 0) + 1e-4) {
      // sim.js décompte déjà dt du délai de tir au premier tick. Pour un arc
      // avec flèche intégrée, la masquer au même instant que le départ du projectile.
      o.activeAction.time = o.nockedArrow ? (dt || 0) * arate * o.activeAction.timeScale : 0;
    }
    o.prevAtkT = u.atkTimer || 0;
    // SUIVI VISUEL DU ROOT-MOTION (docs/10) : pendant une capacité anim-driven (Catapulter), le groupe reste figé
    //   à wx(u.x) et c'est l'ANIM qui avance le corps (Hips). On reporte ce déplacement-MONDE net (a) sur les
    //   anneaux au sol (enfants du groupe → repère identité, donc position locale = delta monde) et (b) sur une
    //   position VISUELLE en coords sim (o.vx/o.vy, lue par le HUD via unitVis()), pour que barre de vie / jauges /
    //   cercle de sélection SUIVENT le Cyclope au lieu de rester au point de départ puis sauter au recalage final.
    if (o.rootBone && o.current === 'throw') {
      o.rootBone.updateWorldMatrix(true, false);
      o.rootBone.getWorldPosition(_rootWorld);
      if (!o.throwBase) o.throwBase = { x: _rootWorld.x, z: _rootWorld.z };   // baseline = pose de départ du clip → delta nul à la 1re frame
      const fwdX = _rootWorld.x - o.throwBase.x, fwdZ = _rootWorld.z - o.throwBase.z;
      for (const r of o.rings) { r.position.x = fwdX; r.position.z = fwdZ; }
      o.vx = u.x + fwdX / MAP.sx; o.vy = u.y + fwdZ / MAP.sz;                  // delta monde → delta sim (échelles X/Z distinctes)
    } else if (o.throwBase) {   // capacité terminée → recale les anneaux et la position visuelle sur la sim
      o.throwBase = null; o.vx = null; o.vy = null;
      for (const r of o.rings) { r.position.x = 0; r.position.z = 0; }
    }
    // ORIENTATION (contrat de regard, docs/01/07). On calcule un yaw CIBLE + un flag `snap` (pose instantanée), puis on
    //   l'applique — instantané pour les poses VERROUILLÉES qui pilotent un effet calé (throw/charge/cast/enlacement,
    //   pétrification), interpolé (approachYaw) sinon pour éviter le claquement. yaw = atan2(dxMonde, dzMonde)+faceOffset
    //   (wx/wz ont des échelles X≠Z ; généralise le ±π/2 de construction). PRIORITÉ : regards spéciaux verrouillés >
    //   escorte de carré SANS cible (radial dehors) > vecteur de regard par défaut u.faceX/faceY (cible acquise, y
    //   compris DERRIÈRE > déplacement effectif > base ennemie). `o.baseYaw` n'est plus qu'un repli si le vecteur est nul.
    if (o.model) {
      let targetYaw = null, snap = false;
      if (petri) {
        // PÉTRIFIÉ : figé dans son geste → on ne retouche plus le facing (aucune rotation lente sur une statue).
        targetYaw = null;
      } else if (want === 'throw' && u.throwTx != null) {
        const dxw = (u.throwTx - u.x) * MAP.sx, dzw = (u.throwTy - u.y) * MAP.sz;
        if (dxw || dzw) targetYaw = Math.atan2(dxw, dzw) + (o.faceOffset || 0);
        snap = true;
      } else if (u.chargeLock > 0 && (u.chargeUx || u.chargeUy)) {
        // CHARGE D'ARÈS (docs/14 §9.1, combat-sync) : le Champion FAIT FACE à l'axe de charge figé u.chargeUx/Uy.
        const dxw = u.chargeUx * MAP.sx, dzw = u.chargeUy * MAP.sz;
        if (dxw || dzw) targetYaw = Math.atan2(dxw, dzw) + (o.faceOffset || 0);
        snap = true;
      } else if (want === 'cast' && u.beamDir) {
        // RAYON DE L'ŒIL : corps figé FACE à la direction du rayon (beamDir figée au cast) → la tête pique dans l'axe.
        const dxw = u.beamDir.x * MAP.sx, dzw = u.beamDir.y * MAP.sz;
        if (dxw || dzw) targetYaw = Math.atan2(dxw, dzw) + (o.faceOffset || 0);
        snap = true;
      } else if (u.gazeLock > 0 && u.gazeDir) {
        // REGARD PÉTRIFIANT : Méduse fait FACE à la direction du cône (gazeDir figée au cast) → le regard part dans l'axe.
        const dxw = u.gazeDir.x * MAP.sx, dzw = u.gazeDir.y * MAP.sz;
        if (dxw || dzw) targetYaw = Math.atan2(dxw, dzw) + (o.faceOffset || 0);
        snap = true;
      } else if (gripping) {
        // ENLACEMENT (constriction, docs/14 §9.4) : le constricteur ORIENTE SON CORPS vers la proie qu'il enserre.
        const prey = u.constrictTargets[0] && u.constrictTargets[0].prey;
        if (prey) {
          const dxw = (prey.x - u.x) * MAP.sx, dzw = (prey.y - u.y) * MAP.sz;
          if (dxw || dzw) targetYaw = Math.atan2(dxw, dzw) + (o.faceOffset || 0);
        }
        snap = true;
      } else if (escortFormed && !u.faceTgt) {
        // DÉFENSE ULTIME — CARRÉ (docs/14 §9.1) : une escorte SANS cible en vue « protège une face » → elle regarde
        //   VERS L'EXTÉRIEUR (bouclier dehors), càd radialement depuis le CENTRE (= le chef, au trou central quand
        //   squareOn). Vaut dans TOUS les états d'anim. Dès qu'elle acquiert une cible (u.faceTgt), on retombe sur le
        //   regard par défaut ci-dessous (u.faceX/faceY = direction de la cible) → elle fait face à qui l'attaque.
        const L = u.squadLeaderRef;
        const dxw = (u.x - L.x) * MAP.sx, dzw = (u.y - L.y) * MAP.sz;
        targetYaw = (dxw || dzw) ? Math.atan2(dxw, dzw) + (o.faceOffset || 0) : o.baseYaw;
      } else {
        // DÉFAUT : vecteur de regard sim u.faceX/faceY (unitaire, déterministe). Repli baseYaw si nul.
        const dxw = (u.faceX || 0) * MAP.sx, dzw = (u.faceY || 0) * MAP.sz;
        targetYaw = (dxw || dzw) ? Math.atan2(dxw, dzw) + (o.faceOffset || 0) : o.baseYaw;
      }
      if (targetYaw != null) {
        o.model.rotation.y = snap ? targetYaw : approachYaw(o.model.rotation.y, targetYaw, YAW_TURN_RATE * (dt || 0));
      }
    }
    // INCLINAISON DE TÊTE PROCÉDURALE (Rayon de l'œil, combat-sync docs/10). Appliquée APRÈS mixer.update (qui a posé
    //   la pose idle ce frame) : on POST-MULTIPLIE le quaternion LOCAL de l'os de tête par un pitch autour de son axe
    //   latéral → la face pique vers le BAS+AVANT. Profil temporel calé sur le verrou : 0→releaseFrac la tête descend
    //   jusqu'à headPitchDeg (atteint PILE à la frame de release = apparition de world.beams), releaseFrac→1 remonte.
    //   Pas d'accumulation : mixer.update réécrit le quaternion chaque frame. La magnitude (headPitchDeg) est lue UNE
    //   fois sur la capacité (foi data.js) ; l'axe/sens viennent du contrat modèle (résolus headless).
    if (o.headBone && want === 'cast' && u.castDur > 0) {
      if (o.beamPitchDeg == null) {
        o.beamPitchDeg = 60;
        if (Array.isArray(u.capacites)) { const bc = u.capacites.find(c => c && c.behavior === 'beam'); if (bc && bc.headPitchDeg != null) o.beamPitchDeg = bc.headPitchDeg; }
      }
      const rf = (u.castReleaseFrac != null) ? u.castReleaseFrac : 0.5;
      const frac = clamp((u.castDur - u.castLock) / u.castDur, 0, 1);   // progression 0→1 du verrou
      const pT = frac <= rf ? (rf > 0 ? frac / rf : 1) : (rf < 1 ? (1 - frac) / (1 - rf) : 0);   // 0→1→0 (apex au release)
      const ang = pT * (o.beamPitchDeg * Math.PI / 180) * (o.beamPitchSign || 1);
      o.headBone.quaternion.multiply(_qPitch.setFromAxisAngle(o.beamPitchAxis, ang));
    }
    if (o.ghost || o.flames) updateUnitFx(o, (dt || 0) * arate, false);
    return;
  }
  const bob = Math.sin(t * 7 + o.phase) * 0.06 * o.sc;
  // Fente d'attaque : décalage EN AVANT selon le facing (signe de u.faceX, contrat de regard) et non le camp — sinon
  //   une unité qui frappe une cible À REBOURS (derrière) se déporterait du mauvais côté. Repli sur le camp si nul.
  const lungeSign = ((u.faceX != null ? u.faceX : (u.side === 'left' ? 1 : -1)) >= 0) ? 1 : -1;
  const lunge = u.lunge > 0 ? lungeSign * 0.18 : 0;
  g.position.set(wx(u.x) + lunge, bob, wz(u.y));
  g.scale.setScalar(o.sc);   // (pas de « pulse » de taille quand l'unité est touchée)
}

/* --- Modèles : bâtiments --- */
function makeAura() {
  const aura = new THREE.Mesh(sharedG('buildingRing', () => new THREE.RingGeometry(1.4, 1.9, 24)), emat('#ffffff', 0.4));
  aura.rotation.x = -Math.PI / 2; aura.position.y = 0.04; aura.visible = false; return aura;
}
function buildRecruit(defId, side) {
  const bm = loadedBuildingModels[defId];
  if (bm) {   // modèle 3D (Olympe)
    const g = instBuildingModel(bm); const aura = makeAura(); g.add(aura);
    return { group: g, type: 'recruit', roofMat: null, aura: aura, rank: 'mortel', base: g.children[0] };
  }
  const g = new THREE.Group(); const t = SIDE_COL[side];
  g.add(box(1.7, 1.5, 1.5, '#b9a888', 0, 0.75, 0));
  const roofMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#7a6a55') });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.95, 4), roofMat);
  roof.position.y = 1.95; roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(box(0.45, 0.8, 0.1, '#5a4630', 0, 0.4, 0.76));       // porte
  if (defId === 'archerie') g.add(box(1.0, 1.4, 1.0, '#a89a78', 0, 1.9, 0));  // étage
  if (defId === 'ecurie') g.add(box(1.9, 0.9, 1.7, '#a89a78', 0, 0.45, 0));   // large & bas
  // bannière
  g.add(box(0.06, 1.1, 0.06, '#6a5535', 0.85, 1.7, 0.7));
  const flag = box(0.5, 0.4, 0.06, t.banner, 1.05, 2.0, 0.7); g.add(flag);
  const aura = makeAura(); g.add(aura);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, type: 'recruit', roofMat: roofMat, aura: aura, rank: 'mortel', base: g.children[0] };
}
function buildTower(side, defId, tier) {
  const bm = defId && (loadedBuildingModels[defId + '@' + tier] || loadedBuildingModels[defId]);
  if (bm) {   // modèle 3D (Colonne de bronze ; Sphinx : un modèle par palier)
    const g = instBuildingModel(bm), aura = makeAura(); g.add(aura);
    return { group: g, type: 'tower', crystal: null, aura: aura, base: g.children[0] };
  }
  const g = new THREE.Group(); const t = SIDE_COL[side];
  g.add(box(1.4, 0.4, 1.4, '#6a6a72', 0, 0.2, 0));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.6, 8), mat('#8a8a98')); shaft.position.y = 1.5; g.add(shaft);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.add(box(0.3, 0.4, 0.3, '#9aa0ac', Math.cos(a) * 0.6, 2.9, Math.sin(a) * 0.6)); }
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), emat(t.accent, 0.95)); crystal.position.y = 3.2; g.add(crystal);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const aura = makeAura(); g.add(aura);
  return { group: g, type: 'tower', crystal: crystal, aura: aura, base: g.children[0] };
}
/* Default front of a building the player did not turn (docs/04 « placement »), same convention as `facing` (js/data.js):
 * a tower looks at the enemy, a dwelling opens onto the road, whichever side of it it stands on. */
function defaultFacing(defId, side, y) {
  if (BUILDING_DEFS[defId].type === 'tower') return side === 'left' ? 0 : Math.PI;
  return y <= LANE_Y ? Math.PI / 2 : -Math.PI / 2;
}
/* Rotation d'un bâtiment : façade du modèle (+Z, ou +X pour `frontX`) vers `facing`, choisi à la pose, sinon l'orientation par défaut. */
function buildingYaw(defId, side, facing, y) {
  const d = BUILDING_MODELS[defId];
  return (d && d.frontX ? 0 : Math.PI / 2) - (facing != null ? facing : defaultFacing(defId, side, y));
}
function buildBuilding(b) {
  const o = b.type === 'tower' ? buildTower(b.side, b.defId, b.rank) : buildRecruit(b.defId, b.side);
  o.tier = b.rank;
  o.group.rotation.y = buildingYaw(b.defId, b.side, b.facing, b.y);
  o.base.userData.simRef = b; o.base.userData.side = b.side;
  return o;
}
function applyTowerRank(o, b) {
  if (o.rankNum === b.rankNum) return;
  o.rankNum = b.rankNum;
  if (b.rank !== 'mortel') { o.aura.visible = true; o.aura.material = emat(RANK_AURA[b.rank], 0.45); }
  o.group.scale.setScalar(towerScale(b.rankNum));
}
function applyRank(o, rank) {
  if (o.type !== 'recruit' || o.rank === rank) return;
  o.rank = rank;
  const trim = rank === 'legendaire' ? '#ffd24a' : rank === 'mythique' ? '#d4ecff' : '#7a6a55';
  if (o.roofMat) o.roofMat.color = new THREE.Color(trim);   // modèle 3D : pas de toit procédural à teinter
  if (rank !== 'mortel') { o.aura.visible = true; o.aura.material = emat(RANK_AURA[rank], 0.45); }
  o.group.scale.setScalar(rank === 'legendaire' ? 1.18 : rank === 'mythique' ? 1.08 : 1.0);
}
function updateBuilding(o, b) {
  o.group.position.set(wx(b.x), 0, wz(b.y));
  if (o.type === 'tower') applyTowerRank(o, b); else applyRank(o, b.rank);
  if (o.crystal) o.crystal.rotation.y += 0.04;
  if (b.flash > 0) o.group.position.y = (fxr() - 0.5) * 0.05;
}

/* --- Sanctuaire (temple) --- */
function buildSanctuaire(side, faction) {
  const sm = faction && loadedBuildingModels['sanc_' + faction];
  if (sm) {   // modèle 3D (Parthénon)
    const g = instBuildingModel(sm); const t = SIDE_COL[side];
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55), emat(t.accent, 0.9));
    core.position.set(0, 1.7, 0); g.add(core);
    return { group: g, core: core };
  }
  const g = new THREE.Group(); const t = SIDE_COL[side];
  g.add(box(4.4, 0.5, 3.6, '#cfc8b6', 0, 0.25, 0));         // socle
  g.add(box(3.8, 0.4, 3.0, '#ddd6c4', 0, 0.6, 0));
  for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.4, 8), mat('#e7e3d6')); c.position.set(i * 0.85, 1.95, 1.2); c.castShadow = true; g.add(c); }
  g.add(box(4.0, 0.6, 1.2, '#e7e3d6', 0, 3.3, 1.2));        // architrave
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.2, 1.1, 4), mat(t.banner)); ped.position.set(0, 4.0, 1.2); ped.rotation.y = Math.PI / 4; g.add(ped);
  g.add(box(3.6, 2.6, 2.0, '#d8d2c0', 0, 1.6, -0.6));       // cella
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6), emat(t.accent, 0.95)); core.position.set(0, 2.1, 0.2); g.add(core);
  g.add(box(0.1, 1.2, 0.1, t.banner, 0, 4.9, 1.2));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, core: core };
}

/* --- Synchro scène ← état simulation --- */
function ensureSanctuaires(world) {
  if (sanc3.left) return;
  for (const side of ['left', 'right']) {
    const o = buildSanctuaire(side, world.players[side].faction); const s = world.players[side].sanctuaire;
    o.group.position.set(wx(s.x), 0, wz(s.y)); o.group.rotation.y = side === 'left' ? 0 : Math.PI;
    o.group.userData.simRef = s;
    scene.add(o.group); sanc3[side] = o;
  }
}
/* One object per entry of `list`, kept by id in `map`: built when the entry appears, updated and hidden by the fog at each frame,
 * removed once it is gone (`drop` = what is left to do then). `spot` = what the fog looks at, when it is not the entry itself. */
function syncPool(map, list, build, update, drop, spot) {
  const seen = new Set();
  for (const e of list) {
    seen.add(e.id);
    let o = map.get(e.id);
    if (!o) { o = build(e); scene.add(o.group); map.set(e.id, o); }
    update(o, e);
    o.group.visible = !Fog3D.hides(spot ? spot(e) : e);
  }
  for (const [id, o] of map) if (!seen.has(id)) { scene.remove(o.group); map.delete(id); if (drop) drop(o); }
}
function syncScene(world, t, dt) {
  if (typeof ensureTerrain === 'function' && !roadAside) ensureTerrain(world);   // terrain par faction (terrain3d.js), reconstruit si les factions changent
  ensureSanctuaires(world);
  selectables.length = 0;
  selectables.push(sanc3.left.group, sanc3.right.group);
  if (!roadAside) Fog3D.sync();
  // unités
  const seen = new Set(); wantUnarmed(world);
  for (const u of world.units) {
    seen.add(u.id);
    let o = U3.get(u.id); const bare = bareKey(world, u);
    if (o && (o.bare || '') !== bare) { scene.remove(o.group); U3.delete(u.id); o = null; }   // he takes up his weapons, or lays them down
    if (!o) { o = buildUnit(u.kind, u.side, u.rank, u.creatureId, u.rankNum, bare); o.bare = bare; o.modelKey = bestModelKey(u.creatureId, u.rank, u.rankNum); o.group.userData.simRef = u; scene.add(o.group); U3.set(u.id, o); }
    updateUnit(o, u, t, dt);
    o.group.visible = !Fog3D.hides(u);   // brouillard de guerre (fog3d.js) : ni vue, ni cliquable
    if (o.group.visible) selectables.push(o.group);
  }
  // MORT JOUÉE (docs/10 « Mort jouée en jeu ») : une unité retirée de la sim dont le modèle porte clips.death reste en
  //   scène le temps du clip Death (hors selectables/HUD : elle n'est plus dans world.units), puis s'enfonce et disparaît.
  //   Sans clip death (ou statue pétrifiée) → retrait immédiat (comportement historique). Purement visuel.
  for (const [id, o] of U3) if (!seen.has(id)) { if (!startDeath(o)) scene.remove(o.group); U3.delete(id); }
  updateDying(dt);
  // bâtiments
  const seenB = new Set();
  for (const b of world.buildings) {
    seenB.add(b.id);
    let o = B3.get(b.id);
    const md = BUILDING_MODELS[b.defId];
    if (o && o.tier !== b.rank && md && md.tiers) { scene.remove(o.group); o = null; }   // changement de palier → autre modèle
    if (!o) { o = buildBuilding(b); o.group.userData.simRef = b; scene.add(o.group); B3.set(b.id, o); }
    updateBuilding(o, b);
    o.group.visible = !Fog3D.hides(b);
    if (o.group.visible) selectables.push(o.group);
  }
  for (const [id, o] of B3) if (!seenB.has(id) && !Harmony3D.holds(id)) { scene.remove(o.group); B3.delete(id); }
  // projectiles (flèches / rochers) — arc + orientation purement RENDU (la sim vole à plat)
  syncPool(P3, world.projectiles, buildProjectile, (o, pr) => updateProjectile(o, pr, dt), o => {
    if (!o.group.visible) return;
    if (o.strike) spawnTowerStrike(o); else spawnProjImpact(o.lastPos, o.kind, o.color);
  });
  // RAYONS DE L'ŒIL (world.beams) — origine échantillonnée à l'ŒIL à la naissance, fondu sur t/life.
  syncPool(BEAM3, world.beams, buildBeam, updateBeam, disposeFxGroup, bm => ({ side: bm.side, x: bm.x0, y: bm.y0 }));
  // ONDES DU CRI D'EURYALE (world.cries), anneaux concentriques dans le cône, et FAISCEAUX DU REGARD PÉTRIFIANT (world.gazes),
  //   cône de lumière depuis les yeux de Méduse : à la naissance, on arme un geste côté source (client-only, aucun impact sim).
  const withGesture = build => m => { const o = build(m), su = U3.get(m.srcId); if (su) su.gestureT = m.life; return o; };
  syncPool(CRI3, world.cries, withGesture(buildCriWave), updateCriWave, disposeFxGroup);
  syncPool(GAZE3, world.gazes, withGesture(buildGazeCone), updateGazeCone, disposeFxGroup);
  // MURS CYCLOPÉENS (world.walls) : surgissent du sol pendant `rise`, s'y renfoncent à la fin.
  syncPool(WALL3, world.walls.filter(w => w.type === 'wall'), w => ({ group: buildWall3D(w) }), (o, w) => {
    const W = CFG.cyclope.wall, k = clamp(Math.min(w.age / W.rise, (W.dur - w.age) / 0.6), 0, 1);
    o.group.position.y = (k - 1) * WALL_H;
    o.group.rotation.z = w.flash > 0 ? Math.sin(t * 70) * 0.02 : 0;
  });
  // SPIRALES D'ENLACEMENT (constriction Python/Hydre) — lues DIRECTEMENT sur l'état sim persistant (u.constrictTargets) :
  //   une spirale par proie enserrée, resserrement ∝ avancement de l'étouffement (t vs n+m). Disparaît net au relâchement.
  const seenCoil = new Set();
  for (const u of world.units) {
    if (!u.constrictTargets || !u.constrictTargets.length) continue;
    for (const c of u.constrictTargets) {
      const prey = c.prey; if (!prey || prey.dead || prey.hp <= 0) continue;
      const key = u.id + ':' + prey.id; seenCoil.add(key);
      let o = COIL3.get(key);
      if (!o) { o = buildCoil(u); scene.add(o.group); COIL3.set(key, o); }
      const cp = c.params || { n: 5, m: 5 };
      const prog = clamp(c.t / ((cp.n + cp.m) || 1), 0, 1);
      updateCoil(o, prey, prog, t);
      o.group.visible = !Fog3D.hides(u);
    }
  }
  for (const [id, o] of COIL3) if (!seenCoil.has(id)) { scene.remove(o.group); disposeFxGroup(o); COIL3.delete(id); }
  // sanctuaires (flash / dégâts)
  for (const side of ['left', 'right']) {
    const s = world.players[side].sanctuaire, o = sanc3[side];
    const ratio = Math.max(0, s.hp / s.maxHp);
    o.core.material = emat(SIDE_COL[side].accent, 0.3 + 0.65 * ratio);
    o.group.position.y = s.flash > 0 ? (fxr() - 0.5) * 0.08 : 0;
  }
  if (!roadAside) Skills3D.sync(world);   // marks of the skills on the ground (skills3d.js, docs/24)
  Powers3D.sync(world, dt);   // divine powers in the scene (powers3d.js, docs/19)
}

/* --- Bâtiment fantôme + zone de construction (placement façon RTS) --- */
let ghostGroup = null, ghostBody = null, ghostFoot = null, ghostArrow = null, ghostMeshes = [], ghostType = null, zonePlanes = null, zonePlanesKey = null;
const ghostMatArrow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc21a'), transparent: true, opacity: 0.95, depthWrite: false });   // or : tranche sur l'emprise blanche ou rouge
const ghostMatOk = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff'), transparent: true, opacity: 0.5, depthWrite: false });
const ghostMatBad = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4444'), transparent: true, opacity: 0.5, depthWrite: false });

function ensureZonePlanes(side, defId) {
  side = BUILD_ZONE[side] ? side : 'left';   // Bac à sable : la zone affichée suit le camp contrôlé (player().side)
  const lots = War3D.on() ? War3D.mine().map((o) => ({ at: o, zones: buildZonesFor(o.view.side, defId, o.world) })) : [{ at: { x: 0, z: 0, a: 0 }, zones: buildZonesFor(side, defId, world) }], key = JSON.stringify(lots.map((l) => [l.at.x, l.at.z, l.at.a, l.zones]));   // several roads: the grounds of this player on each of them ; tour : route comprise, jusqu'au pont
  if (zonePlanes && zonePlanesKey === key) return;
  if (zonePlanes) { for (const m of zonePlanes) { scene.remove(m.parent); m.geometry.dispose(); m.material.dispose(); } }
  zonePlanes = []; zonePlanesKey = key;
  // Remplissage + LISERÉ (4 bandes) : le liseré reste lisible sur tous les biomes (sable clair de Khemet compris).
  const fillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd2ff'), transparent: true, opacity: 0.2, depthWrite: false });
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#bdeaff'), transparent: true, opacity: 0.9, depthWrite: false });
  let lot = null; const add = function (w, d, x, z, m) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.11, z); p.renderOrder = 2;
    p.visible = false; lot.add(p); zonePlanes.push(p);
  };
  for (const { at, zones } of lots) { lot = new THREE.Group(); lot.position.set(at.x, 0, at.z); lot.rotation.y = at.a; scene.add(lot); for (const z of zones) {
    const W = (z.x1 - z.x0) * MAP.sx, D = (z.y1 - z.y0) * MAP.sz, cx = wx((z.x0 + z.x1) / 2), cz = wz((z.y0 + z.y1) / 2), e = 0.16;
    add(W, D, cx, cz, fillMat);
    add(W, e, cx, cz - D / 2, edgeMat); add(W, e, cx, cz + D / 2, edgeMat);
    for (const x of [z.x0, z.x1]) {   // pas de trait là où deux rectangles de la même zone se touchent
      const o = zones.find((q) => q !== z && (q.x0 === x || q.x1 === x) && q.y0 < z.y1 && q.y1 > z.y0), side = (a, b) => { if (b > a) add(e, (b - a) * MAP.sz, wx(x), wz((a + b) / 2), edgeMat); };
      if (o) { side(z.y0, o.y0); side(o.y1, z.y1); } else side(z.y0, z.y1);
    }
  } }
}
function setGhost(type) {
  if (type === ghostType) return;
  if (ghostGroup) { scene.remove(ghostGroup); ghostGroup = null; ghostMeshes = []; }
  ghostType = type;
  if (!type) return;
  const o = buildBuilding({ type: BUILDING_DEFS[type].type, defId: type, side: 'left', rank: 'mortel' });
  ghostGroup = new THREE.Group(); ghostGroup.add(o.group); ghostBody = o.group;   // l'emprise reste alignée sur la carte, seul le corps tourne
  // Emprise au sol (= rectangle d'espacement BUILD_MIN_DX × BUILD_MIN_DY de la sim) : montre la place réellement
  // occupée → le joueur voit d'avance où le prochain bâtiment pourra (ou non) se poser.
  const fp = new THREE.Mesh(sharedG('footprint', () => new THREE.PlaneGeometry(BUILD_MIN_DX * MAP.sx, BUILD_MIN_DY * MAP.sz)), ghostMatOk);
  fp.rotation.x = -Math.PI / 2; fp.position.y = 0.12; fp.renderOrder = 3; ghostGroup.add(fp); ghostFoot = fp;
  // flèche au sol : direction de la façade, visible dès que le joueur oriente
  const arrow = new THREE.Mesh(sharedG('facingArrow', () => { const tri = new THREE.Shape(); tri.moveTo(4.3, 0); tri.lineTo(3.2, 0.75); tri.lineTo(3.2, -0.75); return new THREE.ShapeGeometry(tri); }), ghostMatArrow); arrow.rotation.x = -Math.PI / 2; arrow.position.y = 0.14; arrow.renderOrder = 4;
  ghostArrow = new THREE.Group(); ghostArrow.add(arrow); ghostGroup.add(ghostArrow);
  ghostGroup.traverse(function (m) { if (m.isMesh) { m.castShadow = false; if (m.material !== ghostMatArrow) ghostMeshes.push(m); } });
  scene.add(ghostGroup);
}
function showGhost(simx, simy, valid, side, facing) {
  ensureZonePlanes(side, ghostType); for (const m of zonePlanes) m.visible = true;
  if (!ghostGroup) return;
  ghostGroup.visible = true; ghostFoot.visible = true; ghostBody.scale.setScalar(1);   // une carte glissée les change (cards3d.js)
  ghostGroup.position.set(wx(simx), 0, wz(simy));
  ghostBody.rotation.y = buildingYaw(ghostType, side, facing, simy);
  ghostFoot.scale.setScalar(buildingSpan(facing));
  ghostArrow.visible = facing != null; if (facing != null) ghostArrow.rotation.y = -facing;
  const mm = valid ? ghostMatOk : ghostMatBad;
  for (const m of ghostMeshes) m.material = mm;
}
function hideGhost() { if (ghostGroup) ghostGroup.visible = false; if (zonePlanes) for (const m of zonePlanes) m.visible = false; }

/* --- Rendu (avec screen shake caméra) --- */
/* Puts the camera where fitCamera wants it at once, for whoever reads the ground before the next image. */
function placeCamera() { camera.position.copy(_camBase); camera.lookAt(_camTarget); camera.updateMatrixWorld(); }
/* What the camera shows: the four corners of the screen on the ground, in world units, clockwise from the top left. Near or above the horizon, a corner stops at SIGHT times the height of the camera. */
const SIGHT = 8;
function viewCorners() {
  const o = camera.position;
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map((c) => {
    _ndc.set(c[0], c[1]); _ray.setFromCamera(_ndc, camera); const d = _ray.ray.direction, h = Math.hypot(d.x, d.z) || 1e-6, far = o.y * (d.y < 0 ? Math.min(SIGHT, -h / d.y) : SIGHT);
    return { x: o.x + d.x / h * far, z: o.z + d.z / h * far };
  });
}
function renderScene() {
  const sh = FX.shake * 0.05;
  camera.position.set(_camBase.x + (fxr() - 0.5) * sh, _camBase.y + (fxr() - 0.5) * sh, _camBase.z + (fxr() - 0.5) * sh);
  camera.lookAt(_camTarget);
  sunLight.target.position.set(0, 0, 0);
  renderer.render(stage, camera);
}

/* --- Raycast (sélection bâtiment / cible du sort) --- */
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
function pickGround(nx, ny) {
  _ndc.set(nx, ny); _ray.setFromCamera(_ndc, camera);
  const hit = _ray.intersectObject(groundMesh, false);
  if (!hit.length) return null;
  const p = hit[0].point;
  return { x: p.x / MAP.sx + MAP.cx, y: p.z / MAP.sz + MAP.cy };
}
function pickEntity(nx, ny) {   // unité, bâtiment ou sanctuaire sous le curseur
  _ndc.set(nx, ny); _ray.setFromCamera(_ndc, camera);
  const hits = _ray.intersectObjects(selectables, true);
  for (const h of hits) {
    let o = h.object;
    while (o) { if (o.userData && o.userData.simRef) return o.userData.simRef; o = o.parent; }
  }
  return null;
}

/* =====================================================================
 * FX (écran) — requis par sim.js. Projetés depuis les coords sim.
 * ===================================================================== */
const FX = { parts: [], floaters: [], rings: [], shake: 0 };
function project(x, y, h) {
  const v = toWorld(x, y, h || 0.5); if (roadMatrix) v.applyMatrix4(roadMatrix); v.project(camera);
  return { x: (v.x + 1) / 2 * VW, y: (1 - (v.y + 1) / 2) * VH, vis: v.z < 1 };
}
// Position VISUELLE d'une entité en coords sim : = sa position-sim, SAUF pendant une capacité anim-driven où le
//   corps avance par root-motion (le renderer pose alors o.vx/o.vy — cf. updateUnit). Le HUD projeté l'utilise
//   pour suivre l'unité. Sans rendu (bâtiment, projectile, fallback procédural) → repli sur la position-sim.
function unitVis(u) { const o = U3.get(u.id); return (o && o.vx != null) ? { x: o.vx, y: o.vy } : { x: u.x, y: u.y }; }
function addShake(a) { FX.shake = Math.min(7, FX.shake + a); }
/* Where an effect is drawn on the screen, or null when it is behind the camera or hidden by the fog. */
function fxSpot(x, y) { const p = project(x, y); return p.vis && !Fog3D.veiled(x, y, 25) ? p : null; }
function fxBurst(x, y, color, n, spread) {
  const p = fxSpot(x, y); if (!p) return; n = n || 8; spread = (spread || 40) * 0.9;
  for (let i = 0; i < n; i++) { const a = fxr() * 6.28, s = rr(fxr, spread * 0.2, spread); FX.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14, life: rr(fxr, 0.3, 0.7), max: 0.7, c: color, s: ri(fxr, 2, 4) }); }
}
function fxHit(x, y, color) {
  const p = fxSpot(x, y); if (!p) return;
  for (let i = 0; i < 4; i++) { const a = fxr() * 6.28, s = rr(fxr, 14, 48); FX.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 16, life: rr(fxr, 0.15, 0.35), max: 0.35, c: color || '#fff', s: 2 }); }
}
function fxFloat(x, y, s, color) { const p = fxSpot(x, y); if (!p) return; FX.floaters.push({ x: p.x, y: p.y, s: s, c: color || '#fff', life: 0.85 }); }
function fxRing(x, y, color, r) { const p = fxSpot(x, y); if (!p) return; FX.rings.push({ x: p.x, y: p.y, c: color, r: 4, max: r || 26, life: 0.45 }); }
function fxBolt(x, y, crit) { Powers3D.strike(x, y, crit); }   // divine strike, drawn in the scene (powers3d.js, docs/19)
function updateFX(dt) {
  FX.shake = Math.max(0, FX.shake - dt * 18);
  for (let i = FX.parts.length - 1; i >= 0; i--) { const p = FX.parts[i]; p.life -= dt; if (p.life <= 0) { FX.parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; }
  for (let i = FX.floaters.length - 1; i >= 0; i--) { const f = FX.floaters[i]; f.life -= dt; f.y -= 22 * dt; if (f.life <= 0) FX.floaters.splice(i, 1); }
  for (let i = FX.rings.length - 1; i >= 0; i--) { const r = FX.rings[i]; r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 9); if (r.life <= 0) FX.rings.splice(i, 1); }
  if (!War3D.on()) updateProjFX(dt);   // FX d'impact 3D des projectiles (anneaux + débris en monde, pas en overlay écran)
}
function drawFXOverlay(g) {
  for (const r of FX.rings) { g.globalAlpha = clamp(r.life / 0.45, 0, 1); g.strokeStyle = r.c; g.lineWidth = 2; g.beginPath(); g.arc(r.x, r.y, r.r, 0, 7); g.stroke(); }
  g.globalAlpha = 1;
  for (const p of FX.parts) { g.globalAlpha = clamp(p.life / p.max, 0, 1); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s); }
  g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of FX.floaters) { g.globalAlpha = clamp(f.life / 0.85, 0, 1); g.font = 'bold 15px monospace'; g.fillStyle = 'rgba(0,0,0,0.6)'; coinText(g, f.s, f.x + 1, f.y + 1); g.fillStyle = f.c; coinText(g, f.s, f.x, f.y); }
  g.globalAlpha = 1;
}

/* =====================================================================
 * PROJECTILES 3D (flèches / rochers) — rendu pur. Lecture seule de
 * world.projectiles (cf. CONTRAT DU PROJECTILE dans js/sim.js). La sim vole
 * à plat et applique les dégâts ; ICI on ajoute l'arc balistique VISUEL en Y,
 * l'orientation (flèche le long de sa vélocité, rocher qui culbute) et un FX
 * d'impact à la disparition. Géométries/matériaux construits UNE fois ; les
 * meshes sont poolés par pr.id (Map P3) → zéro alloc par frame en régime établi.
 * ===================================================================== */
const SHOT_AIM = 6;                              // the simulation aims this far beside its target (the height of a chest in the 2D view): taken back here, or a shot would leave the line of the road
const PROJ_LAUNCH_Y = 1.6;                       // hauteur de lancer (torse/main de l'unité), en unités monde Y-up
// Trajectoire VISUELLE en Y : vraie PARABOLE BALISTIQUE paramétrée par un ANGLE DE LANCER constant θ.
//   La main de jet est HAUTE (créature ~5 m → main ~4,5 u) et la cible BASSE (torse ~1,6 u) : une décomposition
//   « ligne droite main→cible + bosse symétrique » fait MONTER le rocher tout droit depuis une main déjà haute
//   (bug : « pique vers le haut dès le début »). On pose donc une parabole qui PART de la main à l'angle θ et
//   ATTERRIT pile sur la cible, et on l'évalue sur la distance horizontale RÉELLEMENT parcourue (xh) →
//   l'angle de départ vaut exactement θ image par image, quelle que soit la hauteur de main.
//   Le RYTHME horizontal est en ease-out (cf. plus bas) : départ à pleine vitesse puis décélération (frottement).
//   - 'rock'  : hurl tendu (~20°) — trajectoire qui monte à peine (cf. choix joueur, fini le « pique vers le haut »).
//   - 'arrow' : tir tendu (~15°).
const ROCK_LAUNCH_DEG = 20, ARROW_LAUNCH_DEG = 15;
const ROCK_TAN  = Math.tan(ROCK_LAUNCH_DEG  * Math.PI / 180);                // pente initiale (monte) du rocher
const ARROW_TAN = Math.tan(ARROW_LAUNCH_DEG * Math.PI / 180);               // pente initiale de la flèche
// Géométries partagées (construites une seule fois).
let _projGeo = null;
function projGeo() {
  if (_projGeo) return _projGeo;
  // Flèche : hampe (cylindre fin), pointe (cône), empennage (3 ailettes plates) — orientée +Z (avant).
  const shaft = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6); shaft.rotateX(Math.PI / 2);   // axe Y → axe Z
  const head = new THREE.ConeGeometry(0.11, 0.34, 6); head.rotateX(Math.PI / 2); head.translate(0, 0, 0.85);
  const fletch = new THREE.PlaneGeometry(0.26, 0.3); fletch.rotateX(Math.PI / 2); fletch.translate(0, 0, -0.62);
  // Rocher : icosaèdre basse-poly légèrement déformé (caillou irrégulier).
  const rock = new THREE.IcosahedronGeometry(0.42, 0);
  const pos = rock.attributes.position; const rng = makeRNG(31);
  for (let i = 0; i < pos.count; i++) {
    const k = 0.78 + rng() * 0.42;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  rock.computeVertexNormals();
  // Javelot (Valkyries d'Asgard) : hampe longue et fine, fer en feuille aplati, sans empennage.
  const jShaft = new THREE.CylinderGeometry(0.035, 0.025, 1.9, 6); jShaft.rotateX(Math.PI / 2);
  const jHead = new THREE.ConeGeometry(0.1, 0.42, 4); jHead.scale(1, 1, 0.45); jHead.rotateX(Math.PI / 2); jHead.translate(0, 0, 1.14);
  _projGeo = { shaft, head, fletch, rock, jShaft, jHead };
  return _projGeo;
}
// Géométries LUMINEUSES du Trait d'Atalante (flèche sublimée) — construites une seule fois, partagées par toutes les flèches.
function traitHaloGeo() { return sharedG('traitHalo', () => new THREE.SphereGeometry(0.32, 10, 8)); }
function traitTrailGeo() {   // cône effilé (comète) orienté vers l'arrière (−Z) : base à l'arrière de la hampe, pointe qui s'estompe
  return sharedG('traitTrail', () => new THREE.ConeGeometry(0.18, 1.7, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.85));
}
/* Volley of Garuda's birds: one flat feather, quill at the back (−Z), pale shaft on both faces. */
function featherGeo() {
  return sharedG('feather', () => {
    const s = new THREE.Shape(); s.moveTo(0, -0.62); s.quadraticCurveTo(0.2, -0.3, 0.17, 0.18); s.quadraticCurveTo(0.12, 0.5, 0, 0.68); s.quadraticCurveTo(-0.1, 0.45, -0.12, 0.1); s.quadraticCurveTo(-0.14, -0.3, 0, -0.62);
    return new THREE.ShapeGeometry(s, 5).rotateX(Math.PI / 2);
  });
}
function quillGeo() { return sharedG('quill', () => new THREE.CylinderGeometry(0.012, 0.024, 1.5, 4).rotateX(Math.PI / 2).translate(0, 0, -0.1)); }
/* TIR DES TOURS (docs/04) — départ du tir : `muzzle` du modèle du palier (js3d/models.js), en monde (orientation et taille de rang incluses). */
function towerMuzzle(b, out) {
  const o = B3.get(b.id), d = BUILDING_MODELS[b.defId], m = d && ((d.tiers && d.tiers[b.rank]) || d).muzzle;
  if (!o || !m) return out.set(wx(b.x), 3, wz(b.y));
  o.group.updateMatrixWorld(true);
  return o.group.localToWorld(out.set(m[0], m[1], m[2]));
}
const _chargeMat = {};
function chargeMat(c, o) { return _chargeMat[c] || (_chargeMat[c] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o, depthTest: false, depthWrite: false })); }
const SHOT_SIZE = { mortel: 0.8, mythique: 1, legendaire: 1.4 };   // le tir grossit avec le palier de la tour
function waveGeo() { return sharedG('wave', () => new THREE.TorusGeometry(0.5, 0.055, 6, 22)); }   // anneau face à +Z (sens du vol)
function strikeGeo() { return sharedG('strike', () => new THREE.CylinderGeometry(1, 1, 1, 7)); }   // segment unité, mis à l'échelle
const _boneWorld = new THREE.Vector3();
const _rootWorld = new THREE.Vector3();   // temp : position monde de l'os racine (suivi visuel root-motion, updateUnit)
const _headWorld = new THREE.Vector3();   // temp : position monde de l'ŒIL (origine du Rayon de l'œil, buildBeam)
const _qPitch = new THREE.Quaternion();   // temp : rotation de pitch additive de la tête (Rayon de l'œil, updateUnit)
/* Tirs des créatures de Svarga (docs/04, contrat du projectile) : venin des Nagas, souffle de Vasuki, note de Vishvavasu.
 * Chaque ligne = une sphère [couleur (null = projColor), opacité, taille, allongement, x, y, z, lumineuse (true), en volume et opaque ('solid') ou voile sans profondeur ('soft')]. */
const SVARGA_SHOTS = {
  venom:  [[null, 1, 0.36, 1.6, 0, 0, 0, 'solid'], [null, 1, 0.2, 1.5, 0.07, -0.04, -0.32, 'solid'], [null, 1, 0.12, 1.3, -0.05, 0.04, -0.52, 'solid'], [null, 0.35, 0.6, 1.8, 0, 0, -0.08, true]],
  breath: [[null, 0.22, 1.5, 1.3, 0.05, 0.3, -1.55, 'soft'], [null, 0.36, 1.3, 1.3, -0.1, 0.2, -1.15, 'soft'], [null, 0.5, 1.1, 1.3, 0.08, 0.1, -0.78, 'soft'],
    ['#d8401c', 0.62, 1, 1.6, -0.04, 0.03, -0.42, 'soft'], ['#ff7a22', 0.75, 0.84, 1.7, 0.03, 0, -0.12, 'soft'], ['#ffb93c', 0.85, 0.6, 1.8, 0, -0.01, 0.12, 'soft'], ['#fff0b0', 0.9, 0.34, 1.9, 0, 0, 0.26, 'soft']],
  note:   [['#fffbe8', 0.95, 0.42, 1, 0, 0, 0, true], [null, 0.5, 0.95, 1, 0, 0, 0, true], [null, 0.35, 0.4, 3.2, 0, 0, -0.7, true]],
};
const _featherMat = {};
function featherMat(c) { return _featherMat[c] || (_featherMat[c] = new THREE.MeshLambertMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide })); }
const _softMat = {};
function softMat(c, o) { const k = c + o; return _softMat[k] || (_softMat[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o, depthWrite: false })); }
function buildProjectile(pr) {
  const G = projGeo();
  const g = new THREE.Group();
  // On PRÉSERVE le kind exact ('rock' / 'arrow' / 'trait-arrow') : le Trait d'Atalante est une flèche SUBLIMÉE, distincte
  //   du tir de base (halo radiant + traînée cométaire + pointe lumineuse). updateProjectile la traite comme une flèche
  //   (arc tendu, orientée vélocité) car o.kind !== 'rock'.
  const kind = ['rock', 'trait-arrow', 'wave', 'sunray', 'bolt', 'javelin', 'venom', 'breath', 'note', 'plume'].indexOf(pr.kind) >= 0 ? pr.kind : 'arrow';
  const tower = pr.src && pr.src.type === 'tower' ? pr.src : null, size = tower ? SHOT_SIZE[tower.rank] || 1 : 1;
  const strike = kind === 'sunray' || kind === 'bolt';   // charge sur la tour, puis frappe instantanée (spawnTowerStrike)
  const tint = pr.c || '#ffe9a0';
  if (kind === 'rock') {
    const m = new THREE.Mesh(G.rock, mat(pr.c || '#8a8276'));
    m.castShadow = true; if (tower) m.scale.setScalar(size * 0.85); g.add(m);
  } else if (kind === 'wave') {
    // ONDE DE COR (Heimdall) : trois anneaux qui s'ouvrent vers l'avant
    [[0.55, -0.45, '#fff3c4', 0.95], [0.8, 0, tint, 0.85], [1.1, 0.45, tint, 0.55]].forEach(function (w) {
      const r = new THREE.Mesh(waveGeo(), emat(w[2], w[3])); r.scale.setScalar(w[0]); r.position.z = w[1]; g.add(r);
    });
  } else if (strike) {
    [[tint, 0.5, 2.1, 5], ['#ffffff', 0.9, 1, 6]].forEach(function (h) {   // halo, puis cœur ; visibles même au creux du modèle (joyau, disque)
      const m = new THREE.Mesh(traitHaloGeo(), chargeMat(h[0], h[1])); m.scale.setScalar(h[2]); m.renderOrder = h[3]; g.add(m);
    });
  } else if (kind === 'trait-arrow') {
    // FLÈCHE SUBLIMÉE (Trait d'Atalante, docs/14 §9.2) — or solaire d'Artémis, éclat blanc-doré. Hampe/pointe LUMINEUSES
    //   (émissif additif) + HALO sphérique + TRAÎNÉE cométaire additive dans l'axe de vol (−Z du groupe = arrière, le
    //   groupe est orienté le long de la vélocité). Purement RENDU (aucun impact sim).
    const core = (typeof CFG !== 'undefined' && CFG.chasseresse && CFG.chasseresse.traitFx) ? CFG.chasseresse.traitFx : { core: '#fff6d8', glow: '#ffcf5a', trail: '#ffe49a' };
    g.add(new THREE.Mesh(G.shaft, gmat(core.trail, 0.9)));                 // hampe radiante
    const head = new THREE.Mesh(G.head, gmat(core.core, 0.95)); g.add(head);   // pointe blanc-doré éclatante
    const fl = new THREE.Mesh(G.fletch, gmat(core.glow, 0.85)); fl.material.side = THREE.DoubleSide; g.add(fl);   // empennage doré
    const halo = new THREE.Mesh(traitHaloGeo(), gmat(core.glow, 0.5)); g.add(halo);   // halo sphérique doux
    const trail = new THREE.Mesh(traitTrailGeo(), gmat(core.trail, 0.55));            // comète effilée vers l'arrière (−Z)
    trail.position.z = -0.9; g.add(trail);
  } else if (SVARGA_SHOTS[kind]) {
    let order = 0;   // drawn back to front, in the order of the table
    for (const [c, o, k, len, x, y, z, glow] of SVARGA_SHOTS[kind]) {
      const m = new THREE.Mesh(traitHaloGeo(), glow === 'solid' ? mat(c || tint) : glow === 'soft' ? softMat(c || tint, o) : (glow ? gmat : emat)(c || tint, o)); m.scale.set(k, k, k * len); m.position.set(x, y, z); m.renderOrder = ++order; g.add(m);
    }
    if (kind === 'note') { const r = new THREE.Mesh(waveGeo(), emat(tint, 0.8)); r.scale.setScalar(0.7); g.add(r); }
  } else if (kind === 'plume') {   // three feathers in a fan, each rolled its own way
    for (const [x, y, z, yaw, roll, k] of [[0, 0, 0.24, 0, 0.5, 0.8], [0.2, 0.04, -0.1, 0.16, 1.1, 0.64], [-0.2, -0.03, -0.16, -0.16, -0.5, 0.64]]) {
      const f = new THREE.Group(), vane = new THREE.Mesh(featherGeo(), featherMat(tint));
      f.add(vane, new THREE.Mesh(quillGeo(), mat('#f4ead2'))); f.position.set(x, y, z); f.rotation.set(0, yaw, roll); f.scale.setScalar(k); g.add(f);
    }
  } else if (kind === 'javelin') {
    g.add(new THREE.Mesh(G.jShaft, mat(pr.c && pr.c !== '#ffe9a0' ? '#33251d' : '#8a6a3c')), new THREE.Mesh(G.jHead, mat('#c9d2dc')));
    if (pr.c && pr.c !== '#ffe9a0') {   // projColor de la créature (rangs 3 à 7) : la pointe jette des étincelles
      const tip = new THREE.Mesh(traitHaloGeo(), gmat(pr.c, 0.75)); tip.scale.setScalar(0.24); tip.position.z = 1.15; g.add(tip);
      const trail = new THREE.Mesh(traitTrailGeo(), gmat(pr.c, 0.4)); trail.scale.set(0.35, 0.35, 0.9); trail.position.z = -0.3; g.add(trail);
    }
  } else {
    g.add(new THREE.Mesh(G.shaft, mat('#8a6a3c')));         // hampe bois
    const head = new THREE.Mesh(G.head, mat('#d8c690')); g.add(head);   // pointe bronze
    const fl = new THREE.Mesh(G.fletch, emat(tint, 0.85)); fl.material.side = THREE.DoubleSide; g.add(fl);  // empennage teinté
  }
  // spin variée par id (le rocher culbute ; ça désuniformise aussi le rendu d'une volée)
  const spin = ((pr.id * 2654435761) % 1000) / 1000;       // [0,1) déterministe par id
  // ORIGINE VISUELLE = position MONDE de l'os de jet (launchBone) de l'unité lanceuse, au lancer (contrat docs/10).
  //   Le rocher NAÎT à la main, pas à une hauteur de torse fixe. On échantillonne l'os UNE fois, au birth du
  //   projectile (= la frame de lancer, puisque la sim crée le projectile à releaseFrac × cycle). x/z restent
  //   pilotés par la sim (vérité de gameplay) ; on n'override que l'origine visuelle + la hauteur de départ Y.
  let launchX = wx(pr.x), launchZ = wz(pr.y), launchY = PROJ_LAUNCH_Y;
  const su = (pr.srcId != null) ? U3.get(pr.srcId) : null;
  if (su && su.launchBone) {
    su.launchBone.updateWorldMatrix(true, false);
    su.launchBone.getWorldPosition(_boneWorld);
    launchX = _boneWorld.x; launchY = Math.max(0.3, _boneWorld.y); launchZ = _boneWorld.z;
  } else if (tower) {
    towerMuzzle(tower, _boneWorld); launchX = _boneWorld.x; launchY = _boneWorld.y; launchZ = _boneWorld.z;
  }
  return {
    group: g, kind: kind, color: tint, strike: strike, size: size, hit: new THREE.Vector3(),
    spinAxis: new THREE.Vector3(0.4 + spin * 0.6, 1, 0.3 - spin * 0.6).normalize(),
    spinSpeed: 5 + spin * 7,
    lastPos: g.position,                                    // dernière position monde (pour le FX d'impact)
    launchX: launchX, launchY: launchY, launchZ: launchZ,   // origine visuelle figée (main au lancer)
    px: launchX, pz: launchZ, py: launchY, hasPrev: false,
  };
}
const _projTmp = new THREE.Vector3(), _projUp = new THREE.Vector3(0, 1, 0);
function updateProjectile(o, pr, dt) {
  // Progression le long du segment départ→cible (en sim-space), bornée [0,1].
  const dx0 = pr.x - pr.x0, dy0 = pr.y - pr.y0;
  const dxT = pr.tx - pr.x0, dyT = pr.ty - pr.y0;
  const segLen = Math.hypot(dxT, dyT) || 1;
  const p = clamp(Math.hypot(dx0, dy0) / segLen, 0, 1);
  if (o.strike) {   // rayon / éclair : la lueur enfle sur la tour pendant le trajet sim, la frappe part à l'arrivée
    o.group.position.set(o.launchX, o.launchY, o.launchZ);
    o.group.scale.setScalar((0.25 + 0.75 * p) * o.size);
    o.hit.set(wx(pr.tx), PROJ_LAUNCH_Y * 0.75, wz(pr.ty + SHOT_AIM));
    return;
  }
  // Origine VISUELLE = la MAIN (launchBone, figée à la naissance) ; cible = position-sim courante (pr.tx/ty, homing).
  const lx = (o.launchX != null) ? o.launchX : wx(pr.x0);
  const lz = (o.launchZ != null) ? o.launchZ : wz(pr.y0);
  const tX = wx(pr.tx), tZ = wz(pr.ty + (pr.target ? SHOT_AIM : 0));   // no target: a point of the ground
  const Dhand = Math.hypot(tX - lx, tZ - lz) || 1;          // distance horizontale MAIN→cible = distance de vol RÉELLE
  const Dbody = Math.hypot(tX - wx(pr.x0), tZ - wz(pr.y0)) || 1;  // distance corps→cible (porte la vitesse-sim de réf.)
  // Profil horizontal EASE-OUT (rocher) : il quitte la main à PLEINE vitesse (= vitesse de la main / sim) puis
  // DÉCÉLÈRE (frottement de l'air) et atterrit pile à temps — fini le « démarrage mou qui accélère ». La main étant
  // EN AVANT du corps, un profil linéaire aurait une vitesse moyenne < vitesse-main ; on relève donc la pente de
  // départ via a = (Dbody−Dhand)/Dhand → vitesse de départ = vitesse-sim, avec s(p) = p + a·p·(1−p). a borné à 0,8
  // (la vitesse de fin reste > 0). a=0 pour la flèche (tir tendu = vitesse constante).
  const aEase = (o.kind === 'rock') ? clamp((Dbody - Dhand) / Dhand, 0, 0.8) : 0;
  const s = p + aEase * p * (1 - p);                        // progression horizontale (0→1), ease-out
  const nx = lx + (tX - lx) * s;
  const nz = lz + (tZ - lz) * s;
  // Y : parabole BALISTIQUE main (h0) → cible (PROJ_LAUNCH_Y), sur la distance horizontale RÉELLEMENT parcourue
  // (xh = s·Dhand) → angle de départ = θ exactement. c calé pour atterrir pile à xh = Dhand.
  const h0 = (o.launchY != null ? o.launchY : PROJ_LAUNCH_Y);
  const slope0 = (o.kind === 'rock') ? ROCK_TAN : ARROW_TAN;
  const cQuad = (PROJ_LAUNCH_Y - h0 - slope0 * Dhand) / (Dhand * Dhand);
  const xh = s * Dhand;                                     // distance horizontale parcourue depuis la main
  const flat = o.kind === 'wave' || o.kind === 'breath' || o.kind === 'note';   // onde, souffle et note filent tout droit
  const ny = flat ? h0 + (PROJ_LAUNCH_Y - h0) * s : h0 + slope0 * xh + cQuad * xh * xh;
  if (o.kind === 'wave' || o.kind === 'breath') o.group.scale.setScalar((0.6 + 0.9 * p) * o.size);
  if (o.kind === 'rock') {
    o.group.position.set(nx, ny, nz);
    o.group.rotateOnAxis(o.spinAxis, o.spinSpeed * (dt || 0));   // culbute continue
  } else {
    // Orientation = vélocité 3D (déplacement depuis la frame précédente, inclut la composante verticale de l'arc).
    let vx = nx - o.px, vy = ny - o.py, vz = nz - o.pz;
    if (!o.hasPrev || (vx * vx + vy * vy + vz * vz) < 1e-6) { // 1ʳᵉ frame ou immobile : se rabattre sur main→cible + pente de l'arc
      vx = tX - lx; vz = tZ - lz;
      // pente de la parabole en MONDE (dy/dxh = slope0 + 2·cQuad·xh) × pas horizontal monde → vy cohérent
      vy = (slope0 + 2 * cQuad * xh) * Math.hypot(vx, vz);
    }
    _projTmp.set(nx + vx, ny + vy, nz + vz);
    o.group.position.set(nx, ny, nz);
    o.group.up.copy(_projUp);
    o.group.lookAt(_projTmp);                               // la flèche (axe +Z) pointe le long de sa vélocité
  }
  o.px = nx; o.py = ny; o.pz = nz; o.hasPrev = true;
  o.lastPos = o.group.position;
}

/* --- FX d'impact 3D (poof flèche / éclat de poussière rocher) — meshes éphémères poolés, recyclés à mort --- */
let PFX = { ring: [], debris: [], strike: [] };
function ringGeo() { return sharedG('impactRing', () => new THREE.RingGeometry(0.2, 0.55, 16)); }
function debrisGeo() { return sharedG('debris', () => new THREE.IcosahedronGeometry(0.12, 0)); }
/* Éclat lumineux à l'impact : halo qui s'étend + gerbe d'étincelles (Trait d'Atalante, rayon et éclair des tours). */
function spawnFlash(x, y, z, core, glow, n, k) {
  const flash = new THREE.Mesh(traitHaloGeo(), gmat(core, 0.9)); flash.material = flash.material.clone();
  flash.position.set(x, y, z); flash.scale.setScalar(0.6 * k); scene.add(flash);
  PFX.ring.push({ mesh: flash, life: 0.4, max: 0.4, grow: 9 * k });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(debrisGeo(), gmat(i % 2 ? core : glow, 0.9));   // matériau additif PARTAGÉ (pas de mutation par instance)
    m.position.set(x, y, z); const a = fxr() * 6.28, sp = rr(fxr, 2.5, 6.5);
    scene.add(m);
    PFX.debris.push({ mesh: m, vx: Math.cos(a) * sp, vy: rr(fxr, 3, 7), vz: Math.sin(a) * sp, life: rr(fxr, 0.3, 0.6), max: 0.6 });
  }
}
/* FRAPPE d'une tour (rayon du Sphinx, éclair du vajra) : relie le départ du tir à la cible à l'instant du dégât, puis s'éteint. */
const STRIKE_LIFE = { sunray: 0.28, bolt: 0.24 };
function spawnTowerStrike(o) {
  const a = new THREE.Vector3(o.launchX, o.launchY, o.launchZ), b = o.hit.clone(), k = o.size, g = new THREE.Group();
  const glowM = emat(o.color, 0.5).clone(), coreM = emat('#fffbe8', 0.95).clone();
  glowM.depthWrite = coreM.depthWrite = false;   // sinon le halo masque le cœur
  const seg = function (p, q, r) {
    const d = q.clone().sub(p), len = d.length() || 1e-3; d.divideScalar(len);
    for (const [mt, w] of [[glowM, r * 2.6], [coreM, r]]) {
      const m = new THREE.Mesh(strikeGeo(), mt); m.scale.set(w, len, w); m.renderOrder = mt === coreM ? 6 : 5;
      m.quaternion.setFromUnitVectors(_projUp, d); m.position.copy(p).addScaledVector(d, len / 2); g.add(m);
    }
  };
  if (o.kind === 'sunray') seg(a, b, 0.075 * k);
  else {
    const n = Math.max(5, Math.round(a.distanceTo(b) / 0.9)); let p = a;
    for (let i = 1; i <= n; i++) {
      const q = a.clone().lerp(b, i / n);
      if (i < n) q.add(new THREE.Vector3(rr(fxr, -0.45, 0.45), rr(fxr, -0.4, 0.4), rr(fxr, -0.45, 0.45)));
      seg(p, q, 0.05 * k);
      if (i < n && i % 2) seg(q, q.clone().add(new THREE.Vector3(rr(fxr, -0.9, 0.9), rr(fxr, -0.8, 0.3), rr(fxr, -0.9, 0.9))), 0.025 * k);   // ramification
      p = q;
    }
  }
  scene.add(g);
  PFX.strike.push({ group: g, glow: glowM, core: coreM, life: STRIKE_LIFE[o.kind], max: STRIKE_LIFE[o.kind], flicker: o.kind === 'bolt' });
  spawnFlash(b.x, b.y, b.z, '#fff6d8', o.color, 6, 0.6 * k);
}
function spawnProjImpact(posVec, kind, color) {
  const x = posVec.x, y = Math.max(0.1, posVec.y), z = posVec.z;
  if (kind === 'trait-arrow') {
    // FLASH SUBLIMÉ (Trait d'Atalante) : éclat radiant blanc-doré à l'impact — halo additif qui s'étend + gerbe d'étincelles
    //   dorées. Distinct du poof de flèche/rocher standard. Purement RENDU.
    const fx = (typeof CFG !== 'undefined' && CFG.chasseresse && CFG.chasseresse.traitFx) ? CFG.chasseresse.traitFx : { core: '#fff6d8', glow: '#ffcf5a' };
    spawnFlash(x, y, z, fx.core, fx.glow, 10, 1);
    return;
  }
  if (kind === 'breath' || kind === 'note') { spawnFlash(x, y, z, kind === 'note' ? '#fffbe8' : '#ffb347', kind === 'note' ? color : '#ff6a2a', 6, 0.7); return; }
  // anneau de poussière qui s'étend (au sol sous l'impact)
  const ring = new THREE.Mesh(ringGeo(), emat(kind === 'rock' ? '#b8a888' : (color || '#ffe9a0'), 0.6));
  ring.material = ring.material.clone(); ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.06, z); ring.scale.setScalar(0.5); scene.add(ring);
  PFX.ring.push({ mesh: ring, life: kind === 'rock' ? 0.5 : 0.32, max: kind === 'rock' ? 0.5 : 0.32, grow: kind === 'rock' ? 5 : 3 });
  // débris/poussière éphémères (plus généreux pour le rocher)
  const n = kind === 'rock' ? 7 : 4;
  const mcol = kind === 'rock' ? '#9a8e78' : (color || '#ffe9a0');
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(debrisGeo(), mat(mcol));
    m.position.set(x, y, z); const a = fxr() * 6.28, sp = rr(fxr, 1.6, 4.2);
    scene.add(m);
    PFX.debris.push({ mesh: m, vx: Math.cos(a) * sp, vy: rr(fxr, 3, 6), vz: Math.sin(a) * sp, life: rr(fxr, 0.25, 0.5), max: 0.5 });
  }
}
function updateProjFX(dt) {
  for (let i = PFX.strike.length - 1; i >= 0; i--) {
    const s = PFX.strike[i]; s.life -= dt;
    if (s.life <= 0) { scene.remove(s.group); s.glow.dispose(); s.core.dispose(); PFX.strike.splice(i, 1); continue; }
    const k = s.life / s.max * (s.flicker ? 0.55 + 0.45 * fxr() : 1);
    s.glow.opacity = 0.5 * k; s.core.opacity = 0.95 * k;
  }
  for (let i = PFX.ring.length - 1; i >= 0; i--) {
    const r = PFX.ring[i]; r.life -= dt;
    if (r.life <= 0) { scene.remove(r.mesh); r.mesh.material.dispose(); PFX.ring.splice(i, 1); continue; }
    const s = r.mesh.scale.x + r.grow * dt; r.mesh.scale.setScalar(s);
    r.mesh.material.opacity = 0.6 * (r.life / r.max);
  }
  for (let i = PFX.debris.length - 1; i >= 0; i--) {
    const d = PFX.debris[i]; d.life -= dt;
    if (d.life <= 0) { scene.remove(d.mesh); PFX.debris.splice(i, 1); continue; }
    d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
    d.vy -= 18 * dt;                                        // gravité
    if (d.mesh.position.y < 0.08) { d.mesh.position.y = 0.08; d.vy = 0; d.vx *= 0.5; d.vz *= 0.5; }
    const k = Math.max(0.2, d.life / d.max); d.mesh.scale.setScalar(k);
  }
}

/* =====================================================================
 * RAYON DE L'ŒIL (capacité 'auto' beam — docs/10 & 14 §6, combat-sync).
 * Consomme world.beams (marqueur transitoire posé par la sim à la frame de
 * RELEASE = releaseFrac × duration, t décroît de life=BEAM_FX_LIFE→0). La sim
 * applique les dégâts perçants sur le couloir (hit-line au SOL x0,y0→x1,y1) ;
 * ICI on dessine le rayon ARCANE qui PART de l'ŒIL (os de tête échantillonné
 * au release, tête à l'inclinaison max) vers le bout du couloir, et le fait
 * FONDRE sur t/life. Origine FIGÉE à la naissance (flash bref) ; pooling par id.
 * ===================================================================== */
const BEAM_GROUND_Y = 0.8;   // hauteur monde de l'extrémité basse du rayon (niveau torse/sol → le rayon « perce » le couloir)
function buildBeam(bm) {
  const su = (bm.srcId != null) ? U3.get(bm.srcId) : null;
  // ORIGINE = l'ŒIL (ancre enfant de l'os de tête, échantillonnée au release → la tête est à l'inclinaison max).
  //   Repli (source morte / rig sans os de tête) : base de la hit-line, hauteur de torse.
  let ox, oy, oz, rScale;
  if (su && su.eyeAnchor) {
    su.eyeAnchor.updateWorldMatrix(true, false);   // remonte la chaîne (os de tête incliné inclus) puis l'ancre
    su.eyeAnchor.getWorldPosition(_headWorld);
    ox = _headWorld.x; oy = _headWorld.y; oz = _headWorld.z; rScale = su.modelScale || 2.5;
  } else {
    ox = wx(bm.x0); oy = PROJ_LAUNCH_Y; oz = wz(bm.y0); rScale = 2.5;
  }
  // DIRECTION = de l'œil vers le bout du couloir figé (extrémité de la hit-line sim), abaissé au sol → le rayon
  //   plonge depuis l'œil haut et balaie le couloir (cohérent avec la tête piquée vers le bas).
  const ex = wx(bm.x1), ez = wz(bm.y1);
  const dir = new THREE.Vector3(ex - ox, BEAM_GROUND_Y - oy, ez - oz);
  const len = dir.length() || 1; dir.normalize();
  const col = new THREE.Color(bm.color || '#b388ff');
  const g = new THREE.Group();
  const mids = [];
  // cœur émissif fin (clair) + halo (teinté) — cylindres orientés (axe Y → dir), centrés à mi-longueur.
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * rScale, 0.09 * rScale, len, 10), emat('#eee3ff', 0.95));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * rScale, 0.24 * rScale, len, 10), emat(col.getStyle(), 0.4));
  for (const m of [glow, core]) {   // glow d'abord (dessous), cœur ensuite
    m.material = m.material.clone();
    m.quaternion.setFromUnitVectors(_projUp, dir);
    m.position.set(ox + dir.x * len / 2, oy + dir.y * len / 2, oz + dir.z * len / 2);
    g.add(m); mids.push(m);
  }
  // flash à l'ŒIL (éclat de départ).
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.28 * rScale, 12, 12), emat(col.getStyle(), 0.85));
  flash.material = flash.material.clone(); flash.position.set(ox, oy, oz); g.add(flash);
  return { group: g, core: core, glow: glow, flash: flash };
}
function updateBeam(o, bm) {
  const op = clamp(bm.t / (bm.life || BEAM_FX_LIFE), 0, 1);
  o.core.material.opacity = 0.95 * op;
  o.glow.material.opacity = 0.4 * op;
  o.flash.material.opacity = 0.85 * op;
  o.flash.scale.setScalar(0.7 + 0.6 * op);   // l'éclat de départ se resserre en fondant
}
/* Cyclopean wall: courses of rough blocks over the lane width. Block sizes vary with the wall id only (no world.rng);
 * geometries and materials come from the shared box()/mat() caches, so nothing is disposed. */
const WALL_H = 2.3;
function buildWall3D(w) {
  const g = new THREE.Group(), tones = ['#b9ac92', '#a79a80', '#c6baa0'];
  const width = 2 * (CFG.separation.laneHalf + 5) * MAP.sz, depth = 2 * CFG.cyclope.wall.half * MAP.sx;
  for (let row = 0; row < 3; row++) {
    const h = WALL_H / 3, n = row % 2 ? 4 : 5, len = width / n;
    for (let i = 0; i < n; i++) {
      const v = ((w.id * 7 + row * 5 + i * 3) % 5) / 5;   // 0..0.8
      const b = box(depth * (0.9 + 0.1 * (i % 2)), h * 0.95, len * 0.95, tones[(row + i + w.id) % 3], (v - 0.4) * 0.12, h * (row + 0.5), -width / 2 + len * (i + 0.5));
      b.rotation.y = (v - 0.4) * 0.12; b.rotation.x = (v - 0.4) * 0.05;
      g.add(b);
    }
  }
  g.position.set(wx(w.x), -WALL_H, wz(w.y));
  return g;
}
function disposeFxGroup(o) {
  o.group.traverse(function (n) { if (n.isMesh) { n.geometry.dispose(); if (n.material.dispose) n.material.dispose(); } });
}

/* =====================================================================
 * ONDE DU CRI D'EURYALE (world.cries — docs/14 §9.6). Marqueur transitoire
 * posé par la sim à l'instant où l'entrave est appliquée. On dessine une
 * série d'ARCS concentriques (portions d'anneau couvrant le demi-angle du
 * cône) qui NAISSENT à Euryale et se PROPAGENT vers l'avant en fondant sur
 * t/life → une onde sonore visible balayant le cône. Origine ~tête/torse.
 * ===================================================================== */
/* A cone of the simulation laid in the scene: inside `turn`, +X is the axis of the cone and lengths are simulation units, so what is drawn covers exactly the creatures it touches (a metre is not the same along and across the road). */
function groundFan() { const root = new THREE.Group(), turn = new THREE.Group(); root.scale.set(MAP.sx, MAP.sx, MAP.sz); root.add(turn); return { root: root, turn: turn }; }
const aimFan = (turn, m) => { turn.rotation.y = -Math.atan2(m.dy, m.dx); };
const CRI_RINGS = 4, CRI_STEPS = 20;
function buildCriWave(cm) {
  const g = new THREE.Group(), fan = groundFan(), arcs = [], I = [];
  for (let k = 0; k < CRI_STEPS; k++) I.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  for (let i = 0; i < CRI_RINGS; i++) {   // the rings of the wave, one behind the other: flat ribbons
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6 * (CRI_STEPS + 1)), 3)); geo.setIndex(I);
    const m = new THREE.Mesh(geo, emat(cm.color || '#c8a0e0', 0.5).clone()); m.material.side = THREE.DoubleSide; m.material.depthWrite = false; m.frustumCulled = false; fan.turn.add(m); arcs.push(m);
  }
  g.add(fan.root); return { group: g, root: fan.root, turn: fan.turn, arcs: arcs };
}
function updateCriWave(o, cm) {
  const su = U3.get(cm.srcId), op = clamp(cm.t / (cm.life || CRI_FX_LIFE), 0, 1), half = (cm.ang || 30) * Math.PI / 180, road = CFG.separation.laneHalf + 8;   // op: 1 → 0
  o.root.position.set(su ? su.group.position.x : wx(cm.x), 1.2, su ? su.group.position.z : wz(cm.y)); aimFan(o.turn, cm);   // from her chest
  o.arcs.forEach((m, i) => {   // each ring starts later and fades as it goes ; it opens like the cone, then keeps to the road, which no creature leaves
    const ph = (1 - op + i / CRI_RINGS) % 1, r = 5 + ph * ((cm.range || 76) - 5), h = Math.min(half, Math.asin(Math.min(1, road / r))), w = 1.2 + 1.4 * ph, p = m.geometry.attributes.position;
    for (let k = 0; k <= CRI_STEPS; k++) { const a = h * (2 * k / CRI_STEPS - 1), c = Math.cos(a), z = Math.sin(a); p.setXYZ(2 * k, (r - w) * c, 0, (r - w) * z); p.setXYZ(2 * k + 1, (r + w) * c, 0, (r + w) * z); }
    p.needsUpdate = true; m.material.opacity = 0.7 * (1 - ph) * op;
  });
}

/* =====================================================================
 * FAISCEAU DU REGARD PÉTRIFIANT (world.gazes — docs/14 §9.6). Marqueur
 * transitoire posé au MÊME instant que la pétrification. On projette un
 * CÔNE de lumière depuis les YEUX de Méduse (os de tête échantillonné via
 * launchBone) vers la direction visée, + un flash aux yeux. Fond sur t/life.
 * ===================================================================== */
function buildGazeCone(gm) {
  const g = new THREE.Group(), fan = groundFan(), half = (gm.ang || 32) * Math.PI / 180, R = gm.range || 120, N = 24, P = [];
  const at = (i) => { const a = -half + 2 * half * i / N; return [Math.cos(a) * R, 0, Math.sin(a) * R]; };
  for (let i = 0; i < N; i++) P.push(0, 1, 0, ...at(i), ...at(i + 1));   // a sheet of light: its point is at the eyes (y = 1, scaled to their height), it widens down to the edge of the zone
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const layer = (shape, c, o) => { const m = new THREE.Mesh(shape, emat(c, o).clone()); m.material.side = THREE.DoubleSide; m.material.depthWrite = false; fan.turn.add(m); return m; };
  const cone = layer(geo, gm.color || '#9be8b0', 0.34);
  const edge = layer(new THREE.RingGeometry(R * 0.975, R, 32, 1, -half, 2 * half).rotateX(-Math.PI / 2), '#eafff0', 0.6);   // where it stops
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), emat('#eafff0', 0.9).clone()); g.add(fan.root, flash);
  return { group: g, root: fan.root, turn: fan.turn, cone: cone, edge: edge, flash: flash };
}
function updateGazeCone(o, gm) {
  const su = (gm.srcId != null) ? U3.get(gm.srcId) : null;
  if (su && su.launchBone) { su.launchBone.updateWorldMatrix(true, false); su.launchBone.getWorldPosition(_headWorld); }   // her eyes
  else _headWorld.set(su ? su.group.position.x : wx(gm.x), 1.7, su ? su.group.position.z : wz(gm.y));
  o.root.position.set(_headWorld.x, 0.1, _headWorld.z); o.cone.scale.y = (_headWorld.y - 0.1) / MAP.sx; aimFan(o.turn, gm);
  o.flash.position.copy(_headWorld);
  const op = clamp(gm.t / (gm.life || GAZE_FX_LIFE), 0, 1);
  o.cone.material.opacity = 0.34 * op; o.edge.material.opacity = 0.6 * op; o.flash.material.opacity = 0.9 * op;
  o.flash.scale.setScalar(0.7 + 0.7 * op);
}

/* =====================================================================
 * SPIRALE D'ENLACEMENT (constriction Python/Hydre — docs/14 §9.4). Lue sur
 * l'état sim PERSISTANT (u.constrictTargets), pas un marqueur transitoire :
 * des anneaux empilés autour de la proie qui SE RESSERRENT (rayon ↓, opacité
 * ↑, coil qui tourne) à mesure que l'étouffement progresse. Disparaît net au
 * relâchement (le pool retire la clé non revue). Vert-serpent.
 * ===================================================================== */
function buildCoil(u) {
  const g = new THREE.Group();
  const venom = !!(u.constrict && u.constrict.venom);
  const col = new THREE.Color(venom ? '#8fd14f' : '#7ab648');   // Hydre venimeuse = vert acide ; Python = vert olive
  const rings = [];
  const N = 5;
  for (let i = 0; i < N; i++) {
    const tor = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 16), emat(col.getStyle(), 0.6));
    tor.material = tor.material.clone();
    tor.rotation.x = Math.PI / 2;                               // anneau horizontal (axe vertical) → boucle autour du corps
    g.add(tor); rings.push(tor);
  }
  return { group: g, rings: rings, col: col };
}
function updateCoil(o, prey, prog, t) {
  const pu = U3.get(prey.id);
  const bx = pu ? pu.group.position.x : wx(prey.x);
  const bz = pu ? pu.group.position.z : wz(prey.y);
  const sf = prey.rank === 'legendaire' ? 1.5 : prey.rank === 'mythique' ? 1.2 : 1;   // proie plus grosse → spirale plus large
  const N = o.rings.length;
  const R0 = 0.95 * sf, hTop = 2.3 * sf;
  for (let i = 0; i < N; i++) {
    const r = o.rings[i];
    const fy = i / (N - 1);
    const rad = R0 * (1 - 0.5 * prog) * (0.78 + 0.28 * Math.sin(fy * Math.PI));   // resserrement ∝ étouffement + galbe « tonneau »
    r.scale.set(rad, rad, rad);
    r.position.set(bx, 0.4 + fy * hTop, bz);
    r.rotation.z = t * (1.6 + prog * 2.5) + i * 0.7;           // coil qui tourne, plus vite quand ça serre
    r.material.opacity = 0.4 + 0.5 * prog;                     // plus opaque à mesure que ça étouffe
  }
}
