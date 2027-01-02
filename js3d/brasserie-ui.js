/* =====================================================================
 * Myths Fight 3D — brasserie-ui.js
 * The brewery (docs/20 « La bière rouge »): the place where the quest of Sekhmet is learnt, outside of any match. Same shape as the Hall of the Two Truths (js3d/verites-ui.js), whose painted backdrop it shares (assets/ui/menus/temple.css, verites.css, brasserie.css).
 * No 3D here: a painted courtyard at night, and in front of it a great vat between two basins, in painted pieces (assets/ui/brasserie/) ; only the beer in the vat is drawn, as it changes. The three other lessons are played on boards drawn in the dust (js3d/brasserie-boards.js). The teacher is the eldest of the maidservants who crush the barley ; her voice: docs/15.
 * Rules of the lessons: js/lessons-sekhmet.js ; numbers: LESSONS ; what they bring: FEATS.biere (js/data.js).
 * ===================================================================== */
const BrasserieUI = (function () {
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), QUEST = 'brasserie', SKY = 'khemet', ART = 'assets/ui/brasserie/', RAD = Math.PI / 180;
  const ids = () => QUESTS[QUEST].pieces.map((g) => g.id), learnt = (id) => MFQuests.got(QUEST, QUESTS[QUEST].pieces.find((g) => g.id === id)), nextOne = () => ids().find((id) => !learnt(id)) || '', open = (id) => { const l = ids(), i = l.indexOf(id); return i === 0 || i > 0 && learnt(l[i - 1]); };

  /* --- Words --- */
  const NAME = { teinte: () => tr('La teinte'), messagers: () => tr('Les messagers'), plaine: () => tr('La plaine'), derniere: () => tr('La dernière jarre') };
  const INTRO = { teinte: () => tr('Elle ne boit que du sang. On va donc lui en servir, sans en verser. À chaque geste, la jarre se vide de moitié, et vous la remplissez d\'une seule couleur : rouge ou blonde. Trop pâle, elle recrache. Trop sombre, elle se méfie.'),
    messagers: () => tr('Plus d\'ocre : vous avez tout mis dans la jarre. Des messagers en rapportent d\'Éléphantine. Les voilà au gué, en pleine nuit, avec une seule lampe. On ne passe pas sans elle, et jamais à plus de deux. Quelqu\'un doit donc la rapporter à chaque fois.'),
    plaine: () => tr('Rê veut la bière sur les champs, à trois palmes de haut. Partout trois : ni deux, ni quatre. On verse tout dans un seul champ, puis on ouvre des digues. Une digue ouverte met ses deux champs au même niveau, et on la referme aussitôt.'),
    derniere: () => tr('Il reste quelques jarres à porter. Chacun notre tour, on en emporte une ou deux. Celui qui prend la dernière la sert à la lionne, en personne. J\'ai mal aux genoux, mais je compte bien.') };
  const PLAY = { teinte: [
    () => fill(tr('L\'ocre n\'a jamais deux fois la même force : je la goûte, et je vous dis combien. Petite jarre, quatre mesures. Il m\'en faut {0} de rouge, en deux gestes.'), L.want),
    () => fill(tr('Huit mesures. Il m\'en faut {0} de rouge, en trois gestes. Réfléchissez avant de verser : c\'est gratuit, et la bière ne l\'est pas.'), L.want),
    () => (L.jar ? fill(tr('L\'autre en veut {0}. Ratez-la, et on refait les deux.'), L.want) : fill(tr('Seize mesures, et deux jarres à la suite. Celle-ci en veut {0} de rouge, en quatre gestes.'), L.want)),
  ], messagers: [
    () => fill(tr('Touchez un ou deux messagers, puis faites-les traverser. Le chiffre, c\'est l\'huile qu\'il brûle pour passer. À deux, ils vont au pas du plus lent. J\'ai {0} mesures d\'huile, pas une de plus.'), L.best),
    () => fill(tr('Quatre messagers, {0} mesures d\'huile. La première idée qui vous viendra sera la mauvaise. C\'est normal.'), L.best),
    () => fill(tr('Encore quatre, et {0} mesures. Recomptez tout : ce qui a marché tout à l\'heure ne marche pas forcément.'), L.best),
  ], plaine: [
    () => fill(tr('Quatre champs, et {0} palmes de bière à répartir. Touchez le champ où tout verser.'), L.all),
    () => fill(tr('Huit champs, {0} palmes. Regardez bien avant de verser : tous les champs ne se valent pas.'), L.all),
    () => tr('Encore huit, mais avec des murs de pierre. Ceux-là ne s\'ouvrent pas. Où verser, cette fois ?'),
  ], derniere: [
    () => fill(tr('{0} jarres. Une ou deux à la fois, et la dernière est pour elle. Qui commence ?'), L.n),
    () => fill(tr('{0} jarres, toujours une ou deux à la fois. Choisir qui commence, c\'est déjà jouer.'), L.n),
    () => fill(tr('{0} jarres. Cette fois, on peut en prendre jusqu\'à {1}. Ça change tout. Qui commence ?'), L.n, L.R.max),
  ] };
  const WORD = { teinte: {
    poured: () => fill(tr('{0} sur {1}.'), L.red, L.R.n) + ' ' + (L.round === 0 && L.red ? fill(tr('Au prochain geste, la moitié s\'en va : de vos {0} rouges, il en restera {1}. Puis on remplit.'), L.red, L.red / 2) : (L.left > 1 ? fill(tr('Encore {0} gestes.'), L.left) : tr('Encore un geste.'))),
    lost: (w) => (w.got < w.want ? fill(tr('Trop pâle : {0} au lieu de {1}. Elle y tremperait une griffe, puis vous.'), w.got, w.want) : fill(tr('Trop sombre : {0} au lieu de {1}. Du sang de trois jours. Elle le veut frais.'), w.got, w.want)) + ' ' + hint(w.want),
    right: () => (L.round === 0 ? tr('Voilà. On jurerait qu\'il vient de quelqu\'un.') : L.round === 1 ? tr('Juste. Ma meilleure servante y arrive aussi. Elle a trente ans de métier, et elle boude.') : L.jar ? tr('Deux sur deux. Il n\'en reste que six mille neuf cent quatre-vingt-dix-huit. Les filles s\'en chargent.') : tr('Et d\'une. Ne vous asseyez pas.')),
  }, messagers: {
    landed: () => (L.lamp ? tr('Et maintenant, qui rapporte la lampe ?') : tr('La lampe est revenue. Qui passe ?')) + ' ' + (L.oil > 1 ? fill(tr('Il reste {0} mesures d\'huile.'), L.oil) : tr('Il reste une mesure d\'huile.')),
    lost: (w) => (w.out ? tr('La lampe s\'est éteinte au milieu du gué. Ils sont trempés, et l\'ocre aussi.') : tr('Plus d\'huile, et il reste du monde de l\'autre côté.')) + ' ' + fordHint(),
    right: () => [tr('Bien. Trois hommes au sec, et l\'ocre avec eux.'), tr('Les deux lents ensemble : il fallait oser. Juste.'), tr('Voilà. La ruse d\'hier se recompte chaque matin.')][L.round],
  }, plaine: {
    flat: () => (L.left === L.h.length - 1 ? tr('Maintenant, touchez une digue pour l\'ouvrir.') + ' ' : '') + (L.left > 1 ? fill(tr('Encore {0} digues.'), L.left) : tr('Encore une digue.')),
    same: () => tr('Ces deux champs sont déjà au même niveau. Je ne la compte pas.'),
    lost: (w) => fill(tr('{0} champs sur {1} à la bonne hauteur. Dans les autres, elle aura soif, ou elle se noiera.'), w.good, L.h.length) + ' ' + plainHint(),
    right: () => [tr('Trois palmes partout. On en boirait.'), tr('Huit champs, huit fois trois. Vous auriez dû naître canal.'), tr('Les murs n\'y ont rien changé. Rê dira que l\'idée est de lui.')][L.round],
  }, derniere: {
    took: (w) => (w.took > 1 ? fill(tr('J\'en prends {0}.'), w.took) : tr('J\'en prends une.')) + ' ' + (L.n > 1 ? fill(tr('Il en reste {0}. À vous.'), L.n) : tr('Il en reste une. À vous, et ne faites pas cette tête.')),
    lost: () => tr('La dernière est pour vous. Tenez-la bien droite, et souriez.') + ' ' + jarHint(),
    right: () => [tr('La dernière est pour moi. Bon. Ce n\'était qu\'un essai, n\'est-ce pas ?'), tr('Encore pour moi ? Vous comptez dans mon dos.'), tr('Donnez, j\'y vais. Si je ne reviens pas, l\'orge est derrière le four.')][L.round],
  } };
  const fordHint = () => { const n = Math.min(3, L.fails) - 1; if (L.men.length < 4) return tr('Faites revenir la lampe avec le plus rapide.'); return LESSON_RULES.messagers.paired(L.men) ? [tr('Les deux plus lents coûtent cher, chacun. Et s\'ils passaient ensemble ?'), tr('Si un lent rapporte la lampe, c\'est perdu. Il faut qu\'un rapide attende déjà de l\'autre côté.'), tr('Les deux rapides passent, l\'un revient. Les deux lents passent, l\'autre rapide revient. Et les deux rapides repassent.')][n]
    : [tr('Comptez aussi les retours. Qui rapporte la lampe au meilleur prix ?'), tr('Cette fois, un seul est vraiment rapide. Qu\'il fasse tous les retours.'), tr('Le plus rapide accompagne les autres, un par un, et rapporte la lampe à chaque fois.')][n]; };
  const plainHint = () => [tr('Chaque digue coupe en deux. Ouvrez toujours entre un champ plein et un champ vide.'), tr('Ne versez pas dans un coin : le premier champ doit pouvoir partager avec plusieurs voisins.'), tr('Recommencez : je marque d\'abord le champ, puis les digues, une par une.')][Math.min(3, L.fails) - 1];
  const jarHint = () => { const g = L.R.max + 1; return [tr('Laissez-m\'en une seule, et je suis bien obligée de la prendre.'), fill(tr('Un tour plus tôt, laissez-m\'en {0}. Quoi que je prenne, vous pourrez ne m\'en laisser qu\'une.'), g + 1), fill(tr('Laissez-moi toujours {0}, {1}, {2} ou {3} jarres. Si le compte y est au départ, faites-moi commencer.'), 1, g + 1, 2 * g + 1, 3 * g + 1)][Math.min(3, L.fails) - 1]; };
  /* After three defeats in the plain, the eldest marks the field, then the dikes one by one ; nothing once the way is lost. */
  function mark() { if (at !== 'plaine' || !L || L.fails < 3 || L.busy || L.right || L.lost) return null; const R = LESSON_RULES.plaine, deep = LESSONS.plaine.deep; if (L.at < 0) return { field: R.wells(L, LESSONS.plaine)[0] }; const l = R.way(L.h, L.dikes, L.left, deep); return l && l[0] ? { dike: L.dikes.indexOf(l[0]) } : null; }
  /* After each defeat, a little more ; the third time, the very jar that was missed, done backwards. */
  const hint = (want) => {
    if (L.fails < 2) return tr('Ce que vous versez d\'abord est coupé en deux à chaque geste suivant. Ce que vous versez en dernier ne l\'est jamais.');
    if (L.fails < 3) return tr('Commencez par la fin. S\'il faut au moins la moitié de rouge, le dernier geste est rouge. Sinon, il est blond.');
    const b = LESSON_RULES.teinte.back(want, L.R.n); return (b.red ? fill(tr('Pour {0}, le dernier geste était rouge : il en apporte {1}, il en manque {2}.'), want, L.R.n / 2, b.rest) : fill(tr('Pour {0}, le dernier geste était blond : il n\'apporte rien.'), want)) + ' ' + fill(tr('Avant de vider la moitié, il y en avait donc {0}. Et pour {0}, même question.'), b.before);
  };
  const BRINGS = { teinte: () => fill(tr('{0} morts suffisent à rougir une jarre, au lieu de {1}.'), FEATS.biere.learnt[0].dead, FEATS.biere.dead),
    messagers: () => fill(tr('La jarre suivante est prête en {0} secondes, au lieu de {1}.'), FEATS.biere.learnt[1].every, FEATS.biere.every), plaine: () => fill(tr('{0} jarres à la fois sur la route, au lieu de {1}.'), FEATS.biere.learnt[2].max, FEATS.biere.max), derniere: () => fill(tr('Elle s\'endort après {0} jarres, au lieu de {1}.'), FEATS.biere.learnt[3].want, FEATS.biere.want) };
  /* The note of the mythologist (js3d/archives.js). Sources: docs/20. */
  const SHEET = { teinte: () => tr('Le Livre de la Vache céleste raconte la nuit où Rê voulut arrêter la déesse qu\'il avait envoyée contre les hommes. Il fit venir de l\'ocre rouge d\'Éléphantine. Un prêtre d\'Héliopolis la broya, et des servantes écrasèrent l\'orge. Sept mille jarres furent versées avant l\'aube sur les champs. La déesse but, et ne reconnut plus les hommes.'),
    messagers: () => tr('Dans le Livre de la Vache céleste, Rê réclame des messagers rapides, « qui courent comme l\'ombre d\'un corps ». Il les envoie à Éléphantine, à la frontière sud de l\'Égypte, chercher de l\'ocre rouge en quantité. L\'ocre est une terre colorée par le fer. Les peintres égyptiens en tiraient leurs rouges.'),
    plaine: () => tr('Rê se leva alors qu\'il faisait encore nuit, et fit verser la bière. Les champs furent couverts « sur trois palmes de haut ». Une palme mesure la largeur d\'une main, environ 7,5 centimètres : la nappe dépassait donc vingt centimètres. Au matin, la déesse trouva les champs inondés, et s\'en réjouit.'),
    derniere: () => tr('Quand la déesse revint ivre, Rê l\'accueillit par ces mots : « Bienvenue en paix ». Puis il ordonna qu\'on lui prépare des boissons enivrantes aux fêtes de l\'année, et confia cette tâche aux servantes. Le livre explique ainsi la boisson que l\'on préparait pour la fête d\'Hathor.') };
  Archives.keep('khemet', SHEET);
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`, DROP = 'M12 3c4 5.500 6.500 8.500 6.500 12a6.500 6.500 0 0 1-13 0C5.500 11.500 8 8.500 12 3z';
  const ICON = { teinte: line(DROP) + line('M9 15.500a3 3 0 0 0 3 3'), messagers: line('M3 14c4 4 14 4 18 0-1 4-4 6-9 6s-8-2-9-6zM12 11c-2.500-2.500-1-5 0-8 1 3 2.500 5.500 0 8z'), plaine: line('M3.500 5h17v14h-17zM12 5v14M3.500 12h17'), derniere: line('M8 4h8M9 4c0 3-4 4-4 9 0 4 3 7 7 7s7-3 7-7c0-5-4-6-4-9'), again: line('M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3v4.500H15', 2.4), lock: line('M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'), done: line('M4 13l5 5L20 6', 3) };

  /* --- State --- */
  let at = '', phase = '', L = null, pageEl = null, els = null, was = false, shown = '', t = 0, view = null;   // at: the lesson one is in, '' in the court ; phase: intro, play, sheet
  const playing = () => phase === 'play' && !!L && !L.done && !L.right && !L.lost;
  function court() { at = phase = ''; L = null; }
  function go(id) { if (!open(id)) return false; at = id; phase = 'intro'; L = null; return true; }
  function begin() { L = startLesson(at, () => Math.random()); phase = 'play'; }
  /* Alpha: the link « Terminer l'épreuve » (QuickQuests, js/quests.js). */
  function quick() { if (!ALPHA.quickQuests || phase !== 'intro' && phase !== 'play') return; if (!L) begin(); endLesson(L); finish(); }
  function finish() { phase = 'sheet'; const first = MFQuests.learn(QUEST, at); Sound.quest(first ? 'won' : 'open'); }
  const won = () => !!L && L.right && L.round === LESSONS[at].rounds.length - 1 && (at !== 'teinte' || L.jar === L.R.jars - 1);   // nothing left to do but close the lesson

  /* --- The page --- */
  const btn = (act, inner, cls, more) => `<button type="button" data-act="tem" data-id="${act}"${cls ? ` class="${cls}"` : ''}${more || ''}>${inner}</button>`, main = (act, text) => btn(act, esc(text), 'mfm-play');
  const pips = (n, all) => `<div class="mtp-pips" role="img" aria-label="${esc(fill(tr('{0} sur {1}'), n, all))}">${Array.from({ length: all }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}</div>`;
  const spots = () => (at ? '' : ids().map((id, i) => { const ok = learnt(id), can = open(id), why = can ? '' : fill(tr('Après « {0} »'), NAME[ids()[i - 1]]());
    return btn('go:' + id, `<i>${svg(ICON[ok ? 'done' : can ? id : 'lock'])}</i><b>${esc(NAME[id]())}</b>${why ? `<small>${esc(why)}</small>` : ''}`, 'mtp-place' + (ok ? ' is-done' : can ? ' is-next' : ''), ` data-spot="${id}"${can ? '' : ' disabled'}`); }).join(''));
  function trialButton() { const l = trialsOf(SKY), i = l.findIndex((D) => D.id === QUESTS[QUEST].trial); return MFCollection.trialOpen(SKY, i) ? `<button type="button" class="mfm-play" data-act="trial" data-id="${SKY}.${i}">${esc(tr('Défier Sekhmet'))}</button>` : ''; }
  const board = () => (phase === 'play' && L && at !== 'teinte' ? BrasserieBoards[at] : null);
  const says = () => { const w = L.word; if (board()) return w && w.n !== L.since && !L.busy && !(at === 'derniere' && L.turn === 'her' && !L.right) ? WORD[at][w.k](w) : at === 'messagers' ? (L.busy ? tr('Ils passent…') : PLAY[at][L.round]()) : at === 'plaine' ? (L.busy ? tr('La bière se partage…') : PLAY[at][L.round]()) : !L.turn ? PLAY[at][L.round]() : L.turn === 'me' ? (L.busy ? tr('Bien. Je regarde.') : fill(tr('À vous. Il en reste {0}.'), L.n)) : tr('À moi. Voyons…'); return w && w.n !== L.since && !L.busy ? WORD[at][w.k](w) : L.log.length ? (stage() ? L.log[L.log.length - 1] ? tr('Et on remplit de rouge.') : tr('Et on remplit de blonde.') : tr('La moitié s\'en va…')) : PLAY[at][L.round](); };   // since: the last word about the jar before
  /* Two rulers, one above the other: what is asked, what the jar holds. The red cells are hatched, so that nobody needs the colour. */
  const gauge = (name, n, jar) => `<dt>${esc(name)}</dt><dd class="mbr-cells" aria-hidden="true"${jar ? ' data-jar="1"' : ''}>${Array.from({ length: L.R.n }, (_, i) => `<i class="${jar ? cell(i) : i < n ? 'is-red' : ''}"></i>`).join('')}</dd><dd class="mbr-num">${esc(fill(tr('{0} sur {1}'), n, L.R.n))}</dd>`;
  /* The ruler of the jar follows the beer: half of it empties, cell after cell, as much of the red as of the pale ; then that half fills with the one colour poured. */
  function cell(i) {
    const n = L.R.n, m = moment(), was = L.from, red = i < (L.busy ? was : L.red), mine = red ? 'is-red' : ''; if (!L.busy) return mine;
    const kept = was / 2, goes = red ? i - kept : i - was - (n - was) / 2, rank = red ? goes : kept + goes; if (goes < 0) return mine;   // goes: this cell is of the half that leaves ; rank: its turn
    return rank >= Math.round(n / 2 * ease(T.out[0], T.out[1], m)) ? mine : rank < Math.round(n / 2 * ease(T.into[0], T.into[1], m)) ? (L.log[L.log.length - 1] ? 'is-red' : '') : 'is-void';
  }
  function cells() { const d = pageEl.querySelector('[data-jar]'); if (d) [...d.children].forEach((e, i) => { const c = cell(i); if (e.className !== c) e.className = c; }); }
  const pours = () => `<ol class="mbr-pours">${Array.from({ length: L.R.pours }, (_, i) => { const c = L.log[i], s = c === undefined ? tr('Geste à faire') : c ? tr('Rouge') : tr('Blonde'); return `<li class="${c === undefined ? '' : c ? 'is-red' : 'is-pale'}" role="img" aria-label="${esc(s)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DROP}" fill="${c === undefined ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="2"/></svg></li>`; }).join('')}</ol>`;
  /* The dials of the three boards, and the buttons of their gestures. */
  const again = (text, off) => `<div class="mva-level"><i></i><span>${pips(L.round + (L.right ? 1 : 0), LESSONS[at].rounds.length)}${L.lost || L.right ? '' : btn('again', svg(ICON.again), 'mva-again', ` title="${esc(text)}" aria-label="${esc(text)}"${off ? ' disabled' : ''}`)}</span></div>`;
  const DIALS = {
    messagers: () => { const cost = L.pick.length ? Math.max(...L.pick.map((i) => L.men[i])) : 0, off = !cost || L.busy; return `<dl class="mbr-gauges"><dt>${esc(tr('Huile'))}</dt><dd class="mbr-cells" aria-hidden="true">${Array.from({ length: L.best }, (_, i) => `<i class="${i >= L.oil ? 'is-void' : i >= L.oil - cost ? 'is-next' : 'is-oil'}"></i>`).join('')}</dd><dd class="mbr-num">${esc(fill(tr('{0} sur {1}'), L.oil, L.best))}</dd></dl>` + again(tr('Recommencer la traversée'), L.busy || !L.trips)
      + (L.right || L.lost ? '' : btn('cross', esc(cost ? fill(tr('Traverser : {0} d\'huile'), cost) : tr('Traverser')), 'mfm-play', off ? ' disabled' : '')); },
    plaine: () => `<dl class="mbr-gauges"><dt>${esc(tr('Digues à ouvrir'))}</dt><dd class="mbr-left" aria-hidden="true">${Array.from({ length: L.h.length - 1 }, (_, i) => `<i${i < L.left ? ' class="is-on"' : ''}></i>`).join('')}</dd><dd class="mbr-num">${L.left}</dd></dl>` + again(tr('Vider les champs et recommencer'), L.busy || L.at < 0),
    derniere: () => `<dl class="mbr-gauges"><dt>${esc(tr('Jarres restantes'))}</dt><dd></dd><dd class="mbr-num">${L.n}</dd></dl>` + again(tr('Remettre les jarres et recommencer'), L.busy || L.turn !== 'me')
      + (L.right || L.lost ? '' : L.turn ? `<div class="mbr-takes">${Array.from({ length: L.R.max }, (_, i) => btn('take:' + (i + 1), String(i + 1), 'mfm-play', ` aria-label="${esc(fill(tr('Prendre {0}'), i + 1))}"${L.turn === 'me' && !L.busy && i < L.n ? '' : ' disabled'}`)).join('')}</div>` : `<div class="mbr-takes">${btn('first:me', esc(tr('Je commence')), 'mfm-play')}${btn('first:her', esc(tr('Commencez')), 'mfm-play')}</div>`),
  };
  function panel() {
    const n = MFQuests.count(QUEST), all = ids().length, head = (s) => `<header><img src="${ART}portrait.webp" alt="" draggable="false"><div><small>${esc(tr('La doyenne des servantes'))}</small><h2>${esc(s)}</h2></div></header>`, say = (s) => `<p aria-live="polite">${esc(s)}</p>`;
    if (!at) return head(n ? fill(n > 1 ? tr('{0} leçons sur {1}') : tr('{0} leçon sur {1}'), n, all) : tr('Bienvenue')) + say(n && n < all ? tr('L\'aube approche, et il reste à faire. Touchez la leçon suivante.') : n < all ? tr('Vous tombez bien. Rê veut sept mille jarres avant l\'aube, et il l\'a dit ce soir. J\'ai des bras pour écraser l\'orge. Il me manque une tête. Touchez la jarre.') : tr('Vous savez tout ce que je sais, sauf vous plaindre. Allez voir Sekhmet, et posez vos jarres là où l\'on se bat. Ne restez pas à côté.')) + (n === all ? trialButton() : '');
    if (phase === 'intro') return head(NAME[at]()) + say(INTRO[at]()) + main('begin', tr('Commencer'));
    if (phase === 'sheet') return head(tr('Leçon apprise')) + `<div class="mtp-sheet"><h3>${esc(tr('Face à Sekhmet'))}</h3><p>${esc(BRINGS[at]())}</p>${Archives.sheet('khemet', at, SHEET[at]())}</div>` + main('court', tr('Retour à la brasserie'));
    const K = LESSONS[at], last = L.round >= K.rounds.length - 1, more = L.jar + 1 < L.R.jars;
    if (board()) return head(NAME[at]()) + say(says()) + DIALS[at]() + (L.right ? main('next', last ? tr('Terminer') : tr('Continuer')) : L.lost ? main('again', tr('Recommencer')) : '');
    return head(NAME[at]()) + say(says()) + `<dl class="mbr-gauges">${gauge(tr('Demandé'), L.want)}${gauge(tr('Dans la jarre'), L.busy ? L.from : L.red, true)}</dl>`
      + `<div class="mva-level">${pours()}<span>${pips(L.round + (L.right && !more ? 1 : 0), K.rounds.length)}${L.lost || L.right ? '' : btn('again', svg(ICON.again), 'mva-again', ` title="${esc(tr('Vider la jarre et recommencer'))}" aria-label="${esc(tr('Vider la jarre et recommencer'))}"${L.log.length && !L.busy ? '' : ' disabled'}`)}</span></div>`
      + (L.right ? main('next', more ? tr('L\'autre jarre') : last ? tr('Terminer') : tr('Jarre suivante')) : L.lost ? main('again', tr('Recommencer')) : '');
  }
  const sig = () => [at, phase, MFI18N.getLang(), MFQuests.count(QUEST), L ? [L.word && L.word.n, L.since, L.round, L.jar, L.want, (L.log || []).length, L.busy > 0, stage(), L.right, L.lost, L.oil, L.pick, L.turn, L.n, L.left, L.fails].join() : ''].join('|');
  function render() {
    if (!pageEl) return; shown = sig(); const f = document.activeElement, id = f && pageEl.contains(f) ? f.dataset.id || '' : '', where = at + phase, hold = pageEl.querySelector('.mtp-spots'), s = spots();
    pageEl.querySelector('.mtp-panel').innerHTML = panel() + QuickQuests.lesson(phase, L, won()); if (hold.dataset.s !== s) { hold.innerHTML = s; hold.dataset.s = s; } pageEl.dataset.at = at || 'cour'; pageEl.dataset.phase = phase;
    for (const k of ['red', 'pale']) els.basins[k].b.setAttribute('aria-disabled', String(!playing() || L.busy > 0 || !!board())); const B = board(), key = B ? at + B.key(L) + MFI18N.getLang() : ''; pageEl.dataset.board = B ? 1 : 0; if (els.board.dataset.key !== key) { els.board.innerHTML = B ? B.build(L) : ''; els.board.dataset.key = key; }
    if (id) { const b = [...pageEl.querySelectorAll('[data-act]')].find((e) => e.dataset.id === id && !e.disabled) || pageEl.querySelector('.mtp-panel .mfm-play') || (where !== render.last && pageEl.querySelector('.mtp-place')); if (b && b !== f) b.focus({ preventScroll: true }); }
    render.last = where; view = null;
  }

  /* --- The vat and its basins, in units of their own box: side by side, or, on a narrow screen, the basins under the vat --- */
  const WIDE = { box: [1206, 422], vat: [379, 0], red: [0, 148], pale: [834, 142] }, TALL = { box: [770, 590], vat: [160, 0], red: [0, 322], pale: [398, 314] };
  const SIZE = { vat: [450, 378], red: [374, 222], pale: [372, 236] }, LIP = { red: [368, 88, 36], pale: [6, 88, -36] };   // lip: where a basin pours from, and how far it leans, in degrees
  const MOUTH = { x: 226.5, y: 83, rx: 167, ry: 58 }, BEER = { x: 226, y: 92, rx: 160, ry: 50 }, BUNG = [226, 322], HEAD = 230, FINE = 1.5;   // of the vat ; head: room above it for what falls in
  const LAMPS = [[204, 158, 0.9], [338, 214, 0.8], [411, 278, 0.6], [924, 278, 0.6], [996, 321, 0.7], [1007, 214, 0.7], [1134, 165, 0.9], [1248, 159, 0.9], [1238, 387, 1], [1080, 423, 1], [1233, 467, 1.1]], STEAM = [[185, 392, 1.5], [215, 388, 1.2], [285, 360, 1.3]];
  const img = (name, s) => `<img src="${ART}${name}.webp" alt="" draggable="false" style="width:${s[0]}px;height:${s[1]}px">`, lag = (i, k, all) => (i * k % all).toFixed(2);
  function scene() {
    const basin = (k, pic, text) => `<button type="button" class="mbr-basin" data-act="tem" data-id="pour:${k}" data-basin="${k}"><span>${img(pic, SIZE[k])}</span><b>${esc(text)}</b></button>`;
    return `<div class="mva-hall"><img src="${ART}cour.webp" alt="" draggable="false"><i class="mbr-hearth" style="left:250px;top:520px;width:420px;height:300px;margin:-150px 0 0 -210px;--k:1;--d:.2s"></i>${LAMPS.map(([x, y, k], i) => `<i style="left:${x}px;top:${y}px;--k:${k};--d:${lag(i, 0.37, 1.7)}s"></i>`).join('')}${STEAM.map(([x, y, k], i) => `<u style="left:${x}px;top:${y}px;--k:${k};--d:${lag(i, 1.9, 6)}s"></u>`).join('')}</div>`
      + `<div class="mbr-stage"><i class="mbr-shade" data-shade="vat" style="width:470px;height:90px"></i><i class="mbr-shade" data-shade="red" style="width:340px;height:60px"></i><i class="mbr-shade" data-shade="pale" style="width:340px;height:60px"></i><div class="mbr-vat">${img('jarre', SIZE.vat)}<b class="mbr-tag" aria-hidden="true">${esc(tr('La moitié s\'en va…'))}</b></div><canvas width="${SIZE.vat[0] * FINE}" height="${(SIZE.vat[1] + HEAD + 50) * FINE}" style="width:${SIZE.vat[0]}px;height:${SIZE.vat[1] + HEAD + 50}px"></canvas>${basin('red', 'rouge', tr('Rouge'))}${basin('pale', 'blonde', tr('Blonde'))}</div><div class="mbr-board"></div>`;
  }
  const page = () => `<div class="mtp is-brasserie is-ready" data-at="cour">${scene()}<div class="mtp-spots"></div><header class="mfm-head">${MFMenu.nav()}<h1>${esc(tr('La bière rouge'))}</h1></header><section class="mtp-panel"></section></div>`;
  function painted(stage) {
    pageEl = stage.querySelector('.mtp'); const q = (s) => pageEl.querySelector(s), basin = (k) => { const b = q(`[data-basin="${k}"]`); return { b: b, s: b.querySelector('span') }; };
    els = { hall: q('.mva-hall'), board: q('.mbr-board'), stage: q('.mbr-stage'), vat: q('.mbr-vat'), tag: q('.mbr-tag'), beer: q('canvas'), basins: { red: basin('red'), pale: basin('pale') }, shades: { vat: q('[data-shade="vat"]'), red: q('[data-shade="red"]'), pale: q('[data-shade="pale"]') } }; view = null; render();
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)'), calm = () => still.matches;
  function room() {   // the vat fills what the panel leaves ; the courtyard keeps its middle behind it
    if (view && view.W === window.innerWidth && view.H === window.innerHeight) return view; const W = window.innerWidth, H = window.innerHeight, p = pageEl.querySelector('.mtp-panel').getBoundingClientRect(), up = W / H <= 0.8, G = up ? TALL : WIDE, top = up ? 58 : 10;
    const w = up ? W : p.left, h = (up ? p.top : H) - top, k = Math.min(w / (G.box[0] + 30), h * (up ? 0.8 : 0.62) / G.box[1]), x = w / 2 - G.box[0] / 2 * k, y = top + h * (up ? 0.99 : 0.95) - G.box[1] * k, far = Math.max(w / 2, W - w / 2) * 2 + 40, z = Math.max(far / 1360, ((up ? p.top + 40 : H) + 24) / 768);
    const put = (e, x1, y1) => { e.style.transform = `translate(${x1}px, ${y1}px)`; }; els.stage.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`; put(els.vat, G.vat[0], G.vat[1]); put(els.beer, G.vat[0], G.vat[1] - HEAD); put(els.shades.vat, G.vat[0] - 10, G.vat[1] + 312);
    for (const b of ['red', 'pale']) { put(els.basins[b].b, G[b][0], G[b][1]); put(els.shades[b], G[b][0] + 17, G[b][1] + SIZE[b][1] - 42); }
    view = { W: W, H: H, G: G, hx: w / 2 - 680 * z, hy: (up ? p.top + 28 : H + 12) - 768 * z, z: z };
    const SPOTS = { teinte: [G.vat[0] + MOUTH.x, G.vat[1] + 190], messagers: [G.red[0] + 190, G.red[1] + 105], derniere: [G.pale[0] + 175, G.pale[1] + 115], plaine: [G.vat[0] + MOUTH.x, G.vat[1] - (up ? 120 : 95)] };   // the ochre, the vat, the beer, and the plain behind
    pageEl.querySelectorAll('[data-spot]').forEach((b) => { const s = SPOTS[b.dataset.spot]; b.style.transform = `translate(-50%, -50%) translate(${(x + s[0] * k).toFixed(1)}px, ${(y + s[1] * k).toFixed(1)}px)`; });
    const [bw, bh] = BrasserieBoards.BOX, c = Math.min(w / (bw + (up ? 24 : 110)), h * (up ? 0.94 : 0.8) / bh); els.board.style.transform = `translate(${(w / 2 - bw / 2 * c).toFixed(1)}px, ${(top + h * (up ? 0.5 : 0.54) - bh / 2 * c).toFixed(1)}px) scale(${c.toFixed(4)})`; return view;
  }

  /* --- One gesture, from 0 to 1: the vat empties, the basin comes over it, pours, and goes back --- */
  const T = { out: [0.03, 0.34], into: [0.56, 0.85] };   // when the half leaves, when the other comes ; in between, the vat stays half empty for a moment
  const ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const LAST = { teinte: 'pour', messagers: 'walk', plaine: 'flow', derniere: 'carry' }, moment = () => (L && L.busy ? 1 - L.busy / LESSONS[at][LAST[at]] : 1);   // LAST: how long a gesture takes
  const stage = () => (L && L.busy && moment() > 0.5 ? 1 : 0);   // 0: it empties, 1: it fills
  const PALE = [205, 158, 62], BLOOD = [136, 16, 20], DARK = [52, 6, 14], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = (c, a) => `rgba(${c.map((v) => Math.round(v)).join()}, ${a === undefined ? 1 : a})`;
  /* The colour tells the truth: it is that of blood when the measure is the one asked, paler below, darker above. */
  const shade = (red) => { const r = red / L.want; return r <= 1 ? mix(PALE, BLOOD, Math.pow(r, 0.8)) : mix(BLOOD, DARK, Math.min(1, (r - 1) * 1.1)); };
  const FOAM = Array.from({ length: 46 }, (_, i) => [i / 46 * Math.PI * 2 + Math.sin(i * 7.3) * 0.05, 0.955 + Math.sin(i * 3.1) * 0.02, 1.6 + Math.abs(Math.sin(i * 5.7)) * 2.6]);
  function beer() {
    const g = els.beer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, els.beer.width, els.beer.height); if (phase !== 'play' || !L || L.done) return;   // before the lesson, the vat as it was painted
    g.setTransform(FINE, 0, 0, FINE, 0, HEAD * FINE); const m = moment(), busy = L.busy > 0, red = L.log[L.log.length - 1], empty = busy ? ease(T.out[0], T.out[1], m) : 1, full = busy ? ease(T.into[0], T.into[1], m) : 1, level = 1 - 0.5 * empty + 0.5 * full;
    const old = shade(busy ? L.from : L.red), now = shade(L.red), base = mix(old, now, ease(0.55, 1, m)), low = (1 - level) * 112, rx = BEER.rx - low * 0.2, ry = BEER.ry - low * 0.07, cy = BEER.y + low;
    g.save(); g.beginPath(); g.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx, MOUTH.ry, 0, 0, 7); g.clip();
    if (low > 0.5) { const w = g.createLinearGradient(0, 40, 0, 150); w.addColorStop(0, '#8A5A36'); w.addColorStop(0.45, '#5E3920'); w.addColorStop(1, '#2C180D'); g.fillStyle = w; g.beginPath(); g.ellipse(BEER.x, BEER.y, BEER.rx + 1, BEER.ry + 1, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(BEER.x, BEER.y, BEER.rx + 1, BEER.ry + 1, 0, 0, 7); g.clip(); }
    g.translate(BEER.x, cy); g.scale(1, ry / rx); g.beginPath(); g.arc(0, 0, rx, 0, 7); g.clip();
    const c = g.createRadialGradient(-rx * 0.2, -rx * 0.3, rx * 0.1, 0, 0, rx); c.addColorStop(0, rgb(mix(base, [255, 230, 190], 0.1))); c.addColorStop(0.7, rgb(base)); c.addColorStop(1, rgb(mix(base, [20, 6, 4], 0.38))); g.fillStyle = c; g.fillRect(-rx, -rx, rx * 2, rx * 2);
    const spin = calm() ? 0 : t, stir = busy ? ease(0.52, 0.62, m) * (1 - ease(0.84, 1, m)) : 0, arm = (from, turn, wide, style) => { g.strokeStyle = style; g.lineCap = 'round'; for (let i = 1; i <= 26; i++) { const a = (j) => [Math.cos(from + j * 0.17 + turn) * rx * j / 26, Math.sin(from + j * 0.17 + turn) * rx * j / 26]; g.lineWidth = wide * (0.25 + i / 26); g.beginPath(); g.moveTo(...a(i - 1)); g.lineTo(...a(i)); g.stroke(); } };
    if (stir > 0) { const q = rgb(red ? [150, 18, 22] : PALE, 0.62 * stir); for (let i = 0; i < 3; i++) arm(i * 2.09, spin * 2.2, 26, q); }
    for (let i = 0; i < 5; i++) arm(i * 1.257 + 0.5, spin * (0.1 + stir * 2), 2.4, rgb(mix(base, [255, 225, 190], 0.45), 0.2));
    g.fillStyle = rgb(mix(base, [255, 240, 215], 0.72), 0.62); for (const [a, r, s] of FOAM) { g.beginPath(); g.arc(Math.cos(a + spin * 0.02) * rx * r, Math.sin(a + spin * 0.02) * rx * r, s, 0, 7); g.fill(); }
    const s = g.createRadialGradient(-rx * 0.42, -rx * 0.5, 0, -rx * 0.42, -rx * 0.5, rx * 0.5); s.addColorStop(0, 'rgba(255, 226, 170, .26)'); s.addColorStop(1, 'rgba(255, 226, 170, 0)'); g.fillStyle = s; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    /* The bung, at the foot of the vat: half of the beer leaves by there. */
    const flow = busy ? ease(0.02, 0.07, m) * (1 - ease(0.3, 0.36, m)) : 0; g.fillStyle = '#3B2112'; g.beginPath(); g.ellipse(BUNG[0], BUNG[1], 10, 9, 0, 0, 7); g.fill(); if (!flow) { g.fillStyle = '#6E4424'; g.beginPath(); g.ellipse(BUNG[0], BUNG[1] - 1.5, 7.5, 6.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(214, 160, 104, .45)'; g.beginPath(); g.ellipse(BUNG[0] - 2, BUNG[1] - 4, 3.5, 2, 0, 0, 7); g.fill(); }
    const wet = busy ? ease(0.05, 0.3, m) * (1 - ease(0.5, 0.95, m)) : 0; if (wet) { g.fillStyle = rgb(mix(old, [30, 14, 8], 0.45), 0.7 * wet); g.beginPath(); g.ellipse(BUNG[0], 392, 40 + 95 * wet, 7 + 11 * wet, 0, 0, 7); g.fill(); }
    const stream = (x0, y0, x1, y1, wide, col) => { const sway = Math.sin(t * 31) * 0.8; for (const [w, k, a] of [[wide, 0, 0.95], [wide * 0.22, 0.28, 0.45]]) { g.strokeStyle = rgb(mix(col, [255, 235, 205], k), a); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1 + sway, y0 + (y1 - y0) * 0.15, x1, y1); g.stroke(); } };
    if (flow) stream(BUNG[0], BUNG[1] + 1, BUNG[0] + 3, 390, 17 * flow, old);
    const fall = busy ? ease(0.5, 0.56, m) * (1 - ease(0.8, 0.86, m)) : 0; if (fall) { const d = red ? -1 : 1; stream(226 + d * 62, -64, 226 + d * 26, Math.min(cy, 120), 20 * fall, red ? [150, 18, 22] : PALE); }
  }
  /* Where a basin is during a gesture: its lip comes above the mouth of the vat. */
  function basins(G) {
    const m = moment(), last = L && L.busy ? (L.log[L.log.length - 1] ? 'red' : 'pale') : '';
    for (const k of ['red', 'pale']) {
      const e = els.basins[k].s, up = k === last ? ease(0.24, 0.5, m) * (1 - ease(0.84, 1, m)) : 0; if (!up) { e.style.transform = ''; els.basins[k].b.style.zIndex = ''; els.shades[k].style.opacity = ''; continue; }
      const [lx, ly, turn] = LIP[k], lean = k === last ? ease(0.4, 0.54, m) * (1 - ease(0.82, 0.92, m)) : 0, a = turn * lean * RAD, c = [SIZE[k][0] / 2, SIZE[k][1] / 2], v = [lx - c[0], ly - c[1]], lip = [c[0] + v[0] * Math.cos(a) - v[1] * Math.sin(a), c[1] + v[0] * Math.sin(a) + v[1] * Math.cos(a)], d = k === 'red' ? -1 : 1, to = [G.vat[0] + 226 + d * 60 - G[k][0], G.vat[1] - 66 - G[k][1]];
      e.style.transform = `translate(${((to[0] - lip[0]) * up).toFixed(1)}px, ${((to[1] - lip[1]) * up).toFixed(1)}px) rotate(${(turn * lean).toFixed(2)}deg)`; els.basins[k].b.style.zIndex = 5; els.shades[k].style.opacity = (1 - up * 0.75).toFixed(2);
    }
  }
  let look = [0, 0], eye = [0, 0];
  window.addEventListener('pointermove', (e) => { if (typeof MFUI !== 'undefined' && MFUI.mode === 'brasserie' && e.pointerType === 'mouse') look = [e.clientX / window.innerWidth * 2 - 1, e.clientY / window.innerHeight * 2 - 1]; });
  function place(dt) { const R = room(); if (!calm()) eye = eye.map((v, i) => v + (look[i] - v) * Math.min(1, dt * 3)); els.hall.style.transform = `translate(${(R.hx - eye[0] * 14).toFixed(1)}px, ${(R.hy - eye[1] * 6).toFixed(1)}px) scale(${R.z.toFixed(4)})`; const B = board(); if (B) { B.draw(els.board, L, moment(), t, calm(), LESSONS[at].deep, mark()); return; } basins(R.G); beer(); cells(); els.tag.classList.toggle('is-on', !!(L && L.busy) && !stage()); }

  function act(cmd) {
    const [name, id] = cmd.split(':');
    if (name === 'go') { if (go(id)) Sound.select(); } else if (name === 'begin') { begin(); Sound.select(); } else if (name === 'court') { court(); Sound.select(); } else if (name === 'quick') quick();
    else if (phase === 'play' && L) { if (name === 'jar') return act('take:' + (L.n - id)); const r = actLesson(L, name, id); if (r === 'pick' || r === 'first' || r === 'take') Sound.select(); else if (r === 'same') Sound.error(); else if (r === 'pour' || r === 'cross' || r === 'field' || r === 'dike') { L.since = L.word ? L.word.n : 0; Sound.quest('water'); } else if (r === 'next' || r === 'again') { if (L.done) finish(); else { L.since = L.word ? L.word.n : 0; Sound.select(); } } }
    render();
  }
  function back() { Sound.select(); if (at) { court(); render(); } else MFUI.mode = 'journal'; }
  function draw(on, dt) {
    if (!on) { if (was) { was = false; pageEl = els = null; court(); } return; }
    if (!was) { was = true; court(); if (pageEl) render(); } if (!pageEl) return; dt = Math.min(dt || 0, 0.1); t += dt;
    if (L && phase === 'play') { const busy = L.busy; stepLesson(L, dt); if (busy && !L.busy) { if (L.right) Sound.quest('give'); else if (L.lost) Sound.error(); } if (at === 'derniere' && L.hand && L.hand.who === 'her' && L.busy && !busy) Sound.select(); } if (sig() !== shown) render(); place(dt);
  }
  return { page: page, painted: painted, act: act, back: back, draw: draw, NAME: NAME, BRINGS: BRINGS, state: () => ({ at: at, phase: phase, L: L, won: won() }) };
})();
