/* =====================================================================
 * Myths Fight 3D — models.js
 * Définitions de DONNÉES des modèles 3D (extraites de render3d.js pour
 * découpler l'agent modelisation-3d de l'agent ui-ux). Objets purs :
 * url / height|scale / faceOffset / yOffset / clips / ranks.
 * ⚠️ Doit être chargé AVANT js3d/render3d.js (cf. index.html).
 * Les caches runtime (loadedModels, loadedBuildingModels) restent dans render3d.js.
 * ===================================================================== */

/* Modèles animés par créature (docs/10, docs/11).
 * Champs : url, clips (état logique -> nom EXACT du clip dans le fichier),
 *   height (hauteur cible en u. de jeu)  OU  scale (échelle explicite),
 *   faceOffset (radians, corrige l'axe avant), yOffset (décalage vertical fin).
 * Variantes : `ranks: { mythique, legendaire }` = modèle par PALIER (rangs 3-6 / rang 7), fusionné par-dessus la racine ;
 *   une lignée à QUATRE paliers (Olympe) ajoute `ranks.mythologique` = rangs 5-6, et `mythique` ne vaut plus que pour 3-4 ;
 *   `byRank: { 2: {…}, 4: {…}, … }` (facultatif) = modèle par RANG 1-7, fusionné par-dessus l'entrée de son palier
 *   (racine pour 1-2, ranks.mythique pour 3-6, ranks.legendaire pour 7) ; `rankScale` (facultatif, dans n'importe laquelle
 *   de ces entrées) remplace l'échelle de palier RANK_SCALE du renderer pour ce rang (croissance progressive, docs/03 règle 15).
 *   Fusions SUPERFICIELLES : un champ posé à la racine est hérité tant qu'une entrée plus précise ne le ré-énonce pas.
 *   La résolution est faite par unitModelDef() (bas de ce fichier), partagée par le renderer, le viewer et tools/mf3d. */
