/* =====================================================================
 * Myths Fight 3D — tutorial.js
 * The introduction (docs/06 « Introduction »): a real match, Olympus against Khemet, that Athena explains step by step.
 * The lesson on decks (js3d/deck-lesson.js) borrows her sheet from here. A match of the Arena may borrow the whole of it for a few steps: brief().
 * The rules are those of sim.js. This file only stops time while she speaks, stages the enemy, hands out the gold a
 * step needs, and refuses the orders that would skip a lesson.
 * One sheet, one idea: its title, its text and its goals say the same thing. What can wait is not a lesson: it is a piece of advice of the
 * last battle (tip), given when it is of use.
 *
 * A step: { part, title, text, … } — see STEPS. With goals it ends when they are all met ; without, on « Continuer ».
 *   live   time runs (otherwise the world is still)      cam    where the view goes : { x, y, zoom = share of the usual width }, or { x, y, width } as is
 *   spot   selector of the HUD element lit up, or '#' and a part of the cards (Cards3D.rect)            pin    place of the world under the arrow : { x, y, h }
 *   tap    what the small arrows show, the button to press now: a selector as in spot (its first match), or a list, one arrow each. By default, the spot of a step with goals. `from`: the side they prefer, or a function that gives it
 *   allow  orders accepted : true, or { card (its key, js/decks.js), pile, draw, power, cast }      gold   gold the player is sure to have
 *   aloft  what the arrow shows floats: her sheet keeps clear of its tip, not of the ground below
 *   One thing to do at a time: with a card or a power to take first, the arrow over the world waits until it is in hand.
 *   right  her sheet starts on the right; it changes side by itself when it hides the target (`at`, else `pin`)
 * Sheets already seen can be read again (look): time stands still, no order is accepted, nothing is played again ; « Reprendre » goes back to the step under way, exactly as it was left.
 *   board  large sheet in the middle                     enter / tick   what happens in the world      draws  the free draw runs
 * The player has the starter deck (docs/18). The lesson chooses the opening hand, OPENING, and holds the draws until it explains them.
 * main3d.js calls: start, reset, tick (before the simulation), sync (after the HUD), refuses, key.
 * Look: assets/ui/menus/tutorial.css.
 * ===================================================================== */
