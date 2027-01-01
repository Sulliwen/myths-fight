/* =====================================================================
 * Myths Fight 3D — naimisha-tales.js
 * What the storyteller of Naimisha says (docs/20 « Les cinq autres quêtes de Naimisha »): the five quests against Indra, Shiva, Durga, Vishnu and Brahma, and their fifteen lessons.
 * Words, notes and buttons only. Page and place: js3d/naimisha3d.js ; picture: js3d/naimisha-stage.js ; rules: js/lessons-naimisha.js ; numbers: LESSONS ; what a lesson brings: FEATS (js/data.js).
 * ===================================================================== */
const NaimishaTales = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);

  /* Each quest. face: title of what a lesson brings ; defy: the button ; hello, done: before the first lesson, after the last. */
  const ABOUT = {
    colline: { feat: 'pluies', face: () => tr('Face à Indra'), defy: () => tr('Défier Indra'), hello: () => tr('Indra a la foudre et la pluie. Les bouviers, eux, avaient des bâtons. Je vais vous montrer comment ils s\'en sont sortis. Touchez la première leçon.'), done: () => tr('Vous lisez le ciel, vous rassemblez les vôtres, et votre bras ne tremble plus. Retournez voir Indra.') },
    tambour: { feat: 'danses', face: () => tr('Face à Shiva'), defy: () => tr('Défier Shiva'), hello: () => tr('On n\'arrête pas la danse de Shiva. On apprend à compter, à se taire, et à poser le pied au bon endroit. Touchez la première leçon.'), done: () => tr('Vous savez compter, attendre et danser. Retournez voir Shiva. Et laissez-le mener.') },
    buffle: { feat: 'formes', face: () => tr('Face à Durga'), defy: () => tr('Défier Durga'), hello: () => tr('Mahishasura a changé quatre fois de corps devant la Déesse. Si votre champion doit en faire autant, qu\'il sache au moins pourquoi. Touchez la première leçon.'), done: () => tr('Vous connaissez les armes, les formes, et l\'instant où tout se joue. Retournez voir Durga.') },
    bali: { feat: 'promesse', face: () => tr('Face à Vishnou'), defy: () => tr('Défier Vishnou'), hello: () => tr('Trois pas de terre : le roi Bali les a donnés de bon cœur. Apprenez à mesurer avant de promettre. Touchez la première leçon.'), done: () => tr('Vous savez mesurer, ranger et tenir un cap. Retournez voir Vishnou, et donnez sans trembler.') },
    voeux: { feat: 'voeu', face: () => tr('Face à Brahma'), defy: () => tr('Défier Brahma'), hello: () => tr('Brahma tient toujours parole, mot pour mot. C\'est donc dans les mots qu\'il faut chercher. Touchez la première leçon.'), done: () => tr('Vous savez écouter un vœu, et trouver ce qu\'il ne dit pas. Retournez voir Brahma.') },
  };
  const NAME = {
    ciel: () => tr('Lire le ciel'), troupeau: () => tr('Rassembler'), baton: () => tr('Le bâton'),
    metres: () => tr('Compter'), silence: () => tr('Le silence'), cercle: () => tr('Le rond de lampes'),
    dons: () => tr('Les dons'), formes: () => tr('Les formes'), instant: () => tr('L\'instant'),
    corde: () => tr('La corde'), place: () => tr('La place'), navire: () => tr('Le navire'),
    krama: () => tr('Réciter'), ecume: () => tr('L\'écume'), seuil: () => tr('Le seuil'),
  };
  const INTRO = {
    ciel: () => tr('Un nuage se cache au-dessus d\'une de ces cases. Les animaux le sentent avant nous. Chacun parle d\'une chose, et s\'il se tait, cela compte aussi. Trouvez la case, et posez-y l\'abri.'),
    troupeau: () => tr('L\'orage est là, et les veaux sont partout. Menez le bouvier avec le doigt : ceux qu\'il touche le suivent. Ramenez-les sous la colline. L\'ombre annonce l\'éclair : n\'y restez pas, et n\'y laissez pas traîner la file.'),
    baton: () => tr('Krishna porte la colline, et les bouviers l\'accompagnent de leurs bâtons. La pluie fait glisser la terre, là-haut. Vous ne verrez pas le poids, seulement la pente. Gardez votre bâton dessous, sept jours.'),
    metres: () => tr('Une syllabe brève vaut un temps, une longue en vaut deux. Combien de façons de remplir quatre temps ? Jouez-les toutes, sans jamais répéter.'),
    silence: () => tr('Le tambour bat quatre fois, puis il se tait. La mesure, elle, continue. Comptez en vous, et frappez à l\'instant où il doit revenir.'),
    cercle: () => tr('Voici un rond de lampes, et un sol qui prend feu. Il rougit sur un temps, il brûle au suivant. Menez le danseur du doigt, d\'un endroit sûr à l\'autre. Cinq figures, et trois brûlures vous renvoient au début de la figure.'),
    dons: () => tr('Chaque dieu a donné son arme à la Déesse. Face à chacune, mettez la forme qui lui résiste. Une forme ne sert pas deux fois de suite, et chacune sert exactement le nombre de fois écrit.'),
    formes: () => tr('L\'asura charge, et il change de corps. Tendez la bonne arme : le lacet pour le buffle, l\'épée pour le lion et pour l\'éléphant, les flèches pour l\'homme. La Déesse frappera.'),
    instant: () => tr('Le trident tient le buffle au sol. L\'asura veut sortir par sa gueule. Touchez pour donner le signal : l\'épée met un moment à tomber, et elle doit le trouver à moitié sorti. Attention, il hésite.'),
    corde: () => tr('Je tends une corde entre deux piquets, puis je la roule. Retendez la même longueur, à l\'œil, depuis l\'autre piquet. Ensuite, ce sera deux fois la longueur, puis trois.'),
    place: () => tr('Trois terrains carrés, et un champ plein d\'arbres. On ne coupe aucun arbre. Il n\'y a qu\'une façon de les faire tenir tous les trois.'),
    navire: () => tr('L\'eau a tout couvert. Le poisson à corne tire le navire, et c\'est lui que vous guidez. Le navire suit, avec un peu de retard. Évitez les rochers et les troncs, et sauvez les graines qui flottent encore.'),
    krama: () => tr('On récite les Veda sans jamais rien écrire. Pour ne pas perdre un mot, on les croise. Voici des images à la place des mots. Regardez comment je commence, trouvez la règle, et continuez.'),
    ecume: () => tr('« Ni avec du sec, ni avec du mouillé », a dit l\'asura Namuci. Il reste l\'écume. Marchez dessus, du doigt, pendant que la vague va et vient.'),
    seuil: () => tr('« Ni de jour, ni de nuit. Ni dehors, ni dedans. » Le soleil tourne, et l\'asura se promène. Attendez l\'heure et le lieu que son vœu a oubliés, puis donnez le signal.'),
  };
  const BEAST = { paon: () => tr('Le paon'), grenouille: () => tr('La grenouille'), fourmis: () => tr('Les fourmis') }, FORM = { buffle: () => tr('Buffle'), lion: () => tr('Lion'), homme: () => tr('Homme'), elephant: () => tr('Éléphant') };
  const ARM = { lacet: ['lacet', () => tr('Le lacet')], epee: ['epee', () => tr('L\'épée')], fleches: ['arc', () => tr('Les flèches')] }, TIMES = [() => tr('la même longueur'), () => tr('deux fois la longueur'), () => tr('trois fois la longueur')];
  const HOUR = { jour: () => tr('le jour'), crepuscule: () => tr('le crépuscule'), nuit: () => tr('la nuit'), aube: () => tr('l\'aube') }, SITE = { cour: () => tr('la cour'), seuil: () => tr('le seuil'), maison: () => tr('la maison') };
  const VOW = [() => tr('« Ni de jour, ni de nuit. Ni dans la cour, ni dans la maison. »'), () => tr('« Jamais sous le soleil, qu\'il se lève, qu\'il brille ou qu\'il se couche. Ni dans la maison, ni sur son seuil. »'), () => tr('« Ni le jour, ni la nuit, ni quand le soleil se couche. Ni dans la cour, ni sur le seuil. »')];

  /* What he answers to what just happened, and what there is to do meanwhile. */
  const SAYS = {
    ciel: (L, k, w) => (L.right ? tr('Le nuage était bien là. L\'abri l\'attendait.') : k === 'wrong' ? fill(w.on ? tr('{0} : ce signe-là parle, et pourtant cette case ne lui répond pas. Regardez la case rouge.') : tr('{0} : ce signe-là se tait, et pourtant cette case devrait lui répondre. Regardez la case rouge.'), BEAST[w.of]()) : L.pick >= 0 ? tr('Êtes-vous sûr ? Interrogez chaque animal une dernière fois.') : [tr('Touchez une case pour y poser une pierre : le nuage n\'y est pas. Touchez-la encore pour y mettre l\'abri.'), tr('Le champ est plus grand. Commencez par l\'animal qui parle : il laisse le moins de cases.'), tr('Cinq animaux. Posez des pierres, il en restera une.')][L.r]),
    troupeau: (L, k) => (L.right ? tr('Tous à l\'abri.') : k === 'struck' ? tr('L\'éclair est tombé sur vous. Regardez les ombres.') : k === 'broken' ? tr('La file est coupée ! Allez les rechercher.') : L.line.length > 3 ? tr('La file est longue, et elle vous ralentit. À la colline !') : L.line.length ? tr('À la colline, ou encore un veau.') : tr('Touchez les veaux.')),
    baton: (L, k) => (k === 'slipped' ? tr('La terre a glissé. Ce jour-là recommence : le bâton va là où ça penche.') : k === 'day' && L.t < 2.5 ? fill(tr('Jour {0} passé. La pluie redouble.'), L.r) : tr('Allez du côté qui penche.')),
    metres: (L, k, w) => (L.ask ? (L.right ? tr('Treize. Pour chaque mesure, on ajoute les deux précédentes : celles qui finissent par une brève, et celles qui finissent par une longue.') : k === 'count' ? fill(tr('Pas {0}. Regardez la suite des nombres : que faut-il ajouter à 8 ?'), w.of) : tr('Et six temps ? Inutile de toutes les jouer. Regardez les nombres, ils se suivent.'))
      : L.right ? fill(tr('{0} façons, et pas une de plus.'), L.all) : k === 'long' ? tr('Une longue ne tient plus : il ne reste qu\'un temps.') : k === 'twice' ? tr('Celle-là, vous l\'avez déjà jouée.') : L.all - L.found.length === 1 ? fill(tr('{0} temps à remplir. Encore une façon.'), L.n) : fill(tr('{0} temps à remplir. Encore {1} façons.'), L.n, L.all - L.found.length)),
    silence: (L, k, w) => (k === 'just' ? tr('Juste. Le silence aussi se joue.') : k === 'early' ? fill(tr('Trop tôt, de {0} seconde. Le silence est plus long qu\'on ne le croit.'), w.of.toLocaleString(MFI18N.getLang())) : k === 'late' ? fill(tr('Trop tard, de {0} seconde. Comptez en vous, n\'attendez pas le tambour.'), w.of.toLocaleString(MFI18N.getLang())) : !L.on ? fill(tr('Touchez pour lancer le tambour. Quatre coups, puis {0} temps de silence.'), LESSONS.silence.rounds[L.r].rest) : tr('Frappez quand vient le tour de la grande lampe.')),
    cercle: (L, k) => (k === 'fell' ? tr('Trois brûlures. Reprenons cette figure au début.') : k === 'burnt' ? tr('Brûlé ! Bougez dès que le sol rougit.') : [tr('L\'éclosion : le feu s\'ouvre sous vos pieds. Ne restez pas en place.'), tr('Les anneaux. Cherchez celui qui reste clair.'), tr('L\'éventail tourne. Passez d\'une lame à l\'autre.'), tr('Le voile : le sol rougit, puis ne montre plus rien. Souvenez-vous.'), tr('La dernière, et la plus vive. Ne courez pas plus loin qu\'il ne faut.')][Math.min(4, L.r)]),
    dons: (L, k, w) => (L.right ? tr('Chaque arme a trouvé sa forme, et pas une n\'a passé.') : k === 'hurt' ? fill(tr('{0} ne résiste pas à cette arme. Regardez ce que chaque forme arrête.'), FORM[w.of]()) : k === 'twice' ? fill(tr('{0} deux fois de suite : la Déesse l\'aurait reconnu.'), FORM[w.of]()) : k === 'spent' ? fill(tr('{0} a déjà servi autant de fois qu\'il le peut.'), FORM[w.of]()) : k === 'empty' ? tr('Choisissez d\'abord une forme, ci-dessous.') : L.put.every(Boolean) ? tr('Tout est placé. Vérifiez, puis montrez-moi.') : tr('Commencez par l\'arme qui laisse le moins de choix.')),
    formes: (L, k, w) => (k === 'fell' ? tr('Il est passé trois fois. On reprend.') : k === 'hit' ? fill(tr('Trop tard. {0} : tendez l\'arme avant qu\'il n\'arrive.'), FORM[w.of]()) : k === 'wrong' ? fill(tr('{0} : ce n\'était pas la bonne arme.'), FORM[w.of]()) : k === 'turn' ? tr('Il a changé !') : !L.on ? tr('Touchez une arme pour commencer.') : L.r ? tr('Il change en route, maintenant. Attendez d\'être sûr.') : tr('Regardez son corps, pas sa course.')),
    instant: (L, k) => (L.show > 0 ? (k === 'early' ? tr('Trop tôt : il n\'avait sorti que la tête, il s\'est retiré.') : k === 'late' ? tr('Trop tard : il était dehors.') : tr('À moitié sorti, et retenu là. C\'était l\'instant.')) : !L.on ? tr('Touchez pour commencer.') : L.r === 0 ? tr('L\'épée met un moment à tomber. Partez un peu avant.') : tr('Il sort la tête, il la rentre. Attendez qu\'il sorte pour de bon.')),
    corde: (L, k, w) => (L.right ? tr('À un doigt près. La corde vous a tout appris.') : k === 'short' ? fill(tr('Trop court, de {0} %. Le trait vert montre où il fallait aller.'), w.of) : k === 'long' ? fill(tr('Trop long, de {0} %. Le trait vert montre où il fallait aller.'), w.of) : L.seen ? tr('Regardez bien la corde. Je vais la rouler.') : fill(tr('Tendez {0} depuis le piquet, dans la direction que vous voulez.'), TIMES[LESSONS.corde.rounds[L.r].times - 1]())),
    place: (L, k) => (L.right ? tr('Tout tient, et chaque arbre est debout.') : k === 'tight' ? tr('Il ne tient pas ici.') : [tr('Glissez les trois carrés dans le champ. Commencez par le plus grand.'), tr('Deux grands, cette fois. Cherchez où l\'un d\'eux n\'a pas le choix.'), tr('Le grand a très peu de places. Essayez-les une par une.')][L.r]),
    navire: (L, k, w) => (!L.on ? (k === 'sunk' ? tr('La coque a cédé. Reprenons cette traversée.') : k === 'few' ? fill(tr('Vous voilà à la montagne, mais avec {0} graines seulement. Il en faut plus. Reprenons.'), w.of) : k === 'more' ? tr('Une traversée de faite. Le courant forcit.') : tr('Appuyez, puis menez le poisson vers la gauche ou vers la droite.')) : k === 'knock' && L.safe > 0 ? tr('Touché ! Le navire tourne après le poisson : partez plus tôt.') : tr('Regardez loin devant.')),
    krama: (L, k) => (L.right ? [tr('Deux par deux, et chaque mot tient la main du suivant. C\'est krama, le pas.'), tr('Aller, retour, aller. C\'est jata, la tresse.'), tr('Et voilà ghana, la cloche. Il faut des années pour l\'apprendre. Vous venez de faire le début.')][L.r] : k === 'wrong' ? (L.miss > 2 ? [tr('Regardez mes groupes : le dernier mot de l\'un est le premier du suivant.'), tr('Regardez mon groupe : deux mots, les mêmes à l\'envers, puis encore à l\'endroit.'), tr('Ma cloche avance de deux, recule, avance de trois, recule, avance de trois.')][L.r] : tr('Ce mot n\'était pas le suivant. Le groupe reprend à son début.')) : k === 'group' ? tr('Oui. Au groupe suivant.') : tr('Quel est le mot suivant ?')),
    ecume: (L) => (!L.on ? [tr('Appuyez, puis suivez la ligne blanche.'), tr('La marée monte, la vague va plus loin.'), tr('Une dernière vague, et une ligne plus fine.')][L.r] || '' : L.out > LESSONS.ecume.grace ? (L.where === 'wet' ? tr('Vous avez les pieds dans l\'eau !') : tr('Vous marchez sur le sable sec !')) : tr('Ni sec, ni mouillé. Continuez.')),
    seuil: (L, k, w) => { const o = L.show > 0 ? (k === 'good' ? tr('Son vœu n\'en disait rien. Encore une fois.') : k === 'down' ? tr('Il avait pensé à tout, sauf à cela.') : k === 'both' ? fill(tr('Son vœu parle de {0}, et aussi de {1}.'), HOUR[w.h](), SITE[w.p]()) : k === 'hour' ? fill(tr('Le lieu était bon. Mais son vœu parle de {0}.'), HOUR[w.h]()) : k === 'place' ? fill(tr('L\'heure était bonne. Mais son vœu parle de {0}.'), SITE[w.p]()) : '') : ''; return o || (!L.on ? tr('Écoutez son vœu. Touchez quand vous êtes prêt.') : tr('Que n\'a-t-il pas dit ?')); },
  };
  const DONE = {
    ciel: () => tr('Les bouviers savaient cela avant les savants : on regarde les bêtes, puis on rentre les siennes.'),
    troupeau: () => tr('Indra a fait pleuvoir sept jours et sept nuits sur ces gens-là. Quand le soleil est revenu, il ne manquait personne.'),
    baton: () => tr('Sept jours. Krishna n\'avait peut-être pas besoin de nos bâtons. Aucun bouvier n\'a pour autant baissé le sien.'),
    metres: () => tr('Huit, puis treize. Les poètes ont compté ainsi bien avant les marchands.'),
    silence: () => tr('Le tambour n\'a rien dit, et vous étiez à l\'heure. Dans la danse, la moitié des pas se font là.'),
    cercle: () => tr('Il y a toujours une place sûre. Elle ne reste jamais longtemps la même.'),
    dons: () => tr('Ils lui ont donné leurs armes parce qu\'aucun d\'eux n\'avait pu le vaincre seul. Cela, ils le racontent moins.'),
    formes: () => tr('Buffle, lion, homme, éléphant, et buffle encore. À la fin, il ne lui restait plus de corps à prendre.'),
    instant: () => tr('Ni tout à fait buffle, ni tout à fait homme. C\'est là qu\'elle l\'a arrêté.'),
    corde: () => tr('Avec une corde et trois piquets, on bâtit un autel. Il faut seulement que l\'œil soit honnête.'),
    place: () => tr('Les asuras n\'avaient laissé qu\'un peu de place, grande comme un nain couché. Elle a suffi.'),
    navire: () => tr('On attache le navire à la montagne, et on attend que l\'eau baisse. Avec des graines, on peut tout recommencer.'),
    krama: () => tr('Personne ne les a écrits pendant des siècles, et il n\'y manque pas un mot.'),
    ecume: () => tr('Namuci se croyait à l\'abri de tout. Une poignée d\'écume, juste avant l\'aube, et ce fut fini.'),
    seuil: () => tr('Plus un vœu est long, plus on voit ce qui manque. Écoutez celui de Brahma jusqu\'au bout.'),
  };
  const BRINGS = {
    ciel: () => fill(tr('Vous saurez {0} secondes plus tôt sur qui le vajra va tomber.'), FEATS.pluies.early),
    troupeau: () => tr('Quand la colline se lève, vos créatures proches courent s\'y abriter d\'elles-mêmes.'),
    baton: () => tr('Une seule créature suffit pour tenir la colline, au lieu de trois.'),
    metres: () => tr('Un cercle clair vous montrera quand battre le tambour.'),
    silence: () => tr('Vous verrez encore ce cercle pendant la danse voilée.'),
    cercle: () => tr('Chaque coup en mesure soignera vos créatures prises dans les flammes.'),
    dons: () => tr('Vous saurez quelle arme arrive, et laquelle suivra.'),
    formes: () => tr('Votre champion changera de forme aussitôt, sans rester un instant sans défense.'),
    instant: () => fill(tr('Chaque arme repoussée soignera votre champion {0} fois plus.'), FEATS.formes.care),
    corde: () => fill(tr('Vous connaîtrez la taille du pas suivant avant qu\'il ne le demande, et vous aurez {0} secondes de plus pour choisir.'), FEATS.promesse.longer),
    place: () => tr('Chaque pas de Vishnou prendra un cinquième de place en moins.'),
    navire: () => tr('Votre première promesse manquée ne vous coûtera rien.'),
    krama: () => tr('Le vœu de son champion restera écrit sous vos yeux.'),
    ecume: () => tr('Le lieu que son vœu a oublié brillera sur la route.'),
    seuil: () => tr('Une conque sonnera un peu avant l\'heure oubliée, et vous pourrez le défier deux fois plus souvent.'),
  };
  /* The notes of the mythologist (js3d/archives.js). Sources: docs/20 « Les sources de la toile ». */
  const SHEET = {
    ciel: () => tr('Au VIe siècle, Varahamihira consacre un chapitre de sa Brihat Samhita aux signes de pluie immédiate : la grenouille qui coasse sans arrêt, la fourmi qui quitte son trou avec ses œufs. Le cri du paon se trouve dans un autre chapitre, avec le tonnerre.'),
    troupeau: () => tr('Privé de ses offrandes, Indra lance les nuages contre les troupeaux. Dans le Vishnu Purana, des vaches couvrent leurs veaux de leurs flancs, d\'autres les voient emportés par l\'eau. Krishna lève alors la colline, et y abrite hommes, bêtes et chariots.'),
    baton: () => tr('La pluie dure sept jours et sept nuits. Dans le Vishnu Purana, Krishna porte seul la colline. Les bouviers qui l\'étayent de leurs bâtons se voient sur des peintures, dont une des années 1700 à 1725, gardée à Philadelphie.'),
    metres: () => tr('Virahanka, entre le VIe et le VIIIe siècle, donne la règle : chaque nombre de mètres est la somme des deux précédents. Vers 1150, Hemachandra écrit la suite : 1, 2, 3, 5, 8, 13. Fibonacci la publie en 1202.'),
    silence: () => tr('Le Natya Shastra partage les gestes de la mesure en deux familles : quatre sonores, et quatre silencieux, où la main se plie, s\'ouvre ou s\'écarte. Le silence s\'y compte donc à la main. Dans la musique du Nord, un temps vide s\'appelle khali.'),
    cercle: () => tr('Vers le Xe siècle, les bronzes du pays chola montrent Shiva dansant dans un cercle de flammes, le prabhamandala. Un texte tamoul, le Tirumantiram, lit cinq actes dans cette danse : création par le tambour, protection, destruction, voile et grâce.'),
    dons: () => tr('Au chant 2 du Devi Mahatmya, les dieux arment la Déesse : Shiva donne un trident tiré du sien, Krishna un disque, Agni une lance, le Vent un arc, Indra la foudre, Yama un bâton, Kala l\'épée, Vishvakarman une hache.'),
    formes: () => tr('Au chant 3 du Devi Mahatmya, la Déesse lie le buffle de son lacet ; il devient lion. Elle lui coupe la tête, un homme surgit, épée en main ; elle l\'abat de ses flèches. Devenu éléphant, il perd sa trompe d\'un coup d\'épée, puis redevient buffle.'),
    instant: () => tr('La Déesse bondit sur le buffle, lui écrase le cou du pied et le frappe de son trident. L\'asura sort alors de sa propre gueule, à moitié seulement. Elle le retient ainsi, et lui tranche la tête de sa grande épée (Devi Mahatmya, chant 3).'),
    corde: () => tr('Shulba veut dire corde. Le Baudhayana Shulba Sutra compte 24 doigts pour une coudée, 120 pour un homme. Il trace un carré avec une corde nouée aux deux bouts et marquée au milieu ; une autre méthode prend une corde deux fois plus longue que la mesure.'),
    place: () => tr('Dans le Shatapatha Brahmana, les asuras n\'accordent aux dieux que la place où Vishnou, un nain, se couche. Les dieux en font l\'autel, et gagnent la terre entière. Le Rig Veda chante ses trois pas ; le Bhagavata Purana les fait demander au roi Bali.'),
    navire: () => tr('Manu attache son navire à la corne d\'un poisson, qui le tire vers la montagne du nord, dit le Shatapatha Brahmana. Le Mahabharata ajoute les graines et les sept sages : le poisson s\'y nomme Brahma. Dans les Purana, il est Vishnou.'),
    krama: () => tr('Pour garder les Veda sans une faute, on les récite aussi en croisant les mots. Krama va deux par deux : 1-2, 2-3. Jata, la tresse, fait l\'aller et retour : 1-2-2-1-1-2. Ghana ajoute le mot suivant : 1-2-2-1-1-2-3-3-2-1-1-2-3.'),
    ecume: () => tr('Indra avait juré à Namuci de ne le tuer ni de jour ni de nuit, ni avec du sec ni avec du mouillé. Les Ashvins et Sarasvati lui font une foudre d\'écume, et il frappe avant le lever du soleil (Shatapatha Brahmana). Le Rig Veda en parle déjà.'),
    seuil: () => tr('Hiranyakashipu demande de ne mourir ni dedans ni dehors, ni de jour ni de nuit, ni sur terre ni dans le ciel. Dans le Bhagavata Purana, Narasimha le tue dans l\'embrasure d\'une porte, couché sur ses cuisses. La tradition ajoute : au crépuscule.'),
  };
  Archives.keep('svarga', SHEET);

  /* --- Icons of the clearing: a figure of the lessons --- */
  const ICON = { ciel: 'paon', troupeau: 'veau', baton: 'colline', metres: 'damaru', silence: 'damaru', cercle: 'bouvier', dons: 'disque', formes: 'buffle', instant: 'epee', corde: 'lacet', place: 'arbre', navire: 'navire', krama: 'paon', ecume: 'poisson', seuil: 'homme' };

  /* --- Under his words: what there is to touch. Every button plays `les:` + gesture + value (js3d/naimisha3d.js) --- */
  const fig = (n) => NaimishaStage.figure(n), key = (act, id, inner, cls, more) => `<button type="button" data-act="tem" data-id="les:${act}${id === '' ? '' : ':' + id}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, next = (L) => (L.right ? key('next', '', esc(tr('Continuer')), 'mfm-play') : '');
  const HINT = { troupeau: () => tr('Menez le bouvier du doigt'), baton: () => tr('Menez le pied du bâton du doigt'), silence: () => tr('Touchez le tambour pour frapper'), cercle: () => tr('Menez le danseur du doigt'), instant: () => tr('Touchez n\'importe où pour donner le signal'), corde: () => tr('Tirez la corde depuis le piquet'), place: () => tr('Glissez un terrain dans le champ'), navire: () => tr('Menez le poisson, à gauche ou à droite'), ecume: () => tr('Menez le marcheur, à gauche ou à droite'), seuil: () => tr('Touchez n\'importe où pour donner le signal') };
  const hint = (at) => `<div class="mna-hand" role="application" tabindex="0" aria-label="${esc(HINT[at]())}"><span>${esc(HINT[at]())}</span></div>`;
  const STOPS = (f) => FEATS.formes.weapons.filter((w) => typeMult(w[1], FEATS.formes.forms[f]) < 1).map((w) => w[0]);
  const BOARD = {
    ciel: (L) => `<ul class="mtn-signs">${[['paon', tr('Il crie : le nuage est sur sa ligne ou sur sa colonne.')], ['grenouille', tr('Elle coasse : le nuage est sur une case voisine, même en coin.')], ['fourmis', tr('Elles sortent leurs œufs : le nuage est à deux cases au plus, même en coin.')]].filter(([k]) => L.beasts.some((b) => b.k === k)).map(([k, s]) => `<li>${fig(k)}<span>${esc(s)}</span></li>`).join('')}<li><em>z z</em><span>${esc(tr('Un animal qui dort dit le contraire : le nuage n\'y est pas.'))}</span></li></ul>` + (L.right ? next(L) : key('here', '', esc(tr('Le nuage est ici')), 'mfm-play', L.pick < 0 ? ' disabled' : '')),
    metres: (L) => (L.right ? next(L) : L.ask ? `<div class="mtn-row">${LESSONS.metres.say.map((n) => key('say', n, n, 'mtn-key')).join('')}</div>` : `<div class="mtn-row">${key('beat', 1, `<i class="mtn-beat"></i><span>${esc(tr('Brève'))}</span>`, 'mtn-key')}${key('beat', 2, `<i class="mtn-beat is-long"></i><span>${esc(tr('Longue'))}</span>`, 'mtn-key')}${key('undo', '', `<span>${esc(tr('Effacer'))}</span>`, 'mtn-key is-plain', L.bar.length ? '' : ' disabled')}</div>`),
    dons: (L) => (L.right ? next(L) : `<div class="mtn-forms">${Object.keys(L.uses).map((f) => { const n = LESSON_RULES.dons.left(L, f); return key('pick', f, `${fig(f)}<span><b>${esc(FORM[f]())}</b><em>× ${n}</em></span><small aria-label="${esc(tr('Résiste à'))}">${STOPS(f).map(fig).join('')}</small>`, 'mtn-form' + (L.hand === f ? ' is-on' : '') + (n ? '' : ' is-out'), ` aria-pressed="${L.hand === f}"`); }).join('')}</div>` + key('here', '', esc(tr('Montrer')), 'mfm-play', L.put.every(Boolean) ? '' : ' disabled')),
    formes: () => `<div class="mtn-row">${Object.keys(ARM).map((a) => key('use', a, `${fig(ARM[a][0])}<span>${esc(ARM[a][1]())}</span>`, 'mtn-key is-arm')).join('')}</div>`,
    corde: (L) => (L.right ? next(L) : L.off !== null ? key('again', '', esc(tr('Une autre corde')), 'mfm-play') : hint('corde') + key('here', '', esc(tr('C\'est cette longueur')), 'mfm-play', L.e ? '' : ' disabled')),
    krama: (L) => (L.right ? next(L) : `<div class="mtn-row is-words">${L.words.map((w, i) => key('say', i, fig(w), 'mtn-key', ` aria-label="${esc(fill(tr('Mot {0}'), i + 1))}"`)).join('')}</div>`),
    seuil: (L) => `<p class="mtn-vow">${esc(VOW[L.r]())}</p>` + hint('seuil'),
  };
  const board = (at, L) => (BOARD[at] ? BOARD[at](L) : L.right ? next(L) : hint(at));
  const says = (at, L) => { const w = L.word; return SAYS[at](L, w ? w.k : '', w || {}); };
  /* What changes the sheet, besides the words: the buttons of each lesson. */
  const sig = (at, L) => [L.right, L.on, L.pick, L.hand, L.put && L.put.join('.'), L.bar && L.bar.length, L.e ? 1 : 0, L.off === null, L.seen, L.show > 0, L.line && Math.min(4, L.line.length), L.safe > 0, at === 'ecume' && L.out > LESSONS.ecume.grace ? L.where : '', at === 'baton' && L.t < 2.5, L.miss].join();
  /* How each word of the rules sounds: 1 well done, 0 nothing, -1 a mistake. */
  const GOOD = ['right', 'found', 'group', 'more', 'day', 'safe', 'just', 'good', 'act', 'down'], MUTE = ['beat', 'tick', 'turn', 'bolt', 'join', 'seed', 'rolled', 'empty', 'wet', 'dry'], tone = (k) => (GOOD.includes(k) ? 1 : MUTE.includes(k) ? 0 : -1);
  return { ABOUT: ABOUT, NAME: NAME, INTRO: INTRO, DONE: DONE, BRINGS: BRINGS, SHEET: SHEET, ICON: ICON, ARMS: Object.keys(ARM), says: says, board: board, sig: sig, tone: tone };
})();
