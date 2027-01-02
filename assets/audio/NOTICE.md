# Audio — attributions & organisation

```
assets/audio/
  *.mp3            # thèmes musicaux (un par faction + menu), chargés via MENU_THEMES et FACTION_THEMES (js/data.js)
  sfx/   *.wav     # tonnerre (Foudre d'Olympe), chargé via SAMPLES (js/data.js)
  sfx/   *.ogg     # bruitages CC0 (UI, combat, destructions) et générés par IA (Khemet), banques SFX_BANKS (js/data.js)
  NOTICE.md
```

Les thèmes de repli des factions sans fichier, les *stings* victoire/défaite et les replis des SFX
(tant qu'un échantillon n'est pas décodé) sont **synthétisés à la volée** (WebAudio) dans l'objet
`Sound` de `js/data.js`. Voir [`docs/07`](../../docs/07-direction-artistique.md) §Audio.

---

## SFX enregistrés

### `sfx/thunder.wav` — coup de tonnerre (Foudre d'Olympe)
- **Source** : *Nosferatu thunderclap* par **Richard Humphries**, via Wikimedia Commons.
  <https://commons.wikimedia.org/wiki/File:Nosferatu_thunderclap_-_Richard_Humphries.wav>
- **Licence** : **CC BY 4.0** — <https://creativecommons.org/licenses/by/4.0/>.
  Attribution requise (présente ici) ; redistribuable, y compris commercialement.
- **Traitement maison** : extrait de la fenêtre du *crack* (≈ 3,28–6,05 s de l'original), passage en
  mono, normalisation crête et fondu de sortie ; rééchantillonné à 44,1 kHz (`audioop`, lib standard
  Python). Le clip final fait ~2,77 s. À la lecture, le moteur applique une variation de hauteur/pan
  et une version courte pour les éclairs en rafale (orage/ultime).

### `sfx/ra_beam.wav` — ancien rayon solaire (Protection de Rê, Khemet) — **plus référencé**

> Depuis le 2026-12-21 le flux de Rê joue `sfx/ra_beam.ogg` (généré, voir plus bas). Ce fichier n'est plus
> chargé par le jeu ; il reste dans le dépôt en attendant la décision de le retirer.

- **Source** : *Laser Beam* par **frosty ham**, via OpenGameArt.
  <https://opengameart.org/content/laser-beam>
- **Licence** : **CC0 1.0** (domaine public, aucune attribution requise) —
  <https://creativecommons.org/publicdomain/zero/1.0/>. Tracé ici par convention.
- **Traitement maison** : extrait d'une fenêtre soutenue (≈ 0,20–1,00 s de l'original), passage en
  mono (downmix L/R), normalisation crête (~0,97), fondu de sortie (~120 ms) puis rééchantillonné à
  44,1 kHz (`wave` + `audioop`, lib standard Python). Le clip final fait ~0,80 s, calé sur la phase
  FLUX du pouvoir (`CFG.raProtection.fluxDur`). À la lecture, le moteur applique une légère variation
  de hauteur/pan. Sert d'échantillon pour le flux solaire ; le télégraphe (charge) reste synthétisé.

### `sfx/*.ogg` — bruitages d'interface, de combat et de destruction (ajout 2026-12-15)

