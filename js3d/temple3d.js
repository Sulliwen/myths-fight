/* =====================================================================
 * Myths Fight 3D — temple3d.js
 * The temple of Heliopolis (docs/20 « Le temple d'Héliopolis »): a place of its own, outside of any match, where a priest teaches the four lessons that help against Ra.
 * One touches a place and the volunteer walks there ; the camera comes closer, the lesson is played, then a sheet tells what is known from what the game invents.
 * Three quests are taught there, one at a time (QUEST): « Le porteur d'eau », against Hapy (js/pails.js), where a volunteer learns to carry a jar on his head ; the service of Ra ; and before it the House of Life, where one learns to read the stelae of the guard of Osiris (« La Maison de Vie », js3d/glyphs.js).
 * Rules of the lessons: js/lessons.js ; numbers: LESSONS ; what they bring: FEATS.offrandes (js/data.js). Models: assets/models/sources/decor/temple.py.
 * Drawn by the renderer of the game on its own canvas, under the menu, which is transparent on this page (assets/ui/menus/temple.css).
 * ===================================================================== */
const Temple3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), V3 = (x, y, z) => new THREE.Vector3(x, y, z); let QUEST = 'temple', wish = '';   // wish: the quest whose door the player pushed, even long after it was completed
  function choose(id) { wish = QUESTS[id] && QUESTS[id].place === 'temple' && MFQuests.isOpen(id) ? id : ''; }
  const reads = () => QUEST === 'ecriture', bears = () => QUEST === 'porteur';
  /* What the page says of each quest. gold: at the start of the challenge, for each lesson ; hello, done: the priest, before the first lesson and after the last. */
  const ABOUT = {
    porteur: { gold: () => PAILS.gold, title: () => tr('Le porteur d\'eau'), face: () => tr('Face à Hâpy'), defy: () => tr('Défier Hâpy'), hello: () => tr('Hâpy veut la juste quantité, pas une goutte de plus. Voici votre volontaire : il l\'a appris ce matin. Touchez la première leçon.'), done: () => tr('Il ne renverse plus rien, et il sait compter. Allez porter son eau à Hâpy.') },
    ecriture: { gold: () => FEATS.crosse.gold, title: () => tr('La Maison de Vie'), face: () => tr('Face à Osiris'), defy: () => tr('Défier Osiris'), hello: () => tr('Osiris fait garder sa crosse par des sphinx. Ils ne laissent passer que celui qui lit ce qui est écrit à leurs pieds. Touchez la première stèle, nous commencerons là.'), done: () => tr('Vous lisez comme un scribe. Allez dire leurs formules aux sphinx d\'Osiris.') },
    temple: { gold: () => FEATS.offrandes.gold, title: () => tr('Le temple d\'Héliopolis'), face: () => tr('Face à Rê'), defy: () => tr('Défier Rê'), hello: () => tr('Thot m\'a parlé de vous. Rê ne veut pas de vos armes : il veut être servi. Touchez le jardin, nous commencerons là.'), done: () => tr('Je n\'ai plus rien à vous apprendre. Allez servir Rê, comme on le sert ici.') },
  }, about = () => ABOUT[QUEST];
  const ids = () => QUESTS[QUEST].pieces.map((p) => p.id), piece = (id) => QUESTS[QUEST].pieces.find((p) => p.id === id), learnt = (id) => MFQuests.got(QUEST, piece(id));
  const nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => learnt(id) || id === nextOne();

  /* --- Words --- */
  const NAME = { tenir: () => tr('Tenir'), marcher: () => tr('Marcher'), encaisser: () => tr('Encaisser'), mesurer: () => tr('Mesurer'), jardin: () => tr('Le jardin'), bassin: () => tr('Le bassin'), heures: () => tr('Les heures'), service: () => tr('Le service'), regard: () => tr('Le regard des signes'), sons: () => tr('Les sons'), muets: () => tr('Les signes muets'), cartouche: () => tr('Les cartouches') };
  const THING = Object.assign({ ished: () => tr('Arbre ished') }, Feats3D.GIFT);
  const GESTURE = { torche: () => tr('Allumer la torche'), encens: () => tr('Brûler l\'encens'), sceau: () => tr('Briser le sceau'), verrou: () => tr('Tirer le verrou'), hymne: () => tr('Chanter l\'hymne'), lin: () => tr('Vêtir de lin'), huile: () => tr('Oindre d\'huile'), pas: () => tr('Effacer ses pas') };
  const INTRO = {
    tenir: () => fill(tr('La jarre est pleine, et le vent se lève. Restez toujours dessous : appuyez, puis glissez du côté où elle penche. Tenez {0} secondes.'), LESSONS.tenir.hold),
    marcher: () => tr('Cette fois, il marche. Gardez-le sous la jarre, comme tout à l\'heure. Le sable la balance. Les marches la font basculer : en arrière quand il monte, en avant quand il descend.'),
    encaisser: () => tr('Mes apprentis vont lancer des balles, en trois séries, et chaque choc fait pencher la jarre. Glissez vers le bas pour plier les genoux : ils absorbent le coup. Et restez toujours dessous.'),
    mesurer: () => tr('Une jarre de 3 litres, une jarre de 5 litres, et ce bassin. Je vous demande une quantité, vous la trouvez : remplissez, videz, versez l\'une dans l\'autre.'),
    jardin: () => tr('Ce rouleau dit ce que Rê reçoit ici. Lisez-le bien : je le referme, puis vous cueillerez de mémoire.'),
    bassin: () => fill(tr('Dix jours de pureté avant de servir. Lavez-vous chaque jour, rasez-vous un jour sur deux. Au matin, après le dixième jour, sortez. Comptez vous-même : personne ne le fera pour vous.'), LESSONS.bassin.days),
    heures: () => tr('La tête de cette règle fait de l\'ombre. Le matin, l\'ombre s\'étend sur la règle. À midi, elle disparaît presque. Le soir, elle tombe de l\'autre côté. Brûlez la résine le matin, la myrrhe à midi, le kyphi le soir.'),
    service: () => tr('Voici les gestes du service, tels qu\'on les fait chaque matin devant le dieu. Je les montre, vous les refaites dans le même ordre.'),
    regard: () => tr('Nos lignes vont dans un sens ou dans l\'autre. Pour savoir où commencer, regardez les bêtes et les gens : ils sont tournés vers le début. Allez à leur rencontre.'),
    sons: () => tr('Certains signes valent un seul son. Je vous en montre quatre à la fois. Retenez-les : je les cache, puis je vous interroge.') + ' ' + tr('Le carnet, à gauche, est à vous : même les scribes prennent des notes.'),
    muets: () => tr('Le dernier signe d\'un mot ne se dit pas, il se regarde. Il montre de quoi l\'on parle : deux jambes pour marcher, un soleil pour le jour.'),
    cartouche: () => tr('Une boucle de corde entoure les noms des rois : c\'est le cartouche. Lisez ces quatre noms, son par son. Vous savez tout ce qu\'il faut.'),
  };
  const WRONG = {
    laitue: () => tr('La laitue est la plante de Min, le dieu qui fait pousser. Elle n\'est pas sur la liste de Rê.'),
    poisson: () => tr('Du poisson ? Thèbes en reçoit par milliers. La liste d\'Héliopolis n\'en a pas un seul.'),
    ished: () => tr('Ne cueillez pas l\'ished ! C\'est sur ses feuilles que Thot écrit le nom du roi.'),
  };
  const HOUR = [() => tr('C\'était le matin : l\'ombre s\'étend sur la règle. Il fallait la résine.'), () => tr('C\'était midi : presque plus d\'ombre. Il fallait la myrrhe.'), () => tr('C\'était le soir : l\'ombre tombe derrière la tête. Il fallait le kyphi.')];
  /* What the priest answers to what just happened. */
  function answer(L) {
    const w = L.word, left = L.id === 'jardin' ? LESSONS.jardin.good.length - L.got.length : 0;
    if (L.id === 'encaisser' && !L.on) return tr('Appuyez, puis glissez : sur les côtés pour rester sous la jarre, vers le bas pour plier les genoux. L\'arc vert, c\'est la force de ses jambes.');
    if (L.id === 'encaisser') return L.spent ? tr('Ses jambes n\'en peuvent plus. Laissez-le se relever.') : w && w.t <= L.t && L.t - w.t < 1.2 ? (w.k === 'held' ? tr('Bien. Ses genoux ont pris le choc.') : tr('Trop raide ! La jarre prend tout le choc. Rattrapez-la.')) : [tr('Pliez les genoux juste avant le choc, puis relevez-vous.'), tr('Plus vite, maintenant. Et méfiez-vous des feintes.'), tr('Ils lancent tous les deux. Regardez la balle qui arrive, pas la main qui lance.')][L.r] || '';
    if (hung()) return !L.on ? tr('Appuyez, puis glissez pour déplacer le volontaire.') : L.g === 'sable' ? tr('Le sable la balance.') : L.g === 'marche' ? tr('Les marches la font basculer.') : tr('Restez sous la jarre.');
    if (L.id === 'mesurer') { const n = LESSONS.mesurer.rounds[L.round]; return L.right >= 0 ? (n === 1 ? tr('C\'est juste : 1 litre.') : fill(tr('C\'est juste : {0} litres.'), n)) : n === 1 ? tr('Il me faut exactement 1 litre.') : fill(tr('Il me faut exactement {0} litres.'), n); }
    if (L.id === 'jardin') return !w || w.k === 'shut' ? tr('Le rouleau est refermé. Touchez dans le jardin ce que Rê reçoit.') : w.k === 'wrong' ? WRONG[w.of]() : left === 1 ? tr('Bien. Il en manque une.') : fill(tr('Bien. Il en manque {0}.'), left);
    if (L.id === 'bassin') return !w || L.day || L.k > 0.5 ? tr('Le soleil se lève, puis se couche : un jour est passé.') : tr('Premier jour. Lavez-vous avant la nuit.');
    if (L.id === 'regard') return L.cols ? tr('Deux colonnes, cette fois. Par laquelle commence-t-on ?') : tr('De quel côté commence cette ligne ?');
    if (L.id === 'sons') return L.open > 0 ? (w && w.k === 'wrong' ? fill(tr('Non, c\'est {0} : « {1} ». Regardez encore.'), Glyphs.SOUND[w.of][2](), Glyphs.SOUND[w.of][1]) : w ? tr('Bien. En voici quatre autres.') : tr('Voici quatre signes et leur son.')) : tr('Quel son vaut le signe gravé sur la stèle ?');
    if (L.id === 'muets') return fill(tr('On lit « {0} », puis vient un signe muet : {1}. De quoi parle ce mot ?'), Glyphs.WORD[L.w][1], Glyphs.WORD[L.w][2]());
    if (L.id === 'cartouche') return L.at ? tr('Bien. Et ensuite ?') : L.round === 0 ? tr('Un roi de la sixième dynastie. Quel est son premier son ?') : L.round === 1 ? tr('Son père, qui a fondé la dynastie. Quel est le premier son ?') : L.round === 2 ? tr('Les plus vieux textes des pyramides sont chez lui. Le lièvre vaut deux sons à lui seul ; l\'eau dessous répète le second, on ne la lit pas.') : tr('Le dernier regarde de l\'autre côté. Commencez par le bon bout : sa pyramide est la plus grande.');
    if (L.id === 'heures') return !w ? tr('Regardez l\'ombre. Quel encens, à cette heure ?') : tr('C\'est la bonne heure. Et maintenant ?');
    return L.show >= 0 ? tr('Regardez bien.') : !w || w.k === 'yours' ? tr('À vous.') : w.k === 'more' ? tr('Bien. Le rite est plus long.') : tr('Bien. Et ensuite ?');
  }
  /* A mistake stops the lesson: he explains, and the player starts again when ready. The garden goes on: its scroll has opened again. */
  const FAULT = {
    fell: () => tr('Elle est tombée. N\'attendez pas qu\'elle penche beaucoup : passez dessous tout de suite, sans aller trop loin.'), dropped: () => tr('Elle est tombée. Pliez les genoux juste avant le choc, puis relevez-vous : des jambes fatiguées n\'absorbent plus rien. On reprend cette série.'), trip: () => tr('Elle est tombée. Regardez le sol qui arrive : le volontaire doit bouger en même temps que la jarre. Vous repartez de la dernière dalle.'),
    dry: () => tr('Un jour sans eau, et tout est à refaire. On entre propre chez Rê, ou on n\'entre pas.'), hairy: () => tr('Deux jours sans rasoir : un poil suffit à souiller le service. Recommençons.'),
    late: () => tr('Les dix jours sont passés depuis longtemps ! Le service a commencé sans vous.'),
    early: (w) => fill(w.left === 1 ? tr('Il manquait un jour. À Éléphantine, un prêtre fut accusé d\'être entré après sept jours seulement.') : tr('Il manquait {0} jours. À Éléphantine, un prêtre fut accusé d\'être entré après sept jours seulement.'), w.left),
    cold: (w) => tr('La braise s\'est éteinte.') + ' ' + HOUR[w.hour](), wrong: (w) => (w.hour >= 0 ? HOUR[w.hour]() : w.after ? fill(tr('Non. Après « {0} », vient « {1} ». Regardez encore.'), GESTURE[w.after](), GESTURE[w.of]()) : fill(tr('Non. Tout commence par « {0} ». Regardez encore.'), GESTURE[w.of]())),
  };
  const wrongRead = { regard: (w) => (w.way === 'g' ? tr('Non. Les signes regardaient à gauche : on commençait par la gauche.') : tr('Non. Les signes regardaient à droite : on commençait par la droite.')), muets: (w) => fill(tr('Non. Le signe muet montrait {0} : « {1} ».'), Glyphs.WORD[w.of][2](), Glyphs.WORD[w.of][3]()), cartouche: () => tr('Ce n\'est pas ce son. Reprenons ce nom depuis le début.') };
  const fault = () => { const w = L && L.word; if (w && wrongRead[L.id]) return w.k === 'wrong' ? wrongRead[L.id](w) : ''; return w && !['jardin', 'sons', 'mesurer'].includes(L.id) && FAULT[w.k] ? FAULT[w.k](w) : ''; };
  const BRINGS = {
    tenir: () => tr('Un volontaire portera la jarre à la place de vos soldats. Il résiste bien mieux aux coups. Mais s\'il meurt, le défi est perdu.'), marcher: () => tr('Votre volontaire marchera une fois et demie plus vite.'),
    encaisser: () => tr('Les coups ne feront plus tomber une goutte de sa jarre.'), mesurer: () => tr('Votre volontaire saura compter avec deux jarres. Vous n\'aurez plus à remplir à vue de nez.'),
    jardin: () => tr('Dattes, figues, raisin, lotus et miel pousseront près de votre Sanctuaire.'), bassin: () => tr('Un volontaire se purifiera dans le fleuve et portera vos offrandes, en lin blanc.'),
    heures: () => tr('Votre volontaire brûlera l\'encens de l\'heure : l\'offrande vaudra bien plus.'), service: () => tr('Son plateau tiendra trois offrandes, et chaque service soignera vos troupes.'),
    regard: () => tr('Un volontaire instruit vous attendra. Il lira les stèles des deux premiers sphinx, et ils laisseront passer toute votre escorte.'), sons: () => tr('Votre volontaire lira aussi les stèles de la deuxième paire.'),
    muets: () => tr('Votre volontaire lira aussi les stèles de la troisième paire.'), cartouche: () => tr('Votre volontaire saura saluer Osiris par son nom, devant le dernier sphinx. C\'est lui qui garde la crosse.'),
  };
  /* What is known, then what the game invents. Sources: docs/20. */
  const SHEET = {
    tenir: [() => tr('Dans la tombe de Rekhmirê, à Thèbes, des jardiniers portent l\'eau avec un bâton sur l\'épaule et une jarre accrochée à chaque bout.'), () => tr('La jarre sur la tête, et cet entraînement. Nous n\'avons trouvé aucune source qui les montre chez un porteur d\'eau égyptien.')],
    marcher: [() => tr('À Deir el-Médineh, le village des artisans des tombes royales, il n\'y avait pas d\'eau. On y a cherché un puits, sans succès. Des porteurs d\'eau, au service de l\'État, la livraient.'), () => tr('Ce chemin de sable et de marches. Et les porteurs du village avaient des ânes.')],
    encaisser: [() => tr('À Béni Hassan, sur un mur de la tombe de Baqet III, des femmes jonglent avec trois balles. L\'une d\'elles croise les bras. C\'est la plus ancienne image de jonglerie que l\'on connaisse.'), () => tr('Ces lancers. Rien ne dit que l\'on visait des porteurs d\'eau pour les endurcir.')],
    mesurer: [() => tr('Les Égyptiens mesuraient en hin, un peu moins d\'un demi-litre. Dix hin font un hékat. Et le long du Nil, des escaliers gradués, les nilomètres, disaient la hauteur de la crue.'), () => tr('Le litre, qui date de la Révolution française. Et l\'énigme des deux jarres : la plus ancienne que l\'on connaisse est dans la chronique d\'un abbé allemand, vers 1240.')],
    jardin: [() => tr('Le Papyrus Harris, un rouleau de quarante mètres, compte les dons de Ramsès III aux temples. Rê d\'Héliopolis y reçoit des dattes, des figues, du raisin, du miel et des fleurs de lotus. Les reliefs montrent Thot écrivant le nom du roi sur les feuilles de l\'arbre ished.'), () => tr('Ce jardin. Et rien ne dit qu\'une laitue ou un poisson aurait fâché Rê : ils manquent à la liste, c\'est tout ce que l\'on sait.')],
    bassin: [() => tr('Les prêtres se purifiaient avant leur service. Selon Hérodote, ils se rasaient tout le corps un jour sur deux, et se lavaient deux fois le jour et deux fois la nuit. Un papyrus accuse un prêtre d\'Éléphantine d\'être entré trop tôt, après sept jours de purification seulement.'), () => tr('Une seule toilette par jour, et dix jours en moins d\'une minute : le vrai compte de jours est mal connu. Face à Rê, un bain dans le fleuve suffira.')],
    heures: [() => tr('Les Égyptiens lisaient l\'heure sur des règles à ombre dès le temps de Thoutmôsis III. Selon Plutarque, un auteur grec, ils offraient au Soleil de la résine le matin, de la myrrhe à midi et du kyphi le soir.'), () => tr('La taille de cette règle : celle de Berlin mesure 23 cm. Sa barre du haut est une hypothèse. Et à midi, on retournait la règle pour que l\'ombre y reste.')],
    regard: [() => tr('Les hiéroglyphes se lisaient le plus souvent de droite à gauche, parfois de gauche à droite, ou en colonnes. De part et d\'autre d\'une porte, les deux textes se regardaient. Une Maison de Vie, près des temples, copiait et gardait les livres.'), () => tr('Cette cour. Et un apprenti commençait par une écriture plus rapide, le hiératique, sur des éclats de pierre, pendant des années.')],
    sons: [() => tr('Une vingtaine de signes valent un seul son. Champollion les a déchiffrés en 1822, à partir de noms de rois écrits aussi en grec. Les Égyptiens ne notaient pas les voyelles.'), () => tr('Notre prononciation. Nous ajoutons des « e » pour pouvoir lire à voix haute : personne ne sait comment ces mots sonnaient vraiment. Et l\'on discute encore de ce que montre le disque rayé.')],
    muets: [() => tr('Ces signes muets s\'appellent des déterminatifs. L\'écriture n\'avait pas d\'espaces : ils aidaient aussi à voir où un mot finit. Le chat se disait à peu près comme il miaule, « miou ».'), () => tr('Rien dans les mots, qui sont dans les dictionnaires. Mais un scribe pouvait les écrire de plusieurs façons, et le jeu n\'en montre qu\'une.')],
    cartouche: [() => tr('Khoufou est le vrai nom de Khéops, qui est sa forme grecque. Il abrège une phrase : « Khnoum me protège ». Des papyrus racontent comment les pierres de sa pyramide arrivaient en bateau ; on cherche encore comment les dernières ont été montées.'), () => tr('Cette formule face aux sphinx. Le salut à Osiris vient d\'une stèle du Louvre, les autres de la pyramide d\'Ounas ; aucun sphinx ne les a jamais demandées.')],
    service: [() => tr('Un papyrus de Karnak et les murs d\'Abydos décrivent le service du matin : la lumière, l\'encens, le sceau d\'argile, le verrou, les hymnes, les étoffes, les huiles. En sortant, on effaçait ses pas. En principe, le roi officiait ; un prêtre le remplaçait.'), () => tr('Le vrai rite avait des dizaines de gestes, et celui de Karnak est pour Amon. Pour Rê à Héliopolis, on suppose qu\'il se ressemblait.')],
  };

  /* --- Icons --- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  const ICON = {
    tenir: line('M9 5l7-1.500M10 5.200c.5 2-3.500 4-2.500 8 1 3.500 4 4.500 7 3.800s5-3.200 4-6.500c-1-4-4-3.500-3.500-6.500M4 21c2-3 5-3 7-2'), marcher: line('M7 13c-3 0-4-9 0-9s4 9 0 9zM6 17h2M17 17c-3 0-4-9 0-9s4 9 0 9zM16 21h2'), encaisser: line('M17 7a3.200 3.200 0 1 0 .1 0zM3 5l6 3M3 10h6M3 15l6-2'), mesurer: line('M3 8h6l-1 3c2 1 2.500 8-.5 9h-3C1.500 19 2 12 4 11zM13 4h8l-1.500 4c3 2 3 11 0 12h-5c-3-1-3-10 0-12z'),
    croix: line('M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3'), glisser: line('M8 7l-5 5 5 5M16 7l5 5-5 5M4 12h16', 2.4), fill: line('M12 3v9M8 9l4 4 4-4M4 14c0 5 3 7 8 7s8-2 8-7'), empty: line('M4 10c0 5 3 7 8 7s8-2 8-7M12 13V3M8 7l4-4 4 4M8 21h8'), pour0: line('M4 5v14M20 12H9M15 7l5 5-5 5'), pour1: line('M20 5v14M4 12h11M9 7l-5 5 5 5'),
    jardin: line('M12 21V11M12 13C6 13 4 9 4 5c5 0 8 3 8 8zM12 11c0-5 3-7 8-7 0 5-3 8-8 8'), bassin: line('M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 2-6 6-11zM9 15a3 3 0 0 0 3 3'), heures: line('M12 7a5 5 0 1 0 .1 0zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2'), service: line('M4 21V6h16v15M12 6v15M2 3h20M2 21h20M9.500 13v2M14.500 13v2'),
    regard: line('M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 .1 0zM7 17l-2 4M15 18c0 3 3 4 5 2'), sons: line('M4 9v6h4l6 5V4L8 9zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14'), muets: line('M12 3a9 9 0 1 0 .1 0zM8 10v.5M16 10v.5M8 16h8'), cartouche: line('M8 3h8c4 0 4 15 0 15H8C4 18 4 3 8 3zM5 21h14M9 8h6M9 12h6'), gauche: line('M20 12H4M10 5l-7 7 7 7', 2.6), droite: line('M4 12h16M14 5l7 7-7 7', 2.6),
    lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3), wash: line('M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 2-6 6-11z'), shave: line('M4 20L13 11M13 11c-2-3 0-7 7-8 0 7-4 10-7 8z'), out: line('M10 4H4v16h6M9 12h11M15 7l5 5-5 5'),
    torche: line('M12 22v-9M9 13h6l-1 4h-4zM12 11c-4-1-3-5 0-9 3 4 4 8 0 9z'), encens: line('M5 14h14c0 5-3 7-7 7s-7-2-7-7zM12 11c-3-2 3-5 0-9'), sceau: line('M12 4a8 8 0 1 0 .1 0zM12 4l-2 5 4 3-3 3 2 5'), verrou: line('M3 9h12v6H3zM15 12h6M18 9v6M7 5v14M11 5v14'),
    hymne: line('M9 18a3 3 0 1 1-.1 0zM11.500 20V5l8-2v12M16.500 14a3 3 0 1 1-.1 0z'), lin: line('M7 3h10l2 18H5zM10 3l-1 18M14 3l1 18'), huile: line('M9 3h6M10 3v4c-4 2-5 5-5 8 0 4 3 6 7 6s7-2 7-6c0-3-1-6-5-8V3M6 14h12'), pas: line('M7 13c-3 0-4-9 0-9s4 9 0 9zM6 17h2M17 17c-3 0-4-9 0-9s4 9 0 9zM16 21h2'),
  };
  const ISHED = '<path d="M12 22c-7-5-8-13 0-20 8 7 7 15 0 20z" fill="#4f8a4a"/><path d="M12 20V5" stroke="#cfe8a8" stroke-width="1.4"/><rect x="9" y="8" width="6" height="8" rx="3" fill="none" stroke="#F6C453" stroke-width="1.6"/>', pic = (id) => svg(id === 'ished' ? ISHED : Feats3D.PIC[id]);

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, was = false, shown = '', beat = 0;   // at: the lesson one is in, '' in the court ; phase: intro, play, sheet
  const hung = () => at === 'tenir' || at === 'marcher' || at === 'encaisser';   // the lessons of balance
  const paused = () => phase !== 'play' || !!fault() && !resumed; let resumed = true;
  const rng = () => Math.random();
  function go(id) {
    if (!open(id)) return false; at = id; phase = 'intro'; L = null; const S = SPOT[id]; walk(her, S.stand); walk(priest, S.priest); aim(id); return true;
  }
  function court() { at = phase = ''; L = null; resumed = true; walk(her, bears() ? [1.2, 3.1] : HOME); walk(priest, bears() ? [-0.7, 3.2] : DESK); aim('cour'); doors = 0; }
  function begin() { L = startLesson(at, rng); phase = 'play'; resumed = true; doors = 0; engrave(); tip = null; if (at === 'bassin') walk(her, SPOT.bassin.water); }
  function finish() {
    phase = 'sheet'; const first = MFQuests.learn(QUEST, at); Sound.quest(first ? 'won' : 'open'); if (at === 'bassin') { her.linen = true; walk(her, SPOT.bassin.stand); }
  }
  /* Alpha: a click on the words of the teacher (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); resumed = true; endLesson(L); if (at === 'service') doors = 1; finish(); }
  /* A tap of the player inside a lesson. */
  function play(what, id) {
    const had = L.word && L.word.n, done = actLesson(L, what, id); if (!done) return;
    if (what === 'pick') walk(her, SOURCE[id].to || [SOURCE[id].x + 1.3, SOURCE[id].z]);
    if (what === 'wash') splash(); if (what === 'burn') puff(id, 26); if (what === 'do' && id === 'encens' && done !== 'wrong') puff('resine', 14);
    if (bears()) { if (at === 'mesurer' && what !== 'next') { tip = { what: what, i: +id, t: 0 }; Sound.quest(L.word && L.word.n !== had ? 'open' : 'water'); } else Sound.select(); if (L.done) finish(); return; }
    if (L.done) { if (at === 'service') doors = 1; finish(); return; }
    if (L.word && L.word.n !== had) { if (fault()) { resumed = false; doors = 0; Sound.error(); return; } engrave(); if (done === 'wrong') { Sound.error(); return; } }
    if (done === 'wash') Sound.quest('water'); else if (done === 'more') Sound.quest('open'); else Sound.quest('give');
  }

  /* --- The page: the places, over the scene, and the priest at its side --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const tool = (act, icon, label, on) => btn(act, `${icon}<small>${esc(label)}</small>`, 'mtp-tool' + (on ? ' is-on' : ''), ` title="${esc(label)}" aria-pressed="${!!on}"`);
  function spots() {
    if (!at) return ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : fill(tr('Après « {0} »'), NAME[ids()[i - 1]]());
      return btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join('');
    if (at === 'jardin' && phase === 'play' && !(L.open > 0)) return Object.keys(SOURCE).map((id) => btn('pick:' + id, `<b>${esc(THING[id]())}</b>`, 'mtp-source' + (L.got.includes(id) ? ' is-done' : ''), ` data-spot="${id}"${L.got.includes(id) ? ' disabled' : ''}`)).join('');
    return '';
  }
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  const pickOne = (act, l, text) => `<div class="mtp-tools is-words${l.length > 3 ? ' is-many' : ''}">${l.map((k) => btn(act + ':' + k, esc(text(k)), 'mtp-word')).join('')}</div>`;
  function board() {   // what the lesson puts under the words of the priest
    const K = LESSONS[at], G = Glyphs;
    if (at === 'encaisser') return pips(L.r, K.series.length) + `<ul class="mtp-gauges"><li><span>${esc(tr('Ses jambes'))}</span><div class="mtp-bar"><b></b></div></li><li><span></span><div class="mtp-bar is-count"><b></b></div></li></ul>`;
    if (hung()) return `${at === 'marcher' ? `<div class="mtp-road" aria-hidden="true">${K.road.map(([g, n]) => `<span class="is-${g}" style="flex:${n}"></span>`).join('')}<i></i></div>` : ''}<div class="mtp-pad" role="slider" tabindex="0" aria-label="${esc(tr('Déplacer le volontaire'))}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${Pails3D.VASE}"/></svg><i>${svg(ICON.glisser)}</i></div>${at === 'tenir' ? '<div class="mtp-bar"><b></b></div>' : ''}`;
    if (at === 'mesurer') return pips(L.round + (L.right >= 0 ? 1 : 0), K.rounds.length) + K.caps.map((cap, i) => `<div class="mtp-jar${L.right === i ? ' is-right' : ''}" role="group" aria-label="${esc(fill(tr('Jarre de {0}, contenant {1}'), cap, L.hold[i]))}"><svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="mtpJar${i}"><path d="${Pails3D.VASE}"/></clipPath></defs><path fill="#D9B98A" d="${Pails3D.VASE}"/><g clip-path="url(#mtpJar${i})"><rect width="40" height="40" fill="#4FB3E8" transform="translate(0 ${(36 - 31 * L.hold[i] / cap).toFixed(1)})"/></g><path d="${Pails3D.VASE}" fill="none" stroke="#5B3A22" stroke-width="2.6" stroke-linejoin="round"/></svg><b>${L.hold[i]} / ${cap}</b>${L.right >= 0 ? (L.right === i ? svg(ICON.done) : '') : tool('fill:' + i, svg(ICON.fill), tr('Remplir')) + tool('empty:' + i, svg(ICON.empty), tr('Vider')) + tool('pour:' + i, svg(ICON['pour' + i]), tr('Verser'))}</div>`).join('') + (L.right >= 0 ? main('next', L.round + 1 < K.rounds.length ? tr('Mesure suivante') : tr('Continuer')) : '');
    if (at === 'regard') return pips(L.good, K.want) + `<div class="mtp-tools is-two">${tool('side:g', svg(ICON.gauche), tr('À gauche'))}${tool('side:d', svg(ICON.droite), tr('À droite'))}</div>`;
    if (at === 'sons') return L.open > 0 ? `<ul class="mtp-signs">${L.list.map((k) => `<li>${G.html(G.SOUND[k][0])}<b>${esc(G.SOUND[k][1])}</b><span>${esc(G.SOUND[k][2]())}</span></li>`).join('')}</ul><div class="mtp-bar"><b></b></div>` + main('close', tr('J\'ai retenu')) : pips(L.group * 4 + 4 - L.queue.length, K.groups.length * 4) + pickOne('sound', L.keys, (k) => G.SOUND[k][1]);
    if (at === 'muets') return pips(L.good, K.want) + pickOne('mean', L.keys, (k) => G.WORD[k][3]());
    if (at === 'cartouche') { const N = K.kings[L.round], on = new Set(G.LIT[N.id].slice(0, L.at).flat()); return pips(L.round, K.kings.length) + `<div class="mtp-name">${G.html(G.WORD[N.id][0], { frame: true, right: L.round === K.kings.length - 1, lit: (i) => on.has(i) })}</div>` + pickOne('spell', L.keys, (k) => G.SOUND[k][1]); }
    if (at === 'jardin') return L.open > 0 ? `<ul class="mtp-scroll">${L.list.map((g) => `<li>${pic(g)}<span>${esc(THING[g]())}</span></li>`).join('')}</ul><div class="mtp-bar"><b></b></div>` + main('close', tr('J\'ai retenu'))
      : `<ul class="mtp-got">${K.good.map((_, i) => `<li>${L.got[i] ? pic(L.got[i]) : ''}</li>`).join('')}</ul>`;
    if (at === 'bassin') return `<div class="mtp-sky" aria-hidden="true"><i></i></div><div class="mtp-tools">${tool('wash', svg(ICON.wash), tr('Se laver'), L.wet)}${tool('shave', svg(ICON.shave), tr('Se raser'), L.shaved)}${tool('out', svg(ICON.out), tr('Sortir'))}</div>`;
    if (at === 'heures') return `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), L.good, K.want))}">${Array.from({ length: K.want }, (_, i) => `<i${i < L.good ? ' class="is-on"' : ''}></i>`).join('')}</div><div class="mtp-bar is-ember"><b></b></div><div class="mtp-tools">${K.scents.map((s) => tool('burn:' + s, pic(s), Feats3D.SCENT[s]())).join('')}</div>`;
    return `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), L.at, K.rounds[L.round]))}">${Array.from({ length: K.rounds[L.round] }, (_, i) => `<i${i < (L.show >= 0 ? L.show + 1 : L.at) ? ' class="is-on"' : ''}></i>`).join('')}</div><div class="mtp-tools is-four${L.show >= 0 ? ' is-shown' : ''}">${L.keys.map((g) => tool('do:' + g, svg(ICON[g]), GESTURE[g](), L.show >= 0 && K.order[L.show] === g)).join('')}</div>`;
  }
  function trialButton() { const l = trialsOf('khemet'), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen('khemet', i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="khemet.${i}">${esc(about().defy())}</button>` : ''; }
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (title) => `<header><img src="assets/ui/menus/pretre.jpg" alt="" draggable="false"><div><small>${esc(tr('Le prêtre-lecteur'))}</small><h2>${esc(title)}</h2></div></header>`, say = (t, id) => QuickQuests.say(esc(t), id);
    if (!at) return head(n ? fill(tr('{0} leçons sur {1}'), n, all) : tr('Bienvenue')) + say(n === 0 ? about().hello() : n < all ? fill(tr('Vous apprenez vite. Prochaine leçon : « {0} ».'), NAME[nextOne()]()) : about().done(), n < all ? 'go:' + nextOne() : '') + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at](), 'quick') + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + QuickQuests.sheet() + `<h3>${esc(about().face())}</h3><p>${esc(BRINGS[at]() + ' ' + fill(tr('Et {0} or de plus au départ.'), about().gold()))}</p><h3>${esc(tr('Ce que l\'on sait'))}</h3><p>${esc(SHEET[at][0]())}</p><h3>${esc(tr('Ce que le jeu invente'))}</h3><p>${esc(SHEET[at][1]())}</p></div>` + main('court', tr('Retour à la cour'));
    if (!resumed) return head(NAME[at]()) + say(fault(), 'quick') + main('again', at === 'bassin' || bears() ? tr('Recommencer') : at === 'service' ? tr('Revoir les gestes') : at === 'cartouche' ? tr('Relire ce nom') : tr('Continuer'));
    return head(NAME[at]()) + say(at === 'jardin' && L.open > 0 && !L.word ? tr('Voici ce que Rê reçoit. Retenez tout.') : answer(L), 'quick') + board();
  }
  /* What the page shows depends on this only: it is written again when it changes, never under the finger of the player. */
  const sig = () => [at, phase, resumed, MFI18N.getLang(), MFQuests.count(QUEST), L ? [!hung() && L.word && L.word.n, L.open > 0, L.got, L.wet, L.shaved, L.day > 0 || L.k > 0.5, L.good, L.at, L.show, L.round, L.turn, L.w, L.group, L.queue && L.queue.join('-'), L.hold && L.hold.join('-')].join() : ''].join('|');
  function render() {
    engrave(); if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id : '', where = at + phase;
    pageEl.querySelector('.mtp-panel').innerHTML = panel(); pageEl.querySelector('.mtp-spots').innerHTML = spots(); pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase;
    if (id) { const b = [...pageEl.querySelectorAll('[data-act]')].find((e) => e.dataset.id === id && !e.disabled) || ((where !== render.last || L && L.right >= 0) && pageEl.querySelector('.mtp-panel .mfm-play')); if (b) b.focus({ preventScroll: true }); }
    render.last = where; free = null;
  }
  const notes = () => QUEST === 'ecriture';   // the notebook is for those who learn to read
  function page() {
    QUEST = wish || Object.keys(QUESTS).filter((id) => QUESTS[id].place === 'temple').find((id) => MFQuests.isOpen(id) && MFQuests.needed(id)) || 'temple';
    return `<div class="mtp" data-at="cour"><div class="mtp-cover"><img src="assets/ui/menus/bg-khemet.jpg" alt="" draggable="false"></div><div class="mtp-spots"></div><div class="mtp-aim" role="slider" tabindex="0" aria-label="${esc(tr('Déplacer le volontaire'))}" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" hidden><b></b><i>${svg(ICON.croix)}</i><u>${svg(line('M9 5l7 7-7 7'))}</u></div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(about().title())}</h1></header>${notes() ? Notebook.html() : ''}<section class="mtp-panel"></section></div>`;
  }
  function painted(stage) { pageEl = stage.querySelector('.mtp'); if (ready) pageEl.classList.add('is-ready'); Notebook.painted(stage); render(); }
  function act(cmd) {
    if (!ready) return; const [name, id, n] = cmd.split(':'); if (name === 'book') { Notebook.act(id, n); free = null; return; }
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick(); else if (name === 'again') { resumed = true; Sound.select(); }
    else if (phase === 'play' && resumed) play(name, id);
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'defis'; }

  /* --- Three lessons are played by hand, not by buttons: the player drags the volunteer under the jar, and down to bend his knees. Anywhere on the page. --- */
  const led = () => typeof MFUI !== 'undefined' && MFUI.mode === 'temple' && phase === 'play' && resumed && L && !L.done && hung(), lead = (x) => actLesson(L, 'lead', '' + x), dip = (y) => { if (at === 'encaisser') actLesson(L, 'dip', '' + y); };
  /* Where he is on the road of the walk: as far as he has come, and a little before or behind, as the player leads him. */
  const along = () => { if (!resumed) return her.g.position; const w = (ROAD.x1 - ROAD.x0) / L.all, x = Math.max(0, Math.min(L.all, L.d + L.x * NEAR / w)); return { x: ROAD.x0 + x * w, y: height(x) }; };
  const amp = () => at === 'tenir' ? 0.4 : 0.6, NEAR = 0.28, CHEST = 0.66, KNEE = 0.24, WIDE = LESSON_EDGE; let hand = null, key = 0, held = null, calm = 0;   // hand: the finger or the mouse that leads ; key: the arrow held down, -1 or 1
  /* The lesson may end, or stop, under the finger: lifting it must not press the button that has just come there. held: that finger ; calm: until when taps are not heard. */
  window.addEventListener('click', (e) => { if (e.timeStamp < calm && e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  function drop() { hand = null; key = 0; if (L && L.on && resumed) dip(0); }   // let go, he stands up
  window.addEventListener('pointerdown', (e) => {
    if (hand || e.button > 0 || !e.target.closest || e.target.closest('.mfm-head, [data-act]')) return;
    if (!led()) return; const pad = e.target.closest('.mtp-pad'), W = window.innerWidth; held = e.pointerId;
    const q = her.g.position, px = (x) => box.set(x, q.y, q.z).project(cam).x * W / 2, py = (y) => -box.set(q.x, y, q.z).project(cam).y * window.innerHeight / 2;
    const half = pad ? (pad.clientWidth / 2 - 22) / WIDE : Math.max(36, Math.min(Math.max(60, px(q.x + amp()) - px(q.x)), Math.min(e.clientX, W - e.clientX) / WIDE)), r = pad && pad.getBoundingClientRect();   // both ends can be reached before the edge of the screen
    hand = { id: e.pointerId, from: e.clientX, to: pad ? (e.clientX - r.left - r.width / 2) / half : L.to, pad: !!pad, half: half, top: e.clientY, dip: 0, deep: Math.max(50, py(KNEE) - py(CHEST)) }; lead(hand.to);   // on the gauge, the cursor comes under the finger ; elsewhere, the volunteer moves as far as the finger does
  });
  window.addEventListener('pointermove', (e) => { if (!hand || hand.id !== e.pointerId || !led()) return; let x = hand.to + (e.clientX - hand.from) / hand.half; if (!hand.pad && Math.abs(x) > WIDE) { x = hand.to = Math.sign(x) * WIDE; hand.from = e.clientX; } lead(x); let y = hand.dip + (e.clientY - hand.top) / hand.deep; if (y < 0 || y > 1) { y = hand.dip = y < 0 ? 0 : 1; hand.top = e.clientY; } dip(y); });   // past the end, the way back starts at once
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (held === e.pointerId) { held = null; calm = e.timeStamp + 350; } if (hand && hand.id === e.pointerId) drop(); });
  window.addEventListener('blur', drop); window.addEventListener('contextmenu', (e) => { if (hand) e.preventDefault(); });   // a long press opens no menu
  /* On a keyboard: the arrows move him, and the down arrow bends the knees. */
  window.addEventListener('keydown', (e) => {
    if (typeof MFUI === 'undefined' || MFUI.mode !== 'temple' || phase !== 'play' || !resumed || !bears()) return; const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (hung() && side) key = side; else if (at === 'encaisser' && (e.key === 'ArrowDown' || e.key === ' ')) dip(1); else return; e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key = 0; if ((e.key === 'ArrowDown' || e.key === ' ') && L && L.on) dip(0); });

  /* --- The place. A person is 1.1 high ; the gate is at the front, z = 7.4 --- */
  const HOME = [1.1, 4.7], DESK = [-0.9, 3.6], CLOCK = [6.5, -2], CHAPEL = [0, -5.2], POOL = [7.2, 3.1], TALL = 0.56;
  /* c: middle of what must be seen ; w, h: half sizes across and up the picture ; from: where the camera looks from. tall: the same on a screen held upright. */
  /* A stela of the House of Life: where it stands, how it is turned, and the player and the priest on either side of it. */
  const FRONT = { sons: 'regard', muets: 'cartouche' };   // the stela that would stand between the eye and this one is put away
  function stand4(x, z, r) { const s = Math.sin(r), c = Math.cos(r), by = (u, v) => [x + u * c + v * s, z - u * s + v * c]; return { stela: [x, z, r], c: [x, 1.02, z], w: 1.5, h: 1.15, from: [s, 0.16, c], stand: by(-1.35, 0.7), priest: by(1.35, 0.55), label: [x, 2.9, z], tall: { w: 1.15, h: 1.3, from: [s, 0.16, c] } }; }
  /* The court of the House of Life: only the four stelae need to be seen, so the eye comes closer. */
  const SCHOOL = { c: [0, 1.1, 0.2], w: 6.4, h: 4.6, from: [0.08, 1.05, 1], tall: { c: [0, 1.2, 0.4], w: 5.2, h: 5.4, from: [0, 1.25, 1] } };
  /* The water carrier: the whole court but the garden. near: how far in front of the middle things begin to be drawn: the gate and its wall stand between it and the eye. */
  const YARD = { c: [1.1, 0.4, 2.3], w: 6.2, h: 4.4, from: [0.1, 1.05, 1], near: 7.5, tall: { c: [1, 0.4, 2.4], w: 5.7, h: 5.6, from: [0.06, 1.3, 1] } }, ROAD = { z: 3.95, x0: -3.75, x1: 3.75 };
  const SPOT = {
    tenir: { c: [-2.4, 0.85, 0.7], w: 1.9, h: 1.15, from: [0.12, 0.28, 1], near: 3, tall: { w: 1.7, h: 1.5, from: [0.12, 0.75, 1], near: 99 }, stand: [-2.4, 0.7], priest: [-3.5, -0.1], label: [-2.4, 2.1, 0.4] },
    marcher: { c: [0, 0.6, ROAD.z - 0.2], w: 2.5, h: 1.15, from: [0.04, 0.85, 1], follow: true, tall: { w: 2.1, h: 1.9, from: [0.04, 1.2, 1], follow: true }, stand: [ROAD.x0, ROAD.z], priest: [-2.7, 2.6], label: [-0.6, 0.9, ROAD.z] },
    encaisser: { c: [2.55, 0.8, -0.9], w: 2.5, h: 1.35, from: [0.06, 0.36, 1], near: 3, tall: { w: 2.35, h: 1.9, from: [0.06, 0.8, 1], near: 99 }, stand: [2.55, -0.9], priest: [-0.9, -1.7], label: [2.6, 2.1, -0.9] },
    mesurer: { c: [3.8, 0.5, 2.0], w: 1.9, h: 1.2, from: [-0.3, 0.62, 1], near: 4, stand: [3.0, 1.8], priest: [2.6, 0.7], label: [4.4, 1.3, 1.9] },
    cour: { c: [0, 0.4, -0.2], w: 12.3, h: 6.7, from: [0.16, 1.05, 1], tall: { w: 10.8, h: 7.8, from: [0.1, 1.7, 1] } },
    jardin: { c: [-7.3, 0.7, 0.2], w: 7.6, h: 3.7, from: [1, 0.85, 0.12], tall: { w: 4.6, h: 7.6, from: [0.35, 1.7, 1] }, stand: [-3.1, 1.2], priest: [-3, 2.6], label: [-7.2, 1.4, 0.4] },
    bassin: { c: [7.1, 0.2, 2.9], w: 3.6, h: 2.5, from: [-0.25, 1, 1], stand: [3.5, 3.9], water: [6.6, 3.2], priest: [3.6, 2.5], label: [7.2, 0.6, 3.1] },
    heures: { c: [6.4, 0.3, -1.9], w: 2.9, h: 1.7, from: [0.05, 1, 1], stand: [3.9, -0.3], priest: [3.3, -1.5], label: [6.5, 1.6, -2.4] },
    regard: stand4(-3, 1.7, 0.42), sons: stand4(-3.1, -1.2, 0.2), muets: stand4(3.1, -1.2, -0.2), cartouche: stand4(2.9, 1.7, -0.42),
    service: { c: [0, 1.5, -4.2], w: 3.1, h: 2.2, from: [0.1, 0.36, 1], stand: [0.35, -2.1], priest: [-1.9, -1.9], label: [0, 2.4, -3.4] },
  };
  const SOURCE = {   // what grows, or stands, in the garden ; y: height of its name
    dattes: { model: 'datepalm', lib: 1, x: -9.4, z: -6.1, y: 1.6 }, ished: { model: 'ished', x: -9.1, z: -3.7, y: 1.7 }, raisin: { model: 'treille', x: -8.8, z: 0.2, y: 1.7 }, lotus: { model: 'lotus', lib: 1, x: -8.9, z: 4, y: 0.45 },
    figues: { model: 'figuier', x: -9.2, z: 6.2, y: 1.6 }, laitue: { model: 'laitues', x: -5.5, z: 0.2, y: 0.6 }, poisson: { model: 'poissons', x: -5.7, z: -4.6, y: 0.6 }, miel: { model: 'ruches', x: -5.7, z: 5.2, y: 1.1 },
  };
  /* The things of the water carrier. mates: the two apprentices who throw ; pots: on his head, then the two of the last lesson ; tip: the jar that has just been moved. */
  const MATE = [[0.55, -0.7], [4.4, -0.75]], POT = [[3.72, 2.55], [3.72, 1.55]], TREAD = [0.1, 0.2, 0.3, 0.2, 0.1]; let yard = null, mates = [], pots = [], balls = [], drops = [], tip = null, fallen = 0, body = null;
  const TINT = { resine: '#f3e2b8', myrrhe: '#d98a6a', kyphi: '#b48ae0' };
  let house = null; const stones = {};
  let S = null, cam = null, sun = null, sky = null, ready = false, asked = false, free = null, parts = {}, doors = 0, doorAt = 0, sunAt = 0.36, night = 0, ground = null, water = null, her = null, priest = null, rings = [], smoke = [], view = null, goal = null, t = 0, flame = null;
  const box = V3(), LOOK = V3();
  /* The sand: soft patches, lighter and darker. */
  function dunes() {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = makeRNG(11); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 46; i++) { const x = r() * n, y = r() * n, w = 26 + r() * 50, h = 5 + r() * 9, light = i % 2; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { g.save(); g.translate(x + dx, y + dy); g.rotate(-0.35); g.scale(w, h); const l = g.createRadialGradient(0, 0, 0, 0, 0, 1), k = light ? '255,255,255' : '168,150,138'; l.addColorStop(0, `rgba(${k},.55)`); l.addColorStop(1, `rgba(${k},0)`); g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 16, 1 / 16); t.anisotropy = 4; return t;
  }
  /* What is cut in each stela: the word of the lesson, or an example of it. */
  function engrave() {
    if (!ready) return; const W = Glyphs.WORD, king = (s) => '𓍹' + s + '𓍺', show = { regard: [[W.lion[0]], false], sons: [['𓂋𓈖', '𓅓𓋴'], false, 'cells'], muets: [[W.sortir[0]], false], cartouche: [[king(W.kheops[0])], false] };
    if (L && phase === 'play' && stones[at]) {
      const w = L.w && Glyphs.signs(W[L.w][0]), half = w && Math.ceil(w.length / 2);
      show[at] = at === 'regard' ? [L.cols ? [w.slice(0, half).join(''), w.slice(half).join('')] : [w.join('')], L.way === 'd', L.cols] : at === 'sons' ? [L.open > 0 ? show.sons[0] : [Glyphs.SOUND[L.queue[0]][0]], false] : at === 'muets' ? [[w.join('')], false] : [[king(W[LESSONS.cartouche.kings[L.round].id][0])], L.round === LESSONS.cartouche.kings.length - 1];
      if (at === 'sons' && L.open > 0) show.sons = [[L.list.slice(0, 2), L.list.slice(2)].map((l) => l.map((k) => Glyphs.SOUND[k][0]).join('')), false, 'cells'];
    }
    for (const id in stones) { const s = stones[id], key = JSON.stringify(show[id]); if (s.key === key) continue; if (s.face) { s.g.remove(s.face); s.face.geometry.dispose(); s.face.material.map.dispose(); s.face.material.dispose(); } s.face = Glyphs.face(...show[id]); s.g.add(s.face); s.key = key; }
  }
  function build(temple, decor, man, life, bearer) {
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 0.5, 220); sky = new THREE.HemisphereLight('#dfeaff', '#8d7148', 0.62); sun = new THREE.DirectionalLight('#fff0d2', 0.85); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; const c = sun.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; c.near = 1; c.far = 70; S.add(sky, sun, sun.target); S.background = new THREE.Color('#bfe0ee'); S.fog = new THREE.Fog('#bfe0ee', 45, 130);
    const put = (lib, name, x, z, o) => { const m = take(lib, name), k = Object.assign({ y: 0, r: 0, s: 1 }, o), g = new THREE.Group(); g.add(m); g.position.set(x, k.y, z); g.rotation.y = k.r; g.scale.setScalar(k.s); S.add(g); return g; };
    // the desert, with a hole where the temple stands
    const land = new THREE.Shape([[-90, -90], [90, -90], [90, 90], [-90, 90]].map(([x, y]) => new THREE.Vector2(x, y))); land.holes.push(new THREE.Path([[-11, -7.5], [-11, 7.5], [11, 7.5], [11, -7.5]].map(([x, y]) => new THREE.Vector2(x, y))));
    ground = new THREE.Mesh(new THREE.ShapeGeometry(land), new THREE.MeshLambertMaterial({ color: '#b98d57', map: dunes() })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; S.add(ground);
    parts.cour = put(temple, 'cour', 0, 0); put(temple, 'chapelle', CHAPEL[0], CHAPEL[1]); put(temple, 'benben', 0, CHAPEL[1] - 0.95, { y: 0.36, s: 1.15 }); put(temple, 'autel', 0, 1); put(temple, 'horloge', CLOCK[0], CLOCK[1]); put(temple, 'bassin', POOL[0], POOL[1]);
    parts.g = put(temple, 'porte_g', -0.6, CHAPEL[1] + 0.25, { y: 0.36 }); parts.d = put(temple, 'porte_d', 0.6, CHAPEL[1] + 0.25, { y: 0.36 });
    for (const x of [-1.45, 1.45]) put(temple, 'encensoir', x, -2.5); put(temple, 'encensoir', 5.1, -0.35); put(decor, 'obelisk', 6.5, -4.7);
    for (const id in SOURCE) { const g = SOURCE[id]; if (id !== 'lotus') put(g.lib ? decor : temple, g.model, g.x, g.z, { r: g.r || 0 }); }
    put(temple, 'bassin', SOURCE.lotus.x, SOURCE.lotus.z, { s: 0.36, y: 0.02 }); put(decor, 'lotus', SOURCE.lotus.x, SOURCE.lotus.z, { y: 0.09, s: 0.95 });
    put(decor, 'datepalm2', -4.9, 6.6, { s: 0.9, r: 1 }); put(decor, 'datepalm2', -10, 2.1, { s: 0.85, r: 2.4 });
    for (const [n, x, z, s, r] of [['papyrus', 10.4, 6.6, 0.9, 0], ['papyrus', 10.4, 0.2, 0.8, 2], ['reed', 4, 6.6, 0.8, 1], ['papyrus', 10.3, -6.6, 1, 4], ['papyrus', 3.6, -6.7, 0.8, 3], ['meadow', -6.4, 1.4, 1.2, 0], ['meadow2', -4.6, -6.6, 1.2, 1], ['meadow', -10.2, -1.8, 1.2, 2], ['meadow2', -7.9, 6.8, 1.2, 3], ['meadow', -4.6, 3.5, 1, 4]]) put(decor, n, x, z, { s: s, r: r });
    for (const [x, z, s] of [[5.7, 2.2, 0.85], [8.6, 4.2, 0.95], [9, 2.1, 0.7]]) put(decor, 'lotus', x, z, { y: -0.04, s: s, r: x });
    for (const [n, x, z, s] of [['datepalm', -14, -9, 1.2], ['datepalm2', -16.5, -4, 1.1], ['datepalm', 14.5, -10, 1.2], ['datepalm2', 17, -6, 1.2], ['doum', -13.6, 4, 1.2], ['doum', 14.4, 5, 1.1], ['datepalm2', 4, -11.500, 1.1], ['datepalm', -6, -12.500, 1.2], ['boulder', -13, 9.500, 1], ['boulder2', 13.500, 10, 1], ['datepalm', 25, -22, 1.3], ['datepalm2', -27, -24, 1.3], ['doum', 9, -20, 1.2]]) put(decor, n, x, z, { s: s, r: x + z });
    for (const [n, x, z] of [['mountain', -46, -86], ['mountain2', 40, -92]]) put(decor, n, x, z, { s: 0.9, y: -1.5 });
    const wet = (w, d, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshPhongMaterial({ color: '#2f93b5', transparent: true, opacity: 0.78, shininess: 90, specular: '#fff2cc' })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; S.add(m); return m; };
    water = wet(5.2, 3.8, POOL[0], -0.06, POOL[1]); wet(1.86, 1.36, SOURCE.lotus.x, 0.08, SOURCE.lotus.z);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(0, -0.04, 0); r.userData.t = 9; S.add(r); rings.push(r); }
    flame = new THREE.PointLight('#ffb45a', 0, 5, 1.6); flame.position.set(0, 1.5, CHAPEL[1] - 0.2); S.add(flame);
    house = new THREE.Group(); S.add(house); for (const id in SPOT) if (SPOT[id].stela) { const [x, z, r] = SPOT[id].stela, g = new THREE.Group(); g.add(take(life, 'stele')); g.position.set(x, 0, z); g.rotation.y = r; house.add(g); stones[id] = { g: g, face: null, key: '' }; }
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); const dot = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.userData = { t: 9 }; S.add(s); smoke.push(s); }
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#5cbdf0', transparent: true, depthWrite: false })); s.visible = false; s.scale.setScalar(0.07); s.userData = { t: 9 }; S.add(s); drops.push(s); }
    yard = new THREE.Group(); S.add(yard); const all = LESSONS.marcher.road.reduce((n, r) => n + r[1], 0); let far = 0; for (const [g, n] of LESSONS.marcher.road) { if (g !== 'dalle') { const o = take(bearer, g === 'sable' ? 'sable' : 'marches'); o.position.set(ROAD.x0 + (far + n / 2) / all * (ROAD.x1 - ROAD.x0), 0.04, ROAD.z); yard.add(o); } far += n; }
    balls = [0, 1, 2, 3].map(() => { const o = take(bearer, 'balle'); yard.add(o); return o; }); pots = [5, 3, 5].map((cap) => { const o = Pails3D.vase(cap); o.scale.setScalar(0.4); yard.add(o); return o; }); mates = MATE.map(([x, z], i) => { const p = person(man, [x, z], i ? -Math.PI / 2 : Math.PI / 2); p.mix.update(i * 0.7); p.body = Pails3D.limbs(p.g.children[0]); return p; });
    her = person(man, HOME, Math.PI); body = Pails3D.limbs(her.g.children[0]); priest = person(man, DESK, 0.4, true); aim('cour'); view = null; ready = true; court(); engrave(); if (pageEl) pageEl.classList.add('is-ready'); render();
  }
  /* The Conscript without his weapons (volontaire.glb, docs/12), for the volunteer and, until he has his own model, for the priest. */
  function person(gltf, at, yaw, old) {
    const body = THREE.SkeletonUtils.clone(gltf.scene), g = new THREE.Group(), cloth = []; body.scale.setScalar(TALL);
    body.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = m.material.clone(); m.material.side = THREE.DoubleSide; if (m.material.userData.mfDisplayTexture && m.material.map) m.material.map.encoding = THREE.LinearEncoding; cloth.push(m.material); });
    g.add(body); g.position.set(at[0], 0, at[1]); g.rotation.y = yaw; S.add(g); const mix = new THREE.AnimationMixer(body), clip = (n) => mix.clipAction(gltf.animations.find((a) => a.name === n)), p = { g: g, mix: mix, idle: clip('Idle'), walk: clip('Walk'), path: [], on: null, old: !!old, linen: !!old };
    p.on = p.idle; p.idle.play(); mix.update(old ? 1.3 : 0.1); return p;
  }
  const PACE = 3.4, SINK = 0.62;
  /* Straight there, but around the altar in the middle of the court. */
  function walk(p, to) {
    if (!p) return; const a = [p.g.position.x, p.g.position.z], dx = to[0] - a[0], dz = to[1] - a[1], n = dx * dx + dz * dz, k = n ? Math.max(0, Math.min(1, ((0 - a[0]) * dx + (1 - a[1]) * dz) / n)) : 0, near = Math.hypot(a[0] + k * dx, a[1] + k * dz - 1);
    p.path = near < 1.9 ? [[(a[0] + k * dx >= 0 ? 1 : -1) * 2.5, 1], to] : [to];
  }
  function stepPerson(p, dt, face, go) {   // go: led by the lesson: { x, y, pace }, and z and yaw when it is not along the road ; soft: he does not jump there
    const q = p.g.position, to = p.path[0]; let yaw = null;
    if (go) { q.x += (go.x - q.x) * (go.soft ? Math.min(1, dt * 16) : 1); q.z = go.z || ROAD.z; q.y += (go.y - q.y) * Math.min(1, dt * 14); p.path = []; let d = ((go.yaw === undefined ? Math.PI / 2 : go.yaw) - p.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; p.g.rotation.y += d * Math.min(1, dt * 9); const want = go.pace ? p.walk : p.idle; if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.2); p.on = want; } p.walk.timeScale = 0.45 + 0.4 * go.pace; p.mix.update(dt); return; }
    if (to) { const dx = to[0] - q.x, dz = to[1] - q.z, d = Math.hypot(dx, dz), go = PACE * dt; if (d <= go) { q.x = to[0]; q.z = to[1]; p.path.shift(); } else { q.x += dx / d * go; q.z += dz / d * go; yaw = Math.atan2(dx, dz); } }
    else yaw = Math.atan2(face[0] - q.x, face[1] - q.z);
    if (yaw !== null) { let d = (yaw - p.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; p.g.rotation.y += d * Math.min(1, dt * 9); }
    const inPool = Math.abs(q.x - POOL[0]) < 2.6 && Math.abs(q.z - POOL[1]) < 1.9; q.y += ((inPool ? -SINK : 0) - q.y) * Math.min(1, dt * 7);
    const want = to ? p.walk : p.idle; if (want !== p.on) { want.reset().play(); want.crossFadeFrom(p.on, 0.2); p.on = want; } p.walk.timeScale = 1.7; p.mix.update(dt);
  }
  /* Water that falls from the jar. */
  function spill(n) { const o = pots[0].position; let k = 0; for (const s of drops) if (s.userData.t >= 1 && k < n) { const a = k * 2.4; s.userData = { t: -k * 0.012, x: o.x + Math.cos(a) * 0.1, y: o.y + 0.5, z: o.z + Math.sin(a) * 0.1, vx: Math.cos(a) * (0.5 + k % 3 * 0.25), vy: 0.9 + k % 4 * 0.25, vz: Math.sin(a) * (0.5 + k % 3 * 0.25) }; k++; } }
  let bent = 0, stir = 0;   // stir: he is stepping sideways
  /* Everything that moves in the quest of the water carrier, after the persons. */
  function bearing(dt) {
    yard.visible = bears(); for (const p of mates) p.g.visible = yard.visible; for (const s of drops) { const u = s.userData; u.t += dt; s.visible = yard.visible && u.t > 0 && u.t < 0.9; if (s.visible) { s.position.set(u.x + u.vx * u.t, Math.max(0.05, u.y + u.vy * u.t - 4.9 * u.t * u.t), u.z + u.vz * u.t); s.material.opacity = 0.9 * (1 - u.t / 0.9); } }
    if (!yard.visible) return; const on = L && phase === 'play', q = her.g.position, [top, a, b] = pots, lies = !resumed && L && L.word && ['fell', 'trip', 'dropped'].includes(L.word.k), head = ['tenir', 'marcher', 'encaisser'].includes(at) && !lies; bent += ((on && at === 'encaisser' ? L.y * 1.15 : 0) - bent) * Math.min(1, dt * 16);
    const wave = her.on === her.walk ? Math.sin(her.walk.time / her.walk.getClip().duration * 2 * Math.PI) : 0; top.visible = head || lies; top.rotation.set(0, 0, 0); her.g.updateMatrixWorld(true);
    if (head) Pails3D.carry(body, her.g.rotation.y, top, { k: 0.5, bend: bent, walk: wave, lean: on && hung() ? -L.a * 0.62 : 0 }); else { body.model.position.y = 0; Pails3D.carry(body, her.g.rotation.y, null, {}); }
    if (lies) { top.position.set(q.x + 0.5, 0.18, q.z + 0.35); top.rotation.z = 1.7; } top.userData.water.visible = !lies; top.userData.water.position.y = top.userData.r * 1.98;
    const now = on && at === 'encaisser' ? L.plan.filter((b) => b.at <= L.t) : [], air = now.filter((b) => !b.feint && !b.done); mates.forEach((p, i) => {   // a feint moves the arm, and nothing else
      stepPerson(p, dt, at === 'encaisser' ? [q.x, q.z] : [MATE[1 - i][0], MATE[1 - i][1]]); p.g.updateMatrixWorld(true); const k = Math.min(9, ...now.filter((b) => (b.from === 'g') === (i === 0)).map((b) => L.t - b.at)); Pails3D.carry(p.body, p.g.rotation.y, null, { reach: k < 0.35 ? [0.6 + k, 0.35 + k] : at === 'encaisser' ? [0.25, 0.25] : null });
    });
    balls.forEach((ball, i) => {
      const B = air[i]; ball.visible = !!B; if (!B) return; const k = Math.min(1, (L.t - B.at) / B.all), [x, z] = MATE[B.from === 'g' ? 0 : 1], s = B.from === 'g' ? 1 : -1, x0 = x + s * 0.35, x1 = q.x - s * 0.2; ball.position.set(x0 + (x1 - x0) * k, 1.0 - 0.2 * k + Math.sin(k * Math.PI) * B.all * 0.42, z + 0.1 + (q.z - z) * k); ball.rotation.z = -s * L.t * 7; ball.rotation.x = L.t * 2;
    });
    [a, b].forEach((o, i) => {   // the two jars, on the edge of the pool
      const u = o.userData, n = at === 'mesurer' && L ? L.hold[i] : 0, m = tip && tip.i === i ? tip.t / 0.8 : 1, w = m < 1 ? Math.sin(m * Math.PI) : 0, [x, z] = POT[i], other = POT[1 - i]; o.position.set(x, 0.24, z); o.rotation.set(0, 0, 0); u.water.visible = n > 0; u.water.position.y = u.r * (1.1 + 0.9 * n / u.cap);
      if (w && tip.what === 'pour') { o.position.set(x, 0.24 + w * 0.75, z + (other[1] - z) * 0.55 * w); o.rotation.x = Math.sign(other[1] - z) * 1.7 * w; } else if (w) { o.position.set(x + w * 0.75, 0.24 + w * 0.1, z); o.rotation.z = -w * (tip.what === 'fill' ? 1.3 : 2); }
    }); if (tip && (tip.t += dt) > 0.8) tip = null;
  }
  function splash() { rings.forEach((r, i) => { r.userData.t = -i * 0.18; r.position.x = SPOT.bassin.water[0]; r.position.z = SPOT.bassin.water[1]; }); }
  function puff(id, n) { let k = 0; const from = at === 'service' ? [[-1.45, 0.95, -2.5], [1.45, 0.95, -2.5]] : [[5.1, 0.95, -0.35]]; for (const s of smoke) if (s.userData.t >= 3 && k < n) { const o = from[k % from.length]; s.userData = { t: -k * 0.09, x: o[0], y: o[1], z: o[2], a: k * 2.4 }; s.material.color.set(TINT[id]); k++; } }
  const DIR = 'assets/models/khemet/', get = (u) => new Promise((ok, no) => new THREE.GLTFLoader().load(DIR + u, ok, undefined, no)); let files = null, paint = null;
  /* The sculptures of the temple, and the plants of the Nile: loaded once, also used by the challenge of Ra (js3d/feats3d.js). */
  const sculpted = () => files || (files = Promise.all([get('decor/temple.glb'), get('decor/decor.glb')]).catch((e) => { files = null; throw e; }));
  /* The stela and the crook, also used by the challenge of Osiris. */
  let lifeFile = null; const life = () => lifeFile || (lifeFile = get('decor/osiris.glb').catch((e) => { lifeFile = null; throw e; }));
  /* The ball, the steps and the sand of the water carrier. */
  const take = (gltf, name) => { const o = gltf.scene.getObjectByName(name).clone(); paint = paint || sculptPaint(); o.traverse((m) => { if (m.isMesh) { if (ownPicture(m)) m.material = new THREE.MeshLambertMaterial({ map: m.material.map, side: THREE.DoubleSide, color: new THREE.Color(1.45, 1.45, 1.45) }); else m.material = paint; m.castShadow = m.receiveShadow = true; } }); return o; };
  function load() {
    asked = true; Promise.all([sculpted(), get('creatures/volontaire.glb'), life(), get('decor/porteur.glb')]).then(([l, man, o, p]) => [l[0], l[1], man, o, p]).then((l) => build(...l)).catch((e) => { asked = false; MFReport.send('modele', 'temple', String(e && e.message || e)); if (MFUI.mode !== 'temple') return; MFUI.mode = 'defis'; toast(tr('Le temple n\'a pas pu s\'ouvrir. Vérifiez votre connexion.')); MFUI.toastT = 4; });
  }

  /* --- The camera: what must be seen fits in the part of the screen that the priest's sheet leaves free --- */
  function aim(id) { goal = id; }
  function room() {
    if (free) return free; const W = window.innerWidth, H = window.innerHeight, p = pageEl && pageEl.querySelector('.mtp-panel'), r = p && p.getBoundingClientRect(), h = pageEl && pageEl.querySelector('.mfm-head').getBoundingClientRect();
    free = { x: 0, y: h ? h.bottom : 0, w: W, h: H, W: W, H: H }; if (r && r.width < W * 0.8) free.w = r.left; free.h = (r && r.width >= W * 0.8 ? r.top : H) - free.y; free.h = Math.max(120, free.h); if (notes()) { free.book = Notebook.isOpen(); const x = Notebook.fit(Math.round(free.y), Math.round(free.h - 12)), up = r && r.width >= W * 0.8; if (at || !up) { free.x = x; free.w = Math.max(100, free.w - x); } if (x && at && up) { const low = Math.min(free.h, free.w * 1.6); free.y += free.h - low; free.h = low; } }   // on a phone, what is shown stands beside the notebook, just above the sheet return free;
  }
  function frame(dt) {
    const R = room(), upright = R.w < R.h * 0.95, G = goal === 'cour' && reads() ? SCHOOL : goal === 'cour' && bears() ? YARD : SPOT[goal], F = upright && G.tall ? Object.assign({}, G, G.tall) : G, k = Math.tan(cam.fov * Math.PI / 360);
    const d = Math.max(F.h / (k * R.h / R.H), F.w / (k * R.w / R.H)), dir = LOOK.set(...F.from).normalize(), x = F.follow ? (L && L.d >= 0 ? ROAD.x0 + L.d / L.all * (ROAD.x1 - ROAD.x0) : her.g.position.x) + 0.5 : F.c[0], want = [x, F.c[1], F.c[2], x + dir.x * d, F.c[1] + dir.y * d, F.c[2] + dir.z * d, R.x + R.w / 2 - R.W / 2, R.y + R.h / 2 - R.H / 2];
    cam.near = G.stela || F.near ? Math.max(0.5, d - (F.near || 4.5)) : 0.5;   // before a stela, what stands between it and the eye (the porch, on a narrow screen) is not drawn
    S.fog.near = d + 28; S.fog.far = d + 120;   // the temple itself is never in the haze, however far a narrow screen must stand back
    const s = view ? 1 - Math.exp(-dt * 3.6) : 1; view = want.map((v, i) => (view ? view[i] + (v - view[i]) * s : v));
    cam.position.set(view[3], view[4], view[5]); cam.aspect = R.W / R.H; cam.setViewOffset(R.W, R.H, -view[6], -view[7], R.W, R.H); cam.lookAt(view[0], view[1], view[2]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  }
  /* The places and the plants keep their names above them. */
  function pin() {
    const R = room(); for (const b of pageEl.querySelectorAll('[data-spot]')) {
      const id = b.dataset.spot, g = SOURCE[id]; if (g) box.set(g.x, g.y, g.z); else box.set(...SPOT[id].label); box.project(cam); b.style.transform = `translate(-50%, -50%) translate(${((box.x + 1) / 2 * R.W).toFixed(1)}px, ${((1 - box.y) / 2 * R.H).toFixed(1)}px)`;
    }
  }
  /* The sun of the place. s: 0 at sunrise, 1 at sunset ; morning and evening have the same colours, only the shadow tells them apart. */
  const DAY = new THREE.Color('#fff3da'), LOW = new THREE.Color('#ffc583'), SKYD = new THREE.Color('#bfe0ee'), SKYL = new THREE.Color('#f0d3a8'), SKYN = new THREE.Color('#16244a'), HEMD = new THREE.Color('#dfeaff'), HEMN = new THREE.Color('#5a76c8');
  function shine(dt) {
    const pool = at === 'bassin' && L && phase === 'play', to = at === 'heures' && L ? L.sun : pool ? Math.min(1, L.k / 0.78) : 0.36, dark = pool && L.k > 0.78 ? 1 : 0, s = Math.min(1, dt * (pool ? 14 : 5));
    sunAt += (to - sunAt) * s; night += (dark - night) * Math.min(1, dt * 7); const a = (22 + sunAt * 136) * Math.PI / 180, low = Math.min(1, Math.abs(sunAt - 0.5) * 2.2);
    sun.position.set(Math.cos(a) * 34, Math.sin(a) * 34, at === 'heures' ? 5 : 15); sun.color.copy(DAY).lerp(LOW, low); sun.intensity = 0.72 * (1 - night); sky.color.copy(HEMD).lerp(HEMN, night); sky.intensity = 0.52 - night * 0.06;
    S.background.copy(SKYD).lerp(SKYL, low * 0.8).lerp(SKYN, night); S.fog.color.copy(S.background); parts.cour.children[0].traverse((m) => { if (m.isMesh) m.castShadow = at !== 'heures'; });   // its wall would cover the shadow clock in the morning
  }
  /* Every image. on: this page is shown. dt: s since the last one. */
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = null; Notebook.leave(); if (ready) court(); at = phase = ''; L = null; } return; }
    if (!was) { was = true; view = null; if (ready) court(); hctx.clearRect(0, 0, hctx.canvas.width, hctx.canvas.height); if (!ready && !asked) load(); }
    if (!ready || !pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt; if (window.innerWidth !== (free && free.W) || window.innerHeight !== free.H || notes() && free.book !== Notebook.isOpen()) free = null;
    if ((hand || key) && !led()) drop(); if (key && led()) lead(L.to + key * dt * 1.9);
    if (L && !paused() && !L.done) { const n = L.word && L.word.n; stepLesson(L, dt); if (L.word && L.word.n !== n) { if (fault()) { resumed = false; doors = 0; Sound.error(); if (bears()) spill(22); } else if (L.word.k === 'held') Sound.quest('give'); else if (L.word.k === 'more' && at === 'encaisser') Sound.quest('open'); else if (L.word.k === 'hard') { Sound.quest('water'); spill(16); } } if (L.done && bears()) finish(); if (at === 'service') { const b = L.show; if (b !== beat) { beat = b; if (b >= 0) Sound.select(); } } }
    if (sig() !== shown) render(); house.visible = reads(); for (const id in stones) stones[id].g.visible = id !== FRONT[at];
    if (at === 'service' && L && !L.done) doors = (L.show >= 0 ? L.show >= 3 : L.at >= 4) ? 1 : 0; doorAt += (doors - doorAt) * Math.min(1, dt * 3); parts.g.rotation.y = doorAt * 1.9; parts.d.rotation.y = -doorAt * 1.9; flame.intensity = doorAt * (1.5 + Math.sin(t * 9) * 0.12);
    stir += ((L && hung() && !paused() ? Math.min(1, Math.abs(L.to - L.x) * 12) : 0) - stir) * Math.min(1, dt * 7); const face = at ? SPOT[at].c : null; const road = at === 'marcher' && L && phase !== 'intro' && LESSONS.marcher; stepPerson(her, dt, bears() ? [her.g.position.x + 0.2, 9] : at ? [face[0], face[2]] : [0, 1], road ? Object.assign(along(), { soft: true, pace: paused() || !L.on ? 0 : 0.6 + 1.4 * LESSONS.marcher.grounds[L.g || 'dalle'].pace }) : hung() && L && !her.path.length ? { x: SPOT[at].stand[0] + L.x * amp(), y: 0, z: SPOT[at].stand[1], yaw: 0, soft: true, pace: stir > 0.25 ? 2.4 : 0 } : null); stepPerson(priest, dt, [her.g.position.x, her.g.position.z]);
    for (const r of rings) { const k = r.userData.t += dt; r.scale.setScalar(0.3 + Math.max(0, k) * 1.1); r.material.opacity = k > 0 && k < 1.2 ? 0.7 * (1 - k / 1.2) : 0; } water.position.y = -0.06 + Math.sin(t * 1.3) * 0.008;
    for (const s of smoke) { const u = s.userData; u.t += dt; s.visible = u.t > 0 && u.t < 3; if (!s.visible) continue; s.position.set(u.x + Math.sin(u.a + u.t * 1.6) * 0.14 * u.t, u.y + u.t * 0.6, u.z + Math.cos(u.a + u.t) * 0.08 * u.t); s.scale.setScalar(0.18 + u.t * 0.26); s.material.opacity = 0.5 * Math.min(1, u.t * 4) * (1 - u.t / 3); }
    bearing(dt); shine(dt); frame(dt); pin(); gauges(); renderer.render(S, cam);
  }
  /* How high the ground of the walk is, there. */
  function height(x) { for (const [g, n] of LESSONS.marcher.road) { if (x < n) return g === 'marche' ? 0.04 + TREAD[Math.min(4, Math.floor(x / n * 5))] : g === 'sable' ? 0.09 * Math.sin(x / n * Math.PI) : 0; x -= n; } return 0; }
  /* The two axes of the blows, on the volunteer himself: the cursor is on his chest and goes down to his knees ; the ring is where the jar leans, and he is under it when the cursor is inside. */
  function aimed() {
    const e = pageEl.querySelector('.mtp-aim'), on = at === 'encaisser' && !!L && phase === 'play' && resumed && !L.done && !her.path.length; if (!e) return; if (e.hidden === on) e.hidden = !on; if (!on) return;
    const q = her.g.position, R = pageEl.getBoundingClientRect(), to = (x, y) => { box.set(x, y, q.z).project(cam); return [(box.x + 1) / 2 * R.width, (1 - box.y) / 2 * R.height]; }, [x, y] = to(q.x, CHEST + (KNEE - CHEST) * L.y), ring = to(q.x + (L.j - L.x) * amp(), CHEST)[0] - x, k = Math.max(0.56, Math.min(1, (to(q.x, 0)[1] - to(q.x, 1)[1]) / 135));   // on a phone he is small, and must not be hidden
    e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.children[0].style.transform = `translateX(${ring.toFixed(1)}px) scale(${k.toFixed(2)})`; e.children[1].style.transform = `scale(${k.toFixed(2)})`; e.setAttribute('aria-valuenow', Math.round(L.x * 100));
    /* Around the cursor, what is left in his legs. Out of the ring: it turns red, and an arrow says which way to go. */
    e.style.setProperty('--legs', L.legs.toFixed(3)); e.classList.toggle('is-spent', L.spent); e.classList.toggle('is-low', L.legs < 0.35); e.classList.toggle('is-out', Math.abs(L.a) > 0.4); e.children[2].style.transform = `scale(${(Math.sign(L.a) * k || k).toFixed(2)}, ${k.toFixed(2)}) translateX(32px)`;
  }
  function gauges() {
    aimed();
    if (!L || phase !== 'play') return; const bars = pageEl.querySelectorAll('.mtp-bar b'), grow = (b, k) => { if (b) b.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; };
    const says = pageEl.querySelector('.mtp-panel > p'), text = hung() && resumed ? answer(L) : ''; if (says && text && says.textContent !== text) says.textContent = text;
    if (hung()) { const p = pageEl.querySelector('.mtp-pad'), put = (e, x) => { e.style.left = `calc(22px + (100% - 44px) * ${((Math.max(-1, Math.min(1, x / WIDE)) + 1) / 2).toFixed(4)})`; }; if (p) { put(p.children[0], L.j); p.children[0].style.rotate = (L.a * 34).toFixed(1) + 'deg'; put(p.children[1], L.x); p.classList.toggle('is-hot', Math.abs(L.a) > 0.6); p.setAttribute('aria-valuenow', Math.round(L.x * 100)); } const r = pageEl.querySelector('.mtp-road i'); if (r) r.style.left = L.d / L.all * 100 + '%'; else if (at === 'tenir') grow(bars[0], L.t / LESSONS.tenir.hold); else {
      const n = (LESSONS.encaisser.series[L.r] || { n: L.come }).n, s = pageEl.querySelector('.mtp-gauges li:last-child span'), say = fill(tr('Balles : {0} sur {1}'), L.come, n); if (s && s.textContent !== say) s.textContent = say; pageEl.querySelectorAll('.mtp-pips i').forEach((e, i) => e.classList.toggle('is-on', i < L.r));
      grow(bars[0], L.legs); if (bars[0]) bars[0].classList.toggle('is-spent', L.spent); grow(bars[1], L.come / n);
    } return; }
    if (bears()) return; const b = pageEl.querySelector('.mtp-bar b'), K = LESSONS[at]; if (b) b.style.transform = `scaleX(${Math.max(0, L.open >= 0 ? L.open / (L.word && (at === 'jardin' || L.word.k === 'wrong') ? K.again : K.read) : L.left / K.ember).toFixed(3)})`;
    const o = pageEl.querySelector('.mtp-sky i'); if (o) { const k = L.k, day = k < 0.78, f = day ? k / 0.78 : (k - 0.78) / 0.22; o.parentNode.classList.toggle('is-night', !day); o.style.left = 6 + f * 88 + '%'; o.style.bottom = `calc(10% + (86% - 28px) * ${Math.sin(f * Math.PI).toFixed(3)})`; }
  }
  /* The line of the page of the trials (js3d/trials-ui.js). */
  return { page: page, choose: choose, painted: painted, act: act, back: back, draw: draw, sculpted: sculpted, life: life, take: take, NAME: NAME, BRINGS: BRINGS, state: () => ({ at: at, phase: phase, L: L, ready: ready, resumed: resumed }) };
})();
