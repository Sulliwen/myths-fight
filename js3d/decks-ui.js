/* =====================================================================
 * Myths Fight 3D — decks-ui.js
 * Three menu screens: the player's decks, their collection, and the fortune teller, who gives the cards (docs/07 « Écrans de menu »). Rules and storage: js/decks.js.
 * js/menu-ui.js shows them (MFMenu) and sends here every action whose name starts with 'deck-', 'col-' or 'lot-', then redraws.
 * ===================================================================== */
const MFDeckUI = (function () {
  const ART = 'assets/ui/menus/', NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const TIER = [0, 1, 1, 2, 2, 3, 3, 4];   // colour of a rank in the table ; the look of a card comes from js3d/card-face.js
  const sky = () => MFDecks.cur().faction;   // pantheon on screen, the same in the three screens
  const skyOf = (c) => (c.kind === 'influence' ? INFLUENCES[c.ref].from : !hasRank(c) ? sky() : BUILDING_DEFS[c.ref].faction);   // cards just obtained may come from another one
  const EXTRAS = 'autres', RELICS = 'artefacts', SWAYS = 'influences', KINDS = [EXTRAS, RELICS, SWAYS];   // tabs of the powers, of the artefacts, and of the boons and banes: KINDS, all that is not a lineage
  let tab = '', want = '', ask = '', said = 0, lack = 0;   // lack: embers missing for what the player has just tried to buy ; want: lineage named for a lot ; ask: closed sky chosen, to be bought
  let step = '', going = '', held = null, pack = -1, deal = false, spread = false, turning = false;   // fortune teller: what lies on her table: '' (the packs), 'skies', 'lineages' ; sky card rising ; lot paid for, not shown yet: { keys, known: lineages known before it, ref: the one named } ; pack taken ; cards to deal, packs to shuffle at the next drawing ; cards of a lot to turn over
  let spot = '';   // card of the deck screen whose sheet is open
  let part = 0;   // first lesson on decks: how much of the screen is shown, from 1 (where the deck is) to 5 (the table) ; 0: all of it
  const partly = () => (part ? ' is-part at-' + part : '');
  const has = (topic) => MFProgress.told(topic);   // a part of these screens the player has been shown (js/progress.js) ; the others are left out
  const toLots = (cls) => (has('lots') ? btn('deck-lots', '', tr('Cartomancienne'), cls || (MFCollection.freeSky() ? 'has-dot' : '')) : '');
  let shelf = 'creatures';   // of the collection: 'creatures' (towers included), 'lignees', 'pouvoirs', 'artefacts', 'influences'
  let picked = '', fresh = [];   // card chosen in the collection ; cards just obtained
  let laid = [], settled = false, stored = 0;   // cards of a lot on the fortune teller's table, '' once picked up ; all face up ; picked up during this visit

  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v);
  const img = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="" draggable="false" decoding="sync">`;
  const icon = (ref) => `assets/ui/build-icons/${ref}.png`;
  const portrait = CardFace.portrait;
  // Short name of a lineage, for tabs and table.
  const isTower = (ref) => BUILDING_DEFS[ref].type === 'tower';
  const lineage = (ref) => (isTower(ref) ? tr('Tours') : {
    oly_hoplite: tr('Phalange'), oly_chasseur: tr('Chasseresses'), oly_limier: tr('Molosses'), oly_serpent: tr('Serpents'), oly_geant: tr('Cyclopes'), oly_gorgone: tr('Gorgones'),
    khe_bia: tr('Légion'), khe_serpopard: tr('Serpopards'), khe_chacal: tr('Chacals'), khe_scorpion: tr('Scorpions'), khe_serpent: tr('Serpents'), khe_sobek: tr('Crocodiles'), khe_aigle: tr('Faucons'),
    asg_berserker: tr('Berserkers'), asg_loup: tr('Loups'), asg_geant: tr('Géants'), asg_valkyrie: tr('Valkyries'), asg_draugr: tr('Draugar'), asg_serpent: tr('Serpents'),
    sva_naga: tr('Nagas'), sva_garuda: tr('Oiseaux'), sva_rakshasa: tr('Rakshasas'), sva_vanara: tr('Vanaras'), sva_elephant: tr('Éléphants'), sva_gandharva: tr('Gandharvas'),
  }[ref] || BUILDING_DEFS[ref].nom);
  /* Choice of the pantheon, in the header of the three screens, once there are two. */
  const people = (id) => fill(tr('{0}. {1}'), tr(FACTIONS[id].specialty.nom), specialtyText(id));   // its specialty (docs/05)
  const skies = () => { const l = MFCollection.skies(); return l.length < 2 ? '' : `<div class="mfd-skies" role="group" aria-label="${esc(tr('Peuple'))}">${l.map((id) => `<button type="button" data-act="deck-sky" data-id="${id}" aria-pressed="${id === sky()}" aria-label="${esc(FACTIONS[id].nom)}" title="${esc(FACTIONS[id].nom + ' · ' + people(id))}">${img(ART + 'card-' + id + '.jpg')}</button>`).join('')}</div>`; };
  const lineages = (d) => FACTIONS[d.faction].lineages.map((l) => l.creatureId).concat(towersOf(d.faction));   // one tab, one row: the tower too
  const total = (d) => { const t = MFDecks.count(d); return t.terre + t.ciel; };
  const btn = (act, id, label, cls, off) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-act="${act}" data-id="${id}"${off ? ' aria-disabled="true"' : ''}>${esc(label)}</button>`;
  const toTrials = () => (MFProgress.unlocked('defi') ? btn('deck-trials', '', tr('Défi des dieux')) : `<small>${esc(tr("Terminez une partie dans L'Arène"))}</small>`);   // where a power is won, or how to get there
  /* A pantheon without any power yet: where they are won, said on the shelf of the powers and under the table of the creatures (docs/07). */
  const powersShown = () => has('pouvoirs') || MFProgress.unlocked('defi');
  /* The artefacts still to come: they will be won in quests, not in the game yet (docs/17). Face down, they fill the places of a deck. */
  const MYTHS = { olympe: () => tr("la Toison d'or, les douze travaux d'Héraclès"), khemet: () => tr("Isis et les morceaux d'Osiris, le voyage de Rê dans la nuit"), asgard: () => tr("le marteau volé de Thor, l'or du dragon Fáfnir"), svarga: () => tr('le barattage de la mer de lait, la délivrance de Sita') };
  const questText = (F) => fill(tr('Les artefacts se gagneront dans des quêtes mythologiques : {0}. Ces quêtes arrivent prochainement.'), MYTHS[F]());
  const toCome = (F) => Array.from({ length: Math.max(0, DECK_RULES.artefacts - artefactsFor(F).length) }, (_, i) => ({ key: 'quete.' + (i + 1), kind: 'artefact', quest: true }));
  /* Boons and banes: some pantheons have none yet. In a deck, from the first one obtained ; in the collection, face down before that, so that one learns where they come from. */
  const swaysShown = () => influencesFor(sky()).length > 0 && (has('influences') || influencesFor(sky()).some((id) => MFCollection.copies('influence.' + id, sky()) > 0));
  const swaysShelf = () => swaysShown() || (influencesFor(sky()).length > 0 && has('lots'));
  const noArtefact = () => !cardsOf(sky()).some((c) => c.kind === 'artefact' && MFCollection.copies(c.key, sky()) > 0);
  const relicsShown = () => has('artefacts') || (MFProgress.unlocked('defi') && noArtefact());
  const noPower = () => (!powersShown() || cardsOf(sky()).some((c) => c.kind === 'pouvoir' && MFCollection.copies(c.key, sky()) > 0) ? '' : `<p class="mfd-nopower"><span><b>${esc(tr("Aucun pouvoir divin pour l'instant."))}</b> ${esc(tr('Affrontez les dieux de ce peuple pour gagner les leurs.'))}</span>${toTrials()}</p>`);

  /* Choice of the order of the cards, kept from one visit to the next (MFSettings). Keys 1, 2, 3...: see sortKey (js/menu-ui.js). */
  const sortOf = (key) => (DeckLesson.learning() ? 'lignee' : MFSettings.get(key));   // the lesson speaks of lineages
  const sortBy = (key, act, choices) => `<div class="mfd-sort" role="group" aria-label="${esc(tr('Trier par'))}"><span aria-hidden="true">${esc(tr('Trier par'))}</span>${choices.map(([id, name], i) => `<button type="button" data-act="${act}" data-id="${id}" aria-pressed="${sortOf(key) === id}" aria-keyshortcuts="${i + 1}">${esc(name)}</button>`).join('')}</div>`;
  const deckSort = () => sortBy('deckSort', 'deck-sort', [['lignee', tr('Lignée')], ['rang', tr('Rang')]]);
  const byRank = () => sortOf('deckSort') === 'rang';

  /* --- Decks --- */
  /* Tab of a deck. A double click on the name of a deck turns its tab into a field, to be typed over in place: Enter or a click elsewhere keeps the new name, Escape the old one. */
  const TWICE_MS = 450;
  /* On a phone held upright, the cards are under the table: what it has just chosen comes into view. */
  const toBench = () => setTimeout(() => { const el = window.innerWidth / window.innerHeight < 0.8 && document.querySelector('.mfd-bench'); if (el) el.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); }, 60);
  let naming = false, was = '', tapped = { id: '', at: 0 };
  /* Painted signs of these screens (docs/07 « Icônes peintes »). */
  const SIGN = { terre: paintIcon('earth'), ciel: paintIcon('sky'), divin: paintIcon('divine'), creatures: paintIcon('creatures'), lignees: paintIcon('lines'), pouvoirs: paintIcon('powers'), artefacts: paintIcon('relics'), influences: paintIcon('slowed'), points: paintIcon('points'), mastery: paintIcon('mastery'), unite: paintIcon('unite'), burn: paintIcon('burn'), owned: paintIcon('owned'), inDeck: paintIcon('inDeck'), spare: paintIcon('spare'), lesson: paintIcon('lesson') };
  /* A set of decks: three cards, and the arrow that turns them. */
  const SET_SIGN = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3.5" y="11" width="12" height="17" rx="2" fill="currentColor"/><path d="M8.5 7.5h10a2 2 0 0 1 2 2V24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M14 3.5h9.5a2 2 0 0 1 2 2V12M29.5 17.5c.5 5-2 8.5-6.5 10.200M27 30l-4.400-2.200L24.800 23.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let kit = false;   // the set is open, in the place of the cards
  const placeOf = (d) => { const t = MFDecks.set(); return t ? t.decks.indexOf(d) + 1 : 0; };
  const setTip = () => { const t = MFDecks.set(); return tr('Set de decks') + ' : ' + (t ? t.decks.map((d) => MFDecks.title(d)).join(' → ') : tr('aucun, un seul deck joué')); };
  const width = (name) => Math.max(5, name.length);
  function deckTab(k, i) {
    const n = total(k) === 40 ? '' : `<span>${total(k)}/40</span>`, nth = placeOf(k) ? `<i class="mfd-nth" title="${esc(fill(tr('Deck {0} du set'), placeOf(k)))}">${placeOf(k)}</i>` : '', v = k.name && MFDecks.title(k), on = i === MFDecks.index();
    return on && naming ? `<label class="mfd-naming"><input type="text" class="mfd-name" data-act="deck-name" data-id="tab" size="${width(v)}" maxlength="${DECK_RULES.nameMax}" spellcheck="false" autocomplete="off" aria-label="${esc(tr('Nom du deck'))}" value="${esc(v)}">${n}</label>`
      : `<button type="button" data-act="deck-pick" data-id="${i}" aria-pressed="${on}" title="${esc(tr('Double-cliquez sur le nom pour le changer'))}">${nth}<b>${esc(MFDecks.title(k))}</b>${n}</button>`;
  }
  /* The field of a tab is left: only this tab is drawn again, so that a click on another button is not lost. */
  function named(el, undo) {
    naming = false; if (undo) { MFDecks.rename(was); MFMenu.refresh(); return; }
    const l = el.closest('.mfd-naming'); if (l && l.isConnected) l.outerHTML = deckTab(MFDecks.cur(), MFDecks.index());
  }
  function rankOf(c) { return hasRank(c) ? c.rank || 1 : 0; }
  function nameOf(c, faction) {
    return c.kind === 'pouvoir' ? FACTIONS[faction].powers[c.ref].nom : c.kind === 'artefact' ? ARTEFACTS[c.ref].nom : c.kind === 'influence' ? INFLUENCES[c.ref].nom : isTower(c.ref) ? towerIdentity(c.ref, rankOf(c)).nom : creatureName(BUILDING_DEFS[c.ref].creatureId, rankOf(c));
  }
  const fullName = (c, faction) => nameOf(c, faction) + (rankOf(c) ? ' ' + NUMERALS[rankOf(c)] : '');
  const kindOf = CardFace.cssOf;
  /* Rank written on a card: that of a building or creature, or that of a power whose wonder has several (docs/18). */
  const markOf = (c, faction) => (c.kind === 'pouvoir' && wonderRanks(faction, wonderOf(faction, c.ref)).length > 1 ? powerRank(FACTIONS[faction].powers[c.ref]) : rankOf(c));
  const artOf = (c, faction) => (c.kind === 'pouvoir' ? powerArt(FACTIONS[faction].powers[c.ref]) : c.kind === 'artefact' ? artefactArt(c.ref) : c.kind === 'influence' ? influenceArt(c.ref) : portrait(c.ref, rankOf(c)));
  /* Level of a card, once it is more than the first. */
  const levelOf = (key) => (RANK_KEY.test(key) ? MFCollection.level(key) : MFCollection.grown(key, sky()).level);
  const chip = (key) => (levelOf(key) > 1 ? `<em class="mfd-lvl">${esc(fill(tr('Niv. {0}'), levelOf(key)))}</em>` : '');
  /* --- The deck screen (docs/07 « Decks »). Three places, always the same: on the left the whole deck, in a table which is also the only way to move around ; then the cards of what is chosen there, on one row ; under them the sheet of the chosen card. */
  const seen = (d, c) => !c.quest && (MFDecks.copies(d, c.key) > 0 || MFCollection.owned(c.key, d.faction) > 0 || MFCollection.known(c.key, d.faction));   // face up, as in the Codex
  const placed = (d, key) => Object.values(MFDecks.points(d, key)).reduce((a, b) => a + b, 0);
  /* One card and its − and +. Dimmed when the deck has none ; one edge of paper under it for each further copy. */
  function slot(d, c) {
    const n = MFDecks.copies(d, c.key), own = MFCollection.owned(c.key, d.faction), may = MFDecks.keeps(d, c.key), room = Math.max(MFDecks.free(d, c.key), Math.min(n, may)), rank = rankOf(c), on = c.key === spot, up = seen(d, c), pts = rank && n ? placed(d, c.key) : 0;
    const full = up ? fullName(c, d.faction) : tr('Carte à découvrir') + (rank ? ' ' + NUMERALS[rank] : ''), why = MFDecks.refusal(c.key);
    const step = (by, sign, label, off) => `<button type="button" data-act="deck-step" data-id="${c.key}/${by}" aria-label="${esc(fill(label, full))}"${off ? ' aria-disabled="true"' : ''}>${sign}</button>`;
    const face = up ? `<span class="mfd-pic">${img(artOf(c, d.faction))}${markOf(c, d.faction) ? `<i>${NUMERALS[markOf(c, d.faction)]}</i>` : ''}${chip(c.key)}${pts ? `<em class="mfd-pts">+${pts}</em>` : ''}</span><b class="is-long">${esc(nameOf(c, d.faction))}</b>` : img(ART + 'card-dos.jpg');
    return `<div class="mfd-slot${n ? ' is-in' : ''}" style="--more:${Math.min(4, Math.max(0, n - 1))}"><button type="button" class="mfd-card ${up ? kindOf(c) : 'is-back'}" data-act="deck-spot" data-id="${c.key}" aria-pressed="${on}" aria-label="${esc(full)}">${face}</button>`
      + (up ? `<div class="mfd-step">${step(-1, '−', tr('Retirer une carte : {0}'), !n)}<span${n > may ? ' class="is-over"' : ''} title="${esc(why === 'divine' && !n ? tr('Une seule carte de rang VII par deck') : why === 'before' ? tr('Ajoutez d’abord le rang précédent') : why === 'powers' ? fill(tr('La pioche divine compte {0} cartes au plus'), divineRoom(d.faction)) : why === 'relics' ? fill(tr('Un deck compte {0} artefacts au plus'), DECK_RULES.artefacts) : why === 'sways' ? fill(tr('Un deck compte {0} Bienfaits et Fléaux au plus'), DECK_RULES.influences) : why === 'set' ? fill(tr('Vos {0} exemplaires sont déjà pris : une carte ne sert que dans un deck du set.'), own) : fill(tr('Dans ce deck : {0}. Dans votre collection : {1}.'), n, own))}"><strong>${n}</strong><small> / ${Math.min(room, c.max)}</small></span>${step(1, '+', tr('Ajouter une carte : {0}'), !!why)}</div>`
        : `<div class="mfd-step is-none" aria-hidden="true">${rank ? NUMERALS[rank] : ''}</div>`) + '</div>';
  }
  function reach(d, ref) {
    const c = MFDecks.chain(d, ref);
    if (isTower(ref)) return c.gap === 1 ? tr('Sans carte de rang I, aucune tour à construire.') : c.gap ? fill(tr('Tours bloquées au rang {0} : il manque la carte {1}.'), NUMERALS[c.top], NUMERALS[c.gap])
      : c.top ? fill(tr("Vos tours montent jusqu'au rang {0}."), NUMERALS[c.top]) : tr('Aucune carte de tour dans le deck.');
    if (!c.top && !c.gap && !MFCollection.discovered(ref)) return tr('Lignée à découvrir chez la Cartomancienne.');
    if (c.gap === 1) return tr('Sans carte de rang I, aucune demeure à construire.');
    if (c.gap) return fill(tr('Demeures bloquées au rang {0} : il manque la carte {1}.'), NUMERALS[c.top], NUMERALS[c.gap]);
    return c.top ? fill(tr("Ses demeures montent jusqu'au rang {0}."), NUMERALS[c.top]) : tr('Aucune carte de cette lignée dans le deck.');
  }
  /* Same signs as on the sheet of a building (js3d/hud-ui.js). */
  const statNames = () => ({ hp: tr('PV'), dmg: tr('Dégâts'), atkSpeed: tr('Cadence'), range: tr('Portée'), speed: tr('Vitesse'), vision: tr('Vision') });
  /* What a creature or a tower of this card has in a match, with its points. */
  function statsOf(d, c) {
    const p = MFDecks.points(d, c.key), up = {}; for (const k of statsOfRef(c.ref)) up[k] = (STAT_POINTS.base[k] || 0) + (p[k] || 0);
    return isTower(c.ref) ? towerStats(c.ref, rankOf(c), up) : boostStats(computeStats(BUILDING_DEFS[c.ref].creatureId, rankOf(c)), up);
  }
  const figure = (k, v) => (k === 'atkSpeed' ? fill(tr('{0} /s'), v.toLocaleString(MFI18N.getLang(), { maximumFractionDigits: 2 })) : num(Math.round(v)));
  /* The points of the deck (docs/17), placed on the chosen card. */
  function pointsHtml(d, c) {
    const n = MFDecks.copies(d, c.key), p = MFDecks.points(d, c.key), left = MFDecks.unplaced(d), room = MFDecks.room(d, c.key), N = STAT_POINTS.each, names = statNames(), st = statsOf(d, c), level = MFCollection.level(c.key), got = placed(d, c.key);
    const why = !n ? tr('Ajoutez cette carte au deck pour lui donner des points.') : got >= level ? fill(tr('Cette carte est de niveau {0} : elle ne peut pas recevoir plus de points.'), level)
      : !left ? tr('Tous les points du deck sont placés. Retirez-en à une autre carte pour en donner à celle-ci.') : glue(fill(tr('Points à partager entre toutes les cartes du deck : {0}. Chacun ajoute {1} %.'), left, Math.round(CFG.statUpgrade.step * 100)));
    const step = (k, by, sign, label, off) => `<button type="button" data-act="deck-point" data-id="${c.key}/${k}/${by}" aria-label="${esc(fill(label, names[k]))}"${off ? ' aria-disabled="true"' : ''}>${sign}</button>`;
    if (!has('points')) return `<div class="mfd-points is-idle"><ul>${statsOfRef(c.ref).map((k) => `<li>${statIcon(k)}<b>${esc(names[k])}</b><strong>${esc(figure(k, st[k]))}</strong></li>`).join('')}</ul></div>`;
    return `<div class="mfd-points${n ? '' : ' is-idle'}"><h4><span>${SIGN.points}${esc(tr('Points de cette carte'))}</span>${n ? `<em>${esc(fill(tr('{0} sur {1}'), got, level))}</em>` : ''}</h4><ul>`
      + statsOfRef(c.ref).map((k) => `<li>${statIcon(k)}<b>${esc(names[k])}</b><strong${p[k] ? ' class="is-up"' : ''}>${esc(figure(k, st[k]))}</strong>${n ? `${step(k, -1, '−', tr('Retirer un point : {0}'), !p[k])}<i role="img" aria-label="${esc(fill(tr('{0} sur {1}'), p[k] || 0, N))}">${Array.from({ length: N }, (_, i) => `<u${i < (p[k] || 0) ? ' class="is-on"' : ''}></u>`).join('')}</i>${step(k, 1, '+', tr('Ajouter un point : {0}'), room < 1 || p[k] >= N)}` : ''}</li>`).join('')
      + `</ul><p>${esc(why)}</p></div>`;
  }
  // What an artefact does, and which lineages of this pantheon can carry it.
  function ruleHtml(c, faction) {
    const [, gain, rule] = artefactText(c.ref), kin = FACTIONS[faction].lineages.filter((L) => canCarry(c.ref, L.creatureId)).map((L) => lineage(L.creatureId));
    return `<p><b>${esc(gain)}</b></p><p>${esc(rule)}</p><p>${esc(fill(tr('Peut le porter : {0}.'), kin.join(MFI18N.comma())))}</p>`;
  }
  /* What a boon or a bane does at each level of its card, and its rules (docs/18). */
  const swayPlay = (c) => fill(tr('{0} Pour {1} or, puis la carte part à la défausse.'), influenceText(c.ref, 1)[0] + '.', CFG.cards.influence.cost);
  const swayHtml = (c) => INFLUENCES[c.ref].levels.map((_, i) => `<p><b>${esc(fill(tr('Niveau {0}'), i + 1))}</b> ${esc(influenceText(c.ref, i + 1)[1])}</p>`).join('');
  const swayRule = (c) => `<p>${esc(INFLUENCES[c.ref].bane ? fill(tr('Aux rangs {0} et {1}, il dure deux fois moins longtemps. Ensuite, la demeure est protégée {2} s.'), NUMERALS[CFG.cards.influence.highRank], NUMERALS[7], CFG.cards.influence.ward) : tr('Posé sur une demeure frappée par un Fléau, il l’efface.'))}</p>`;
  /* What a higher level of the card of a power, or one more copy of an artefact, brings (docs/18). */
  function moreHtml(c, faction) {
    const pw = c.kind === 'pouvoir' && FACTIONS[faction].powers[c.ref], cut = Math.round(CFG.cards.powerLevel * 100);
    const say = pw ? fill(pw.mode === 'toggle' && !pw.cooldown ? tr('Carte de niveau 2 : {0} % de Faveur en moins. De niveau 3 : {1} %.') : tr('Carte de niveau 2 : {0} % de Faveur et de recharge en moins. De niveau 3 : {1} %.'), cut, cut * 2)
      : FACTIONS[faction].lineages.filter((L) => canCarry(c.ref, L.creatureId)).length > 1 ? tr('Un exemplaire de plus équipe une autre lignée.') : tr('Une seule lignée peut le porter : un exemplaire de plus sert si sa demeure tombe.');
    return `<p>${esc(glue(say))}</p>`;
  }
  /* The level of such a card: how far it is, how it grows, what the next one gives. */
  function growth(c, faction) {
    const g = MFCollection.grown(c.key, faction), N = PLAYED_CARD.levels.length, C = LINEAGE_CARD;
    return `<div class="mfl-level"><div class="mfd-pips" role="img" aria-label="${esc(fill(tr('Niveau {0} sur {1}'), g.level, N))}">${pips(g.level, N)}</div><p><b>${esc(fill(tr('Niveau {0}'), g.level))}</b>${c.kind !== 'artefact' ? '' : ' ' + esc(g.level > 1 ? fill(tr('{0} exemplaires dans un deck'), g.level) : tr('1 exemplaire dans un deck'))}</p>`
      + (g.need ? `<i class="mfl-bar" style="--k:${(g.into / g.need).toFixed(3)}"></i><small>${SIGN.mastery}${esc(fill(tr('Maîtrise : {0} sur {1}'), g.into, g.need))}. ${esc(fill(tr('Victoire +{0}, défaite après {1} minutes +{2}, si la carte a été posée.'), C.win, C.after / 60, C.loss))}</small>` : `<small>${esc(tr('Le plus haut niveau.'))}</small>`) + `</div><div class="mfd-more"><h4>${esc(c.kind !== 'artefact' ? tr('Ce que donnent les niveaux de la carte') : tr('Un exemplaire de plus par niveau'))}</h4>${c.kind === 'influence' ? swayHtml(c) : moreHtml(c, faction)}</div>`;
  }
  const pips = (n, of) => Array.from({ length: of }, (_, i) => `<u${i < n ? ' class="is-on"' : ''}></u>`).join('');
  /* The sheet of the chosen card. */
  function sheetOf(name, sub, text, more, cls) { return `<section class="mfm-panel mfd-sheet${cls ? ' ' + cls : ''}" aria-label="${esc(tr('Carte choisie'))}"><div class="mfd-about"><header><h3>${esc(name)}</h3><p>${esc(sub.filter(Boolean).join(' · '))}</p></header>${text}</div>${more || ''}</section>`; }
  const glue = (s) => s.replace(/(\d) (?=%|s\b)/g, '$1\u00a0');   // a number keeps its unit on the same line
  const does = (html) => `<div class="mfd-does">${html}</div>`;
  /* The two powers that the text of the HUD only gives in figures. */
  const PLAIN = { foudre: () => tr("Un éclair frappe l'endroit visé et blesse les ennemis autour."), ra_burn: () => tr("Un rayon de soleil part du Sanctuaire et brûle l'ennemi qui s'approche. Il ne coûte de la Faveur que lorsqu'il tire.") };
  function powerText(faction, i, more) {
    const plain = PLAIN[FACTIONS[faction].powers[i].behavior], lines = HUD3D.powerOf(faction, i).split('\n').slice(1).filter(Boolean); if (plain) lines.unshift(plain());
    return does(lines.map((l) => `<p>${esc(glue(l))}</p>`).join('') + (more || ''));
  }
  function sheet(d, cards) {
    const F = d.faction;
    const c = cards.find((k) => k.key === spot), rank = rankOf(c);
    if (!seen(d, c)) {
      if (c.kind === 'artefact') return sheetOf(tr('Carte à découvrir'), [tr('Artefact')], `<p>${esc(questText(F))}</p>`, '', 'is-hidden');
      if (c.kind === 'influence') return sheetOf(tr('Carte à découvrir'), [influenceKind(c.ref)], `<p>${esc(SWAY_WAY())}</p>${toLots('mfd-see')}`, '', 'is-hidden');
      if (!rank) return hiddenPower();
      return sheetOf(tr('Carte à découvrir'), [lineage(c.ref), fill(tr('Rang {0}'), NUMERALS[rank])], `<p>${esc(rank === 7 ? tr('Épreuve à venir') : tr('Elle se retournera en rejoignant votre collection.'))}</p>${rank === 7 ? '' : toLots('mfd-see')}`, '', 'is-hidden');
    }
    if (c.kind === 'pouvoir') return sheetOf(nameOf(c, F), [tr('Pouvoir divin'), fill(tr('Niveau {0}'), levelOf(c.key))], `<p>${esc(way(c, F))}</p>`, powerText(F, c.ref, moreHtml(c, F)));
    if (c.kind === 'artefact') return sheetOf(nameOf(c, F), [tr('Artefact'), fill(tr('Niveau {0}'), levelOf(c.key))], `<p>${esc(fill(tr('Sa carte se pose sur une demeure, pour {0} or, et dure tant que cette demeure tient debout.'), CFG.cards.artefactCost))}</p>`, does(ruleHtml(c, F) + moreHtml(c, F)));
    if (c.kind === 'influence') return sheetOf(nameOf(c, F), [influenceKind(c.ref), fill(tr('Niveau {0}'), levelOf(c.key))], `<p>${esc(swayPlay(c))}</p>`, does(swayHtml(c) + swayRule(c)));
    const def = BUILDING_DEFS[c.ref], tier = rank === 7 ? tr('Divin') : rank > 4 ? tr('Mythologique') : rank > 2 ? tr('Surnaturel') : tr('Mortel');
    const what = rank > 1 ? fill(tr('Une carte se pose sur un bâtiment de rang {0} de sa lignée.'), NUMERALS[rank - 1]) : isTower(c.ref) ? fill(tr('{0}, {1} or. Elle se pose même sur la route. Chaque rang demande sa carte.'), def.nom, def.cost)
      : fill(tr('{0}, {1} or. Une créature toutes les {2} s. Chaque rang demande sa carte.'), def.nom, def.cost, def.interval.toLocaleString(MFI18N.getLang()));
    return sheetOf(nameOf(c, F), [fill(tr('Rang {0}'), NUMERALS[rank]), tier, fill(tr('Niveau {0}'), MFCollection.level(c.key))], `<p>${esc(what)}</p>`, pointsHtml(d, c));
  }
  /* How a power comes into a match. */
  const way = (c, F) => { const pw = FACTIONS[F].powers[c.ref], r = powerRank(pw); return r > 1 ? fill(tr('Rang {0} de : {1}. Il se pose par-dessus le rang précédent.'), NUMERALS[r], FACTIONS[F].powers[wonderOf(F, c.ref)].nom) : tr('Il vient de la pioche divine et se pose sur l’autel, sans payer d’or.'); };
  const SWAY_WAY = () => tr('Elle peut se trouver dans les lots du hasard de la Cartomancienne.');
  const hiddenPower = () => sheetOf(tr('Carte à découvrir'), [tr('Pouvoir divin')], `<p>${esc(tr("Ces cartes puissantes ne s'achètent pas. Remportez l'épreuve d'un dieu, et son pouvoir est à vous."))}</p><p>${toTrials()}</p>`, '', 'is-hidden');
  /* What the table has chosen: its cards, in one or two piles, their title and what to know of them. */
  function bench(d) {
    const all = cardsOf(d.faction), r = byRank() && KINDS.indexOf(tab) < 0 ? +tab : 0;
    const cards = all.filter((c) => (tab === EXTRAS ? c.kind === 'pouvoir' : tab === RELICS ? c.kind === 'artefact' : tab === SWAYS ? c.kind === 'influence' : r ? rankOf(c) === r : c.ref === tab)).concat(tab === RELICS ? toCome(d.faction) : []);
    if (!cards.some((c) => c.key === spot)) { const same = rankOf({ kind: 'lignee', ref: tab, rank: +(RANK_KEY.exec(spot) || [])[2] || 1 }); spot = (cards.find((c) => rankOf(c) === same && seen(d, c)) || cards.find((c) => seen(d, c)) || cards[0]).key; }
    const chain = r || KINDS.indexOf(tab) >= 0 ? null : MFDecks.chain(d, tab), N = cards.length;
    const title = tab === EXTRAS ? tr('Pouvoirs') : tab === RELICS ? tr('Artefacts') : tab === SWAYS ? tr('Bienfaits et Fléaux') : r ? fill(tr('Rang {0}'), NUMERALS[r]) : lineage(tab);
    const say = tab === EXTRAS ? fill(tr('À part des 40 cartes : {0} au plus. Dans une partie, la pioche divine s’ouvre {1} fois, et vous choisissez.'), divineRoom(d.faction), divineRoom(d.faction)) : tab === RELICS ? fill(tr('Dans ce deck : {0} sur {1} au plus. Un artefact se pose sur une demeure, et toute sa lignée en profite.'), MFDecks.relics(d), DECK_RULES.artefacts)
      : tab === SWAYS ? fill(tr('Dans ce deck : {0} sur {1} au plus. Un Bienfait aide une de vos demeures, un Fléau frappe une demeure ennemie, pendant un moment.'), MFDecks.sways(d), DECK_RULES.influences)
      : r ? tr('Toutes les cartes de ce rang, lignée par lignée.') : reach(d, tab);
    const own = (RANK_KEY.exec(spot) || [])[1], tree = own && !isTower(own) && has('arbre') ? LineageUI.link(own, !!r) : '';   // sorted by rank, the tree is that of the chosen card
    const pile = (id, name, l) => (l.length ? `<section class="mfd-group is-${id}" style="--c:${l.length}"><h3>${SIGN[id]}${esc(name)}</h3><div>${l.map((c) => slot(d, c)).join('')}</div></section>` : '');
    return `<section class="mfd-bench"><header><div><h2>${esc(title)}</h2><p${chain && chain.gap ? ' class="is-bad"' : ''}>${esc(say)}</p></div>${tree}${deckSort()}</header>`
      + `<div class="mfd-fan" style="--n:${Math.max(N, 7)}">${pile('terre', tr('Terre'), cards.filter((c) => cardPile(c) === 'terre'))}${pile('ciel', tr('Ciel'), cards.filter((c) => cardPile(c) === 'ciel'))}${pile('divin', tr('Pioche divine'), cards.filter((c) => cardPile(c) === 'divin'))}</div>${sheet(d, cards)}</section>`;
  }
  /* --- A set of decks (docs/17 « Les sets de decks »): in the place of the cards, the decks played one after the other --- */
  const lackText = (m) => (m.terre && m.ciel ? fill(tr('Il manque {0} cartes de Terre et {1} de Ciel à votre collection.'), m.terre, m.ciel) : fill(m.terre ? tr('Il manque {0} cartes de Terre à votre collection.') : tr('Il manque {0} cartes de Ciel à votre collection.'), m.terre || m.ciel));
  function kitBench() {
    const t = MFDecks.set(), sets = MFDecks.sets(), all = MFDecks.list(), full = MFDecks.full();
    const choice = (id, name, on) => `<button type="button" data-act="set-use" data-id="${id}" aria-pressed="${on}">${esc(name)}</button>`;
    const row = `<div class="mfd-setrow" role="group" aria-label="${esc(tr('Que jouez-vous ?'))}">${choice(-1, tr('Un seul deck'), !t)}${sets.map((s, i) => choice(i, fill(tr('Set {0}'), i + 1), s === t)).join('')}${MFDecks.setFull() ? '' : `<button type="button" class="is-new" data-act="set-add" data-id="" aria-label="${esc(tr('Nouveau set'))}" title="${esc(tr('Nouveau set'))}">+</button>`}</div>`;
    const head = `<header><div><h2>${esc(tr('Set de decks'))}</h2><p>${esc(fill(tr('Jusqu’à {0} decks du même peuple dans une partie. Quand le premier s’épuise, ou quand vous le voulez, la pioche passe au suivant.'), DECK_RULES.set))}</p></div></header>`;
    const compose = (label) => { const m = full ? null : MFDecks.setMiss(), off = full || m.terre || m.ciel; return btn('set-compose', '', label, 'mfd-see', off) + (off ? `<small>${esc(full ? fill(tr('Vous avez déjà {0} decks pour ce peuple.'), DECK_RULES.maxDecks) : lackText(m))}</small>` : `<small>${esc(tr('Le jeu choisit parmi les cartes libres.'))}</small>`); };
    const count = (d) => { const c = MFDecks.count(d); return `<p class="mfd-kitn"><span>${SIGN.terre}${c.terre} / ${DECK_RULES.pile}</span><span>${SIGN.ciel}${c.ciel} / ${DECK_RULES.pile}</span></p><p class="mfd-kitwho">${lineages(d).filter((ref) => MFDecks.copies(d, ref + '.1')).map((ref) => `<img src="${portrait(ref, Math.max(1, MFDecks.chain(d, ref).top))}" alt="${esc(lineage(ref))}" title="${esc(lineage(ref))}" draggable="false">`).join('')}</p>`; };
    if (!t) return `<section class="mfd-bench mfd-kit">${head}${row}<div class="mfm-panel mfd-kitnone"><h3>${esc(fill(tr('Vous jouez « {0} », seul.'), MFDecks.title(MFDecks.cur())))}</h3><p>${esc(tr('Un set réunit des decks faits avec les cartes de votre collection. Un exemplaire ne sert qu’une fois : avec 2 exemplaires d’une carte, mettez-les dans le même deck, ou un dans chacun.'))}</p>${btn('set-add', '', tr('Commencer un set avec ce deck'), 'mfd-see', MFDecks.setFull())}</div></section>`;
    const slotOf = (d, k) => {
      const over = MFDecks.taken(d), miss = MFDecks.lacking(d) - over, ok = MFDecks.ready(d), m = over && MFDecks.mendMiss(k), can = over && !m.terre && !m.ciel;
      const state = over ? `<p class="is-bad">${esc(fill(tr('{0} de ses cartes sont déjà prises par un deck placé avant.'), over))}</p>${btn('set-mend', k, tr('Les remplacer'), 'mfd-see', !can)}${can ? '' : `<small>${esc(lackText(m))}</small>`}`
        : miss ? `<p class="is-bad">${esc(fill(tr('{0} de ses cartes ne sont plus dans votre collection.'), miss))}</p>` : ok ? `<p class="is-good">${esc(tr('Prêt à jouer'))}</p>` : `<p class="is-bad">${esc(missing(d))}</p>`;
      return `<article class="mfm-panel mfd-kitdeck${ok ? '' : ' is-off'}"><header><i class="mfd-nth">${k + 1}</i><button type="button" class="mfd-kitname" data-act="set-see" data-id="${all.indexOf(d)}" title="${esc(tr('Voir ses cartes'))}">${esc(MFDecks.title(d))}</button></header>${count(d)}${state}`
        + `<footer>${k ? `<button type="button" data-act="set-raise" data-id="${k}" aria-label="${esc(tr('Jouer plus tôt'))}" title="${esc(tr('Jouer plus tôt'))}">←</button>` : ''}${t.decks.length > 1 ? `<button type="button" data-act="set-leave" data-id="${k}" aria-label="${esc(tr('Retirer du set'))}" title="${esc(tr('Retirer du set'))}">×</button>` : ''}</footer></article>`;
    };
    const others = all.filter((d) => t.decks.indexOf(d) < 0), room = t.decks.length < DECK_RULES.set;
    const join = room ? `<article class="mfm-panel mfd-kitdeck is-new"><header><i class="mfd-nth">${t.decks.length + 1}</i><b>${esc(tr('Ajouter un deck'))}</b></header>${compose(tr('Composer avec les cartes qui restent'))}${others.length ? `<p>${esc(tr('Ou l’un de vos decks :'))}</p><div class="mfd-kitlist">${others.map((d) => `<button type="button" data-act="set-join" data-id="${all.indexOf(d)}">${esc(MFDecks.title(d))}</button>`).join('')}</div>` : ''}</article>` : '';
    const skipped = t.decks.filter((d) => !MFDecks.ready(d)).length;
    return `<section class="mfd-bench mfd-kit">${head}${row}<div class="mfd-kitdecks">${t.decks.map(slotOf).join('')}${join}</div><footer class="mfd-kitfoot"><p class="${skipped ? 'is-bad' : ''}" role="status">${esc(skipped ? tr('Un deck incomplet est sauté pendant la partie.') : t.decks.length < 2 ? tr('Ajoutez un deuxième deck pour que la pioche puisse tourner.') : tr('Set prêt. Les pouvoirs divins sont ceux du premier deck.'))}</p>${btn('set-drop', '', tr('Défaire ce set'), '')}</footer></section>`;
  }
  /* The one thing to do next, or that all is well. */
  function advice(d) {
    const say = (cls, text, more) => `<div class="mfd-advice ${cls}" role="status"><p>${text}</p>${more || ''}</div>`;
    const over = MFDecks.taken(d), lack = MFDecks.lacking(d); if (over && over === lack) return say('is-bad', esc(fill(tr('{0} de ses cartes sont déjà prises par un deck placé avant.'), over)), btn('set-open', 'on', tr('Voir'), 'mfd-see')); if (lack) return say('is-bad', esc(fill(tr('Ce deck compte sur des cartes que vous ne possédez pas : {0}.'), lack)), btn('deck-trim', '', tr('Retirer'), 'mfd-see'));
    if (!MFDecks.ready(d)) return say('is-bad', `<b>${esc(missing(d))}</b> ${esc(tr('Un deck compte 20 cartes de Terre et 20 de Ciel.'))}`);
    const bad = lineages(d).find((ref) => MFDecks.chain(d, ref).gap);
    if (bad) return say('is-bad', `<b>${esc(lineage(bad))}</b> ${esc(reach(d, bad))}`, btn('deck-tab', bad, tr('Voir'), 'mfd-see'));
    const out = MFDecks.waiting(d), told = out.every((k) => (/^influence/.test(k) ? swaysShown() : has(/^pouvoir/.test(k) ? 'pouvoirs' : 'artefacts'))) ? out.length : 0, sways = out.some((k) => /^influence/.test(k));
    if (told) return say('', esc(sways ? (told > 1 ? fill(tr('{0} cartes sans rang attendent une place dans ce deck.'), told) : tr('Un Bienfait ou un Fléau attend une place dans ce deck.')) : told > 1 ? fill(tr('{0} pouvoirs ou artefacts attendent une place dans ce deck.'), told) : tr('Un pouvoir ou un artefact attend une place dans ce deck.')), btn('deck-fill', '', tr('Ajouter'), 'mfd-see'));
    const left = has('points') ? MFDecks.unplaced(d) : 0;
    return left ? say('', `<b>${esc(tr('Prêt à jouer'))}</b> ${esc(fill(tr('Points à placer : {0}'), left))}`, btn('deck-spot', '', tr('Placer'), 'mfd-see')) : say('is-good', `<b>${esc(tr('Prêt à jouer'))}</b> ${esc(tr('Chaque carte de rang a sa place : rien ne bloque.'))}`);
  }
  function missing(d) {
    const t = MFDecks.count(d), a = DECK_RULES.pile - t.terre, b = DECK_RULES.pile - t.ciel;
    if (a * b < 0) return tr('Terre et Ciel à équilibrer');
    const n = Math.abs(a + b), one = !a ? tr('Ciel') : !b ? tr('Terre') : '';
    return one ? fill(a + b > 0 ? tr('{1} : {0} à ajouter') : tr('{1} : {0} de trop'), n, one) : fill(a + b > 0 ? tr('{0} cartes à ajouter') : tr('{0} cartes de trop'), n);
  }
  /* The whole deck. A row opens a lineage, the head of a column a rank. */
  function book(d) {
    const refs = lineages(d), t = MFDecks.count(d), all = cardsOf(d.faction), rank = byRank() && KINDS.indexOf(tab) < 0 ? +tab : 0, one = MFDecks.list().length < 2, total = MFDecks.budget(), left = MFDecks.unplaced(d);
    const pile = (id, name, of) => `<div class="mfd-pile is-${id}${of || t[id] === DECK_RULES.pile ? '' : ' is-off'}"><b>${SIGN[id]}${esc(name)}</b><span>${t[id]} / ${of || DECK_RULES.pile}</span><i style="--k:${Math.min(1, t[id] / (of || DECK_RULES.pile))}"></i></div>`;
    const line = (id, name, pic, label, cells, cls) => `<button type="button" class="${cls || ''}${id === tab ? ' is-on' : ''}" data-act="deck-tab" data-id="${id}" aria-pressed="${id === tab}" aria-label="${esc(label)}"><span>${pic[0] === '<' ? pic : img(pic)}${esc(name)}</span>${cells}</button>`;
    const row = (ref) => {
      const n = MFDecks.ranks(d, ref), gap = MFDecks.chain(d, ref).gap;
      return line(ref, lineage(ref), portrait(ref, 1), lineage(ref) + ' : ' + reach(d, ref), n.map((v, i) => `<i class="${i + 1 === gap ? 'is-gap' : v ? 'is-t' + TIER[i + 1] : ''}${i + 1 === rank ? ' is-col' : ''}">${i + 1 === gap ? '!' : v || ''}</i>`).join(''), MFCollection.discovered(ref) ? '' : 'is-locked');
    };
    const set = (id, kind, name, pic, cls, before) => { const l = all.filter((c) => c.kind === kind), n = l.reduce((s, c) => s + MFDecks.copies(d, c.key), 0); return line(id, name, pic, name + ' : ' + n, (before || '') + (kind !== 'pouvoir' ? Array.from({ length: kind === 'artefact' ? DECK_RULES.artefacts : DECK_RULES.influences }, (_, i) => `<i class="${i < n ? cls : ''}">${i < n ? 1 : ''}</i>`) : l.map((c) => `<i class="${MFDecks.copies(d, c.key) ? cls : ''}">${MFDecks.copies(d, c.key) || ''}</i>`)).join('')); };   // artefacts, boons and banes: one box per place in the deck
    return `<aside class="mfm-panel mfd-book" aria-label="${esc(tr('Contenu du deck'))}"><div class="mfd-piles${has('pouvoirs') ? '' : ' is-two'}">${pile('terre', tr('Terre'))}${pile('ciel', tr('Ciel'))}${has('pouvoirs') ? pile('divin', tr('Divin'), divineRoom(d.faction)) : ''}</div>${has('points') ? `<div class="mfd-pile is-points"><b>${SIGN.points}${esc(tr('Points du deck'))}</b><span>${total - left} / ${total}</span><i style="--k:${(total - left) / total}"></i></div>` : ''}`
      + `<nav class="mfd-table" aria-label="${esc(tr('Lignées'))}"><div class="mfd-ranks">${NUMERALS.slice(1).map((r, i) => `<button type="button" data-act="deck-rank" data-id="${i + 1}" aria-pressed="${i + 1 === rank}" aria-label="${esc(fill(tr('Rang {0}'), r))}">${r}</button>`).join('')}</div>${refs.map(row).join('')}${has('pouvoirs') || has('artefacts') || swaysShown() ? '<hr>' : ''}`
      + (!has('pouvoirs') ? '' : set(EXTRAS, 'pouvoir', tr('Pouvoirs'), SIGN.pouvoirs, 'is-gift')) + (!has('artefacts') ? '' : set(RELICS, 'artefact', tr('Artefacts'), SIGN.artefacts, 'is-relic')) + (swaysShown() ? set(SWAYS, 'influence', tr('Bienfaits et Fléaux'), SIGN.influences, 'is-sway') : '')
      + `</nav>${advice(d)}<footer>${btn('deck-copy', '', tr('Copier ce deck'), '', MFDecks.full())}${btn('deck-drop', '', tr('Supprimer'), '', one)}</footer></aside>`;
  }
  function decks() {
    if ((tab === EXTRAS && !has('pouvoirs')) || (tab === RELICS && !has('artefacts')) || (tab === SWAYS && !swaysShown())) tab = '';
    const d = MFDecks.cur(), ids = byRank() ? ['1', '2', '3', '4', '5', '6', '7'] : lineages(d);   // what the table has chosen: a lineage or a rank
    if (KINDS.indexOf(tab) < 0 && ids.indexOf(tab) < 0) tab = ids.find((ref) => MFDecks.copies(d, ref + '.1')) || ids[0];   // a lineage of the deck rather than one still to be found
    const right = kit ? (bench(d), kitBench()) : bench(d);   // first: it settles which card is chosen
    return `<div class="mfm-bg">${img(ART + 'bg-' + d.faction + '.jpg')}</div><i class="mfd-dim is-desk"></i><div class="mfm-page mfd${partly()}"><header class="mfm-head mfd-head">${MFMenu.nav()}<h1>${esc(tr('Decks'))}</h1>${skies()}<div class="mfd-list" role="group" aria-label="${esc(tr('Vos decks'))}">`
      + MFDecks.list().map(deckTab).join('') + (MFDecks.full() ? '' : `<button type="button" class="is-new" data-act="deck-add" data-id="" aria-label="${esc(tr('Nouveau deck'))}" title="${esc(tr('Nouveau deck'))}">+</button>`) + (has('sets') ? `<button type="button" class="mfd-setbtn${MFDecks.set() ? ' is-on' : ''}" data-act="set-open" data-id="" aria-pressed="${kit}" aria-label="${esc(setTip())}" title="${esc(setTip())}">${SET_SIGN}</button>` : '')
      + `</div>${btn('col-open', '', tr('Collection'), DeckLesson.waiting('collection') ? 'has-dot' : '')}${toLots()}<button type="button" class="mfd-owl" data-act="deck-lesson" data-id="" aria-label="${esc(tr('Leçon'))}" title="${esc(tr('Leçon'))}">${SIGN.lesson}</button></header><main class="mfd-desk">${book(d)}${right}</main></div>`;
  }

  /* --- Fortune teller --- */
  // She is mute (docs/15): these lines tell what she does, never what she says.
  const gesture = () => (giving() ? (first && first.shown ? tr('Elle retourne vos quarante cartes, et les pousse vers vous.') : first ? tr('Elle glisse ces cartes vers vous, et attend un signe.') : tr('Elle pose ses cartes devant vous, face visible. Quel peuple sera le vôtre ?')) : said === 1 ? tr('Elle retourne vos cartes, et les pousse vers vous.') : said === 5 ? tr('Vos cartes ont rejoint votre collection.') : said === 2 ? tr('Elle étale cinq paquets, et attend votre main.') : said === 3 ? tr("Elle tend la paume : les Braises d'abord.")
    : said === 4 ? fill(tr('Elle recompte, et secoue la tête : il vous manque {0} Braises. Chaque combat en rapporte.'), num(lack))
      : step === 'skies' ? (ask ? tr('Elle tapote la carte restée de dos : ce peuple n\'est pas encore débloqué.') : tr('Elle pose une carte par peuple, et attend votre choix.'))
        : step === 'lineages' ? tr('Elle étale les lignées de ce peuple. Laquelle voulez-vous ?') : tr('La Cartomancienne ne dit pas un mot. Ses cartes parlent pour elle.'));
  const EMBER = paintIcon('ember');
  const num = (n) => n.toLocaleString(MFI18N.getLang());
  const purse = (icon, n, name) => `<span class="mfd-purse">${icon}<strong>${num(n)}</strong>${esc(name)}</span>`;
  const news = (key) => fresh.filter((k) => k === key).length;
  // Small card of the collection and of an opened lot.
  function mini(c, count, act) {
    const F = skyOf(c);
    return `<button type="button" class="${kindOf(c)}${news(c.key) ? ' is-new' : ''}" data-act="${act}" data-id="${c.key}" aria-pressed="${picked === c.key}" aria-label="${esc(fullName(c, F) + ' ' + count)}">${face(c, F)}<em>${count}</em></button>`;
  }
  function face(c, F) {
    const name = nameOf(c, F);
    return `<span>${img(artOf(c, F))}${rankOf(c) ? `<i>${NUMERALS[rankOf(c)]}</i>` : ''}</span><b${name.length > 13 ? ' class="is-long"' : ''}>${esc(name)}</b>`;
  }
  /* One table, and two requests under it. She is mute: her cards are her words, so each step is laid out on the table.
   * At random, a fairground game: pay, she shuffles and spreads the packs, take one (PICK_MS: it rises, then its cards fall and turn over).
   * By lineage: she lays out one card per sky, face down when it is closed ; the chosen one rises, she takes the others back (GO_MS) and lays out its lineages.
   * Name one, pay: it rises (PICK_MS) and its cards fall.
   * A lot is drawn and owned as soon as it is paid: the cards of a player who leaves before seeing them are shown on the next visit. */
  const GO_MS = 1350, PICK_MS = 900, PAID_MS = 350, FLY_MS = 640, PACKS = 5, DEAL_GAP = 0.09, TURN_AT = 0.95;   // s, as in decks.css: between two cards dealt ; before the first card of a lot shows its face
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function dealt(n) { if (!deal) return ''; deal = false; if (!calm()) Sound.deal(n, DEAL_GAP); return ' is-dealing'; }
  function lay(what) { step = what; said = 0; ask = ''; want = ''; laid = []; held = null; pack = -1; going = ''; deal = true; toView(); }
  function enter(sky) { first = null; later = null; fresh = []; stored = 0; lay(sky ? 'skies' : ''); ask = sky || ''; const late = MFCollection.unseen().slice(); if (!sky && late.length) turnOver(late); }
  // On a phone, the table may be off the screen when a request is made.
  function toBoon() { setTimeout(() => { const el = window.innerWidth / window.innerHeight < 0.8 && document.querySelector('.mfd-boon'); if (el) el.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' }); }, 60); }   // on a phone, the button is under the cards
  function toView() { setTimeout(() => { const el = document.querySelector('.mfd-stage'); if (el) el.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }, 60); }
  /* The cards of a lot fall on the table, then turn over one by one, the best last. */
  function turnOver(keys) {
    const worth = (k) => +(RANK_KEY.exec(k) || [0, 0, 8])[2]; laid = keys.slice().sort((a, b) => worth(a) - worth(b)); /* a boon or a bane comes last */ fresh = fresh.concat(keys); picked = laid[laid.length - 1]; MFCollection.seen(keys); turning = !calm(); settled = !turning; said = 1;
    if (turning) { Sound.deal(Math.min(keys.length, 6), 0.07); const lot = laid; setTimeout(() => { if (laid !== lot) return; settled = true; const el = document.querySelector('.mfd-stage'); if (el) el.classList.add('is-settled'); }, (TURN_AT + 0.22 * Math.min(keys.length, 6)) * 1000); }
    Sound.reveal(calm() ? 0 : TURN_AT); toView();
  }
  /* A lineage never met before is among them: its lineage card is shown first (js3d/lineage-ui.js), then resume() turns the lot over. */
  let later = null;
  function reveal(keys) { if (MFCollection.arrival()) later = keys; else turnOver(keys); }
  function resume() { const keys = later; later = null; if (keys) turnOver(keys); }
  /* The cards are the player's from the moment they are paid for ; picking them up is only a gesture. They fly to the collection, one after the other. */
  function pickUp(l) {
    l.forEach((i, n) => { fly(i, n, n === l.length - 1); laid[i] = ''; }); Sound.select();
    if (!laid.some(Boolean)) { laid = []; said = 5; deal = true; }
  }
  const left = () => laid.map((key, i) => (key ? i : -1)).filter((i) => i >= 0);
  function sweep() { const l = left(); if (l.length) pickUp(l); deal = false; }   // she is asked for something else: the cards still there go too
  function fly(i, n, last) {
    const row = document.querySelector('.mfd-stage .mfd-row'), el = row && row.children[i], bag = document.querySelector('.mfd-bag img');
    const land = () => {
      stored++; const b = document.querySelector('.mfd-bag'); if (!b) return;
      const m = b.querySelector('em'); m.textContent = '+' + stored; m.hidden = false; if (!calm()) b.animate([{ transform: 'none' }, { transform: 'scale(1.14)' }, { transform: 'none' }], 260); if (last) Sound.upgrade();
    };
    if (!el || !bag || calm()) { land(); return; }
    const a = el.getBoundingClientRect(), z = bag.getBoundingClientRect(), x = z.left + z.width / 2 - a.left - a.width / 2, y = z.top + z.height / 2 - a.top - a.height / 2;
    const box = document.createElement('div'), copy = el.cloneNode(true); copy.removeAttribute('data-turn'); copy.tabIndex = -1; const back = copy.querySelector('.mfd-back'); if (back) back.remove();
    box.className = 'mfd-fly'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = '<div class="mfd-stage"><div class="mfd-row"></div></div>'; box.querySelector('.mfd-row').append(copy);
    box.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;--u:${getComputedStyle(el).getPropertyValue('--u')}`; el.closest('.mfm').append(box);
    box.animate([{ transform: 'none' }, { transform: `translate(${x * 0.12}px, ${y * 0.12 - 26}px) scale(1.06) rotate(-3deg)`, offset: 0.3 }, { transform: `translate(${x}px, ${y}px) scale(${z.height / a.height}) rotate(6deg)` }], { duration: FLY_MS, delay: n * 120, easing: 'ease-in-out', fill: 'both' })
      .onfinish = () => { box.remove(); land(); };
  }
  // Pays: the button says what it does, and its price. Short of embers: greyed, the price shows how many the player has, and a click makes her say it (so never aria-disabled, which the menu ignores). `shut`: why nothing can be bought here yet.
  function pay(kind, cost, label, shut) {
    const had = MFCollection.embers(), short = had < cost;   // cost 0: a gift
    if (shut) return `<button type="button" class="mfd-pay" data-act="lot-draw" data-id="${kind}" aria-disabled="true">${esc(shut)}</button>`;
    return `<button type="button" class="mfd-pay${short ? ' is-poor' : ''}" data-act="lot-draw" data-id="${kind}" aria-label="${esc(label + ' : ' + (cost ? fill(tr('{0} Braises'), num(cost)) : tr('Offert')) + (short ? '. ' + fill(tr('Il manque {0} Braises'), num(cost - had)) : ''))}"><span>${esc(label)}</span><i class="mfd-price${short ? ' is-short' : ''}">${cost ? `${EMBER}${short ? `<b>${num(had)}</b> / ` : ''}${num(cost)}` : esc(tr('Offert'))}</i></button>`;
  }
  // The odds of a lot, rank by rank under the name of each tier, next to its price.
  const TIERS = () => [tr('Mortel'), tr('Surnaturel'), tr('Mythologique')];
  const odds = (kind) => `<div class="mfd-odds"><small>${esc(tr('Chances de chaque carte, par rang'))}</small><ul>${TIERS().map((name, t) => `<li><strong>${esc(name)}</strong>${[2 * t, 2 * t + 1].map((i) => `<span><b>${NUMERALS[i + 1]}</b>${LOTS.odds[kind][i]}\u00a0%</span>`).join('')}</li>`).join('')}</ul></div>`;
  // Cards of the lot just taken, copy by copy, the best last, to be picked up. A gap where one was: the others do not move.
  function gained() {
    const turn = turning; turning = false;
    return `<div class="mfd-row">${laid.map((key, i) => {
      if (!key) return '<i class="mfd-gap"></i>';
      const { c, sky: F } = cardOf(key);
      return `<button type="button" class="${kindOf(c)} is-new"${turn ? ` data-turn style="--i:${Math.min(i, 6)}"` : ''} data-act="lot-take" data-id="${i}" aria-label="${esc(fill(tr('Recueillir : {0}'), fullName(c, F)))}">${face(c, F)}<small>${esc(FACTIONS[F].nom)}</small>${turn ? img(ART + 'card-dos.jpg', 'mfd-back') : ''}</button>`;
    }).join('')}</div>`;
  }
  function packs() {
    const back = (i) => `<button type="button" style="--i:${i}" data-act="lot-pack" data-id="${i}"${held || !i ? '' : ' tabindex="-1"'} aria-pressed="${i === pack}" aria-label="${esc(fill(tr('Paquet {0}'), i + 1))}">${img(ART + 'card-dos.jpg')}</button>`;
    const how = !held ? ' is-shut' : pack >= 0 ? ' is-picked' : spread ? ' is-spread' : ''; spread = false;
    return `<div class="mfd-packs${how}" role="group" aria-label="${esc(tr('Lot du hasard'))}">${Array.from({ length: PACKS }, (_, i) => back(i)).join('')}</div>`;
  }
  const LOCK = paintIcon('padlock', 'mfd-lock');
  function skyCards() {
    const all = MFCollection.skies(), shut = MFCollection.closed(), ids = FACTION_MENU_IDS.filter((id) => all.indexOf(id) >= 0 || shut.indexOf(id) >= 0); if (shut.indexOf(ask) < 0) ask = '';
    const card = (id, i) => {
      const F = FACTIONS[id], refs = MFCollection.lineages(id), open = all.indexOf(id) >= 0;
      const inner = open ? `<span class="mfm-card"><span class="mfm-pic">${img(ART + 'card-' + id + '.jpg')}</span><b>${esc(F.nom)}</b><small>${esc(MFCollection.freeLots(id) ? tr('Un lot offert') : fill(tr('{0} lignées sur {1}'), refs.filter((r) => !isTower(r) && (held ? held.known.indexOf(r) >= 0 : MFCollection.discovered(r))).length, F.lineages.length))}</small></span>`
        : `<span class="mfm-card is-back">${img(ART + 'card-dos.jpg')}<span class="mfm-label"><b>${esc(F.nom)}</b><small>${esc(fill(tr('{0} Braises'), num(LOTS.faction)))}<br>${esc(fill(tr('ou {0} / {1} victoires, IA {2}'), MFCollection.beaten(id), LOTS.conquest.wins, AI_LEVELS[LOTS.conquest.level].nom))}</small></span></span>`;
      return `<button type="button" class="${id === going ? 'is-going' : id === ask ? 'is-asked' : ''}" style="--i:${i}" data-act="lot-table" data-id="${id}" aria-pressed="${id === (going || ask)}">${id === going ? MFMenu.burst() : ''}${inner}</button>`;
    };
    return `<div class="mfd-skycards" role="group" aria-label="${esc(tr('Choisissez un peuple'))}">${ids.map(card).join('')}</div>`
      + (ask ? `<div class="mfd-open"><p>${fill(esc(tr('{0}, avec son deck de départ.')), `<b>${esc(FACTIONS[ask].nom)}</b>`)}<br>${esc(people(ask))}</p>${pay('faction', LOTS.faction, tr('Débloquer ce peuple'))}</div>`
        : `<ul class="mfd-later" aria-label="${esc(tr('À venir'))}">${UPCOMING_SKIES.map((u) => `<li>${img(ART + 'card-dos.jpg')}<span><b>${esc(u.nom)}</b><small>${esc(tr('À venir'))}</small></span></li>`).join('')}</ul>`);   // the purchase takes the place of the pantheons to come
  }
  // Lineages known to the player ; those of a lot not shown yet stay a secret.
  const known = () => (held ? held.known : MFCollection.skies().reduce((a, id) => a.concat(MFCollection.named(id)), []));
  function piles() {
    const found = known(), taken = held && held.ref;
    const pile = (ref, i) => { const shut = found.indexOf(ref) < 0; return `<button type="button" class="${shut ? 'is-unknown' : ''}${ref === taken ? ' is-going' : ''}" style="--i:${i}" data-act="lot-pile" data-id="${ref}" aria-pressed="${ref === want}"><span>${img(portrait(ref, 1))}</span>${shut ? LOCK : ''}<b${lineage(ref).length > 9 ? ' class="is-long"' : ''}>${esc(lineage(ref))}</b></button>`; };
    return `<div class="mfd-heaps" role="group" aria-label="${esc(tr('Lignée du lot'))}">${MFCollection.lineages().map(pile).join('')}</div>`;
  }
  function table() {
    const cards = laid.length > 0, n = cards ? 0 : step === 'skies' ? FACTION_MENU_IDS.length : step === 'lineages' ? MFCollection.lineages().length : PACKS;
    const links = cards ? btn('lot-take', 'all', tr('Recueillir'), 'mfd-pay is-plain') : step === 'lineages' && !held ? btn('lot-skies', '', tr('Changer de peuple')) : '';
    return `<section class="mfd-stand mfd-stage${n ? dealt(n) : ''}${going || (held && held.ref) ? ' is-leaving' : ''}${cards && settled ? ' is-settled' : ''}" aria-label="${esc(tr('Sa table'))}">${cards ? gained() : step === 'skies' ? skyCards() : step === 'lineages' ? piles() : packs()}${links ? `<div class="mfd-links">${links}</div>` : ''}</section>`;
  }
  const cue = (text) => `<p class="mfd-cue">${esc(text)}</p>`;
  /* The two lots. Going from one to the other is free: only the one on the table, lit, has a button that pays ; the other is one large button (`lot-kind`). */
  function requests() {
    const locked = step === 'lineages' && !!want && known().indexOf(want) < 0, n = LOTS.cards, free = MFCollection.freeSky(), mine = step === 'lineages' && (held ? held.free : MFCollection.freeLots(sky()) > 0);   // mine: the lot on the table is free
    const one = (kind, on, title, note, foot) => `<article class="mfd-ask${on ? ' is-on' : ''}"><h2>${esc(title)}${on ? '' : `<i class="mfd-price">${kind === 'chosen' && free ? esc(tr('Offert')) : EMBER + num(LOTS[kind])}</i>`}</h2><p>${esc(note)}</p>${odds(kind)}${on ? foot : `<button type="button" class="mfd-pay mfd-go" data-act="lot-kind" data-id="${kind}"${held ? ' aria-disabled="true"' : ''} aria-label="${esc(tr('Voir ce lot') + ' : ' + title)}">${esc(tr('Voir ce lot'))}</button>`}</article>`;
    const named = step === 'skies' ? cue(tr('Choisissez un peuple')) : !want ? cue(tr('Choisissez une lignée')) : pay('chosen', mine ? 0 : LOTS.chosen, fill(tr('Tirer {0} cartes au hasard de cette lignée'), n), locked ? tr("Débloquez cette lignée contre l'IA ou un joueur") : '');
    return `<div class="mfd-asks">${one('any', !step, tr('Lot du hasard'), fill(tr('{0} cartes, de tous vos peuples. Plus de chances de hauts rangs.'), n) + (MFCollection.swaysLeft() ? ' ' + glue(fill(tr('Chaque carte a {0} % de chances d’être un Bienfait ou un Fléau.'), LOTS.influence)) : ''), held && !held.ref ? cue(tr('Choisissez un paquet')) : pay('any', LOTS.any, fill(tr('Tirer {0} cartes au hasard'), n)))}`
      + `${one('chosen', !!step, tr('Lot par lignée'), locked ? tr('Une seule carte de cette lignée suffit. Un lot du hasard peut aussi la donner.') : fill(tr("{0} cartes d'une même lignée. Plus de chances de rangs Mortels."), n) + (free && !mine ? ' ' + fill(tr('Un lot offert vous attend ({0}).'), FACTIONS[free].nom) : ''), named)}</div>`;
  }
  /* --- The first deck (docs/17 « Le premier deck »). Once: a player who has no pantheon yet chooses one of her skies, all face up, and she gives 40 cards of it. They are the player's from that click on, seen or not. --- */
  let first = null;   // { sky: chosen, n: { key → copies } once given, shown: they lie on the table, turn: they are about to turn over }
  const giving = () => MFCollection.firstDue() || !!(first && first.n);
  const GIFT_TURN = 0.95;   // s, as in decks.css: before the first of these cards shows its face
  function heavens() {
    const rise = first && first.n, on = first && first.sky;
    return `<div class="mfd-skycards" role="group" aria-label="${esc(tr('Choisissez un peuple'))}">${FACTION_MENU_IDS.filter((id) => CARD_DECKS[id]).map((id, i) => `<button type="button" class="${id !== on ? '' : rise ? 'is-going' : 'is-asked is-mine'}" style="--i:${i}" data-act="lot-heaven" data-id="${id}" aria-pressed="${id === on}">${id === on && rise ? MFMenu.burst() : ''}<span class="mfm-card"><span class="mfm-pic">${img(ART + 'card-' + id + '.jpg')}</span><b>${esc(FACTIONS[id].nom)}</b><small>${esc(FACTIONS[id].divine.nom)}</small></span></button>`).join('')}</div>`;
  }
  /* The forty cards, lineage by lineage: one of each, with its number of copies. */
  function forty() {
    const turn = first.turn; first.turn = false; const cards = cardsOf(first.sky).filter((c) => first.n[c.key]), refs = kin(true); cards.sort((a, b) => refs.indexOf(a.ref) - refs.indexOf(b.ref) || rankOf(a) - rankOf(b));
    return `<div class="mfd-forty">${cards.map((c, i) => `<article class="${kindOf(c)}"${turn ? ' data-turn' : ''} style="--i:${i}" aria-label="${esc(fullName(c, first.sky) + ' × ' + first.n[c.key])}">${face(c, first.sky)}<em>×${first.n[c.key]}</em>${turn ? img(ART + 'card-dos.jpg', 'mfd-back') : ''}</article>`).join('')}</div>`;
  }
  // Its lineages, the one that climbs highest first ; the towers last.
  const kin = (towers) => { const top = (ref) => [1, 2, 3, 4, 5, 6].filter((r) => first.n[ref + '.' + r]).length; return MFCollection.lineages(first.sky).filter((ref) => first.n[ref + '.1'] && (towers || !isTower(ref))).sort((a, b) => isTower(a) - isTower(b) || top(b) - top(a)); };
  function boon() {
    const total = DECK_RULES.pile * 2, F = first && FACTIONS[first.sky], box = (title, body) => `<section class="mfd-boon"><h2>${esc(title)}</h2>${body}</section>`, p = (s) => `<p>${esc(s)}</p>`;
    if (!first) return box(tr('Votre premier deck'), p(fill(tr("Choisissez un peuple. Vous recevrez {0} de ses cartes, tirées au hasard. C'est offert, une seule fois."), total)) + p(fill(tr("Les autres peuples se débloqueront plus tard, pour {0} Braises chacun."), num(LOTS.faction))));
    if (!first.n) return box(F.nom, p(people(first.sky)) + `<div class="mfd-kin">${F.lineages.map((L) => `<figure><img src="${portrait(L.creatureId, 1)}" alt="" draggable="false"><figcaption>${esc(lineage(L.creatureId))}</figcaption></figure>`).join('')}</div>` + p(fill(tr('Le hasard choisira {0} de ces lignées pour votre deck.'), FIRST_DECK.tops.length)) + btn('lot-gift', '', fill(tr('Choisir ce peuple et recevoir {0} cartes'), total), 'mfd-pay'));
    if (!first.shown) return box(F.nom, p(tr('Votre premier deck')));
    return box(tr('Votre deck est prêt'), p(fill(tr('{0} cartes de niveau 1 : {1}, et des tours.'), total, kin().map(lineage).join(MFI18N.comma()))) + p(tr('Vous pourrez le modifier quand vous voulez, dans « Decks ».')) + btn('lot-deck', '', tr('Voir mon deck'), 'mfd-pay'));
  }
  function firstVisit() {
    const shown = first && first.shown;
    return `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><i class="mfd-dim"></i><div class="mfd-keeper">${img(ART + 'sortelle.jpg')}</div><div class="mfm-page mfd-shop"><header class="mfm-head mfd-head">${MFMenu.nav()}<h1>${esc(tr('Cartomancienne'))}</h1></header>`
      + `<main class="mfd-stall"><section class="mfd-her"><p role="status">${esc(gesture().replace(/ (?=[?!;:])/g, '\u00a0'))}</p></section><div class="mfd-trade"><section class="mfd-stand mfd-stage${shown ? '' : dealt(FACTION_MENU_IDS.length)}${first && first.n && !shown ? ' is-leaving' : ''}" aria-label="${esc(tr('Sa table'))}">${shown ? forty() : heavens()}</section>${boon()}</div></main></div>`;
  }
  function sortelle() {
    if (giving()) return firstVisit();
    return `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><i class="mfd-dim"></i><div class="mfd-keeper">${img(ART + 'sortelle.jpg')}</div><div class="mfm-page mfd-shop"><header class="mfm-head mfd-head">${MFMenu.nav()}<h1>${esc(tr('Cartomancienne'))}</h1>${purse(EMBER, MFCollection.embers(), tr('Braises'))}<button type="button" class="mfd-bag" data-act="col-open" data-id="">${img(ART + 'card-dos.jpg')}<span>${esc(tr('Collection'))}</span><em${stored ? '' : ' hidden'}>+${stored}</em></button><button type="button" class="mfd-owl" data-act="deck-lesson" data-id="lots" aria-label="${esc(tr('À quoi sert la Cartomancienne ?'))}" title="${esc(tr('À quoi sert la Cartomancienne ?'))}">${SIGN.lesson}</button></header>`
      + `<main class="mfd-stall"><section class="mfd-her"><p role="status">${esc(gesture().replace(/ (?=[?!;:])/g, '\u00a0'))}</p></section><div class="mfd-trade">${table()}${requests()}</div></main></div>`;
  }

  let earned = '';   // card that has just gained a level: its panel says so
  /* --- Collection: one row per lineage, one column per rank. Uniting cards gives one in the next column. --- */
  /* What identical cards give: the next rank, or the same card a level higher. */
  function unite(c, spare, own, to) {
    const m = RANK_KEY.exec(c.key), N = LOTS.fuse;
    if (+m[2] === 7) return `<p>${esc(tr('Cette carte ne se réunit pas et ne se brûle pas.'))}</p>`;
    const lvl = MFCollection.level(c.key), more = MFCollection.canRise(c.key), few = spare < N, d = MFDecks.of(BUILDING_DEFS[m[1]].faction);
    const kept = !few && ['fuse', 'level'].filter((what) => (what === 'fuse' ? to : more) && !MFCollection.keeps(c.key, what));   // it would leave the player without a whole deck
    const pick = (act, off, pic, name) => `<button type="button" data-act="${act}" data-id="${c.key}"${off ? ' aria-disabled="true"' : ''}>${pic}<b>${esc(name)}</b></button>`;
    const why = few ? (own >= N ? fill(tr("Il en faut {0} libres. Retirez-en d'un deck pour la réunir."), N) : fill(tr('Il en faut {0} identiques, hors de vos decks.'), N)) : kept.length ? KEEP() : '';
    const next = more ? fill(tr('Niveau {0}. Points au plus dans un deck : {0}.'), lvl) : fill(tr('Niveau {0}, le plus haut.'), lvl);
    if (!has('reunion')) return '';
    return `<div class="mfd-either"><h4>${SIGN.unite}${esc(fill(tr('{0} cartes identiques donnent, au choix :'), N))}</h4><div>`
      + (to ? pick('col-fuse', few || kept.indexOf('fuse') >= 0, `<span class="${kindOf(to)}">${img(artOf(to, sky()))}<i>${NUMERALS[rankOf(to)]}</i></span>`, fill(tr('Une carte de rang {0}'), NUMERALS[rankOf(to)])) : '')
      + pick('col-level', few || !more || kept.indexOf('level') >= 0, `<span class="${kindOf(c)}">${img(artOf(c, sky()))}<i>${NUMERALS[rankOf(c)]}</i>${more ? `<em class="mfd-lvl">${esc(fill(tr('Niv. {0}'), lvl + 1))}</em>` : ''}</span>`, more ? fill(tr('La même, au niveau {0}'), lvl + 1) : tr('Niveau le plus haut')) + '</div>'
      + (earned === c.key ? `<p role="status">${esc(fill(tr('{0} passe au niveau {1}.'), fullName(c, sky()), lvl))} ${MFDecks.copies(d, c.key) && MFDecks.room(d, c.key) > 0 ? btn('col-place', c.key, tr('Placer ses points'), 'mfd-see') : ''}</p>` : `<p>${esc(why || next)}</p>`) + '</div>';
  }
  const KEEP = () => fill(tr('Gardez au moins de quoi composer un deck : {0} cartes de Terre et {0} de Ciel.'), DECK_RULES.pile);
  function detail(c) {
    if (!c) return `<p>${esc(has('reunion') ? tr('Choisissez une carte pour la réunir ou la brûler.') : tr('Choisissez une carte.'))}</p>`;
    const own = MFCollection.copies(c.key), spare = MFCollection.spare(c.key), to = cardsOf(sky()).find((k) => k.key === MFCollection.fusion(c.key)), value = MFCollection.burnValue(c.key);
    const last = spare > 0 && value > 0 && !MFCollection.keeps(c.key, 'burn');
    const stat = (icon, name, v) => `<div><dt>${esc(name)}</dt><dd>${icon}${v}</dd></div>`;
    return `<article class="mfd-card ${kindOf(c)}"><div class="mfd-pic">${img(artOf(c, sky()))}${rankOf(c) ? `<i>${NUMERALS[rankOf(c)]}</i>` : ''}${chip(c.key)}</div><b>${esc(nameOf(c, sky()))}</b></article>`
      + `<dl>${stat(SIGN.owned, tr('Possédées'), own)}${stat(SIGN.inDeck, tr('Dans vos decks'), own - spare)}${stat(SIGN.spare, tr('Libres'), spare)}</dl>`
      + unite(c, spare, own, to)
      + (value && has('reunion') ? `<button type="button" class="mfd-pay is-plain" data-act="col-burn" data-id="${c.key}"${spare && !last ? '' : ' aria-disabled="true"'}${last ? ` title="${esc(KEEP())}"` : ''}>${SIGN.burn}${esc(fill(tr('Brûler : +{0} Braises'), value))}</button>` : '');
  }
  // Orders of the collection, other than the table: owned cards only, best first ; cards that are equal keep the order of the lineages.
  const spareOf = (c) => MFCollection.spare(c.key), ripe = (c) => (!!MFCollection.fusion(c.key) || MFCollection.canRise(c.key)) && spareOf(c) >= LOTS.fuse;
  /* A card of this pantheon that can be united now, without leaving the player short of a whole deck ; '' when there is none. */
  const ready = () => (cardsOf(sky()).find((c) => hasRank(c) && ripe(c) && ((MFCollection.fusion(c.key) && MFCollection.keeps(c.key, 'fuse')) || (MFCollection.canRise(c.key) && MFCollection.keeps(c.key, 'level')))) || { key: '' }).key;
  const ORDER = {
    rang: (a, b) => rankOf(b) - rankOf(a),
    nombre: (a, b) => MFCollection.copies(b.key) - MFCollection.copies(a.key) || rankOf(b) - rankOf(a),
    reunir: (a, b) => ripe(b) - ripe(a) || spareOf(b) - spareOf(a) || rankOf(b) - rankOf(a),
  };
  /* --- The other shelves of the collection: lineage cards, powers, artefacts, boons and banes. Large cards, their level under them ; a card to come is face down. --- */
  const LINE = 'lignee:';   // id of a lineage card on its shelf
  function shelves() {
    const F = sky(), all = cardsOf(F), kind = (k) => all.filter((c) => c.kind === k).map((c) => ({ id: c.key, c: c, up: MFCollection.copies(c.key, F) > 0, cls: kindOf(c), pic: artOf(c, F), name: nameOf(c, F), level: levelOf(c.key), of: PLAYED_CARD.levels.length }));
    return {
      lignees: FACTIONS[F].lineages.map((L) => { const ref = L.creatureId, l = MFCollection.line(ref), r = l ? Math.max(1, l.born) : 1; return { id: LINE + ref, ref: ref, up: !!l, cls: CardFace.cssOf({ kind: r > 1 ? 'rang' : 'lignee', ref: ref, rank: r }), pic: portrait(ref, r), name: lineage(ref), level: l ? l.level : 0, of: LINEAGE_CARD.levels.length, leaf: true }; }),
      pouvoirs: kind('pouvoir'),
      artefacts: kind('artefact').concat(toCome(F).map((c) => ({ id: c.key, quest: true, up: false }))),
      influences: kind('influence'),
    };
  }
  function item(k) {
    const name = k.up ? k.name : tr('Carte à découvrir');
    return `<div class="mfd-item"><button type="button" class="mfd-card ${k.up ? k.cls : 'is-back'}" data-act="col-pick" data-id="${k.id}" aria-pressed="${picked === k.id}" aria-label="${esc(name)}">${k.up ? `<span class="mfd-pic">${img(k.pic)}${k.c && markOf(k.c, sky()) ? `<i>${NUMERALS[markOf(k.c, sky())]}</i>` : ''}</span><b class="is-long">${esc(name)}</b>` : img(ART + 'card-dos.jpg')}</button>`
      + `<p>${!k.up ? '' : k.note ? esc(k.note) : `<span class="mfd-pips${k.leaf ? ' is-leaf' : ''}" aria-hidden="true">${k.leaf ? Array.from({ length: k.of }, (_, i) => `<i${i < k.level ? ' class="is-on"' : ''}>${LineageUI.leaf}</i>`).join('') : pips(k.level, k.of)}</span>${esc(fill(tr('Niveau {0}'), k.level))}`}</p></div>`;
  }
  /* The panel of the card chosen on one of them. */
  function about(k) {
    const F = sky(), head = (sub) => `<header><h2>${esc(k.name)}</h2><p>${esc(sub)}</p></header>`, coming = (sub, text, more) => `<header><h2>${esc(tr('Carte à découvrir'))}</h2><p>${esc(sub)}</p></header><p>${esc(text)}</p>${more}`;
    if (k.quest || (!k.up && k.c && k.c.kind === 'artefact')) return coming(tr('Artefact'), questText(F), '');
    if (k.ref) return k.up ? LineageUI.brief(k.ref) : coming(tr('Carte de lignée'), tr('Elle arrivera avec votre première carte de cette lignée.'), toLots('mfd-pay'));
    if (!k.up && k.c.kind === 'influence') return coming(influenceKind(k.c.ref), SWAY_WAY(), toLots('mfd-pay'));
    if (!k.up) return coming(tr('Pouvoir divin'), tr("Ces cartes puissantes ne s'achètent pas. Remportez l'épreuve d'un dieu, et son pouvoir est à vous."), noPower() ? '' : `<p class="mfd-way">${toTrials()}</p>`);   // said once
    if (k.c.kind === 'influence') return head(influenceKind(k.c.ref) + ' · ' + fill(tr('{0} possédées'), MFCollection.copies(k.id, F))) + `<p>${esc(swayPlay(k.c))}</p>` + growth(k.c, F) + does(swayRule(k.c));
    return k.c.kind === 'pouvoir' ? head(tr('Pouvoir divin')) + `<p>${esc(way(k.c, F))}</p>` + powerText(F, k.c.ref) + growth(k.c, F) + `<div class="mfd-more"><h4>${esc(tr('Au Sanctuaire, contre de l’or'))}</h4>${HUD3D.ladderOf(F, k.c.ref).split('\n').map((l) => `<p>${esc(glue(l))}</p>`).join('')}</div>` : head(tr('Artefact')) + does(ruleHtml(k.c, F)) + growth(k.c, F);
  }
  function collection() {
    const S = shelves(), names = { creatures: tr('Créatures et tours'), lignees: tr('Lignées'), pouvoirs: tr('Pouvoirs'), artefacts: tr('Artefacts'), influences: tr('Bienfaits et Fléaux') };
    for (const id in S) if (!(id === 'pouvoirs' ? powersShown() : id === 'artefacts' ? relicsShown() : id === 'influences' ? swaysShelf() : has(id === 'lignees' ? 'arbre' : id))) { delete names[id]; if (shelf === id) shelf = 'creatures'; }
    const tabs = Object.keys(names).length < 2 ? '' : `<nav class="mfd-shelves" role="group" aria-label="${esc(tr('Collection'))}">${Object.keys(names).map((id) => `<button type="button" data-act="col-shelf" data-id="${id}" aria-pressed="${id === shelf}">${SIGN[id]}${esc(names[id])}${S[id] ? `<small>${S[id].filter((k) => k.up).length}${id === 'artefacts' ? '' : ' / ' + S[id].length}</small>` : ''}</button>`).join('')}</nav>`;
    const page = (sort, body, panel, cls) => `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><i class="mfd-dim"></i><div class="mfm-page mfd-coll${partly()}"><header class="mfm-head mfd-head">${MFMenu.nav()}<h1>${esc(tr('Collection'))}</h1>${skies()}${sort}${purse(EMBER, MFCollection.embers(), tr('Braises'))}${btn('decks', '', tr('Decks'))}${toLots()}</header>`
      + `<main class="mfd-main">${body}<aside class="mfm-panel mfd-detail${cls || ''}" aria-label="${esc(tr('Carte choisie'))}">${panel}</aside></main></div>`;
    if (S[shelf]) {
      const l = S[shelf], k = l.find((e) => e.id === picked) || l.find((e) => e.up) || l[0]; picked = k.id;
      return page('<div class="mfd-sort"></div>', `<div class="mfd-shelf">${tabs}${shelf === 'pouvoirs' ? noPower() : shelf === 'artefacts' && noArtefact() ? `<p class="mfd-nopower"><span><b>${esc(tr("Aucun artefact pour l'instant."))}</b> ${esc(questText(sky()))}</span></p>` : ''}<section>${l.map(item).join('')}</section></div>`, about(k), ' is-about');
    }
    const all = cardsOf(sky()).filter(hasRank), n = all.reduce((t, c) => t + MFCollection.copies(c.key), 0), refs = MFCollection.lineages(), order = ORDER[sortOf('cardSort')];
    if (!all.some((c) => c.key === picked && MFCollection.copies(c.key))) picked = (all.find((c) => MFCollection.copies(c.key)) || { key: '' }).key;
    const cell = (c) => {
      const own = MFCollection.copies(c.key), can = has('reunion') && ripe(c);
      if (!own) return `<i class="mfd-none" aria-label="${esc(fill(tr('Carte à obtenir : {0}'), fullName(c, sky())))}">${NUMERALS[rankOf(c)]}</i>`;
      return `<button type="button" class="${kindOf(c)}${news(c.key) ? ' is-new' : ''}${can ? ' is-ripe' : ''}" data-act="col-pick" data-id="${c.key}" aria-pressed="${picked === c.key}" aria-label="${esc(fullName(c, sky()) + ' × ' + own + (can ? ', ' + tr('à réunir') : ''))}">${img(artOf(c, sky()))}<i>${NUMERALS[rankOf(c)]}</i>${chip(c.key)}<em>×${own}</em>${can ? SIGN.unite : ''}</button>`;
    };
    return page(sortBy('cardSort', 'col-sort', [['lignee', tr('Lignée')], ['rang', tr('Rang')], ['nombre', tr('Nombre')]].concat(has('reunion') ? [['reunir', tr('À réunir')]] : [])), `<div class="mfd-grid${order ? ' is-flat' : ''}">${tabs}${order ? `<section>${all.filter((c) => MFCollection.copies(c.key)).sort(order).map(cell).join('')}</section>` : refs.map((ref) => `<section${MFCollection.discovered(ref) ? '' : ' class="is-locked"'}><h2>${MFCollection.line(ref) && has('arbre') ? `<button type="button" class="mfl-line" data-act="line-open" data-id="${ref}">${esc(lineage(ref))}<small><svg viewBox="0 0 24 32" aria-hidden="true"><path d="M12 1Q23 12 12 31Q1 12 12 1Z"/></svg>${esc(fill(tr('Niveau {0}'), MFCollection.line(ref).level))}</small></button>` : esc(lineage(ref))}</h2>${all.filter((c) => c.ref === ref).map(cell).join('')}</section>`).join('')}`
      + `<footer><p class="mfd-total">${esc(fill(tr('{0} cartes'), n))}</p>${noPower()}${has('reunion') ? `<p>${SIGN.unite}${esc(fill(tr('{0} cartes libres : elles peuvent se réunir.'), LOTS.fuse))}</p>` : ''}${MFSettings.get('debugMode') && MFAccount.draft() ? btn('col-reset', '', tr('Remettre la collection à zéro (test)')) : ''}</footer></div>`, detail(all.find((c) => c.key === picked && MFCollection.copies(c.key))));
  }

  /* --- After a victory: the opponent's deck, face down (docs/17 « Butin ») --- */
  const LOOT_HALF = 0.4;   // s: its face appears (mfd-loot in decks.css)
  let turned = -1;   // place of the card just drawn: the only one that turns over
  function wonCard(key, sky, turns, note) {
    const c = cardsOf(sky).find((k) => k.key === key), name = nameOf(c, sky), n = MFCollection.copies(key);
    return `<article class="mfd-card ${kindOf(c)}${turns ? ' is-turning' : ''}" aria-label="${esc(fullName(c, sky))}"><div class="mfd-pic">${img(artOf(c, sky))}<i>${NUMERALS[rankOf(c)]}</i></div><b${name.length > 15 ? ' class="is-long"' : ''}>${esc(name)}</b>`
      + `<div class="mfd-step is-fixed">${esc(note ? note(n) : n > 1 ? fill(tr('{0} possédées'), n) : tr('Nouvelle carte'))}</div>${turns ? img(ART + 'card-dos.jpg', 'mfd-loot-veil') : ''}</article>`;
  }
  /* A deck face down, and the cards already drawn from it. `act`: what a click does, or nothing for the player who only watches. */
  function spreadOut(l, act, note) {
    const N = l.keys.length, left = l.n - l.got.length;
    return `<section class="mfd-loot-spread${left ? '' : ' is-over'}${l.due ? ' is-whole' : ''}" style="--cols:${l.due ? Math.ceil(N / 2) : N};--cols-tall:${Math.ceil(N / (l.due ? 5 : 3))}">`
      + l.keys.map((k, i) => { const got = l.got.indexOf(i) >= 0; return `<button type="button" ${act || 'tabindex="-1"'} data-id="${i}"${got ? ' class="is-drawn"' : ''}${got || !left || !act ? ' aria-disabled="true"' : ''} aria-label="${esc(fill(tr('Carte {0} sur {1}, face cachée'), i + 1, N))}">${img(ART + 'card-dos.jpg')}</button>`; }).join('')
      + `</section><section class="mfd-loot-won">${Array.from({ length: l.n }, (_, k) => (k < l.got.length ? wonCard(l.keys[l.got[k]], l.sky, l.got[k] === turned, note) : '<div class="mfd-loot-slot"></div>')).join('')}</section>`;
  }
  /* The loser of a duel for cards watches the winner draw from their deck (docs/17 « Mise »): same table, and the winner's pointer (js3d/duel.js). */
  const HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2l15 11-7 .8L16 21l-3.4 1.6-3.8-7.3L4 20z"/></svg>';
  let at = null;   // where the pointer is drawn, on its way to where it was last seen
  function watch() {
    const l = Duel.watch(), left = l.n - l.got.length; at = null;
    return `<div class="mfm-bg">${img(ART + 'bg-' + l.sky + '.jpg')}</div><i class="mfd-dim"></i><div class="mfm-page mfd-loot"><header><h1>${esc(tr('Votre deck'))}</h1><p role="status">${esc(left > 1 ? fill(tr('Votre adversaire pioche. Encore {0} cartes.'), left) : left ? tr('Votre adversaire pioche. Encore une carte.') : tr('Ces cartes rejoignent sa collection.'))}</p></header>`
      + '<main>' + spreadOut(l, '', (n) => (n ? fill(tr('Il vous en reste {0}'), n) : tr('La dernière')))
      + `<footer><button type="button" class="${left ? 'mfm-second' : 'mfm-play'}" data-act="watched">${esc(left ? tr('Passer') : tr('Continuer'))}</button></footer></main><i class="mfd-hand" aria-hidden="true" hidden>${HAND}</i></div>`;
  }
  function turns(i) { turned = i; Sound.reveal(LOOT_HALF); }
  /* Every image: the pointer of the winner goes on towards the place last received. */
  function follow(eye) {
    const page = document.querySelector('.mfm:not([hidden]) .mfd-loot'), hand = page && page.querySelector('.mfd-hand'), cell = hand && eye && page.querySelector(`.mfd-loot-spread [data-id="${eye.i}"]`); if (!cell) return;
    const p = page.getBoundingClientRect(), c = cell.getBoundingClientRect(), over = page.querySelector('.is-eyed'), on = eye.u >= 0 && eye.u <= 1.6 && eye.v >= 0 && eye.v <= 1 && !cell.classList.contains('is-drawn') ? cell : null;
    const x = Math.max(0, Math.min(p.width, c.left - p.left + eye.u * c.width)), y = Math.max(0, Math.min(p.height, c.top - p.top + eye.v * c.height));
    at = at ? { x: at.x + (x - at.x) * 0.3, y: at.y + (y - at.y) * 0.3 } : { x: x, y: y };
    hand.hidden = false; hand.classList.toggle('is-touch', eye.touch); hand.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    if (over !== on) { if (over) over.classList.remove('is-eyed'); if (on) on.classList.add('is-eyed'); }
  }
  /* The winner's side: which card the pointer is on or nearest to, and where. */
  function look(e, root) {
    const spread = root.querySelector('.mfd-loot-spread'); if (!spread || !Duel.live()) return;
    let cell = e.target.closest && e.target.closest('.mfd-loot-spread [data-id]');
    if (!cell) { let best = Infinity; for (const b of spread.children) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < best) { best = d; cell = b; } } }
    const r = cell.getBoundingClientRect(); Duel.looks({ i: +cell.dataset.id, u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height, p: e.pointerType === 'touch' ? 1 : 0 });
  }
  function loot() {
    const l = MFCollection.loot(), left = l.n - l.got.length, F = FACTIONS[l.sky].nom, open = MFCollection.open(l.sky);
    const say = left > 1 ? fill(l.due ? tr('Encore {0} cartes à piocher.') : tr('Encore {0} cartes de Terre à piocher.'), left) : left ? (l.due ? tr('Encore une carte à piocher.') : tr('Encore une carte de Terre à piocher.')) : open ? tr('Ces cartes ont rejoint votre collection.') : fill(tr("Ces cartes sont à vous. Elles serviront quand vous aurez débloqué ce peuple : {0}."), F);
    return `<div class="mfm-bg">${img(ART + 'bg-' + l.sky + '.jpg')}</div><i class="mfd-dim"></i><div class="mfm-page mfd-loot"><header><h1>${esc(fill(tr('Deck adverse : {0}'), F))}</h1><p role="status">${esc(say + (left && Duel.live() ? ' ' + tr('Votre adversaire peut suivre vos gestes en direct.') : ''))}</p></header>`
      + '<main>' + spreadOut(l, 'data-act="loot-draw"')
      + `<footer${left ? ' class="is-waiting"' : ''}><button type="button" class="mfm-play" data-act="loot-done" data-id=""${left ? ' disabled' : ''}>${esc(tr('Continuer'))}</button>${open ? `<button type="button" class="mfm-second" data-act="loot-done" data-id="collection"${left ? ' disabled' : ''}>${esc(tr('Voir la collection'))}</button>` : ''}</footer></main></div>`;
  }

  /* --- Lesson on decks: the three ways to get cards (docs/17) --- */
  function ways() {
    const way = (id, art, name, note) => `<article class="mfm-big" data-way="${id}"><span class="mfm-card"><span class="mfm-pic">${img(ART + art)}</span><b>${esc(name)}</b><small>${esc(note)}</small></span></article>`;
    return `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><i class="mfd-dim"></i><div class="mfm-page mfd-ways"><main>`
      + way('ia', 'card-duel.jpg', tr("Battre l'IA"), tr('Rangs I et II')) + way('joueur', 'card-multi.jpg', tr('Battre un joueur'), tr('Cartes mises en jeu')) + way('lots', 'sortelle.jpg', tr('Cartomancienne'), tr('Contre des Braises')) + '</main></div>';
  }

  /* After a lost duel for cards (docs/17 « Mise »): what the opponent takes. */
  const cardOf = (key) => { const m = RANK_KEY.exec(key), sky = m ? BUILDING_DEFS[m[1]].faction : INFLUENCES[key.split('.')[1]].from; return { c: cardsOf(sky).find((k) => k.key === key), sky: sky }; };
  function lost(keys) {
    return `<div class="mfd-loot-won mfd-lost">${keys.map((key) => { const { c, sky } = cardOf(key), name = nameOf(c, sky), n = MFCollection.copies(key); return `<article class="mfd-card ${kindOf(c)}" aria-label="${esc(fullName(c, sky))}"><div class="mfd-pic">${img(artOf(c, sky))}<i>${NUMERALS[rankOf(c)]}</i></div><b${name.length > 15 ? ' class="is-long"' : ''}>${esc(name)}</b><div class="mfd-step is-fixed">${esc(n ? fill(tr('Il vous en reste {0}'), n) : tr('La dernière'))}</div></article>`; }).join('')}</div>`;
  }

  // Cards that have just joined the collection: shown at the fortune teller's and marked in the collection.
  function unveiled(keys) { shelf = 'creatures'; fresh = keys; picked = keys[0] || ''; }

  /* Would this purchase lack embers? Then `lack` says how many. */
  function short(id) { if (held || (id === 'faction' ? !ask : id === 'any' ? !!step : (!want || MFCollection.named().indexOf(want) < 0))) return false; lack = (id === 'chosen' && MFCollection.freeLots(BUILDING_DEFS[want].faction) ? 0 : LOTS[id]) - MFCollection.embers(); return lack > 0; }

  /* --- Actions. Returns true when the screen must be redrawn. --- */
  function act(name, id, ui) {
    naming = false;   // any other gesture ends the typing of a name
    if (/^(deck-(tab|rank|spot|step|sort|add|copy|sky|fill)|col-place|lot-deck)$/.test(name) || (name === 'deck-pick' && +id === MFDecks.index() && kit)) { const was = kit; kit = false; if (was && name === 'deck-pick') { tapped = { id: id, at: Date.now() }; return true; } if (was && name === 'deck-spot' && spot === id) return true; }   // back to the cards
    if (name === 'set-open') { kit = id === 'on' || !kit; if (kit) toBench(); }
    else if (name === 'set-use') MFDecks.useSet(+id);
    else if (name === 'set-add') { if (!MFDecks.addSet()) return false; kit = true; Sound.select(); }
    else if (name === 'set-drop') { if (!confirm(tr('Défaire ce set ? Ses decks restent.')) || !MFDecks.dropSet()) return false; }
    else if (name === 'set-join') { if (!MFDecks.joinSet(+id)) return false; Sound.deal(1, 0); }
    else if (name === 'set-leave') { if (!MFDecks.leaveSet(+id)) return false; }
    else if (name === 'set-raise') { if (!MFDecks.raiseInSet(+id)) return false; Sound.deal(1, 0); }
    else if (name === 'set-compose') { if (!MFDecks.composeSet(tr('Deck'))) return false; Sound.deal(5, 0.05); }
    else if (name === 'set-mend') { if (!MFDecks.mendSet(+id)) return false; Sound.deal(3, 0.05); }
    else if (name === 'set-see') { MFDecks.pick(+id); kit = false; }
    else if (name === 'deck-tab') { tab = id; if (byRank() && BUILDING_DEFS[id]) MFSettings.set('deckSort', 'lignee'); toBench(); }   // a row of the table opens its lineage
    else if (name === 'deck-rank') { tab = id; if (!byRank()) MFSettings.set('deckSort', 'rang'); toBench(); }   // the head of a column, its rank
    else if (name === 'deck-sort') { if (MFSettings.get('deckSort') === id) return false; MFSettings.set('deckSort', id); const m = RANK_KEY.exec(spot); if (m) tab = m[id === 'rang' ? 2 : 1]; }   // around the same card
    else if (name === 'col-sort') { if (MFSettings.get('cardSort') === id) return false; MFSettings.set('cardSort', id); }
    else if (name === 'deck-step') { const [key, by] = id.split('/'); if (!MFDecks.change(key, +by)) return false; spot = key; Sound.select(); }
    else if (name === 'deck-point') { const [key, k, by] = id.split('/'); if (!MFDecks.setPoint(key, k, +by)) return false; Sound.select(); }
    else if (name === 'deck-spot') { if (id) { if (spot === id) return false; spot = id; } else { const d = MFDecks.cur(), l = cardsOf(d.faction).filter((k) => rankOf(k) && MFDecks.room(d, k.key) > 0 && MFDecks.copies(d, k.key)), c = l.find((k) => k.key === spot) || l[0]; if (!c) return false; spot = c.key; tab = c.ref; if (byRank()) MFSettings.set('deckSort', 'lignee'); toBench(); } }   // from the advice: a card that can take a point
    else if (name === 'deck-pick') {
      const now = Date.now(), twice = tapped.id === id && now - tapped.at < TWICE_MS; tapped = { id: twice ? '' : id, at: now };   // the first click has drawn the page again: the browser does not always call it a double click
      if (twice && +id === MFDecks.index()) { naming = true; was = MFDecks.cur().name; } else if (+id === MFDecks.index()) return false; else MFDecks.pick(+id);
    }
    else if (name === 'deck-add') MFDecks.add(tr('Deck'));
    else if (name === 'deck-copy') MFDecks.copy(tr('Deck'));
    else if (name === 'deck-drop') { const d = MFDecks.cur(); if (total(d) && !confirm(fill(tr('Supprimer le deck « {0} » ?'), MFDecks.title(d)))) return false; MFDecks.drop(); }
    else if (name === 'deck-trim') MFDecks.trim();
    else if (name === 'deck-fill') { if (!MFDecks.fill()) return false; Sound.upgrade(); }
    else if (name === 'deck-lots') { enter(); ui.mode = 'lots'; return false; }
    else if (name === 'deck-trials') { if (!MFProgress.unlocked('defi')) return false; Trials3D.view(sky()); ui.mode = 'defis'; return false; }   // on the gods of the pantheon shown here
    else if (name === 'deck-sky') { if (id === sky() || !MFDecks.sky(id)) return false; picked = ''; fresh = []; }
    else if (name === 'lot-sky') { enter(id); ui.mode = 'lots'; return false; }
    else if (name === 'lot-skies') { if (held) return false; lay('skies'); }
    else if (name === 'lot-take') { const l = id === 'all' ? left() : laid[+id] ? [+id] : []; if (!settled || !l.length) return false; pickUp(l); }
    else if (name === 'lot-table') {
      if (going) return false;
      if (!MFCollection.open(id)) { if (ask === id) return false; ask = id; said = 0; Sound.veil(); return true; }
      ask = ''; going = id;
      setTimeout(() => { if (going !== id || ui.mode !== 'lots' || !MFDecks.sky(id)) return; lay('lineages'); MFMenu.refresh(); }, calm() ? 300 : GO_MS);
    }
    else if (name === 'lot-heaven') { if (!MFCollection.firstDue() || (first && first.sky === id) || !CARD_DECKS[id]) return false; first = { sky: id }; Sound.deal(1, 0); toBoon(); }
    else if (name === 'lot-gift') {
      if (!first || first.n) return false;
      const n = MFCollection.firstDeck(first.sky), mine = first; if (!n) { first = null; return true; }
      mine.n = n; tab = spot = ''; Sound.upgrade();
      setTimeout(() => {
        if (first !== mine || ui.mode !== 'lots') return;
        mine.shown = true; mine.turn = !calm(); if (mine.turn) Sound.deal(9, 0.07); Sound.reveal(calm() ? 0 : GIFT_TURN); toView(); MFMenu.refresh();
      }, calm() ? 300 : GO_MS);
    }
    else if (name === 'lot-deck') { if (first && first.shown) tab = kin()[0]; first = null; ui.mode = 'decks'; return false; }   // on the lineage that climbs highest, not on one still to be found
    else if (name === 'lot-for') { MFDecks.sky(BUILDING_DEFS[id].faction); enter(); lay('lineages'); want = id; ui.mode = 'lots'; return false; }   // from its lineage card
    else if (name === 'lot-pack') {
      if (pack >= 0 || (held && held.ref)) return false;
      if (!held) { if (said === 3) return false; said = 3; Sound.veil(); return true; }   // embers first
      const taken = held; pack = +id; Sound.deal(1, 0);
      setTimeout(() => { if (held !== taken || ui.mode !== 'lots') return; held = null; pack = -1; reveal(taken.keys); MFMenu.refresh(); }, calm() ? 300 : PICK_MS);
    }
    else if (name === 'lot-pile') { if (held) return false; want = id; said = 0; Sound.deal(1, 0); }
    else if (name === 'col-open') { const m = RANK_KEY.exec(picked); if (m) shelf = 'creatures'; if (m) MFDecks.sky(BUILDING_DEFS[m[1]].faction); ui.mode = 'collection'; return false; }
    else if (name === 'col-pick') { if (picked === id) return false; picked = id; earned = ''; }
    else if (name === 'col-shelf') { if (shelf === id) return false; shelf = id; Sound.select(); }
    else if (name === 'col-fuse') { const to = MFCollection.fuse(id); if (!to) return false; unveiled([to]); Sound.reveal(0); }
    else if (name === 'col-level') { if (!MFCollection.levelUp(id)) return false; fresh = []; earned = id; Sound.upgrade(); return true; }
    else if (name === 'col-place') { spot = id; id = tab = RANK_KEY.exec(id)[1]; if (byRank()) MFSettings.set('deckSort', 'lignee'); MFDecks.sky(BUILDING_DEFS[id].faction); ui.mode = 'decks'; return false; }
    else if (name === 'col-burn') { if (!MFCollection.burn(id)) return false; fresh = []; Sound.upgrade(); }
    else if (name === 'col-reset') { if (!confirm(tr('Remettre la collection à zéro ? Vos cartes et vos Braises seront perdues.'))) return false; MFCollection.reset(); MFDecks.load(); unveiled([]); return false; }   // no deck any more: DeckLesson.guard leads to the fortune teller
    else if (name === 'loot-draw') { if (!MFCollection.lootDraw(+id)) return false; Duel.drew(+id); turned = +id; Sound.reveal(LOOT_HALF); }
    else if (name === 'lot-kind') { const what = id === 'any' ? '' : 'skies'; if (held || going || !step === !what) return false; sweep(); lay(what); }
    else if (name === 'lot-draw' && short(id)) { said = 4; }   // she says how many embers are missing
    else if (name === 'lot-draw' && id === 'faction') { if (ask && MFCollection.openSky(ask)) lay('lineages'); return false; }   // the reward screen comes first (js/menu-ui.js), then its cards
    else if (name === 'lot-draw') {
      if (held || going || (id === 'chosen' ? !want || step !== 'lineages' : step)) return false;
      const before = known(), free = id === 'chosen' && MFCollection.freeLots(sky()) > 0, keys = MFCollection.draw(id === 'chosen' ? want : null); if (!keys) return false;
      sweep(); const lot = { keys: keys, known: before, free: free };
      if (id === 'chosen') {
        lot.ref = want; held = lot; said = 0; Sound.deal(1, 0); toView();
        setTimeout(() => { if (held !== lot || ui.mode !== 'lots') return; held = null; reveal(keys); MFMenu.refresh(); }, calm() ? 300 : PICK_MS);
      } else { lay(''); deal = false; held = lot; spread = true; said = 2; Sound.upgrade(); if (!calm()) setTimeout(() => { if (held === lot) Sound.deal(9, 0.1); }, PAID_MS); }
    }
    else return false;
    return true;
  }
  /* A field changed: the deck name is written in place, so that typing is never interrupted. True: redraw. */
  function input(el, root) {
    if (el.dataset.act === 'deck-name') { MFDecks.rename(el.value); const b = root.querySelector('.mfd-list [aria-pressed="true"] b'); if (b) b.textContent = MFDecks.title(MFDecks.cur()); if (el.dataset.id === 'tab') { el.size = width(el.value); el.parentNode.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
    return false;
  }
  /* Lesson on decks (js3d/deck-lesson.js): opens a tab, and chooses a card of the collection. */
  function show(id, key) { kit = false; if (byRank() && BUILDING_DEFS[id]) MFSettings.set('deckSort', 'lignee'); spot = ''; step = ''; laid = []; ask = ''; deal = false; held = null; pack = -1; going = ''; tab = id; shelf = 'creatures'; picked = key || ''; fresh = []; said = 0; }
  /* For the sheets of js3d/deck-lesson.js: a card of the deck that can take a point, or '' ; the fortune teller is giving something. */
  const pointable = () => { const d = MFDecks.cur(); return (cardsOf(d.faction).find((k) => rankOf(k) && MFDecks.copies(d, k.key) && MFDecks.room(d, k.key) > 0) || { key: '' }).key; };
  const busy = () => giving() || !!held || !!going || laid.some(Boolean);
  /* From the end of a match: to the fortune teller, to spend the embers just won. */
  function spoils() { enter(); const free = MFCollection.freeSky(); if (free && !laid.length && !later && MFDecks.sky(free)) lay('lineages'); }   // straight to the gift
  /* Back at her table from the collection: laid out afresh, on the same closed sky if one was asked for. What she was doing stopped when the player left. */
  function back() { enter(step === 'skies' ? ask : ''); }
  return { openSet: (v) => { kit = v; }, playedName: (key, F) => nameOf(cardsOf(F).find((c) => c.key === key), F), skies: skies, lineage: lineage, holding: () => !!held, resume: resume, won: unveiled, spoils: spoils, back: back, decks: decks, collection: collection, sortelle: sortelle, loot: loot, watch: watch, turns: turns, follow: follow, look: look, ways: ways, lost: lost, fullName: (key) => { const { c, sky } = cardOf(key); return fullName(c, sky); }, act: act, input: input, named: named, show: show, tab: () => tab, spot: () => spot, ripe: ready, pointable: pointable, busy: busy, reveal: (n) => { part = n; } };
})();