const Tutorial = (function () {
  const HOME = 'oly_hoplite', ARCHERS = 'oly_chasseur', TOWER = 'oly_tour';
  const FOE_HOMES = ['khe_bia', 'khe_serpent'], TROOP_X = 420;
  const FLOOR = 0.4;            // own Sanctuary: Athena never lets it go under this share, the lesson cannot be lost
  const CRACKED = 0.4;          // health left to the Great Pyramid for the last lesson
  const GIFT = 300;             // gold given for the last lesson
  const OPENING = [HOME + '.1', ARCHERS + '.1', TOWER + '.1', HOME + '.2', HOME + '.3'], LAST_HAND = ['oly_limier.1', HOME + '.1', ARCHERS + '.2'];   // cards the lessons ask for, in this order ; cards added for the last one
  const FIRST_DRAW = 2.5;       // s: the card of the lesson on piles comes sooner
  const PARTS = 7, CHECK_T = 0.9, FLY_T = 1.5, TIP_T = 7, READ_T = 5, SLOW_FIGHT = 40;   // READ_T: s left to read a sheet whose goal may be met at once
  const WIDEST = 80;           // step « Parcourir la route »: widest view (world units). Beyond 86 the whole road fits the screen and nothing scrolls any more
  const ROAD_VIEW = 58;        // same step, view at the start: room to come closer and to move away, on a phone too
  const AIM_ROOM = 90;         // Lightning: a click this close to the group (sim units), the arrow above it included, strikes its middle
  const LEAVE_T = 0.5;         // s: a new sheet may open under a click meant for the folded bar, it must not end the introduction
  const ROOM = 5;              // sim units left free on each side of the place shown for a building
  const ROADSIDE = LANE_Y + CFG.separation.laneHalf + CFG.tower.footY;   // edge of the road: the tower of the lesson stands clear of the units that walk by
  const LOW_SCREEN = 1.35;     // phone on its side: the view stays wide enough to show both edges of the camp
  const num = (v) => Number(v).toLocaleString(MFI18N.getLang());
  const fill = (s, ...v) => josa(s.replace(/\{(\d)\}/g, (_, i) => v[+i]));
  // Finger or mouse, for the wording: the last pointer used. MFEnv.touch is also true on a computer that merely has a touch driver.
  let finger = !!(window.matchMedia && matchMedia('(hover: none)').matches);
  const touch = () => finger;

  /* --- The world --- */
  const mine = (w, id) => w.buildings.find((b) => !b.dead && b.side === 'left' && b.defId === id);
  const units = (w, side) => w.units.filter((u) => !u.dead && u.side === side);
  const mid = (list) => (list.length ? { x: list.reduce((a, u) => a + u.x, 0) / list.length, y: list.reduce((a, u) => a + u.y, 0) / list.length } : null);
  const above = (e, h) => (e ? { x: e.x, y: e.y, h: h } : null);
  /* Brings these cards from the piles to the hand. */
  function deal(w, keys) {
    const c = w.players.left.cards;
    for (const key of keys) {
      if (c.hand.length >= CFG.cards.handMax || c.hand.some((k) => cardKey(k) === key)) continue;
      for (const list of [c.piles.terre, c.piles.ciel, c.discard.terre, c.discard.ciel]) { const i = list.findIndex((k) => cardKey(k) === key); if (i >= 0) { c.hand.push(list.splice(i, 1)[0]); break; } }
    }
  }
  function openingHand(w) {   // the artefacts of the starter deck stay out: nothing here explains them
    const c = w.players.left.cards; for (const k of c.hand.splice(0)) c.piles[cardPile(k)].push(k);
    c.piles.ciel = c.piles.ciel.filter((k) => k.kind !== 'artefact'); deal(w, OPENING);
  }
  /* Fills the hand for the lesson on full hands, with ranks no building of the player is ready for ; those still there go back under the pile when it is over. */
  function lend(w) {
    const c = w.players.left.cards, sky = c.piles.ciel, idle = (k) => k.kind === 'rang' && k.rank >= 3 && k.ref !== HOME, out = [];
    while (c.hand.length < CFG.cards.handMax && sky.length) { const i = Math.max(0, sky.findIndex(idle)), k = sky.splice(i, 1)[0]; c.hand.push(k); out.push(k); }
    return (lent = out);
  }
  function takeBack(w) { const c = w.players.left.cards; for (const k of lent) { const i = c.hand.indexOf(k); if (i >= 0) c.piles.ciel.push(c.hand.splice(i, 1)[0]); } lent = []; }
  let lent = [];
  /* Khemet's camp: built for good, but its dwellings sleep until the last lesson. */
  function camp(w) {
    const p = w.players.right; p.cards = null;   // the foe of the lessons follows a script, without a deck
    for (const id of FOE_HOMES) { p.gold = BUILDING_DEFS[id].cost; buyBuilding(w, p, id); }
    for (const b of w.buildings) if (b.side === 'right') b.paused = true;
    p.gold = CFG.startGold;
  }
  function troop(w, id, n, x, hp) {
    const b = w.buildings.find((o) => o.side === 'right' && o.defId === id), out = [];
    for (let i = 0; b && i < n; i++) {
      if (!spawnUnit(w, b)) break;
      const u = w.units[w.units.length - 1]; u.x = x + Math.floor(i / 3) * 12; u.y = LANE_Y + (i % 3 - 1) * 11;
      if (hp) u.hp = Math.min(u.hp, hp);
      out.push(u);
    }
    return out;
  }
  function awake(w) {   // last lesson: the dwellings of Khemet produce, behind a cracked Pyramid. It never builds more (aiSleeps): the player wins even without a single order (docs/06)
    const s = w.players.right.sanctuaire; s.hp = Math.round(s.maxHp * CRACKED);
    for (const b of w.buildings) if (b.side === 'right') b.paused = false;
    w.players.left.gold += GIFT;
  }
  /* What always holds during the introduction. `last`: the last lesson has begun. */
  function guard(w, last) {
    const s = w.players.left.sanctuaire; s.hp = Math.max(s.hp, s.maxHp * FLOOR);
    if (!last) { const f = w.players.right.sanctuaire; f.hp = f.maxHp; }
  }
  function hurry(foes, t) {   // a fight that lasts too long: the enemies weaken, then fall
    if (t > SLOW_FIGHT) for (const u of foes) u.hp = Math.min(u.hp, 1);
    if (t > SLOW_FIGHT * 1.8) for (const u of foes) u.dead = true;
  }

  /* --- Large sheets --- */
  function ranksBoard() {
    const tiers = [[1, 2, tr('Mortel'), tr("Un homme, rien de plus.")], [3, 4, tr('Surnaturel'), tr("Le mythe devient vrai.")], [5, 6, tr('Mythologique'), tr("Un héros des grands récits.")], [7, 7, tr('Divin'), tr("Un dieu descend dans l'Arène.")]];
    return `<ol class="mft-ranks">${tiers.map(([a, b, name, note], i) => `<li><img src="assets/ui/menus/tier-${i + 1}.jpg" alt=""><b>${esc(name)}</b><i>${esc(a === b ? fill(tr('Rang {0}'), a) : fill(tr('Rangs {0} et {1}'), a, b))}</i><strong>${esc(creatureName(HOME, a))}</strong><span>${esc(note)}</span></li>`).join('')}</ol>`;
  }

  /* --- The lessons --- */
  const buildStep = (id, o) => Object.assign({
    allow: { card: id + '.1' }, gold: () => BUILDING_DEFS[id].cost,
    pin: (w) => (carrying() ? o.at(w) : null), spot: () => (carrying() ? null : '#' + id + '.1'), goals: () => [[fill(tr('Construire : {0}'), BUILDING_DEFS[id].nom), (w) => !!mine(w, id)]],
  }, o);
  const hand = (w) => w.players.left.cards, rankCost = (r) => demeureParams(HOME, r).cost;
  const carrying = () => !!MFUI.placing || Cards3D.busy();
  const STEPS = [
    /* 1. The aim of the game */
    { part: 1, wide: true, title: () => tr("Bienvenue dans l'Arène"), next: () => tr('Commencer'),
      text: () => [tr("Je suis Athéna. Khemet veut régner sur cet âge, et l'Olympe vous a choisi pour champion. Sept leçons, et la dernière est une bataille : je reste à vos côtés."),
        ['note', tr("Myths Fight est en cours de développement. Des parties importantes du jeu manquent encore ; je vous les dirai à la fin.")]] },
    { part: 1, title: () => tr('Le but du jeu'), cam: () => ({ x: MAP_W - 60, zoom: 0.8 }), pin: (w) => above(w.players.right.sanctuaire, 6), spot: () => '.mfh-camp.is-right',
      text: () => [tr("Au bout de la route se dresse la Grande Pyramide, le Sanctuaire de Khemet."), tr("Détruisez-la, et la victoire est à vous. Mais si le Parthénon, votre Sanctuaire, tombe le premier, vous perdez.")] },
    { part: 1, title: () => tr('Parcourir la route'), free: true, allow: {}, cam: () => ({ x: MAP_W / 2, zoom: Math.min(1.3, ROAD_VIEW / defaultZoom(window.innerWidth)) }),
      text: () => [touch() ? tr("Glissez un doigt pour déplacer la vue. Écartez deux doigts pour l'approcher.") : tr("Poussez la souris contre un bord de l'écran, ou tenez une flèche du clavier. La molette approche et éloigne la vue.")],
      enter: (w, S) => { S.moved = 0; S.zoomed = 0; S.px = panX; S.pz = panZ; S.z = zoom; },
      tick: (w, S) => { if (zoom > WIDEST) setZoom(WIDEST); if (!fly) { S.moved += Math.hypot(panX - S.px, panZ - S.pz); S.zoomed += Math.abs(zoom - S.z) / S.z; } S.px = panX; S.pz = panZ; S.z = zoom; },
      goals: () => [[tr('Déplacer la vue'), (w, S) => S.moved > 8], [tr('Approcher ou éloigner la vue'), (w, S) => S.zoomed > 0.06]] },

    /* 2. Gold and dwellings */
    { part: 2, title: () => tr('Votre main'), spot: () => '#hand', cam: () => ({ x: 130, zoom: 0.8 }),
      text: () => [tr("Voici vos premières cartes. Le prix en or est écrit sur chacune."), tr("Une carte de rang I construit un bâtiment, le plus souvent une demeure. Une demeure produit toujours la même lignée de créatures, sans s'arrêter.")] },
    buildStep(HOME, { part: 2, title: () => tr('Votre première demeure'), at: (w) => freeSpot(w, HOME, 170, 132),
      text: () => [touch() ? tr("Glissez la carte du Gymnase vers votre camp, sur l'herbe, puis lâchez-la.") : tr("Cliquez sur la carte du Gymnase, puis sur l'herbe de votre camp. Vous pouvez aussi l'y glisser."), touch() ? tr("Un doigt posé un instant sur une carte montre ce qu'elle fait.") : tr("Passez la souris sur une carte pour lire ce qu'elle fait.")] }),
    { part: 2, title: () => tr("Construire, c'est investir"), pin: (w) => above(mine(w, HOME), 4), cam: (w) => ({ x: mine(w, HOME).x, y: mine(w, HOME).y, zoom: 0.7 }), spot: () => '.mfh-gold',
      text: () => [fill(tr("Vous recevez de l'or toutes les {0} secondes. Le Gymnase ajoute {1} or à chaque versement."), CFG.incomeTick, BUILDING_DEFS[HOME].income), tr("Plus vous avez de demeures, plus vite vous en bâtissez d'autres.")] },
    { part: 2, title: () => tr('Le premier Hoplite'), live: true, allow: {}, pin: (w) => above(mine(w, HOME), 4),
      text: () => [tr("La carte posée sous le Gymnase se dore peu à peu. Quand son cadre est tout doré, un Hoplite en sort.")],
      enter: (w) => { mine(w, HOME).spawnTimer = 4; }, goals: () => [[tr('Attendre un Hoplite'), (w, S) => { if (!units(w, 'left').length) return false; S.seen = S.seen || w.t; return w.t - S.seen > 1.6; }]] },
    { part: 2, title: () => tr('Ils se battent seuls'), pin: (w) => above(units(w, 'left')[0], 3), cam: (w) => ({ x: units(w, 'left')[0].x + 40, zoom: 0.55 }),
      text: () => [tr("Vos créatures marchent vers le Sanctuaire ennemi et combattent sans vous."), tr("Vous ne les dirigez pas. Votre art est de choisir qui sort de vos demeures, et quand.")] },

    /* 3. Defence */
    { part: 3, title: () => tr('Khemet attaque'), cam: () => ({ x: TROOP_X - 60, zoom: 0.8 }), pin: (w) => above(mid(units(w, 'right')), 4),
      enter: (w) => { camp(w); troop(w, 'khe_bia', 3, TROOP_X, 50); }, text: () => [tr("Des Conscrits avancent sur la route. Un seul Hoplite ne suffira pas."), tr("Je retiens le temps. Préparez votre défense.")] },
    buildStep(ARCHERS, { part: 3, title: () => tr('Tirer de loin'), cam: () => ({ x: 170, y: 132, zoom: 0.8 }), at: (w) => freeSpot(w, ARCHERS, 200, 132),
      text: () => [tr("Construisez un Bois sacré. Ses chasseresses tirent par-dessus vos Hoplites, qui les protègent."), tr("L'or de cette leçon vous est offert.")] }),
    buildStep(TOWER, { part: 3, title: () => tr('Une tour'), cam: () => ({ x: 170, y: ROADSIDE, zoom: 0.8 }), at: (w) => freeSpot(w, TOWER, 236, ROADSIDE),
      text: () => [tr("Posez maintenant une Colonne de bronze. Elle frappe tout ennemi qui passe à sa portée."), tr("C'est la seule carte qui se pose aussi sur la route. Au bord, elle laisse passer vos créatures.")] }),
    { part: 3, title: () => tr('Tenir la route'), live: true, allow: {}, cam: () => ({ x: 300, zoom: 0.8 }),
      enter: (w) => { mine(w, ARCHERS).spawnTimer = 1; mine(w, HOME).spawnTimer = Math.min(3, mine(w, HOME).spawnTimer); },
      tick: (w, S) => hurry(units(w, 'right'), S.t),
      text: () => [tr("Regardez-les se battre. Chaque ennemi abattu vous rapporte de l'or : plus il est puissant, plus il en rapporte.")], goals: () => [[tr("Repousser l'attaque"), (w) => !units(w, 'right').length]] },

    /* 4. Evolution */
    evolveStep(2, { title: () => tr('Évoluer'), cam: (w) => ({ x: mine(w, HOME).x + 30, y: mine(w, HOME).y, zoom: 0.7 }), enter: () => { MFUI.selected = null; },
      text: () => [tr('Glissez la carte de rang II sur le Gymnase.'), fill(tr("Ses prochaines créatures naîtront plus fortes, et il rapportera {0} or de plus par versement."), CFG.incomeRank)] }),
    { part: 4, wide: true, title: () => tr('Sept rangs, quatre paliers'), board: ranksBoard,
      text: () => [tr("Il faut une carte pour chaque rang. Changer de palier change la créature, et peut lui donner un pouvoir.")] },
    evolveStep(3, { title: () => tr('Franchir un palier'), text: () => [tr("Zeus vous offre l'or du rang III. Glissez la carte sur le Gymnase.")] }),
    { part: 4, title: () => tr('Le Myrmidon'), live: true, allow: {}, pin: (w) => above(elite(w) || mine(w, HOME), 4),
      enter: (w) => { mine(w, HOME).spawnTimer = 3; MFUI.selected = null; }, text: () => [tr("Regardez qui sort du Gymnase.")],
      goals: () => [[tr('Attendre un Myrmidon'), (w, S) => { if (!elite(w)) return false; S.seen = S.seen || w.t; return w.t - S.seen > 1.6; }]] },

    /* 5. Draw piles */
    { part: 5, title: () => tr('Vos deux pioches'), spot: () => '#piles', enter: () => { MFUI.selected = null; },
      text: () => [tr("La Terre, en ocre, donne les rangs I et II, pour bâtir. Le Ciel, en bleu, donne les suivants, pour évoluer."), fill(tr("Une carte gratuite arrive toutes les {0} secondes, de la pioche que vous avez choisie : son cadre se dore en attendant."), CFG.cards.drawEvery)] },
    { part: 5, title: () => tr('Choisir sa pioche'), live: true, draws: true, allow: { pile: 'ciel' }, spot: (w) => (hand(w).next === 'ciel' ? null : '#ciel'),
      enter: (w, S) => { hand(w).next = 'terre'; S.had = hand(w).hand.length; },
      tick: (w, S) => { const c = hand(w); if (S.chosen) return; S.chosen = c.next === 'ciel'; c.drawT = S.chosen ? FIRST_DRAW : CFG.cards.drawEvery; },
      text: () => [touch() ? tr('Touchez le Ciel : son cadre devient doré.') : tr('Cliquez sur le Ciel : son cadre devient doré.'), tr("Désormais, chaque carte gratuite viendra du Ciel, et seulement du Ciel, jusqu'à ce que vous choisissiez la Terre.")],
      goals: () => [[tr('Choisir le Ciel'), (w, S) => !!S.chosen], [tr('Recevoir une carte'), (w, S) => hand(w).hand.length > S.had]] },
    { part: 5, title: () => tr('Acheter une carte'), allow: { draw: true }, spot: () => '#piles', tap: () => ['#buy-terre', '#buy-ciel'], gold: () => cardBuyCost(world.players.left), enter: (w, S) => { S.had = hand(w).bought; },
      text: () => [tr("Pressé ? Le bouton sous chaque pioche vend tout de suite une carte de cette pioche. Son prix monte à chaque achat.")],
      goals: () => [[tr('Acheter une carte'), (w, S) => hand(w).bought > S.had]] },
    { part: 5, title: () => tr('Main pleine'), allow: { card: (key) => idleCard(key), burn: true }, spot: () => (Cards3D.busy() ? '#burn' : '#hand'), tap: (w, S) => (Cards3D.busy() ? '#burn' : S.lent.length ? '#' + cardKey(S.lent[0]) : '#hand'),
      enter: (w, S) => { S.lent = lend(w); S.had = hand(w).hand.length; },
      text: () => [fill(tr("Votre main tient {0} cartes. Pleine, elle n'en reçoit plus aucune, ni gratuite ni achetée. Je vous en prête quelques-unes pour vous le montrer."), CFG.cards.handMax),
        fill(touch() ? tr("Pour libérer une place, touchez une carte inutile, puis « Rendre au destin ». Elle part à la défausse, et vous récupérez {0} % de son prix.") : tr("Pour libérer une place, faites un clic droit sur une carte inutile, ou cliquez dessus, puis sur « Rendre au destin ». Elle part à la défausse, et vous récupérez {0} % de son prix."), Math.round(CFG.cards.burnRefund * 100))],
      goals: () => [[tr('Rendre une carte au destin'), (w, S) => hand(w).hand.length < S.had]] },

    /* 6. The divine draw and the Lightning */
    { part: 6, title: () => tr('La pioche divine'), allow: { divine: true, lay: 0 }, spot: () => (DivineUI.holding() ? '.mfh-powers' : DivineUI.isOpen() ? boltCard(world) : laidFirst(world) ? null : '.mfh-draw'),
      from: () => (DivineUI.holding() ? 'left' : ''), tap: (w) => (DivineUI.holding() ? '.mfh-powers .is-empty' : DivineUI.isOpen() ? boltCard(w) : laidFirst(w) ? null : '.mfh-draw'),
      enter: (w) => { takeBack(w); MFUI.selected = null; hand(w).divine.t = Math.max(hand(w).divine.t, CFG.cards.divine.at[0]); },
      text: () => [fill(tr("Les pouvoirs divins ont leur propre pioche, à droite. Elle s'ouvre {0} fois par partie, et vous choisissez votre carte."), divineTimes('olympe').length), touch() ? tr("Touchez la pioche, puis la Foudre, puis un emplacement de l'autel.") : tr("Ouvrez la pioche, prenez la Foudre, et posez-la sur un emplacement de l'autel.")],
      goals: () => [[tr('Ouvrir la pioche divine'), (w) => DivineUI.isOpen() || laidFirst(w)], [tr('Poser la Foudre'), (w) => laidFirst(w)]] },
    { part: 6, title: () => tr('La Foudre de Zeus'), allow: { power: 0, cast: aimHelp }, no: () => tr('Visez les ennemis'),
      cam: () => ({ x: TROOP_X, zoom: 0.7 }), spot: () => (MFUI.divineMode === 0 ? null : '.mfh-power[data-id="0"]'), at: (w, S) => above(mid(S.foes), 4), pin: (w, S) => (MFUI.divineMode === 0 ? above(mid(S.foes), 4) : null),
      enter: (w, S) => { MFUI.selected = null; S.foes = troop(w, 'khe_bia', 6, TROOP_X, 30); w.players.left.powerCd[0] = 0; }, tick: (w, S) => { const p = w.players.left; if (!S.struck) p.faveur = faveurMax(p); S.struck = p.powerCd[0] > 0; },
      text: () => [touch() ? tr("Touchez la Foudre, puis le milieu du groupe.") : fill(tr("Choisissez la Foudre, ou la touche {0}, puis cliquez au milieu du groupe."), keyLabel(Keybinds.get('power' + (slotOf(world.players.left, 0) + 1)))), tr("Elle coûte de la Faveur, une réserve qui remonte toute seule.")],
      goals: () => [[tr('Foudroyer le groupe'), (w, S) => !!S.struck]] },
    { part: 6, title: () => tr('Le ciel répond'), live: true, allow: {}, text: () => [tr("Zeus vous prête sa Foudre pour cette bataille. Ensuite, il faudra la gagner.")],   // docs/20 ; the lesson on decks says how
      tick: (w, S) => { if (S.t > 3) hurry(units(w, 'right'), S.t + SLOW_FIGHT * 0.7); }, goals: () => [[tr('Achever les survivants'), (w, S) => S.t > READ_T && !units(w, 'right').length]] },

    /* 7. The battle */
    { part: 7, title: () => tr('À vous de jouer'), next: () => tr("À l'assaut"), cam: () => ({ x: MAP_W - 60, zoom: 0.8 }), pin: (w) => above(w.players.right.sanctuaire, 6),
      enter: (w) => { MFUI.selected = null; deal(w, LAST_HAND); }, text: () => [tr("Khemet se réveille : ses demeures produisent à leur tour. Mais Zeus a fissuré la Grande Pyramide."), fill(tr("Voici {0} or et de nouvelles cartes. Construisez, évoluez, foudroyez, et abattez-la."), GIFT)] },
    { part: 7, title: () => tr('Abattre la Grande Pyramide'), live: true, last: true, allow: true, enter: awake, cam: () => ({ x: 130, zoom: 1 }),
      text: (w, S) => [tip(w, S)], goals: () => [[tr('Détruire le Sanctuaire de Khemet'), (w) => w.state === 'over']] },
  ];
  /* Lesson on full hands: only a card that cannot be played now may be taken, so that none is spent by mistake. */
  function idleCard(key) { const p = world.players.left; return p.cards.hand.some((k) => cardKey(k) === key && !!cardBlocked(world, p, k)); }
  /* The Lightning is on the altar. */
  function laidFirst(w) { return w.players.left.unlocked[0]; }
  /* The Lightning, among the cards the divine pile offers. */
  function boltCard(w) { const k = hand(w).piles.divin.find((c) => c.ref === 0); return k ? `.mfh-offer [data-id="${k.uid}"]` : null; }
  /* Lightning of the lesson: near the group, the bolt goes to its middle (`g`, the point aimed at, is moved there). */
  function aimHelp(g, S) { const m = mid(S.foes); if (groundDist(m, g.x, g.y) > AIM_ROOM) return false; g.x = m.x; g.y = m.y; return true; }
  function evolveStep(rank, o) {
    const key = HOME + '.' + rank;
    return Object.assign({ part: 4, allow: { card: key }, gold: () => rankCost(rank), spot: () => (carrying() ? null : '#' + key), at: (w) => above(mine(w, HOME), 4), pin: (w) => (carrying() ? above(mine(w, HOME), 4) : null),
      goals: () => [[fill(tr('Monter le Gymnase au rang {0}'), rank), (w) => mine(w, HOME).rankNum >= rank]] }, o);
  }
  /* The place shown for a building: the nearest to x on this row that is free, with some room around it. The first dwelling may stand anywhere. */
  function freeSpot(w, id, x, y) {
    const free = (a, b) => canPlaceBuilding(w, w.players.left, id, a, b).ok;
    for (const row of [y, 132, 228]) for (let d = 0; d <= 120; d += 6) for (const a of [x - d, x + d]) if (free(a, row) && free(a - ROOM, row) && free(a + ROOM, row)) return { x: a, y: row, h: 1 };
    return { x: x, y: y, h: 1 };
  }
  const elite = (w) => units(w, 'left').find((u) => u.creatureId === HOME && u.rankNum >= 3);
  /* Last lesson: one piece of advice at a time, on what the player could do now. */
  function tip(w, S) {
    if (S.tip && S.t - S.tipT < TIP_T) return S.tip;
    const p = w.players.left, homes = w.buildings.filter((b) => !b.dead && b.side === 'left' && b.type === 'recruit'), foes = units(w, 'right');
    const ready = p.cards.hand.filter((k) => !cardBlocked(w, p, k)), canBuild = ready.some((k) => k.kind === 'lignee'), canRaise = ready.some((k) => k.kind === 'rang');
    const crowd = p.powerCd[0] <= 0 && p.faveur >= divineCost(p, 0) && foes.some((u) => foes.filter((o) => groundDist(o, u.x, u.y) <= powerDef(p, 0).radius).length >= 3);
    const list = [crowd && tr("La Foudre est prête, et des ennemis se serrent. Visez-les."),
      !ready.length && p.cards.hand.length >= CFG.cards.handMax && fill(tr("Main pleine : plus aucune carte n'arrive. Posez une carte inutile sur « Rendre au destin », vous récupérez {0} % de son prix."), Math.round(CFG.cards.burnRefund * 100)),
      canBuild && homes.length < 5 && tr("Vous avez de l'or : jouez une carte. Chaque demeure augmente aussi votre revenu."),
      canRaise && tr("Une de vos cartes peut élever un bâtiment. Glissez-la dessus."),
      canBuild && tr("Il vous reste de l'or. Ajoutez une lignée différente."),
      !ready.length && p.gold >= cardBuyCost(p) && p.cards.hand.length < CFG.cards.handMax && tr("Aucune carte à jouer ? Achetez-en une, sous une pioche."),
      !ready.length && p.gold >= CFG.powerUp.baseCost[1] && (touch() ? tr("De l'or en trop ? Touchez votre Sanctuaire : il renforce vos pouvoirs.") : tr("De l'or en trop ? Cliquez sur votre Sanctuaire : il renforce vos pouvoirs.")),
      tr("Vos créatures avancent. Suivez-les le long de la route."),
      touch() ? tr("Touchez une créature ou un bâtiment pour lire sa fiche.") : tr("Cliquez sur une créature ou un bâtiment pour lire sa fiche.")].filter(Boolean);
    const next = list.find((t) => t !== S.tip && t !== S.was) || list[0]; S.was = S.tip; S.tip = next; S.tipT = S.t;   // `was`: the last two are not repeated
    return S.tip;
  }

  /* --- Progress of the lesson --- */
  const esc = (s) => MFMenu.esc(s);
  let on = false, at = -1, S = null, fly = null, seen = -1;   // seen: the past step being read again, -1 for none
  let list = STEPS, brief = null;   // steps under way ; brief: { steps, sub, skip, done }, a short lesson in the middle of a match (js3d/harmony3d.js). It touches nothing but time, orders and the view
  const step = () => (on ? list[at] : null);
  const veiled = (s) => !s.goals;   // she speaks: the game takes no order
  const goalsOf = (s) => (s.goals ? s.goals() : []);
  const past = () => on && seen >= 0;
  function clearHands() { cancelPlacing(); if (Cards3D.busy()) Cards3D.cancel(); while (DivineUI.back()); MFUI.divineMode = null; MFUI.buildMenu = false; MFUI.toastT = 0; }
  /* One sheet back (-1) or forward (1) among those already seen ; no argument: back to the step under way. False when there is none that way. */
  function look(d) {
    if (!on || at < 0) return false;
    const i = d ? (past() ? seen : at) + d : at; if (i < 0 || i > at || (i === at && !past())) return false;
    if (!past()) clearHands();
    seen = i === at ? -1 : i; S.folded = false; Sound.select(); return true;
  }
  function go(i, w) {
    const s = list[at = i]; seen = -1; S = { t: 0, check: 0, done: [], flip: !!s.right && !tall(), folded: false };   // folded: her sheet is a small bar, until the next step
    clearHands(); if (!i) foldUsed = false;
    if (s.enter) s.enter(w, S);
    if (s.cam) { const c = s.cam(w); const low = window.innerHeight < 540, z = c.width || defaultZoom(window.innerWidth) * Math.max(c.zoom || 1, low ? LOW_SCREEN : window.innerHeight > window.innerWidth ? 1 : 0); fly = { x: c.width ? wx(c.x) : framedPanX(wx(c.x), z), z: low && c.y !== undefined ? wz(c.y) : 0, zoom: z, t: 0 }; }   // y: depth to look at on a low screen, where the dwellings slide under the top bar
  }
  function next() { if (on && !past() && at < list.length - 1) { Sound.select(); go(at + 1, world); } }
  function teach(o) { on = true; brief = o; list = o.steps; go(0, world); }
  function endBrief() { const b = brief; reset(false); MFUI.overHud = false; b.done(); }
  /* The player has seen enough: same reward as the end of the last lesson, then the main menu. */
  function leave() { if (!on) return; Sound.select(); if (brief) { endBrief(); return; } MFProgress.finishIntro(); reset(false); MFUI.overHud = false; MFUI.mode = world.fromCodex ? 'codex' : 'menu'; }
  function reset(start) { on = !!start; at = seen = -1; S = null; fly = null; brief = null; list = STEPS; shown = ''; }
  function flyOn(dt) {
    if (!fly) return;
    if (fly.set && !veiled(list[at]) && (Math.abs(panX - fly.set[0]) > 0.01 || Math.abs(zoom - fly.set[1]) > 0.01)) { fly = null; return; }   // the player took the view
    const k = 1 - Math.exp(-4.5 * dt); fly.t += dt;
    setZoom(zoom + (fly.zoom - zoom) * k); panX += (fly.x - panX) * k; panZ += (fly.z - panZ) * k; clampPan(); fitCamera(); fly.set = [panX, zoom];
    if (fly.t > FLY_T) fly = null;
  }
  /* Before the simulation, every frame of the match. Returns false when time must stand still. */
  function tick(w, dt) {
    if (!on) return true;
    if (at < 0) { w.players.left.lesson = true; openingHand(w); go(0, w); }   // `lesson`: the MAX button of the debug mode has no effect here (spellsDebug, sim.js)
    if (past()) return false;
    const s = list[at], p = w.players.left;
    flyOn(dt); S.t += dt;
    if (!brief) {
      if (s.gold && !S.check) p.gold = Math.max(p.gold, s.gold());
      if (!s.draws && !s.last) p.cards.drawT = CFG.cards.drawEvery;
      if (s.part < 6) p.cards.divine.t = 0;   // the divine pile waits for its lesson
    }
    if (s.tick) s.tick(w, S, dt);
    if (!brief) guard(w, !!s.last);
    if (s.goals && !s.last) {
      S.done = goalsOf(s).map(([, met], i) => S.done[i] || !!met(w, S));
      if (S.done.every(Boolean)) { if (!S.check) Sound.upgrade(); S.check += dt; if (S.check > CHECK_T) { if (at < list.length - 1) go(at + 1, w); else { endBrief(); return true; } } }
    }
    return !!list[at].live || !!S.struck || (!!brief && S.check > 0);   // the bolt falls at once
  }
  /* An order of the player: true (and says why) when the lesson does not accept it now. */
  function refuses(kind, arg) {
    const s = step(); if (s && past()) { refuse(tr("Reprenez d'abord la leçon en cours")); return true; }
    if (!s || s.allow === true) return false;
    const a = s.allow && s.allow[kind];
    if (!S.check && a != null && (a === true || a === arg || (typeof a === 'function' && a(arg, S)))) return false;
    refuse(s.no && kind === 'cast' ? s.no() : tr("Suivez d'abord la leçon d'Athéna")); return true;
  }
  /* Keys: true when the lesson used the key, or keeps it from the game. */
  function key(e) {
    const s = step(); if (!s) return false;
    const go_ = e.key === 'Enter' || e.key === ' ', way = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (past()) { if (!e.repeat && (go_ || way)) look(way); return true; }
    if (veiled(s) && way) { if (!e.repeat) look(way); return true; }   // while she only speaks, the arrows do not move the view
    if (veiled(s)) { if (go_ && !e.repeat) next(); return true; }
    if (s.free && e.key === 'Enter') { if (!e.repeat) next(); return true; }
    if (s.allow === true) return false;
    return e.code === Keybinds.get('sacrifice') || e.code === Keybinds.get('pauseProd') || (!!MFUI.selected && !!BUILDING_STAT_KEYS[e.key.toLowerCase()]);
  }

  /* --- On screen --- */
  const tall = () => window.innerWidth / window.innerHeight < 0.8, CLEAR = 30, COVERED = 0.15;   // CLEAR: px kept free around the target ; COVERED: part of a lit element her sheet may hide
  function uncover(s) {   // once per target: her sheet goes to the other side of the screen when it hides what the player must see
    const sel = (s.spot && s.spot(world, S)) || ''; if (fly || (S.check && !past()) || S.swapped === sel || S.folded) return;
    const r = els.say.getBoundingClientRect(), t = sel && box(sel);
    if (t && Math.max(0, Math.min(r.right, t.l + t.w) - Math.max(r.left, t.l)) * Math.max(0, Math.min(r.bottom, t.t + t.h) - Math.max(r.top, t.t)) > t.w * t.h * COVERED) { if (MFPanels.moved(els.say)) { MFPanels.home(els.say); return; } S.flip = !S.flip; S.swapped = sel; return; }
    const a = s.at ? s.at(world, S) : s.pin && s.pin(world, S); if (!a) return;
    const q = project(a.x, a.y, s.aloft ? a.h : 0);
    if (q.vis && q.x > r.left - CLEAR && q.x < r.right + CLEAR && q.y > r.top - CLEAR && q.y < r.bottom + CLEAR) { if (MFPanels.moved(els.say)) { MFPanels.home(els.say); return; } S.flip = !S.flip; S.swapped = sel; }
  }
  const ARROW = '<svg viewBox="0 0 40 48"><path d="M20 46L4 26H13V3H27V26H36Z"/></svg>';
  let root = null, els = {}, shown = '';
  function init() {
    root = document.createElement('div'); root.className = 'mft'; root.hidden = true;
    root.innerHTML = '<div class="mft-veil"></div><i class="mft-spot" aria-hidden="true"></i><i class="mft-pin" aria-hidden="true">' + ARROW + '</i><div class="mft-taps" aria-hidden="true"></div>'
      + '<section class="mft-say" role="dialog" aria-live="polite"></section>';
    const one = (c) => root.querySelector(c);
    els = { veil: one('.mft-veil'), spot: one('.mft-spot'), pin: one('.mft-pin'), taps: one('.mft-taps'), say: one('.mft-say') };
    root.addEventListener('mousedown', (e) => e.preventDefault());   // the keyboard stays with the game
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    root.addEventListener('pointerdown', () => Sound.resume());
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset.do; if (d === 'next') next(); else if (d === 'back') look(-1); else if (d === 'on') look(1); else if (d === 'resume') look(); else if (d === 'leave') { if (S.t > LEAVE_T) leave(); } else if (d === 'fold') fold(); else MFUI.mode = 'pause'; });
    for (const t of ['pointerover', 'pointerout']) els.say.addEventListener(t, () => { MFUI.overHud = t === 'pointerover'; MFUI.mx = MFUI.my = -9999; });
    for (const t of ['pointerdown', 'pointermove']) window.addEventListener(t, (e) => { finger = e.pointerType === 'touch'; }, true);
    document.body.appendChild(root);
  }
  let foldUsed = false;   // last lesson: the button that folds her sheet glows until the player uses it, to free the view for the battle
  const foldGlows = () => on && !brief && !past() && step().part === PARTS && !S.folded && !foldUsed;
  function fold() { if (foldGlows()) foldUsed = true; S.folded = !S.folded; Sound.select(); syncFold(); }
  function syncFold() {
    const b = els.say.querySelector('.mft-fold'), h = els.say.querySelector('header'); root.classList.toggle('is-folded', S.folded); if (!b) return; b.classList.toggle('is-hot', foldGlows());
    b.title = S.folded ? tr('Rouvrir la fiche') : tr('Réduire la fiche'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', String(!S.folded));
    if (S.folded) h.dataset.do = 'fold'; else delete h.dataset.do;   // the whole bar opens it again
  }
  const glue = (t) => t.replace(/ ([:;!?»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');   // French punctuation stays on its line
  const paragraph = (t) => (Array.isArray(t) ? `<p class="mft-${t[0]}">${esc(glue(t[1]))}</p>` : `<p>${esc(glue(t))}</p>`);
  /* Athena's sheet, also that of the lesson on decks. o: { sub, title, text, goals, next, links: [[action, label]], fold, close, board, back, past } ; back: there is a sheet before ; past: a sheet read again */
  const CROSS = 'M6 6L18 18M18 6L6 18', BARS = 'M8 5V19M16 5V19', TURN = { back: 'M15 5L8 12L15 19', on: 'M9 5L16 12L9 19' };
  const turn = (act, label, off) => `<button type="button" data-do="${act}" title="${esc(label)}" aria-label="${esc(label)}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TURN[act]}"/></svg></button>`;
  function sheet(o) {
    return `<header><img src="${o.face || 'assets/ui/menus/athena.jpg'}" alt=""><div><small>${esc(o.past ? tr('Relecture') : o.who || tr('Athéna'))} · ${esc(o.sub)}</small><h2>${esc(o.title)}</h2></div>`
      + (!o.fold ? '' : '<button type="button" class="mft-fold" data-do="fold"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15L12 8L19 15"/></svg></button>')
      + `<button type="button" class="mft-pause" data-do="${o.close ? 'quit' : 'pause'}" aria-label="${esc(o.close ? tr('Quitter la leçon') : tr('Pause'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${o.close ? CROSS : BARS}"/></svg></button></header>`
      + (o.board || '') + `<div class="mft-text">${o.text.map(paragraph).join('')}</div>`
      + (o.goals ? `<ul class="mft-goals">${o.goals.map(([label]) => `<li${o.past ? ' class="is-done"' : ''}>${esc(label)}</li>`).join('')}</ul>` : '')
      + `<footer>${o.back || o.past ? `<nav class="mft-turn">${turn('back', tr('Fiche précédente'), !o.back)}${o.past ? turn('on', tr('Fiche suivante')) : ''}</nav>` : ''}<div>${(o.past ? [] : o.links).map(([act, label]) => `<button type="button" class="mft-leave" data-do="${act}">${esc(label)}</button>`).join('')}</div>${o.past ? `<button type="button" class="mft-next" data-do="resume">${esc(tr('Reprendre'))}</button>` : o.next ? `<button type="button" class="mft-next" data-do="next">${esc(o.next)}</button>` : ''}</footer>`;
  }
  function render(s) {
    els.say.innerHTML = sheet({ sub: brief ? brief.sub() : fill(tr('Leçon {0} sur {1}'), s.part, PARTS), title: s.title(), text: s.text(world, S), goals: s.goals && goalsOf(s), next: !s.goals || s.free ? (s.next ? s.next() : tr('Continuer')) : '',
      links: [['leave', brief ? brief.skip() : tr("Terminer l'introduction")]], fold: !s.wide, board: s.board && s.board(), back: (past() ? seen : at) > 0, past: past() });
    root.classList.toggle('is-wide', !!s.wide); root.classList.toggle('is-veiled', past() || veiled(s));
    syncFold();
    els.say.style.animation = 'none'; void els.say.offsetWidth; els.say.style.animation = '';
  }
  function box(sel, within, first) {   // the elements found (or only the first in sight), as one rectangle kept on the screen
    let r = sel[0] === '#' ? Cards3D.rect(sel.slice(1)) : null;
    if (sel[0] !== '#') document.querySelectorAll(sel.split(',').map((one) => (within || '.mfh ') + one).join()).forEach((e) => { const b = e.getBoundingClientRect(); if (!b.width || (r && first)) return; r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
    if (!r) return null;
    const m = 8, l = Math.max(4, r.l - m), t = Math.max(4, r.t - m);
    return { l: l, t: t, w: Math.min(window.innerWidth - 4, r.r + m) - l, h: Math.min(window.innerHeight - 4, r.b + m) - t };
  }
  /* The card under the pointer grows out of the hand: the frame, and the shade around it, pass behind it. */
  function behind(sel, r) {
    const c = Cards3D.rect('read'); if (!c || sel === '#' + Cards3D.readKey()) return '';
    const far = 9999, x = [c.l - r.l, c.r - r.l].map((v) => v.toFixed(1) + 'px'), y = [c.t - r.t, c.b - r.t].map((v) => v.toFixed(1) + 'px');
    return `;clip-path:polygon(evenodd,-${far}px -${far}px,${far}px -${far}px,${far}px ${far}px,-${far}px ${far}px,-${far}px -${far}px,${x[0]} ${y[0]},${x[1]} ${y[0]},${x[1]} ${y[1]},${x[0]} ${y[1]},${x[0]} ${y[0]})`;
  }
  /* The small arrows on the buttons to press, also those of the lesson on decks. Each stands on the side of its button where it fits, clear of her sheet; its tip touches the ring of light. */
  const TAP = { w: 36, len: 54 }, SIDES = { top: 0, bottom: 180, right: 90, left: -90 };   // px, as in tutorial.css, bounce included ; degrees
  function tapSpot(t, side) {   // the tip, and the room the arrow takes
    const cx = t.l + t.w / 2, cy = t.t + t.h / 2, h = TAP.w / 2, L = TAP.len, r = t.l + t.w, b = t.t + t.h;
    if (side === 'top') return { x: cx, y: t.t, l: cx - h, t: t.t - L, r: cx + h, b: t.t };
    if (side === 'bottom') return { x: cx, y: b, l: cx - h, t: b, r: cx + h, b: b + L };
    if (side === 'left') return { x: t.l, y: cy, l: t.l - L, t: cy - h, r: t.l, b: cy + h };
    return { x: r, y: cy, l: r, t: cy - h, r: r + L, b: cy + h };
  }
  function tapSide(t, sheet, from) {
    const order = [typeof from === 'function' ? from() : from, 'top', 'bottom', 'right', 'left'].filter(Boolean);
    const fits = (s) => { const a = tapSpot(t, s); return a.l >= 0 && a.t >= 0 && a.r <= window.innerWidth && a.b <= window.innerHeight; };
    const clear = (s) => { const a = tapSpot(t, s); return !sheet || a.r <= sheet.left || a.l >= sheet.right || a.b <= sheet.top || a.t >= sheet.bottom; };
    return order.find((s) => fits(s) && clear(s)) || order.find(fits) || order[0];
  }
  function point(layer, sel, within, say, from) {
    const targets = (Array.isArray(sel) ? sel : [sel]).map((one) => one && box(one, within, true)).filter((t) => t && t.w > 0 && t.h > 0), sheet = targets.length ? say.getBoundingClientRect() : null;
    while (layer.childElementCount < targets.length) layer.insertAdjacentHTML('beforeend', '<i class="mft-tap">' + ARROW + '</i>');
    for (let i = 0; i < layer.childElementCount; i++) {
      const el = layer.children[i], t = targets[i]; if (el.hidden === !!t) el.hidden = !t; if (!t) continue;
      const side = tapSide(t, sheet, from), a = tapSpot(t, side); el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${SIDES[side]}deg)`;
    }
  }
  /* What the arrows of a step show: nothing when she only speaks. */
  const tapOf = (s, spot, ...a) => (!s.goals ? null : s.tap ? s.tap(...a) : spot);
  function sync() {   // after the HUD, every frame
    const old = past(), s = MFUI.mode === 'play' && modelsReady() ? (old ? list[seen] : step()) : null;
    document.body.classList.toggle('is-lesson', !!s);
    if (root.hidden === !!s) root.hidden = !s;
    if (!s) return;
    const sig = at + '|' + seen + '|' + MFI18N.getLang() + '|' + touch();
    if (sig !== shown) { shown = sig; render(s); }
    if (s.last) { const t = tip(world, S), p = els.say.querySelector('.mft-text p'); if (p.textContent !== glue(t)) p.textContent = glue(t); }
    root.classList.toggle('is-flip', S.flip); if (!old || !s.goals) uncover(s); root.classList.toggle('is-flip', S.flip);   // measured on this step's side
    els.say.querySelectorAll('.mft-goals li').forEach((li, i) => li.classList.toggle('is-done', old || !!S.done[i]));
    const show = old ? !s.goals : !S.check;   // a gesture already made has nothing left to show
    const lit = s.spot && show ? s.spot(world, S) : null, r = lit ? box(lit) : null;
    els.spot.hidden = !r; point(els.taps, old || S.check ? null : tapOf(s, lit, world, S), '', els.say, s.from);
    if (r) els.spot.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px` + behind(lit, r);
    const a = s.pin && show ? s.pin(world, S) : null, q = a && project(a.x, a.y, a.h);
    els.pin.hidden = !(q && q.vis);
    if (q) els.pin.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
  }

  return {
    init: init, reset: reset, tick: tick, sync: sync, refuses: refuses, key: key,
    active: () => on, sheet: sheet, box: box, point: point, tapOf: tapOf, touch: touch,
    leave: leave, brief: teach, look: look,
    holdsCamera: () => on && (past() || veiled(list[Math.max(0, at)])),
    aiSleeps: () => on && !brief,
    // For the tests and the capture tools
    tapSpot: tapSpot, tapSide: tapSide, STEPS: STEPS, camp: camp, troop: troop, awake: awake, guard: guard, step: () => at, seen: () => seen, jump: (i) => go(i, world),
  };
})();