**Toutes ces sources sont CC0 1.0** (domaine public, aucune attribution requise —
<https://creativecommons.org/publicdomain/zero/1.0/>), téléchargées depuis **OpenGameArt.org** ; elles
sont tracées ici par convention. Licence vérifiée sur chaque page (champ « License(s) : CC0 »).

**Traitement maison, identique pour tous** (Python + numpy + libsndfile) : passage en mono, découpe
calée sur le transitoire (préroulage 4 ms), durée plafonnée (0,1–1,1 s ; 2,5 s pour l'explosion),
suppression de la queue silencieuse, fondu d'entrée 2 ms et de sortie ≤ 80 ms, normalisation
RMS ≈ -17 dBFS avec crête plafonnée à -1,5 dBFS, encodage **OGG Vorbis**. Fréquence d'origine
conservée (44,1 / 48 / 96 kHz). En jeu : variation aléatoire de hauteur (±7 %) et de volume.

| Fichier(s) | Source (fichier d'origine) | Auteur | URL |
|---|---|---|---|
| `hit_blade_1`, `hit_blade_2` | `sword_clash.2`, `.5` — *20 Sword Sound Effects (Attacks and Clashes)* | StarNinjas | <https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes> |
| `hit_blade_3`, `hit_pierce_1..3` | `sword-clash-03`, `apple-cut-01..03` — *Fantasy Sound Effects (Tinysized SFX)* | Vehicle | <https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx> |
| `hit_blade_4`, `hit_pierce_4`, `hit_bite_4`, `imp_arrow_4`, `imp_rock_1` | `qubodupImpactMetal`, `…Meat02`, `…Meat01`, `…Wood`, `…Stone` — *Impact* | Iwan « qubodup » Gabovitch | <https://opengameart.org/content/impact> |
| `hit_blunt_1..4` | `hit34`, `hit02`, `hit26`, `hit33` — *37 hits/punches* | Independent.nu (déposé par qubodup) | <https://opengameart.org/content/37-hitspunches> |
| `hit_bite_1..3`, `shot_rock_1..2`, `death_beast_1..4`, `death_monster_1..3`, `ui_select`, `ui_error`, `ui_build_1`, `ui_upgrade`, `spawn_1..2` | `NPC/beetle/bite-small{,2,3}`, `battle/swing{,2}`, `NPC/misc/wolfman`, `NPC/gutteral beast/mnstr{1,12,15}`, `NPC/giant/giant{1,4}`, `NPC/ogre/ogre3`, `interface/interface{1,6}`, `inventory/wood-small`, `inventory/coin`, `inventory/armor-light`, `inventory/chainmail1` — *RPG Sound Pack* | artisticdude | <https://opengameart.org/content/rpg-sound-pack> |
| `death_monster_4`, `death_flyer_2` | `troll_02`, `scream_01` — *80 CC0 creature SFX* | rubberduck | <https://opengameart.org/content/80-cc0-creature-sfx> |
| `death_human_2..3` | `human_06`, `human_08` — *80 CC0 creature SFX #2* | rubberduck | <https://opengameart.org/content/80-cc0-creture-sfx-2> |
| `shot_magic_1..2` | `spell_01`, `spell_02` — *80 CC0 RPG SFX* | rubberduck | <https://opengameart.org/content/80-cc0-rpg-sfx> |
| `imp_arrow_1..3`, `imp_rock_2`, `ui_build_2`, `bld_destroy_1..2`, `sanct_rubble` | `bfh1_wood_hit_01..03`, `bfh1_rock_breaking_02`, `bfh1_wood_hit_02`, `bfh1_breaking_01`, `bfh1_falling_04`, `bfh1_rock_breaking_01` — *75 CC0 breaking / falling / hit sfx* | rubberduck | <https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx> |
| `death_human_1`, `death_human_4` | `die1`, `hit4` — *5 Hit Sounds + Dying* | TinyWorlds | <https://opengameart.org/content/5-hit-sounds-dying> |
| `death_flyer_1` | `crow_caw` — *Crow caw* | zeroisnotnull | <https://opengameart.org/content/crow-caw> |
| `sanct_destroy` | *Muffled Distant Explosion* (5,1 s → 2,5 s) | NenadSimic | <https://opengameart.org/content/muffled-distant-explosion> |

### `sfx/*.ogg` générés par IA — essai Khemet (ajout 2026-12-21)

Sons **générés**, sans source tierce : modèle **ElevenLabs Sound Effects v3** appelé via **fal.ai**
(`elevenlabs/sound-effects/v3`, `prompt_influence` 0,4, sortie MP3 44,1 kHz 192 kb/s), 2 prises par son.
**Conditions d'usage commercial des sorties à vérifier** (fal.ai et ElevenLabs) avant toute diffusion
commerciale : non contrôlées au moment de l'essai. Les prises brutes et les prompts complets sont hors
dépôt (`~/MythFight/sfx-test/khemet/`, `requests.json`).

**Traitement maison** (Node : `mpg123-decoder` + `wasm-media-encoders`) : même chaîne que les CC0
ci-dessus (mono, découpe sur le transitoire avec préroulage 4 ms, queue silencieuse retirée, fondu
d'entrée 2 ms et de sortie ≤ 80 ms, RMS ≈ -17 dBFS avec crête ≤ -1,5 dBFS, OGG Vorbis 44,1 kHz).
Les deux prises de `hit_croc` étaient très faibles à la source (crête ≈ -20 dBFS, gain de +19 à +22 dB).

| Fichier(s) | Prompt (résumé) | Durée demandée |
|---|---|---|
| `ra_charge` | montée d'énergie solaire, bourdonnement scintillant jusqu'à un pic doré, sans impact | 1,2 s |
| `osiris_ward_1..2` | sort de protection : gong de bronze, bourdon éthéré, bouclier de pierre qui se verrouille | 2,5 s |
| `hit_jackal_1..2` | chacal qui attaque : grognement bref et claquement de mâchoire | 0,8 s |
| `death_jackal_1..2` | chacal mourant : jappement aigu puis gémissement | 1,2 s |
| `hit_croc_1..2` | mâchoires de crocodile qui claquent, sifflement guttural | 1,0 s |
| `death_croc_1..2` | grand crocodile mourant : mugissement grave puis long sifflement | 1,8 s |
| `shot_cobra_1..2` | cobra qui siffle puis crache son venin | 0,8 s |
| `hit_scorpion_1..2` | piqûre de scorpion géant : cliquetis de chitine puis dard | 0,7 s |
| `death_soldier_1..2` | râle de mort d'un guerrier, sans paroles | 1,0 s |
| `shot_falcon_1..2` | cri de faucon, bref et perçant (tir du Faucon de Rê) | 1,2 s |
| `shot_sphinx_1..2` | jet de lumière solaire tiré par une statue de pierre (tir du Sphinx) | 1,0 s |
| `ra_beam` (boucle) | rayon de soleil soutenu, bourdonnement chaud et grésillement de chaleur, intensité constante | 4,0 s |

Précisions sur le lot du 2026-12-21 (second passage) :

- `shot_falcon_1` : le cri n'occupe que ~0,2 s de la prise (0,23 s après découpe). `shot_falcon_2` : la prise 2
  contient deux cris ; seul le second est gardé (fenêtre 0,29–0,56 s de la source, 0,16 s après découpe), le
  premier étant tronqué par le début du fichier.
- `shot_sphinx_1` : crête forte à la source, le plafond de crête limite le gain (RMS final ≈ -27 dBFS) ;
  `shot_sphinx_2` : source très faible (crête ≈ -25 dBFS, gain de +24 dB, RMS final ≈ -23 dBFS).
- `ra_beam` : **prise 2** (la prise 1 porte une raie étroite vers 16 kHz). Traitement propre aux boucles :
  mono, corps de 3,4 s pris à partir de 0,1 s, dont les 0,4 premières secondes sont fondues-enchaînées (à
  puissance constante) avec les 0,4 s qui suivent la fin du corps, composante continue retirée, RMS ≈ -17 dBFS
  (gain de +22 dB), puis 0,15 s du corps recopiées avant et après. Fichier de 3,70 s, points de boucle à
  0,15 s et 3,55 s (`RA_BEAM_LOOP` dans `js/data.js`), OGG Vorbis 44,1 kHz qualité 6. Timbre très aigu
  (centre de gravité spectral ≈ 12 kHz).
- Second lot (prises brutes et prompts hors dépôt : `~/MythFight/sfx-test/khemet2/`, `requests.json` ; prompts
  complets dans `docs/07` §Audio), même chaîne que le premier : `hit_spear_1..2`, `hit_khopesh_1..2`,
  `hit_leopard_1..2`, `shot_sunbolt_1..2`, `imp_venom_1..2`, `imp_sunbolt_1..2`, `death_leopard_1..2`,
  `death_scorpion_1..2`, `death_cobra_1..2`, `death_falcon_1..2`, `death_god_1..2`, `death_goddess_1..2`,
  `spawn_khemet_1..2`, `build_khemet_1..2`, `bld_destroy_khemet_1..2`, `sanct_destroy_khemet_1..2`,
  `ra_on_1..2`, `ra_off_1..2`, `ra_aim_1..2`, `osiris_off_1..2`, `ra_beam_end` (41 fichiers, ≈ 0,5 Mo).
  - `ra_beam_end` : **prise 2 écartée** (grésillement constant coupé par la fin du fichier, sans extinction) ;
    la prise 1 est très faible à la source (crête ≈ -24 dBFS, gain de +22 dB).
  - Autres sources très faibles, fortement remontées : `spawn_khemet_1` (crête -26 dBFS, +24 dB),
    `build_khemet_2` (-22 dBFS, +19 dB), `death_cobra_2` (-22 dBFS, +20 dB), `imp_venom_2`, `shot_sunbolt_2`,
    `ra_off_1..2`, `ra_aim_1..2` (+9 à +12 dB).
  - La découpe de queue (seuil -40 dB sous la crête) raccourcit nettement plusieurs sons : `death_god`
    ≈ 1,0 s sur 1,76 s, `bld_destroy_khemet` 1,1–1,2 s, `sanct_destroy_khemet` 2,3–2,5 s sur 3,0 s,
    `build_khemet_1` 0,13 s (un seul choc).
- Outils de traitement (hors dépôt) : `~/MythFight/sfx-test/tools/` (`process2.js`, `build_loop.js`, `verify.js`, `seam.js`).

### À chaque bête sa voix (généré par IA, 2027-01-01)

Sons **générés**, sans source tierce : **ElevenLabs Sound Effects v3** via **fal.ai**, trois prises par son, qui alternent. Même traitement maison et même réserve d'usage commercial que ci-dessous.
Outils et prises brutes (hors dépôt) : `~/MythFight/sons-betes/` (`set.js`, `gen.js`, `prep.js`).

- `hit_serpent` : *Large snake striking: fast sharp hiss and a sudden lunge, fangs snapping into flesh with a small wet puncture, close and dry, no growl, no bark, no voice*.
- `death_serpent` : *Giant snake dying: furious hiss breaking into a long weak rattling exhale, heavy scaly coils thudding and sliding on the ground, no growl, no roar*.
- `hit_claw` : *Big feline claws swiping: fast double whoosh then a sharp ripping of thick leather and cloth, short low growl, close and dry, no dog, no bark*.
- `hit_elephant` : *War elephant attack: heavy tusks and foot slamming into armor, deep powerful thud with a short nasal snort, close and dry, no long trumpet*.
- `death_elephant` : *War elephant dying: pained falling trumpet cry, short and broken, then an enormous body collapsing with a deep ground-shaking thud*.
- `death_monkey` : *Large monkey warrior struck down: sharp high primate shriek cut short into a weak whimper, then a body falling on the ground, no human words, no dog*.
- `death_woman` : *Female warrior dying in battle: short pained gasp and low cry, then a light armored body collapsing to the ground, close and dry, no words, no echo*.

### Sons des tirs (généré par IA, 2026-12-30) — prises pas encore choisies

Sons **générés**, sans source tierce : **ElevenLabs Sound Effects v3** via **fal.ai**. Même traitement maison et même réserve d'usage commercial que ci-dessous.
**Publiés avec leurs trois prises, qui alternent** : le concepteur n'a pas encore choisi celles à garder.

- Lâcher et impact : `shot_` et `imp_` + `javelin`, `plume`, `breath`, `note`, `trait`, `spit`. Lâcher seul : `shot_bow`. Impact seul : `imp_gaze`, `imp_horn`.
- Frappes sans projectile : `beam_eye`, `sky_star`, `sky_sun`, `sky_storm`.
- `shot_bow`, `shot_spit` et `imp_spit` remplacent les fichiers CC0 de même nom, retirés du dépôt.
- Prompts, prises brutes et outils (hors dépôt) : `~/MythFight/tirs/sons/` (`set.js`, `gen.js`, `raw/`).

### Prises choisies par le concepteur (généré par IA, 2026-12-24)

Sons **générés**, sans source tierce : **ElevenLabs Sound Effects v3** via **fal.ai** (`prompt_influence` 0,4), trois
prises par son, choix fait à l'écoute. Même traitement maison (mono, découpe, RMS ≈ -17 dBFS, crête ≤ -1,5 dBFS, OGG).
**Conditions d'usage commercial des sorties à vérifier** (fal.ai et ElevenLabs) avant toute diffusion commerciale.

- Pouvoirs et capacités, une prise chacun : `mj_vol`, `mj_coup`, `thor`, `mj_plante`, `mj_retour`, `el_portes`, `el_ame`, `el_charge`, `gl_lien`,
  `gl_echo`, `gl_serre`, `vj_vritra`, `vj_coup`, `vajra`, `vj_eaux`, `ta_feu`, `ta_tambour`, `ta_final`, `ag_allume`, `ag_feu`,
  `ag_offrande`, `pe_balance`, `pe_coeur`, `pe_ammit`, `pe_machoire`, `cr_monte`, `cr_retrait`, `tsunami`, `ts_arrivee`, `cri_gorgones`,
  `petrify`, `egide`, `mur`, `win`, `lose`.
- Trois prises en alternance (`_1..3`) : `hit_pierce`, `hit_bite`, `imp_arrow`, `shot_rock`, `imp_rock`, `shot_magic`,
  `death_human`, `death_beast`, `death_monster`, `death_flyer`, `shot_horn`, `shot_bolt`, `bld_destroy`, `sanct_destroy`, `spawn`.
- La peau de l'Égide (2026-12-28), trois prises en alternance chacun : `cri_bebe`, `cri_chevre`. Outils et prises : `~/MythFight/temple-athena/sons/`.
- Le chant d'Amalthée (2026-12-29) : `ch_doum` (centre de la peau), `ch_tac` (bord), `ch_pof` (coup à côté). Rien de nouveau n'a été généré : montés à partir de prises ElevenLabs déjà générées pour le jeu (`ta_tambour_3`, `hit_blunt_2`, `hit_blunt_3`), recoupées pour que le coup parte sans délai. Les étoiles de la fin reprennent `har_tinte_olympe`.
- Le vol de Muninn (2027-01-02), rien de nouveau : il reprend `hit_pierce`, `death_human`, `death_beast`, `death_monster`, `ma_vent`, et deux autres sons générés décrits plus haut, `shot_falcon` et `death_woman`.
- Les trois autres leçons contre Odin (2027-01-02), rien de nouveau : le ciseau reprend `hit_pierce`, le pinceau `ma_vent`, les pions `ch_tac`, la rune grattée `gl_serre`.
- Le maillet d'Uppsala (2027-01-02) : `ma_coup` (le choc, quatre prises), `ma_vent` (l'élan), `ma_arrache` (le pieu sort de terre), `ma_tombe` (il retombe), trois prises chacun. Rien de nouveau n'a été généré : superposés à partir de prises ElevenLabs déjà générées pour le jeu (`hit_pierce`, `hit_blunt`, `imp_arrow`, `imp_rock`, `build`, `build_khemet`, `mj_vol`, et les couches de `mj_coup`), filtrées pour ne garder que le bois et la terre.
- L'antre de Méduse (2026-12-28) : `me_pas`, `me_grotte`, `me_viperes`, `me_souffle`, `me_torche`, trois prises chacun, toutes jouées. Boucles : `me_grotte` (0,15–12,15 s), `me_viperes`
  (0,15–4,15 s). Outils et prises : `~/MythFight/temple-athena/sons-meduse/` (`gen.js`, `prep.js`).
- La dernière scène du défi de Zeus (2026-12-30), une prise chacun, choisies sur description et mesures : `ze_vent`, `ze_gronde`, `ze_frappe` (la statue) ; version gratuite seulement : `do_lueurs`,
  `do_arrivee`, `do_derape`, `do_fume`, `do_porte`, `do_claque`, `do_moteur`, `do_roues`, `do_envol`, `do_saut`. `ze_mystere` : les cinq premières secondes d'une composition originale faite avec
  Mureka 9.5 (fal.ai). Chargés seulement quand la scène approche (`Sound.bring`). Outils et prises : `~/MythFight/zeus-sons/`.
- Évolution de rang, un chœur par palier : `evolve_mortel` (prise 1), `evolve_surnaturel` (prise 3), `evolve_divin` (prise 2). Remplacent
  `ui_evolve` (CC0), retiré du dépôt.
- Apparition de « Codex » au menu : `codex_reveal`, choisi parmi neuf prises. Prompt : *Divine reveal: tiny golden sparkles gather faster and faster with a
  quick rising harp glissando for one second, then a short luminous wordless choir chord blooms with a soft bell and fades gently, noble, warm, no drums, no words*.
  Outils et prises : `~/MythFight/sfx-test/decks/` (`gen.js`, `prep.js`, `final.js`).
- La Danse de Shiva (2027-01-02) : `ta_ta`, `ta_ki`, `ta_dhom`, `ta_talam` (deux prises en alternance), `ta_grelots`, `ta_lame`, `ta_souffle`, `ta_talon`, `ta_pilier`, `ta_flamme`, `ta_pousse` (trois prises), boucle `ta_tanpura` (0,15–6,15 s). Outils et prises :
  `~/MythFight/danse-sons/` (`gen.js`, `gen-b.js`, `gen-c.js`).
- Boucles : `mj_plante` (0,3–2,5 s), `ag_feu` (0,4–5,9 s), `cr_monte` (0,4–4,5 s). La fin du corps est fondue avec ce qui
  précède le point de départ (`POWER_LOOPS` dans `js/data.js`).
- **Remplacent les fichiers CC0 de même nom** du tableau plus haut ; `sanct_destroy`, `sanct_rubble` et les variantes `_4` de
  `hit_pierce`, `hit_bite`, `imp_arrow`, `death_human`, `death_beast`, `death_monster` sont retirés du dépôt.
- Harmonie des sphères (2026-12-26), un par ciel : `har_tinte_<ciel>` et `har_sphere_<ciel>`. `har_tinte_olympe` sonne aussi quand un brin arrive devant son anneau (« Cent bœufs la frange »). Les sphères sont compressées et limitées (RMS ≈ -12 dBFS sur la première seconde) ;
  sous le bronze de l'Olympe et la cloche de Svarga, les graves viennent d'une autre prise générée ; celle de Khemet a un grondement écourté et un tourbillon de sable sec, monté à partir de trois prises générées. Outils et prises : `~/MythFight/resonance-sons/` (`gen2.js`, `gen4.js`, `master.js`, `sable2.js`).
- `mj_coup` est un montage maison de quatre prises générées (un choc sourd, trois craquements).
- Prompts, prises brutes et outils (hors dépôt) : `~/MythFight/sfx-test/comparatif/` (`set.js`, `pouvoirs-set.js`, `raw/`, `boucles.js`).

## Musique

- `menu-theme-1.mp3`, `menu-theme-2.mp3` (thèmes de menu interchangeables, « Thème 1 » / « Thème 2 »
  dans Options), `olympe.mp3` (« L'Aube d'Olympe », faction Olympe), `asgard.mp3` (« Nordic theme »,
  faction Asgard) et les trois pistes Khemet `khemet.mp3` (« Khemet Rising »), `khemet-rising-2.mp3`
  (« Khemet Rising 2 ») et `khemet-throne.mp3` (« Throne of Khemet ») sélectionnables en jeu : thèmes
  **composés pour le projet**.
  Une faction sans fichier retombe sur un **thème procédural** (cf. `js/data.js`).

### Thèmes générés par IA du 2026-12-22 (menu, Olympe, Asgard, Svarga)

Sept pistes **générées**, sans source tierce : **Mureka 9.5** (instrumental) via **fal.ai**
(`mureka/v9.5/generate/instrumental`, sortie MP3), une prise par prompt sauf le menu (deux), fichiers non
retouchés. Les niveaux sont alignés à la lecture (`vol` dans `js/data.js`). **Conditions d'usage commercial
des sorties à vérifier** (fal.ai et Mureka) avant toute diffusion commerciale.

| Fichier | Durée | Niveau mesuré | `vol` | Prompt |
|---|---|---|---|---|
| `menu-theme-4.mp3` | 3 min 00 | -13,6 LUFS | 0,95 | *Mysterious and majestic main menu theme for a mythology game, orchestral instrumental. Slow and contemplative, around 70 BPM, D minor with modal colours. Opens on a deep low string drone and sparse harp notes, a lone wooden flute states a simple memorable melody, distant wordless choir like voices in an ancient temple, warm cellos and French horn take up the melody, soft frame drum and low bells, gradual swell to one noble luminous peak, then returns to the quiet harp and drone of the opening. Sense of ancient gods sleeping, starlight and vast ruins. Timeless, not tied to one culture. Cinematic, spacious reverb, no lyrics, no lead singer, no modern drums, no synth lead.* |
| `menu-theme-5.mp3` | 3 min 04 | -12,6 LUFS | 0,85 | même prompt, seconde prise |
| `olympe-phalanx.mp3` | 3 min 12 | -9,9 LUFS | 0,78 | *Heroic ancient Greek orchestral battle theme for a mythology strategy game, instrumental. Dorian mode, bright lyre and kithara arpeggios, double-reed aulos melody, noble French horns and trumpets, sweeping strings, bronze cymbals, marching frame drums and timpani like a phalanx on the move, distant wordless choir. Marble temples, storm light over a sacred mountain. Around 100 BPM, strong memorable melody, builds to a triumphant climax then settles back to the lyre. Cinematic, no lyrics, no lead singer, no modern drums.* |
| `asgard-fjords.mp3` | 3 min 15 | -10,2 LUFS | 0,68 | *Epic Norse orchestral battle theme for a mythology strategy game, instrumental. D minor, cold and solemn. Opens on a low bowed tagelharpa drone and bukkehorn call, bone flute, then deep war drums, nyckelharpa and hardanger fiddle melody, low male wordless humming, heavy low brass. Snowbound fjords, longships in the mist, northern lights. Around 80 BPM, slow heavy steady pulse, builds to a grave and mighty climax. Cinematic, no lyrics, no lead singer, no modern drums, no electric guitar.* |
| `asgard-shieldwall.mp3` | 2 min 53 | -9,4 LUFS | 0,62 | *Fierce Norse orchestral battle theme for a mythology strategy game, instrumental. D minor, driving and relentless. Pounding war drums and shield hits, aggressive tagelharpa ostinato, fast hardanger fiddle, war horns answering each other, low brass, wordless male choir swells. A shield wall advancing, wolves and ravens, the end of the world approaching. Around 104 BPM, memorable heroic horn melody, a short quiet break with solo lyre, then a thunderous finale. Cinematic, no lyrics, no lead singer, no modern drums, no electric guitar.* |
| `svarga-dawn.mp3` | 4 min 07 | -11,0 LUFS | 0,71 | *Majestic ancient Indian orchestral battle theme for a mythology strategy game, instrumental. Raga Bhairav colours, tanpura drone, opens with solo bansuri flute and santoor, then sitar melody, sarangi, mridangam and tabla, warm strings and noble horns. Dawn over a golden celestial palace above the clouds. Around 84 BPM, steady processional pulse, radiant and solemn, builds to a luminous climax. Cinematic, no lyrics, no chanting, no mantra, no lead singer, no modern drums, not Bollywood pop.* |
| `svarga-storm.mp3` | 3 min 30 | -10,2 LUFS | 0,65 | *Powerful ancient Indian orchestral battle theme for a mythology strategy game, instrumental. Raga Bhairav colours, tanpura drone, thunderous dhol and nagada war drums, intricate mridangam and tabla patterns, fast sitar and sarod runs, conch shell calls, shehnai melody, epic strings and low brass. Celestial chariots charging through a thunderstorm. Around 108 BPM, energetic and heroic, a short calm break with bansuri, then a blazing finale. Cinematic, no lyrics, no chanting, no mantra, no lead singer, no modern drums, not Bollywood pop.* |

### `heliopolis-1.mp3` et `heliopolis-2.mp3` — « Dawn at Heliopolis » (générés par IA, 2026-12-27)

Musique du temple d'Héliopolis, **générée** par le concepteur avec **Suno**, deux prises du même prompt (3 min 00
chacune, -15,6 et -15,3 LUFS). Son non retouché ; étiquettes et pochette retirées des fichiers. **L'usage commercial
demande un abonnement Suno payant au moment de la génération : à vérifier.**

Prompt : *Serene ancient Egyptian temple music for a mythology game, instrumental. Dawn in the courtyard of the sun temple of Heliopolis. Slow and contemplative, around 60 BPM, soft double harmonic colours. Solo arched harp playing sparse arpeggios, breathy reed flute with a simple memorable melody, gentle sistrum shimmer, small finger cymbals, very light frame drum, warm low string drone, distant wordless choir like priests humming a morning hymn. Water, incense, sunlight on limestone. Calm, sacred, luminous, steady soft volume from beginning to end, no climax, seamless loop feeling. No lyrics, no lead singer, no war drums, no brass, no modern drums, no synth lead.*

### `delphes-1.mp3` et `delphes-2.mp3` — « Morning at Delphi » (générés par IA, 2026-12-27)

Musique du sanctuaire de Delphes, **générée** par le concepteur avec **Suno**, deux prises du même prompt (3 min 22 et
3 min 34, -15,0 et -15,4 LUFS). Son non retouché ; étiquettes et pochette retirées des fichiers. **L'usage commercial
demande un abonnement Suno payant au moment de la génération : à vérifier.**

Prompt : *Ancient Greek sanctuary at dawn, calm and luminous, instrumental. Solo plucked lyre and kithara carry a simple, memorable melody in Dorian mode, answered by a soft double-reed aulos, warm and breathy like a duduk. Light finger-played frame drum and small bronze cymbals, very sparse. Distant mountain wind, a wide airy stone reverb, low sustained strings underneath. Mood: patient, wise, attentive, a hint of a far-off storm. Slow, 72 BPM, steady dynamics from start to end, no build-up, no climax, soft ending that can loop. No vocals, no choir, no war drums, no brass, no epic trailer sound, no modern bouzouki, no synth.*

### `uppsala-1.mp3` et `uppsala-2.mp3` — « Morning at Uppsala » (générés par IA, 2026-12-27)

Musique d'Uppsala, **générée** par le concepteur avec **Suno**, deux prises du même prompt (3 min 33 et 3 min 31,
-14,9 et -14,6 LUFS). Son non retouché ; étiquettes et pochette retirées des fichiers. **L'usage commercial
demande un abonnement Suno payant au moment de la génération : à vérifier.**

Prompt : *Serene Viking Age music for a mythology game, instrumental. Early morning at the sanctuary of Old Uppsala, mist over great grass burial mounds, a smithy waking up, an ancient evergreen tree beside a spring. Slow and contemplative, around 62 BPM, dorian mode. Solo plucked wooden lyre with a simple memorable melody, breathy bone flute, soft wooden panpipes, warm low string drone, one distant wooden lur horn call, faint wordless female voices humming far away. Cool air, dew, embers, wisdom. Calm, ancient, welcoming, steady soft volume from beginning to end, no climax, seamless loop feeling. No lyrics, no lead singer, no drums, no war horns, no throat singing, no metal guitars, no synth lead.*

### `khemet-dawn.mp3` — « Dawn of Khemet » (généré par IA, 2026-12-21)

Piste **générée**, sans source tierce : modèle **Mureka 9.5** (instrumental) appelé via **fal.ai**
(`mureka/v9.5/generate/instrumental`, sortie MP3), une seule prise, fichier non retouché (3 min 29,
44,1 kHz stéréo, RMS ≈ -12,7 dBFS ; joué à 0,68 pour s'aligner sur `khemet.mp3`). Elle s'enchaîne après
le thème par défaut de Khemet. **Conditions d'usage commercial des sorties à vérifier** (fal.ai et
Mureka) avant toute diffusion commerciale. Les rendus WAV et FLAC de la même prise restent disponibles
chez fal (liens dans `~/MythFight/music-test/khemet/mureka.result.json`, hors dépôt, durée de
conservation non garantie).

Prompt : *Epic ancient Egyptian orchestral battle theme for a mythology strategy game, instrumental.
Double harmonic scale, ney flute and oud melody, harp arpeggios, sistrum and frame drums, deep war drums,
low brass and wordless drone pads, solemn and majestic like a sunrise over the pyramids, steady marching
pulse around 92 BPM, builds to a heroic climax, cinematic, no vocals.*

### `menu-theme-3.mp3` — « Thème 3 » du menu (réarrangement orchestral du thème 1, 2026-12-16)

Composition : réarrangement du `menu-theme-1.mp3` du projet (motif, harmonie et forme transcrits),
écrit en MIDI et rendu hors ligne par script. Sources (partition MIDI, `compose.py`, `render.py`,
README) : [`sources/menu-theme-1-arr/`](sources/menu-theme-1-arr/). Les banques d'instruments ne sont
**pas** dans le dépôt (trop volumineuses) ; seul l'audio rendu l'est.

| Banque | Auteur | Licence | Utilisée pour | URL |
|---|---|---|---|---|
| **VS Chamber Orchestra 2 : Community Edition** (VSCO-2 CE) | **Versilian Studios** (Sam Gossner, Simon Dalzell ; découpe Elan Hickler / Soundemote) | **CC0 1.0** (domaine public ; usage libre, y compris commercial — l'auteur demande de ne pas revendre les échantillons bruts et apprécie le crédit, donné ici) | violons, altos, violoncelles (tenues, spiccato), contrebasse, harpe, cor, trompette, trombone, tuba, flûte, hautbois, timbales (coups et roulements), grand tambour « ethnic giant » (taiko), grosse caisse, cymbales, cymbale suspendue en crescendo, gong | <https://github.com/sgossner/VSCO-2-CE> · <https://vis.versilstudios.net/vsco-community.html> |
| **GeneralUser GS v2.0.3** (SoundFont) | **S. Christian Collins** | Licence GeneralUser GS v2.0 : « You may use GeneralUser GS without restriction for your own music creation, private or commercial » ; échantillons utilisables en production musicale, y compris commerciale | chœur (presets 52 *Concert Choir* et 53 *Voice Oohs*) | <https://github.com/mrbumpy409/GeneralUser-GS> · <https://www.schristiancollins.com> |

Moteur de rendu : TinySoundFont (liaison Python `tinysoundfont`, licence MIT) pour le SoundFont ; le
reste (lecteur d'échantillons, réverbes à réponse impulsionnelle **synthétique**, compression,
limiteur) est écrit dans `render.py`. Aucune réponse impulsionnelle ni boucle tierce.

### `glas.mp3` et `sfx/glas_1.ogg` à `glas_4.ogg` — Le Glas des dieux (générés par IA, 2026-12-30)

Musique : **Mureka 9.5** via fal.ai, les 85 premières secondes, fondues aux deux bouts. Vérifier les conditions de Mureka avant toute diffusion commerciale.

« Le chœur du temple », choisie par le concepteur parmi trois. Prompt : *The wrath of the ancient gods falls on the world. Deep male choir chanting low wordless syllables in a stone temple, huge slow ritual war drums, low bronze horns answering from the mountains, dark sustained cellos and double basses, solemn and terrifying ancient rite, Phrygian mode, 60 bpm, swelling steadily. Purely acoustic ancient and orchestral instruments. No piano, no keyboard, no music box, no synthesizer, no bells, no lyrics. Dread and grandeur from the very first second, epic mythology game soundtrack.*

Première version, au piano et au synthé, refusée par le concepteur : trop film d'horreur, pas assez mythologie.

Cloches : **ElevenLabs Sound Effects v3** via fal.ai, choisies par le concepteur (la quatrième est restée la mienne) : prises 1, 2, 1 et 1. Outils et prises : `~/MythFight/glas-sons/`.

- `glas_1` : *One single strike of a huge deep cracked bronze bell, the tone bends and warps down in pitch as it rings, unsettling dissonant overtones, dark cavern reverb, no music*
- `glas_2` : *One single strike of a huge ancient bronze bell, very deep, long dark resonance, slightly detuned, cavernous stone hall reverb, ominous, no music*
- `glas_3` : *One single strike of a monstrous low bell, heavily distorted, metallic groaning resonance sliding down in pitch, terrifying, reversed whispers of metal in the tail, no music*
- `glas_4` : *One single final strike of a colossal broken bell, extremely low, saturated distortion, the ringing collapses and tears apart into a deep sub drone then silence, apocalyptic, no music*
