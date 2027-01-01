/* =====================================================================
 * Myths Fight 3D — deck-lesson.js
 * Lesson on decks (docs/06 « Leçon des decks »): Athena explains them on the real screens (js3d/decks-ui.js). It starts by itself the first
 * time the player sees the decks with a deck of their own, just given by the fortune teller, and again from a button of that screen.
 * It is played on a copy of their deck and cards: js/decks.js saves nothing until the end, and gives them back untouched.
 *
 * A step: { title, text, … } — see STEPS. With goals it ends when they are all met ; without, on « Continuer ».
 *   mode   screen shown ('decks' by default)      to     screen where the action asked for leads
 *   arrive what comes in, see arrive()            clear  element the sheet keeps clear of, when none is lit up
 *   spot   selector of the element lit up         allow  (action, id) → true for the clicks the lesson accepts (data-act of the menu)
 *   tap    what the small arrows show, the button to press: as in js3d/tutorial.js. By default, the spot of a step with goals
 *   wide   large sheet in the middle                part   how much of the deck screen is shown (MFDeckUI.reveal): it is built piece by piece, one idea at a time
 * Sheets already seen can be read again (look), each on its own screen ; « Reprendre » goes back to the step under way, as it was left.
 * What the first deck does not need (points, trees, fusion, loot, lots, powers, artefacts, boons and banes) is not told here: see NEWS. Each is left out of the screens (MFProgress.told) until it first serves,
 * then presented on one sheet, on the real deck and cards, one per visit.
 * main3d.js calls: init, start (from js/menu-ui.js), sync (after the menu), refuses (from js/menu-ui.js), key.
 * Look: assets/ui/menus/tutorial.css.
 * ===================================================================== */
