/* =====================================================================
 * Myths Fight 3D — codex-ui.js
 * The Codex (docs/07 « Codex »): its first page and the guide. The story stays in js/menu-ui.js ; creatures, buildings and powers are in the 3D gallery (js3d/gallery.js), and complete sheets of them wait for whoever has beaten every god (js3d/sheets-page.js).
 * Everything is chosen as a card. It describes the rules, it does not hold them: every number is read from js/data.js.
 * js/menu-ui.js shows these pages (MFMenu) and sends here every action whose name starts with 'codex-', then redraws.
 * Look & sizes: assets/ui/menus/codex.css.
 * ===================================================================== */
const CodexUI = (function () {
  const ART = 'assets/ui/menus/', NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], RANKS = [1, 2, 3, 4, 5, 6, 7];
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), pct = (v) => Math.round(v * 100);
  const img = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="" draggable="false" decoding="sync">`;
  let chapter = -1, doc = '';   // on screen ; -1 or '': all of them, on the table

  const tierName = (r) => (r === 7 ? tr('Divin') : r > 4 ? tr('Mythologique') : r > 2 ? tr('Surnaturel') : tr('Mortel'));
  const btn = (act, id, label, cls) => `<button type="button" class="${cls || 'mfm-second'}" data-act="${act}" data-id="${id}">${esc(label)}</button>`;

  const head = (title, more) => `<header class="mfm-head">${MFMenu.nav()}<h1>${esc(title)}</h1>${more || ''}</header>`;
  const frame = (bg, title, more, main) => `<div class="mfm-bg is-dim">${img(ART + bg)}</div><div class="mfm-fade"></div><div class="mfm-page">${head(title, more)}${main}</div>`;

  /* --- First page --- */
  function sheets(card) {   // face down until every god is beaten
    if (MFProgress.ended()) return card('entry', 'fiches', 'card-olympe.jpg', tr('Fiches'), tr('Tout sur chaque créature et chaque pouvoir')); const G = MFCollection.gods();
    return `<button type="button" class="mfm-big" disabled><span class="mfm-card is-back">${img(ART + 'card-dos.jpg')}<span class="mfm-label"><b>${esc(tr('Fiches'))}</b><small>${esc(fill(tr('Battez tous les dieux ({0} / {1})'), G.won, G.all))}</small></span></span></button>`;
  }
  function hub() {   // cards of one size, on two shelves: what fills up as one plays, then what is read and played again
    const card = (act, id, art, name, note) => `<button type="button" class="mfm-big" data-act="${act}" data-id="${id}"><span class="mfm-card"><span class="mfm-pic">${img(ART + art)}</span><b>${esc(name)}</b><small>${esc(note)}</small></span></button>`;
    const shelf = (title, cards) => `<section><h2>${esc(title)}</h2><div>${cards}</div></section>`, A = Archives.all();
    return `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><div class="mfm-fade"></div><div class="mfm-page">${head(tr('Codex'))}<main class="mfx-hub">`
      + shelf(tr('À découvrir'), card('entry', 'bestiaire', 'card-galerie.jpg', tr('Galerie 3D'), tr('Créatures, bâtiments et pouvoirs')) + card('entry', 'art', 'card-art.jpg', tr("Galerie d'art"), tr('Esquisses, peintures et musiques'))
        + card('entry', 'archives', 'card-archives.jpg', tr('Archives'), fill(kept().length > 1 ? tr('{0} documents sur {1}') : tr('{0} document sur {1}'), kept().length, A.length)) + sheets(card))
      + shelf(tr('À lire et à revoir'), card('entry', 'histoire', 'card-histoire.jpg', tr('Histoire'), tr('Le monde et le choc des panthéons')) + card('entry', 'guide', 'card-guide.jpg', tr('Guide'), tr('Les règles, les cartes et les commandes')) + card('film', '', 'card-film.jpg', tr('Prologue'), tr("Le film d'ouverture"))
        + (MFProgress.inMenu('intro') ? '' : card('mode', 'intro', 'card-intro.jpg', tr('Introduction'), tr("Rejouer la leçon d'Athéna")))) + '</main></div>';   // the lesson has left the main menu
  }

  /* --- Archives: the documents of the mythologist, once their quest is done. All of them on the table, then the one that is picked --- */
  const kept = () => Archives.all().filter((d) => d.found);
  function archives() {
    const K = kept(), at = K.findIndex((d) => d.id === doc), count = (l) => `<small>${l.filter((d) => d.found).length} / ${l.length}</small>`;
    if (at < 0) {
      const leaf = (d) => `<button type="button" class="mar is-${d.sky}" data-act="codex-doc" data-id="${d.id}" aria-label="${esc(Archives.DOCS[d.id][0]())}" title="${esc(Archives.DOCS[d.id][0]())}">${img(`assets/ui/archives/${d.id}.webp`)}</button>`;
      const blank = (sky, trial, n) => `<span class="mar is-${sky} is-blank">${img('assets/ui/icons/skills/feather.webp')}${MFCollection.open(sky) ? `<b>${esc(Trials3D.godOf(trial))}</b>` : ''}<small>${esc(fill(n > 1 ? tr('{0} à découvrir') : tr('Un à découvrir'), n))}</small></span>`;   // one for each god, however many are missing
      const rows = (l) => [...new Set(l.map((d) => d.trial))].map((T) => { const t = l.filter((d) => d.trial === T), n = t.filter((d) => !d.found).length; return t.filter((d) => d.found).map(leaf).join('') + (n ? blank(t[0].sky, T, n) : ''); }).join('');
      return frame('bg-codex.jpg', tr('Archives'), '', `<main class="mfx-shelves" tabindex="0"><p>${esc(tr('Chaque quête menée à bien laisse ici ses documents.'))}</p>${FACTION_MENU_IDS.map((sky) => { const l = Archives.of(sky); return l.length ? `<section><h2>${esc(FACTIONS[sky].nom)} ${count(l)}</h2><div>${rows(l)}</div></section>` : ''; }).join('')}</main>`);
    }
    const turn = (d, label) => `<button type="button" class="mfm-second" data-act="codex-doc" data-id="${K[at + d] ? K[at + d].id : ''}"${K[at + d] ? '' : ' disabled'}>${esc(label)}</button>`;
    return frame('bg-codex.jpg', tr('Archives'), '', `<main class="mfx-leaf"><div tabindex="0">${Archives.page(doc)}</div><nav class="mfx-turn">${turn(-1, tr('Précédent'))}<span>${at + 1} / ${K.length}</span>${turn(1, tr('Suivant'))}</nav></main>`);
  }

  /* --- Guide: one chapter at a time --- */
  const list = (lines) => `<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  const table = (corner, cols, rows, cls, pics) => `<div class="mfx-table"><table${cls ? ` class="${cls}"` : ''}><thead><tr><td>${esc(corner)}</td>${cols.map((c, i) => `<th scope="col">${pics ? statIcon(pics[0][i]) : ''}${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, cells], i) => `<tr><th scope="row">${pics ? statIcon(pics[1][i]) : ''}${esc(t)}</th>${cells.join('')}</tr>`).join('')}</tbody></table></div>`;
  const cell = (v) => `<td>${esc(v)}</td>`;
  // art: picture of the chapter ; at: height of the picture kept in the banner, when its subject is not near the top
  const CHAPTERS = [
    { art: 'card-menu.jpg', title: () => tr('Gagner'), body: () => list([
      tr("Détruisez le Sanctuaire adverse, à l'autre bout du couloir. Si le vôtre tombe, vous perdez."),
      tr('Vos créatures avancent et combattent seules. À vous de choisir lesquelles, où, et quand.'),
      fill(tr("Harmonie des sphères : un objet divin, en deux fragments, attend dans votre Sanctuaire. Percuté assez fort, il émet une vibration divine. Posez les fragments sur vos demeures ou vos tours. Quand l'ennemi détruit un bâtiment qui en porte un, la vibration balaie ses créatures alentour. Un fragment gardé au Sanctuaire résonne à {0} % de ses PV, le second à {1} %. Déplacé, il s'éveille en {2} s."), pct(CFG.harmony.at[0]), pct(CFG.harmony.at[1]), CFG.harmony.wake),
      fill(tr('Après {0} minutes vient le Crépuscule des dieux : les pouvoirs et les tours faiblissent, les Sanctuaires se fissurent.'), CFG.twilight.start / 60),
      fill(tr('À {0} minutes sonne le Glas des dieux : tout perd de la vie sans cesse, et rien ne se répare. Quatre coups de cloche, un toutes les {1} secondes, frappent surtout les bâtiments, puis les créatures, puis les Sanctuaires, puis tout à la fois.'), CFG.knell.start / 60, CFG.knell.every),
      tr('Pendant le Glas, vos bâtiments encore debout abritent votre Sanctuaire. Le dernier Sanctuaire debout l’emporte.')]) },
    { art: 'bg-khemet.jpg', title: () => tr('Or et Faveur'), body: () => list([
      fill(tr('Vous commencez avec {0} or, et en recevez {1} toutes les {2} secondes.'), CFG.startGold, CFG.incomeBase, CFG.incomeTick),
      fill(tr('Ce revenu de base gagne {0} or à chaque minute de la partie.'), CFG.incomeGrow),
      fill(tr("Chaque demeure ajoute son revenu, et {0} or de plus à chaque rang : construire et évoluer, c'est investir."), CFG.incomeRank),
      fill(tr("Une créature vaincue rapporte de l'or selon sa valeur : de {0} au rang I à {1} au rang VII pour une demeure à 100 or, davantage si sa demeure coûte plus cher."), CFG.bounty[1], CFG.bounty[7]),
      fill(tr("Détruire un bâtiment ennemi rapporte {0} % de l'or que son propriétaire y a mis."), pct(CFG.siegeLoot)),
      fill(tr("Forge des dieux : à tout moment, touchez une demeure, puis une caractéristique, pour renforcer contre de l'or les créatures qui en naîtront. Chaque niveau ajoute {0} % et coûte {1} or de plus que le précédent. Vie et dégâts montent sans fin, cadence et vitesse jusqu'au niveau {2}."), pct(CFG.statUpgrade.step), CFG.forge.more, CFG.forge.max.speed),
      fill(tr("Un bâtiment abîmé se répare : touchez-le, puis le marteau. L'or part peu à peu, jusqu'à {0} % de ce qu'il a coûté. Le Sanctuaire coûte {1} or pour 100 PV. Rien ne se répare pendant les {2} s qui suivent une attaque. Un second clic arrête tout."), pct(CFG.repair.share), Math.round(100 * CFG.repair.temple.gold), CFG.repair.calm),
      fill(tr("Une demeure mal placée se déplace, pour {0} % de l'or investi par largeur de carte parcourue : touchez-la, puis les quatre flèches, ou faites-la glisser à la souris. Elle reste sur la même route. Abîmée, elle se répare d'abord. Les tours ne bougent pas."), pct(CFG.move.share)),
      fill(tr("Détruire un de vos bâtiments rend {0} % de l'or investi."), pct(CFG.demolishRefund)),
      fill(tr('La Faveur remonte seule, jusqu\'à {0} au départ. Elle paie les pouvoirs divins.'), CFG.faveurMax)]) },
    { art: 'card-decks.jpg', title: () => tr('Jouer ses cartes'), body: () => list([
      tr('Une carte de rang I construit une demeure dans votre zone. Ses créatures en sortent par vagues.'),
      fill(tr('Une carte gratuite arrive toutes les {0} secondes. Vous choisissez sa pioche : la Terre pour les rangs I et II, le Ciel pour tout le reste.'), CFG.cards.drawEvery),
      fill(tr('Une carte de plus coûte {0} or, puis de plus en plus cher.'), CFG.cards.buy.baseCost),
      fill(tr("La main tient {0} cartes. Pleine, elle n'en reçoit plus."), CFG.cards.handMax),
      fill(tr('Une carte inutile se rend au destin : elle part à la défausse et vous rend {0} % de son prix en or.'), pct(CFG.cards.burnRefund))]) },
    { art: 'card-reprendre.jpg', title: () => tr('Monter en rang'), body: () => `<ol class="mfx-tiers">${[1, 3, 5, 7].map((r, i) => `<li>${img(ART + `tier-${i + 1}.jpg`)}<b>${esc(tierName(r))}</b><small>${esc(r === 7 ? fill(tr('Rang {0}'), 'VII') : fill(tr('Rangs {0} et {1}'), NUMERALS[r], NUMERALS[r + 1]))}</small></li>`).join('')}</ol>`
      + list([tr('La carte du rang suivant se pose sur la demeure. Il faut toujours la carte exacte.'), tr("Aucune limite par rang : montez autant de demeures que votre or et vos cartes le permettent."),
        fill(tr('Olympe, peuple de héros, paie {0} % de moins pour ses demeures.'), pct(FACTIONS.olympe.specialty.evolve))])
      + table(tr('Rang'), RANKS.map((r) => NUMERALS[r]), [[tr("Prix de l'évolution, en or"), RANKS.map((r) => cell(CFG.evolve[r] || '—'))]]) },
    { art: 'card-multi.jpg', title: () => tr('Composer un deck'), body: () => `<p>${esc(tr('Un deck ne sert qu\'un peuple, et chacun a sa spécialité.'))}</p><dl>${FACTION_MENU_IDS.map((id) => `<dt>${esc(FACTIONS[id].nom)} · ${esc(tr(FACTIONS[id].specialty.nom))}</dt><dd>${esc(specialtyText(id))}</dd>`).join('')}</dl>` + list([
      fill(tr('Un deck compte {0} cartes : {1} de Terre et {1} de Ciel.'), DECK_RULES.pile * 2, DECK_RULES.pile),
      fill(tr("Une carte y figure {0} fois au plus. Un deck n'a qu'une carte de rang VII. Un artefact y figure une fois par niveau de sa carte, et un deck en compte {1} au plus."), DECK_RULES.copies, DECK_RULES.artefacts),
      fill(tr('Bienfaits et Fléaux vont dans la Terre : {0} de chaque carte, et {1} en tout au plus.'), DECK_RULES.influence, DECK_RULES.influences),
      fill(tr('Les pouvoirs divins forment une pioche à part, de {0} cartes au plus, {1} pour Svarga, une seule de chaque.'), CFG.cards.divine.slots, divineRoom('svarga')),
      tr('Un rang manquant bloque la lignée : sans carte de rang IV, celle de rang V ne servira jamais.'),
      fill(tr('Un set réunit jusqu’à {0} decks du même peuple. Un exemplaire ne sert que dans un seul d’entre eux, et les pouvoirs divins sont ceux du premier.'), DECK_RULES.set),
      fill(tr('En partie, le bouton à côté des pioches passe au deck suivant, une fois toutes les {0} s. Votre main reste, et un deck épuisé cède sa place tout seul.'), CFG.cards.turnEvery),
      tr('Le deck a autant de points que le niveau de votre profil. Une carte en reçoit au plus autant que son propre niveau.'),
      fill(tr('Un point ajoute {0} % à une caractéristique, {1} points au plus dans chacune.'), pct(CFG.statUpgrade.step), STAT_POINTS.each)]) + go('decks', '', tr('Decks'), 'decks') },
    { art: 'bg-olympe.jpg', title: () => tr('Lignées et compétences'), body: () => list([
      fill(tr('Chaque lignée a sa carte de lignée, qui arrive avec sa première carte. Elle reste dans votre collection et monte de niveau quand vous jouez la lignée, jusqu\'au niveau {0}.'), LINEAGE_CARD.levels.length),
      fill(tr("Une victoire lui donne {0} de maîtrise, une défaite après {1} minutes {2}, si la lignée a atteint le rang {3} dans la partie."), LINEAGE_CARD.win, LINEAGE_CARD.after / 60, LINEAGE_CARD.loss, NUMERALS[LINEAGE_CARD.rank]),
      tr("Quand la lignée atteint un nouveau rang, vous choisissez une compétence pour toute la partie : une par niveau de la carte, au plus. Le combat continue, et le point attend si vous n'avez pas le temps."),
      tr('Une compétence sert aux créatures de son rang ou au-dessus, nées après votre choix.'),
      tr("Sa carte s'ouvre depuis vos decks ou votre collection : vous y préparez votre voie."),
      tr("Chaque lignée a son arbre : quinze compétences sur trois branches. À gauche on attaque, au milieu on gêne l'ennemi, à droite on tient.")]) + go('decks', '', tr('Decks'), 'decks') },
    { art: 'sortelle.jpg', at: 40, title: () => tr('Obtenir des cartes'), body: () => list([
      fill(tr("Battre l'IA : vous piochez {0} à {1} cartes de rang I ou II dans son deck, selon l'ampleur de la victoire, si vous avez débloqué son peuple."), LOTS.loot[0], LOTS.loot[2]),
      fill(tr("Au niveau {0}, l'adversaire ne laisse prendre ses cartes que tant que vous n'avez débloqué qu'un peuple."), AI_LEVELS.debutant.nom),
      fill(tr('Battre un joueur : si vos deux decks sont en jeu, le gagnant pioche dans celui du perdant. Pour miser, il faut {0} cartes du peuple joué, et avoir débloqué le peuple adverse.'), STAKE_MIN),
      fill(tr('La Cartomancienne : {0} cartes pour {1} Braises au hasard, ou pour {2} dans la lignée de votre choix.'), LOTS.cards, LOTS.any, LOTS.chosen),
      fill(tr("Votre première victoire au niveau {0} avec chaque peuple offre {1} Braises et {2} cartes au hasard d'une lignée de ce peuple, à choisir."), AI_LEVELS[LOTS.first.level].nom, LOTS.first.embers, MFCollection.giftSize()),
      fill(tr('{0} cartes identiques et libres en font une du rang suivant, ou la même, un niveau plus haut.'), LOTS.fuse),
      fill(tr('Un nouveau peuple coûte {0} Braises et arrive avec son deck. Chaque niveau de votre profil offre {1} Braises.'), LOTS.faction, XP.embers),
      fill(tr("Dans L'Arène, l'adversaire est tiré au hasard parmi les autres peuples. Vous pouvez aussi le choisir, votre propre peuple compris, sauf au niveau {0}."), AI_LEVELS[LOTS.conquest.level].nom),
      fill(tr("Battre un peuple {0} fois au niveau {1} le débloque aussi, sans rien payer."), LOTS.conquest.wins, AI_LEVELS[LOTS.conquest.level].nom)])
      + table(tr('Rang'), [1, 2, 3, 4, 5, 6].map((r) => NUMERALS[r]), [[tr('Lot du hasard'), LOTS.odds.any.map((v) => cell(v + ' %'))], [tr('Lot par lignée'), LOTS.odds.chosen.map((v) => cell(v + ' %'))]]) + go('codex-lots', '', tr('Cartomancienne'), 'decks') },
    { art: 'card-duel.jpg', title: () => tr('Attaques et armures'), body: () => `<p>${esc(tr("Une attaque blesse plus ou moins selon l'armure qu'elle rencontre."))}</p>`
      + table(tr('Attaque ↓ Armure →'), Object.values(ARM_LABELS), Object.keys(ATK_LABELS).map((a) => [ATK_LABELS[a], Object.keys(ARM_LABELS).map((r) => { const m = typeMult(a, r); return `<td class="${m > 1 ? 'is-good' : m < 1 ? 'is-bad' : ''}">${pct(m)} %</td>`; })]), 'is-types', [Object.keys(ARM_LABELS).map(armorIcon), Object.keys(ATK_LABELS).map(attackIcon)]) },
    { art: 'card-olympe.jpg', title: () => tr('Dieux et artefacts'), body: () => list([
      tr("Un pouvoir divin se gagne dans le Défi des dieux, en remportant l'épreuve de son dieu."),
      fill(tr('La pioche divine, à droite, s\'ouvre {0} fois par partie : à {1} minutes. Vous y choisissez une carte, face visible, et vous la posez sur l\'autel, sans payer d\'or.'), CFG.cards.divine.slots, divineTimes('olympe').map((t) => t / 60).join(', ')),
      fill(tr('Svarga, peuple des offrandes, a un emplacement et une pioche de plus, à {0} minutes.'), divineTimes('svarga').pop() / 60),
      tr('Un prodige est un pouvoir et ses rangs. L\'Orage puis la Tempête se posent sur la Foudre, et prennent sa place. Chacun attend que le rang précédent soit au niveau 3.'),
      fill(tr('Une carte de rang II n\'apparaît qu\'après {0} minutes de partie, une carte de rang III après {1} minutes. Un deck compte {2} pouvoirs de rang II et {3} de rang III au plus ; pour Svarga, {4} et {5}.'), CFG.cards.divine.ranks[1] / 60, CFG.cards.divine.ranks[2] / 60, divineMost('olympe', 2), divineMost('olympe', 3), divineMost('svarga', 2), divineMost('svarga', 3)),
      tr('Chaque peuple a au moins un prodige : la Foudre de Zeus, la Protection de Rê, la Pesée du cœur, le Marteau de Thor, le Vœu de Brahma. Il y a plus de cartes de pouvoir que de places sur l\'autel : à vous de choisir.'),
      fill(tr("La Foudre de Zeus blesse autant chaque créature de sa zone. Un éclair de l'Orage ou de la Tempête en frappe {0} de plein fouet ; s'il en touche davantage, sa force se partage entre elles."), CFG.strikeCrowd),
      fill(tr('Les dieux ne gagnent pas seuls : un pouvoir divin laisse au moins {0} % de sa vie au Sanctuaire ennemi et {1} % à chaque bâtiment. À vos créatures de finir.'), pct(CFG.godsSpare.sanctuary), pct(CFG.godsSpare.building)),
      fill(tr('Au Sanctuaire, l\'or monte chaque pouvoir posé jusqu\'au niveau {0}, réduit la recharge de tous et agrandit la réserve de Faveur.'), CFG.powerUp.maxLvl),
      tr("Certains pouvoirs restent actifs, et boivent la Faveur tant que vous ne les éteignez pas."),
      fill(tr("Un artefact se pose sur une demeure, pour {0} or. Toute la lignée en profite."), CFG.cards.artefactCost),
      fill(tr('Un Bienfait aide une de vos demeures, un Fléau frappe une demeure ennemie, pendant un moment et pour {0} or. Une demeure ne porte qu’un effet à la fois. Après un Fléau, elle est protégée {1} s.'), CFG.cards.influence.cost, CFG.cards.influence.ward),
      tr('Bienfaits et Fléaux viennent des lots du hasard de la Cartomancienne, et montent de niveau quand vous les jouez. Pour l’instant, seuls Olympe et Asgard en ont.'),
      fill(tr("Posées en partie, les cartes de pouvoir et d'artefact montent de niveau, jusqu'au niveau {0}."), PLAYED_CARD.levels.length),
      fill(tr('Chaque niveau de sa carte rend un pouvoir {0} % moins cher en Faveur et plus rapide à revenir. Chaque niveau d\'un artefact permet un exemplaire de plus, pour une autre lignée.'), pct(CFG.cards.powerLevel))]) + go('codex-powers', '', tr('Voir les pouvoirs')) },
    { art: 'card-sable.jpg', title: () => tr('Modes de jeu'), body: () => `<dl>${[
      [tr("L'Arène"), tr("Un duel contre l'IA, à trois niveaux de difficulté. Battre un niveau ouvre le suivant.")],
      [tr('Défi des dieux'), tr('Un dieu armé de son pouvoir affronte votre deck du même peuple. Relevez son défi, et ce pouvoir est à vous.') + ' ' + tr("Après une première défaite, une quête peut s'ouvrir : elle vous aide à prendre votre revanche.")],
      [tr('Multijoueur'), tr('Un duel en ligne avec un ami, grâce à un code. Vous pouvez y mettre vos decks en jeu. À plusieurs, deux ou trois routes : chacun tient la sienne, mais on peut aussi bâtir sur celle d’un allié. Les alliés partagent la vie de leurs Sanctuaires, et l’IA tient les places vides.')],
      [tr('Bac à sable'), fill(tr("Les deux camps à la main et l'or sans limite. Il s'ouvre après {0} victoires au niveau {1}."), MFProgress.HARD_WINS, AI_LEVELS[MFProgress.HARD_LEVEL].nom)],
    ].map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>` },
    { art: 'card-guide.jpg', at: 9, title: () => tr('Commandes'), body: () => list([
      tr('Clic gauche : jouer une carte, sélectionner, viser. Clic droit ou Échap : annuler.'),
      tr('Clic droit sur une carte de la main : la rendre au destin.'),
      tr('Molette : zoom. Souris au bord ou flèches : se déplacer. Molette enfoncée : tourner la vue ; un simple clic la redresse.')])
      + `<dl class="mfx-keys">${KEYBIND_DEFS.map((k) => `<div><dt>${esc(k.label)}</dt><dd><kbd>${esc(keyLabel(Keybinds.get(k.id)))}</kbd></dd></div>`).join('')}</dl>` },
  ];
  function go(act, id, label, mode) { return !mode || (MFProgress.unlocked(mode) && !MFProgress.decksHidden()) ? `<p class="mfx-go">${btn(act, id, label)}</p>` : ''; }   // a way to the screen the chapter speaks of, once it is open
  function guide() {   // the chapters on a table, then the one that is picked, beside its text
    const c = CHAPTERS[chapter], turn = (d, label) => `<button type="button" class="mfm-second" data-act="codex-chapter" data-id="${chapter + d}"${CHAPTERS[chapter + d] ? '' : ' disabled'}>${esc(label)}</button>`;
    if (!c) return frame('bg-codex.jpg', tr('Guide'), '', `<main class="mfx-table-top is-chapters"><nav class="mfx-lay" aria-label="${esc(tr('Chapitres'))}">${CHAPTERS.map((k, i) => CardFace.html({ act: 'codex-chapter', id: i, css: 'is-t4 is-cover of-olympe', art: ART + k.art, name: k.title() })).join('')}</nav></main>`);
    return frame('bg-codex.jpg', tr('Guide'), '', `<main class="mfx-guide"><div class="mfx-face"><article class="mfd-card is-t4 is-cover of-olympe" aria-hidden="true"><div class="mfd-pic">${img(ART + c.art)}</div><b class="is-long">${esc(c.title())}</b></article><nav class="mfx-turn">${turn(-1, tr('Précédent'))}<span>${chapter + 1} / ${CHAPTERS.length}</span>${turn(1, tr('Suivant'))}</nav></div>`
      + `<section class="mfm-panel mfx-page" tabindex="0"><h2>${esc(c.title())}</h2>${c.body()}</section></main>`);
  }

  return {
    hub: hub, guide: guide, archives: archives,
    /* Answers a 'codex-' action. True: the same page has something else to show. */
    act: function (name, id, ui) {
      if (name === 'codex-chapter') { chapter = +id; return true; } if (name === 'codex-doc') { doc = id; return true; }
      if (name === 'codex-story') openBestiaireOverlay(FACTIONS[id].lineages[0].creatureId + '@1', ui.codexPage);   // from the story of a sky, to its creatures
      else if (name === 'codex-powers') { const sky = MFDecks.cur().faction; openBestiaireOverlay(sky.slice(0, 3) + '_' + FACTIONS[sky].powers[0].id, ui.codexPage); }   // a card face down in the gallery gives way to the first one that is not
      else if (name === 'codex-lots') ui.mode = 'lots';
      return false;
    },
    /* Left and right arrows: the next chapter, or document. True when something changed. */
    step: function (d) { if (doc) { const K = kept(), n = K[K.findIndex((k) => k.id === doc) + d]; if (n) doc = n.id; return !!n; } const c = chapter + d; if (chapter < 0 || !CHAPTERS[c]) return false; chapter = c; return true; },
    /* From a chapter or a document to the table it was picked from. False: already there. */
    back: function () { if (doc) { doc = ''; return true; } if (chapter < 0) return false; chapter = -1; return true; },
    reset: () => { chapter = -1; doc = ''; },
  };
})();
