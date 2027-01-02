# Modèles 3D — attributions & organisation

## Arborescence

```
assets/models/
  <faction>/                 # olympe, asgard, khemet, svarga (au fil des modélisations)
    creatures/   *.glb        # modèles d'unités finaux (riggés/animés) chargés par le jeu
    buildings/   *.glb        # modèles de bâtiments finaux chargés par le jeu
    decor/       decor.glb    # plantes, pierres, pont, monuments et horizon du pays, un fichier par panthéon
    powers/      *.glb        # objets des pouvoirs divins (Olympe, Khemet, Asgard, Svarga), un fichier par panthéon
  placeholders/  *.glb        # modèles tiers temporaires pour les unités pas encore modélisées
  sources/<faction>/<id>/     # fichiers de travail (mesh T-pose, FBX, clips Mixamo) — NON chargés
  NOTICE.md
```

Le jeu (`js3d/render3d.js`) ne charge que `*/creatures/*.glb`, `*/buildings/*.glb`, `*/powers/*.glb`, `*/decor/*.glb` et
`placeholders/*.glb`. Le dossier `sources/` est de la traçabilité (re-rig, ré-export), pas un asset.

---

## Maison (création Myths Fight)

### Terrain du rendu 3D (2026-12-26)

- Sol, route, parvis, rivière et relief : calculés par le jeu (`js3d/land-shader.js`, `js3d/land3d.js`), aucun fichier.
- Murs, statues, plantes et pierres des bâtiments (pièce `decor` de `*/buildings/*.glb`) : sculptures originales Myths Fight, faites par script (`sources/decor/mason.py`, `figures.py`, `nature.py`). Aucune texture, aucun modèle tiers ni généré.
- Plantes, pierres, objets du bord des routes, ponts, monuments, montagnes et nuages (`<faction>/decor/decor.glb`) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/`). Couleurs portées par le maillage, aucune texture, aucun modèle tiers ni généré.
- Temple d'Héliopolis (`khemet/decor/temple.glb` : cour, chapelle, bassin, autel, plantes, offrandes) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/temple.py`), sans texture ni modèle tiers ou généré.
- Sanctuaire de Delphes (`olympe/decor/delphes.glb` : temples, trésor, salle peinte, métier à tisser, trépieds, montagnes) et armes du défi de Zeus (`olympe/decor/egide.glb` : bouclier, Égide, autel), morceaux de l'Égide (`olympe/decor/morceaux.glb`), frange à tresser et bœufs (`olympe/decor/tresse.glb`), tambour d'Amalthée (`olympe/decor/tambour.glb`), antre de Méduse (`olympe/decor/antre.glb`), fausse ronde (`olympe/decor/ronde.glb` : jarres, sandale, fromage), scène finale du défi de Zeus (`olympe/decor/archimede.glb` : Archimède, sa baignoire volante, l'éclair), défi d'Éris (`olympe/decor/discorde.glb` : pomme d'or, drapeau) : créations originales Myths Fight, sculptées par script dans Blender 4.5 (`sources/decor/delphes.py`, `ronde.py`, `aegis.py`, `frange.py`, `tambour.py`, `den.py`, `discorde.py`, `archimede.py`), sans texture ni modèle tiers ou généré.
- Doc et sa voiture à voyager dans le temps (`olympe/decor/doc.glb`, version gratuite seulement) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/doc.py`), sans téléchargement ni service payant. Clin d'œil parodique : ni marque, ni logo, ni visage d'acteur. À retirer de la version payante.
- Sable, marches et balle du porteur d'eau (`khemet/decor/porteur.glb`) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/porteur.py`), sans texture ni modèle tiers.
- Uppsala (`asgard/decor/uppsala.glb` : halle, forge, marais, piste, forêt, arbre, source et accessoires) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/uppsala.py`) ; sols peints par le même script, sans texture ni modèle tiers ou généré.
- Leçons contre Odin (`asgard/decor/hote.glb` : pierre nue, ciseau, pinceau, plateau de hnefatafl, roi, garde, assaillant) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/hote.py`), sans élément tiers ou généré
- Völva d'Uppsala (`asgard/decor/volva.glb`) : création originale Myths Fight, sculptée et animée par script (`sources/decor/volva.py` et modules `volva_*.py`), sans élément tiers ou généré ; costume d'après la saga d'Erik le Rouge, visage d'après `assets/ui/menus/volva.jpg`.
- Cheval fjord d'Uppsala (`asgard/decor/cheval_fjord.glb`) : création originale Myths Fight, modèle, texture, armature et animations entièrement par script (`sources/decor/cheval_fjord.py` et modules `cheval_*.py`), sans élément tiers ou généré.
- Stèle et crosse d'Osiris (`khemet/decor/osiris.glb`) : création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/decor/osiris.py`), sans texture ni modèle tiers.

### Objets des pouvoirs divins des quatre panthéons (2026-12-25)

- Création originale Myths Fight, sculptée par script dans Blender 4.5 (`sources/pouvoirs/`). Couleurs portées par le maillage, aucune texture, aucun modèle tiers ni généré.

### Minotaure d’Olympe (prototype de la galerie)

- `olympe/creatures/minotaure.glb` est une création originale réalisée dans Blender 4.5. Le maillage, l’armature de 26 os et les actions `Idle`, `Walk`, `Attack` et `Death` sont faits pour Myths Fight, sans modèle ni animation de bibliothèque.
- `sources/olympe/minotaure/` contient le fichier Blender et la vidéo de présentation. Le GLB embarque les couleurs du maillage et ses trois matériaux.

### Svarga, rangs 1 à 7 — corps générés par IA (2026-12-24)

- Les corps et textures de `svarga/creatures/` `devot_cobra`, `devot_cobra_r2`, `naga_fal`, `takshaka`, `vasuki`, `milan`, `milan_r2`, `suparna_fal`, `jatayu`, `garuda_fal`, `guerrier_lanka`, `guerrier_lanka_r2`, `rakshasa_fal`, `kumbhakarna`, `ravana`, `guerrier_singe`, `guerrier_singe_r2`, `vanara_fal`, `vali`, `hanuman`, `elephant_craie`, `elephant_craie_r2`, `gaja`, `saumanasa`, `airavata`, `joueur_vina`, `joueur_vina_r2`, `gandharva_fal`, `chitraratha` et `vishvavasu` viennent de fal.ai : maillage et texture par **Hyper3D Low Poly**, d'après nos images de concept validées (`sources/svarga/<id>/fal/`). Mêmes conditions que les corps d'Asgard et de Khemet.
- Armatures, poids, animations, armes, bijoux, instruments, bras de Ravana et retouches de texture : faits pour le projet (scripts dans `sources/svarga/`). Aucun clip Mixamo.
- Les anciens modèles `naga`, `suparna`, `rakshasa`, `vanara`, `elephant` et `kinnara` ne sont plus affichés en jeu ; ils restent en réserve.

### Kunlun, Singes au bâton — corps générés par IA (2026-12-31)

- Les corps et textures de `kunlun/creatures/` `danseur`, `yuan`, `wuzhiqi` et `wukong` viennent de fal.ai : maillage et texture par **Hyper3D Low Poly**, d'après nos images de concept (`sources/kunlun/<id>/fal/`). Mêmes conditions que les corps d'Asgard et de Khemet.
- Armatures, poids, animations, armes, tissus, cheveux et retouches de texture : faits pour le projet (`sources/biped/`). Aucun clip Mixamo.

### Asgard, rangs 1 à 7 — corps générés par IA (2026-12-24)

- Les corps et textures de `asgard/creatures/` `raider_ours`, `raider_ours_r2`, `berserker_ours`, `bjarki`, `einheri`, `loup_museau`, `loup_museau_r2`, `vargr`, `skoll`, `hati`, `fenrir`, `colosse`, `colosse_r2`, `jotunn`, `hymir`, `ymir`, `vierge_bouclier`, `vierge_bouclier_r2`, `valkyrie`, `brynhild`, `skuld`, `enterre_vif`, `enterre_vif_r2`, `draugr_fal`, `haugbui`, `glamr`, `champion_hel`, `vipere_or`, `vipere_or_r2`, `lindorm`, `fafnir` et `jormungandr` viennent de fal.ai : maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`), d'après les images de concept `sources/asgard/<id>/fal/concept.png`. Vérifier les conditions des fournisseurs avant toute redistribution.
- Armatures, poids, animations, armes, boucliers, bijoux, gueules et retouches de texture : faits pour le projet (scripts dans `sources/asgard/`). Aucun clip Mixamo.
- Les six modèles ci-dessous (Troll, Raider, Loup, Corbeau, Draugr, Serpent) ne sont plus affichés en jeu ; ils restent en réserve.

### Troll d’Asgard (`asg_geant`, rang Mortel, refait en 2026-12)

- `asgard/creatures/troll.glb` remplace l’ancien troll. C’est une création originale réalisée dans Blender 4.5 : maillage, armature de 34 os, gourdin et actions `Idle`, `Walk`, `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Les poses, l’IK et les ressorts d’inertie sont scriptés en bpy, puis bakés à 30 i/s.
- `sources/asgard/troll/` contient le fichier Blender `troll.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `troll_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses trois matériaux.

### Raider d’Asgard (`asg_berserker`, rang Mortel, refait en 2026-12)

- `asgard/creatures/berserker.glb` remplace l’ancien Raider. C’est une création originale réalisée dans Blender 4.5 : maillage, armature de 32 os, hache barbue, bouclier rond peint et actions `Idle`, `Walk`, `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Les poses, l’IK et les ressorts d’inertie sont scriptés en bpy (moteur repris du Troll), puis bakés à 30 i/s.
- `sources/asgard/berserker/` contient le fichier Blender `raider.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `sources/asgard/raider/raider_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses quatre matériaux.

### Loup d’Asgard (`asg_loup`, rang Mortel, refait en 2026-12)

- `asgard/creatures/loup.glb` remplace l’ancien Loup. C’est une création originale réalisée dans Blender 4.5 : maillage à touffes de fourrure, armature quadrupède de 32 os et actions `Idle`, `Walk` (galop), `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Les poses, l’IK des quatre pattes et les ressorts d’inertie sont scriptés en bpy (méthode du Troll), puis bakés à 30 i/s.
- `sources/asgard/loup/` contient le fichier Blender `loup.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `loup_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses trois matériaux.

### Corbeau d’Asgard (`asg_valkyrie`, rang Mortel, refait en 2026-12)

- `asgard/creatures/corbeau.glb` remplace l’ancien Corbeau. C’est une création originale réalisée dans Blender 4.5 : maillage d’oiseau à rémiges digitées et queue en coin, armature de 22 os et actions `Idle` (vol stationnaire), `Walk` (vol de croisière), `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Les poses et le retard en cascade des ailes, de la queue et du cou sont scriptés en bpy, puis bakés à 30 i/s.
- `sources/asgard/valkyrie/` contient le fichier Blender `corbeau.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `sources/asgard/corbeau/corbeau_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses trois matériaux.

### Draugr d’Asgard (`asg_draugr`, rang Mortel, refait en 2026-12)

- `asgard/creatures/draugr.glb` remplace l’ancien Draugr. C’est une création originale réalisée dans Blender 4.5 : maillage de mort-vivant décharné, armature de 31 os, épée longue ébréchée, bouclier fendu et actions `Idle`, `Walk`, `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Les poses, l’IK et les ressorts d’inertie sont scriptés en bpy (moteur repris du Raider), puis bakés à 30 i/s.
- `sources/asgard/draugr/` contient le fichier Blender `draugr.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `draugr_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses cinq matériaux, dont `Draugr glow`, émissif, pour les yeux.

### Serpent d’Asgard (`asg_serpent`, rang Mortel, refait en 2026-12)

- `asgard/creatures/serpent.glb` remplace l’ancien Serpent. C’est une création originale réalisée dans Blender 4.5 : maillage de serpent de Midgard (rubans entrelacés, crête dorsale dorée, cornes rejetées), armature de 20 os et actions `Idle`, `Walk` (reptation latérale), `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Le corps est posé par une courbe d’abscisse conservée et les clés sont scriptées en bpy, puis bakées à 30 i/s.
- `sources/asgard/serpent/` contient le fichier Blender `serpent.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `serpent_body.{fbx,glb}` sont retirés. Le GLB embarque les couleurs du maillage et ses trois matériaux.

### Soldat de Khemet (`khe_bia`, ex-`khe_montou`, rang 1 « Conscrit », refait en 2026-12)

