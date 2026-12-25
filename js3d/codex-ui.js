/* =====================================================================
 * Myths Fight 3D — codex-ui.js
 * The Codex (docs/07 « Codex »): its first page, the creatures, the powers with the artefacts, and the guide. The story stays in js/menu-ui.js.
 * Everything is chosen as a card, laid on a table or held in a hand. A card the player never had is face down (MFCollection.known).
 * It describes the rules, it does not hold them: every number is read from js/data.js, and the state of a power at level 1 from js/sim.js.
 * js/menu-ui.js shows these pages (MFMenu) and sends here every action whose name starts with 'codex-', then redraws.
 * Look & sizes: assets/ui/menus/codex.css.
 * ===================================================================== */
const CodexUI = (function () {
  const ART = 'assets/ui/menus/', NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], RANKS = [1, 2, 3, 4, 5, 6, 7];
  const esc = (s) => MFMenu.esc(s), fill = (s, ...v) => MFMenu.fill(s, ...v), pct = (v) => Math.round(v * 100);
  const img = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="" draggable="false" decoding="sync">`;
  const icon = (ref) => `assets/ui/build-icons/${ref}.png`;
  let sky = '', ref = '', rank = 1, gift = '', chapter = -1;   // what is on screen ; no `ref`: all the lineages of the sky ; chapter -1: all of them ; gift: 'p.<index of a power>' or 'a.<artefact>'

  const sees = (key) => MFCollection.known(key, skyNow()), ranksOf = (id) => RANKS.filter((r) => sees(id + '.' + r)), hidden = () => tr('Carte à découvrir');
  const skyNow = () => sky || (sky = MFDecks.cur().faction);
  const isTower = (id) => BUILDING_DEFS[id].type === 'tower';
  const refsOf = (s) => FACTIONS[s].lineages.map((l) => l.creatureId).concat(towersOf(s));
  const lineOf = (id) => FACTIONS[BUILDING_DEFS[id].faction].lineages.find((l) => l.creatureId === id);
  const lineName = (id) => (isTower(id) ? tr('Tour') : lineOf(id).lignee), nameAt = (id, r) => (isTower(id) ? towerIdentity(id, r).nom : creatureName(id, r));
  const tierName = (r) => (r === 7 ? tr('Divin') : r > 4 ? tr('Mythologique') : r > 2 ? tr('Surnaturel') : tr('Mortel'));
  const lookOf = (id, r) => CardFace.cssOf({ kind: isTower(id) ? 'tour' : r === 1 ? 'lignee' : 'rang', ref: id, rank: r });
  const ROLE = { tank: () => tr('Rempart'), melee: () => tr('Mêlée'), heavy: () => tr('Colosse'), ranged: () => tr('Tir'), aoe: () => tr('Magie'), fast: () => tr('Rapide'), flyer: () => tr('Volant') };
  const btn = (act, id, label, cls) => `<button type="button" class="${cls || 'mfm-second'}" data-act="${act}" data-id="${id}">${esc(label)}</button>`;

  const head = (title, more) => `<header class="mfm-head">${MFMenu.nav()}<h1>${esc(title)}</h1>${more || ''}</header>`;
  const frame = (bg, title, more, main) => `<div class="mfm-bg is-dim">${img(ART + bg)}</div><div class="mfm-fade"></div><div class="mfm-page">${head(title, more)}${main}</div>`;
  const skies = () => `<nav class="mfm-gods" aria-label="${esc(tr('Panthéon'))}">${FACTION_MENU_IDS.map((s) => `<button type="button" data-act="codex-sky" data-id="${s}" aria-pressed="${s === skyNow()}">${esc(FACTIONS[s].nom)}</button>`).join('')}</nav>`;

  /* --- First page --- */
  function hub() {
    const card = (act, id, art, name, note) => `<button type="button" class="mfm-big" data-act="${act}" data-id="${id}"><span class="mfm-card"><span class="mfm-pic">${img(ART + art)}</span><b>${esc(name)}</b><small>${esc(note)}</small></span></button>`;
    const small = (act, id, art, name, note) => card(act, id, art, name, note);
    return `<div class="mfm-bg">${img(ART + 'bg-codex.jpg')}</div><div class="mfm-fade"></div><div class="mfm-page">${head(tr('Codex'))}<main class="mfx-hub"><div class="mfm-trio is-four">`
      + card('entry', 'creatures', 'card-galerie.jpg', tr('Créatures'), tr('Chaque lignée, du rang I au rang VII')) + card('entry', 'pouvoirs', '../cards/pouvoir-poseidon.jpg', tr('Pouvoirs'), tr('Les faveurs des dieux et les artefacts'))
      + card('entry', 'histoire', 'card-histoire.jpg', tr('Histoire'), tr('Le monde et le choc des panthéons')) + card('entry', 'guide', 'card-guide.jpg', tr('Guide'), tr('Les règles, les cartes et les commandes'))
      + `</div><nav class="mfm-trio mfx-more">${small('film', '', 'card-film.jpg', tr('Prologue'), tr("Le film d'ouverture"))}${MFProgress.inMenu('intro') ? '' : small('mode', 'intro', 'card-intro.jpg', tr('Introduction'), tr("Rejouer la leçon d'Athéna"))}`   // the lesson has left the main menu
      + `${small('entry', 'bestiaire', 'bg-svarga.jpg', tr('Galerie 3D'), tr('Tout voir de près'))}</nav></main></div>`;
  }

  /* --- Creatures and towers --- */
  // What an attack does to each armour, and the other way round. The divine type is left out: no creature has it.
  const against = (atk, good) => Object.keys(ARM_LABELS).filter((a) => a !== 'divine' && (good ? typeMult(atk, a) > 1 : typeMult(atk, a) < 1)).map((a) => ARM_LABELS[a]);
  const facing = (arm, bad) => Object.keys(ATK_LABELS).filter((a) => a !== 'divine' && (bad ? typeMult(a, arm) > 1 : typeMult(a, arm) < 1)).map((a) => ATK_LABELS[a]);
  // What each ability does, for those whose data has no text of its own.
  const ABILITY = {
    appel: (c) => fill(tr('Sa jauge pleine, il lève sa lance : {0} Myrmidons apparaissent derrière lui. Une seule fois.'), c.squadCount || CFG.phalange.defenseUltime.squadCount),
    'charge-ares': () => tr('Vous visez un point : il fonce tout droit, piétine et étourdit les ennemis sur son chemin.'),
    'defense-ultime': () => tr('Avec son escouade, il forme un carré de boucliers : plus lent, mais bien mieux protégé.'),
    trait: () => tr("Vous désignez un ennemi visible, même très loin : la flèche le tue. Une créature Divine y survit, gravement blessée."),
    constriction: () => tr("Il s'enroule autour de sa proie, l'étouffe et finit par la tuer."),
    catapulter: () => tr('Vous visez un endroit, même lointain : il y lance un rocher qui écrase tout autour.'),
    'oeil-fulgurant': () => tr('Un rayon jaillit de son œil et traverse tous les ennemis alignés.'),
    'cri-euryale': () => tr('Un cri qui ralentit les ennemis, puis les cloue sur place.'),
    'regard-petrifiant': () => tr("Vous visez une direction : les ennemis devant elle deviennent pierre. Un coup au corps à corps brise la statue."),
  };
  function abilities(st) {
    const own = st.capacites.map((c) => ({ nom: tr(c.nom), desc: ABILITY[c.id] ? ABILITY[c.id](c) : tr(c.desc || ''), how: c.type === 'activable' ? tr('Vous la lancez') : tr('Se lance seule') }));
    return own.concat(creaturePassives(st).map((p) => ({ nom: p.nom, desc: p.desc, how: tr('Permanente') })));
  }
  const statList = (rows) => `<dl class="mfx-stats">${rows.map(([key, label, v]) => `<div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HUD3D.STAT[key]}"/></svg>${esc(label)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const duel = (title, type, rows) => `<div><h3>${esc(title)} <b>${esc(type)}</b></h3>${rows.filter((r) => r[1].length).map(([label, list]) => `<p><span>${esc(label)}</span> ${esc(list.join(', '))}</p>`).join('')}</div>`;
  const relicChips = (ids) => `<p class="mfx-chips">${ids.map((id) => `<button type="button" data-act="codex-relic" data-id="${id}">${img(artefactArt(id))}${esc(ARTEFACTS[id].nom)}</button>`).join('')}</p>`;

  function sheet(id, r) {
    const tower = isTower(id), L = tower ? null : lineOf(id), st = tower ? towerStats(id, r) : computeStats(id, r), D = BUILDING_DEFS[id], P = demeureParams(id, r), rate = (v) => v.toLocaleString(MFI18N.getLang(), { maximumFractionDigits: 2 }) + ' /s';
    const atk = tower ? D.attack : st.attack, arm = tower ? 'batiment' : st.armor, own = MFCollection.copies(id + '.' + r), lore = tower ? towerIdentity(id, r).lore : rankContent(L.rankLore, r) || L.lore;
    const rows = [['hp', tr('PV'), st.hp], ['dmg', tr('Dégâts'), st.dmg], ['atkSpeed', tr('Cadence'), rate(st.atkSpeed)], ['range', tr('Portée'), st.range]].concat(tower ? [] : [['speed', tr('Vitesse'), st.speed], ['vision', tr('Vision'), st.vision]]);
    const powers = tower ? [] : abilities(st), relics = tower ? [] : Object.keys(ARTEFACTS).filter((a) => canCarry(a, id));
    return `<section class="mfm-panel mfx-sheet" tabindex="0"><header><div><h2>${esc(nameAt(id, r))}</h2><p>${esc([lineName(id), fill(tr('Rang {0}'), NUMERALS[r]), tierName(r)].concat(own ? [fill(tr('{0} dans votre collection'), own)] : []).join(' · '))}</p></div>${btn('codex-3d', id + '@' + r, tr('Voir en 3D'))}</header><p class="mfx-lore">${esc(lore)}</p>${statList(rows)}`
      + `<div class="mfx-duel">${duel(tr('Attaque'), ATK_LABELS[atk], [[tr('Forte contre'), against(atk, true)], [tr('Faible contre'), against(atk, false)]])}${duel(tr('Armure'), ARM_LABELS[arm], [[tr('Craint'), facing(arm, true)], [tr('Résiste à'), facing(arm, false)]])}</div>`
      + (powers.length ? `<h3>${esc(tr('Capacités'))}</h3><dl class="mfx-abilities">${powers.map((p) => `<div><dt>${esc(p.nom)} <small>${esc(p.how)}</small></dt><dd>${esc(p.desc)}</dd></div>`).join('')}</dl>` : '')
      + `<h3>${esc(tower ? tr('Tour') : tr('Demeure'))}</h3><div class="mfx-home">${img(icon(id))}<p><b>${esc(tower ? towerIdentity(id, r).nom : D.nom)}</b> ${esc(tower ? tr('Elle peut se poser sur la route, et ne prend la place d\'aucune demeure.') : fill(tr("Une vague toutes les {0} s, et +{1} or de revenu."), P.interval.toLocaleString(MFI18N.getLang()), P.income))} ${esc(fill(r === 1 ? tr('La carte coûte {0} or.') : tr('La carte de ce rang coûte {0} or.'), P.cost))}</p></div>`
      + (relics.length ? `<h3>${esc(tr('Peut porter'))}</h3>${relicChips(relics)}` : '') + '</section>';
  }
  /* All the lineages of a sky, on a table: each one shows the highest rank the player knows. */
  function spread(s, refs) {
    const all = refs.reduce((n, id) => n + ranksOf(id).length, 0), lay = refs.map((id) => {
      const got = ranksOf(id), r = got[got.length - 1]; if (!r) return CardFace.html({ act: 'codex-hidden', id: id, back: hidden() });
      return CardFace.html({ act: 'codex-ref', id: id, css: lookOf(id, r), art: CardFace.portrait(id, r), name: lineName(id), rank: r, more: `<span class="mfx-pips" aria-label="${esc(fill(tr('{0} rangs sur {1}'), got.length, 7))}">${RANKS.map((n) => `<i${got.indexOf(n) >= 0 ? ' class="is-got"' : ''}></i>`).join('')}</span>` });
    });
    return `<main class="mfx-table-top"><div class="mfx-lay">${lay.join('')}</div><p class="mfx-cue">${esc(all === refs.length * 7 ? tr('Toutes les cartes de ce ciel sont dévoilées.') : MFCollection.open(s) ? fill(tr('{0} cartes dévoilées sur {1}. Les autres se retournent en rejoignant votre collection.'), all, refs.length * 7) : tr("Ce ciel s'ouvre chez la Cartomancienne. Ses cartes se dévoileront une à une."))}</p></main>`;
  }
  function creatures() {
    const s = skyNow(), refs = refsOf(s), got = refs.indexOf(ref) < 0 ? [] : ranksOf(ref); if (!got.length) ref = '';
    if (!ref) return frame(`bg-${s}.jpg`, tr('Créatures'), skies(), spread(s, refs));
    if (got.indexOf(rank) < 0) rank = got.filter((r) => r < rank).pop() || got[0];
    const hand = RANKS.map((r, i) => CardFace.html(got.indexOf(r) < 0 ? { act: 'codex-hidden', id: r, back: hidden(), style: '--i:' + i } : { act: 'codex-rank', id: r, on: r === rank, css: lookOf(ref, r), art: CardFace.portrait(ref, r), name: nameAt(ref, r), rank: r, style: '--i:' + i })).join('');
    const face = `<div class="mfx-face"><article class="mfd-card ${lookOf(ref, rank)}"><div class="mfd-pic">${img(CardFace.portrait(ref, rank))}<i>${NUMERALS[rank]}</i></div><b class="is-long">${esc(nameAt(ref, rank))}</b></article><nav class="mfx-hand" aria-label="${esc(tr('Rangs'))}">${hand}</nav></div>`;
    return frame(`bg-${s}.jpg`, lineName(ref), skies(), `<main class="mfx-beasts">${face}${sheet(ref, rank)}</main>`);
  }

  /* --- Divine powers and artefacts --- */
  // For the powers whose data has no text of its own.
  const POWER = {
    foudre: () => tr("Un éclair frappe l'endroit visé et blesse les ennemis autour."),
    orage: () => tr("Trois éclairs tombent autour de l'endroit visé, puis un dernier, critique, en plein centre."),
    tempete: () => tr('Douze éclairs balaient une zone immense, puis treize autres, tous critiques, tombent ensemble.'),
    mjolnir: () => tr("Vous lancez le marteau au loin : il frappe à l'aller, reste planté en foudroyant autour de lui, puis frappe encore en revenant."),
    ra_burn: () => tr("Un rayon de soleil part du Sanctuaire et brûle l'ennemi qui s'approche. Il ne coûte de la Faveur que lorsqu'il tire."),
    osiris_ward: (pw) => fill(tr('Tant qu\'il est actif, vos bâtiments et votre Sanctuaire subissent {0} % de dégâts en moins. Au niveau {1}, il protège aussi vos créatures.'), pct(CFG.osiris.resist), CFG.osiris.allies.findIndex((v) => v > 0) + 1),
  };
  const powersOf = (s) => FACTIONS[s].powers;
  function howPower(s, i) {   // how the player gets it
    const pw = powersOf(s)[i], D = trialOf(s, i);
    if (pw.reqLvl) return fill(tr('{0} l\'ouvre en atteignant le niveau {1}, au Sanctuaire.'), powersOf(s)[0].nom, pw.reqLvl);
    const use = pw.unlock > 0 ? fill(tr('Sa carte se pose sur votre Sanctuaire, pour {0} or.'), CFG.cards.powerCost) : tr('Il est ouvert dès le début de chaque partie, sans carte à poser.');
    return (D ? fill(MFCollection.hasPower(s, i) ? tr('Gagné dans l\'épreuve de {0}.') : tr('Se gagne dans l\'épreuve de {0}.'), Trials3D.godOf(D.id)) : tr('Offert, en attendant l\'épreuve de son dieu.')) + ' ' + use;
  }
  function powerSheet(s, i) {
    const pw = powersOf(s)[i], p = makePlayer('left', false, s), dmg = pw.dmg || pw.behavior === 'thorchain' || pw.reqLvl ? divineDmgVal(p, i) : 0, D = trialOf(s, i), text = POWER[pw.behavior];
    const rows = (dmg ? [[tr('Dégâts'), dmg]] : []).concat(pw.mode === 'toggle' ? [[tr('Faveur par seconde'), Math.round(toggleDrain(p, i))]] : [[tr('Faveur'), divineCost(p, i)], [tr('Recharge'), fill(tr('{0} s'), Math.round(divineCooldownVal(p, i)))]]).concat(pw.maxLvl ? [[tr('Niveaux'), pw.maxLvl]] : []);
    return `<section class="mfm-panel mfx-sheet is-gift" tabindex="0"><div class="mfx-banner">${img(powerArt(pw))}</div><header><h2>${esc(pw.nom)}</h2><p>${esc([tr('Pouvoir divin'), FACTIONS[s].nom].join(' · '))}</p></header><p class="mfx-lore">${esc(text ? text(pw) : pw.desc)}</p><dl class="mfx-stats is-plain">${rows.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
      + (pw.maxLvl ? `<p class="is-hint">${esc(tr('Valeurs au niveau 1. Il grandit au Sanctuaire, contre de l\'or.'))}</p>` : '') + `<h3>${esc(tr("L'obtenir"))}</h3><p>${esc(howPower(s, i))}</p>`
      + `<footer>${D && MFProgress.unlocked('defi') ? btn('codex-trial', s, tr('Défi des dieux')) : ''}${btn('codex-3d', s.slice(0, 3) + '_' + pw.id, tr('Voir le pouvoir'))}</footer></section>`;
  }
  function relicSheet(s, id) {
    const [who, gain, rule] = artefactText(id), can = FACTIONS[s].lineages.filter((l) => canCarry(id, l.creatureId));
    return `<section class="mfm-panel mfx-sheet is-gift" tabindex="0"><div class="mfx-banner">${img(artefactArt(id))}</div><header><h2>${esc(ARTEFACTS[id].nom)}</h2><p>${esc([tr('Artefact'), FACTIONS[ARTEFACTS[id].from].nom].join(' · '))}</p></header><p class="mfx-lore">${esc(gain)}. ${esc(rule)}</p><h3>${esc(who)}</h3>`
      + `<p class="mfx-chips">${can.filter((l) => ranksOf(l.creatureId).length).map((l) => `<button type="button" data-act="codex-beast" data-id="${l.creatureId}">${img(CardFace.portrait(l.creatureId, ranksOf(l.creatureId)[0]))}${esc(l.lignee)}</button>`).join('')}${can.some((l) => !ranksOf(l.creatureId).length) ? `<span>${esc(tr('et des lignées à découvrir'))}</span>` : ''}</p>`
      + `<h3>${esc(tr('Le poser'))}</h3><p>${esc(fill(tr('Sa carte se pose sur une demeure, pour {0} or. Toute la lignée en profite.'), CFG.cards.artefactCost))}</p></section>`;
  }
  /* A card still face down: it says where to win it, not what it is. */
  function hiddenSheet(s, k) {
    const D = k[0] === 'p' ? trialOf(s, +k.slice(2)) : null, open = MFCollection.open(s);
    return `<section class="mfm-panel mfx-sheet is-gift is-hidden" tabindex="0"><header><h2>${esc(hidden())}</h2><p>${esc(FACTIONS[s].nom)}</p></header><p class="mfx-lore">${esc(!open ? tr("Ce ciel s'ouvre chez la Cartomancienne. Ses cartes se dévoileront une à une.") : D ? fill(tr('Se gagne dans l\'épreuve de {0}.'), Trials3D.godOf(D.id)) : tr('Elle se retournera en rejoignant votre collection.'))}</p>`
      + `<footer>${open && D && MFProgress.unlocked('defi') ? btn('codex-trial', s, tr('Défi des dieux')) : ''}</footer></section>`;
  }
  const giftSeen = (k) => sees(k[0] === 'p' ? 'pouvoir.' + k.slice(2) : 'artefact.' + k.slice(2)), giftsOf = (s) => powersOf(s).map((_, i) => 'p.' + i).concat(artefactsFor(s).map((id) => 'a.' + id));
  function gifts() {
    const s = skyNow(), all = giftsOf(s); if (all.indexOf(gift) < 0) gift = all.find(giftSeen) || all[0];
    const card = (k, css, art, name) => CardFace.html(giftSeen(k) ? { act: 'codex-gift', id: k, on: k === gift, css: css, art: art, name: name } : { act: 'codex-gift', id: k, on: k === gift, back: hidden() });
    const shelf = (title, cls, cards) => `<section class="${cls}"><h2>${esc(title)}</h2><div>${cards.join('')}</div></section>`;
    return frame(`bg-${s}.jpg`, tr('Pouvoirs'), skies(), `<main class="mfx-gifts"><div class="mfx-shelves">${shelf(tr('Pouvoirs divins'), 'is-powers', powersOf(s).map((pw, i) => card('p.' + i, 'is-pouvoir', powerArt(pw), pw.nom)))}${shelf(tr('Artefacts'), 'is-relics', artefactsFor(s).map((id) => card('a.' + id, 'is-artefact', artefactArt(id), ARTEFACTS[id].nom)))}</div>`
      + `${!giftSeen(gift) ? hiddenSheet(s, gift) : gift[0] === 'p' ? powerSheet(s, +gift.slice(2)) : relicSheet(s, gift.slice(2))}</main>`);
  }

  /* --- Guide: one chapter at a time --- */
  const list = (lines) => `<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  const table = (corner, cols, rows, cls) => `<div class="mfx-table"><table${cls ? ` class="${cls}"` : ''}><thead><tr><td>${esc(corner)}</td>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, cells]) => `<tr><th scope="row">${esc(t)}</th>${cells.join('')}</tr>`).join('')}</tbody></table></div>`;
  const cell = (v) => `<td>${esc(v)}</td>`;
  // art: picture of the chapter ; at: height of the picture kept in the banner, when its subject is not near the top
  const CHAPTERS = [
    { art: 'card-menu.jpg', title: () => tr('Gagner'), body: () => list([
      tr("Détruisez le Sanctuaire adverse, à l'autre bout du couloir. Si le vôtre tombe, vous perdez."),
      tr('Vos créatures avancent et combattent seules. À vous de choisir lesquelles, où, et quand.'),
      fill(tr('Après {0} minutes vient le Crépuscule des dieux : les pouvoirs et les tours faiblissent, les Sanctuaires se fissurent.'), CFG.twilight.start / 60)]) },
    { art: 'bg-khemet.jpg', title: () => tr('Or et Faveur'), body: () => list([
      fill(tr('Vous commencez avec {0} or, et en recevez {1} toutes les {2} secondes.'), CFG.startGold, CFG.incomeBase, CFG.incomeTick),
      tr("Chaque demeure ajoute son revenu : construire, c'est investir."),
      fill(tr('Une créature vaincue rapporte {0} or aux rangs I et II, {1} du rang III au rang VI, {2} au rang VII.'), CFG.bounty.mortel, CFG.bounty.mythique, CFG.bounty.legendaire),
      fill(tr("Détruire un de vos bâtiments rend {0} % de l'or investi."), pct(CFG.demolishRefund)),
      fill(tr('La Faveur remonte seule, jusqu\'à {0} au départ. Elle paie les pouvoirs divins.'), CFG.faveurMax)]) },
    { art: 'card-decks.jpg', title: () => tr('Jouer ses cartes'), body: () => list([
      tr('Une carte de rang I construit une demeure dans votre zone. Ses créatures en sortent par vagues.'),
      fill(tr('Une carte gratuite arrive toutes les {0} secondes. Vous choisissez sa pioche : la Terre pour les rangs I et II, le Ciel pour tout le reste.'), CFG.cards.drawEvery),
      fill(tr('Une carte de plus coûte {0} or, puis de plus en plus cher.'), CFG.cards.buy.baseCost),
      fill(tr("La main tient {0} cartes. Pleine, elle n'en reçoit plus."), CFG.cards.handMax),
      fill(tr('Une carte inutile se rend au destin : elle part à la défausse et vous laisse {0} or.'), CFG.cards.burnGold)]) },
    { art: 'card-reprendre.jpg', title: () => tr('Monter en rang'), body: () => `<ol class="mfx-tiers">${[1, 3, 5, 7].map((r, i) => `<li>${img(ART + `tier-${i + 1}.jpg`)}<b>${esc(tierName(r))}</b><small>${esc(r === 7 ? fill(tr('Rang {0}'), 'VII') : fill(tr('Rangs {0} et {1}'), NUMERALS[r], NUMERALS[r + 1]))}</small></li>`).join('')}</ol>`
      + list([tr('La carte du rang suivant se pose sur la demeure. Il faut toujours la carte exacte.'), tr('Les places comptent toutes vos lignées ensemble. Les tours n\'en prennent pas.')])
      + table(tr('Rang'), RANKS.map((r) => NUMERALS[r]), [[tr('Demeures au plus'), RANKS.map((r) => cell(CFG.rankQuota[r]))], [tr("Prix de l'évolution, en or"), RANKS.map((r) => cell(CFG.evolve[r] || '—'))]]) },
    { art: 'card-multi.jpg', title: () => tr('Composer un deck'), body: () => list([
      fill(tr('Un deck compte {0} cartes : {1} de Terre et {1} de Ciel.'), DECK_RULES.pile * 2, DECK_RULES.pile),
      fill(tr("Une carte y figure {0} fois au plus. Un deck n'a qu'une carte de rang VII, et un seul exemplaire de chaque pouvoir et de chaque artefact."), DECK_RULES.copies),
      tr('Un rang manquant bloque la lignée : sans carte de rang IV, celle de rang V ne servira jamais.'),
      tr('Le deck a autant de points que le niveau de votre profil. Une carte en reçoit au plus autant que son propre niveau.'),
      fill(tr('Un point ajoute {0} % à une caractéristique, {1} points au plus dans chacune.'), pct(CFG.statUpgrade.step), STAT_POINTS.each)]) + go('decks', '', tr('Decks'), 'decks') },
    { art: 'bg-olympe.jpg', title: () => tr('Lignées et compétences'), body: () => list([
      fill(tr('Chaque lignée a sa carte de lignée, qui arrive avec sa première carte. Elle reste dans votre collection et monte de niveau quand vous jouez la lignée, jusqu\'au niveau {0}.'), LINEAGE_CARD.levels.length),
      fill(tr("Une victoire lui donne {0} de maîtrise, une défaite après {1} minutes {2}, si la lignée a atteint le rang {3} dans la partie."), LINEAGE_CARD.win, LINEAGE_CARD.after / 60, LINEAGE_CARD.loss, NUMERALS[LINEAGE_CARD.rank]),
      tr("Quand la lignée atteint un nouveau rang, vous choisissez une compétence pour toute la partie : une par niveau de la carte, au plus. Le combat continue, et le point attend si vous n'avez pas le temps."),
      tr('Une compétence sert aux créatures de son rang ou au-dessus, nées après votre choix.'),
      tr("Dans la collection, le nom d'une lignée ouvre sa carte : vous y préparez votre voie."),
      fill(tr("Pour l'instant, un seul arbre a poussé : {0}."), Object.keys(LINEAGE_SKILLS).map((r) => MFDeckUI.lineage(r)).join(', '))]) + go('decks', '', tr('Decks'), 'decks') },
    { art: 'sortelle.jpg', at: 40, title: () => tr('Obtenir des cartes'), body: () => list([
      fill(tr("Battre l'IA : vous piochez {0} à {1} cartes de rang I ou II dans son deck, selon l'ampleur de la victoire."), LOTS.loot[0], LOTS.loot[2]),
      tr('Battre un joueur : si vos deux decks sont en jeu, le gagnant pioche dans celui du perdant.'),
      fill(tr('La Cartomancienne : {0} cartes pour {1} Braises au hasard, ou pour {2} dans la lignée de votre choix.'), LOTS.cards, LOTS.any, LOTS.chosen),
      fill(tr('{0} cartes identiques et libres en font une du rang suivant, ou la même, un niveau plus haut.'), LOTS.fuse),
      fill(tr('Un nouveau panthéon coûte {0} Braises et arrive avec son deck. Chaque niveau de votre profil offre {1} Braises.'), LOTS.faction, XP.embers)])
      + table(tr('Rang'), [1, 2, 3, 4, 5, 6].map((r) => NUMERALS[r]), [[tr('Lot du hasard'), LOTS.odds.any.map((v) => cell(v + ' %'))], [tr('Lot par lignée'), LOTS.odds.chosen.map((v) => cell(v + ' %'))]]) + go('codex-lots', '', tr('Cartomancienne'), 'decks') },
    { art: 'card-duel.jpg', title: () => tr('Attaques et armures'), body: () => `<p>${esc(tr("Une attaque blesse plus ou moins selon l'armure qu'elle rencontre."))}</p>`
      + table(tr('Attaque ↓ Armure →'), Object.values(ARM_LABELS), Object.keys(ATK_LABELS).map((a) => [ATK_LABELS[a], Object.keys(ARM_LABELS).map((r) => { const m = typeMult(a, r); return `<td class="${m > 1 ? 'is-good' : m < 1 ? 'is-bad' : ''}">${pct(m)} %</td>`; })]), 'is-types') },
    { art: 'card-olympe.jpg', title: () => tr('Dieux et artefacts'), body: () => list([
      tr("Un pouvoir divin se gagne dans le Défi des dieux, en remportant l'épreuve de son dieu."),
      fill(tr('Sa carte se pose sur votre Sanctuaire, pour {0} or. Ensuite, chaque lancer coûte de la Faveur.'), CFG.cards.powerCost),
      tr("Certains pouvoirs restent actifs, et boivent la Faveur tant que vous ne les éteignez pas."),
      fill(tr("Un artefact se pose sur une demeure, pour {0} or. Toute la lignée en profite."), CFG.cards.artefactCost)]) + go('entry', 'pouvoirs', tr('Voir les pouvoirs')) },
    { art: 'card-sable.jpg', title: () => tr('Modes de jeu'), body: () => `<dl>${[
      [tr("L'Arène"), tr("Un duel contre l'IA, à trois niveaux de difficulté.")],
      [tr('Défi des dieux'), tr('Un dieu armé de son pouvoir affronte votre deck du même ciel. Relevez son défi, et ce pouvoir est à vous.') + ' ' + tr("Après une première défaite, une quête peut s'ouvrir : elle vous aide à prendre votre revanche.")],
      [tr('Multijoueur'), tr('Un duel en ligne avec un ami, grâce à un code. Vous pouvez y mettre vos decks en jeu.')],
      [tr('Bac à sable'), fill(tr("Les deux camps à la main et l'or sans limite. Il s'ouvre après {0} victoires contre l'IA {1}."), MFProgress.HARD_WINS, AI_LEVELS[MFProgress.HARD_LEVEL].nom)],
    ].map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>` },
    { art: 'card-guide.jpg', at: 9, title: () => tr('Commandes'), body: () => list([
      tr('Clic gauche : jouer une carte, sélectionner, viser. Clic droit ou Échap : annuler.'),
      tr('Molette : zoom. Souris au bord ou flèches : se déplacer. Molette enfoncée : tourner la vue.')])
      + `<dl class="mfx-keys">${KEYBIND_DEFS.map((k) => `<div><dt>${esc(k.label)}</dt><dd><kbd>${esc(keyLabel(Keybinds.get(k.id)))}</kbd></dd></div>`).join('')}</dl>` },
  ];
  function go(act, id, label, mode) { return !mode || (MFProgress.unlocked(mode) && !MFProgress.decksHidden()) ? `<p class="mfx-go">${btn(act, id, label)}</p>` : ''; }   // a way to the screen the chapter speaks of, once it is open
  function guide() {   // the chapters on a table, then the one that is picked, beside its text
    const c = CHAPTERS[chapter], turn = (d, label) => `<button type="button" class="mfm-second" data-act="codex-chapter" data-id="${chapter + d}"${CHAPTERS[chapter + d] ? '' : ' disabled'}>${esc(label)}</button>`;
    if (!c) return frame('bg-codex.jpg', tr('Guide'), '', `<main class="mfx-table-top is-chapters"><nav class="mfx-lay" aria-label="${esc(tr('Chapitres'))}">${CHAPTERS.map((k, i) => CardFace.html({ act: 'codex-chapter', id: i, css: 'is-t4 is-cover of-olympe', art: ART + k.art, name: k.title() })).join('')}</nav></main>`);
    return frame('bg-codex.jpg', tr('Guide'), '', `<main class="mfx-guide"><div class="mfx-face"><article class="mfd-card is-t4 is-cover of-olympe" aria-hidden="true"><div class="mfd-pic">${img(ART + c.art)}</div><b class="is-long">${esc(c.title())}</b></article><nav class="mfx-turn">${turn(-1, tr('Précédent'))}<span>${chapter + 1} / ${CHAPTERS.length}</span>${turn(1, tr('Suivant'))}</nav></div>`
      + `<section class="mfm-panel mfx-page" tabindex="0"><h2>${esc(c.title())}</h2>${c.body()}</section></main>`);
  }

  function open(ui, page) { ui.codexPage = page; ui.mode = 'codextext'; }
  return {
    hub: hub, creatures: creatures, gifts: gifts, guide: guide, skyNow: skyNow,
    /* Answers a 'codex-' action. True: the same page has something else to show. */
    act: function (name, id, ui) {
      if (name === 'codex-sky') { if (id === skyNow()) return false; sky = id; ref = ''; if (gift[0] === 'p') gift = ''; return true; }
      if (name === 'codex-ref') { ref = id; rank = ranksOf(id).pop() || 1; return true; }
      if (name === 'codex-hidden') return false;   // it stays face down
      if (name === 'codex-rank') { rank = +id; return true; }
      if (name === 'codex-gift') { gift = id; return true; }
      if (name === 'codex-chapter') { chapter = +id; return true; }
      if (name === 'codex-beast') { ref = id; open(ui, 'creatures'); }
      else if (name === 'codex-relic') { gift = 'a.' + id; open(ui, 'pouvoirs'); }
      else if (name === 'codex-story') { sky = id; ref = ''; open(ui, 'creatures'); }   // from the story of a sky
      else if (name === 'codex-trial') { Trials3D.view(id); ui.mode = 'defis'; }
      else if (name === 'codex-lots') ui.mode = 'lots';
      else if (name === 'codex-3d') openBestiaireOverlay(id, ui.codexPage);
      return false;
    },
    /* Left and right arrows: the next rank, power or chapter. True when something changed. */
    step: function (page, d) {
      if (page === 'creatures') { const got = ref ? ranksOf(ref) : [], r = got[got.indexOf(rank) + d]; if (!r) return false; rank = r; return true; }
      if (page === 'guide') { const c = chapter + d; if (chapter < 0 || !CHAPTERS[c]) return false; chapter = c; return true; }
      const all = giftsOf(skyNow()).filter((g) => giftSeen(g) || g === gift), k = all[all.indexOf(gift) + d];
      if (!k) return false; gift = k; return true;
    },
    /* From a lineage or a chapter to the table it was picked from. False: already there. */
    back: function (page) { if (page === 'creatures' && ref) { ref = ''; return true; } if (page === 'guide' && chapter >= 0) { chapter = -1; return true; } return false; },
    reset: () => { chapter = -1; ref = ''; },
  };
})();
