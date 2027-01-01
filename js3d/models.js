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
const RANK_SCALE = { mortel: 1.0, mythique: 1.32, legendaire: 1.7 };   // size of a tier whose model has no `rankScale`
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
      mythique: { url: 'assets/models/olympe/creatures/orthros.glb', scale: 1.30, rankScale: 1, walkRate: 0.93, clipDuration: 0.833 },
      mythologique: { url: 'assets/models/olympe/creatures/cerbere.glb', scale: 1.90, rankScale: 1, walkRate: 0.97, clipDuration: 0.833 },
      legendaire: { url: 'assets/models/olympe/creatures/cerbere_dechaine.glb', scale: 2.40, rankScale: 1, walkRate: 0.71, clipDuration: 0.833 },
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
      mythique: { url: 'assets/models/olympe/creatures/stheno_euryale.glb', rankScale: 1.17, walkRate: 0.96,
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
      mythologique: { url: 'assets/models/olympe/creatures/meduse.glb', rankScale: 1.30, walkRate: 0.99,
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
      legendaire: { url: 'assets/models/olympe/creatures/meduse_egide.glb', rankScale: 1.42, walkRate: 0.91,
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
      // Attaque de base = MÊLÉE à tous les rangs (contrat de lignée : 0,50 × 2,7 s), portée par l'ARME dès le rang 3 : un geste par
      //   géant, écrit dans sources/olympe/cyclopes_attaque.py.
      // Artisan : masse de pierre levée à deux mains, abattue au sol. Pas de lancer (Mur cyclopéen).
      mythique: { url: 'assets/models/olympe/creatures/cyclope_artisan.glb', rankScale: 1.37, walkRate: 0.56, impactSocket: 'mixamorig:Hammer', clipDuration: 2.700 },
      // Polyphème (rangs 5-6) : corps Hyper3D, gestes de l'ancien Cyclope redressés, pin ébranché dans la main gauche (os 'Staff',
      //   sources/olympe/mortels_build.py). Attack : le pin couché sur l'épaule, puis un balayage à deux mains. Throw (Catapulter) : son
      //   ancienne frappe, sur place, le pin planté, le rocher part de la main droite (duration 2,7 s, releaseFrac 0,5, sans lunge :
      //   js/data.js). Foulée 1.027 u/s à l'échelle 1 → walkRate.
      mythologique: { url: 'assets/models/olympe/creatures/polypheme.glb', rankScale: 1.5,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Throw', death: 'Death' },
        walkRate: 0.70, impactSocket: 'mixamorig:Staff',
        launchBone: 'mixamorig:RightHand', clipDuration: 2.700,
        catapultClip: 'Throw', catapultDuration: 2.700, catapultReleaseFrac: 0.50, catapultAdvanceMeters: 0 },
      // Ouranien : marteau de forge dans la main gauche ; Attack l'abat comme sur une enclume, avec un rebond. Throw (Catapulter) : le marteau passé dans
      //   le dos, un bloc arraché du sol à deux mains et lancé, le marteau repris. Le bloc tenu est l'os 'Rock' du GLB, invisible dans les autres clips ;
      //   le rocher part de lui. Même avance que l'ancien geste (3,057 m × 2,754, cf. `lunge` dans js/data.js) ; lâcher à 0,58 × 2,8 s.
      legendaire: { url: 'assets/models/olympe/creatures/cyclope_ouranien.glb', rankScale: 1.66, walkRate: 0.54, impactSocket: 'mixamorig:Hammer',
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Throw', death: 'Death' },
        launchBone: 'mixamorig:Rock', clipDuration: 2.700, beamEyeForward: 0.58, beamEyeUp: 0.35,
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
  asg_berserker: {   // Guerriers-ours (melee), un corps par être (sources/asgard/raider_ours/guerriers_ours_build.py, cf. docs/12 « Cas des Guerriers-ours »).
    // Raider en peau d'ours (1-2) → Berserker (3-4) → Böðvarr Bjarki (5-6) → Einheri (7). Contact à l'image 22/45 du clip Attack à tous les rangs (0,489), miroir de meleeImpactFrac (js/data.js).
    //   walkRate = 2,1 / (20/18 × vitesse du pied posé × échelle), aucun glissement. Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/raider_ours.glb', height: 2.7, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.617,
    impactSocket: 'Axe', impactFrac: 0.489, clipDuration: 1.5,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/raider_ours_r2.glb' } },   // + griffes d'ours aux gants, umbo de fer
    ranks: {
      mythique:     { url: 'assets/models/asgard/creatures/berserker_ours.glb', height: 3.15, walkRate: 1.298 },
      mythologique: { url: 'assets/models/asgard/creatures/bjarki.glb',  height: 3.35, walkRate: 1.246, impactSocket: 'Sword',
        // ours de fumée bleue dressé derrière lui : la silhouette du Raider sous sa peau d'ours, sans ses armes, qui répète chaque geste (render3d, attachUnitFx)
        ghost: { model: 'asg_berserker', scale: 2.3, back: 1.0, up: 0, color: '#4c97ff', opacity: 0.95, lag: 0.03, hide: ['Axe', 'Shield'] } },
      legendaire:   { url: 'assets/models/asgard/creatures/einheri.glb', height: 3.9, walkRate: 1.034, impactSocket: 'Sword' },   // coutures de lumière : carte émissive
    },
  },
  asg_loup: {   // Loups du Ragnarök (fast), un corps par être (sources/asgard/loup_museau/loups_build.py, cf. docs/12 « Cas des Loups du Ragnarök »).
    // Loup au museau rouge (1-2) → Vargr (3-4) → Sköll (5), Hati (6, même corps recoloré) → Fenrir (7). Gueule refermée à l'image 14/32 du clip Attack à tous les rangs (0,4375, os `Jaw`),
    //   miroir de meleeImpactFrac (js/data.js). walkRate = 3,15 / (30/18 × vitesse de la patte posée × échelle). Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/loup_museau.glb', scale: 1.158, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 0.716,
    impactSocket: 'Jaw', impactFrac: 0.4375, clipDuration: 1.067,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/loup_museau_r2.glb' },   // + collier de fer brisé, chaîne, cicatrices
      6: { url: 'assets/models/asgard/creatures/hati.glb' } },
    ranks: {
      mythique:     { url: 'assets/models/asgard/creatures/vargr.glb',  scale: 1.73, walkRate: 0.52 },
      mythologique: { url: 'assets/models/asgard/creatures/skoll.glb',  scale: 1.716, walkRate: 0.54 },
      legendaire:   { url: 'assets/models/asgard/creatures/fenrir.glb', scale: 1.994, walkRate: 0.574 },
    },
  },
  asg_geant: {   // Géants de givre (heavy), un corps par être (sources/asgard/colosse/geants_build.py, cf. docs/12 « Cas des Géants de givre »).
    // Colosse des hauts (1-2) → Jötunn (3-4) → Hymir (5-6) → Ymir (7). Contact à l'image 50/75 du clip Attack aux quatre paliers (0,667), miroir de meleeImpactFrac (js/data.js).
    //   walkRate = 1,26 × 1,7333 / (foulée × scale) / 0,667, mesuré sur les GLB (aucun glissement). Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/colosse.glb', scale: 1.94, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.835,
    impactSocket: 'Club', impactFrac: 0.667, clipDuration: 2.5,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/colosse_r2.glb' } },   // + manteau de renne épais, glaçons longs comme des couteaux
    ranks: {
      mythique:     { url: 'assets/models/asgard/creatures/jotunn.glb', scale: 2.41, walkRate: 1.387 },   // bloc de glace bleue
      mythologique: { url: 'assets/models/asgard/creatures/hymir.glb',  scale: 2.61, walkRate: 1.609 },   // ancre, chaudron sur le dos
      legendaire:   { url: 'assets/models/asgard/creatures/ymir.glb',   scale: 3.15, walkRate: 1.268, impactSocket: 'mixamorig:RightHand' },   // deux poings joints
    },
  },
  asg_valkyrie: {   // Valkyries (flyer, javelot), un corps par être (sources/asgard/vierge_bouclier/valkyries_build.py, cf. docs/12 « Cas des Valkyries »).
    // Vierge au bouclier (1-2, AU SOL : une humaine ne vole pas, docs/05) → Valkyrie (3-4) → Brynhild (5-6) → Skuld (7). Lâcher à l'image 20/42 du clip Attack à tous les rangs (0,476, os `Javelin`),
    //   miroir de projReleaseFrac (js/data.js). walkRate 0,70 = pied posé mesuré (aucun glissement) ; volantes 0,84 (battement). Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/vierge_bouclier.glb', scale: 1.43, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 0.7,
    launchBone: 'Javelin', releaseFrac: 0.476, clipDuration: 1.4,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/vierge_bouclier_r2.glb' } },   // + casque à nasal, cape jusqu'aux talons
    ranks: {   // elles volent : Death descend d'exactement yOffset/scale, ne pas changer l'un sans l'autre
      mythique:     { url: 'assets/models/asgard/creatures/valkyrie.glb', scale: 1.68, yOffset: 1.3, walkRate: 0.84 },
      mythologique: { url: 'assets/models/asgard/creatures/brynhild.glb', scale: 1.76, yOffset: 1.3, walkRate: 0.84,
        flames: { radius: 1.2, height: 1.35, color: '#e8420c', core: '#ffb03a' } },   // le mur de flammes d'Odin l'a suivie (render3d, attachUnitFx)
      legendaire:   { url: 'assets/models/asgard/creatures/skuld.glb',    scale: 2.29, yOffset: 1.3, walkRate: 0.84 },
    },
  },
  asg_draugr: {   // Morts-vivants (tank), un corps par être (sources/asgard/enterre_vif/morts_build.py, cf. docs/12 « Cas des Morts-vivants »).
    // Enterré vif (1-2) → Draugr (3), Haugbúi (4, même corps couvert d'or) → Glámr (5-6) → Champion de Hel (7). Contact à l'image 30/54 du clip Attack à tous les rangs (0,556),
    //   miroir de meleeImpactFrac (js/data.js). walkRate = 3,024 / (foulée × scale), mesuré sur les GLB (aucun glissement). Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/enterre_vif.glb', scale: 1.48, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.55,
    impactSocket: 'ShovelTip', impactFrac: 0.556, clipDuration: 1.8,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/enterre_vif_r2.glb' },   // + clous de cercueil dans le bouclier, offrandes au cou
      4: { url: 'assets/models/asgard/creatures/haugbui.glb' } },                // + colliers, bracelets, pièces, coffre ouvert
    ranks: {
      mythique:     { url: 'assets/models/asgard/creatures/draugr_fal.glb',   scale: 1.70, walkRate: 1.31, impactSocket: 'RightHand' },   // deux poings joints
      mythologique: { url: 'assets/models/asgard/creatures/glamr.glb',        scale: 2.05, walkRate: 1.32, impactSocket: 'RightHand' },   // mains nues
      legendaire:   { url: 'assets/models/asgard/creatures/champion_hel.glb', scale: 2.16, walkRate: 1.08, impactSocket: 'SwordTip' },    // grande épée à deux mains
    },
  },
  asg_serpent: {   // Serpents de Midgard (aoe), un corps par être (sources/asgard/vipere_or/midgard_build.py, cf. docs/12 « Cas des Serpents de Midgard »).
    // Vipère des tertres (1-2) → Lindorm (3-4) → Fáfnir (5-6) → Jörmungandr (7). Contact de la gueule à l'image 19/36 du clip Attack aux quatre paliers (0,528, os `Head`), miroir de
    //   meleeImpactFrac (js/data.js). walkRate calé sur la foulée de chaque corps. Tailles à équilibrer.
    url: 'assets/models/asgard/creatures/vipere_or.glb', scale: 2.34, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.14,
    impactSocket: 'Head', impactFrac: 0.528, clipDuration: 1.2,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/asgard/creatures/vipere_or_r2.glb' } },   // + deux anneaux d'or, écailles de mue en crête
    ranks: {
      mythique:     { url: 'assets/models/asgard/creatures/lindorm.glb',     scale: 2.40, walkRate: 1.107 },
      mythologique: { url: 'assets/models/asgard/creatures/fafnir.glb',      scale: 2.35, walkRate: 1.126 },
      legendaire:   { url: 'assets/models/asgard/creatures/jormungandr.glb', scale: 3.30, walkRate: 1.01 },
    },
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
    // unarmed = le même homme sans armes : les volontaires des défis (docs/20), et le Conscrit à qui l'on confie la jarre. Mains ouvertes, poses à lui, pas d'Attack (docs/12 « Cas du volontaire »).
    unarmed: { url: 'assets/models/khemet/creatures/volontaire.glb', clips: { idle: 'Idle', walk: 'Walk', death: 'Death' }, impactSocket: null, impactFrac: null },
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
    // Contrat combat (meleeImpactFrac de la lignée dans js/data.js + contrat ci-dessous) : la gueule claque à l'image 16/32 du clip Attack (1,067 s) ; extension max de l'os `Jaw`
    //   MESURÉE glb-check --contact Jaw : frac 0,484 → impactFrac 0.5 (t = 0,533 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    url: 'assets/models/khemet/creatures/leopard.glb', height: 1.15, faceOffset: 0, yOffset: 0, walkRate: 1,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.067,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Léopard du Nil (1-2) → Serpopard (3-4) → Serpopard de Narmer (5-6) → Serpopard des Deux Terres (7, deux cous) ; clips et contrat du Mortel (sources/khemet/serpopard/serpopards_build.py)
      mythique:     { url: 'assets/models/khemet/creatures/serpopard_bete.glb',        scale: 1.28, rankScale: 1, walkRate: 0.90 },
      mythologique: { url: 'assets/models/khemet/creatures/serpopard_narmer.glb',      scale: 1.58, rankScale: 1, walkRate: 0.81 },
      legendaire:   { url: 'assets/models/khemet/creatures/serpopard_deux_terres.glb', scale: 2.3,  rankScale: 1, walkRate: 0.81 },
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
    // Contrat combat (BRANCHÉ 2026-12-21 : meleeImpactFrac de la lignée dans js/data.js + contrat ci-dessous) : la gueule claque à l'image 16/32 du clip Attack (1,067 s), qui est aussi
    //   l'extension max de l'os `Jaw` (MESURÉ glb-check --contact Jaw : frac 0,5) → impactFrac 0.5 (t = 0,533 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    url: 'assets/models/khemet/creatures/chacal.glb', height: 1.6, faceOffset: 0, yOffset: 0, walkRate: 0.71,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.067,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Chacal du désert (1-2) → Gardien d'Anubis (3-4) → Haleur de la barque de Rê (5-6) → Anubis (7, debout, sceptre ouas) ; sources/khemet/chacal/chacals_noirs_build.py et anubis_fal/anubis_build.py
      mythique:     { url: 'assets/models/khemet/creatures/gardien_anubis_r3.glb', scale: 1.242, rankScale: 1, walkRate: 0.634 },
      mythologique: { url: 'assets/models/khemet/creatures/haleur_re.glb',         scale: 1.397, rankScale: 1, walkRate: 0.564 },
      legendaire:   { url: 'assets/models/khemet/creatures/anubis_dieu.glb',       scale: 1.95,  rankScale: 1, walkRate: 0.571,
        impactSocket: 'SceptreTip', impactFrac: 0.4375, clipDuration: 1.067 },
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
    // Contrat combat (meleeImpactFrac de la lignée dans js/data.js + contrat ci-dessous) : extension max de l'os `Stinger` à l'image 18/36 du clip Attack (1,2 s),
    //   MESURÉE glb-check --contact Stinger : frac 0,5, portée 0,832 u → impactFrac 0.5 (t = 0,6 s). Death = LoopOnce + clamp (lecture de mort générique du renderer, docs/10).
    url: 'assets/models/khemet/creatures/scorpion.glb', scale: 0.963, faceOffset: 0, yOffset: 0, walkRate: 2.16,
    impactSocket: 'Stinger', impactFrac: 0.5, clipDuration: 1.2,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Scorpion noir → Befen (3-4) → Tefen (5-6) → Isis-Hededyt (7) ; contrat et clips hérités du Mortel (sources/khemet/scorpion/scorpions_build.py)
      mythique:     { url: 'assets/models/khemet/creatures/befen.glb',   scale: 0.94, rankScale: 1, walkRate: 2.21 },
      mythologique: { url: 'assets/models/khemet/creatures/tefen.glb',   scale: 1.06, rankScale: 1, walkRate: 1.96 },
      legendaire:   { url: 'assets/models/khemet/creatures/hededyt.glb', scale: 1.32, rankScale: 1, walkRate: 1.43 },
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
    url: 'assets/models/khemet/creatures/cobra.glb', scale: 1.495, faceOffset: 0, yOffset: 0, walkRate: 1.09,
    launchBone: 'Mouth', releaseFrac: 0.467, clipDuration: 1.0,   // contrat combat-sync (docs/10) — miroir de projReleaseFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Serpent des sables (1-2) → Rerek (3-4) → Serpent de Bakhou (5-6) → Apophis (7) : clips, durées et crachat du Mortel (sources/khemet/cobra/chaos_serpents_*.py)
      mythique: { url: 'assets/models/khemet/creatures/rerek.glb', scale: 2.10, rankScale: 1, walkRate: 0.83 },
      mythologique: { url: 'assets/models/khemet/creatures/bakhou.glb', scale: 2.20, rankScale: 1, walkRate: 0.66 },
      legendaire: { url: 'assets/models/khemet/creatures/apophis_serpent.glb', scale: 2.05, rankScale: 1, walkRate: 0.49 },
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
    url: 'assets/models/khemet/creatures/sobek.glb', scale: 1.59, faceOffset: 0, yOffset: 0, walkRate: 2.4,
    impactSocket: 'Jaw', impactFrac: 0.5, clipDuration: 1.2,   // contrat combat-sync (docs/10) — miroir de meleeImpactFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // Crocodile du Nil (1-2) → Crocodile de cire (3-4) → Crocodile de Ménès (5-6) → Sobek (7) ; clips et contrat du Mortel (sources/khemet/sobek/crocodiles_build.py)
      // walkRate : pieds plantés à la vitesse 12 (1,26 u/s), cadence = clamp(12/18) 0,667 × walkRate. rankScale 1 : la taille est dans `scale`.
      mythique:     { url: 'assets/models/khemet/creatures/crocodile_cire.glb',  scale: 1.62, rankScale: 1, walkRate: 2.6 },
      mythologique: { url: 'assets/models/khemet/creatures/crocodile_menes.glb', scale: 1.78, rankScale: 1, walkRate: 2.55 },
      legendaire:   { url: 'assets/models/khemet/creatures/sobek_divin.glb',     scale: 2.17, rankScale: 1, walkRate: 1.87 },
    },
  },
  khe_aigle: {   // Faucon du désert (flyer), rang Mortel → NOUVEAU modèle 2026-12-21 (source assets/models/sources/khemet/aigle/faucon.blend, cf. docs/12 « Cas du Faucon du désert »).
    // CORPS généré par IA (fal.ai : concept FLUX 3.1 → Hyper3D Low Poly, 2 438 tris, SANS rig livré, texture 1024 éclaircie pour l'affichage du jeu) greffé sur une ARMATURE AILÉE MAISON
    //   de 21 os aux noms du Corbeau d'Asgard (sources/khemet/aigle/faucon_fal_graft.py) : articulations posées à la main, poids par POSITION (station le long de l'envergure pour les ailes,
    //   le long du corps pour l'axe, hauteur sous le ventre pour les pattes). Pas de mâchoire (bec de 4 cm). 1 maillage skinné `Faucon`, 1 matériau. ⚠️ Silhouette d'AIGLE (concept à refaire en faucon).
    // 4 actions du moteur de vol du Corbeau (retard en cascade le long de l'aile), bakées à 30 i/s : Idle 2,8 s (vol stationnaire), Walk 1,467 s (deux battements + plané), Attack 1,4 s (piqué, serres en avant), Death 2,2 s (vrille, finit sur le dos).
    // FLYER : rest = vol plané, serres pendantes, point bas à 0, surélevé par yOffset. Boîte de repos fiable mais très plate (0,318 de haut) → scale EXPLICITE 2.45 :
    //   envergure 4,46 (ancien modèle : 4,47), longueur 2,10. Death descend de yOffset/scale = 0,5306 u modèle → se pose au sol (si yOffset ou scale changent : rebaker avec le nouveau H).
    // walkRate 0.7 : pas de pied à caler (vol) → cadence choisie pour un cycle Walk joué à ≈×1,01 : clamp(26/18) × 0.7. À équilibrer.
    // Contrat combat : lâcher du projectile (tête projetée en avant, serres jetées) à l'image 20/42 du clip Attack → releaseFrac 0.476, miroir de projReleaseFrac (lignée, js/data.js).
    url: 'assets/models/khemet/creatures/aigle.glb', scale: 2.45, faceOffset: 0, yOffset: 1.3, walkRate: 0.7,
    launchBone: 'Head', releaseFrac: 0.476, clipDuration: 1.4,   // contrat combat-sync (docs/10) — miroir de projReleaseFrac (lignée, js/data.js)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    ranks: {   // sources/khemet/aigle/faucons_rangs_build.py. Rig, clips, walkRate 0.7 et contrat (Head, 0.476, 1,4 s) hérités du Mortel.
      // Tailles 1,12 / 1,26 / 1,45 (à équilibrer) : rankScale peut changer librement (yOffsetRankScaled).
      // Si scale ou yOffset changent, relancer le script : Death descend de yOffset / scale.
      mythique:     { url: 'assets/models/khemet/creatures/faucon_solaire.glb', scale: 2.19,  rankScale: 1.12, yOffsetRankScaled: true },
      mythologique: { url: 'assets/models/khemet/creatures/faucon_or.glb',      scale: 2.34,  rankScale: 1.26, yOffsetRankScaled: true },
      legendaire:   { url: 'assets/models/khemet/creatures/re_horakhty.glb',    scale: 2.345, rankScale: 1.45, yOffsetRankScaled: true },
    },
  },
  // ===== Svarga — créatures Mortelles (modèles maison Blender + rig MANUEL maison bpy : armature paramétrée +
  //   skinning DÉTERMINISTE par région anatomique (heat-map peu fiable sur ces corps low-poly blocky → poids
  //   assignés par segment-os/région avec blend aux articulations) + clips keyframés exportés en NLA → Idle/Walk/Attack
  //   (Fly pour le Garuda). rest-bbox FIABLE (rig maison, pas Mixamo) → height|scale explicite calé par rendu headless.
  //   Tous : mesh face −Y → +Z en glTF, faceOffset 0 (tête/face vers +X camp gauche, vérifié vue de dessus avec repère +X).
  sva_naga: {   // Nagas (ranged), un corps par être (sources/svarga/devot_cobra/nagas_build.py, cf. docs/12 « Cas des Nagas »).
    // Dévot du cobra (1-2, arc) → Naga (3-4, crache son venin) → Takshaka (5-6, le jette du bout des doigts) → Vasuki (7, ses sept têtes soufflent ensemble). Os et instant de lâcher propres à
    //   chaque palier, miroir de rankBase.*.projReleaseFrac (js/data.js). walkRate mesuré sur le pied posé. Tailles à équilibrer.
    url: 'assets/models/svarga/creatures/devot_cobra.glb', scale: 1.66, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.035,
    launchBone: 'Arrow', releaseFrac: 0.619, clipDuration: 1.4,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/svarga/creatures/devot_cobra_r2.glb' } },   // + coiffe élargie au bord cuivré, deux yeux peints au dos
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/naga_fal.glb', scale: 1.68, walkRate: 1.071, launchBone: 'Mouth',  releaseFrac: 0.472, clipDuration: 1.2 },
      mythologique: { url: 'assets/models/svarga/creatures/takshaka.glb', scale: 2.05, walkRate: 0.988, launchBone: 'Venom',  releaseFrac: 0.5,   clipDuration: 1.333 },
      legendaire:   { url: 'assets/models/svarga/creatures/vasuki.glb',   scale: 2.40, walkRate: 1.05,  launchBone: 'Breath', releaseFrac: 0.5,   clipDuration: 1.467 },
    },
  },
  sva_garuda: {   // Oiseaux de Garuda (flyer), un corps par être (sources/svarga/milan/garuda_build.py, cf. docs/12 « Cas des Oiseaux de Garuda »).
    // Milan (1-2) → Suparna (3-4) → Jatayu (5-6) → Garuda (7). Envergures 3,0 / 3,9 / 4,8 / 5,4, à équilibrer. Lâcher à l'image 20/42 d'Attack (0,476, os `Head`), miroir de
    //   projReleaseFrac (js/data.js). Death descend de yOffset / scale : si l'un des deux change, le reporter dans SIZE (garuda_build.py) et relancer le script.
    url: 'assets/models/svarga/creatures/milan.glb', scale: 1.57, rankScale: 1, faceOffset: 0, yOffset: 1.3, walkRate: 0.7,
    launchBone: 'Head', releaseFrac: 0.476, clipDuration: 1.4,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/svarga/creatures/milan_r2.glb' } },   // + ruban safran et clochette de temple à une patte
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/suparna_fal.glb', scale: 2.03, yOffset: 1.45 },   // serpent vert dans les serres
      mythologique: { url: 'assets/models/svarga/creatures/jatayu.glb',      scale: 2.57, yOffset: 1.65 },   // morceau de char dans une serre
      legendaire:   { url: 'assets/models/svarga/creatures/garuda_fal.glb',  scale: 2.80, yOffset: 1.75 },   // vase d'or, serpent au bec, couronne
    },
  },
  sva_rakshasa: {   // Démons de Lanka (melee), un corps par être (sources/svarga/guerrier_lanka/lanka_build.py, cf. docs/12 « Cas des Démons de Lanka »).
    // Guerrier masqué (1-2) → Rakshasa (3-4) → Kumbhakarna (5-6) → Ravana (7, dix têtes, vingt bras). Contact au milieu du clip Attack aux quatre paliers (0,5), miroir de
    //   meleeImpactFrac (js/data.js). walkRate mesuré sur le pied posé. Tailles à équilibrer.
    url: 'assets/models/svarga/creatures/guerrier_lanka.glb', scale: 1.53, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.008,
    impactSocket: 'BladeHit', impactFrac: 0.5, clipDuration: 1.2,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/svarga/creatures/guerrier_lanka_r2.glb' } },   // + crocs dorés, crinière plus haute, épaulières de bois sculpté
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/rakshasa_fal.glb', scale: 1.74, walkRate: 0.941, impactSocket: 'ClawHitR' },   // three.js retire le point de « ClawHit.R »
      mythologique: { url: 'assets/models/svarga/creatures/kumbhakarna.glb',  scale: 2.25, walkRate: 1.008, impactSocket: 'PikeHit',  clipDuration: 1.467 },
      legendaire:   { url: 'assets/models/svarga/creatures/ravana.glb',       scale: 2.25, walkRate: 1.029, impactSocket: 'BladeHit', clipDuration: 1.467 },
    },
  },
  sva_vanara: {   // Peuple Vanara (fast), un corps par être (sources/svarga/guerrier_singe/vanara_build.py, cf. docs/12 « Cas des Vanaras »).
    // Guerrier au singe (1-2) → Vanara de Kishkindha (3-4) → Vali (5-6) → Hanuman (7). Walk = course. Contact : os vide `Contact`, image 12/27 d'Attack (0,4444), miroir de
    //   meleeImpactFrac (js/data.js). Tailles à équilibrer.
    url: 'assets/models/svarga/creatures/guerrier_singe.glb', scale: 1.32, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 0.81,
    impactSocket: 'Contact', impactFrac: 0.4444, clipDuration: 0.9,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    // unarmed = le disciple du défi d'Agni (docs/20) : pas un Vanara, un homme bâti sur le corps du volontaire de Khemet (docs/12 « Cas du volontaire »), à la même échelle que lui.
    unarmed: { url: 'assets/models/svarga/creatures/disciple.glb', scale: 1.265, walkRate: 1.74, clips: { idle: 'Idle', walk: 'Walk', death: 'Death' }, impactSocket: null, impactFrac: null },
    byRank: { 2: { url: 'assets/models/svarga/creatures/guerrier_singe_r2.glb' } },   // + demi-masque de singe en bois, étendard dans le dos
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/vanara_fal.glb', scale: 1.285, walkRate: 0.81, galleryShade: 0.76 },
      mythologique: { url: 'assets/models/svarga/creatures/vali.glb',       scale: 1.554, walkRate: 0.74 },
      legendaire:   { url: 'assets/models/svarga/creatures/hanuman.glb',    scale: 1.63, walkRate: 0.72 },   // Death : il salue et s'envole, il n'y a pas de cadavre
    },
  },
  sva_elephant: {   // Éléphants d'Indra (heavy), un corps par être (sources/svarga/elephant_craie/elephants_build.py, cf. docs/12 « Cas des Éléphants d'Indra »).
    // Éléphant de guerre (1-2) → Gaja (3-4) → Saumanasa (5-6) → Airavata (7). Défenses en extension max à l'image 22/44 d'Attack (0,5, os `TuskTip`), miroir de meleeImpactFrac
    //   (js/data.js). Amble à quatre temps ; walkRate mesuré sur le pied posé (varie comme 1/scale). Tailles à équilibrer.
    url: 'assets/models/svarga/creatures/elephant_craie.glb', scale: 2.9, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.5,
    impactSocket: 'TuskTip', impactFrac: 0.5, clipDuration: 1.467,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/svarga/creatures/elephant_craie_r2.glb' } },   // + plaque de front en bronze, pointes de métal aux quatre défenses
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/gaja.glb',      scale: 3.1, walkRate: 1.51 },
      mythologique: { url: 'assets/models/svarga/creatures/saumanasa.glb', scale: 3.4, walkRate: 1.57 },
      legendaire:   { url: 'assets/models/svarga/creatures/airavata.glb',  scale: 3.6, walkRate: 1.54 },
    },
  },
  sva_gandharva: {   // Gandharvas (ranged), un corps par être (sources/svarga/joueur_vina/gandharva_build.py, cf. docs/12 « Cas des Gandharvas »).
    // Joueur de vina (1-2) → Gandharva (3-4) → Chitraratha (5-6) → Vishvavasu (7). Corde lâchée à l'image 30/48 d'Attack (0,625), accord de Vishvavasu à 24/48 (0,5) ; os vide `Launch`,
    //   miroir de projReleaseFrac (js/data.js). Rangs 3-4 et 7 flottent : la hauteur est DANS les clips, yOffset reste 0. Tailles à équilibrer.
    url: 'assets/models/svarga/creatures/joueur_vina.glb', scale: 1.43, rankScale: 1, faceOffset: 0, yOffset: 0, walkRate: 1.5,
    launchBone: 'Launch', releaseFrac: 0.625, clipDuration: 1.6,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },
    byRank: { 2: { url: 'assets/models/svarga/creatures/joueur_vina_r2.glb' } },   // + écharpe deux fois plus longue, grelots d'argent aux chevilles
    ranks: {
      mythique:     { url: 'assets/models/svarga/creatures/gandharva_fal.glb', scale: 1.565, walkRate: 1.0 },
      mythologique: { url: 'assets/models/svarga/creatures/chitraratha.glb',   scale: 1.72, walkRate: 1.28 },
      legendaire:   { url: 'assets/models/svarga/creatures/vishvavasu.glb',    scale: 1.98, walkRate: 1.0, releaseFrac: 0.5 },
    },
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
  // Sphinx (tour) : exception, son modèle a sa façade sur +X et non sur +Z (`frontX`).
  khe_tour:     { url: 'assets/models/khemet/buildings/sphinx_criosphinx.glb', height: 3.6, muzzle: [1.2, 3.15, 0], frontX: true,   // rangs 1-2 : Criosphinx (bélier d'Amon)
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
// yaw π/2 : la porte est modélisée sur l'axe Z ; on la tourne vers l'axe de la route (X), face à l'ennemi (le camp droit est retourné de π).
/* Scenery of the land of each pantheon (docs/07 « Terrain »): plants, stones, monuments, half bridge, horizon ; one node per model, placed by js3d/land3d.js. */
const LAND_MODELS = {
  olympe: { url: 'assets/models/olympe/decor/decor.glb' }, khemet: { url: 'assets/models/khemet/decor/decor.glb' }, asgard: { url: 'assets/models/asgard/decor/decor.glb' }, svarga: { url: 'assets/models/svarga/decor/decor.glb' },
};
/* Props of the divine powers (docs/19): one file per pantheon, one node per prop ; drawn by js3d/powers3d.js. harmony: the sounding object in two fragments (docs/01, js3d/harmony3d.js). */
const POWER_MODELS = {
  olympe: { url: 'assets/models/olympe/powers/olympe.glb', harmony: { url: 'assets/models/olympe/powers/harmonie.glb' } },
  khemet: { url: 'assets/models/khemet/powers/khemet.glb', harmony: { url: 'assets/models/khemet/powers/harmonie.glb' }, beasts: { ammit: { url: 'assets/models/khemet/powers/ammit.glb', size: 5.8 } } },   // beasts: rigged models with their clips (docs/19)
  asgard: { url: 'assets/models/asgard/powers/asgard.glb', harmony: { url: 'assets/models/asgard/powers/harmonie.glb' } },
  svarga: { url: 'assets/models/svarga/powers/svarga.glb', harmony: { url: 'assets/models/svarga/powers/harmonie.glb' } },
};
const SANCTUARY_MODELS = {
  olympe: { url: 'assets/models/olympe/buildings/parthenon.glb', height: 5.58, yaw: Math.PI / 2 },   // Parthénon
  asgard: { url: 'assets/models/asgard/buildings/valhalla.glb',  height: 5.0, yaw: Math.PI / 2 },   // Valhalla
  // apex = pyramidion mesuré : bbox Y∈[0,5.4], sommet (0,5.4,0), scale 1 → h=5.4, dx=dy=0 (refonte 2026-12).
  // Sert d'ancre à l'origine du rayon solaire de Protection de Rê (js3d/main3d.js).
  khemet: { url: 'assets/models/khemet/buildings/grande_pyramide.glb', height: 5.4, yaw: Math.PI / 2, apex: { dx: 0, dy: 0, h: 5.4 } },  // Grande Pyramide
  svarga: { url: 'assets/models/svarga/buildings/mont_meru.glb', height: 5.4, yaw: Math.PI / 2 },   // Mont Meru
};

/* The paint of the sculpted plants and stones, in the land and around the buildings: their colours are in the file, and a leaf is
 * a single face lit as one round crown, with the same light on both sides. */
function sculptPaint(o) {
  const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }, o));
  m.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace(/gl_FrontFacing/g, 'true'); };
  return m;
}
/* A model that brings its own picture keeps it, whatever paint the place gives to the others (the head on the Aegis). */
function ownPicture(m) { const p = m.material.map; if (!p) return false; p.encoding = THREE.LinearEncoding; p.anisotropy = 4; return true; }
/* A building file keeps its plants and stones in one mesh whose material is named `decor` (assets/models/sources/decor/nature.py). */
let plotPaint = null;
function paintPlot(root) { root.traverse((o) => { if (o.isMesh && o.material.name === 'decor') o.material = plotPaint = plotPaint || sculptPaint({ name: 'decor' }); }); }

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
  delete d.ranks; delete d.byRank; delete d.unarmed;
  return d;
}
// Clé de cache du renderer : '<id>#<n>' pour un rang déclaré dans byRank, '<id>@<tier>' pour un palier, '<id>' pour la racine.
/* The first rank without his weapons (`unarmed`), or null. */
function unarmedModelDef(base) { return base && base.unarmed ? Object.assign(unitModelDef(base, 'mortel', 1), base.unarmed) : null; }
function unitModelKeys(creatureId, tier, rankNum) {
  const keys = [];
  if (rankNum != null) keys.push(creatureId + '#' + rankNum);
  if (isUpperMid(rankNum)) keys.push(creatureId + '@mythologique');
  if (tier) keys.push(creatureId + '@' + tier);
  keys.push(creatureId);
  return keys;
}

if (typeof MFEssai !== 'undefined') MFEssai.models({ UNIT_MODELS, BUILDING_MODELS, SANCTUARY_MODELS, RANK_SCALE, unitModelDef });   // a contribution being tried (docs/28)
