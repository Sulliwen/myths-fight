/* =====================================================================
 * Myths Fight 3D — art-gallery.js
 * The art gallery (docs/07 « Galerie d'art »), page art.html: sketches, paintings, icons, lands, filmed powers and music of the game.
 * What the player has not unlocked stays face down, as in the Codex (MFCollection). `?atelier=1` shows everything.
 * Addresses: art.html#effets opens a room. Pictures made for this page are in assets/ui/art/ ; the others are those of the game.
 * ===================================================================== */
(function () {
  const root = document.getElementById('art'), $ = (s) => root.querySelector(s), A = 'assets/ui/art/', M = 'assets/ui/menus/', I = 'assets/ui/icons/';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), all = /[?&]atelier=1/.test(location.search) || !!MFSettings.get('allCards');
  const open = (sky) => all || MFCollection.open(sky), sees = (key, sky) => all || MFCollection.known(key, sky), everySky = () => FACTION_MENU_IDS.every(open);

  /* --- Pieces --- */
  const pic = (src, name, text, cls) => `<figure class="${cls || ''}"><button type="button" data-zoom="${src}" data-name="${esc(name)}"><img src="${src}" alt="${esc(name)}" loading="lazy" decoding="async"></button><figcaption><b>${esc(name)}</b>${text ? `<p>${esc(text)}</p>` : ''}</figcaption></figure>`;
  const back = (cls) => `<figure class="is-back ${cls || ''}"><img src="${M}card-dos.jpg" alt="${esc(tr('Carte à découvrir'))}" loading="lazy"></figure>`;
  const grid = (list, cls) => `<div class="mfart-grid ${cls || ''}">${list.join('')}</div>`;
  const title = (t, lead) => `<h2>${esc(t)}</h2>${lead ? `<p class="mfart-lead">${esc(lead)}</p>` : ''}`;
  const plain = (html) => `<section><div class="mfart-in">${html}</div></section>`;
  /* A room of one sky, on its colour. A closed sky says so, and shows nothing. */
  const ofSky = (sky, html, name) => `<section class="is-${sky}"><div class="mfart-in"><h2>${esc(open(sky) && name ? name : FACTIONS[sky].nom)}</h2>${open(sky) ? html() : `<div class="mfart-closed">${back()}<p>${esc(tr('Ce peuple n\'est pas encore débloqué. Ses œuvres se dévoileront avec lui.'))}</p></div>`}</div></section>`;
  const skies = (html, name) => FACTION_MENU_IDS.map((s) => ofSky(s, () => html(s), name && name[s])).join('');
  const TIERS = [tr('Mortel'), tr('Surnaturel'), tr('Mythologique'), tr('Divin')];

  /* --- Buildings: sketches of Olympus, one for each tier, then what stands in the game --- */
  const DWELLINGS = [
    ['oly_hoplite', 'gymnase', tr('D’une cour d’exercice à la maison d’un dieu de la guerre.'), [
      [tr('Cour d’exercice'), tr('Un portique de bois, du sable, deux mannequins de paille. Les boucliers trop bien polis font croire à une armée de bronze.')],
      [tr('Fourmilière des Myrmidons'), tr('La cour s’adosse à une fourmilière haute comme une colline. Les soldats en sortent par les galeries.')],
      [tr('Champ des dents du dragon'), tr('Une terre labourée où poussent casques et lances. Au fond, l’arsenal s’ouvre dans la gueule du dragon.')],
      [tr('Temple d’Ényalios'), tr('Marbre blanc et rouge, colonnes d’or. Un casque géant tient lieu de toit et regarde le champ de bataille.')]]],
    ['oly_chasseur', 'bois', tr('La peau d’ourse près de la porte devient une ourse d’étoiles.'), [
      [tr('Pavillon de chasse'), tr('Une cabane entre les cyprès. De loin, la peau tendue près de la porte passe pour une ourse debout.')],
      [tr('Chêne de l’ourse'), tr('Le tronc a poussé en forme d’ourse assise. On entre dans la lumière, entre ses pattes.')],
      [tr('Rotonde d’Atalante'), tr('Un temple rond au toit d’or. Au-dessus de l’entrée, la tête du sanglier de Calydon ; à côté, les pommes d’or.')],
      [tr('Bois de la Grande Ourse'), tr('Le bosquet est passé dans le ciel : cyprès couleur de nuit, croissant d’argent, et l’ourse dessinée par ses étoiles.')]]],
    ['oly_limier', 'chenil', tr('Le nombre de têtes au-dessus de la porte dit qui en sort.'), [
      [tr('Chenil de pierre'), tr('Trois niches sous un même toit et trois têtes de bois au-dessus de la porte : de loin, un seul chien à trois gueules.')],
      [tr('Étable de Géryon'), tr('Un fortin rouge. Deux têtes de bronze encadrent la porte, et les cornes du troupeau hérissent les murs.')],
      [tr('Porte du Ténare'), tr('La falaise ouvre sur les Enfers. Trois têtes de pierre veillent, un bras de fleuve noir sort de la montagne.')],
      [tr('Palais aux chaînes rompues'), tr('Les battants d’or sont ouverts sur la braise, les chaînes pendent. Une rangée de petites têtes court sur le toit.')]]],
    ['oly_serpent', 'marais', tr('Un arbre mort, puis trois têtes, puis neuf, puis une seule, en or.'), [
      [tr('Cabane du pêcheur'), tr('Une cabane sur pilotis. Le saule mort, avec ses branches tordues, a suffi à lancer la rumeur.')],
      [tr('Source d’Amymone'), tr('Un grand platane pousse au milieu de l’eau. Un serpent de pierre à trois têtes l’enlace et crache une eau verte.')],
      [tr('Repaire des neuf têtes'), tr('Un temple debout dans le marais, porté par des colonnes d’écailles. Neuf cous se déploient en éventail sur le toit.')],
      [tr('Rocher de l’immortelle'), tr('Le rocher s’est fendu. La tête d’or en sort, entourée des huit autres, et sa lumière coule jusqu’à l’étang.')]]],
    ['oly_geant', 'forge', tr('Un œil au-dessus de la porte, à chaque palier.'), [
      [tr('Abri du berger'), tr('Une hutte de pierres sèches et un petit foyer. Le crâne d’éléphant nain posé sur la porte semble n’avoir qu’un œil.')],
      [tr('Atelier des bâtisseurs'), tr('Des blocs que nul homme ne soulève, une grue, une enclume. L’œil est maintenant une fenêtre sur la fournaise.')],
      [tr('Antre de Polyphème'), tr('Une caverne sous les lauriers, sa porte de roche, l’enclos à moutons, les fromages sur leurs claies.')],
      [tr('Forge de la foudre'), tr('Un volcan, un temple, et l’œil d’or dans la façade. Sur l’enclume, la foudre de Zeus est encore chaude.')]]],
    ['oly_gorgone', 'gorgones', tr('Les cordes tressées deviennent des serpents, et les statues, des victimes.'), [
      [tr('Villa du lac'), tr('Des colonnes gainées de cordes tressées, un miroir, un jardin de statues. De quoi nourrir bien des histoires.')],
      [tr('Demeure des deux sœurs'), tr('Les cordes sont devenues des serpents d’émeraude. Deux ailes de bronze s’ouvrent au-dessus du toit.')],
      [tr('Temple de Méduse'), tr('Son visage remplit le fronton. Devant, le jardin est plein de guerriers figés en plein combat.')],
      [tr('Sanctuaire de l’égide'), tr('La façade est un bouclier d’or bordé de serpents. Les chouettes d’Athéna veillent aux angles.')]]],
  ];
  function buildings() {
    const sketches = () => DWELLINGS.map(([ref, file, idea, tiers]) => `<h3>${esc(BUILDING_DEFS[ref].nom)}</h3><p class="mfart-lead">${esc(idea)}</p>` + grid(tiers.map(([name, text], i) => pic(`${A}demeures/${file}-${i * 2 + 1}.webp`, name, text, 'is-cut t' + i).replace('<figcaption>', `<figcaption><small>${esc(TIERS[i])}</small>`)))).join('')
      + `<h3>${esc(BUILDING_DEFS.oly_tour.nom)}</h3>` + grid([pic(A + 'demeures/tour-5.webp', tr('Talos rougi au feu'), tr('Il est debout sur ce qui reste de la colonne, le bronze chauffé au rouge. Une seule main suffit pour le rocher.'), 'is-cut t2')]);
    const built = (s) => `<h3>${esc(tr('Dans le jeu'))}</h3>` + grid([pic(`assets/ui/sanctuaries/${s}.png`, FACTIONS[s].sanctuaire, tr('Sanctuaire'), 'is-cut')].concat(FACTIONS[s].lineages.map((l) => pic(`assets/ui/build-icons/${l.creatureId}.png`, BUILDING_DEFS[l.creatureId].nom, l.lignee, 'is-cut'))), 'is-small');
    return plain(title(tr('Bâtiments'), tr('Des esquisses peintes, où chaque demeure grandit avec sa créature : du bois des mortels à l’or des dieux. En partie, les demeures n’ont pas ces formes.'))) + skies((s) => (s === 'olympe' ? sketches() : '') + built(s));
  }

  /* --- Creatures: the portraits of the cards --- */
  function creatures() {
    const line = (s, l) => { const of = cardPortraits(l.creatureId), looks = [...new Set(of)];
      return `<h3>${esc(l.lignee)}</h3>` + grid(looks.map((n) => { const ranks = of.map((p, i) => (p === n ? i + 1 : 0)).filter(Boolean), r = ranks.find((k) => sees(l.creatureId + '.' + k, s)); return r ? pic(CardFace.portrait(l.creatureId, r), creatureName(l.creatureId, r), '', 'is-cut is-portrait') : back('is-portrait'); }), 'is-small'); };
    return plain(title(tr('Créatures'), tr('Les portraits des cartes. Un portrait se dévoile quand sa carte rejoint votre collection.'))) + skies((s) => FACTIONS[s].lineages.map((l) => line(s, l)).join(''));
  }

  /* --- Icons --- */
  const ICONS = [
    [tr('Monnaies et ressources'), 'game', [['gold', tr('Or')], ['income', tr('Revenu')], ['favor', tr('Faveur')], ['ember', tr('Braises')], ['glory', tr('Gloire')], ['recharge', tr('Recharge')], ['favorMax', tr('Faveur max')]]],
    [tr('Ce qui retient une carte'), 'game', [['noDwelling', tr('Demeure manquante')], ['noTower', tr('Tour manquante')], ['noCarrier', tr('Pas de porteur')], ['quota', tr('Demeures')], ['padlock', tr('Fermé')]]],
    [tr('Capacités'), 'game', [['rally', tr('Appel aux armes')], ['charge', tr("Charge d'Arès")], ['defense-ultime', tr('Défense ultime')], ['fury', tr("Fureur de l'ourse")], ['trait', tr('Trait céleste')], ['constrict', tr('Constriction')], ['wall', tr('Mur cyclopéen')], ['catapult', tr('Catapulter')], ['beam', tr("Rayon de l'œil")], ['cri', tr('Le Cri des Gorgones')], ['petrify', tr('Regard pétrifiant')], ['aegis', tr('Égide')]]],
    [tr('États en combat'), 'game', [['stone', tr('Pétrifié')], ['choke', tr('Étouffé')], ['stun', tr('Étourdi')], ['chains', tr('Enchaîné')], ['roots', tr('Enraciné')], ['slowed', tr('Ralenti')], ['hydra', tr('Têtes de l’Hydre')], ['poison', tr('Venin')]]],
    [tr('En partie'), 'game', [['evolve', tr('Évoluer')], ['birth', tr('Naissance')], ['time', tr('Temps de partie')], ['pace', tr('Vitesse de jeu')], ['front', tr('Ligne de front')], ['aim', tr('Contrôle manuel')]]],
    [tr('Decks et Collection'), 'game', [['earth', tr('Terre')], ['sky', tr('Ciel')], ['divine', tr('Pioche divine')], ['creatures', tr('Créatures et tours')], ['lines', tr('Lignées')], ['powers', tr('Pouvoirs')], ['relics', tr('Artefacts')], ['points', tr('Points du deck')], ['mastery', tr('Maîtrise')], ['unite', tr('À réunir')], ['burn', tr('Brûler')], ['owned', tr('Possédées')], ['inDeck', tr('Dans vos decks')], ['spare', tr('Libres')], ['lesson', tr('Leçon')]]],
    [tr('Accueil et options'), 'game', [['gate', tr('Empyrée')], ['fresco', tr('Fresque')], ['panel', tr('Interface')], ['graphics', tr('Graphismes')], ['sound', tr('Sons')], ['keys', tr('Raccourcis')], ['fog', tr('Brouillard de guerre')], ['random', tr('Au hasard')]]],
    [tr('Modes de jeu'), 'game', [['arena', tr("L'Arène")], ['trial', tr('Défi des dieux')], ['duel', tr('Multijoueur')]]],
    [tr('Profil et fin de partie'), 'game', [['xp', tr('Expérience')], ['victory', tr('Victoire !')], ['defeat', tr('Défaite')], ['kills', tr('Créatures vaincues')], ['tower', tr('Tours bâties')], ['quest', tr('Étapes des quêtes')]]],
    [tr('Boutons'), 'game', [['home', tr('Menu principal')], ['options', tr('Options')], ['book', tr('Histoire')], ['harmony', tr('Harmonie des sphères')], ['band', tr('Grouper')], ['voice', tr('Voix des Gorgones')], ['toCards', tr('Passer aux cartes')], ['toBanner', tr('Passer au bandeau')]]],
    [tr('Statistiques'), '', [['hp', tr('PV')], ['dmg', tr('Dégâts')], ['atkSpeed', tr('Cadence')], ['range', tr('Portée')], ['speed', tr('Vitesse')], ['vision', tr('Vision')]]],
    [tr('Attaque'), '', [['atkSlash', 'tranchant'], ['atkPierce', 'perce'], ['atkBlunt', 'contondant'], ['atkMagic', 'magie'], ['atkSiege', 'siege'], ['atkDivine', 'divine']].map(([f, k]) => [f, ATK_LABELS[k]])],
    [tr('Armure'), '', [['armBare', 'sansArmure'], ['armPadded', 'rembourre'], ['armMail', 'maille'], ['armPlate', 'plaque'], ['armScale', 'ecaille'], ['armWall', 'batiment'], ['armDivine', 'divine']].map(([f, k]) => [f, ARM_LABELS[k]])],
  ];
  function icons() {
    const one = (dir) => ([f, name]) => `<li><img src="${I}${dir ? dir + '/' : ''}${f}.webp" width="128" height="128" alt="" loading="lazy"><b>${esc(name)}</b></li>`, skills = {};   // an icon serves several skills: it bears the name of the first one
    for (const ref in LINEAGE_SKILLS) { const T = LINEAGE_SKILLS[ref].skills; for (const id in T) if (!skills[T[id].icon]) skills[T[id].icon] = T[id].nom(); }
    return plain(title(tr('Icônes'), tr('Peintes une à une, pour se lire d’un coup d’œil en plein combat.')) + ICONS.map(([t, dir, list]) => `<h3>${esc(t)}</h3><ul class="mfart-icons">${list.map(one(dir)).join('')}</ul>`).join('')
      + `<h3>${esc(tr('Compétences'))}</h3><ul class="mfart-icons is-many">${Object.entries(skills).map(one('skills')).join('')}</ul>`);
  }

  /* --- Cards --- */
  const GROUND = { olympe: tr('Le fond d’argile, et les cadres des quatre paliers.'), khemet: tr('Le fond turquoise, comme la faïence égyptienne.'), asgard: tr('Le fond bleu glace.'), svarga: tr('Le fond safran.') };
  const cards = () => plain(title(tr('Cartes'), tr('La couleur du fond dit le peuple, le cadre dit le palier. Un pouvoir se dévoile quand vous l’avez gagné à son dieu.')) + grid([pic(M + 'card-dos.jpg', tr('Le dos des cartes'), '', 'is-tall')], 'is-small'))
    + skies((s) => pic(`${A}cartes/${s}.webp`, tr('Les quatre paliers'), GROUND[s], 'is-wide') + `<h3>${esc(tr('Pouvoirs divins'))}</h3>` + grid(FACTIONS[s].powers.map((p, i) => (sees('pouvoir.' + i, s) ? pic(powerArt(p), p.nom, '', 'is-tall') : back('is-tall'))), 'is-small'));

  /* --- Artefacts --- */
  const MYTHS = {
    lion: [tr('Les flèches d’Héraclès ne peuvent rien contre le lion. Il l’étrangle, puis se couvre de sa peau comme d’une armure.'), tr('Théocrite, Idylles XXV')],
    hydre: [tr('Héraclès ouvre le corps de l’Hydre et trempe ses flèches dans son fiel. Leurs blessures ne guérissent pas.'), tr('Apollodore, Bibliothèque II, 5')],
    freyja: [tr('Freyja prête son manteau de plumes à Loki, qui s’envole jusque chez les géants pour retrouver le marteau de Thor.'), tr('Edda poétique, Þrymskviða')],
    thot: [tr('Thot l’a écrit de sa main. Qui le lit peut enchanter le ciel et la terre. Il reposait au milieu du fleuve, dans un coffre gardé par des serpents et des scorpions.'), tr('Conte de Setné Khaemouaset')],
  };
  const DEEDS = {   // Bienfaits et Fléaux
    toile: [tr('Pénélope a promis de choisir un prétendant quand le linceul de Laërte sera fini. Le jour, elle tisse. La nuit, aux flambeaux, elle défait tout.'), tr('Homère, Odyssée II, XIX et XXIV')],
    festin: [tr('Chaque jour, dans le chaudron Eldhrímnir, on cuit le même sanglier pour les Einherjar. Chaque soir, il est de nouveau entier.'), tr('Snorri, Gylfaginning 38')],
  };
  const deeds = () => `<h3>${esc(tr('Bienfaits et Fléaux'))}</h3><div class="mfart-relics">${Object.keys(INFLUENCES).map((id) => { const o = INFLUENCES[id], [myth, source] = DEEDS[id]; return sees('influence.' + id, o.from) ? `<article>${pic(influenceArt(id), tr(o.nom), '', 'is-tall')}<div><h3>${esc(tr(o.nom))}</h3><small>${esc(FACTIONS[o.from].nom)}</small><p>${esc(myth)}</p><p class="is-source">${esc(source)}</p></div></article>` : `<article>${back('is-tall')}<div><p>${esc(tr('Cette carte se dévoile quand la Cartomancienne vous la donne.'))}</p></div></article>`; }).join('')}</div>`;
  const relics = () => plain(title(tr('Artefacts'), tr('Des objets de légende, peints d’après les textes anciens.'))
    + `<div class="mfart-relics">${Object.keys(ARTEFACTS).map((id) => { const o = ARTEFACTS[id], [myth, source] = MYTHS[id]; return open(o.from) ? `<article>${pic(artefactArt(id), o.nom, '', 'is-tall')}<div><h3>${esc(o.nom)}</h3><small>${esc(FACTIONS[o.from].nom)}</small><p>${esc(myth)}</p><p class="is-source">${esc(source)}</p></div></article>` : `<article>${back('is-tall')}<div><p>${esc(tr('Ce peuple n\'est pas encore débloqué. Ses œuvres se dévoileront avec lui.'))}</p></div></article>`; }).join('')}</div>` + deeds());

  /* --- Lands --- */
  const LANDS = {
    olympe: { camp: 'olympe-khemet', name: tr('Olympe : les terrasses sous la montagne'), lead: tr('Une prairie sèche et dorée, où le calcaire affleure.'), of: [tr('Cercle de marbre bordé d’une frise grecque bleue'), tr('Grandes dalles irrégulières, braseros de marbre'), tr('Oliviers, cyprès, pins parasols, coquelicots, lavande'), tr('Un temple rond à colonnes')] },
    khemet: { camp: 'khemet-asgard', name: tr('Khemet : la terre noire et la terre rouge'), lead: tr('Khemet veut dire « la noire », comme le limon du Nil. Les champs irrigués longent le fleuve, puis le désert commence d’un coup.'), of: [tr('Cour carrée, frise turquoise et rouge'), tr('Allée de sphinx couchés'), tr('Dattiers, palmiers doum, acacias, papyrus, lotus bleus'), tr('Trois pyramides en calcaire blanc, à pointe dorée')] },
    asgard: { camp: 'asgard-svarga', name: tr('Asgard : la plaine d’Idavoll au dégel'), lead: tr('La plaine où les Ases se rassemblent. La neige fond autour des bâtiments, et des plaques de glace restent au bord de l’eau.'), of: [tr('Cercle de pierres brutes gravé de runes bleues'), tr('Dalles prises dans la boue et la neige, poteaux à tête de dragon'), tr('Sapins enneigés, bouleaux dorés, bruyère'), tr('Un bateau de pierres dressées, comme les tombes vikings')] },
    svarga: { camp: 'svarga-olympe', name: tr('Svarga : le jardin de Nandana'), lead: tr('Le jardin d’Indra : une forêt dense et fleurie sur une terre rouge.'), of: [tr('Mandala en pétales de lotus'), tr('Briques posées en rangs, lampes de pierre et œillets d’Inde'), tr('Banians, flamboyants, bambous, hibiscus, lotus roses'), tr('Un temple à haute tour, dans la forêt')] },
  };
  const PARTS = [tr('Parvis'), tr('Voie'), tr('Nature'), tr('Monument')];
  // [file, skies shown on the picture] ; socles-*: one file, before above after
  const VIEWS = [['olympe-khemet-jeu', 'olympe', 'khemet'], ['asgard-svarga-centre', 'asgard', 'svarga'], ['khemet-asgard-jeu', 'khemet', 'asgard'], ['svarga-olympe-jeu', 'svarga', 'olympe'], ['socles-olympe', 'olympe'], ['socles-khemet', 'khemet'], ['socles-asgard', 'asgard'], ['socles-svarga', 'svarga']];
  const views = () => VIEWS.filter((v) => v.slice(1).every(open)), viewName = (v) => (v[2] ? FACTIONS[v[1]].nom + ' · ' + FACTIONS[v[2]].nom : tr('Bâtiments') + ' · ' + FACTIONS[v[1]].nom);
  function compare(i) {
    const v = views()[i], two = !v[2], src = (t) => `${A}terrains/${two ? v[0] : v[0] + '-' + t}.webp`;
    $('.mfart-compare').innerHTML = `<img class="${two ? 'is-top' : ''}" src="${src('avant')}" alt="${esc(viewName(v) + ', ' + tr('Avant'))}"><img class="${two ? 'is-bottom' : ''}" src="${src('apres')}" alt="${esc(viewName(v) + ', ' + tr('Maintenant'))}"><span>${esc(tr('Avant'))}</span><span>${esc(tr('Maintenant'))}</span><input type="range" min="0" max="100" value="50" aria-label="${esc(tr('Comparer avant et maintenant'))}">`;
    $('.mfart-compare').style.setProperty('--x', '50%'); root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.view === i));
  }
  const lands = () => plain(title(tr('Terrains'), tr('Un vrai lieu pour chaque peuple : arbres, pierres, ponts et monuments sont sculptés pour lui.')) + (views().length ? `<nav class="mfart-pills">${views().map((v, i) => `<button type="button" data-view="${i}">${esc(viewName(v))}</button>`).join('')}</nav><div class="mfart-compare"></div><p class="mfart-lead">${esc(tr('Faites glisser la ligne pour comparer l’ébauche et le lieu d’aujourd’hui.'))}</p>` : ''))
    + skies((s) => { const L = LANDS[s]; return `<p class="mfart-lead">${esc(L.lead)}</p>` + pic(`${A}terrains/${L.camp}-camp-apres.webp`, tr('Le camp'), '', 'is-wide') + `<dl>${L.of.map((t, i) => `<div><dt>${esc(PARTS[i])}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>` + pic(`${A}terrains/pl-${s}.webp`, tr('Les modèles sculptés'), '', 'is-wide'); }, Object.fromEntries(Object.entries(LANDS).map(([s, L]) => [s, L.name])))
    + (everySky() ? plain(title(tr('Les batailles à plusieurs routes'), tr('Chaque joueur garde le pays de son peuple, et un lac se forme là où les rivières se rejoignent.')) + grid([pic(A + 'terrains/routes-duo.webp', tr('Les Voies jumelles'), '2 v 2'), pic(A + 'terrains/routes-trio.webp', tr('Les Trois Voies'), '3 v 3'), pic(A + 'terrains/routes-etau.webp', tr("L'Étau"), '2 v 1'), pic(A + 'terrains/routes-discorde.webp', tr('La Pomme de discorde'), '1 v 1 v 1')], 'is-two')) : '');

  /* --- Paintings --- */
  const SKETCHES = {   // paintings that were not chosen for the game
    asgard: [['dieu-odin-a', tr('Odin sur son trône'), tr('Ses deux corbeaux veillent sur le trône.')], ['ciel-asgard-b', tr('Le Bifröst à l’aube'), tr('Le pont de lumière monte jusqu’aux halles et au rempart des dieux.')], ['ciel-asgard-c', tr('Yggdrasil'), tr('Le frêne du monde, et des halles entre ses racines.')]],
    svarga: [['dieu-indra-a', tr('Indra sur Airavata'), tr('Le vajra en main, sur son éléphant blanc.')]],
  };
  const GODS = { olympe: tr('Zeus'), khemet: tr('Rê'), asgard: tr('Odin'), svarga: tr('Indra') };
  const paintings = () => `<img class="mfart-fresco" src="${M}bg-home.jpg" alt="${esc(tr('La fresque de l’accueil'))}">` + plain(title(tr('Peintures'), tr('Les dieux, leurs ciels et les écrans du jeu.')))
    + skies((s) => grid([pic(`${M}card-${s}.jpg`, GODS[s], tr('Le dieu qui règne sur ce ciel.'), 'is-tall'), pic(`${M}bg-${s}.jpg`, tr('Le ciel'), '', 'is-land')], 'is-mixed') + (SKETCHES[s] ? `<h3>${esc(tr('Esquisses non retenues'))}</h3>` + grid(SKETCHES[s].map(([f, n, t]) => pic(`${A}esquisses/${f}.jpg`, n, t, /dieu/.test(f) ? 'is-tall' : 'is-land')), 'is-mixed') : ''))
    + plain(title(tr('Écrans')) + grid([['card-duel', tr("L'Arène")], ['card-decks', tr('Decks')], ['card-multi', tr('Multijoueur')], ['card-histoire', tr('Histoire')], ['card-galerie', tr('Galerie 3D')], ['card-guide', tr('Guide')], ['card-film', tr('Prologue')], ['card-intro', tr('Introduction')]].map(([f, n]) => pic(M + f + '.jpg', n, '', 'is-tall')), 'is-small'));

  /* --- Divine powers, filmed in the game --- */
  const POWERS = {   // id of the power: what to look at ; clip and first picture in assets/ui/art/pouvoirs/
    foudre: tr('Un éclair d’or tombe du ciel et fissure la route.'), orage: tr('Un cercle se referme là où tombera chaque éclair. Le dernier est rouge.'), tempete: tr('Douze éclairs annoncés par un cercle, puis treize critiques rouges d’un coup.'),
    poseidon: tr('Un trident lance une grande vague, qui emporte les ennemis sur sa crête.'), discorde: tr('Une pomme d’or avec sa queue et sa feuille, dans des rayons fins.'),
    re: tr('Un disque pâle, gardé par son cobra d’or, et un rayon de lumière.'), osiris: tr('Un voile émeraude tenu par quatre piliers djed, une frise de papyrus à son pied.'), crue: tr('Un front d’écume, des nénuphars et des lotus. L’eau laisse un limon noir où poussent herbe et orge.'),
    pesee: tr('Ammit, la Dévoreuse, s’agrippe au bord de la fosse, bondit et emporte sa proie sous terre.'), sekhmet: tr('Un feu rouge monte autour des créatures et grandit avec la colère.'),
    thorfall: tr('Un marteau de fer, trois pierres claires sur chaque flanc.'), thorchain: tr('Le marteau se plante, et la foudre court d’un ennemi à l’autre.'), thor: tr('Le marteau, lancé puis rappelé.'), elus: tr('Les portes du Valhalla s’ouvrent, et les morts reviennent en silhouettes d’or.'), gleipnir: tr('Un ruban de soie lie chaque prisonnier à sa façon.'),
    vajra: tr('Le serpent Vritra s’enroule autour de sa proie, puis le vajra libère les eaux.'), agni: tr('Un autel de briques, ses coupes et ses braises. Les flammes sont pâles au cœur et rouges au bord.'), tandava: tr('Le tāndava, la danse de Shiva : le cercle d’or de ses bronzes, et son tambour aux cordes tendues.'),
    vishnou: tr('Trois empreintes, la roue et le lotus dans la plante du pied.'), durga: tr('Huit armes, et chacune sa silhouette.'), brahma: tr('Un lotus à trois rangs de pétales, et un signe qui montre la faille.'),
    pesee2: tr('Une petite balance au-dessus de chaque ennemi : le cœur descend, la plume de Maât remonte.'), pesee3: tr('Un vase-cœur flotte au-dessus de chaque créature de la lignée coupable. Celui de la prochaine proie bat.'),
    re2: tr('Le pyramidion d’or, ses yeux et ses disques ailés, d’après celui d’Amenemhat III.'), re3: tr('Le pyramidion boit la lumière du ciel et la laisse tomber droit sous lui.'), brahma2: tr('Un grand lotus s’ouvre sous tout un groupe.'), brahma3: tr('Un bâton à pommeau d’or, et les coups qui repartent en traits de lumière.'),
  };
  const film = (id, name, text) => `<figure class="is-film"><button type="button" data-film="${A}pouvoirs/${id}" data-name="${esc(name)}"><video muted loop playsinline preload="none" poster="${A}pouvoirs/${id}.jpg" src="${A}pouvoirs/${id}.mp4"></video></button><figcaption><b>${esc(name)}</b><p>${esc(text)}</p></figcaption></figure>`;
  const effects = () => plain(title(tr('Effets'), tr('Les pouvoirs divins, filmés dans le jeu avant ses nouveaux terrains. Touchez une scène pour la voir en grand, et au ralenti.')))
    + skies((s) => grid(FACTIONS[s].powers.map((p, i) => (!sees('pouvoir.' + i, s) ? back('is-film') : POWERS[p.id] ? film(p.id, p.nom, POWERS[p.id]) : '')), 'is-films')
      + (s === 'khemet' && FACTIONS[s].powers.some((p, i) => p.id === 'pesee' && sees('pouvoir.' + i, s)) ? `<h3>${esc(tr('Ammit, la Dévoreuse'))}</h3><p class="mfart-lead">${esc(tr('Tête de crocodile, avant de lion, arrière d’hippopotame, comme dans le Livre des morts.'))}</p>` + grid([pic(A + 'esquisses/ammit-khemet.jpg', tr('L’esquisse choisie'), tr('Elle porte le large collier égyptien.')), pic(A + 'esquisses/ammit-carte.jpg', tr('Une première esquisse'), tr('Plus sombre, d’après sa carte peinte.'))], 'is-two') : ''));

  /* --- Music and sounds --- */
  const MUSIC = { menu: [['menu-theme-1'], ['menu-theme-4'], ['menu-theme-5'], ['menu-theme-2'], ['menu-theme-3']], olympe: [['olympe', tr("L'Aube d'Olympe")], ['olympe-phalanx', tr("L'Aube d'Olympe")], ['delphes-1', 'Morning at Delphi'], ['delphes-2', 'Morning at Delphi']], khemet: [['khemet-dawn', 'Khemet Rising'], ['khemet', 'Khemet Rising'], ['khemet-rising-2', 'Khemet Rising 2'], ['khemet-throne', 'Throne of Khemet'], ['heliopolis-1', 'Dawn at Heliopolis'], ['heliopolis-2', 'Dawn at Heliopolis']], asgard: [['asgard-fjords', 'Nordic theme'], ['asgard-shieldwall', 'Nordic theme'], ['asgard', 'Nordic theme'], ['uppsala-1', 'Morning at Uppsala'], ['uppsala-2', 'Morning at Uppsala']], svarga: [['svarga-dawn', 'Svarga'], ['svarga-storm', 'Svarga']] };
  // [file, name] ; a third value is the power that the player must have won to hear it
  const SOUNDS = {
    olympe: [['har_sphere_olympe', tr('Harmonie des sphères')], ['shot_rock_1', BUILDING_DEFS.oly_tour.nom], ['tsunami', '', 'poseidon'], ['cri_gorgones', tr('Le Cri des Gorgones')]],
    khemet: [['har_sphere_khemet', tr('Harmonie des sphères')], ['shot_sphinx_1', BUILDING_DEFS.khe_tour.nom], ['osiris_ward_1', '', 'osiris'], ['pe_ammit', '', 'pesee'], ['cr_monte', '', 'crue']],
    asgard: [['har_sphere_asgard', tr('Harmonie des sphères')], ['shot_horn_1', BUILDING_DEFS.asg_tour.nom], ['thor', '', 'thor'], ['el_portes', '', 'elus'], ['gl_lien', '', 'gleipnir']],
    svarga: [['har_sphere_svarga', tr('Harmonie des sphères')], ['shot_bolt_1', BUILDING_DEFS.sva_tour.nom], ['vajra', '', 'vajra'], ['ta_tambour', '', 'tandava'], ['ag_feu', '', 'agni']],
  };
  const player = new Audio(); let playing = '';
  const track = (src, name) => `<button type="button" class="mfart-track" data-play="${src}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="is-go" d="M7 4l13 8-13 8z"/><path class="is-stop" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg><span>${esc(name)}</span><i></i></button>`;
  const tracks = (list, name) => `<div class="mfart-tracks">${list.map(([f, n], i) => track(`assets/audio/${f}.mp3`, (n || name) + (list.filter((x) => x[1] === n).length > 1 ? ' · ' + (list.slice(0, i).filter((x) => x[1] === n).length + 1) : ''))).join('')}</div>`;
  const sounds = () => plain(title(tr('Sons'), tr('Les musiques, et quelques bruitages. La musique du jeu se tait pendant l’écoute.')) + `<h3>${esc(tr('Menu principal'))}</h3>` + tracks(MUSIC.menu, tr('Thème du menu')))
    + skies((s) => `<h3>${esc(tr('Musiques'))}</h3>` + tracks(MUSIC[s]) + `<h3>${esc(tr('Bruitages'))}</h3><div class="mfart-tracks">${SOUNDS[s].map(([f, n, id]) => { const i = id ? FACTIONS[s].powers.findIndex((p) => p.id === id) : -1; return id && (i < 0 || !sees('pouvoir.' + i, s)) ? '' : track(`assets/audio/sfx/${f}.ogg`, n || FACTIONS[s].powers[i].nom); }).join('')}</div>`);
  /* The music of the game steps aside while something plays here (galleryHush, js/data.js). */
  const hush = (on) => { try { if (parent !== window && parent.galleryHush) parent.galleryHush(on); } catch (e) { /* opened alone */ } };
  const mark = () => root.querySelectorAll('[data-play]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.play === playing); if (b.dataset.play !== playing) b.style.removeProperty('--at'); });
  function stop() { player.pause(); playing = ''; hush(false); mark(); }
  function play(src) { if (playing === src) { stop(); return; } playing = src; player.src = src; player.volume = Sound.getVolume(); hush(true); mark(); player.play().catch(() => { if (playing === src) stop(); }); }
  player.onended = stop; player.onerror = () => { if (playing) stop(); };
  player.ontimeupdate = () => { const b = playing && $(`[data-play="${playing}"]`); if (b && player.duration) b.style.setProperty('--at', player.currentTime / player.duration); };

  /* --- The page --- */
  const ROOMS = [['batiments', tr('Bâtiments'), buildings], ['creatures', tr('Créatures'), creatures], ['icones', tr('Icônes'), icons], ['cartes', tr('Cartes'), cards], ['artefacts', tr('Artefacts'), relics], ['terrains', tr('Terrains'), lands], ['peintures', tr('Peintures'), paintings], ['effets', tr('Effets'), effects], ['sons', tr('Sons'), sounds]];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = new IntersectionObserver((list) => list.forEach(({ target: v, isIntersecting }) => { if (isIntersecting && !calm) v.play().catch(() => {}); else v.pause(); }), { root: root, threshold: 0.35 });   // a clip plays only while it is on screen
  function show(id) {
    const room = ROOMS.find((r) => r[0] === id) || ROOMS[0]; stop(); seen.disconnect();
    $('main').innerHTML = room[2](); root.scrollTop = 0; $('main').querySelectorAll('video').forEach((v) => seen.observe(v)); if (room[0] === 'terrains' && views().length) compare(0);
    root.querySelectorAll('[data-room]').forEach((b) => { const on = b.dataset.room === room[0]; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    try { history.replaceState(null, '', '#' + room[0]); } catch (e) { /* opened from a file */ }
  }
  function zoom(name, html, film) { const Z = $('dialog'); Z.innerHTML = `<div class="mfart-big">${html}</div><footer><b>${esc(name)}</b>${film ? `<button type="button" data-slow aria-pressed="false">${esc(tr('Au ralenti'))}</button>` : ''}<button type="button" data-close>${esc(tr('Fermer'))}</button></footer>`; Z.showModal(); }
  document.title = 'Myths Fight — ' + tr("Galerie d'art"); document.documentElement.lang = MFI18N.getLang(); if (parent !== window) root.classList.add('is-inside');
  root.innerHTML = `<header><h1>${esc(tr("Galerie d'art"))}</h1><nav class="mfart-pills" aria-label="${esc(tr('À voir'))}">${ROOMS.map(([id, name]) => `<button type="button" data-room="${id}">${esc(name)}</button>`).join('')}</nav></header><main></main><dialog></dialog>`;
  root.addEventListener('click', (e) => {
    const Z = $('dialog'), b = e.target.closest('button'); if (e.target === Z) { Z.close(); return; } if (!b) return; const d = b.dataset;
    if (d.room) show(d.room); else if (d.view) compare(+d.view); else if (d.play) play(d.play);
    else if (d.zoom) zoom(d.name, `<img src="${d.zoom}" alt="${esc(d.name)}">`); else if (d.film) zoom(d.name, `<video src="${d.film}.mp4" poster="${d.film}.jpg" muted loop autoplay playsinline></video>`, true);
    else if ('close' in d) Z.close(); else if ('slow' in d) { const v = Z.querySelector('video'), slow = v.playbackRate === 1; v.playbackRate = slow ? 0.25 : 1; b.setAttribute('aria-pressed', slow); }
  });
  root.addEventListener('input', (e) => { if (e.target.type === 'range') $('.mfart-compare').style.setProperty('--x', e.target.value + '%'); });
  $('dialog').addEventListener('close', () => { $('dialog').innerHTML = ''; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('dialog').open && parent !== window && parent.closeBestiaireOverlay) parent.closeBestiaireOverlay(); });
  addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1));
})();
