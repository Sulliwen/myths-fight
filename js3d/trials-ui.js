/* =====================================================================
 * Myths Fight 3D — trials-ui.js
 * « Défi des dieux » (docs/20): what the player sees. The menu page with the trials of a pantheon, the sheet where the god speaks before the
 * fight, and the line that counts the time left and announces the next strike. Rules: js/trials.js ; numbers: TRIALS (js/data.js) ; powers won: js/decks.js.
 * ===================================================================== */
const Trials3D = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), touch = () => Tutorial.touch();
  /* id of the trial → its god, what the card says of the power, and what the god says before the fight: threats and pride only, a challenged god never helps (docs/20). */
  const SAY = {
    zeus: { god: () => tr('Zeus'), hit: () => tr('Foudre'), short: () => tr('Il dit que vous ne tiendrez pas cinq minutes'),
      text: () => (world.feat && world.feat.aegis ? [tr("Je n'ai pas triché. J'ai éternué."), tr("Et un dieu ne s'enrhume jamais. C'est donc que… Bref. En garde !")] : [tr("Vous, contre moi ? Vous ne tiendrez pas cinq minutes."), tr("Les Titans aussi se croyaient de taille. Ils sont au fond du Tartare.")]) },
    poseidon: { god: () => tr('Poséidon'), hit: () => tr('La vague'), short: () => tr('Sa vague ramène vos troupes chez vous'),
      text: () => [tr("Un seul coup sur mon Sanctuaire, et ma vague est à vous. Aucune armée n'est arrivée jusque-là."), tr("Ulysse m'a défié. Il a mis dix ans à rentrer chez lui.")] },
    eris: { god: () => tr('Éris'), hit: () => tr('Pomme'), short: () => tr('Sa pomme barre la route, et chaque coup la fait grossir'),
      text: () => [tr("Vous avez une belle armée. Voyons combien de temps elle reste unie."), tr("Héraclès a frappé ma pomme de toutes ses forces. Il n'a réussi qu'à la faire grossir.")] },
    anubis: { god: () => tr('Anubis'), hit: () => tr('Pesée'), short: () => tr('Il pèse vos serments, et Ammit attend'),
      text: () => [tr('Tous ceux qui viennent à moi disent : « Je n\'ai pas… »'), tr('Ma balance, elle, ne ment jamais. Ammit n\'a pas mangé ce matin.')] },
    sekhmet: { god: () => tr('Sekhmet'), hit: () => tr('Fureur'), short: () => tr('Sa fureur monte tant qu\'elle a soif'),
      text: () => [tr("Rê m'a lâchée sur les hommes. J'ai marché dans leur sang jusqu'aux chevilles."), tr("J'ai encore soif. Votre armée fera l'affaire.")] },
    osiris: { god: () => tr('Osiris'), hit: () => tr('Bouclier'), short: () => tr('Ses sphinx gardent la crosse des rois'),
      text: () => [tr('Mon frère m\'a coupé en quatorze. Je règne toujours.'), tr('Ma crosse est là, sur l\'autel. Venez donc la chercher.')] },
    re: { god: () => tr('Rê'), hit: () => tr('Rayon'), short: () => tr('Il attend des offrandes dignes de lui'),
      text: () => [tr('Avant midi, tout ce qui vit m\'a déjà salué. Vous êtes en retard.'), tr('Des rois ont vidé leurs greniers pour moi. Et vous, qu\'avez-vous dans les mains ?')] },
    thor: { god: () => tr('Thor'), hit: () => tr('Marteau'), short: () => tr('Son marteau revient toujours, et trois piliers de fer gardent sa route'),
      text: () => [tr('Mon marteau revient toujours dans ma main. Toujours.'), tr("Un géant l'a gardé huit lieues sous terre. Je suis allé le reprendre, et il n'y a plus de géant.")] },
    tyr: { god: () => tr('Týr'), hit: () => tr('Ruban'), short: () => tr('Fenrir court sur la route, et aucune arme ne l\'arrête'),
      text: () => [tr("Fenrir a rompu deux chaînes de fer. La troisième, un ruban, m'a coûté une main."), tr("Je l'ai détaché ce matin. Il n'a pas déjeuné. Qui de vous lui donnera la sienne ?")] },
    odin: { god: () => tr('Odin'), hit: () => tr('Question'), short: () => tr('Il pose des questions, et ses morts écoutent'),
      text: () => [tr("J'ai donné un œil pour savoir. Vous, vous en avez deux : voyons à quoi ils servent."), tr("Le géant Vafthrúdnir savait tout, sauf une chose. Il y avait mis sa tête en gage.")] },
    agni: { god: () => tr('Agni'), hit: () => tr('Brasier'), short: () => tr('Trois feux, et chacun a sa faim'),
      text: () => [tr("J'ai mangé la forêt de Khandava, et tout ce qui y vivait."), tr("Sept fois, ceux de la forêt m'ont éteint. Sept fois je me suis rallumé. J'ai faim.")] },
    indra: { god: () => tr('Indra'), hit: () => tr('Vajra'), short: () => tr('Sa pluie tombe sept fois, son vajra aussi'),
      text: () => [tr("J'ai fait pleuvoir sept jours sur ceux qui avaient cessé de m'honorer."), tr("Vritra retenait les eaux du monde. Mon vajra l'a ouvert en deux.")] },
    shiva: { god: () => tr('Shiva'), hit: () => tr('Danse'), short: () => tr('Il danse, et les flammes suivent son tambour'),
      text: () => [tr('Mon tambour a donné le premier son du monde. Il en donnera aussi le dernier.'), tr('Cinq danses. On leur résiste, on ne les arrête pas.')] },
    durga: { god: () => tr('Durga'), hit: () => tr('Arme'), short: () => tr('Huit armes reçues des dieux, une seule cible'),
      text: () => [tr('Le démon-buffle a changé quatre fois de corps. Je l\'ai reconnu quatre fois.'), tr('Chaque dieu m\'a confié son arme. Votre champion les connaîtra toutes.')] },
    vishnou: { god: () => tr('Vishnou'), hit: () => tr('Pas'), short: () => tr('Il demande trois pas de terre'),
      text: () => [tr("Je suis venu chez le roi Bali sous les traits d'un nain. Je ne lui ai demandé que trois pas de terre."), tr('Le premier a couvert la terre, le deuxième le ciel. Vous aussi, vous direz oui.')] },
    brahma: { god: () => tr('Brahma'), hit: () => tr('Vœu'), short: () => tr('Son champion a reçu un vœu, rien ne le tue'),
      text: () => [tr("Celui qui marche devant moi a prié si longtemps que je lui ai accordé un vœu."), tr('Je tiens toujours parole, à la lettre. Aucune armée n\'y a rien pu.')] },
    hapy: { god: () => tr('Hâpy'), hit: () => tr('La crue'), short: () => tr('Sa crue ralentit vos troupes et soigne les siennes'),
      text: () => [tr("Mon fleuve nourrit l'Égypte depuis le premier jour. Je sais ce qu'il contient, à la goutte près."), tr('Beaucoup sont venus avec leurs jarres. Aucun ne m\'a rapporté la juste mesure.')] },
  };
  /* « Le premier défi » (docs/20): after the first victory against the AI, the first god of the people chosen at the start comes to defy the player, in his own voice. Each first god of TRIALS needs his words here. sound: as his card turns over. */
  const DARE = {
    zeus: { sound: () => Sound.thunder(), text: () => [tr("Vous avez gagné. Contre un mortel, certes. J'étais à table, j'ai tout de même levé un sourcil."), tr("Un mortel qui gagne finit toujours par se croire grand. Venez donc vérifier. Si vous me battez, ma Foudre est à vous. Je ne risque rien.")] },
    hapy: { sound: () => Sound.quest('water'), text: () => [tr('Une victoire. La première. Mon fleuve aussi a commencé par une goutte.'), tr("Chaque année je monte, et l'Égypte mange. On me remercie, on ne me défie pas. Essayez donc : ma crue n'obéira qu'à celui qui connaît sa mesure.")] },
    thor: { sound: () => Sound.quest('gong'), text: () => [tr("Ha ! Une victoire ! On l'a entendue jusqu'à ma table, et ma table est bruyante."), tr("Vous avez battu un mortel. Moi, je chasse le géant. Venez goûter à mon marteau : si vous tenez encore debout après, il frappera pour vous. Sinon, je vous garde une corne d'hydromel.")] },
    agni: { sound: () => Sound.quest('brasier'), text: () => [tr("Votre victoire fumait encore. J'ai suivi l'odeur."), tr("Je meurs chaque soir, je renais chaque matin, et j'ai toujours faim. Vous croyez tenir la flamme ? Regardez mieux qui tient l'autre. Sortez de mes feux, et mon brasier brûlera pour vous.")] },
  };
  const darer = (sky) => { const D = trialsOf(sky)[0]; return D && DARE[D.id] ? D : null; };
  /* Nobody defies a player who already fought him. */
  const dares = (sky) => { const D = darer(sky); return !!D && !MFCollection.hasPower(sky, D.power) && !MFQuests.isLost(D.id); };
  function dare(sky) {
    const D = darer(sky), pw = FACTIONS[sky].powers[D.power], god = SAY[D.id].god();
    return `<div class="mfm-bg"><img src="assets/ui/menus/bg-${sky}.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-reward is-dare"><div class="mfm-prize is-new">${MFMenu.burst()}<div class="mfm-card"><span class="mfm-pic"><img src="${powerArt(pw)}" alt="" draggable="false"></span><b>${esc(god)}</b><small>${esc(pw.nom)}</small><img class="mfm-veil" src="assets/ui/menus/card-dos.jpg" alt="" draggable="false"></div></div>`
      + `<section><p class="mfm-gain">${esc(tr('Défi des dieux'))}</p><h1>${esc(fill(tr('{0} vous défie'), god))}</h1><blockquote>${DARE[D.id].text().map((t) => `<p>${esc(t)}</p>`).join('')}</blockquote><p class="mfm-tribute">${paintIcon('powers')}<span>${esc(fill(tr('À gagner : {0}, pour vos decks {1}.'), pw.nom, FACTIONS[sky].nom))}</span></p>`
      + `<div class="mfm-next"><button type="button" class="mfm-play" data-act="dare" data-id="go">${esc(tr('Relever le défi'))}</button><button type="button" class="mfm-second" data-act="dare" data-id="">${esc(tr('Plus tard'))}</button><small>${esc(tr('Son défi restera ouvert dans « Défi des dieux ».'))}</small></div></section></main></div>`;
  }
  const SEER = 'assets/ui/menus/tiresias.jpg';
  /* In the three other skies nobody opens a quest: after a first defeat, someone else than the god leaves a riddle on the page (docs/20). */
  const ADVISER = { khemet: () => tr('Thot'), asgard: () => tr('Loki'), svarga: () => tr('Narada') };
  const RIDDLE = {
    anubis: () => tr('« Regardez votre main avant de jurer. On ne promet bien que ce qui ne coûte pas. »'),
    sekhmet: () => tr('« J\'ai versé sept mille jarres de bière sur la plaine, et je les ai teintes. Elle n\'aurait pas touché à de la bière blonde. »'),
    osiris: () => tr('« Un sphinx ne cède pas à la force. Il écoute celui qui sait lire ce qui est écrit à ses pieds. »'),
    re: () => tr('« Ce qui pousse au hasard, porté par des mains sales : il l\'a vu mille fois. Regardez ce que vous offrez, et qui l\'apporte. »'),
    thor: () => tr('« Rien n\'entame le fer de Thor, sauf ce qu\'il lance lui-même. Il suffit de ne pas lâcher. »'),
    tyr: () => tr('« Le fer casse, le loup aussi l\'a remarqué. Il ne craint que ce qui n\'existe pas. »'),
    odin: () => tr('« Le vieux ne demande jamais rien que vous n\'ayez vu. Mais avez-vous regardé qui tombait ? »'),
    agni: () => tr('« Le premier mange ce qui sort de vos demeures, le dernier vos morts. L\'autre, on ne l\'affame pas : un roi l\'a gavé de beurre douze ans, il en est tombé malade. »'),
    indra: () => tr('« Krishna a levé une colline pour tout un village. Personne n\'y était seul dessous. »'),
    shiva: () => tr('« Fermez les yeux à la quatrième. Le tambour, lui, ne se voile pas. »'),
    durga: () => tr('« Le buffle rit des lames, l\'éléphant du bâton. Devant la foudre, soyez lion, ou simplement homme. »'),
    vishnou: () => tr('« Il demandera toujours plus grand. Donnez loin de votre porte, et ne laissez pas de miettes entre deux dons. »'),
    brahma: () => tr('« Un vœu tient parole, mot pour mot. Cherchez ce qu\'il ne dit pas : un endroit, et une heure. »'),
  };
  function riddle(sky) {
    const D = trialsOf(sky).find((d, i) => RIDDLE[d.id] && !helps(d.id) && !MFCollection.hasPower(sky, d.power) && MFCollection.trialOpen(sky, i) && MFQuests.isLost(d.id)); if (!D) return '';
    return `<p class="mfm-riddle"><b>${esc(ADVISER[sky]())}</b> ${esc(fill(tr('à propos de {0}'), SAY[D.id].god()))}<q>${esc(RIDDLE[D.id]().replace(/^«\s*|\s*»$/g, ''))}</q></p>`;
  }
  /* The quest that is open for a power still to win, in the sky shown: one at a time, as the trials open one after the other. */
  const quests = () => { const l = Object.keys(QUESTS).filter((id) => MFQuests.isOpen(id) && MFQuests.needed(id) && skyOf(QUESTS[id].trial) === skyNow()); return l.find((id) => !QUESTS[id].lessons) || l[0] || ''; },   // the oar first: a quest with lessons has its button below (keptQuests)
    helps = (trial) => Object.keys(QUESTS).find((id) => QUESTS[id].trial === trial && MFQuests.isOpen(id) && MFQuests.needed(id)) || '';
  /* Someone watched the first defeat against a god: one line at a time, then the quest. `held`: how long the player lasted. Athena after Zeus ; after Poseidon, Tiresias, who gives Odysseus the riddle of the oar (Odyssey, XI, 121-131). */
  const SPEECH = { egide: { who: () => tr('Athéna'), face: () => 'assets/ui/menus/athena.jpg', last: () => tr('Aller à Delphes'), lines: [
    (held) => fill(tr("J'ai tout vu depuis les nuées. {0} sous la foudre de mon père : peu de mortels peuvent en dire autant."), held),
    () => tr("Votre Sanctuaire est tombé. Votre courage, non. C'est pour cela que je suis descendue."),
    () => tr("Un rhume, dit-il. Mon père triche : il a lancé sa foudre exprès, puis prétendu avoir éternué. Un seul bouclier la détourne : l'Égide, le mien."),
    () => tr("Mon père ne me pardonnerait pas de vous la donner. Je l'ai donc cachée à Delphes, en trois morceaux."),
    () => tr("J'ai demandé un garde d'élite pour les récupérer dans son dos. On m'a envoyé le stagiaire. Faites pour le mieux."),
  ] }, rame: { who: () => tr('Tirésias, le devin'), face: () => SEER, last: () => tr('Emporter la rame'), lines: [
    (held) => fill(tr("Je suis Tirésias, le devin. Mes yeux ne voient plus, mais j'ai suivi votre combat : {0} face à Poséidon."), held),
    () => tr("Il a poursuivi Ulysse pendant dix ans. Je sais comment Ulysse a fait la paix avec lui."),
    () => tr("Je lui ai dit : mets une rame sur ton épaule, et marche. Porte-la là où nul ne sait ce que c'est."),
    () => tr("Cette rame vous attend près de votre Sanctuaire, dans L'Arène. Une seule créature peut la porter, et elle aura les mains prises."),
    () => tr("Si elle tombe, la rame revient chez vous. Faites-la planter à temps : une autre créature qui passe pourra la saisir, et la porter plus loin."),
    () => tr("Quand on lui demandera ce qu'elle porte, la rame sera à vous. Faites de même face à Poséidon : ses vagues se brisent sur une rame plantée."),
  ] }, porteur: { who: () => tr('Thot'), face: () => 'assets/ui/cards/artefact-thot.jpg', last: () => tr('Aller au temple'), lines: [
    (held) => fill(tr('Je suis Thot, le scribe des dieux. J\'ai noté votre combat : {0} face à Hâpy, et pas une jarre juste.'), held),
    () => tr('Vos soldats savent tenir une lance. Une jarre, c\'est autre chose : elle penche, elle déborde, et personne ne remplit quatre litres à l\'œil.'),
    () => tr('À Héliopolis, un prêtre forme des porteurs d\'eau. Un volontaire vous attend déjà dans la cour.'),
    () => tr('Tenir, marcher, encaisser, mesurer : apprenez-le-lui, puis retournez voir Hâpy.'),
  ] }, verites: { who: () => tr('Thot'), face: () => 'assets/ui/cards/artefact-thot.jpg', last: () => tr('Entrer dans la salle'), lines: [
    (held) => fill(tr('Je suis Thot, le scribe des dieux. J\'ai noté votre combat : {0} face à Anubis.'), held),
    () => tr('Vous avez juré, et il a pesé. Il pèse tout ce qui passe devant lui. C\'est son métier.'),
    () => tr('Sa balance est dans la salle des Deux Vérités. J\'y suis aussi, assis tout en haut, en babouin. On voit très bien, de là.'),
    () => tr('Venez apprendre à peser juste. C\'est plus difficile qu\'il n\'y paraît. Puis retournez voir Anubis.'),
  ] }, ecriture: { who: () => tr('Thot'), face: () => 'assets/ui/cards/artefact-thot.jpg', last: () => tr('Aller à la Maison de Vie'), lines: [
    (held) => fill(tr('Je suis Thot, le scribe des dieux. J\'ai noté votre combat : {0} face à Osiris, et beaucoup de lances brisées sur ses sphinx.'), held),
    () => tr('Regardez à leurs pieds. Il y a des stèles, et sur ces stèles, les mots qu\'ils attendent qu\'on leur dise.'),
    () => tr('C\'est moi qui ai donné l\'écriture aux hommes. À Héliopolis, la Maison de Vie l\'enseigne encore.'),
    () => tr('Apprenez à lire nos signes. Un volontaire apprendra avec vous, et les sphinx l\'écouteront.'),
  ] }, feux: { who: () => tr('Narada'), face: () => 'assets/ui/menus/narada.jpg', last: () => tr('Aller dans la forêt'), lines: [
    (held) => fill(tr('Je suis Narada. Je vais d\'un monde à l\'autre, et j\'écoute tout. {0} face à Agni : on en parle déjà partout.'), held),
    () => tr('Vous avez frappé ses feux comme on frappe un ennemi. Mais un feu ne se bat pas. Il mange, et il a faim.'),
    () => tr('Dans la forêt de Naimisha, un conteur garde toutes les vieilles histoires. Trois feux brûlent devant lui, et il les connaît par leur nom.'),
    () => tr('Allumer, tracer, nourrir : apprenez ces trois gestes, puis retournez voir Agni. Vous saurez lequel affamer.'),
  ] }, temple: { who: () => tr('Thot'), face: () => 'assets/ui/cards/artefact-thot.jpg', last: () => tr('Aller au temple'), lines: [
    (held) => fill(tr('Je suis Thot, le scribe des dieux. J\'ai noté votre combat : {0} face à Rê, et bien peu d\'offrandes.'), held),
    () => tr('Des fruits ramassés au bord de la route, portés par des soldats couverts de poussière. Il n\'a pas daigné y toucher.'),
    () => tr('À Héliopolis, on le sert chaque matin depuis des siècles. Un prêtre-lecteur vous attend dans la cour de son temple.'),
    () => tr('Apprenez ses quatre leçons, puis revenez : Rê reconnaîtra quelqu\'un qui sait servir.'),
  ] }, uppsala: { who: () => tr('Loki'), face: () => 'assets/ui/menus/loki.jpg', last: () => tr('Aller à Uppsala'), lines: [
    (held) => fill(tr('On m\'appelle Loki. J\'ai tout regardé, d\'assez loin : {0} face à Thor, et ses piliers tiennent toujours.'), held),
    () => tr('Rien n\'entame ce fer, sauf son marteau. Il faut donc quelqu\'un qui s\'y accroche, et qui ne lâche pas. Le manche est un peu court. Une histoire de mouche, je crois.'),
    () => tr('Hier soir, à Uppsala, un jeune Raider a levé la corne et juré devant toute la halle qu\'il le ferait. Ce matin, il s\'en souvient.'),
    () => tr('Une völva veut bien lui apprendre à tenir parole. Allez-y. Je ne viens pas, on m\'y connaît.'),
  ] } };
  SPEECH.gleipnir = { who: () => tr('Skírnir'), face: () => 'assets/ui/menus/skirnir.jpg', last: () => tr('Aller à Uppsala'), lines: [
    (held) => fill(tr('Skírnir, messager. J\'ai couru jusqu\'ici pour vous dire ce que vous savez déjà : {0} face à Týr, et le loup n\'a plus faim.'), held),
    () => tr('Deux chaînes de fer ont cassé sur Fenrir. C\'est moi qu\'Odin a envoyé chez les nains, chercher la troisième. Un ruban. J\'ai cru à une plaisanterie.'),
    () => tr('Il tient, pourtant. Mais il faut quelqu\'un pour le nouer, et le loup ne se laisse approcher que contre un gage. Une main, en général.'),
    () => tr('Votre porte-serment a encore levé la corne hier soir. Il a juré de lier Fenrir. La völva l\'attend, elle a déjà soupiré.'),
  ] };
  SPEECH.jugement = { who: () => tr('Athéna'), face: () => 'assets/ui/menus/athena.jpg', last: () => tr('Aller à Delphes'), lines: [
    (held) => fill(tr('{0} face à Éris. Vos soldats en ont passé la moitié à taper sur la pomme. J\'ai compté.'), held),
    () => tr('Ne leur en voulez pas. Héraclès a fait pareil, autrefois, et sa pomme a fini par boucher la route. Je lui ai dit de la laisser tranquille. Il m\'a écoutée, lui.'),
    () => tr('Éris ne sait faire qu\'une chose : donner envie de frapper. Quelqu\'un qui n\'en a pas envie peut lui prendre sa pomme.'),
    () => tr('J\'ai pensé au stagiaire. Il n\'a jamais envie de rien. Il vous attend à Delphes, avec une pomme de trop.'),
  ] };
  let speaker = 'egide'; const S = () => SPEECH[speaker];
  let spoken = 0, unveiled = false;
  const dots = () => S().lines.map((_, i) => `<i${i <= spoken ? ' class="is-on"' : ''}></i>`).join(''), label = () => (spoken < S().lines.length - 1 ? tr('Continuer') : S().last());
  function scene(held) {
    spoken = 0; speaker = MFQuests.waiting() || speaker; viewed = skyOf(QUESTS[speaker].trial);
    return `<div class="mfm-bg"><img src="assets/ui/menus/bg-${skyNow()}.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><i class="mfm-shade"></i><div class="mfm-page"><main class="mfm-scene is-${speaker}"><img src="${S().face()}" alt="" draggable="false">`
      + `<section><h1>${esc(S().who())}</h1><p aria-live="polite">${esc(S().lines[0](held))}</p><footer><span aria-hidden="true">${dots()}</span><button type="button" class="mfm-play" data-act="athena">${esc(label())}</button></footer></section></main></div>`;
  }
  /* Her next line, in place. False once she has said everything. */
  function say(stage) {
    if (spoken >= S().lines.length - 1) return false;
    spoken++; const p = stage.querySelector('.mfm-scene p'); p.textContent = S().lines[spoken](); p.classList.remove('is-next'); void p.offsetWidth; p.classList.add('is-next');
    stage.querySelector('.mfm-scene footer span').innerHTML = dots(); stage.querySelector('.mfm-scene button').textContent = label(); return true;
  }
  const oarGift = () => fill(tr("Votre rame est prête. Plantée, elle brise les vagues, qui emportent les troupes de Poséidon tout autour. Entre deux vagues, faites-la porter plus loin. Vous avez aussi {0} or de plus au départ."), QUESTS.rame.gold);
  function oarQuest() {
    const got = MFQuests.count('rame') > 0, first = unveiled; unveiled = false;
    return `<section class="mfm-quest is-one${first ? ' is-new' : ''}"><img src="${SEER}" alt="" draggable="false"><div><h2>${esc(tr("La Rame d'Ulysse"))}</h2><p>${esc(got ? oarGift() : tr("« Portez-la là où nul ne sait ce que c'est. »"))}</p>${got ? '' : QuickQuests.quest('rame')}</div>`
      + `<ul><li${got ? ' class="is-done"' : ''}><b>${esc(got ? tr('Elle vous attend contre Poséidon') : tr("Elle est dans L'Arène, près de votre Sanctuaire"))}</b><span>${esc(got ? tr('Trouvée') : tr("Confiez-la à une créature : elle marche sans se battre, et Hermès, qui protège les voyageurs, réduit de moitié les coups reçus. Si elle meurt, la rame revient au Sanctuaire. Plantez-la avant : une autre qui passe pourra la saisir."))}</span></li></ul></section>`;
  }
  /* The quests with lessons: their name, what is said while lessons remain, and once all are learnt. Then the places where they are taught: who speaks there, what stays open, the way in. */
  const TAUGHT = { uppsala: [() => tr('L\'école d\'Uppsala'), () => tr('Une völva apprend à votre porte-serment à tenir parole. Chaque leçon l\'aide face à Thor.'), () => tr('Votre porte-serment ne lâchera plus le marteau. Allez voir Thor.')],
      gleipnir: [() => tr('Un second serment'), () => tr('Votre porte-serment a juré de lier Fenrir. Chaque leçon de la völva l\'aide face à Týr.'), () => tr('Votre porte-serment sait nouer Gleipnir. Allez voir Týr.')],
      jugement: [() => tr('La pomme d\'or'), () => tr('Une pomme d\'Éris est tombée à Delphes. Athéna y apprend au stagiaire à ne pas la frapper. Chaque leçon vous aide face à Éris.'), () => tr('Le stagiaire sait porter la pomme, et une déesse combat avec vous. Allez voir Éris.')],
      egide: [() => tr("L'Égide d'Athéna"), () => tr('L\'Égide est cachée à Delphes, en trois morceaux. Retrouvez-les dans le dos de Zeus, puis rejoignez Athéna dans son temple.'), () => tr('L\'Égide est complète, et vous savez la tenir. Allez voir Zeus.')],
      porteur: [() => tr('Le porteur d\'eau'), () => tr('Un prêtre y forme votre volontaire à porter l\'eau. Chaque leçon vous aide face à Hâpy.'), () => tr('Votre volontaire ne renverse plus rien, et il sait mesurer. Allez voir Hâpy.')],
      verites: [() => tr('La salle des Deux Vérités'), () => tr('Thot vous attend, assis sur la balance. Ce que vous y apprendrez vous aide face à Anubis.'), () => tr('Vous savez peser juste. Allez voir Anubis.')],
      ecriture: [() => tr('La Maison de Vie'), () => tr('Un prêtre y enseigne les hiéroglyphes. À chaque leçon, votre volontaire lit une stèle de plus face à Osiris.'), () => tr('Vous lisez les hiéroglyphes. Votre volontaire comprend toutes les stèles d\'Osiris.')],
      feux: [() => tr('Les trois feux'), () => tr('Un conteur vous attend dans la forêt de Naimisha. Chaque leçon vous aide face à Agni.'), () => tr('Vous savez allumer, tracer et nourrir un feu. Allez voir Agni.')],
      temple: [() => tr("Le temple d'Héliopolis"), () => tr('Un prêtre y enseigne comment on sert Rê. Chaque leçon vous aide contre lui.'), () => tr('Vous savez servir Rê. Vos quatre leçons vous aident contre lui.')] };
  const SCHOOL = { pronaia: ['athena', () => tr('Le temple reste ouvert.'), () => tr('Rejoindre Athéna')], temple: ['pretre', () => tr('Le temple reste ouvert.'), () => tr('Entrer au temple')], delphes: ['athena', () => tr('Le sanctuaire reste ouvert.'), () => tr('Aller à Delphes')], naimisha: ['conteur', () => tr('La forêt reste ouverte.'), () => tr('Aller dans la forêt')], verites: ['../verites/portrait.webp', () => tr('La salle reste ouverte.'), () => tr('Entrer dans la salle')], uppsala: ['volva', () => tr('La halle reste ouverte.'), () => tr('Aller à Uppsala')] };
  const placeOf = (id) => (id === 'egide' && Athena3D.risen() ? 'pronaia' : QUESTS[id].place), lessonOf = (id, piece) => (LessonPlaces.of(placeOf(id)).NAME[piece] || Delphes3D.NAME.ronde)();   // the Aegis: at Delphi, then in the temple of Athena
  const schoolFace = (s) => `assets/ui/menus/${s}${/\./.test(s) ? '' : '.jpg'}`;
  /* « Le temple d'Héliopolis », against Ra (js3d/temple3d.js): what is learnt there, and the way in. */
  function templeQuest(id) {
    const first = unveiled, l = QUESTS[id].pieces, n = MFQuests.count(id); unveiled = false; const next = l.find((g) => !MFQuests.got(id, g));
    const W = TAUGHT[id], [face, stays, enter] = SCHOOL[placeOf(id)];
    return `<section class="mfm-quest is-one is-temple${first ? ' is-new' : ''}"><img src="${schoolFace(face)}" alt="" draggable="false"><div><h2>${esc(W[0]())}</h2><p>${esc(W[next ? 1 : 2]())}</p></div>`
      + `<ul><li${next ? '' : ' class="is-done"'}><b>${esc(fill(tr('Leçons apprises : {0} sur {1}'), n, l.length))}</b><span>${esc(next ? fill(tr('Prochaine leçon : {0}'), lessonOf(id, next.id)) : stays())}</span></li></ul><button type="button" class="mfm-play" data-act="place" data-id="${placeOf(id)}.${id}">${esc(enter())}</button></section>`;
  }
  /* A quest once opened never closes (docs/20 « Une quête reste ouverte »): under the trials, the way back to those of this sky that the card above does not show, in the order of their gods. */
  function keptQuests() {
    const l = trialsOf(skyNow()).map((D) => Object.keys(QUESTS).find((id) => QUESTS[id].trial === D.id)).filter((id) => id && QUESTS[id].lessons && MFQuests.isOpen(id) && id !== quests()); if (!l.length) return '';
    return `<nav class="mfm-kept" aria-label="${esc(tr('Vos quêtes'))}"><b>${esc(tr('Vos quêtes'))}</b>${l.map((id) => `<button type="button" data-act="place" data-id="${placeOf(id)}.${id}"><img src="${schoolFace(SCHOOL[placeOf(id)][0])}" alt="" draggable="false"><span>${esc(TAUGHT[id][0]())}</span><small>${MFQuests.count(id)} / ${QUESTS[id].pieces.length}</small></button>`).join('')}</nav>`;
  }
  function quest() {
    if (quests() && QUESTS[quests()].lessons) return templeQuest(quests());
    return oarQuest();
  }
  /* One line for the end screens: a piece just found, or how far the quest is. */
  function questLine(w) {
    if (!w.quest || !w.questId) return '';
    if (QUESTS[w.questId].lessons) { const n = MFQuests.count(w.questId), all = QUESTS[w.questId].pieces.length; return n < all ? fill(w.questId === 'uppsala' || w.questId === 'gleipnir' ? tr('Uppsala, leçons apprises : {0} sur {1}') : w.questId === 'jugement' ? tr('Delphes, leçons apprises : {0} sur {1}') : w.questId === 'egide' ? tr("Égide d'Athéna, leçons apprises : {0} sur {1}") : w.questId === 'porteur' ? tr('Porteur d\'eau, leçons apprises : {0} sur {1}') : w.questId === 'verites' ? tr('Salle des Deux Vérités, leçons apprises : {0} sur {1}') : w.questId === 'ecriture' ? tr('Maison de Vie, leçons apprises : {0} sur {1}') : tr("Temple d'Héliopolis, leçons apprises : {0} sur {1}"), n, all) : ''; }
    if (w.questId === 'rame') { const o = w.oar; return w.quest.length ? tr("La Rame d'Ulysse est à vous : allez défier Poséidon.") : !o || !o.quest ? '' : o.far > 0 ? fill(tr("Rame d'Ulysse : portée sur {0} % du chemin"), Math.floor(o.far * 100)) : tr("La Rame d'Ulysse attend toujours près de votre Sanctuaire."); }
    return '';
  }
  /* What Hapy asks, and who carries it: any soldier, then the volunteer, then his two jars (js/pails.js). */
  function jarGoals() {
    const j = world.jar, p = world.pails, safe = tr('Sa pyramide ne peut pas être détruite.');
    return (j ? [fill(tr('Apportez exactement {0} litres de son fleuve sur son autel, devant sa pyramide.'), j.want / 10), j.vol ? tr('Votre volontaire remplit la jarre à la rivière, à vue de nez, puis la porte à l\'autel. S\'il meurt, le défi est perdu.') : tr('Confiez la jarre à une de vos créatures : elle la remplit à la rivière, à vue de nez, puis la porte sur sa tête sans se battre.'),
      j.steady ? tr('Les coups ne renversent plus une goutte. Mais si la mesure est fausse, le défi est perdu.') : tr('Chaque coup reçu fait tomber un peu d\'eau. Si la mesure est fausse, le défi est perdu.'), safe]
      : [fill(tr('Apportez exactement {0} litres de son fleuve sur son autel, avec une jarre de {1} litres et une jarre de {2}.'), p.want, p.caps[0], p.caps[1]), tr('Votre volontaire porte une jarre à la rivière, pour la remplir ou la vider. De retour, il peut verser une jarre dans l\'autre.'), tr('Quand le compte est bon, envoyez-le à l\'autel. S\'il meurt, le défi est perdu.'), safe]).map((t) => [t]);
  }
  let root = null, els = {}, waiting = false, shown = '', line = '', charmed = 0;

  const T = () => (MFUI.mode === 'play' && world.trial && modelsReady() ? world.trial : null);
  function begin() { if (!waiting) return; waiting = false; Sound.select(); }
  function init() {
    root = document.createElement('div'); root.className = 'mft is-trial'; root.hidden = true;
    root.innerHTML = '<div class="mft-veil"></div><section class="mft-say" role="dialog"></section><div class="mft-goal"><div><p></p><small></small></div><i aria-hidden="true"><b></b></i></div>';
    els = { say: root.querySelector('.mft-say'), goal: root.querySelector('.mft-goal'), text: root.querySelector('.mft-goal p'), bar: root.querySelector('.mft-goal b'), next: root.querySelector('.mft-goal small') };
    root.addEventListener('click', (e) => { const o = e.target.closest('[data-oath]'); if (o && waiting) { Feats3D.swear(o.dataset.oath); return; } const b = e.target.closest('[data-do]'); if (!b) return; if (b.dataset.do === 'next') { if (Feats3D.ready()) begin(); } else if (b.dataset.do === 'pause') MFUI.mode = 'pause'; else if (b.dataset.do === 'leave') { Sound.select(); MFUI.mode = 'defis'; } });
    document.body.appendChild(root);
  }
  const clock = (s) => { const n = Math.max(0, Math.ceil(s)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
  const SOON = 5;   // s: the line of the next strike lights up
  /* When the god strikes next, and with what: a few words, the line must stay small. */
  function threat(t) {
    const name = SAY[t.def.id].hit(); if (t.def.last && world.players.right.toggles[t.def.power]) return fill(tr('En crue encore {0} s'), Math.ceil(t.strike));
    return t.strike > 0 && !t.seeks ? fill(tr('{0} dans {1} s'), name, Math.ceil(t.strike)) : fill(tr('{0} : prête'), name);
  }
  function sync() {   // after the HUD, every frame
    const t = T(); if (root.hidden === !!t) root.hidden = !t;
    if (t) viewed = t.sky;   // the page opens on the sky of the last trial
    document.body.classList.toggle('is-trial', !!t);
    if (!t) { shown = ''; return; }
    const D = t.def, W = SAY[D.id], sig = D.id + waiting + MFI18N.getLang() + touch() + (waiting && world.feat && world.feat.oaths ? world.feat.oaths.join() : '');
    if (sig !== shown) {
      shown = sig; line = '';
      els.say.hidden = !waiting; els.goal.hidden = waiting; root.classList.toggle('is-veiled', waiting); root.classList.toggle('is-wide', waiting);
      if (waiting) {
        const pw = FACTIONS[t.sky].powers[D.power];
        els.say.innerHTML = Tutorial.sheet({ who: W.god(), face: powerArt(pw), sub: tr('Défi des dieux') + (D.feat ? ' · ' + tr("version d'essai") : ''), title: pw.nom, board: t.judged ? `<p class="mft-ally"><b>${esc(fill(tr('{0} combat avec vous'), Judgement3D.who(t.judged.pick).name()))}</b> ${esc(Judgement3D.who(t.judged.pick).gives())}</p>` : '', next: tr('Commencer'), links: [['leave', tr('Revenir plus tard')]], text: W.text(),
          goals: D.feat ? Feats3D.goals(D.feat) : D.pails ? jarGoals() : [[D.touch ? tr('Portez un seul coup à son Sanctuaire, avec une de vos créatures.') : fill(tr('Tenez {0} minutes sans perdre votre Sanctuaire.'), D.hold / 60)]] });
        if (D.feat) { const at = els.say.querySelector('.mft-goals'), more = Feats3D.oaths(); if (more) at.insertAdjacentHTML('afterend', more); els.say.querySelector('.mft-next').disabled = !Feats3D.ready(); }
      }
    }
    if (waiting) return;
    els.goal.classList.toggle('is-feat', !!D.feat || !!world.jar);
    if (D.feat) {
      const L = Feats3D.line(world.feat), s = L[0] + '|' + L[1]; if (s !== line) { line = s; els.text.textContent = L[0]; els.next.textContent = L[1]; els.next.classList.remove('is-soon'); }
      els.goal.classList.remove('is-pails'); els.bar.style.transform = `scaleX(${Math.max(0, Math.min(1, L[2] || 0)).toFixed(3)})`; return;
    }
    const left = D.pails ? fill(tr('Exactement {0} litres sur l\'autel'), world.jar ? world.jar.want / 10 : world.pails.want) : D.touch ? tr('Frappez son Sanctuaire') : fill(tr('Tenez encore {0}'), clock(D.hold - t.t)), next = threat(t) + (t.judged ? ' · ' + Judgement3D.who(t.judged.pick).name() : ''), sig2 = left + next;
    if (t.judged && (t.judged.charmed || 0) > charmed) { charmed = t.judged.charmed; if (charmed === 1) { toast(tr('Aphrodite charme les troupes d\'Éris : elles baissent les armes !')); MFUI.toastT = 4; } }
    if (sig2 !== line) { line = sig2; els.text.textContent = left; els.next.textContent = next; els.next.classList.toggle('is-soon', !t.seeks && t.strike <= SOON); }
    els.goal.classList.toggle('is-pails', !!world.pails);
    els.bar.style.transform = `scaleX(${(D.pails ? Pails3D.far() : D.touch ? t.near || 0 : Math.min(1, t.t / D.hold)).toFixed(3)})`;
  }

  /* --- Menu page: one sky at a time, a card per trial, then the powers whose god has no trial yet --- */
  let viewed = '';   // the sky shown ; at first, that of the deck in hand
  const SKIES = Object.keys(CARD_DECKS), skyOf = (trial) => SKIES.find((sky) => trialsOf(sky).some((D) => D.id === trial));
  const skyNow = () => viewed || (viewed = MFDecks.cur().faction);
  function view(sky) { if (SKIES.indexOf(sky) < 0 || sky === skyNow()) return false; viewed = sky; return true; }
  function tabs() {
    return `<nav class="mfm-gods" aria-label="${esc(tr('Peuple'))}">${SKIES.map((sky) => { const all = trialsOf(sky), won = all.filter((D) => MFCollection.hasPower(sky, D.power)).length;
      return `<button type="button" data-act="trial-sky" data-id="${sky}" aria-pressed="${sky === skyNow()}">${esc(FACTIONS[sky].nom)}${all.length ? `<small>${won} / ${all.length}</small>` : ''}</button>`; }).join('')}</nav>`;
  }
  const questOf = (D) => Object.keys(QUESTS).find((id) => QUESTS[id].trial === D.id) || '';
  /* A god beaten, or whose quest is over (docs/20 « Revivre un défi »): fight him as things are, or live it all again from before the first defeat ; and once that is under way, a way out. False when there is nothing to choose. */
  function relive(sky, i, go, redraw) {
    const D = trialsOf(sky)[i], id = questOf(D); if (!id || !(MFQuests.reliving(id) || MFQuests.canRelive(id))) return false;
    const anew = MFQuests.reliving(id), text = fill(tr('{0} vous attend'), SAY[D.id].god());
    if (anew) MFMenu.ask(text, tr('Combattre'), go, { note: tr('Vous revivez ce défi depuis le début. Si vous arrêtez, vous retrouvez tout ce que vous aviez appris.'), other: tr('Arrêter de le revivre'), then: () => { MFQuests.restore(id); Sound.select(); redraw(); } });
    else MFMenu.ask(text, tr('Combattre'), go, { note: tr('Vous pouvez aussi tout revivre, comme avant votre première défaite : le combat sans aide, puis la quête. Vos pouvoirs, vos cartes et vos récompenses restent à vous.'), other: tr('Revivre depuis le début'), then: () => { MFQuests.relive(id); go(); } });
    return true;
  }
  function page() {
    const img = (src) => `<img src="${src}" alt="" draggable="false">`, back = 'assets/ui/menus/card-dos.jpg', sky = skyNow(), all = trialsOf(sky), d = all.length && MFCollection.open(sky) ? MFDecks.of(sky) : null;   // a trial is faced with a deck of its own sky
    const shut = (name, why) => `<button type="button" class="mfm-big" disabled><span class="mfm-card"><span class="mfm-pic">${img(back)}</span><b>${esc(name)}</b><small>${esc(why)}</small></span></button>`;
    const cards = all.map((D, i) => {
      const W = SAY[D.id], pw = FACTIONS[sky].powers[D.power], had = MFCollection.hasPower(sky, D.power), anew = !!questOf(D) && MFQuests.reliving(questOf(D)), won = had && !anew;
      if (!had && !MFCollection.trialOpen(sky, i)) return shut(W.god(), fill(tr("Gagnez d'abord l'épreuve de {0}"), SAY[all[i - 1].id].god()));
      return `<button type="button" class="mfm-big${won ? ' is-won' : ''}" data-act="trial" data-id="${sky}.${i}"><span class="mfm-card"><span class="mfm-pic">${img(powerArt(pw))}</span><b>${esc(W.god())}</b><small>${esc(anew ? tr('Vous revivez ce défi') : won ? fill(tr('{0} : gagné'), pw.nom) : W.short())}</small></span></button>`;
    }).join('');
    const later = FACTIONS[sky].powers.filter((pw, i) => wonderOf(sky, i) === i && !trialOf(sky, i)), left = all.some((D) => !MFCollection.hasPower(sky, D.power)), help = !!quests();
    const word = left ? fill(tr('Affrontez un dieu de ce peuple avec votre deck {0}. Relevez son défi, et son pouvoir est à vous.'), FACTIONS[sky].nom) + (all.some((d) => d.feat) ? ' ' + tr("Ces défis sont en version d'essai : ils seront retravaillés.") : '') : all.length ? tr('Vous avez relevé tous les défis de ce peuple.') : tr('Les dieux de ce peuple ne vous défient pas encore.');
    return `<div class="mfm-bg"><img src="assets/ui/menus/bg-${sky}.jpg" alt="" draggable="false"></div><div class="mfm-fade"></div><div class="mfm-page"><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('Défi des dieux'))}</h1>${MFProgress.decksHidden() || !d ? '' : `<div class="mfm-with"><button type="button" data-act="decks" data-id="${sky}">${esc(fill(tr('Deck : {0}'), MFDecks.lines(d.faction) ? MFDecks.title(d) : tr('deck de départ')))}</button></div>`}</header>${tabs()}`
      + `<main class="mfm-trio">${cards}${later.map((pw) => shut(pw.nom, tr('Épreuve à venir'))).join('')}</main><footer class="mfm-trials">${help ? quest() : ''}${keptQuests()}${riddle(sky)}<p>${esc(word)}</p>${MFProgress.ended() ? `<button type="button" class="mfm-second" data-act="entry" data-id="fiches">${paintIcon('book')}${esc(tr('Fiches complètes'))}</button>` : ''}${later.length ? `<small>${esc(tr('Les pouvoirs sans épreuve sont offerts en attendant, mais ils ne servent pas face à un dieu.'))}</small>` : ''}</footer></div>`;
  }
  return {
    goalBox: () => els.goal, init: init, sync: sync, page: page, view: view, relive: relive, questLine: questLine, dares: dares, dare: dare, dareSound: (sky) => { const D = darer(sky); if (D) DARE[D.id].sound(); }, scene: scene, say: say, unveil: () => { unveiled = true; }, godOf: (id) => SAY[id].god(),
    reset: (on) => { waiting = on; shown = ''; charmed = 0; },
    waits: () => waiting && !!world.trial,
    key: function (e) { if (T() && !waiting && e.key === ' ' && world.feat && world.feat.kind === 'renvoi' && world.feat.aegis && MFUI.mode === 'play' && world.state !== 'over') { if (!e.repeat) Feats3D.press('raise'); return true; } if (T() && !waiting && e.key === ' ' && world.feat && world.feat.kind === 'danses' && world.feat.o) { if (!e.repeat) Feats3D.press('beat'); return true; } if (!waiting || !T() || (e.key !== 'Enter' && e.key !== ' ')) return false; if (Feats3D.ready()) begin(); return true; },
  };
})();
