/* =====================================================================
 * Myths Fight 3D — archives.js
 * The notes of the mythologist (docs/20 « Le carnet du mythologue »): what the sources tell, on a sheet of the writing material of each people, with a picture of the period when we have one.
 * He speaks of the myth and of its documents, never of the game nor of what it makes up. Styles: assets/ui/menus/archives.css. Pictures: assets/ui/archives/ (public domain, NOTICE.md).
 * ===================================================================== */
const Archives = (() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  /* lesson: [what the picture shows, where it comes from]. The file has the name of the lesson. A lesson left out has its note alone. */
  const DOCS = {
    tenir: [() => tr('On puise l\'eau d\'un bassin bordé d\'arbres.'), () => tr('Tombe de Rekhmirê, Thèbes, XVe siècle avant notre ère. Copie de Nina de Garis Davies.')],
    marcher: [() => tr('Des ânes chargés, comme en avaient les porteurs du village.'), () => tr('Tombe de Djar, Thèbes, vers 2000 avant notre ère. Copie de Nina de Garis Davies.')],
    encaisser: [() => tr('Les jongleuses, parmi des danseuses et des acrobates.'), () => tr('Tombe de Baqet III, Béni Hassan. Relevé au trait.')],
    jardin: [() => tr('Nakht et son épouse devant les offrandes.'), () => tr('Tombe de Nakht, Thèbes, vers 1400 avant notre ère. Copie de Norman de Garis Davies, 1908-1910.')],
    bassin: [() => tr('Thot verse l\'eau de la vie sur le pharaon, en une chaîne de croix ânkh.'), () => tr('Relief de Philae, vers 41 à 68 de notre ère. Metropolitan Museum.')],
    heures: [() => tr('Une règle à ombre du temps de Thoutmôsis III.'), () => tr('Musée de Berlin. Photographie publiée par Ludwig Borchardt, 1920.')],
    regard: [() => tr('Hiéroglyphes et hiératique sur un même éclat de pierre.'), () => tr('Vallée des Rois, vers 1300 à 1080 avant notre ère. Metropolitan Museum.')],
    sons: [() => tr('Des hiéroglyphes tracés à l\'encre sur un éclat de pierre.'), () => tr('Vallée des Rois, vers 1427 à 1347 avant notre ère. Metropolitan Museum.')],
    muets: [() => tr('Le Soleil, changé en chat, tue le serpent des ténèbres.'), () => tr('Livre des morts de Hounefer, vers 1275 avant notre ère. British Museum.')],
    cartouche: [() => tr('Le bétail du roi Khoufou.'), () => tr('Relief de son règne, vers 2550 avant notre ère. Metropolitan Museum.')],
    service: [() => tr('Un mur de la chapelle de Ramsès Ier.'), () => tr('Abydos, vers 1295 avant notre ère. Metropolitan Museum.')],
    balance: [() => tr('La pesée du cœur, dans le Livre des morts de Hounefer.'), () => tr('Papyrus, vers 1275 avant notre ère. British Museum.')],
    teinte: [() => tr('Une boulangerie et une brasserie en bois, avec leurs ouvriers.'), () => tr('Tombe de Méketrê, Thèbes, vers 1980 avant notre ère. Metropolitan Museum.')],
    messagers: [() => tr('Une palette de peintre, avec ses couleurs, au nom d\'Amenhotep III.'), () => tr('Égypte, vers 1390 à 1350 avant notre ère. Metropolitan Museum.')],
    plaine: [() => tr('Sennedjem et sa femme moissonnent dans les champs d\'Ialou, entourés de canaux.'), () => tr('Tombe de Sennedjem, Thèbes, vers 1300 à 1220 avant notre ère. Copie de Charles K. Wilkinson, 1922.')],
    derniere: [() => tr('La déesse Sekhmet, assise, un disque solaire sur la tête.'), () => tr('Thèbes, règne d\'Amenhotep III, vers 1390 à 1350 avant notre ère. Metropolitan Museum.')],
    ronde: [() => tr('Jupiter enfant, nourri par la chèvre Amalthée.'), () => tr('Gravure de Giulio Bonasone, XVIe siècle. Metropolitan Museum.')],
    tisser: [() => tr('Athéna porte l\'Égide bordée de serpents. Un dragon recrache Jason.'), () => tr('Coupe peinte par Douris, vers 480 avant notre ère. Musées du Vatican.')],
    meduse: [() => tr('Persée s\'approche de Méduse endormie et détourne les yeux.'), () => tr('Vase attribué à Polygnotos, vers 450 à 440 avant notre ère. Metropolitan Museum.')],
    fuse: [() => tr('La tête de la Gorgone, entourée de serpents.'), () => tr('Ornement de toit en terre cuite, Tarente, vers 540 avant notre ère. Metropolitan Museum.')],
    allumer: [() => tr('Agni sur son bélier.'), () => tr('Peinture indienne. British Museum.')],
    nourrir: [() => tr('Agni dévore la forêt de Khandava. Krishna et Arjuna tiennent tête à Indra.'), () => tr('Peinture de Jaipur, milieu du XIXe siècle.')],
    ciel: [() => tr('Les premières gouttes de la mousson. Un paon crie sous l\'éclair.'), () => tr('Peinture du Malwa, vers 1630 à 1640. Cleveland Museum of Art.')],
    troupeau: [() => tr('Krishna rappelle les vaches au son de sa flûte, sous l\'orage.'), () => tr('Peinture pahari, Inde du Nord, vers 1780 à 1790. Cleveland Museum of Art.')],
    baton: [() => tr('Krishna porte la colline sur un doigt. Son frère Balarama l\'étaie de son bâton.'), () => tr('Peinture de Kangra, vers 1780 à 1790. Cleveland Museum of Art.')],
    metres: [() => tr('Un poème de Hemachandra et son commentaire, sur une feuille de palmier. Au milieu, un Jina.'), () => tr('Manuscrit du Gujarat, 1428. Cleveland Museum of Art.')],
    silence: [() => tr('Trois musiciens jouent devant un roi. Le premier bat le tambour.'), () => tr('Peinture du Malwa, vers 1650. Cleveland Museum of Art.')],
    cercle: [() => tr('Shiva danse dans un cercle de flammes, le tambour dans une main, le feu dans une autre.'), () => tr('Bronze chola du Tamil Nadu, XIe siècle. Cleveland Museum of Art.')],
    dons: [() => tr('Durga et ses nombreux bras, chacun avec son arme.'), () => tr('Sculpture du Bengale, XIIe siècle. Metropolitan Museum.')],
    formes: [() => tr('L\'asura, sous sa forme de buffle, fait face à Durga sur son char.'), () => tr('Peinture pahari, Inde du Nord, vers 1830. Cleveland Museum of Art.')],
    instant: [() => tr('Dans cette version, l\'asura sort du cou tranché du buffle.'), () => tr('Peinture pahari, Inde du Nord, vers 1700 à 1710. Cleveland Museum of Art.')],
    corde: [() => tr('Un autel de briques en forme de faucon, tracé d\'après les Shulba Sutra.'), () => tr('Planche de George Thibaut, Calcutta, 1875.')],
    place: [() => tr('Le roi Bali offre la terre à Vamana, le nain à l\'ombrelle.'), () => tr('Peinture pahari, Inde du Nord, XVIIIe siècle. Cleveland Museum of Art.')],
    navire: [() => tr('Le navire de Manu et des sept sages, attaché à la corne du poisson.'), () => tr('Peinture du Garhwal, vers 1860 à 1870. Victoria and Albert Museum.')],
    krama: [() => tr('Le début du Rig Veda, mot par mot. Les traits rouges notent les accents.'), () => tr('Manuscrit indien, début du XIXe siècle. Collection Schøyen.')],
    seuil: [() => tr('Narasimha tue Hiranyakashipu, couché sur ses cuisses.'), () => tr('Lithographie de Calcutta, vers 1875 à 1880. Metropolitan Museum.')],
    soufflet: [() => tr('Le marteau de Thor, sous un visage barbu.'), () => tr('Pierre runique d\'Åby, en Suède. Dessin publié par George Stephens, 1878.')],
    enclume: [() => tr('Thor avec son marteau, ses gants de fer et sa ceinture de force.'), () => tr('Manuscrit islandais SÁM 66, peint par Jakob Sigurðsson, 1765-1766.')],
    pre: [() => tr('Le temple d\'Uppsala, avec sa chaîne d\'or, son arbre et sa source.'), () => tr('Gravure d\'Olaus Magnus, 1555, cinq siècles après la fin du temple.')],
    chat: [() => tr('Freyja sur son char, tiré par deux chats.'), () => tr('Dessin de Ludwig Pietsch, 1865.')],
    riens: [() => tr('Fenrir lié. Un fleuve coule de sa gueule.'), () => tr('Manuscrit islandais AM 738 4to, vers 1680.')],
    gage: [() => tr('Fenrir referme sa gueule sur la main de Týr.'), () => tr('Manuscrit islandais SÁM 66, peint par Jakob Sigurðsson, 1765-1766.')],
    rame: [() => tr('Tirésias parle à Ulysse, au pays des morts.'), () => tr('Johann Heinrich Füssli, vers 1780 à 1785.')],
    pomme: [() => tr('Éris, avec ses ailes. Son nom est écrit à côté d\'elle.'), () => tr('Coupe attique, vers 575 à 525 avant notre ère. Musée de Berlin.')],
    banquet: [() => tr('Les noces de Thétis et de Pélée : il la conduit par la main.'), () => tr('Boîte du Peintre du Mariage, Athènes, vers 470 à 460 avant notre ère. Musée du Louvre.')],
    treve: [() => tr('Un guerrier tend sa coupe. On y verse le vin de l\'offrande.'), () => tr('Vase attribué au Peintre d\'Altamura, vers 470 avant notre ère. Metropolitan Museum.')],
    jugement: [() => tr('Le jugement de Pâris : les déesses s\'avancent.'), () => tr('Cruche signée du potier Euthymidès, vers 520 à 510 avant notre ère. Metropolitan Museum.')],
  };
  /* His mark instead of a title: a scroll and a quill, between two ornaments in the ink of the people (archives.css). */
  const EMBLEM = '<div class="mar-mark" aria-hidden="true"><span><img src="assets/ui/icons/skills/scroll.webp" alt="" draggable="false"><img src="assets/ui/icons/skills/feather.webp" alt="" draggable="false"></span></div>';
  /* The sheet: `html` comes after the note, for a lesson that has more to show. */
  function sheet(sky, id, note, html) {
    const d = DOCS[id], cap = d && `<figcaption><b>${esc(d[0]())}</b><small>${esc(d[1]())}</small></figcaption>`;
    return `<article class="mar is-${sky}" aria-label="${esc(tr('Carnet du mythologue'))}">${EMBLEM}${d ? `<figure><button type="button" data-archive aria-label="${esc(tr('Voir le document en grand'))}" title="${esc(tr('Voir le document en grand'))}"><img src="assets/ui/archives/${id}.webp" alt="${esc(d[0]())}" draggable="false"></button>${cap}</figure>` : ''}<p>${esc(note)}</p>${html || ''}</article>`;
  }
  /* The document in large, over everything. It takes its own clicks and keys, so that the page behind does not move. */
  function enlarge(button) {
    const box = document.createElement('dialog'), from = button.closest('.mar'); box.className = 'mar-large'; box.style.setProperty('--title', getComputedStyle(from).getPropertyValue('--title')); box.setAttribute('aria-label', button.querySelector('img').alt);
    box.innerHTML = `<div class="${from.className}">${from.querySelector('figure').innerHTML}</div>`; const b = box.querySelector('button'); b.setAttribute('aria-label', tr('Fermer')); b.title = tr('Fermer'); b.removeAttribute('data-archive');
    for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'keyup', 'contextmenu']) box.addEventListener(t, (e) => { e.stopPropagation(); });
    box.addEventListener('click', (e) => { e.stopPropagation(); box.close(); }); box.addEventListener('close', () => { box.remove(); if (button.isConnected) button.focus(); });
    document.body.appendChild(box); box.showModal();
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-archive]'); if (b) { e.stopPropagation(); enlarge(b); } }, true);
  /* The collection, in the Codex (js3d/codex-ui.js, docs/07 « Archives »): only the notes that have a document. A quest played to its end leaves its own there, for ever ; nothing more is saved, it is read from the quests. */
  const NOTES = {};   // id → { sky, note }, given by each lesson
  const keep = (sky, notes) => { for (const id in notes) NOTES[id] = { sky: sky, note: notes[id] }; };
  const found = (quest, id) => !!MFSettings.get('allCards') || (id === 'fuse' ? MFQuests.everMarked(quest, 'fused') : MFQuests.ever(quest, QUESTS[quest].pieces.find((g) => g.id === id)));   // fuse: the Aegis made whole, once its lessons are learnt
  /* Every document of a people, in the order of its trials: { id, sky, trial, found }. */
  function of(sky) {
    return trialsOf(sky).flatMap((T) => Object.keys(QUESTS).filter((q) => QUESTS[q].trial === T.id).flatMap((q) => QUESTS[q].pieces.map((g) => g.id).concat(q === 'egide' ? ['fuse'] : []).filter((id) => DOCS[id] && NOTES[id]).map((id) => ({ id: id, sky: sky, trial: T.id, found: found(q, id) }))));
  }
  const all = () => FACTION_MENU_IDS.flatMap(of), page = (id) => sheet(NOTES[id].sky, id, NOTES[id].note());
  return { sheet, DOCS, keep, of, all, page };
})();
