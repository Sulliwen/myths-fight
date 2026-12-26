/* =====================================================================
 * Myths Fight 3D — deck-lesson.js
 * Lesson on decks (docs/06 « Leçon des decks »): Athena explains them on the real screens (js3d/decks-ui.js). It starts by itself the first
 * time the player enters the decks, and again from a button of that screen.
 * The cards are for practice: js/decks.js puts those of the player aside, and saves nothing until the end.
 *
 * A step: { title, text, … } — see STEPS. With goals it ends when they are all met ; without, on « Continuer ».
 *   mode   screen shown ('decks' by default)      show   [tab, card chosen in the collection] when the step begins
 *   spot   selector of the element lit up         allow  (action, id) → true for the clicks the lesson accepts (data-act of the menu)
 *   wide   large sheet in the middle
 * main3d.js calls: init, start (from js/menu-ui.js), sync (after the menu), refuses (from js/menu-ui.js), key.
 * Look: assets/ui/menus/tutorial.css.
 * ===================================================================== */
const DeckLesson = (function () {
  const LINE = 'oly_hoplite', OTHER = 'oly_chasseur', HOUND = 'oly_limier', GAP = LINE + '.5', SPARE = LINE + '.4', FOE = 'khemet';   // practice deck: rank 5 is missing, and its places went to rank 4
  const CHECK_T = 0.9, LEAVE_MS = 500;   // LEAVE_MS: real time, a click meant for the step before must not leave the lesson
  const fill = (s, ...v) => MFMenu.fill(s, ...v), card = (key) => MFDecks.copies(MFDecks.cur(), key);
  let on = false, at = -1, S = null;

  const mine = () => MFCollection.skiesOpen() > 0;   // a deck of their own already, behind the cards of the lesson
  function practice() {
    MFDecks.practice((n) => { n[SPARE] += n[GAP]; delete n[GAP]; });
    MFCollection.practice(MFDecks.cur().n);
  }
  const STEPS = [
    { wide: true, title: () => tr('Bienvenue parmi vos cartes'), next: () => tr('Commencer'),
      text: () => [tr("Pendant l'introduction, j'avais choisi vos cartes. Les prochaines viendront de votre deck, et c'est vous qui le composez."), tr('Voyons ensemble comment faire.')] },
    { title: () => tr('Quarante cartes'), spot: () => '.mfd-piles',
      text: () => [fill(tr('Un deck compte 40 cartes, en deux pioches de {0}.'), DECK_RULES.pile), tr("La Terre bâtit votre camp : ce sont les rangs I et II. Le Ciel l'élève : ce sont les rangs III à VII et les artefacts."), fill(tr('En partie, une carte gratuite arrive toutes les {0} secondes. Vous choisissez dans quelle pioche la tirer.'), CFG.cards.drawEvery)] },
    { title: () => tr('Une carte par rang'), show: [OTHER], spot: () => '.mfd-group.is-terre',
      text: () => [tr("La carte de rang I construit un bâtiment. Ici, le Bois sacré, d'où sortent les Chasseresses."), tr("La carte de rang II se pose dessus et l'élève au rang II, et ainsi de suite jusqu'au rang VII."), tr("Il faut toujours la carte exacte. Et la jouer coûte de l'or.")] },
    { title: () => tr('Un rang manque'), spot: () => `.mfd-table [data-id="${LINE}"]`, allow: (name, id) => name === 'deck-tab' && id === LINE,
      text: () => [tr('Ce tableau résume le deck : une ligne par lignée, une case par rang.'), tr('Le « ! » montre un trou dans la Phalange. Sans carte de rang V, celle de rang VI ne servira jamais.'), Tutorial.touch() ? tr('Touchez la ligne de la Phalange.') : tr('Cliquez sur la ligne de la Phalange.')],
      goals: () => [[tr('Ouvrir la Phalange'), () => MFDeckUI.tab() === LINE]] },
    { title: () => tr('Combler le trou'), show: [LINE], spot: () => `.mfd-step [data-id="${S.done[0] ? GAP + '/1' : SPARE + '/-1'}"]`,
      enter: () => { S.had = card(SPARE); }, allow: (name, id) => name === 'deck-step' && ((id === SPARE + '/-1' && card(SPARE) === S.had) || (id === GAP + '/1' && !card(GAP))),
      text: () => [tr('Vos pioches sont pleines : pour ajouter une carte, retirez-en une autre.'), tr('Les boutons − et + sont sous chaque carte.')],
      goals: () => [[tr('Retirer une carte de rang IV'), () => card(SPARE) < S.had], [tr('Ajouter une carte de rang V'), () => card(GAP) > 0]] },
    { title: () => tr('Un deck prêt à jouer'), show: [LINE], spot: () => '.mfd-piles, .mfd-advice',
      text: () => [tr('Vingt cartes de Terre, vingt de Ciel, aucun trou : la Phalange peut monter jusqu\'au rang VI.'), fill(tr('Vous pouvez garder {0} decks et choisir celui que vous jouez.'), DECK_RULES.maxDecks), Tutorial.touch() ? tr('Touchez deux fois le nom d\'un deck pour le changer.') : tr('Double-cliquez sur le nom d\'un deck pour le changer.')] },
    { title: () => tr('Des points à placer'), show: [LINE], spot: () => '.mfd-points',
      enter: () => { S.had = MFDecks.unplaced(MFDecks.cur()); }, allow: (name, id) => name === 'deck-spot' || (name === 'deck-point' && /\/1$/.test(id)),
      text: () => [fill(tr('Un deck a autant de points que le niveau de votre profil. Le vôtre : {0}.'), MFDecks.budget()), tr("Distribuez vos points sur vos cartes pour augmenter leur puissance. Le niveau d'une carte est le nombre maximal de points qu'elle peut recevoir.")],
      goals: () => [[tr("Placer un point avec l'un des boutons +"), () => MFDecks.unplaced(MFDecks.cur()) < S.had]] },
    { title: () => tr('Votre collection'), mode: 'collection', show: [LINE, LINE + '.1'], spot: () => '.mfd-detail',
      text: () => [tr("Chaque carte obtenue est un exemplaire. Un deck n'utilise que ceux que vous possédez."), fill(tr('{0} cartes identiques, hors de vos decks, donnent au choix une carte du rang suivant, ou la même, un niveau plus haut : elle recevra un point de plus.'), LOTS.fuse)] },
    { title: () => tr('La carte de lignée'), mode: 'lignee', spot: () => '.mfl-scene', enter: () => LineageUI.show(HOUND),
      text: () => [tr("Chaque lignée a la sienne, qui porte son arbre de compétences. Elle monte de niveau quand vous jouez la lignée."), tr("En partie, à chaque nouveau rang, vous choisissez une compétence : une par niveau de la carte, au plus."), tr('Ici, vous préparez votre voie à l\'avance. Vos decks y mènent aussi, par « Arbre de compétences ».')] },
    { title: () => tr('Trois façons d\'obtenir des cartes'), mode: 'ways', spot: () => '.mfd-ways main',
      text: () => [tr("Battre l'IA, battre un joueur, ou aller chez la Cartomancienne."), tr('Entre joueurs, si les deux mettent leur deck en jeu, le gagnant pioche dans celui du perdant.')] },
    { title: () => tr("Battre l'IA"), mode: 'loot', spot: () => '.mfd-loot-spread',
      enter: () => { if (!MFCollection.loot()) { MFCollection.addLoot(FOE, CARD_DECKS[FOE], LOTS.loot[2]); MFCollection.lootDraw(4); } },   // the real screen, with one card already turned over
      text: () => [tr("Une victoire étale devant vous la pioche de Terre de l'adversaire, face cachée."), fill(tr("Vous y prenez des cartes de rang I ou II : une seule, ou jusqu'à {0} si la victoire est large."), LOTS.loot[2]), tr('Vos parties rapportent aussi des Braises.')] },
    { title: () => tr('Chez la Cartomancienne'), mode: 'lots', spot: () => (window.innerWidth / window.innerHeight < 0.8 ? '.mfd-asks' : '.mfd-trade'),   // upright, the sheet covers her table rather than the lots
      text: () => [fill(tr("Elle est muette : elle répond avec ses cartes. Contre vos Braises, elle donne des lots de {0} cartes, du rang I au rang VI."), LOTS.cards), tr("Le lot du hasard puise dans tous vos ciels et donne plus de hauts rangs. Le lot par lignée n'en donne qu'une, et plus de cartes Mortelles."), tr('Les cartes se retournent aussitôt. Recueillez-les : elles rejoignent votre collection.')] },
    { title: () => tr('Les pouvoirs divins'), show: ['autres'], spot: () => '.mfd-fan',
      text: () => [tr("Ils font partie des cartes les plus puissantes, comme les créatures de rang Divin (VII). La Cartomancienne ne vend ni les uns ni les autres, et l'IA vaincue n'en laisse pas."), tr("Un pouvoir ne se gagne qu'en remportant l'épreuve de son dieu, dans le Défi des dieux. Il rejoint alors la pioche divine de votre deck, à part des 40 cartes."), fill(tr('En partie, cette pioche s\'ouvre {0} fois. Vous choisissez un pouvoir et le posez sur l\'autel. Le rang suivant, comme l\'Orage sur la Foudre, se pose par-dessus.'), CFG.cards.divine.slots), tr("Un pouvoir posé en partie fait monter sa carte de niveau : il coûte alors moins de Faveur et revient plus vite.")] },
    { wide: true, title: () => tr('À vous de composer'), next: () => (mine() ? tr('Voir mes decks') : tr('Aller chez la Cartomancienne')), show: [LINE],
      text: () => [mine() ? tr("Ce deck servait d'exercice. Les vôtres vous attendent.") : tr("Ce deck servait d'exercice. Pour avoir le vôtre, choisissez un ciel chez la Cartomancienne : elle vous donnera 40 cartes."), tr('Pour revoir cette leçon, choisissez « Leçon », en haut de cet écran.')].concat(MFProgress.unlocked('ia') ? [] : [tr("« L'Arène » s'ouvrira ensuite au menu, puis « Défi des dieux » après votre première partie, gagnée ou perdue.")]) },
  ];

  /* --- Progress of the lesson --- */
  function go(i) {
    const s = STEPS[at = i]; S = { born: Date.now(), check: 0, done: [] };
    if (s.show) MFDeckUI.show(...s.show);
    if (document.activeElement) document.activeElement.blur();   // its ring would look like the target
    MFUI.mode = s.mode || 'decks'; MFUI.toastT = 0; MFMenu.refresh();
    if (s.enter) s.enter();
  }
  function start() {
    if (on) return;
    on = true; MFProgress.lessonSeen(); practice(); MFDeckUI.show(OTHER); go(0);
  }
  function stop() { on = false; at = -1; MFDecks.practice(null); MFCollection.practice(null); MFDeckUI.show(''); }
  /* Over, or left before the end: the decks of the player, or the fortune teller who gives the first one. */
  function quit() { Sound.select(); stop(); MFUI.mode = 'decks'; guard(); MFMenu.refresh(); }
  /* Until the player has a deck, everything that needs one leads to her (docs/17 « Le premier deck »). With one, and the lesson behind them, the Arena opens. */
  function guard() {
    if (on) return; const due = MFCollection.firstDue(), learnt = !MFProgress.lessonDue();
    if (!due) { if (learnt) MFProgress.lessonOver(); return; }
    if ((learnt && MFUI.mode === 'decks') || ['faction', 'defis', 'collection', 'lignee'].indexOf(MFUI.mode) >= 0) { MFDeckUI.spoils(); MFUI.mode = 'lots'; }
  }
  function next() { if (STEPS[at].goals) return;   // second click on a "Continuer" that a slow frame had not yet erased
    if (at === STEPS.length - 1) { quit(); return; } Sound.select(); go(at + 1); }
  /* A click in the menu: true (and says why) when the lesson does not accept it. */
  function refuses(name, id) {
    if (!on) return false;
    const s = STEPS[at]; if (!S.check && s.allow && s.allow(name, id)) return false;
    refuse(tr("Suivez d'abord la leçon d'Athéna")); return true;
  }
  /* Keys: true when the lesson used the key. */
  function key(e) {
    if (!on) return false;
    if (e.key === 'Escape') { quit(); return true; }
    if ((e.key !== 'Enter' && e.key !== ' ') || STEPS[at].goals || root.contains(document.activeElement)) return false;
    if (!e.repeat) next();
    return true;
  }

  /* --- On screen --- */
  let root = null, els = {}, shown = '', aim = '';
  function init() {
    root = document.createElement('div'); root.className = 'mft is-menu'; root.hidden = true;
    root.innerHTML = '<div class="mft-veil"></div><i class="mft-spot" aria-hidden="true"></i><section class="mft-say" role="dialog" aria-live="polite"></section>';
    els = { spot: root.querySelector('.mft-spot'), say: root.querySelector('.mft-say') };
    root.addEventListener('mousedown', (e) => e.preventDefault());   // the keyboard stays with the lesson
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('pointerdown', () => Sound.resume());
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]'), d = b && b.dataset.do; if (!d) return;
      if (d === 'next') next(); else if (Date.now() - S.born > LEAVE_MS) quit();
    });
    window.addEventListener('resize', () => { aim = ''; });
    document.body.append(root);
  }
  function render(s) {
    els.say.innerHTML = Tutorial.sheet({ sub: fill(tr('Les decks, {0} sur {1}'), at + 1, STEPS.length), title: s.title(), text: s.text(), goals: s.goals && s.goals(), next: s.goals ? '' : s.next ? s.next() : tr('Continuer'),
      links: at < STEPS.length - 1 ? [['quit', tr('Passer cette leçon')]] : [], close: true });
    root.classList.toggle('is-wide', !!s.wide); root.classList.toggle('is-veiled', !s.goals);
    els.say.style.animation = 'none'; void els.say.offsetWidth; els.say.style.animation = '';
  }
  /* Brings the target into view (the screens scroll on a phone), then puts the sheet on the side where it hides less of it. */
  function place(sel) {
    const e = document.querySelector('.mfm ' + sel); if (e) (e.closest('.mfd-card, .mfd-slot') || e).scrollIntoView({ block: window.innerWidth / window.innerHeight < 0.8 ? 'start' : 'center', inline: 'nearest' });
    const r = Tutorial.box(sel, '.mfm '); if (!r) return;
    const hidden = (flip) => {
      root.classList.toggle('is-flip', flip); const b = els.say.getBoundingClientRect();
      return Math.max(0, Math.min(b.right, r.l + r.w) - Math.max(b.left, r.l)) * Math.max(0, Math.min(b.bottom, r.t + r.h) - Math.max(b.top, r.t));
    };
    root.classList.toggle('is-flip', hidden(true) < hidden(false));   // its usual side when both hide as much
  }
  function sync(dt) {   // after the menu, every frame
    if (!on && MFUI.mode === 'decks' && MFProgress.lessonDue() && !MFCollection.reward() && !MFCollection.arrival()) start();   // first visit
    if (on && MFUI.mode !== (STEPS[at].mode || 'decks')) stop();   // the player left
    if (root.hidden === on) root.hidden = !on;
    if (!on) { shown = ''; return; }
    const s = STEPS[at];
    if (s.goals) {
      S.done = s.goals().map(([, met], i) => S.done[i] || !!met());
      if (S.done.every(Boolean)) { if (!S.check) Sound.upgrade(); S.check += dt; if (S.check > CHECK_T) { go(at + 1); return; } }
    }
    const sig = at + '|' + MFI18N.getLang() + '|' + Tutorial.touch(), sel = s.spot && !S.check ? s.spot() : '';
    if (sig !== shown) { shown = sig; aim = ''; render(s); }
    if (sel && sel !== aim) { aim = sel; place(sel); }
    els.say.querySelectorAll('.mft-goals li').forEach((li, i) => li.classList.toggle('is-done', !!S.done[i]));
    const r = sel ? Tutorial.box(sel, '.mfm ') : null; els.spot.hidden = !r;
    if (r) els.spot.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px`;
  }

  return {
    init: init, start: start, sync: sync, refuses: refuses, key: key, active: () => on, guard: guard,
    // For the tests and the capture tools
    STEPS: STEPS, step: () => at, next: next, quit: quit, state: () => S,
  };
})();