- **Volontaire (2026-12-27).** `khemet/creatures/volontaire.glb` reprend le corps généré du Conscrit (même origine et mêmes conditions que `soldat_montou.glb`, ci-dessous), avec ses mains d'origine ; armature et animations faites main (`sources/khemet/volontaire/`).
- **Disciple et conteur (2026-12-27).** `svarga/creatures/disciple.glb` et `conteur.glb` reprennent le corps du volontaire (même origine, mêmes conditions) ; cheveux, turban, barbe et étoffes sculptés pour le jeu (`sources/svarga/disciple/`).
- **Forêt de Naimisha (2026-12-27).** `svarga/decor/naimisha.glb` : sculptée pour le jeu, script `sources/decor/naimisha.py`. Portraits de Narada et du conteur (`assets/ui/menus/`) : images générées avec fal.ai.
- **Les quinze épreuves de Naimisha (2027-01-01).** `svarga/decor/betes.glb` (veau, buffle, lion, éléphant, poisson à corne, avec leurs os) et `svarga/decor/epreuves.glb` (colline, armes, lampes, navire, palais, pièces de jeu) : sculptés pour le jeu, scripts `sources/decor/betes.py` et `epreuves.py`.
- **Légion du Bia, rangs 2 à 7 — corps générés par IA (2026-12-21).** Les corps de `khemet/creatures/bia_r2.glb` … `bia_r7.glb` viennent de fal.ai : images de concept par **FLUX 3.1** (Black Forest Labs), maillages, textures et rig automatique par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`). Concepts, requêtes et corps bruts : `sources/khemet/bia/fal/`. L’armature de 31 os, les quatre animations, la lance, le bouclier et la lance-sceptre du rang 7 sont faits main (`sources/khemet/bia/bia_fal_graft.py`, `bia_r2.blend` … `bia_r7.blend`). Les textures des boucliers des sept rangs sont peintes par script, sans générateur d’images (`sources/khemet/bia/bia_shield.py`). Design original : aucun nom ni élément repris d’une œuvre de fiction existante. Conditions d’utilisation des sorties fal.ai : à vérifier, comme pour le Conscrit.

- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/soldat_montou.glb` vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`). Le catalogue fal.ai classe ces deux modèles en licence « commercial » ; les conditions d’utilisation de fal.ai et des deux éditeurs restent à relire avant une diffusion commerciale. L’armature, les animations, la lance et le bouclier restent la création maison décrite ci-dessous. Sources : `sources/khemet/montou/soldat_fal.blend`, `soldat_fal_graft.py`, `fal/` (concept, GLB brut, requêtes).
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/chacal.glb` (Chacal du désert, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage, texture et rig automatique par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, gabarit `quadruped`). Le catalogue fal.ai classe ces deux modèles en licence « commercial » ; les conditions d’utilisation de fal.ai et des deux éditeurs restent à relire avant une diffusion commerciale. Le rig livré ne sert qu’à la greffe (pose, articulations, poids) et n’est pas dans le GLB du jeu. L’armature de 32 os, les quatre animations, la découpe de la mâchoire et l’intérieur de la gueule sont une création maison (moteur du Loup d’Asgard). Sources : `sources/khemet/chacal/chacal.blend`, `chacal_fal_graft.py`, `fal/` (concept, GLB brut, requêtes).
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/leopard.glb` (Léopard du Nil, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage, texture et rig automatique par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, gabarit `quadruped`) ; requêtes dans `sources/khemet/serpopard/fal/requests.json`. Même classement « commercial » au catalogue fal.ai et mêmes conditions à relire avant diffusion que pour le Chacal. Armature de 34 os, poids fusionnés à partir du rig livré, coupe de la mâchoire et quatre animations (`Idle`, `Walk`, `Attack`, `Death`) : travail maison (`sources/khemet/serpopard/leopard.blend`, `leopard_fal_graft.py`), aucune animation tierce. L’ancien modèle maison est remplacé ; ses sources `leopard_build.py` et `leopard_rig_work.blend` restent dans le dossier.
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/sobek.glb` (Crocodile du Nil, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage, texture et rig automatique par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, gabarit `quadruped`) ; requêtes dans `sources/khemet/sobek/fal/requests.json`. Même classement « commercial » au catalogue fal.ai et mêmes conditions à relire avant diffusion que pour le Chacal. Retouches maison : queue dépliée, museau coupé pour la mâchoire, texture réduite et éclaircie. Armature de 25 os, poids et quatre animations (`Idle`, `Walk`, `Attack`, `Death`) : travail maison (`sources/khemet/sobek/crocodile.blend`, `crocodile_fal_graft.py`), aucune animation tierce. L’ancien modèle maison est remplacé ; ses sources `sobek_build.py` et `sobek_rig_work.blend` restent dans le dossier.
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/aigle.glb` (Faucon du désert, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, sans rig livré) ; requêtes dans `sources/khemet/aigle/fal/requests.json`. Même classement « commercial » au catalogue fal.ai et mêmes conditions à relire avant diffusion que pour le Chacal. Armature de 21 os, poids et quatre animations (`Idle`, `Walk`, `Attack`, `Death`) : travail maison (`sources/khemet/aigle/faucon.blend`, `faucon_fal_graft.py`), aucune animation tierce. Les sources de l’ancien modèle maison restent dans le dossier.
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/scorpion.glb` (Scorpion noir, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, sans rig livré) ; requêtes dans `sources/khemet/scorpion/fal/requests.json`. Même classement « commercial » au catalogue fal.ai et mêmes conditions à relire avant diffusion que pour le Chacal. Retouches maison (`scorpion_fal_graft.py`) : paire de pattes surnuméraire supprimée, texture réduite et éclaircie. Armature de 43 os, poids et quatre animations (`Idle`, `Walk`, `Attack`, `Death`) : travail maison (`sources/khemet/scorpion/scorpion.blend`), aucune animation tierce. La source de l’ancien modèle maison (`scorpion_rig_work.blend`) est conservée.
- **Corps généré par IA (2026-12-25).** Le corps de `khemet/powers/ammit.glb` (Ammit, Pesée du cœur) vient de fal.ai : maillage, texture et rig automatique par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`) d'après `sources/khemet/ammit/fal/concept.png` ; requêtes dans `sources/khemet/ammit/fal/`. Mêmes conditions à relire avant diffusion que pour le Chacal. Poids de la gueule, de la crinière et du collier, animations `Devour`, `Thrash` et `Release` faits maison dans Blender 4.5 (`sources/khemet/ammit/ammit_build.py`), sans animation de bibliothèque.
- **Corps généré par IA (2026-12-21).** Le corps de `khemet/creatures/cobra.glb` (Cobra cracheur, rang Mortel) vient de fal.ai : image de concept par **FLUX 3.1** (Black Forest Labs), maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, sans rig livré) ; requêtes dans `sources/khemet/cobra/fal/requests.json`. Même classement « commercial » au catalogue fal.ai et mêmes conditions à relire avant diffusion que pour le Chacal. Armature de 27 os, poids, coupe de la gueule, langue et quatre actions (`Idle`, `Walk`, `Attack`, `Death`) faits maison dans Blender 4.5 (`sources/khemet/cobra/cobra.blend`, `cobra_fal_graft.py`), sans modèle ni animation de bibliothèque. L’ancien cobra maison (`sources/khemet/serpent/cobra_rig_work.blend`) n’est plus chargé.
- **Khemet, rangs 3 à 7 — corps générés par IA (2026-12-23).** Les corps de `khemet/creatures/` `serpopard_bete`, `serpopard_narmer`, `serpopard_deux_terres`, `gardien_anubis_r3`, `haleur_re`, `anubis_dieu`, `befen`, `tefen`, `hededyt`, `rerek`, `bakhou`, `apophis_serpent`, `crocodile_cire`, `crocodile_menes`, `sobek_divin`, `faucon_solaire`, `faucon_or` et `re_horakhty` (`.glb`) viennent de fal.ai : images de concept par **FLUX 3.1** (Black Forest Labs), maillage et texture par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`) ; images et requêtes dans `sources/khemet/<id>/fal/` (consignes dans `sources/roster-concepts.js`). Même cadre de licence que les corps ci-dessus. Armatures, poids, animations et sceptre d'Anubis : travail maison, scripts dans `sources/khemet/`.
- **Tables plus bas dans ce fichier.** Les lignes de table et paragraphes qui décrivent encore les anciens modèles maison de `leopard.glb`, `sobek.glb`, `scorpion.glb`, `cobra.glb` et `aigle.glb` (rangs Mortels de Khemet) sont périmés depuis le 2026-12-21 : les puces ci-dessus font foi.

- `khemet/creatures/soldat_montou.glb` remplace l’ancien Soldat de Montou (même nom de fichier). C’est une création originale réalisée dans Blender 4.5 : maillage de fantassin égyptien (torse nu, pagne de lin, coiffe de toile), armature de 31 os, lance à fer de bronze, bouclier de peau de vache à sommet arrondi et actions `Idle`, `Walk`, `Attack` et `Death`, faits pour Myths Fight sans modèle ni animation de bibliothèque. Le rig Mixamo de l’ancienne version n’est plus utilisé pour ce rang. Les poses, l’IK et les ressorts d’inertie sont scriptés en bpy (moteur repris de l’Hoplite refait et du Raider), puis bakés à 30 i/s.
- `sources/khemet/montou/` contient le fichier Blender `soldat.blend`, avec la démo NLA, le studio de rendu et les scripts de génération en blocs de texte. Les anciens `build_montou_body.py` et `soldat_montou_rig_work.blend` sont retirés. Les sources du Medjaÿ et de Montou (`build_medjay.py`, `build_montou_god.py`, `medjay_rig_work.blend`, `montou_god_rig_work.blend`) sont inchangées. Le GLB embarque les couleurs du maillage et ses quatre matériaux.

### Olympe — les six Mortels (2026-12-21)

- Les corps de `hoplite.glb`, `toxotes.glb`, `cyclope.glb`, `gorgone.glb`, `molosse.glb` et `serpent.glb` dans `olympe/creatures/` proviennent de fal.ai. FLUX 3.1 (Black Forest Labs) a produit les concepts et Hyper3D Low Poly les maillages et textures. Vérifier les conditions des fournisseurs avant diffusion commerciale.
- Les quatre bipèdes utilisent des mouvements Mixamo (Adobe), à ne pas redistribuer bruts. L’Hoplite, le Cyclope Berger et la Gorgone gardent leur armature Mixamo. L’Hoplite conserve son `Brace`, sa mort maison retargetée (`sources/olympe/death_retarget/`), son bouclier et sa lance raccourcie à l’arrière.
- La Chasseresse conserve la géométrie et la texture Hyper3D. Son armature dérive du squelette Hyper3D avec des articulations et des poids retravaillés. Les mouvements Mixamo et la chute maison sont adaptés à cette armature. L’arc, la corde, les flèches et le carquois du pilote sont créés dans `sources/olympe/toxotes/build_huntress.py`.
- Le Molosse et le Serpent conservent leurs armatures et clips Mesh2Motion et les morts du projet. Les mâchoires, palais et crocs ont été adaptés par script. Le Cyclope Berger et la Gorgone reprennent la chute maison de la Chasseresse, adaptée à leur morphologie. Les attributions historiques ci-dessous restent applicables aux éléments conservés.
- `berger_crane.glb`, `berger_crane_r2.glb`, `dame_tresses.glb` et `dame_tresses_r2.glb` (2026-12-23) remplacent en jeu `cyclope.glb` et `gorgone.glb` aux rangs 1 et 2. Corps et textures : fal.ai (FLUX 3.1 puis Hyper3D Low Poly). Mouvements : Mixamo (Adobe), à ne pas redistribuer bruts, et chute du projet. Armature adaptée, poids, crâne, défenses, cape, arc, diadème et bijoux : `sources/olympe/mortels_build.py`.
- `polypheme.glb` (2026-12-23), rangs 5 et 6 du Cyclope. Corps et texture : fal.ai (FLUX 3.1 puis Hyper3D Low Poly). Mouvements : Mixamo (Adobe), redressés, à ne pas redistribuer bruts, et chute du projet. Armature adaptée, poids et pin : `sources/olympe/mortels_build.py`.
- Attaques de `cyclope_artisan.glb`, `polypheme.glb` et `cyclope_ouranien.glb`, et lancer de l'Ouranien (2026-12-30 et 31) : gestes et bloc de pierre du projet, `sources/olympe/cyclopes_attaque.py`. Le tronc, les jambes et l'avance du lancer viennent du clip Mixamo d'origine (Adobe).
- Rangs 3 à 7 d'Olympe et Hoplite (2026-12-23) : `hoplite_citoyen`, `hoplite_citoyen_r2`, `myrmidon`, `sparte`, `enyalios`, `femme_ourse`, `atalante`, `callisto`, `orthros`, `cerbere`, `cerbere_dechaine`, `jeune_hydre`, `hydre_lerne`, `hydre_immortelle`, `cyclope_artisan`, `cyclope_ouranien`, `stheno`, `stheno_euryale`, `meduse`, `meduse_egide`. Ils remplacent les fichiers du même nom décrits plus bas. Corps et textures : fal.ai (FLUX 3.1 puis Hyper3D Low Poly). Bipèdes : mouvements Mixamo (Adobe), à ne pas redistribuer bruts, et chutes du projet. Chiens : clips Mesh2Motion du Molosse. Hydres : squelette et gestes du projet. Armes et accessoires : projet. Scripts : `sources/olympe/{phalange,lignees,meute,hydre}_build.py`.
- [Sources, méthode de reconstruction et contrôles](sources/olympe/REFONTE-MORTELS.md). Les fichiers Blender contiennent les animations de travail et restent hors distribution.

### Bâtiments d’Olympe — kit de faction (prototype 2026-12)

- `olympe/buildings/parthenon.glb`, `olympe/buildings/gymnase.glb` — création originale (Blender bpy procédural, kit `sources/olympe/buildings/olympe_kit.py`), libre. Sources : `sources/olympe/buildings/{olympe_kit,parthenon,gymnase}.blend`.
- `olympe/buildings/{bois_artemis,chenil,marais_lerne,forge_cyclopes,antre_gorgones,colonne_bronze}.glb` + vignettes `ui/build-icons/oly_*.png` : créations maison (procédural bpy, kit Olympe), libres.

### Bâtiments d’Asgard — kit de faction (2026-12)

- `asgard/buildings/*.glb` (8 bâtiments) et vignettes `ui/build-icons/asg_*.png`, `ui/sanctuaries/asgard.png` : modèles maison procéduraux (kit `sources/asgard/buildings/`), libres, aucun asset tiers.

### Bâtiments de Svarga — kit de faction (2026-12)

- `svarga/buildings/*.glb` (8) — modèles maison procéduraux (bpy, kit `sources/svarga/buildings/`), libres de droits. Vignettes `ui/build-icons/sva_*.png` et `ui/sanctuaries/svarga.png` : rendus three.js de ces modèles.

### Bâtiments de Khemet — kit de faction (2026-12)

- `khemet/buildings/*.glb` (refonte 2026-12 : 7 recrutement, 3 stades du Sphinx, Grande Pyramide) et vignettes `ui/build-icons/khe_*.png`, `ui/sanctuaries/khemet.png` : modèles maison générés par script bpy (`sources/khemet/buildings/`), libres.

### Évolutions d'Olympe — Mythiques & Légendaires (12 meshes, prêts à rigger)
Modélisés from scratch dans Blender (style low-poly maison), **livrés étanches** (union self) et
**connectés** (vérif connectivité). Rangés **par lignée** avec les 3 rangs ensemble :
`sources/olympe/<lignée>/<nom>_body.fbx/glb`.

