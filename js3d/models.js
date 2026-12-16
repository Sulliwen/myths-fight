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
 *   faceOffset (radians, corrige l'axe avant), yOffset (décalage vertical fin). */
const UNIT_MODELS = {
  oly_hoplite: {   // Hoplite d'Olympe → modèle maison (Blender mesh + Mixamo rig) : casque corinthien, bouclier (aspis) + lance (doru) ; attaque en estoc (coup d'estoc rectiligne vers l'avant)
    // 2026-12-16 : GLB d'origine restauré (anims d'origine) ; seul ajout = clip Death retargeté depuis le rig maison (sources/olympe/death_retarget/).
    url: 'assets/models/olympe/creatures/hoplite.glb', height: 2.8, faceOffset: 0, yOffset: 0, walkRate: 0.86,   // mesh modélisé face −Y → +Z en glTF ; épée levée rallonge la bbox d'où height un peu plus grand
    // walkRate 0.86 = ANTI FOOT-SLIDING mesuré objectivement (harnais three.js headless, méthode docs/10 §walkRate). Le clip Walk de hoplite.glb
    //   (durée 0.9 s) fait reculer la pointe d'appui (ToeBase) à S≈2.19 u/s à l'échelle mortel (scale 1.47) ; vWorld = speed 16 × MAP.sx 0.105 = 1.68 u/s →
    //   ts* = vWorld/S = 0.766 → walkRate = ts*/clamp(16/18) = 0.86 (patinage résiduel 7.9 cm → ~0). HÉRITÉ par les rangs sauf override (Myrmidon 0.76, Champion 0.67).
    // brace = posture de FORMATION (Synaspismos, docs/14 §9.1) : aspis PLANTÉ devant le corps + doru LEVÉ à l'horizontale pointé vers l'avant (+Z mesh) — sert à la fois le Mur de boucliers (bloc serré) et le
    //   Mur de lances (pointe tendue par-dessus le rang avant). Clip 'Brace' AJOUTÉ par fusion glTF dans le GLB pristine (Idle/Walk/Attack byte-préservés → contrat combat impactSocket/impactFrac/clipDuration INCHANGÉ) ;
    //   même rig Mixamo, mêmes os. Boucle « tenue de ligne » de 2,54 s (léger balancement/respiration). Fallback renderer → 'idle' si le clip manque (non-bloquant). Le rang Mythique (Myrmidon) HÉRITE de ces clips.
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', death: 'Death' },
    // CONTRAT DE SYNCHRO COMBAT — mêlée (cf. docs/10 « Contrat de synchronisation combat », combat-sync).
    //   impactSocket : os qui PORTE le coup. La lance (nœud `Spear`) est enfant de mixamorig:RightHand ; sa pointe
    //                  est ~+1,36 m le long de l'axe local de l'os de main → on échantillonne cet os (la pointe en
    //                  dérive). ⚠️ GLTFLoader assainit les `:` → résoudre par nom NORMALISÉ côté renderer.
    //   impactFrac   : instant (fraction du cycle 0–1) du CONTACT = extension max de la lance vers l'avant (+Z monde).
    //                  Mesuré sur le clip Attack (durée 1,233 s) : la pointe atteint son apex (z≈1,91) à t≈0,53 s,
    //                  leading edge de l'extension → 0,53/1,233 ≈ 0,43. C'est la frame où le dégât/flinch doit tomber.
    //   clipDuration : durée naturelle du clip Attack (1,233 s) — pour le rate-fit (timeScale = clipDuration/cycleEff).
    impactSocket: 'mixamorig:RightHand', impactFrac: 0.43, clipDuration: 1.233,
    ranks: {   // modèles d'évolution distincts (armés) — mêmes clips Idle/Walk/Attack
      // Mythique = Myrmidon : c'est LE MESH DE L'HOPLITE (hoplite.glb) avec le MÊME rig Mixamo + les MÊMES clips
      //   Idle/Walk/Attack (mêmes os, mêmes durées exactes 1.233/2.033/0.900 s) et ces ajouts/réglages :
      //   (1) emblème de la FOURMI NOIRE (AntBlack.001) joint dans le mesh Shield (espace local) → hérite du
      //   bone-parenting à mixamorig:LeftForeArm ; (2) CAPE ROUGE COURTE (mat. Cape) drapée des épaules au milieu du dos.
      //   ÉCHELLE VISUELLE DE RANG (re-model 2026-07-10) : l'or a été retiré du jeu. Le Myrmidon est désormais l'INTERMÉDIAIRE
      //   lisible à la silhouette entre l'Hoplite (bronze, aspis PLAIN, PAS de cape) et le Champion (bronze, aspis à la fourmi,
      //   LONGUE cape jusqu'aux mollets) : cape COURTE (coupée sous world-Z≈0.98 m dans le mesh skinné — verts bas supprimés,
      //   poids des verts hauts INCHANGÉS ; 552→248 verts de cape, 6031→5879 tris) + fourmi = franchement au-dessus de l'Hoplite,
      //   franchement en dessous du Champion. Cape soudée (join) au mesh skinné Hoplite, pesée à la colonne (mixamorig:Hips→
      //   Spine→Spine1→Spine2→Neck, partition par hauteur + épaules) → suit Idle/Walk/Attack sans traverser le corps/bouclier/lance.
      //   CIMIER (Crest.001) et PTERYGES (Leather.001) = COULEURS HOPLITE D'ORIGINE (crête rouge #b21712, cuir #422917).
      //   Casque corinthien, cuirasse musclée dorée, lance (Spear enfant de RightHand), cnémides : INCHANGÉS. La cape
      //   reste dans la bbox de repos (haut < cimier, bas > pieds) → height/yOffset de l'Hoplite INCHANGÉS. rest-bbox
      //   FIABLE (vrai mesh) → on dimensionne par « height ». height 2.58 × RANK_SCALE myth ×1.32 → sommet du cimier
      //   ≈ 3.30 m (Idle) ; yOffset −0.08 plante les pieds au sol — calé au rendu moteur headless. Contrat combat
      //   (impactSocket/impactFrac/clipDuration) INCHANGÉ (clip Attack identique à l'Hoplite). ⚠️ Bug round-trip glTF
      //   Blender : les nœuds bone-parentés Shield/Spear sortent avec une translation Y corrompue → restaurée
      //   post-export aux valeurs de l'Hoplite (patch_nodes).
      // 4 clips de MARCHE EN FORMATION (Brace) ajoutés par fusion glTF (Mixamo « Sword And Shield » retargetés par delta-monde sur le rig du Myrmidon,
      //   Idle/Walk/Attack/Brace byte-préservés → contrat combat INCHANGÉ) : BraceWalkF/B (avant/arrière), BraceWalkL/R (pas chassés gauche/droite, sens vérifié
      //   par le pied de balancier). ⚠️ le rang Mythique DÉCLARE désormais `clips` → l'Object.assign shallow REMPLACE la map du base : on RÉ-ÉNONCE TOUS les clips.
      mythique: { url: 'assets/models/olympe/creatures/myrmidon.glb', height: 2.58, yOffset: -0.08, walkRate: 0.76,
        impactSocket: 'mixamorig:RightHand', impactFrac: 0.43, clipDuration: 1.233,   // contrat EXPLICITE (rig Mixamo, Attack 1,233 s) : n'hérite plus de la racine
        // Myrmidon INTERMÉDIAIRE (Hoplite + fourmi noire sur l'aspis, SANS CAPE ; crête rouge, pteryges cuir = couleurs Hoplite). rest-bbox inchangé (cimier/pieds) → height 2.58 × ×1.32 ≈ 3.30 m (MESURÉ rendu moteur)
        // walkRate 0.76 = ANTI FOOT-SLIDING mesuré (harnais three.js). Clip Walk de myrmidon.glb (durée 0.875 s) : S≈2.50 u/s à l'échelle mythique (scale 1.79) → ts*=vWorld/S=0.672 → 0.672/clamp(16/18)=0.76 (patinage 14.9 cm → 0.4 cm). Override le 0.86 du base.
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', braceWalkF: 'BraceWalkF', braceWalkB: 'BraceWalkB', braceWalkL: 'BraceWalkL', braceWalkR: 'BraceWalkR' } },
      // Légendaire = Champion d'Arès (à PIED) : HÉROS hoplite — dory/lance (Spear enfant de RightHand), crête rouge, LONGUE
      //   CAPE ROUGE (mat. Cape) drapée du haut du dos aux mollets (pesée à la colonne, suit toutes les anims sans traverser
      //   le corps), armure de PLAQUE en BRONZE doré, aspis à l'emblème de la fourmi (héraldique de la lignée Phalange/Myrmidon
      //   dont le Champion est l'apex). ÉCHELLE VISUELLE DE RANG (re-texture 2026-07-10) : L'OR EST RETIRÉ DU JEU — le Champion
      //   reprend l'apparence BRONZE + LONGUE cape + fourmi (ex-look du Myrmidon), et se démarque désormais par sa SILHOUETTE
      //   (longue cape vs cape courte du Myrmidon vs pas de cape de l'Hoplite) + sa TAILLE, plus par la couleur. Réalisé en
      //   ré-exportant le mesh du Myrmidon (matériaux Bronze CONSERVÉS, plus de recolorage OR). C'EST LE MESH DE L'HOPLITE, même
      //   rig Mixamo 33 os. Contrat combat (impactSocket/impactFrac 0.43/clipDuration 1.233, HÉRITÉS du base) INCHANGÉ (clip
      //   Attack round-trip-fidèle : trajectoire RightHand identique à la fenêtre de contact <0.003). ⚠️ Bug round-trip glTF
      //   Blender : nœuds bone-parentés Shield/Spear → translation Y corrompue → restaurée post-export (patch_nodes).
      // 10 clips : les 8 du Myrmidon (Idle/Walk/Attack + Brace + 4 BraceWalk → DÉFENSE ULTIME, mêmes pas de formation) + 2 NOUVEAUX
      //   propres au Champion (authorés à la main sur le rig, 2026-07-10) : (rally) APPEL AUX ARMES = one-shot 1.2 s, lance dressée
      //   à la VERTICALE vers le ciel (main droite orientée par résolution directe : axe lance ⊥ avant-bras → poing en avant,
      //   lance +Z monde), apex MESURÉ à frac 0.479 (dir lance = 0,0.998,-0.05) ≈ releaseFrac 0.5 (docs/14 §9.1, sim u.anim='rally') ;
      //   (shieldWalk) marche aspis TENU À PLAT AU-DESSUS DU CASQUE (couverture anti-aérienne) = jambes/spine de Walk (foulée
      //   IDENTIQUE → walkRate 0.67 transféré) + bras gauche figé overhead (aspis ≥0.57 m au-dessus de la tête, MESURÉ),
      //   boucle propre (mêmes bornes que Walk, docs/14, sim u.anim='shieldWalk'). ⚠️ clips RÉ-ÉNONCÉS (le rang lég n'hérite pas des clips du base).
      // rest-bbox FIABLE (vrai mesh) → « height ». RANK_SCALE lég ×1.7 : height 2.28 × 1.7 → sommet ≈ 3.76 m (MESURÉ rendu moteur :
      //   héros au-dessus du Myrmidon ~3.30 / de l'Hoplite ~2.78, PAS géant — sous les Cyclope/Géants ~4.0). yOffset −0.105 →
      //   pieds au sol (foot skinné ≈ 0, mesuré). mesh face −Y → +Z glTF ; faceOffset 0 → tête vers +X (ennemi du camp gauche).
      // walkRate 0.67 = ANTI FOOT-SLIDING mesuré au rendu moteur (ToeBase monde : Vfoot ≈ 1.368 × scale ; scale 2.04 → 0.67).
      legendaire: { url: 'assets/models/olympe/creatures/champion_ares.glb', height: 2.28, faceOffset: 0, yOffset: -0.105, walkRate: 0.67,
        impactSocket: 'mixamorig:RightHand', impactFrac: 0.43, clipDuration: 1.233,   // contrat EXPLICITE (rig Mixamo, Attack 1,233 s) : n'hérite plus de la racine
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', brace: 'Brace', braceWalkF: 'BraceWalkF', braceWalkB: 'BraceWalkB', braceWalkL: 'BraceWalkL', braceWalkR: 'BraceWalkR', rally: 'Rally', shieldWalk: 'ShieldWalk' } },   // Champion d'Arès (à pied, estoc de lance) + Appel aux armes (rally) + marche-bouclier (shieldWalk)
    },
  },
  oly_chasseur: {   // Chasseresse d'Artémis (lignée chasseur) → modèle maison + rig/anims Mixamo D'ORIGINE (arc main gauche + carquois)
    // 2026-12-16 : retour aux clips Mixamo Idle/Walk/Attack (identiques octet pour octet au GLB d'origine) ; seul ajout = clip `Death`
    //   (2,80 s, clés 60 i/s) RETARGETÉ depuis le rig maison de chasseresse.blend (source chasseresse_death_retarget.blend, docs/12).
    //   Arc lâché à l'image 20 (@30), posé à plat au sol ; minY Death ≥ +0,003 (glb-check 1/60 s). Même clip dans nymphe/atalante.glb.
    url: 'assets/models/olympe/creatures/toxotes.glb', height: 2.6, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' },   // attaque = 2 parties Mixamo blendées (NLA)
    // CONTRAT DE SYNCHRO COMBAT — distance (cf. docs/10, combat-sync). launchBone = MAIN D'ARC (gauche) : le `Bow` est enfant de
    //   mixamorig:LeftHand. releaseFrac 0,62 = décoche (ancrage ~0,55, claquement de corde ~0,70). clipDuration 1,600 s.
    // TRAIT D'ATALANTE (docs/14 §9.2) : réutilise ce contrat (même launchBone, même releaseFrac) ; clip Attack joué en 'aim' puis 'trait'.
    launchBone: 'mixamorig:LeftHand', releaseFrac: 0.62, clipDuration: 1.600,
    ranks: {   // Chasseresses d'Artémis : Mythique = Nymphe (naïade du cortège), Légendaire = Atalante (héroïne de Calydon)
      // DÉRIVÉES DU MESH DE BASE (toxotes.glb), méthode Myrmidon : MÊME rig Mixamo + MÊMES clips Idle/Walk/Attack (mêmes
      //   os, mêmes durées 5.133/1.233/1.600 s), tir à l'arc identique. On NE ré-riggue NI ré-anime : elles ne diffèrent que
      //   par le mesh/les matériaux/les accessoires SKINNÉS au rig existant (couronne/fillet pesés 100 % à mixamorig:Head ;
      //   peau de sanglier pesée à la colonne mixamorig:Spine/Spine1/Spine2 + snout à RightShoulder — technique cape/fourrure).
      //   Arc `Bow` (main gauche) + carquois `Quiver` restent bone-parentés → patch Y post-export (round-trip glTF corrompt
      //   leur translation Y) restauré aux valeurs source de toxotes.glb (scratchpad patchY.js). Contrat de combat (ex-hérité du
      //   base (Object.assign base→rang, cf. render3d loadUnitModels) : launchBone 'mixamorig:LeftHand', releaseFrac 0.62,
      //   clipDuration 1.600, clips Idle/Walk/Attack, faceOffset 0 — donc PAS d'override ici. rest-bbox dominé par les
      //   accessoires scale-100 (Bow/Quiver) → dimensionnement par « height » comme le base (pas de bbox≈0 Mixamo pur).
      // Nymphe (svelte, éthérée) : chitôn diaphane translucide (Tunic alpha 0.55, blend BLEND + émissif aqua doux), peau
      //   lumineuse/pâle, couronne de roseaux (mat. ReedCrown vert argenté, léger glow) skinnée à Head, arc aminci (×0.68 sur
      //   ses axes mineurs), pieds « nus » (faces bottes ré-assignées à Skin), cap dé-rougie en voile pâle. Palette froide.
      //   height 2.12 × RANK_SCALE myth ×1.32 → silhouette Idle ≈ 2.79 m (calé rendu moteur headless ; ~2.8 m visé). yOffset 0
      //   → pieds au sol (minY≈0.07, comme le base). Contrat combat hérité (arc fonctionnel, flèche part de la main gauche).
      // 2026-12-16 : rangs = MÊME rig Mixamo et MÊMES clips que la base, Death compris (retargeté) → contrat hérité, aucun override.
      mythique: { url: 'assets/models/olympe/creatures/nymphe.glb', height: 2.12, yOffset: 0 },
      // Atalante (héroïne athlétique) : chitôn rouge profond, accents de bronze (Leather bracers/bottes metal 0.12), bandeau
      //   de victoire (mat. BronzeFillet) skinné à Head, peau/hure du SANGLIER de Calydon en trophée jeté sur l'épaule (mat.
      //   BoarHide : hide drapé du dos skinné à la colonne + tête/snout/défenses skinnés à RightShoulder). Palette chaude.
      //   height 2.06 × RANK_SCALE lég ×1.7 → silhouette Idle ≈ 3.10 m (calé rendu moteur headless ; ~3.1 m visé). yOffset 0
      //   → pieds au sol (minY≈0.08). Contrat combat hérité du base (arc fonctionnel, flèche part de la main gauche).
      legendaire: { url: 'assets/models/olympe/creatures/atalante.glb', height: 2.06, yOffset: 0 },
    },
  },
  oly_limier: {   // Molosse d'Olympe (Limier) → modèle maison (Blender) + rig/anims Mesh2Motion (quadrupède)
    // 2026-12-16 : GLB d'origine restauré (anims d'origine) ; seul ajout = clip Death retargeté depuis le rig maison (sources/olympe/death_retarget/).
    url: 'assets/models/olympe/creatures/molosse.glb', height: 1.6, faceOffset: 0, yOffset: 0,   // Mesh2Motion a gardé l'orientation (face +Z) → faceOffset 0 comme les humanoïdes
    clips: { idle: 'Idle', walk: 'Run', attack: 'Bite', death: 'Death' },   // déplacement = animation Run (limier = unité rapide)
    // CONTRAT DE SYNCHRO COMBAT — mêlée/morsure (cf. docs/10, combat-sync). impactSocket = 'Head' (gueule) : le coup est
    //   porté par la tête/mâchoire. impactFrac = CLAQUEMENT : la tête lunge vers l'avant à l'extension max (+Z monde,
    //   farthest-from-start) à frac 0,525 sur le clip Bite (0,867 s). MÊME clip/rig pour Orthros & Cerbère (rig canin
    //   multi-têtes) → frac PARTAGÉE. clipDuration 0,867 s.
    impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.867,
    ranks: {   // Mythique = Orthros (chien BICÉPHALE, frère de Cerbère), Légendaire = Cerbère (chien des Enfers à 3 têtes + queue-serpent)
      // rig/anims canins (quadrupède) Mesh2Motion → rest-bbox FIABLE → on garde « height » (le jeu multiplie ENCORE par RANK_SCALE : myth ×1.32, lég ×1.7).
      // déplacement = Run pour les deux (lignée canine rapide). Orthros & Cerbère nomment leur idle « Idle Alert » (posture de gardien aux aguets).
      // Orthros : ≈1.91 m, 2 têtes qui mordent décalées au Bite (dérivé de Cerbère, tête centrale retirée) → escalade 1→2→3 têtes (Molosse→Orthros→Cerbère).
      // Cerbère : ≈2.64 m, nettement plus imposant (3 têtes qui mordent décalées au Bite).
      // ⚠️ 2026-12-16 : la base a son propre rig → chaque rang RÉ-ÉNONCE son ancien contrat (clips Idle Alert/Run/Bite sans Death,
      //   impactSocket 'Head', impactFrac 0.525, clipDuration 0,867 s du clip Bite, walkRate 1 = cadence inchangée, non recalibrée).
      mythique: { url: 'assets/models/olympe/creatures/orthros.glb', height: 1.45, yOffset: 0, walkRate: 1,
        clips: { idle: 'Idle Alert', walk: 'Run', attack: 'Bite' }, impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.867 },
      legendaire:    { url: 'assets/models/olympe/creatures/cerbere.glb', height: 1.35, yOffset: 0, walkRate: 1,
        clips: { idle: 'Idle Alert', walk: 'Run', attack: 'Bite' }, impactSocket: 'Head', impactFrac: 0.525, clipDuration: 0.867 },
    },
  },
  oly_serpent: {   // Serpent d'Olympe (Hydre) → modèle maison (Blender) + rig/anims Mesh2Motion (reptile au sol)
    // 2026-12-16 : GLB d'origine restauré (anims d'origine) ; seul ajout = clip Death retargeté depuis le rig maison (sources/olympe/death_retarget/).
    url: 'assets/models/olympe/creatures/serpent.glb', scale: 1.3, faceOffset: 0, yOffset: 0,   // ~2.6 m de long, à plat ; faceOffset 0 → tête vers l'ennemi (vérifié)
    clips: { idle: 'Idle', walk: 'Side winding', attack: 'Bite', death: 'Death' },   // déplacement = reptation (Side winding)
    // CONTRAT DE SYNCHRO COMBAT — mêlée/morsure (cf. docs/10, combat-sync). impactSocket = 'head' (gueule). impactFrac =
    //   FRAPPE : la tête/gueule se détend vers l'avant à l'extension max (farthest-from-start) à frac 0,475 sur le clip
    //   Bite (1,250 s). Les 3 rangs ont des clips/rigs DISTINCTS → impactSocket/impactFrac/clipDuration PAR RANG ci-dessous.
    impactSocket: 'head', impactFrac: 0.475, clipDuration: 1.250,
    ranks: {   // rang Mythique : Python, grand serpent de Delphes — rig MANUEL maison (épine→queue le long du corps + tête/mâchoire) → rest-bbox FIABLE → scale explicite.
      // À scale 1.05 × RANK_SCALE myth ×1.32 → ≈4.2 m de LONG, ~0.6 m de haut : nettement plus imposant que le Serpent Mortel, sans dominer l'Hydre Divine.
      // clips RÉ-ÉNONCÉS (rig maison) : Walk = reptation par ondulation latérale, Idle = corps lové qui respire, Attack = frappe (recul tête → détente avant, gueule ouverte).
      // Python : rig maison, gueule = 'Head' (la 'Jaw' en est l'enfant). Clip Attack 0,800 s : recul puis frappe ; la
      //   mâchoire atteint son apex avant (peakFwdZ/farthest) ~frac 0,375-0,40 → impactFrac 0,40.
      mythique: { url: 'assets/models/olympe/creatures/python.glb', scale: 1.05, yOffset: 0, walkRate: 1,   // walkRate explicite : n'hérite pas du 1.70 de la racine
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
        impactSocket: 'Head', impactFrac: 0.40, clipDuration: 0.800 },
      // rang Légendaire : Hydre de Lerne à 5 têtes vivantes (armature MANUELLE Blender : épine+queue, neckbase, 5 chaînes cou→tête indépendantes) — l'apex de la lignée.
      // À scale 0.92 × RANK_SCALE lég ×1.7 → ≈2.3 m de haut, empreinte ≈4.9 m : la plus imposante (hauteur + 5 têtes vivantes), domine le Python Mythique.
      // clips RÉ-ÉNONCÉS : le rig maison nomme la reptation « Walk » (pas « Side winding » du base Mesh2Motion) → mapping état→clip propre.
      // Hydre : 5 têtes vivantes ; impactSocket = 'head1' (tête représentative de la frappe). Clip Bite 2,000 s : les
      //   têtes se détendent vers l'avant, apex (peakFwdZ ~0,40-0,45) → impactFrac 0,45. clip 2,000 s / interval ~1,25 s
      //   → timeScale ~1,6× (< plafond 3×, OK).
      legendaire: { url: 'assets/models/olympe/creatures/hydre.glb', scale: 0.92, yOffset: 0, walkRate: 1,   // walkRate explicite : n'hérite pas du 1.70 de la racine
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Bite' },
        impactSocket: 'head1', impactFrac: 0.45, clipDuration: 2.000 },
    },
  },
  oly_gorgone: {   // Gorgone d'Olympe → modèle maison (Blender) + rig/anims Mixamo (humanoïde T-pose) ; chevelure de serpents, robe
    // NB : modèle Mixamo skinné « pur » (sans accessoire) → bbox de repos ~0, inexploitable par le height-scaling.
    // On force scale (≈2.7 m de haut au final). Rig Mixamo l'a fortement rétréci (h≈0.22).
    // yOffset 0 (corr. juin 2026) : l'ancien -0.75 ENTERRAIT le modèle jusqu'à la taille (bbox de repos Mixamo ≈0 → posY≈yOffset,
    //   donc un yOffset négatif enfonce tout le corps). Pieds du mesh skinné ≈ origine → yOffset 0 plante les pieds au sol
    //   (point le plus bas Idle/Walk mesuré ≈0 ; faible creux Walk ~3 cm, négligeable). Vérifié au rendu moteur (feet on floor).
    url: 'assets/models/olympe/creatures/gorgone.glb', scale: 12.5, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },   // marche = "Forward Crossed" (démarche chaloupée)
    // CONTRAT DE SYNCHRO COMBAT — distance / REGARD PÉTRIFIANT (cf. docs/10, combat-sync). Le « tir » est le rayon de
    //   regard projeté depuis la TÊTE (pas un objet d'une main) → launchBone = 'mixamorig:Head' (os normalisé côté
    //   renderer). releaseFrac = projection du regard : après le ramassement (tête baissée, mains jointes), la tête se
    //   REJETTE en arrière (visage présenté) et les bras s'ouvrent au maximum → clé 21/37 = frac 0,57 du clip Attack.
    //   Clip Attack COMPLET 1,233 s (corr. 2026-12-16) : l'ancien clip de 1,042 s n'était qu'une TRANCHE (images 40→70
    //   sur 99) du clip Mixamo 3,3 s, coupée en plein geste (pose finale ≠ pose initiale → saut à chaque boucle). Geste
    //   entier recompressé par phase (jaillissement gardé lisible), boucle exacte, 1re pose = pose 0 de l'Idle
    //   (sources/olympe/gorgone/gorgone_attack_fix.blend). MÊME rig/anim Mixamo qu'Euryale → contrat partagé (hérité).
    launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233,
    ranks: {   // rang Mythique : Euryale, sœur de Méduse — gorgone humanoïde (corps du source, rig/anims Mixamo comme la Gorgone mortelle), chevelure de serpents.
      // Mixamo skinné pur → scale FORCÉ (cf. Gorgone mortelle). À scale 1.17 → ≈3.0 m (× RANK_SCALE myth ×1.32) : entre la Gorgone mortelle (~2.7 m) et Méduse légendaire (~3.5 m).
      // Contrat de regard ré-énoncé explicitement : même clip Attack complet que la Gorgone mortelle (corr. 2026-12-16,
      //   1,233 s, release clé 21/37 = 0,57 : tête rejetée, bras ouverts).
      mythique: { url: 'assets/models/olympe/creatures/euryale.glb', scale: 1.17, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
        launchBone: 'mixamorig:Head', releaseFrac: 0.57, clipDuration: 1.233 },
      // rang Légendaire : Méduse, naga (buste humanoïde + queue de serpent) — armature MANUELLE Blender (root, chaîne tail×14, spine→chest→neck→head→hair, 2 bras shoulder→hand)
      // rest-bbox FIABLE (rig maison, pas Mixamo) → scale explicite calé par rendu headless ; le jeu multiplie encore par RANK_SCALE (lég ×1.7) → ≈3.5 m de haut, empreinte ≈2.5 m.
      // clips RÉ-ÉNONCÉS (rig maison) : Walk = reptation (onde queue) + chevelure de serpents qui ondule, Idle = queue + serpents qui ondulent + buste respire, Attack = regard pétrifiant en 2 temps synchronisés sur la tête (tête basse → serpents enveloppent/couvrent le visage ; tête haute → serpents projetés vers l'avant dans l'axe du regard).
      // Méduse : naga, rig MANUEL maison → tête = 'head' (pas mixamorig). releaseFrac = la tête s'avance dans l'axe du
      //   regard et les serpents se projettent vers l'avant (head z 0,11→0,27 entre frac 0,60 et 0,80) → release ~0,75.
      //   clip Attack 1,250 s.
      legendaire: { url: 'assets/models/olympe/creatures/meduse.glb', scale: 1.2, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
        launchBone: 'head', releaseFrac: 0.75, clipDuration: 1.250 },
    },
  },
  oly_geant: {   // Cyclope d'Olympe (Géant) → modèle maison (Blender) + rig/anims Mixamo (humanoïde T-pose) ; mono-œil, géant trapu
    // idem : scale forcé → ≈4.0 m (domine l'hoplite à 2.8). Voir Gorgone (Mixamo pur, bbox de repos ≈0 → posY≈yOffset).
    // yOffset -0.10 (corr. juin 2026, de -0.14) : l'ancien -0.14 enfonçait légèrement le pas de marche (~6,5 cm sous le sol).
    //   -0.10 plante le pied de la foulée Walk pile au sol (sans faire flotter l'Idle). Vérifié au rendu moteur.
    url: 'assets/models/olympe/creatures/cyclope.glb', scale: 2.05, faceOffset: 0, yOffset: -0.10,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    // walkRate = CALIBRATION ANTI FOOT-SLIDING (défaut 1 ailleurs → aucune créature standard touchée).
    //   Multiplicateur de la cadence de marche (timeScale du clip Walk, appliqué APRÈS le clamp dans
    //   render3d.switchAction). Le Cyclope réutilise un cycle de marche Mixamo humanoïde mais est mis à
    //   ~4 m (scale 2.05 × RANK_SCALE) : à l'échelle de rendu, la pointe d'appui RECULE bien plus vite que
    //   la vitesse de déplacement (1.26 u/s = sim speed 12 × MAP.sx 0.105) → les pieds patinent. On
    //   RALENTIT la cadence (déplacement monde INCHANGÉ, toujours piloté par la sim) pour que la vitesse-
    //   monde de la pointe posée ≈ la vitesse de locomotion → pied planté. LES 3 RANGS RALENTISSENT (wr<1).
    //   MÉTHODE (objective, pas « à l'œil ») : harnais three.js headless reproduisant buildModelUnit +
    //   locomotion sim ; on mesure S = vitesse-monde reculée de la pointe (ToeBase) PENDANT l'appui à ts=1,
    //   puis ts* = vWorld/S (1.26/S). Recoupé par un optimiseur balayant ts pour MINIMISER l'excursion-monde
    //   réelle du pied posé. Mortel cyclope.glb (Walk 1.467 s, S≈2.47 u/s) : ts*≈0.51 → walkRate 0.75
    //   (base ts 0.667). [Résiduel ~5-8 cm = roulé talon-pointe du clip humain, non éliminable sans IK.]
    walkRate: 0.75,
    // CONTRAT DE SYNCHRO COMBAT — Berger (mortel) = MÊLÉE d'écrasement (cf. docs/10, combat-sync). impactSocket =
    //   'mixamorig:RightHand' (main qui écrase). impactFrac = apex du geste : la main de jet atteint l'extension max
    //   avant (peakFwdZ + maxStep) à frac 0,50 sur le clip Attack de cyclope.glb (2,700 s). clipDuration 2,700 s.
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
    ranks: {   // Mythique = Cyclope Artisan (gastérocheire bâtisseur), Légendaire = Cyclope Ouranien (forgeron de la foudre) — humanoïdes, rig/anims Mixamo (mêmes clips Idle/Walk/Attack que le Cyclope).
      // Cyclope Artisan : CORPS = mesh du Cyclope mortel (cyclope.glb) + ajouts « maçon » (tablier de cuir, sangles de carrier croisées,
      //   maillet de tailleur sanglé dans le dos, avant-bras bandés, peau teintée poussière gris-ocre, mono-œil conservé), skinnés aux bons os ;
      //   ANIMS = celles du Gigas (mêmes 33 os Mixamo, transfert direct via NLA Idle/Walk/Attack). Réexporté EN PLACE dans gigas.glb (l'url ne change pas).
      // Mixamo skinné mais accessoires donnant une rest-bbox NON nulle → scale FORCÉ calé au rendu moteur (poteaux-repère 1-5 m). À scale 1.89 → ≈4.4 m
      //   final (× RANK_SCALE myth ×1.32), un peu plus massif que le Cyclope mortel (4.0) ; reste sous le Cyclope Ouranien légendaire (≈5.0 m). Pieds au sol (minY≈0 → yOffset 0).
      mythique: { url: 'assets/models/olympe/creatures/gigas.glb', scale: 1.89, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Throw' },
        // walkRate marche = CALIBRATION ANTI FOOT-SLIDING (cf. mortel pour la méthode). RE-MESURÉ 2026-06-26
        //   (harnais headless Playwright + vrais GLB : vitesse horizontale MONDE du ToeBase PORTEUR balayée sur
        //   walkRate ; locomotion monde Vloco = MAP.sx × speed = 0.105 × 12 = 1.26 u/s, constante aux 3 rangs).
        //   Minimum de patinage NET à walkRate 0.40 (effTS ≈ 0.267 ; patinage résiduel ~0.15, comparable au
        //   mortel ~0.14). ⚠️ L'ancien 0.215 (« démarche lourde » ×0.5, 2026-06-25) était bien SOUS l'optimum →
        //   le corps dépassait le pied → GLISSEMENT AVANT marqué. Optimum restauré (la lourdeur ne valait pas le patinage).
        walkRate: 0.40,
        // Contrat de synchronisation combat (cf. docs/10, agent combat-sync).
        //   ⚠️ ATTAQUE DE BASE = MÊLÉE (réconciliation 2026-06-29) : l'Artisan ne lance plus de rocher au contact.
        //   CLIP ATTACK = POING DU BERGER CUIT (2026-06-29) : le clip 'Attack' de gigas.glb a été REMPLACÉ par le clip
        //   d'attaque-poing du Cyclope mortel (cyclope.glb) — transféré via NLA (mêmes 33 os Mixamo) et réexporté EN PLACE.
        //   Geste de coup de poing/écrasement cohérent sur les 3 rangs (l'ancien clip 'Attack' était un geste de lancer,
        //   reliquat du rôle de lanceur). Throw/Catapulter INCHANGÉ (la catapulte reste un geste de jet). Idle/Walk intacts.
        //   L'impact mêlée hérite du contrat de LIGNÉE (impactSocket 'mixamorig:RightHand', impactFrac 0.50 — cf. base
        //   oly_geant) appliqué au clip Attack-poing (RightHand apex du poing à ~50 % du clip).
        //   launchBone   : os de la main (RightHand) — CONSERVÉ : sert d'ORIGINE MONDE au rocher de « Catapulter »
        //                  (capacité activable, cf. catapultClip plus bas), plus à l'attaque de base.
        //   clipDuration : durée naturelle du clip Attack-poing transféré (2.700 s) — pour le rate-fit (timeScale = clipDuration/cycleEff).
        launchBone: 'mixamorig:RightHand', clipDuration: 2.700,
        // ===== CONTRAT « CATAPULTER » (capacité mythique du Cyclope Artisan) — clip 'Throw' (geste de jet à grande amplitude) =====
        //   MÊME geste/source que le rang légendaire (Cyclope Ouranien) : Cyclope_Ouranien_Throw_In.fbx (Mixamo, 33 os
        //   communs) → transféré via NLA sur gigas.glb (mythique) ET titan.glb (légendaire) ; RÉEXPORTÉ EN PLACE dans
        //   gigas.glb (l'url ne change pas). ⚠️ ROOT-MOTION HORIZONTAL RÉTABLI (2026-06-25) : les Hips loc.x/loc.z portent
        //   de nouveau la courbe Mixamo d'origine du Throw_In (identiques au FBX source, index par index ; bob vertical
        //   loc.y conservé). Le clip n'est PLUS in-place : le CORPS avance par l'animation. Vérifié au ré-import (three.js,
        //   transform de jeu) → Hips world span X = 7,63 u (gigas), Y/Z petits ; net AVANT = +7,63 u world le long de
        //   +X (sens de face). Idle/Walk/Attack RÉEXPORTÉS À L'IDENTIQUE (durées+spans byte-égaux au HEAD ; walkRate
        //   intact). L'intégration sim de cette avance (data.js / render3d.js) est du ressort de combat-sync.
        //   Mêmes valeurs que le rang légendaire (même clip transféré) :
        //   catapultClip          : nom EXACT du clip glTF (animé + root-motion — mouvement vérifié dans le binaire :
        //                           RightArm rotation 84 keys, |dot(q0,qmid)|=0,796 → ANIMÉ ; Hips X span ≠ 0 → root-motion).
        //   catapultDuration      : durée naturelle du clip Throw = 2,800 s (three.js clip.duration ; 84 keys @ 30 fps).
        //   catapultReleaseFrac   : fraction du clip (0–1) où le rocher QUITTE la main = pic de vitesse de RightHand,
        //                           bras tendu en avant et encore haut → setTime(0.58 × 2,800) = 1,624 s.
        //   catapultAdvanceMeters : avance AVANT nette du root sur le clip = 3,057 m BLENDER (repère LOCAL modèle :
        //                           forward = +Z local ; latéral −0,385 m ; vertical +0,061 m). À l'échelle de rendu :
        //                           ×2,495 (myth) ≈ 7,63 u world (forward → +X en jeu). [titan : ×2,754 ≈ 8,42 u.]
        //   launchBone RightHand (ci-dessus) sert déjà d'origine monde au rocher lancé.
        catapultClip: 'Throw', catapultDuration: 2.800, catapultReleaseFrac: 0.58, catapultAdvanceMeters: 3.057 },
      // Cyclope Ouranien (Brontès/Stéropès/Argès, fils d'Ouranos, forgerons de la foudre de Zeus — le rang le plus archaïque/puissant) :
      //   CORPS = mesh du Cyclope mortel (cyclope.glb) + ajouts « forgeron de la foudre » (tablier cuir+bronze à éclair gravé incandescent,
      //   brassards & jambières de bronze martelé, braises/étincelles émissives sur épaules+tablier, mono-ŒIL INCANDESCENT bleu-blanc d'orage),
      //   skinnés aux bons os ; ANIMS = celles du TITAN (mêmes 33 os Mixamo, transfert direct via NLA Idle/Walk/Attack — mouvement du Titan
      //   conservé). Réexporté EN PLACE dans titan.glb (l'url ne change pas ; le nom de fichier est conservé car les anims restent celles du Titan).
      // Mixamo skinné, scale FORCÉ calé au rendu moteur (poteaux-repère 1-5 m). À scale 1.62 → ≈5.0 m de haut final (× RANK_SCALE lég ×1.7) :
      //   le plus imposant des 3 Cyclopes (> Artisan ≈4.4 m). yOffset -0.12 plante les pieds de l'idle/walk au sol sans faire flotter (cf. Cyclope r1).
      legendaire:    { url: 'assets/models/olympe/creatures/titan.glb', scale: 1.62, yOffset: -0.12,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', throw: 'Throw' },
        // walkRate marche = CALIBRATION ANTI FOOT-SLIDING (cf. mortel pour la méthode). RE-MESURÉ 2026-06-26
        //   (harnais headless Playwright + vrais GLB : ToeBase PORTEUR ; Vloco monde = 0.105 × 12 = 1.26 u/s).
        //   Minimum de patinage NET à walkRate 0.48 (effTS ≈ 0.32 ; patinage résiduel ~0.21). ⚠️ L'ancien 0.357
        //   (« démarche lourde » ×0.7, 2026-06-25) était SOUS l'optimum → GLISSEMENT AVANT visible. Optimum restauré.
        walkRate: 0.48,
        // Contrat de synchro combat — ⚠️ ATTAQUE DE BASE = MÊLÉE (réconciliation 2026-06-29), comme l'Artisan.
        //   CLIP ATTACK = POING DU BERGER CUIT (2026-06-29) : clip 'Attack' de titan.glb REMPLACÉ par l'attaque-poing du
        //   Cyclope mortel (cyclope.glb), transférée via NLA (mêmes 33 os Mixamo) et réexportée EN PLACE. Geste de poing
        //   cohérent sur les 3 rangs (l'ancien 'Attack' était un geste de lancer). Throw/Catapulter INCHANGÉ ; Idle/Walk intacts.
        //   Impact mêlée hérité de la lignée (impactSocket 'mixamorig:RightHand', impactFrac 0.50) sur le clip Attack-poing
        //   (RightHand apex du poing à ~50 %, clip 2.700 s). launchBone CONSERVÉ pour
        //   l'origine monde du rocher de « Catapulter » (capacité activable).
        launchBone: 'mixamorig:RightHand', clipDuration: 2.700,
        // ===== CONTRAT « CATAPULTER » (capacité divine du Cyclope Ouranien) — clip 'Throw' (geste de jet à grande amplitude) =====
        //   Source : Cyclope_Ouranien_Throw_In.fbx (Mixamo, 33 os) → transféré via NLA sur titan.glb, RÉEXPORTÉ EN PLACE.
        //   ⚠️ ROOT-MOTION HORIZONTAL RÉTABLI (2026-06-25) : Hips loc.x/loc.z = courbe Mixamo d'origine (identiques au FBX
        //   source ; loc.y=bob vertical conservé). Le clip n'est PLUS in-place : le CORPS avance par l'animation. Vérifié
        //   au ré-import (three.js, transform de jeu) → Hips world span X = 8,42 u, net AVANT +8,42 u le long de +X.
        //   Idle/Walk/Attack RÉEXPORTÉS BYTE-À-L'IDENTIQUE (durées+spans == HEAD ; walkRate intact). L'intégration sim de
        //   cette avance (data.js / render3d.js) est du ressort de combat-sync.
        //   catapultClip          : nom EXACT du clip glTF (animé + root-motion — mouvement vérifié dans le binaire).
        //   catapultDuration      : durée naturelle du clip Throw = 2,800 s (three.js clip.duration ; 84 keys @ 30 fps).
        //   catapultReleaseFrac   : fraction du clip (0–1) où le rocher QUITTE la main = pic de vitesse de RightHand
        //                           (8,5 m/s, frame 49) bras tendu en avant et encore haut → setTime(0.58 × 2,800)=1,633 s.
        //                           ⚠️ release APRÈS l'essentiel de l'avance (≈72 % de l'avance déjà parcourue au lâcher).
        //   catapultAdvanceMeters : avance AVANT nette du root sur le clip = 3,057 m BLENDER (repère LOCAL modèle : forward
        //                           = +Z local ; latéral −0,385 m ; vertical +0,061 m). Profil FRONT-LOADÉ : ~1,77 m pendant
        //                           l'armé (f1–40), ~0,46 m sur le lancer, ~0,83 m en follow-through. À l'échelle de rendu :
        //                           ×2,754 (scale 1,62 × RANK_SCALE.legendaire 1,7) ≈ 8,42 unités-monde (forward → +X en jeu).
        catapultClip: 'Throw', catapultDuration: 2.800, catapultReleaseFrac: 0.58, catapultAdvanceMeters: 3.057 },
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
  khe_montou: {   // Soldat de Montou (tank) → fantassin égyptien à lance + bouclier (Conscrit → Medjaÿ → Montou, dieu-faucon de la guerre).
    // Modèle maison Blender greffé sur le rig Mixamo ÉPROUVÉ de l'Hoplite (armature 33 os + Idle/Walk/Attack, incl. l'estoc corrigé) :
    // corps égyptien neuf en T-pose (torse nu, schenti de lin blanc, large collier-ousekh d'or, coiffe-khat à bandeau lapis + disque
    // solaire de Montou), peau auto-weights heat-map + nettoyage région tête (z>1.55 → 100 % sur mixamorig:Head pour éviter les îlots qui
    // s'envolent) ; lance restylée (hampe bois + fer de bronze, bone-parent main droite) + bouclier égyptien à sommet arrondi avec glyphe
    // faucon (bone-parent avant-bras gauche, mesh re-baké dans le repère local de l'ancien aspis pour rester collé). rest-bbox FIABLE.
    // height 2.8 comme l'Hoplite (même rig, la lance dressée rallonge la bbox → height un peu plus grand ; corps ≈2.3 m + lance) ;
    // mesh face −Y → +Z en glTF, faceOffset 0 (lance projetée vers +X à l'estoc, vérifié vue de dessus). minY≈0.02 → yOffset 0 (pieds au sol).
    // Estoc validé au rendu moteur three.js : bras hors du torse, pieds plantés, genoux fléchis, bouclier en garde, lance vers l'avant.
    url: 'assets/models/khemet/creatures/soldat_montou.glb', height: 2.8, faceOffset: 0, yOffset: 0,
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // Conscrit (Mortel) → Medjaÿ (Mythique) → Montou (Légendaire/Légendaire, dieu-faucon de la guerre)
      // Mêmes rig Mixamo + estoc que le Conscrit. Medjaÿ = élite (cuirasse écailles, casque bleu, khôpesh + bouclier, arc au dos).
      mythique: { url: 'assets/models/khemet/creatures/medjay.glb', height: 2.95, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Montou = dieu-faucon de la guerre (tête de faucon, disque solaire + 2 plumes, khôpesh divin).
      legendaire: { url: 'assets/models/khemet/creatures/montou.glb', height: 3.4, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_serpopard: {   // Mortel = vrai Léopard du Nil (grand félin tacheté, cou de longueur normale), rig quadrupède félin maison.
    // Idle = respiration féline + queue qui balance/fouette + tête vivante ; Walk = prowl félin souple (dos qui ondule, queue) ; Attack = bond/coup de griffe + morsure.
    // (L'ancien serpopard.glb — félin au cou serpentin — n'est plus référencé en base ; il reste le mythique, voir ranks.)
    url: 'assets/models/khemet/creatures/leopard.glb', height: 1.15, faceOffset: 0, yOffset: 0,   // grand félin ~1.7-1.9 m de long ; reste sous le Lion à queue de serpent mythique pour la gradation
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // Léopard du Nil (Mortel) → Lion à queue de serpent (Mythique) → Serpopard (Légendaire/Légendaire, félin au long cou serpentin)
      // Mythique = Lion à queue de serpent : chimère lion noble (corps musclé, crinière dorée, tête/crocs de lion, 4 pattes) dont la QUEUE
      // est un SERPENT écailleux vert se terminant par une tête de cobra (capuchon, crochets, langue fourchue). Modèle maison Blender + rig
      // quadrupède félin maison (colonne/4 pattes/cou-tête) + chaîne d'os « snake01..07 + snakeHead » posée sur la VRAIE centerline du tube
      // de la queue (max dist 0.0000) → ondulation/frappe propres ; skinning géométrique par segment (queue-serpent skinnée comme les
      // cheveux-serpents de Méduse, pas de bave). Idle = lion qui respire + queue-serpent qui siffle/ondule ; Walk = prowl félin + queue qui
      // fouette avec la foulée ; Attack = DOUBLE menace (le lion bondit/mord ET la queue-serpent se cabre puis frappe vers l'avant par-dessus
      // le dos). Clips QUATERNION force-samplés → NLA. rest-bbox FIABLE (rig maison) → height (le jeu multiplie par RANK_SCALE myth ×1.32).
      // height 1.6 × 1.32 ≈ 2.1 m de haut, empreinte ~4.4 m de long : nettement au-dessus du Léopard mortel (~1.15), sous le Serpopard légendaire.
      mythique: { url: 'assets/models/khemet/creatures/lion_serpent.glb', height: 1.6, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Serpopard : félin au LONG cou serpentin de l'art prédynastique (regalia égyptienne : ousekh, coiffe-crête). Réaffecté du slot
      // Mythique au Légendaire → recalibré : passe de height 2.4 ×1.32 (≈3.2) à height 2.15 ×1.7 (≈3.66) pour rester l'APEX (le plus grand) sans
      // être démesuré, au-dessus du Lion à queue de serpent (~2.1). rest-bbox fiable → height. (L'ancien Mafdet sort de la lignée — non branché.)
      legendaire: { url: 'assets/models/khemet/creatures/serpopard_myth.glb', height: 2.15, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_chacal: {   // Chacal/Anubis (fast) → quadrupède canin du désert, rig quadrupède maison ; déplacement = trot diagonal, attaque = morsure en fente
    url: 'assets/models/khemet/creatures/chacal.glb', height: 1.6, faceOffset: 0, yOffset: 0,   // ≈1.6 m de long (comme le Molosse/Loup)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },   // walk = trot brisk (créature rapide)
    ranks: {   // Chacal du désert (Mortel) → Gardien d'Anubis (Mythique) → Anubis (Légendaire/Légendaire, dieu-chacal anthropomorphe)
      // Mythique = chacal sacré funéraire noir + parures d'or (quadrupède, rig maison) ; rest-bbox fiable → height.
      mythique: { url: 'assets/models/khemet/creatures/gardien_anubis.glb', height: 1.55, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Anubis : dieu humanoïde à tête de chacal noir (nemes, ousekh, schenti, was-sceptre) ; rig biped maison → height.
      legendaire: { url: 'assets/models/khemet/creatures/anubis.glb', height: 2.3, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_scorpion: {   // Scorpion (aoe poison) → scorpion de désert (chitine sombre, dard ambré) ; rig MANUEL maison :
    // armature bpy (corps + chaîne de queue 7 segments + dard, bras/pinces L/R, 8 pattes fémur/tibia) +
    // skinning GÉOMÉTRIQUE par chaîne (distance au segment d'os, gating anatomique → pas de bave sur la queue fine).
    // Idle = pattes/pinces qui frémissent, queue qui oscille, dard relevé menaçant ; Walk = scuttle (alternance
    // tétrapode des 8 pattes) + queue qui se balance ; Attack = Piqûre venimeuse (la queue se cabre puis claque
    // vers l'avant par-dessus la tête, dard plongeant ; les pinces s'ouvrent puis se referment). rest-bbox fiable.
    url: 'assets/models/khemet/creatures/scorpion.glb', scale: 1.15, faceOffset: 0, yOffset: 0,   // ~1.7 m de long (créature AoE au sol), corps posé pieds à z=0
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // Scorpion noir (Mortel) → Scorpion géant de Serket (Mythique) → Serket (Légendaire/Légendaire, déesse-scorpion anthropomorphe)
      // Mythique = scorpion géant orné d'or (mesh/rig/anims du mortel + ornements pesés rigides) ; rest-bbox fiable → scale.
      mythique: { url: 'assets/models/khemet/creatures/scorpion_myth.glb', scale: 1.05, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Serket : corps humanoïde (rig Mixamo) + scorpion sur la coiffe + sceptre-ankh ; scale explicite.
      legendaire: { url: 'assets/models/khemet/creatures/serket.glb', scale: 1.13, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_serpent: {   // Serpent (ranged) → cobra cracheur dressé à capuchon, rig MANUEL maison (chaîne épine 11 segments suivant la courbe tail→hood + tête)
    // posé : coil au sol (+Y) qui s'élève en buste dressé, capuchon déployé vers +X (vérifié). Idle = dressé, oscillation hypnotique du buste/tête ;
    // Walk = reptation par onde latérale voyageuse ; Attack = recul/coil → frappe rapide vers l'avant (tête menée, gueule en avant).
    url: 'assets/models/khemet/creatures/cobra.glb', scale: 1.55, faceOffset: 0, yOffset: 0,   // ~1.7 m de haut dressé, empreinte ~3 m (corps d'origine restauré → scale d'origine ; SEULE la coiffe a été arrondie en éventail, galbe type Uræus)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // évolution de la lignée Serpent : Cobra cracheur (Mortel) → Uræus (Mythique) → Apophis (Légendaire/Légendaire).
      // Modèles maison Blender (bpy procédural) + rig MANUEL maison « chaîne d'épine » (root + spineNN + head) posée sur la VRAIE centerline
      // du tube, ROLL aligné (local X = +X latéral) → bend local Z = ondulation latérale propre, local X = frappe avant ; skinning géométrique
      // par segment d'os (pas de bave). Clips keyframés exportés en NLA. rest-bbox FIABLE → scale explicite (le jeu multiplie par RANK_SCALE :
      // myth ×1.32, lég ×1.7). Gradation de taille vérifiée au rendu moteur : Cobra H≈1.5 < Uræus H≈2.75 < Apophis H≈3.7.
      // Uræus (Mythique) : cobra ROYAL dressé — capuchon largement déployé, disque solaire couronnant la tête, bande d'or + collier de lapis,
      //   marque de capuchon en lapis. Idle = oscillation hypnotique du buste/tête (dressé, régal) ; Walk = reptation par onde latérale (le buste
      //   reste dressé, le capuchon ondule) ; Attack = recul puis frappe/crachat de venin (tête + capuchon projetés vers l'avant -Y → +X en jeu).
      mythique: { url: 'assets/models/khemet/creatures/uraeus.glb', scale: 0.70, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Apophis (Légendaire) : serpent GÉANT du chaos — corps long et épais en plusieurs ondulations au sol, écailles sombres + marques de braise,
      //   tête redoutable (gueule, crochets, yeux ardents, cornes du chaos). Le plus imposant. Idle = ondulation/respiration du corps lové + tête
      //   menaçante ; Walk = reptation serpentine (onde latérale voyageuse sur tout le long corps) ; Attack = morsure puissante (l'avant du corps
      //   se cabre puis plonge tête en avant — frappe/envenimation). faceOffset 0 (museau vers +X, vérifié).
      legendaire: { url: 'assets/models/khemet/creatures/apophis.glb', scale: 0.85, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_sobek: {   // Sobek (heavy/siège) → crocodile du Nil massif, modèle maison (Blender) + rig MANUEL maison
    // (épine spine1/2→neck→head→snout + MÂCHOIRE mobile + 4 pattes cuisse/tibia sprawled + chaîne de QUEUE 6 segments).
    // Skinning GÉOMÉTRIQUE par chaîne (distance au segment d'os + gating par région → pas de bave queue↔corps↔pattes ; mâchoire = îlot dédié).
    // Long museau denté, dos cuirassé (rangées d'ostéodermes/scutes), queue épaisse qui s'effile. ≈3,0 m de LONG, ~0,5 m de haut, posé ventre/pattes à z=0.
    // Idle = respiration + légère oscillation de queue + gueule entrouverte ; Walk = démarche basse de croco (pattes écartées en gait diagonal, ondulation latérale de la queue) ;
    // Attack = morsure/charge : recul/armé (gueule s'ouvre) → LUNGE avant + gape max → SNAP (claquement de la gueule + tête plongeante + coup de queue). rest-bbox fiable → scale explicite calé au rendu.
    url: 'assets/models/khemet/creatures/sobek.glb', scale: 0.82, faceOffset: 0, yOffset: 0,   // museau vers +X (vérifié vue de dessus), ventre au sol
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // Crocodile du Nil (Mortel) → Crocodile sacré de Sobek (Mythique) → Sobek (Légendaire/Légendaire, dieu-crocodile anthropomorphe)
      // Mythique = crocodile sacré cuirassé/doré, plus imposant ; rest-bbox fiable → scale.
      mythique: { url: 'assets/models/khemet/creatures/crocodile_sacre.glb', scale: 0.80, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Sobek : corps humanoïde à tête de crocodile, couronne atef + was-sceptre ; rig biped maison, rest-bbox fiable → height.
      legendaire: { url: 'assets/models/khemet/creatures/sobek_dieu.glb', height: 2.3, faceOffset: 0, yOffset: 0,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
    },
  },
  khe_aigle: {   // Aigle solaire de Rê (flyer) → modèle maison Blender (rapace doré, bec crochu, serres, queue en éventail + disque solaire de Rê couronnant la tête), rig ailé MANUEL maison (corps/cou/tête-bec + 2 ailes 3 segments + 2 pattes/serres + queue)
    // FLYER : posé EN L'AIR (yOffset surélevé). Walk = battement d'ailes complet (locomotion aérienne, glisse vers l'avant) ; Idle = vol stationnaire (flutter lent + balancement cou/queue + bob du root) ;
    // Attack = Éclair solaire (PIQUÉ : ailes ramenées en flèche vers l'arrière, corps qui pique vers l'avant-bas, tête/bec qui plonge, serres projetées en avant — frappe perçante à distance).
    // Skinning géométrique (distance-à-la-chaîne-d'os) sur les ailes/queue (pas de bave inter-aile) ; régions anatomiques pour corps/tête/pattes. Vérifié à l'œil sur les 3 clips (ailes qui battent proprement, pas de palmure).
    url: 'assets/models/khemet/creatures/aigle.glb', height: 1.7, faceOffset: 0, yOffset: 1.3,   // ≈1.7 m de haut, envergure large (rapace imposant) ; hauteur de vol 1.3 (flotte, vérifié vue de côté)
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' },
    ranks: {   // Faucon du désert (Mortel) → Aigle solaire de Rê (Mythique) → Horus (Légendaire/Légendaire, dieu-faucon anthropomorphe)
      // Mythique = aigle solaire doré rayonnant, FLYER (vole → yOffset 1.3) ; rig ailé maison → height.
      mythique: { url: 'assets/models/khemet/creatures/aigle_solaire.glb', height: 2.0, faceOffset: 0, yOffset: 1.3,
        clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack' } },
      // Légendaire = Horus : dieu humanoïde à tête de faucon (pschent + disque solaire, ousekh, sceptre-ouas), posé AU SOL (yOffset 0).
      legendaire: { url: 'assets/models/khemet/creatures/horus.glb', height: 2.6, faceOffset: 0, yOffset: 0,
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
  oly_tour:     { url: 'assets/models/olympe/buildings/colonne_bronze.glb', height: 4.0 },   // Colonne de bronze (Talos)
  // Asgard
  asg_berserker:{ url: 'assets/models/asgard/buildings/hall_hydromel.glb',     height: 2.8 },   // Hall d'hydromel
  asg_loup:     { url: 'assets/models/asgard/buildings/taniere_ulfhednar.glb', height: 3.0 },   // Tanière des Úlfheðnar
  asg_geant:    { url: 'assets/models/asgard/buildings/glacier_niflheim.glb',  height: 3.0 },   // Glacier de Niflheim
  asg_valkyrie: { url: 'assets/models/asgard/buildings/bosquet_corbeaux.glb',  height: 3.4 },   // Bosquet des corbeaux
  asg_draugr:   { url: 'assets/models/asgard/buildings/tertre_funeraire.glb',  height: 2.6 },   // Tertre funéraire
  asg_serpent:  { url: 'assets/models/asgard/buildings/fjord_midgard.glb',     height: 2.8 },   // Fjord de Midgard
  asg_tour:     { url: 'assets/models/asgard/buildings/veille_heimdall.glb',   height: 4.0 },   // Veille de Heimdall
  // Khemet — kit de faction (assets/models/sources/khemet/buildings/, cf. LISEZMOI_kit_khemet.txt) : grès doré, enduit blanc, polychromie lapis/turquoise/rouge/or.
  khe_montou:   { url: 'assets/models/khemet/buildings/caserne_montou.glb',     height: 3.0 },   // Caserne de Montou (porte à pylônes + oriflammes, cour d'exercice, statue de Montou à tête de faucon)
  khe_chacal:   { url: 'assets/models/khemet/buildings/sanctuaire_anubis.glb', height: 2.8 },   // Sanctuaire d'Anubis (chapelle, chacal couché sur coffre doré, gardiens à tête de chacal)
  khe_serpopard:{ url: 'assets/models/khemet/buildings/antre_serpopard.glb',   height: 2.8 },   // Antre du Serpopard (grotte de grès + portail sculpté, 2 serpopards aux cous enlacés)
  khe_scorpion: { url: 'assets/models/khemet/buildings/nid_serket.glb',        height: 3.0 },   // Nid de Serket (naos couronné d'un scorpion géant, terriers, statue de Serket)
  khe_serpent:  { url: 'assets/models/khemet/buildings/marais_nil.glb',        height: 3.0 },   // Marais du Nil (bassin à lotus, papyrus, uræus doré, kiosque papyriforme)
  khe_sobek:    { url: 'assets/models/khemet/buildings/bassin_sobek.glb',      height: 2.6 },   // Bassin de Sobek (bassin sacré, crocodiles, portique et statue de Sobek)
  khe_aigle:    { url: 'assets/models/khemet/buildings/pic_re.glb',            height: 3.6 },   // Pic de Rê (pic rocheux, faucon de Rê-Horakhty devant le disque solaire)
  // Sphinx (tour) — bastion + sphinx couché qui REGARDE +X (l'ennemi) ; la sim n'évolue pas encore les tours. Stades futurs :
  //   Hiéracosphinx : sphinx_hieracosphinx.glb (height 3.9) · Androsphinx : sphinx_androsphinx.glb (height 4.0)
  khe_tour:     { url: 'assets/models/khemet/buildings/sphinx_criosphinx.glb',  height: 3.4 },   // Sphinx — Criosphinx (tête de bélier)
  // Svarga
  sva_naga:     { url: 'assets/models/svarga/buildings/patala.glb',            height: 2.7 },   // Patala (Naga)
  sva_garuda:   { url: 'assets/models/svarga/buildings/aire_garuda.glb',       height: 3.4 },   // Aire de Garuda
  sva_rakshasa: { url: 'assets/models/svarga/buildings/lanka.glb',             height: 3.2 },   // Lanka
  sva_vanara:   { url: 'assets/models/svarga/buildings/foret_kishkindha.glb',  height: 3.6 },   // Forêt de Kishkindha
  sva_elephant: { url: 'assets/models/svarga/buildings/etable_airavata.glb',   height: 3.4 },   // Étable d'Airavata
  sva_gandharva:{ url: 'assets/models/svarga/buildings/cour_gandharvas.glb',   height: 3.2 },   // Cour des Gandharvas
  sva_tour:     { url: 'assets/models/svarga/buildings/vajra_stupa.glb',       height: 4.2 },   // Vajra-stupa
};
const SANCTUARY_MODELS = {
  olympe: { url: 'assets/models/olympe/buildings/parthenon.glb', height: 5.58 },              // Parthénon
  asgard: { url: 'assets/models/asgard/buildings/valhalla.glb',  height: 5.0 },              // Valhalla
  // apex = pyramidion mesuré : bbox Y∈[0,5.4], sommet (0,5.4,0), scale 1 → h=5.4, dx=dy=0 (refonte 2026-12).
  // Sert d'ancre à l'origine du rayon solaire de Protection de Rê (js3d/main3d.js).
  khemet: { url: 'assets/models/khemet/buildings/grande_pyramide.glb', height: 5.4, apex: { dx: 0, dy: 0, h: 5.4 } },  // Grande Pyramide
  svarga: { url: 'assets/models/svarga/buildings/mont_meru.glb', height: 5.4 },             // Mont Meru
};