const UNIT_MODELS = {
  oly_hoplite: {   // Phalange : UN SEUL HOMME du rang 1 au rang 7, quatre armures (docs/05). Corps Hyper3D, sources/olympe/phalange_build.py.
    // Gestes des anciens Hoplite et Champion (rig Mixamo), lance et bouclier sur leurs propres os (Spear, Shield) : lâchés dans Death.
    // walkRate = foulée mesurée (pied porteur) ramenée à la vitesse de déplacement : 1,68 u/s / (foulée × échelle) / (16/18).
    url: 'assets/models/olympe/creatures/hoplite_citoyen.glb', scale: 1.53, faceOffset: 0, yOffset: 0, walkRate: 0.85,
    // brace = tenue de FORMATION (Synaspismos, docs/14 §9.1) : bouclier planté, lance à l'horizontale. Repli → idle si absent.
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', death: 'Death' },
    // CONTRAT DE SYNCHRO COMBAT (docs/10) : la main qui tient la lance ; contact = extension max, mesurée à 0,44 du clip Attack.
    impactSocket: 'mixamorig:RightHand', impactFrac: 0.43, clipDuration: 1.233,
    byRank: { 2: { url: 'assets/models/olympe/creatures/hoplite_citoyen_r2.glb' } },   // + épaulières, cimier plus haut, emblème sur le bouclier
    ranks: {   // tailles (docs/05, à équilibrer) : 1 / 1,12 / 1,26 / 1,45
      mythique: { url: 'assets/models/olympe/creatures/myrmidon.glb', rankScale: 1.12, walkRate: 0.71,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', death: 'Death', braceWalkF: 'BraceWalkF', braceWalkB: 'BraceWalkB', braceWalkL: 'BraceWalkL', braceWalkR: 'BraceWalkR' } },
      mythologique: { url: 'assets/models/olympe/creatures/sparte.glb', rankScale: 1.26, walkRate: 0.59,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', death: 'Death', braceWalkF: 'BraceWalkF', braceWalkB: 'BraceWalkB', braceWalkL: 'BraceWalkL', braceWalkR: 'BraceWalkR' } },
      // Ényalios : + Appel aux armes (rally, lance dressée à 0,48) et marche bouclier levé (shieldWalk).
      legendaire: { url: 'assets/models/olympe/creatures/enyalios.glb', rankScale: 1.45, walkRate: 0.54,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', death: 'Death', braceWalkF: 'BraceWalkF', braceWalkB: 'BraceWalkB', braceWalkL: 'BraceWalkL', braceWalkR: 'BraceWalkR', rally: 'Rally', shieldWalk: 'ShieldWalk' } },
    },
  },
  oly_chasseur: {   // Mortel : corps et texture 2K Hyper3D, rig adapté à la pose en A (toxotes/build_huntress.py).
    // Motions Mixamo et chute maison retargetées. Arc lâché à 20/30 s dans Death.
    url: 'assets/models/olympe/creatures/toxotes.glb', height: 2.6, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    // Le projectile part de la main gauche. La flèche de l'arc disparaît à 0,62 × 1,6 s.
    // TRAIT D'ATALANTE (docs/14 §9.2) : réutilise ce contrat (même launchBone, même releaseFrac) ; clip Attack joué en 'aim' puis 'trait'.
    launchBone: 'mixamorig:LeftHand', releaseFrac: 0.62, clipDuration: 1.600,
    ranks: {   // Corps Hyper3D (sources/olympe/lignees_build.py) : mêmes gestes, même arc et même contrat que la Chasseresse.
      mythique: { url: 'assets/models/olympe/creatures/femme_ourse.glb', scale: 1.43, rankScale: 1.15, walkRate: 0.90 },
      mythologique: { url: 'assets/models/olympe/creatures/atalante.glb', scale: 1.43, rankScale: 1.27, walkRate: 0.81 },
      legendaire: { url: 'assets/models/olympe/creatures/callisto.glb', scale: 1.43, rankScale: 1.40, walkRate: 0.74 },
    },
  },
  oly_limier: {   // Corps fal.ai au rang Mortel. Molosse sur rig Mesh2Motion, mâchoire articulée sur Chin.
    // 2026-12-16 : GLB d'origine restauré (anims d'origine) ; seul ajout = clip Death retargeté depuis le rig maison (sources/olympe/death_retarget/).
    url: 'assets/models/olympe/creatures/molosse.glb', height: 1.6, faceOffset: 0, yOffset: 0,   // Mesh2Motion a gardé l'orientation (face +Z) → faceOffset 0 comme les humanoïdes
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' },   // 'Walk' = trot (meute_build.py) ; le galop 'Run' reste dans le GLB
    walkRate: 0.99,   // patte posée 1,91 u/s dans le clip ; vWorld = 30 · MAP.sx = 3,15 u/s = 1,91 × clamp(30/18) 1,667 × 0,99 (docs/10)
    // CONTRAT DE SYNCHRO COMBAT — mêlée/morsure (cf. docs/10, combat-sync). impactSocket = 'Head' (gueule) : le coup est
    //   porté par la tête/mâchoire. impactFrac = CLAQUEMENT : la tête lunge vers l'avant à l'extension max (+Z monde,
    //   farthest-from-start) à frac 0,525 sur le clip Bite (0,867 s). MÊME clip/rig pour Orthros & Cerbère (rig canin
    //   multi-têtes) → frac PARTAGÉE. clipDuration 0,867 s.
    impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.867,
    ranks: {   // Corps Hyper3D, gestes du Molosse, un cou et une tête articulés par gueule (sources/olympe/meute_build.py).
      // 'Head' = la tête qui mord à l'instant du contrat ; les autres mordent juste avant ou après.
      // walkRate : même calcul que le Molosse, patte posée à 2,04 / 1,95 / 2,65 u/s dans le clip : aucun glissement.
      mythique: { url: 'assets/models/olympe/creatures/orthros.glb', scale: 1.30, rankScale: 1, walkRate: 0.93,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' }, impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.833 },
      mythologique: { url: 'assets/models/olympe/creatures/cerbere.glb', scale: 1.90, rankScale: 1, walkRate: 0.97,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' }, impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.833 },
      legendaire: { url: 'assets/models/olympe/creatures/cerbere_dechaine.glb', scale: 2.40, rankScale: 1, walkRate: 0.71,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' }, impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.833 },
    },
  },
  oly_serpent: {   // Corps fal.ai au rang Mortel. Serpent sur rig Mesh2Motion, mâchoire articulée sur mouth.
    // 2026-12-16 : GLB d'origine restauré (anims d'origine) ; seul ajout = clip Death retargeté depuis le rig maison (sources/olympe/death_retarget/).
    url: 'assets/models/olympe/creatures/serpent.glb', scale: 1.3, faceOffset: 0, yOffset: 0.012,   // ~2.6 m de long, à plat ; faceOffset 0 → tête vers l'ennemi (vérifié)
    clips: { idle: 'Idle', walk: 'Side winding', attack: 'Bite', death: 'Death' },   // déplacement = reptation (Side winding)
    // CONTRAT DE SYNCHRO COMBAT — mêlée/morsure (cf. docs/10, combat-sync). impactSocket = 'head' (gueule). impactFrac =
    //   FRAPPE : la tête/gueule se détend vers l'avant à l'extension max (farthest-from-start) à frac 0,475 sur le clip
    //   Bite (1,250 s). Les 3 rangs ont des clips/rigs DISTINCTS → impactSocket/impactFrac/clipDuration PAR RANG ci-dessous.
    impactSocket: 'head', impactFrac: 0.475, clipDuration: 1.250,
    ranks: {   // Corps Hyper3D, squelette tiré de la forme : une chaîne d'os par cou (sources/olympe/hydre_build.py).
      // 'head1' = la tête centrale, qui frappe à l'instant du contrat ; les autres s'échelonnent autour.
      mythique: { url: 'assets/models/olympe/creatures/jeune_hydre.glb', scale: 1.25, rankScale: 1, yOffset: 0, walkRate: 1,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' },
        impactSocket: 'head1', impactFrac: 0.45, clipDuration: 2.000 },
      mythologique: { url: 'assets/models/olympe/creatures/hydre_lerne.glb', scale: 1.95, rankScale: 1, yOffset: 0, walkRate: 1,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' },
        impactSocket: 'head1', impactFrac: 0.45, clipDuration: 2.000 },
      legendaire: { url: 'assets/models/olympe/creatures/hydre_immortelle.glb', scale: 2.35, rankScale: 1, yOffset: 0, walkRate: 1,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite', death: 'Death' },
        impactSocket: 'head1', impactFrac: 0.45, clipDuration: 2.000 },
    },
  },
  oly_gorgone: {   // Mortel (rangs 1-2) : « Dame aux tresses », la Méduse du sceptique (docs/05). UN corps Hyper3D pour les deux rangs.
    // Rig adapté à la pose en A et poids peints (sources/olympe/mortels_build.py) ; clips et arc de la Chasseresse.
    // Elle TIRE À L'ARC : contrat de la Chasseresse (main gauche, 0,62 × 1,6 s ; projReleaseFrac dans rankBase.mortel).
    // Euryale et Méduse projettent leur regard : elles redéclarent leur contrat complet ci-dessous.
    url: 'assets/models/olympe/creatures/dame_tresses.glb', scale: 1.45, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    launchBone: 'mixamorig:LeftHand', releaseFrac: 0.62, clipDuration: 1.600,
    byRank: { 2: { url: 'assets/models/olympe/creatures/dame_tresses_r2.glb' },   // + diadème, attaches de tresses et bracelets en serpent
      3: { url: 'assets/models/olympe/creatures/stheno.glb', rankScale: 1.12, walkRate: 1.01 } },   // Sthéno (rang 3) ; Euryale (rang 4) a le même corps en d'autres couleurs
    ranks: {   // Corps Hyper3D (sources/olympe/lignees_build.py). Elles projettent leur REGARD : tête rejetée puis lancée à 0,57 × 1,233 s.
      mythique: { url: 'assets/models/olympe/creatures/stheno_euryale.glb', scale: 1.45, rankScale: 1.17, walkRate: 0.96,
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
      mythologique: { url: 'assets/models/olympe/creatures/meduse.glb', scale: 1.45, rankScale: 1.30, walkRate: 0.99,
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
      legendaire: { url: 'assets/models/olympe/creatures/meduse_egide.glb', scale: 1.45, rankScale: 1.42, walkRate: 0.91,
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
    },
  },
  oly_geant: {   // Mortel (rangs 1-2) : « Berger au crâne », le Cyclope du sceptique (docs/05) : deux yeux, un crâne d'éléphant nain sur la tête.
    // UN corps Hyper3D pour les deux rangs, rig adapté à la pose en A et poids peints (sources/olympe/mortels_build.py) ;
    // clips de l'ancien Cyclope mortel (cyclope.glb), même geste d'écrasement et même durée.
    url: 'assets/models/olympe/creatures/berger_crane.glb', scale: 1.75, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/olympe/creatures/berger_crane_r2.glb' } },   // + défenses et cape de peaux
    // walkRate = CALIBRATION ANTI FOOT-SLIDING : multiplicateur de la cadence du clip Walk (timeScale, appliqué APRÈS le
    //   clamp dans render3d.switchAction) pour que le pied posé recule à la vitesse de déplacement (sim speed 12 × MAP.sx
    //   0.105 = 1.26 u/s). Vitesse moyenne du pied porteur à timeScale 1 : 2.21 u/s (ancien cyclope.glb : 2.54 à 0.75)
    //   → 0.75 × 2.54 / 2.21 = 0.86. Les rangs supérieurs ont leur propre valeur.
    walkRate: 0.86,
    // CONTRAT DE SYNCHRO COMBAT — Berger (mortel) = MÊLÉE d'écrasement (cf. docs/10, combat-sync). impactSocket =
    //   'mixamorig:RightHand' (main qui écrase). impactFrac = apex du geste : la main de jet atteint l'extension max
    //   avant (peakFwdZ + maxStep) à frac 0,50 sur le clip Attack de cyclope.glb, repris tel quel (2,700 s). clipDuration 2,700 s.
    //   ⚠️ N'affecte QUE le Berger : Artisan/Ouranien (rangs distance) ont leur propre contrat launchBone ci-dessous.
    impactSocket: 'mixamorig:RightHand', impactFrac: 0.50, clipDuration: 2.700,
    // ===== CONTRAT VISUEL « Rayon de l'œil » (capacité 'auto' beam — docs/10 & 14 §6, agent combat-sync) =====
    //   Hérité par les 3 rangs (Object.assign base→rang) ; n'est UTILISÉ que pendant u.anim==='cast' (seuls
    //   l'Artisan myth + l'Ouranien lég portent la capacité 'oeil-fulgurant', cf. data.js rankCapacites). Le rig
    //   Mixamo est commun aux 3 GLB (cyclope/gigas/titan) → même os de tête. Données purement RENDERER :
    //   beamHeadBone   : os de la TÊTE — pivot de l'inclinaison procédurale ET ancrage de l'origine du rayon.
    //   beamPitchAxis  : axe LOCAL de l'os de tête autour duquel piquer (résolu headless, 2026-06-29). 'x' = axe
    //                    latéral oreille→oreille du Head Mixamo. Pitch de +60° autour de +X local → la face tourne
    //                    vers le BAS+AVANT (look.y = −sin60 = −0,866, horizontale = cos60 le long du forward,
    //                    horizDot 0,9998) : nick pur, sans lacet ni roulis. beamPitchSign +1 = vers le bas.
    //   beamEyeForward/beamEyeUp : offset (unités MONDE, ÷ scale du modèle au runtime → ancre locale constante en
    //                    monde) de l'ŒIL UNIQUE depuis le pivot de l'os de tête, vers l'AVANT de la face / un peu
    //                    HAUT. Suit l'inclinaison (l'ancre est enfant de l'os) → l'œil descend avec la tête. Le
    //                    rayon NAÎT là. Calibré au rendu headless (gigas/titan). « à équilibrer ».
    //   ⚠️ headPitchDeg (60°) et color (#b388ff) NE sont PAS dupliqués ici : foi côté SIM (data.js, cap
    //      'oeil-fulgurant'). Le renderer lit l'angle sur u.capacites et la teinte sur world.beams[].color.
    beamHeadBone: 'mixamorig:Head', beamPitchAxis: 'x', beamPitchSign: 1, beamEyeForward: 0.95, beamEyeUp: 0.15,
    ranks: {   // Corps Hyper3D, gestes des anciens Cyclopes redressés : un géant se tient droit (sources/olympe/lignees_build.py).
      // Attaque de base = MÊLÉE à tous les rangs (contrat de lignée : main droite, 0,50 × 2,7 s).
      // Artisan : masse de pierre dans la main droite. Pas de lancer (Mur cyclopéen).
      mythique: { url: 'assets/models/olympe/creatures/cyclope_artisan.glb', scale: 1.75, rankScale: 1.37, yOffset: 0, walkRate: 0.56, clipDuration: 2.700 },
      // Polyphème (rangs 5-6) : corps Hyper3D, gestes de l'ancien Cyclope redressés, pin ébranché dans la main gauche (os 'Staff',
      //   sources/olympe/mortels_build.py). Pas de clip 'Throw' : Catapulter joue la frappe sur place (duration 2,7 s, releaseFrac 0,5,
      //   sans lunge : js/data.js). Attack est recalé pour que la main balaie l'avant à 0,50. Foulée 1.027 u/s à l'échelle 1 → walkRate.
      mythologique: { url: 'assets/models/olympe/creatures/polypheme.glb', scale: 1.75, yOffset: 0, rankScale: 1.5,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Attack', death: 'Death' },
        walkRate: 0.70,
        launchBone: 'mixamorig:RightHand', clipDuration: 2.700,
        catapultClip: 'Attack', catapultDuration: 2.700, catapultReleaseFrac: 0.50, catapultAdvanceMeters: 0 },
      // Ouranien : marteau de forge dans la main gauche, la droite lance les rochers. Le clip 'Throw' avance le corps d'autant que
      //   l'ancien (3,057 m × 2,754, cf. `lunge` dans js/data.js) ; lâcher à 0,58 × 2,8 s.
      legendaire: { url: 'assets/models/olympe/creatures/cyclope_ouranien.glb', scale: 1.75, rankScale: 1.66, yOffset: 0, walkRate: 0.54,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Throw', death: 'Death' },
        launchBone: 'mixamorig:RightHand', clipDuration: 2.700, beamEyeForward: 0.58, beamEyeUp: 0.35,
        catapultClip: 'Throw', catapultDuration: 2.800, catapultReleaseFrac: 0.58, catapultAdvanceMeters: 2.898 },
    },
  },
  // ===== Neutre — créatures sans faction (galerie seule, pas d'unité de combat dans data.js).
  //   Le préfixe « neu_ » crée une section « Neutre » dans la galerie (groupée par key.slice(0,3)).
  neu_cheval: {   // Cheval (monture nue) → modèle maison (Blender) + rig maison ; pas d'Attack (animal de galerie)
    // rest-bbox FIABLE (vrai mesh 3D) → on garde « height » (galerie : sc=1.0, donc taille finale = height). Sabots à z=0 (minY≈0 → yOffset 0).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche). Clips Idle/Walk uniquement (cheval libre, pas de combat).
    url: 'assets/models/olympe/creatures/cheval.glb', height: 2.0, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk' },
  },
  // ===== Asgard — créatures Mortelles (modèles maison Blender + rig MANUEL maison + anims keyframées,
  //   exportées en NLA → clips Idle/Walk/Attack). rest-bbox FIABLE (rig maison, pas Mixamo) → height|scale explicite.
  asg_berserker: {   // Raider (lignée berserker, melee) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/berserker/raider.blend, cf. docs/12 « Cas du Raider »).
    // Pillard viking maison (4 112 tris, couleurs de sommets + 4 matériaux) + armature maison 32 os + 4 actions keyframées à 30 i/s.
    // Hache = os racine `Axe`, rigide dans la main droite (`Hand.R`) ; bouclier = os racine `Shield`, rigide dans la main gauche (`Hand.L`) ;
    //   les deux tombent au sol pendant Death (bouclier qui roule puis se couche). Os `Spit` = crachat de l'Idle.
    // rest-bbox FIABLE (vrai mesh, pas un Mixamo pur) → height direct : 2.8 (≈ Hoplite) → scale ≈1.374, pieds à 0 (MESURÉ harnais three.js, minY 0).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié vue de dessus).
    // walkRate 1.83 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 1,00 u modèle / cycle Walk 1,333 s → pied posé 0,75 u/s ×1,374 = 1,03 u/s ;
    //   vWorld = 20 · MAP.sx = 2,1 u/s → ts* = 2,04 = clamp(20/18) 1,111 × 1,83. (À équilibrer.)
    // Contrat combat (BRANCHÉ 2026-12-15 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : contact du fer de hache à l'image 22/45 du clip Attack (1,5 s) →
    //   impactFrac ≈ 0.489 (t = 0,733 s), os `Axe` (ou `Hand.R`). Death = LoopOnce + clamp (galerie ET jeu : lecture de mort générique du renderer, docs/10).
    url: 'assets/models/asgard/creatures/berserker.glb', height: 2.8, faceOffset: 0, yOffset: 0, walkRate: 1.83, walkRateRankScaled: true,
    impactSocket: 'Axe', impactFrac: 0.489, clipDuration: 1.5,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  asg_loup: {   // Loup (fast) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/loup/loup.blend, cf. docs/12 « Cas du Loup »).
    // Maillage maison low-poly à touffes (3 188 tris, couleurs de sommets + 3 matériaux) + armature quadrupède maison 32 os
    //   (IK des 4 pattes, ressorts cou/tête/mâchoire/langue/oreilles/queue) + 4 actions keyframées à 30 i/s.
    // rest-bbox FIABLE (vrai mesh) → height direct : 1.5 → scale ≈1.226, pattes à 0 (MESURÉ harnais three.js).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → museau vers +X (camp gauche, vérifié vue de dessus).
    // Walk = GALOP ROTATOIRE sur place (unité fast). walkRate 0.76 = ANTI FOOT-SLIDING (méthode docs/10) : coussinet posé
    //   2,04 u modèle/s (foulée 1,224 u / cycle 0,6 s) ×1,226 = 2,50 u/s ; vWorld = 30 · MAP.sx = 3,15 u/s → ts* = 1,26
    //   = clamp(30/18) 1,667 × 0,76. (À équilibrer.)
    // Contrat combat (BRANCHÉ 2026-12-15 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : la mâchoire se referme (morsure) à l'image 14/32 du clip
    //   Attack (1,067 s) → impactFrac ≈ 0.4375 (t = 0,467 s), os `Jaw` (ou `Head`). Death = LoopOnce + clamp (galerie).
    url: 'assets/models/asgard/creatures/loup.glb', height: 1.5, faceOffset: 0, yOffset: 0, walkRate: 0.76, walkRateRankScaled: true,
    impactSocket: 'Jaw', impactFrac: 0.4375, clipDuration: 1.067,   // contrat combat-sync (docs/10)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  asg_geant: {   // Troll (heavy) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/troll/troll.blend, cf. docs/12 « Cas du Troll »).
    // Maillage maison voûté (3 718 tris, couleurs de sommets + 3 matériaux) + armature maison 34 os + 4 actions keyframées à 30 i/s.
    // Gourdin = os racine `Club`, rigide dans la main droite (`Hand.R`) jusqu'au lâcher de Death ; la main gauche le saisit pendant Attack.
    // rest-bbox FIABLE (vrai mesh, pas un Mixamo pur) → height direct : 3.7 → scale ≈1.383, pieds à 0 (MESURÉ harnais three.js, minY 0).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié vue de dessus).
    // walkRate 2.6 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 0,91 u modèle / cycle Walk 1,733 s → pied posé 0,525 u/s ×1,383 = 0,726 u/s ;
    //   vWorld = 12 · MAP.sx = 1,26 u/s → ts* = 1,735 = clamp(12/18) 0,667 × 2,6. (À équilibrer : plus bas = démarche plus lente mais pieds qui glissent.)
    // Contrat combat (BRANCHÉ 2026-12-15 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : contact du gourdin au sol à l'image 50/75 du clip Attack (2,5 s) →
    //   impactFrac ≈ 0.667 (t = 1,667 s), os `Club` (ou `Hand.R`). Death = LoopOnce + clamp (galerie ET jeu : lecture de mort générique du renderer, docs/10).
    url: 'assets/models/asgard/creatures/troll.glb', height: 3.7, faceOffset: 0, yOffset: 0, walkRate: 2.6, walkRateRankScaled: true,
    impactSocket: 'Club', impactFrac: 0.667, clipDuration: 2.5,   // contrat combat-sync (docs/10)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  asg_valkyrie: {   // Corbeau (flyer) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/valkyrie/corbeau.blend, cf. docs/12 « Cas du Corbeau »).
    // Maillage maison 2 796 tris, armature d'oiseau 22 os. FLYER : rest = pose de vol plané, point bas à 0, surélevé par yOffset.
    // scale explicite 1.5 (envergure ≈ 2.9 m en jeu, MESURÉ harnais three.js) ; Death descend de yOffset/scale = 0.867 u modèle → minY 0.003 au sol.
    // walkRate 0.84 : pas de pied à caler (vol) → cadence choisie pour un cycle Walk (1.333 s) joué en ≈1.1 s : clamp(26/18) × 0.84 ≈ 1.21. À équilibrer.
    // Attack : lâcher du projectile (bec ouvert, os Head/Jaw) à l'image 20/42 → projReleaseFrac ≈ 0.476 (BRANCHÉ 2026-12-15 : projReleaseFrac dans js/data.js + launchBone ci-dessous).
    url: 'assets/models/asgard/creatures/corbeau.glb', scale: 1.5, faceOffset: 0, yOffset: 1.3, yOffsetRankScaled: true, walkRate: 0.84,
    // yOffsetRankScaled : altitude × échelle de rang (1,3 / 1,72 / 2,21 m) → Death atterrit au sol aux 3 rangs (MESURÉ en jeu, skinning CPU).
    launchBone: 'Head', releaseFrac: 0.476, clipDuration: 1.4,   // contrat combat-sync (docs/10) : le projectile naît à la tête (bec), miroir de projReleaseFrac
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  asg_draugr: {   // Draugr (tank) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/draugr/draugr.blend, cf. docs/12 « Cas du Draugr »).
    // Mort-vivant viking décharné maison (3 414 tris, couleurs de sommets + 5 matériaux dont `Draugr glow` émissif pour les yeux)
    //   + armature maison 31 os + 4 actions keyframées à 30 i/s (raideur, tenues immobiles et à-coups de cadavre).
    // Épée = os racine `Sword`, rigide dans la main droite (`Hand.R`) ; bouclier fendu = os racine `Shield`, rigide dans la main gauche
    //   (`Hand.L`) ; les deux tombent au sol pendant Death.
    // rest-bbox FIABLE (vrai mesh, pas un Mixamo pur) → height direct : 2.8 (≈ Raider) → scale ≈1.362, pieds à 0 (MESURÉ harnais three.js).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié).
    // walkRate 1.93 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 1,15 u modèle / cycle Walk 1,6 s → pied posé 0,72 u/s ×1,362 = 0,98 u/s ;
    //   vWorld = 16 · MAP.sx = 1,68 u/s → ts* = 1,71 = clamp(16/18) 0,889 × 1,93. (À équilibrer.)
    // Contrat combat (BRANCHÉ 2026-12-15 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : la lame passe à l'horizontale devant, hauteur de poitrine, à l'image 30/54
    //   du clip Attack (1,8 s) → impactFrac ≈ 0.556 (t = 1,0 s), os `Sword` (ou `Hand.R`) ; puis elle reste plantée au sol (images 32-41).
    //   Death = LoopOnce + clamp (galerie ET jeu : lecture de mort générique du renderer, docs/10).
    url: 'assets/models/asgard/creatures/draugr.glb', height: 2.8, faceOffset: 0, yOffset: 0, walkRate: 1.93, walkRateRankScaled: true,
    impactSocket: 'Sword', impactFrac: 0.556, clipDuration: 1.8,   // contrat combat-sync (docs/10)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  asg_serpent: {   // Serpent (aoe) → NOUVEAU modèle 2026-12 (source assets/models/sources/asgard/serpent/serpent.blend, cf. docs/12 « Cas du Serpent »).
    // Serpent de Midgard maison (3 070 tris, couleurs de sommets + 3 matériaux : écailles vert-de-mer/gris à rubans entrelacés,
    //   ventre crème à écailles ventrales, crête dorsale dorée, cornes rejetées, yeux d'ambre, langue fourchue) + armature maison 20 os
    //   (Root, 4 Neck, Head, Jaw, Tongue, 12 Tail) + 4 actions à 30 i/s. Corps posé par une courbe d'abscisse conservée (ventre jamais sous le sol).
    // rest = corps étendu à plat (rest-bbox fiable) → scale explicite 2.0 (≈4,8 m déroulé, ~2,4 m lové), minY ≥ 0 dans les 4 clips (MESURÉ harnais three.js).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié vue de dessus).
    // Walk = reptation latérale en place (onde voyageuse λ = 0,80 u le long du corps, cycle 0,8 s) : onde projetée 0,687 u / 0,8 s = 0,858 u/s
    //   ×2.0 = 1,717 u/s ; vWorld = 15 · MAP.sx = 1,575 u/s → ts* = 0,917 = clamp(15/18) 0,833 × 1.10 (le tracé reste fixe au sol). À équilibrer.
    // Contrat combat (BRANCHÉ 2026-12-15 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : frappe tête/mâchoire au sol devant à l'image 19/36 du clip Attack (1,2 s)
    //   → impactFrac ≈ 0.528 (t = 0,633 s), os `Head` (ou `Jaw`). Death = LoopOnce + clamp (galerie).
    url: 'assets/models/asgard/creatures/serpent.glb', scale: 2.0, faceOffset: 0, yOffset: 0, walkRate: 1.10, walkRateRankScaled: true,
    impactSocket: 'Head', impactFrac: 0.528, clipDuration: 1.2,   // contrat combat-sync (docs/10)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
  },
  // ===== Khemet — créatures Mortelles (modèles maison Blender + rig MANUEL maison : armature bpy +
  //   auto-weights heat-map (ou enveloppes pour les ailes fines du héron) + clips keyframés exportés en
  //   NLA → Idle/Walk/Attack). rest-bbox FIABLE (rig maison, pas Mixamo) → height|scale explicite calé par
  //   rendu headless. Tous : mesh face −Y → +Z en glTF, faceOffset 0 (tête vers +X camp gauche, vérifié vue de dessus).
  //   ⚠️ REFONTE 7 LIGNÉES (juin) : data.js a remplacé les 6 anciennes lignées Khemet par 7 nouvelles
  //   (embaume/serpopard/chacal/scorpion/serpent/sobek/aigle). Convention Khemet conservée : UN modèle par
  //   lignée (réutilisé pour les 3 rangs Mortel/Mythique/Légendaire). Certains modèles réutilisent un asset
  //   existant à titre PROVISOIRE en attendant un modèle dédié (cf. notes « À CRÉER » ci-dessous).
  khe_bia: {   // Légion du Bia (tank, ex-Soldats de Montou, 2026-12-21), rang Mortel « Conscrit » → NOUVEAU modèle 2026-12 (source assets/models/sources/khemet/montou/soldat.blend, cf. docs/12 « Cas du Soldat de Montou »).
    // 2026-12-21 : CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 348 tris, texture 1024 éclaircie pour l'affichage du jeu), reposé dans la pose
    //   de repos de l'armature maison et pesé par sources/khemet/bia/fal_humanoid_skin.py (2026-12-22 ; appelé par sources/khemet/montou/soldat_fal_graft.py). Deux maillages skinnés :
    //   `SoldatFal` (corps) + `SoldatProps` (lance et bouclier faits main, 552 tris, couleurs de sommets) = 2 900 tris. Torse nu, pagne de lin à devanteau rayé,
    //   coiffe de toile. Armature maison 31 os + 4 actions keyframées à 30 i/s INCHANGÉES (soldat.blend). Plus de Mixamo.
    // Lance = os racine `Spear` (pointe = os `SpearTip`), rigide dans la main droite (`Hand.R`), tenue par-dessous ; bouclier = os racine `Shield`,
    //   rigide dans le poing gauche (`Hand.L`, poignée centrale) ; les deux tombent au sol pendant Death.
    // rest-bbox FIABLE (vrai mesh ; au repos la lance est couchée à hauteur de main, elle ne rallonge PAS la bbox en hauteur) → height = hauteur du CORPS :
    //   2.533 → scale ≈1.265 (corps IA 2,002 u de haut contre 1,976 : height relevé pour GARDER l'échelle, donc walkRate et portée de la lance), pieds à 0 (MESURÉ glb-check). Reste sous le Medjaÿ (2,95 × 1,32) et Montou (3,4 × 1,7).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié glb-check).
    // walkRate 1.74 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 1,029 u modèle / cycle Walk 1,2 s → pied posé 0,857 u/s ×1,265 = 1,085 u/s ;
    //   vWorld = 16 · MAP.sx = 1,68 u/s → ts* = 1,549 = clamp(16/18) 0,889 × 1,74. (À équilibrer.)
    // Contrat combat (BRANCHÉ 2026-12-19 : meleeImpactFrac dans js/data.js + contrat ci-dessous) : extension max de la pointe à l'image 19/45 du clip Attack (1,5 s) →
    //   impactFrac ≈ 0.422 (t = 0,633 s), os `SpearTip`. Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    // RANGS 2 À 7 (2026-12-21) : un modèle PAR RANG, même armature 31 os et mêmes 4 actions que le Conscrit (corps IA greffés par
    //   sources/khemet/bia/bia_fal_graft.py, cf. docs/12 « Cas de la Légion du Bia ») → tous héritent de la racine : clips (avec death), contrat SpearTip 0.422 / 1,5 s
    //   (MESURÉ identique aux 7 rangs, glb-check --contact SpearTip), faceOffset, yOffset. Seuls url, height et rankScale changent.
    //   height = 1,26547 × hauteur du GLB → MÊME échelle de modèle que le Conscrit (hanches, genoux et prises d'armes aux mêmes cotes) ; les 7 corps font ~2,0 depuis l'ajustement membre par membre (2026-12-22).
    //   rankScale = croissance progressive (docs/03 règle 15), remplace RANK_SCALE de palier : 1 · 1,06 · 1,14 · 1,24 · 1,36 · 1,5 · 1,7 (à équilibrer).
    //   walkRateRankScaled : la foulée-monde grandit avec rankScale → cadence = 1.74 / rankScale (anti foot-sliding conservé à tous les rangs).
    //   ranks = modèle du PREMIER rang de chaque palier (rang 3 Veilleur du Seuil, rang 7 L'Impérissable) : sert au viewer, au pipeline et de repli ;
    //   byRank complète les rangs 2, 4, 5 et 6. Rang 7 : lance-sceptre (talon fourchu en ouas, disque solaire) sur les mêmes os Spear/SpearTip, bouclier de fer.
    url: 'assets/models/khemet/creatures/soldat_montou.glb', height: 2.533, faceOffset: 0, yOffset: 0, walkRate: 1.74, walkRateRankScaled: true,
    impactSocket: 'SpearTip', impactFrac: 0.422, clipDuration: 1.5,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (js/data.js), valable aux 7 rangs
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {
      mythique:   { url: 'assets/models/khemet/creatures/bia_r3.glb', height: 2.517, rankScale: 1.14 },   // rang 3 — Veilleur du Seuil (épaulières, collier)
      legendaire: { url: 'assets/models/khemet/creatures/bia_r7.glb', height: 2.498, rankScale: 1.7 },    // rang 7 — L'Impérissable (armure intégrale, masque)
    },
    byRank: {
      2: { url: 'assets/models/khemet/creatures/bia_r2.glb', height: 2.512, rankScale: 1.06 },   // Porte-Éclat (brassard, éclat dans la poitrine)
      4: { url: 'assets/models/khemet/creatures/bia_r4.glb', height: 2.552, rankScale: 1.24 },   // Lance d'Aube (plastron, jambières)
      5: { url: 'assets/models/khemet/creatures/bia_r5.glb', height: 2.507, rankScale: 1.36 },   // Fils des Étoiles (presque tout couvert, capuche némès)
      6: { url: 'assets/models/khemet/creatures/bia_r6.glb', height: 2.475, rankScale: 1.5 },    // Porteur du Disque (armure complète, disque au plastron)
    },
  },
  khe_serpopard: {   // Léopard du Nil (melee), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/serpopard/leopard.blend, cf. docs/12 « Cas du Léopard du Nil »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 272 tris, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE MAISON de 34 os
    //   aux noms du Loup d'Asgard + queue de 6 os (sources/khemet/serpopard/leopard_fal_graft.py) : le rig automatique livré (33 os) sert de carte d'articulations et de SOURCE DE POIDS
    //   (tête générée droite : pas de redressement) ; oreilles pesées par la hauteur ; museau COUPÉ au plan de la gueule en deux moitiés fermées (intérieur `Leopard mouth`) → vraie mâchoire (os `Jaw`).
    //   2 372 tris, 1 maillage skinné `Leopard`, 2 matériaux. Les os `Tongue`/`Lids` ne déforment rien.
    // 4 actions du moteur quadrupède du Loup (poses clés + IK DOUCE des 4 pattes + ressorts + queue posée au sol), bakées à 30 i/s : Idle 4,0 s, Walk 0,6 s (TROT félin bas sur place), Attack 1,067 s, Death 2,2 s.
    // rest-bbox FIABLE (vrai mesh, coussinets à y = 0) → height 1.15 → scale ≈1.319 (longueur ≈2,38, tête à 1,15 ; le Lion mythique fait 2,11 de haut et 4,07 de long).
    //   minY ≥ +0,001 sur les 4 clips (MESURÉ glb-check 60 Hz). mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié glb-check).
    // walkRate 1 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 0,855 u modèle / cycle Walk 0,6 s → coussinet posé 1,425 u/s ×1,319 = 1,879 u/s ;
    //   vWorld = 20 · MAP.sx = 2,10 u/s → ts* = 1,118 ≈ clamp(20/18) 1,111 × 1. (Calculé, non mesuré en jeu, à équilibrer.)
    // Contrat combat (rankBase.mortel.meleeImpactFrac dans js/data.js + contrat ci-dessous) : la gueule claque à l'image 16/32 du clip Attack (1,067 s) ; extension max de l'os `Jaw`
    //   MESURÉE glb-check --contact Jaw : frac 0,484 → impactFrac 0.5 (t = 0,533 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel ; null = dégât au tick, comme avant).
    url: 'assets/models/khemet/creatures/leopard.glb', height: 1.15, faceOffset: 0, yOffset: 0, walkRate: 1,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.067,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.meleeImpactFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Léopard du Nil (Mortel) → Lion à queue de serpent (Mythique) → Serpopard (Légendaire/Légendaire, félin au long cou serpentin)
      // Mythique = Lion à queue de serpent : chimère lion noble (corps musclé, crinière dorée, tête/crocs de lion, 4 pattes) dont la QUEUE
      // est un SERPENT écailleux vert se terminant par une tête de cobra (capuchon, crochets, langue fourchue). Modèle maison Blender + rig
      // quadrupède félin maison (colonne/4 pattes/cou-tête) + chaîne d'os « snake01..07 + snakeHead » posée sur la VRAIE centerline du tube
      // de la queue (max dist 0.0000) → ondulation/frappe propres ; skinning géométrique par segment (queue-serpent skinnée comme les
      // cheveux-serpents de Méduse, pas de bave). Idle = lion qui respire + queue-serpent qui siffle/ondule ; Walk = prowl félin + queue qui
      // fouette avec la foulée ; Attack = DOUBLE menace (le lion bondit/mord ET la queue-serpent se cabre puis frappe vers l'avant par-dessus
      // le dos). Clips QUATERNION force-samplés → NLA. rest-bbox FIABLE (rig maison) → height (le jeu multiplie par RANK_SCALE myth ×1.32).
      // height 1.6 × 1.32 ≈ 2.1 m de haut, empreinte ~4.4 m de long : nettement au-dessus du Léopard mortel (~1.15), sous le Serpopard légendaire.
      mythique: { url: 'assets/models/khemet/creatures/lion_serpent.glb', height: 1.6, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (dégât au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Serpopard : félin au LONG cou serpentin de l'art prédynastique (regalia égyptienne : ousekh, coiffe-crête). Réaffecté du slot
      // Mythique au Légendaire → recalibré : passe de height 2.4 ×1.32 (≈3.2) à height 2.15 ×1.7 (≈3.66) pour rester l'APEX (le plus grand) sans
      // être démesuré, au-dessus du Lion à queue de serpent (~2.1). rest-bbox fiable → height. (L'ancien Mafdet sort de la lignée — non branché.)
      legendaire: { url: 'assets/models/khemet/creatures/serpopard_myth.glb', height: 2.15, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (dégât au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_chacal: {   // Chacal du désert (fast), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/chacal/chacal.blend, cf. docs/12 « Cas du Chacal du désert »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 044 tris, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE MAISON de 32 os
    //   aux noms du Loup d'Asgard (sources/khemet/chacal/chacal_fal_graft.py) : le rig automatique livré (33 os) sert à redresser la tête (générée tournée de 18°), à placer
    //   nos os sur ses articulations et de SOURCE DE POIDS (groupes fusionnés sur nos os) ; oreilles pesées par la hauteur ; museau COUPÉ au plan de la gueule en deux moitiés
    //   fermées (intérieur `Chacal mouth`) → vraie mâchoire (os `Jaw`). 2 124 tris, 1 maillage skinné `Chacal`, 2 matériaux. Les os `Tongue`/`Lids` ne déforment rien.
    // 4 actions du moteur quadrupède du Loup (poses clés + IK des 4 pattes + ressorts), bakées à 30 i/s : Idle 3,2 s, Walk 0,6 s (GALOP rotatoire sur place), Attack 1,067 s, Death 2,0 s.
    // rest-bbox FIABLE (vrai mesh, coussinets à y = 0) → height = hauteur aux POINTES DES OREILLES : 1.6 → scale ≈1.109 (garrot ≈0,9, longueur ≈2,03 ; l'ancien chacal faisait 2,63 de long,
    //   le Gardien d'Anubis fait 2,05 de haut et 3,69 de long). minY ≥ +0,002 sur Idle/Walk/Attack, −0,002 un instant dans Death (MESURÉ glb-check).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié glb-check).
    // walkRate 0.71 = ANTI FOOT-SLIDING (méthode docs/10) : foulée 1,44 u modèle / cycle Walk 0,6 s → coussinet posé 2,40 u/s ×1,109 = 2,66 u/s ;
    //   vWorld = 30 · MAP.sx = 3,15 u/s → ts* = 1,184 = clamp(30/18) 1,667 × 0,71. (À équilibrer.)
    // Contrat combat (BRANCHÉ 2026-12-21 : rankBase.mortel.meleeImpactFrac dans js/data.js + contrat ci-dessous) : la gueule claque à l'image 16/32 du clip Attack (1,067 s), qui est aussi
    //   l'extension max de l'os `Jaw` (MESURÉ glb-check --contact Jaw : frac 0,5) → impactFrac 0.5 (t = 0,533 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel ; null = pas de socket,
    //   pas de fraction : leur dégât reste au tick, comme avant — leur contact n'est pas mesurable de façon fiable par glb-check, cf. docs/12).
    url: 'assets/models/khemet/creatures/chacal.glb', height: 1.6, faceOffset: 0, yOffset: 0, walkRate: 0.71,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.067,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.meleeImpactFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Chacal du désert (Mortel) → Gardien d'Anubis (Mythique) → Anubis (Légendaire/Légendaire, dieu-chacal anthropomorphe)
      // Mythique = chacal sacré funéraire noir + parures d'or (quadrupède, rig maison 21 os, clips à 24 i/s, pas de Death) ; rest-bbox fiable → height.
      mythique: { url: 'assets/models/khemet/creatures/gardien_anubis.glb', height: 1.55, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Anubis : dieu humanoïde à tête de chacal noir (nemes, ousekh, schenti, was-sceptre) ; rig biped maison → height.
      legendaire: { url: 'assets/models/khemet/creatures/anubis.glb', height: 2.3, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_scorpion: {   // Scorpion noir (aoe poison), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/scorpion/scorpion.blend, cf. docs/12 « Cas du Scorpion noir »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 3 040 tris, AUCUN rig livré, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE MAISON de 43 os
    //   (sources/khemet/scorpion/scorpion_fal_graft.py) : Abdomen (racine) + Thorax, queue Tail.1-6 + Telson + Aculeus + socket `Stinger` (pointe du dard, non déformant),
    //   2 pinces à 4 os (Arm/Forearm/Claw/Finger, doigt mobile = branche haute de la pince), 8 pattes à 3 os (Femur/Tibia/Tarsus). Poids 100 % géométriques, segments rigides.
    //   Le corps généré avait DIX pattes : la paire avant est coupée et bouchée par la greffe. 2 832 tris, 1 maillage skinné `Scorpion`, 1 matériau.
    // 4 actions d'un moteur arthropode (queue et pinces en FK, IK douce des 8 pattes, tarses à plat, poses de frappe résolues), bakées à 30 i/s :
    //   Idle 3,0 s, Walk 0,4 s (tétrapodes alternés sur place), Attack 1,2 s, Death 2,0 s.
    // rest-bbox FIABLE mais dominée par la queue dressée → scale explicite 0.963 = MÊME longueur en jeu que l'ancien (1,73 u contre 1,725 ; largeur 1,45, hauteur 1,02).
    //   minY +0,002 sur les 4 clips (MESURÉ glb-check 60 Hz). mesh face −Y → +Z en glTF ; faceOffset 0 → pinces vers +X (camp gauche, vu sur planches et en jeu).
    // walkRate 2.16 = ANTI FOOT-SLIDING (méthode docs/10) : appui 0,20 u modèle en 0,22 s → 0,909 u/s ×0,963 = 0,875 u/s ;
    //   vWorld = 15 · MAP.sx = 1,575 u/s → ts* = 1,80 = clamp(15/18) 0,833 × 2,16. (Calculé, non mesuré en jeu, à équilibrer.)
    // Contrat combat (rankBase.mortel.meleeImpactFrac dans js/data.js + contrat ci-dessous) : extension max de l'os `Stinger` à l'image 18/36 du clip Attack (1,2 s),
    //   MESURÉE glb-check --contact Stinger : frac 0,5, portée 0,832 u → impactFrac 0.5 (t = 0,6 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel ; null = dégât au tick, comme avant).
    url: 'assets/models/khemet/creatures/scorpion.glb', scale: 0.963, faceOffset: 0, yOffset: 0, walkRate: 2.16,
    impactSocket: 'Stinger', impactFrac: 0.5, clipDuration: 1.2,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.meleeImpactFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Scorpion noir (Mortel) → Scorpion géant de Serket (Mythique) → Serket (Légendaire/Légendaire, déesse-scorpion anthropomorphe)
      // Mythique = scorpion géant orné d'or (mesh/rig/anims du mortel + ornements pesés rigides) ; rest-bbox fiable → scale.
      mythique: { url: 'assets/models/khemet/creatures/scorpion_myth.glb', scale: 1.05, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (dégât au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Tefen (chef des sept scorpions d'Isis, 2026-12-21) : un SCORPION (règle 15). Provisoire : scorpion orné du Mythique agrandi.
      //   serket.glb (déesse humanoïde) n'est plus affiché. À remodéliser.
      legendaire: { url: 'assets/models/khemet/creatures/scorpion_myth.glb', scale: 1.3, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (dégât au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_serpent: {   // Cobra cracheur (ranged), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/cobra/cobra.blend, cf. docs/12 « Cas du Cobra cracheur »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 250 tris, SANS rig livré, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE MAISON de 27 os
    //   (sources/khemet/cobra/cobra_fal_graft.py) : chaîne d'os posée sur la LIGNE MÉDIANE lue sur le maillage (Tail.11..Tail.1, Body, Neck.1..Neck.8, Head), poids par abscisse le long du corps,
    //   tête COUPÉE au plan de la gueule (os `Jaw`, intérieur `Cobra mouth`), langue (`Tongue`), capuchon (`Hood.L`/`Hood.R`), os `Mouth` entre les lèvres. 2 450 tris, 1 maillage skinné `Cobra`, 3 matériaux.
    // 4 actions d'un moteur « serpent dressé » bakées à 30 i/s : Idle 4,0 s (balancement, langue), Walk 0,8 s (onde latérale qui descend le corps au sol, avant dressé stable),
    //   Attack 1,0 s (recul, capuchon gonflé, détente, crachat gueule ouverte), Death 2,2 s (se cabre, capuchon replié, tombe en vrille ventre en l'air, le corps se déroule).
    // rest-bbox fiable (1,006 de haut) → scale EXPLICITE 1.495 : 1,50 de haut (inchangé), 2,71 de long (3,01 avant). minY ≥ +0,002 sur les 4 clips (MESURÉ glb-check 60 Hz).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → tête vers +X (camp gauche, vérifié glb-check).
    // walkRate 1.09 (CALCULÉ, à équilibrer) : le motif de l'onde recule de 0,926 u par cycle de 0,8 s = 1,158 u/s modèle ×1,495 = 1,731 u/s ; vWorld = 15 · MAP.sx = 1,575 u/s → 0,910 = clamp(15/18) × 1,09.
    // Contrat combat : l'os `Mouth` atteint son extension max à l'image 14/30 du clip Attack, gueule ouverte à 40° (MESURÉ glb-check --contact Mouth : frac 0,4667) → releaseFrac 0.467 (t = 0,467 s).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel).
    url: 'assets/models/khemet/creatures/cobra.glb', scale: 1.495, faceOffset: 0, yOffset: 0, walkRate: 1.09,
    launchBone: 'Mouth', releaseFrac: 0.467, clipDuration: 1.0,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.projReleaseFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // évolution de la lignée Serpent : Cobra cracheur (Mortel) → Uræus (Mythique) → Apophis (Légendaire/Légendaire).
      // Modèles maison Blender (bpy procédural) + rig MANUEL maison « chaîne d'épine » (root + spineNN + head) posée sur la VRAIE centerline
      // du tube, ROLL aligné (local X = +X latéral) → bend local Z = ondulation latérale propre, local X = frappe avant ; skinning géométrique
      // par segment d'os (pas de bave). Clips keyframés exportés en NLA. rest-bbox FIABLE → scale explicite (le jeu multiplie par RANK_SCALE :
      // myth ×1.32, lég ×1.7). Gradation de taille vérifiée au rendu moteur : Cobra H≈1.5 < Uræus H≈2.75 < Apophis H≈3.7.
      // Uræus (Mythique) : cobra ROYAL dressé — capuchon largement déployé, disque solaire couronnant la tête, bande d'or + collier de lapis,
      //   marque de capuchon en lapis. Idle = oscillation hypnotique du buste/tête (dressé, régal) ; Walk = reptation par onde latérale (le buste
      //   reste dressé, le capuchon ondule) ; Attack = recul puis frappe/crachat de venin (tête + capuchon projetés vers l'avant -Y → +X en jeu).
      mythique: { url: 'assets/models/khemet/creatures/uraeus.glb', scale: 0.70, yOffset: 0, walkRate: 1,
        launchBone: null, releaseFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (projectile au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Apophis (Légendaire) : serpent GÉANT du chaos — corps long et épais en plusieurs ondulations au sol, écailles sombres + marques de braise,
      //   tête redoutable (gueule, crochets, yeux ardents, cornes du chaos). Le plus imposant. Idle = ondulation/respiration du corps lové + tête
      //   menaçante ; Walk = reptation serpentine (onde latérale voyageuse sur tout le long corps) ; Attack = morsure puissante (l'avant du corps
      //   se cabre puis plonge tête en avant — frappe/envenimation). faceOffset 0 (museau vers +X, vérifié).
      legendaire: { url: 'assets/models/khemet/creatures/apophis.glb', scale: 0.85, yOffset: 0, walkRate: 1,
        launchBone: null, releaseFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (projectile au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_sobek: {   // Crocodile du Nil (heavy), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/sobek/crocodile.blend, cf. docs/12 « Cas du Crocodile du Nil »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 542 tris, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE MAISON de 25 os
    //   (sources/khemet/sobek/crocodile_fal_graft.py) : le rig automatique livré (gabarit quadruped) ne sert que pour les PATTES (articulations + poids) ; tronc, cou, tête et
    //   queue (6 segments) sont pesés par la position le long du corps ; queue générée courbe → dépliée ; museau COUPÉ au plan de la gueule en deux moitiés fermées
    //   (intérieur `Crocodile mouth`) → vraie mâchoire (os `Jaw`). 2 754 tris, 1 maillage skinné `Crocodile`, 2 matériaux.
    // 4 actions d'un moteur reptile à pattes écartées (chaîne axiale FK + IK des 4 pattes, mains à plat, épaules/hanches tenues sur l'axe), bakées à 30 i/s :
    //   Idle 4,0 s, Walk 1,0 s (trot diagonal bas, ondulation latérale du tronc et de la queue, sur place), Attack 1,2 s, Death 2,4 s (sursaut, roulade, finit sur le dos).
    // rest-bbox fiable mais très basse (0,214) → scale EXPLICITE : 1.59 → 2,99 de long (inchangé), 0,90 de large, 0,34 de haut. minY ≥ +0,003 sur les 4 clips (MESURÉ glb-check 60 Hz).
    // mesh face −Y → +Z en glTF ; faceOffset 0 → museau vers +X (camp gauche, vérifié glb-check).
    // walkRate 2.4 = COMPROMIS (à équilibrer) : appui 0,333 u/s modèle ×1,59 = 0,530 u/s ; vWorld = 12 · MAP.sx = 1,26 u/s → sans glissement il faudrait 3.57
    //   (cycle 0,42 s, trottinement). À 2.4 : cycle 0,625 s, un tiers de glissement. Foulée bornée par la longueur des pattes.
    // Contrat combat : la gueule claque à l'image 18/36 du clip Attack (1,2 s), extension max de l'os `Jaw` (MESURÉ glb-check --contact Jaw : frac 0,5) → impactFrac 0.5 (t = 0,6 s).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel).
    url: 'assets/models/khemet/creatures/sobek.glb', scale: 1.59, faceOffset: 0, yOffset: 0, walkRate: 2.4,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.2,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.meleeImpactFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Crocodile du Nil (Mortel) → Crocodile sacré de Sobek (Mythique) → Sobek (Légendaire/Légendaire, dieu-crocodile anthropomorphe)
      // Mythique = crocodile sacré cuirassé/doré, plus imposant ; rest-bbox fiable → scale.
      mythique: { url: 'assets/models/khemet/creatures/crocodile_sacre.glb', scale: 0.80, faceOffset: 0, yOffset: 0, walkRate: 1,
        impactSocket: null, impactFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (dégât au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Sobek, fils de Neith, en CROCODILE (règle 15, 2026-12-21). Provisoire : le crocodile du Mortel (sobek.glb), que l'échelle de rang agrandit ;
      //   sobek_dieu.glb (dieu humanoïde) n'est plus affiché. Pas de contrat (dégât au tick, rankBase.mortel seul porte meleeImpactFrac). À remodéliser (crocodile paré, couronne).
      legendaire: { url: 'assets/models/khemet/creatures/sobek.glb', scale: 1.59, faceOffset: 0, yOffset: 0, walkRate: 2.4,
        impactSocket: null, impactFrac: null, clipDuration: null,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' } },
    },
  },
  khe_aigle: {   // Faucon du désert (flyer), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/aigle/faucon.blend, cf. docs/12 « Cas du Faucon du désert »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 438 tris, SANS rig livré, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE AILÉE MAISON
    //   de 21 os aux noms du Corbeau d'Asgard (sources/khemet/aigle/faucon_fal_graft.py) : articulations posées à la main, poids par POSITION (station le long de l'envergure pour les ailes,
    //   le long du corps pour l'axe, hauteur sous le ventre pour les pattes). Pas de mâchoire (bec de 4 cm). 1 maillage skinné `Faucon`, 1 matériau. ⚠️ Silhouette d'AIGLE (concept à refaire en faucon).
    // 4 actions du moteur de vol du Corbeau (retard en cascade le long de l'aile), bakées à 30 i/s : Idle 2,8 s (vol stationnaire), Walk 1,467 s (deux battements + plané), Attack 1,4 s (piqué, serres en avant), Death 2,2 s (vrille, finit sur le dos).
    // FLYER : rest = vol plané, serres pendantes, point bas à 0, surélevé par yOffset. Boîte de repos fiable mais très plate (0,318 de haut) → scale EXPLICITE 2.45 :
    //   envergure 4,46 (ancien modèle : 4,47), longueur 2,10. Death descend de yOffset/scale = 0,5306 u modèle → se pose au sol (si yOffset ou scale changent : rebaker avec le nouveau H).
    //   PAS de yOffsetRankScaled : chaque rang a son modèle et son yOffset.
    // walkRate 0.7 : pas de pied à caler (vol) → cadence choisie pour un cycle Walk joué à ≈×1,01 : clamp(26/18) × 0.7. À équilibrer.
    // Contrat combat : lâcher du projectile (tête projetée en avant, serres jetées) à l'image 20/42 du clip Attack → releaseFrac 0.476, miroir de rankBase.mortel.projReleaseFrac (js/data.js).
    // ⚠️ Les rangs gardent leur modèle et leur rig : ils RÉ-ÉNONCENT scale null (sinon le scale du Mortel l'emporte sur leur height), clips (sans death), walkRate neutre et l'ABSENCE de contrat (Object.assign superficiel).
    url: 'assets/models/khemet/creatures/aigle.glb', scale: 2.45, faceOffset: 0, yOffset: 1.3, walkRate: 0.7,
    launchBone: 'Head', releaseFrac: 0.476, clipDuration: 1.4,   // contrat combat-sync (docs/10) — miroir de rankBase.mortel.projReleaseFrac (js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Faucon du désert (Mortel) → Aigle solaire de Rê (Mythique) → Horus (Légendaire/Légendaire, dieu-faucon anthropomorphe)
      // Mythique = aigle solaire doré rayonnant, FLYER (vole → yOffset 1.3) ; rig ailé maison → height.
      mythique: { url: 'assets/models/khemet/creatures/aigle_solaire.glb', scale: null, height: 2.0, faceOffset: 0, yOffset: 1.3, walkRate: 1,
        launchBone: null, releaseFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (projectile au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Rê-Horakhty sous forme de FAUCON (règle 15, 2026-12-21). Provisoire : faucon solaire du Mythique agrandi, en vol.
      //   horus.glb (dieu humanoïde) n'est plus affiché. À remodéliser.
      legendaire: { url: 'assets/models/khemet/creatures/aigle_solaire.glb', scale: null, height: 2.6, faceOffset: 0, yOffset: 1.3, walkRate: 1,
        launchBone: null, releaseFrac: null, clipDuration: null,   // ré-énoncé : pas de contrat (projectile au tick)
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  // ===== Svarga — créatures Mortelles (modèles maison Blender + rig MANUEL maison bpy : armature paramétrée +
  //   skinning DÉTERMINISTE par région anatomique (heat-map peu fiable sur ces corps low-poly blocky → poids
  //   assignés par segment-os/région avec blend aux articulations) + clips keyframés exportés en NLA → Idle/Walk/Attack
  //   (Fly pour le Garuda). rest-bbox FIABLE (rig maison, pas Mixamo) → height|scale explicite calé par rendu headless.
  //   Tous : mesh face −Y → +Z en glTF, faceOffset 0 (tête/face vers +X camp gauche, vérifié vue de dessus avec repère +X).
  sva_naga: {   // Naga (ranged) → humanoïde à coiffe-capuchon de cobra (PAS une queue de serpent : le mesh a 2 jambes), rig biped maison
    // ranged → Attack = incantation/projection (les deux bras se rassemblent puis projettent vers l'avant). Le capuchon de cobra est pesé sur la tête et suit.
    url: 'assets/models/svarga/creatures/naga.glb', height: 2.3, faceOffset: 0, yOffset: 0,   // ≈2.3 m (mesh ~1.96 m → height-scalé)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
  },
  sva_garuda: {   // Suparna (flyer) → homme-aigle, rig ailé maison (corps Y + cou/tête-bec + 2 ailes 3 segments + 2 pattes + queue)
    // FLYER : posé EN L'AIR (yOffset surélevé). walk mappé sur Fly (cycle de battement complet up/down-stroke) ; Idle = vol stationnaire (flutter d'ailes, pattes repliées) ;
    // Attack = piqué (ailes repliées en arrière, tête/bec plongent vers l'avant, serres en avant). ≈1.3 m de haut, envergure ≈2.9 m.
    url: 'assets/models/svarga/creatures/suparna.glb', height: 1.3, faceOffset: 0, yOffset: 1.3,   // hauteur de vol 1.3 (bec vers l'ennemi, vérifié)
    clips: { idle: 'Idle', walk: 'Fly', attack: 'Attack' },
  },
  sva_rakshasa: {   // Rakshasa (melee) → démon humanoïde trapu (cornes, crocs, griffes), rig biped maison ; carrure imposante
    // melee puissant → Attack = double griffade (les deux bras raclent vers l'avant en arc). ≈2.7 m (domine les autres bipèdes Mortels).
    url: 'assets/models/svarga/creatures/rakshasa.glb', height: 2.7, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
  },
  sva_vanara: {   // Vanara (fast) → homme-singe agile avec queue, rig biped maison + chaîne de queue (3 os)
    // (île de queue détachée du mesh source → rapprochée du dos avant rig pour fermer l'écart, puis pesée sur la chaîne de queue qui ondule).
    // rapide → démarche bondissante (stride ample, bras qui balancent), Attack = coup direct rapide (lunge poing en avant). ≈1.9 m (petit, agile).
    url: 'assets/models/svarga/creatures/vanara.glb', height: 1.9, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
  },
  sva_elephant: {   // Éléphant de guerre (heavy) → quadrupède massif (trompe, défenses, howdah + bannière sur le dos), rig quadrupède maison
    // rig : épine back→front (hips/spine/chest/head) + 4 pattes (cuisse/tibia/pied) + chaîne de TROMPE (3 os pendants à l'avant) + queue. Howdah/bannière pesés sur l'épine (suivent le dos).
    // démarche lourde et lente (gait diagonal quadrupède), Attack = coup de trompe (recul/armé puis claquement vers l'avant-bas). ≈3.8 m de haut, ≈3.6 m de long — le plus massif des Mortels.
    url: 'assets/models/svarga/creatures/elephant.glb', height: 3.8, faceOffset: 0, yOffset: 0,   // trompe/défenses vers +X (vérifié vue de dessus, repère +X)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
  },
  sva_gandharva: {   // Kinnara (ranged) → musicien céleste mi-homme mi-oiseau (ailes/ornements d'or aux épaules), rig biped maison
    // ranged → Attack = incantation/projection (mains rassemblées puis projection vers l'avant). Les ailes/ornements d'épaule restent semi-déployés (être ailé) et flottent légèrement. ≈2.3 m, posture gracieuse.
    url: 'assets/models/svarga/creatures/kinnara.glb', height: 2.3, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
  },
};

/* Modèles de bâtiments (Olympe). Clé = defId du bâtiment (recrutement/tour) ;
 * sanctuaire indexé par faction. Repli procédural si non chargé / autre faction. */
const BUILDING_MODELS = {
  oly_hoplite:  { url: 'assets/models/olympe/buildings/gymnase.glb',        height: 3.0 },   // Gymnase
  oly_chasseur: { url: 'assets/models/olympe/buildings/bois_artemis.glb',   height: 3.6 },   // Bois sacré d'Artémis (cyprès hauts)
  oly_limier:   { url: 'assets/models/olympe/buildings/chenil.glb',         height: 2.9 },   // Chenil de guerre
  oly_serpent:  { url: 'assets/models/olympe/buildings/marais_lerne.glb',   height: 3.4 },   // Marais de Lerne (têtes d'Hydre)
  oly_geant:    { url: 'assets/models/olympe/buildings/forge_cyclopes.glb', height: 3.4 },   // Forge des Cyclopes (cheminée)
  oly_gorgone:  { url: 'assets/models/olympe/buildings/antre_gorgones.glb', height: 3.1 },   // Antre des Gorgones
  // Tours : un modèle par PALIER de rang dans `tiers` (chargé sous la clé « <tour>@<palier> », cf. js3d/render3d.js) ; le jeu y ajoute
  //   +5 % de taille par rang (towerScale). `muzzle` = départ du tir, en unités du modèle (rocher, cor, disque solaire, joyau du vajra).
  //   Emprise ≤ 2,9 × 2,8 u : les unités contournent la tour posée sur la route (CFG.tower.footX/footY).
  oly_tour:     { url: 'assets/models/olympe/buildings/colonne_bronze.glb', height: 3.6, muzzle: [0, 3.3, 0.4],   // rangs 1-2 : colonne de marbre et tête de Talos
    tiers: {
      mythique:   { url: 'assets/models/olympe/buildings/colonne_bronze_mythique.glb', height: 4.1, muzzle: [0, 3.65, -0.1] },   // rangs 3-6 : Talos au rocher
      legendaire: { url: 'assets/models/olympe/buildings/colonne_bronze_legendaire.glb', height: 4.4, muzzle: [-0.88, 4.04, -0.05] },   // rang 7 : colosse à la veine d'ichor
    } },
  // Asgard
  asg_berserker:{ url: 'assets/models/asgard/buildings/hall_hydromel.glb',     height: 2.8 },   // Hall d'hydromel
  asg_loup:     { url: 'assets/models/asgard/buildings/taniere_ulfhednar.glb', height: 3.0 },   // Tanière des Úlfheðnar
  asg_geant:    { url: 'assets/models/asgard/buildings/glacier_niflheim.glb',  height: 3.0 },   // Glacier de Niflheim
  asg_valkyrie: { url: 'assets/models/asgard/buildings/bosquet_corbeaux.glb',  height: 3.4 },   // Bosquet des corbeaux
  asg_draugr:   { url: 'assets/models/asgard/buildings/tertre_funeraire.glb',  height: 2.6 },   // Tertre funéraire
  asg_serpent:  { url: 'assets/models/asgard/buildings/fjord_midgard.glb',     height: 2.8 },   // Fjord de Midgard
  asg_tour:     { url: 'assets/models/asgard/buildings/veille_heimdall.glb', height: 3.6, muzzle: [0.45, 3.19, 1.0],   // rangs 1-2 : tour de guet au Gjallarhorn
    tiers: {
      mythique:   { url: 'assets/models/asgard/buildings/veille_heimdall_mythique.glb', height: 4.1, muzzle: [0.9, 3.93, 0.8] },   // rangs 3-6 : Heimdall sonnant du cor
      legendaire: { url: 'assets/models/asgard/buildings/veille_heimdall_legendaire.glb', height: 4.4, muzzle: [0.95, 3.6, 0.9] },   // rang 7 : Heimdall doré sous le Bifröst
    } },
  // Khemet — kit de faction (assets/models/sources/khemet/buildings/, cf. LISEZMOI_kit_khemet.txt) : grès doré, enduit blanc, polychromie lapis/turquoise/rouge/or.
  khe_bia:      { url: 'assets/models/khemet/buildings/caserne_montou.glb',     height: 3.0 },   // Caserne du Bia — PROVISOIRE : ancienne Caserne de Montou (sa statue de dieu-faucon ne convient plus) (porte à pylônes + oriflammes, cour d'exercice, statue de Montou à tête de faucon)
  khe_chacal:   { url: 'assets/models/khemet/buildings/sanctuaire_anubis.glb', height: 2.8 },   // Sanctuaire d'Anubis (chapelle, chacal couché sur coffre doré, gardiens à tête de chacal)
  khe_serpopard:{ url: 'assets/models/khemet/buildings/antre_serpopard.glb',   height: 2.8 },   // Antre du Serpopard (grotte de grès + portail sculpté, 2 serpopards aux cous enlacés)
  khe_scorpion: { url: 'assets/models/khemet/buildings/nid_serket.glb',        height: 3.0 },   // Nid de Serket (naos couronné d'un scorpion géant, terriers, statue de Serket)
  khe_serpent:  { url: 'assets/models/khemet/buildings/marais_nil.glb',        height: 3.0 },   // Marais du Nil (bassin à lotus, papyrus, uræus doré, kiosque papyriforme)
  khe_sobek:    { url: 'assets/models/khemet/buildings/bassin_sobek.glb',      height: 2.6 },   // Bassin de Sobek (bassin sacré, crocodiles, portique et statue de Sobek)
  khe_aigle:    { url: 'assets/models/khemet/buildings/pic_re.glb',            height: 3.6 },   // Pic de Rê (pic rocheux, faucon de Rê-Horakhty devant le disque solaire)
  // Sphinx (tour) : exception, il REGARDE +X (l'ennemi) et non la caméra ; `facesEnemy` = retourné au camp droit, les autres tours non.
  khe_tour:     { url: 'assets/models/khemet/buildings/sphinx_criosphinx.glb', height: 3.6, muzzle: [1.2, 3.15, 0], facesEnemy: true,   // rangs 1-2 : Criosphinx (bélier d'Amon)
    tiers: {
      mythique:   { url: 'assets/models/khemet/buildings/sphinx_hieracosphinx.glb', height: 4.1, muzzle: [0.44, 3.67, 0] },   // rangs 3-6 : Hiéracosphinx (faucon au disque solaire)
      legendaire: { url: 'assets/models/khemet/buildings/sphinx_androsphinx.glb', height: 4.4, muzzle: [1.35, 4.15, 0] },   // rang 7 : Androsphinx (némès royal, obélisques)
    } },
  // Svarga
  sva_naga:     { url: 'assets/models/svarga/buildings/patala.glb',            height: 2.7 },   // Patala (Naga)
  sva_garuda:   { url: 'assets/models/svarga/buildings/aire_garuda.glb',       height: 3.4 },   // Aire de Garuda
  sva_rakshasa: { url: 'assets/models/svarga/buildings/lanka.glb',             height: 3.2 },   // Lanka
  sva_vanara:   { url: 'assets/models/svarga/buildings/foret_kishkindha.glb',  height: 3.6 },   // Forêt de Kishkindha
  sva_elephant: { url: 'assets/models/svarga/buildings/etable_airavata.glb',   height: 3.4 },   // Étable d'Airavata
  sva_gandharva:{ url: 'assets/models/svarga/buildings/cour_gandharvas.glb',   height: 3.2 },   // Cour des Gandharvas
  sva_tour:     { url: 'assets/models/svarga/buildings/vajra_stupa.glb', height: 3.6, muzzle: [0, 2.6, 0],   // rangs 1-2 : stûpa et vajra d'Indra
    tiers: {
      mythique:   { url: 'assets/models/svarga/buildings/vajra_stupa_mythique.glb', height: 4.1, muzzle: [0, 3.06, 0] },   // rangs 3-6 : tour à étages et chhatris
      legendaire: { url: 'assets/models/svarga/buildings/vajra_stupa_legendaire.glb', height: 4.4, muzzle: [0, 3.5, 0] },   // rang 7 : éléphants d'Airavata et couronne d'éclairs
    } },
};
const SANCTUARY_MODELS = {
  olympe: { url: 'assets/models/olympe/buildings/parthenon.glb', height: 5.58 },              // Parthénon
  asgard: { url: 'assets/models/asgard/buildings/valhalla.glb',  height: 5.0 },              // Valhalla
  // apex = pyramidion mesuré : bbox Y∈[0,5.4], sommet (0,5.4,0), scale 1 → h=5.4, dx=dy=0 (refonte 2026-12).
  // Sert d'ancre à l'origine du rayon solaire de Protection de Rê (js3d/main3d.js).
  // yaw π/2 : le portail (et ses braseros) est modélisé sur l'axe Z ; on le tourne vers l'axe de la route (X), face à l'ennemi. Apex centré → inchangé.
  khemet: { url: 'assets/models/khemet/buildings/grande_pyramide.glb', height: 5.4, yaw: Math.PI / 2, apex: { dx: 0, dy: 0, h: 5.4 } },  // Grande Pyramide
  svarga: { url: 'assets/models/svarga/buildings/mont_meru.glb', height: 5.4 },             // Mont Meru
};

/* Résolution d'un modèle d'unité : racine ← ranks[tier] ← byRank[rankNum] (fusion superficielle, cf. en-tête de UNIT_MODELS).
 *   tier    : 'mortel' | 'mythique' | 'legendaire' (palier du rang, tierOfRank de js/data.js) ; absent → racine seule.
 *             ('mythologique' est aussi accepté pour lire directement l'entrée des rangs 5-6)
 *   rankNum : 1..7 (facultatif). Rangs 5-6 : ranks.mythologique s'il existe, sinon ranks.mythique. Sans entrée byRank pour ce rang, le résultat est celui du palier (comportement historique).
 * Fonctions PURES (aucun accès au DOM ni à three.js) : appelées par render3d.js, viewer.html et tools/mf3d/lib/three-node.js. */
function isUpperMid(rankNum) { return rankNum === 5 || rankNum === 6; }   // ranks 5-6: 'mythologique' content of a four-tier lineage
function unitModelDef(base, tier, rankNum) {
  if (isUpperMid(rankNum) && base.ranks && base.ranks.mythologique) tier = 'mythologique';
  const d = Object.assign({}, base,
    (tier && base.ranks && base.ranks[tier]) || null,
    (rankNum != null && base.byRank && base.byRank[rankNum]) || null);
  delete d.ranks; delete d.byRank;
  return d;
}
// Clé de cache du renderer : '<id>#<n>' pour un rang déclaré dans byRank, '<id>@<tier>' pour un palier, '<id>' pour la racine.
function unitModelKeys(creatureId, tier, rankNum) {
  const keys = [];
  if (rankNum != null) keys.push(creatureId + '#' + rankNum);
  if (isUpperMid(rankNum)) keys.push(creatureId + '@mythologique');
  if (tier) keys.push(creatureId + '@' + tier);
  keys.push(creatureId);
  return keys;
}