| Lignée | Mythique | Légendaire | Rig prévu |
|---|---|---|---|
| `hoplite/` | `myrmidon_body` (guerrier-fourmi) | `champion_ares_body` (armure d'or, cimier) | Mixamo |
| `toxotes/` | `centaure_body` (archer mi-cheval) | `chiron_body` (centaure sage, bâton) | rig manuel maison (hybride centaure) |
| `molosse/` | `orthros_body` (chien bicéphale) | `cerbere_body` (chien à 3 têtes) | Mesh2Motion |
| `serpent/` | `hydre_body` (5 têtes) | `python_body` (grand serpent cornu) | Mesh2Motion |
| `cyclope/` | `gigas_body` (géant) | `titan_body` (colosse couronné) | Mixamo |
| `gorgone/` | `euryale_body` (gorgone ailée) | `meduse_body` (buste + corps de serpent) | Mixamo |

Finaux riggés → `olympe/creatures/<nom>.glb`. *(Centaure/Chiron : l'arc/bâton est une coquille
séparée — accessoire d'arme légitime.)*

> **Orthros — chien bicéphale (2026-07-03).** Le rang Mythique du Limier est passé de *Lélaps* (lévrier
> à 1 tête) à **Orthros** (chien à 2 têtes, frère de Cerbère). `olympe/creatures/orthros.glb` n'a **pas**
> de rig Mesh2Motion propre : il **dérive du Cerbère riggé** (`cerbere.glb`, maison) — **tête + cou
> centraux retirés** (découpe par boîte spatiale), **trou du poitrail comblé** (weld local + triangle_fill,
> poids hérités de la colonne), **queue dé-serpentée** (matériau vert → gris fourrure). Il conserve donc
> le **rig canin multi-têtes et les 3 clips** (`Idle Alert` / `Run` / `Bite`) de Cerbère : les 2 têtes
> restantes sont portées par les os `Ear_L`/`Ear_R` et **mordent en décalé** au Bite. Escalade voulue
> 1→2→3 têtes (Molosse→Orthros→Cerbère). Source archivée : `sources/olympe/molosse/orthros_body.glb`.
> Matériaux `Orth*`. **Maison** (dérivé d'un asset maison) — libre. Les anciens `lelaps*` ont été retirés.

> **Myrmidon — variante minimale de l'Hoplite (2026-06-29, révisé ; cape ajoutée 2026-06-29).** Le rebuild
> « from scratch » a été **abandonné** (rejeté) : `olympe/creatures/myrmidon.glb` est **le mesh, le rig
> Mixamo (33 os) et les clips Idle/Walk/Attack de `hoplite.glb`** (durées identiques 1.233/2.033/0.900 s),
> avec ces ajouts : (1) emblème de **fourmi noire** (`AntBlack.001`, ~120 faces) **joint dans le mesh
> `Shield`** en espace local → hérite du bone-parenting à `mixamorig:LeftForeArm` ; (2) **longue cape rouge
> cramoisie** (mat. `Cape`, grille 7×10 + Solidify, ~140 sommets) **soudée (join) dans le mesh skinné** et
> **pesée à la colonne** (`mixamorig:Hips→Spine→Spine1→Spine2→Neck`, partition par hauteur + épaules) → suit
> Idle/Walk/Attack. Le **cimier `Crest.001`** et les **pteryges `Leather.001`** ont été **remis aux couleurs
> d'origine de l'Hoplite** (crête rouge `#b21712`, cuir `#422917`). Casque corinthien, cuirasse musclée dorée,
> **lance** (`Spear`, enfant de `RightHand`) et cnémides : inchangés.
> ⚠️ **Bug round-trip glTF Blender** : les nœuds bone-parentés `Shield`/`Spear` ressortent avec une
> **translation Y corrompue** (reproductible même sur un re-export sans modif) → restaurée post-export aux
> valeurs de `hoplite.glb` (script `patch_nodes`). **Mesh maison = libre** ; le rig/anims **Mixamo**
> (Adobe) restent libres **dans le jeu** (ne pas redistribuer les FBX bruts).

### `sources/olympe/cheval/` — Cheval (mesh + rig quadrupède + skin, SANS animation)
- **Mesh maison** modélisé from scratch dans Blender (low-poly procédural : barrel/poitrail/croupe en
  ellipsoïdes, encolure en tube tapered suivant un arc, tête allongée + oreilles, 4 pattes
  hanche→genou→boulet→sabot, queue retombante).
- **Rig + skin maison** (Blender headless bpy) : armature quadrupède **28 os QUATERNION**
  (`pelvis`→colonne→encolure→tête+oreilles, queue 3 os, 4 membres à 4 os chacun, symétriques `_L/_R`),
  poids bone-heat **affinés à la main** (passe d'ajustement headless : suppression du bleed L/R et
  inter-membre, plafond ~4 influences, renormalisation, lissage des anneaux d'articulation ; géométrie
  intacte ; 0 sommet sans poids). Déformation validée **à l'œil** (Cycles, **7 postures extrêmes**
  dont galop & flexion serrée carpe/grasset × 4 angles, PNG relus).
- **Animations** (keyframées en bpy headless, exportées en **NLA tracks** → 2 clips glTF) :
  - **`Idle`** : 60 frames @30fps (boucle 2 s), respiration poitrail/colonne, bob vertical ~1,5 cm,
    bob d'encolure/tête + flicks d'oreilles, balancement de queue subtil ; pattes ancrées (pas de
    glissement). Boucle propre (frame 61 = frame 1).
  - **`Walk`** : 40 frames @30fps (~1,37 s), pas quadrupède 4-temps en séquence latérale
    (LH→LF→RH→RF), flexion coude/carpe et grasset/jarret, oscillation colonne + hochement de tête
    caractéristique du pas, queue qui suit ; sabots cohérents au sol. Boucle propre.
  - Os en **QUATERNION**, fcurves quaternion, export en **`pose_position='POSE'`**. Mouvement
    **non nul vérifié dans le binaire** (samplers : Walk amp. patte ~0.28, Idle tail/neck ~0.12/0.035)
    + relu à l'œil sur 5 frames échelonnées par clip.
- Fichiers de rig : `cheval_rig_work.blend` (armature + skin + **2 actions Idle/Walk**) + backups
  `cheval_rig_work_PRE_RIG.blend` (avant rig), **`cheval_rig_work_PRE_WEIGHTS.blend`** (avant
  affinage des poids) et **`cheval_rig_work_PRE_ANIM.blend`** (avant animation) +
  **`cheval_rigged.glb`** (mesh + armature + poids, sans anim). GLB **animé jouable** :
  `assets/models/olympe/creatures/cheval.glb` (`inspect-glb` : riggé OUI, clips `Idle | Walk`).
  **Branché** (2026-06-19) dans `UNIT_MODELS` sous la clé **`neu_cheval`** (préfixe `neu_` → section
  **« Neutre »** de la galerie ; créature d'affichage seule, absente de `data.js`, pas d'Attack) :
  `height: 2.0, faceOffset: 0, yOffset: 0, clips:{idle:'Idle',walk:'Walk'}`. Libellé galerie « Cheval »
  (`js3d/gallery.js`, mode `viewer.html?atelier=1`). Le fichier reste sous `olympe/creatures/` (origine du mesh) ;
  faction logique **Neutre** côté galerie.
- **Étanche** : union self (EXACT) + recalc normales + decimate collapse → **livré 0 bord ouvert,
  0 non-manifold, 1 composant** (vérifié sur ré-import **FBX**, ~5 950 tris, ~2 980 sommets, 1
  matériau `HorseCoat` metallic 0.05).
- **Orientation** : bâti face **−Y** (Blender) → tête vers **+Z** en glTF (convention quadrupèdes du
  dépôt), centré X=0, sabots à z=0. Échelle source ≈ 0.89 (large) × 2.31 (haut) × 3.15 (long) — le
  jeu re-scalera de toute façon via `height`/`scale` après rig.
- Mesh nu d'origine conservé : `cheval_body.fbx` / `cheval_body.glb` (visualisation, **non branché**).
  Faction Olympe par cohérence avec la lignée toxotès (corps de cheval du centaure), mais asset
  anatomiquement neutre.
- **Licence** : création maison Myths Fight, libre.

### `sources/olympe/centaure/` — Centaure (Toxotès mythique) — REFAIT from scratch (2026-06-22)
- **Mesh maison** modélisé **from scratch** dans Blender headless (`centaure_build.py`, script bpy
  reproductible) : buste **humain** (torse, tête barbue, 2 bras en A-pose) **greffé proprement à la
  transition lombaire** sur un **corps de cheval** (tronc en tube ovale, poitrail/croupe, ventre, 4
  pattes hanche→genou→jarret→sabot, queue 3 segments). Le buste **émerge de l'avant du dos** (au-dessus
  des pattes avant) via une **transition continue** robe→peau (tube charnu chevauchant), penché très
  légèrement en avant. Archer grec : peau halée, cheveux/barbe bruns, robe baie, sabots sombres,
  baudrier rouge, **arc** bois/bronze tenu main gauche + **corde d'arc** (lin clair). **La flèche n'est
  PAS modélisée** (retirée 2026-06-24, redondante avec le **système de projectiles** qui dessine la
  flèche volante au tir) — l'arc + la corde restent, accessoires d'arme maison animés (cf. clip Attack).
  10 matériaux. **~4 500 tris.**
- **Étanchéité** : coquilles interpénétrantes **soudées par union self EXACT** (0,5 s, pas de
  blocage) → **0 bord ouvert (trou)** sur le mesh interne (assert), 16 arêtes non-manifold internes
  (négligeables). Accessoires en **îlots fermés légitimes** : arc, corde, yeux.
- **Rig MANUEL guidé par mesures Python** (**29 os de corps** ; l'ancien 30ᵉ os accessoire `arrow`
  retiré avec la flèche le 2026-06-24) : colonne équine
  (`root`/`spineH`/`chestH`) + **transition lombaire** dérivée des landmarks du buste
  (`pelvisU`→`spineU`→`chestU`) + `neck` + `head` + chaîne de **queue** (3) + **4 pattes** (cuisse/canon/
  sabot) + **2 bras** (humérus/avant-bras/main). Validation **numérique** (`rig_check()`, asserts) :
  colonne+cou+tête+queue **sur la centerline X≈0**, **toutes longueurs > 0,02**, **4 pattes** et
  **2 bras du bon côté** (signe X = côté), chaînes orientées (sabots < hanches, tête > cou).
- **Weight paint GÉOMÉTRIQUE par chaîne** (exigence explicite, méthode validée serpents/léopard) :
  winner-take-all par **distance au segment d'os** + sélection des candidats **par région**
  (bras seulement si z>1,55 ; pattes seulement si z<1,50 → pas de capture croisée) + lissage
  **arc-length** aux jointures (0,65/0,35). Résultat : **0 sommet sous-pesé, 0 os de chaîne vide**.
- **Validation VISUELLE à l'œil** au **rendu moteur** (three.js, reproduit `buildModelUnit`) :
  repos sous **6 vues** + **3 postures fléchies** (genoux/jarrets, coudes+cou+lombaire+queue, posture
  extrême combinée) → enveloppe **sans déchirure ni palmure**, membres suivent les os, transition
  buste/cheval tient. PNG dans `/mnt/c/Users/sulli/Pictures/centaure/`.
- **Animations** (bpy keyframes, os QUATERNION → 3 pistes NLA) : `Idle` (respiration, encolure/tête,
  queue, sabot au repos), `Walk` (marche cheval 4 temps, séquence latérale `BackL→FrontL→BackR→FrontR`,
  jambes plantées en appui). **`Attack` réaliste (2026-06-24)** : tir à l'arc biomécanique
  (garde→set-up→ALLONGE avec engagement du dos `chestU`/`spineU` **multi-axes** + coude de corde haut-
  arrière→ANCRAGE main au visage, regard sur cible→DÉCOCHE→accompagnement→boucle). Bras
  visés par **direction monde** (world-aim parent-aware). **CORDE** animée (V tendu : milieu pesé
  `ArmR_hand`). **Flèche RETIRÉE (2026-06-24)** : plus d'os `arrow`, plus de keyframes `arrow_fwd` ; le
  projectile de flèche est désormais dessiné par le **moteur de jeu** au tir (cf. `js3d/render3d.js`).
  Preuve binaire (GLB) : **10 matériaux** (plus de `CentArrow`/`CentTip`), **29 joints** (0 channel
  `arrow`), `chestU` rotation varie sur **3 axes**, canaux de **patte 0 mvt** (jambes stables), corde
  conservée (`CentString` 31 v ; arc `CentBow` 99 v).
- **Export** : `centaure.glb` (mesh + rig + **3 clips Idle/Walk/Attack**, POSE position,
  `export_animations=True`). Sources : `centaure_body.fbx`/`.glb` (mesh+rig sans anims, pour ré-rig),
  `centaure_rig_work.blend` (riggé+skinné+animé). Bâti face **−Y** → **+Z** glTF, centré X=0, sabots
  z=0 (`faceOffset:0`, `yOffset:0`). **scale 0.831** dans `js3d/models.js` → **≈2,90 m** en jeu
  (mythique ×1.32 ; hauteur skinnée Idle ~2,64 m, scale inchangé), calé par rendu headless (au-dessus
  du Toxotès 2,6 / sous Chiron 3,2).
- **Licence** : création maison Myths Fight, libre. *(Remplace l'ancien `toxotes/centaure_body` jugé
  insatisfaisant ; l'entrée table « toxotes/ » reste valable pour Chiron.)*

### `sources/olympe/chevalier_ares/` — Chevalier d'Arès (assemblage cavalier monté, sans rig d'ensemble)
- **Composition** : le guerrier **hoplite** (mesh maison + **rig Mixamo** 33 os + lance/bouclier),
  **posé en cavalier** sur le **cheval** (mesh + rig quadrupède maison). Posture assise obtenue par
  rotation des os Mixamo (hanches/cuisses/genoux/bras) en **bpy headless** — **géométrie inchangée**.
- **Assise** (pose affinée 2026-06-18) : bassin sur le creux du dos (selle), épaules **ramenées** (plus
  de raideur T-pose), bras descendus + **coudes fléchis** ; **lance tenue en prise haute / martiale**
  vers l'avant (main droite), **hoplon dressé au bras gauche** sur le flanc. Buste droit légèrement
  penché avant, tête vers l'avant. Cuisses le long des flancs, **genoux franchement fléchis**, jambes
  pendant ~à la verticale (pieds à hauteur d'étriers, plus de jambe « lancée » vers l'avant).
  Cavalier face à la tête du cheval (+Z glTF). Échelle humaine crédible (cheval ~2 m).
  Validé **à l'œil** (Cycles CPU, profils G/D, 3/4, face, dos, dessus) : pas d'interpénétration
  jambes↔corps ni lance/bouclier↔cheval, plus de reste de T-pose.
- **Animation d'ensemble (2026-06-18)** : le cavalier suit désormais sa monture sur **Idle** et **Walk**.
  Le bassin (`mixamorig:Hips`) du cavalier est **piloté par le mouvement de la selle** du cheval
  (`spine_02`) — pas par contrainte (instable avec l'échelle 0.01 du rig hoplite), mais par **bake du
  delta monde de la selle** (translation + rotation, neutralisé à la frame de bind) reporté en keyframes
  quaternion sur le bassin, **par-dessus la pose de cavalier corrigée**. Mouvement secondaire propre
  ajouté : respiration/micro-balancement du buste (`Spine/Spine1/Spine2`) + oscillation des bras
  (lance/hoplon), fréquence ×2 sur Walk (cadence du pas). Boucle parfaite (frame 1 == frame N, seam
  0.00000) ; le cheval est animé sur place (pas de translation → pas de patinage).
- **Clip Attack (2026-06-18)** : **estoc de lance vers le bas**. Le cavalier **regarde sa cible vers le
  bas** (`Neck`+`Head` plongent) et **plante la lance** (prise neutre, lance baissée depuis la prise
  martiale d'Idle) **dans le cou d'un adversaire debout au sol** (≈1,5 m). La **lance reste droite** : mesh
  rigide bone-parenté à `RightHand`, **ré-aligné sur une direction d'estoc CONSTANTE** à chaque keyframe →
  avance en piston (pas de rotation parasite de l'axe). L'estoc est porté par la **plongée du buste**
  (`Spine*`) + l'extension du bras (`RightShoulder/RightArm/RightForeArm`). Profil : neutre → armé →
  **accélère** (`EASE_IN`) → **IMPACT, arrêt net** (maintien identique, sans rebond) → **retour à la pose
  initiale** (boucle propre). 30 fps, frames 1–40. Le cheval *brace* légèrement (`Horse_Attack`). Pas
  d'interpénétration (la lance passe sur le flanc). Validé au **rendu moteur three.js** (multi-frames +
  proxy de cible debout) ; la lame atteint la hauteur du cou.
- **Harnachement / sellerie (2026-06-18)** : ajout de la **monture équestre** (mesh maison) — **selle**
  (tapis rouge + siège cuir + pommeau/troussequin), **2 étriers** (lanière cuir + anneau bronze), **bride**
  (têtière/frontal/muserolle cuir + **mors** bronze à 2 anneaux), **rênes**. Chaque pièce est **bone-parentée**
  (pas skinnée) à l'os qui porte sa zone, en gardant sa transform monde de repos (`matrix_parent_inverse`) :
  **selle + étriers → `chest`** (zone d'assise), **bride + mors → `head`**, **rênes → `neck_01`**.
  **Approche rênes ROBUSTE** : rênes **drapées sur l'encolure** (mors → côtés du cou → boucle au garrot),
  **entièrement portées par `neck_01`** — **aucune dépendance à la position des mains** du cavalier. Ainsi
  les rênes bougent comme **une seule pièce rigide** avec la base du cou : **pas de spaghetti/étirement**
  même quand la tête plonge en Attack et que la main droite part en estoc. (Marge confortable : sur Attack
  la tête ne translate que de ~1,8 cm en Y / ~7 cm en Z — l'écart mors↔rênes reste négligeable.)
  Matériaux : `TackLeather` (cuir brun foncé, lisible sur la robe), `TackBronze` (mors/anneaux/boucles,
  metallic 0.15 → **non noir** sans envmap), `TackPad` (tapis de selle rouge, accordé à la crête).
  Géométrie inchangée du cheval/cavalier/lance/bouclier ; **les 3 clips et leur mouvement sont préservés**.
  Validé **à l'œil** (Cycles CPU multi-frames Idle/Walk/Attack **et** rendu moteur three.js) : selle posée
  sans flotter, étriers au flanc à hauteur des pieds (`LeftFoot`/`RightFoot`), bride solidaire de la tête
  en Attack, rênes propres, pas d'interpénétration.
- **Cape rouge ajoutée (2026-06-29)** : **longue cape rouge cramoisie** (mat. `Cape`, grille 7×10 + Solidify,
  ~140 sommets) **soudée (join) dans le mesh skinné du cavalier (`Hoplite`)** et **pesée aux os de torse du
  rider** (`mixamorig:Hips→Spine→Spine1→Spine2→Neck` + épaules) → drapée du dos vers la croupe, suit
  Idle/Walk/Attack sans traverser le cavalier ni le cheval. Même teinte/lignée que la cape du Myrmidon.
  Durées des 3 clips **identiques** (Idle 2.033 / Walk 1.367 / Attack 1.333 s) ; export `NLA_TRACKS` (deux
  armatures) puis **patch_nodes** des translations Y `Shield`/`Spear` (même bug round-trip glTF). **Mesh maison
  = libre.**
- **Emblème de fourmi sur l'aspis (2026-06-30)** : l'aspis du Chevalier portait un emblème **uni** ; il reçoit
  désormais la **même fourmi noire** que le Myrmidon (`AntBlack.001`, 4399 sommets / 2120 faces : 3 segments de
  corps, 6 pattes, 2 antennes à massue), centrée sur l'omphalos de la face convexe externe. L'aspis du Chevalier
  est **géométriquement identique** à celui du Myrmidon (mêmes primitives `Bronze.002` 192 v / `Wood.001` 144 v) →
  la fourmi se transpose **1:1 en espace local du bouclier**, sans mise à l'échelle. **Méthode : greffe binaire de
  la primitive** (POSITION/NORMAL/indices uint16 + matériau `AntBlack.001`) du `myrmidon.glb` directement dans la
  primitive du mesh `Shield` de `chevalier_ares.glb` — **aucun round-trip de rig**. Le mesh `Shield` étant
  **bone-parenté** (`mixamorig:LeftForeArm`, non skinné), la fourmi hérite automatiquement du parentage et reste
  solidaire en Idle/Walk/Attack. **Rien d'autre touché** : nœuds (77), animations (3) et translations Y
  `Shield`/`Spear` (20.008 / 0) **inchangés byte-pour-byte** → **pas de patch_nodes nécessaire** (le bug
  round-trip glTF est évité par construction). Durées des 3 clips identiques (Idle 2.033 / Walk 1.367 /
  Attack 1.333 s). bbox inchangée → `js3d/models.js` non modifié. **Mesh maison = libre.**
- **Fichiers** : `chevalier_ares_rig_work.blend` (cheval riggé + hoplite riggé + lance/bouclier **+ harnachement
  bone-parenté**, hoplite en pose de cavalier, **actions `Rider_Idle`/`Rider_Walk`/`Rider_Attack` +
  `Horse_Attack`, pistes NLA `Idle`/`Walk`/`Attack` sur les deux armatures**) · backups
  `chevalier_ares_rig_work_PRE_RIDERANIM.blend` (avant l'anim d'ensemble), `chevalier_ares_rig_work_PRE_ATTACK.blend`
  (avant Attack), `chevalier_ares_rig_work_PRE_TACK.blend` (avant le harnachement) et
  `chevalier_ares_rig_work_PRE_RIDERFIT.blend` (avant la correction assise + poses lance/tête, 2026-06-18),
  `chevalier_ares_rig_work_PRE_ATTACKFIX.blend` (avant la correction de l'estoc en un seul élan + tête
  moins baissée, 2026-06-19) · `chevalier_ares_visu.glb` (visu statique antérieure, non animée, conservée).
- **Reprise assise + poses (2026-06-18)** : assise remontée (`Armature.location.z` 0.6→1.03) pour que la
  croupe **repose sur le dos** (mesuré dos cheval Z≈1.49 vs croupe cavalier, contact ≈1.5, non-traversant
  sur les 3 clips) ; **lance baissée diagonale-bas/avant** en Idle/Walk (delta `RightArm`+(40,0,-10)°,
  `RightForeArm`-15° sur toutes les keyframes) ; **Attack** windup haut conservé, **tête bas-côté** à
  l'impact (`Head`+(3,0,20)°, `Neck`+(0,0,12)° → vue dégagée du cou) et **lance plus enfoncée**
  (pointe Z≈1.87→1.50, lance restée droite). Tous angles **calculés en Python headless** avec un ennemi
  factice (proxy de calcul **supprimé avant save/export**).
- **Correction de l'estoc Attack (2026-06-19, headless)** : l'attaque se faisait **en deux temps** (un
  amorçage lent 1→11 lu comme un premier mouvement, puis l'estoc 11→20, puis un **hold figé f20-23** où la
  vitesse retombait à 0). Re-timing du bras droit/lance (`RightArm`/`RightForeArm`/`RightHand`+doigts,
  `RightShoulder`, `Spine`/`Spine1`/`Spine2`) en **un seul élan** : courte anticipation (f1-f4) → frappe
  **monotone accélérée** f4→f16 (impact) → settle bref f16-f19 → recovery f19-f40. Profil de vitesse
  vérifié Python : **plus aucun creux médian** (cloche unique 0→13.75→0 deg/frame, ancien plateau 0.00
  supprimé). **Tête moins baissée** : pitch de `Head`/`Neck` ramené **×0.5** (slerp depuis le repos) →
  `Head` pic dev 33.5°→16.7° (pitch X 30.5°→18.1°), `Neck` 25.0°→12.5° (le cavalier vise toujours
  l'avant-bas, sans plonger le menton). **Idle/Walk inchangés** (seule l'action `Rider_Attack` éditée).
  Lance restée droite, cavalier sur la selle, pas d'interpénétration — vérifié au **rendu moteur**
  three.js (windup/mid/impact/settle/recovery).
- **GLB animé jouable** : `olympe/creatures/chevalier_ares.glb` — riggé OUI, **clips `Idle | Walk |
  Attack`**, 11 951 tris (9 587 + ~2 364 de harnachement), 12 matériaux (`HorseCoat` + `TackLeather`/`TackBronze`/`TackPad`
  + 8 de l'hoplite/lance/bouclier). Deux squelettes
  (cheval 28 os + hoplite 33 os Mixamo) co-animés ; **mouvement vérifié dans le binaire** (cheval ET
  cavalier bougent ; Attack = clip le plus dynamique, canal de rotation Δ≈0.44 dans le GLB) et **au rendu
  moteur** (three.js) multi-frames. ⚠️ Re-import GLB dans Blender mal-place la lance (nœud `scale-100`) → valider en three.js,
  pas par re-import. **⚠️ ARCHIVÉ (2026-07-09)** : ce cavalier monté **n'est plus référencé** par
  `UNIT_MODELS`. Après l'audit du Mythologue (l'hoplite grec combat **à pied** ; « cavalier monté » est un
  anachronisme féodal), le rang légendaire d'`oly_hoplite` a été renommé **« Champion d'Arès »** et re-modélisé
  **à pied** (voir `champion_ares.glb` ci-dessous). Le fichier `chevalier_ares.glb` est **conservé** (comme les
  centaure/chiron) pour une **future lignée de cavalerie**. *(Historique : 2026-06-19 il avait remplacé
  l'ancien `champion_ares.glb` après le renommage gameplay « Champion → Chevalier d'Arès » — renommage désormais
  annulé ; l'entrée standalone `oly_chevalier` avait été supprimée.)*
- **Licence** : mesh hoplite + cheval = création maison Myths Fight, libre. ⚠️ Les **animations** du
  cheval sont maison ; les os Mixamo (Adobe) de l'hoplite portent ici un mouvement secondaire **généré**
  (pas de clip Mixamo brut dans ce GLB) → **libre dans le jeu**, non redistribuable hors jeu en FBX brut.

### `olympe/creatures/myrmidon.glb` — Myrmidon (Hoplite mythique)
- **Correction (2026-12-23, aussi `champion_ares.glb`)** : piste de translation constante de la lance retirée du clip `Attack` ; elle l'envoyait à une trentaine d'unités de la main.
- **= `hoplite.glb` + 3 changements minimaux** (2026-06-29, révisé). **Même mesh, même rig Mixamo 33 os,
  mêmes clips Idle/Walk/Attack** (mêmes durées exactes : Attack 1.233 s, Idle 2.033 s, Walk 0.900 s ;
  cadence 30 fps préservée à l'import/export). **Lance** (`Spear`) et **bouclier** (`Shield`) restent
  **bone-parentés** à `RightHand`/`LeftForeArm` comme l'Hoplite (non re-riggé, non re-animé).
- **Les 3 changements** : (1) `Crest.001` (cimier) → **noir** mat ; (2) `Leather.001` (pteryges, bande de
  hanche Z≈0.68–0.94) → **rouge cramoisi** ; (3) **fourmi noire** (matériau `AntBlack.001`, 3 segments +
  6 pattes + 2 antennes, ~120 faces) construite en **espace local du `Shield`** sur la face convexe
  externe (+Z, autour de l'omphalos) puis **jointe au mesh `Shield`** → hérite du bone-parenting.
- **⚠️ Bug round-trip glTF Blender** : un import→export (même headless, même sans modif) **corrompt la
  translation Y** des nœuds bone-parentés `Shield`/`Spear` (valeurs ~2649 / ~933 au lieu de ~20 / ~0) →
  les accessoires « s'envolent ». **Correctif post-export** : restaurer ces deux translations aux valeurs
  de `hoplite.glb` (provablement identiques : même rig, fourmi en local du Shield) via patch du JSON glb.
- **⚠️ CAPE RACCOURCIE — échelle visuelle de rang (2026-07-10).** L'**or a été retiré du jeu** et le Myrmidon
  devient l'**INTERMÉDIAIRE lisible à la silhouette** entre l'Hoplite (bronze, aspis nu, **pas de cape**) et le
  Champion (bronze, **LONGUE** cape + fourmi). Sa cape passe de **longue** (jusqu'aux cuisses) à **COURTE**
  (d'épaules à mi-dos) : dans le mesh skinné, les faces de la cape (mat. `Cape`) dont le **centroïde monde-Z < 0,98 m**
  sont **supprimées** (bmesh) ; **les poids des verts hauts restants sont INCHANGÉS** → la cape courte suit toujours
  Idle/Walk/Attack sans clipper. Cape **552→248 verts**, mesh **8430→8126 verts / 6031→5879 tris**. `rest-bbox`
  inchangé (cimier/pieds) → `height 2.58`/`yOffset −0.08` **inchangés** (Idle ≈ 3,30 m ×1,32, MESURÉ rendu moteur).
  Ré-export **round-trip Blender** (8 clips préservés, `Attack` fidèle à la fenêtre de contact) + **patch_nodes**
  Shield/Spear. **Mesh maison = libre** ; rig/clips Mixamo hérités → libre dans le jeu, pas de FBX brut hors jeu.
- Backups conservés : `myrmidon_PRE_REBUILD.glb`, `myrmidon_PRE_ATTACKFIX.glb` (anciennes pistes).

### `olympe/creatures/champion_ares.glb` — Champion d'Arès (Hoplite légendaire, **À PIED** — re-texture BRONZE + 2 clips 2026-07-10)
- **HÉROS hoplite à pied** : dory/lance (`Spear` bone-parenté à `RightHand`), **crête rouge**, longue
  **cape rouge** (mat. `Cape`, drapée du haut du dos aux mollets, pesée à la colonne), **armure de plaque
  en BRONZE doré**, **aspis** à l'emblème de la **fourmi** (héraldique de la lignée Phalange/Myrmidon dont
  le Champion est l'apex). **Aucun cheval.**
- **⚠️ ÉCHELLE VISUELLE DE RANG (2026-07-10) : l'OR est RETIRÉ du jeu.** Le Champion reprend l'apparence
  **BRONZE + LONGUE cape + fourmi** (l'ex-look du Myrmidon) : le recolorage doré 2026-07-09 est **annulé**
  (matériaux `Bronze.001`/`Bronze.002` **conservés en bronze**, plus de baseColorFactor OR). Le rang se
  démarque désormais par sa **SILHOUETTE** (longue cape vs cape courte du Myrmidon vs pas de cape de l'Hoplite)
  et sa **TAILLE** (RANK_SCALE ×1,7 → ≈ 3,76 m), plus par la couleur. Réalisé en **ré-exportant le mesh du
  Myrmidon** (long-cape) depuis Blender.
- **Origine & méthode** : le rang légendaire, renommé « Champion d'Arès » après l'audit du Mythologue
  (hoplite = combattant **à pied** ; le cavalier est un anachronisme), a été re-modélisé **à pied** en
  **DÉMONTANT** le cavalier `chevalier_ares.glb` (le rider hoplite EST déjà le mesh hoplite ; cheval +
  harnachement + rig cheval retirés). Réalisé concrètement par **recolorage de `myrmidon.glb`** — qui est
  déjà ce même mesh hoplite **à pied** avec la **bonne cape** (retombant, pas la cape « croupe » du
  cavalier) et les 8 clips à pied de base : `Idle | Walk | Attack | Brace | BraceWalkF/B/L/R`. **Mesh, rig
  Mixamo 33 os et les 8 clips de base sont préservés** → le **contrat de synchro combat est INCHANGÉ** (Attack
  identique : impactSocket `mixamorig:RightHand`, **impactFrac 0.43**, clipDuration 1.233 s, hérités du base
  `oly_hoplite`). 6031 tris, 10 matériaux.
- **⚠️ 2 CLIPS AJOUTÉS (2026-07-10) — 10 clips au total** : authorés **à la main** sur le rig Mixamo dans Blender,
  ré-exportés avec le mesh (**round-trip byte-fidèle** sur les 8 clips existants — trajectoire monde de `RightHand`
  d'`Attack` identique à la fenêtre de contact <0,003 → contrat combat intact ; **patch_nodes** Shield/Spear
  post-export car le round-trip glTF corrompt leur translation Y : Shield ~2650→20, Spear ~3733→0). (1) **`Rally`**
  (Appel aux armes, `u.anim='rally'`) : one-shot **1,2 s**, le Champion **dresse sa lance à la VERTICALE vers le
  ciel** (bras droit levé). La lance étant tenue **⊥ à l'avant-bras** (axe lance-dans-repère-main mesuré
  `(-0.964,-0.052,0.262)`), la main est orientée par **résolution directe** (change-de-base) pour envoyer l'axe
  de la lance sur `+Z` monde. **Apex MESURÉ dans le binaire** (mesh `Spear` monde) à **frac 0,479** (dir lance
  `0,0.998,−0.05`) ≈ `releaseFrac 0,5`. (2) **`ShieldWalk`** (`u.anim='shieldWalk'`) : marche **aspis à plat
  AU-DESSUS DU CASQUE** (couverture anti-aérienne) = **jambes/spine/bras droit de `Walk`** (mêmes bornes 0,8→21,6
  → foulée IDENTIQUE) + **bras gauche figé overhead** ; aspis **≥ 0,57 m au-dessus de la tête** (MESURÉ), boucle
  propre. Bones QUATERNION (pas de figé euler) ; export `POSE`.
- **Intégration** (`js3d/models.js`, `ranks.legendaire`) : `height 2.28`, `yOffset −0.105`, `faceOffset 0`,
  `walkRate 0.67`, **10 clips ré-énoncés** (dont `rally`/`shieldWalk`). **Calibré au rendu moteur headless**
  (three.js reproduisant `buildModelUnit`, skinning manuel r128) : `height 2.28 × RANK_SCALE lég ×1.7` → sommet
  ≈ **3.76 m** (héros clairement au-dessus du Myrmidon ~3.30 / de l'Hoplite ~2.78, sous les Cyclope/Géants ~4.0) ;
  foot skinné ≈ 0 (pieds au sol) ; tête vers +X. `walkRate 0.67` = **anti foot-sliding MESURÉ** (ToeBase monde :
  Vfoot ≈ 1.368 × scale → walkRate = 1.368/scale ; scale 2.04) — **transféré tel quel à `ShieldWalk`** (foulée de
  Walk identique, durée alignée). Les clips Brace/BraceWalk servent la **Défense ultime** (le Champion rejoint le
  trou central du carré d'hoplites).
- **Licence** : mesh hoplite + cape = création maison Myths Fight, **libre**. Rig/clips **Mixamo** (Adobe)
  hérités de l'Hoplite → **libre dans le jeu**, non redistribuables hors jeu en FBX brut.
- *(L'ancien `champion_ares.glb` — hoplite à l'**épée** + bouclier solaire, source
  `sources/olympe/hoplite/champion_ares_body.*` — est REMPLACÉ par ce fichier.)*

### `olympe/creatures/hoplite.glb` — Hoplite d'Olympe
- **Mesh d’origine conservé, rig et animations refaits le 2026-12-16** (sans Mixamo) : voir « Hoplite d’Olympe
  (`oly_hoplite`, rang Mortel, rig et animations refaits en 2026-12) » plus haut. L’ancien rig Mixamo de ce mesh
  (« Sword And Shield Idle / Walk / Slash ») reste la base du Myrmidon et du Champion d’Arès ; les clips
  Mixamo bruts `sources/olympe/hoplite/mixamo/` et `Sword And Shield *.fbx` sont conservés pour eux (pas CC0).

### `olympe/creatures/toxotes.glb` — Chasseresse d'Artémis (lignée chasseur, rang Mortel)
- `toxotes.glb`, `nymphe.glb`, `atalante.glb` : mesh maison (libre) + rig/clips Idle/Walk/Attack **Mixamo (Adobe)**,
  utilisables en jeu mais non redistribuables bruts ; clip `Death` maison (animation de `chasseresse.blend` retargetée sur
  le rig Mixamo, 2026-12-16), source `sources/olympe/toxotes/chasseresse_death_retarget.blend`.

### `olympe/creatures/molosse.glb` — Molosse d'Olympe (lignée limier, rang Mortel)
- **GLB d'origine** (maillage maison libre + rig/clips Idle/Run/Bite **Mesh2Motion**), restauré le 2026-12-16 après l'essai
  d'un rig maison. Seul ajout : clip `Death` maison (mort du rig maison de `sources/olympe/molosse/molosse.blend`, retargetée par
  mouvements rigides, `sources/olympe/death_retarget/`), libre. Orthros et Cerbère inchangés.

### `olympe/creatures/gorgone.glb` — Gorgone d'Olympe
- **Mesh** : modélisé from scratch dans Blender (femme à chevelure de serpents) — réutilisable librement.
  Reconstruit en **un seul composant manifold étanche** (union booléenne self) pour passer l'auto-rig.
- **Rig & animations** (Idle / Walk = « Forward Crossed » / Attack) : **Mixamo** (Adobe) — libre **dans
  un jeu**, **pas CC0** : ne pas redistribuer les FBX d'animation bruts hors du jeu.
- Sources : `sources/olympe/gorgone/gorgone_body.fbx/glb` (mesh T-pose prêt à rigger).
- **Clip `Attack` reconstruit** (2026-12-16, aussi pour `euryale.glb`) à partir du clip Mixamo complet (même licence
  Mixamo) : tranche tronquée remplacée par le geste entier recompressé. Source `sources/olympe/gorgone/gorgone_attack_fix.blend`.

### `olympe/creatures/serpent.glb` — Serpent d'Olympe (lignée serpent, rang Mortel)
- **GLB d'origine** (maillage maison libre + rig/clips Idle/Side winding/Bite **Mesh2Motion**), restauré le 2026-12-16 après
  l'essai d'un rig maison. Seul ajout : clip `Death` maison (mort du rig maison de `sources/olympe/serpent/serpent.blend`,
  retargetée, `sources/olympe/death_retarget/`), libre. Python et Hydre inchangés.

### `olympe/creatures/centaure.glb` — Centaure (Chasseur/Toxotès **mythique**, archer)
- **REFAIT from scratch (2026-06-22)** — voir la fiche détaillée `sources/olympe/centaure/` ci-dessus.
- **Mesh** : modélisé from scratch dans Blender headless (buste humain greffé à la transition lombaire
  sur un corps de cheval à 4 pattes ; arc + corde tenus main gauche) — réutilisable librement.
- **Rig & animations 100 % maison** — **aucune licence tierce** : armature **manuelle hybride centaure**
  (**29 os** : colonne équine `root/spineH/chestH`, 4 chaînes de pattes `thigh→shin→hoof`, queue
  `tail1/2/3`, épine humaine `pelvisU/spineU/chestU/neck/head` et 2 bras `upper→fore→hand` — hybride que
  ni Mixamo (biped) ni Mesh2Motion (chaînes simples) ne savent rigger), **weight paint géométrique par
  chaîne** + **arc & corde pesés sur les mains**, et **3 clips** (Idle / Walk démarche quadrupède /
  Attack tir à l'arc réaliste — allonge→ancrage→décoche, jambes stables). **Flèche modélisée RETIRÉE
  (2026-06-24)** : le projectile de flèche est dessiné par le moteur de jeu au tir. Entièrement libre.
- Source mesh : `sources/olympe/centaure/centaure_body.fbx/glb` (corps nu + rig).

### `olympe/creatures/chiron.glb` — Chiron (Chasseur/Toxotès **légendaire**, centaure sage)
- **Mesh** : modélisé from scratch dans Blender (buste humanoïde à cape + bâton greffé sur un corps de
  cheval) — réutilisable librement.
- **Rig & animations 100 % maison** — **aucune licence tierce** : même armature **manuelle hybride
  centaure** (34 os) que le Centaure ; l'auto-weight heat-map ayant échoué (cape créant de la géométrie
  interne), poids **assignés par proximité os↔sommet** (2 os les plus proches, falloff) puis **bâton pesé
  100 %** sur la main droite. **3 clips procéduraux** (Idle plus posé/noble tête haute & bâton planté /
  Walk démarche quadrupède / Attack visée+poussée du bâton vers l'avant). Entièrement libre.
- Source mesh : `sources/olympe/toxotes/chiron_body.fbx/glb` (corps nu).
- **⚠️ Statut (2026-07-03)** : `centaure.glb` et `chiron.glb` **ne sont plus référencés** par `oly_chasseur`
  (les rangs Mythique/Légendaire pointent désormais sur `nymphe.glb`/`atalante.glb`, cf. ci-dessous). Les
  deux fichiers sont **conservés et réservés** à une future lignée **Centaure** distincte.

### `olympe/creatures/nymphe.glb` — Nymphe (Chasseresse d'Artémis **mythique**, naïade)
- **= `toxotes.glb` (la Chasseresse) + variantes mesh/matériaux** (2026-07-03), **méthode Myrmidon**.
  **Même mesh de base, même rig Mixamo 33 os, mêmes clips Idle/Walk/Attack** (mêmes os, mêmes durées :
  Idle 5.133 s, Walk 1.233 s, Attack 1.600 s ; 30 fps ; tir à l'arc identique). **Ni ré-riggé ni
  ré-animé.** Arc `Bow` (main gauche) + carquois `Quiver` restent **bone-parentés**.
- **Différences** (art-direction éthérée, palette froide/lumineuse) : chitôn **diaphane translucide**
  (matériau `Tunic` alpha 0.55 + blend BLEND + émissif aqua doux), **peau lumineuse/pâle**, **couronne de
  roseaux** (matériau maison `ReedCrown`, vert argenté, léger glow) **skinnée à `mixamorig:Head`** (11
  lames jointes au mesh skinné → héritent du bind), **arc aminci** (×0.68 sur ses axes mineurs), **pieds
  « nus »** (faces bottes ré-assignées au matériau `Skin`), cap **dé-rougie** en voile pâle.
- **⚠️ Patch Y post-export** : round-trip glTF corrompt la translation Y des nœuds bone-parentés
  `Bow`/`Quiver` → restaurée aux valeurs de `toxotes.glb` (rig identique) via patch du JSON glb.
- **Licence** : mesh & couronne = création maison Myths Fight, libre. **Rig & anims = Mixamo** (Adobe),
  hérités de la Chasseresse — libre **dans un jeu**, **pas CC0** (ne pas redistribuer les FBX bruts).

### `olympe/creatures/atalante.glb` — Atalante (Chasseresse d'Artémis **légendaire**, héroïne de Calydon)
- **= `toxotes.glb` + variantes mesh/matériaux/accessoires** (2026-07-03), **méthode Myrmidon**. **Même
  mesh de base, même rig Mixamo 33 os, mêmes clips Idle/Walk/Attack** (mêmes durées ; tir à l'arc
  identique). **Ni ré-riggé ni ré-animé.** `Bow`/`Quiver` bone-parentés (patch Y post-export idem Nymphe).
- **Différences** (art-direction héroïque, palette chaude) : chitôn **rouge profond**, **accents de
  bronze** (bracelets/bottes `Leather` metal 0.12), **bandeau de victoire** (matériau maison
  `BronzeFillet`) **skinné à `mixamorig:Head`**, **peau/hure du SANGLIER de Calydon** en trophée jeté sur
  l'épaule (matériau maison `BoarHide` : pelt drapé du dos **skinné à la colonne** `Spine/Spine1/Spine2` +
  **tête/snout/défenses skinnés à `RightShoulder`** — technique cape/fourrure du Myrmidon).
- **Licence** : mesh & accessoires = création maison Myths Fight, libre. **Rig & anims = Mixamo** (Adobe),
  hérités de la Chasseresse — libre **dans un jeu**, **pas CC0**.

### `olympe/creatures/hydre.glb` — Hydre de Lerne (Serpent **légendaire**, 5 têtes vivantes)
- **Mesh** : modélisé from scratch dans Blender (corps + 5 cous/têtes + queue) — réutilisable librement.
- **Rig & animations 100 % maison** — **aucune licence tierce** : armature **manuelle** (36 os, topologie
  branchée 1 corps → épine/queue → `neckbase` figé → 5 chaînes cou→tête **indépendantes**, chaque cou =
  4 segments `neckN_a..d` + `headN`, que Mixamo/Mesh2Motion ne savent pas faire), poids **repeints à zéro
  puis isolés strictement par cou** (aucun débordement inter-cous → pas de palmure), et **3 clips
  procéduraux** générés par script (Idle ondulation désynchronisée / Walk reptation / Bite **serpentine,
  frappes décalées**). Os en quaternion. Entièrement libre.
- Source mesh : `sources/olympe/serpent/hydre_body.fbx/glb` (corps nu).

### `olympe/creatures/meduse.glb` — Méduse (Gorgone **légendaire**, naga)
- **Mesh** : modélisé from scratch dans Blender (buste humanoïde à chevelure de serpents greffé sur une
  longue queue de serpent lovée — **sans jambes**) — réutilisable librement.
- **Rig & animations 100 % maison** — **aucune licence tierce** : armature **manuelle naga** (51 os —
  `root`, chaîne de queue `tail_00..05` pour la reptation, buste `spine→chest→neck→head`, 2 bras
  `shoulder→upper_arm→forearm→hand`, et **10 serpents de chevelure** `hair_00..09` à 3 segments chacun
  `_a/_b/_c` pour la courbure — hybride que ni Mixamo (biped à jambes) ni Mesh2Motion ne savent rigger),
  poids assignés par région (zones anatomiques) puis lissés, et **3 clips procéduraux** générés par script
  (Idle queue + serpents qui ondulent + buste qui respire / Walk onde de reptation queue→pointe + serpents
  ondulants / Attack regard pétrifiant en 2 temps synchronisés sur la tête : tête basse → serpents
  enveloppent/couvrent le visage ; tête haute → serpents projetés vers l'avant dans l'axe du regard).
  Entièrement libre.
- **Mains-griffes** (2026-06-18) : les anciennes mains (masse sphérique « paume » surmontée de pointes)
  ont été remplacées par des **mains réduites à des griffes** (4 doigts griffus recourbés + un ergot,
  par main), modélisées from scratch dans Blender, raccordées au poignet (matériau `MeduBronze`) et
  skinnées sur les os `hand_R`/`hand_L` (dégradé hand↔forearm au poignet). Libre.
- **Fix timing serpents** (2026-06-18) : sur le clip Attack, suppression de la keyframe de retract f20
  des os de chevelure (rebond bas→haut→bas) → le redressement des serpents est **monotone**, « d'un
  coup ». **Sync sur la tête** (2026-06-18) : la tête commence sa remontée à **f19** (pic de tilt
  `head`/`neck`) et fouette à f23 ; le redressement des serpents, qui démarrait trop tard (pic de
  couverture poussé à f23), a été **recalé pour démarrer à f19 EN MÊME TEMPS que la tête** — pic de
  couverture conservé à f19, puis remontée en synchronie (f23≈30 %, f25≈15 %, f29≈4 %, f38≈1 % du pic).
  Anim 100 % maison, libre.
- Source mesh : `sources/olympe/gorgone/meduse_body.fbx/glb` (corps nu).

### `olympe/creatures/cyclope.glb` — Cyclope d'Olympe (Berger, rang Mortel)
- **Mesh** : modélisé from scratch dans Blender (géant trapu mono-œil) — réutilisable librement.
- **Rig & animations** (Idle / Walk / Attack) : **Mixamo** (Adobe) — libre **dans un jeu**, **pas CC0**.
- Sources : `sources/olympe/cyclope/cyclope_body.fbx/glb` + `Cyclope Idle/Walking/Attack.fbx` (clips bruts).

### `olympe/creatures/gigas.glb` — Cyclope Artisan (gastérocheire, rang Mythique de `oly_geant`)
- **Corps** : EXACTEMENT le mesh du Cyclope mortel (`cyclope.glb`) réutilisé, augmenté d'ajouts « maçon
  bâtisseur » modélisés from scratch dans Blender — réutilisables librement — et skinnés aux os Mixamo :
  tablier de cuir (Hips/Spine), sangles de carrier croisées (Spine1/Spine2), maillet de tailleur sanglé
  dans le dos (Spine1/Spine2), avant-bras bandés (Left/RightForeArm), peau teintée poussière gris-ocre,
  mono-œil conservé.
- **Animations** (Idle / Walk / Attack) : celles du **Gigas** (Mixamo, Adobe — libre **dans un jeu**,
  **pas CC0**) — mêmes 33 os Mixamo que le Cyclope, donc transfert direct des actions du Gigas sur
  l'armature du Cyclope via pistes NLA. Réexporté **en place** dans `gigas.glb` (l'url du rang n'a pas
  changé ; le nom de fichier est conservé car les anims restent celles du Gigas).
- Sources d'anim brutes : `sources/olympe/cyclope/gigas/` (`Gigas idle/Gigas Walk/Giga attack.fbx`).

### `olympe/creatures/titan.glb` — Cyclope Ouranien (forgeron de la foudre, rang Légendaire de `oly_geant`)
- **Corps** : EXACTEMENT le mesh du Cyclope mortel (`cyclope.glb`) réutilisé, augmenté d'ajouts « forgeron
  de la foudre » modélisés from scratch dans Blender — réutilisables librement — et skinnés aux os Mixamo :
  tablier de cuir + garniture/rivets de bronze (Hips/Spine/Spine1), brassards de bronze martelé
  (Left/RightForeArm), jambières de bronze (Left/RightLeg), braises/étincelles émissives sur épaules +
  tablier (Spine2/Shoulders/Hips), **éclair gravé incandescent** sur le tablier (Spine/Hips), **mono-œil
  INCANDESCENT** bleu-blanc d'orage (slots Iris/Pupil rendus émissifs, mono-œil conservé). Métaux à
  metallic bas (≤0.15) pour ne pas rendre noir sans envmap.
- **Animations** (Idle / Walk / Attack / **Throw**) : celles du **Titan** + le geste **Catapulter**
  (`Throw`), toutes Mixamo (Adobe — libre **dans un jeu**, **pas CC0**) — mêmes 33 os Mixamo que le
  Cyclope, donc transfert direct des actions sur l'armature du Cyclope via pistes NLA. Réexporté
  **en place** dans `titan.glb` (l'url du rang n'a pas changé ; le nom de fichier est conservé car les
  anims restent celles du Titan).
- **`Throw` (« Catapulter »)** : geste de jet à grande amplitude (capacité divine du Cyclope Ouranien).
  Réexporté **EN PLACE** (root-motion horizontal annulé : Hips loc.x/loc.z figés frame-1, bob vertical
  conservé — l'avance est pilotée par la sim). Clip 2,800 s (84 keys @ 30 fps), release ≈ 0,58.
- Sources d'anim brutes : `sources/olympe/cyclope/titan/` (`Titan Idle/Titan Walk/Titan Attack.fbx`) +
  `sources/olympe/cyclope/Cyclope_Ouranien_Throw_In.fbx` (clip Catapulter, Mixamo).

### `asgard/creatures/*.glb` — 6 créatures Mortelles d'Asgard

Les **6 corps** d'Asgard (`sources/asgard/<id>/<id>_body.{fbx,glb}`) sont **modélisés from scratch dans
Blender** — réutilisables librement. Le **rig ET les animations sont 100 % maison** : armatures posées
en bpy (pas d'auto-rigger en ligne), auto-weights heat-map, puis clips **keyframés à la main** (Idle /
Walk(+Fly/Run) / Attack) poussés sur pistes **NLA** → 3 clips glTF. **Aucune licence tierce** (ni Mixamo
ni Mesh2Motion) — tout est original.

| Fichier | Rôle | Rig maison | Clips (idle · walk · attack) | Anatomie animée |
|---|---|---|---|---|
| `berserker.glb` | Raider (melee) | **remplacé en 2026-12**, cf. « Raider d’Asgard » plus haut | Idle · **Walk** · **Attack** · Death | hache barbue et bouclier rond ; armé large puis coup en diagonale plongeante |
| `loup.glb` | Loup (fast) | **remplacé en 2026-12**, cf. « Loup d’Asgard » plus haut | Idle · **Walk** (galop) · **Attack** · Death | halètement ; galop rotatoire ; bond et morsure avec secousse de tête |
| `troll.glb` | Troll (heavy) | **remplacé en 2026-12**, cf. « Troll d’Asgard » plus haut | Idle · **Walk** · **Attack** · Death | gourdin sur l’épaule, démarche chaloupée ; gourdin levé puis écrasé |
| `corbeau.glb` | Corbeau (flyer) | **remplacé en 2026-12**, cf. « Corbeau d’Asgard » plus haut | Idle · **Walk** (vol) · **Attack** · Death | vol stationnaire, tête stable ; piqué, coup de bec et lâcher ; chute en vrille |
| `draugr.glb` | Draugr (tank) | **remplacé en 2026-12**, cf. « Draugr d’Asgard » plus haut | Idle · **Walk** · **Attack** · Death | épée ébréchée et bouclier fendu ; jambe traînée, coup vertical qui reste planté |
| `serpent.glb` | Serpent (aoe) | chaîne épine 15 segments (tail→tête) + os de tête | Idle · **Walk** · **Attack** | reptation par ondulation latérale ; recul/coil → frappe avant |

(Convention orientation : meshes face −Y → +Z en glTF ; `faceOffset 0` en jeu. rest-bbox **fiable**
puisque rig maison → `height`/`scale` explicites dans `js3d/models.js`.)

### `khemet/creatures/*.glb` — créatures de Khemet (refonte 7 lignées en cours)

Les **6 corps** de Khemet (`sources/khemet/<id>/<id>_body.{fbx,glb}`) sont **modélisés from scratch dans
Blender** — réutilisables librement. Le **rig ET les animations sont 100 % maison** : armatures posées
en bpy (pas d'auto-rigger en ligne), poids automatiques **heat-map** (ou **enveloppes** pour les ailes
fines du héron, **ou poids géométriques par distance-à-la-chaîne-d'os** pour les ailes/queue de l'aigle —
chaque aile pesée uniquement sur sa propre chaîne, pas de bave inter-aile), puis clips **keyframés à la main** (Idle / Walk / Attack)
poussés sur pistes **NLA** → 3 clips glTF. **Aucune licence tierce** (ni Mixamo ni Mesh2Motion).

| Fichier | Rôle | Rig maison | Clips (idle · walk · attack) | Anatomie animée |
|---|---|---|---|---|
| `soldat_montou.glb` | Soldat de Khemet, Conscrit (tank) | **remplacé en 2026-12**, cf. « Soldat de Khemet » plus haut : armature maison 31 os | Idle · **Walk** · **Attack** · Death | fantassin égyptien, lance tenue par-dessous et bouclier de peau ; sentinelle, pas martial, **estoc de lance** avec fente |
| `momie.glb` | Chaouabti (legacy, **non branché**) | biped (hips→spine→chest→cou→tête, 2 bras, 2 jambes) | Idle · **Walk** · **Attack** | figurine funéraire raide ; **plus utilisé en jeu** depuis la refonte Embaumé→Montou (reste sur disque, réutilisable) |
| `chacal.glb` | Chacal du désert (fast) | **remplacé le 2026-12-21** : corps généré par IA (voir plus haut), armature maison 32 os aux noms du Loup d’Asgard | Idle · **Walk** · **Attack** · Death | chacal du désert aux grandes oreilles ; galop rotatoire ; **morsure** après un bond, gueule qui s’ouvre |
| `lion.glb` | Lion (tank) | quadrupède (épine + 4 pattes 3 segments + queue, crinière) | Idle · **Walk** · **Attack** | félin massif ; démarche souple + flick de queue ; bond/coup de patte |
| `cobra.glb` | Cobra cracheur (`khe_serpent` **Mortel**) | chaîne épine root + spine00-09 + head (11 os) sur la VRAIE centerline, anims pilotées **axes-monde** | Idle · **Walk** · **Attack** | corps/tête/queue/rig/anims **d'origine** intacts ; **SEULE la coiffe** a été **arrondie localement** (plaque carrée → éventail arrondi, galbe type Uræus) — édition géométrique du seul cadre du capuchon (`round_cobra_hood.py`), pas de reconstruction ; oscillation hypnotique (Idle) ; reptation onde latérale (Walk) ; recul/coil → **frappe avant** (gueule menée) (Attack) |
| `uraeus.glb` | Uræus (`khe_serpent` **Mythique**) | chaîne épine root + spine00-09 + head (11 os) sur la VRAIE centerline, anims **axes-monde** | Idle · **Walk** · **Attack** | **cobra ROYAL** dressé : capuchon en éventail arrondi, **disque solaire** couronnant la tête, bande d'or + collier de lapis, marque de capuchon en lapis, **queue effilée** ; oscillation hypnotique du buste (Idle) ; reptation **onde latérale voyageuse**, buste dressé (Walk) ; recul → **frappe/crachat de venin projeté vers l'avant** (Attack) |
| `apophis.glb` | Apophis (`khe_serpent` **Légendaire**) | chaîne épine root + spine00-12 + head (14 os) sur la VRAIE centerline, anims **axes-monde** | Idle · **Walk** · **Attack** | **serpent GÉANT du chaos** : long corps épais en plusieurs ondulations au sol, écailles sombres + **marques de braise**, tête redoutable (gueule, crochets, **yeux ardents**, cornes du chaos) ; ondulation/respiration du corps lové (Idle) ; **reptation serpentine ample** (onde voyageuse sur tout le corps) (Walk) ; l'avant du corps se cabre puis **plonge tête en avant** — morsure colossale/envenimation (Attack) |
| `heron.glb` | Héron sacré (flyer) | ailé (corps/cou S/tête/bec + 2 ailes 2 segments + 2 pattes + queue) | Idle · **Walk** · **Attack** | **flyer** posé en l'air ; vol stationnaire (flutter+cou) / battement complet ; coup de bec en piqué |
| `aigle.glb` | Aigle solaire de Rê (flyer) | ailé (corps/cou/tête-bec crochu + **2 ailes 3 segments** + 2 pattes/serres + queue en éventail + disque solaire de Rê), 19 os | Idle · **Walk** · **Attack** | **flyer** posé en l'air (rapace doré/ambré, disque solaire émissif couronnant la tête) ; vol stationnaire (flutter lent + sway cou/queue + bob) / battement complet (glisse avant) ; **Éclair solaire** : piqué — ailes ramenées en flèche, corps qui pique avant-bas, bec qui plonge, serres projetées en avant |
| `scarabee.glb` | Essaim de scarabées (fast) | biped (silhouette humanoïde de la nuée, SwarmCore) | Idle · **Walk** · **Attack** | nuée qui « bout » (micro-tremblements) ; scuttle saccadé véloce ; surge/charge engloutissante |
| `leopard.glb` | **Léopard du Nil** (`khe_serpopard` **Mortel**) | quadrupède félin (root→spine→chest→neck→head→snout + jaw + 4 pattes thigh/shin/paw + tail1/tail2), 21 os | Idle · **Walk** · **Attack** | **vrai grand félin tacheté** : corps svelte/musclé, **cou de longueur normale** (PAS serpentin), tête féline (museau court, oreilles RONDES, crocs), 4 pattes digitigrades + coussinets, longue queue à pointe sombre, pelage **fauve/or à rosettes** sombres, fin collier d'or « du Nil » ; respiration féline + queue qui fouette + tête vivante (Idle) ; **prowl** félin souple, dos qui ondule, queue (Walk) ; **bond/coup de griffe + morsure** : coil → SPRING avant (pattes avant projetées) → SNAP (Attack) |
| `lion_serpent.glb` | **Lion à queue de serpent** (`khe_serpopard` **Mythique**) | quadrupède félin (root→spine→chest→neck→head→snout + jaw + 4 pattes thigh/shin/paw) + **chaîne de QUEUE-SERPENT 8 os** (snake01..07 + snakeHead), 27 os | Idle · **Walk** · **Attack** | **chimère lion + serpent** : lion noble (corps musclé, **crinière dorée** frangeant tête/cou/poitrail, grosse tête de lion museau court + crocs, 4 pattes puissantes, pelage fauve, touche d'or « du Nil ») dont la **QUEUE est un SERPENT** écailleux vert prolongeant la croupe et se terminant par une **tête de cobra** (capuchon, crochets, yeux à fente ambrés, langue fourchue rouge) ; lion qui respire + **queue-serpent qui siffle/ondule** (Idle) ; prowl félin + queue qui fouette avec la foulée (Walk) ; **DOUBLE menace** — le lion bondit/mord ET la **queue-serpent se cabre puis frappe vers l'avant par-dessus le dos** : coil (lion accroupi + serpent cabré) → SPRING + serpent au pic → DOUBLE STRIKE (gueule du lion + plongée du serpent) (Attack) |
| `serpopard.glb` | Serpopard au cou serpentin (base prédynastique — *non référencé en jeu*) | quadrupède (tronc root→spine→chest + 4 pattes 2 segments + queue 4 os) + **chaîne de COU serpentin 6 os** + tête | Idle · **Walk** · **Attack** | léopard du Nil au **long cou serpentin** (art prédynastique) ; cou ondule (Idle) ; démarche féline + cou (Walk) ; **Enlacement mortel** : cou se cabre/coil en arrière → plonge/mord vers l'avant (Attack). **Conservé sur disque, non branché** (la lignée utilise désormais `serpopard_myth.glb` pour le rang **Légendaire**) |
| `scorpion.glb` | Scorpion (aoe poison) | arthropode (corps root/spine + **chaîne de QUEUE 7 segments + dard** + bras/pinces L/R 3 os + **8 pattes** fémur/tibia), 34 os | Idle · **Walk** · **Attack** | scorpion de désert (chitine sombre, dard ambré) ; pattes/pinces qui frémissent + queue qui oscille, **dard relevé menaçant** (Idle) ; **scuttle** (alternance tétrapode des 8 pattes) + queue qui se balance (Walk) ; **Piqûre venimeuse** : la queue se cabre en arrière puis claque vers l'avant par-dessus la tête, dard plongeant ; pinces s'ouvrent puis se referment (Attack) |
| `sobek.glb` | Sobek (heavy/siège) | reptile (épine root→spine1/2→neck→head→snout + **MÂCHOIRE mobile** + 4 pattes 2 os sprawled + **chaîne de QUEUE 6 segments**), 21 os | Idle · **Walk** · **Attack** | crocodile du Nil **massif** (long museau denté, **dos cuirassé** d'ostéodermes, queue épaisse effilée, yeux ambrés surélevés) ≈3,0 m de long ; respiration + queue qui oscille + gueule entrouverte (Idle) ; démarche basse de croco (pattes écartées en gait diagonal) + **ondulation latérale en S de la queue** (Walk) ; **morsure/charge** : armé (gueule s'ouvre, corps coilé) → LUNGE avant + gape max → **SNAP** (claquement de gueule + tête plongeante + coup de queue) (Attack) |

(Convention orientation : meshes face −Y → +Z en glTF ; `faceOffset 0` en jeu (tête vers +X camp gauche,
vérifié vue de dessus). rest-bbox **fiable** (rig maison) → `height`/`scale` explicites dans
`js3d/models.js`. Héron posé en vol via `yOffset 1.3`.)

Le **Léopard du Nil** (juin, rang Mortel de `khe_serpopard` — **remplace** l'usage abusif de
`serpopard.glb` au cou serpentin pour ce rang) est **modélisé + riggé + animé from scratch en bpy
headless** (`sources/khemet/serpopard/leopard_build.py` → `leopard_rig_work.blend`) — réutilisable
librement, **aucune licence tierce**. C'est un **vrai grand félin** (corps de léopard, cou de longueur
normale, tête féline, 4 pattes, longue queue, pelage fauve à **rosettes**, fin collier d'or « du Nil »).
Rig quadrupède félin maison (21 os) ; **positionnement os↔corps évalué en Python** (colonne + cou + tête
+ queue sur la centerline X≈0, 4 pattes thigh→shin→paw du bon côté). **Skin par calcul géométrique**
(distance à la chaîne d'os, blend doux uniquement entre os voisins de la même chaîne, **0 vertex
sous-pesé**) — validé **à l'œil** au rendu moteur sur postures extrêmes (prowl, bond/SPRING, SNAP) :
pas de palmure inter-pattes ni de peau tirée. Idle/Walk/Attack en os **QUATERNION** + force-sampling.

Le **Lion à queue de serpent** (juin, rang **Mythique** de `khe_serpopard`) est **modélisé + riggé +
animé from scratch en bpy headless** (`sources/khemet/serpopard/lion_serpent_build.py` →
`lion_serpent_rig_work.blend`) — réutilisable librement, **aucune licence tierce**. **Chimère** : lion
mâle noble (corps musclé, **crinière dorée**, tête/crocs de lion, 4 pattes, pelage fauve, touche d'or
« du Nil ») dont la **queue est un serpent** vert écailleux se terminant par une **tête de cobra**
(capuchon, crochets, langue fourchue). Rig quadrupède félin maison + **chaîne de queue-serpent 8 os**
(snake01..07 + snakeHead) ; **positionnement os↔corps évalué en Python** (colonne + cou + tête +
chaîne-serpent sur la centerline X≈0, chaîne-serpent posée sur la **VRAIE centerline du tube** : max
dist os↔centerline **0.0000**, 4 pattes du bon côté). **Skin par calcul géométrique** (distance à la
chaîne d'os ; queue-serpent skinnée **par segment** comme les cheveux-serpents de Méduse — chaque vertex
au segment-os le plus proche, blend doux uniquement entre os voisins de la même chaîne, **pas de bave** ;
**0 vertex sous-pesé**, 0 os de la chaîne-serpent vide). Validé **à l'œil** au rendu moteur sur les 6
postures (côtés + dessus + dos) et sur les frames extrêmes des 3 clips : la queue-serpent **vit**
(ondule en Idle/Walk, se cabre puis frappe vers l'avant en Attack) sans peau tirée ni détache. Idle/Walk/
Attack en os **QUATERNION** + force-sampling, exportés en NLA. Gradation de taille **vérifiée au rendu
moteur** (final = `height` × RANK_SCALE) : Léopard ≈1,15 m < Lion à queue de serpent ≈2,11 m < Serpopard
≈3,65 m.

Le **Serpopard** (juin, refonte 7-lignées Khemet) est **modélisé + riggé + animé from scratch en bpy
headless** (`sources/khemet/serpopard/serpopard_rig_work.blend`) — réutilisable librement, **aucune
licence tierce**. Le **long cou serpentin** (appendice fin multi-os) est skinné par **distance à la
chaîne d'os, sans bave inter-segment** (chaque vertex au segment-os le plus proche ; blend doux
uniquement entre os voisins de la **même** chaîne) → pas de palmure/peau tirée, validé **à l'œil** sur
les postures extrêmes de l'attaque (coil arrière + plongée). Mesh **étanche** : 0 bord ouvert, 0
non-manifold (vérifié sur le `.blend`).

Le **Scorpion** (juin, refonte 7-lignées Khemet — lignée poison/zone de Serket : Scorpion noir →
Scorpion géant de Serket → Serket) est **modélisé + riggé + animé from scratch en bpy headless**
(`sources/khemet/scorpion/scorpion_rig_work.blend`) — réutilisable librement, **aucune licence tierce**.
Corps segmenté (céphalothorax + abdomen), **2 pinces** sur bras articulés, **8 pattes** splayées au sol,
**queue segmentée recourbée** se terminant par un **dard ambré**. Armature maison **34 os** (corps +
**chaîne de queue 7 segments + dard** + bras/pinces L/R + 8 pattes fémur/tibia). La **queue fine
multi-segments** est skinnée par **distance au segment d'os avec gating anatomique** (chaque vertex à la
chaîne la plus proche ; blend doux uniquement entre os voisins de la **même** chaîne) → pas de palmure ni
de bave queue↔corps, validé **à l'œil** au rendu moteur sur les frames extrêmes de l'attaque (cabré
arrière + frappe avant). ~5 100 triangles (décimation légère). Orientation face −Y → +Z en glTF,
`faceOffset 0`, `scale 1.15` (~1,7 m de long), posé pieds à z=0 (vérifié en rendu in-engine, minY 0).

Le **Sobek** (juin, refonte 7-lignées Khemet — lignée lourd/siège : Crocodile du Nil → Crocodile sacré
de Sobek → Sobek) est **modélisé + riggé + animé from scratch en bpy headless**
(`sources/khemet/sobek/sobek_rig_work.blend`, script `sobek_build.py`) — réutilisable librement, **aucune
licence tierce**. **Crocodile du Nil massif** : long museau à mâchoires dentées, **dos cuirassé** (rangées
d'ostéodermes/scutes en relief), corps trapu bas, **4 pattes courtes écartées** (sprawl), **longue queue
épaisse** qui s'effile, yeux ambrés surélevés. Armature maison **21 os** : épine
(root→spine1→spine2→neck→head→snout) + **mâchoire mobile** (jaw, îlot pesé à 100 %) + 4 pattes
(cuisse/tibia) + **chaîne de queue 6 segments**. La **queue** et la **mâchoire** sont skinnées par
**distance au segment d'os avec gating par région** (chaque vertex à la chaîne la plus proche ; blend doux
uniquement entre os voisins de la **même** chaîne) → pas de palmure ni de bave queue↔corps↔pattes, validé
**à l'œil** au rendu **moteur** (in-engine three.js) sur les frames extrêmes de l'attaque (gape max + snap
plongeant) et l'ondulation latérale de la queue au Walk. ~6 600 triangles. Orientation face −Y → +Z en
glTF, `faceOffset 0`, `scale 0.82` (≈3,0 m de long, créature de siège), posé ventre/pattes à z=0 (vérifié
en rendu in-engine, minY 0). Mouvement **vérifié dans le binaire glTF** (10/17/16 canaux animés sur
Idle/Walk/Attack).

Toute la lignée Serpent `khe_serpent` — **Cobra cracheur** (Mortel, `cobra.glb`), **Uræus** (Mythique,
`uraeus.glb`), **Apophis** (Légendaire, `apophis.glb`) — est **modélisée + riggée + animée from
scratch en bpy headless** (`sources/khemet/serpent/{cobra,uraeus,apophis}_rig_work.blend` + scripts
`serpent_lib.py` / `build_uraeus.py` / `build_apophis.py` / `rig_serpent.py` +
`{uraeus,apophis}_body.{fbx,glb}`) — réutilisable librement, **aucune licence tierce**. ⚠️ Le **Cobra
Mortel** (`cobra.glb`) est le modèle **d'origine** (corps/rig/anims inchangés) dont **seule la coiffe** a
été arrondie a posteriori (`round_cobra_hood.py` : import du backup d'origine → soudure → remap de
l'outline carré du capuchon sur une ellipse) ; le rebuild from-scratch (`build_cobra.py`,
`cobra_body.{fbx,glb}`) a été **abandonné/supprimé**. Mesh
**procédural** : tube balayé le long d'une courbe-centerline 3D (sphères/cylindres pour la tête, les
yeux, les crochets, le disque solaire/cornes ; capuchon = **éventail arrondi** `hood_width/hood_depth`),
bevel léger + shade_flat ; queue **effilée en pointe** (rayon pincé sur la pointe). Rig **chaîne d'épine
maison** (`root` + `spineNN` + `head`) posée sur la **vraie centerline** (sidecar JSON écrit par le
build, recalé au mesh finalisé). **Polish juin (rig)** : les clips ne sont plus pilotés sur les axes
bone-locaux (un `align_roll(world X)` forcé cassait l'ondulation sur la colonne dressée → flexion
avant/arrière au lieu de latérale) mais autour d'**axes-monde constants** convertis dans le repère de
repos de chaque os (`q_local = B⁻¹·q_world·B`) : **slither latéral autour de +Z monde**, **frappe avant
autour de +X monde** — correct sur tout os (coil à plat ou colonne dressée). Walk = **sinusoïde
voyageuse** (déphasage base→pointe, amplitude croissante vers la pointe), boucle propre ; Attack = recul
puis **frappe violente vers l'avant** (profil Cobra) sur Uræus + Apophis. Skinning **géométrique par
segment d'os** (chaque vertex 100 % sur le segment le plus proche, blend doux entre voisins) → pas de
bave (0 vertex de queue pesé sur un os non-queue). Clips keyframés exportés en **NLA** (POSE, QUATERNION,
force-sampling, armature visible+sélectionnée). **Gradation de taille** : Cobra H≈1,5 < **Uræus** H≈2,75
< **Apophis** H≈3,7 (cobra d'origine **9 563 tris/4 mat.** — coiffe arrondie sans changer le nb de tris ;
uræus ≈3 058 tris/7 mat., apophis ≈3 044 tris/6 mat.). Orientation face −Y → +Z en glTF, `faceOffset 0`. Mouvement **vérifié dans le binaire**
(3 clips animés chacun, `inspect-glb`) et au rendu (Walk onde de queue voyageuse, Attack recul→avant).

Le **Soldat de Montou** (`soldat_montou.glb`, lignée tank Khemet : Conscrit → Medjaÿ → Montou, dieu-faucon de la
guerre) avait remplacé en juin l'ancien Embaumé (`khe_embaume`←`momie.glb`, désormais orphelin et non branché).
Sa première version (maillage maison greffé sur le rig Mixamo de l'Hoplite) a été **remplacée le 2026-12-19**
par un modèle entièrement maison : maillage, armature et animations, sans Mixamo. Voir « Soldat de Khemet »
en tête de ce fichier et `docs/12` « Cas du Soldat de Montou ».

**Rangs Mythique + Légendaire des 6 autres lignées Khemet (juin)** — modélisés/riggés/skinnés/animés
from scratch en bpy headless, branchés en `ranks.{mythique,legendaire}` :
- **Serpopard** (lignée recâblée juin) : `lion_serpent.glb` (**Lion à queue de serpent**, Mythique, rig maison) · `serpopard_myth.glb` (**Serpopard** au cou serpentin, Légendaire, rig maison, recalibré `height` 2.4→2.15 ; **palette « légendaire » ravivée** juin — pelage honey-gold saturé, regalia d'or brillante + lapis électrique + cornaline vive, légère émissive sur or/lapis/cornaline/yeux pour une aura divine ; géométrie/rig/anims **inchangés**). L'ancien Légendaire `mafdet.glb` (déesse féline) **sort de la lignée** — conservé sur disque, **non branché**.
- **Scorpion** : `scorpion_myth.glb` (scorpion géant doré, rig maison) · `serket.glb` (déesse-scorpion).
- **Sobek** : `crocodile_sacre.glb` (croco sacré, rig maison) · `sobek_dieu.glb` (dieu-crocodile).
- **Aigle** : `aigle_solaire.glb` (aigle solaire, rig ailé maison) · `horus.glb` (dieu-faucon).
- **Chacal** : `gardien_anubis.glb` (chacal sacré, rig maison) · `anubis.glb` (dieu à tête de chacal).
- **Montou** : `medjay.glb` (guerrier d'élite) · `montou.glb` (dieu-faucon de la guerre).
Skinning **géométrique** (poids par distance à la chaîne d'os, évalués Python) ; accessoires (sceptres,
coiffes, regalia) pesés 100 % sur leur os porteur ; gradation de taille Mortel < Mythique < Légendaire.
⚠️ **Licence** : **meshes maison libres** ; les **déités anthropomorphes** (Mafdet, Serket, Sobek,
Horus, Anubis, Montou) et **Medjaÿ** réutilisent le **rig humanoïde Mixamo (Adobe)** — **libres dans le
jeu**, FBX bruts non redistribuables hors-jeu (idem Hoplite). Les modèles à rig maison (serpopard_myth,
scorpion_myth, crocodile_sacre, gardien_anubis, aigle_solaire) sont 100 % libres, aucune licence tierce.

### `svarga/creatures/*.glb` — 6 créatures Mortelles de Svarga (clôt les 18 Mortels non-Olympe)

Les **6 corps** de Svarga (`sources/svarga/<id>/<id>_body.{fbx,glb}`) sont **modélisés from scratch dans
Blender** — réutilisables librement. Le **rig ET les animations sont 100 % maison** : armatures
paramétrées en bpy (pas d'auto-rigger en ligne), **skinning déterministe par région anatomique** (la
heat-map se révélait peu fiable sur ces corps low-poly « blocky » — elle aspirait le torse vers la tête ;
poids assignés par distance segment-os **gatée par région** avec blend aux articulations), puis clips
**keyframés à la main** (Idle / Walk / Attack, **Fly** pour le Garuda) poussés sur pistes **NLA** → 3
clips glTF. **Aucune licence tierce** (ni Mixamo ni Mesh2Motion). `remove_doubles` sur le mesh importé
**avant** skinning (les GLB sources dédoublent les sommets).

| Fichier | Clé jeu / Rôle | Rig maison | Clips (idle · walk · attack) | Anatomie animée |
|---|---|---|---|---|
| `naga.glb` | `sva_naga` (ranged) | biped (le mesh a 2 jambes + coiffe-capuchon de cobra ; PAS de queue) | Idle · **Walk** · **Attack** | humanoïde serpentin ; bras au repos, respiration ; incantation (bras rassemblés → projection avant) ; capuchon pesé sur la tête |
| `suparna.glb` | `sva_garuda` (flyer) | ailé (corps Y + cou/tête-bec + 2 ailes 3 segments + 2 pattes + queue) | Idle · **Fly** · **Attack** | **flyer** posé en l'air ; vol stationnaire (flutter, pattes repliées) / battement complet up-down ; piqué (ailes en arrière, bec/serres en avant) |
| `rakshasa.glb` | `sva_rakshasa` (melee) | biped (cornes, crocs, griffes ; carrure imposante) | Idle · **Walk** · **Attack** | démon trapu ; démarche lourde ; **double griffade** (2 bras qui raclent en arc avant) |
| `vanara.glb` | `sva_vanara` (fast) | biped + chaîne de queue (3 os) | Idle · **Walk** · **Attack** | homme-singe agile ; stride bondissant + balancement des bras ; lunge poing en avant ; queue qui ondule (île de queue rapprochée du dos avant rig) |
| `elephant.glb` | `sva_elephant` (heavy) | quadrupède (épine back→front + 4 pattes + **chaîne de trompe** 3 os + queue ; howdah/bannière pesés sur l'épine) | Idle · **Walk** · **Attack** | éléphant de guerre massif ; gait diagonal lent ; **coup de trompe** (recul/armé → claquement avant-bas) |
| `kinnara.glb` | `sva_gandharva` (ranged) | biped (ailes/ornements d'or aux épaules) | Idle · **Walk** · **Attack** | musicien céleste ailé ; posture gracieuse ; incantation (mains rassemblées → projection avant) ; ailes semi-déployées qui flottent |

(Mêmes conventions que ci-dessus : meshes face −Y → +Z en glTF, `faceOffset 0` (face/trompe/bec vers +X
camp gauche, vérifié vue de dessus avec repère +X). rest-bbox **fiable** → `height`/`scale` explicites.
Suparna (Garuda) posé en vol via `yOffset 1.3`. Tailles finales : Naga ≈2.3 m, Suparna ≈1.3 m haut
(envergure ≈2.9 m, en vol), Rakshasa ≈2.7 m, Vanara ≈1.9 m, Éléphant ≈3.8 m haut / ≈3.6 m long (le plus
massif), Kinnara ≈2.3 m.)

### `olympe/buildings/*.glb` — 8 bâtiments d'Olympe
Parthénon, Gymnase, Bois sacré d'Artémis, Chenil de guerre, Marais de Lerne, Forge des Cyclopes,
Antre des Gorgones, Colonne de bronze. **Modélisés from scratch dans Blender** — aucune licence tierce.

### Tours de défense des quatre factions — 12 modèles (refonte du 2026-12-22)
**Modèles maison procéduraux** (Blender headless, kits `sources/<faction>/buildings/`), libres, aucun asset tiers.
Statiques, sans texture, base à z = 0. Un modèle par palier de rang, branché dans `BUILDING_MODELS.<faction>_tour`.

| Palier (hauteur) | Olympe | Asgard | Khemet | Svarga |
|---|---|---|---|---|
| Rangs 1-2 (3,6) | `colonne_bronze.glb` | `veille_heimdall.glb` | `sphinx_criosphinx.glb` | `vajra_stupa.glb` |
| Rangs 3-6 (4,1) | `colonne_bronze_mythique.glb` | `veille_heimdall_mythique.glb` | `sphinx_hieracosphinx.glb` | `vajra_stupa_mythique.glb` |
| Rang 7 (4,4) | `colonne_bronze_legendaire.glb` | `veille_heimdall_legendaire.glb` | `sphinx_androsphinx.glb` | `vajra_stupa_legendaire.glb` |

Vignettes `ui/build-icons/{oly,asg,khe,sva}_tour.png` : rendus Blender des modèles des rangs 1-2. L'ancien script
`sources/khemet/sphinx/build_sphinx.py` (première version du Sphinx) ne sert plus.

### `khemet/buildings/{antre_serpopard,nid_serket,bassin_sobek,pic_re}.glb` — 4 demeures de recrutement Khemet
Quatre bâtiments de recrutement dédiés (un par lignée), **modélisés from scratch en bpy headless**
(Blender 4.5, script `sources/khemet/buildings/build_khe_buildings.py`, sources `.blend` du même dossier)
— **aucune licence tierce**, réutilisables librement. **Bâtiments statiques** (pas de rig ni
d'animation). Palette grès/or/lapis **partagée** avec les autres bâtiments Khemet + le Sphinx
(`Sandstone(D/L)`, `EgGold`, `Lapis`, `DarkHole`) + accents thématiques (`Chitin`/`Amber` scorpion,
`Water`/`Reed`/`CrocSkin` Nil, `FelinFur` serpopard). Modèle bâti face −Y → +Z en glTF, base à z=0 :

| Fichier | Clé / Demeure | Thème | Hauteur glTF (Y) | Tris | `height` jeu |
|---|---|---|---|---|---|
| `antre_serpopard.glb` | `khe_serpopard` — Antre du Serpopard | grotte de grès (mound + bouche d'ombre), 2 serpopards au cou serpentin gardant l'entrée | ≈2.80 | 1076 | 2.8 |
| `nid_serket.glb` | `khe_scorpion` — Nid de Serket | naos de grès surmonté d'un grand scorpion (queue lovée, dard d'ambre, pinces) | ≈4.13 | 805 | 3.0 |
| `bassin_sobek.glb` | `khe_sobek` — Bassin de Sobek | bassin d'eau du Nil + naos + roseaux/papyrus ; crocodile sacré (olive) sur la berge | ≈2.20 | 876 | 2.6 |
| `pic_re.glb` | `khe_aigle` — Pic de Rê | pic de grès effilé couronné du disque solaire d'or (uræus), aigle perché | ≈5.34 | 727 | 3.6 |
| `caserne_montou.glb` | `khe_montou` — Caserne de Montou | garnison de grès/brique crue : porte fortifiée entre 2 pylônes battus (corniche, cartouches), rempart crénelé, 2 étendards au **faucon d'or de Montou** + bannières rouges, disque solaire ailé, râteliers de lances + boucliers | ≈4.22 | 2188 | 3.0 |

Remplacent les provisoires (qui réutilisaient `enclos_sphinx`/`ruche_sacree`/repli procédural/`voliere_bennu`).
La **Caserne de Montou** (juin, script `sources/khemet/buildings/build_caserne_montou.py`, source `.blend`
+ vignette `assets/ui/build-icons/khe_montou.png`) remplace la **Nécropole** (`necropole.glb`, désormais
non branchée mais conservée sur disque) avec la refonte Embaumé→Montou — **aucune licence tierce**.

---

## Placeholders tiers (`placeholders/`)

### `RobotExpressive.glb`  (inutilisé — remplacé par le `berserker.glb` maison)
Personnage Quaternius, exemple officiel three.js. Clips **Idle / Walking / Running / Punch / Death**.
- **Auteur** : Tomás Laulhé (Quaternius) — **CC0 1.0**. **Modifications** : Don McCurdy.
- Source : <https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive>

### `Soldier.glb`  (inutilisé — remplacé par l'hoplite maison)
« Vanguard » (Mixamo), exemple three.js. Clips Idle / Walk / Run.
- ⚠️ Contenu **Mixamo (Adobe)** : libre dans un jeu, **pas CC0**. Source :
  <https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf> (`Soldier.glb`).

### `Fox.glb`  (inutilisé — test d'intégration initial)
Échantillon officiel Khronos glTF.
- **Modèle** : PixelMannen — **CC0 1.0**. **Rig & anims** (Survey/Walk/Run) : @tomkranis — **CC BY 4.0**.
  **Conversion** : @AsoboStudio & @scurest.
- Source : <https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox>
- CC BY 4.0 → **créditer** les auteurs si conservé dans le jeu distribué.
- **Zeus et Héra de la fausse ronde — générés par IA (2026-12-28).** `olympe/decor/zeus.glb` et `hera.glb` : images de concept faites par le concepteur avec Nano Banana, maillages et textures par **Hyper3D Low Poly** (`hyper3d/lowpoly/image-to-3d`, fal.ai). Yeux, paupières, bouche, formes du visage, pose et assemblage : scripts maison (`sources/decor/dieux/`).
- **Têtes de Méduse du temple d'Athéna — générées par IA (2026-12-28).** `olympe/decor/meduse_tete.glb` (deux visages vivants) et `meduse_coupee.glb`, reprise en petit dans `egide.glb` et `morceaux.glb` : concepts par **FLUX 3.1**, maillages et textures par **Hyper3D Low Poly** (fal.ai). Couleurs, crocs, cou, arrière du crâne : script maison (`sources/decor/meduse.py`, fichiers bruts dans `sources/decor/meduse_fal/`).