const DeckLesson = (function () {
  let line = '', rank = 1, fresh = false;   // lineage shown, the one that climbs highest ; rank of the card taken out then put back ; fresh: the Arena is not open yet, this is the first deck
  const CHECK_T = 0.9, LEAVE_MS = 500;   // LEAVE_MS: real time, a click meant for the step before must not leave the lesson
  const fill = (s, ...v) => MFMenu.fill(s, ...v), card = (key) => MFDecks.copies(MFDecks.cur(), key);
  let on = false, at = -1, S = null, seen = -1, kept = '';   // seen: the past step being read again, -1 for none ; kept: the lineage shown when it was opened

  const NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], deck = () => MFDecks.cur(), key1 = () => line + '.' + rank;
  function practice() {
    MFDecks.practice(true); MFCollection.practice(deck().n);
    const refs = FACTIONS[deck().faction].lineages.map((l) => l.creatureId), top = (ref) => MFDecks.chain(deck(), ref).top; line = refs.reduce((a, b) => (top(b) > top(a) ? b : a));
    // A single copy, with a rank above: without it, the screen says at once that the dwellings stop there.
    const n = MFDecks.ranks(deck(), line), t = Math.max(1, top(line)); rank = t; for (let r = t - 1; r > 1; r--) if (n[r - 1] === 1) { rank = r; break; }
  }
  /* What the player has under this sky: cards, creature lineages met out of all. `all`: every card is in the deck. */
  function owned() {
    const F = deck().faction, l = cardsOf(F).filter(hasRank), refs = FACTIONS[F].lineages.map((x) => x.creatureId);
    return { n: l.reduce((t, c) => t + MFCollection.copies(c.key), 0), met: refs.filter((ref) => MFCollection.discovered(ref)).length, of: refs.length, all: l.every((c) => MFCollection.copies(c.key) === card(c.key)) };
  }
  const STEPS = [
    { title: () => tr('Votre deck'), part: 1, spot: () => '.mfd-list [aria-pressed="true"]', arrive: [['.mfd-list > button', 0, 'translateY(-50px)']],
      allow: (name, id) => name === 'deck-pick' && +id === MFDecks.index() && !S.did,
      text: () => [fill(fresh ? tr("Votre nouveau deck est arrivé ici, en haut de l'écran : « {0} ».") : tr("Vos decks sont rangés ici, en haut de l'écran. Vous jouez « {0} »."), MFDecks.title(deck()))],
      goals: () => [[tr('Ouvrir le deck'), () => S.did]] },
    { title: () => tr('Ses cartes'), part: 2, spot: () => '.mfd-head [data-act="col-open"]', arrive: [['.mfd-slot', 70, 'translateY(40px)'], ['.mfd-bench > header', 0, 'none'], ['.mfd-head > button', 0, 'translateY(-50px)']],
      to: 'collection', allow: (name) => name === 'col-open',
      text: () => [fill(tr("Voici l'une de ses lignées : {0}. Toutes ses cartes viennent de votre collection."), MFDeckUI.lineage(line))],
      goals: () => [[tr('Ouvrir la Collection'), () => MFUI.mode === 'collection']] },
    { title: () => tr('Votre collection'), mode: 'collection', part: 2, clear: '.mfd-grid', arrive: [['.mfd-grid section', 80, 'translateX(-50px)']],
      text: () => { const o = owned(); return [fill(o.all ? tr('Vous avez {0} cartes, toutes dans votre deck, et {1} lignées sur {2}.') : tr('Vous avez {0} cartes, et {1} lignées sur {2}.'), o.n, o.met, o.of), tr('Les cases vides sont les cartes à obtenir.')]; } },
    { title: () => tr('Une carte par rang'), part: 3, spot: () => `.mfd-step [data-id="${key1()}/${S.done[0] ? 1 : -1}"]`, arrive: [['.mfd-slot .mfd-step', 60, 'translateY(-14px)']],
      enter: () => { S.had = card(key1()); }, allow: (name, id) => name === 'deck-step' && id === key1() + (card(key1()) === S.had ? '/-1' : '/1') && !S.done[1],
      text: () => [tr("Chaque carte élève la demeure d'un rang. S'il en manque une, la demeure s'arrête là.")],
      goals: () => [[fill(tr('Retirer une carte de rang {0}'), NUMERALS[rank]), () => card(key1()) < S.had], [tr('La remettre'), () => S.done[0] && card(key1()) === S.had]] },
    { title: () => tr('Quarante cartes'), part: 4, spot: () => '.mfd-piles', arrive: [['.mfd-book', 0, 'translateX(-60px)'], ['.mfd-group > h3', 0, 'none']],
      text: () => [fill(tr('Un deck a toujours 40 cartes, en deux pioches de {0}.'), DECK_RULES.pile), tr("La Terre bâtit votre camp : rangs I et II. Le Ciel l'élève : rangs III à VII.")] },
    { title: () => tr('Toutes vos lignées'), part: 5, from: 'right', spot: () => `.mfd-table > button:not([data-id="${line}"])`, arrive: [['.mfd-table > *', 80, 'translateX(-50px)']],
      allow: (name, id) => name === 'deck-tab' && !!BUILDING_DEFS[id] && id !== line,
      text: () => [tr('Une ligne par lignée, une case par rang. Le chiffre compte vos cartes.')],
      goals: () => [[tr('Ouvrir une autre lignée'), () => MFDeckUI.tab() !== line]] },
    { wide: true, title: () => tr('Votre deck est prêt'), part: 5, next: () => (fresh ? tr('Aller au menu') : tr('Voir mes decks')),
      text: () => [fresh ? tr("L'Arène s'ouvre au menu : votre première partie vous y attend.") : tr('Vous pouvez le modifier quand vous voulez.')] },
  ];

  /* --- What comes later (docs/06 « Une nouveauté à la fois »), in order of priority. at: screens where it is presented ; due: it serves now ; enter: shows it. The rest is as in a step. --- */
  const own = (kind) => { const F = deck().faction; return cardsOf(F).filter((c) => c.kind === kind && MFCollection.copies(c.key, F) > 0); };
  const lineUp = () => FACTIONS[deck().faction].lineages.map((l) => l.creatureId).find((ref) => { const l = MFCollection.line(ref); return l && l.level > 1; });
  const looting = () => { const l = MFCollection.loot(); return !!l && !l.due && !!document.querySelector('.mfm:not([hidden]) .mfd-loot-spread'); };
  const NEWS = {
    butin: { at: looting, due: () => true, title: () => tr('Votre butin'), spot: () => '.mfd-loot-spread',
      text: () => [tr("Après une victoire, vous piochez dans le deck adverse, face cachée. Plus la victoire est large, plus vous prenez de cartes."), tr('Elles rejoignent aussitôt votre collection.')] },
    pouvoirs: { at: ['decks'], due: () => own('pouvoir').length > 0, enter: () => MFDeckUI.show('autres'), spot: () => '.mfd-table [data-id="autres"]', arrive: [['.mfd-table [data-id="autres"]', 0, 'translateX(-50px)'], ['.mfd-pile.is-divin', 0, 'none'], ['.mfd-slot', 70, 'translateY(40px)']],
      title: () => tr('Votre premier pouvoir'), text: () => [fill(tr('« {0} » est à vous. Les pouvoirs ont leur propre pioche, à part des 40 cartes.'), MFDeckUI.playedName(own('pouvoir')[0].key, deck().faction)), tr("En partie, vous en choisissez un quand cette pioche s'ouvre, et vous le posez sur l'autel.")] },
    lots: { at: ['decks', 'lots'], due: () => MFUI.mode === 'lots' || MFCollection.embers() >= LOTS.any, spot: () => (MFUI.mode === 'lots' ? '.mfd-asks' : '.mfd-head [data-act="deck-lots"]'), arrive: [['[data-act="deck-lots"], .mfd-ask', 80, 'translateY(-50px)']],
      title: () => tr('Chez la Cartomancienne'), text: () => [fill(tr('Contre {1} Braises, elle vous donne {0} cartes. Vous avez {2} Braises, et chaque combat en rapporte.'), LOTS.cards, LOTS.any, MFCollection.embers()), fill(tr("Une première carte ouvre toute sa lignée. {0} cartes identiques en donnent une plus forte."), LOTS.fuse)] },
    points: { at: ['decks'], due: () => MFProfile.level().level > 1 && MFDecks.unplaced(deck()) > 0 && !!MFDeckUI.pointable(), enter: () => { S.had = MFDecks.unplaced(deck()); const key = MFDeckUI.pointable(); MFDeckUI.show(RANK_KEY.exec(key)[1]); MFDeckUI.act('deck-spot', key, MFUI); }, spot: () => '.mfd-points', tap: () => '.mfd-points [data-act="deck-point"][data-id$="/1"]:not([aria-disabled])', arrive: [['.mfd-points, .mfd-pile.is-points', 0, 'translateY(40px)']],
      allow: (name, id) => name === 'deck-point' && /\/1$/.test(id),
      title: () => tr('Des points à placer'), text: () => [fill(tr('Un deck a autant de points que le niveau de votre profil. Le vôtre : {0}.'), MFDecks.budget()), tr("Chaque point renforce une carte. Une carte en reçoit au plus autant que son niveau.")],
      goals: () => [[tr("Placer un point avec l'un des boutons +"), () => MFDecks.unplaced(deck()) < S.had]] },
    arbre: { at: ['decks'], due: () => !!lineUp(), enter: () => MFDeckUI.show(lineUp()), spot: () => '.mfl-link', arrive: [['.mfl-link', 0, 'translateX(50px)']],
      title: () => tr("L'arbre de compétences"), text: () => [fill(tr('Votre lignée « {0} » a atteint le niveau {1}. Une lignée monte de niveau quand vous la jouez.'), MFDeckUI.lineage(lineUp()), MFCollection.line(lineUp()).level), tr("En partie, à chaque nouveau rang, vous choisissez une compétence. Ici, vous préparez vos choix à l'avance.")] },
    artefacts: { at: ['decks'], due: () => MFProgress.told('lots') && MFDecks.waiting(deck()).some((k) => /^artefact/.test(k)), enter: () => MFDeckUI.show('artefacts'), spot: () => '.mfd-table [data-id="artefacts"]', arrive: [['.mfd-table [data-id="artefacts"]', 0, 'translateX(-50px)'], ['.mfd-slot', 70, 'translateY(40px)']],
      title: () => tr('Les artefacts'), text: () => [tr('Un artefact se pose sur une demeure, et toute sa lignée en profite.'), tr('Il prend une place dans la pioche Ciel : retirez une carte pour en ajouter un.')] },
    influences: { at: ['decks'], due: () => own('influence').length > 0, enter: () => MFDeckUI.show('influences'), spot: () => '.mfd-table [data-id="influences"]', arrive: [['.mfd-table [data-id="influences"]', 0, 'translateX(-50px)'], ['.mfd-slot', 70, 'translateY(40px)']],
      title: () => tr('Bienfaits et Fléaux'), text: () => [fill(tr('« {0} » est à vous.'), INFLUENCES[own('influence')[0].ref].nom), tr('Un Bienfait aide une de vos demeures. Un Fléau frappe une demeure ennemie. L’effet dure un moment, et la carte part à la défausse.')] },
    reunion: { at: ['collection'], due: () => !!MFDeckUI.ripe(), enter: () => MFDeckUI.show(MFDeckUI.tab(), MFDeckUI.ripe()), spot: () => '.mfd-either', arrive: [['.mfd-either', 0, 'translateY(40px)']],
      title: () => tr('Réunir des cartes'), text: () => [fill(tr('{0} cartes identiques, hors de vos decks, donnent au choix une carte du rang suivant, ou la même, un niveau plus haut.'), LOTS.fuse), tr('Vous pouvez aussi les brûler contre des Braises.')] },
    sets: { at: ['decks'], due: () => MFDecks.ready(deck()) && spares(), enter: () => MFDeckUI.openSet(true), spot: () => '.mfd-setrow', arrive: [['.mfd-setbtn', 0, 'translateY(-50px)'], ['.mfd-setrow, .mfd-kitnone', 60, 'translateY(40px)']],
      title: () => tr('Plusieurs decks dans une partie'), text: () => [fill(tr('Votre collection peut remplir un deuxième deck. Réunissez-en jusqu’à {0} dans un set : en partie, la pioche passe de l’un à l’autre.'), DECK_RULES.set), tr('Un exemplaire ne sert que dans un seul deck du set.')] },
  };
  /* The collection can fill a second deck beside the one on screen: worked out again only when it has changed. */
  let known = '', enough = false;
  function spares() { const now = cardsOf(deck().faction).filter(hasRank).map((c) => MFCollection.copies(c.key) + '-' + card(c.key)).join(); if (now !== known) { known = now; const m = MFDecks.setMiss(); enough = !m.terre && !m.ciel; } return enough; }
  const ORDER = Object.keys(NEWS); let steps = STEPS, topic = '', used = false, last = '', clock = 0;   // steps: of the lesson, or the only one of a topic ; used: this visit has had its novelty ; clock: time since the last look
  const here = (id, mode) => { const at = NEWS[id].at; return typeof at === 'function' ? at() : at.indexOf(mode) >= 0; };
  /* What has just become useful on this screen, or ''. Nothing before a first game in the Arena, nor over something else to see first. The loot comes at the end of that game. */
  function due(mode) {
    if (MFProgress.lessonDue() || MFCollection.firstDue() || MFDeckUI.busy()) return '';
    return ORDER.find((id) => { const n = NEWS[id]; return !MFProgress.told(id) && (id === 'butin' || MFProgress.unlocked('defi')) && here(id, mode) && n.due(); }) || '';
  }
  /* For the dots of the menu and of the deck screen: something new waits there. */
  const waiting = (mode) => !on && !!(mode ? due(mode) : due('decks') || due('collection'));
  function present(id) { on = used = true; topic = id; steps = [NEWS[id]]; MFProgress.tell(id); go(0); }
  function watch(dt) {
    if (MFUI.mode === 'play' || (MFUI.mode === 'menu' && !MFCollection.loot())) used = false;
    if (MFUI.mode === 'lignee') MFProgress.tell('arbre');   // found by another way
    clock += dt; if (used || (MFUI.mode === last && clock < 0.4)) return; last = MFUI.mode; clock = 0;
    if (MFCollection.reward() || MFCollection.arrival() || MFCollection.giftSky() || MFMenu.screen() === 'dieu') return;   // something else is on screen first
    const id = due(MFUI.mode); if (id) present(id);
  }

  /* What a step adds to the screen comes in once, card by card or row by row: [selector, ms between two, from]. The screen may be drawn again meanwhile: it is then simply there. */
  function arrive(s) {
    if (!s.arrive) return true;
    const page = document.querySelector(topic ? '.mfm:not([hidden]) .mfm-page' : `.mfm ${s.mode === 'collection' ? '.mfd-coll' : '.mfd'}.at-${s.part}`); if (!page || (topic && !page.querySelector(s.arrive[0][0]))) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    const soft = { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }; let n = 1;
    for (const [sel, gap, from] of s.arrive) [...page.querySelectorAll(sel)].filter((e) => e.offsetWidth).forEach((e, i) => { n = Math.max(n, gap ? i + 1 : 0); e.animate([{ opacity: 0, transform: from, filter: 'brightness(1.9)' }, { opacity: 1, transform: 'none', filter: 'none' }], { ...soft, delay: i * gap }); });
    if (s.part === 4) page.querySelectorAll('.mfd-pile > i').forEach((e) => e.animate([{ transform: 'scaleX(0)' }, {}], { duration: 900, delay: 300, easing: 'ease-out', fill: 'backwards', pseudoElement: '::after' }));
    if (s.part !== 3) Sound.deal(n, 0.07);
    return true;
  }

  /* --- Progress of the lesson --- */
  const past = () => on && seen >= 0, shownStep = () => steps[past() ? seen : at];
  /* As in js3d/tutorial.js: one sheet back or forward among those already seen, or back to the step under way. */
  function look(d) {
    if (!on || topic) return false;
    const i = d ? (past() ? seen : at) + d : at; if (i < 0 || i > at || (i === at && !past())) return false;
    if (!past()) kept = MFDeckUI.tab();
    seen = i === at ? -1 : i; MFDeckUI.show(past() ? line : kept); MFUI.mode = shownStep().mode || 'decks'; MFUI.toastT = 0; Sound.select(); MFMenu.refresh(); return true;
  }
  function go(i) {
    const s = steps[at = i]; seen = -1; S = { born: Date.now(), check: 0, done: [], did: false, came: false };
    if (topic && s.enter) s.enter();
    if (!topic) MFDeckUI.reveal(s.part);
    if (document.activeElement) document.activeElement.blur();   // its ring would look like the target
    if (!topic) MFUI.mode = s.mode || 'decks'; MFUI.toastT = 0; MFMenu.refresh();
    if (!topic && s.enter) s.enter();
  }
  /* id: only that novelty, told again (the owl of the fortune teller) ; else the whole lesson. */
  function start(id) {
    if (NEWS[id]) { if (!on && !MFDeckUI.busy()) present(id); return; }
    if (on || MFCollection.firstDue()) return;
    on = used = true; fresh = !MFProgress.unlocked('ia'); MFProgress.lessonSeen(); practice(); MFDeckUI.show(line); go(0);
  }
  function stop() {
    seen = -1; if (topic) { on = false; at = -1; topic = ''; steps = STEPS; return; }
    on = false; at = -1; MFDecks.practice(null); MFCollection.practice(null); MFDeckUI.show(line); MFDeckUI.reveal(0); MFMenu.refresh();
  }
  /* Left before the end: the whole deck screen. Over: the menu, where the Arena has just opened, the first time. */
  function quit(over) { if (topic) { Sound.select(); stop(); return; } const home = over === true && fresh; Sound.select(); stop(); MFUI.mode = home ? 'menu' : 'decks'; guard(); MFMenu.refresh(); }
  /* Until the player has a deck, the decks and everything that needs one lead to her (docs/17 « Le premier deck »). With one, and the lesson behind them, the Arena opens. */
  function guard() {
    if (on) return; const due = MFCollection.firstDue(), learnt = !MFProgress.lessonDue();
    if (!due) { if (learnt) MFProgress.lessonOver(); return; }
    if (['decks', 'faction', 'defis', 'collection', 'lignee'].indexOf(MFUI.mode) >= 0) { MFDeckUI.spoils(); MFUI.mode = 'lots'; }
  }
  function next() { if (past() || steps[at].goals) return;   // second click on a "Continuer" that a slow frame had not yet erased
    if (at === steps.length - 1) { quit(true); return; } Sound.select(); go(at + 1); }
  /* A click in the menu: true (and says why) when the lesson does not accept it. */
  function refuses(name, id) {
    if (!on) return false;
    if (past()) { refuse(tr("Reprenez d'abord la leçon en cours")); return true; }
    const s = steps[at]; if (!S.check && s.allow && s.allow(name, id)) { S.did = true; return false; }
    refuse(topic ? tr("Écoutez d'abord Athéna") : tr("Suivez d'abord la leçon d'Athéna")); return true;
  }
  /* Keys: true when the lesson used the key. */
  function key(e) {
    if (!on) return false;
    if (e.key === 'Escape') { if (!look()) quit(); return true; }   // from a past sheet, first back to the lesson
    const way = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (way && !topic) { if (!e.repeat) look(way); return true; }
    if (past() && (e.key === 'Enter' || e.key === ' ') && !root.contains(document.activeElement)) { if (!e.repeat) look(); return true; }
    if ((e.key !== 'Enter' && e.key !== ' ') || steps[at].goals || root.contains(document.activeElement)) return false;
    if (!e.repeat) next();
    return true;
  }

  /* --- On screen --- */
  let root = null, els = {}, shown = '', aim = '';
  function init() {
    root = document.createElement('div'); root.className = 'mft is-menu'; root.hidden = true;
    root.innerHTML = '<div class="mft-veil"></div><i class="mft-spot" aria-hidden="true"></i><div class="mft-taps" aria-hidden="true"></div><section class="mft-say" role="dialog" aria-live="polite"></section>';
    els = { spot: root.querySelector('.mft-spot'), taps: root.querySelector('.mft-taps'), say: root.querySelector('.mft-say') };
    root.addEventListener('mousedown', (e) => e.preventDefault());   // the keyboard stays with the lesson
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('pointerdown', () => Sound.resume());
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]'), d = b && b.dataset.do; if (!d) return;
      if (d === 'next') next(); else if (d === 'back') look(-1); else if (d === 'on') look(1); else if (d === 'resume') look(); else if (d === 'all') { MFProgress.tell(); quit(); MFMenu.refresh(); } else if (Date.now() - S.born > LEAVE_MS) quit();
    });
    window.addEventListener('resize', () => { aim = ''; });
    document.body.append(root);
  }
  function render(s) {
    els.say.innerHTML = Tutorial.sheet({ sub: topic ? tr('Nouveauté') : fill(tr('Les decks, {0} sur {1}'), (past() ? seen : at) + 1, STEPS.length), title: s.title(), text: s.text(), goals: s.goals && s.goals(), next: s.goals ? '' : s.next ? s.next() : tr('Continuer'),
      links: topic ? [['all', tr('Tout afficher')]] : at < STEPS.length - 1 ? [['quit', tr('Passer cette leçon')]] : [], close: true, back: !topic && (past() ? seen : at) > 0, past: past() });
    root.classList.toggle('is-wide', !!s.wide); root.classList.toggle('is-veiled', past() || !s.goals); if (s.wide) root.classList.remove('is-flip');
    els.say.style.animation = 'none'; void els.say.offsetWidth; els.say.style.animation = '';
  }
  /* Brings the target into view (the screens scroll on a phone), then puts the sheet on the side where it hides less of it. */
  function place(sel) {
    const e = document.querySelector('.mfm ' + sel), tall = window.innerWidth / window.innerHeight < 0.8; if (e) ((!topic || tall) && e.closest('.mfd-card, .mfd-slot, .mfd-book') || e).scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest' });
    const r = Tutorial.box(sel, '.mfm '); if (!r) return;
    const hidden = (flip) => {
      root.classList.toggle('is-flip', flip); const b = els.say.getBoundingClientRect();
      return Math.max(0, Math.min(b.right, r.l + r.w) - Math.max(b.left, r.l)) * Math.max(0, Math.min(b.bottom, r.t + r.h) - Math.max(b.top, r.t));
    };
    root.classList.toggle('is-flip', hidden(true) < hidden(false));   // its usual side when both hide as much
  }
  function sync(dt) {   // after the menu, every frame
    if (!on && MFUI.mode === 'decks' && MFProgress.lessonDue() && !MFCollection.firstDue() && !MFCollection.reward() && !MFCollection.arrival() && !MFCollection.giftSky()) start();   // first visit with a deck
    if (!on) { watch(dt); if (on) return; }   // the screen is drawn again first, with its new part
    if (on && (topic ? !here(topic, MFUI.mode) : MFUI.mode !== (shownStep().mode || 'decks') && (past() || MFUI.mode !== STEPS[at].to))) stop();   // the player left
    if (root.hidden === on) root.hidden = !on;
    if (!on) { shown = ''; return; }
    const old = past(), s = shownStep(); if (!old && !S.came) S.came = arrive(s);
    if (s.goals && !old) {
      S.done = s.goals().map(([, met], i) => S.done[i] || !!met());
      if (S.done.every(Boolean)) { if (!S.check) Sound.upgrade(); S.check += dt; if (s.to || S.check > CHECK_T) { if (topic) stop(); else go(at + 1); return; } }
    }
    const sig = topic + at + '|' + seen + '|' + MFI18N.getLang() + '|' + Tutorial.touch(), show = old ? !s.goals : !S.check, sel = s.spot && show ? s.spot() : '';
    if (sig !== shown) { shown = sig; aim = ''; render(s); }
    const near = sel || (show ? s.clear || '' : ''); if (near && near !== aim) { aim = near; place(near); }
    els.say.querySelectorAll('.mft-goals li').forEach((li, i) => li.classList.toggle('is-done', old || !!S.done[i]));
    const r = sel ? Tutorial.box(sel, '.mfm ') : null; els.spot.hidden = !r;
    Tutorial.point(els.taps, old || S.check ? null : Tutorial.tapOf(s, sel), '.mfm ', els.say, s.from);
    if (r) els.spot.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px`;
  }

  return {
    init: init, start: start, sync: sync, refuses: refuses, key: key, active: () => on, learning: () => on && !topic, waiting: waiting, guard: guard,   // learning: the lesson itself, on a copy of the cards
    // For the tests and the capture tools
    STEPS: STEPS, NEWS: NEWS, topic: () => topic, step: () => at, next: next, quit: quit, look: look, seen: () => seen, state: () => S,
  };
})();
